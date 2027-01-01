'use strict';
/**
 * mt_mwing.js - the M-Wing design: the speed on a blue gauge at the left, the revs on a red one at the right, each bent like a wing's edge, speed and
 * gear large between them, and in the middle the phone's map or Luma's sign. What every layer shows, as plain data. Pure, Node 8. mt_cluster.js draws it.
 *
 *   build(input) -> { uniforms, texts, hide, move, bright }
 *   input = { signals (mt_vista_state signalsOf), page, clock, demo, night, get }
 */
const C = require('./mt_config');
const Rl = require('./mt_redline');
const F = require('./mt_fonts');
const Fm = require('./mt_format');
const G = require('./mt_mwing_geom');
const SH = require('./mt_mwing_shaders');
const St = require('./mt_mwing_state');
const Bt = require('./mt_gauges');
const Ax = require('./mt_apex_state');
const Gs = require('./mt_shared');
const { tooFast } = require('./mt_vista_state');
const { ICON, SIZE } = require('./mt_ring_sheets');
const { Sheet } = require('./mt_raster');

const num = (v) => typeof v === 'number' && isFinite(v);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r3 = (v) => Math.round(v * 1000) / 1000, r1 = (v) => Math.round(v * 10) / 10;
const VEC = {};
const vec = (h) => VEC[h] || (VEC[h] = [1, 3, 5].map((i) => r3(parseInt(h.substr(i, 2), 16) / 255)));
const face = (k) => (k === 'i' ? F.italic : k === 'b' ? F.bold : F.regular);
const cap = (k, px) => face(k).capHeight * px / face(k).size;
const width = (k, s, px) => F.width(face(k), s, cap(k, px), 0);
const INK = '#f8fafc', SOFT = '#c4c7cb', DIM = '#8b95a3', DASH = Gs.DASH;

const EFFECTS = [
    { name: 'bg', shader: 'ground', rect: { x: 0, y: 0, w: G.W, h: G.GROUND }, z: 0 },
    { name: 'wings', shader: 'wings', rect: { x: G.WINGS.x, y: G.WINGS.y, w: G.WINGS.w, h: G.WINGS.h }, z: 4 },
    { name: 'emblem', shader: 'emblem', rect: { x: G.EMBLEM.x, y: G.EMBLEM.y, w: G.EMBLEM.w, h: G.EMBLEM.h }, z: 6 },
    { name: 'left', shader: 'gauge', rect: G.RECT_L, z: 10, sheet: 'left' },
    { name: 'right', shader: 'gauge', rect: G.RECT_R, z: 10, sheet: 'right' },
    { name: 'fuel', shader: 'sub', rect: G.SUB_L, z: 8, sheet: 'fuel' },
    { name: 'oil', shader: 'sub', rect: G.SUB_R, z: 8, sheet: 'oil' },
    { name: 'trap', shader: 'trap', rect: G.TRAP_RECT, z: 8 },
    { name: 'sign', shader: 'sign', rect: G.SIGN_RECT, z: 9, sheet: 'sign' },
];

/** Text layers: each is written from its left end and gets its place and size with its string. */
const TEXTS = [], TEXT = {};
function layer(name, k, px, max, w) {
    const f = face(k), h = Math.ceil(f.line * px / f.size), t = { name, face: k, cap: cap(k, px), px, x: 960, baseline: 360, align: 'left', w, max, spacing: 0, psize: f.line * px / f.size, z: 30, rect: { x: 960, y: 200, w, h, size: h } };
    TEXTS.push(t); TEXT[name] = t;
}
layer('speed', 'i', G.READ.px, 4, 320); layer('unit', 'r', 25, 4, 80); layer('second', 'i', 36, 4, 110); layer('secondUnit', 'r', 18, 5, 70);
layer('gear', 'i', G.READ.px, 2, 180); layer('letter', 'i', 32, 1, 50);
layer('unitL', 'r', 22, 4, 70); layer('unitR', 'r', 22, 14, 170);
layer('word', 'i', 46, 5, 190); layer('mode0', 'i', 22, 18, 270); layer('mode1', 'i', 22, 12, 190);
layer('clock', 'b', 27, 9, 150); layer('range', 'b', 27, 9, 150); layer('outside', 'b', 27, 9, 150);
layer('limit', 'b', 30, 3, 70); layer('demo', 'b', 16, 5, 90);

/* ---------------- the sheets: numbers, ticks, signs ---------------- */
const sheet = (r) => new Sheet(r.w, r.h, r.x, r.y);
function scale(right) {
    const N = G.NUMBERS, s = sheet(right ? G.RECT_R : G.RECT_L), S = right ? G.REV : G.SPEED, X = (x) => (right ? G.mirror(x) : x), top = S.marks[S.marks.length - 1];
    S.marks.forEach((v) => {
        const p = G.point(v / top);
        s.line(X(p[0] - N.tick), p[1], X(p[0] + N.tick), p[1], 2, 0.8);
        s.text(F.italic, String(v), X(p[0] - N.out), p[1] + cap('i', N.px) / 2, cap('i', N.px), { align: right ? 'left' : 'right' });
    });
    return s;
}
function bar(right) {
    const s = sheet(right ? G.SUB_R : G.SUB_L), id = right ? 'oil' : 'fuel', S = G.SUB, X = (x) => (right ? G.mirror(x) : x), g = Bt.gauge(id, {}), k = 0.72, z = SIZE[id];
    // the lowest number stands inside of the bar, the others outside
    g.scale.forEach((t, i) => s.text(F.bold, t, X(S.nums[i][0]), S.nums[i][1], cap('b', i === 1 ? 20 : 21), { align: (i === 0) === right ? 'right' : 'left' }));
    const ox = X(S.icon[0]) - z[0] * k / 2, oy = S.icon[1] - z[1] * k / 2, at = (p) => [ox + p[0] * k, oy + p[1] * k];
    ICON[id]({ poly: (p, w) => s.poly(p.map(at), w * k * 1.15), fill: (p) => s.fill(p.map(at)), disc: (x, y, r) => s.disc(ox + x * k, oy + y * k, r * k), ring: (x, y, r, w) => s.ring(ox + x * k, oy + y * k, r * k, w * k * 1.15) }, 0, 0);
    if (right) s.text(F.regular, '°F', X(S.unit[0]), S.unit[1], cap('r', 19), { align: 'center' });
    return s;
}
function signSheet() { const r = G.SIGN_RECT, s = sheet(r), x = r.x + r.w / 2, y = r.y + 8; s.text(F.bold, 'SPEED', x, y + 21, cap('b', 12), { align: 'center' }); s.text(F.bold, 'LIMIT', x, y + 34, cap('b', 12), { align: 'center' }); return s; }

/** Every setting build() reads: see mt_engine.js. */
const SETTINGS = ['redline', 'brightness', 'nightLevel', 'blackLevel', 'gearWindowX', 'carHold', 'tankLitres', 'speedCal', 'clock24', '_petrol', 'mwingRow', 'mwingLimit', 'mwingSecond'];

function build(input) {
    const get = input.get, s = Bt.bounded(input.signals), map = input.page === 'map', B = G.BAND;
    const bright = clamp((num(get('brightness')) ? get('brightness') : 100) / 100, 0.3, 1) * (input.night ? clamp((num(get('nightLevel')) ? get('nightLevel') : 55) / 100, 0.25, 1) : 1);
    const black = clamp(num(get('blackLevel')) ? get('blackLevel') : 0, 0, 24) / 255, U = {}, X = {}, B1 = [bright], hide = [];
    TEXTS.forEach((l) => { X[l.name] = { text: '', color: [1, 1, 1, 1] }; });
    /** Writes str on a layer; wider than room: smaller. Returns its width. */
    const put = (name, str, x, baseline, align, px, color, room) => {
        const k = TEXT[name].face, f = face(k), t = F.covers(f, str) ? str : F.fit(f, str); let w = width(k, t, px);
        if (room && w > room) { px *= room / w; w = room; }
        X[name] = { text: t, color: vec(color).map((v) => r3(v * bright)).concat(1), x: Math.round(align === 'left' ? x : align === 'right' ? x - w : x - w / 2), y: Math.round(baseline - f.ascent * px / f.size), size: Math.round(f.line * px / f.size * 100) / 100 };
        return w;
    };
    const dim = (t, c) => (t === DASH || t === Fm.DASH ? DIM : c);

    /* the ground, the wings, the middle */
    const win = (r) => [r.x, r.y, r.w, r.h];
    U.bg = { u_bright: B1, u_base: [black, black, r3(black * 1.15)], u_map: [map ? 1 : 0], u_gearWin: C.stripWindow(get), u_holdWin: get('carHold') !== false ? win(C.CAR.holdWindow) : [0, 0, 0, 0], u_parkWin: win(C.CAR.parkWindow) };
    U.wings = { u_bright: B1, u_map: [map ? 1 : 0] }; U.emblem = { u_bright: B1 };
    if (map) hide.push('emblem'); else put('word', 'LUMA', 960, G.EMBLEM.word, 'center', 46, INK);
    if (input.demo) put('demo', 'DEMO', 960, 134, 'center', 16, '#f58b1f');

    /* the two gauges */
    const Z = Rl.of(get), at = (rpm) => r1(G.heightOf(rpm / G.REV.max)), rpm = num(s.rpm) ? Math.round(s.rpm / 10) * 10 : null, hot = rpm !== null && rpm >= Z.red, none = [B.bot, 0];
    const first = Math.ceil(Z.red / 1000) * 1000;      // the first number in the red, with half its own height
    U.left = { u_bright: B1, u_side: [0], u_val: num(s.speedMph) ? [r1(G.heightOf(s.speedMph / G.SPEED.max)), 1] : none, u_zone: [-1, -1, -1], u_num: [-1], u_hot: [0] };
    U.right = { u_bright: B1, u_side: [1], u_val: rpm === null ? none : [at(rpm), 1], u_zone: [at(Z.warn), at(Z.red), Z.cut === null ? -1 : at(Z.cut)], u_num: [at(first) + 13], u_hot: [hot ? 1 : 0] };
    put('unitL', 'mph', G.UNITS.x, G.UNITS.y, 'left', 22, SOFT); put('unitR', '1/min x1000', G.mirror(G.UNITS.x), G.UNITS.y, 'right', 22, SOFT);

    /* speed and gear */
    const R = G.READ, mph = num(s.speedMph) ? Fm.speed(s.speedMph, get('speedCal')) : DASH, gear = Ax.gearText(s), letter = St.letterOf(s);
    const limit = get('mwingLimit') !== false && s.limit && num(s.limit.value) ? s.limit : null;
    put('speed', mph, R.speed, R.y, 'center', R.px, limit && tooFast(s) ? Bt.RED : dim(mph, INK)); put('unit', 'mph', R.speed, R.unit, 'center', 25, SOFT);
    if (get('mwingSecond') !== false) {
        const kmh = num(s.speedMph) ? Fm.speed(s.speedMph * 1.609344, get('speedCal')) : DASH;
        put('second', kmh, R.speed, R.second, 'center', 36, dim(kmh, INK)); put('secondUnit', 'km/h', R.speed, R.secondUnit, 'center', 18, SOFT);
    }
    put('gear', gear, R.gear, R.y, 'center', R.px, hot ? Bt.RED : dim(gear, INK));

    /* fuel and oil */
    [['fuel', 0], ['oil', 1]].forEach((g) => { const v = Bt.gauge(g[0], s); U[g[0]] = { u_bright: B1, u_side: [g[1]], u_val: [v.at === null ? -1 : r3(v.at)], u_tone: vec(v.level === 2 ? Bt.RED : v.level === 1 ? Bt.AMBER : v.at === null ? DIM : INK) }; });

    /* the plate with the driving mode, the speed limit beside it */
    const T = G.TRAP, words = St.modeOf(s, get('_petrol') === true), wide = words.map((w) => width('i', w, 22)), sum = wide.reduce((a, w) => a + w, 0) + (words.length > 1 ? T.gap : 0), half = words.length ? Math.round(Math.min(T.most, sum / 2 + T.pad)) : 0, x0 = T.cx - sum / 2;
    words.forEach((w, i) => put('mode' + i, w, i ? x0 + wide[0] + T.gap : x0, T.line, 'left', 22, INK));
    U.trap = { u_bright: B1, u_wide: [half, words.length > 1 ? r1(x0 + wide[0] + T.gap / 2 - T.cx) : 999] };
    const sx = Math.round((half ? T.cx - half - 14 : T.cx + G.SIGN_RECT.w / 2) - G.SIGN_RECT.w);
    U.sign = { u_bright: B1, u_kind: [limit ? (limit.us ? 1 : 2) : 0] };
    if (limit) put('limit', String(Math.round(limit.value)), sx + G.SIGN_RECT.w / 2, G.SIGN_RECT.y + (limit.us ? 75 : 57), 'center', limit.us || limit.value < 100 ? 30 : 24, '#14171c'); else hide.push('sign');

    /* the row at the foot */
    const Q = G.ROW;
    if (letter) put('letter', letter, Q.letter, Q.y, 'center', 32, INK);
    if (get('mwingRow') !== false) {
        const h12 = get('clock24') === false, time = Fm.clock(input.clock, !h12), known = time.indexOf('-') < 0, far = Ax.show(s.fuelRangeMi, ' mi'), out = num(s.ambientF) ? (Math.round(s.ambientF) >= 0 ? '+' : '') + Math.round(s.ambientF) + ' °F' : DASH;
        const clock = known ? time + (h12 ? (input.clock.h < 12 ? ' am' : ' pm') : '') : DASH;
        put('clock', clock, Q.clock, Q.y, 'left', 27, dim(clock, INK)); put('range', far, Q.range, Q.y, 'left', 27, dim(far, INK)); put('outside', out, Q.outside, Q.y, 'right', 27, dim(out, INK));
    }
    return { uniforms: U, texts: X, hide, move: { sign: sx }, bright };
}

module.exports = {
    id: 'mwing', SETTINGS, EFFECTS, TEXTS, TEXT, build,
    get FACES() { return { i: F.italic, b: F.bold, r: F.regular }; },
    shaders: () => ({ ground: SH.ground(), wings: SH.wings(), gauge: SH.gauge(), sub: SH.sub(), emblem: SH.emblem(), trap: SH.trap(), sign: SH.sign() }),
    sheetSize: (e) => e.rect,
    art: { left: () => scale(false), right: () => scale(true), fuel: () => bar(false), oil: () => bar(true), sign: signSheet },
    /** Nothing in the sheets depends on a setting: drawn once. */
    artKey: () => 'once',
};
