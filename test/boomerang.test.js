'use strict';
/* The iD7 Track design: its widgets and gauges, that nothing is made up or shown twice, that it fits the panel, the renderer and BMW's own drawing, and how
 * the engine shows it. Node 8 compatible. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const EventEmitter = require('events');
const A = '../apps/luma/';
const C = require(A + 'mt_config');
const F = require(A + 'mt_fonts');
const G = require(A + 'mt_boomerang_geom');
const B = require(A + 'mt_boomerang');
const S = require(A + 'mt_boomerang_state');
const Vs = require(A + 'mt_vista_state');
const Gs = require(A + 'mt_shared');
const M = require(A + 'mt_modes');
const { ClusterOut } = require(A + 'mt_cluster');
const { Engine } = require(A + 'mt_engine');
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps', 'luma', 'app.json'), 'utf8'));

const quiet = { info() {}, warn() {}, error(m) { throw new Error(m); }, debug() {} }, near = (a, b, e) => Math.abs(a - b) <= (e || 0.01);
const T0 = { speed: 109.4, stage: 'D', gear: 5, program: null, coolant: 95, oil: 101, fuelL: 29.4, rangeKm: 502, boost: 0.58, soc: 72, evRangeKm: 30.6, evPower: 18, outside: 22.2, odoKm: 67357, modeName: 'hybrid', mode: 'hybrid',
    consumption: 5.68, avgSpeed: 66, tripKm: 13.2, tripMin: 12, gLat: 0.1, gLon: 0.2, tyreP: { FL: 2.5, FR: 2.5, RL: 2.62, RR: 2.62 }, tyreTarget: { FL: 2.5, FR: 2.5, RL: 2.6, RR: 2.6 } };
const signals = (over, o) => Vs.signalsOf(Object.assign({}, T0, over), Object.assign({ rpm: 1400, tankLitres: 46 }, o));
const SONG = { title: 'Paper Lanterns', artist: 'Mira Holt', progress: 0.58, pos: 134, len: 231 }, FLAT = { tyreP: { FL: 2.5, FR: 1.93, RL: 2.62, RR: 2.62 } };
const get = (set) => (k) => (set || {})[k], TXT = B.TEXTS.map((t) => t.name).indexOf('speed');
const build = (over, o, set, more) => B.build(Object.assign({ signals: signals(over, o), clock: { h: 14, m: 52 }, demo: false, night: false, get: get(set) }, more));
const words = (v) => Object.keys(v.texts).map((k) => v.texts[k].text).filter(Boolean);
const settings = () => { const o = {}; app.settings.forEach((x) => { o[x.key] = x; }); return o; };

const PAIRS = []; S.WIDGETS.forEach((a) => S.WIDGETS.forEach((b) => PAIRS.push([a, b])));

module.exports = {
    'a map that drops out never swaps widgets: its card stands, and it has to be back for a while'() {
        const v = { bmrL: 'map', bmrR: 'scales' }, x = new S.Sides((k) => v[k]), seen = []; let t = 1000, was = null; const go = (ms, raw) => { for (let i = 0; i < ms; i += 100) { t += 100; x.hear(raw, t); const w = x.shownLeft; if (w !== was) seen.push(w); was = w; } };
        go(500, false); go(20000, true); assert.deepStrictEqual(seen.splice(0), ['wait', 'map']);
        for (let i = 0; i < 12; i++) { go(1500, false); go(1400, true); } assert.deepStrictEqual(seen.splice(0), ['wait'], 'a stream full of gaps: one change'); go(5000, true); assert.deepStrictEqual(seen.splice(0), ['map']);
        go(S.WAIT_MS - 200, false); assert.deepStrictEqual(seen.splice(0), ['wait']); go(400, false); assert.deepStrictEqual(seen.splice(0), ['tires'], 'gone for good: once'); go(S.BACK_MS + 200, true); assert.deepStrictEqual(seen.splice(0), ['map']);
        v.bmrWait = 'other'; go(2000, false); go(20000, true); go(500, false); go(20000, true); assert.deepStrictEqual(seen.splice(0), ['tires'], 'another widget was asked for: it stays through the gaps'); go(15000, true); assert.deepStrictEqual(seen.splice(0), ['map']); assert.strictEqual(x.shown, 'scales');
    },
    'settings: they offer exactly what there is; anything unknown is the default; no driving mode has it unasked'() {
        const o = settings(), ids = (k) => o[k].options.map((x) => x[0]);
        [['bmrL', S.WIDGETS], ['bmrR', S.WIDGETS], ['bmrL1', S.GAUGES], ['bmrL2', S.GAUGES], ['bmrR1', S.GAUGES], ['bmrR2', S.GAUGES], ['bmrCornerL', S.CORNERS], ['bmrCornerR', S.CORNERS], ['bmrArc', S.ARCS], ['bmrBig', S.BIG], ['bmrTop', S.TOPS], ['bmrFill', Object.keys(S.FILLS)], ['bmrNeedle', Object.keys(S.NEEDLES)]].forEach((x) => assert.deepStrictEqual(ids(x[0]).sort(), x[1].slice().sort(), x[0]));
        assert.deepStrictEqual(app.settings.filter((x) => /^bmr/.test(x.key)).map((x) => x.key).sort(), S.KEYS.slice().sort());
        const d = S.configOf((k) => o[k] && o[k].default); assert.deepStrictEqual(d, S.configOf(() => undefined)); assert.deepStrictEqual(S.configOf(() => 'constructor'), d);
        assert.deepStrictEqual([M.themeFor('sport', get({ modeSport: 'boomerang' })).theme, M.themeFor('comfort', get({ oneTheme: 'boomerang' })).theme, M.THEME_LABEL.boomerang], ['boomerang', 'boomerang', 'iD7 Track']);
        M.SLOTS.forEach((m) => assert.notStrictEqual(M.DEFAULT[m], 'boomerang'));
    },
    'the look of the picture: revs on both brackets, gear over speed, tires left, scales right, fuel and oil in the corners'() {
        const v = build(Object.assign({ program: 'S', gear: 4 }, FLAT), { rpm: 5200, limit: { value: 65, us: true } }), U = v.uniforms, t = v.texts;
        assert.deepStrictEqual([U.brkL.u_val[0], U.brkR.u_val[0]], [0.65, 0.65]); assert.deepStrictEqual([t.gearNo.text + t.gear.text, t.speed.text, t.mph.text, t.limit.text], ['4S', '68', 'mph', '65'], 'the gear as BMW writes it'); assert.ok(t.gear.y < t.speed.y && t.gear.size > t.speed.size);
        assert.deepStrictEqual([U.wingL.u_kind[0], U.wingR.u_kind[0]], [2, 1]); assert.deepStrictEqual(U.wingL.u_mark, [0, 2, 0, 0]); assert.strictEqual(t.Lb1.text, '28'); assert.ok(near(U.cornL.u_val[0], 0.64) && near(U.cornR.u_val[0], 0.52));
        const own = build({}, { rpm: 5200 }, { bmrBig: 'speed', bmrArc: 'speed' }); assert.ok(own.texts.speed.y < own.texts.gear.y); assert.ok(near(own.uniforms.brkL.u_val[0], 68 / 160, 0.005) && own.uniforms.brkL.u_revs[0] === 0);
    },
    'a corner\'s edge is one smooth line, and the needle stands on it: from the foot of the scale round to its top'() {
        let far = 0; for (let i = 0; i < 200; i++) { const a = G.edgePoint(i / 200, 0), b = G.edgePoint((i + 1) / 200, 0), d = Math.hypot(a[0] - b[0], a[1] - b[1]); far = Math.max(far, Math.abs(d - (G.Z1 - G.Z0) / 200)); } assert.ok(far < 0.02, String(far));
        const m = G.edgePoint(0.5, 5.7); assert.ok(near(m[0], 47.5, 6) && near(m[1], 515, 6)); [0, 0.3, 0.64, 1].forEach((u) => { const a = G.edgePoint(u, 0), b = G.edgePoint(u, 20); assert.ok(near(Math.hypot(a[0] - b[0], a[1] - b[1]), 20, 0.01)); });
        const at = (l) => build({ fuelL: l }).uniforms.cornL.u_at; assert.ok(at(5)[1] > at(23)[1] && at(23)[1] > at(45)[1] && at(5)[3] < at(45)[3]);
    },
    'the line at the foot repeats what BMW\'s own strip shows, so it is there only when asked for'() {
        const o = settings(), d = build({}, {}, { bmrRail: o.bmrRail.default, bmrTop: o.bmrTop.default }).texts; assert.deepStrictEqual([d.range.text, d.clock.text, d.outside.text], ['', '', '']);
        const t = build({}, {}, { bmrRail: true, bmrTop: 'clock', clock24: false }).texts; assert.deepStrictEqual([t.range.text, t.clock.text, t.outside.text], ['312 mi', '2:52 PM', '+72 °F']);
    },
    'nothing stands twice: the same widget never at both sides, no value on two scales, the four values are none of the others'() {
        PAIRS.forEach((p) => [undefined, true].forEach((petrol) => {
            const c = S.configOf(get({ bmrL: p[0], bmrR: p[1], _petrol: petrol })); assert.ok(c.left !== c.right || c.left === 'none' || c.left === 'scales', p.join());
            S.GAUGES.forEach((a) => S.GAUGES.forEach((b) => { const q = S.configOf(get({ bmrL: p[0], bmrR: p[1], bmrL1: a, bmrL2: b, bmrR1: a, bmrR2: b, _petrol: petrol })), on = (q.left === 'scales' ? q.l : []).concat(q.right === 'scales' ? q.r : []); assert.strictEqual(new Set(on).size, on.length, on.join()); if (petrol) assert.ok(on.concat(q.corners).every((x) => x !== 'battery' && x !== 'power')); }));
            const four = S.spare(c, signals()).map((x) => x.label); assert.strictEqual(four.length, 4); assert.strictEqual(new Set(four).size, 4);
        }));
    },
    'a car that sends nothing: dashes, no needle, never a number of our own'() {
        const none = {}; Object.keys(T0).forEach((k) => { none[k] = null; });
        PAIRS.forEach((p) => [NaN, null, Infinity, 'x'].forEach((bad) => {
            const over = Object.assign({}, none, { oil: bad, boost: bad, soc: bad, fuelL: bad }), v = build(over, { rpm: bad }, { bmrL: p[0], bmrR: p[1], bmrRail: true, bmrTop: 'clock', bmrNumbers: true }, { clock: null });
            words(v).forEach((w) => assert.ok(!/\d/.test(w), p.join() + ': ' + w)); assert.deepStrictEqual([v.uniforms.brkL.u_val[0], v.uniforms.cornL.u_val[0], v.uniforms.cornR.u_val[0]], [-1, -1, -1]);
            Object.keys(v.uniforms).forEach((l) => Object.keys(v.uniforms[l]).forEach((u) => v.uniforms[l][u].forEach((x) => assert.ok(typeof x === 'number' && isFinite(x), l + '.' + u))));
        }));
    },
    'small enough for the cluster: few layers, short shaders without loops, two texture reads at most; clear of BMW\'s own drawing'() {
        const S0 = B.shaders(); assert.ok(B.EFFECTS.length <= 25 && B.EFFECTS.length + B.TEXTS.length <= 62);
        Object.keys(S0).forEach((k) => { const src = S0[k]; assert.ok(!/\b(for|while)\b/.test(src), k); assert.ok(Buffer.byteLength(src) < (k === 'wing' ? 9500 : 9000), k + ' ' + src.length); assert.ok((src.match(/^uniform (?!sampler)/gm) || []).length <= 22, k); assert.ok((src.match(/texture2D\(/g) || []).length <= 2, k); assert.ok(!/undefined|NaN/.test(src), k); });
        B.EFFECTS.forEach((e) => { if (e.z && !/^strip/.test(e.name)) assert.ok(e.rect.y + e.rect.h <= C.STRIP_TOP, e.name); if (e.sheet) assert.strictEqual(e.rect.w % 4, 0, e.name); });
        assert.ok(G.WING.c[1] + 142 < C.CAR.holdWindow.x); PAIRS.forEach((p) => { const v = build(FLAT, { media: SONG, turn: { icon: 'turnR', dist: '0.4 mi', road: 'Harbor Ave' }, limit: { value: 65, us: true } }, { bmrL: p[0], bmrR: p[1], bmrNumbers: true, bmrRail: true, bmrTop: 'clock' }); Object.keys(v.texts).forEach((k) => { const t = v.texts[k]; if (!t.text) return; assert.ok(t.y + t.size <= 640, k + ' ' + t.text); if (t.y < 265 && t.y + t.size > 166 && t.x > 960) assert.ok(t.x < 1700, k); }); });
    },
    'what stays the same is not sent again: a new speed is one text, a changed widget one sheet'() {
        class Client extends EventEmitter { constructor() { super(); this.n = 0; this.px = 0; ['asset', 'effect', 'text', 'font', 'value'].forEach((k) => { this[k] = () => ++this.n; }); ['uniform', 'bind', 'link', 'set', 'setText', 'textStyle', 'connect', 'close'].forEach((k) => { this[k] = () => {}; }); Client.last = this; } pixels() { this.px++; } host() {} unhost() {} }
        const out = new ClusterOut({ log: quiet, now: () => 0, Client, theme: B }); out.start(); const c = Client.last; c.texts = true; c.emit('ready'); out.sheets(get()); const n = c.px; out.sheets(get({ bmrFill: 'blue' })); assert.strictEqual(c.px, n); out.sheets(get({ _bmrR: 'g' })); assert.strictEqual(c.px, n + 1);
        out.apply(build({})); assert.ok(out.apply(build({ speed: 111 })) <= 2); assert.ok(out.apply(build({ speed: 111 }, { rpm: 1500 })) <= 3);
    },
    'the ground is whole: its parts cover the panel down to its foot once, without a gap, and the map\'s place lies in one of them'() {
        const g = B.EFFECTS.filter((e) => !e.z).map((e) => e.rect), area = g.reduce((a, r) => a + r.w * r.h, 0); assert.strictEqual(area, 1920 * C.GROUND);
        g.forEach((a, i) => g.forEach((b, j) => { if (i < j) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y); }));
        ['left', 'right'].forEach((k) => { const m = G.WING_MAP[k], r = G.BACK[k]; assert.ok(m.x >= r.x && m.y >= r.y && m.x + m.w <= r.x + r.w && m.y + m.h <= r.y + r.h, k); });
    },
    'the revs: one message moves both brackets, and everything else is left alone; a left bracket with the speed goes its own way'() {
        const sent = []; class Client extends EventEmitter { constructor() { super(); this.n = 0; ['asset', 'effect', 'text', 'font', 'value'].forEach((k) => { this[k] = () => ++this.n; }); ['uniform', 'bind', 'link', 'set', 'setText', 'setValue', 'textStyle', 'connect', 'close', 'pixels', 'host', 'unhost'].forEach((k) => { this[k] = (...a) => { sent.push([k].concat(a)); }; }); this.texts = this.values = true; Client.last = this; } }
        const out = new ClusterOut({ log: quiet, now: () => 0, Client, theme: B }); out.start(); Client.last.emit('ready'); out.sheets(get()); const base = build({}); out.apply(B.withRevs(base, 3000, false)); sent.length = 0;
        assert.strictEqual(out.apply(B.withRevs(base, 3100, false)), 1); assert.deepStrictEqual(sent.map((x) => x[0]), ['setValue']); assert.ok(near(sent[0][2][0], 3100 / 8000));
        [0, 2990, 6490, 7990, null].forEach((r) => { const a = B.withRevs(base, r, false).uniforms, b = build({}, { rpm: r }).uniforms; assert.deepStrictEqual([a.brkL, a.brkR], [b.brkL, b.brkR], String(r)); });
        const own = build({}, {}, { bmrArc: 'speed' }); sent.length = 0; out.apply(own); assert.ok(sent.some((x) => x[0] === 'link' && x[3] === 0) && sent.some((x) => x[0] === 'uniform' && x[1] === out.refs.brkL && x[2] === 'u_val')); sent.length = 0;
        out.apply(B.withRevs(own, 5000, false)); assert.deepStrictEqual(sent.map((x) => x[0]), ['setValue']);
    },
    'the eDrive gauge: 0 a quarter up the left bracket, driving fills up from it, charging down; no value no needle; nothing of it in a petrol car'() {
        const E = { bmrArc: 'edrive' }, at = (p, set) => build({ evPower: p }, { rpm: 0 }, Object.assign({}, E, set)).uniforms.brkL; assert.deepStrictEqual([0, 100, -100, 50, -50, 250, -999].map((p) => at(p).u_val[0]), [0.25, 1, 0, 0.625, 0.125, 1, 0]);
        [null, NaN, 'x', undefined].forEach((p) => assert.strictEqual(at(p).u_val[0], -1)); assert.deepStrictEqual([at(20).u_from, at(20).u_revs, at(20).u_hot], [[0.25], [0, 1], [0]]); assert.notDeepStrictEqual(at(20).u_fill, build({}).uniforms.brkL.u_fill, 'blue by itself'); assert.deepStrictEqual(at(20, { bmrFill: 'red' }).u_fill, build({}, {}, { bmrFill: 'red' }).uniforms.brkL.u_fill);
        assert.strictEqual(S.configOf(get({ bmrArc: 'edrive', _petrol: true })).arc, 'revs'); assert.deepStrictEqual(build({}, { rpm: 3000 }, E).uniforms.brkR, build({}, { rpm: 3000 }).uniforms.brkR, 'the right one keeps the revs');
        const base = build({ evPower: 10 }, { rpm: 900 }, E), v = B.withRevs(base, 2000, false, -30).uniforms, w = build({ evPower: -30 }, { rpm: 2000 }, E).uniforms; assert.deepStrictEqual([v.brkL, v.brkR], [w.brkL, w.brkR]);
        // from one gauge to another: the bracket always follows the right value, never two or none
        const on = {}; class Client extends EventEmitter { constructor() { super(); this.n = 0; ['asset', 'effect', 'text', 'font', 'value'].forEach((k) => { this[k] = () => ++this.n; }); ['uniform', 'bind', 'set', 'setText', 'setValue', 'textStyle', 'connect', 'close', 'pixels', 'host', 'unhost'].forEach((k) => { this[k] = () => {}; }); this.texts = this.values = true; Client.last = this; } link(ref, name, value) { if (name === 'u_val') on[ref] = value; } }
        const out = new ClusterOut({ log: quiet, now: () => 0, Client, theme: B }); out.start(); Client.last.emit('ready'); const follows = (set) => { out.apply(build({}, {}, set)); return on[out.refs.brkL] || 0; }, R = out.refs['value:revs'], P = out.refs['value:power'];
        assert.deepStrictEqual([{}, E, {}, { bmrArc: 'speed' }, E, { bmrArc: 'speed' }, {}, E].map(follows), [R, P, R, 0, P, 0, R, P]);
    },
    'the floor\'s light has the boomerang\'s colour, the wings the one chosen for them; three bars for how sharp the mode is; each can be off'() {
        const U = (set, over) => build(over || {}, {}, set).uniforms, big = (c) => c.indexOf(Math.max.apply(null, c)); [['red', 0], ['green', 1], ['blue', 2]].forEach((c) => { const u = U({ bmrFill: c[0], bmrWing: 'match' }); [u.floorL.u_glow, u.floorR.u_glow, u.bgL.u_wing, u.bgR.u_rim].forEach((x) => assert.strictEqual(big(x), c[1], c[0])); assert.strictEqual(big(U({ bmrWing: c[0] }).bgR.u_wing), c[1]); });
        ['blue', 'red', 'green'].forEach((c) => { const a = U({ bmrFill: c }), b = U({}); ['cornL', 'cornR'].forEach((n) => assert.deepStrictEqual(a[n].u_fill, b[n].u_fill, 'the corner gauges keep their grey')); });
        assert.deepStrictEqual(U({ bmrFill: 'red', bmrFloor: 'white' }).floorL.u_glow, U({}).floorL.u_glow); assert.deepStrictEqual(U({ bmrFloor: 'none', bmrTails: false }).floorL.u_on, [0]); assert.strictEqual(big(U({ bmrArc: 'edrive' }).floorL.u_glow), 2, 'the eDrive gauge is blue, and so is its light');
        const lit = (mode, set) => build({ mode }, {}, set).uniforms.bars.u_at[2]; assert.deepStrictEqual(['ecopro', 'comfort', 'adaptive', 'sport', 'sportplus', null].map((m) => lit(m)), [1, 2, 2, 3, 3, 0]); assert.strictEqual(lit('sport', { bmrBars: false }), 0); assert.ok(build({ mode: null }).hide.indexOf('bars') >= 0);
        ['P', 'D8', 'M8'].forEach((g) => ['gear', 'speed'].forEach((bmrBig) => { const v = build({ stage: g === 'P' ? 'P' : 'D', gear: 8, program: g[0] === 'M' ? 'M' : null }, {}, { bmrBig }), x = v.move.bars; assert.ok(x > 960 && x + 52 < 1210, g + ' ' + x); }));
    },
    'over the gear: the emblem by itself, or a word that is true; no driving mode unless it is chosen'() {
        const top = (bmrTop, over, o) => { const v = build(over || {}, o, { bmrTop }); return [v.texts.mode.text, v.hide.indexOf('emblem') < 0]; }; assert.deepStrictEqual(top(undefined), ['', true]); assert.deepStrictEqual(top('none'), ['', false]); assert.deepStrictEqual(top('luma'), ['LUMA', false]); assert.strictEqual(top('range')[0], '312 mi');
        const d = (rpm, evPower) => top('drive', { evPower }, { rpm })[0]; assert.deepStrictEqual([d(0, 40), d(0, 0), d(0, -30), d(1800, 0), d(1800, 40), d(1800, -30), d(0, null), d(900, null), d(null, 40)], ['ELECTRIC', 'ELECTRIC', 'CHARGING', 'ENGINE', 'ENGINE + ELECTRIC', 'ENGINE', 'ENGINE OFF', 'ENGINE', '']);
    },
    'lettering that seldom changes never goes dark, also after a widget was changed'() {
        let t = 0; const ends = {}, dark = [];
        class Client extends EventEmitter { constructor() { super(); this.n = 0; ['asset', 'effect', 'text', 'font', 'value'].forEach((k) => { this[k] = () => ++this.n; }); ['uniform', 'bind', 'link', 'set', 'setText', 'setValue', 'textStyle', 'connect', 'close', 'pixels', 'host', 'unhost'].forEach((k) => { this[k] = () => {}; }); Client.last = this; } animate(r, o) { ends[r] = t + Number(o.keys.split(' ')[1].split(':')[0]); return 7; } stop(r) { delete ends[r]; } }
        const out = new ClusterOut({ log: quiet, now: () => t, Client, theme: B }); out.start(); const c = Client.last; c.texts = true; c.features = { values: 1, animations: 1 }; c.emit('ready'); out.features.values = true; if (!out.alive) out.alive = 999;
        out.sheets(get()); out.apply(build({})); out.setShown(true);
        for (let i = 0; i < 400; i++) { t += 100; if (i === 30) out.watchdog(true, false, C.TIMING.artHoldMs); else if (i === 200) out.watchdog(true, true); else if (i % 3 === 0) out.watchdog(true); Object.keys(ends).forEach((r) => { if (ends[r] < t) dark.push([t, out.names[r]].join()); }); }
        assert.ok(Object.keys(ends).length > 5); assert.deepStrictEqual(dark, []);
    },
    'in the engine: the button steps the right widget, the map opens once it is there and gives way when it is gone, G only where it shows'() {
        const v = {}; app.settings.forEach((s) => { v[s.key] = s.default; }); v.modeSport = 'boomerang'; let t = 1e6, out = null; const want = [], IF = 'de.bmw.infotainment.';
        class Out extends EventEmitter { constructor() { super(); this.mapLive = false; out = this; } start() {} stop() {} sheets() {} setPreload() {} testPattern() {} watchdog() {} hostMap(s, seen) { this.slot = s; this.seen = seen; this.mapLive = !!s && seen; } apply(x) { this.view = x; return 1; } setShown(on) { this.shown = on; } state() { return { link: 'ready', target: 'shown', features: { hostMap: true }, errors: [], layers: {} }; } }
        const eng = new Engine({ log: quiet, settings: { get: (k) => v[k], set() {}, onChange() {} }, signals: null, dataDir: os.tmpdir(), now: () => t, Out, MeridianOut: Out, mapSocket: '/nonexistent/x' }); eng._lent = () => null; eng.electric = true;
        eng.sig = { want: (k) => want.push(k), poll() {}, stop() {}, status: () => ({}) }; eng.started = t; eng._signal(IF + 'checkcontrol.CheckControlMaster', 'basicList', []);
        const run = (n) => { for (let i = 0; i < n; i++) { t += 100; Object.keys(T0).forEach((k) => eng.tele.set(k, T0[k])); eng.tele.set('mode', 'sport'); eng.tele.set('modeName', 'sport'); eng.tele.set('rpm', 2000); eng._tick(); } }, kind = () => out.view.uniforms.wingR.u_kind[0], hole = () => out.view.uniforms.bgL.u_map[0] + 2 * out.view.uniforms.bgR.u_map[0];
        run(25); assert.ok(eng.decision.show && eng.design === 'boomerang' && kind() === 1); assert.ok(want.indexOf('g') < 0);
        eng.nextPage(); run(1); assert.strictEqual(kind(), 3, 'the tires stand at the left: passed over'); assert.strictEqual(out.view.uniforms.wingL.u_kind[0], 2); assert.ok(want.indexOf('g') >= 0); const seen = []; for (let i = 0; i < 7; i++) { eng.nextPage(); run(1); seen.push(eng.boomerang.shown); assert.strictEqual(out.view.uniforms.wingL.u_kind[0], 2, 'the left one never changes'); } assert.deepStrictEqual(seen, ['trip', 'setup', 'cell', 'values', 'media', 'scales', 'g'], 'every one in turn; no phone, no map');
        eng.map.playing = true; v.bmrR = 'map'; eng._setting('bmrR'); run(1); assert.ok(out.slot === G.WING_MAP.right && out.seen === true); assert.deepStrictEqual([hole(), kind()], [0, 9], 'it waits until the map is there'); run(14); assert.deepStrictEqual([hole(), kind()], [2, 6]);
        eng.map.playing = false; run(1); assert.deepStrictEqual([hole(), kind()], [0, 9], 'its card, no other widget'); eng.map.playing = true; v.bmrR = 'tires'; eng._setting('bmrR'); v.bmrL = 'map'; eng._setting('bmrL'); run(16); assert.ok(hole() === 1 && out.slot === G.WING_MAP.left); eng.nextPage(); run(1); assert.ok(hole() === 1, 'the left one keeps the map'); eng.map.stop();
    },
    'the wings\' outline: its corners where they belong, straight at the foot, a distance in pixels'() {
        const d = require('../apps/luma/mt_boomerang_art').wingEdge, on = (x, y) => assert.ok(Math.abs(d(x, y)) < 1.2, [x, y, d(x, y)].join());
        [[96.2, 330], [400, 122.3], [520, 110.4], [560, 108.4], [360, 579.4], [500, 579.4]].forEach((p) => on(p[0], p[1])); assert.ok(d(350, 350) < -100 && d(600, 345) < -50);
        [[450, 589.4], [450, 569.4]].forEach((p, i) => assert.ok(Math.abs(d(p[0], p[1]) - (i ? -10 : 10)) < 0.5));
        const G = require('../apps/luma/mt_boomerang_geom'), l = G.WING_MAP.left, r = G.WING_MAP.right; assert.ok(l.x <= 96 && l.w === r.w && r.x + r.w === 1920 - l.x, 'the map is as wide at the right as at the left'); assert.ok(r.x + r.w < C.CAR.parkWindow.x, 'and ends before BMW\'s (P)');
        const open = (c) => { const u = build({}, {}, Object.assign({ _bmrLive: true }, c)).uniforms.bgR; assert.deepStrictEqual(u.u_parkWin, [1833, 207, 80, 58]); return u.u_holdWin[2] > 0; }; assert.ok(open({}) && open({ bmrL: 'map' }) && !open({ bmrR: 'map' }), 'AUTO H is covered only while the map lies there');
    },
    'the scale: a value and its height belong together, and only its middle is off the even one; no widget leaves its wing or reaches the bracket'() {
        const G = require('../apps/luma/mt_boomerang_geom'); [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1].forEach((v) => assert.ok(Math.abs(G.onScale(G.heightOf(v)) - v) < 1e-4, v)); let was = -1; for (let i = 0; i <= 50; i++) { const h = G.heightOf(i / 50); assert.ok(h > was); was = h; }
        ['media', 'map', 'trip', 'setup', 'scales', 'tires', 'g', 'values', 'cell', 'wait', 'none'].forEach((k) => [0, 1].forEach((i) => { const x = G.middle(i, k, true), l = i ? 1920 - x : x; assert.ok(l >= 296 && l <= 358, k); }));
    },
    'a message of BMW\'s has its place at the foot: a hole over the strip and the line above it, and nothing over that'() {
        const v = build({}, {}, { bmrStrip: 'clean' }), get0 = v.uniforms.bg, B2 = require('../apps/luma/mt_boomerang'), G = require('../apps/luma/mt_boomerang_geom');
        assert.ok(v.hide.indexOf('note') >= 0 && v.hide.indexOf('stripMid') < 0); const n = build({}, {}, { bmrStrip: 'clean' }, { note: true }); assert.ok(n.hide.indexOf('note') < 0 && n.hide.indexOf('stripMid') >= 0);
        assert.deepStrictEqual(n.uniforms.bg.u_holdWin, [G.NOTE.x, G.NOTE.y, G.NOTE.w, G.NOTE.h]); assert.notDeepStrictEqual(get0.u_holdWin, n.uniforms.bg.u_holdWin); assert.deepStrictEqual(n.uniforms.bgSigns, v.uniforms.bgSigns, 'BMW\'s own signs keep their windows');
        assert.ok(G.NOTE.y + G.NOTE.h >= G.GROUND && B2.SETTINGS.indexOf('bmrMessages') >= 0);
    },
    'what stands still is drawn once: the brackets, the glass and the corners as pictures, that only their own choices change'() {
        const Art = require(A + 'mt_boomerang_art'), get = (o) => (k) => (o || {})[k], px = (r) => r.w * r.h * 4, at = (d, r, x, y) => { const o = ((y - r.y) * r.w + x - r.x) * 4; return Array.from(d.slice(o, o + 4)); };
        B.paintSteps(get()).forEach((f) => f());
        B.EFFECTS.filter((e) => e.sheet).forEach((e) => assert.strictEqual(B.art[e.sheet](get()).data.length, B.sheetSize(e).w * B.sheetSize(e).h * (e.rgba ? 4 : 1), e.sheet));
        const P = B.painted(get()); assert.strictEqual(P.glass.length, px(G.BACK.left)); assert.strictEqual(P.scale.length, px(G.CORNER));
        const L = B.art.brkL(get()).data, R = B.art.brkR(get()).data, y = 420, x = Math.round((G.forgedX(G.FORGED.spine, y) + G.forgedX(G.FORGED.inner, y)) / 2) + 6;
        const q = at(L, G.RECT_L, x, y); assert.ok(q[2] >= 126 && q[3] > 200 && q[1] > q[0], 'the face is solid, takes the colour of the fill, and is lighter with it: ' + q); assert.deepStrictEqual(q, at(R, G.RECT_R, G.W - 1 - x, y), 'the right one is its mirror');
        assert.deepStrictEqual(at(L, G.RECT_L, G.RECT_L.x + 2, 300), [0, 0, 0, 0], 'nothing beside it');
        // in pieces it is the same as in one
        const whole = Buffer.from(Art.body(false, false).slice().buffer), key = (o) => B.artKey(get(o)); Art.body(true, true); Art.body(true, false); for (let i = 0; i < 8; i++) Art.body(false, false, 71); assert.ok(whole.equals(Buffer.from(Art.body(false, false).slice().buffer)));
        ['bmrFill', 'bmrNeedle', 'bmrWing', 'redline', 'brightness'].forEach((k) => assert.strictEqual(key({ [k]: k === 'redline' ? 5500 : k === 'brightness' ? 60 : 'red' }), key(), k + ' is a colour or a mark: nothing is drawn again'));
        assert.notStrictEqual(key({ bmrArc: 'edrive' }), key()); assert.notStrictEqual(key({ bmrTails: false }), key()); assert.notStrictEqual(B.paintKey(get({ bmrShade: false })), B.paintKey(get()));
    },
    'the shift lights: only near the redline that is set, with the needle\'s own value, over nothing of BMW\'s, and off when they are switched off'() {
        const on = (rpm, set) => build({}, { rpm }, set).hide.indexOf('shift') < 0, S = G.SHIFT; assert.deepStrictEqual([on(null), on(900), on(5000), on(6400)], [false, false, true, true]); assert.ok(!on(6400, { bmrShift: false }) && on(3500, { redline: 5250 }) && !on(3000));
        const v = build({}, { rpm: 5200 }), w = B.withRevs(v, 6450, true); assert.ok(w.only.indexOf('shift') >= 0); assert.deepStrictEqual([w.uniforms.shift.u_val, w.uniforms.shift.u_revs], [w.uniforms.brkR.u_val, w.uniforms.brkR.u_revs]);
        { const q = B.withRevs(v, 5300, false, undefined, 6400).uniforms; assert.deepStrictEqual([q.shift.u_val, q.brkR.u_val], [[0.8], [0.6625]], 'the lights by the newest value, the needle on its way'); assert.ok(B.withRevs(build({}, { rpm: 2000 }), 2100, false).only.indexOf('shift') < 0, 'nothing is sent for lights that are off'); } assert.ok(v.shared.revs.to.indexOf('shift') < 0 && build({}, { rpm: 5200 }, { bmrArc: 'speed' }).shared.revs.to.indexOf('brkL') < 0); assert.ok(S.x + S.w <= 1204 && S.y > 100 && S.y + S.h < 280, 'between the brackets, over the gear'); assert.ok((S.slats + 1) * S.step < S.half - S.tall * 0.5, 'the red middle is one block');
    },
    'pure black has no glass, and a cleaner strip never covers the gear letter, the clock, the range or the outside temperature'() {
        const v = build({}, {}, { bmrPure: true, blackLevel: 20 }), m = build({}, {}, { bmrPure: true, bmrR: 'map', _bmrLive: true }).uniforms; assert.deepStrictEqual([v.uniforms.bgL.u_map, v.uniforms.bgR.u_map, v.uniforms.bg.u_base], [[-1], [-1], [0, 0, 0]]); assert.deepStrictEqual([m.bgL.u_map, m.bgR.u_map], [[-1], [1]], 'the map keeps its wing');
        const off = (s) => ['stripMid', 'stripEnd'].map((n) => build({}, {}, { bmrStrip: s }).hide.indexOf(n) >= 0); assert.deepStrictEqual([off(undefined), off('clean'), off('least')], [[true, true], [false, true], [false, false]]);
        [0, 1380, 1400].forEach((x) => { const w = build({}, {}, { bmrStrip: 'least', gearWindowX: x }), at = w.move.stripMid, end = at + C.STRIP_MID.w; assert.ok(end >= 1358 && end <= (x || 1380) - 10 && at > C.CAR.belt[2], 'between the driving mode and the gear'); });
        assert.ok(C.STRIP_END.x > 1684 && C.STRIP_END.x < 1692 && C.STRIP_END.x + C.STRIP_END.w === 1920 && C.STRIP_MID.y === C.STRIP_TOP);
    },
    'what can be drawn ahead stays drawn ahead: a bracket\'s, a wing\'s and a corner\'s shader read their pictures and work out no shape themselves'() {
        // new looks belong into mt_boomerang_art.js. These limits are what the shaders are now, with a little room: one that has to grow needs a reason, and new timings (emulator/perf.js)
        const src = B.shaders(), most = { bracket: [5200, 1], ground: [1450, 1], corner: [2700, 2], shift: [3000, 0], floor: [1650, 0] };
        Object.keys(most).forEach((k) => { assert.ok(src[k].length <= most[k][0], k + ' ' + src[k].length); assert.strictEqual((src[k].match(/texture2D\(/g) || []).length, most[k][1], k); });
        ['bracket', 'ground', 'corner'].forEach((k) => assert.ok(!/smax|inversesqrt|wingEdge|atan/.test(src[k]), k + ' works out a shape'));
        // colours, the redline and the needle's place draw nothing again; see also the test of what stands still
        const key = (o) => B.artKey(get(o)) + B.paintKey(get(o)); [{ redline: 5250 }, { bmrFill: 'blue' }, { bmrWing: 'red' }, { bmrPure: true }, { bmrStrip: 'least' }, { bmrShift: false }].forEach((o) => assert.strictEqual(key(o), key({}), JSON.stringify(o)));
    },
    'the battery bar: live power and charge as the car sends them, dashes without; the small gear number; the G meter\'s two ranges'() {
        const f = (set, over) => build(over || {}, {}, Object.assign({ bmrL: 'cell', bmrR: 'g' }, set)), run = f({}, { evPower: 42 }), slow = f({}, { evPower: -60 }), none = f({}, { evPower: null, soc: null, evRangeKm: null, consumption: null }), C0 = G.CELL;
        assert.ok(run.uniforms.wingL.u_at[1] < -900 && run.uniforms.wingL.u_mark[0] === 0 && run.texts.Lb0.text === '42'); assert.ok(slow.uniforms.wingL.u_at[1] < C0.zero && slow.uniforms.wingL.u_at[1] > C0.x0 && slow.uniforms.wingL.u_mark[0] === 1 && slow.texts.Lb0.text === '60' && /charging/.test(slow.texts.Lr0.text)); const mean = Number(run.texts.Lb1.text.slice(1)); assert.ok(near(run.uniforms.wingL.u_at[0], C0.zero + (C0.x1 - C0.zero) * mean / C0.full, 0.6), 'the mark stands at the average');
        assert.ok(none.uniforms.wingL.u_at[0] < -900); ['Lb0', 'Lb1', 'Lb2', 'Lr2'].forEach((k) => assert.ok(!/\d/.test(none.texts[k].text), k + ' ' + none.texts[k].text)); assert.ok(S.configOf(get({ _petrol: true, bmrL: 'cell' })).left !== 'cell', 'a petrol car has none');
        // manual, as BMW shows it: the number alone
        ['small', 'sport', 'one'].forEach((bmrGear) => { const x = build({ program: 'M', gear: 4 }, {}, { bmrGear }).texts; assert.deepStrictEqual([x.gearNo.text, x.gear.text], ['', bmrGear === 'one' ? 'M4' : '4']); });
        const d = (stage, g) => { const x = build({ stage: stage === 'S' ? 'D' : stage, program: stage === 'S' ? 'S' : null, gear: 4 }, {}, { bmrGear: g }).texts; return [x.gearNo.text, x.gear.text].join(' '); }, t = build({ program: 'S', gear: 4 }, {}, { bmrGear: 'small' }).texts; assert.deepStrictEqual([d('D', 'one'), d('D', 'sport'), d('D', 'small'), d('S', 'one'), d('S', 'sport'), d('S', 'small'), d('P', 'small')], [' D4', ' D', '4 D', ' S4', '4 S', '4 S', ' P'], 'the number only in S and M, if so chosen'); assert.ok(t.gearNo.x < t.gear.x && t.gearNo.size < t.gear.size * 0.7 && t.gearNo.x > 700);
        const a = f({}, { gLat: 0.3, gLon: 0 }).uniforms.wingR.u_mark, b = f({ bmrGRange: '1.2' }, { gLat: 0.3, gLon: 0 }).uniforms.wingR.u_mark; assert.ok(near(a[0], b[0] * 2, 1) && a[0] !== 0); assert.notStrictEqual(B.artKeys.wingR(get({ bmrR: 'g' })), B.artKeys.wingR(get({ bmrR: 'g', bmrGRange: '1.2' })));
    },
    'a value is looked at only as closely as it is shown: what counts as the same car never has another text on the panel; two bars at the right if so chosen'() {
        let z = 7; const R = () => (z = z * 16807 % 2147483647) / 2147483647, sets = [{}, { bmrL: 'cell', bmrR: 'g' }, { bmrR: 'values' }, { bmrArc: 'speed', bmrTop: 'drive' }, { bmrArc: 'edrive', bmrL: 'scales' }, { bmrNumbers: true, bmrL1: 'boost', bmrL: 'scales' }, { speedCal: 3, bmrR: 'trip' }], L = { value: 65, us: true }; let met = 0;
        sets.forEach((set) => { const cfg = S.shownOf(get(set)), was = {}; for (let n = 0; n < 2500; n++) {
            const over = { speed: 108 + R() * 6, boost: 0.5 + R() * 0.02, evPower: -1 + R() * 3, gLat: R() * 0.02, oil: 101 + R(), coolant: 95 + R(), fuelL: 29 + R() * 0.3 }, k = JSON.stringify(S.seen(Object.assign({}, T0, over), cfg, L, set.speedCal)), v = build(over, { limit: L }, set), txt = Object.keys(v.texts).map((x) => v.texts[x].text + (x === 'speed' ? v.texts[x].color.join() : '')).join('|');
            // a figure that is written beside its own rounding step may be one lower or higher for a moment; the speed and its warning never
            if (was[k] !== undefined) { met++; assert.strictEqual(txt.split('|')[TXT], was[k].split('|')[TXT]); const a = was[k].match(/-?\d+(\.\d+)?/g) || [], b = txt.match(/-?\d+(\.\d+)?/g) || []; assert.strictEqual(a.length, b.length); a.forEach((x, j) => assert.ok(Math.abs(x - b[j]) <= (/\./.test(x) ? 0.1001 : 1), txt)); } else was[k] = txt;
        } });
        assert.ok(met > 0); const a = build({}, {}, { bmrL: 'tires' }).uniforms.wingR, b = build({}, {}, { bmrL: 'tires', bmrCount: 'two' }).uniforms.wingR; assert.deepStrictEqual([a.u_rows[2] > 0, b.u_rows], [true, G.BAR.two.concat(0)]);
    },
    'the map that is not there yet: its side says that it waits, two minutes at most, never again after a phone has gone; and BMW\'s own message at the start stays whole'() {
        const v = { bmrR: 'map' }, x = new S.Sides((k) => v[k]); x.await(1000); assert.strictEqual(x.shown, 'wait'); x.await(1000 + S.WAIT_MS - 1); assert.strictEqual(x.shown, 'wait'); x.await(1000 + S.WAIT_MS); assert.strictEqual(x.shown, 'scales');
        const y = new S.Sides((k) => v[k]); y.await(5); y.live = true; y.await(10); assert.strictEqual(y.shown, 'map'); y.live = false; y.await(20); assert.strictEqual(y.shown, 'wait', 'gone: its card, not another widget'); v.bmrR = 'tires'; y.await(30); v.bmrR = 'map'; y.await(40); assert.strictEqual(y.shown, 'wait', 'chosen anew'); v.bmrWait = 'other'; y.await(50); assert.strictEqual(y.shown, 'scales');
        const w = build({}, {}, { bmrR: 'map', _bmrWait: true }), both = build({}, { media: Object.assign({ cover: { id: 7, image: { width: 2, height: 2, data: Buffer.alloc(16) } } }, SONG) }, { bmrL: 'media', bmrR: 'map', _bmrWait: true }); assert.ok(w.hide.indexOf('shadeR') < 0 && w.hide.indexOf('shadeL') >= 0 && w.hide.indexOf('wingR') < 0); assert.strictEqual(w.pictures.thumb.make().length, G.THUMB.px * G.THUMB.px * 4);
        assert.ok(both.pictures.thumb.key === 7 && both.hide.indexOf('shadeR') >= 0, 'never the song\'s cover behind it'); const strip = (fresh) => build({}, {}, { bmrStrip: 'least' }, { fresh }).hide.indexOf('stripMid') >= 0; assert.deepStrictEqual([strip(true), strip(false)], [true, false]);
    },
};
