'use strict';
/* The Meridian design inside Luma: which design a driving mode gets, that only one is ever connected, and that Luma's
 * guards stand over both. The design itself is checked on its bench (node bench/test.js). Node 8 compatible. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const A = '../apps/luma/';
const { Engine } = require(A + 'mt_engine');
const { offsetOf, reader } = require(A + 'mt_meridian');
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps', 'luma', 'app.json'), 'utf8'));
const V2 = 'de.bmw.infotainment.vehicle.Vehicle2', CDS = 'de.bmw.infotainment.vehicle.CDS', FES = 'de.bmw.infotainment.drivingexcitement.FES';
const quiet = { info() {}, warn() {}, error() {}, debug() {} };

function rig(over) {
    const v = {}, fns = [], live = [];
    app.settings.forEach((s) => { v[s.key] = s.default; });
    Object.assign(v, { modeSport: 'mtrack' }, over || {});
    const st = { get: (k) => v[k], set: (k, x) => { v[k] = x; fns.forEach((f) => f(k, x)); }, onChange: (f) => fns.push(f) };
    const Out = (name, meridian) => class {
        constructor() { this.name = name; if (meridian) this.meridian = true; this.why = ''; this.shown = false; }
        start() { live.push(this); }
        stop() { live.splice(live.indexOf(this), 1); }
        setShown(on) { this.shown = on; }
        state() { return { link: 'ready', target: 'idle', quarantine: '', layerError: '', layers: {}, errors: [] }; }
        sheets() {} setPreload() {} apply() { return 0; } watchdog() {} testPattern() {}
    };
    let t = 1e9;
    const signals = { watch: () => Promise.resolve({ available: false, shutdown: () => Promise.resolve() }) };
    const eng = new Engine({ log: quiet, settings: st, signals, dataDir: os.tmpdir(), Out: Out('ring'), MeridianOut: Out('meridian', true), now: () => t });
    eng.started = t; eng.ccSeen = true; eng._parked = () => r.parked === true; fns.push((k) => eng._setting(k));
    const r = { eng, st, live, off: false, parked: false,
        drive(kmh, rpm, mode) {
            eng._signal(V2, 'statusCarSpeed2', { speedVehicleCentreOfGravity: Math.round(kmh / 0.015625) });
            eng._signal(CDS, 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: rpm * 4 });
            if (mode) eng._signal(FES, 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: mode });
        },
        run(ms, kmh, rpm, mode) { for (let i = 0; i < ms; i += 100) { if (kmh !== undefined) r.drive(kmh, rpm, mode); t += 100; eng._tick(); if (eng.mer) eng.mer.carOff = () => r.off; } },
        names: () => live.map((o) => o.name + (o.shown ? '+' : '-')).join(),
        done() { eng.stop(); } };
    return r;
}

module.exports = {
    'each mode its design, one connection at a time'() {
        const r = rig();
        r.run(2000, 50, 1500, 4); assert.strictEqual(r.names(), 'meridian+');
        r.run(100, 50, 1500, 1); assert.strictEqual(r.names(), 'ring-', 'the other one is gone in the same tick');
        r.run(2000, 50, 1500, 1); assert.strictEqual(r.names(), 'ring+');
        r.run(2000, 50, 1500, 10); assert.strictEqual(r.names(), 'meridian+');
        r.run(100, 50, 1500, 7); assert.strictEqual(r.names(), 'meridian-', 'ECO PRO: BMW\'s gauges');
        r.done();
    },
    'the plug-in hybrid\'s modes: HYBRID, ELECTRIC and BATTERY CONTROL as COMFORT, its SPORT as SPORT'() {
        const r = rig();
        [17, 20, 22].forEach((m) => { r.run(2000, 50, 0, m); assert.strictEqual(r.names(), 'meridian+', 'mode ' + m); });
        r.run(2000, 50, 3000, 15); assert.strictEqual(r.names(), 'ring+');
        r.done();
    },
    'moving, a lost speed or rpm releases Meridian as it does the Ring'() {
        const r = rig();
        r.run(2000, 50, 1500, 4); assert.strictEqual(r.names(), 'meridian+');
        r.run(1200); assert.strictEqual(r.names(), 'meridian-'); assert.strictEqual(r.eng.decision.reason, 'nospeed');
        r.run(2000, 50, 1500); assert.strictEqual(r.names(), 'meridian+');
        for (let i = 0; i < 17; i++) { r.eng._signal(V2, 'statusCarSpeed2', { speedVehicleCentreOfGravity: 3200 }); r.run(100); }
        assert.strictEqual(r.eng.decision.reason, 'norpm'); assert.strictEqual(r.names(), 'meridian-');
        r.done();
    },
    'the off switch, BMW display now and a Check Control rule hold for both'() {
        const r = rig();
        r.run(2000, 50, 1500, 4);
        r.eng.restore(); r.run(100, 50, 1500); assert.strictEqual(r.names(), 'meridian-');
        r.eng.resume(); r.run(2000, 50, 1500); assert.strictEqual(r.names(), 'meridian+');
        r.eng.ccNewAt = r.eng.now(); r.run(200, 50, 1500); assert.strictEqual(r.names(), 'meridian+', 'it makes room for the message itself');
        r.st.set('merMessages', false); r.eng.ccNewAt = r.eng.now(); r.run(200, 50, 1500); assert.strictEqual(r.names(), 'meridian-', 'or gives way');
        r.st.set('enabled', false); r.run(100, 50, 1500); assert.strictEqual(r.names(), '');
        r.done();
    },
    'the demo is the Ring, and Meridian comes back after it'() {
        const r = rig();
        r.run(2000, 0, 0, 4); assert.strictEqual(r.names(), 'meridian+');
        r.parked = true; assert.ok(!r.eng.startDemo()); r.run(2000, 0, 0); assert.strictEqual(r.names(), 'ring+');
        r.eng.stopDemo('stopped'); r.run(2000, 0, 0); assert.strictEqual(r.names(), 'meridian+');
        r.done();
    },
    'the car is off and sends no mode: Meridian may greet and say goodbye, if COMFORT is its'() {
        const r = rig(); r.eng._meridian(); r.off = true; r.run(3000); assert.strictEqual(r.names(), 'meridian+'); r.done();
        const f = rig({ modeComfort: 'factory' }); f.eng._meridian(); f.off = true; f.run(3000); assert.strictEqual(f.names().indexOf('+'), -1); f.done();
    },
    'no driving mode uses it: it never listens to the phone'() {
        const o = {}; app.settings.forEach((s) => { if (/^mode/.test(s.key)) o[s.key] = 'mtrack'; });
        const r = rig(o); r.run(2000, 50, 1500, 4); assert.strictEqual(r.names(), 'ring+'); assert.strictEqual(r.eng.mer, null);
        r.st.set('modeComfort', 'meridian'); r.run(2000, 50, 1500); assert.strictEqual(r.names(), 'meridian+'); r.done();
    },
    'its settings from Luma\'s, and the time zone from the cluster\'s clock'() {
        const g = reader((k) => ({ clock24: true, merMap: false, tankLitres: 46 }[k]));
        assert.strictEqual(g('unit_speed'), 'us'); assert.strictEqual(g('clock'), '24h'); assert.strictEqual(g('map'), 'off'); assert.strictEqual(g('cold'), 'on'); assert.strictEqual(g('tank_l'), 46);
        const at = Date.UTC(2026, 11, 25, 3, 7, 30);
        assert.strictEqual(offsetOf({ h: 19, m: 7, s: 0, at }), -480); assert.strictEqual(offsetOf({ h: 8, m: 37, s: 20, at }), 330); assert.strictEqual(offsetOf(null), null);
    },
    async 'speed: a perfectly steady one is asked for, so the design stays; one that is really gone still leaves'() {
        const { Feed } = require('../apps/luma/mer_feed'), { mono } = require('../apps/luma/mer_motion');
        const RAW = (kmh) => ({ speedVehicleCentreOfGravity: Math.round(kmh / 0.015625) }), tick = () => new Promise((r) => setTimeout(r, 5));
        const make = (answer) => { const f = new Feed({ log: { info() {}, warn() {} }, cruise: { known: () => null, learned() {} }, signals: { watch: (iface, inst, h) => { if (h.statusCarSpeed2) f.say = h.statusCarSpeed2;
            return Promise.resolve({ available: true, proxy: { getValue: (name) => { f.n = (f.n || 0) + 1; return answer(name); } } }); } } }); f.start(); return f; };
        // asked after `silent` ms without a number, `word` ms after the car's last own word -> the speed 100 ms before and after the limit
        const after = async (answer, silent, word) => { const f = make(answer); await tick(); f.say(RAW(100)); f.n = 0; f.at.kmh = mono() - silent; f.told = mono() - word; f.tick(); await tick(); const age = mono() - f.at.kmh; return { f, asked: f.n, fresh: age < 200, kmh: f.speed() }; };
        const same = () => Promise.resolve(RAW(100));
        let r = await after(same, 1000, 1000); assert.strictEqual(r.asked, 1); assert.ok(r.fresh, 'the same answer keeps it'); assert.strictEqual(r.kmh, 100);
        r = await after(same, 300, 300); assert.strictEqual(r.asked, 0, 'heard a moment ago: nothing to ask');
        r = await after(same, 1000, 5100); assert.strictEqual(r.asked, 0, 'five seconds without a word of its own: not believed any more'); assert.ok(!r.fresh);
        r = await after(same, 2600, 2600); assert.strictEqual(r.kmh, null, 'gone already: an old answer does not bring it back');
        r = await after(() => Promise.resolve(RAW(98)), 1000, 4500); assert.strictEqual(r.kmh, 98); assert.ok(mono() - r.f.told < 200, 'another number is news');
        r = await after(() => Promise.reject(new Error('no answer')), 1000, 1000); assert.ok(!r.fresh); assert.strictEqual(r.f.asked.busy, false);
        r = await after(() => Promise.resolve({}), 1000, 1000); r.f.tick(); r.kmh = r.f.speed(); assert.strictEqual(r.kmh, null, 'the car says it has none: gone at once');
    },
    'choices: the accent, and what can be hidden; a temperature that is too high always shows'() {
        const Mo = require(A + 'mer_model'), o = {}; app.settings.forEach((x) => { o[x.key] = x; });
        assert.deepStrictEqual(o.merAccent.options.map((x) => x[0]), Object.keys(Mo.ACCENTS)); assert.deepStrictEqual(Mo.ACCENTS[o.merAccent.default], Mo.COLORS.COPPER);
        const car = { limit: { value: 30, us: true }, liters: 30, rangeKm: 480, average: 8, cruise: null, oil: 95, water: 92, condition: 8, doors: [], stage: 'D', tires: null, wanted: null, mileage: 40000, outside: 7, next: null, goal: { s: null, m: null, at: 0 } };
        const view = (over, c, electric) => { const v = Object.assign({}, over), feed = { car: Object.assign({}, car, c), off: null, volume: { n: null, at: 0 }, trip: { km: 0, ms: 0 }, messages: { on: () => false }, cruiseIn: () => true, resting: () => false, standing: () => false, still: () => false, rpm: () => 2000, isOff: () => false, used: () => null };
            const media = { song: { key: 'k', title: 'T', artist: 'A', radio: false }, count: 0, call: () => null, time: () => null, playing: () => true };
            return new Mo.Model({ feed, media, set: reader((k) => v[k]), offset: () => 0, map: () => ({ showing: false, there: true }), electric: electric && (() => electric), nav: { phone: () => true, next: () => null } }).view(); };
        // a hybrid's battery and electric range stand where the mileage would; a petrol car, or one that sends neither, keeps the mileage
        const E = (e, over) => { const x = view(over, {}, e); return [x.electric, !!x.mileage]; };
        assert.deepStrictEqual(E({ soc: 72.4, rangeKm: 30.6 }), [{ pct: '72', num: '19' }, false]); assert.deepStrictEqual(E({ soc: 72, rangeKm: null }), [{ pct: '72', num: '-' }, false]); assert.deepStrictEqual(E({ soc: null, rangeKm: 30.6 })[0], { pct: '', num: '19' });
        assert.deepStrictEqual([E({ soc: null, rangeKm: null }), E(null), E({ soc: 72, rangeKm: 30 }, { merElectric: false })], [[null, true], [null, true], [null, true]]); assert.strictEqual(E({ soc: 72, rangeKm: 30 }, { merDistUnit: 'metric' })[0].num, '30');
        const all = view(); ['limit', 'range', 'fuel', 'oil', 'water', 'mileage', 'outside', 'song'].forEach((k) => assert.ok(all[k], k));
        const none = view({ merLimit: false, merRange: false, merUse: false, merTemps: false, merMileage: false, merOutside: false, merSong: false }); ['limit', 'range', 'fuel', 'oil', 'water', 'mileage', 'outside', 'song'].forEach((k) => assert.strictEqual(none[k], null, k));
        const hot = view({ merTemps: false }, { oil: 131, water: 119 }); assert.strictEqual(hot.oil.color, 'amber'); assert.strictEqual(hot.water.color, 'red'); assert.strictEqual(view({}, { oil: 129 }).oil.color, ''); assert.strictEqual(view({}, { oil: 140 }).oil.color, 'red', 'the same limits as the other designs');
        assert.ok(view({ merAccent: 'emerald' }).light[1] > 190 && all.light[0] > all.light[1]);
    },
    'the phone map: its own small picture drawn larger by default, the large one only when it is asked for'() {
        const { spot, MAP } = require(A + 'mer_theme'), { PhoneMap, FULL } = require(A + 'mer_phonemap');
        assert.deepStrictEqual(spot([1088, 480], 1.3), [253, 16, 1414, 624]); assert.deepStrictEqual(spot([1088, 480], 1), [416, 88, 1088, 480]); assert.deepStrictEqual(spot(FULL, 1.3), MAP);
        const size = (get) => reader((k) => (k === 'merMapSize' ? get : undefined))('map_size'); assert.strictEqual(size(undefined), 'large'); assert.strictEqual(size('full'), 'full');
        const map = (wide) => { const m = new PhoneMap({ log: quiet, live: () => true, drawn: () => ({ at: 0, there: true }), wide: () => wide }); m.said = { state: 'showing' }; m.picture = { size: [1088, 480], how: 'sizes', why: '' }; return m; };
        assert.deepStrictEqual(map(false).now().size, [1088, 480], 'at once: it is what was asked for'); assert.strictEqual(map(true).now().size, null, 'the large one may still be on its way'); const m = map(false); m.now(); assert.deepStrictEqual(m.words(), ['on the cluster', 0]);
    },
};
