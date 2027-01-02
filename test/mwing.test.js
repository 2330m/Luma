'use strict';
/* The iD8 Road View design: what it says, that nothing is made up, that it fits the panel, the renderer, the dash's edge and BMW's own drawing, and how the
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
const say = (v) => { const o = {}; Object.keys(v.texts).forEach((k) => { if (v.texts[k].text) o[k] = v.texts[k].text.replace(/¹/g, '1'); }); return o; };
const hood = (x) => { const h = C.CAR.hood; for (let i = 1; i < h.length; i++) if (x <= h[i][0]) return h[i - 1][1] + (h[i][1] - h[i - 1][1]) * (x - h[i - 1][0]) / (h[i][0] - h[i - 1][0]); return 0; };

module.exports = {
    'the values of the drawing it was made from'() {
        assert.deepStrictEqual(say(build({}, {}, { clock24: false })), { speed: '44', unit: 'mph', second: '71', secondUnit: 'km/h', gear: '4', unitL: 'mph', unitR: '1/min x1000', mode0: 'SPORT', mode1: 'HYBRID',
            clock: '9:39', half: 'am', range: '242', rangeUnit: 'mi', outside: '+58', outsideUnit: '°F', limit: '45' });
        const u = build({}).uniforms; assert.ok(near(u.fuel.u_val[0], 0.56)); assert.ok(near(u.oil.u_val[0], 0.5));
        assert.ok(near(u.left.u_val[0], G.heightOf(G.speedAt(44)), 0.1) && near(u.right.u_val[0], G.heightOf(0.5), 0.1));
    },
    'nothing made up: a car that sends nothing gives dashes, empty gauges, no limit and no mode'() {
        ['map', 'clean'].forEach((page) => {
            const v = W.build({ signals: Vs.signalsOf({}, { rpm: null }), page, clock: null, get: () => undefined }), t = say(v);
            ['unit', 'secondUnit', 'unitL', 'unitR', 'rangeUnit', 'outsideUnit'].forEach((k) => { delete t[k]; }); Object.keys(t).forEach((k) => assert.ok(/^[-–]+$/.test(t[k]), k + ': ' + t[k])); assert.deepStrictEqual(Object.keys(t).sort(), ['clock', 'gear', 'outside', 'range', 'second', 'speed']);
            assert.deepStrictEqual([v.uniforms.left.u_val[1], v.uniforms.right.u_val[1], v.uniforms.fuel.u_val[0], v.uniforms.oil.u_val[0], v.uniforms.trap.u_parts[3] - v.uniforms.trap.u_parts[0], v.uniforms.sign.u_kind[0]], [0, 0, -1, -1, 0, 0]);
            Object.keys(v.uniforms).forEach((l) => Object.keys(v.uniforms[l]).forEach((u) => v.uniforms[l][u].forEach((x) => assert.ok(typeof x === 'number' && isFinite(x), l + '.' + u))));
        });
        const odd = build({ speed: Infinity, oil: NaN, fuelL: 'x', outside: NaN }, { rpm: NaN, limit: { value: NaN, us: true } }); assert.strictEqual(odd.texts.speed.text, '–'); Object.keys(odd.uniforms).forEach((l) => Object.keys(odd.uniforms[l]).forEach((u) => odd.uniforms[l][u].forEach((x) => assert.ok(isFinite(x), l + '.' + u))));
    },
    'the scales: 0 at the foot, the end at the top, always climbing; an engine that is off reads 0, not nothing'() {
        assert.deepStrictEqual([G.point(0), G.point(1)], [[G.edge(G.SCALE.zero, 0, 0), G.SCALE.zero], [G.edge(G.SCALE.full, 0, 0), G.SCALE.full]]); G.SPEED.marks.forEach((v, i) => assert.ok(near(G.speedAt(v), i / 8, 1e-9), String(v))); for (let v = 1; v <= 200; v++) assert.ok(G.speedAt(v) > G.speedAt(v - 1)); assert.deepStrictEqual([G.speedAt(-5), G.speedAt(900)], [0, 1]); assert.ok(G.SCALE.full > G.BAND.top && G.SCALE.zero < G.BAND.bot); for (let i = 1; i <= 200; i++) { const p = G.point(i / 200); assert.ok(p[1] < G.point((i - 1) / 200)[1]); assert.ok(near(G.edge(p[1], 0, 0), p[0], 1e-6)); }
        assert.deepStrictEqual(build({}, { rpm: 0 }).uniforms.right.u_val, [G.SCALE.zero, 1]); assert.deepStrictEqual(build({ speed: 400 }).uniforms.left.u_val, [G.SCALE.full, 1]);
    },
    'in the red the gear turns red; over the limit the speed does, unless the limit is switched off'() {
        const red = [1, 0.231, 0.188, 1], gear = (rpm, set) => build({}, { rpm }, set).texts.gear.color; assert.notDeepStrictEqual(gear(5980), red); assert.deepStrictEqual(gear(6000), red); assert.deepStrictEqual(gear(5300, { redline: 5250 }), red);
        const speed = (mph, set, us) => build({ speed: mph * KM }, { limit: { value: us === false ? 70 : 45, us: us !== false } }, set).texts.speed.color; assert.notDeepStrictEqual(speed(50), red); assert.deepStrictEqual(speed(50.5), red); assert.notDeepStrictEqual(speed(90, { mwingLimit: false }), red); assert.deepStrictEqual(speed(50, {}, false), red);
        const tone = (o, k) => build(o).uniforms[k].u_tone.join(); assert.notStrictEqual(tone({ oil: 130 }, 'oil'), tone({}, 'oil')); assert.notStrictEqual(tone({ oil: 140 }, 'oil'), tone({ oil: 130 }, 'oil')); assert.notStrictEqual(tone({ fuelL: 5 }, 'fuel'), tone({}, 'fuel'));
    },
    'redline: the yellow, the red and the cut stand where the scale has them, at every step'() {
        require(A + 'mt_redline').STEPS.forEach((redline) => { const z = build({}, {}, { redline }).uniforms.right.u_zone; assert.ok(near(z[1], G.heightOf(redline / 8000), 0.1) && near(z[0], G.heightOf((redline - 500) / 8000), 0.1), String(redline)); });
    },
    'gear: a number, or the selector\'s letter; the plate says what drives, never how many wheels'() {
        const g = (o) => build(o).texts.gear.text; assert.deepStrictEqual([g({}), g({ program: 'S' }), g({ program: 'M' }), g({ stage: 'P' }), g({ stage: 'R' }), g({ gear: null }), g({ stage: null })], ['4', '4', '4', 'P', 'R', 'D', '–']);
        const m = (o, rpm, petrol) => S.modeOf(signals(o, { rpm }), petrol); assert.deepStrictEqual([m({}, 2000), m({}, 0), m({ evPower: -30 }, 0), m({ evPower: 0 }, 2000), m({}, 2000, true), m({ evPower: null }, 2000), m({ modeName: 'electric' }, 0), m({ modeName: null }, 2000)],
            [['SPORT', 'HYBRID'], ['SPORT', 'ELECTRIC'], ['SPORT', 'CHARGING'], ['SPORT', 'ENGINE'], ['SPORT'], ['SPORT'], ['ELECTRIC'], ['HYBRID']]);
    },
    'view: every uniform is in its shader and the other way round; every text fits its layer, clear of the dash\'s edge; within the renderer\'s limits'() {
        const src = W.shaders(), own = ['u_rect', 'u_alive', 'u_bright', 'u_spin'];
        S.CENTERS.forEach((page) => Object.keys(Gs.MODES).concat(null).forEach((modeName) => [{}, { clock24: false }, { redline: 4500 }].forEach((set) => [[270, 7990, 160, 45, -100], [0, 0, -30, 10, 60], [160, 6200, 100, 20, 50]].forEach((n) => [{ value: 100, us: true }, { value: 130, us: false }].forEach((limit) => {
            const v = build({ speed: n[0], oil: n[2], outside: n[3] * (n[0] ? 1 : -1), evPower: n[4], rangeKm: 1600, fuelL: 46, modeName }, { rpm: n[1], limit }, set, { page, demo: true, clock: { h: 22, m: 58 } });
            W.EFFECTS.forEach((e) => { const names = (src[e.shader].match(/^uniform (?!sampler)\w+ (\w+)/gm) || []).map((u) => u.split(' ')[2]).filter((u) => own.indexOf(u) < 0); Object.keys(v.uniforms[e.name]).forEach((u) => assert.ok(own.indexOf(u) >= 0 || names.indexOf(u) >= 0, e.name + ': ' + u)); names.forEach((u) => assert.ok(v.uniforms[e.name][u], e.name + ' never gets ' + u)); });
            const at = {};
            W.TEXTS.forEach((l) => {
                const x = v.texts[l.name], s = x.text, f = W.FACES[l.face]; if (!s) return; const k = x.size / f.line, w = F.width(f, s, f.capHeight * k, 0), base = x.y + f.ascent * k; at[l.name] = [x.x, x.x + w];
                assert.ok(F.covers(f, s), l.name + ': ' + s); assert.ok(Array.from(s).length <= l.max, l.name + ' length: ' + s); assert.ok(w <= l.w && x.size <= l.rect.h + 1, l.name + ' width ' + Math.round(w) + ': ' + s);
                assert.ok(x.x >= 52 && x.x + w <= 1868 && base <= 712, l.name + ': ' + s); assert.ok(base - f.capHeight * k > Math.max(hood(x.x), hood(x.x + w)), l.name + ' under the dash\'s edge');
            });
            // the row at the foot: nothing runs into its neighbour
            const belt = C.CAR.belt; assert.ok(at.rangeUnit[1] < belt[0] && v.move.sign + 8 >= belt[2], 'the seat belt');
            const q = v.uniforms.trap.u_parts, lean = G.TRAP.lean; assert.ok((at.half || at.clock)[1] + 12 < G.ROW.icon && at.rangeUnit[1] + 12 < v.move.sign + 8, 'clock, range, sign'); assert.ok(at.outside[1] < at.outsideUnit[0]);
            if (q[3] > q[0]) { assert.ok(v.move.sign + 8 + G.SIGN.w <= q[0]); ['mode0', 'mode1'].forEach((k, i) => { if (at[k]) assert.ok(at[k][0] >= q[i] + lean && at[k][1] <= q[i + 1], modeName + ': ' + at[k] + ' in ' + q); }); assert.ok(q[0] > G.TRAP_RECT.x && q[3] + lean < G.TRAP_RECT.x + G.TRAP_RECT.w, modeName); assert.ok(q[3] + lean <= 1190, 'clear of BMW\'s letters'); }
            assert.ok(at.speed[0] > 330 && at.speed[1] < G.MAP.x + 400 && at.gear[0] > 1300);
        })))));
        assert.ok(W.EFFECTS.length + W.TEXTS.length + 1 <= 64); W.EFFECTS.forEach((l) => assert.ok(l.rect.x >= 0 && l.rect.y >= 0 && l.rect.x + l.rect.w <= 1920 && l.rect.y + l.rect.h <= 720, l.name));
        Object.keys(src).forEach((k) => { assert.ok(Buffer.byteLength(src[k]) < 16384, k); assert.ok((src[k].match(/^uniform (?!sampler)/gm) || []).length <= 22, k); assert.ok(!/\bfor\b|\bwhile\b/.test(src[k]), k + ': no loops'); });
    },
    'the sheets: every number whole, under the dash\'s edge, clear of AUTO H and the (P)'() {
        const H = C.CAR.holdWindow, P = C.CAR.parkWindow, over = (w, x, y) => x >= w.x && x < w.x + w.w && y >= w.y && y < w.y + w.h;
        W.EFFECTS.filter((e) => e.sheet && e.sheet !== 'small').forEach((e) => { const s = W.art[e.sheet](() => undefined), r = e.rect; assert.deepStrictEqual([s.w, s.h, s.data.length], [r.w, r.h, r.w * r.h], e.name);
            for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) { if (s.data[y * r.w + x] < 40 || /^glass/.test(e.name)) continue; assert.ok(x > 0 && y > 0 && x < r.w - 1 && y < r.h - 1, e.name + ' cut at ' + x + ', ' + y); if (e.name === 'sign' || /^glass/.test(e.name)) continue; assert.ok(y + r.y > hood(x + r.x), e.name + ' under the edge at ' + (x + r.x)); assert.ok(!over(H, x + r.x, y + r.y) && !over(P, x + r.x, y + r.y), e.name + ' over BMW\'s sign'); } });
        for (let y = H.y; y < P.y + P.h; y++) assert.ok(G.mirror(G.edge(y, 0, 0)) + 3 < (y < P.y ? H.x : P.x), 'the band at ' + y);
        W.EFFECTS.filter((e) => e.shader !== 'ground').forEach((e) => { const r = e.rect; assert.ok(r.x + r.w <= P.x || r.y >= P.y + P.h || r.y + r.h <= P.y, e.name + ' over the (P)'); if (e.name !== 'right') assert.ok(r.x + r.w <= H.x || r.y >= H.y + H.h || r.y + r.h <= H.y, e.name + ' over AUTO H'); });
    },
    'BMW\'s strip: covered all but the gear letter; open just after the start, and at its ends with the row switched off'() {
        const u = (set, more) => build({}, {}, set, more).uniforms.bg; assert.deepStrictEqual([u({}).u_strip, u({ mwingRow: false }).u_strip, u({}, { fresh: true }).u_strip], [[0, 0], [1, 0], [1, 1]]);
        assert.deepStrictEqual([u({}).u_gearWin, u({ gearWindowX: 1400 }).u_gearWin], [[1366, 655, 94, 65], [1386, 655, 94, 65]]);
        const v = build({}, {}, {}, { fresh: true }), t = say(v); ['clock', 'range', 'outside', 'mode0', 'limit'].forEach((k) => assert.ok(!t[k], k)); assert.deepStrictEqual(v.hide.slice().sort(), ['cover', 'mapGround', 'meter', 'pane', 'rangeIcon', 'rows', 'sign', 'tires', 'turn']); assert.strictEqual(t.speed, '44');
    },
    'the map: whole in its breadth, inside of the picture the phone sends and between the gauges; the sign gives way to it'() {
        const M = G.MAP, s = M.src; assert.ok(near(M.w / M.h, s.w / s.h, 0.005) && M.w / s.w < 1.4, 'its shape, at most so much larger'); assert.ok(s.x + s.w <= 1088 && s.y + s.h <= 480); assert.ok(M.y > G.BAND.top && M.y + M.h <= G.BAND.bot);
        for (let y = M.y; y <= M.y + M.h; y += 2) assert.ok(M.x < G.edge(y, G.BAND.thin[0], G.BAND.thin[1]), 'it reaches the gauges, no end of it to be seen: ' + y); assert.strictEqual(M.x * 2 + M.w, 1920);
        assert.ok(/a = max\(a, cov\(\(m - el\)/.test(W.shaders().ground), 'and is covered from their inner lines on');
        const a = build({}, {}, {}, { page: 'map' }), b = build({}), u = (v) => { const o = Object.assign({}, v.uniforms); ['bg', 'mapGround', 'sideR'].forEach((k) => { o[k] = Object.assign({}, o[k], { u_map: 0 }); }); return o; }; assert.deepStrictEqual([a.uniforms.bg.u_map, b.uniforms.bg.u_map, b.hide], [[1], [0], ['mapGround', 'pane', 'rows', 'meter', 'tires', 'cover', 'turn']]);
        assert.deepStrictEqual([u(a), a.texts, a.move], [u(b), b.texts, b.move], 'a widget: nothing round it moves, changes its size or says something else'); ['top', 'sideL', 'sideR', 'inL', 'inR', 'light', 'word', 'pane'].concat(Object.keys(G.GLASS)).forEach((k) => assert.ok(a.hide.indexOf(k) >= 0, k)); assert.strictEqual(a.hide.length, 17);
    },
    'the ground: every place of the panel drawn once, on both pages, BMW\'s windows in a piece that leaves them open'() {
        S.CENTERS.forEach((page) => {
            const v = build({}, {}, {}, { page }), g = W.EFFECTS.filter((e) => !e.z && v.hide.indexOf(e.name) < 0), n = new Uint8Array(1920 * 720); g.forEach((e) => { const r = e.rect; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) n[y * 1920 + x]++; });
            assert.ok(n.every((c) => c === 1), page); const w = v.uniforms.bg; [w.u_gearWin, w.u_holdWin, w.u_parkWin].forEach((q) => g.forEach((e) => { const r = e.rect; if (q[0] < r.x + r.w && q[0] + q[2] > r.x && q[1] < r.y + r.h && q[1] + q[3] > r.y) assert.strictEqual(e.shader, 'ground', e.name); }));
        });
    },
    'the M: whole in its layer, its three colours meet in the gaps, clear of the lines of light; the same on the notch'() {
        [['word', G.WORD_RECT], ['badge', G.BADGE_RECT]].forEach((q) => { const r = q[1], h = G.MARK[q[0]], p = G.SMALL[q[0]], s = W.art.small(), fold = build({}).uniforms[q[0]].u_fold[0] * r.w, at = (x, y) => s.data[(p[1] + y) * s.w + p[0] + x]; assert.deepStrictEqual([p[2], p[3]], [r.w, r.h]); assert.ok(r.x + r.w / 2 === 960 && 48 * h / 68 < r.w / 2 - 1 && h < r.h - 1);
            for (let y = 1; y < r.h - 1; y++) { assert.strictEqual(at(0, y) + at(r.w - 1, y), 0); } const row = r.h >> 1, x = Math.round(r.w / 2 - fold); assert.ok(Math.min(at(x - 1, row), at(x, row)) < 140, q[0] + ' gap'); assert.ok(at(Math.round(r.w / 2 - 40 * h / 68), row) > 200, q[0] + ' leg'); });
        const b = G.LIGHT.blue, foot = G.WORD_RECT.y + G.WORD_RECT.h / 2 + G.MARK.word / 2; assert.ok(b[0][0] + (foot - b[0][1]) * (b[1][0] - b[0][0]) / (b[1][1] - b[0][1]) < 960 - 48 * G.MARK.word / 68 - 8 && foot < G.LIGHT.red[0][1] - 8);
    },
    'the painted glass: every panel in it, its colours along the row the shader gets, the two sides\' night meets without a step; drawn in pieces it is the same'() {
        const Art = require(A + 'mt_mwing_art'), at = (x, y) => { const k = Object.keys(G.GLASS).filter((n) => { const r = G.GLASS[n]; return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; })[0]; assert.ok(k, 'a sheet at ' + x + ', ' + y); const J = Art.glass(k), r = G.GLASS[k], v = J.data[(y - r.y) * r.w + x - r.x] / 255; let i = 1; while (i < 4 && v > Art.AT[i]) i++; const t = (v - Art.AT[i - 1]) / (Art.AT[i] - Art.AT[i - 1]), S_ = Art.STOPS[k], far = v < Art.AT[1] ? Math.pow(Math.max(0, 1 - Math.abs(x - 960) / 300), 2) : 0; return [0, 1, 2].map((c) => S_[i - 1][c] + (S_[i][c] - S_[i - 1][c]) * t + Art.reach(k)[c] * far); };
        W.paintSteps().forEach((f) => f());
        G.FACETS.forEach((q, n) => [0, 1].forEach((s) => { const F_ = q[s]; for (let y = F_[0] + 20; y < (s && n === 2 ? 440 : F_[1] - 20); y += 12) { const k = (y - F_[0]) / (F_[1] - F_[0]), l = F_[2] + (F_[3] - F_[2]) * k, r = F_[4] + (F_[5] - F_[4]) * k, x = Math.round((l + r) / 2), c = at(s ? 1919 - x : x, Math.round(y)); assert.ok(c[2] > 33, 'glass ' + n + ' at ' + y + ': ' + c); } }));
        for (let y = 140; y < 580; y += 20) { const a = at(959, y), b = at(960, y); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 2.4, 'the seam at ' + y + ': ' + a + ' / ' + b)); }
        // the colours of the drawing it was measured from
        [[420, 175, [34, 76, 151]], [1500, 175, [34, 76, 151]], [1100, 480, [29, 67, 137]]].forEach((q) => at(q[0], q[1]).forEach((v, i) => assert.ok(Math.abs(v - q[2][i]) < 5, q[0] + ': ' + at(q[0], q[1]))));
    },
    'its art is drawn once, and it fits the renderer\'s memory, also beside another design'() {
        class Client extends EventEmitter { constructor() { super(); this.n = 0; this.px = 0; ['asset', 'effect', 'text', 'font', 'value'].forEach((k) => { this[k] = () => ++this.n; }); ['uniform', 'bind', 'link', 'set', 'setText', 'textStyle', 'connect', 'close'].forEach((k) => { this[k] = () => {}; }); Client.last = this; } pixels() { this.px++; } }
        const out = new ClusterOut({ log: quiet, now: () => 0, Client, theme: W }); out.start(); const c = Client.last; assert.strictEqual(c.px, 3, 'the fonts'); out.sheets(() => undefined); out.sheets(() => undefined); assert.strictEqual(c.px, 3 + 1 + 12); out.apply(build({}));
        const S_ = {}; W.EFFECTS.forEach((e) => { if (e.sheet) S_[e.sheet] = W.sheetSize(e); }); const n = W.PICTURES.thumb.w * W.PICTURES.thumb.h * 4 + Object.keys(S_).reduce((a, k) => a + S_[k].w * S_[k].h, 0) + Object.keys(W.FACES).reduce((a, k) => a + W.FACES[k].w * W.FACES[k].h, 0); assert.ok(n * 2 < 5.2 * 1048576, 'room for it beside iD7 Track, and beside Vista with the head-up display: ' + n); assert.ok(Object.keys(S_).length + 3 + 1 <= 16, 'assets'); ['ring', 'apex', 'vista', 'boomerang', 'slant', 'gallery', 'id8drive'].forEach((d) => assert.ok(95 - require(A + 'mt_' + d).EFFECTS.length - W.EFFECTS.length - W.TEXTS.length >= 8, 'room for it while ' + d + ' gives way (mt_cluster.js retire())'));
    },
    'settings: the pages there are; every part that can be switched off goes, and only that'() {
        const o = {}; app.settings.forEach((x) => { o[x.key] = x; }); assert.deepStrictEqual(o.mwingCenter.options.map((x) => x[0]), S.CENTERS); assert.strictEqual(o.mwingCenter.default, 'clean');
        const all = Object.keys(say(build({}))), gone = (set) => { const t = say(build({}, {}, set)); return all.filter((k) => !t[k]).sort(); }; assert.deepStrictEqual([gone({ mwingRow: false }), gone({ mwingSecond: false }), gone({ mwingLimit: false })], [['clock', 'outside', 'outsideUnit', 'range', 'rangeUnit'], ['second', 'secondUnit'], ['limit']]);
        assert.deepStrictEqual(Bt.gauge('fuel', {}).scale, ['0', '1/2', '1']); assert.deepStrictEqual(Bt.gauge('oil', {}).scale, ['120', '210', '300']);
    },
    'engine: shows where it is chosen, the button steps to the map and back, a map that is gone gives the sign, Check Control takes it away'() {
        const v = {}; app.settings.forEach((s) => { v[s.key] = s.default; }); v.modeSport = 'mwing'; const outs = [], IF = 'de.bmw.infotainment.'; let t = 1e9;
        class Out extends EventEmitter { constructor(o) { super(); this.o = o; this.slot = null; this.mapLive = false; outs.push(this); } start() {} stop() {} sheets() {} setPreload() {} testPattern() {} watchdog() {} state() { return { link: 'ready', target: 'shown', features: { hostMap: true } }; } apply(w) { this.view = w; return 0; } setShown(on) { this.shown = on; } hostMap(s) { this.slot = s; this.mapLive = !!s; } }
        const eng = new Engine({ log: quiet, settings: { get: (k) => v[k], set() {}, onChange() {} }, signals: null, dataDir: os.tmpdir(), Out, now: () => t, mapSocket: '/nonexistent/x' }), feed = (i, f, x) => eng._signal(IF + i, f, x); eng.started = t; feed('checkcontrol.CheckControlMaster', 'basicList', []);
        const run = (ms) => { for (let i = 0; i < ms; i += 100) { t += 100; feed('vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: 6000 }); feed('vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 8000 }); feed('drivingexcitement.FES', 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: 1 }); eng._tick(); } }, page = () => eng.status().mwing.page;
        run(1500); const o = outs[outs.length - 1]; assert.deepStrictEqual([eng.design, o.o.theme.id, o.shown, page(), o.view.texts.speed.text], ['mwing', 'mwing', true, 'clean', '58']);
        Object.keys(S.SWITCH).forEach((k) => { if (k !== 'map') v[S.SWITCH[k]] = false; }); eng.simulateBc(); run(1000); assert.strictEqual(page(), 'clean', 'no phone map: nothing to step to'); eng.map.playing = true; run(200); eng.simulateBc(); run(3000); assert.deepStrictEqual([page(), o.slot], ['map', G.MAP]); eng.simulateBc(); run(1000); assert.strictEqual(page(), 'clean');
        eng.simulateBc(); run(3000); assert.strictEqual(page(), 'map'); eng.map.playing = false; run(1000); assert.strictEqual(page(), 'clean');
        const one = o.view; run(100); assert.strictEqual(o.view, one, 'nothing changed: nothing made again');
        // BMW's message has its place at the foot; one it marks red, and any with the switch off, gets the whole cluster
        feed('KombiInterface_2', 'newCCMessage', { ccmId: 30 }); run(200); assert.deepStrictEqual([o.shown, o.view.uniforms.bg.u_note, o.view.hide.indexOf('trap') >= 0, o.view.texts.mode0.text], [true, [1], true, '']); run(16000); assert.deepStrictEqual([o.shown, o.view.uniforms.bg.u_note], [true, [0]]);
        feed('KombiInterface_2', 'newCCMessage', { ccmId: 32, cCColor: 1 }); run(200); assert.deepStrictEqual([o.shown, eng.decision.reason], [false, 'cc']); run(20000); assert.strictEqual(o.shown, true); v.alertBmw = false;
        feed('KombiInterface_2', 'newCCMessage', { ccmId: 31 }); run(200); assert.deepStrictEqual([o.shown, eng.decision.reason], [false, 'cc']); assert.strictEqual(eng.guard.count(), 0); eng.map.stop();
    },
    'thirty pictures a second: between two values of the car both needles move on every one, never past what it said; the figures are the car\'s own'() {
        const v = {}; app.settings.forEach((x) => { v[x.key] = x.default; }); v.modeSport = 'mwing'; const IF = 'de.bmw.infotainment.', views = []; let t = 1e9, out;
        class Out extends EventEmitter { constructor() { super(); out = this; } start() {} stop() {} sheets() {} setPreload() {} testPattern() {} watchdog() {} hostMap() {} setShown(on) { this.shown = on; } state() { return { link: 'ready', target: 'shown', features: { hostMap: true } }; } apply(w) { if (w !== this.view) views.push(w); this.view = w; return 0; } }
        const eng = new Engine({ log: quiet, settings: { get: (k) => v[k], set() {}, onChange() {} }, signals: null, dataDir: os.tmpdir(), Out, now: () => t, mapSocket: '/nonexistent/x' }), feed = (i, f, x) => eng._signal(IF + i, f, x); eng.started = t - 1e6; feed('checkcontrol.CheckControlMaster', 'basicList', []);
        const car = (kmh, rpm) => { feed('vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: Math.round(kmh * 64) }); feed('vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: Math.round(rpm * 4) }); feed('drivingexcitement.FES', 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: 1 }); };
        for (let i = 0; i < 60; i++) { t += 33; if (i % 3 === 0) car(60, 2000); eng._tick(); }
        const still = views.length, one = out.view; for (let i = 0; i < 30; i++) { t += 33; if (i % 3 === 0) car(60, 2000); eng._tick(); } assert.ok(out.shown && views.length === still && out.view === one, 'at rest nothing is sent');
        // a pull: a new value every 100 ms, 20 km/h and 2000 rpm a second
        const sp = [], rv = [], base = new Set(); let kmh = 60, rpm = 2000;
        for (let i = 0; i < 60; i++) { t += 33; if (i % 3 === 0) { kmh += 2; rpm += 100; car(kmh, rpm); } eng._tick(); const u = out.view.uniforms; sp.push(u.left.u_val[0]); rv.push(u.right.u_val[0]); base.add(out.view.base); assert.ok(u.left.u_val[0] >= G.heightOf(G.speedAt(kmh / KM)) - 0.11 && u.right.u_val[0] >= G.heightOf(rpm / G.REV.max) - 0.6, 'not past it: ' + [i, kmh, rpm, u.left.u_val[0], G.heightOf(G.speedAt(kmh / KM)), u.right.u_val[0], G.heightOf(rpm / G.REV.max)]); assert.deepStrictEqual(out.view.only, ['left', 'right']); }
        [sp, rv].forEach((y, n) => { const d = y.slice(8).map((x, i) => y[i + 7] - x); assert.ok(d.every((x) => x > 0), n + ': it moves on every picture: ' + d.join(' ')); assert.ok(Math.max.apply(null, d) <= 1.25 * Math.min.apply(null, d) + 0.11, n + ': evenly: ' + d.join(' ')); });
        assert.ok(base.size <= 42, 'all else only with the figures: ' + base.size);
        // the speed is lost: a dash at once; back again: there at once, no run up from 0
        for (let i = 0; i < 300; i++) { t += 33; feed('vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 8000 }); eng._tick(); } assert.strictEqual(eng.guard.count(), 0); eng.map.stop();
    },
    'the widgets: only what the car says, a dash for the rest; nothing round them changes'() {
        const more = { boost: 0.5, coolant: 98, gLat: 0.2, gLon: -0.1, tyreP: { FL: 2.35, FR: 2.35, RL: 2.0, RR: 2.2 }, tyreT: { FL: 30, FR: 29, RL: 22, RR: 22 }, tyreTarget: { FL: 2.3, FR: 2.3, RL: 2.3, RR: 2.2 } }, media = { title: 'A song', artist: 'Somebody', pos: 84, len: 210 };
        const peaks = new S.Peaks(); [[0.3, 0], [0, -0.42], [-0.11, 0.1]].forEach((q) => peaks.add(q[0], q[1])); const at = (page, o, x) => W.build({ signals: Object.assign({ peaks }, signals(Object.assign({}, more, o), Object.assign({ media }, x))), page, clock: { h: 9, m: 39 }, get: () => undefined });
        const own = (v) => { const t = say(v), o = {}; Object.keys(t).forEach((k) => { if (/^[vn][0-9]$/.test(k)) o[k] = t[k]; }); return o; };
        assert.deepStrictEqual(own(at('engine')), {}); const e = at('engine').uniforms.rows; assert.deepStrictEqual([e.u_kind, e.u_a], [[0], [0.25, 0.485, 0, 0]]); assert.deepStrictEqual(own(at('engine', { boost: null, coolant: null })), { v0: '–', v1: '–' }); assert.deepStrictEqual(at('engine', { boost: null }).uniforms.rows.u_a[0], -1); assert.deepStrictEqual(at('engine', { coolant: 125 }).uniforms.rows.u_a[3], 2, 'too hot');
        assert.deepStrictEqual(own(at('sport')), { v0: '22', n0: '% electric', v1: '7.3', n1: 'psi boost' }); assert.deepStrictEqual(own(at('sport', { evPower: -30 })).n0, '% charging'); assert.deepStrictEqual(own(at('sport', { evPower: null, boost: null })), { v0: '–', n0: '% electric', v1: '–', n1: 'psi boost' });
        { const of = (n) => require('../apps/luma/mt_' + n).shaders().rows, tick = (x) => /vec3 tick = mix\(white, (.*), step\(abs/.exec(x)[1]; assert.ok(/^vec3/.test(tick(of('mwing')))); assert.strictEqual(of('slant'), of('mwing'), 'iD8 Sport: the same'); ['gallery', 'id8drive'].forEach((n) => assert.ok(/^hued/.test(tick(of(n))), n + ': in its own color')); assert.deepStrictEqual(['ecopro', 'comfort', 'sport', 'sportind', 'sportplus', null].map(S.stepOf), [1, 1, 2, 2, 3, 0]); assert.strictEqual(at('setup').uniforms.rows.u_a[0], S.stepOf(signals({}, {}).slot), 'the red one is the step it stands at'); }
        assert.deepStrictEqual(own(at('setup')), { n0: 'SPORT', n1: 'DRIVE', n2: 'ENGINE ON', n3: 'TIRE LOW' }); assert.deepStrictEqual(own(at('g')), { v0: '0.42', v1: '0.11', v2: '0.30', v3: '0.10' }); assert.deepStrictEqual(at('g').uniforms.meter.u_dot, [30.3, 15.1]);
        assert.deepStrictEqual(own(W.build({ signals: signals({}), page: 'g', clock: null, get: () => undefined })), { v0: '–', v1: '–', v2: '–', v3: '–' }); assert.deepStrictEqual(own(at('tires')), { v0: '34', v1: '34', v2: '29', v3: '32', v4: '86', v5: '84', v6: '72', v7: '72' }); assert.deepStrictEqual(at('tires').uniforms.tires.u_a.slice(0, 2), [0, 0]); assert.ok(at('tires').uniforms.tires.u_a[2] > 0); assert.deepStrictEqual(at('tires', { tyreP: null }).uniforms.tires.u_a, [3, 3, 3, 3]);
        assert.deepStrictEqual(own(at('media')), { n0: 'A song', n1: 'Somebody', n2: '1:24 / 3:30' }); assert.deepStrictEqual(own(at('media', {}, { media: null })), { n0: 'No active source.' }); const c = at('media', {}, { media: Object.assign({ cover: { id: 7, image: { width: 2, height: 2, data: Buffer.alloc(16, 200) } } }, media) }); assert.deepStrictEqual([c.pictures.thumb.key, c.pictures.thumb.make().length, c.uniforms.cover.u_on], [7, W.PICTURES.thumb.w * W.PICTURES.thumb.h * 4, [1]]);
        // round them: the same as with the sign
        const sign = at('clean'), WID = ['rows', 'meter', 'tires', 'cover']; S.CENTERS.filter((p) => p !== 'map' && p !== 'clean').forEach((p) => { const v = at(p); Object.keys(sign.uniforms).filter((k) => WID.indexOf(k) < 0).forEach((k) => assert.deepStrictEqual(v.uniforms[k], sign.uniforms[k], p + ' ' + k)); Object.keys(sign.texts).filter((k) => !/^[vn][0-9]$/.test(k)).forEach((k) => assert.deepStrictEqual(v.texts[k], sign.texts[k], p + ' ' + k)); assert.strictEqual(WID.filter((k) => v.hide.indexOf(k) < 0).length, 1, p); });
    },
    'a tire\'s warning is readable on the red stripe: on a dark plate as large as its figure, none under a tire that is fine'() {
        const src = W.shaders().tires, m = /vec2\(x - ([\d.]+), p\.y - mix\(([\d.]+), ([\d.]+), low\) \+ ([\d.]+)\)\) - vec2\(([\d.]+), ([\d.]+)\)/.exec(src).slice(1).map(Number), r = 6, t = build({ tyreP: { FL: 2.35, FR: 1.6, RL: 2.35, RR: 1.6 }, tyreT: { FL: 20, FR: 20, RL: 20, RR: 20 }, tyreTarget: { FL: 2.3, FR: 2.3, RL: 2.3, RR: 2.3 } }, {}, {}, { page: 'tires' });
        assert.deepStrictEqual(t.uniforms.tires.u_a, [0, 2, 0, 2]); assert.ok(/step\(0\.5, level\) \* step\(level, 2\.5\)/.test(src)); [1, 3].forEach((i) => { const l = W.TEXTS.filter((q) => q.name === 'v' + i)[0], f = W.FACES[l.face], x = t.texts['v' + i], k = x.size / f.line, w = F.width(f, x.text, f.capHeight * k, 0), base = x.y + f.ascent * k, mid = m[i >> 1 ? 2 : 1] - m[3]; assert.ok(x.x - 960 > m[0] - m[4] - r && x.x + w - 960 < m[0] + m[4] + r && base < mid + m[5] + r && base - f.capHeight * k > mid - m[5] - r, [x.x - 960, w, base, mid].join()); });
    },
    'G meter: MAX G stands clear of the lower figure, whatever that says (it ran under 0.00 in the car, 1 January 2027)'() {
        const s = W.art.note(), M = G.METER, ink = [1e9, 0]; for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.data[y * s.w + x] > 40) { ink[0] = Math.min(ink[0], x + M.x); ink[1] = Math.max(ink[1], x + M.x); }
        [0, 0.88, 1.5].forEach((g) => { const k = new S.Peaks(); k.add(0, 0); k.down = g; const v = build({ gLat: 0, gLon: 0 }, { }, {}, { page: 'g', signals: Object.assign({ peaks: k }, signals({ gLat: 0, gLon: 0 })) }).texts.v3; assert.strictEqual(v.text.replace(/¹/g, '1'), g.toFixed(2)); assert.ok(ink[1] + 6 < v.x && v.x < M.cx - 30 && ink[0] > M.cx - 151, g + ': ' + ink + ' ' + v.x); });
    },
    'G meter: the largest pull each way is kept, the dot never leaves its line'() {
        const k = new S.Peaks(); for (let i = 0; i < 400; i++) { const a = i * 0.7, q = 0.1 + (i % 9) * 0.1, x = q * Math.cos(a), y = q * Math.sin(a); k.add(x, y); const d = W.needles(Object.assign({ peaks: k }, signals({})), 44, [x, y]).dot; assert.ok(Math.hypot(d[0], d[1]) <= G.METER.r + 1); } assert.ok(near(Math.max.apply(null, k.r), 0.9, 0.011)); { const o = S.outline([0.5, 0, 0, 0, 0.5, 0, 0, 0, 0.5, 0, 0, 0, 0.5, 0, 0, 0]); assert.ok(o.every((v) => v > 0.3 && v <= 0.5), 'no spikes: ' + o); assert.deepStrictEqual(S.outline(new Array(16).fill(0)), new Array(16).fill(0)); assert.deepStrictEqual(S.outline([0.4].concat(new Array(15).fill(0))), [0.4].concat(new Array(15).fill(0))); } k.add(NaN, 1); k.add(9, 0); assert.strictEqual(k.right, 1.5);
        const b = build({}, {}, {}, { page: 'g' }), at = W.needles(Object.assign({ peaks: k }, signals({})), 44, [0.5, 0]); assert.deepStrictEqual(W.withNeedles(b, at).only, ['left', 'right', 'meter']); assert.deepStrictEqual(W.withNeedles(b, W.needles(signals({}), 44, null)).only, ['left', 'right']);
    },
    'drawn only when it is chosen: with iD8 Road View in no driving mode none of its art is made'() {
        const Art = require(A + 'mt_mwing_art'), was = W.paintSteps, art = Object.assign({}, W.art); let n = 0; const go = (mode, one) => { n = 0; require(A + 'mt_cluster').forget(); const v = {}; app.settings.forEach((x) => { v[x.key] = x.default; }); ['modeSportPlus', 'modeSport', 'modeComfort', 'modeEcoPro', 'modeAdaptive', 'modeElectric', 'modeHybrid'].forEach((k) => { if (v[k] !== undefined) v[k] = mode; }); if (one) v.modeSport = one; let t = 1e9;
            class Out extends EventEmitter { start() {} stop() {} sheets() {} setPreload() {} testPattern() {} watchdog() {} hostMap() {} setShown() {} state() { return { link: 'ready', target: 'shown', features: {} }; } apply() { return 0; } }
            const eng = new Engine({ log: quiet, settings: { get: (k) => v[k], set() {}, onChange() {} }, signals: null, dataDir: os.tmpdir(), Out, now: () => t, mapSocket: '/nonexistent/x' }); eng.started = t; eng._signal('de.bmw.infotainment.checkcontrol.CheckControlMaster', 'basicList', []);
            for (let i = 0; i < 400; i++) { t += 100; eng._signal('de.bmw.infotainment.vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: 0 }); eng._signal('de.bmw.infotainment.vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 3200 }); eng._tick(); } eng.map.stop(); return n; };
        try { W.paintSteps = () => { n++; return []; }; Object.keys(art).forEach((k) => { W.art[k] = () => { n++; return art[k](); }; }); assert.strictEqual(go('mtrack'), 0); assert.strictEqual(go('factory'), 0); assert.ok(go('mtrack', 'mwing') > 0, 'chosen for one mode: ready before that is asked for'); } finally { W.paintSteps = was; Object.assign(W.art, art); } assert.ok(Art.steps().length > 20, 'in short pieces');
    },
    'seen(): whatever the car changes that the design shows is in it, or is a needle'() {
        const strip = (v) => { const u = Object.assign({}, v.uniforms); ['left', 'right'].forEach((k) => { u[k] = Object.assign({}, u[k], { u_val: 0 }); }); u.meter = Object.assign({}, u.meter, { u_dot: 0 }); return JSON.stringify([u, v.texts, v.hide, v.move]); }, get = () => undefined, PAGES = S.CENTERS;
        const over = { speed: [0, 0.5, 30, 71, 82, 200], stage: ['P', 'R', 'N', null], gear: [1, 8, null], program: ['S', 'M'], coolant: [40, 125], oil: [20, 99, 99.5, 130, 150, null], fuelL: [1, 4, 8, 25.8, 46, null], rangeKm: [3, 500, null], soc: [2, 99], evPower: [-90, -2, 0, 3, 100, null], outside: [-20, 0, 2, 14.9, null], modeName: ['comfort', 'electric', null], mode: ['eco', 'electric', 'sportplus', null], boost: [0, 0.5, 1, 1.004, 2, null], gLat: [0.1, 0.101, null], gLon: [0.3, null], tyreP: [{ FL: 2, FR: 2, RL: 2, RR: 2 }, { FL: 2.4, FR: 2.4, RL: 2.4, RR: 2.4 }, null], tyreT: [{ FL: 20, FR: 20, RL: 20, RR: 20 }, null], doors: [['FL']], ccCount: [3], gearSel: [1], tripKm: [44], odoKm: [5], dayNight: ['night'], gearBox: [2] };
        let n = 0; const look = (a, b) => { if (JSON.stringify(W.seen(a, get)) === JSON.stringify(W.seen(b, get))) { n++; PAGES.forEach((page) => { if (JSON.stringify(W.seen(a, get, page)) === JSON.stringify(W.seen(b, get, page))) assert.strictEqual(strip(build({}, {}, {}, { signals: a, page })), strip(build({}, {}, {}, { signals: b, page })), page); }); } };
        Object.keys(over).forEach((k) => over[k].concat(T0[k]).forEach((x) => over[k].forEach((y) => look(signals({ [k]: x }), signals({ [k]: y })))));
        [0, 400, 501, 2000, 2004, 5990, 5996, 6000, 7000, null].forEach((a, i, all) => all.forEach((b) => look(signals({}, { rpm: a }), signals({}, { rpm: b })))); [null, { value: 30, us: true }, { value: 45, us: false }].forEach((l, i, all) => all.forEach((m) => look(signals({}, { limit: l }), signals({}, { limit: m })))); assert.ok(n > 60, String(n));
        // the needles alone: what build() itself would draw
        const s = signals({ speed: 120 }, { rpm: 3000 }), w = W.withNeedles(build({}), W.needles(s, 120 / KM)), b = build({}, {}, {}, { signals: s }); assert.deepStrictEqual([w.uniforms.left, w.uniforms.right], [b.uniforms.left, b.uniforms.right]);
    },
};
