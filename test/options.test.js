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
    const v = {}; app.settings.forEach((s) => { v[s.key] = s.default; }); v.alertTire = false; Object.assign(v, over); let out = null;      // its low tire has the turn card's place otherwise
    class Out extends EventEmitter { constructor(o) { super(); this.o = o; this.mapLive = false; out = this; } start() {} stop() {} sheets(get) { const T = this.o.theme || require(A + 'mt_ring'); this.key = T.artKey(get) + '|' + (T.paintKey ? T.paintKey(get) : ''); } setPreload() {} testPattern() {} watchdog() {}
        hostMap(s) { this.slot = s; this.mapLive = !!s; } apply(x) { this.view = x; return 1; } setShown(on) { this.shown = on; } state() { return { link: 'ready', target: 'shown', features: { hostMap: true }, errors: [] }; } }
    let t = 1e6; const quiet = { info() {}, warn() {}, error(m) { throw new Error(m); }, debug() {} };
    const eng = new Engine({ log: quiet, settings: { get: (k) => v[k], set: (k, x) => { v[k] = x; }, onChange() {} }, signals: null, dataDir: os.tmpdir(), now: () => t, Out, mapSocket: '/nonexistent/x' }), S = (k, x) => eng.tele.set(k, x);
    eng._lent = () => LENT; eng.started = t - 30000; eng._signal(IF + 'checkcontrol.CheckControlMaster', 'basicList', []); eng.electric = true; eng.want = v; eng.map.playing = !!over.map;
    eng.sig = { want() {}, poll() {}, stop() {}, status: () => ({}) };
    const run = (n) => { for (let i = 0; i < n; i++) { t += 100;
        const val = { speed: 109.4, rpm: rpm || 2100, stage: 'D', gear: 5, program: null, coolant: 92, oil: 100, fuelL: 20, rangeKm: 502, boost: 1.1, soc: 72, evRangeKm: 30.6, evPower: 62, outside: 7.2, odoKm: 67357, consumption: 5.68, avgSpeed: 66, tripKm: 13.2, tripMin: 12, gLat: 0.3, gLon: 0.2,
            tyreP: { FL: 2.5, FR: 2.0, RL: 2.62, RR: 2.62 }, tyreTarget: null, tyreT: { FL: 20, FR: 20, RL: 19, RR: 19 }, dayNight: 'night', mode: mode || 'comfort', modeName: mode || 'comfort', clock: { h: 17, m: 2, s: 0, at: 1e6 } };
        Object.keys(val).forEach((k) => S(k, val[k])); eng._tick(); } };
    run(25);
    const got = () => JSON.stringify([out.view.uniforms, out.view.texts, out.view.hide || 0, out.key, out.slot && out.slot.id]);
    return { v, eng, run, got, choose(k, x) { v[k] = x; eng._setting(k); run(12); return got(); }, end: () => eng.map.stop() };
}
const byKey = {}; app.settings.forEach((s) => { byKey[s.key] = s; });
const values = (s) => (s.type === 'bool' ? [true, false] : s.type === 'choice' ? s.options.map((o) => o[0]) : s.steps.length > 24 ? s.steps.filter((v, i) => i % 5 === 0) : s.steps);      // one liter more in the tank is less than a pixel in some gauges
const SHARED = ['brightness', 'nightDim', 'nightLevel', 'blackLevel', 'gearWindowX', 'carHold', 'tankLitres', 'speedCal'];
/** What has to be so before a choice can be seen at all. */
const NEEDS = {
    apexCenter: { map: true }, vistaCenter: { map: true }, apexCover: { apexCenter: 'media' }, apexFlipG: { apexR1: 'gforce' }, vistaCover: { vistaCenter: 'media' }, vistaMap: { vistaCenter: 'map', map: true }, vistaTurn: { vistaCenter: 'map', map: true }, vistaSharp: { vistaCenter: 'map', map: true },
    msportCenter: { map: true }, msportOnMap: { map: true },
    bmrL: { map: true }, bmrR: { map: true }, bmrL1: { bmrL: 'scales' }, bmrL2: { bmrL: 'scales' }, bmrFlipG: { bmrR: 'g' },
    apexSport: { mode: 'sport' }, vistaSport: { mode: 'sport' }, ringGreen: { rpm: 5800 }, bmrShift: { rpm: 5800 }, bmrGRange: { bmrR: 'g' }, bmrWait: { bmrR: 'map' }, mwingCenter: { map: true }, slantLeft: { map: true }, mwingTurn: { mwingCenter: 'map', map: true }, slantTurn: { slantLeft: 'map', map: true }, galleryCenter: { map: true }, galleryTires: { galleryCenter: 'tires' }, id8driveCenter: { map: true }, id8driveTires: { id8driveCenter: 'tires' }, id8driveTurn: { id8driveCenter: 'map', map: true }, galleryTurn: { galleryCenter: 'map', map: true },
};

module.exports = {
    'Ring, Apex, Vista, iD7 Track, iD8 Road View: every option of every setting registers at once, also with a low tire'() {
        const dead = [];
        [['mtrack', /^ring/], ['apex', /^apex/], ['vista', /^vista/], ['boomerang', /^bmr/], ['mwing', /^mwing/], ['slant', /^slant/], ['gallery', /^gallery|^mer(Speed|Dist|Temp)Unit/], ['id8drive', /^id8drive|^mer(Speed|Temp|Dist)Unit/], ['msport', /^msport|^mer(Speed|Temp|Dist)Unit/]].forEach((d) => app.settings.filter((s) => d[1].test(s.key) || SHARED.indexOf(s.key) >= 0 || s.key === 'powertrain').forEach((s) => {
            const need = Object.assign({}, NEEDS[s.key]), mode = need.mode, rpm = need.rpm; delete need.mode; delete need.rpm;
            const e = engine(Object.assign({ modeComfort: d[0], modeSport: d[0], nightDim: 'on' }, need), mode, rpm), seen = {};
            values(s).forEach((x) => { const g = e.choose(s.key, x); if (seen[g] !== undefined) dead.push(d[0] + ' ' + s.key + ': ' + x + ' looks like ' + seen[g]); seen[g] = x; }); e.end();
        }));
        // the same on purpose: automatic is one of the two; the light sensor in the dark is always; 1 % of 68 mph and an eighth of a tank round; on the map no turn is no turn
        // with nothing electric chosen a petrol car's looks the same
        assert.deepStrictEqual(dead.filter((x) => !/^boomerang bmrOn|^mwing mwingOn|^slant slantOn|^gallery galleryOn|^id8drive id8driveOn|^msport msportOn(Media|Engine|Sport|Trip|G|Tires|Setup|Clean)|^boomerang bmrFloor: white looks like match$|^boomerang bmrWing: match looks like grey$|^boomerang bmrMessages|^(boomerang|msport) powertrain: petrol| powertrain: hybrid looks like auto$| nightDim: on looks like auto$| speedCal: (2|5) looks | apex tankLitres|^apex tankLitres|^id8drive tankLitres|vistaTurn: off looks like pages$|(mwing|slant|gallery|id8drive|msport)Turn: off looks like near$|^(gallery gallery|id8drive id8drive|msport msport)Right: revs looks like auto$|^(gallery gallery|id8drive id8drive|msport msport)Units: us looks like set$/.test(x)), []);
    },
    'two places that must differ: the new choice always counts, and the other place gets what this one had'() {
        const pair = (d, a, b, x, more) => { const e = engine(Object.assign({ modeComfort: d, modeSport: d }, more)), was = [e.v[a], e.v[b]]; e.choose(b, x); const now = [e.v[a], e.v[b]]; e.end(); return [was, now]; };
        assert.deepStrictEqual(pair('boomerang', 'bmrL', 'bmrR', 'tires'), [['tires', 'scales'], ['scales', 'tires']]); assert.deepStrictEqual(pair('boomerang', 'bmrL', 'bmrR', 'g'), [['tires', 'scales'], ['tires', 'g']]);
        assert.deepStrictEqual(pair('boomerang', 'bmrR1', 'bmrR2', 'coolant'), [['coolant', 'boost'], ['boost', 'coolant']]);
    },
    'the BC button: every page and every widget has its turn in every design, right, left, both or the designs themselves'() {
        const cycle = (set, look, n) => { const e = engine(Object.assign({ map: true, bcMode: 'mtrack' }, set)), seen = {}; for (let i = 0; i < n; i++) { e.eng.simulateBc(); e.run(30); seen[look(e.eng)] = 1; } const errors = e.eng.guard.count(); e.end(); assert.strictEqual(errors, 0); return Object.keys(seen).sort(); };
        const lists = { msport: require(A + 'mt_msport_state').PAGES, id8drive: require(A + 'mt_id8drive_state').PAGES, gallery: require(A + 'mt_gallery_state').PAGES, slant: require(A + 'mt_slant_state').PAGES, mwing: require(A + 'mt_mwing_state').CENTERS, apex: require(A + 'mt_apex_state').CENTERS, vista: require(A + 'mt_vista_state').CENTERS, boomerang: require(A + 'mt_boomerang_state').WIDGETS.filter((w) => w !== 'none' && w !== 'tires') };      // the tires stand at the left
        Object.keys(lists).forEach((d) => { const first = { apex: 'apexCenter', vista: 'vistaCenter', boomerang: 'bmrR', mwing: 'mwingCenter', slant: 'slantLeft', gallery: 'galleryCenter', id8drive: 'id8driveCenter', msport: 'msportCenter' }[d]; byKey[first].options.map((o) => o[0]).filter((x) => x !== 'none' && !(d === 'boomerang' && x === 'tires')).forEach((f) => assert.deepStrictEqual(cycle({ modeComfort: d, [first]: f }, (e) => e[d].shown, lists[d].length), lists[d].slice().sort(), d + ' from ' + f)); });
        assert.deepStrictEqual(cycle({ modeComfort: 'mtrack' }, (e) => e.ring.panel.shown, 3), ['map', 'off', 'trip']);
        [['mtrack', 'ringLT'], ['apex', 'apexR1'], ['vista', 'vistaLeft'], ['boomerang', 'bmrL']].forEach((x) => { const all = byKey[x[1]].options.map((o) => o[0]).filter((q) => q !== 'none' && !(x[1] === 'bmrL' && q === 'scales')).sort(); assert.deepStrictEqual(cycle({ modeComfort: x[0], bcMode: 'left' }, (e) => e.get(x[1]), all.length), all, x[1]); });
        // iD7 Track's widgets that are switched off are passed over, at the right and at the left; with one left it stays, with none nothing breaks
        const off = { bmrOnG: false, bmrOnSetup: false, bmrOnCell: false, bmrOnValues: false, bmrOnMap: false }; assert.deepStrictEqual(cycle(Object.assign({ modeComfort: 'boomerang' }, off), (e) => e.boomerang.shown, 9), ['media', 'scales', 'trip']); assert.deepStrictEqual(cycle(Object.assign({ modeComfort: 'boomerang', bcMode: 'left' }, off), (e) => e.get('bmrL'), 9), ['media', 'tires', 'trip']);
        const most = Object.assign({ modeComfort: 'boomerang', bmrOnTires: false, bmrOnTrip: false, bmrOnMedia: false }, off); assert.deepStrictEqual(cycle(most, (e) => e.boomerang.shown, 4), ['scales']); ['mtrack', 'left', 'both'].forEach((bcMode) => assert.deepStrictEqual(cycle(Object.assign({}, most, { bmrOnScales: false, bcMode }), (e) => e.boomerang.shown, 4), ['none']));
        // one side only changes, and nothing stands at both on the way: also with *in turn*, with a map that is not there, and from the same scales at both
        const both = (set) => cycle(Object.assign({ modeComfort: 'boomerang' }, set), (e) => e.boomerang.shownLeft + ' ' + e.boomerang.shown, 12).map((q) => q.split(' '));
        ['mtrack', 'both', 'left'].forEach((bcMode) => [{}, { bmrL: 'scales' }, { bmrL: 'media', bmrR: 'tires' }, { map: false, bmrL: 'map' }, { bmrR: 'map', map: false }].forEach((set) => { const seen = both(Object.assign({ bcMode }, set)), still = bcMode === 'left' ? 1 : 0; seen.forEach((q) => assert.notStrictEqual(q[0], q[1], bcMode + JSON.stringify(set))); assert.strictEqual(Object.keys(seen.reduce((o, q) => { o[q[still]] = 1; return o; }, {})).length, 1, bcMode + JSON.stringify(set) + JSON.stringify(seen)); assert.ok(seen.length > 5); }));
        assert.deepStrictEqual(cycle({ modeComfort: 'boomerang', bcMode: 'theme' }, (e) => e.design, 11), ['apex', 'boomerang', 'gallery', 'id8drive', 'msport', 'mtrack', 'mwing', 'slant', 'vista']); assert.deepStrictEqual(cycle({ modeComfort: 'boomerang', bcMode: 'off' }, (e) => e.boomerang.shown, 4), ['scales']);
    },
    'Horizon: every one of its settings reaches it'() {
        const v = {}, get = reader((k) => v[k]), all = ['unit_speed', 'unit_distance', 'unit_temp', 'unit_fuel', 'speed', 'clock', 'map', 'map_size', 'turns', 'cold', 'messages', 'accent', 'show_limit', 'show_range', 'show_use', 'show_temps', 'show_outside', 'show_mileage', 'show_electric', 'show_song', 'show_sum', 'welcome', 'tank_l'];
        const state = () => all.map(get).join(); app.settings.forEach((s) => { v[s.key] = s.default; });
        app.settings.filter((s) => /^mer/.test(s.key)).concat(byKey.clock24, byKey.tankLitres).forEach((s) => { const seen = {}, was = v[s.key]; values(s).forEach((x) => { v[s.key] = x; assert.ok(!seen[state()], s.key + ' ' + x); seen[state()] = 1; }); v[s.key] = was; });
    },
};
