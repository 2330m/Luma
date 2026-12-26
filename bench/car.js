'use strict';
/* From Meridian by Drake1804 (GPL-3.0-or-later), changed for Luma on 2026-12-25. */
/* car.js - the pretend car. It drives the prototype's simulation (or holds a still state) and sends what the real car
 * would send: raw signal values, in the car's own scaling, at about the car's own rates, and only when they change.
 *
 *   const car = new Car({ feed, hold, down, coverDir, prototype, picture });      hold: like feed, for a value the car has and does not say
 *   car.scene('city'); car.event('call'); car.hold({ oil: 128 }); car.still({ ... });
 *   car.truth      what is really going on, in plain units: the page draws the prototype from it
 *   car.query()    the answer to the phone's turn list (queryContent) */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const I = {
  cds: 'de.bmw.infotainment.vehicle.CDS', v2: 'de.bmw.infotainment.vehicle.Vehicle2', env: 'de.bmw.infrastructure.EnvironmentalInformation',
  cond: 'de.bmw.infrastructure.VehicleCondition', info: 'de.bmw.infrastructure.VehicleInformation', kombi: 'de.bmw.infotainment.KombiIF',
  fes: 'de.bmw.infotainment.drivingexcitement.FES', fasus: 'de.bmw.infotainment.fasus.FASuS', sign: 'de.bmw.environmentalmodel.SignRecognitionFrontCamera',
  tsr: 'de.bmw.dass.TrafficSignRecognition', cc: 'de.bmw.infotainment.checkcontrol.CheckControlMaster', cc2: 'de.bmw.infotainment.KombiInterface_2',
  guide: 'de.bmw.infotainment.navigation.guiding.Guidance', carplay: 'de.bmw.infotainment.a4a.carplay.CarPlayManager', hmi: 'de.bmw.infotainment.hmi.hmimediastate.HmiMediaState',
  player: 'de.bmw.infotainment.entertainment.mediaplayer.MediaPlayer', call: 'de.bmw.infotainment.connectivity.telephony.ConnectivityAggregator', voice: 'de.bmw.infotainment.connectivity.telephony.VoiceCall',
  tpms: 'de.bmw.infotainment.vehicle.TPMS', doors: 'de.bmw.body.DoorsWindowsRoofMirrors', loud: 'org.genivi.am.commandinterface.CommandControl', lanes: 'de.bmw.infotainment.navigation.projectedmodeguiding.ProjectedModeGuiding'
};
const MPH = 0.44704, MILE = 1609.344;
const TIRE = ['FLH', 'FRH', 'RLH', 'RRH'], WANT = [2.4, 2.4, 2.7, 2.7], WAYS = { left: 'LEFT', right: 'RIGHT', straight: 'STRAIGHT_ON', slightLeft: 'SLIGHT_LEFT', slightRight: 'SLIGHT_RIGHT', uturn: 'UTURN_LEFT' };
const EU = { 25: 40, 30: 50, 35: 60, 40: 60, 45: 70, 65: 110 };

class Car {
  constructor(o) {
    this.o = o; this.feed = o.feed; this.sent = {}; this.due = {};
    const w = {}, ctx = vm.createContext({ window: w, Math, Float32Array, Uint8Array, Array, Object, String, Number, console, performance: { now: () => Date.now() } });
    ['map.js', 'sim.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(o.prototype, 'js', f), 'utf8'), ctx));
    this.w = w; this.map = new w.PhoneMap({ getContext: () => null }); this.sim = new w.Sim(this.map);
    this.us = true; this.mode = 'COMFORT'; this.app = 'apple'; this.frozen = null; this.running = true; this.missing = {}; this.shy = {}; this.songId = 0; this.own = { tires: WANT.slice(), open: [], volume: 14 };      // own: what the simulation does not have
    this.truth = {};
    this.scene('city');
    this.last = Date.now();
    this.timer = setInterval(() => this.step(), 10);
  }
  stop() { clearInterval(this.timer); }

  scene(name) { this.frozen = null; this.name = name; this.sim.reset(name); this.resend(); this.running = true; }
  event(name) { if (name === 'song') this.sim.nextSong(); if (name === 'call') this.sim.ring(); if (name === 'warn') this.sim.warn(); if (name === 'pause') this.sim.playing = !this.sim.playing;
    const o = this.own; if (name === 'tire') o.tires = o.tires[1] < 2.3 ? WANT.slice() : [2.42, 2.14, 2.7, 2.72]; if (name === 'door') o.open = o.open.length ? [] : ['FL']; if (name === 'louder') o.volume = Math.min(100, o.volume + 1); if (name === 'softer') o.volume = Math.max(0, o.volume - 1); if (name === 'off') o.off = !o.off;
  }
  hold(h) { Object.assign(this.sim.held, h); }
  still(t) { const id = this.sent.songId; this.frozen = Object.assign({}, STILL, t); this.resend(); this.sent.songId = id; }      // the head unit writes a cover once per song
  go(t) { if (this.frozen) Object.assign(this.frozen, t); }                      // from still to moving: only what is new goes to the app
  resend() { this.sent = {}; this.due = {}; }
  set(o) { if (o.us !== undefined) this.us = o.us; if (o.mode) this.mode = o.mode; if (o.app) this.app = o.app; if (o.running !== undefined) this.running = o.running; if (o.missing) { this.missing = o.missing; this.resend(); } if (o.shy) { this.shy = o.shy; this.resend(); } }

  step() {
    const now = Date.now(), dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    if (!this.frozen && this.running) { this.sim.sport = /^SPORT/.test(this.mode); this.sim.step(dt); }
    this.truth = this.frozen ? Object.assign({ us: this.us }, this.frozen) : this.look();
    this.signals(now);
  }

  /* the simulation in plain units */
  look() {
    const s = this.sim, n = s.near || s.next(), L = this.map.route.legs, leg = this.map.at(s.s).leg, mph = (L[leg] || L[1]).mph;
    const left = (s.turns[5].s + 900 - s.s + s.len * 2) % s.len + 9200, song = s.radio ? this.w.RADIO : this.w.SONGS[s.song];
    const guided = s.guided && !!n.turn, o = this.own;
    return Object.assign({ us: this.us, tires: o.tires, want: WANT, open: o.open, volume: o.volume, next: 0, wayKm: 412 + Math.floor(s.s / 1000), s: s.s, v: s.v, kmh: s.v * 3.6, rpm: s.stopped ? 0 : s.rpm, oil: s.oil, water: s.water, out: s.outside, fuel: s.fuel, rangeKm: s.fuel * 440 * 1.609344, odoKm: 39137 + s.s / 1000,
      eco: 24.8, limit: this.us ? mph : EU[mph], cruise: s.cruise ? (this.us ? s.cruise : Math.round(s.cruise * 1.609)) : 0, cruiseOn: true, phone: s.phone, map: s.phone, guided, app: this.app,
      gear: s.pos === 'P' ? 'P' : 'D' + s.gear, condition: this.name === 'cold' && s.since < 1.9 ? 8 : 10, mode: this.mode, blink: s.blink, belt: s.belt > 0,
      turn: guided ? { type: n.turn.type, road: n.turn.road, exit: n.turn.exit, big: n.turn.big, d: n.d } : null, leftM: left, leftS: left / 14.6,
      song: { title: song.title, artist: song.artist, len: song.len, art: song.art, at: s.songAt, radio: !!s.radio }, songNew: s.songNew || 0, playing: s.playing,
      call: s.call ? { name: s.call.name, t: s.call.t } : null, message: !!s.message, free: !s.guided, near: guided ? n.d : 1e9, big: !!(n.turn && n.turn.big) }, o.off ? { v: 0, kmh: 0, rpm: 0, condition: 5, gear: 'P' } : {});
  }

  /* sends a value if it changed and its time has come */
  put(now, key, every, iface, field, value, inst) {
    if (this.missing[key] || (this.due[key] || 0) > now) return;
    const s = JSON.stringify(value);
    if (this.sent[key] === s) return;
    const first = this.sent[key] === undefined; this.sent[key] = s; this.due[key] = now + every;
    (this.shy[key] && first ? this.o.hold : this.feed)(iface, field, value, inst);           // shy: it has the value and says it only when it changes, or when asked
  }

  signals(now) {
    const t = this.truth, put = (k, ms, i, f, v, inst) => this.put(now, k, ms, i, f, v, inst), r = Math.round, flutter = (on) => (on ? Math.random() * 3 - 1.5 : 0);      // a sensor never stands quite still
    put('speed', 20, I.v2, 'statusCarSpeed2', { speedVehicleCentreOfGravity: r(t.kmh / 0.015625 + flutter(t.kmh > 0.5)) });
    put('rpm', 110, I.cds, 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: r(t.rpm / 0.25 + flutter(t.rpm > 1)) });
    put('temps', 1000, I.cds, 'statusEngineTemperature', { temperatureEngineDrive: r(t.water) + 48, temperatureEngineOilDrive: r(t.oil) + 48 });
    put('out', 2000, I.env, 'ExteriorTemperature', { temperatureExterior: r((t.out + 40) * 2) });
    put('condition', 200, I.cond, 'VehicleCondition', { statusConditionVehicle: t.condition });
    put('gear', 100, I.info, 'statusGearboxDrive', { statusActualGearDrive: t.gear === 'P' ? 'N_OR_P' : 'G' + t.gear.slice(1), statusActualStageDrive: t.gear[0] });
    put('fuel', 1000, I.kombi, 'statusRangeTankStatus', { fluidLevelFuelTank: r(t.fuel * 83), range: r(t.rangeKm), mileageKilometre: Math.floor(t.odoKm) });
    put('average', 5000, I.kombi, 'statusBordcomputerAverage', { consumptionAverage1BC1: r(t.eco * 10), statusUnitOfMeasurementConsumptionBC: 'VERBRAUCH_IN_MPG_US', speedAverage1BC1: 310 });
    put('mode', 300, I.fes, 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: t.mode });
    const c = t.cruise, code = c ? ((c & 15) << 8) | (c >> 4) : 0;
    put('cruise', 200, I.fasus, 'displayDriverAssistenceSystemLongitudinalGuidance', { activeFunctionDriverAssistenceSystemLDM: c ? 'XCC_AKTIV' : 'KEINE_LAENGSDYNAMIKFUNKTION_AKTIV', displayXCC: c ? (t.cruiseOn === false ? 48 : 56) : 0, displayRequestSpeed: c ? (t.cruiseOn === false ? 6 : 10) : 0, valueRequestSpeed: code });
    const raw = (bar) => (bar === null ? 65535 : r(t.us ? bar / 0.00689476 : bar * 10)), four = (name, a) => { const v = {}; TIRE.forEach((k, i) => { v[name + k] = raw(a[i]); }); return v; };
    put('tires', 1000, I.tpms, 'statusTyrePressure', four('actualValuePressureTyre', t.tires)); put('want', 1000, I.tpms, 'statusTargetTyrePressure', four('targetPressureTyre', t.want));
    const is = (k) => (t.open.indexOf(k) >= 0 ? 1 : 0); put('doors', 100, I.doors, 'CentralLockingSystemAndPanelStatus', { statusDoorSwitchDRD: is('FL'), statusDoorSwitchPSD: is('FR'), statusDoorSwitchDRDR: is('RL'), statusDoorSwitchPSDR: is('RR'), statusTailgate: is('trunk'), statusBonnet: is('hood'), statusTailgateWindow: 0 });
    put('volume', 60, I.loud, 'volumeChanged', { sinkID: 1, volume: t.volume });
    put('way', 1000, I.kombi, 'statusBordcomputerTravelData', { wayPassed: Math.floor(t.wayKm), rideDurationHours: 9, rideDurationMinutes: 12 });
    const cls = (v) => (v ? r(v / 5) : 255); put('sign', 300, I.tsr, 'TrafficSignRecognition', { presentClassLimitSpeed: this.sent.limitV === undefined ? 255 : cls(t.limit) }); put('ahead', 300, I.fasus, 'statusNextSpeedLimitRecognition', { nextWithdrawalLimitSpeed: 255, nextClassLimitSpeed: cls(t.next) });
    const row = t.phone && t.guided && t.turn && t.turn.lanes, dir = (w) => WAYS[w]; put('lanes', 100, I.lanes, 'currentLaneGuiding', { rows: row ? [{ lanes: row.map((l) => ({ directionToFollow: l.take ? dir(l.take) : 'NONE', directionsToFollow: l.take ? [dir(l.take)] : [], otherDirections: l.ways.filter((w) => w !== l.take).map(dir), isHighlighted: !!l.take, additionalLaneInfo: 'NONE' })), recommendedCarPositionLaneIndex: Math.max(0, row.findIndex((l) => l.take)), laneMarkers: [] }] : [] }, 'Main_Instance');
    const slot = (v) => ({ type: v ? 'SPEED_LIMIT' : 'SIGNAL_UNFILLED', value: v || 0, firstSupplementalType: 'NO_SUPPLEMENTAL_SIGN', timestampSec: v ? r(now / 1000) : 0, location: { x: 30 } });
    if (!this.missing.limit && this.sent.limitV !== t.limit) { this.sent.limitV = t.limit; this.feed(I.sign, 'TrafficSignRecognitionFrontCamera', { trafficSign: [slot(t.limit), slot(0)], trafficSignRecognition: { speedLimitUnit: t.us ? 'MPH' : 'KM_H' } }); }
    // the phone
    put('phone', 100, I.carplay, 'entryButtonSetup', t.phone ? 15 : 0, 'CarPlayManagerInst1');
    const route = !!(t.phone && t.guided && t.turn);
    put('guiding', 100, I.carplay, 'projectedGuidanceActive', route, 'CarPlayManagerInst1');
    put('dest', 2000, I.guide, 'finalDestinationInfo', { travelTime: route ? r(t.leftS) : 0xffffffff }, 'Main_Instance');
    if (this.o.picture) this.o.picture(!!t.map);
    // the song: the head unit's own two lines, and CarPlay's player with title, artist, cover, state and place
    const s = t.song, id = s.title + '|' + s.artist;
    if (this.sent.songId !== id) {
      this.sent.songId = id; this.songId++;
      if (this.o.coverDir && s.art !== undefined && !this.missing.cover) {
        const from = path.join(__dirname, 'covers', s.art + '.jpg'), to = path.join(this.o.coverDir, 'cover_' + (s.radio ? 'TUNER' : 'MGU_MediaEngineWifi') + '_' + this.songId + '.jpg');
        try { fs.writeFileSync(to, fs.readFileSync(from)); } catch (e) { /* made by the bake page */ }
      }
    }
    put('hmi', 100, I.hmi, 'playerMetadata', s.radio ? { sink: 'FRONT', trackId: this.songId, uiType: 'THREE_ROWS_TEXT', firstLineText: s.title, firstLineType: 'TITLE', secondLineText: s.artist, secondLineType: 'ARTIST', threeRowText: '' }
      : { sink: 'FRONT', trackId: this.songId, uiType: 'TWO_LINES', firstLineText: s.artist, firstLineType: 'ARTIST', secondLineText: 'An album', secondLineType: 'ALBUM', threeRowText: '' }, 'HMI_CID');
    put('progress', 1000, I.hmi, 'trackProgress', { sink: 'FRONT', trackId: this.songId, elapsed: s.len ? r(s.at) : 0, total: s.len || 0, hasProgress: !!s.len }, 'HMI_CID');
    if (!s.radio) {
      put('title', 100, I.player, 'currentItemMetadata', [{ key: 'TITLE', value: { stringValue: s.title } }, { key: 'ARTIST', value: { stringValue: s.artist } }, { key: 'ALBUM', value: { stringValue: 'An album' } }], 'CarPlayMedia');
      put('state', 100, I.player, 'playerState', t.playing ? 'PLAYER_STATE_PLAY' : 'PLAYER_STATE_PAUSE', 'CarPlayMedia');
      put('time', 1000, I.player, 'currentItemTime', { elapsed: r(s.at * 1000), total: s.len * 1000 }, 'CarPlayMedia');
    }
    // calls
    put('call', 100, I.call, 'aggregatedCallState', !t.call ? 'DISCONNECTED' : t.call.t < 0 ? 'INCOMING_CALL' : 'ACTIVE_CALL');
    put('caller', 100, I.voice, 'name', t.call ? t.call.name : '', 'Call1');
    // BMW's own messages
    put('ccl', 100, I.cc, 'basicList', { list: [{ ccmId: 139, activeState: t.message ? 'AKTIV' : 'NICHT_AKTIV' }, { ccmId: 15, activeState: t.doorSays ? 'AKTIV' : 'NICHT_AKTIV' }] });
    if (this.sent.ajar !== !!t.doorSays) { this.sent.ajar = !!t.doorSays; if (t.doorSays && !this.missing.messages) this.feed(I.cc2, 'newCCMessage', { cCIdentifer: 15, cCShortName: 'Door open', cCColor: 2 }); }
    if (this.sent.msg !== !!t.message) { this.sent.msg = !!t.message; if (t.message && !this.missing.messages) this.feed(I.cc2, 'newCCMessage', { cCIdentifer: 139, cCShortName: 'Tire pressure low', cCColor: 2 }); }
  }

  /* what the phone's turn list answers */
  query() {
    const t = this.truth;
    if (!(t.phone && t.guided && t.turn) || t.app === 'waze' || this.missing.turns) return { GuidanceEventListError: 'NO_ERROR', viewContent: [{ eventsInView: [] }] };
    const n = t.turn, d = n.d, us = t.us, mi = d / MILE;
    const dist = us ? (mi >= 0.095 ? { distance: mi.toFixed(1), unit: 'MILE_US' } : { distance: String(Math.max(50, Math.round(d * 3.281 / 50) * 50)), unit: 'FEET' })
      : d >= 950 ? { distance: (d / 1000).toFixed(1), unit: 'KM' } : { distance: String(Math.max(10, Math.round(d / (d > 250 ? 50 : 10)) * (d > 250 ? 50 : 10))), unit: 'METER' };
    const road = { elements: (n.exit && !n.inText ? [{ icon: { text: n.exit, iconHandle: 1 } }] : []).concat([{ text: (n.exit && n.inText ? 'Exit ' + n.exit + ' ' : '') + n.road }]) }, base = { uid: 1, formattedDistance: dist, distanceToDestination: Math.max(0, Math.round(t.leftM - d)), description: road };
    let e;
    if (n.raw) e = { [n.raw.kind]: Object.assign({}, base, n.raw.fields) };
    else if (n.type === 'exit' || n.type === 'ramp') e = { branch: Object.assign({}, base, { branchType: n.type === 'exit' ? 'HIGHWAY_OUT_RIGHT' : 'HIGHWAY_IN_RIGHT' }) };
    else e = { intersection: Object.assign({}, base, { direction: n.type === 'left' ? 'LEFT' : 'RIGHT' }) };
    const T = n.then, D = T ? d + T.gap : 0, next = T ? [{ intersection: { uid: 2, formattedDistance: us ? { distance: (D / MILE).toFixed(1), unit: 'MILE_US' } : { distance: String(Math.round(D / 50) * 50), unit: 'METER' }, distanceToDestination: Math.max(0, Math.round(t.leftM - D)), description: { elements: [{ text: T.road || 'Mill St' }] }, direction: WAYS[T.type] } }] : [];
    return { GuidanceEventListError: 'NO_ERROR', viewContent: [{ eventsInView: [e].concat(next) }] };
  }
}

/* a still picture's starting point: an everyday drive */
const STILL = { tires: WANT, want: WANT, open: [], volume: 14, next: 0, wayKm: 412, s: 1500, v: 12.5, kmh: 45, rpm: 1650, oil: 101, water: 95, out: 6, fuel: 0.71, rangeKm: 502, odoKm: 39137, eco: 24.8, limit: 30, cruise: 0, cruiseOn: true, phone: true, map: true, guided: true, app: 'apple',
  gear: 'D5', condition: 10, mode: 'COMFORT', blink: null, belt: false, turn: { type: 'right', road: 'Harbor Ave', exit: '', big: false, d: 128 }, leftM: 13360, leftS: 740,
  song: { title: 'Paper Lanterns', artist: 'Mira Holt', len: 214, art: 0, at: 71, radio: false }, songNew: 0, playing: true, call: null, message: false, free: false, near: 128, big: false };

module.exports = { Car, STILL, I };
