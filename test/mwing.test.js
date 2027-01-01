'use strict';
/* The M-Wing design: what it says, that nothing is made up, that it fits the panel, the renderer, the dash's edge and BMW's own drawing, and how the
 * engine shows it. Node 8 compatible. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const EventEmitter = require('events');
const A = '../apps/luma/';
const C = require(A + 'mt_config');
const F = require(A + 'mt_fonts');
const G = require(A + 'mt_mwing_geom');
const W = require(A + 'mt_mwing');
const S = require(A + 'mt_mwing_state');
const Gs = require(A + 'mt_shared');
const Bt = require(A + 'mt_gauges');
const Vs = require(A + 'mt_vista_state');
const { ClusterOut } = require(A + 'mt_cluster');
const { Engine } = require(A + 'mt_engine');
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps', 'luma', 'app.json'), 'utf8'));

const quiet = { info() {}, warn() {}, error() {}, debug() {} }, near = (a, b, e) => Math.abs(a - b) <= (e || 0.01), KM = 1.609344;
const T0 = { speed: 44 * KM, stage: 'D', gear: 4, program: null, coolant: 92, oil: 98.9, fuelL: 25.76, rangeKm: 242 * KM, soc: 72, evPower: 22, outside: 14.4, modeName: 'sport', mode: 'sport' };
const signals = (over, o) => Vs.signalsOf(Object.assign({}, T0, over), Object.assign({ rpm: 4000, tankLitres: 46, limit: { value: 45, us: true } }, o));
const build = (over, o, set, more) => W.build(Object.assign({ signals: signals(over, o), page: 'clean', clock: { h: 9, m: 39 }, demo: false, night: false, get: (k) => (set || {})[k] }, more));
const say = (v) => { const o = {}; Object.keys(v.texts).forEach((k) => { if (v.texts[k].text) o[k] = v.texts[k].text; }); return o; };
const hood = (x) => { const h = C.CAR.hood; for (let i = 1; i < h.length; i++) if (x <= h[i][0]) return h[i - 1][1] + (h[i][1] - h[i - 1][1]) * (x - h[i - 1][0]) / (h[i][0] - h[i - 1][0]); return 0; };

module.exports = {
    'the values of the drawing it was made from'() {
        assert.deepStrictEqual(say(build({}, {}, { clock24: false })), { speed: '44', unit: 'mph', second: '71', secondUnit: 'km/h', gear: '4', letter: 'D', unitL: 'mph', unitR: '1/min x1000', word: 'LUMA', mode0: 'SPORT', mode1: 'HYBRID',
            clock: '9:39 am', range: '242 mi', outside: '+58 °F', limit: '45' });
        const u = build({}).uniforms; assert.ok(near(u.fuel.u_val[0], 0.56)); assert.ok(near(u.oil.u_val[0], 0.5));
        assert.ok(near(u.left.u_val[0], G.heightOf(0.22), 0.1) && near(u.right.u_val[0], G.heightOf(0.5), 0.1));
    },
    'nothing made up: a car that sends nothing gives dashes, empty gauges, no limit and no mode'() {
        S.CENTERS.forEach((page) => {
            const v = W.build({ signals: Vs.signalsOf({}, { rpm: null }), page, clock: null, get: () => undefined }), t = say(v);
            ['unit', 'secondUnit', 'unitL', 'unitR', 'word'].forEach((k) => { delete t[k]; }); Object.keys(t).forEach((k) => assert.ok(/^[-–]+$/.test(t[k]), k + ': ' + t[k])); assert.deepStrictEqual(Object.keys(t).sort(), ['clock', 'gear', 'outside', 'range', 'second', 'speed']);
            assert.deepStrictEqual([v.uniforms.left.u_val[1], v.uniforms.right.u_val[1], v.uniforms.fuel.u_val[0], v.uniforms.oil.u_val[0], v.uniforms.trap.u_wide[0], v.uniforms.sign.u_kind[0]], [0, 0, -1, -1, 0, 0]);
            Object.keys(v.uniforms).forEach((l) => Object.keys(v.uniforms[l]).forEach((u) => v.uniforms[l][u].forEach((x) => assert.ok(typeof x === 'number' && isFinite(x), l + '.' + u))));
        });
        const odd = build({ speed: Infinity, oil: NaN, fuelL: 'x', outside: NaN }, { rpm: NaN, limit: { value: NaN, us: true } }); assert.strictEqual(odd.texts.speed.text, '–'); Object.keys(odd.uniforms).forEach((l) => Object.keys(odd.uniforms[l]).forEach((u) => odd.uniforms[l][u].forEach((x) => assert.ok(isFinite(x), l + '.' + u))));
    },
    'the scales: 0 at the foot, the end at the top, always climbing; an engine that is off reads 0, not nothing'() {
        assert.deepStrictEqual([G.point(0), G.point(1)], [[G.BAND.foot, G.BAND.bot], [G.BAND.head, G.BAND.top]]); for (let i = 1; i <= 200; i++) { const p = G.point(i / 200); assert.ok(p[1] < G.point((i - 1) / 200)[1]); assert.ok(near(G.lineX(p[1]), p[0], 1e-6)); }
        assert.deepStrictEqual(build({}, { rpm: 0 }).uniforms.right.u_val, [G.BAND.bot, 1]); assert.deepStrictEqual(build({ speed: 400 }).uniforms.left.u_val, [G.BAND.top, 1]);
    },
    'in the red the gear turns red; over the limit the speed does, unless the limit is switched off'() {
        const red = [1, 0.231, 0.188, 1], gear = (rpm, set) => build({}, { rpm }, set).texts.gear.color; assert.notDeepStrictEqual(gear(5980), red); assert.deepStrictEqual(gear(6000), red); assert.deepStrictEqual(gear(5300, { redline: 5250 }), red);
        const speed = (mph, set, us) => build({ speed: mph * KM }, { limit: { value: us === false ? 70 : 45, us: us !== false } }, set).texts.speed.color; assert.notDeepStrictEqual(speed(50), red); assert.deepStrictEqual(speed(50.5), red); assert.notDeepStrictEqual(speed(90, { mwingLimit: false }), red); assert.deepStrictEqual(speed(50, {}, false), red);
        const tone = (o, k) => build(o).uniforms[k].u_tone.join(); assert.notStrictEqual(tone({ oil: 130 }, 'oil'), tone({}, 'oil')); assert.notStrictEqual(tone({ oil: 140 }, 'oil'), tone({ oil: 130 }, 'oil')); assert.notStrictEqual(tone({ fuelL: 5 }, 'fuel'), tone({}, 'fuel'));
    },
    'redline: numbers in the red are red, the ones before it not, at every step'() {
        require(A + 'mt_redline').STEPS.forEach((redline) => { const n = build({}, {}, { redline }).uniforms.right.u_num[0]; G.REV.marks.forEach((v) => { const y = G.heightOf(v / 8); if (v * 1000 >= redline) assert.ok(y + 10 <= n, redline + ' ' + v); else assert.ok(y - 10 >= n, redline + ' ' + v); }); });
    },
    'gear and letter: the letter only beside a number; the plate says what drives, never how many wheels'() {
        const g = (o) => { const t = build(o).texts; return [t.gear.text, t.letter.text]; }; assert.deepStrictEqual([g({}), g({ program: 'S' }), g({ program: 'M' }), g({ stage: 'P' }), g({ stage: 'R' }), g({ gear: null }), g({ stage: null })], [['4', 'D'], ['4', 'S'], ['4', 'M'], ['P', ''], ['R', ''], ['D', ''], ['–', '']]);
        const m = (o, rpm, petrol) => S.modeOf(signals(o, { rpm }), petrol); assert.deepStrictEqual([m({}, 2000), m({}, 0), m({ evPower: -30 }, 0), m({ evPower: 0 }, 2000), m({}, 2000, true), m({ evPower: null }, 2000), m({ modeName: 'electric' }, 0), m({ modeName: null }, 2000)],
            [['SPORT', 'HYBRID'], ['SPORT', 'ELECTRIC'], ['SPORT', 'CHARGING'], ['SPORT', 'ENGINE'], ['SPORT'], ['SPORT'], ['ELECTRIC'], ['HYBRID']]);
    },
    'view: every uniform is in its shader and the other way round; every text fits its layer, clear of the dash\'s edge; within the renderer\'s limits'() {
        const src = W.shaders(), own = ['u_rect', 'u_alive', 'u_bright'];
        S.CENTERS.forEach((page) => Object.keys(Gs.MODES).concat(null).forEach((modeName) => [{}, { clock24: false }, { redline: 4500 }].forEach((set) => [[270, 7990, 160, 45, -100], [0, 0, -30, 10, 60], [160, 6200, 100, 20, 50]].forEach((n) => [{ value: 100, us: true }, { value: 130, us: false }].forEach((limit) => {
            const v = build({ speed: n[0], oil: n[2], outside: n[3] * (n[0] ? 1 : -1), evPower: n[4], rangeKm: 1600, fuelL: 46, modeName }, { rpm: n[1], limit }, set, { page, demo: true, clock: { h: 22, m: 58 } });
            W.EFFECTS.forEach((e) => { const names = (src[e.shader].match(/^uniform (?!sampler)\w+ (\w+)/gm) || []).map((u) => u.split(' ')[2]).filter((u) => own.indexOf(u) < 0); Object.keys(v.uniforms[e.name]).forEach((u) => assert.ok(own.indexOf(u) >= 0 || names.indexOf(u) >= 0, e.name + ': ' + u)); names.forEach((u) => assert.ok(v.uniforms[e.name][u], e.name + ' never gets ' + u)); });
            const at = {};
            W.TEXTS.forEach((l) => {
                const x = v.texts[l.name], s = x.text, f = W.FACES[l.face]; if (!s) return; const k = x.size / f.line, w = F.width(f, s, f.capHeight * k, 0), base = x.y + f.ascent * k; at[l.name] = [x.x, x.x + w];
                assert.ok(F.covers(f, s), l.name + ': ' + s); assert.ok(Array.from(s).length <= l.max, l.name + ' length: ' + s); assert.ok(w <= l.w && x.size <= l.rect.h + 1, l.name + ' width ' + Math.round(w) + ': ' + s);
                assert.ok(x.x >= 84 && x.x + w <= 1836 && base <= G.SAFE, l.name + ': ' + s); assert.ok(base - f.capHeight * k > Math.max(hood(x.x), hood(x.x + w)), l.name + ' under the dash\'s edge');
            });
            // the row at the foot: nothing runs into its neighbour
            assert.ok(at.clock[1] + 12 < at.range[0] && at.range[1] + 12 < v.move.sign + 8, 'clock, range, sign'); const half = v.uniforms.trap.u_wide[0]; if (half) { assert.ok(v.move.sign + 68 <= 960 - half); assert.ok(at.mode0[0] >= 960 - half + 8 && (at.mode1 || at.mode0)[1] <= 960 + half - 8, modeName + ': ' + at.mode0); } if (at.letter) assert.ok(960 + half + 20 < at.letter[0]);
            assert.ok(at.speed[1] < G.MAP.x + 400 && at.gear[0] > 1300);
        })))));
        assert.ok(W.EFFECTS.length + W.TEXTS.length + 1 <= 64); W.EFFECTS.forEach((l) => assert.ok(l.rect.x >= 0 && l.rect.y >= 0 && l.rect.x + l.rect.w <= 1920 && l.rect.y + l.rect.h <= 720, l.name));
        Object.keys(src).forEach((k) => { assert.ok(Buffer.byteLength(src[k]) < 16384, k); assert.ok((src[k].match(/^uniform (?!sampler)/gm) || []).length <= 22, k); assert.ok(!/\bfor\b|\bwhile\b/.test(src[k]), k + ': no loops'); });
    },
    'the sheets: every number whole, under the dash\'s edge, clear of AUTO H and the (P)'() {
        const H = C.CAR.holdWindow, P = C.CAR.parkWindow, over = (w, x, y) => x >= w.x && x < w.x + w.w && y >= w.y && y < w.y + w.h;
        W.EFFECTS.filter((e) => e.sheet).forEach((e) => { const s = W.art[e.sheet](() => undefined), r = e.rect;
            for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) { if (s.data[y * r.w + x] < 40) continue; assert.ok(x > 0 && y > 0 && x < r.w - 1 && y < r.h - 1, e.name + ' cut at ' + x + ', ' + y); if (e.name === 'sign') continue; assert.ok(y + r.y > hood(x + r.x), e.name + ' under the edge at ' + (x + r.x)); assert.ok(!over(H, x + r.x, y + r.y) && !over(P, x + r.x, y + r.y), e.name + ' over BMW\'s sign'); } });
        for (let y = H.y; y < P.y + P.h; y++) assert.ok(G.mirror(G.lineX(y) - G.BAND.half) + 3 < (y < P.y ? H.x : P.x), 'the band at ' + y);
        W.EFFECTS.slice(1).forEach((e) => { const r = e.rect; assert.ok(r.x + r.w <= P.x || r.y >= P.y + P.h || r.y + r.h <= P.y, e.name + ' over the (P)'); if (e.name !== 'right') assert.ok(r.x + r.w <= H.x || r.y >= H.y + H.h, e.name + ' over AUTO H'); });
    },
    'the map: pixel for pixel, inside of the picture the phone sends and between the gauges; the sign gives way to it'() {
        const M = G.MAP, s = M.src; assert.deepStrictEqual([M.w, M.h], [s.w, s.h]); assert.ok(s.x + s.w <= 1088 && s.y + s.h <= 480); assert.ok(M.y > G.BAND.top && M.y + M.h < G.BAND.bot);
        [M.y, M.y + M.h].forEach((y) => assert.ok(M.x > G.lineX(y) + G.BAND.half, 'no corner of it outside of the wings'));
        const a = build({}, {}, {}, { page: 'map' }), b = build({}); assert.deepStrictEqual([a.uniforms.bg.u_map[0], a.uniforms.wings.u_map[0], a.texts.word.text, a.hide], [1, 1, '', ['emblem']]); assert.deepStrictEqual([b.uniforms.bg.u_map[0], b.texts.word.text, b.hide], [0, 'LUMA', []]);
    },
    'its art is drawn once, and it fits the renderer\'s memory, also beside another design'() {
        class Client extends EventEmitter { constructor() { super(); this.n = 0; this.px = 0; ['asset', 'effect', 'text', 'font', 'value'].forEach((k) => { this[k] = () => ++this.n; }); ['uniform', 'bind', 'link', 'set', 'setText', 'textStyle', 'connect', 'close'].forEach((k) => { this[k] = () => {}; }); Client.last = this; } pixels() { this.px++; } }
        const out = new ClusterOut({ log: quiet, now: () => 0, Client, theme: W }); out.start(); const c = Client.last; assert.strictEqual(c.px, 3, 'the fonts'); out.sheets(() => undefined); out.sheets(() => undefined); assert.strictEqual(c.px, 3 + 5); out.apply(build({}));
        const n = W.EFFECTS.filter((e) => e.sheet).reduce((a, e) => a + e.rect.w * e.rect.h, 0) + Object.keys(W.FACES).reduce((a, k) => a + W.FACES[k].w * W.FACES[k].h, 0); assert.ok(n * 2 < 6 * 1048576, String(n));
    },
    'settings: the pages there are; every part that can be switched off goes, and only that'() {
        const o = {}; app.settings.forEach((x) => { o[x.key] = x; }); assert.deepStrictEqual(o.mwingCenter.options.map((x) => x[0]), S.CENTERS); assert.strictEqual(o.mwingCenter.default, 'clean');
        const all = Object.keys(say(build({}))), gone = (set) => { const t = say(build({}, {}, set)); return all.filter((k) => !t[k]).sort(); }; assert.deepStrictEqual([gone({ mwingRow: false }), gone({ mwingSecond: false }), gone({ mwingLimit: false })], [['clock', 'outside', 'range'], ['second', 'secondUnit'], ['limit']]);
        assert.deepStrictEqual(Bt.gauge('fuel', {}).scale, ['0', '1/2', '1']); assert.deepStrictEqual(Bt.gauge('oil', {}).scale, ['120', '210', '300']);
    },
    'engine: shows where it is chosen, the button steps to the map and back, a map that is gone gives the sign, Check Control takes it away'() {
        const v = {}; app.settings.forEach((s) => { v[s.key] = s.default; }); v.modeSport = 'mwing'; const outs = [], IF = 'de.bmw.infotainment.'; let t = 1e9;
        class Out extends EventEmitter { constructor(o) { super(); this.o = o; this.slot = null; this.mapLive = false; outs.push(this); } start() {} stop() {} sheets() {} setPreload() {} testPattern() {} watchdog() {} state() { return { link: 'ready', target: 'shown', features: { hostMap: true } }; } apply(w) { this.view = w; return 0; } setShown(on) { this.shown = on; } hostMap(s) { this.slot = s; this.mapLive = !!s; } }
        const eng = new Engine({ log: quiet, settings: { get: (k) => v[k], set() {}, onChange() {} }, signals: null, dataDir: os.tmpdir(), Out, now: () => t, mapSocket: '/nonexistent/x' }), feed = (i, f, x) => eng._signal(IF + i, f, x); eng.started = t; feed('checkcontrol.CheckControlMaster', 'basicList', []);
        const run = (ms) => { for (let i = 0; i < ms; i += 100) { t += 100; feed('vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: 6000 }); feed('vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 8000 }); feed('drivingexcitement.FES', 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: 1 }); eng._tick(); } }, page = () => eng.status().mwing.page;
        run(1500); const o = outs[outs.length - 1]; assert.deepStrictEqual([eng.design, o.o.theme.id, o.shown, page(), o.view.texts.speed.text], ['mwing', 'mwing', true, 'clean', '58']);
        eng.simulateBc(); run(1000); assert.strictEqual(page(), 'clean', 'no phone map: nothing to step to'); eng.map.playing = true; run(200); eng.simulateBc(); run(3000); assert.deepStrictEqual([page(), o.slot], ['map', G.MAP]); eng.simulateBc(); run(1000); assert.strictEqual(page(), 'clean');
        eng.simulateBc(); run(3000); assert.strictEqual(page(), 'map'); eng.map.playing = false; run(1000); assert.strictEqual(page(), 'clean');
        const one = o.view; run(100); assert.strictEqual(o.view, one, 'nothing changed: nothing made again');
        feed('KombiInterface_2', 'newCCMessage', { ccmId: 31 }); run(200); assert.deepStrictEqual([o.shown, eng.decision.reason], [false, 'cc']); assert.strictEqual(eng.guard.count(), 0); eng.map.stop();
    },
};
