'use strict';
/*
 * The engine's decisions with a stand-in for the cluster output and a clock of its own: fast, no sockets.
 * Node 8 compatible.
 */
const assert = require('assert');
require('./kit_path');
const fs = require('fs');
const os = require('os');
const path = require('path');
const EventEmitter = require('events');
const A = '../apps/luma/';
const { Engine } = require(A + 'mt_engine');
const C = require(A + 'mt_config');
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps', 'luma', 'app.json'), 'utf8'));

const quiet = { info() {}, warn() {}, error() {}, debug() {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const V2 = 'de.bmw.infotainment.vehicle.Vehicle2', CDS = 'de.bmw.infotainment.vehicle.CDS', FES = 'de.bmw.infotainment.drivingexcitement.FES';
const VI = 'de.bmw.infrastructure.VehicleInformation', CCM = 'de.bmw.infotainment.checkcontrol.CheckControlMaster';

class FakeOut extends EventEmitter {
    constructor() { super(); this.shown = false; this.test = false; this.wd = []; this.stopped = false; this.throwNext = false; }
    start() {}
    stop() { this.stopped = true; }
    state() { return { link: 'ready', target: this.shown ? 'shown' : 'idle', layerError: '', quarantine: '' }; }
    sheets() {}
    setPreload() {}
    apply() { if (this.throwNext) { this.throwNext = false; throw new Error('a view the renderer could not take'); } return 0; }
    testPattern(on) { this.test = !!on; }
    setShown(on) { this.shown = !!on; if (!on) this.wd.push(false); }
    watchdog(on) { this.wd.push(!!on); }
}

function rig(over, dataDir) {
    const v = {};
    app.settings.forEach((s) => { v[s.key] = s.default; });
    Object.assign(v, { modeSport: 'mtrack' }, over || {});
    const fns = [];
    const st = { get: (k) => v[k], set: (k, x) => { v[k] = x; fns.forEach((f) => f(k, x)); }, onChange: (f) => fns.push(f) };
    let t = 1e9;
    const eng = new Engine({ log: quiet, settings: st, signals: null, dataDir: dataDir || os.tmpdir(), Out: FakeOut, now: () => t });
    eng.started = t;
    st.onChange((k) => eng._setting(k));
    const r = {
        eng, st,
        now: () => t,
        go(ms) { t += ms; eng._tick(); },
        feed(iface, field, value) { eng._signal(iface, field, value); },
        /** ms of driving at kmh (the car's values fresh every 100 ms), a tick after each. */
        run(ms, kmh, stage) { for (let i = 0; i < ms; i += 100) { r.drive(kmh, stage); r.go(100); } },
        drive(kmh, stage) {
            r.feed(V2, 'statusCarSpeed2', { speedVehicleCentreOfGravity: kmh === null ? 65535 : Math.round(kmh / 0.015625) });
            r.feed(CDS, 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 1800 * 4 });
            if (stage) r.feed(VI, 'statusGearboxDrive', { statusActualStageDrive: stage, statusActualGearDrive: stage === 'D' ? 'G3' : 'N_OR_P' });
        },
        /** Driving in SPORT with the Check Control list read: shown after the hold. */
        show(kmh, stage) {
            r.feed(FES, 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: 1 });
            r.feed(CCM, 'basicList', []);
            r.drive(kmh === undefined ? 52 : kmh, stage || 'D');
            r.go(10);                                       // the first tick connects the output
            r.run(C.TIMING.showHoldMs + 100, kmh === undefined ? 52 : kmh, stage || 'D');
            return r.eng.decision;
        },
    };
    return r;
}

module.exports = {
    'shows after the hold in SPORT (the stand-in works)'() {
        const r = rig();
        assert.strictEqual(r.show().show, true);
        assert.strictEqual(r.eng.out.shown, true);
    },
    'a speed the car marks invalid: a blink changes nothing, then it is a dash, then BMW\'s cluster is back; the way back is short'() {
        const r = rig();
        r.show();
        r.drive(null); r.go(100); assert.strictEqual(r.eng.decision.show, true, 'one bad value'); assert.strictEqual(r.eng._snap(r.now()).speed, 52, 'the last one stays');
        r.drive(52); r.go(100); assert.strictEqual(r.eng.decision.show, true);
        r.drive(null); r.go(300); r.drive(null); r.go(250); assert.strictEqual(r.eng.decision.show, true); assert.strictEqual(r.eng._snap(r.now()).speed, null, 'never an old number');
        for (let i = 0; i < 40; i++) { r.drive(null); r.go(100); } assert.strictEqual(r.eng.decision.show, true); for (let i = 0; i < 8; i++) { r.drive(null); r.go(100); }
        assert.strictEqual(r.eng.decision.show, false);
        assert.strictEqual(r.eng.decision.reason, 'nospeed');
        assert.strictEqual(r.eng.out.shown, false);
        r.run(600, 52); assert.strictEqual(r.eng.decision.show, true, 'back in under a second');
    },
    'Diagnostics says how Luma keeps up; the figures of the drive stay when parked'() {
        const r = rig(); r.show(); r.run(11000, 52); const p = r.eng.status().pace; assert.ok(p && p.drive && p.ticks > 0 && p.gap > 0 && p.rpm > 0, JSON.stringify(p));
        r.run(11000, 0); assert.deepStrictEqual(r.eng.status().pace, p);
    },
    'driving on electricity: rpm 0 comes once and holds; without speed it does not'() {
        const r = rig();
        r.show();
        r.feed(CDS, 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 0 });
        for (let i = 0; i < 40; i++) { r.feed(V2, 'statusCarSpeed2', { speedVehicleCentreOfGravity: 3000 }); r.go(100); assert.strictEqual(r.eng.decision.show, true, i); }
        for (let i = 0; i < 120; i++) { r.feed(V2, 'statusCarSpeed2', { speedVehicleCentreOfGravity: 3000 }); r.go(100); assert.strictEqual(r.eng.decision.show, true, 'an engine that stays off'); }
        for (let i = 0; i < 55; i++) r.go(100); assert.strictEqual(r.eng.decision.show, false); assert.deepStrictEqual(r.eng.status().gaveBack.map((x) => x.why), ['nospeed']);
    },
    'another design: the old one stays until the new one shows, and never longer than a moment'() {
        const swap = (fail) => {
            const r = rig({ modeSport: 'apex' }); FakeOut.prototype.retire = () => true;
            try {
                r.show(); const old = r.eng.out; old.link = 'ready'; r.st.set('modeSport', 'vista'); for (let i = 0; i < 300 && r.eng.out === old; i++) { assert.ok(old.shown && !old.stopped, 'on show while the new one is drawn'); r.drive(52); r.go(33); } assert.ok(r.eng.leaving && !old.stopped && r.eng.out !== old);
                if (fail) { r.eng.restoreOn = true; r.go(33); assert.ok(old.stopped, 'any other reason: at once'); return; }
                for (let i = 0; i < 30 && !r.eng.decision.show; i++) { assert.ok(!old.stopped); r.drive(52); r.go(33); }
                assert.ok(r.eng.out.shown && old.stopped && !r.eng.leaving);
            } finally { delete FakeOut.prototype.retire; r.eng.stop(); }
        };
        swap(false); swap(true);
    },
    'the refueling card: BMW\'s message is a number, shown to Luma once; then the card comes with that one alone, as long as it is there, also after a new start'() {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'luma-refuel-')), K2 = 'de.bmw.infrastructure.KombiInterface_2', kind = (r) => { const a = r.eng._alert({}, r.now(), 'mwingTurn', 'clean'); return a && a.kind; };
        const begin = () => { const r = rig({ modeSport: 'mwing' }, dir); r.eng.start(); clearInterval(r.eng.timer); r.show(0, 'P'); return r; }, say = (r, id, on) => { if (on) r.feed(K2, 'newCCMessage', { ccmId: id }); r.feed(CCM, 'basicList', [{ ccmId: id, activeState: on ? 'AKTIV' : 'INAKTIV' }]); r.go(50); };
        let r = begin(); try {
            assert.ok(r.eng.teachRefuel(), 'nothing said yet'); say(r, 412, true); assert.strictEqual(kind(r), null, 'not known'); assert.deepStrictEqual([r.eng.refuelState().last, r.eng.refuelState().known], ['412', false]); assert.strictEqual(r.eng.teachRefuel(), ''); assert.strictEqual(kind(r), 'refuel');
            r.run(C.TIMING.refuelMs - 5000, 0, 'P'); assert.strictEqual(kind(r), 'refuel', 'as long as it is there'); say(r, 412, false); r.run(200, 0, 'P'); assert.strictEqual(kind(r), null);
        } finally { r.eng.stop(); }
        r = begin(); try { say(r, 77, true); assert.strictEqual(kind(r), null, 'another message'); say(r, 412, true); assert.strictEqual(kind(r), 'refuel'); r.st.set('alertFuel', false); assert.strictEqual(kind(r), null, 'switched off'); r.st.set('alertFuel', true); assert.strictEqual(r.eng.teachRefuel(), ''); assert.strictEqual(r.eng.refuelState().known, false); assert.strictEqual(kind(r), null, 'forgotten'); } finally { r.eng.stop(); }
    },
    async 'errors: one alone changes nothing and the loop goes on; three hand over for a moment'() {
        const r = rig();
        r.show();
        assert.strictEqual(r.eng.out.shown, true);
        r.eng.out.throwNext = true;
        const real = r.eng._tick.bind(r.eng);
        let ticks = 0;
        r.eng._tick = () => { ticks++; real(); };
        r.eng._schedule(0);
        await sleep(150);
        r.eng.stop();
        assert.ok(ticks >= 2, 'the loop went on after the throw (' + ticks + ' ticks)');
        assert.strictEqual(r.eng.guard.count(), 1);
        assert.strictEqual(r.eng.decision.show, true);
        const q = rig(), bad = q.eng.guard.guard('x', () => { throw new Error('x'); }); q.show(); bad(); bad(); q.go(10); assert.strictEqual(q.eng.out.shown, true); bad(); assert.strictEqual(q.eng.out.shown, false); q.go(10); assert.strictEqual(q.eng.decision.reason, 'error');
    },
    'the test pattern gives way like the theme (a Check Control message, BMW display now)'() {
        const r = rig();
        r.show(0, 'P');
        assert.strictEqual(r.eng.testPattern(true), '');
        r.run(C.TIMING.showHoldMs + 200, 0, 'P');
        assert.strictEqual(r.eng.out.test, true);
        assert.strictEqual(r.eng.out.shown, false, 'the theme itself is hidden under the pattern');
        r.feed('de.bmw.infotainment.KombiInterface_2', 'newCCMessage', { ccId: 31 });
        r.go(10);
        assert.strictEqual(r.eng.decision.reason, 'cc');
        assert.strictEqual(r.eng.out.test, false);
        r.run(C.TIMING.ccHoldMs + C.TIMING.showHoldMs + 200, 0, 'P');
        assert.strictEqual(r.eng.out.test, true);
        r.eng.restore();
        assert.strictEqual(r.eng.out.test, false);
    },
    'Check Control: an id that becomes active is new; "active" blocks until INAKTIV'() {
        const r = rig();
        r.feed(CCM, 'basicList', [{ ccmId: 7, activeState: 'AKTIV' }]);    // the first list is the baseline
        r.show();
        assert.strictEqual(r.eng.decision.show, true, 'a message active at start is not new');
        r.feed(CCM, 'basicList', [{ ccmId: 9, activeState: 'AKTIV' }]);
        r.go(10);
        assert.strictEqual(r.eng.decision.reason, 'cc');
        r.run(C.TIMING.ccHoldMs + C.TIMING.showHoldMs + 200, 52);
        assert.strictEqual(r.eng.decision.show, true);
        r.feed(CCM, 'basicList', [{ ccmId: 9, activeState: 'INAKTIV' }, { ccmId: 9, activeState: 'AKTIV' }]);   // off and on again
        r.go(10);
        assert.strictEqual(r.eng.decision.show, true, 'BMW has just shown it'); r.run(C.TIMING.ccAgainMs, 52); r.feed(CCM, 'basicList', [{ ccmId: 9, activeState: 'INAKTIV' }, { ccmId: 9, activeState: 'AKTIV' }]); r.go(10);
        assert.strictEqual(r.eng.decision.reason, 'cc', 'ten minutes later it is new');
        const a = rig({ ccGuard: 'active' });
        a.show();
        a.feed(CCM, 'basicList', [{ ccmId: 4, activeState: 'AKTIV' }]);
        a.run(C.TIMING.ccHoldMs + 200, 52);
        assert.strictEqual(a.eng.decision.reason, 'cc', 'still active');
        a.feed(CCM, 'basicList', [{ ccmId: 4, activeState: 'INAKTIV' }]);
        a.run(C.TIMING.showHoldMs + 200, 52);
        assert.strictEqual(a.eng.decision.show, true, 'an inactive entry does not block');
    },
    'Check Control: Luma is back soon after a short message has gone, and at once after BMW gives the panel back; the longer wait can be chosen'() {
        const T = C.TIMING, r = rig(); r.show(); r.feed(CCM, 'basicList', [{ ccmId: 7, activeState: 'INAKTIV' }]);
        r.feed(CCM, 'basicList', [{ ccmId: 9, activeState: 'AKTIV' }]); r.run(1000, 52); assert.strictEqual(r.eng.decision.reason, 'cc');
        r.feed(CCM, 'basicList', [{ ccmId: 9, activeState: 'INAKTIV' }]); r.run(T.ccLeastMs - 1500, 52); assert.strictEqual(r.eng.decision.show, false, 'at least a few seconds');
        r.run(500 + T.quickHoldMs + 400, 52); assert.strictEqual(r.eng.decision.show, true);
        const l = rig({ ccGuard: 'long' }); l.show(); l.feed(CCM, 'basicList', [{ ccmId: 7, activeState: 'INAKTIV' }]); l.feed(CCM, 'basicList', [{ ccmId: 9, activeState: 'AKTIV' }]);
        l.run(T.ccLongMs - 500, 52); assert.strictEqual(l.eng.decision.reason, 'cc'); l.run(500 + T.showHoldMs + 200, 52); assert.strictEqual(l.eng.decision.show, true);
    },
    'newCCMessage: the same message read again (the provider came back) is not new'() {
        const r = rig();
        r.show();
        r.feed('de.bmw.infotainment.KombiInterface_2', 'newCCMessage', { ccId: 31 });
        r.go(10);
        assert.strictEqual(r.eng.decision.reason, 'cc');
        r.run(C.TIMING.ccHoldMs, 52);
        r.feed('de.bmw.infotainment.KombiInterface_2', 'newCCMessage', { ccId: 31 });
        r.run(C.TIMING.showHoldMs + 200, 52);
        assert.strictEqual(r.eng.decision.show, true);
        r.feed('de.bmw.infotainment.KombiInterface_2', 'newCCMessage', { ccId: 32 });
        r.go(10);
        assert.strictEqual(r.eng.decision.reason, 'cc');
    },
    'the kill file: a data folder that cannot be checked counts as found'() {
        const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mt-en-')), 'not-a-folder');
        fs.writeFileSync(file, '');
        const r = rig({}, file);                       // <file>/DISABLE: ENOTDIR, not ENOENT
        r.eng.killPath = path.join(file, C.FILES.kill);
        r.eng._checkKill();
        assert.strictEqual(r.eng.killed, true);
        const ok = rig({}, path.dirname(file));
        ok.eng.killPath = path.join(path.dirname(file), C.FILES.kill);
        ok.eng._checkKill();
        assert.strictEqual(ok.eng.killed, false);
        fs.writeFileSync(ok.eng.killPath, '');
        ok.eng._checkKill();
        assert.strictEqual(ok.eng.killed, true);
        fs.unlinkSync(ok.eng.killPath); fs.unlinkSync(file); fs.rmdirSync(path.dirname(file));
    },
    'the watchdog switched off while shown: the armed fade is stopped'() {
        const r = rig();
        r.show();
        assert.ok(r.eng.out.wd.indexOf(true) >= 0);
        r.eng.out.wd = [];
        r.st.set('watchdog', false);
        assert.deepStrictEqual(r.eng.out.wd, [false]);
        r.run(500, 52);
        assert.strictEqual(r.eng.out.wd.indexOf(true), -1);
    },
    'BMW display now holds through a mode missing for a moment; a new mode ends it'() {
        const r = rig();
        r.show();
        r.eng.restore();
        r.feed(FES, 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: 0 });   // none for a moment
        r.go(10);
        r.feed(FES, 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: 1 });   // SPORT again
        r.go(10);
        assert.strictEqual(r.eng.restoreOn, true);
        r.feed(FES, 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: 2 });   // SPORT+
        r.go(10);
        assert.strictEqual(r.eng.restoreOn, false);
    },
    'gear: an invalid statusGearboxDrive stage hands over to DataPowerTrain2 (no old letter stays)'() {
        const r = rig();
        r.feed(VI, 'DataPowerTrain2', { statusGearSelectionDrive: 3 });                 // P
        r.feed(VI, 'statusGearboxDrive', { statusActualStageDrive: 'D', statusActualGearDrive: 'G1' });
        assert.strictEqual(r.eng.tele.get('stage'), 'D');
        r.feed(VI, 'statusGearboxDrive', { statusActualStageDrive: 'SIGNAL_UNGUELTIG', statusActualGearDrive: 'SIGNAL_UNGUELTIG' });
        assert.strictEqual(r.eng.tele.get('stage'), 'P');
        r.feed(VI, 'DataPowerTrain2', { statusGearSelectionDrive: 2 });                 // R
        assert.strictEqual(r.eng.tele.get('stage'), 'R');
    },
    'demo and test pattern need P or N: no gear known is not parked'() {
        const r = rig();
        r.drive(0);
        r.go(10);
        assert.notStrictEqual(r.eng.startDemo(), '');
        r.drive(0, 'P');
        r.go(10);
        assert.strictEqual(r.eng.startDemo(), '');
    },
    'the clock runs on from the cluster\'s last time; night stays through "no change"'() {
        const r = rig();
        r.feed('de.bmw.infotainment.KombiIF', 'statusShowTimeDate', { displayHour: 7, displayMinute: 59, displaySecond: 30, statusDisplayClockTimeDate: 1 });
        r.go(45000);
        assert.deepStrictEqual(r.eng._snap(r.now()).clock, { h: 8, m: 0 });
        r.feed('de.bmw.infotainment.vehicle.Vehicle', 'statusDayNightChangeOver', { dayNightChangeOver: 'NACHT' });
        r.feed('de.bmw.infotainment.vehicle.Vehicle', 'statusDayNightChangeOver', { dayNightChangeOver: 'KEINE_AENDERUNG' });
        assert.strictEqual(r.eng.tele.get('dayNight'), 'night');
    },
    'tyres: the unit from an inflated tyre holds, so a flat one reads (and temperatures follow psi)'() {
        const r = rig();
        const P = 'de.bmw.infotainment.vehicle.TPMS';
        r.feed(P, 'statusTyrePressure', { actualValuePressureTyreFLH: 25, actualValuePressureTyreFRH: 25, actualValuePressureTyreRLH: 26, actualValuePressureTyreRRH: 26 });
        r.feed(P, 'statusTyrePressure', { actualValuePressureTyreFLH: 25, actualValuePressureTyreFRH: 3, actualValuePressureTyreRLH: 26, actualValuePressureTyreRRH: 26 });
        assert.strictEqual(r.eng.tele.get('tyreP').FR, 0.3);
        const p = rig();
        p.feed(P, 'statusTyrePressure', { actualValuePressureTyreFLH: 360 });           // 36 psi
        p.feed(P, 'statusTyreTemperature', { actualValueTemperatureTyreFLH: 120 });      // 80 F
        assert.ok(Math.abs(p.eng.tele.get('tyreT').FL - 26.67) < 0.01);
    },
    async 'signals: a value that comes by itself ends the getter\'s back-off (no stale speed after a provider returns)'() {
        const { Signals } = require(A + 'mt_signals');
        const handlers = {};
        let fail = true, asked = 0;
        const source = { watch: (iface, inst, h) => {
            handlers[iface] = h;
            return Promise.resolve({ available: true, proxy: { getValue: () => { asked++; return fail ? Promise.reject(new Error('gone')) : Promise.resolve({ speedVehicleCentreOfGravity: 0 }); } }, shutdown: () => Promise.resolve() });
        } };
        const got = [];
        const sig = new Signals({ source, log: quiet, onSignal: (i, f, v, polled) => got.push(polled ? 'poll' : 'note') });
        await sig.start();
        for (let i = 0; i < 3; i++) { sig.poll('speed', 1000 + i); await sleep(5); }     // three failures: backing off 2 s
        fail = false;
        const before = asked;
        sig.poll('speed', 1100); await sleep(5);
        assert.strictEqual(asked, before, 'backing off');
        handlers[V2].statusCarSpeed2({ speedVehicleCentreOfGravity: 0 });                 // the provider is back
        sig.poll('speed', 1200); await sleep(5);
        assert.strictEqual(asked, before + 1, 'asked again at once');
        assert.deepStrictEqual(got.slice(-2), ['note', 'poll']);
        sig.stop();
    },
    'a value that stops coming: asked for, and a dash only from a car that has answered such a question before'() {
        const r = rig(), eng = r.eng, asked = [], oil = () => eng._snap(r.now()).oil; eng.sig = { poll: (k) => asked.push(k), want() {}, stop() {}, status: () => ({}) };
        const hot = (polled) => eng._signal(CDS, 'statusEngineTemperature', { temperatureEngineDrive: 140, temperatureEngineOilDrive: 150 }, polled);
        r.show(); hot(); asked.length = 0; r.run(9000, 60, 'D'); assert.ok(asked.indexOf('temps') < 0); r.run(4000, 60, 'D'); assert.ok(asked.indexOf('temps') >= 0, 'quiet for 10 s: asked for');
        r.run(60000, 60, 'D'); assert.strictEqual(oil(), 102, 'this car never answers: its silence may mean that nothing changed');
        hot(true); r.run(29000, 60, 'D'); assert.strictEqual(oil(), 102); r.run(2000, 60, 'D'); assert.strictEqual(oil(), null, 'it has answered before: now the value is lost'); assert.ok(eng._snap(r.now()).speed > 50);
        hot(); r.run(200, 60, 'D'); assert.strictEqual(oil(), 102, 'and back at once'); const n = asked.filter((k) => k === 'temps').length; r.run(30000, 60, 'D'); assert.ok(asked.filter((k) => k === 'temps').length - n <= 3, 'not again and again');
    },
    'boost: asked for while the car has sent no good one, read in the car\'s own unit, and the page says what came'() {
        const FES = 'de.bmw.infotainment.drivingexcitement.FES', VEH = 'de.bmw.infotainment.vehicle.Vehicle', r = rig(), eng = r.eng, asked = [], boost = () => eng._snap(r.now()).boost; eng.sig = { poll: (k) => asked.push(k), want() {}, stop() {}, status: () => ({}) };
        const send = (raw, polled) => eng._signal(FES, 'statusSwitchDriveDynamicSport2', { displayBoostPressure: raw }, polled); r.show();
        send(255); r.run(6000, 60, 'D'); const n = asked.filter((k) => k === 'boost').length; assert.ok(n >= 2 && n <= 5, 'asked ' + n + ' times in 6 s'); assert.strictEqual(boost(), null); assert.deepStrictEqual(eng.status().boost, { n: 1, raw: 255, most: null, unit: null, engine: null });
        send(100, true); assert.strictEqual(boost(), 1); eng._signal(VEH, 'statusNewCurrentUnitsStatusExt', { unitOfMeasurementAirPressure: 3 }); assert.ok(Math.abs(boost() * 14.5038 - 10) < 0.01, 'the unit came after it'); assert.strictEqual(eng.status().boost.most, 100);
    },
    async 'boost from the engine\'s unit: only with its setting, only while a gauge shows it, and never in the place of the car\'s own'() {
        const FES = 'de.bmw.infotainment.drivingexcitement.FES', r = rig(), eng = r.eng, asked = []; let made = 0; eng.sig = { poll() {}, want() {}, stop() {}, status: () => ({}) };
        eng.dmeLink = () => { made++; return { error: null, init: () => Promise.resolve(), cancel() {}, physical: (e, sid, d) => { asked.push(d[1]); return Promise.resolve(sid === 0x22 && d[1] === 0x33 ? [0x62, 0xF4, 0x33, 100] : sid === 0x22 && d[1] === 0x0B ? [0x62, 0xF4, 0x0B, 150] : null); } }; };
        const go = async (n) => { for (let i = 0; i < n; i++) { r.run(100, 60, 'D'); await new Promise((q) => setTimeout(q, 1)); } }; let shows = true; eng._showsBoost = () => shows;
        r.show(); eng._signal(FES, 'statusSwitchDriveDynamicSport2', { displayBoostPressure: 255 }); await go(20); assert.strictEqual(made, 0, 'off as delivered: no link at all');
        eng.settings.set('dmeBoost', true); await go(20); assert.strictEqual(eng._snap(r.now()).boost, 0.5); assert.ok(/0\.50 bar/.test(eng.status().boost.engine));
        shows = false; await go(3); const n = asked.length; await go(20); assert.strictEqual(asked.length, n); assert.strictEqual(eng._snap(r.now()).boost, null); shows = true;
        eng._signal(FES, 'statusSwitchDriveDynamicSport2', { displayBoostPressure: 20 }); await go(3); assert.strictEqual(eng._snap(r.now()).boost, 0.2, 'the car\'s own comes first'); eng.stop();
    },
    'BMW takes the panel for a moment: the theme stays ready behind it and is back the moment BMW is done, with the car\'s newest values; the status says who has it'() {
        const r = rig(); r.show(); const o = r.eng.out, real = o.state; let by = null, views = 0; o.state = () => (by ? { link: 'ready', target: by, holder: 'stock', targetReason: by, layerError: '', quarantine: '' } : real.call(o)); o.apply = () => { views++; return 0; };
        ['parked', 'waiting'].forEach((w) => {
            by = w; r.run(1200, 52, 'D'); assert.strictEqual(o.shown, true, 'it still asks'); assert.ok(views >= 10, 'and is drawn'); let s = r.eng.status(); assert.deepStrictEqual([s.showing, s.reason], [false, 'held']);
            by = null; views = 0; r.run(100, 60, 'D'); s = r.eng.status(); assert.deepStrictEqual([o.shown, s.showing, s.gaveBack[s.gaveBack.length - 1].why, s.gaveBack[s.gaveBack.length - 1].ms], [true, true, 'held', 1200], 'no wait of its own'); r.run(3000, 60, 'D');
        });
        // what comes first still comes first: a speed that stops, and a red message
        by = 'waiting'; r.run(500, 52, 'D'); for (let i = 0; i < 80; i++) r.go(100); assert.strictEqual(o.shown, false, 'without a speed it lets go'); by = null; r.run(5000, 52, 'D'); assert.strictEqual(o.shown, true);
        // for very long: it lets go, and asks again later
        by = 'waiting'; r.run(C.TIMING.takenMs + 500, 52, 'D'); assert.deepStrictEqual([o.shown, r.eng.decision.reason], [false, 'held']); by = null; r.run(5000, 52, 'D'); assert.strictEqual(o.shown, false); r.run(7000, 52, 'D'); assert.strictEqual(o.shown, true);
    },
    'Luma held up for a moment does not hand the cluster to BMW; a speed that really stops does'() {
        const r = rig(), eng = r.eng; r.show(); r.run(1500, 60, 'D'); assert.strictEqual(eng.decision.show, true);
        r.go(1800); assert.strictEqual(eng.decision.show, true, 'it was Luma that stood still'); r.run(2000, 60, 'D'); assert.strictEqual(eng.decision.show, true);
        r.go(1800); for (let i = 0; i < 50; i++) r.go(100); assert.strictEqual(eng.decision.show, false, 'and still no word from the car');
        const q = rig(); q.show(); q.run(1000, 60, 'D'); for (let i = 0; i < 52; i++) q.go(100); assert.strictEqual(q.eng.decision.show, false);
    },
    'iD7 Track keeps the cluster for BMW\'s messages and makes room for them; a red one, or the setting off, gives all of it'() {
        const K2 = 'de.bmw.infotainment.KombiInterface_2', on = (r) => [r.eng.decision.show, r.eng._noteNow(r.now())], start = (o) => { const r = rig(Object.assign({ modeSport: 'boomerang' }, o)); r.show(); r.run(1000, 52); return r; };
        const r = start(); assert.deepStrictEqual(on(r), [true, false]); r.feed(K2, 'newCCMessage', { ccmId: 31 }); r.feed(CCM, 'basicList', [{ ccmId: 31, activeState: 'AKTIV' }]); r.go(10); assert.deepStrictEqual(on(r), [true, true]);
        r.run(2000, 52); r.feed(CCM, 'basicList', [{ ccmId: 31, activeState: 'INAKTIV' }]); r.run(1000, 52); assert.deepStrictEqual(on(r), [true, true], 'a few seconds at least'); r.run(1500, 52); assert.deepStrictEqual(on(r), [true, false]);
        r.feed(CCM, 'basicList', [{ ccmId: 32, activeState: 'AKTIV' }]); r.run(14000, 52); assert.deepStrictEqual(on(r), [true, true]); r.run(1500, 52); assert.deepStrictEqual(on(r), [true, false]);
        const q = start(); q.feed(K2, 'ccList', [{ cCIdentifer: 40, cCColor: 1 }]); q.feed(K2, 'newCCMessage', { ccmId: 40 }); q.feed(CCM, 'basicList', [{ ccmId: 40, activeState: 'AKTIV' }]); q.go(10); assert.strictEqual(q.eng.decision.reason, 'cc'); q.run(9000, 52); assert.strictEqual(q.eng.decision.show, true);
        [{ bmrMessages: false }, { ccGuard: 'long' }, { modeSport: 'apex' }].forEach((o) => { const x = start(o); x.feed(K2, 'newCCMessage', { ccmId: 31 }); x.go(10); assert.strictEqual(x.eng.decision.reason, 'cc', JSON.stringify(o)); });
    },
    'a refused layer: a new connection after a moment, and not again and again'() {
        const r = rig(), eng = r.eng; r.show(); r.run(1500, 60, 'D'); const first = eng.out, bad = (o) => { o.state = () => ({ link: 'ready', target: 'idle', layerError: 'no memory', quarantine: '' }); };
        bad(first); r.run(1000, 60, 'D'); assert.strictEqual(eng.out, first); r.run(1000, 60, 'D'); assert.ok(eng.out !== first && first.stopped); r.run(1500, 60, 'D'); assert.strictEqual(eng.decision.show, true, 'the design is there');
        const second = eng.out; bad(second); r.run(3000, 60, 'D'); assert.strictEqual(eng.out, second, 'the next one waits longer'); r.run(3000, 60, 'D'); assert.notStrictEqual(eng.out, second);
    },
    'no driving mode for a moment, or one it does not know: the design stays'() {
        const r = rig(), eng = r.eng; r.show(); r.run(1500, 60, 'D'); r.feed(FES, 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: 0 }); r.run(3000, 60, 'D'); assert.strictEqual(eng.decision.show, true); assert.strictEqual(eng.design, 'mtrack');
    },
    'the clock going back does not stretch a BC peek'() {
        const { Peek } = require(A + 'mt_bc');
        const p = new Peek();
        p.press(1e9, 10000);
        assert.strictEqual(p.active(1e9 + 5000), true);
        assert.strictEqual(p.active(1e9 - 3600000), false);
        assert.strictEqual(p.left(1e9 - 3600000), 0);
    },
};
