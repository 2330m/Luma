'use strict';
/**
 * mt_hud.js - Luma on the head-up display (cluster-render's target `hud`, 800 x 480 on iDrive 7), beside whatever design the cluster has. Node 8.
 *
 *   const theme = Hud.make(place)      what mt_cluster.js draws: layers, one drawn-beforehand picture, a shader each; made again for another place
 *   Hud.placeOf(get), Hud.configOf(get), Hud.build({ signals, rpm, zone, flash, demo, get }), Hud.SETTINGS
 *
 * Eight styles; 'bar' and 'sport' are in mt_hudbar.js, 'id8-wing-hud' in mt_hudwing.js. 'line': a line that climbs and then runs level, its marks and figures, the revs a band under it, eight slanted blocks over it that light up towards the
 * redline, the gear under it. 'arc': the same parts on a bow, the gear in its middle.
 * 'blades': the revs fill two blades from their tips to the middle, the blocks a bar under each. 'compass': the revs on a tray, over it the points of the compass
 * and an arrow for the car; without a heading from the car a dash, and no points.
 * 'angle': two gauges with cut corners that face each other, the revs left, the electric power right, the gear between them;
 * with the engine off the left one shows the battery's charge instead. Hardly a word on it: no figures
 * along the scales, one small one in each gauge, and the blocks only once they are lit.
 * Blades, Compass and Angle are drawn for glass, where what is faint or soft is only haze: whole fills with hard edges, no glow, nothing thinner than two pixels,
 * and colours far from each other. BMW's own speed and speed limit stay where they are, at the foot on the left. Black is clear glass, so nothing has a ground.
 *
 * Measured on photos of a 530e (30 December 2026) with BMW's sign as the ruler: the sign at x 160..217, y 322..388, BMW's speed beside it
 * to x 352. The glass ends at x 118 and y 99 (what was drawn beyond was cut off) and goes on to x 679 at least. The place at 100 % keeps inside it.
 *
 * All of it that stands still is one RGBA picture, read once a pixel. R: the line, its marks and figures; G: what is there in a colour (the dashes under the line,
 * the blocks' outlines); B: how far along the scale a pixel is (over the line's top: which block); A: what fills (the band, the blocks).
 */
const F = require('./mt_fonts');
const C = require('./mt_config');
const Rl = require('./mt_redline');
const Bt = require('./mt_gauges');
const Ax = require('./mt_apex_state');
const Vs = require('./mt_vista_state');
const Bs = require('./mt_boomerang_state');
const { Sheet } = require('./mt_raster');
const { HEAD, f, rgb } = require('./mt_ring_shaders');
const { ARROW } = require('./mt_apex_shaders');
const Br = require('./mt_hudbar');
const Wi = require('./mt_hudwing');

const num = (v) => typeof v === 'number' && isFinite(v), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), r4 = (v) => Math.round(v * 10000) / 10000;
const vec = (h) => [1, 3, 5].map((i) => Math.round(parseInt(h.substr(i, 2), 16) / 255 * 1000) / 1000);
const SCENE = { target: 'hud', w: 800, h: 480 }, MAX = 8000;

/* ---------------- the choices ---------------- */
const COLORS = { white: ['White', '#ffffff'], amber: ['Amber', '#ffb43a'], blue: ['Blue', '#7cc8ff'], green: ['Green', '#7df0a8'], red: ['Red', '#ff5a4c'] };
const WHENS = ['always', 'sport', 'luma'], LIGHTS = ['always', 'climb', 'off'], GEARS = ['small', 'letter', 'off'];
/** What can stand at the right, in two places. */
const SIDES = ['none', 'turn', 'battery', 'power', 'oil', 'coolant', 'boost', 'fuel', 'range', 'tires'];
const SIZES = [60, 70, 80, 90, 100, 110, 120], STEPX = [-60, -40, -30, -20, -10, 0, 10, 20, 30, 40, 60, 80, 100], STEPY = [-120, -90, -60, -40, -30, -20, -10, 0, 10, 20, 30, 40, 60];
const STYLES = { line: 'Line', arc: 'Arc', blades: 'Blades', compass: 'Compass', angle: 'Angle', bar: 'iD8 Road', sport: 'iD8 Sport', [Wi.KEY]: 'iD8 Wing HUD' }, KEYS = ['hudOn', 'hudWhen', 'hudStyle', 'hudMap', 'hudWing', 'hudRevs', 'hudLights', 'hudGear', 'hudColor', 'hudA', 'hudB', 'hudWarn', 'hudZoom', 'hudSide', 'hudRise'];
const SETTINGS = KEYS.concat('redline', '_petrol', 'merSpeedUnit');
const styleOf = (get) => (Object.prototype.hasOwnProperty.call(STYLES, get('hudStyle')) ? get('hudStyle') : 'line');
/** The three that go round BMW's own sign and speed. */
const stripped = (style) => style === 'bar' || style === 'sport' || style === Wi.KEY;
function configOf(get) {
    const pick = (L, k, d) => (L.indexOf(get(k)) >= 0 ? get(k) : d), a = pick(SIDES, 'hudA', 'none'), b = pick(SIDES, 'hudB', 'none'), gone = get('_petrol') === true ? ['battery', 'power'] : [];
    const have = (x) => (gone.indexOf(x) >= 0 ? 'none' : x);
    return { on: get('hudOn') === true, style: styleOf(get), map: styleOf(get) === 'bar' && get('hudMap') === true, when: pick(WHENS, 'hudWhen', 'always'), revs: get('hudRevs') !== false, lights: pick(LIGHTS, 'hudLights', 'always'), gear: pick(GEARS, 'hudGear', 'small'),
        color: Object.prototype.hasOwnProperty.call(COLORS, get('hudColor')) ? get('hudColor') : 'white', a: have(a), b: have(b) === have(a) ? 'none' : have(b), warn: get('hudWarn') === true, wing: Wi.PARTS.indexOf(get('hudWing')) < 0 ? 'auto' : get('_petrol') === true ? 'revs' : get('hudWing') };
}
/** At 100 %: how large, where its left side is, and where the gear stands, just over BMW's speed. Another size keeps its middle and the gear's foot. */
const HOME = { k: 1.36, x: 120, foot: 318 }, MID = 196;
/** Where it stands: its size, and how far it is moved. */
function placeOf(get) {
    const n = (k, d) => { const v = Number(get(k)); return get(k) === undefined || !isFinite(v) ? d : v; }, k = Math.round(HOME.k * clamp(n('hudZoom', 100), 60, 120) * 10) / 1000;
    if (stripped(styleOf(get))) return { style: styleOf(get), k: 1, x: clamp(Br.BAR.x + clamp(n('hudSide', 0), -60, 100), 0, SCENE.w - Br.BAR.w), y: Br.BAR.line[0] + clamp(n('hudRise', 0), styleOf(get) === 'bar' ? -96 : -88, 60), map: configOf(get).map };      // its size is BMW's
    return { style: styleOf(get), k, x: Math.round(clamp(HOME.x + (HOME.k - k) * MID + clamp(n('hudSide', 0), -60, 100), 4, SCENE.w - W * k - 4)), y: Math.round(clamp(HOME.foot - GEAR.y * k + clamp(n('hudRise', 0), -120, 60), 4, SCENE.h - H * k - 4)) };
}
const placeKey = (p) => [p.style || 'line', p.k, p.x, p.y].concat(p.map ? 'map' : []).join();

/* ---------------- the shapes, at size 1, from the corner of it all ---------------- */
const W = 400, H = 200;      // all of it
const GEAR = { x: 103, y: 156.6, cap: 29.6, small: 23 };       // its foot is at the same height in both styles
/** The bow: a part of a circle, C its middle, r the line's radius, half how far it goes to each side; the revs lie evenly on it. d: the blocks, from the line outward. */
const BOW = { c: [200, 321], r: 298, half: 0.655, d: [-21.5, -9], gap: 3.4 };
/** The left blade, the right one is its mirror: x its tip and its inner end, the height of its foot and its top at both, how it leans; the bar with the blocks under it. */
const BLADE = { x: [8, 186], foot: [60, 50], top: [57.5, 14], lean: 0.2, bar: [96, 82], deep: 7.4, lip: 6.5, barLean: 0.5, mid: 55, barMid: 91, gap: 3.4 };
/** Where a part b (0..1) of the blade's length meets one of its edges. */
function bladeAt(edge, b, lean, down) {
    const mid = edge === BLADE.bar ? BLADE.barMid : BLADE.mid;
    const m = (edge[1] - edge[0]) / (BLADE.x[1] - BLADE.x[0]), u = BLADE.x[0] + (BLADE.x[1] - BLADE.x[0]) * b, y = (edge[0] + (down || 0) + m * (u - mid * lean - BLADE.x[0])) / (1 - m * lean); return [u + lean * (y - mid), y];
}
const mirror = (pts) => pts.map((p) => [W - p[0], p[1]]);
/** The tray: level at y, its ends climb from bend to end. half: how long it is to each side of its middle, d: along its left end, towards the middle. */
const TRAY = (() => { const bend = [38, 78], end = [10, 52], x = bend[0] - end[0], y = bend[1] - end[1], l = Math.sqrt(x * x + y * y); return { bend, end, slope: l, d: [x / l, y / l], half: 200 - bend[0] + l }; })();
/** The points of the compass over it: where, how far apart (px a degree), and how much of them shows. */
const TAPE = { x: 56, w: 288, h: 52, deg: 2.2, letters: 15, points: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] };
/** What Arc, Blades and Compass share under the revs. */
const UNDER = { gear: { x: 200, y: GEAR.y, cap: 43, small: 27 }, side: { x: 264, w: 134, y: [[134, 151], [177, 192]], cap: [[17.5, 11.5], [15, 10.5]], arrow: [36, 32] } };
/**
 * The left gauge of Angle, the right one is its mirror: a line of four pieces from its foot to its top, each { a its start, t its way, n into the gauge, l its length, from: how far along
 * it starts }; the band lies deep inside it, its last edge px in another shade. half, foot: the eight blocks between the two.
 */
const ANGLE = (() => {
    const pts = [[142, 112], [52, 112], [18, 62], [60, 8], [142, 8]], legs = []; let from = 0;
    for (let i = 0; i < 4; i++) { const a = pts[i], b = pts[i + 1], l = Math.sqrt(Math.pow(b[0] - a[0], 2) + Math.pow(b[1] - a[1], 2)), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; legs.push({ a, t, n: [-t[1], t[0]], l, from }); from += l; }
    return { pts, legs, len: from, deep: 17, edge: 5, x: 158, foot: 15 };
})();
if (ANGLE.legs[0].n[1] > 0) ANGLE.legs.forEach((g) => { g.n = [-g.n[0], -g.n[1]]; });
/** A point of it: so far along (0..1), so deep inside. At a corner the two sides meet. */
function angleAt(b, d) {
    const s = clamp(b, 0, 1) * ANGLE.len, L = ANGLE.legs; let i = 0; while (i < 3 && s > L[i].from + L[i].l) i++; const g = L[i], u = s - g.from;
    const lim = (o, sign) => { if (!o) return sign < 0 ? -1e9 : 1e9; const c = g.t[0] * o.n[0] + g.t[1] * o.n[1], q = g.n[0] * o.n[0] + g.n[1] * o.n[1]; return (d - d * q) / c; };      // where this side meets its neighbour, d deep
    const lo = lim(L[i - 1], -1), hi = g.l + lim(L[i + 1], 1), v = clamp(u, lo, hi); return [g.a[0] + g.t[0] * v + g.n[0] * d, g.a[1] + g.t[1] * v + g.n[1] * d];
}
/** A part of the band, b0..b1 along, d0..d1 deep: one shape for each side it lies on. */
function angleBand(b0, b1, d0, d1) {
    const out = []; ANGLE.legs.forEach((g) => { const a = Math.max(b0, g.from / ANGLE.len), b = Math.min(b1, (g.from + g.l) / ANGLE.len); if (b - a > 1e-6) out.push([angleAt(a + 1e-7, d0), angleAt(b - 1e-7, d0), angleAt(b - 1e-7, d1), angleAt(a + 1e-7, d1)]); }); return out;
}
/** The gear's own frame in Blades and Angle, with cut corners: its middle, half its width and height, and how much is cut. */
const BAYS = { blades: { c: [200, 134.5], w: 38, h: 23.5, cut: 7 }, angle: { c: [200, 61], w: 39, h: 29, cut: 8 } };
const LOOKS = {
    line: { rev: { w: 400, h: 126, split: 26.4 }, gear: GEAR, side: { x: 202, w: 196, y: [[99, 119], [148, 165]], cap: [[20.5, 13], [16.5, 11]], arrow: [42, 34] },
        path: [[3.2, 98.4], [24.1, 79.2], [40.7, 63.2], [50.9, 53.2], [60.6, 44.5], [71.8, 37.7], [83.3, 33.4], [95.8, 30.8], [112, 29.4], [136, 28.9], [184, 28.9], [237, 28.9], [287, 28.9], [338, 28.9], [389.6, 28.9]],
        at: [5.6, 44.9, 86.1, 136, 186, 237, 287, 338, 388], numbers: [[0, 23.6, 119], [2, 93.5, 62.6], [4, 187, 62.6], [6, 287.5, 62.6], [8, 388, 62.6]] },
    arc: (() => {
        const on = (v, r) => { const a = (v / 4 - 1) * BOW.half; return [BOW.c[0] + r * Math.sin(a), BOW.c[1] - r * Math.cos(a)]; }, path = [], at = []; for (let i = 0; i <= 32; i++) path.push(on(-0.04 + 8.08 * i / 32, BOW.r)); for (let i = 0; i <= 8; i++) at.push(on(i, BOW.r)[0]);
        return { rev: { w: 400, h: 126, split: 0 }, gear: UNDER.gear, side: UNDER.side,
            path, at, numbers: [0, 2, 4, 6, 8].map((n) => { const p = on(n, BOW.r - 25); return [n, p[0], p[1] + 5]; }) };
    })(),
    blades: (() => {
        const path = [], at = [], numbers = []; for (let i = 0; i <= 8; i++) { const p = bladeAt(BLADE.foot, i / 8, BLADE.lean); path.push(p); at.push(p[0]); }
        return { rev: { w: 400, h: 162, split: 0 }, gear: { x: 200, y: 151, cap: 33, small: 23 }, side: UNDER.side, path, at, numbers, value: { x: 200, y: 47, cap: 11 }, bay: BAYS.blades };
    })(),
    compass: (() => {
        const T = TRAY, B = T.bend, left = [], at = [], R = 8, A = [B[0] - T.d[0] * R, B[1] - T.d[1] * R]; [-2, 6, 14, 22].forEach((l) => left.push([T.end[0] + T.d[0] * l, T.end[1] + T.d[1] * l]));
        for (let j = 0; j <= 6; j++) { const t = j / 6, u = 1 - t; left.push([u * u * A[0] + 2 * u * t * B[0] + t * t * (B[0] + R), u * u * A[1] + 2 * u * t * B[1] + t * t * B[1]]); } for (let x = 60; x < 200; x += 20) left.push([x, B[1]]);
        for (let i = 0; i <= 8; i++) { const s = Math.abs(i / 4 - 1) * T.half, x = s <= 200 - B[0] ? 200 - s : B[0] - (s - 200 + B[0]) * T.d[0]; at.push(i <= 4 ? x : W - x); }
        return { rev: { w: 400, h: 126, split: 0 }, gear: UNDER.gear, side: UNDER.side, path: left.concat([[200, B[1]]], mirror(left).reverse()), at, numbers: [[0, 13, 97], [2, at[2], 107], [4, at[4], 107], [6, at[6], 107], [8, 387, 97]] };
    })() };
/** Corners cut round. */
function soft(pts, rad) {
    const o = [], N = pts.length; pts.forEach((b, i) => {
        const a = pts[(i + N - 1) % N], c = pts[(i + 1) % N], la = Math.sqrt(Math.pow(a[0] - b[0], 2) + Math.pow(a[1] - b[1], 2)), lc = Math.sqrt(Math.pow(c[0] - b[0], 2) + Math.pow(c[1] - b[1], 2)), r = Math.min(rad, la / 2.1, lc / 2.1);
        const A = [b[0] + (a[0] - b[0]) / la * r, b[1] + (a[1] - b[1]) / la * r], Z = [b[0] + (c[0] - b[0]) / lc * r, b[1] + (c[1] - b[1]) / lc * r]; for (let j = 0; j <= 4; j++) { const t = j / 4, u = 1 - t; o.push([u * u * A[0] + 2 * u * t * b[0] + t * t * Z[0], u * u * A[1] + 2 * u * t * b[1] + t * t * Z[1]]); }
    }); return o;
}
/** The same with every side moved in. */
function inset(p, w) {
    const m = p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]), L = p.map((a, i) => { const b = p[(i + 1) % p.length], l = Math.sqrt(Math.pow(b[0] - a[0], 2) + Math.pow(b[1] - a[1], 2)), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; let n = [-t[1], t[0]]; if ((m[0] - a[0]) * n[0] + (m[1] - a[1]) * n[1] < 0) n = [-n[0], -n[1]]; return [[a[0] + n[0] * w, a[1] + n[1] * w], t]; });
    return L.map((b, i) => { const a = L[(i + L.length - 1) % L.length], det = a[1][0] * b[1][1] - a[1][1] * b[1][0], k = ((b[0][0] - a[0][0]) * b[1][1] - (b[0][1] - a[0][1]) * b[1][0]) / det; return [a[0][0] + a[1][0] * k, a[0][1] + a[1][1] * k]; });
}

const lerpAt = (X, Y, x) => { let i = 1; while (i < X.length - 1 && X[i] < x) i++; return Y[i - 1] + (Y[i] - Y[i - 1]) * (x - X[i - 1]) / (X[i] - X[i - 1]); };
/** All that follows from a style's line. */
function shapeOf(style) {
    const K = LOOKS[style];
    /** The line as many short pieces, its length at each, and a point of it with what points away from it (down). */
    const LINE = (() => {
        // through the points, smoothly (Catmull-Rom)
        const p = K.path, out = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let j = 0; j < 12; j++) { const t = j / 12, q = (n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t); out.push([q(0), q(1)]); } }
        out.push(p[p.length - 1]); return out;
    })();
    const LEN = LINE.reduce((L, p, i) => { L.push(i ? L[i - 1] + Math.sqrt(Math.pow(p[0] - LINE[i - 1][0], 2) + Math.pow(p[1] - LINE[i - 1][1], 2)) : 0); return L; }, []);
    const XS = LINE.map((p) => p[0]), MARK = K.at.map((x) => lerpAt(XS, LEN, x)), THOUSANDS = K.at.map((x, i) => i);
    /** Along the line, in px, where so many thousand revs stand; and the other way round. */
    const lengthOf = (r) => lerpAt(THOUSANDS, MARK, r), revsOf = (s) => lerpAt(MARK, THOUSANDS, s);
    function pointAt(s) {
        const a = [lerpAt(LEN, XS, s - 1), lerpAt(LEN, LINE.map((p) => p[1]), s - 1)], b = [lerpAt(LEN, XS, s + 1), lerpAt(LEN, LINE.map((p) => p[1]), s + 1)], l = Math.sqrt(Math.pow(b[0] - a[0], 2) + Math.pow(b[1] - a[1], 2)), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
        return { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], t, n: [-t[1], t[0]] };
    }
    /** A strip along the line, from s0 to s1, from d0 to d1 under it. */
    function strip(s0, s1, d0, d1) {
        const n = Math.max(2, Math.ceil((s1 - s0) / 2)), up = [], dn = []; for (let i = 0; i <= n; i++) { const q = pointAt(s0 + (s1 - s0) * i / n); up.push([q.p[0] + q.n[0] * d0, q.p[1] + q.n[1] * d0]); dn.push([q.p[0] + q.n[0] * d1, q.p[1] + q.n[1] * d1]); }
        return up.concat(dn.reverse());
    }
    /** Points given along the line and away from it, about a mark. */
    const about = (i, pts) => { const q = pointAt(MARK[i]); return pts.map((a) => [q.p[0] + q.t[0] * a[0] + q.n[0] * a[1], q.p[1] + q.t[1] * a[0] + q.n[1] * a[1]]); };
    /** The eight blocks: each one's outside, and the same with every side moved in. */
    const BLOCKS = []; for (let i = 0; i < 8; i++) {
        if (style === 'blades') { const e = BLADE.gap / 356, on = (a, b, c) => [bladeAt(BLADE.bar, a, BLADE.barLean, c), bladeAt(BLADE.bar, b, BLADE.barLean, c), bladeAt(BLADE.bar, b, BLADE.barLean, BLADE.deep - c), bladeAt(BLADE.bar, a, BLADE.barLean, BLADE.deep - c)], q = on(i / 8 + e, (i + 1) / 8 - e, 0); BLOCKS.push({ out: q, hole: inset(q, 1.5), corners: q }); continue; }
        if (style === 'compass') { const q = strip(MARK[i] + 1.5, MARK[i + 1] - 1.5, -13, -8.4); BLOCKS.push({ out: q, hole: null }); continue; }
        if (style !== 'line') { const a = MARK[i] + BOW.gap / 2, b = MARK[i + 1] - BOW.gap / 2; BLOCKS.push({ out: soft(strip(a, b, BOW.d[0], BOW.d[1]), 3), hole: soft(strip(a + 1.6, b - 1.6, BOW.d[0] + 1.6, BOW.d[1] - 1.6), 2.2) }); continue; }
        // the last one twice as wide: foot left, top left, top right, foot right
        const x = 116 + i * 27.72, w = i < 7 ? 23 : 56.4, q = [[x, 24.6], [x + 24.4, 0.8], [x + 24.4 + w, 0.8], [x + w, 24.6]]; BLOCKS.push({ out: soft(q, 3), hole: soft(inset(q, 1.6), 2.2), corners: q });
    }
    return { style, REV: K.rev, GEAR: K.gear, SIDE: K.side, AT: K.at, NUMBERS: K.numbers, VALUE: K.value, BAY: K.bay, BLOCKS, LINE, LEN, MARK, strip, about, lengthOf, revsOf, bent: style === 'arc' || style === 'compass', shaded: style !== 'line', holo: style === 'blades' || style === 'compass', twin: style === 'blades' };
}
/** Angle has no line its parts hang from: what the others get from shapeOf(), as far as it has it. */
const ANGLED = (() => {
    const BLOCKS = []; for (let i = 0; i < 8; i++) { const x = ANGLE.x + i * (W - 2 * ANGLE.x) / 8 + 1.2, w = (W - 2 * ANGLE.x) / 8 - 2.4, y = ANGLE.foot, q = [[x, y - 6], [x + w, y - 6], [x + w, y], [x, y]]; BLOCKS.push({ out: q, hole: inset(q, 1.4), corners: q }); }
    return { style: 'angle', REV: { w: 400, h: 126, split: 0 }, GEAR: { x: 200, y: 78, cap: 34, small: 23 }, SIDE: { xs: [118, 226], x: 118, w: 104, y: [[136, 152], [136, 152]], cap: [[17, 11], [17, 11]], arrow: [30, 30] }, BLOCKS,
        NUMBERS: [], VALUE: { x: 96, y: 66, cap: 14, other: true }, BAY: BAYS.angle, bent: false, shaded: true, holo: true, twin: false };
})();
/** The left blade between two places on the scale (0..8). */
const plate = (a, b) => [bladeAt(BLADE.top, a / 8, BLADE.lean), bladeAt(BLADE.top, b / 8, BLADE.lean), bladeAt(BLADE.foot, b / 8, BLADE.lean), bladeAt(BLADE.foot, a / 8, BLADE.lean)];
const SHAPES = { line: shapeOf('line'), arc: shapeOf('arc'), blades: shapeOf('blades'), compass: shapeOf('compass'), angle: ANGLED, bar: { style: 'bar', shaded: false, holo: false, BLOCKS: [] }, sport: { style: 'sport', shaded: false, holo: false, BLOCKS: [] }, [Wi.KEY]: { style: Wi.KEY, shaded: false, holo: false, BLOCKS: [] } }, shapeFor = (place) => SHAPES[place.style] || SHAPES.line;

/* ---------------- the picture ---------------- */
/** A one-channel drawing of filled shapes, four by four samples a pixel: add(points), cut(points). */
class Shapes {
    constructor(w, h, k) { this.w = w; this.h = h; this.k = k; this.W = w * 4; this.bits = Buffer.alloc(this.W * h * 4); }
    add(pts, v) {
        const p = pts.map((q) => [q[0] * this.k * 4, q[1] * this.k * 4]), ys = p.map((q) => q[1]), y0 = Math.max(0, Math.floor(Math.min.apply(null, ys))), y1 = Math.min(this.h * 4 - 1, Math.ceil(Math.max.apply(null, ys)));
        for (let y = y0; y <= y1; y++) {
            const c = y + 0.5, X = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; if ((a[1] <= c) !== (b[1] <= c)) X.push(a[0] + (b[0] - a[0]) * (c - a[1]) / (b[1] - a[1])); }
            X.sort((a, b) => a - b); for (let i = 0; i + 1 < X.length; i += 2) { const a = Math.max(0, Math.ceil(X[i] - 0.5)), b = Math.min(this.W - 1, Math.floor(X[i + 1] - 0.5)); if (b >= a) this.bits.fill(v === undefined ? 1 : v, y * this.W + a, y * this.W + b + 1); }
        } return this;
    }
    cut(pts) { return this.add(pts, 0); }
    /** 0..255 a pixel. */
    at(x, y) { let n = 0; for (let j = 0; j < 4; j++) { const o = (y * 4 + j) * this.W + x * 4; n += this.bits[o] + this.bits[o + 1] + this.bits[o + 2] + this.bits[o + 3]; } return Math.round(n * 255 / 16); }
}
const TALL = [6.9, 6.7];      // how deep the marks hang: the odd ones, the numbered ones
let kept = { key: '', data: null }, rosed = { key: 0, data: null };
/** Whether a place is over the tray's line, where the blocks are. */
const overTray = (x, y) => { const q = Math.min(x, W - x); return Math.max(y - TRAY.bend[1], (y - TRAY.bend[1]) * TRAY.d[0] - (q - TRAY.bend[0]) * TRAY.d[1]) < -5.5; };
/** The same for Blades: what fills is the blade itself, cut at every thousand; a bright foot, a fine top edge. */
function blades(k, S, name) {
    const REV = S.REV, w = Math.round(REV.w * k), h = Math.round(REV.h * k), on = () => new Shapes(w, h, k), line = on(), band = on(), rim = on(), full = on(), slim = on(), B = BLADE;
    const both = (s, pts, cut) => { [pts, mirror(pts)].forEach((p) => (cut ? s.cut(p) : s.add(p))); }, edge = (e, a, b) => [bladeAt(e, 0, B.lean, a), bladeAt(e, 1, B.lean, a), bladeAt(e, 1, B.lean, b), bladeAt(e, 0, B.lean, b)];
    both(band, plate(0, 8)); both(band, edge(B.foot, 0, B.lip)); both(line, edge(B.top, -0.2, 1.5));
    both(line, [bladeAt(B.top, 0.989, B.lean), bladeAt(B.top, 1, B.lean), bladeAt(B.foot, 1, B.lean, B.lip), bladeAt(B.foot, 0.989, B.lean, B.lip)]); both(slim, edge(B.foot, B.lip + 2, B.lip + 3.3));
    // cut in: every thousand from edge to edge, the quarters between from the middle down
    const half = [0, 1].map((n) => (B.top[n] + B.foot[n] * 2) / 3); for (let i = 1; i < 32; i++) { const whole = i % 4 === 0, g = (whole ? 0.95 : 0.5) / (B.x[1] - B.x[0]), up = whole ? B.top : half; both(band, [bladeAt(up, i / 32 - g, B.lean, whole ? 1 : 0), bladeAt(up, i / 32 + g, B.lean, whole ? 1 : 0), bladeAt(B.foot, i / 32 + g, B.lean, B.lip + 0.5), bladeAt(B.foot, i / 32 - g, B.lean, B.lip + 0.5)], true); }
    S.BLOCKS.forEach((b) => { both(rim, b.out); both(rim, b.hole, true); both(full, b.out); });
    const out = Buffer.alloc(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; out[o] = line.at(x, y); out[o + 1] = rim.at(x, y); out[o + 2] = slim.at(x, y); out[o + 3] = Math.max(full.at(x, y), band.at(x, y)); }
    kept = { key: name, data: out }; return out;
}
/** Angle: the two bands with their marks cut in, a line round the outside and a slim one inside. */
function angle(k, S, name) {
    const REV = S.REV, w = Math.round(REV.w * k), h = Math.round(REV.h * k), on = () => new Shapes(w, h, k), A = ANGLE, line = on(), band = on(), rim = on(), full = on(), slim = on(), both = (s, pts, cut) => [pts, mirror(pts)].forEach((p) => (cut ? s.cut(p) : s.add(p)));
    const lay = (s, d0, d1) => angleBand(0, 1, d0, d1).forEach((p) => both(s, p)); lay(band, 2.8, A.deep); lay(line, 0, 1.5); lay(slim, A.deep + 2, A.deep + 3.3);
    for (let i = 1; i < 32; i++) { const whole = i % 4 === 0, e = whole ? 0.95 : 0.5, s = i / 32 * A.len, leg = A.legs.filter((q) => s <= q.from + q.l + 0.5)[0], u = clamp(s - leg.from, 0, leg.l), at = (v, d) => [leg.a[0] + leg.t[0] * (u + v) + leg.n[0] * d, leg.a[1] + leg.t[1] * (u + v) + leg.n[1] * d], d0 = whole ? 2 : 10; if (!whole && Math.min(u, leg.l - u) < 10) continue; both(band, [at(-e, d0), at(e, d0), at(e, A.deep + 0.6), at(-e, A.deep + 0.6)], true); }
    S.BLOCKS.forEach((b) => { rim.add(b.out); rim.cut(b.hole); full.add(b.out); });
    const out = Buffer.alloc(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; out[o] = line.at(x, y); out[o + 1] = rim.at(x, y); out[o + 2] = slim.at(x, y); out[o + 3] = Math.max(full.at(x, y), band.at(x, y)); }
    kept = { key: name, data: out }; return out;
}
/** Compass: the letters of all eight points, once round. It begins between NW and N, so that its seam is never in a letter. */
const roseSize = (k) => ({ w: Math.round(360 * TAPE.deg * k), h: Math.round(TAPE.letters * k) });
function rose(k) {
    if (rosed.key === k) return rosed.data;
    const q = roseSize(k), s = new Sheet(q.w, q.h, 0, 0), out = Buffer.alloc(q.w * q.h * 4); TAPE.points.forEach((p, i) => s.text(F.narrow, p, (i * 45 + 22.5) / 360 * q.w, 13 * k, (i % 2 ? 10 : 12) * k, { align: 'center', level: i % 2 ? 0.8 : 1 }));
    for (let i = 0; i < s.data.length; i++) out[i * 4] = out[i * 4 + 3] = s.data[i];
    rosed = { key: k, data: out }; return out;
}
function picture(k, style) {
    const S = SHAPES[style] || SHAPES.line, name = S.style + k, bow = S.bent, REV = S.REV, AT = S.AT, LINE = S.LINE, LEN = S.LEN, strip = S.strip, about = S.about; if (kept.key === name) return kept.data;
    if (S.style === 'angle') return angle(k, S, name);
    const w = Math.round(REV.w * k), h = Math.round(REV.h * k), end = LEN[LEN.length - 1], on = () => new Shapes(w, h, k);
    if (S.twin) return blades(k, S, name);
    // the line, broken by a fine wedge at every numbered mark; a mark under it at each thousand
    const thin = S.holo ? 1.2 : 2.15, line = on().add(strip(1, end - 0.4, -thin, thin)), dash = on().add(bow ? strip(1, end - 4, 3.95, 12.5) : strip(1, end, 2.9, 6.5)), band = on().add(strip(1, end - (S.holo ? 0.4 : 4), S.holo ? 0.8 : 3.95, 12.5));
    for (let i = 0; i <= 8; i++) {
        if (S.holo) { line.add(about(i, [[-0.9, 0], [0.9, 0], [0.9, 12.5], [-0.9, 12.5]])); continue; }
        if (i % 2) line.add(about(i, soft([[-2.1, 0], [2.1, 0], [1.7, TALL[0]], [-1.7, TALL[0]]], 1.3)));
        else {
            line.add(about(i, soft([[-4, -2.15], [4, -2.15], [4, 1.4], [2.4, TALL[1]], [-2.4, TALL[1]], [-4, 1.4]], 0.9)));
            if (i === 0) line.cut(about(i, [[-20, -8], [-0.9, -8], [-0.9, 2.4], [-4.1, 2.4], [-4.1, 12], [-20, 12]]));
            line.cut(about(i, [[-1.55, -3], [1.4, -3], [0.5, 3], [-0.6, 3]]));
        }
        const g = i % 2 ? 3.7 : 5.6; [dash, band].forEach((s) => s.cut(about(i, [[-g, 0], [g, 0], [g - 1.5, 8.4], [1.5 - g, 8.4]])));
    }
    const rim = on(), full = on(); S.BLOCKS.forEach((b) => { rim.add(b.out); if (b.hole) rim.cut(b.hole); full.add(b.out); });
    const words = new Sheet(w, h, 0, 0); S.NUMBERS.forEach((n) => words.text(S.holo ? F.narrow : F.wide, String(n[0]), n[1] * k, n[2] * k, 13 * k, { align: 'center' }));
    const out = Buffer.alloc(w * h * 4), split = REV.split * k, last = LINE.length - 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4, px = (x + 0.5) / k, py = (y + 0.5) / k, up = S.style === 'arc' ? Math.sqrt(Math.pow(px - BOW.c[0], 2) + Math.pow(py - BOW.c[1], 2)) > BOW.r + 5.5 : bow ? overTray(px, py) : y + 0.5 < split; let b;
        if (bow) b = 0;      // the shader works it out
        else if (up) b = (clamp(Math.floor((px - 116 - (24.6 - py) * 24.4 / 23.8 + 2.4) / 27.72), 0, 7) + 0.5) / 8;
        else if (px > 140) b = S.revsOf(S.lengthOf(3) + (px - AT[3])) / 8;
        else { let best = 1e9, s = 0; for (let i = 0; i < last && LINE[i][0] < 170; i++) { const a = LINE[i], c = LINE[i + 1], ex = c[0] - a[0], ey = c[1] - a[1], t = clamp(((px - a[0]) * ex + (py - a[1]) * ey) / (ex * ex + ey * ey), 0, 1), dx = px - a[0] - ex * t, dy = py - a[1] - ey * t, d = dx * dx + dy * dy; if (d < best) { best = d; s = LEN[i] + (LEN[i + 1] - LEN[i]) * t; } } b = S.revsOf(s) / 8; }
        out[o] = Math.max(line.at(x, y), words.data[y * w + x]); out[o + 1] = up ? rim.at(x, y) : dash.at(x, y); out[o + 2] = Math.round(clamp(b, 0, 1) * 255); out[o + 3] = up ? full.at(x, y) : band.at(x, y);
    }
    kept = { key: name, data: out }; return out;
}

/* ---------------- the shaders ---------------- */
const TONES = { line: { yellow: rgb('#ffd21f'), pale: rgb('#ffe88a'), red: rgb('#ff3b30') }, arc: { yellow: rgb('#f0b428'), pale: rgb('#d8a32c'), red: rgb('#df3a40') }, glass: { yellow: rgb('#ffb400'), pale: rgb('#ffb400'), red: rgb('#ff2a1a') } };
/** The Arc's band, while the line is white: ice blue as far as the revs go, slate beyond. In another colour the band has that one. */
const ICE = '#a9c9d8', SLATE = '#566a78';
/** What White means in each style: line (letters, gear), rail (the revs' line), band (as far as the revs go), rest (beyond), marks (what stands beside). After photos of BMW's own. */
const SHADES = { arc: { line: '#ffffff', rail: '#ffffff', band: ICE, rest: SLATE, marks: ICE },
    blades: { line: '#ffffff', rail: '#ffffff', band: '#3cc0ff', rest: '#1d3a4c', marks: '#a4e2ff' },
    compass: { line: '#fdf3dc', rail: '#ffa585', band: '#ff8f62', rest: '#54301f', marks: '#8fd6cc' },
    angle: { line: '#ffffff', rail: '#ffffff', band: '#ffae42', rest: '#2b3842', marks: '#ffd9a0', power: '#3a9dff', charge: '#35e0cf' }, bar: Br.HUES, sport: Br.SPORT_HUES, [Wi.KEY]: Wi.HUES };
const END = 'gl_FragColor = vec4(c, a * u_alive);';
function shaders(k, style) {
    const REV = (SHAPES[style] || SHAPES.line).REV, bow = !!SHAPES[style] && style !== 'line', B = BLADE, T = TRAY, len = B.x[1] - B.x[0], holo = bow && style !== 'arc', Y = TONES[holo ? 'glass' : bow ? 'arc' : 'line'], YELLOW = Y.yellow, PALE = Y.pale, RED = Y.red, A = ANGLE, angled = style === 'angle', rich = angled || style === 'blades', BAY = rich ? SHAPES[style].BAY : null, n2 = (v) => `vec2(${f(v[0])}, ${f(v[1])})`;
    return {
        rev: HEAD + `
uniform sampler2D u_pic;
uniform float u_revs;    // 0..1 of the scale; under 0: none
uniform vec2 u_zone;     // where it turns yellow, where red
uniform float u_lit;     // how many blocks are lit
uniform vec3 u_look;     // the line, the blocks' outlines, the lit blocks: how strong
uniform vec3 u_line;
${bow ? 'uniform vec3 u_band;     // the band as far as the revs go\nuniform vec3 u_rest;     // and beyond\n' : ''}${angled ? 'uniform vec2 u_power;    // the electric power, 0..1, under 0: none; 1: it charges\nuniform vec3 u_cool;     // its colour\nuniform vec2 u_left;     // the battery, 0..1, and 1: the left gauge shows it\nuniform vec3 u_full;     // its colour\n' : ''}${rich ? 'uniform float u_bay;     // the gear\'s frame: 0 none, 1 there, 2 yellow, 3 whole and red\n' : ''}${angled ? `vec2 leg(vec2 q, vec2 a, vec2 t, vec2 n, float l, float from, vec2 best) { vec2 e = q - a; float d = dot(e, n); return d < best.y ? vec2(from + clamp(dot(e, t), 0.0, l), d) : best; }
` : ''}void main() {
    vec4 t = texture2D(u_pic, v_uv);
    vec3 c = u_line; float a;${holo ? ' float deep;' : ''}${rich ? ' float slim = t.b;' : ''}
${angled ? `    vec2 q = v_uv * vec2(${f(REV.w)}, ${f(REV.h)}); bool right = q.x > ${f(W / 2)}, up = q.y < ${f(A.foot + 1.5)} && abs(q.x - ${f(W / 2)}) < ${f(W / 2 - A.x + 1)}, charge = !right && u_left.y > 0.5;
    if (up) t.b = (floor(clamp((q.x - ${f(A.x)}) / ${f((W - 2 * A.x) / 8)}, 0.0, 7.0)) + 0.5) / 8.0;
    else { q.x = ${f(W / 2)} - abs(q.x - ${f(W / 2)}); vec2 m = vec2(0.0, 1000.0);
${A.legs.map((g) => `        m = leg(q, ${n2(g.a)}, ${n2(g.t)}, ${n2(g.n)}, ${f(g.l)}, ${f(g.from)}, m);`).join('\n')}
        t.b = m.x / ${f(A.len)}; deep = m.y > ${f(A.deep + 0.5)} ? 0.0 : m.y > ${f(A.deep - A.edge)} ? 0.5 : m.y > 5.2 ? 1.0 : 1.3; }`
        : style === 'blades' ? `    vec2 q = v_uv * vec2(${f(REV.w)}, ${f(REV.h)}); q.x = ${f(W / 2)} - abs(q.x - ${f(W / 2)});
    float bar = ${f(B.bar[0])} + (q.x - ${f(B.x[0])}) * ${f((B.bar[1] - B.bar[0]) / len)};
    bool up = q.y > bar - 5.0;
    float foot = ${f(B.foot[0])} + (q.x - ${f(B.x[0])}) * ${f((B.foot[1] - B.foot[0]) / len)};
    deep = q.y > foot + ${f(B.lip + 0.8)} ? 0.0 : q.y > foot + 1.8 ? 1.0 : q.y > foot ? 1.3 : 0.5;
    t.b = clamp((q.x - (up ? (q.y - ${f(B.barMid)}) * ${f(B.barLean)} : (q.y - ${f(B.mid)}) * ${f(B.lean)}) - ${f(B.x[0])}) / ${f(len)}, 0.0, 1.0); if (up) t.b = (min(floor(t.b * 8.0), 7.0) + 0.5) / 8.0;`
        : style === 'compass' ? `    vec2 q = v_uv * vec2(${f(REV.w)}, ${f(REV.h)}); float side = q.x < ${f(W / 2)} ? -1.0 : 1.0;
    q.x = ${f(W / 2)} - abs(q.x - ${f(W / 2)}); vec2 e = q - vec2(${f(T.bend[0])}, ${f(T.bend[1])});
    float under = max(e.y, e.y * ${f(T.d[0])} - e.x * ${f(T.d[1])}); bool up = under < -4.5; deep = under > 13.2 ? 0.0 : under > 5.5 ? 0.5 : 1.0;
    float way = dot(e, vec2(${f(T.d[0])}, ${f(T.d[1])})), far = ${f(W / 2 - T.bend[0])} + (e.x + way > 0.0 ? -max(e.x, 0.0) : max(-way, 0.0));
    t.b = clamp(0.5 + side * far / ${f(2 * T.half)}, 0.0, 1.0); if (up) t.b = (min(floor(t.b * 8.0), 7.0) + 0.5) / 8.0;`
        : bow ? `    vec2 q = v_uv * vec2(${f(REV.w)}, ${f(REV.h)}) - vec2(${f(BOW.c[0])}, ${f(BOW.c[1])});
    bool up = dot(q, q) > ${f((BOW.r + 5.5) * (BOW.r + 5.5))};
    t.b = clamp(atan(q.x, -q.y) / ${f(2 * BOW.half)} + 0.5, 0.0, 1.0); if (up) t.b = (min(floor(t.b * 8.0), 7.0) + 0.5) / 8.0;`
        : `    bool up = v_uv.y * ${f(REV.h)} < ${f(REV.split)};`}
${holo ? `    if (up) {      // a block: whole when it is lit, a dim one of its own colour until then
        float on = step(t.b * 8.0, u_lit) * u_look.z; c = t.b > 0.75 ? ${RED} : ${YELLOW}; c *= mix(${rich ? '0.55' : '0.30'}, 1.0, on); a = ${rich ? 'max(t.a * on, t.g * u_look.y)' : 't.a * max(on, u_look.y)'};
    } else {       // the band: whole up to the revs, dim and whole beyond; its far part a shade darker, with a hard edge between, as cut glass has
        float at = u_revs, lit, red = step(u_zone.y, t.b), yel = ${angled ? '0.0' : 'step(u_zone.x, t.b)'}; vec3 full = u_band, rest = u_rest;
${angled ? `        if (right) { at = u_power.x; red = 0.0; full = u_power.y > 0.5 ? vec3(0.16, 0.90, 0.50) : u_cool; }
        if (charge) { at = u_left.x; red = 0.0; full = u_full; }
` : ''}        lit = at < 0.002 ? 0.0 : clamp((at - t.b) * 300.0 + 0.5, 0.0, 1.0);
        vec3 z = red > 0.5 ? ${RED} : ${YELLOW}; if (red + yel > 0.5) { full = z; ${angled ? '' : 'rest = z * (red > 0.5 ? 0.45 : 0.40); '}}
${rich ? `        if (at >= u_zone.x${angled ? ' && !right && !charge' : ''}) full = ${angled ? 'vec3(1.0, 0.36, 0.0)' : YELLOW};      // nearly there
` : ''}        if (at >= u_zone.y${angled ? ' && !right && !charge' : ''}) full = ${RED};      // at the redline all of it is red
${rich ? `        full *= mix(0.62, 1.0, clamp(t.b / max(at, 0.02), 0.0, 1.0));      // the light grows towards the needle
        c = mix(rest, full, lit) * (deep > 0.75 ? 1.0 : 0.74); if (deep > 1.1) c = mix(c, vec3(1.0), 0.45 * lit); a = t.a;` : `        c = mix(rest, full, lit) * (deep > 0.75 ? 1.0 : 0.66); a = t.a;`}
        float tip = at <= 0.004 ? 0.0 : clamp(2.2 - abs(at - t.b) * ${f(angled ? A.len * k : 2 * len * k / (style === 'blades' ? 2 : 1))}, 0.0, 1.0); c = mix(c, vec3(1.0), tip);      // where they are: a white edge
        c = deep <= 0.0 ? vec3(1.0, 0.99, 0.96) : mix(c, red > 0.5 ? z : u_line, t.r); a = max(a, t.r);
${rich ? '        if (slim > a) { a = slim; c = vec3(0.42, 0.50, 0.57); }\n' : ''}        a *= u_look.x;
    }
${rich ? `    vec2 o = abs(v_uv * vec2(${f(REV.w)}, ${f(REV.h)}) - vec2(${f(BAY.c[0])}, ${f(BAY.c[1])})); float out_ = max(max(o.x - ${f(BAY.w)}, o.y - ${f(BAY.h)}), (o.x + o.y - ${f(BAY.w + BAY.h - BAY.cut)}) * 0.7071);
    if (out_ < 2.0 && u_bay > 0.5) {
        float cut = clamp(0.5 - out_ * ${f(k)}, 0.0, 1.0), open = max(step(${f(BAY.w * 0.62)}, o.x) * step(${f(BAY.h * 0.34)}, o.y), step(2.5, u_bay)), edge = clamp((0.85 - abs(out_ + 0.85)) * ${f(k)} + 0.5, 0.0, 1.0) * open;
        if (u_bay > 2.5) { a = cut; c = mix(${RED}, vec3(1.0, 0.72, 0.68), edge); } else { a = edge; c = u_bay > 1.5 ? ${YELLOW} : vec3(0.62, 0.71, 0.78); }
    }` : ''}` : `    if (up) {
        float on = step(t.b * 8.0, u_lit) * u_look.z;
        c = t.b > 0.75 ? ${RED} : mix(${PALE}, ${YELLOW}, on);
        a = max(t.g * u_look.y * 0.9, t.a * on);
    } else {
        float past = clamp((u_revs - t.b) * 300.0 + 0.5, 0.0, 1.0), red = step(u_zone.y, t.b), yel = step(u_zone.x, t.b);
        vec3 z = red > 0.5 ? ${RED} : ${YELLOW};
        float dash = t.g * yel * (1.0 - past) * step(0.006, abs(t.b - u_zone.y)), fill = t.a * past, tip = clamp(1.0 - (u_revs - t.b) * 22.0, 0.0, 1.0);
        a = max(dash, fill * (yel > 0.5 ? 0.95 : 0.62 + 0.26 * tip));
${bow ? `        a = t.a * (yel > 0.5 ? 0.86 + 0.12 * past : 0.60 + 0.38 * past); c = yel > 0.5 ? z : mix(u_rest, u_band, past);
        c = mix(c, u_line, t.r);
` : `        c = yel > 0.5 && a > t.r ? z : u_line;
`}        a = max(a, t.r) * u_look.x;
    }`}
    if (a < 0.004) discard;
    ${END}
}`,
        tape: HEAD + `
uniform sampler2D u_pic;
uniform float u_head;    // degrees, north 0, east 90; under 0: none
uniform float u_glide;   // the same, played by the renderer on every picture; 0 and under: it plays nothing
uniform vec3 u_line;
uniform vec3 u_band;
float mark(float deg, float each, float px, float half_w) { return clamp(half_w + 0.5 - abs(fract(deg / each + 0.5) - 0.5) * each * px, 0.0, 1.0); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, q = p - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0.0, 1.0)); }
void main() {
    vec2 p = v_uv * vec2(${f(TAPE.w)}, ${f(TAPE.h)}); p.x -= ${f(TAPE.w / 2)};
    vec3 c = u_line; float a = 0.0, on = step(0.0, u_head), head = u_glide > 0.0 ? u_glide : u_head;
    float word = texture2D(u_pic, vec2(fract((head + p.x / ${f(TAPE.deg)} + 22.5) / 360.0), p.y / ${f(TAPE.letters)})).r * step(p.y, ${f(TAPE.letters)});
    // the marks spread towards the driver
    float wide = ${f(TAPE.deg)} * (1.0 + max(p.y - 18.0, 0.0) * 0.034), deg = head + p.x / wide, px = wide * ${f(k)}, from = step(18.0, p.y);
    float marks = max(mark(deg, 45.0, px, 1.7) * step(p.y, 32.0), max(mark(deg, 15.0, px, 1.2) * step(p.y, 27.0) * 0.85, mark(deg, 5.0, px, 0.9) * step(p.y, 23.0) * 0.7)) * from * clamp(0.30 + (p.y - 18.0) * 0.07, 0.0, 1.0);
    float rail = clamp(1.3 - abs(p.y - 35.0 + p.x * p.x * 0.00045) * ${f(k)}, 0.0, 1.0) * smoothstep(34.0, 84.0, abs(p.x)) * 0.75; marks = max(marks, rail);
    a = max(word, marks) * on * (1.0 - smoothstep(88.0, 130.0, abs(p.x)));
    if (marks > word) c = mix(u_band, u_line, 0.35);
    // the car: an arrow that stands still, folded along its middle, one side in the light
    float left = step(p.x, 0.0); p.x = abs(p.x); float outer = dot(p - vec2(0.0, 31.0), vec2(-0.7593, 0.6508)), inner = dot(p - vec2(0.0, 41.5), vec2(0.4472, -0.8944)), body = min(outer, inner);
    float car = clamp(body * ${f(k)} + 0.5, 0.0, 1.0), lit = mix(0.62, 1.0, left) + 0.25 * clamp(1.0 - abs(outer) * 0.6, 0.0, 1.0);
    if (car > 0.0) { a = max(a * (1.0 - car), car * min(lit, 1.0)); c = mix(u_band, u_line, left); }
    if (a < 0.004) discard;
    ${END}
}`,
        arrow: HEAD + ARROW + `
uniform vec2 u_dir;
uniform vec3 u_line;
void main() {
    vec2 q = (v_uv - 0.5) * 28.0;
    float a = cov(arrow(q, u_dir) * u_rect.z / 28.0);
    if (a < 0.004) discard;
    vec3 c = u_line;
    ${END}
}` };
}

/* ---------------- the layers ---------------- */
/** Where the first and the second place at the right begin. */
const sideX = (SIDE, i) => (SIDE.xs ? SIDE.xs[i] : SIDE.x);
const themes = {};
/** iD8 Road and iD8 Sport: of the first nothing is drawn beforehand, of the second its figures. */
function makeBar(place) {
    const sport = place.style === 'sport', top = sport ? Br.SPORT.top : Br.BAR.line[0], TEXTS = [], B = sport ? Br.SPORT.side : Br.SIDE, E = sport ? Br.SPORT.gear : Br.GEAR, at = (x, y, w, h) => Br.rect(place, x, y, w, h);
    const text = (name, face, cap, base, x, w, align, max) => { const b = F.textBox(F[face], cap, base), r = at(align === 'right' ? x - w : x, Math.round(b.top), w, Math.ceil(b.size)); TEXTS.push({ name, face, align, max, spacing: 0, psize: b.size, cap, room: w, rect: r }); };
    text('gear', 'wide', E.cap, E.base, E.letter, 130, 'left', 3); text('gearNo', 'wide', E.cap, E.base, E.number, 110, 'right', 2);
    ['a', 'b'].forEach((s, i) => ['', 'arrow'].forEach((how) => { const o = how ? B.arrow + 12 : 0; text(s + 'Big' + how, 'narrow', B.big[1], B.big[0], B.x[i] + o, B.w - o, 'left', 16); text(s + 'Low' + how, 'narrow', B.low[1], B.low[0], B.x[i] + o, B.w - o, 'left', 40); }));
    const EFFECTS = [Object.assign({ name: 'rev', shader: 'rev', rect: at(Br.BAR.x, top, Br.BAR.w, Br.BAR.y[1] - top), z: 10 }, sport ? { pictures: { u_pic: 'pic' } } : {})].concat(['aWay', 'bWay'].map((name, i) => ({ name, shader: 'arrow', rect: at(B.x[i], B.low[0] - B.arrow + 2, B.arrow, B.arrow), z: 12 })), place.map ? { name: 'veil', shader: 'veil', rect: at(Br.WINDOW.x, Br.WINDOW.y, Br.WINDOW.w, Br.WINDOW.h), z: 8 } : []);
    return { EFFECTS, TEXTS, FACES: { wide: F.wide, narrow: F.narrow }, PICTURES: sport ? { pic: { w: Br.BAR.w, h: Br.SPORT.words.h, exact: true } } : {}, art: {}, sheetSize: () => ({ w: 0, h: 0 }), paintKey: () => place.style, paintSteps: () => (sport ? [Br.figures] : []), painted: () => (sport ? { pic: Br.figures() } : {}), mapSlot: place.map ? Br.mapSlot(place) : null,
        shaders: () => Object.assign({ rev: sport ? Br.SHADERS.sport() : Br.SHADERS.rev(), arrow: shaders(1, 'line').arrow }, place.map ? { veil: Br.SHADERS.veil() } : {}) };
}
/** iD8 Wing HUD. The wings' fill is the one layer that runs; the frame round it is a picture, drawn when the style is chosen. */
function makeWing(place) {
    const B = Wi.BOX, R = Wi.WING.rect, E = Wi.GEAR, Q = Wi.SIDE, TEXTS = [], at = (x, y, w, h) => Br.rect(place, x, y, w, h);
    const text = (name, cap, base, x, w, align, max) => { const b = F.textBox(F.narrow, cap, base); TEXTS.push({ name, face: 'narrow', align, max, spacing: 0, psize: b.size, cap, room: w, rect: at(align === 'right' ? x - w : align === 'center' ? x - w / 2 : x, Math.round(b.top), w, Math.ceil(b.size)) }); };
    text('speed', Wi.SPEED.cap, Wi.SPEED.base, B.cx, 96, 'center', 3); text('unit', Wi.SPEED.unit, Wi.SPEED.base, B.cx + 24, 60, 'left', 4); text('title', Wi.TITLE.cap, Wi.TITLE.base, B.cx, 300, 'center', 20); text('none', 20, 250, B.cx, 30, 'center', 1);
    text('gear', E.cap, E.base, E.letter, 80, 'left', 3); text('gearNo', E.cap, E.base, E.number, 50, 'right', 2);
    ['a', 'b'].forEach((s, i) => ['', 'arrow'].forEach((how) => { const o = how ? Q.arrow + 10 : 0; text(s + 'Big' + how, Q.big[1], Q.big[0], Q.x[i] + o, Q.w - o, 'left', 16); text(s + 'Low' + how, Q.low[1], Q.low[0], Q.x[i] + o, Q.w - o, 'left', 40); }));
    const EFFECTS = [{ name: 'frame', shader: 'frame', rect: at(B.x, B.y, B.w, B.h), z: 9, pictures: { u_pic: 'pic' } }, { name: 'rev', shader: 'rev', rect: at(R[0], R[1], R[2], R[3]), z: 10 }].concat(['aWay', 'bWay'].map((name, i) => ({ name, shader: 'arrow', rect: at(Q.x[i], Q.low[0] - Q.arrow + 2, Q.arrow, Q.arrow), z: 12 })));
    return { EFFECTS, TEXTS, FACES: { narrow: F.narrow }, PICTURES: { pic: { w: Wi.HALF, h: B.h, exact: true } }, art: {}, sheetSize: () => ({ w: 0, h: 0 }), paintKey: () => place.style, paintSteps: () => Wi.steps(), painted: () => ({ pic: Wi.frame() }), mapSlot: null, shaders: () => ({ frame: Wi.SHADERS.frame(), rev: Wi.SHADERS.rev(), arrow: shaders(1, 'line').arrow }) };
}
function make(place) {
    const key = placeKey(place); if (themes[key]) return themes[key];
    if (stripped(place.style)) { themes[key] = Object.assign({ id: 'hud ' + key, target: SCENE.target, place }, place.style === Wi.KEY ? makeWing(place) : makeBar(place)); const all = Object.keys(themes); if (all.length > 3) delete themes[all[0]]; return themes[key]; }
    const S = shapeFor(place), REV = S.REV, GEAR = S.GEAR, SIDE = S.SIDE, k = place.k, X = (x) => Math.round(place.x + x * k), Y = (y) => Math.round(place.y + y * k), TEXTS = [];
    const text = (name, face, cap, base, x, w, align, max) => { const b = F.textBox(F[face], cap * k, place.y + base * k), ww = Math.round(w * k), x0 = align === 'right' ? X(x) - ww : align === 'center' ? X(x) - Math.round(ww / 2) : X(x); TEXTS.push({ name, face, align, max, spacing: 0, psize: b.size, cap: cap * k, room: ww, rect: { x: x0, y: Math.round(b.top), w: ww, h: Math.ceil(b.size) } }); };
    text('gear', S.holo ? 'narrow' : 'wide', GEAR.cap, GEAR.y, GEAR.x, 96, 'center', 3); text('gearNo', 'wide', GEAR.small, GEAR.y, GEAR.x - (S.VALUE ? 33 : S.shaded ? 36 : 23), 60, 'right', 2);
    ['a', 'b'].forEach((s, i) => ['', 'arrow'].forEach((how) => { const x = sideX(SIDE, i) + (how ? SIDE.arrow[i] + 8 : 0), w = SIDE.w - (how ? SIDE.arrow[i] + 8 : 0); text(s + 'Big' + how, 'narrow', SIDE.cap[i][0], SIDE.y[i][0], x, w, 'left', 16); text(s + 'Low' + how, 'narrow', SIDE.cap[i][1], SIDE.y[i][1], x, w, 'left', 40); }));
    const compass = S.style === 'compass', roseAt = roseSize(k); if (compass) text('head', 'narrow', 18, 16, W / 2, 60, 'center', 2);
    if (S.VALUE) { text('revNo', 'narrow', S.VALUE.cap, S.VALUE.y, S.VALUE.x, S.VALUE.other ? 56 : 27, 'center', 5); if (S.VALUE.other) text('powNo', 'narrow', S.VALUE.cap, S.VALUE.y, W - S.VALUE.x, 74, 'center', 6); }
    const rev = { x: place.x, y: place.y, w: Math.round(REV.w * k), h: Math.round(REV.h * k) }, arrow = (i) => ({ x: X(sideX(SIDE, i)), y: Y(SIDE.y[i][1] - SIDE.arrow[i] + 1), w: Math.round(SIDE.arrow[i] * k), h: Math.round(SIDE.arrow[i] * k) });
    const EFFECTS = [{ name: 'rev', shader: 'rev', rect: rev, z: 10, pictures: { u_pic: 'pic' } }, { name: 'aWay', shader: 'arrow', rect: arrow(0), z: 12 }, { name: 'bWay', shader: 'arrow', rect: arrow(1), z: 12 }];
    if (compass) EFFECTS.push({ name: 'tape', shader: 'tape', rect: { x: X(TAPE.x), y: place.y, w: Math.round(TAPE.w * k), h: Math.round(TAPE.h * k) }, z: 11, pictures: { u_pic: 'rose' } });
    const t = { id: 'hud ' + key, target: SCENE.target, place, EFFECTS, TEXTS, FACES: { wide: F.wide, narrow: F.narrow }, PICTURES: Object.assign({ pic: { w: rev.w, h: rev.h, exact: true } }, compass ? { rose: { w: roseAt.w, h: roseAt.h, exact: true } } : {}), art: {}, sheetSize: () => ({ w: 0, h: 0 }),
        paintKey: () => S.style + k, paintSteps: () => [() => picture(k, S.style)].concat(compass ? [() => rose(k)] : []), painted: () => Object.assign({ pic: picture(k, S.style) }, compass ? { rose: rose(k) } : {}),
        shaders: () => { const Q = shaders(k, S.style); if (!compass) delete Q.tape; return Q; } };
    themes[key] = t; const all = Object.keys(themes); if (all.length > 3) delete themes[all[0]];
    return t;
}

/* ---------------- what it shows ---------------- */
const AMBER = '#ffb02e', HOT = '#ff4a3c', PLAIN = '#ffffff', tone = (l, c) => (l === 2 ? HOT : l === 1 ? AMBER : c), DASH = Ax.show(null, '');
const NAME = { battery: 'Battery', power: 'Electric power', oil: 'Oil', coolant: 'Coolant', boost: 'Boost', fuel: 'Fuel' };
/** One place at the right: { big, low, level, dir } or null when it has nothing to say. */
function side(id, s) {
    if (id === 'turn') { const n = s.turn; if (!n || (!n.dist && !n.road)) return null; const way = Ax.arrowOf(n.icon), a = way === null ? null : way * Math.PI / 180; return { big: String(n.dist || ''), low: String(n.road || ''), level: 0, dir: a === null ? null : [r4(Math.cos(a)), r4(Math.sin(a))] }; }
    if (id === 'range') return { big: Ax.show(s.fuelRangeMi, ' mi'), low: 'Range', level: 0 };
    if (id === 'tires') { const w = lowest(s); return w ? { big: Ax.show(w.psi, ' psi'), low: 'Lowest tire: ' + w.name, level: w.level } : { big: DASH, low: 'Tires', level: 0 }; }
    if (!NAME[id]) return null; const g = Bs.gauge(id, s); return { big: g.text + (g.text === DASH || g.text.indexOf(g.unit.trim()) > 0 ? '' : g.unit), low: NAME[id], level: g.level };
}
const WHERE = ['front left', 'front right', 'rear left', 'rear right'];
/** The tire that needs air most. */
function lowest(s) { let best = null; Vs.wheels(s).forEach((w, i) => { if (w && num(w.psi)) { const level = Ax.tireLevel(w); if (!best || level > best.level || (level === best.level && w.psi < best.psi)) best = { psi: w.psi, level, name: WHERE[i] }; } }); return best; }
/** Something that is wrong now, or null. */
function warning(s) {
    const w = lowest(s), hot = ['oil', 'coolant'].map((id) => [id, Bs.gauge(id, s)]).filter((q) => q[1].level > 0).sort((a, b) => b[1].level - a[1].level)[0];
    if (hot && (hot[1].level === 2 || !w || w.level < 2)) return Object.assign(side(hot[0], s), { low: NAME[hot[0]] + ' hot' });
    return w && w.level > 0 ? { big: Ax.show(w.psi, ' psi'), low: 'Tire low: ' + w.name, level: w.level } : null;
}
/** How many of the eight blocks are lit: the first 2,000 rpm before the redline, the last one at it. */
function litOf(rpm, red) { if (!num(rpm)) return 0; let n = 0; for (let i = 0; i < 8; i++) if (rpm >= red - 2000 + 2000 * i / 7) n++; return n; }

/** A heading in steps of a tenth of a degree (a third of a pixel), 0 to 359.9, or null. */
const headingOf = (h) => (num(h) ? Math.round(((h % 360) + 360) % 360 * 10) / 10 % 360 : null);

/** The engine stands: no revs to speak of (none known is not that). */
const engineOff = (rpm) => num(rpm) && rpm < 300;
/** What Angle's left gauge shows instead of the revs then: the battery's charge, where the car has one. */
const leftOf = (cfg, rpm, soc) => (cfg.revs && engineOff(rpm) && num(soc) ? [r4(clamp(soc, 0, 100) / 100), 1] : [-1, 0]);
/** The gear's frame: 0 none, 1 there, 2 nearly at the redline, 3 at it (it flashes with the blocks). */
const bayOf = (shown, rpm, z, flash) => (!shown ? 0 : !num(rpm) || rpm < z[0] * MAX ? 1 : rpm < z[1] * MAX || flash ? 2 : 3);
/** The electric power for Angle's right gauge: how far, and whether it charges. */
const powerOf = (cfg, p) => [cfg.revs && num(p) ? r4(Math.min(1, Math.abs(p) / 100)) : -1, num(p) && p < 0 ? 1 : 0];

function build(input) {
    const get = input.get, cfg = input.cfg || configOf(get), theme = input.theme || make(placeOf(get)), s = Bt.bounded(input.signals), z = Rl.of(get), rpm = num(input.rpm) ? clamp(Math.round(input.rpm / 10) * 10, 0, MAX) : null, shades = cfg.color === 'white' ? SHADES[shapeFor(theme.place).style] : null, line = vec(shades ? shades.line : COLORS[cfg.color][1]);
    const X = {}, hide = [], lit = litOf(rpm, z.red), spec = {}; theme.TEXTS.forEach((t) => { X[t.name] = { text: '', color: [1, 1, 1, 1] }; spec[t.name] = t; });
    const put = (name, str, color) => { const t = spec[name], face = theme.FACES[t.face]; let q = F.covers(face, str) ? str : F.fit(face, str); if (F.width(face, q, t.cap, 0) > t.room) { const cs = Array.from(q); while (cs.length && F.width(face, cs.join('') + '…', t.cap, 0) > t.room) cs.pop(); q = cs.join('').trim() + '…'; } X[name] = { text: q.slice(0, t.max), color: (Array.isArray(color) ? color : vec(color)).concat(1) }; };
    const U = { rev: { u_revs: [cfg.revs && rpm !== null ? r4(rpm / MAX) : -1], u_zone: [r4(z.warn / MAX), r4(z.red / MAX)], u_lit: [lit], u_line: line, u_look: [cfg.revs ? 1 : 0, cfg.lights === 'always' || (cfg.lights === 'climb' && lit > 0) ? 1 : 0, cfg.lights === 'off' || input.flash ? 0 : 1] }, aWay: { u_line: line, u_dir: [1, 0] }, bWay: { u_line: line, u_dir: [1, 0] } };
    // the shades of Arc, Blades and Compass
    const shape = shapeFor(theme.place), bow = shape.shaded, soft_ = shades ? vec(shades.marks) : line; if (bow) { if (shades) U.rev.u_line = vec(shades.rail); U.rev.u_band = shades ? vec(shades.band) : line; U.rev.u_rest = shades ? vec(shades.rest) : line.map((v) => r4(v * 0.38)); }
    if (shape.style === 'compass') { const h = headingOf(input.heading); U.tape = { u_head: [h === null ? -1 : h], u_glide: [-1], u_line: line, u_band: soft_ }; if (h === null) put('head', DASH, soft_); }
    if (shape.style === 'angle') {
        const p = num(s.ePowerPct) ? clamp(Math.round(s.ePowerPct), -100, 100) : null, cool = shades ? vec(shades.power) : line; U.rev.u_cool = cool; U.rev.u_power = powerOf(cfg, p);
        const left = leftOf(cfg, rpm, s.battSocPct); U.rev.u_full = shades ? vec(shades.charge) : line; U.rev.u_left = left; if (left[1]) U.rev.u_look[1] = 0;
        if (cfg.revs) { put('revNo', rpm === null ? DASH : left[1] ? Math.round(left[0] * 100) + '%' : engineOff(rpm) ? 'Off' : (Math.round(rpm / 100) / 10).toFixed(1), line); put('powNo', p === null ? DASH : 'eDrive', line); }
    }
    if (shape.style === 'blades' && cfg.revs) put('revNo', rpm === null ? DASH : engineOff(rpm) ? 'Off' : (Math.round(rpm / 100) / 10).toFixed(1), line);
    if (shape.BAY) U.rev.u_bay = [bayOf(cfg.gear !== 'off' && !!s.gear, rpm, U.rev.u_zone, input.flash)];
    const bar = stripped(shape.style), map = bar && !!input.mapLive; if (bar) { U.rev.u_line = shades ? vec(shades.rail) : line.map((v) => r4(v * 0.7)); U.rev.u_band = shades ? vec(shades.band) : line; if (theme.place.map) U.veil = { u_map: [map ? 1 : 0] }; }
    if (!bar && !cfg.revs && cfg.lights === 'off' && !(shape.BAY && U.rev.u_bay[0])) hide.push('rev');
    if (shape.style === Wi.KEY) {
        const unit = get('merSpeedUnit') === 'metric' ? 1.609344 : 1, v = num(s.speedMph) ? String(Math.round(s.speedMph * unit)) : DASH, quiet = line.map((q) => r4(q * 0.45)), T = spec.speed, c = (T.rect.x + T.rect.w / 2);
        put('speed', v, v === DASH ? quiet : line); put('unit', unit === 1 ? 'mph' : 'km/h', line.map((q) => r4(q * 0.85))); X.unit.x = Math.round(c + F.width(F.narrow, v, T.cap, 0) / 2 + Wi.SPEED.gap);
        const name = Wi.titleOf(input.mode, DASH); put('title', name, name === DASH ? quiet : shades ? vec(shades.marks) : line);
        const q = Wi.fillOf(cfg.wing, rpm, s.ePowerPct, z.red / MAX, MAX); wingInto(U.rev, cfg, q, z.red, shades, line); if (cfg.revs && q[0] < 0) put('none', DASH, quiet); if (!cfg.revs) hide.push('rev');
        U.frame = { u_tint: shades ? [0, 0, 0, 0] : line.concat(1), u_wing: [cfg.revs ? 1 : 0] };
    }
    // the gear as on the cluster: the number small, before the letter (the three styles for glass: after it, as large); in manual the number alone
    const gear = s.gear || DASH, manual = /^M\d+$/.test(gear), split = /^[A-Z]\d+$/.test(gear) && !manual;
    if (cfg.gear !== 'off' && gear !== DASH) { const one = shape.holo && cfg.gear === 'small'; put('gear', manual ? gear.slice(1) : split && !one ? gear.charAt(0) : gear, line); if (!one && split && cfg.gear === 'small') put('gearNo', gear.slice(1), line.map((v) => r4(v * (bar ? 0.55 : 0.9)))); }
    // the right side: what was chosen, or first of all what is wrong
    const bad = cfg.warn ? warning(s) : null, Q = map ? [null, null] : [side(cfg.a, s), side(cfg.b, s)]; if (bad) { if (Q[0] && cfg.a === 'turn' && cfg.b !== 'turn') Q[1] = bad; else Q[0] = bad; }
    ['a', 'b'].forEach((n, i) => { const q = Q[i], how = q && q.dir ? 'arrow' : ''; if (how) U[n + 'Way'].u_dir = q.dir; else hide.push(n + 'Way'); if (!q) return; if (q.big) put(n + 'Big' + how, q.big, q.level ? tone(q.level, PLAIN) : soft_); if (q.low) put(n + 'Low' + how, q.low, q.level ? tone(q.level, PLAIN) : soft_.map((v) => r4(v * 0.8))); });
    return { uniforms: U, texts: X, hide, soc: num(s.battSocPct) ? s.battSocPct : null, hue: [shades, line] };
}
/** What the wings are full of, into their layer's values. */
function wingInto(u, cfg, q, red, shades, line) {
    const electric = q[1] !== 'revs'; u.u_revs = [cfg.revs ? q[0] : -1]; u.u_zone = [electric ? 2 : r4(Math.max(0, red - 500) / red * Wi.RED_AT), electric && q[1] === 'charge' ? 2 : r4(Wi.RED_AT)]; if (electric) u.u_lit = [0];
    u.u_band = shades ? vec(electric ? shades[q[1]] : shades.band) : line; u.u_look = [u.u_look[0], cfg.lights !== 'off' ? 1 : 0, u.u_look[2]];
}
/** The same view with other revs, and in Compass another heading, in Angle another power: they run many times a second, and nothing else is looked at then. */
function withRevs(base, rpm, red, flash, heading, power) {
    const tape = base.uniforms.tape, moved = tape ? { tape: Object.assign({}, tape, { u_head: [num(heading) ? headingOf(heading) : -1] }) } : {};
    const r = num(rpm) ? clamp(Math.round(rpm / 10) * 10, 0, MAX) : null, u = base.uniforms.rev, cfg = base.cfg, lit = litOf(r, red), left = u.u_left ? leftOf(cfg, r, base.soc) : null;
    if (base.uniforms.frame) { const w = { u_revs: u.u_revs, u_zone: u.u_zone, u_lit: [lit], u_line: u.u_line, u_look: [u.u_look[0], 0, cfg.lights === 'off' || flash ? 0 : 1], u_band: u.u_band }; wingInto(w, cfg, Wi.fillOf(cfg.wing, r, num(power) ? power : null, red / MAX, MAX), red, base.hue[0], base.hue[1]); return Object.assign({}, base, { base, only: ['rev'], uniforms: Object.assign({}, base.uniforms, { rev: w }) }); }
    return Object.assign({}, base, { base, only: tape ? ['rev', 'tape'] : ['rev'], uniforms: Object.assign({}, base.uniforms, moved, { rev: Object.assign({}, u, u.u_power && power !== undefined ? { u_power: powerOf(cfg, power) } : {}, left ? { u_left: left } : {}, u.u_bay ? { u_bay: [bayOf(u.u_bay[0] > 0, r, u.u_zone, flash)] } : {}, { u_revs: [cfg.revs && r !== null ? r4(r / MAX) : -1], u_lit: [lit], u_look: [u.u_look[0], left && left[1] ? 0 : cfg.lights === 'always' || (cfg.lights === 'climb' && lit > 0) ? 1 : 0, cfg.lights === 'off' || flash ? 0 : 1] }) }) });
}
/** Whether it is to be seen in this driving mode. */
const SPORTY = ['sport', 'sportind', 'sportplus'];
const wanted = (cfg, mode, cluster) => cfg.on && (cfg.revs || cfg.lights !== 'off' || cfg.gear !== 'off' || cfg.warn || cfg.a !== 'none' || cfg.b !== 'none' || cfg.style === 'compass' || stripped(cfg.style)) && (cfg.when === 'always' || (cfg.when === 'sport' ? SPORTY.indexOf(mode) >= 0 : cluster));

module.exports = { Br, Wi, SHADES, STYLES, SHAPES, shapeFor, sideX, engineOff, angleAt, angleBand, ANGLE, plate, mirror, headingOf, TAPE, BOW, SCENE, COLORS, WHENS, LIGHTS, GEARS, SIDES, SIZES, STEPX, STEPY, KEYS, SETTINGS, configOf, placeOf, placeKey, make, picture, build, withRevs, wanted, litOf, side, warning, W, H, inset, soft, MAX };
