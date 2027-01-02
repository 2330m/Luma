'use strict';
/**
 * mt_engine.js - Luma's core: the car's signals in, the supervisor's decision, the theme out. Node 8.
 *
 *   const eng = new Engine({ log, settings, signals, dataDir, now });
 *   eng.start(); eng.stop();
 *   eng.status()                         what the centre screen shows (why Luma is or is not showing, ...)
 *   eng.startDemo() / stopDemo()         parked only; marked DEMO on the cluster
 *   eng.restore() / resume()             BMW's display now, until resume or the next drive-mode change
 *   eng.testPattern(on)                  parked only: the calibration pattern
 *   eng.lapToggle() / lapReset()         the Ring design's lap timer
 *   eng.on('status', fn)                 when the decision, the link or a mode changes, and once a second
 *
 * Every callback runs inside the error guard: on the car an uncaught exception would end the app, and the
 * platform wipes an app's data after a crash and uninstalls it after a second one.
 */
const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');
const Vn = require('./mt_vinyl');
const C = require('./mt_config');
const D = require('./mt_decode');
const M = require('./mt_modes');
const Rl = require('./mt_redline');
const RingLooks = require('./mt_ring_looks');
const Ring = require('./mt_ring');
const Geom = require('./mt_ring_geom');
const Shared = require('./mt_shared');
const Apex = require('./mt_apex');
const ApexGeom = require('./mt_apex_geom');
const ApexState = require('./mt_apex_state');
const Vista = require('./mt_vista');
const VistaGeom = require('./mt_vista_geom');
const VistaState = require('./mt_vista_state');
const Boomerang = require('./mt_boomerang');
const Hud = require('./mt_hud');
const BoomerangGeom = require('./mt_boomerang_geom');
const BoomerangState = require('./mt_boomerang_state');
const Bt = require('./mt_gauges');
const Start = require('./mt_start');
const Al = require('./mt_alerts');
const Tn = require('./mt_turn');
const Mwing = require('./mt_mwing');
const MwingGeom = require('./mt_mwing_geom');
const MwingState = require('./mt_mwing_state');
const Slant = require('./mt_slant');
const SlantGeom = require('./mt_slant_geom');
const SlantState = require('./mt_slant_state');
const Gallery = require('./mt_gallery');
const GalleryGeom = require('./mt_gallery_geom');
const GalleryState = require('./mt_gallery_state');
const Id8Drive = require('./mt_id8drive');
const Center = require('./mt_center');
const Id8DriveGeom = require('./mt_id8drive_geom');
const Id8DriveState = require('./mt_id8drive_state');
const Msport = require('./mt_msport');
const MsportGeom = require('./mt_msport_geom');
const MsportState = require('./mt_msport_state');
const Power = require('./mt_power');
const Gd = require('./mt_guard');
const { BcButton, Peek } = require('./mt_bc');
const { Telemetry } = require('./mt_telemetry');
const { Play, Heading, Spring, Glide } = require('./mt_smooth');
const { DriveSim } = require('./mt_sim');
const Sg = require('./mt_signals');
const { EngineBoost } = require('./mt_dme');
const { Messages, walk } = require('./mer_messages');
/** The number of a message of BMW's, wherever it sits in the value; null: none. */
const noteIdOf = (v) => { let id = null; walk(v, (o) => { const x = o.ccmId !== undefined ? o.ccmId : o.cCIdentifer !== undefined ? o.cCIdentifer : o.cCIdentifier; if (id === null && x !== undefined && x !== null) id = String(x); }); return id; };
const { Signals } = Sg;
const { ClusterOut, prepare, ahead } = require('./mt_cluster');
const { MeridianCore, MeridianOut, lettering } = require('./mt_meridian');
const { RingState, Slide, badge: ringBadge } = require('./mt_ring_state');
const { MapFeed, MapWatch } = require('./mt_map');

/** The designs with pages in the center: their theme, their map's place (e: the engine), the setting with the page they open on. */
const PAGED = { apex: { theme: Apex, map: () => ApexGeom.MAP, first: 'apexCenter' },
    vista: { theme: Vista, map: (e) => VistaGeom.mapSlot(e.get('vistaMap'), e.wide, e.get('vistaSharp') === true), first: 'vistaCenter' },
    boomerang: { theme: Boomerang, map: (e) => e._wingSlot(), first: 'bmrR' },
    mwing: { theme: Mwing, map: () => MwingGeom.MAP, first: 'mwingCenter' },
    slant: { theme: Slant, map: () => SlantGeom.MAP, first: 'slantLeft' },
    gallery: { theme: Gallery, map: () => GalleryGeom.MAP, first: 'galleryCenter' },
    id8drive: { theme: Id8Drive, map: () => Id8DriveGeom.MAP, first: 'id8driveCenter' }, msport: { theme: Msport, map: (e) => (MsportState.mapOn(e.get) ? MsportGeom.MAP : null), first: 'msportCenter' } };
/** What the BC button steps at the left (bcMode 'left' and 'both'): [the setting, its choices]. e: the engine. */
const LEFT = { mtrack: () => ['ringLT', Object.keys(RingLooks.GAUGES)], apex: () => ['apexR1', ApexState.ROW_IDS], vista: () => ['vistaLeft', VistaState.LEFTS],
    boomerang: (e) => ['bmrL', BoomerangState.enabled(e.get)] };
/** Settings that must differ: `not`: choices that may stand twice, `only`: the ones that may not. */
const PAIRS = [{ keys: ['bmrL', 'bmrR'], not: ['none', 'scales'] }, { keys: ['bmrL1', 'bmrL2', 'bmrR1', 'bmrR2'] }];
/** The designs that show Luma's own alerts, and those with a place for BMW's messages beside iD7 Track, which has its own switch for them. */
const THEMES = { mtrack: Ring, apex: Apex, vista: Vista, boomerang: Boomerang, mwing: Mwing, slant: Slant, gallery: Gallery, id8drive: Id8Drive, msport: Msport };
const OWN = ['mwing', 'slant', 'gallery', 'id8drive'], ALERTS = OWN.concat('msport');
/** Horizon's accents, for its miniature. */
const ACCENT = { copper: '#e0a478', sapphire: '#5c9dff', emerald: '#4fdca0', violet: '#b48cff', ice: '#6fe3f5', silver: '#cfd8e6' };
const num = (v) => typeof v === 'number' && isFinite(v);
const T = C.TIMING;

class Engine extends EventEmitter {
    constructor(o) {
        super();
        this.log = o.log;
        this.settings = o.settings;
        this.dataDir = o.dataDir || process.cwd();
        this.now = o.now || Date.now;
        this.source = o.signals;
        this.OutClass = o.Out || ClusterOut;
        this.MeridianClass = o.MeridianOut || MeridianOut;
        this.design = 'mtrack';    // which design this.out draws: 'mtrack' (Ring) | 'apex' (Apex) | 'vista' (Vista) | 'boomerang' (iD7 Track) | 'mwing' (iD8 Road View) | 'slant' (iD8 Sport) | 'gallery' (iD8 Focus) | 'id8drive' (iD8 Drive) | 'msport' (iD7 M-Sport) | 'meridian' (Horizon)
        this.mer = null;           // Meridian's reader of the car and the phone, once a mode uses that design
        this.socketPath = o.socket || null;
        this.get = (k) => (k === '_petrol' ? this.petrol() : k === '_bmrR' ? this.boomerang.at : k === '_bmrLive' ? this.boomerang.live : k === '_bmrWait' ? this.boomerang.waiting : k === '_bmrLast' ? this.boomerang.last : this.over && this.over[k] !== undefined ? this.over[k] : this.settings.get(k));
        this.over = {};            // what the BC button has put in a setting's place, until it is set or another design comes
        this.themeOver = null;     // the design it has put in the driving mode's place, until the mode changes
        this.were = {};            // the settings that may not be the same twice, as they were
        this.tele = new Telemetry(this.now);
        this.bc = new BcButton();
        this.peek = new Peek();
        this.hudSpring = new Spring(30); this.hudHead = new Heading(); this.hudPlay = new Play(); this.hudForce = new Spring(12); this.hudOut = null; this.hudView = null; this.hudErrors = 0;      // the head-up display: a connection of its own
        this.peaks = new MwingState.Peaks(); this.needles = { speed: new Glide(), rpm: new Glide(), x: new Glide(), y: new Glide(), power: new Glide() }; this.ranAt = null;      // iD8 Road View's: even steps between two values of the car
        this.spring = new Spring(30);      // it moves with the engine and passes no value the car sent
        this.sup = new Gd.Supervisor(T.showHoldMs);
        this.guard = Gd.createErrorGuard({ log: this.log, now: this.now });
        this.guard.onTrip(() => { if (this.stopped) return; this.log.error('Luma stopped after repeated errors'); this._tick(); });
        // any error: the theme goes at once (the 'error' hold keeps BMW's display for a moment after)
        this.guard.onError((name, n) => { if (n >= T.errorHide) this.badAt = this.now(); if (n >= T.errorHide && this.out) { try { this.out.setShown(false); this.out.testPattern(false); } catch (e) { /* hiding anyway */ } } });
        this.tickGuarded = this.guard.guard('tick', () => this._tick());
        this.ring = new RingState();       // the Ring's panel, glows and lap timer
        this.apex = new Shared.Pages(ApexState.CENTERS, 'speed');   // and Apex's
        this.apexGet = (k) => this.get(k);     // the settings as Apex has them: with the rows it shows now
        this.apexGet.rows = ApexState.DEFAULT_ROWS;
        this.vista = new Shared.Pages(VistaState.CENTERS, 'trip');
        this.boomerang = new BoomerangState.Sides(this.get);      // iD7 Track has no pages: the button changes its right widget
        this.mwing = new Shared.Pages(MwingState.CENTERS, 'clean'); this.slant = new Shared.Pages(SlantState.PAGES, 'bars'); this.gallery = new Shared.Pages(GalleryState.PAGES, 'media'); this.id8drive = new Shared.Pages(Id8DriveState.PAGES, 'media'); this.msport = new Shared.Pages(MsportState.PAGES, 'gear'); this.msportMap = new Shared.Pages(['map', 'clean'], 'clean');
        this.vistaGet = (k) => this.get(k);    // the settings as Vista has them: with the row its right wing shows now
        this.vistaGet.right = 'temps';
        this.wide = false;                     // the phone's map comes in its large size (Vista)
        this.map = new MapFeed({ log: this.log, path: o.mapSocket });
        this.mapWatch = new MapWatch({ log: this.log });
        this.out = null;
        this.sig = null;
        this.timer = null;
        this.killed = false;
        this.restoreOn = false;
        this.demo = null;          // { start, sim } while a demo plays
        this.test = false;
        this.ccNewAt = null;
        this.alerts = new Al.Alerts();
        this.told = new Messages(() => this.now()); this.noteAt = null; this.noteId = null;      // BMW's message now: since when, and its id
        this.ccPrev = null;
        this.ccSeen = false;
        this.ccIds = null;         // ccmId -> true while active (null until the first list)
        this.ccMsgKey = undefined; // the last newCCMessage value (a re-read of the same one is not new)
        this.heldUntil = null; this.heldAt = null; this.takenAt = null; this.taken = false;
        this.lastNote = null; this.refuelId = null;      // the last message of BMW's, by its number; the one for refueling
        this.coming = null;              // the design that is being drawn (_drawn)
        this.intro = { at: null };      // the start-up animation is still to come (_start); null: it has been
        this.silentAt = null; this.ccNewId = null; this.ccGoneAt = null;
        this.lastMode = undefined;
        M.moveOn(this.settings); PAIRS.forEach((p) => p.keys.forEach((k) => { this.were[k] = this.settings.get(k); }));
        this.started = 0;
        this.lastTick = 0;
        this.lastArm = 0;
        this.decision = { show: false, reason: 'starting', close: false };
        this.msgs = 0; this.msgWindow = []; this.ticks = 0;
        this.statusKey = '';
        this.stopped = false;
    }

    start() {
        this.stopped = false;
        this.started = this.now();
        this.ccSubAt = undefined;
        this.sig = new Signals({ source: this.source, log: this.log, guard: this.guard.guard, onSignal: (i, f, v, polled) => this._signal(i, f, v, polled) });
        this.sig.start().catch((e) => this.log.error('signals: ' + e));
        this._meridian();
        if (this.settings.onChange) this.settings.onChange(this.guard.guard('settings', (k) => this._setting(k)));
        this.killPath = path.join(this.dataDir, C.FILES.kill);
        try { const m = JSON.parse(fs.readFileSync(path.join(this.dataDir, 'messages.json'), 'utf8')); this.refuelId = m && m.refuel ? String(m.refuel) : null; } catch (e) { this.refuelId = null; }
        this.killTimer = setInterval(this.guard.guard('kill file', () => this._checkKill()), T.killPollMs);
        this.log.info('Luma engine started (data ' + this.dataDir + ')');
        this._schedule(0);
    }

    /** The kill file. Only "no such file" counts as absent: a check that fails any other way counts as found. */
    _checkKill() {
        let k;
        try { fs.statSync(this.killPath); k = true; } catch (e) { k = !(e && e.code === 'ENOENT'); }
        if (k !== this.killed) {
            this.killed = k;
            this.log.warn(k ? 'kill file found (or the data folder cannot be read): Luma off' : 'kill file gone');
            if (!this.stopped) this._tick();
        }
    }

    /** Meridian's side of the car and the phone: started once, when a driving mode first asks for that design. */
    _meridian() {
        // Apex, Vista and iD7 Track read the song and the next turn from it too, iD8 Road View the speed limit
        if (this.mer || !this.source || (!this.themeOver && !M.uses(this.get, ['meridian', 'apex', 'vista', 'boomerang', 'mwing', 'slant', 'gallery', 'id8drive', 'msport']) && !this._hudTurn())) return;
        this.mer = new MeridianCore({ log: this.log, settings: this.settings, signals: this.source, guard: this.guard.guard,
            clock: () => this.tele.get('clock'), mapFps: () => this.mapFps(), mapLive: () => this.design === 'vista' && !!(this.out && (this.out.mapHeld || this.out.mapLive)),
            electric: () => (this.petrol() ? null : { soc: this.tele.get('soc'), rangeKm: this.tele.get('evRangeKm') }) });
        this.mer.start();
    }

    /** The design before goes. */
    _left() { const l = this.leaving; this.leaving = null; if (l) l.out.stop(); }
    stop() {
        this.stopped = true; this._left();
        if (this.timer) clearTimeout(this.timer);
        if (this.killTimer) clearInterval(this.killTimer);
        this.timer = this.killTimer = null;
        if (this.sig) this.sig.stop();
        if (this.dme) this.dme.stop();
        this.map.stop();
        if (this.out) this.out.stop();
        this.out = null; this._hudOff();
        if (this.mer) this.mer.stop();
        this.mer = null;
    }

    /** The supervisor's loop. It always goes on: a tick that throws is counted by the guard and the next one runs. */
    _schedule(ms) {
        if (this.timer) clearTimeout(this.timer);
        const due = Date.now() + ms;
        this.timer = setTimeout(() => {
            this.timer = null;
            // the app itself was held up (a busy head unit): the car's values wait in the queue and only look old. They
            // are read first, once, for a moment; then the limits count as ever
            if (Date.now() - due > 300 && !this.late) { this.late = true; this._schedule(20); return; }
            this.late = false;
            try { this.tickGuarded(); } finally { if (!this.stopped) { const ms = this._nextMs(); this._schedule(ms === T.tickMs ? Math.max(12, ms - Math.max(0, Date.now() - due)) : ms); } }
        }, ms);
    }
    /** A frame at once, if the last one is a moment ago and the theme shows. */
    _soon(now) {
        if (!this.timer || this.late || !this.decision.show || this.design === 'meridian' || now - this.lastTick < T.soonMs || now < this.lastTick) return;
        this._schedule(0);
    }
    /** 30 a second while the theme shows or is about to (the time a tick takes is part of it); 4 a second otherwise. */
    _nextMs() {
        if (this.hudOut && this.hudOut.shown) return T.tickMs;      // its revs run whatever the cluster shows
        if (this.design === 'meridian' && !this.demo && !this.test) return 100;    // it moves by itself: only the guards run here
        return this.decision.show || this.decision.reason === 'hold' || this.sup.swapAt !== null || this.demo || this.test ? T.tickMs : T.idleMs;
    }

    /* ---------------- the car's signals ---------------- */
    _signal(iface, field, v, polled) {
        const t = this.tele, now = this.now();
        if (polled && this.fresh) Object.keys(Sg.FRESH).forEach((g) => { if (Sg.POLL[g][1] === field) this.fresh.answered[g] = true; });
        switch (field) {
            case 'statusCarSpeed2': t.set('speed', D.speed(v)); break;
            case 'statusEngineSpeed2': t.set('rpm', D.rpm(v)); break;
            case 'statusEngineTemperature': { const x = D.engineTemps(v); t.set('coolant', x.coolant); t.set('oil', x.oil); break; }
            // The selector letter BMW shows (P R N D) is statusGearboxDrive's stage. DataPowerTrain2 is the engaged gear:
            // at a standstill in D (Auto Hold, the gearbox's neutral at a stop) it reads N, and it used to overwrite D
            // (first drive on the G21). It now fills in only what statusGearboxDrive does not send: the letter on cars
            // that never send that, the gear number when that has none. Both readings show in Diagnostics.
            // When statusGearboxDrive marks its stage or gear invalid, DataPowerTrain2's reading (or nothing) takes over
            // until it is valid again: an old letter never stays.
            case 'statusGearboxDrive': {
                const g = D.gearbox(v);
                t.set('gearBox', (g.stage || '-') + '/' + (g.gear === null ? '-' : g.gear));
                this.boxStage = g.stage !== null;
                this.boxGear = g.gear !== null;
                t.set('stage', g.stage !== null ? g.stage : this.selStage);
                t.set('gear', g.gear !== null ? g.gear : this.selGear);
                break;
            }
            case 'DataPowerTrain2': {
                const g = D.gearSelection(v);
                t.set('gearSel', g ? g.stage + '/' + g.gear : null);
                this.selStage = g ? g.stage : null;
                this.selGear = g ? g.gear : null;
                if (!this.boxStage) t.set('stage', this.selStage);
                if (!this.boxGear) t.set('gear', this.selGear);
                break;
            }
            case 'dataDisplayGearbox': t.set('program', D.program(v)); break;
            case 'statusFESVehicleDynamicSwitchHMI': t.set('mode', D.driveMode(v)); t.set('modeName', D.modeName(v)); break;
            case 'statusSwitchDriveDynamicSport2': {
                const b = this.boostRaw || (this.boostRaw = { n: 0, most: null }), raw = v && v.displayBoostPressure; b.last = v; b.raw = raw; b.n++; if (D.boost(v) !== null) b.most = Math.max(b.most || 0, raw);
                t.set('boost', D.boost(v, this.pressUnit)); break;
            }
            // the unit the car is set to: boost comes in it, and may have come before it
            case 'statusNewCurrentUnitsStatusExt': { const u = D.pressureUnit(v); if (u && u !== this.pressUnit) { this.pressUnit = u; if (this.boostRaw) t.set('boost', D.boost(this.boostRaw.last, u)); } break; }
            case 'statusLongitudinalAccelerationMassCenter': t.set('gLon', D.accel(v, 'longitudinal')); break;
            case 'statusLateralAccelerationMassCenter': t.set('gLat', D.accel(v, 'lateral')); break;
            case 'statusYawVelocityVehicle': t.set('yaw', D.yaw(v)); break;
            case 'GPSPositionExtendedCAN': t.set('heading', D.heading(v)); break;
            case 'statusVehiclePartType': { const e = D.engineType(v); if (e) t.set('engine', e); break; }
            case 'statusRangeTankStatus': { const x = D.tank(v); t.set('fuelL', x.fuelL); t.set('rangeKm', x.rangeKm); if (x.odoKm !== null) t.set('odoKm', x.odoKm); break; }
            // the pressure unit, once a value says it for sure, holds for the session: a flat tyre then reads as one
            case 'statusTyrePressure':
            case 'statusTargetTyrePressure': {
                const x = D.tyrePressures(v, field === 'statusTyrePressure' ? 'actualValuePressureTyre' : 'targetPressureTyre', this.tyreUnit);
                if (x.unit && !this.tyreUnit) { this.tyreUnit = x.unit; this.log.info('tyre pressures in ' + x.unit); }
                t.set(field === 'statusTyrePressure' ? 'tyreP' : 'tyreTarget', D.anyCorner(x) ? x : null);
                break;
            }
            case 'statusTyreTemperature': { const x = D.tyreTemps(v, this.tyreUnit === 'psi'); t.set('tyreT', D.anyCorner(x) ? x : null); break; }
            // a plug-in hybrid's battery, from two sources: the energy it holds, else the charge BMW displays
            case 'highVoltageStorageInfoToExternal': this.socEnergy = D.hvEnergy(v); this._soc(); break;
            case 'statusChargeOfBatteryHybrid': this.socCharge = D.hvCharge(v); this._soc(); break;
            case 'displayRangeElectricVehicle': this.evRaw = D.evRange(v); this._evRange(); break;
            case 'statusPowerRelativHybrid': { const p = D.evPower(v); t.set('evPower', p); this._electric(p); break; }
            case 'ExteriorTemperature': t.set('outside', D.ambient(v)); break;
            case 'statusBordcomputerAverage': { const x = D.bcAverage(v); t.set('consumption', x.consumption); t.set('avgSpeed', x.avgSpeed); const mi = D.showsMiles(v); if (mi !== null) { this.miles = mi; this._evRange(); } break; }
            case 'statusBordcomputerTravelData': { const x = D.bcTravel(v); t.set('tripKm', x.tripKm); t.set('tripMin', x.tripMin); break; }
            // the cluster's time and when it came: the readout runs on from it (the car may not send every minute)
            case 'statusShowTimeDate': { const x = D.clock(v); t.set('clock', x ? { h: x.h, m: x.m, s: x.s, at: now } : null); break; }
            // "no change" and invalid keep the last day or night
            case 'statusDayNightChangeOver': { const x = D.dayNight(v); if (x) t.set('dayNight', x); break; }
            case 'CentralLockingSystemAndPanelStatus': t.set('doors', require('./mer_feed').read.doors(v)); break;
            case 'IndicatorSteeringColumn': {
                const raw = D.stalk(v);
                t.set('stalk', raw);
                if (this.bc.feedStalk(raw, now)) this._bcClick();
                break;
            }
            case 'statusKombiSelection': {
                const id = D.bcSelection(v);
                t.set('bcSel', id);
                if (this.bc.feedSelection(id, now)) this._bcClick();
                break;
            }
            // The list's entries are { ccmId, activeState }: an id is active from AKTIV until INAKTIV (as BMW's own
            // apps keep it). The first list is the baseline; after it, an id that becomes active is a new message.
            case 'basicList': {
                this.ccSeen = true; this.told.list(v);
                const e = D.ccEntries(v);
                let n;
                if (e) {
                    const first = this.ccIds === null;
                    if (first || !e.length) this.ccIds = {};
                    e.forEach((x) => {
                        if (!x.active) { if (this.ccIds[x.id] && x.id === this.ccNewId) this.ccGoneAt = now; if (x.id === this.noteId) this.noteGone = now; delete this.ccIds[x.id]; return; }
                        if (!first && !this.ccIds[x.id]) { this.lastNote = { id: String(x.id), at: now }; this.noteAt = now; this.noteId = x.id; this.noteGone = null; }
                        if (!first && !this.ccIds[x.id] && this._ccNew('id ' + x.id, now)) { this.ccNewAt = now; this.ccNewId = x.id; this.ccGoneAt = null; }
                        this.ccIds[x.id] = true;
                    });
                    n = Object.keys(this.ccIds).length;
                } else {
                    // a list of another shape: its length, a rise is a new message
                    n = D.ccCount(v);
                    if (num(n) && num(this.ccPrev) && n > this.ccPrev) { this.ccNewAt = now; this.ccGoneAt = null; }
                }
                t.set('ccCount', n);
                if (num(n)) this.ccPrev = n;
                break;
            }
            case 'ccList': this.told.colors(v); break;
            // the kit reads the field again whenever its provider comes back: the same message read again is not new
            case 'newCCMessage': {
                this.ccSeen = true;
                let key;
                try { key = JSON.stringify(v === undefined ? null : v); } catch (x) { key = String(v); }
                if (key !== this.ccMsgKey && v !== null && v !== undefined) { this.told.announce(v); const id = noteIdOf(v); if (id !== null) this.lastNote = { id, at: now }; if (!(num(this.noteAt) && now - this.noteAt < 1000)) { this.noteId = null; this.noteGone = null; } this.noteAt = now; }
                if (key !== this.ccMsgKey && v !== null && v !== undefined && this._ccNew(key, now)) { this.ccNewAt = now; this.ccNewId = this.ccGoneAt = null; this.log.info('new Check Control message: Luma gives way'); }
                this.ccMsgKey = key;
                break;
            }
            default: break;
        }
        // a new rpm or speed is drawn now, not with the next frame: that one waits its turn after it
        if (field === 'statusEngineSpeed2' || field === 'statusCarSpeed2') this._soon(now);
        void polled;
    }

    _soc() { const s = num(this.socEnergy) ? this.socEnergy : this.socCharge; this.tele.set('soc', num(s) ? s : null); this._electric(s); }
    /**
     * A car with an electric motor to speak of: it has sent a charge, an electric range or electric power that is not zero (a petrol
     * car may send a plain zero). Once seen it is remembered, so that such a car never starts as a petrol one.
     */
    _electric(v) {
        if (this.electric || !num(v) || v === 0) return;
        this.electric = true;
        if (this.settings.set && this.settings.get('_electric') !== true) this.settings.set('_electric', true);
        this.log.info('the car has an electric motor');
    }
    /** The petrol variant of every design: chosen, or on Automatic for a car that has sent no electric value yet. */
    petrol() { return Power.petrol(this.settings.get('powertrain'), this.electric || this.settings.get('_electric') === true); }
    /** The electric range comes in the unit the car displays: no value until the car has said which. */
    _evRange() {
        if (this.evRaw === undefined) return;
        this._electric(this.evRaw);
        this.tele.set('evRangeKm', num(this.evRaw) && typeof this.miles === 'boolean' ? this.evRaw * (this.miles ? 1.609344 : 1) : null);
    }

    /* ---------------- the Ring ---------------- */
    /** Whether a live map can be shown: a phone sends one, and this cluster-render can draw it in a theme. */
    _mapPlaying() { return this.map.playing && !!(this.out && this.out.state().features && this.out.state().features.hostMap); }
    lapToggle() { return this.ring.lap.toggle(this.now()); }
    lapReset() { this.ring.lap.reset(); }

    _bcClick() {
        let mode = this.get('bcMode') || 'mtrack'; const now = this.now();
        this.lastBc = this.busyAt = now;
        // only while a design of Luma's shows: with BMW's cluster up, the button is only BMW's
        if (mode !== 'peek' && mode !== 'off' && !this.decision.show) return;
        if (mode === 'theme') { this._nextTheme(); return; }
        if (mode === 'both') { this.bcSide = this.bcSide === 'left' ? 'mtrack' : 'left'; mode = this.bcSide; if (!LEFT[this.design]) mode = 'mtrack'; if (this.design === 'boomerang') mode = 'mtrack'; }      // there the button keeps to one side
        if (mode === 'left' && LEFT[this.design]) { this._nextLeft(); return; }
        if (mode === 'mtrack' || mode === 'left') {
            if (this.design === 'mtrack') this.log.info('BC button: Ring panel ' + this.ring.panel.press(this._mapPlaying()));
            else if (PAGED[this.design]) this.log.info('BC button: ' + M.THEME_LABEL[this.design] + ' page ' + this._press());
            return;
        }
        if (mode === 'peek') {
            this.peek.press(now, Math.max(3, Math.min(60, Number(this.get('bcPeekSec')) || 10)) * 1000);
            this.log.info('BC button: BMW display for ' + Math.round(this.peek.left(now) / 1000) + ' s');
        }
    }

    /** The BC button at a design's left widget: every choice of its setting in turn, until the setting itself is changed or another design comes. */
    _nextLeft() {
        const L = LEFT[this.design](this), key = L[0], gone = this.petrol() ? ['batt', 'battery', 'epower', 'power', 'evrange', 'hybrid'] : [], list = L[1].filter((x) => x !== 'none' && gone.indexOf(x) < 0 && (x !== 'map' || (this._mapPlaying() && !this.mapWatch.why)) && !(this.design === 'boomerang' && x === this.boomerang.shown));      // what the right shows is passed over
        if (!list.length) return;
        const next = list[(list.indexOf(this.get(key)) + 1) % list.length]; this.over[key] = next;
        this.log.info('BC button: ' + M.THEME_LABEL[this.design] + ' left ' + next);
    }
    /** The BC button at the designs: the next one, until the driving mode changes or a display is chosen in the settings. */
    _nextTheme() {
        const L = M.DESIGNS, at = L.indexOf(this.design); this.themeOver = L[(at + 1) % L.length]; this._meridian();
        if (this.themeOver === 'meridian' && !this.mer) this.themeOver = L[(at + 2) % L.length];      // Horizon cannot start here: BMW's cluster would show in its place
        this.log.info('BC button: design ' + M.THEME_LABEL[this.themeOver]);
    }
    /** Two settings of a pair that must differ (the same widget at both sides): the new choice counts, and the other one gets what this one was before. */
    _differ(key) {
        PAIRS.forEach((p) => {
            const v = this.settings.get(key); if (p.keys.indexOf(key) >= 0 && (!p.only || p.only.indexOf(v) >= 0) && (p.not || []).indexOf(v) < 0) p.keys.forEach((k) => {
                if (k === key || this.settings.get(k) !== v || !this.settings.set) return;
                const was = this.were[key]; if (was !== undefined && was !== v && !(p.lists && p.lists[k].indexOf(was) < 0)) { this.settings.set(k, was); this.were[k] = was; } else if (p.lists) { const x = p.lists[k].filter((q) => q !== v)[0]; this.settings.set(k, x); this.were[k] = x; }
            });
            p.keys.forEach((k) => { this.were[k] = this.settings.get(k); });
        });
    }

    /** The next page of a design that has them. A petrol car has no power flow. */
    /** The page's name for a moment after the button (iD8 Focus, iD8 Drive): null, or the page. turned: when the button came; null: since the last look. */
    _title(now, page) { if (this.turned === null) this.turned = now; return this.turned !== undefined && now >= this.turned && now - this.turned < Center.TAB_MS ? page : null; }
    _press() { if (this.design === 'mwing') this.mwing.list = MwingState.enabled(this.get); if (this.design === 'slant') this.slant.list = SlantState.enabled(this.get); if (this.design === 'gallery') this.gallery.list = GalleryState.enabled(this.get); if (this.design === 'id8drive') this.id8drive.list = Id8DriveState.enabled(this.get); if (this.design === 'msport') this.msport.list = MsportState.enabled(this.get); this.turned = null; return this[this.design].press(this._mapPlaying() && !this.mapWatch.why, this.petrol() ? 'power' : null, this._first(this.design)); }
    /** The page a design opens on. */
    _first(design) { const p = this.get(PAGED[design].first) || 'map'; return p === 'power' && this.petrol() ? 'gear' : p === 'sport' && this.petrol() ? 'engine' : p; }

    _setting(key) {
        if (this.stopped) return;
        this.busyAt = this.now();
        if (/^hud/.test(key)) this._meridian();
        if (key === '_electric') return;                    // its own note, not a choice
        delete this.over[key]; if (key === 'bmrL') this.boomerang.last = 'L'; if (key === 'bmrR') this.boomerang.last = 'R';
        // a widget that is chosen for a side is switched on with it
        const sw = (key === 'bmrL' || key === 'bmrR') && BoomerangState.SWITCH[this.settings.get(key)]; if (sw && this.settings.get(sw) === false && this.settings.set) this.settings.set(sw, true);
        this._differ(key);
        if (key === 'oneTheme' || key === 'bcMode' || /^mode[A-Z]/.test(key)) this.themeOver = null;
        if (key === 'apexCenter') this.apex.reset();
        if (key === 'vistaCenter') this.vista.reset();
        if (key === 'bmrR') this.boomerang.reset();
        if (key === 'mwingCenter') this.mwing.reset(); if (key === 'slantLeft') this.slant.reset(); if (key === 'galleryCenter') this.gallery.reset(); if (key === 'id8driveCenter') this.id8drive.reset(); if (key === 'msportCenter') this.msport.reset();
        if (key === 'powertrain' && this.apex.want === 'power') this.apex.reset();
        if (key === 'oneTheme' || key === 'followMode' || key === 'fixedTheme' || /^mode[A-Z]/.test(key)) { this._meridian(); this.ready = false; this.steps = null; this.widgetSteps = false; }
        // other widgets, other art: drawn ahead anew
        if (/^bmr/.test(key)) { this.ready = false; this.widgetSteps = false; }
        // Horizon's accent and the redline are in its layers and shaders: made again, at once
        if ((key === 'merAccent' || key === 'redline') && this.out && this.out.meridian) { this.out.stop(); this.out = null; }
        if (key === 'bcMode') this.peek.cancel();
        if (key === 'enabled' && this.get('enabled') !== false) { this.guard.reset(); }
        // the watchdog off: the fade already armed must not play out
        if (key === 'watchdog' && this.get('watchdog') === false && this.out) { this.out.watchdog(false); this.lastArm = 0; }
        this._tick();
    }

    /* ---------------- decisions ---------------- */
    _parked() {
        const sp = this.tele.get('speed'), stage = this.tele.get('stage');
        const fresh = this.tele.status('speed', 1500) === 'present';
        return fresh && num(sp) && sp <= T.parkedKmh && (stage === 'P' || stage === 'N');
    }

    _state(now) {
        const t = this.tele, get = this.get;
        // no mode for a moment, or one it does not know: the last one holds. BMW's cluster would flash up in between
        const mode = t.get('mode') !== null ? t.get('mode') : this.lastMode || null;
        // "BMW display now" lasts until the driver picks another mode: a mode missing for a moment is no change
        if (mode !== null && mode !== this.lastMode) {
            if (this.lastMode !== undefined && this.restoreOn) { this.restoreOn = false; this.log.info('drive mode changed: BMW display restore ends'); }
            if (this.lastMode !== undefined) this.themeOver = null;
            this.lastMode = mode;
        }
        let th = M.themeFor(mode, get); if (this.themeOver && th.theme !== 'factory') th = { theme: this.themeOver, why: th.why };
        // Meridian also greets and says goodbye while the car is off, when the car may send no driving mode: then it
        // stays what it was, or what COMFORT has, the mode a car starts in. A moment more, until the mode comes.
        const merOff = this.mer !== null && this.mer.carOff();
        if (merOff) this.merTill = now + 5000;
        if (mode === null && !(M.themeFor(null, get).why === 'fixed') && num(this.merTill) && now < this.merTill && this.merTill - now <= 5000
            && (this.design === 'meridian' || M.themeFor('comfort', get).theme === 'meridian')) th = { theme: 'meridian', why: 'mode' };
        if (th.theme === 'meridian' && !this.mer) this._meridian();
        if (th.theme === 'meridian' && !this.mer) th = { theme: 'factory', why: th.why };
        const design = this.demo ? this.demo.design : this.test ? (PAGED[this.design] ? this.design : 'mtrack') : th.theme === 'factory' ? this.design : th.theme;
        if (design !== this.design && !this._drawn(design, now)) { /* the one that shows goes on, live, until the other is drawn */ } else if (design !== this.design) {      // the other design: its own connection. The old one stays in sight until the new one is there, if there is room for both
            const next = PAGED[design] ? PAGED[design].theme : design === 'mtrack' ? Ring : null;
            this._left();
            if (this.out && next && this.out.retire && this.decision.show && !this.test && !this.demo && this.out.retire(next, this.hudOut ? this.hudOut.theme : null)) { this.leaving = { out: this.out, at: now }; this.out = null; }
            this.design = design;
            if (this.out) { this.out.stop(); this.out = null; }
            this.sup.swap(now); this.over = {};
            this.ring.panel = new Slide();     // the Ring always starts closed
            this.apex.reset(); this.vista.reset(); this.boomerang.reset(); this.mwing.reset(); this.slant.reset(); this.gallery.reset(); this.id8drive.reset(); this.msport.reset();      // and the others on their chosen page
            this.log.info('design: ' + M.THEME_LABEL[design]);
        }
        const mer = this.design === 'meridian';
        const ccRule = get('ccGuard') === 'active' ? 'active' : 'new';
        // a message that has gone again needs the cluster no longer, but every one is there for a few seconds
        const ccFor = get('ccGuard') === 'long' ? T.ccLongMs : T.ccHoldMs, ccAge = num(this.ccNewAt) ? now - this.ccNewAt : -1, ccOver = num(this.ccGoneAt) && now - this.ccGoneAt >= T.ccGoneMs && ccAge >= T.ccLeastMs;
        const ccRecent = ccAge >= 0 && ccAge < ccFor && !ccOver;
        const ccActive = ccRecent || (ccRule === 'active' && num(t.get('ccCount')) && t.get('ccCount') > 0);
        const o = this.out ? this.out.state() : { link: 'off', target: 'idle' };
        // BMW has taken the panel (a pop-up, a menu, a warning). cluster-render gives way by itself, and puts the theme back the moment BMW is done, as long as the theme still asks for it: so
        // it goes on, unseen. Hidden here, it came back 2.9 s later however short BMW's need was (a 530e's eDRIVE button, January 2027). Only when it takes very long Luma lets go
        const lost = o.target === 'waiting' || o.target === 'parked', own = !mer && !!(this.out && this.out.shown);
        if (!lost || (this.takenAt !== null && now < this.takenAt)) this.takenAt = null; if (lost && own && this.takenAt === null) this.takenAt = now;
        this.taken = lost && own && now - this.takenAt < T.takenMs;
        if (lost && !this.taken && this.out && this.out.shown) { this.heldUntil = now + (!mer || (num(this.heldAt) && now >= this.heldAt && now - this.heldAt < T.heldAgainMs) ? T.heldBackoffMs : T.heldShortMs); this.heldAt = now; }      // taken again and again: a longer wait
        // the Check Control list is awaited until it comes, or a moment after its interface subscribed, or ccWaitMs
        if (this.ccSubAt === undefined && this.sig) {
            const st = this.sig.status()[Sg.CC_IFACE];
            if (st && st !== 'waiting') this.ccSubAt = now;
        }
        const ccWaiting = !this.ccSeen && now - this.started >= 0 && now - this.started < T.ccWaitMs
            && !(num(this.ccSubAt) && (now - this.ccSubAt > T.ccReadMs || now < this.ccSubAt));
        const parked = this._parked();
        // Meridian reads the speed itself and leaves without one. Luma's own limits for speed and rpm count as soon as
        // the car moves: standing or switched off, a car may rightly send neither.
        const sp = t.get('speed'), rest = mer && !(num(sp) && sp >= 3);
        // and it makes room for BMW's messages by itself, unless they are to have the whole cluster
        const ownCc = mer && get('merMessages') !== false && ccRule === 'new', noted = this._noted() && !this._redNote(now);
        if (this.demo && (!parked || now - this.demo.start > T.demoMaxMs)) this.stopDemo(parked ? 'finished' : 'the car moved');
        if (this.test && !parked) { this.test = false; this.log.warn('test pattern stopped: the car moved'); }
        return {
            enabled: get('enabled') !== false,
            killed: this.killed,
            tripped: this.guard.tripped(),
            link: o.link === 'off' ? 'connecting' : o.link,
            quarantined: !!o.quarantine,
            layerError: !!o.layerError,
            restore: this.restoreOn,
            ccActive: ccActive && !ownCc && !noted,
            ccWaiting: ccWaiting && !ownCc,
            target: this.taken ? 'shown' : o.target,
            heldUntil: this.heldUntil,
            // a value the car marks invalid releases after a blink (not after the staleness timeout)
            // (held up itself, Luma has not read the car's last words yet: that time does not count against them)
            speedAt: rest ? now : mer ? this._heard('speed', now) : this._lastAt('speed', now),
            rpmAt: rest ? now : mer ? this._heard('rpm', now) : this._lastAt('rpm', now),
            dashMs: mer ? 0 : T.dashMs,      // Horizon has a rule of its own
            speedStaleMs: get('speedTimeout'),
            lastErrorAt: this.badAt,
            demo: !!(this.demo || this.test),
            moving: !parked,
            bcPeek: (get('bcMode') === 'peek') && this.peek.active(now),
            theme: th.theme,
            themeWhy: th.why,
            mode,
        };
    }

    /** When it last came, for how long Luma may stay with a dash in its place. An engine that is off says so once: as long as the speed comes, that is no reason to leave. */
    _lastAt(key, now) {
        const at = this.tele.validAt(key), own = at === null || !this.late ? at : Math.min(now, at + this.late.ms);
        return key === 'rpm' && this.tele.last.rpm === 0 && own !== null ? Math.max(own, this._lastAt('speed', now) || 0) : own;
    }
    /** Whether speed or rpm may be shown: longer ago than its limit, or called invalid, it is a dash. */
    _current(key, now) {
        const at = this._heard(key, now), own = this.get('speedTimeout'), ms = key === 'rpm' ? T.rpmStaleMs : num(own) && own >= T.speedStaleMinMs && own <= T.speedStaleMaxMs ? own : T.speedStaleMs;
        return at !== null && now >= at && now - at <= ms;
    }
    _heard(key, now) { const at = this._goodAt(key, now); return at === null || !this.late ? at : Math.min(now, at + this.late.ms); }
    /** When speed or rpm was last good; null: the car calls it invalid, for longer than a blink. With the engine off rpm is 0 and may come but once. */
    _goodAt(key, now) {
        const t = this.tele, at = t.validAt(key);
        if (t.get(key) === null) return at !== null && now >= at && now - at < T.blinkMs ? at : null;
        const sp = t.validAt('speed');
        return key === 'rpm' && t.get(key) === 0 && now >= at && now - at < T.engineOffMs && sp !== null && now - sp < T.speedStaleMs ? now : at;
    }

    _tick() {
        const from = Date.now(), before = this.lastTick;
        try { this._work(); } finally { this._pace(this.lastTick, before ? this.lastTick - before : 0, Date.now() - from); }
    }
    _work() {
        const now = this.now();
        const dt = this.lastTick ? (now - this.lastTick) / 1000 : 0.033, gap = this.lastTick ? now - this.lastTick : 0;
        if (gap >= T.lateMs && gap < 3000) this.late = { ms: gap, till: now + T.lateMs }; else if (this.late && (now > this.late.till || now < this.late.till - T.lateMs)) this.late = null;
        this.lastTick = now;
        this.ticks++;
        // keep speed and rpm fresh: the car notifies only on change
        if (this.sig) {
            ['speed', 'rpm'].forEach((k) => { const a = this.tele.validAt(k); if (a === null || now - a > T.pollAfterMs) this.sig.poll(k, now); });
            // the tyres (the car is not known to notify them)
            if (now - (this.tyrePollAt || -1e12) >= T.tyrePollMs) {
                this.tyrePollAt = now;
                ['tyreP', 'tyreT', 'tyreTarget'].forEach((k) => this.sig.poll(k, now));
            }
        }
        this._freshen(now); this._askBoost(now);
        const s = this._state(now);
        if (this.design !== 'meridian') this.map.start(); else this.map.stop();     // Horizon asks for its own
        const d = this.decision = this.sup.decide(s, now); this._note(now, d.show && this.taken ? { show: false, reason: 'held' } : d);
        // no speed from the car for a while: it was off, and what comes next is a new start
        if (d.show || d.reason !== 'nospeed') { if (this.silentAt !== null && now - this.silentAt >= T.newStartMs && !this.intro) this.intro = { at: null }; this.silentAt = null; } else if (this.silentAt === null || now < this.silentAt) this.silentAt = now;
        // the design before: only while nothing but the new one's start is awaited, and only for a moment (its speed stands still)
        if (this.leaving && ((!d.show && d.reason !== 'hold' && d.reason !== 'starting') || now < this.leaving.at || now - this.leaving.at > (num(this.tele.get('speed')) && this.tele.get('speed') <= T.parkedKmh ? T.leaveParkedMs : T.leaveMs) || this.leaving.out.link !== 'ready')) this._left();
        // a part of the theme refused (its forerunner's memory may not have been free yet): a new connection makes it anew, else the car stays with BMW's
        if (this.out && !this.out.meridian && d.reason === 'layerError') {
            const f = this.refused || (this.refused = { at: null, wait: T.refusedMs, last: now });
            f.last = now; if (f.at === null || now < f.at) f.at = now;
            if (now - f.at >= f.wait) { this.log.warn('a layer was refused: a new connection'); this.out.stop(); this.out = null; f.at = now; f.wait = Math.min(f.wait * 3, 60000); this.sup.swapAt = null; }
        } else if (this.refused) { this.refused.at = null; if (d.show && now - this.refused.last > 60000) this.refused = null; }
        // the connection: closed for off / kill / error trip, else kept (hidden layers stay loaded)
        if (d.close) {
            if (this.out) { this.out.stop(); this.out = null; this.log.info('renderer connection closed: ' + d.reason); }
        } else if (!this.out) {
            const Out = this.design === 'meridian' ? this.MeridianClass : this.OutClass;
            this.out = new Out({ log: this.log, now: this.now, socket: this.socketPath || undefined, core: this.mer, guard: this.guard.guard,
                theme: PAGED[this.design] ? PAGED[this.design].theme : undefined });
            if (this.out.on) { const own = this.out; own.on('account', (text) => { if (own === this.out) this.mapWatch.report(text, this.now()); }); }
            this.mapWatch.reset(); this.mapGood = false;
            this.out.start();
        }
        if (this.out && this.out.meridian) this.out.setShown(d.show, d.show ? '' : Gd.REASONS[d.reason] || d.reason);
        else if (this.out) {
            if (this.design === 'apex') this._apexRows();
            // Vista's right wing may change its row with this very view, iD7 Track's wings their widget as a map comes or goes: their words are drawn first
            const early = this.design === 'vista' || this.design === 'boomerang' ? this._view(now, dt) : null;
            if (this.out.shown && this.out.stale && this.get('watchdog') !== false && this.out.stale(this.design === 'apex' ? this.apexGet : this.design === 'vista' ? this.vistaGet : this.get)) { this.out.watchdog(true, false, T.artHoldMs); this.lastArm = now + T.artHoldMs / 2; }
            this.out.sheets(this.design === 'apex' ? this.apexGet : this.design === 'vista' ? this.vistaGet : this.get);
            this.out.setPreload(this.get('preload') !== false);
            if (this.out.hostMap) {
                // asked for only while the theme shows; with the car's display back, the map is on its own place again
                this.out.hostMap(!d.show ? null : PAGED[this.design] ? (this._mapPlaying() ? PAGED[this.design].map(this) : null)
                    : this.ring.panel.wantsMap(this._mapPlaying()) ? Geom.MAP : null, this._mapSeen(now));
            }
            const willShow = d.show || d.reason === 'hold';
            if (willShow || this.ticks % 8 === 0) {
                const view = this._start(early || this._view(now, dt), now, d);
                this._count(this.out.apply(view), now);
                this._spin(now, dt, willShow);
            }
            // the test pattern follows the same decision as the theme: every release reason takes it away too
            const test = this.test && d.show;
            if (test) this.out.testPattern(true);
            else if (this.out.test) this.out.testPattern(false);
            this.out.setShown(d.show && !this.test);
            if (this.leaving && d.show) this._left();
            const paused = this.wdPauseUntil && now < this.wdPauseUntil && this.wdPauseUntil - now <= 4000;
            if (d.show && !paused && this.get('watchdog') !== false && (now - this.lastArm >= T.watchdogArmMs || now < this.lastArm - T.artHoldMs)) { this.out.watchdog(true); this.lastArm = now; this._count(1, now); }
        }
        if (this.leaving && this.get('watchdog') !== false) this.leaving.out.watchdog(true);
        else this._prepare(now);
        this._hud(now, dt, d);
        this._status(now, s);
    }

    /**
     * The start-up animation (mt_start.js): with the first theme that shows after the car's start, if it is one that has it and the car stands. Until the panel is Luma's the view is the
     * animation's first picture, the dark one. The moment the car moves, or the theme is another, the true picture is there.
     */
    _start(view, now, d) {
        const I = this.intro; if (!I) return view;
        const sp = this.tele.get('speed'), shown = d.show && !!(this.out && this.out.shown), end = () => { this.intro = null; return view; };
        if (!Start.has(this.design) || (!I.asked && this.get('startShow') === false) || this.test || !this.ran || !num(sp) || sp > T.parkedKmh) return d.show || I.at !== null ? end() : view;
        if (I.design && I.design !== this.design) return end();
        if (I.at === null && shown) {
            if (I.seen === undefined || now < I.seen) I.seen = now;
            if (this.out.state().target === 'shown' || now - I.seen > T.startWaitMs) { I.at = now; I.design = this.design; }
        }
        const ms = num(I.hold) ? I.hold : I.at === null ? 0 : now - I.at; if (ms < 0 || ms >= Start.END) return end();
        const D = PAGED[this.design].theme, ran = this.ran, design = this.design;
        try { return Start.frame(D, view, ms, (k) => { const q = Start.towards(design, ran.sig, ran.mph, k); return D.withNeedles(view.base || view, design === 'mwing' ? D.needles(q.s, q.mph, null) : design === 'slant' ? D.needles(q.s, this.get, '', null) : D.needles(q.s, this.get, q.mph, null)); }); } catch (e) { this.log.warn('start-up animation: ' + e.message); return end(); }
    }
    /** Settings: once more, now. */
    playStart() {
        if (!this._parked()) return 'Only while the car is parked'; if (!this.decision.show || !Start.has(this.design)) return 'Show iD8 Road View, Sport, Focus or Drive or iD7 M-Sport first';
        this.intro = { at: null, asked: true }; this._tick(); return '';
    }

    /**
     * Whether a design is drawn, so that it can take over: until then the one that shows goes on with its needles, and a piece is drawn at every tick. Drawn all at once after the change, a
     * head unit stood still for seconds. Nothing of Luma's shows, or it takes too long: at once.
     */
    _drawn(design, now) {
        const D = THEMES[design], J = this.coming && this.coming.design === design ? this.coming : null;
        if (!D || !this.out || !this.out.shown || !this.decision.show || this.demo || this.test || this.taken) { this.coming = null; return true; }
        if (!J) { this.coming = { design, at: now, steps: prepare(D, design === 'apex' ? this.apexGet : design === 'vista' ? this.vistaGet : this.get) }; }
        const q = this.coming, from = Date.now(); if (now < q.at || now - q.at > T.comingMs) { this.coming = null; return true; }
        try { while (q.steps.length) { q.steps.shift()(); if (q.steps.length && Date.now() - from >= T.artStepMs) return false; } } catch (e) { this.log.warn('not drawn ahead: ' + e.message); }
        this.coming = null; return true;
    }

    /**
     * While the car stands, one step at a time: what the other designs of the driving modes need before their first picture. So the
     * first change to one of them is as quick as every later one.
     */
    _prepare(now) {
        if (this.ready || now - this.started < T.prepareMs || now - (this.stepAt || 0) < T.prepareStepMs || now - (this.busyAt || -1e12) < T.prepareMs) return;      // not while somebody is trying things out
        const sp = this.tele.get('speed'); if (!num(sp) || sp > T.parkedKmh || this.demo) return;
        if (!this.steps) {
            const gets = { apex: this.apexGet, vista: this.vistaGet };
            this.steps = this.design !== 'meridian' && M.uses(this.get, ['meridian']) ? [lettering] : [];
            Object.keys(THEMES).map((k) => [k, THEMES[k]]).forEach((d) => { if (d[0] !== this.design && M.uses(this.get, [d[0]])) this.steps = this.steps.concat(prepare(d[1], gets[d[0]] || this.get)); });
        }
        if (!this.widgetSteps) { this.widgetSteps = true; if (PAGED[this.design]) this.steps = ahead(PAGED[this.design].theme, this.get).concat(this.steps); }
        this.stepAt = now;
        const next = this.steps.shift(), from = Date.now();
        if (next && this.out && this.out.watchdog && this.decision.show && !this.test && !(this.wdPauseUntil && now < this.wdPauseUntil) && this.get('watchdog') !== false) { this.out.watchdog(true); this.lastArm = now; }      // the fade starts from here, not in the middle of the step
        // ahead of time nothing may go wrong: what fails here is tried again, and reported, when the design is asked for
        let ok = true; if (next) try { next(); } catch (e) { ok = false; this.log.warn('not made ready ahead: ' + e.message); }
        // a head unit that is slow at it: rather a slower first change than a needle that stops
        if (!next || !ok || Date.now() - from > T.prepareMostMs) { this.ready = true; this.steps = null; }
    }

    /** Asks for the values that have not come for a while, and marks the ones that are lost (mt_signals.js, FRESH). */
    _freshen(now) {
        const f = this.fresh || (this.fresh = { asked: {}, answered: {}, lost: {} });
        Object.keys(Sg.FRESH).forEach((g) => {
            const keys = Sg.FRESH[g].keys, ms = Sg.FRESH[g].ms; let at = null; keys.forEach((k) => { const a = this.tele.validAt(k); if (a !== null && (at === null || a > at)) at = a; });
            const none = at === null, age = none || now < at ? 0 : now - at, asked = f.asked[g];      // never a good one: asked for too, or a car that only answers questions would show a dash for ever
            if (this.sig && g.indexOf('tyre') < 0 && (none || age > ms / 3) && (asked === undefined || now - asked >= ms / 3 || now < asked)) { f.asked[g] = now; this.sig.poll(g, now); }
            f.lost[g] = !!f.answered[g] && age > ms;
        });
    }
    /** The car's values now; the clock run on from when the cluster last sent it. */
    _snap(now) {
        const t = this.tele.snapshot(), c = t.clock;
        ['speed', 'rpm'].forEach((k) => { if (t[k] === null && this._goodAt(k, now) !== null) t[k] = this.tele.last[k]; else if (this.design !== 'meridian' && t[k] !== null && !this._current(k, now)) t[k] = null; });
        if (this.fresh) Object.keys(Sg.FRESH).forEach((g) => { if (this.fresh.lost[g]) Sg.FRESH[g].keys.forEach((k) => { t[k] = null; }); });
        if (t.boost === null && this.dme) t.boost = this.dme.value(now);
        if (c && num(c.at)) {
            const ms = ((c.h * 60 + c.m) * 60 + (c.s || 0)) * 1000 + Math.max(0, now - c.at);
            const min = Math.floor(ms / 60000) % 1440;
            t.clock = { h: Math.floor(min / 60), m: min % 60 };
        }
        // the G row alone reads these, many times a second: elsewhere they would only have the view made again. A car that
        // has gone quiet while it drives sends no old value for ever
        t.heading = t.yaw = null;      // the head-up display and the compass of iD8 Focus and iD8 Drive alone show it: _heading()
        const gAt = this.tele.validAt('gLat'), quiet = num(t.speed) && t.speed > 5 && (gAt === null || now - gAt > 3000 || now < gAt);
        if (!this._wantsG() || quiet) t.gLat = t.gLon = null;
        else { t.gLat = num(t.gLat) ? Math.round(t.gLat * 50) / 50 : null; t.gLon = num(t.gLon) ? Math.round(t.gLon * 50) / 50 : null; }
        return t;
    }

    _view(now, dt) {
        const t = this._plain(this.demo ? this._demoSnap(now) : this._snap(now)), petrol = this.petrol();
        const rpm = num(t.rpm) ? this.spring.step(t.rpm, dt) : null;
        const dn = this.get('nightDim') || 'auto';
        const night = dn === 'on' || (dn === 'auto' && t.dayNight === 'night');
        const live = this._mapLive(now), glow = this.ring.glow.update(rpm, now, this.get('ringGreen') !== false, Rl.of(this.get));
        if (this.design === 'apex') {
            this.apex.update(now, this._first('apex'), this._mapPlaying(), live, !!t.tyreP);
            const lent = this._lent(now), m = lent && lent.media;
            // what Apex draws from the revs moves in steps of 10 rpm: less is under half a pixel
            const view = this._same([petrol, Object.assign({}, t, { rpm: 0 }), num(rpm) ? Math.round(rpm / 10) : rpm, night, this.apex.shown, this.apexGet.rows, !!this.demo, lent && lent.turn, m && [m.title, m.artist, Math.round(m.progress * 420), m.cover && m.cover.id], Apex.SETTINGS.map(this.get)],
                () => this._apexView(t, rpm, night, now));
            return view.flowing ? this._flow(view, now) : view;
        }
        if (this.design === 'vista') {
            this.vista.update(now, this._first('vista'), this._mapPlaying(), live, !!t.tyreP);
            const lent = this._lent(now), m = lent && lent.media;
            if (live) this.wide = !!(lent && lent.wide);       // while it is away its size stays what it was
            // the revs run evenly on the arc, thirty times a second; their figure ten times, at once into yellow and red. What else there is to see is made only when it changes
            const revs = this.needles.rpm.step(num(t.rpm) ? Math.round(t.rpm / 10) * 10 : null, now), fig = this._figure(revs, now);
            // the song's place in steps of about a pixel, its times in seconds; the clock, which it does not show, makes no new view
            const base = this._same([Object.assign({}, t, { rpm: 0, clock: null }), fig, night, this.vista.shown, this.wide, !!this.demo, lent && [lent.turn, lent.limit], m && [m.title, m.artist, Math.round(m.progress * 700), Math.floor(m.pos), m.len, m.cover && m.cover.id], Vista.SETTINGS.map(this.get)],
                () => this._vistaView(t, fig, night, now)), r = num(revs) ? Math.round(revs * 10) / 10 : null, was = this.revView;
            return was && was.base === base && was.r === r ? was.view : (this.revView = { base, r, view: Vista.withRevs(base, r, petrol) }).view;
        }
        if (this.design === 'boomerang') {
            this.boomerang.hear(this._wingLive(now), now); const fresh = this._fresh(now);
            // only what its widgets show: a value that nothing shows makes no new view. The revs come last, by themselves: they run thirty times a second
            const lent = this._lent(now), m = lent && lent.media, cfg = BoomerangState.shownOf(this.get), has = (w) => cfg.left === w || cfg.right === w, edrive = cfg.arc === 'edrive', power = !edrive ? undefined : num(t.evPower) ? Math.round(this.needles.power.step(t.evPower, now) * 10) / 10 : (this.needles.power.reset(null), null);
            // evenly from one value of the car to the next, as every newer design's needles
            const revs = this.needles.rpm.step(num(t.rpm) ? Math.round(t.rpm / 10) * 10 : null, now), newest = num(t.rpm) ? t.rpm : null, flash = this._shiftFlash(newest, now);      // the shift lights and their flash wait for no needle
            const base = this._same([BoomerangState.seen(t, cfg, lent && lent.limit, this.get('speedCal')), fresh, this._noteNow(now), num(revs), Boomerang.shifting(cfg, newest, this.get), (has('setup') || cfg.top === 'drive') && num(revs) && revs > 0, night, !!this.demo, lent && [lent.limit, has('map') && lent.turn], m && has('media') && [m.title, m.artist, Math.round(m.progress * 200), m.cover && m.cover.id], Boomerang.SETTINGS.map(this.get)],
                () => this._boomerangView(t, revs, night, now, newest));
            const r = num(revs) ? Math.round(revs * 10) / 10 : null, was = this.revView;
            return was && was.base === base && was.r === r && was.newest === newest && was.flash === flash && was.power === power ? was.view : (this.revView = { base, r, newest, flash, power, view: Boomerang.withRevs(base, r, flash, power, newest) }).view;
        }
        if (this.design === 'mwing') {
            this.mwing.list = MwingState.enabled(this.get); this.mwing.update(now, this._first('mwing'), this._mapPlaying(), live, false);
            // both needles run thirty times a second; the figures are the car's own. What else there is to see is made only when it changes
            const kmh = this.needles.speed.step(t.speed, now), mph = kmh === null ? null : kmh / 1.609344, revs = this.needles.rpm.step(num(t.rpm) ? Math.round(t.rpm / 10) * 10 : null, now), pull = this._pull(t, now, this.mwing.shown), raw = this._mwingSignals(t, revs, now), sig = Bt.bounded(Object.assign(raw, { alert: this._alert(raw, now, 'mwingTurn', this.mwing.shown) })), l = Mwing.needles(sig, mph, pull); this.ran = { sig, mph };
            const base = this._same([Mwing.seen(sig, this.get, this.mwing.shown), t.clock, night, this.mwing.shown, !!this.demo, this._fresh(now), this._noteNow(now), Mwing.SETTINGS.map(this.get)], () => this._mwingView(t, revs, night, now, sig)), was = this.needleView;
            return was && was.base === base && was.at === l.key ? was.view : (this.needleView = { base, at: l.key, view: Mwing.withNeedles(base, l) }).view;
        }
        if (this.design === 'slant') {
            // the revs, the electric power and the boost run evenly, thirty times a second; what else there is to see is made only when it changes
            const N = this.needles; this.slant.list = SlantState.enabled(this.get); this.slant.update(now, this._first('slant'), this._mapPlaying(), live, false); const page = this.slant.shown, bars = page === 'bars';
            const revs = N.rpm.step(num(t.rpm) ? Math.round(t.rpm / 10) * 10 : null, now), raw = this._slantSignals(t, revs, now); const pull = this._pull(t, now, page);
            if (bars) { raw.ePowerPct = N.x.step(raw.ePowerPct, now); raw.boostPsi = N.y.step(num(raw.boostPsi) ? Math.round(raw.boostPsi * 20) / 20 : null, now); }
            raw.alert = this._alert(raw, now, 'slantTurn', page); this.ran = { sig: Bt.bounded(raw), mph: null }; const sig = this.ran.sig, l = Slant.needles(sig, this.get, page, pull), base = this._same([Slant.seen(sig, this.get, page), t.clock, night, !!this.demo, this._fresh(now), this._noteNow(now), Slant.SETTINGS.map(this.get)], () => this._slantView(t, sig, night, now)), was = this.needleView;
            return was && was.base === base && was.at === l.key ? was.view : (this.needleView = { base, at: l.key, view: Slant.withNeedles(base, l) }).view;
        }
        if (this.design === 'gallery') {
            // both needles run evenly, thirty times a second; what else there is to see is made only when it changes
            const N = this.needles; this.gallery.list = GalleryState.enabled(this.get); this.gallery.update(now, this._first('gallery'), this._mapPlaying(), live, false); const page = this.gallery.shown;
            const kmh = N.speed.step(t.speed, now), revs = N.rpm.step(num(t.rpm) ? Math.round(t.rpm / 10) * 10 : null, now), raw = this._toward(this._gallerySignals(t, revs, now), now, dt); raw.ready = this._ready(raw); raw.ePowerPct = N.power.step(num(raw.ePowerPct) ? Math.round(raw.ePowerPct) : null, now); raw.alert = this._alert(raw, now, 'galleryTurn', page); const sig = Bt.bounded(raw), l = Gallery.needles(sig, this.get, kmh === null ? null : kmh / 1.609344, this._pull(t, now, page)); this.ran = { sig, mph: kmh === null ? null : kmh / 1.609344 };
            const title = this._title(now, page), base = this._same([Gallery.seen(sig, this.get, page), title, t.clock, night, !!this.demo, this._fresh(now), this._noteNow(now), Gallery.SETTINGS.map(this.get)], () => this._galleryView(t, sig, night, now, title)), was = this.needleView;
            return was && was.base === base && was.at === l.key ? was.view : (this.needleView = { base, at: l.key, view: Gallery.withNeedles(base, l) }).view;
        }
        if (this.design === 'id8drive') {
            // both needles run evenly, thirty times a second; what else there is to see is made only when it changes
            const N = this.needles; this.id8drive.list = Id8DriveState.enabled(this.get); this.id8drive.update(now, this._first('id8drive'), this._mapPlaying(), live, false); const page = this.id8drive.shown;
            const kmh = N.speed.step(t.speed, now), revs = N.rpm.step(num(t.rpm) ? Math.round(t.rpm / 10) * 10 : null, now), raw = this._toward(this._id8driveSignals(t, revs, now), now, dt); raw.ready = this._ready(raw); raw.ePowerPct = N.power.step(num(raw.ePowerPct) ? Math.round(raw.ePowerPct) : null, now); raw.alert = this._alert(raw, now, 'id8driveTurn', page); const sig = Bt.bounded(raw), l = Id8Drive.needles(sig, this.get, kmh === null ? null : kmh / 1.609344, this._pull(t, now, page)); this.ran = { sig, mph: kmh === null ? null : kmh / 1.609344 };
            const title = this._title(now, page), base = this._same([Id8Drive.seen(sig, this.get, page), title, t.clock, night, !!this.demo, this._fresh(now), this._noteNow(now), Id8Drive.SETTINGS.map(this.get)], () => this._id8driveView(t, sig, night, now, title)), was = this.needleView;
            return was && was.base === base && was.at === l.key ? was.view : (this.needleView = { base, at: l.key, view: Id8Drive.withNeedles(base, l) }).view;
        }
        if (this.design === 'msport') {
            // both needles run evenly, thirty times a second; what else there is to see is made only when it changes
            const N = this.needles; this.msport.list = MsportState.enabled(this.get); this.msport.update(now, this._first('msport'), false, false, false); this.msportMap.update(now, 'map', this._mapPlaying() && MsportState.mapOn(this.get), live, false); const page = this.msport.shown, map = this.msportMap.shown === 'map';
            const kmh = N.speed.step(t.speed, now), revs = N.rpm.step(num(t.rpm) ? Math.round(t.rpm / 10) * 10 : null, now), raw = this._msportSignals(t, revs, now); raw.ready = this._ready(raw); raw.ePowerPct = N.power.step(num(raw.ePowerPct) ? Math.round(raw.ePowerPct) : null, now); const sig = Bt.bounded(raw), l = Msport.needles(sig, this.get, kmh === null ? null : kmh / 1.609344, this._pull(t, now, page)); this.ran = { sig, mph: kmh === null ? null : kmh / 1.609344 };
            const title = this._title(now, page), base = this._same([Msport.seen(sig, this.get, page, map), title, t.clock, night, !!this.demo, this._fresh(now), this._noteNow(now), Msport.SETTINGS.map(this.get)], () => this._msportView(t, sig, night, now, title)), was = this.needleView;
            return was && was.base === base && was.at === l.key ? was.view : (this.needleView = { base, at: l.key, view: Msport.withNeedles(base, l) }).view;
        }
        const panel = this.ring.panel.update(now, this._mapPlaying(), live);
        return this._same([petrol, t, rpm, night, panel, glow, this.ring.lap.text(now), this.ring.lap.running, !!this.demo, Ring.SETTINGS.map(this.get)],
            () => this._ringView(now, t, rpm, night, panel, glow));
    }

    /* ---------------- the head-up display ---------------- */
    _hudTurn() { const c = Hud.configOf(this.get); return c.on && (c.a === 'turn' || c.b === 'turn'); }
    /**
     * Where the car points, for the Compass style (Heading, mt_smooth.js): null without a valid one, or when nothing has come for 5 s on the road.
     * The turning counts only while it is fresh; quiet for 150 ms, it is asked for.
     */
    /** The signals with the car's heading, while this design's compass stands there; asked for only then. */
    _toward(raw, now, dt) { const on = this[this.design].shown === 'compass'; if (on && this.sig) { this.sig.want('heading'); this.sig.want('g'); } raw.heading = on ? this._heading(now, dt) : null; return raw; }
    /** Once a tick: the head-up display's compass and the cluster's have the same. */
    _heading(now, dt) { if (!this.headed || this.headed.at !== now) this.headed = { at: now, v: this._headed(now, dt) }; return this.headed.v; }
    _headed(now, dt) {
        if (this.demo) return ((now - this.demo.start) / 1000 * 4) % 360;
        const at = this.tele.validAt('heading'), v = this.tele.get('heading'), speed = this.tele.get('speed'), yawAt = this.tele.validAt('yaw'), age = yawAt === null || now < yawAt ? Infinity : now - yawAt, yaw = this.tele.get('yaw');
        if (this.sig && age > 150) this.sig.poll('yaw', now);
        const gone = !num(v) || at === null || now < at || (now - at > 5000 && !(num(speed) && speed <= 5));
        return this.hudHead.step(now, dt, { fix: gone ? null : v, at, yaw: num(yaw) && age <= 500 ? yaw : null, speed });
    }
    _hudOff() { if (this.hudOut) { this.hudOut.stop(); this.hudOut = null; } this.hudView = null; this.hudKey = ''; }
    /**
     * Luma's part of the head-up display, beside whatever the cluster shows. It has its own connection, so that nothing about it can take the cluster's design
     * away: a fault here is logged, and after three of them the display is BMW's alone until it is switched off and on. BMW's own pop-ups and lists there go
     * first (cluster-render gives way to them by itself).
     */
    _hud(now, dt, d) {
        try { this._hudWork(now, dt, d); } catch (e) { this.hudErrors++; this.hudWhy = 'An error: ' + e.message; this.log.error('head-up display: ' + (e.stack || e)); try { this._hudOff(); } catch (x) { this.hudOut = null; } }
    }
    _hudWork(now, dt, d) {
        const cfg = Hud.configOf(this.get);
        if (!cfg.on || d.close || this.stopped || this.hudErrors >= 3) { if (this.hudOut) this._hudOff(); if (!cfg.on) this.hudErrors = 0; if (this.hudErrors < 3) this.hudWhy = cfg.on ? 'Luma is off' : 'Off'; return; }
        // the renderer's memory is shared: where the cluster's design finds no room, the display gives its own back and waits until the design shows
        if (d.reason === 'layerError' || (this.hudWait && now < this.hudWait.till && now >= this.hudWait.till - 60000)) { if (this.hudOut) this._hudOff(); if (d.reason === 'layerError') this.hudWait = { till: now + 8000, ms: 3000 }; this.hudWhy = 'Waiting for room beside the cluster'; return; }
        const place = Hud.placeOf(this.get), theme = Hud.make(place);
        if (this.hudOut && this.hudOut.theme !== theme) this._hudOff();      // another size or place: made anew
        if (!this.hudOut) { this.hudOut = new this.OutClass({ log: this.log, now: this.now, socket: this.socketPath || undefined, theme }); this.hudOut.start(); this.hudArm = 0; this.hudPlay.reset(); }
        const out = this.hudOut, o = out.state(), targets = o.features && o.features.targets;
        // only the display this was made for: a smaller one would show a corner of it
        if (o.link === 'ready' && targets && /hud:/.test(targets) && targets.indexOf('hud:' + Hud.SCENE.w + 'x' + Hud.SCENE.h) < 0) { out.setShown(false); this.hudWhy = 'This car\'s head-up display has another size'; return; }
        // refused itself (the design before may still have held the room): a new connection a little later, and later still the next time
        if (o.layerError && !o.quarantine) { const ms = this.hudWait ? this.hudWait.ms : 3000; this.log.warn('head-up display refused: ' + o.layerError); this._hudOff(); this.hudWait = { till: now + ms, ms: Math.min(ms * 3, 60000) }; this.hudWhy = 'Refused: ' + o.layerError; return; }
        const ok = (k, ms) => { const at = this._lastAt(k, now); return at !== null && now >= at && now - at <= ms + T.dashMs; }, alive = this.demo ? this._parked() : ok('speed', T.speedStaleMs) && ok('rpm', T.rpmStaleMs);
        const show = o.link === 'ready' && !o.layerError && !o.quarantine && alive && !this.restoreOn && !(num(this.badAt) && now - this.badAt < T.errorHoldMs) && Hud.wanted(cfg, this.tele.get('mode') || this.lastMode, d.show);
        this.hudWhy = show ? (o.target === 'shown' ? 'Showing' : 'Waiting for BMW\'s display') : o.link !== 'ready' ? 'Connecting' : o.layerError || o.quarantine ? 'Refused: ' + (o.layerError || o.quarantine) : !alive ? 'Waiting for the car\'s speed and revs' : this.restoreOn ? 'BMW display chosen' : 'Not in this driving mode';
        out.sheets(this.get);
        const t = this._plain(this.demo ? this._demoSnap(now) : this._snap(now)), rpm = num(t.rpm) ? this.hudSpring.step(t.rpm, dt) : null, z = Rl.of(this.get), flash = num(rpm) && rpm >= z.flash && Math.floor(now / 200) % 2 === 1;
        const compass = cfg.style === 'compass'; if (compass && this.sig) { this.sig.want('heading'); this.sig.want('g'); }
        const heading = compass ? this._heading(now, dt) : null, wing = cfg.style === Hud.Wi.KEY, angle = cfg.style === 'angle' || wing, unit = this.get('merSpeedUnit') === 'metric' ? 1 : 1.609344; if (!angle || !num(t.evPower)) this.hudForce.reset(null);
        const force = angle && num(t.evPower) ? this.hudForce.step(t.evPower, dt) : null;
        // twenty pictures a second are plenty on the glass, and leave the link to the cluster; the compass moves at every tick
        if (show || now - (this.hudAt || 0) > 1000) if (now - (this.hudAt || 0) >= (compass || wing ? 0 : 45) || now < this.hudAt) {
            this.hudAt = now;
            const lent = this._hudTurn() ? this._lent(now) : null, turn = lent && lent.turn, need = (k) => cfg.a === k || cfg.b === k || (cfg.warn && (k === 'oil' || k === 'coolant' || k === 'tires')), step = (v, n, on) => (num(v) && on ? Math.round(v * n) : null);
            const mapLive = !!(theme.mapSlot && out.mapLive), key = JSON.stringify([Hud.SETTINGS.map(this.get), mapLive, heading === null, t.stage, t.gear, t.program, turn && [turn.icon, turn.dist, turn.road], step(t.oil, 1, need('oil')), step(t.coolant, 1, need('coolant')), step(t.boost, 145, need('boost')), step(t.fuelL, 5, need('fuel')), step(t.rangeKm, 1, need('range')), step(t.soc, 1, need('battery') || angle), step(t.evPower, 1, need('power') || angle), (angle || cfg.style === 'blades') && num(rpm) ? [Math.round(rpm / 100), Hud.engineOff(Math.round(rpm / 10) * 10)] : null, need('tires') && [t.tyreP, t.tyreT, t.tyreTarget], wing && [num(t.speed) ? Math.round(t.speed / unit) : null, t.modeName || t.mode || null]]);
            if (key !== this.hudKey || !this.hudView) { this.hudKey = key; this.hudView = Object.assign(Hud.build({ signals: VistaState.signalsOf(t, { rpm, tankLitres: this.get('tankLitres'), media: null, turn, limit: null, mapActive: false }), rpm, flash, cfg, theme, heading, mapLive, mode: t.modeName || t.mode || null, get: this.get }), { cfg }); this.hudRevs = null; }
            const r = num(rpm) ? Math.round(rpm / 20) : null, h = Hud.headingOf(heading), p = num(force) ? Math.round(force * 2) : null; let view = this.hudView; if (this.hudRevs && this.hudRevs.r === r && this.hudRevs.h === h && this.hudRevs.p === p && this.hudRevs.flash === flash) view = this.hudRevs.view; else { view = Hud.withRevs(this.hudView, rpm, z.red, flash, h, force); this.hudRevs = { r, h, p, flash, view }; }
            if (out.apply(this.hudView === view || out.lastBase === this.hudView ? view : this.hudView)) this._count(1, now);
        }
        out.setShown(show); if (o.target === 'shown') this.hudWait = null;
        // the phone's map in iD8 Road's window: there is one map, and the cluster has it first; it comes here while no widget of the cluster shows it
        if (out.hostMap && theme.mapSlot) out.hostMap(show && this.map.playing && !(this.out && this.out.hosted && this.out.mapSeen) ? theme.mapSlot : null);
        // the renderer moves the compass on every picture it draws; what apply() sent (30 a second at most) shows in a car that plays no animations
        if (!compass || !show || !num(heading)) this.hudPlay.reset(); else if (out.glide && this.hudPlay.step(now, heading, this.demo ? 4 : this.hudHead.v, (keys) => out.glide('tape', 'u_glide', keys))) this._count(1, now);
        if (show && this.get('watchdog') !== false && (now - this.hudArm >= T.watchdogArmMs || now < this.hudArm)) { out.watchdog(true); this.hudArm = now; }
    }

    /** The view of the tick before while nothing it is made from has changed: a steady drive or a stop costs next to nothing. */
    _same(from, make) {
        const key = this.design + JSON.stringify(from);
        if (!this.lastBuilt || this.lastBuilt.key !== key) this.lastBuilt = { key, view: make() };
        return this.lastBuilt.view;
    }

    /** A petrol car's values: nothing electric, whatever the car or the demo sends. */
    _plain(t) { if (this.petrol()) Power.VALUES.forEach((k) => { t[k] = null; }); return t; }

    /** The Sport layout for this car: a value it has never sent gives its row to another. */
    sportRows() {
        const had = {};
        Object.keys(ApexState.NEEDS).forEach((id) => ApexState.NEEDS[id].forEach((k) => { had[k] = this.tele.validAt(k) !== null && !(Power.VALUES.indexOf(k) >= 0 && this.petrol()); }));
        if (this.sig) this.sig.want('g');
        return ApexState.sportRows(had);
    }
    /** The rows Apex shows now: the chosen ones, or in a sporty mode (if that is switched on) the Sport layout. The G row's signals are asked for with it. */
    _apexRows() {
        const sport = this.get('apexSport') === true && ApexState.SPORT_MODES.indexOf(this.tele.get('mode')) >= 0;
        const own = sport ? this.sportRows() : ApexState.rowsOf(this.get), w = ApexState.withWarning(own, this.demo ? null : this.tele.get('oil'), this.oilRow), rows = w.rows;
        this.oilRow = w.on;
        if (rows.indexOf('gforce') >= 0 && this.sig) this.sig.want('g');
        if (rows.join() !== this.apexGet.rows.join()) this.apexGet.rows = rows;
    }
    _apexView(t, rpm, night, now) {
        const lent = this._lent(now);
        return Apex.build({ signals: ApexState.signalsOf(t, { rpm, tankLitres: this.get('tankLitres'), media: lent && lent.media, turn: lent && lent.turn, mapActive: this.apex.shown === 'map' }),
            page: this.apex.shown, rows: this.apexGet.rows, demo: !!this.demo, night, get: this.get });
    }
    /** The same view with the power flow's dashes where they are now: only that moves, so nothing else is made again. */
    _flow(view, now) {
        const u = view.uniforms.mid, flow = u.u_flow.slice(0, 3).concat(Math.round(now / 32) % 22);
        return Object.assign({}, view, { uniforms: Object.assign({}, view.uniforms, { mid: Object.assign({}, u, { u_flow: flow }) }) });
    }

    /** The song and the next turn, from Horizon's reader. */
    _lent(now) {
        return this.demo ? { media: { title: 'Demo song', artist: 'Demo artist', progress: 0.4, pos: 84, len: 210 }, turn: null, limit: null } : this.mer && this.mer.lend && (PAGED[this.design] || this._hudTurn()) ? this.mer.lend(now) : null;
    }
    /** newest: the revs as the car last sent them, for the shift lights; rpm: where the needle is. */
    _boomerangView(t, rpm, night, now, newest) {
        const lent = this._lent(now);
        return Boomerang.build({ signals: VistaState.signalsOf(t, { rpm, tankLitres: this.get('tankLitres'), media: lent && lent.media, turn: lent && lent.turn, limit: lent && lent.limit, mapActive: false }),
            cfg: BoomerangState.shownOf(this.get), fresh: this._fresh(now), note: this._noteNow(now), mapRight: this._mapPlaying() && this._wingSlot() === BoomerangGeom.WING_MAP.right && BoomerangState.mapSide(BoomerangState.wantOf(this.get)) === 'right', clock: t.clock, demo: !!this.demo, night, live: newest, flash: this._shiftFlash(newest === undefined ? rpm : newest, now), get: this.get });
    }
    /** Whether BMW's messages stand at the theme's foot, instead of having the whole cluster. */
    _noted() { return (this.design === 'boomerang' ? this.get('bmrMessages') !== false : ALERTS.indexOf(this.design) >= 0 && this.get('alertBmw') !== false) && (this.get('ccGuard') || 'new') === 'new'; }
    /** Luma's own warnings, in the place of the turn card: none in the demo, and amber waits for a turn. turn: the theme's setting for that card. */
    _alert(s, now, turn, page) { s.refuel = this._refuel(now); return this.demo ? null : this.alerts.step(now, s, (k) => this.get(Al.SWITCH[k]) !== false, !!Tn.shown(s.turn, this.get(turn), page)); }
    /**
     * BMW's messages are numbers to an app, their text is the cluster's own. Which one is "Refueling possible." is therefore shown to Luma once: the message of the last few minutes, by a
     * button in Settings > Alerts. From then on the card comes with it.
     */
    _refuel(now) { const id = this.refuelId, N = this.lastNote; if (!id || !N || N.id !== id || now < N.at) return false; const age = now - N.at; return age < T.refuelMs && (!!(this.ccIds && this.ccIds[id]) || age < T.ccHoldMs); }
    /** { known, id, last: the number of the last message or null, ago } */
    refuelState() { const N = this.lastNote, ago = N ? this.now() - N.at : -1; return { known: !!this.refuelId, id: this.refuelId, last: ago >= 0 && ago < T.teachMs ? N.id : null, ago }; }
    teachRefuel() {
        const q = this.refuelState(), file = path.join(this.dataDir, 'messages.json'); if (!q.known && !q.last) return 'First let BMW show "Refueling possible."';
        this.refuelId = q.known ? null : q.last; try { fs.writeFileSync(file, JSON.stringify({ refuel: this.refuelId })); } catch (e) { this.log.warn('messages.json: ' + e.message); return 'Not saved: only until the next start'; }
        this._tick(); return '';
    }
    /** Settings > Alerts: one to look at. */
    testAlert() { if (!this._parked()) return 'Only while the car is parked'; if (OWN.indexOf(this.design) < 0) return 'Shows in iD8 Road View, Sport, Focus and Drive'; this.alerts.sample(this.now()); this._tick(); return ''; }
    /** A new message BMW marks red: that one gets the whole cluster. */
    _redNote(now) { const M = this.told; let red = false; M.fresh.forEach((at, id) => { if (now - at < T.noteMs && now >= at && M.red.has(id)) red = true; }); return red; }
    /** Whether the place for one is open. */
    _noteNow(now) {
        if (!this._noted() || !num(this.noteAt)) return false; const age = now - this.noteAt;
        return age >= 0 && age < T.noteMs && !(num(this.noteGone) && age >= T.noteLeastMs);
    }
    /** Just after the start BMW's strip may say something in its middle (a service that is due): a cleaner strip waits that long. */
    _fresh(now) { return now - this.started >= 0 && now - this.started < T.stripMs; }
    /** Where iD7 Track has the phone's map: in the wing that is to have it. */
    _wingSlot() { return BoomerangGeom.WING_MAP[BoomerangState.mapSide(BoomerangState.wantOf(this.get)) || 'right']; }
    /** Whether the map has been in its place for a moment: a hole is never opened onto a place that it has not reached, where BMW's gauges would show. */
    _wingSettled(now) {
        const slot = this._wingSlot();
        if (slot !== this.wingSlot || !this._mapPlaying() || !this.mapGood || now < this.wingSlotAt) { this.wingSlot = slot; this.wingSlotAt = now; }
        return now - this.wingSlotAt >= Shared.MAP_SETTLE_MS;
    }
    _wingLive(now) { return this.design === 'boomerang' && BoomerangState.mapSide(BoomerangState.wantOf(this.get)) !== null && this._wingSettled(now) && this._mapPlaying() && !!this.mapGood; }
    /** The shift marks go dark in turn, under three times a second, from just below the cut on. */
    /** A figure of the revs for a picture that is made anew with it: every tenth of a second, and at once where its color changes or the value comes or goes. */
    _figure(revs, now) {
        const z = Rl.of(this.get), at = num(revs) ? Math.round(revs / 10) * 10 : null, zone = at === null ? -1 : at >= z.red ? 2 : at >= z.warn ? 1 : 0, f = this.figAt;
        if (!f || f.zone !== zone || now < f.at || now - f.at >= T.rpmTextMs) this.figAt = { at: now, zone, v: at };
        return this.figAt.v;
    }
    _shiftFlash(rpm, now) { return this.design === 'boomerang' && num(rpm) && rpm >= Rl.of(this.get).flash && Math.floor(now / 200) % 2 === 1; }
    /** Whether a g meter is on the cluster now: only then are its values asked for, many times a second. */
    /** The record that stands where the phone sends no cover turns while the music plays, and only where it is to be seen. */
    _spin(now, dt, on) {
        const T_ = PAGED[this.design] && PAGED[this.design].theme; if (!on || !T_ || !T_.SPIN || !this.out.spin) return;
        const m = this.demo ? { title: 1, playing: true } : this.mer && this.mer.lend ? (this._lent(now) || {}).media : null; if (!m || !m.title || m.cover || m.playing === false) return;
        const at = this[this.design].shown, side = this.design === 'boomerang' ? BoomerangState.shownOf(this.get) : null; if (side ? side.left !== 'media' && side.right !== 'media' : at !== 'media' && this.design !== 'vista') return;
        this.angle = Vn.turned(this.angle || 0, dt * 1000); this._count(this.out.spin(this.angle), now);
    }
    /** Whether anything that is on the panel or the head-up display now shows boost: one rule for every design, as its value then comes the same way (_askBoost). */
    _showsBoost() {
        const h = Hud.configOf(this.get); if (this.hudOut && this.hudOut.shown && (h.a === 'boost' || h.b === 'boost')) return true;
        if (!this.out || !this.out.shown) return false;
        if (this.design === 'mtrack') return RingLooks.configOf(this.get).gauges.indexOf('boost') >= 0;
        if (this.design === 'apex') return true;      // over its rows, on every page
        if (this.design === 'vista') return this.vistaGet.right === 'boost';
        if (this.design !== 'boomerang') return !!PAGED[this.design] && ['engine', 'sport', 'bars'].indexOf(this[this.design].shown) >= 0;
        const c = BoomerangState.shownOf(this.get); return c.corners.indexOf('boost') >= 0 || c.left === 'values' || c.right === 'values' || (c.left === 'scales' && c.l.indexOf('boost') >= 0) || (c.right === 'scales' && c.r.indexOf('boost') >= 0);
    }
    /** Boost from the engine's unit (mt_dme.js), only if that is switched on, something shows it, the car itself sends none, and the car is awake. */
    _askBoost(now) {
        const on = this.get('dmeBoost') === true; if (!on && !this.dme) return;
        if (!this.dme) this.dme = new EngineBoost({ source: this.source, log: this.log, now: this.now, link: this.dmeLink });
        const T = C.TIMING, alive = ['speed', 'rpm'].every((k) => { const at = this._goodAt(k, now); return at !== null && now >= at && now - at <= T.speedStaleMs * 2; });
        this.dme.tick(on && alive && !this.demo && !this.killed && this.get('enabled') !== false && (this.tele.get('boost') === null || (this.fresh && this.fresh.lost.boost === true)) && this._showsBoost(), now);
    }

    _wantsG() {
        if (this.design === 'apex') return this.apexGet.rows.indexOf('gforce') >= 0;
        if (this.design === 'mwing' || this.design === 'slant' || this.design === 'gallery' || this.design === 'id8drive' || this.design === 'msport') { if (this[this.design].shown !== 'g') return false; if (this.sig) this.sig.want('g'); return true; }
        if (this.design === 'boomerang') { const c = BoomerangState.shownOf(this.get); if (c.left !== 'g' && c.right !== 'g') return false; if (this.sig) this.sig.want('g'); return true; }
        return false;
    }

    _vistaView(t, rpm, night, now) {
        const lent = this._lent(now), cfg = VistaState.configOf(this.get), page = this.vista.shown;
        const signals = VistaState.signalsOf(t, { rpm, tankLitres: this.get('tankLitres'), media: lent && lent.media, turn: lent && lent.turn, limit: lent && lent.limit, mapActive: page === 'map' });
        this.vistaGet.right = VistaState.shownOf(cfg, signals, page).right;
        return Vista.build({ signals, page, cfg, full: this.wide, demo: !!this.demo, night, get: this.get });
    }

    _slantSignals(t, rpm, now) { const lent = this._lent(now); return Object.assign({ newest: num(t.rpm) ? t.rpm : null, peaks: this.slant.shown === 'g' ? this.peaks : null }, VistaState.signalsOf(t, { rpm, tankLitres: this.get('tankLitres'), media: lent && lent.media, turn: lent && lent.turn, limit: lent && lent.limit, mapActive: false })); }
    _slantView(t, signals, night, now) { return Slant.build({ signals, page: this.slant.shown, clock: t.clock, demo: !!this.demo, night, fresh: this._fresh(now), note: this._noteNow(now), get: this.get }); }
    _gallerySignals(t, rpm, now) { const lent = this._lent(now); return Object.assign({ newest: num(t.rpm) ? t.rpm : null, engine: this._ran(t.rpm, now), peaks: this.gallery.shown === 'g' ? this.peaks : null }, VistaState.signalsOf(t, { rpm, tankLitres: this.get('tankLitres'), media: lent && lent.media, turn: lent && lent.turn, limit: null, mapActive: false })); }
    _id8driveSignals(t, rpm, now) { const lent = this._lent(now); return Object.assign({ newest: num(t.rpm) ? t.rpm : null, engine: this._ran(t.rpm, now), peaks: this.id8drive.shown === 'g' ? this.peaks : null }, VistaState.signalsOf(t, { rpm, tankLitres: this.get('tankLitres'), media: lent && lent.media, turn: lent && lent.turn, limit: lent && lent.limit, mapActive: false })); }
    _msportSignals(t, rpm, now) { const lent = this._lent(now); return Object.assign({ newest: num(t.rpm) ? t.rpm : null, engine: this._ran(t.rpm, now), peaks: this.msport.shown === 'g' ? this.peaks : null }, VistaState.signalsOf(t, { rpm, tankLitres: this.get('tankLitres'), media: lent && lent.media, turn: lent && lent.turn, limit: lent && lent.limit, mapActive: false })); }
    /** READY comes when nothing flows and stays while the car only feeds itself (under 8 %); it goes at once as the car moves or the engine starts. */
    _ready(s) { const p = s.ePowerPct; this.wasReady = Gallery.readyNow(s) || (!!this.wasReady && Gallery.readyNow(Object.assign({}, s, { ePowerPct: 0 })) && num(p) && Math.abs(p) < 8); return this.wasReady; }
    /** Whether the engine runs, for a scale that changes with it: at once when it starts, and 1.2 s after it stops. */
    _ran(rpm, now) { if (num(rpm) && rpm > 0) this.ranAt = now; return this.ranAt !== null && now >= this.ranAt && now - this.ranAt < 1200; }
    _galleryView(t, signals, night, now, title) { return Gallery.build({ signals, title, page: this.gallery.shown, clock: t.clock, demo: !!this.demo, night, fresh: this._fresh(now), note: this._noteNow(now), get: this.get }); }
    _id8driveView(t, signals, night, now, title) { return Id8Drive.build({ signals, title, page: this.id8drive.shown, clock: t.clock, demo: !!this.demo, night, fresh: this._fresh(now), note: this._noteNow(now), get: this.get }); }
    _msportView(t, signals, night, now, title) { return Msport.build({ signals, title, page: this.msport.shown, map: this.msportMap.shown === 'map', clock: t.clock, demo: !!this.demo, night, fresh: this._fresh(now), note: this._noteNow(now), get: this.get }); }
    _mwingView(t, rpm, night, now, signals) {
        return Mwing.build({ signals: signals || this._mwingSignals(t, rpm, now), page: this.mwing.shown, clock: t.clock, demo: !!this.demo, night, fresh: this._fresh(now), note: this._noteNow(now), get: this.get });
    }
    /** The G meter's dot, [x, y] in g as it is drawn, moved evenly between two values; null while that widget is not there. The largest pulls are kept until Luma starts anew. */
    _pull(t, now, page) {
        if (this.design === 'slant' && page === 'bars') return null;      // its bars move with the same two
        const on = page === 'g' && num(t.gLat) && num(t.gLon), x = on ? (this.get('bmrFlipG') === true ? -t.gLat : t.gLat) : null, y = on ? -t.gLon : null, N = this.needles;
        if (on && !this.demo) this.peaks.add(x, y); const at = [N.x.step(x, now), N.y.step(y, now)]; return on ? at : null;
    }
    _mwingSignals(t, rpm, now) {
        const lent = this._lent(now);
        return Object.assign({ newest: num(t.rpm) ? t.rpm : null, peaks: this.mwing.shown === 'g' ? this.peaks : null }, VistaState.signalsOf(t, { rpm, tankLitres: this.get('tankLitres'), media: lent && lent.media, turn: lent && lent.turn, limit: lent && lent.limit, mapActive: this.mwing.shown === 'map' }));
    }

    _ringView(now, t, rpm, night, panel, glow) {
        return Ring.build({ t, rpm, glow, panel, badge: ringBadge(t), lap: this.ring.lap.text(now), lapRunning: this.ring.lap.running,
            demo: !!this.demo, night, get: this.get });
    }

    /** The phone map's pictures a second, as chosen. */
    mapFps() { const n = Number(this.get('mapRate')), v = C.MAP_RATES.indexOf(n) >= 0 ? n : C.MAP_RATES[0]; return this.design === 'vista' && this.wide && this.get('vistaSharp') === true ? Math.min(v, C.MAP_WIDE_FPS) : v; }
    /** Whether the phone's map is drawn in its window, and moves (MapWatch). Its account is asked for only while a page shows it. */
    _mapLive(now) {
        const out = this.out, w = this.mapWatch, held = !!(out && out.mapLive);
        const good = w.update(now, { live: held && out.shown !== false, kmh: this.tele.get('speed') });
        if (held && out.ask && (this.mapAskAt === undefined || now - this.mapAskAt >= w.askMs() || now < this.mapAskAt)) { this.mapAskAt = now; out.ask(); }
        if (held && out.hostAgain && w.again(now)) { this.log.info('phone map asked for anew'); out.hostAgain(); }
        if (out && out.mapRate) out.mapRate(held ? this.mapFps() : C.MAP_FPS);
        return (this.mapGood = held && good);
    }

    /** Whether the page that shows, or did a moment ago, has the phone's map: else it need not be drawn. */
    _mapSeen(now) {
        const pages = PAGED[this.design] ? this[this.design] : null;
        if (!pages || this.design === 'msport') return true;      // its map is between the arcs on every page
        if (pages.wantsMap(this._first(this.design), true)) { this.mapSeenAt = now; this.mapSeenBy = this.design; }
        return this.mapSeenBy === this.design && now >= this.mapSeenAt && now - this.mapSeenAt < T.mapKeepMs;
    }

    /** How Luma itself keeps up, over the last ten seconds: for Diagnostics, so that a photo of it tells what is slow in a car. */
    _pace(now, gap, spent) {
        const p = this.pace || (this.pace = { at: now, n: 0, gap: 0, spent: 0, most: 0, rpm: this.tele.count.rpm || 0, speed: this.tele.count.speed || 0, last: null });
        p.n++; p.gap = Math.max(p.gap, gap); p.spent += spent; p.most = Math.max(p.most, spent);
        const s = (now - p.at) / 1000;
        if (s < 0) { this.pace = null; return; }
        if (s < 10) return;
        const c = this.tele.count, r1 = (x) => Math.round(x * 10) / 10;
        this.pace = { at: now, n: 0, gap: 0, spent: 0, most: 0, rpm: c.rpm || 0, speed: c.speed || 0,
            last: { ticks: r1(p.n / s), gap: Math.round(p.gap), mean: r1(p.spent / p.n), most: Math.round(p.most), rpm: r1(((c.rpm || 0) - p.rpm) / s), speed: r1(((c.speed || 0) - p.speed) / s) } };
        // the figures of the drive stay, to be read once parked
        if (this.tele.get('speed') > 15) this.drivePace = Object.assign({ drive: true }, this.pace.last);
    }

    _count(n, now) {
        this.msgs += n;
        this.msgWindow.push([now, n]);
        while (this.msgWindow.length && (now - this.msgWindow[0][0] > 5000 || now < this.msgWindow[0][0])) this.msgWindow.shift();
    }

    /* ---------------- demo, restore, test ---------------- */
    /** design: which one plays it, 'mtrack' (the Ring, the default), 'apex', 'vista', 'boomerang', 'mwing', 'slant', 'gallery', 'id8drive' or 'msport'. */
    startDemo(design) {
        if (!this._parked()) return 'The demo plays only while the car is parked';
        if (this.out) this.out.setShown(false);
        this.demo = { design: PAGED[design] ? design : 'mtrack', start: this.now(), sim: new DriveSim({ oilStart: 45, fuelL: num(this.tele.get('fuelL')) ? this.tele.get('fuelL') : 33 }) };
        this.spring.reset(0); Object.keys(this.needles).forEach((k) => this.needles[k].reset(null)); this.figAt = null;
        this.log.info('demo started (parked)');
        this._tick();
        return '';
    }
    stopDemo(why) {
        if (!this.demo) return;
        this.demo = null;
        this.log.info('demo stopped' + (why ? ': ' + why : ''));
    }
    _demoSnap(now) {
        const d = this.demo.sim.at((now - this.demo.start) / 1000);
        const live = this._snap(now);
        return {
            speed: d.speed, rpm: d.rpm, coolant: d.coolant, oil: d.oil, stage: d.stage, gear: d.gear, program: null,
            mode: live.mode, modeName: live.modeName, fuelL: d.fuelL, rangeKm: d.rangeKm, outside: num(live.outside) ? live.outside : d.outside,
            consumption: d.consumption, avgSpeed: d.avgSpeed, tripKm: d.tripKm, tripMin: d.tripMin,
            clock: live.clock || d.clock, dayNight: live.dayNight, soc: 64, evRangeKm: 26, evPower: d.power, boost: d.boost, odoKm: live.odoKm, gLat: d.speed > 5 ? Math.round(32 * Math.sin((now - this.demo.start) / 2600)) / 100 : 0, gLon: Math.round(d.power * 0.45) / 100, tyreP: live.tyreP, tyreT: live.tyreT, tyreTarget: live.tyreTarget, doors: live.doors,
        };
    }
    restore() { this.restoreOn = true; this.log.info('BMW display restored by the user'); this._tick(); }
    resume() { this.restoreOn = false; this.log.info('Luma resumed by the user'); this._tick(); }
    testPattern(on) {
        if (on && !this._parked()) return 'The test pattern shows only while the car is parked';
        this.test = !!on;
        this._tick();
        return '';
    }
    simulateBc() { this._bcClick(); this._tick(); }
    /** The centre screen's own button for the next page (Apex, Vista, iD7 Track, iD8 Road View) or the slide panel (Ring): it works whatever the BC button is set to. */
    nextPage() {
        if (!this.decision.show || this.design === 'meridian') return 'Show a theme other than Horizon first (its driving mode, or Play demo)';
        if (PAGED[this.design]) this._press(); else this.ring.panel.press(this._mapPlaying());
        this._tick();
        return '';
    }
    /**
     * Parked check of the watchdog on this car: stops re-arming for 4 s. A KOMBI that plays renderer animations
     * fades the gear, speed and blades out about half a second later and the panels within about 3.5 s, and shows
     * them again when re-arming resumes; one that plays none keeps them drawn (then only a crash or exit removes a
     * hung app's theme).
     */
    watchdogTest() {
        if (!this._parked()) return 'The watchdog test runs only while the car is parked';
        if (!this.decision.show) return 'Show a theme other than Horizon first (its driving mode, or Play demo)';
        if (this.design === 'meridian') return 'The watchdog belongs to the other themes: pick a mode that shows one';
        if (this.get('watchdog') === false) return 'Turn the renderer watchdog on first';
        if (this.out && this.out.watchdog) this.out.watchdog(true, true);      // every text's fade short, for this once
        this.wdPauseUntil = this.now() + 4000;
        this.log.info('watchdog test: re-arming paused for 4 s');
        return 'Watch the cluster: a fade means this KOMBI plays the watchdog';
    }

    /** What the centre screen's live preview draws (design: 'apex', 'vista', else the Ring): the view the cluster gets, built on demand. */
    previewModel(design) {
        const now = this.now(), t = this._plain(this.demo ? this._demoSnap(now) : this._snap(now));
        // the panel as the cluster has it, and no glows: the preview's own look must not advance their state
        if (design === 'apex') {
            if (this.sig) this.sig.want('g');      // the page with the Sport rows button: by the time it is pressed the car has said whether it sends G
            if (this.design !== 'apex') { this.apex.shown = this._first('apex'); if (this.apex.shown === 'map') this.apex.shown = t.tyreP ? 'tpms' : 'speed'; this._apexRows(); }
            return { apex: true, view: this._apexView(t, t.rpm, false, now), rows: this.apexGet.rows, page: this.apex.shown, rpm: t.rpm, get: this.get };
        }
        if (design === 'hud') return { hud: true, view: Hud.build({ signals: VistaState.signalsOf(t, { rpm: t.rpm, tankLitres: this.get('tankLitres'), media: null, turn: { icon: 'turnR', dist: '0.4 mi', road: 'Next street' }, limit: null, mapActive: false }), rpm: num(t.rpm) && t.rpm > 600 ? t.rpm : 3200, heading: num(this.tele.get('heading')) ? this.tele.get('heading') : 180, mode: t.modeName || 'sport', get: this.get }), cfg: Hud.configOf(this.get), place: Hud.placeOf(this.get), get: this.get };
        if (design === 'meridian') return { horizon: true, t, page: '', map: !!(this.out && this.out.theme && this.out.theme.live), accent: ACCENT[this.get('merAccent')] || ACCENT.copper, get: this.get };
        if (design === 'boomerang') return { boomerang: true, view: this._boomerangView(t, t.rpm, false, now), page: '', t, rpm: t.rpm, get: this.get };
        if (design === 'slant') {
            if (this.design !== 'slant') { const p = this._first('slant'); this.slant.shown = p === 'map' ? 'bars' : p; }
            return { slant: true, view: this._slantView(t, this._slantSignals(t, t.rpm, now), false, now), page: this.slant.shown, t, rpm: t.rpm, get: this.get };
        }
        if (design === 'gallery') {
            if (this.design !== 'gallery') { const p = this._first('gallery'); this.gallery.shown = p === 'map' ? 'media' : p; }
            return { gallery: true, view: this._galleryView(t, this._gallerySignals(t, t.rpm, now), false, now), page: this.gallery.shown, t, rpm: t.rpm, get: this.get };
        }
        if (design === 'id8drive') {
            if (this.design !== 'id8drive') { const p = this._first('id8drive'); this.id8drive.shown = p === 'map' ? 'media' : p; }
            return { id8drive: true, view: this._id8driveView(t, this._id8driveSignals(t, t.rpm, now), false, now), page: this.id8drive.shown, t, rpm: t.rpm, get: this.get };
        }
        if (design === 'msport') {
            if (this.design !== 'msport') { this.msport.shown = this._first('msport'); this.msportMap.shown = 'clean'; }
            return { msport: true, view: this._msportView(t, this._msportSignals(t, t.rpm, now), false, now), page: this.msport.shown, t, rpm: t.rpm, get: this.get };
        }
        if (design === 'mwing') {
            if (this.design !== 'mwing') { const p = this._first('mwing'); this.mwing.shown = p === 'map' ? 'clean' : p; }
            return { mwing: true, view: this._mwingView(t, t.rpm, false, now), page: this.mwing.shown, t, rpm: t.rpm, get: this.get };
        }
        if (design === 'vista') {
            if (this.design !== 'vista') this.vista.shown = Shared.resolveCenterSlot(this._first('vista'), { mapActive: false, tpms: !!t.tyreP });
            return { vista: true, view: this._vistaView(t, t.rpm, false, now), page: this.vista.shown, t, rpm: t.rpm, get: this.vistaGet };
        }
        const p = this.ring.panel, panel = { page: p.shown, slide: p.slide.value(now), trip: p.trip.value(now), map: p.shown === 'map' ? 1 : 0 };
        const view = this._ringView(now, t, t.rpm, false, panel, { green: 0, red: 0, halo: 0, haloGreen: 0, wedge: 0 });
        return { view, t, rpm: t.rpm, page: p.shown, get: this.get };
    }

    /** Whether a Check Control message is one BMW has not just shown: the same one, gone and back within ccAgainMs, is not. */
    _ccNew(key, now) {
        const S = this.ccShown || (this.ccShown = {}); Object.keys(S).forEach((k) => { if (now - S[k] >= T.ccAgainMs || now < S[k]) delete S[k]; });
        if (S[key] !== undefined) { this.log.info('Check Control message again: BMW has just shown it'); return false; }
        S[key] = now; return true;
    }
    /** What BMW's cluster came back for, the last few times: for the status page. */
    _note(now, d) {
        const L = this.gaveBack || (this.gaveBack = []), was = this.wasShown; this.wasShown = d.show;
        if (was && !d.show) { L.push({ at: now, why: d.reason, till: null }); if (L.length > 6) L.shift(); const o = this.out ? this.out.state() : {}; this.log.info('BMW\'s cluster: ' + (Gd.REASONS[d.reason] || d.reason) + (d.reason === 'layerError' ? ': ' + o.layerError : d.reason === 'held' || d.reason === 'locked' ? ': ' + o.holder + ' ' + o.targetReason : '')); }
        else if (!was && d.show && L.length && L[L.length - 1].till === null) L[L.length - 1].till = now;
    }
    /* ---------------- status ---------------- */
    status() {
        const now = this.now(), d = this.decision, o = this.out ? this.out.state() : null;
        // Meridian may still have a reason of its own to leave BMW's gauges there
        const own = d.show && this.design === 'meridian' && this.out ? this.out.why : '';
        const rate = this.msgWindow.reduce((a, m) => a + m[1], 0) / 5;
        const sigs = this.sig ? this.sig.status() : {};
        return {
            showing: d.show && !own && !this.taken, reason: d.show && this.taken ? 'held' : d.reason, reasonText: d.show && this.taken ? Gd.REASONS.held : own ? 'BMW\'s gauges are showing: ' + own : Gd.REASONS[d.reason] || d.reason,
            design: this.design, meridian: this.mer ? this.mer.report(this.design === 'meridian' ? this.out : null) : null,
            reasonDetail: d.reason === 'layerError' && o ? o.layerError : '',
            mode: this.tele.get('mode') || this.lastMode || null, theme: M.themeFor(this.tele.get('mode') || this.lastMode || null, this.get).theme,
            demo: !!this.demo, test: this.test, restore: this.restoreOn, parked: this._parked(),
            renderer: o, signals: sigs,
            // fresh as each is meant to be: speed and rpm by their guard timeouts, the tyres by their 10 s reads
            telemetry: this.tele.table({ speed: 1000, rpm: 1500, tyreP: 2.5 * T.tyrePollMs, tyreT: 2.5 * T.tyrePollMs, tyreTarget: 2.5 * T.tyrePollMs }),
            apex: { page: this.apex.shown, rows: this.apexGet.rows }, vista: { page: this.vista.shown, wide: this.wide }, boomerang: { page: this.boomerang.shown }, mwing: { page: this.mwing.shown }, slant: { page: this.slant.shown }, gallery: { page: this.gallery.shown }, id8drive: { page: this.id8drive.shown }, msport: { page: this.msport.shown, map: this.msportMap.shown === 'map' }, petrol: this.petrol(),
            ring: { page: this.ring.panel.shown, map: this.map.playing, mapLive: !!(this.out && this.out.mapLive), lapRunning: this.ring.lap.running },
            bc: { mode: this.get('bcMode'), clicks: this.bc.clicks, source: this.bc.lastSource,
                available: this.bc.available(), lastAt: this.lastBc || null, peekLeft: this.peek.left(now) },
            hud: { on: this.get('hudOn') === true, why: this.hudWhy || 'Off', shown: !!(this.hudOut && this.hudOut.shown), map: this.hudOut && this.hudOut.theme && this.hudOut.theme.mapSlot ? (!this.map.playing ? 'none from the phone' : this.out && this.out.hosted && this.out.mapSeen ? 'the cluster has it' : this.hudOut.hostInfo ? this.hudOut.hostInfo() : '') : '', errors: this.hudOut && this.hudOut.errors ? this.hudOut.errors.slice(-2) : [] },
            phoneMap: (this.map.playing ? 'the phone sends one' : 'none from Maps on cluster') + (this.map.playing && this.out && this.out.hostInfo ? ' \u00b7 window: ' + this.out.hostInfo() : '') + (this.mapWatch && this.mapWatch.why ? ' \u00b7 picture ' + this.mapWatch.why : '') + (this.boomerang.lost ? ' \u00b7 lost ' + this.boomerang.lost + ' times' : ''),
            boost: { n: this.boostRaw ? this.boostRaw.n : 0, raw: this.boostRaw ? this.boostRaw.raw : null, most: this.boostRaw ? this.boostRaw.most : null, unit: this.pressUnit || null, engine: this.get('dmeBoost') === true ? (this.dme ? this.dme.info() : 'engine unit: not asked now') : null },
            gaveBack: (this.gaveBack || []).map((x) => ({ ago: now - x.at, why: x.why, ms: (x.till === null ? now : x.till) - x.at })),
            errors: this.guard.count(), tripped: this.guard.tripped(), killed: this.killed, killPath: this.killPath,
            pace: this.drivePace || (this.pace && this.pace.last) || null, budget: (this.out && this.out.budget) || null,
            msgRate: Math.round(rate), engine: this.tele.get('engine'),
        };
    }
    _status(now, s) {
        const key = [this.decision.reason, s.mode, !!this.demo, this.test, this.restoreOn, this.out && this.out.state().link,
            this.out && this.out.state().target, this.killed, this.guard.tripped()].join('|');
        if (key !== this.statusKey || now - (this.statusAt || 0) > 1000) {
            if (key !== this.statusKey) this.log.info('status: ' + key);
            this.statusKey = key; this.statusAt = now;
            this.emit('status');
        }
    }
}

module.exports = { Engine };
