'use strict';
/* The Glass Wing design: what its cards, pages and warnings say, that nothing is made up, and that it fits the panel, the
 * renderer and BMW's own drawing. Node 8 compatible. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const EventEmitter = require('events');
const A = '../apps/luma/';
const C = require(A + 'mt_config');
const D = require(A + 'mt_decode');
const F = require(A + 'mt_fonts');
const G = require(A + 'mt_glass_geom');
const Gl = require(A + 'mt_glass');
const S = require(A + 'mt_glass_state');
const SH = require(A + 'mt_glass_shaders');
const Cv = require(A + 'mt_glass_cover');
const Co = require(A + 'mt_glass_colors');
const { ClusterOut } = require(A + 'mt_cluster');
const { Engine } = require(A + 'mt_engine');
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps', 'luma', 'app.json'), 'utf8'));

const quiet = { info() {}, warn() {}, error() {}, debug() {} };
const DARK = { green: 0, red: 0, halo: 0, haloGreen: 0, wedge: 0 };
const T0 = { speed: 109.4, stage: 'D', gear: 4, program: null, coolant: 92, oil: 100, fuelL: 33.12, rangeKm: 426.5, boost: 1.1, soc: 84, evRangeKm: 29, evPower: 22, outside: 7.2,
    consumption: 6.88, avgSpeed: 66, tripKm: 59.9, tripMin: 54, tyreP: { FL: 2.5, FR: 1.9, RL: 2.6, RR: 2.6 }, tyreT: { FL: 20, FR: 20, RL: 19, RR: 19 }, tyreTarget: { FL: 2.5, FR: 2.5, RL: 2.6, RR: 2.6 } };
const SONG = { title: 'Midnight Drive', artist: 'The Night Run', progress: 0.62 };
const signals = (over, o) => S.signalsOf(Object.assign({}, T0, over), Object.assign({ rpm: 2100, tankLitres: 46 }, o));
function build(over, o, cfg, page, glow, get) {
    const s = signals(over, o), c = Object.assign({}, S.DEFAULT_CONFIG, cfg);
    return Gl.build({ state: S.buildGlassState(c, s, page || 'tpms'), signals: s, glow: glow || DARK, demo: false, night: false, get: get || (() => undefined) });
}
const card = (id, over, o) => S.buildSideCardData(id, signals(over, o));

module.exports = {
    'config: unknown widgets fall back to the defaults, and the settings offer exactly the widgets there are'() {
        assert.deepStrictEqual(S.resolveConfig(), Object.assign({}, S.DEFAULT_CONFIG));
        const c = S.resolveConfig({ center: 'nope', leftTop: 'media', rightBottom: 7, subReadout: 'none' });
        assert.deepStrictEqual([c.center, c.leftTop, c.rightBottom, c.subReadout], ['map', 'media', 'epower', 'none']);
        const o = {}; app.settings.forEach((x) => { o[x.key] = x; });
        const ids = (k) => o[k].options.map((x) => x[0]);
        assert.deepStrictEqual(ids('glassCenter'), S.CENTER_WIDGETS); assert.deepStrictEqual(ids('glassSub'), S.SUB_READOUTS);
        ['glassLT', 'glassLB', 'glassRT', 'glassRB'].forEach((k) => assert.deepStrictEqual(ids(k), S.SIDE_WIDGETS));
        assert.deepStrictEqual(S.configOf((k) => o[k] && o[k].default), Object.assign({}, S.DEFAULT_CONFIG));
    },
    'oil: amber from 266 degF, red from 284 degF, on the card and under the speed'() {
        const sev = (c) => S.resolveOilSeverity(c * 9 / 5 + 32);
        assert.deepStrictEqual([sev(129.9), sev(130), sev(139.9), sev(140)], ['normal', 'warning', 'warning', 'critical']);
        assert.strictEqual(S.resolveOilSeverity(null), 'none');
        assert.strictEqual(card('oil', { oil: 141 }).accent, '#ff3b30'); assert.strictEqual(card('oil', { oil: 131 }).accent, '#ff9f0a');
        const t = build({ oil: 131 }).texts;
        assert.deepStrictEqual([t.subr0.text, t.subb0.text, t.subr1.text], ['OIL', '268', '°F']); assert.ok(t.subb0.color[0] > 0.9 && t.subb0.color[2] < 0.2);
    },
    'coolant warns as in the other designs; what is too hot and hidden comes under the speed'() {
        assert.deepStrictEqual([111, 112, 118].map((c) => card('coolant', { coolant: c }).accent), ['#2f8cff', '#ff9f0a', '#ff3b30']);
        const sub = (over, cfg) => build(over, {}, cfg).texts.subr0.text, bare = { subReadout: 'none' };
        assert.deepStrictEqual([sub({}, bare), sub({ oil: 131 }, bare), sub({ coolant: 113 }, bare), sub({ coolant: 113 }, {}), sub({ oil: 131 }, { subReadout: 'coolant' })], ['', 'OIL', 'COOLANT', 'COOLANT', 'OIL']);
        assert.strictEqual(sub({ oil: 131 }, { subReadout: 'none', leftTop: 'oil' }), '', 'a card shows it already'); assert.strictEqual(sub({ oil: 131, coolant: 119 }, { subReadout: 'coolant' }), 'COOLANT', 'the critical one'); assert.strictEqual(sub({ oil: 131, coolant: 113 }, {}), 'OIL');
        const t = build({ coolant: 119 }, {}, { subReadout: 'coolant' }).texts.subb0.color; assert.ok(t[0] > 0.9 && t[1] < 0.4);
        assert.deepStrictEqual(build({ tyreP: { FL: 2.5, FR: 2.15, RL: 2.0, RR: 2.6 } }).uniforms.mid.u_warn, [0, 1, 2, 0]);
    },
    'badge: the driving mode the car reports, by its own name; nothing heard is a dash, never a guess'() {
        const name = (v) => D.modeName({ actualValueModeDrivingExperience: v }), says = (v) => { const v2 = build({ modeName: name(v) }); return v2.texts.modeb0.text; };
        assert.deepStrictEqual([1, 2, 3, 4, 7, 10].map(says), ['SPORT', 'SPORT+', 'SPORT INDIVIDUAL', 'COMFORT', 'ECO PRO', 'ADAPTIVE']);
        assert.deepStrictEqual([15, 16, 17, 18, 19, 20, 21, 22, 23].map(says), ['SPORT', 'SPORT INDIVIDUAL', 'HYBRID', 'ECO PRO', 'HYBRID', 'ELECTRIC', 'ELECTRIC', 'BATTERY CONTROL', 'SPORT+']);
        assert.strictEqual(says('PHEV_BATTERYCONTROL'), 'BATTERY CONTROL'); [0, 14, 99, null, undefined, 'NEW_MODE'].forEach((v) => assert.strictEqual(says(v), '–', String(v)));
        assert.strictEqual(D.driveMode({ actualValueModeDrivingExperience: 17 }), 'comfort', 'the setting it follows is still COMFORT');
        Object.keys(S.MODES).forEach((m) => { const u = build({ modeName: m }).uniforms.wingR; assert.ok(u.u_badge[3] >= 60 && u.u_badge[3] <= 125, m + ' ' + u.u_badge[3]); assert.ok(S.MODES[m][3] === null ? u.u_icon[0] === -1 : G.ICONS[u.u_icon[0]] === S.MODES[m][3]); });
        assert.deepStrictEqual([S.resolveBadge('constructor').label, S.resolveBadge(null).icon], ['–', null]);
    },
    'E-power, from full regeneration to full power: always the car\'s number, never cut, inside its card; no word at 0 and 1 %'() {
        const k = G.CARDS[1], size = {};
        for (let i = -1000; i <= 1000; i++) {
            const p = i / 10, v = build({ evPower: p }), r = Math.round(p), t = ['c3b0', 'c3b1', 'c3r0', 'c3r1'].map((n) => v.texts[n]).filter((x) => x.text);
            assert.strictEqual(t.map((x) => x.text).join(' '), Math.abs(r) + '%' + (Math.abs(r) < 2 ? '' : r < 0 ? ' · REGEN' : ' · E-DRIVE'), String(p));
            // the words end where the card's do, and start inside it
            const f = (x, n) => F.width(Gl.FACES[n], x.text, Gl.FACES[n].capHeight * (x.size * Gl.FACES[n].size / Gl.FACES[n].line) / Gl.FACES[n].size, 0), first = v.texts.c3b0;
            assert.ok(first.x >= G.W - k.text - k.room - 1, p + ' starts at ' + first.x); size[first.size] = 1;
            const last = v.texts.c3r0.text ? v.texts.c3r0 : first; assert.ok(last.x + f(last, last === first ? 'b' : 'r') <= G.W - k.text + 2, String(p));
            // the bar's end, and its white mark (1.2 px to each side): inside the card's glass at both ends
            const u = v.uniforms.wingR, at = u.u_ratio[1]; assert.ok(at >= 0 && at <= 1 && u.u_c1[3] === 2); assert.ok(Math.abs(at - (0.5 + p / 200)) < 0.001);
            const lo = G.W - k.text - k.room + k.room * at - 1.7, hi = lo + 3.4, y = k.bottom - 10;
            assert.ok(hi < G.W - G.outerX(y) - G.GLASS - 2 && lo > G.W - G.trayX(k.bottom - 22) + 14 + 2, p + ': ' + lo);
        }
        assert.strictEqual(Object.keys(size).length, 1, 'one size: it does not grow and shrink with the number');
        [105, 1000, -1000].forEach((p) => { const r = build({ evPower: p }).uniforms.wingR.u_ratio[1]; assert.ok(r === 0 || r === 1); });
        assert.strictEqual(build({ evPower: null }).texts.c3b0.text, '–'); assert.strictEqual(build({ evPower: null }).uniforms.wingR.u_c1[3], 0, 'no value, no bar');
    },
    'gear: P R N, the program and the gear; not known is a dash, never P'() {
        const g = (o) => S.formatGear(Object.assign({ stage: 'D', gear: 3, program: null }, o));
        assert.deepStrictEqual([g(), g({ program: 'S' }), g({ program: 'M' }), g({ gear: null }), g({ stage: 'P' }), g({ stage: 'R' })], ['D3', 'S3', 'M3', 'D', 'P', 'R']);
        assert.strictEqual(g({ stage: null }), '–');
    },
    'cards: the values as the design writes them'() {
        const v = (id, o) => card(id, o).value;
        assert.strictEqual(v('fuel'), '72% · 265 mi'); assert.strictEqual(v('boost'), '16.0 psi'); assert.strictEqual(v('batt'), '84% · 18 mi');
        assert.strictEqual(v('epower'), '22% · E-DRIVE'); assert.strictEqual(v('epower', { evPower: -40 }), '40% · REGEN'); assert.strictEqual(v('epower', { evPower: 0 }), '0%'); assert.strictEqual(v('epower', { evPower: 1.4 }), '1%'); assert.strictEqual(v('epower', { evPower: -1.6 }), '2% · REGEN');
        assert.strictEqual(v('trip'), '34.2 mpg · 37.2 mi'); assert.strictEqual(v('ambient'), '45 °F');
        const t = card('tpms').corners; assert.deepStrictEqual(t.map((c) => c.psi + '!'.repeat(c.level)), ['36', '28!!', '38', '38']);
        assert.strictEqual(card('media', {}, { media: SONG }).title, 'Midnight Drive'); assert.strictEqual(card('media').title, 'No media');
    },
    'nothing made up: a car that sends nothing gives dashes, empty bars and no marker'() {
        S.CENTER_WIDGETS.forEach((page) => {
            const s = S.signalsOf({}, { rpm: null }), v = Gl.build({ state: S.buildGlassState(S.DEFAULT_CONFIG, s, page), signals: s, glow: DARK, get: () => undefined });
            Object.keys(v.texts).forEach((k) => assert.ok(!/\d/.test(v.texts[k].text), k + ': ' + v.texts[k].text));
            assert.strictEqual(v.uniforms.wingL.u_val[0], -1); assert.strictEqual(v.uniforms.wingR.u_val[0], -1);
            [v.uniforms.wingL, v.uniforms.wingR].forEach((u) => { assert.strictEqual(u.u_c0[3], 0); assert.strictEqual(u.u_c1[3], 0); });
            assert.strictEqual(v.uniforms.mid.u_prog[0], -1); assert.strictEqual(v.uniforms.mid.u_art[0], 0);
            Object.keys(v.uniforms).forEach((l) => Object.keys(v.uniforms[l]).forEach((u) => v.uniforms[l][u].forEach((x) => assert.ok(typeof x === 'number' && isFinite(x), l + '.' + u))));
        });
        S.SIDE_WIDGETS.filter((w) => w !== 'media' && w !== 'tpms' && w !== 'none').forEach((w) => assert.strictEqual(S.buildSideCardData(w, S.signalsOf({}, {})).value, '–', w));
    },
    'boost: 0.01 bar, 255 invalid'() {
        const b = (v) => D.boost({ displayBoostPressure: v });
        assert.strictEqual(b(110), 1.1); assert.strictEqual(b(0), 0); assert.strictEqual(b(255), null); assert.strictEqual(D.boost(null), null); assert.strictEqual(D.boost({}), null);
    },
    'center: the map only while it is really drawn, else tires, or the trip on a car without them'() {
        const p = new S.Pages(), u = (now, playing, live, tires) => p.update(now, 'map', playing, live, tires !== false);
        assert.strictEqual(u(0, false, false), 'tpms'); assert.strictEqual(u(0, false, false, false), 'trip');
        assert.strictEqual(u(100, true, false), 'tpms', 'asked for'); assert.strictEqual(p.wantsMap('map', true), true);
        assert.strictEqual(u(200, true, true), 'tpms', 'live just now'); assert.strictEqual(u(200 + S.MAP_SETTLE_MS, true, true), 'map');
        assert.strictEqual(u(2000, false, true), 'tpms', 'the phone\'s map ended');
    },
    'center: the BC button steps the pages, the map only while there is one'() {
        const p = new S.Pages();
        p.update(0, 'map', false, false, true);
        assert.deepStrictEqual([1, 2, 3, 4].map(() => p.press(false)), ['trip', 'media', 'tpms', 'trip']);
        assert.deepStrictEqual([1, 2, 3].map(() => p.press(true)), ['media', 'map', 'tpms']);
        p.reset(); assert.strictEqual(p.wanted('trip'), 'trip');
        // every page has its turn in every design, whichever could not come: without a map, with one that never gets there, without tires
        [[undefined, 'trip'], [require(A + 'mt_apex_state').CENTERS, 'speed'], [require(A + 'mt_vista_state').CENTERS, 'trip'], [require(A + 'mt_brackets_state').CENTERS, 'vehicle']].forEach((x) => [true, false].forEach((phone) => [true, false].forEach((tires) => {
            const q = new S.Pages(x[0], x[1]), first = 'map', seen = {}; let t = 0; const u = () => { t += 100; return q.update(t, first, phone, false, tires); }; for (let i = 0; i < 40; i++) u();
            for (let i = 0; i < q.list.length + 1; i++) { const was = u(); q.press(phone, null, first); for (let k = 0; k < 30; k++) u(); if (q.want !== 'map') assert.notStrictEqual(u(), was, 'a press does something'); seen[u()] = 1; }
            q.list.filter((p) => p !== 'map').forEach((p) => assert.ok(seen[p], p + ' of ' + q.list + ' ' + phone + ' ' + tires));
        })));
    },
    'the turn over the map, in words; none without a route or on another page'() {
        assert.strictEqual(S.turnText({ icon: 'turnR', dist: '0.4 mi', road: 'Harbor Ave' }), '0.4 mi · Right on Harbor Ave');
        assert.strictEqual(S.turnText({ icon: 'follow', dist: '3 mi', road: 'I-5' }), '3 mi · I-5'); assert.strictEqual(S.turnText({ icon: 'arriveL', dist: '', road: '' }), 'Arriving, on the left');
        const turn = { icon: 'turnR', dist: '0.4 mi', road: 'Harbor Ave', left: '14 min · 6.2 mi', at: '11:16' };
        const v = build({}, { turn, mapActive: true }, {}, 'map');
        assert.deepStrictEqual(['midb0', 'midr0', 'midb1', 'midr1'].map((k) => v.texts[k].text), ['0.4 mi', '· Right on Harbor Ave', '14 min', '· 6.2 mi · 11:16']); assert.ok(v.uniforms.mid.u_pill[1] > 100 && v.uniforms.mid.u_pill[2] > 100); assert.strictEqual(v.uniforms.bg.u_map[0], 1);
        const w = build({}, { turn }, {}, 'trip'); assert.ok(!Object.keys(w.texts).some((k) => /Harbor/.test(w.texts[k].text))); assert.deepStrictEqual(w.uniforms.mid.u_pill, [960, 0, 0, 0]); assert.strictEqual(w.uniforms.bg.u_map[0], -1);
    },
    'names: long ones cut, accents kept, letters the face lacks never break the text'() {
        assert.strictEqual(S.truncateText('abcdefghij', 5), 'abcd…'); assert.strictEqual(S.truncateText(null), '');
        assert.ok(F.covers(F.ring, 'Beyoncé – Déjà Vu… Ñandú')); assert.strictEqual(F.fit(F.ring, 'Dvořák 東京'), 'Dvorák ??');
    },
    'view: every uniform is in its shader, every text fits its layer, within the renderer\'s limits'() {
        const src = Gl.shaders(), long = { title: 'W'.repeat(60), artist: 'M'.repeat(60), progress: 1 };
        const turn = { icon: 'arriveR', dist: '0.4 mi', road: 'W'.repeat(60), left: '14 min · 6.2 mi', at: '11:16' };
        S.CENTER_WIDGETS.forEach((page) => [{}, { leftTop: 'tpms', leftBottom: 'media', rightTop: 'trip', rightBottom: 'media', subReadout: 'coolant' }].forEach((cfg) => {
            const v = build({ speed: 250, fuelL: 46, rangeKm: 1500, soc: 100, evPower: -100 }, { rpm: 7900, media: long, turn, mapActive: true }, cfg, page);
            Gl.EFFECTS.forEach((e) => Object.keys(v.uniforms[e.name]).forEach((u) => assert.ok(new RegExp('uniform\\s+\\w+\\s+' + u + '\\b').test(src[e.shader]), e.name + ': ' + u)));
            Gl.TEXTS.forEach((l) => {
                const x = v.texts[l.name], s = x.text, f = Gl.FACES[l.face]; if (!s) return;
                const w = F.width(f, s, f.capHeight * x.size / f.line, 0);
                assert.ok(F.covers(f, s), l.name + ': ' + s); assert.ok(Array.from(s).length <= l.max, l.name + ' length: ' + s);
                assert.ok(w <= l.w && x.size <= l.rect.h, l.name + ' width ' + Math.round(w) + ', size ' + x.size + ': ' + s); assert.ok(x.x >= 0 && x.x + l.w <= 1920 && x.y + l.rect.h <= G.SAFE + 5, l.name + ' at ' + x.x + ', ' + x.y);
            });
        }));
        assert.ok(Gl.EFFECTS.length + Gl.TEXTS.length + 1 <= 64);
        Gl.EFFECTS.concat(Gl.TEXTS).forEach((l) => assert.ok(l.rect.x >= 0 && l.rect.y >= 0 && l.rect.x + l.rect.w <= 1920 && l.rect.y + l.rect.h <= 720, l.name));
        Object.keys(src).forEach((k) => {
            assert.ok(Buffer.byteLength(src[k]) < 16384, k);
            const vectors = (src[k].match(/^uniform (?!sampler)\w+ \w+(\[(\d)\])?/gm) || []).reduce((n, u) => n + Number((/\[(\d)\]/.exec(u) || [0, 1])[1]), 0);
            assert.ok(vectors <= 22, k + ': ' + vectors + ' uniform vectors'); assert.ok(!/\bfor\b|\bwhile\b/.test(src[k]), k + ': no loops');
        });
    },
    'layout: clear of AUTO H, the (P), the gear letter, the dash\'s edge and BMW\'s bottom row; the map keeps its shape'() {
        const right = (t, over) => G.mx(G.outerX(G.scaleY(t))) + over, H = C.CAR.holdWindow, P = C.CAR.parkWindow;
        const hit = (x, y, r) => x > r.x && y + 9 > r.y && y - 9 < r.y + r.h;
        for (let i = 0; i <= 8; i++) { const y = G.scaleY(i / 8), x = right(i / 8, 32 + 17); assert.ok(!hit(x, y, H) && !hit(x, y, P), 'numeral ' + i); }
        const hood = (x) => { const h = C.CAR.hood; for (let i = 1; i < h.length; i++) if (x <= h[i][0]) return h[i - 1][1] + (h[i][1] - h[i - 1][1]) * (x - h[i - 1][0]) / (h[i][0] - h[i - 1][0]); return 0; };
        assert.ok(G.S1 - 11 > hood(G.outerX(G.S1) - 32 - 52), '180'); assert.ok(G.S1 - 11 > hood(right(1, 49)), '8');
        assert.ok(G.RECT_L.y + G.RECT_L.h <= G.SAFE && G.MID_RECT.y + G.MID_RECT.h <= G.SAFE);
        // the painted right wing leaves AUTO H and the (P) alone
        const px = Gl.painted().right, R = G.RECT_R; [H, P].forEach((w) => { for (let y = w.y; y < w.y + w.h; y++) for (let x = w.x; x < Math.min(w.x + w.w, R.x + R.w); x++) assert.ok(px[((y - R.y) * R.w + x - R.x) * 4 + 3] < 26, 'over BMW\'s sign at ' + x + ', ' + y); });
        assert.deepStrictEqual(build({}).uniforms.bg.u_gearWin, [1190, 648, 270, 72]);
        const s = G.MAP.src; assert.ok(Math.abs(s.w / s.h - G.MAP.w / G.MAP.h) < 0.01); assert.ok(s.x >= 0 && s.x + s.w <= 1088 && s.h <= 480);
    },
    'center: its corners moved in stay inside it, and the cards keep clear of it and of the frame'() {
        const inside = (p, q) => q.every((a, i) => { const b = q[(i + 1) % q.length]; return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= -1e-6; });
        SH.inset(G.TRAY, G.ROUND).forEach((p) => assert.ok(inside(p, G.TRAY)));
        G.CARDS.forEach((c) => { assert.ok(c.room > 150 && c.text + c.room < G.trayX(c.top + 66) - 14); assert.ok(c.text > G.outerX(c.top) + G.GLASS + 35); });
    },
    'tires on a card: inside the glass in all four places, the same distance from both sides, and mirrored'() {
        G.CARDS.forEach((c, i) => {
            const L = Gl.tireBox(-1, i), Rt = Gl.tireBox(1, i), out = G.outerX(c.top + 80) + G.GLASS, in_ = G.trayX(c.top + 24) - 14;
            assert.ok(L.x0 - out >= 8 && in_ - L.x1 >= 8, 'left ' + i + ': ' + [L.x0 - out, in_ - L.x1]); assert.ok(Rt.x0 - (G.W - in_) >= 8 && G.W - out - Rt.x1 >= 8, 'right ' + i);
            assert.ok(Math.abs((L.x0 - out) - (in_ - L.x1)) <= 2); assert.ok(Math.abs(L.x0 + Rt.x1 - G.W) <= 2);
        });
    },
    'colours: the settings offer each one; unset or unknown is the design\'s own, not one pixel changed'() {
        const o = {}; app.settings.forEach((x) => { o[x.key] = x; });
        ['glassColorL', 'glassColorR'].forEach((k) => assert.deepStrictEqual(o[k].options.map((x) => x[0]), Co.IDS));
        const get = (v) => (k) => (v || {})[k], own = Gl.painted(get()), same = Gl.painted(get({ glassColorL: 'nope', glassColorR: 'crimson' }));
        assert.ok(own.left.equals(same.left) && own.right.equals(same.right)); assert.strictEqual(Gl.paintKey(get()), 'sapphire,crimson');
        const d = build({}, {}, {}, 'tpms').uniforms, e = build({}, {}, {}, 'tpms', DARK, get({ glassColorL: 'sapphire', glassColorR: 'crimson' })).uniforms; assert.deepStrictEqual(d, e);
    },
    'colours: a wing takes the new one, its light too; figures, the red zone and warnings stay'() {
        const get = (v) => (k) => v[k], c = { glassColorL: 'emerald', glassColorR: 'violet' }, a = Gl.painted(get({})), b = Gl.painted(get(c));
        const at = (p, r, x, y) => { const i = ((y - r.y) * r.w + x - r.x) * 4; return [p[i], p[i + 1], p[i + 2], p[i + 3]]; }, L = G.RECT_L, Rr = G.RECT_R;
        const l = at(b.left, L, 340, 320), r = at(b.right, Rr, 1920 - 340, 320); assert.ok(l[1] > l[0] + 40 && l[1] > l[2] + 20, 'green: ' + l); assert.ok(r[2] > r[1] + 40 && r[2] > r[0], 'violet: ' + r);
        const zone = [Math.round(1920 - G.outerX(120) - 24), 120]; assert.deepStrictEqual(at(b.right, Rr, zone[0], zone[1]), at(a.right, Rr, zone[0], zone[1])); assert.ok(at(b.right, Rr, zone[0], zone[1])[0] > 150);
        for (let i = 3; i < a.left.length; i += 4) assert.strictEqual(a.left[i], b.left[i], 'as see-through as before');
        const over = { oil: 131, tyreP: T0.tyreP }, u = build(over, {}, { leftTop: 'oil', leftBottom: 'coolant' }, 'tpms', DARK, get(c));
        assert.deepStrictEqual(u.uniforms.wingL.u_c0.slice(0, 3), [1, 0.624, 0.039], 'amber oil is amber'); assert.ok(u.uniforms.wingL.u_c1[1] > u.uniforms.wingL.u_c1[2]); assert.ok(u.texts.subb0.color[0] > 0.9);
        assert.deepStrictEqual(u.uniforms.wingR.u_halo, [-1, -1]); Co.IDS.forEach((id) => { const q = build({}, {}, {}, 'media', DARK, get({ glassColorL: id, glassColorR: id })).uniforms; Object.keys(q).forEach((n) => Object.keys(q[n]).forEach((k) => q[n][k].forEach((x) => assert.ok(isFinite(x), n + '.' + k)))); });
        // a wing in red or amber: a plain value must not look like a warning
        ['crimson', 'amber'].forEach((id) => { const w = build({}, {}, { leftTop: 'oil' }, 'tpms', DARK, get({ glassColorL: id })).uniforms.wingL.u_c0; assert.ok(Math.min(w[0], w[1], w[2]) > 0.8, id + ': ' + w); });
    },
    'choices: an empty card, no badge, no cover colours'() {
        const get = (v) => (k) => v[k], u = build({}, {}, { leftBottom: 'none' }); ['c1b0', 'c1b1', 'c1r0'].forEach((k) => assert.strictEqual(u.texts[k].text, '')); assert.strictEqual(u.uniforms.wingL.u_c1[3], 0);
        const n = build({ modeName: 'sport' }, {}, {}, 'tpms', DARK, get({ glassBadge: false })); assert.strictEqual(n.texts.modeb0.text, ''); assert.strictEqual(n.uniforms.wingR.u_badge[3], 0);
        const image = { width: 2, height: 2, data: Buffer.alloc(16, 200) }, song = Object.assign({ cover: { id: 3, image, colors: { a: { h: 10, s: 1 }, b: { h: 60, s: 1 } } } }, SONG);
        const on = build({}, { media: song }, {}, 'media'), off = build({}, { media: song }, {}, 'media', DARK, get({ glassCover: false })), none = build({}, { media: SONG }, {}, 'media');
        assert.notDeepStrictEqual(on.uniforms.mid.u_ca, off.uniforms.mid.u_ca); assert.deepStrictEqual(off.uniforms.mid.u_ca, none.uniforms.mid.u_ca); assert.strictEqual(off.uniforms.mid.u_art[0], 1, 'the cover itself is still there');
    },
    'cover: its strongest colour, and a second well apart; gray or none is the cluster\'s blue; the wings never change'() {
        const pic = (f) => { const d = Buffer.alloc(64 * 64 * 4); for (let i = 0; i < 4096; i++) { const c = f(i % 64, i >> 6); d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255; } return { width: 64, height: 64, data: d }; };
        const c = Cv.colorsOf(pic((x) => (x < 44 ? [220, 40, 40] : [30, 90, 230]))); assert.ok(c.a.h < 15 || c.a.h > 345, String(c.a.h)); assert.ok(Math.abs(c.b.h - 220) < 15, String(c.b.h));
        assert.strictEqual(Cv.colorsOf(null), Cv.PLAIN); assert.strictEqual(Cv.colorsOf(pic((x) => [x * 3, x * 3, x * 3])), Cv.PLAIN);
        assert.deepStrictEqual([Cv.rgb({ h: 0, s: 1 }, 0.5), Cv.rgb({ h: 120, s: 1 }, 0.25), Cv.rgb({ h: 240, s: 1 }, 0.75)], ['#ff0000', '#008000', '#8080ff']);
        const image = pic(() => [230, 60, 20]), song = Object.assign({ cover: { id: 7, image, colors: Cv.colorsOf(image) } }, SONG);
        const a = build({}, { media: song }, {}, 'media'), b = build({}, { media: SONG }, {}, 'media');
        assert.deepStrictEqual(a.uniforms.wingL, b.uniforms.wingL); assert.deepStrictEqual(a.uniforms.wingR, b.uniforms.wingR); assert.notDeepStrictEqual(a.uniforms.mid.u_ca, b.uniforms.mid.u_ca);
        assert.strictEqual(a.pictures.cover.key, 7); assert.strictEqual(a.pictures.cover.make().length, G.COVER.size * G.COVER.size * 4); assert.strictEqual(b.pictures.cover.key, 0);
    },
    'long names: shrunk and cut with an ellipsis, numbers never cut'() {
        const v = build({}, { media: { title: 'An Extraordinarily Long Title That Goes On And On (Remastered)', artist: 'Somebody', progress: 0.1 } }, { leftTop: 'media' }, 'media');
        assert.ok(/…$/.test(v.texts.c0b0.text)); assert.ok(/…$/.test(v.texts.midb0.text)); assert.strictEqual(v.texts.midr0.text, 'Somebody');
        const w = build({ consumption: 235.2 / 99.9, tripKm: 12345 * 1.609344 }, {}, { rightTop: 'trip' }).texts;
        assert.deepStrictEqual([w.c2b0.text, w.c2r0.text, w.c2b2.text, w.c2r1.text], ['99.9', 'mpg', '12345', 'mi']); assert.ok(w.c2b0.size < 34);
    },
    'memory: the pictures, sheets and fonts fit the renderer\'s 16 MiB, each counted twice'() {
        const n = Object.keys(Gl.PICTURES).reduce((a, k) => a + Gl.PICTURES[k].w * Gl.PICTURES[k].h * 4, 0) + Gl.EFFECTS.filter((e) => e.sheet).reduce((a, e) => a + e.rect.w * e.rect.h, 0) + Object.keys(Gl.FACES).reduce((a, k) => a + Gl.FACES[k].w * Gl.FACES[k].h, 0);
        assert.ok(n * 2 < 13 * 1048576, (n * 2 / 1048576).toFixed(1) + ' MiB');
    },
    'art: drawn inside its sheet, and again when the cards change'() {
        const get = (o) => (k) => (o || {})[k];
        ['left', 'right'].forEach((k, i) => { const e = Gl.EFFECTS[2 + i], a = Gl.art[k](get()); assert.strictEqual(a.data.length, e.rect.w * e.rect.h); assert.ok(a.data.some((v) => v > 200)); });
        class Client extends EventEmitter { constructor() { super(); this.n = 0; this.px = 0; ['asset', 'effect', 'text', 'font', 'value'].forEach((k) => { this[k] = () => ++this.n; }); ['uniform', 'bind', 'link', 'set', 'setText', 'textStyle', 'connect', 'close'].forEach((k) => { this[k] = () => {}; }); Client.last = this; } pixels() { this.px++; } }
        const out = new ClusterOut({ log: quiet, now: () => 0, Client, theme: Gl });
        out.start(); const c = Client.last;
        assert.strictEqual(c.px, 2, 'the fonts'); out.sheets(get()); out.sheets(get()); assert.strictEqual(c.px, 2 + 3 + 2, 'both wings, an empty cover, both sheets');
        out.sheets(get({ glassLT: 'oil' })); assert.strictEqual(c.px, 9, 'only the sheets again');
        out.sheets(get({ glassLT: 'oil', glassColorL: 'ice' })); assert.strictEqual(c.px, 11, 'another colour: both wings painted again, the cover and the sheets stay');
    },
    'engine: shows where it is chosen, the button steps its pages, the map goes with it, and Check Control takes it away'() {
        const v = {}, fns = []; app.settings.forEach((s) => { v[s.key] = s.default; }); v.modeSport = 'glass';
        const outs = [];
        class Out extends EventEmitter { constructor(o) { super(); this.o = o; this.shown = false; this.slot = null; this.mapLive = false; outs.push(this); } start() {} stop() { this.stopped = true; } sheets() {} setPreload() {} testPattern() {} watchdog() {}
            state() { return { link: 'ready', target: 'shown', features: { hostMap: true } }; } apply(w) { this.view = w; return 0; } setShown(on) { this.shown = on; } hostMap(s) { this.slot = s; this.mapLive = !!s; } }
        let t = 1e9;
        const eng = new Engine({ log: quiet, settings: { get: (k) => v[k], set: (k, x) => { v[k] = x; }, onChange: (f) => fns.push(f) }, signals: null, dataDir: os.tmpdir(), Out, now: () => t, mapSocket: '/nonexistent/x' });
        eng.started = t;
        const feed = (i, f, x) => eng._signal(i, f, x), IF = 'de.bmw.infotainment.';
        feed(IF + 'checkcontrol.CheckControlMaster', 'basicList', []);
        feed(IF + 'drivingexcitement.FES', 'statusSwitchDriveDynamicSport2', { displayBoostPressure: 42 });
        const run = (ms, mode) => { for (let i = 0; i < ms; i += 100) { t += 100;
            feed(IF + 'vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: 6000 }); feed(IF + 'vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 8000 });
            feed(IF + 'drivingexcitement.FES', 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: mode }); eng._tick(); } };
        run(1500, 1);
        const o = outs[outs.length - 1];
        assert.strictEqual(eng.design, 'glass'); assert.strictEqual(o.o.theme.id, 'glass'); assert.strictEqual(o.shown, true); assert.strictEqual(o.view.texts.c1b0.text, '6.1');
        assert.strictEqual(eng.status().glass.page, 'trip', 'no tires, no map');
        eng.map.playing = true; run(800, 1); assert.strictEqual(o.slot, G.MAP); assert.strictEqual(eng.status().glass.page, 'map');
        eng.simulateBc(); run(100, 1); assert.strictEqual(o.slot, G.MAP, 'covered, but still there'); assert.strictEqual(o.view.uniforms.bg.u_map[0], -1); assert.strictEqual(eng.status().glass.page, 'tpms');
        feed(IF + 'checkcontrol.CheckControlMaster', 'basicList', [{ ccId: 5, ccID: 5, id: 5 }]); run(100, 1); assert.strictEqual(o.shown, false); assert.strictEqual(eng.decision.reason, 'cc');
        // back up: the page chosen in the settings counts at once, also after the button; the centre screen's button works with the BC button off
        feed(IF + 'checkcontrol.CheckControlMaster', 'basicList', [{ ccId: 5, ccID: 5, id: 5, activeState: 'INAKTIV' }]); run(16000, 1); assert.strictEqual(o.shown, true);
        eng.simulateBc(); v.glassCenter = 'media'; eng._setting('glassCenter'); run(100, 1); assert.strictEqual(eng.status().glass.page, 'media');
        v.bcMode = 'off'; const was = eng.status().glass.page; eng.simulateBc(); run(100, 1); assert.strictEqual(eng.status().glass.page, was); assert.strictEqual(eng.nextPage(), ''); run(100, 1); assert.strictEqual(eng.status().glass.page, was, 'the song stays until the map is there'); run(800, 1); assert.strictEqual(eng.status().glass.page, 'map'); v.bcMode = 'mtrack';
        run(1500, 2); assert.strictEqual(eng.design, 'mtrack'); assert.ok(o.stopped);
        eng.map.stop();
    },
};
