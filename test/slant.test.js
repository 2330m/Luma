'use strict';
/* The iD8 Sport design: what it says, that nothing is made up, that it fits the panel, the renderer, the dash's edge and BMW's own drawing, and how the
 * engine shows it. Node 8 compatible. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const EventEmitter = require('events');
const A = '../apps/luma/';
const C = require(A + 'mt_config');
const F = require(A + 'mt_fonts');
const G = require(A + 'mt_slant_geom');
const W = require(A + 'mt_slant');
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
const build = (over, o, set, more) => W.build(Object.assign({ signals: signals(over, o), clock: { h: 9, m: 39 }, demo: false, night: false, get: (k) => (set || {})[k] }, more));
const say = (v) => { const o = {}; Object.keys(v.texts).forEach((k) => { if (v.texts[k].text) o[k] = v.texts[k].text.replace(/¹/g, '1'); }); return o; };
const hood = (x) => { const h = C.CAR.hood; for (let i = 1; i < h.length; i++) if (x <= h[i][0]) return h[i - 1][1] + (h[i][1] - h[i - 1][1]) * (x - h[i - 1][0]) / (h[i][0] - h[i - 1][0]); return 0; };

const MORE = { boost: 0.5 }, full = (over, o, set, more) => build(Object.assign({}, MORE, over), o, set, more);
/** An engine with this design, its views, and a way to feed it. */
function drive(mode) {
    const v = {}; app.settings.forEach((x) => { v[x.key] = x.default; }); v.modeSport = mode || 'slant'; const IF = 'de.bmw.infotainment.', d = { v, t: 1e9, views: [] };
    class Out extends EventEmitter { constructor(o) { super(); this.o = o; d.out = this; } start() {} stop() {} sheets() {} setPreload() {} testPattern() {} watchdog() {} hostMap(s) { d.map = s; this.mapLive = !!s; } setShown(on) { this.shown = on; } state() { return { link: 'ready', target: 'shown', features: { hostMap: true } }; } apply(w) { if (w !== this.view) d.views.push(w); this.view = w; return 0; } }
    d.eng = new Engine({ log: quiet, settings: { get: (k) => v[k], set() {}, onChange() {} }, signals: null, dataDir: os.tmpdir(), Out, now: () => d.t, mapSocket: '/nonexistent/x' }); d.feed = (i, f, x) => d.eng._signal(IF + i, f, x); d.eng.started = d.t - 1e6; d.feed('checkcontrol.CheckControlMaster', 'basicList', []);
    d.car = (kmh, rpm) => { d.feed('vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: Math.round(kmh * 64) }); d.feed('vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: Math.round(rpm * 4) }); d.feed('drivingexcitement.FES', 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: 1 }); };
    return d;
}
const P = require(A + 'mt_slant_state'), Mw = require(A + 'mt_mwing');

module.exports = {
    'the values of the drawing it was made from, with what the car really sends'() {
        const v = full({ coolant: 97, soc: 64 }, { rpm: 3200 }, { clock24: false }), u = v.uniforms, t = say(v);
        assert.deepStrictEqual([t.gear, t.speed, t.unit, t.unitR, t.clock, t.half, t.range, t.outside, t.limit, t.mode0, t.mode1], ['4', '44', 'mph', '1/min x1000', '9:39', 'am', '242', '+58', '45', 'SPORT', 'HYBRID']);
        assert.deepStrictEqual(W.barsOf(() => undefined), ['boost', 'coolant', 'power', 'battery']); [0.25, (206.6 - 150) / 120, 0.22, 0.64].forEach((x, i) => assert.ok(near(u.bars.u_a[i], x, 0.002), i + ': ' + u.bars.u_a)); assert.deepStrictEqual(u.tach.u_val, [+G.heightOf(0.4).toFixed(1), 1]); assert.ok(near(u.fuel.u_val[0], 0.56) && near(u.oil.u_val[0], 0.5)); assert.ok(!/4WD/.test(JSON.stringify(t)), 'the car does not say how many wheels drive');
    },
    'nothing made up: a car that sends nothing, or lost a value, gives dashes and empty bars'() {
        const v = W.build({ signals: Vs.signalsOf({}, { rpm: null }), clock: null, get: () => undefined }), t = say(v), u = v.uniforms; ['unit', 'unitR', 'rangeUnit', 'outsideUnit'].forEach((k) => { delete t[k]; }); Object.keys(t).forEach((k) => assert.ok(/^[-–]+$/.test(t[k]), k + ': ' + t[k])); assert.deepStrictEqual(Object.keys(t).sort(), ['clock', 'd0', 'd1', 'd2', 'd3', 'gear', 'outside', 'range', 'speed']);
        assert.deepStrictEqual([u.bars.u_a, u.tach.u_val[1], u.oil.u_val[0], u.fuel.u_val[0], u.sign.u_kind[0], u.trap.u_parts[3] - u.trap.u_parts[0]], [[-1, -1, -1, -1], 0, -1, -1, 0, 0]);
        const one = full({ soc: null }); assert.deepStrictEqual([one.uniforms.bars.u_a[3], say(one).d3, say(one).d0], [-1, '–', undefined]);
        const odd = full({ speed: Infinity, oil: NaN, fuelL: 'x', boost: NaN, evPower: Infinity }, { rpm: NaN }); Object.keys(odd.uniforms).forEach((l) => Object.keys(odd.uniforms[l]).forEach((k) => odd.uniforms[l][k].forEach((x) => assert.ok(typeof x === 'number' && isFinite(x), l + '.' + k))));
    },
    'the bars: green while it charges, amber and red when it gets hot; a petrol car has oil and average use instead'() {
        const hot = (o, set) => full(o, {}, set).uniforms.bars.u_hot; assert.deepStrictEqual([hot({ evPower: -40 })[2], hot({ evPower: 40 })[2], hot({ coolant: 90 })[1], hot({ coolant: 125 })[1]], [3, 0, 0, 2]); assert.ok(near(full({ evPower: -40 }).uniforms.bars.u_a[2], 0.4, 0.002));
        const set = { _petrol: true }, p = full({ soc: null, evPower: null, consumption: 8 }, {}, set); assert.deepStrictEqual(W.barsOf((k) => set[k]), ['boost', 'coolant', 'oil', 'use']); assert.ok(near(p.uniforms.bars.u_a[2], 0.5, 0.002) && p.uniforms.bars.u_a[3] > 0.3, String(p.uniforms.bars.u_a)); assert.deepStrictEqual([p.uniforms.bars.u_ends, say(p).mode1], [[0, 1, 2, 0], undefined]);
        assert.notStrictEqual(W.artKey((k) => set[k]), W.artKey(() => undefined)); assert.ok(!W.art.bars((k) => set[k]).data.equals(W.art.bars(() => undefined).data)); Object.keys(W.BARS).forEach((k) => assert.strictEqual(W.BARS[k].scale.length, 3));
    },
    'in the red the gear turns red; over the limit the speed does stand out, unless that is switched off'() {
        const red = [1, 0.231, 0.188, 1], gear = (rpm, set) => full({}, { rpm }, set).texts.gear.color; assert.notDeepStrictEqual(gear(5980), red); assert.deepStrictEqual(gear(6000), red); assert.deepStrictEqual(gear(5300, { redline: 5250 }), red);
        const c = (mph, set) => full({ speed: mph * KM }, {}, set).texts.speed.color; assert.deepStrictEqual(c(50), c(30)); assert.notDeepStrictEqual(c(50.5), c(50)); assert.deepStrictEqual(c(90, { slantLimit: false }), c(50)); assert.ok(!say(full({}, {}, { slantLimit: false })).limit);
    },
    'view: every uniform is in its shader and the other way round; every text fits, clear of the dash\'s edge, of BMW\'s letters and of its neighbours'() {
        const src = W.shaders(), base = ['u_rect', 'u_alive', 'u_bright', 'u_spin'], belt = C.CAR.belt;
        [{}, { clock24: false }, { _petrol: true }].forEach((set) => [[270, 7990, 160, 45, -100], [0, 0, -30, 10, 60], [160, 6200, 100, 20, 50]].forEach((n) => [{ value: 100, us: true }, { value: 130, us: false }].forEach((limit) => Object.keys(Gs.MODES).concat(null).forEach((modeName) => {
            const v = full({ speed: n[0], oil: n[2], outside: n[3] * (n[0] ? 1 : -1), evPower: n[4], rangeKm: 1600, fuelL: 46, modeName }, { rpm: n[1], limit }, set, { demo: true, clock: { h: 22, m: 58 } }), at = {};
            W.EFFECTS.forEach((e) => { const names = (src[e.shader].match(/^uniform (?!sampler)\w+ (\w+)/gm) || []).map((u) => u.split(' ')[2]).filter((u) => base.indexOf(u) < 0); Object.keys(v.uniforms[e.name]).forEach((u) => assert.ok(base.indexOf(u) >= 0 || names.indexOf(u) >= 0, e.name + ': ' + u)); names.forEach((u) => assert.ok(v.uniforms[e.name][u], e.name + ' never gets ' + u)); });
            W.TEXTS.forEach((l) => { const x = v.texts[l.name], s = x.text, f = W.FACES[l.face]; if (!s) return; const k = x.size / f.line, w = F.width(f, s, f.capHeight * k, 0), b = x.y + f.ascent * k; at[l.name] = [x.x, x.x + w]; assert.ok(F.covers(f, s) && Array.from(s).length <= l.max && w <= l.w && x.size <= l.rect.h + 1, l.name + ': ' + s + ' ' + w); assert.ok(x.x >= 52 && x.x + w <= 1868 && b <= 712 && b - f.capHeight * k > Math.max(hood(x.x), hood(x.x + w)), l.name + ' place'); });
            assert.ok((at.half || at.clock)[1] + 10 < G.ICON.x && at.rangeUnit[1] < belt[0], 'the row: ' + JSON.stringify(at)); assert.ok(at.gear[0] > 880 && at.gear[1] < 1150 && at.speed[0] > 800 && at.speed[1] < at.unit[0] && at.unit[1] < 1150, 'gear and speed'); const q = v.uniforms.trap.u_parts; if (q[3] > q[0]) assert.ok(q[3] + 31 <= 1190, 'clear of BMW\'s letters');
        }))));
        Object.keys(src).forEach((k) => { assert.ok(Buffer.byteLength(src[k]) < 16384 && !/\bfor\b|\bwhile\b/.test(src[k]), k); assert.ok((src[k].match(/texture2D/g) || []).length <= 1, k + ': one read'); }); assert.ok(Object.keys(src).length <= 17 && W.EFFECTS[W.EFFECTS.length - 1].shader === 'turn' && W.EFFECTS.length + W.TEXTS.length + 1 <= 64);
    },
    'the ground: each place drawn once, BMW\'s windows in a piece that leaves them open, its gear letter never covered'() {
        const v = full({}), n = new Uint8Array(1920 * 720), g = W.EFFECTS.filter((e) => !e.z); g.forEach((e) => { const r = e.rect; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) n[y * 1920 + x]++; }); assert.ok(n.every((c) => c === 1));
        const w = v.uniforms.bg; [w.u_gearWin, w.u_holdWin, w.u_parkWin].forEach((q) => W.EFFECTS.forEach((e) => { const r = e.rect, hit = q[0] < r.x + r.w && q[0] + q[2] > r.x && q[1] < r.y + r.h && q[1] + q[3] > r.y; if (hit) assert.strictEqual(e.shader, 'ground', e.name); }));
        const strip = (set, more) => full({}, {}, set, more).uniforms.bg.u_strip; assert.deepStrictEqual([strip({}), strip({ slantRow: false }), strip({}, { fresh: true })], [[0, 0], [1, 0], [1, 1]]); const off = say(full({}, {}, { slantRow: false })); ['clock', 'range', 'outside'].forEach((k) => assert.ok(!off[k], k));
    },
    'the left pane: the four bars, the map or a widget, one at a time, whole on the glass, and nothing beside it changes'() {
        const more = { coolant: 98, gLat: 0.2, gLon: -0.1, tyreP: { FL: 2.35, FR: 2.35, RL: 2.0, RR: 2.2 }, tyreT: { FL: 30, FR: 29, RL: 22, RR: 22 }, tyreTarget: { FL: 2.3, FR: 2.3, RL: 2.3, RR: 2.2 } }, peaks = new S.Peaks(); peaks.add(0.5, 0.3); peaks.add(-0.4, -0.2);
        const at = (page) => W.build({ signals: Object.assign({ peaks }, signals(Object.assign({}, MORE, more), { media: { title: 'A very long song title that goes on and on, and on', artist: 'Somebody', pos: 84, len: 210 } })), page, clock: { h: 9, m: 39 }, get: () => undefined }), bars = at('bars'), LEFT = ['bars'].concat(Mw.WIDGETS);
        const inside = (x, y) => { const q = G.PANES[0]; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < -2) return false; } return true; };
        P.PAGES.forEach((page) => { const v = at(page); assert.strictEqual(LEFT.filter((k) => v.hide.indexOf(k) < 0).length, page === 'map' ? 0 : 1, page); assert.deepStrictEqual(v.uniforms.wing.u_map, [page === 'map' ? 1 : 0]);
            Object.keys(bars.uniforms).filter((k) => LEFT.indexOf(k) < 0 && k !== 'wing').forEach((k) => assert.deepStrictEqual(v.uniforms[k], bars.uniforms[k], page + ' ' + k)); Object.keys(bars.texts).filter((k) => !/^[vnd][0-9]$/.test(k)).forEach((k) => assert.deepStrictEqual(v.texts[k], bars.texts[k], page + ' ' + k));
            W.TEXTS.filter((l) => /^[vn][0-9]$/.test(l.name)).forEach((l) => { const x = v.texts[l.name]; if (!x.text) return; const f = W.FACES[l.face], k = x.size / f.line, w = F.width(f, x.text, f.capHeight * k, 0), b = x.y + f.ascent * k, up = b - f.capHeight * k; [[x.x, b], [x.x + w, b], [x.x, up], [x.x + w, up]].forEach((q) => assert.ok(inside(q[0], q[1]), page + ' ' + x.text + ' off the glass at ' + q)); }); });
        // the signs and lines of the widgets too: every pixel of their sheets is over the pane
        Mw.EFFECTS.filter((e) => Mw.WIDGETS.indexOf(e.name) >= 0 && e.sheet).forEach((e) => { const s = Mw.art[e.sheet](), high = e.name === 'rows'; for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (high ? s.data[y * s.w + x] >> 4 > 4 : s.data[y * s.w + x] > 60) assert.ok(inside(bars.move[e.name] + x, e.rect.y + y), e.name + ' off the glass at ' + x + ', ' + y); });
        assert.strictEqual(bars.move.meter, Mw.EFFECTS.filter((e) => e.name === 'meter')[0].rect.x + G.SHIFT); const M = G.MAP; assert.ok(near(M.w / M.h, M.src.w / M.src.h, 0.01) && M.src.x + M.src.w <= 1088 && M.src.h <= 480); G.PANES[0].forEach((q) => assert.ok(q[0] >= M.x && q[0] <= M.x + M.w && q[1] >= M.y && q[1] <= M.y + M.h, 'the map fills its pane'));
        assert.deepStrictEqual(app.settings.filter((x) => x.key === 'slantLeft')[0].options.map((o) => o[0]), P.PAGES); assert.deepStrictEqual(P.enabled((k) => ({ slantOnG: false, slantOnMap: false, slantLeft: 'g' })[k]), ['bars', 'g', 'tires', 'setup', 'media']);
    },
    'engine: the button steps the left pane through them; the map only while a phone sends one; the G meter\'s dot moves'() {
        const d = drive(), go = (n) => { for (let i = 0; i < n; i++) { d.t += 33; if (i % 3 === 0) { d.car(60, 2000); d.feed('vehicle.CDS2', 'statusLateralAccelerationMassCenter', { lateralAccelerationCentreOfGravity: 2 }); d.feed('vehicle.CDS2', 'statusLongitudinalAccelerationMassCenter', { longitudinalAccelerationCentreOfGravity: 1 }); } d.eng._tick(); } }, seen = []; go(60);
        for (let i = 0; i < 5; i++) { d.eng.simulateBc(); go(40); seen.push(d.eng.status().slant.page); } assert.deepStrictEqual(seen, ['g', 'tires', 'setup', 'media', 'bars']); d.eng.map.playing = true; go(10); for (let i = 0; i < 5; i++) { d.eng.simulateBc(); go(100); } assert.deepStrictEqual([d.eng.status().slant.page, d.map], ['map', G.MAP]); d.eng.map.playing = false; go(40); assert.strictEqual(d.eng.status().slant.page, 'bars'); assert.strictEqual(d.eng.guard.count(), 0); d.eng.map.stop();
    },
    'the next turn: near one over the widgets, over the map only if that is asked for; whole, on the glass, clear of what is under it; both designs alike'() {
        const Tn = require(A + 'mt_turn'), MwG = require(A + 'mt_mwing_geom'), B = { icon: 'turnR', dist: '0.3 mi', road: 'Harbor Ave', lanes: null, soon: true };
        const on = (D, page, turn, set) => { const d = D === W ? 'slant' : 'mwing', s = signals({}, { turn }); return D.build({ signals: s, page, clock: { h: 9, m: 39 }, get: (k) => (k === d + 'Turn' ? set : undefined) }); }, has = (v) => v.hide.indexOf('turn') < 0;
        [[W, P.PAGES], [Mw, S.CENTERS]].forEach((d) => d[1].forEach((page) => { const map = page === 'map'; assert.deepStrictEqual([['near', B], ['map', B], ['off', B], [undefined, B], ['near', null], ['near', Object.assign({}, B, { soon: false })], ['map', Object.assign({}, B, { soon: false })]].map((x) => has(on(d[0], page, x[1], x[0]))), [!map, true, false, !map, false, false, map], page); }));
        const cases = []; ['straight', 'turnL', 'uturnL', 'uturnR', 'forkR', 'roundL0', 'roundR2', 'ferry', 'follow', 'arrive', 'arriveL'].forEach((icon) => ['0.3 mi', '450 ft', '1000 ft', '12.5 km', '900 m', '1,250 m', '', '5 versts'].forEach((dist) => ['', 'Harbor Ave', 'Dr Martin Luther King Junior Memorial Boulevard North', 'Łódź 東京'].forEach((road) => [0, 2, 3, 6].forEach((n) => cases.push({ icon, dist, road, soon: true, lanes: n ? Array.from({ length: n }, (x, i) => ({ way: i ? 'straight' : 'turnL', on: i === 0 })) : null })))));
        [[W, G.TURN.y], [Mw, MwG.TURN.y]].forEach((d) => cases.forEach((t) => { const D = d[0], v = on(D, D === W ? 'g' : 'clean', t, 'near'), u = v.uniforms.turn, L = D.EFFECTS.filter((e) => e.name === 'turn')[0], x0 = v.move.turn === undefined ? L.rect.x : v.move.turn, who = JSON.stringify(t); if (!t.dist && !t.road) { assert.ok(!has(v)); return; }
            assert.ok(x0 > 240 && x0 + u.u_size[0] + Tn.FOOT <= (D === W ? 880 - 30 : 1465) && u.u_size[0] + Tn.FOOT <= L.rect.w, who); Object.keys(u).forEach((k) => u[k].forEach((n) => assert.ok(isFinite(n), who + k)));
            ['far', 'demo'].forEach((n) => { const q = v.texts[n]; if (!q.text) return; const l = D.TEXT[n], f = D.FACES[l.face], k = q.size / f.line, w = F.width(f, q.text, f.capHeight * k, 0), b = q.y + f.ascent * k, up = b - f.capHeight * k; assert.ok(F.covers(f, q.text) && Array.from(q.text).length <= l.max && w <= l.w + 1 && up > d[1] + 4 && b < d[1] + 60, n + who + ' ' + q.text + ' ' + w);
                const left = x0 + Tn.FOOT - (up - d[1]) * 0.577 + 76, right = x0 + Tn.FOOT + Tn.BASE - (b - d[1]) * 0.577 - 10; assert.ok(q.x > left && q.x + w < right, n + who + ' in its part: ' + [left, q.x, q.x + w, right]); });
            if (u.u_size[1]) { const q = v.texts.far, f = D.FACES.w; assert.ok(x0 + u.u_size[1] >= q.x + F.width(f, q.text, f.capHeight * q.size / f.line, 0)); } else if (t.dist) assert.ok(v.texts.demo.text.indexOf(t.dist) === 0, who); }));
        const arrow = (icon) => on(W, 'bars', Object.assign({}, B, { icon }), 'near').uniforms.turn.u_turn; assert.deepStrictEqual([arrow('turnR').slice(0, 3), arrow('turnL').slice(0, 3), arrow('arrive')[0], arrow('follow')[0], arrow('ferry')[0], arrow('roundR2').slice(0, 3), arrow('uturnL')[2] < 0], [[0, 0, 1], [0, 0, -1], 1, 2, 2, [3, 0, 1], true], 'a way the car does not name is never an arrow');
        ['ring', 'apex', 'vista', 'boomerang', 'mwing', 'slant', 'gallery', 'id8drive', 'msport'].forEach((n) => { const D = require(A + 'mt_' + n), all = D.EFFECTS.concat(D.TEXTS).map((l) => l.name); assert.strictEqual(new Set(all).size, all.length, n + ': two layers of one name are one'); });
        // the figures of the four bars begin under it, and it changes nothing else
        assert.ok(G.ROWS.y[0] - G.ROWS.cap >= G.TURN.y + Tn.H && MwG.METER.cy - MwG.METER.over + 11 - 22 >= MwG.TURN.y + Tn.H); const a = on(W, 'bars', B, 'near'), b = on(W, 'bars', null, 'near'); Object.keys(a.uniforms).filter((k) => k !== 'turn').forEach((k) => assert.deepStrictEqual(a.uniforms[k], b.uniforms[k])); Object.keys(a.texts).filter((k) => k !== 'far' && k !== 'demo').forEach((k) => assert.deepStrictEqual(a.texts[k], b.texts[k]));
        const sm = Mw.art.small(); Tn.UNITS.forEach((n, i) => { let ink = 0; const cx = 66 + (i % 3) * 42, cy = 105 + (i > 2 ? 36 : 0); for (let y = 0; y < 36; y++) for (let x = 0; x < 42; x++) { const v = sm.data[(cy + y) * sm.w + cx + x]; ink += v; if (!x || x === 41 || !y || y === 35) assert.ok(v < 10, n + ' cut'); } assert.ok(ink > 5000, n); });
    },
    'the next turn is near a third of a mile before a street, a mile before an exit, and stays so until it is another one'() {
        const { Model } = require(A + 'mer_model'), trip = { km: 0 }, m = Object.create(Model.prototype); m.o = { feed: { trip, car: { goal: { s: null, m: null, at: 0 } } } }; m.us = () => true; m.goalAt = null;
        const go = (dist, unit, more) => { const r = m.next(Object.assign({ kind: 'turn', dir: 'RIGHT', road: 'Harbor Ave', dist, unit, uk: null, exit: null, badge: '', lanes: null, then: null, dtd: null }, more), 0, 0, String); return r && r.soon; };
        assert.deepStrictEqual([go('0.5', 'mi'), go('0.3', 'mi'), go('500', 'ft')], [false, true, true]); assert.strictEqual(go('2.0', 'mi'), false, 'another one of the same name'); const out = { kind: 'branch', dir: 'HIGHWAY_OUT_RIGHT', road: 'Bay St' }; assert.deepStrictEqual([go('1.5', 'mi', out), go('1.0', 'mi', out)], [false, true]); assert.strictEqual(go(null, null, { road: 'X' }), false, 'nobody knows how far');
    },
    'its art: whole, drawn once, in short pieces; it fits the renderer beside every other design'() {
        W.EFFECTS.filter((e) => e.sheet && e.sheet !== 'small' && e.sheet !== 'wing').forEach((e) => { const s = W.art[e.sheet](() => undefined), r = e.rect; assert.deepStrictEqual([s.w, s.h], [r.w, r.h]); for (let x = 0; x < r.w; x++) assert.ok(s.data[x] + s.data[(r.h - 1) * r.w + x] < 40, e.name + ' cut'); for (let y = 0; y < r.h; y++) { assert.ok(s.data[y * r.w] + s.data[y * r.w + r.w - 1] < 40, e.name + ' cut at ' + y); for (let x = 0; x < r.w; x++) if (s.data[y * r.w + x] > 40) assert.ok(y + r.y > hood(x + r.x), e.name + ' under the edge'); } });
        const Art = require(A + 'mt_slant_art'); Art.steps().forEach((f) => f()); const J = Art.wing(), at = (x, y) => Art.LIST[J.data[(y - G.WING.y) * J.w + x - G.WING.x]]; [[170, 400, [22, 47, 113]], [820, 180, [47, 104, 247]], [1000, 250, [42, 95, 212]], [900, 410, [36, 81, 182]], [1080, 570, [49, 106, 247]], [560, 170, [68, 139, 252]], [690, 240, [247, 64, 139]], [900, 320, [8, 10, 22]]].forEach((q) => at(q[0], q[1]).forEach((c, i) => assert.ok(Math.abs(c - q[2][i]) < 26, q + ': ' + at(q[0], q[1]))));
        class Client extends EventEmitter { constructor() { super(); this.n = 0; this.px = 0; ['asset', 'effect', 'text', 'font', 'value'].forEach((k) => { this[k] = () => ++this.n; }); ['uniform', 'bind', 'link', 'set', 'setText', 'textStyle', 'connect', 'close'].forEach((k) => { this[k] = () => {}; }); Client.last = this; } pixels() { this.px++; } }
        const out = new ClusterOut({ log: quiet, now: () => 0, Client, theme: W }); out.start(); const c = Client.last; for (let i = 0; i < 3; i++) out.sheets(() => undefined); assert.strictEqual(c.px, 3 + 1 + 9); out.sheets((k) => (k === '_petrol' ? true : undefined)); assert.strictEqual(c.px, 3 + 1 + 10, 'another car: its bars\' figures alone');
        assert.ok(Object.keys(W.art).length + 3 + 1 <= 16, 'assets'); const S_ = {}; W.EFFECTS.forEach((e) => { if (e.sheet) S_[e.sheet] = W.sheetSize(e); }); const n = W.PICTURES.thumb.w * W.PICTURES.thumb.h * 4 + Object.keys(S_).reduce((a, k) => a + S_[k].w * S_[k].h, 0) + Object.keys(W.FACES).reduce((a, k) => a + W.FACES[k].w * W.FACES[k].h, 0); assert.ok(n * 2 < 5.2 * 1048576, String(n));
    },
    'drawn only when it is chosen for a driving mode'() {
        const was = W.paintSteps; let n = 0; const go = (mode) => { n = 0; require(A + 'mt_cluster').forget(); const d = drive(mode); for (let i = 0; i < 400; i++) { d.t += 100; d.eng.tele.set('speed', 0); d.feed('vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: 0 }); d.feed('vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 3200 }); d.eng._tick(); } d.eng.map.stop(); return n; };
        try { W.paintSteps = () => { n++; return []; }; ['mtrack', 'mwing', 'boomerang', 'factory'].forEach((m) => assert.strictEqual(go(m), 0, m)); assert.ok(go('slant') > 0); } finally { W.paintSteps = was; }
    },
    'engine: thirty pictures a second, the revs never past the car\'s; only what moves is sent, the speed\'s figure only when it is another one'() {
        const d = drive(); for (let i = 0; i < 60; i++) { d.t += 33; if (i % 3 === 0) d.car(60, 2000); d.eng._tick(); } assert.deepStrictEqual([d.eng.design, d.out.o.theme.id, d.out.shown, d.map], ['slant', 'slant', true, null]);
        const still = d.views.length; for (let i = 0; i < 30; i++) { d.t += 33; if (i % 3 === 0) d.car(60, 2000); d.eng._tick(); } assert.strictEqual(d.views.length, still, 'at rest nothing is sent');
        let kmh = 60, rpm = 2000; const y = [], bases = new Set(), says = new Set(); for (let i = 0; i < 60; i++) { d.t += 33; if (i % 3 === 0) { kmh += 0.4; rpm += 100; d.car(kmh, rpm); } d.eng._tick(); const v = d.out.view; y.push(v.uniforms.tach.u_val[0]); assert.ok(y[i] >= G.heightOf(rpm / 8000) - 0.11, 'past it'); assert.deepStrictEqual(v.only, ['tach', 'bars']); bases.add(v.base); says.add(v.texts.speed.text); }
        const m = y.slice(8).map((x, i) => y[i + 7] - x); assert.ok(m.every((x) => x > 0) && Math.max.apply(null, m) <= 1.25 * Math.min.apply(null, m) + 0.11, 'evenly: ' + m.join(' ')); assert.ok(bases.size <= says.size + 1, bases.size + ' of ' + says.size);
        assert.strictEqual(d.eng.guard.count(), 0); d.eng.map.stop();
    },
    'seen(): whatever the car changes that it shows is in it, or moves by itself'() {
        const strip = (v) => JSON.stringify([Object.assign({}, v.uniforms, { tach: Object.assign({}, v.uniforms.tach, { u_val: 0 }), bars: Object.assign({}, v.uniforms.bars, { u_a: 0 }), meter: Object.assign({}, v.uniforms.meter, { u_dot: 0 }) }), v.texts, v.hide, v.move]); let n = 0;
        const over = { speed: [0, 0.5, 30, 71, 82, null], stage: ['P', 'R', null], gear: [1, 8, null], coolant: [40, 100, 125, null], oil: [20, 99, 130, 150, null], fuelL: [1, 4, 25.8, null], rangeKm: [3, 500, null], soc: [2, 99, null], evPower: [-90, 0, 3, 100, null], outside: [-20, 0, 14.9, null], modeName: ['comfort', 'electric', null], consumption: [5, 9], boost: [0, 1, null], tripKm: [44], odoKm: [5], doors: [['FL']] };
        [{}, { _petrol: true }].forEach((set) => { const get = (k) => set[k], look = (a, b) => { P.PAGES.forEach((page) => { if (JSON.stringify(W.seen(a, get, page)) === JSON.stringify(W.seen(b, get, page))) { n++; assert.strictEqual(strip(build({}, {}, set, { signals: a, page })), strip(build({}, {}, set, { signals: b, page })), page); } }); }; Object.keys(over).forEach((k) => over[k].concat(T0[k]).forEach((x) => over[k].forEach((z) => look(signals({ [k]: x }), signals({ [k]: z }))))); [0, 501, 2004, 5990, 5996, 6000, null].forEach((a, i, all) => all.forEach((b) => look(signals({}, { rpm: a }), signals({}, { rpm: b })))); }); assert.ok(n > 60);
        const s = signals({ boost: 1.2, evPower: -30 }, { rpm: 3000 }), get = () => undefined, w = W.withNeedles(full({ evPower: -30 }), W.needles(s, get, 'bars')), b = build({}, {}, {}, { signals: s }); assert.deepStrictEqual([w.uniforms.tach, w.uniforms.bars], [b.uniforms.tach, b.uniforms.bars]);
    },
};
