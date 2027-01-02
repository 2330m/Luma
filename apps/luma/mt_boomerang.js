'use strict';
/**
 * mt_boomerang.js - the iD7 Track design: two brackets that fill with the revs, the gear and the speed between them, a widget at each side, a gauge in each
 * lower corner, and nothing else. What every layer shows, as plain data. Pure, Node 8. mt_cluster.js draws it.
 *
 *   build(input) -> { uniforms, texts, pictures, hide, bright }
 *   input = { signals (mt_vista_state signalsOf), cfg (mt_boomerang_state shownOf), clock, demo, night, flash, get }
 */
const C = require('./mt_config');
const Rl = require('./mt_redline');
const F = require('./mt_fonts');
const Fm = require('./mt_format');
const G = require('./mt_boomerang_geom');
const SH = require('./mt_boomerang_shaders');
const Art = require('./mt_boomerang_art');
const St = require('./mt_boomerang_state');
const Bt = require('./mt_gauges');
const Vs = require('./mt_vista_state');
const Ax = require('./mt_apex_state');
const Gs = require('./mt_shared');
const { ICON, SIZE } = require('./mt_ring_sheets');
const jpeg = require('./mer_jpeg');
const { Sheet } = require('./mt_raster');

const num = (v) => typeof v === 'number' && isFinite(v);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r3 = (v) => Math.round(v * 1000) / 1000, r4 = (v) => Math.round(v * 10000) / 10000;
const VEC = {};
const vec = (h) => VEC[h] || (VEC[h] = [1, 3, 5].map((i) => r3(parseInt(h.substr(i, 2), 16) / 255)));
let few = null; const face = (k) => (k === 'w' ? F.wide : k === 'b' ? F.narrow : F.narrowlight);
/** Sizes are given for capitals 0.727 as tall, whatever the face: that is `cap`; `fit`: how much larger or smaller the face itself has to be for it. */
const cap = (k, px) => 0.727 * px, fit = (k) => 0.727 * face(k).size / face(k).capHeight;
const width = (k, s, px) => F.width(face(k), s, cap(k, px), 0);
const TXT = '#f0f0ee', SOFT = '#e0e0dd',      // the gear and the speed; what the widgets say, which BMW has a good deal calmer
     DIM = Bt.DIM, DASH = Gs.DASH;

const WINGS = [G.wing(0), G.wing(1)];
const EFFECTS = [
    // the ground in parts: only the wings have something to work out
    { name: 'bg', shader: 'edge', rect: G.BACK.foot, z: 0 }, { name: 'bgSigns', shader: 'edge', rect: G.BACK.signs, z: 0 }, { name: 'bgTop', shader: 'flat', rect: G.BACK.top, z: 0 }, { name: 'bgMid', shader: 'flat', rect: G.BACK.mid, z: 0 },
    { name: 'bgOut', shader: 'flat', rect: G.BACK.out, z: 0 }, { name: 'bgL', shader: 'ground', rect: G.BACK.left, z: 0, pictures: { u_glass: 'glass' } }, { name: 'bgR', shader: 'ground', rect: G.BACK.right, z: 0, pictures: { u_glass: 'glass' } }, { name: 'line', shader: 'middle', rect: G.LINE_RECT, z: 1 },
    { name: 'shadeL', shader: 'shade', rect: G.SHADE, z: 5, pictures: { u_cover: 'thumb' } }, { name: 'shadeR', shader: 'shade', rect: G.SHADE_R, z: 5, pictures: { u_cover: 'thumb' } },
    { name: 'floorL', shader: 'floor', rect: G.FLOOR_L, z: 7 }, { name: 'floorR', shader: 'floor', rect: G.FLOOR_R, z: 7 }, { name: 'emblem', shader: 'emblem', rect: G.EMBLEM, z: 9 }, { name: 'bars', shader: 'bars', rect: { x: G.BARS.x, y: G.BARS.y, w: G.BARS.w, h: G.BARS.h }, z: 9 },
    { name: 'brkL', shader: 'bracket', rect: G.RECT_L, z: 8, sheet: 'brkL', rgba: true },
    { name: 'brkR', shader: 'bracket', rect: G.RECT_R, z: 8, sheet: 'brkR', rgba: true },
    { name: 'wingL', shader: 'wing', rect: WINGS[0], z: 10, sheet: 'wingL', pictures: { u_thumb: 'thumb' } },
    { name: 'wingR', shader: 'wing', rect: WINGS[1], z: 10, sheet: 'wingR', pictures: { u_thumb: 'thumb' } },
    { name: 'cornL', shader: 'corner', rect: G.CORNER, z: 10, sheet: 'cornL', rgba: true, pictures: { u_scale: 'scale' } },
    { name: 'cornR', shader: 'corner', rect: G.CORNER_R, z: 10, sheet: 'cornR', rgba: true, pictures: { u_scale: 'scale' } },
    { name: 'stripMid', shader: 'flat', rect: { x: C.STRIP_MID.x, y: C.STRIP_MID.y, w: C.STRIP_MID.w, h: C.STRIP_MID.h }, z: 1 }, { name: 'stripEnd', shader: 'flat', rect: C.STRIP_END, z: 1 }, { name: 'note', shader: 'note', rect: G.NOTE_LINE, z: 9 },
    { name: 'shift', shader: 'shift', rect: { x: G.SHIFT.x, y: G.SHIFT.y, w: G.SHIFT.w, h: G.SHIFT.h }, z: 34 },
    { name: 'sign', shader: 'sign', rect: G.SIGN_RECT, z: 11, sheet: 'sign' },
];
/** What the brackets share, and its first value (mt_cluster.js). */
const SHARED = { revs: -1, power: -1 };
const PICTURES = { thumb: { w: G.THUMB.px, h: G.THUMB.px }, glass: { w: G.BACK.left.w, h: G.BACK.left.h, exact: true }, scale: { w: G.CORNER.w, h: G.CORNER.h, exact: true } };

/** Text layers: each is written from its left end and gets its place and size with its string. */
const TEXTS = [], TEXT = {};
function layer(name, k, px, max, w) {
    const f = face(k), q = px * fit(k), h = Math.ceil(f.line * q / f.size), t = { name, face: k, cap: cap(k, px), px: px * fit(k), x: 960, baseline: 360, align: 'left', w, max, spacing: 0, psize: f.line * q / f.size, z: 30, rect: { x: 960, y: 200, w, h, size: h } };
    TEXTS.push(t); TEXT[name] = t;
}
layer('gear', 'w', 139, 3, 420); layer('gearNo', 'w', 88, 2, 160); layer('speed', 'w', 139, 4, 420); layer('mph', 'r', 30, 4, 80); layer('mode', 'b', 26, 20, 320); layer('limit', 'b', 31, 3, 70);
layer('range', 'b', 23, 12, 160); layer('clock', 'b', 23, 10, 160); layer('outside', 'b', 23, 10, 160); layer('demo', 'b', 16, 5, 90); layer('valL', 'b', 26, 10, 130); layer('valR', 'b', 26, 10, 130);
['L', 'R'].forEach((s) => { for (let i = 0; i < 8; i++) layer(s + 'b' + i, 'b', 48, 64, 336); for (let i = 0; i < 4; i++) layer(s + 'r' + i, 'r', 36, 64, 336); });

/* ---------------- the sheets: numerals, units, icons ---------------- */
const sheet = (r) => new Sheet(r.w, r.h, r.x, r.y);
const words = (s, k, str, x, y, px, al, level) => s.text(face(k), str, x, y, cap(k, px), { align: al || 'left', spacing: 0, level, broad: k === 'w' && str.length > 1 ? 0.8 : 1 });
/** Ring's icons, smaller; and one it has not: a bolt, for the electric power. */
function icon(s, id, x, y, k) {
    if (id === 'boost') {
        // a turbocharger: its housing, open at the top right, the foot, and a wheel with its blades
        const cx = x + 15, cy = y + 14; s.ring(cx, cy, 12.4, 3); s.disc(cx, cy, 3); for (let a = 0; a < 8; a++) s.line(cx + 3 * Math.cos(a * Math.PI / 4), cy + 3 * Math.sin(a * Math.PI / 4), cx + 8.6 * Math.cos(a * Math.PI / 4 + 0.25), cy + 8.6 * Math.sin(a * Math.PI / 4 + 0.25), 1.9);
        s.fill([[cx, cy - 14], [cx + 17, cy - 14], [cx + 17, cy - 6], [cx + 9, cy - 6]]); s.fill([[cx - 14, cy + 6], [cx - 6, cy + 8], [cx - 2, cy + 14], [cx - 14, cy + 14]]); return;
    }
    if (id === 'mpg') { s.ring(x + 13, y + 14, 9.5, 2.4); s.line(x + 3, y + 25, x + 23, y + 3, 2.4); return; }
    if (id === 'power') { s.fill([[x + 12, y], [x + 3, y + 13], [x + 11, y + 13]]); s.fill([[x + 8, y + 22], [x + 17, y + 9], [x + 9, y + 9]]); return; }
    const at = (p) => [x + p[0] * k, y + p[1] * k], pen = { poly: (p, w) => s.poly(p.map(at), w * k * 1.12), fill: (p) => s.fill(p.map(at)), disc: (cx, cy, r) => s.disc(x + cx * k, y + cy * k, r * k), ring: (cx, cy, r, w) => s.ring(x + cx * k, y + cy * k, r * k, w * k * 1.12) };
    ICON[id === 'battery' ? 'batt' : id](pen, 0, 0);
}
const unitOf = (id) => St.gauge(id, {}).unit.trim();
function bracketWords(right, get) {
    const s = sheet(right ? G.RECT_R : G.RECT_L), X = (x) => (right ? G.W - x : x), mph = !right && St.shownOf(get).arc === 'speed';
    if (!right && St.shownOf(get).arc === 'edrive') { G.EDRIVE.words.forEach((q) => { const y = G.FORGED.foot - q[1] * G.LEN + (q[1] === 1 ? 14 : q[2] * 0.36); words(s, /[A-Z]/.test(q[0]) ? 'b' : 'w', q[0], G.forgedX(G.FORGED.inner, Math.min(y, G.FORGED.foot)) + 17, y, q[2]); }); return s; }
    G.NUMBERS.forEach((q, i) => words(s, 'w', String(mph ? i * G.SPEED.max / 4 : i * 2), X(q[0] + (mph && i > 0 ? (i > 2 ? 24 : 12) : 0)), q[1], mph && i > 2 ? 33 : G.NUMBER, 'center'));
    if (right || mph) words(s, 'r', mph ? 'mph' : '1/min x1000', X(G.UNDER[0]), G.UNDER[1], 20, 'center', 0.62);
    return s;
}
/** A sheet that is drawn on G.ZOOM larger, about the widget's middle. */
const zoomed = (s, cx, k) => { const X = (x) => cx + (x - cx) * k, Y = (y) => G.zoomY(y, k), at = (p) => [X(p[0]), Y(p[1])]; return { fill: (p) => s.fill(p.map(at)), poly: (p, w) => s.poly(p.map(at), w * k), line: (a, b, c, d, w) => s.line(X(a), Y(b), X(c), Y(d), w * k), disc: (x, y, r) => s.disc(X(x), Y(y), r * k), ring: (x, y, r, w) => s.ring(X(x), Y(y), r * k, w * k), text: (f, str, x, y, c, o) => s.text(f, str, X(x), Y(y), c * k, o) }; };
const barY = (ids) => (ids.length > 2 ? G.BAR.three : G.BAR.two);
function wingSheet(i, get) {
    const cfg = St.shownOf(get), kind = i ? cfg.right : cfg.left, c = G.WING.c[i], x = c - G.BAR.w / 2, whole = sheet(WINGS[i]), s = zoomed(whole, c, G.zoomOf(kind));
    if (kind === 'scales') { const ids = i ? cfg.r : cfg.l; ids.forEach((id, n) => {
        const g = St.gauge(id, {}), y = barY(ids)[n], z = SIZE[id === 'battery' ? 'batt' : id] || [20, 24], k = 0.70;
        if (id === 'oil') MARKS.oil(s, x + 21, y - 28); else icon(s, id, x + 1, y - (id === 'boost' ? 23 : 16) - (id === 'power' ? 22 : id === 'mpg' ? 26 : z[1] * k), k); words(s, 'r', unitOf(id), x + G.BAR.w + 2, y - 17, 25, 'right', 0.66);
        g.scale.forEach((t, j) => words(s, 'b', t, x + 3 + G.BAR.w * j / 2, y + 28, 22, 'center'));
    }); }
    if (kind === 'g') { const D = G.DIAL, full = St.shownOf(get).gFull; [[1, 1], [2 / 3, 0.64]].forEach((q) => words(s, 'b', (full * q[0]).toFixed(1) + ' g', c, D.y - D.r * q[1] + 7, 23, 'center')); }
    if (kind === 'setup') {
        // a gauge, a selector, an engine, a wheel
        const Y = G.SETUP.y.map((v) => v + 2), x = c + G.SETUP.x0 - 32, turn = (cx, cy, r, a, z, w) => { const p = []; for (let j = 0; j <= 20; j++) { const q = (a + (z - a) * j / 20) * Math.PI / 180; p.push([cx + r * Math.cos(q), cy + r * Math.sin(q)]); } s.poly(p, w); };
        turn(x, Y[0], 13, 140, 400, 2.6); s.line(x - 1, Y[0] + 3, x + 6, Y[0] - 6, 3); s.disc(x - 1, Y[0] + 3, 2.4);
        s.ring(x, Y[1] - 8, 5, 2.6); s.line(x, Y[1] - 3, x, Y[1] + 11, 2.8); s.line(x - 9, Y[1] + 12, x + 9, Y[1] + 12, 2.8);
        s.poly([[x - 9, Y[2] - 6], [x + 7, Y[2] - 6], [x + 7, Y[2] - 2], [x + 13, Y[2] - 2], [x + 13, Y[2] + 9], [x - 3, Y[2] + 9], [x - 9, Y[2] + 4], [x - 9, Y[2] - 6]], 2.6); s.line(x - 14, Y[2] - 4, x - 14, Y[2] + 5, 2.6); s.line(x - 14, Y[2], x - 9, Y[2], 2.4); s.line(x - 4, Y[2] - 11, x + 5, Y[2] - 11, 2.6); s.line(x, Y[2] - 11, x, Y[2] - 6, 2.4);
        s.ring(x, Y[3], 12.5, 3); s.disc(x, Y[3], 2.6); for (let a = 0; a < 5; a++) s.line(x, Y[3], x + 11 * Math.cos(a * Math.PI / 2.5 - 1.571), Y[3] + 11 * Math.sin(a * Math.PI / 2.5 - 1.571), 2.2);
    }
    if (kind === 'wait') { words(s, 'b', 'Phone map', c, 322, 41, 'center'); words(s, 'r', 'waiting for the phone', c, 358, 28, 'center'); }
    if (kind === 'cell') {
        // what stands still of the battery bar: a tick at each end of its thin part, the numbers, and a battery with its poles (blue while it charges)
        const B = G.CELL, at = (x, y) => [c + x + (y - B.y) * B.lean, y]; [B.x0, B.zero - 5].forEach((x) => s.fill([[x, B.y - 1], [x + 3, B.y - 1], [x + 3, B.y + 9], [x, B.y + 9]].map((q) => at(q[0], q[1]))));
        [0, 0.5, 1].forEach((k) => words(s, 'r', String(B.full * k), c + B.zero + (B.x1 - B.zero) * k + 7, B.words, 27, 'center'));
        const x = c + B.icon[0], y = B.icon[1]; s.poly([[x, y + 4], [x, y + 25], [x + 35, y + 25], [x + 35, y + 4], [x, y + 4]], 3.2); [5, 23].forEach((k) => s.fill([[x + k, y - 2], [x + k + 7, y - 2], [x + k + 7, y + 4], [x + k, y + 4]]));
        s.line(x + 6, y + 13, x + 13, y + 13, 2.8); s.line(x + 21, y + 13, x + 29, y + 13, 2.8); s.line(x + 25, y + 9, x + 25, y + 17, 2.8);
    }
    if (kind === 'trip') {
        // BMW's trip computer: the mileage over a line, under it the trip; the figures stand between the icons and the units
        const T = G.TRIP, x0 = c + T.x0, x1 = c + T.unit; words(s, 'r', 'Total', x0, T.total, 27); words(s, 'r', 'mi', x1, T.total, 27);
        s.fill([[x0, T.line - 1.6], [c + 74, T.line - 1.6], [c + 71, T.line + 1.6], [x0, T.line + 1.6]]); [80, 98].forEach((k) => s.fill([[c + k, T.line - 2.6], [c + k + 16, T.line - 2.6], [c + k + 12, T.line + 2.6], [c + k - 4, T.line + 2.6]]));
        words(s, 'r', 'Trip computer', x0 + 38, T.head, 25); ['mi', 'mph', 'mpg'].forEach((u, k) => words(s, 'r', u, x1, T.y[k], 27));
        const ix = x0 + 13, y = T.y.map((v) => v - 9); s.line(ix - 11, y[0], ix + 6, y[0], 2.4); s.fill([[ix + 3, y[0] - 6], [ix + 11, y[0]], [ix + 3, y[0] + 6]]); s.line(ix - 11, y[0] - 6, ix - 11, y[0] + 6, 2.4); s.line(ix + 13, y[0] - 6, ix + 13, y[0] + 6, 2.4);
        s.ring(ix, y[1], 10.5, 2.4); s.line(ix, y[1], ix + 5, y[1] - 6, 2.4); s.disc(ix, y[1], 2); s.ring(ix, y[2], 8.5, 2.4); s.line(ix - 9, y[2] + 10, ix + 9, y[2] - 10, 2.4);
    }
    if (kind === 'tires') {
        // a wheel, and what the figures are
        const wx = c - 51, wy = 249; s.ring(wx, wy, 13.8, 3.2); s.disc(wx, wy, 3.4); for (let a = 0; a < 5; a++) [-0.17, 0.17].forEach((t) => s.line(wx, wy, wx + 13 * Math.cos(a * Math.PI / 2.5 - 1.571 + t), wy + 13 * Math.sin(a * Math.PI / 2.5 - 1.571 + t), 2));
        words(s, 'r', 'psi', c - 31, 257, 29, 'left'); words(s, 'r', '°F', c - 13, 287, 27, 'center');
    }
    return whole;
}
/** The two icons as BMW draws them: a pump with its filler side, a can with a thermometer in it. */
const MARKS = {
    fuel: (s, x, y) => { s.fill([[x - 21, y - 1], [x - 6, y - 1], [x - 6, y + 10], [x - 21, y + 10]]); s.poly([[x - 20, y], [x - 20, y - 11], [x - 7, y - 11], [x - 7, y]], 2); s.line(x - 22, y + 11.2, x - 5, y + 11.2, 2.2); s.poly([[x - 5, y + 1], [x - 3, y + 2], [x - 2.4, y + 8], [x - 0.4, y + 9.6], [x + 1.6, y + 8], [x + 1.4, y - 3], [x - 2.6, y - 7.4]], 1.7); s.fill([[x + 7, y - 5.6], [x + 16, y], [x + 7, y + 5.6]]); },
    oil: (s, x, y) => { s.poly([[x - 20, y - 4], [x - 15, y - 7], [x - 10, y - 2], [x + 7, y - 2], [x + 17, y - 7]], 2); s.poly([[x - 20, y - 4], [x - 9, y + 8], [x + 6, y + 8], [x + 17, y - 7]], 2); s.poly([[x - 8, y - 6], [x + 0, y - 6]], 2); s.line(x - 4, y - 6, x - 4, y - 2, 2); s.line(x + 4, y - 14, x + 4, y + 2, 2.2); s.disc(x + 4, y + 3, 2.8); [-12.5, -8.5].forEach((k) => s.line(x + 4, y + k, x + 9, y + k, 1.8)); s.disc(x + 20, y + 0, 1.7); },
};
/** A pen that draws larger, about a point. */
const grown = (s, cx, cy, k) => { const at = (p) => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]; return { fill: (p) => s.fill(p.map(at)), poly: (p, w) => s.poly(p.map(at), w * k), line: (a, b, c, d, w) => { const p = at([a, b]), q = at([c, d]); s.line(p[0], p[1], q[0], q[1], w * k); }, disc: (x, y, r) => { const p = at([x, y]); s.disc(p[0], p[1], r * k); } }; };
function cornerWords(right, get) {
    const s = sheet(right ? G.CORNER_R : G.CORNER), id = St.shownOf(get).corners[right ? 1 : 0], g = St.gauge(id, {}), X = (x) => (right ? G.W - x : x), K = G.CORNER, z = SIZE[id === 'battery' ? 'batt' : id], k = 0.72;
    G.NUMS[g.scale[1].length > 2 && g.scale[1] !== '1/2' ? 'long' : 'short'].forEach((q, i) => s.text(F.wide, g.scale[i], X(q[0]), q[1], 23, { align: 'center', spacing: 1.2, broad: g.scale[i].length > 1 ? 0.72 : 0.90 }));
    if (MARKS[id]) MARKS[id](grown(s, X(K.icon[0]), K.icon[1], 1.12), X(K.icon[0]), K.icon[1]); else icon(s, id, X(K.icon[0]) - z[0] * k / 2, K.icon[1] - z[1] * k / 2, k);
    if (id !== 'fuel') words(s, 'b', unitOf(id), X(K.unit[0]), K.unit[1], 27, 'center', 0.78);
    return s;
}
/** The brackets and the corner gauges whole, as far as they stand still. */
const bracketLook = (right, get) => { const c = St.shownOf(get); return { edrive: !right && c.arc === 'edrive', tails: !!c.tails, shade: !!c.shade }; };
const bracketSheet = (right, get) => Art.bracket(right, bracketLook(right, get), bracketWords(right, get)), cornerSheet = (right, get) => Art.corner(right, St.zoneOf(St.shownOf(get).corners[right ? 1 : 0]).map((v) => (v === null ? 2 : v)), cornerWords(right, get));
const bracketKey = (right) => (get) => { const l = bracketLook(right, get); return (right ? 'revs' : St.shownOf(get).arc) + (l.tails ? ' tails' : '') + (l.shade ? ' shade' : ''); };
function signSheet() { const s = sheet(G.SIGN_RECT), x = G.PLATE.x + G.SIGN.w / 2, y = G.PLATE.y; words(s, 'b', 'SPEED', x, y + 20, 13, 'center'); words(s, 'b', 'LIMIT', x, y + 34, 13, 'center'); return s; }

/** Every setting build() reads: see mt_engine.js. */
const SETTINGS = ['redline', 'brightness', 'nightLevel', 'blackLevel', 'gearWindowX', 'carHold', 'tankLitres', 'speedCal', 'clock24', '_petrol', '_bmrR', '_bmrLast', '_bmrLive', '_bmrWait'].concat(St.KEYS);
const KIND = { none: 0, scales: 1, tires: 2, g: 3, trip: 4, values: 4, media: 5, map: 6, setup: 7, cell: 8, wait: 9 };
const numeric = (s) => /^[-+–\d.,:%°/\sFmipsgG]+$/.test(s);

/** Where an electric power in % stands on the left bracket; -1: not known. */
/** Whether the shift lights are there: the revs run by themselves (withRevs()), and with this alone the whole picture is another. */
const shifting = (cfg, rpm, get) => !!cfg.shift && num(rpm) && rpm > Rl.of(get).red - G.SHIFT.from - 1500;
const powerAt = (p) => (num(p) ? r4(G.EDRIVE.at(clamp(p, -100, 100))) : -1);
function build(input) {
    const get = input.get, s = Bt.bounded(input.signals), cfg = input.cfg || St.shownOf(get);
    const bright = clamp((num(get('brightness')) ? get('brightness') : 100) / 100, 0.3, 1) * (input.night ? clamp((num(get('nightLevel')) ? get('nightLevel') : 55) / 100, 0.25, 1) : 1);
    const black = cfg.pure ? 0 : clamp(num(get('blackLevel')) ? get('blackLevel') : 0, 0, 24) / 255, U = {}, X = {}, B1 = [bright];
    TEXTS.forEach((l) => { X[l.name] = { text: '', color: [1, 1, 1, 1] }; });
    /** Writes str on a layer. Wider than room: smaller, to 0.8 of its size; words are then cut with an ellipsis, a number never is. Returns its width. */
    const put = (name, str, x, baseline, align, px, color, room) => {
        const k = TEXT[name].face, f = face(k);
        let t = F.covers(f, str) ? str : F.fit(f, str), w = width(k, t, px);
        if (room && w > room) {
            const small = Math.max(numeric(t) ? 0.4 : 0.8, room / w); px *= small; w *= small;
            if (w > room + 0.5) { const cs = Array.from(t); while (cs.length && w > room) { cs.pop(); t = cs.join('').trim() + '…'; w = width(k, t, px); } }
        }
        const q = px * fit(k);
        X[name] = { text: Array.from(t).slice(0, TEXT[name].max).join(''), color: vec(color).map((v) => r3(v * bright)).concat(1), x: Math.round(align === 'left' ? x : align === 'right' ? x - w : x - w / 2),
            y: Math.round(baseline - f.ascent * q / f.size), size: Math.round(f.line * q / f.size * 100) / 100 };
        return w;
    };
    const dim = (t, c) => (t === DASH ? DIM : c), tone = (l, c) => (l === 2 ? Bt.RED : l === 1 ? Bt.AMBER : c);

    /* the ground */
    const win = (r) => [r.x, r.y, r.w, r.h], side = St.mapSide(cfg), badge = Gs.resolveBadge(s.mode);
    // the phone's map in the right wing lies over BMW's AUTO H: no window onto a corner of it; the (P)'s stays
    const base = { u_bright: B1, u_base: [black, black, r3(black * 1.15)] }, signs = { u_holdWin: get('carHold') !== false && side !== 'right' && !input.mapRight ? win(C.CAR.holdWindow) : [0, 0, 0, 0], u_parkWin: win(C.CAR.parkWindow) };
    U.bg = U.bgSigns = Object.assign({ u_gearWin: C.stripWindow(get) }, base, signs); U.note = { u_bright: B1 };
    // a message of BMW's: a hole for it in the ground's lowest part, where none of the signs' own windows is
    if (input.note) U.bg = Object.assign({}, U.bg, { u_holdWin: win(G.NOTE) });
    U.bgTop = U.bgMid = U.bgOut = base; U.line = { u_bright: B1 };
    const plain = cfg.pure ? -1 : 0; U.bgL = Object.assign({ u_map: [side === 'left' ? 1 : plain] }, base, signs); U.bgR = Object.assign({ u_map: [side === 'right' ? 1 : plain] }, base, signs);
    U.stripMid = U.stripEnd = base;
    /* over the gear: what is chosen for the place */
    const h12 = get('clock24') === false, time = Fm.clock(input.clock, !h12), told = { luma: 'LUMA', mode: badge.label === DASH ? '' : badge.label, drive: St.driveOf(s), range: Ax.show(s.fuelRangeMi, ' mi'), clock: time.indexOf('-') < 0 ? time + (h12 ? (input.clock.h < 12 ? ' AM' : ' PM') : '') : DASH }[cfg.top] || '';
    if (told) put('mode', told, 960, G.MODE, 'center', cfg.top === 'luma' ? 24 : 28, told === DASH ? DIM : cfg.top === 'drive' && /ELECTRIC|CHARGING/.test(told) ? '#8fd0ff' : '#e2e8f0', 300);
    if (input.demo) put('demo', 'DEMO', 960, 130, 'center', 16, '#f58b1f');

    /* the brackets */
    const mph = num(s.speedMph) ? Fm.speed(s.speedMph, get('speedCal')) : DASH, rpm = num(s.rpm) ? Math.max(0, Math.round(s.rpm / 10) * 10) : null;
    const lit = (v, max) => [num(v) ? r4(clamp(v / max, 0, 1)) : -1], fill = vec(St.FILLS[cfg.fill][1]), line = vec(St.FILLS[cfg.fill][2]), needle = vec(St.NEEDLES[cfg.needle][1]), look = { u_bright: B1, u_fill: fill, u_line: line, u_needle: needle }, foot = { u_hot: [cfg.foot ? 1 : 0] };
    const revs = Object.assign({ u_val: lit(rpm, G.REV.max), u_zone: Rl.zone(get, G.REV.max), u_revs: [1, input.flash ? 0.25 : 1], u_from: [0] }, look, foot), both = cfg.arc === 'revs', edrive = cfg.arc === 'edrive', power = [powerAt(s.ePowerPct)];
    U.brkR = revs; U.brkL = both ? revs : edrive ? Object.assign({ u_val: power, u_zone: revs.u_zone, u_revs: [0, 1], u_from: [G.EDRIVE.zero] }, look, cfg.fill === 'white' ? { u_fill: vec(St.FILLS.blue[1]), u_line: vec(St.FILLS.blue[2]) } : {}, { u_hot: [0] })
        : Object.assign({ u_from: [0], u_val: lit(mph === DASH ? null : s.speedMph, G.SPEED.max), u_zone: revs.u_zone, u_revs: [0, 1] }, look, foot);

    /* the gear and the speed */
    const gear = s.gear || DASH, M = G.MID, first = cfg.big === 'gear', where = (up) => (up ? M.big : M.low), sp = where(!first), ge = where(first);
    // BMW's way: the number small, before the letter, which stays in the middle; in manual the number alone, large
    const shift = cfg.gear !== 'one' && /^M\d+$/.test(gear), one = shift || cfg.gear === 'one' || !/^[A-Z]\d+$/.test(gear), split = !one && (cfg.gear === 'small' || /^S/.test(gear)) ? gear.slice(1) : '';      // 'sport': in D the letter alone, the number in S
    const gw = put('gear', shift ? gear.slice(1) : one ? gear : gear.charAt(0), 960, ge[0], 'center', ge[1], dim(gear, TXT)), level = cfg.bars ? St.levelOf(s.slot) : 0, size = first ? 1 : M.low[1] / M.big[1]; if (split) put('gearNo', split, 960 - gw / 2 - 9 * size, ge[0], 'right', ge[1] * 0.62, '#c4c4c1');
    U.emblem = { u_bright: B1, u_fill: fill }; U.bars = { u_bright: B1, u_at: [ge[0], r3(size), level] };
    /* the floor under the brackets, in their colour; the wings' glass */
    const tint = (b) => (cfg.floor === 'white' || (cfg.fill === 'white' && b.u_fill === fill) ? vec('#a3a29e') : b.u_fill.map((v) => r3(Math.min(1, v * 1.25)))), lies = [cfg.floor === 'none' ? 0 : 1];
    U.floorL = { u_bright: B1, u_glow: tint(U.brkL), u_on: lies }; U.floorR = { u_bright: B1, u_glow: tint(U.brkR), u_on: lies };
    // with the bracket's shadow on it the glass is lit: only then is a shadow seen
    const W = St.WINGS[cfg.wing], grey = { u_wing: vec(St.WINGS.grey[1]), u_rim: vec(St.WINGS.grey[2]) }, glass = (b) => { const g = pane(b); return cfg.shade && g.u_wing[0] !== grey.u_wing[0] ? { u_wing: g.u_wing.map((v) => r3(Math.min(v * 0.58, 0.20))), u_rim: g.u_rim } : g; }, pane = (b) => (W[1] ? { u_wing: vec(W[1]), u_rim: vec(W[2]) } : b.u_fill === fill && cfg.fill === 'white' ? grey : { u_wing: b.u_fill.map((v) => r3(v * 0.26)), u_rim: b.u_line });
    U.bgL = Object.assign({}, U.bgL, glass(U.brkL)); U.bgR = Object.assign({}, U.bgR, glass(U.brkR));
    put('speed', mph, 960, sp[0], 'center', sp[1], Vs.tooFast(s) ? Bt.RED : dim(mph, TXT)); put('mph', 'mph', M.unit[0], first ? M.unit[1] : sp[0], 'right', 28, '#b0b0ad');

    /* the speed limit, as the car reads it */
    const L = cfg.limit && cfg.left !== 'map' && s.limit && num(s.limit.value) ? s.limit : null, px = G.PLATE.x;      // never on the map: it would hide some of it
    U.sign = { u_bright: B1, u_kind: [L ? (L.us ? 1 : 2) : 0] };
    if (L) put('limit', String(L.value), px + G.SIGN.w / 2, G.PLATE.y + (L.us ? 66 : 49), 'center', L.us || L.value <= 99 ? 31 : 25, '#10151d');

    /* the corners */
    [['cornL', 'valL'], ['cornR', 'valR']].forEach((n, i) => {
        const id = cfg.corners[i], g = St.gauge(id, s), at = G.CORNER.value;
        const u = g.at === null ? 0 : r3(g.at), tip = G.edgePoint(u, 18.5), m = G.rise(u), l = Math.sqrt(1 + m * m);
        U[n[0]] = { u_bright: B1, u_val: [g.at === null ? -1 : u], u_at: [r3(tip[0]), r3(tip[1]), r3(1 / l), r3(-m / l)], u_level: [g.level], u_fill: vec('#a9a9b0'), u_needle: needle, u_hot: vec(cfg.needle === 'red' ? '#ff4a3c' : St.FILLS.white[2]) };
        if (cfg.numbers || g.at === null) put(n[1], g.text, i ? G.W - at[0] : at[0], at[1], 'center', 26, dim(g.text, tone(g.level, SOFT)));
    });

    /* the widgets */
    const song = s.media && s.media.title ? s.media : null, cover = song && song.cover ? song.cover : null, album = !!cover && (cfg.left === 'media' || cfg.right === 'media');
    const write = put, stands = (i) => G.middle(i, i ? cfg.right : cfg.left, ((i ? cfg.r : cfg.l) || []).length > 2), widget = (kind, ids, i) => {
        const c = stands(i), z = G.zoomOf(kind), put = z === 1 ? write : (n, str, x, y, al, px, color, room) => write(n, str, c + (x - c) * z, G.zoomY(y, z), al, px * z, color, room && room * z) / z, N = (k) => (i ? 'R' : 'L') + k, u = { u_bright: B1, u_kind: [KIND[kind]], u_bars: [0, -1, 0, -1], u_at: [-1, -1], u_hotAt: [2, 2], u_level: [0, 0, 0], u_third: [0, -1, -1, 2], u_rows: [0, 0, 0], u_mark: [0, 0, 0, 0], u_song: [0, -1], u_needle: needle };
        if (kind === 'scales') {
            const q = ids.map((id) => St.gauge(id, s)), span = (g) => (g.at === null ? [0, -1] : [r3(Math.min(g.from, g.at)), r3(Math.max(g.from, g.at))]);
            const at = q.map((g) => (g.at === null ? -1 : r3(g.at))), hot = ids.map((id) => { const z = St.zoneOf(id)[1]; return z === null ? 2 : r3(z); }), Y = barY(ids);
            u.u_bars = span(q[0]).concat(span(q[1])); u.u_at = at.slice(0, 2); u.u_level = q.map((g) => (g.back ? -1 : g.level)).concat(0).slice(0, 3); u.u_hotAt = hot.slice(0, 2); u.u_rows = [Y[0], Y[1], q[2] ? Y[2] : 0]; u.u_mark = ids.map((id) => (id === 'battery' || id === 'power' ? 1 : 0)).concat(0, 0).slice(0, 4); if (q[2]) u.u_third = span(q[2]).concat(at[2], hot[2]);
            // the figure itself if it is wanted; a dash, always, when the car sends none
            q.forEach((g, k) => { if (cfg.numbers || g.at === null || ids[k] === 'mpg') put(N('b' + k), g.text, c + G.BAR.w / 2 - 5 - width('r', unitOf(ids[k]), 25), Y[k] - 17, 'right', 28, dim(g.text, tone(g.level, SOFT))); });
        } else if (kind === 'tires') {
            const W = Vs.wheels(s); u.u_mark = W.map((w) => (w && num(w.psi) ? Ax.tireLevel(w) : 3));
            W.forEach((w, k) => { const t = Ax.show(w && w.psi, ''), x = c + (k % 2 ? 1 : -1) * G.CROSS.dx, y = G.CROSS.dy[k >> 1]; put(N('b' + k), t, x, y, 'center', 33, dim(t, tone(Ax.tireLevel(w), SOFT))); const deg = Ax.show(w && w.temp, ''); put(N('b' + (k + 4)), deg, x, y + G.CROSS.under, 'center', 33, dim(deg, SOFT)); });
        } else if (kind === 'g') {
            const D = G.DIAL, on = num(s.gLat) && num(s.gLon), g = on ? Math.sqrt(s.gLat * s.gLat + s.gLon * s.gLon) : 0, k = D.r / cfg.gFull * Math.min(1, cfg.gFull / Math.max(g, 0.001)), lat = cfg.flip ? -s.gLat : s.gLat;
            if (on) u.u_mark = [Math.round(lat * k * 2) / 2, Math.round(-s.gLon * k * 2) / 2, 1, 0]; else put(N('b0'), DASH, c, D.y + 9, 'center', 30, DIM);
        } else if (kind === 'trip') {
            const T = G.TRIP; [[Ax.show(s.odoMi, ''), T.total], [Vs.miles(s.tripMi), T.y[0]], [Ax.show(s.tripAvgMph, ''), T.y[1]], [Ax.show(s.tripMpg, '', 1), T.y[2]]].forEach((q, n) => put(N('b' + n), q[0], c + T.unit - 9, q[1], 'right', 27, dim(q[0], SOFT)));
        } else if (kind === 'setup') {
            const rows = St.setup(s); u.u_mark = rows.map((q) => q[1]); rows.forEach((q, n) => put(N('b' + n), q[0], c + G.SETUP.x0, G.SETUP.y[n], 'left', 28, dim(q[0], q[0] === 'TIRE LOW' ? Bt.AMBER : SOFT), 210));
        } else if (kind === 'cell') {
            // as BMW's: a live figure (the electric power: the car sends no live use), the average over its mark on the bar; under it the battery's charge and how far it goes
            const B = G.CELL, p = s.ePowerPct, on = num(p), left = c + B.x0, use = s.tripMpg, known = num(use), at = known ? Math.round((B.zero + (B.x1 - B.zero) * clamp(use / B.full, 0, 1.06)) * 2) / 2 : -999, unit = '#a9a8bb';
            u.u_at = [at, on && p < 0 ? Math.round((B.zero - 3 + (B.zero - 3 - B.x0) * clamp(p, -100, 0) / 100) * 2) / 2 : -999]; u.u_mark = [on && p < 0 ? 1 : 0, 0, 0, 0];
            const text = on ? String(Math.abs(Math.round(p))) : DASH, w = put(N('b0'), text, left, B.power, 'left', 42, dim(text, SOFT)); put(N('r0'), on ? (p < 0 ? '% charging' : '% electric') : 'electric', left + w + 8, B.power, 'left', 30, unit);
            const mean = Ax.show(use, '', 1), wide = width('b', 'Ø' + mean, 32), x = clamp(at - wide / 2, B.x0 + 40, B.x1 - wide - 38); put(N('b1'), 'Ø' + mean, c + (known ? x : -30), B.average, 'left', 32, dim(mean, SOFT)); put(N('r1'), 'mpg', c + (known ? x : -30) + wide + 6, B.average, 'left', 25, unit);
            const full = Ax.show(s.battSocPct, ' %'), far = Ax.show(s.evRangeMi, ' mi'), k = put(N('b2'), full, left, B.charge, 'left', 28, dim(full, SOFT)); put(N('r2'), far, left + k + 16, B.charge, 'left', 28, dim(far, '#b9b9b6'));
        } else if (kind === 'values') {
            const rows = St.spare(cfg, s); u.u_mark = [rows.length, 0, 0, 0];
            rows.forEach((g, k) => { const y = G.ROWS.y[k]; put(N('r' + k), g.label, c - G.ROWS.w / 2, y, 'left', 23, '#a9a9a6'); put(N('b' + k), g.text + (g.text === DASH ? '' : g.unit), c + G.ROWS.w / 2, y + 1, 'right', 30, dim(g.text, g.back ? Bt.GREEN : tone(g.level, SOFT)), G.ROWS.w - 104); });
        } else if (kind === 'media') {
            if (!song) { u.u_kind = [0]; put(N('b0'), 'No media', c, 350, 'center', 27, DIM); return u; }
            u.u_song = [cover ? 1 : 0, num(song.pos) && num(song.len) && song.len > 0 ? Math.round(clamp(song.pos / song.len, 0, 1) * 200) / 200 : num(song.progress) ? Math.round(clamp(song.progress, 0, 1) * 200) / 200 : -1];
            put(N('b0'), song.title, c, 384, 'center', 28, SOFT, 270); if (song.artist) put(N('b1'), song.artist, c, 413, 'center', 27, '#b9b9b6', 270);
            if (num(song.pos) && num(song.len) && song.len > 0) { put(N('r0'), Vs.mmss(song.pos), c - G.LINE.w / 2, 467, 'center', 23, SOFT); put(N('r1'), Vs.mmss(song.len), c + G.LINE.w / 2, 467, 'center', 23, SOFT); }
        } else if (kind === 'map') {
            // the next turn over it, as the phone says it. Without a route only the map
            const n = s.turn, dist = n && n.dist ? String(n.dist) : '', road = n && n.road ? String(n.road) : ''; if (!dist && !road) return u;
            const way = Ax.arrowOf(n.icon), a = way === null ? 0 : way * Math.PI / 180, x = c + G.TURN.x[i] + (way === null ? 14 : 50), room = G.TURN.w - (way === null ? 28 : 62);
            if (dist) put(N('b0'), dist, x, G.TURN.y + (road ? 26 : 38), 'left', 28, SOFT, room); if (road) put(N('b1'), road, x, G.TURN.y + (dist ? 48 : 36), 'left', 22, dist ? '#b3b3b0' : SOFT, room);
            u.u_mark = way === null ? [1, 0, 0, 0] : [1, r3(Math.cos(a)), Math.abs(way) === 180 ? (way < 0 ? -0.001 : 0.001) : r3(Math.sin(a)), 0];
        }
        return u;
    };
    U.wingL = widget(cfg.left, cfg.l, 0); U.wingR = widget(cfg.right, cfg.r, 1);

    /* the line at the foot */
    if (cfg.rail) {
        const R = G.RAIL, low = num(s.fuelPct) && s.fuelPct < C.GAUGE.fuel.low * 100, range = Ax.show(s.fuelRangeMi, ' mi'), t = time, known = t.indexOf('-') < 0, out = Ax.show(s.ambientF, '');
        const w = put('range', range, R.left, R.y, 'left', 23, dim(range, low ? Bt.AMBER : TXT)); put('clock', known ? t + (h12 ? (input.clock.h < 12 ? ' AM' : ' PM') : '') : DASH, R.left + w + 30, R.y, 'left', 23, known ? TXT : DIM);
        put('outside', out === DASH ? DASH : (num(s.ambientF) && Math.round(s.ambientF) > 0 ? '+' : '') + out + ' °F', R.right, R.y, 'right', 23, dim(out, TXT));
    }

    // what has nothing to draw is taken off, not drawn empty
    U.shadeL = U.shadeR = { u_bright: B1 }; const hide = []; const large = (w) => (w === 'media' ? cover && !cfg.pure : w === 'wait' && !album); if (!large(cfg.left)) hide.push('shadeL'); if (!large(cfg.right)) hide.push('shadeR'); ['wingL', 'wingR'].forEach((n) => { const k = U[n].u_kind[0]; if (!k || (k === KIND.map && !U[n].u_mark[0])) hide.push(n); }); if (!L) hide.push('sign'); if (!level) hide.push('bars'); if (cfg.top !== 'emblem') hide.push('emblem'); if (!lies[0]) hide.push('floorL', 'floorR');
    // the shift lights go by the car's newest value (input.live), not by the needle, which is a step behind it. They are taken off far under the redline: revs climb over what is left of the way in more than one view's time
    const now = input.live === undefined ? rpm : input.live;
    U.shift = { u_bright: B1, u_base: base.u_base, u_val: lit(now, G.REV.max), u_zone: revs.u_zone, u_revs: revs.u_revs }; if (!shifting(cfg, now, get)) hide.push('shift');
    if (cfg.strip === 'all' || input.fresh || input.note) hide.push('stripMid'); if (!input.note) hide.push('note'); if (cfg.strip !== 'least') hide.push('stripEnd');
    // both brackets follow one value: one message moves them, in the same frame
    return { uniforms: U, texts: X, bright, hide, move: { wingL: stands(0) - G.WING.w / 2, wingR: stands(1) - G.WING.w / 2, stripMid: C.stripWindow(get)[0] + 190 - C.STRIP_MID.gap - C.STRIP_MID.w, bars: Math.round(960 + gw / 2 + G.BARS.gap * size) }, shared: { revs: { v: revs.u_val, to: both ? ['brkL', 'brkR'] : ['brkR'], name: 'u_val' }, power: { v: power, to: edrive ? ['brkL'] : [], name: 'u_val' } }, pictures: { thumb: album ? { key: cover.id, make: () => jpeg.scaleCrop(cover.image, G.THUMB.px, G.THUMB.px) } : cfg.left === 'wait' || cfg.right === 'wait' ? { key: 'wait ' + cfg.fill, make: () => Art.bands(cfg.fill === 'white' ? '#3b78bd' : St.FILLS[cfg.fill][1]) } : { key: 0 } } };
}

const wingKey = (i) => (get) => { const c = St.shownOf(get), k = i ? c.right : c.left; return k === 'scales' ? k + (i ? c.r : c.l).join() : k === 'g' ? k + c.gFull : k === 'tires' || k === 'trip' || k === 'values' || k === 'setup' || k === 'cell' || k === 'wait' ? k : ''; }, corner = (i) => (get) => St.shownOf(get).corners[i];
const artKeys = { brkL: bracketKey(false), brkR: bracketKey(true), wingL: wingKey(0), wingR: wingKey(1), cornL: corner(0), cornR: corner(1), sign: () => 'once' };
/**
 * The same view at other revs (rounded to 10; null: not known), and with the eDrive gauge at another power (%). They run thirty times a second, and nothing else here comes from them: so nothing else is
 * made, compared or sent again (`base`, `only`: mt_cluster.js, apply()).
 */
function withRevs(base, rpm, flash, power, live) {
    const U = base.uniforms, lights = base.hide.indexOf('shift') < 0, now = live === undefined ? rpm : live, both = base.shared.revs.to.indexOf('brkL') >= 0, val = [num(rpm) ? r4(clamp(Math.max(0, rpm) / G.REV.max, 0, 1)) : -1], edrive = base.shared.power.to.length > 0 && power !== undefined, p = edrive ? [powerAt(power)] : base.shared.power.v;
    const R = Object.assign({}, U.brkR, { u_val: val, u_revs: [1, flash ? 0.25 : 1] }), L = both ? R : edrive ? Object.assign({}, U.brkL, { u_val: p }) : U.brkL;
    return Object.assign({}, base, { base, only: (both || edrive ? ['brkL', 'brkR'] : ['brkR']).concat(lights ? 'shift' : []), uniforms: Object.assign({}, U, { brkR: R, brkL: L }, lights ? { shift: Object.assign({}, U.shift, { u_val: [num(now) ? r4(clamp(now / G.REV.max, 0, 1)) : -1], u_revs: R.u_revs }) } : {}), shared: { revs: Object.assign({}, base.shared.revs, { v: val }), power: Object.assign({}, base.shared.power, { v: p }) } });
}

/** The sheets of the widgets that are switched on, as they would be at each side: [sheet, the settings with it there]. */
function next(get) {
    const at = (side, w) => (k) => (k === '_bmrLive' ? true : k === '_bmrLast' ? (side ? 'R' : 'L') : side && k === '_bmrR' ? w : !side && k === 'bmrL' ? w : get(k)), use = St.enabled(get);
    return use.map((w) => ['wingR', at(1, w)]).concat(use.map((w) => ['wingL', at(0, w)]));
}
const shaded = (get) => !!St.shownOf(get).shade;
module.exports = {
    SPIN: ['wingL', 'wingR'],       // the layers with the song's cover, or the record in its place (mt_vinyl.js)
    KEEP: 9, next,
    id: 'boomerang', withRevs, shifting, SHARED, SETTINGS, EFFECTS, TEXTS, TEXT, PICTURES, build,
    // r: units, times and figures only; a song or a street, which can be any letters, stand in b
    get FACES() { return { b: F.narrow, r: few || (few = F.subset(F.narrowlight, '0123456789+-–.,:;%°/Ø\' abcdefghijklmnopqrstuvwxyzAMPFCWREDYT')), w: F.wide }; },
    shaders: () => ({ note: SH.note(), shift: SH.shift(), flat: SH.flat(), edge: SH.edge(), middle: SH.middle(), floor: SH.floor(), emblem: SH.emblem(), bars: SH.bars(), ground: SH.ground(), bracket: SH.bracket(), wing: SH.wing(), shade: SH.shade(), corner: SH.corner(), sign: SH.sign() }),
    sheetSize: (e) => e.rect,
    painted: (get) => ({ glass: Art.glass(shaded(get)), scale: Art.scale() }), paintSteps: (get) => Art.steps(shaded(get), [false, true].map((right) => { const l = bracketLook(right, get); return [l.edrive, l.tails]; })), paintKey: (get) => (shaded(get) ? 'shade' : 'plain'),
    art: { brkL: (get) => bracketSheet(false, get), brkR: (get) => bracketSheet(true, get), wingL: (get) => wingSheet(0, get), wingR: (get) => wingSheet(1, get), cornL: (get) => cornerSheet(false, get), cornR: (get) => cornerSheet(true, get), sign: () => signSheet() },
    artKey: (get) => Object.keys(artKeys).map((k) => artKeys[k](get)).join('|'), artKeys,
};
