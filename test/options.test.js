'use strict';
/* Every option of every design changes what the cluster gets: each one is chosen in turn in a running engine, and what goes out is compared. A choice
 * that does nothing (not read, not in the design's list of settings, overruled by something else) fails here by its name. Node 8 compatible. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const EventEmitter = require('events');
const A = '../apps/luma/';
const { Engine } = require(A + 'mt_engine');
const { reader } = require(A + 'mt_meridian');
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps', 'luma', 'app.json'), 'utf8'));

const IF = 'de.bmw.infotainment.', image = { width: 2, height: 2, data: Buffer.alloc(16, 200) };
const LENT = { media: { title: 'Paper Lanterns', artist: 'Mira Holt', progress: 0.4, pos: 84, len: 210, cover: { id: 3, image, colors: { a: { h: 10, s: 1 }, b: { h: 60, s: 1 } } } },
    turn: { icon: 'turnR', dist: '0.4 mi', road: 'Harbor Ave', left: '14 min · 6.2 mi', at: '11:16', lanes: null }, limit: { value: 65, us: true }, wide: false };

/** What the cluster would have: the view's values, words and hidden layers, the sheets' key, the map's place. */
function engine(over, mode, rpm) {
    const v = {}; app.settings.forEach((s) => { v[s.key] = s.default; }); Object.assign(v, over); let out = null;
    class Out extends EventEmitter { constructor(o) { super(); this.o = o; this.mapLive = false; out = this; } start() {} stop() {} sheets(get) { const T = this.o.theme || require(A + 'mt_ring'); this.key = T.artKey(get) + '|' + (T.paintKey ? T.paintKey(get) : ''); } setPreload() {} testPattern() {} watchdog() {}
        hostMap(s) { this.slot = s; this.mapLive = !!s; } apply(x) { this.view = x; return 1; } setShown(on) { this.shown = on; } state() { return { link: 'ready', target: 'shown', features: { hostMap: true }, errors: [] }; } }
    let t = 1e6; const quiet = { info() {}, warn() {}, error(m) { throw new Error(m); }, debug() {} };
    const eng = new Engine({ log: quiet, settings: { get: (k) => v[k], set: (k, x) => { v[k] = x; }, onChange() {} }, signals: null, dataDir: os.tmpdir(), now: () => t, Out, mapSocket: '/nonexistent/x' }), S = (k, x) => eng.tele.set(k, x);
    eng._lent = () => LENT; eng.started = t; eng._signal(IF + 'checkcontrol.CheckControlMaster', 'basicList', []); eng.electric = true; eng.want = v; eng.map.playing = !!over.map;
    eng.sig = { want() {}, poll() {}, stop() {}, status: () => ({}) };
    const run = (n) => { for (let i = 0; i < n; i++) { t += 100;
        const val = { speed: 109.4, rpm: rpm || 2100, stage: 'D', gear: 5, program: null, coolant: 92, oil: 100, fuelL: 20, rangeKm: 502, boost: 1.1, soc: 72, evRangeKm: 30.6, evPower: 62, outside: 7.2, odoKm: 67357, consumption: 5.68, avgSpeed: 66, tripKm: 13.2, tripMin: 12, gLat: 0.3, gLon: 0.2,
            tyreP: { FL: 2.5, FR: 2.0, RL: 2.62, RR: 2.62 }, tyreTarget: null, tyreT: { FL: 20, FR: 20, RL: 19, RR: 19 }, dayNight: 'night', mode: mode || 'comfort', modeName: mode || 'comfort', clock: { h: 17, m: 2, s: 0, at: 1e6 } };
        Object.keys(val).forEach((k) => S(k, val[k])); eng._tick(); } };
    run(25);
    const got = () => JSON.stringify([out.view.uniforms, out.view.texts, out.view.hide || 0, out.key, out.slot && out.slot.id]);
    return { got, choose(k, x) { v[k] = x; eng._setting(k); run(12); return got(); }, end: () => eng.map.stop() };
}
const byKey = {}; app.settings.forEach((s) => { byKey[s.key] = s; });
const values = (s) => (s.type === 'bool' ? [true, false] : s.type === 'choice' ? s.options.map((o) => o[0]) : s.steps);
const SHARED = ['brightness', 'nightDim', 'nightLevel', 'blackLevel', 'gearWindowX', 'carHold', 'tankLitres', 'speedCal'];
/** What has to be so before a choice can be seen at all. */
const NEEDS = {
    glassCenter: { map: true }, apexCenter: { map: true }, vistaCenter: { map: true }, brkCenter: { map: true }, brkTrackL: { brkCenter: 'track', map: true }, brkTrackR: { brkCenter: 'track', map: true }, brkCover: { brkCenter: 'media' }, glassCover: { glassCenter: 'media' }, apexCover: { apexCenter: 'media' }, apexFlipG: { apexR1: 'gforce' }, vistaCover: { vistaCenter: 'media' }, vistaMap: { vistaCenter: 'map', map: true }, vistaTurn: { vistaCenter: 'map', map: true }, vistaSharp: { vistaCenter: 'map', map: true },
    bmrL: { map: true }, bmrR: { map: true }, bmrR1: { bmrR: 'scales' }, bmrR2: { bmrR: 'scales' }, bmrFlipG: { bmrR: 'g' },
    apexSport: { mode: 'sport' }, vistaSport: { mode: 'sport' }, brkSport: { mode: 'sport' }, ringGreen: { rpm: 5800 },
};

module.exports = {
    'Ring, Glass Wing, Apex, Vista, Brackets, Boomerang: every option of every setting registers at once, also with a low tire'() {
        const dead = [];
        [['mtrack', /^ring/], ['glass', /^glass/], ['apex', /^apex/], ['vista', /^vista/], ['brackets', /^brk/], ['boomerang', /^bmr/]].forEach((d) => app.settings.filter((s) => d[1].test(s.key) || SHARED.indexOf(s.key) >= 0 || s.key === 'powertrain').forEach((s) => {
            const need = Object.assign({}, NEEDS[s.key]), mode = need.mode, rpm = need.rpm; delete need.mode; delete need.rpm;
            const e = engine(Object.assign({ modeComfort: d[0], modeSport: d[0], nightDim: 'on' }, need), mode, rpm), seen = {};
            values(s).forEach((x) => { const g = e.choose(s.key, x); if (seen[g] !== undefined) dead.push(d[0] + ' ' + s.key + ': ' + x + ' looks like ' + seen[g]); seen[g] = x; }); e.end();
        }));
        // the same on purpose: automatic is one of the two; the light sensor in the dark is always; 1 % of 68 mph and an eighth of a tank round; on the map no turn is no turn; range stands in the left box already, and nothing stands twice
        // Boomerang's scales never show one value twice: the second gives way; and with nothing electric chosen a petrol car's looks the same
        assert.deepStrictEqual(dead.filter((x) => !/^boomerang (bmrL2|bmrR[12]): |^boomerang powertrain: petrol| powertrain: hybrid looks like auto$| nightDim: on looks like auto$| speedCal: (2|5) looks | apex tankLitres|^apex tankLitres|vistaTurn: off looks like pages$|brkLowR: trip looks like range$/.test(x)), []);
    },
    'Horizon: every one of its settings reaches it'() {
        const v = {}, get = reader((k) => v[k]), all = ['unit_speed', 'unit_distance', 'unit_temp', 'unit_fuel', 'speed', 'clock', 'map', 'turns', 'cold', 'messages', 'accent', 'show_limit', 'show_range', 'show_use', 'show_temps', 'show_outside', 'show_mileage', 'show_electric', 'show_song', 'show_sum', 'welcome', 'tank_l'];
        const state = () => all.map(get).join(); app.settings.forEach((s) => { v[s.key] = s.default; });
        app.settings.filter((s) => /^mer/.test(s.key)).concat(byKey.clock24, byKey.tankLitres).forEach((s) => { const seen = {}, was = v[s.key]; values(s).forEach((x) => { v[s.key] = x; assert.ok(!seen[state()], s.key + ' ' + x); seen[state()] = 1; }); v[s.key] = was; });
    },
};
