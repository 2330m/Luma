'use strict';
/**
 * mt_hud.js - Luma on the head-up display (cluster-render's target `hud`, 800 x 480 on iDrive 7), beside whatever design the cluster has. Node 8.
 *
 *   const theme = Hud.make(place)      what mt_cluster.js draws: layers, one drawn-beforehand picture, a shader each; made again for another place
 *   Hud.placeOf(get), Hud.configOf(get), Hud.build({ signals, rpm, zone, flash, demo, get }), Hud.SETTINGS
 *
 * Four styles. 'line': a line that climbs and then runs level, its marks and figures, the revs a band under it, eight slanted blocks over it that light up towards the
 * redline, the gear under it. 'arc': the same parts on a bow, the gear in its middle.
 * 'blades': the revs fill two blades from their tips to the middle, the blocks a bar under each. 'compass': the revs on a tray, over it the points of the compass
 * and an arrow for the car; without a heading from the car a dash, and no points. BMW's own speed and speed limit stay where they are, at the foot on the left. Black is clear glass, so nothing has a ground.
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

const num = (v) => typeof v === 'number' && isFinite(v), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), r4 = (v) => Math.round(v * 10000) / 10000;
const vec = (h) => [1, 3, 5].map((i) => Math.round(parseInt(h.substr(i, 2), 16) / 255 * 1000) / 1000);
const SCENE = { target: 'hud', w: 800, h: 480 }, MAX = 8000;

/* ---------------- the choices ---------------- */
const COLORS = { white: ['White', '#ffffff'], amber: ['Amber', '#ffb43a'], blue: ['Blue', '#7cc8ff'], green: ['Green', '#7df0a8'], red: ['Red', '#ff5a4c'] };
const WHENS = ['always', 'sport', 'luma'], LIGHTS = ['always', 'climb', 'off'], GEARS = ['small', 'letter', 'off'];
/** What can stand at the right, in two places. */
const SIDES = ['none', 'turn', 'battery', 'power', 'oil', 'coolant', 'boost', 'fuel', 'range', 'tires'];
const SIZES = [60, 70, 80, 90, 100, 110, 120], STEPX = [-60, -40, -30, -20, -10, 0, 10, 20, 30, 40, 60, 80, 100], STEPY = [-120, -90, -60, -40, -30, -20, -10, 0, 10, 20, 30, 40, 60];
const STYLES = { line: 'Line', arc: 'Arc', blades: 'Blades', compass: 'Compass' }, KEYS = ['hudOn', 'hudWhen', 'hudStyle', 'hudRevs', 'hudLights', 'hudGear', 'hudColor', 'hudA', 'hudB', 'hudWarn', 'hudZoom', 'hudSide', 'hudRise'];
const SETTINGS = KEYS.concat('redline', '_petrol');
const styleOf = (get) => (Object.prototype.hasOwnProperty.call(STYLES, get('hudStyle')) ? get('hudStyle') : 'line');
function configOf(get) {
    const pick = (L, k, d) => (L.indexOf(get(k)) >= 0 ? get(k) : d), a = pick(SIDES, 'hudA', 'none'), b = pick(SIDES, 'hudB', 'none'), gone = get('_petrol') === true ? ['battery', 'power'] : [];
    const have = (x) => (gone.indexOf(x) >= 0 ? 'none' : x);
    return { on: get('hudOn') === true, style: styleOf(get), when: pick(WHENS, 'hudWhen', 'always'), revs: get('hudRevs') !== false, lights: pick(LIGHTS, 'hudLights', 'always'), gear: pick(GEARS, 'hudGear', 'small'),
        color: Object.prototype.hasOwnProperty.call(COLORS, get('hudColor')) ? get('hudColor') : 'white', a: have(a), b: have(b) === have(a) ? 'none' : have(b), warn: get('hudWarn') === true };
}
/** At 100 %: how large, where its left side is, and where the gear stands, just over BMW's speed. Another size keeps its middle and the gear's foot. */
const HOME = { k: 1.36, x: 120, foot: 318 }, MID = 196;
/** Where it stands: its size, and how far it is moved. */
function placeOf(get) {
    const n = (k, d) => { const v = Number(get(k)); return get(k) === undefined || !isFinite(v) ? d : v; }, k = Math.round(HOME.k * clamp(n('hudZoom', 100), 60, 120) * 10) / 1000;
    return { style: styleOf(get), k, x: Math.round(clamp(HOME.x + (HOME.k - k) * MID + clamp(n('hudSide', 0), -60, 100), 4, SCENE.w - W * k - 4)), y: Math.round(clamp(HOME.foot - GEAR.y * k + clamp(n('hudRise', 0), -120, 60), 4, SCENE.h - H * k - 4)) };
}
const placeKey = (p) => [p.style || 'line', p.k, p.x, p.y].join();

/* ---------------- the shapes, at size 1, from the corner of it all ---------------- */
const W = 400, H = 200;      // all of it
const GEAR = { x: 103, y: 156.6, cap: 29.6, small: 23 };       // its foot is at the same height in both styles
/** The bow: a part of a circle, C its middle, r the line's radius, half how far it goes to each side; the revs lie evenly on it. d: the blocks, from the line outward. */
const BOW = { c: [200, 321], r: 298, half: 0.655, d: [-21.5, -9], gap: 3.4 };
/** The left blade, the right one is its mirror: x its tip and its inner end, the height of its foot and its top at both, how it leans; the bar with the blocks under it. */
const BLADE = { x: [8, 186], foot: [60, 50], top: [57.5, 14], lean: 0.2, bar: [96, 82], deep: 4.6, lip: 5, barLean: 0.5, mid: 55, barMid: 91, gap: 3.4 };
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
        [0, 2, 4, 6].forEach((n) => { const p = [Math.max(at[n], 14), path[n][1] + 18.5]; numbers.push([n, p[0], p[1]], [n, W - p[0], p[1]]); }); numbers.push([8, W / 2, path[8][1] + 18.5]);
        return { rev: { w: 400, h: 126, split: 0 }, gear: UNDER.gear, side: UNDER.side, path, at, numbers };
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
        if (style === 'blades') { const e = BLADE.gap / 356, on = (a, b, c) => [bladeAt(BLADE.bar, a, BLADE.barLean, c), bladeAt(BLADE.bar, b, BLADE.barLean, c), bladeAt(BLADE.bar, b, BLADE.barLean, BLADE.deep - c), bladeAt(BLADE.bar, a, BLADE.barLean, BLADE.deep - c)], q = on(i / 8 + e, (i + 1) / 8 - e, 0); BLOCKS.push({ out: q, hole: null, corners: q }); continue; }
        if (style === 'compass') { const q = strip(MARK[i] + 1.5, MARK[i + 1] - 1.5, -12.5, -8.5); BLOCKS.push({ out: q, hole: null }); continue; }
        if (style !== 'line') { const a = MARK[i] + BOW.gap / 2, b = MARK[i + 1] - BOW.gap / 2; BLOCKS.push({ out: soft(strip(a, b, BOW.d[0], BOW.d[1]), 3), hole: soft(strip(a + 1.6, b - 1.6, BOW.d[0] + 1.6, BOW.d[1] - 1.6), 2.2) }); continue; }
        // the last one twice as wide: foot left, top left, top right, foot right
        const x = 116 + i * 27.72, w = i < 7 ? 23 : 56.4, q = [[x, 24.6], [x + 24.4, 0.8], [x + 24.4 + w, 0.8], [x + w, 24.6]]; BLOCKS.push({ out: soft(q, 3), hole: soft(inset(q, 1.6), 2.2), corners: q });
    }
    return { style, REV: K.rev, GEAR: K.gear, SIDE: K.side, AT: K.at, NUMBERS: K.numbers, BLOCKS, LINE, LEN, MARK, strip, about, lengthOf, revsOf, bent: style === 'arc' || style === 'compass', shaded: style !== 'line', holo: style === 'blades' || style === 'compass', twin: style === 'blades' };
}
/** The left blade between two places on the scale (0..8). */
const plate = (a, b) => [bladeAt(BLADE.top, a / 8, BLADE.lean), bladeAt(BLADE.top, b / 8, BLADE.lean), bladeAt(BLADE.foot, b / 8, BLADE.lean), bladeAt(BLADE.foot, a / 8, BLADE.lean)];
const SHAPES = { line: shapeOf('line'), arc: shapeOf('arc'), blades: shapeOf('blades'), compass: shapeOf('compass') }, shapeFor = (place) => SHAPES[place.style] || SHAPES.line;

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
/** Light round what is drawn: a from 0..255 a pixel, made soft (three running means each way). */
function halo(a, w, h, rad) {
    let from = Float32Array.from(a), to = new Float32Array(w * h); const n = 2 * rad + 1;
    const run = (len, lines, step, next) => { for (let l = 0; l < lines; l++) { const o = l * next; let sum = 0; for (let i = -rad; i <= rad; i++) if (i >= 0 && i < len) sum += from[o + i * step]; for (let i = 0; i < len; i++) { to[o + i * step] = sum / n; const out = i - rad, into = i + rad + 1; if (out >= 0) sum -= from[o + out * step]; if (into < len) sum += from[o + into * step]; } } const x = from; from = to; to = x; };
    for (let i = 0; i < 3; i++) { run(w, h, 1, w); run(h, w, w, 1); } return from;
}
/** Blades and Compass are light in glass: B holds the light round their edges and blocks (the numbers have none). */
function glowing(out, w, h, k, line, full) { const lit = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) lit[y * w + x] = Math.max(line.at(x, y), full.at(x, y)); const g = halo(lit, w, h, Math.max(1, Math.round(2.4 * k))); for (let i = 0; i < g.length; i++) out[i * 4 + 2] = Math.min(255, Math.round(g[i] * 1.5)); }
/** The same for Blades: what fills is the blade itself, cut at every thousand; a bright foot, a fine top edge. */
function blades(k, S, name) {
    const REV = S.REV, w = Math.round(REV.w * k), h = Math.round(REV.h * k), on = () => new Shapes(w, h, k), line = on(), band = on(), rim = on(), full = on(), B = BLADE;
    const both = (s, pts, cut) => { [pts, mirror(pts)].forEach((p) => (cut ? s.cut(p) : s.add(p))); }, edge = (e, a, b) => [bladeAt(e, 0, B.lean, a), bladeAt(e, 1, B.lean, a), bladeAt(e, 1, B.lean, b), bladeAt(e, 0, B.lean, b)];
    both(band, plate(0, 8)); both(band, edge(B.foot, 0, B.lip)); both(line, edge(B.foot, -0.4, 1)); both(line, edge(B.top, 0, 0.9)); both(line, [bladeAt(B.top, 0.993, B.lean), bladeAt(B.top, 1, B.lean), bladeAt(B.foot, 1, B.lean, B.lip), bladeAt(B.foot, 0.993, B.lean, B.lip)]);
    for (let i = 1; i < 8; i++) { const g = (i % 2 ? 0.35 : 0.6) * 8 / (B.x[1] - B.x[0]); both(band, [bladeAt(B.top, (i - g) / 8, B.lean, 1), bladeAt(B.top, (i + g) / 8, B.lean, 1), bladeAt(B.foot, (i + g) / 8, B.lean, B.lip), bladeAt(B.foot, (i - g) / 8, B.lean, B.lip)], true); }
    S.BLOCKS.forEach((b) => { both(rim, b.out); both(full, b.out); });
    const words = new Sheet(w, h, 0, 0); S.NUMBERS.forEach((n) => words.text(F.wide, String(n[0]), n[1] * k, n[2] * k, 9 * k, { align: 'center', level: 0.85 }));
    const out = Buffer.alloc(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; out[o] = Math.max(line.at(x, y), words.data[y * w + x]); out[o + 1] = rim.at(x, y); out[o + 3] = Math.max(full.at(x, y), band.at(x, y)); }
    glowing(out, w, h, k, line, full); kept = { key: name, data: out }; return out;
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
    const w = Math.round(REV.w * k), h = Math.round(REV.h * k), end = LEN[LEN.length - 1], on = () => new Shapes(w, h, k);
    if (S.twin) return blades(k, S, name);
    // the line, broken by a fine wedge at every numbered mark; a mark under it at each thousand
    const thin = S.holo ? 0.85 : 2.15, line = on().add(strip(1, end - 0.4, -thin, thin)), dash = on().add(bow ? strip(1, end - 4, 3.95, 12.5) : strip(1, end, 2.9, 6.5)), band = on().add(strip(1, end - (S.holo ? 0.4 : 4), S.holo ? 0.8 : 3.95, 12.5));
    for (let i = 0; i <= 8; i++) {
        if (S.holo) { line.add(about(i, [[-0.7, 0], [0.7, 0], [0.7, i % 2 ? 5 : 9], [-0.7, i % 2 ? 5 : 9]])); continue; }
        if (i % 2) line.add(about(i, soft([[-2.1, 0], [2.1, 0], [1.7, TALL[0]], [-1.7, TALL[0]]], 1.3)));
        else {
            line.add(about(i, soft([[-4, -2.15], [4, -2.15], [4, 1.4], [2.4, TALL[1]], [-2.4, TALL[1]], [-4, 1.4]], 0.9)));
            if (i === 0) line.cut(about(i, [[-20, -8], [-0.9, -8], [-0.9, 2.4], [-4.1, 2.4], [-4.1, 12], [-20, 12]]));
            line.cut(about(i, [[-1.55, -3], [1.4, -3], [0.5, 3], [-0.6, 3]]));
        }
        const g = i % 2 ? 3.7 : 5.6; [dash, band].forEach((s) => s.cut(about(i, [[-g, 0], [g, 0], [g - 1.5, 8.4], [1.5 - g, 8.4]])));
    }
    const rim = on(), full = on(); S.BLOCKS.forEach((b) => { rim.add(b.out); if (b.hole) rim.cut(b.hole); full.add(b.out); });
    const words = new Sheet(w, h, 0, 0); S.NUMBERS.forEach((n) => words.text(F.wide, String(n[0]), n[1] * k, n[2] * k, (S.holo ? 10 : 13) * k, { align: 'center', level: S.holo ? 0.85 : 1 }));
    const out = Buffer.alloc(w * h * 4), split = REV.split * k, last = LINE.length - 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4, px = (x + 0.5) / k, py = (y + 0.5) / k, up = S.style === 'arc' ? Math.sqrt(Math.pow(px - BOW.c[0], 2) + Math.pow(py - BOW.c[1], 2)) > BOW.r + 5.5 : bow ? overTray(px, py) : y + 0.5 < split; let b;
        if (bow) b = 0;      // the shader works it out
        else if (up) b = (clamp(Math.floor((px - 116 - (24.6 - py) * 24.4 / 23.8 + 2.4) / 27.72), 0, 7) + 0.5) / 8;
        else if (px > 140) b = S.revsOf(S.lengthOf(3) + (px - AT[3])) / 8;
        else { let best = 1e9, s = 0; for (let i = 0; i < last && LINE[i][0] < 170; i++) { const a = LINE[i], c = LINE[i + 1], ex = c[0] - a[0], ey = c[1] - a[1], t = clamp(((px - a[0]) * ex + (py - a[1]) * ey) / (ex * ex + ey * ey), 0, 1), dx = px - a[0] - ex * t, dy = py - a[1] - ey * t, d = dx * dx + dy * dy; if (d < best) { best = d; s = LEN[i] + (LEN[i + 1] - LEN[i]) * t; } } b = S.revsOf(s) / 8; }
        out[o] = Math.max(line.at(x, y), words.data[y * w + x]); out[o + 1] = up ? rim.at(x, y) : dash.at(x, y); out[o + 2] = Math.round(clamp(b, 0, 1) * 255); out[o + 3] = up ? full.at(x, y) : band.at(x, y);
    }
    if (S.holo) glowing(out, w, h, k, line, full); kept = { key: name, data: out }; return out;
}

/* ---------------- the shaders ---------------- */
const TONES = { line: { yellow: rgb('#ffd21f'), pale: rgb('#ffe88a'), red: rgb('#ff3b30') }, arc: { yellow: rgb('#f0b428'), pale: rgb('#d8a32c'), red: rgb('#df3a40') } };
/** The Arc's band, while the line is white: ice blue as far as the revs go, slate beyond. In another colour the band has that one. */
const ICE = '#a9c9d8', SLATE = '#566a78';
/** What White means in each style: line (letters, gear), rail (the revs' line), band (as far as the revs go), rest (beyond), marks (what stands beside). After photos of BMW's own. */
const SHADES = { arc: { line: '#ffffff', rail: '#ffffff', band: ICE, rest: SLATE, marks: ICE },
    blades: { line: '#effefc', rail: '#effefc', band: '#b4e4ee', rest: '#4a8fb8', marks: '#b4e4ee' },
    compass: { line: '#fdf3dc', rail: '#ff9c78', band: '#ff9a74', rest: '#8a4a3c', marks: '#8fd6cc' } };
const END = 'gl_FragColor = vec4(c, a * u_alive);';
function shaders(k, style) {
    const REV = (SHAPES[style] || SHAPES.line).REV, bow = !!SHAPES[style] && style !== 'line', B = BLADE, T = TRAY, len = B.x[1] - B.x[0], holo = bow && style !== 'arc', YELLOW = TONES[bow ? 'arc' : 'line'].yellow, PALE = TONES[bow ? 'arc' : 'line'].pale, RED = TONES[bow ? 'arc' : 'line'].red;
    return {
        rev: HEAD + `
uniform sampler2D u_pic;
uniform float u_revs;    // 0..1 of the scale; under 0: none
uniform vec2 u_zone;     // where it turns yellow, where red
uniform float u_lit;     // how many blocks are lit
uniform vec3 u_look;     // the line, the blocks' outlines, the lit blocks: how strong
uniform vec3 u_line;
${bow ? 'uniform vec3 u_band;     // the band as far as the revs go\nuniform vec3 u_rest;     // and beyond\n' : ''}void main() {
    vec4 t = texture2D(u_pic, v_uv);
    vec3 c = u_line; float a;${holo ? ' float glow = t.b, deep;' : ''}
${style === 'blades' ? `    vec2 q = v_uv * vec2(${f(REV.w)}, ${f(REV.h)}); q.x = ${f(W / 2)} - abs(q.x - ${f(W / 2)});
    float bar = ${f(B.bar[0])} + (q.x - ${f(B.x[0])}) * ${f((B.bar[1] - B.bar[0]) / len)};
    bool up = q.y > bar - 5.0;
    float roof = ${f(B.top[0])} + (q.x - ${f(B.x[0])}) * ${f((B.top[1] - B.top[0]) / len)}, foot = ${f(B.foot[0])} + (q.x - ${f(B.x[0])}) * ${f((B.foot[1] - B.foot[0]) / len)};
    deep = q.y > foot + 7.0 ? 0.0 : q.y > foot ? 1.25 : clamp((q.y - roof) / max(foot - roof, 1.0), 0.0, 1.0);
    t.b = clamp((q.x - (up ? (q.y - ${f(B.barMid)}) * ${f(B.barLean)} : (q.y - ${f(B.mid)}) * ${f(B.lean)}) - ${f(B.x[0])}) / ${f(len)}, 0.0, 1.0); if (up) t.b = (min(floor(t.b * 8.0), 7.0) + 0.5) / 8.0;`
        : style === 'compass' ? `    vec2 q = v_uv * vec2(${f(REV.w)}, ${f(REV.h)}); float side = q.x < ${f(W / 2)} ? -1.0 : 1.0;
    q.x = ${f(W / 2)} - abs(q.x - ${f(W / 2)}); vec2 e = q - vec2(${f(T.bend[0])}, ${f(T.bend[1])});
    float under = max(e.y, e.y * ${f(T.d[0])} - e.x * ${f(T.d[1])}); bool up = under < -4.5; deep = clamp(1.0 - under / 12.5, 0.0, 1.0);
    float way = dot(e, vec2(${f(T.d[0])}, ${f(T.d[1])})), far = ${f(W / 2 - T.bend[0])} + (e.x + way > 0.0 ? -max(e.x, 0.0) : max(-way, 0.0));
    t.b = clamp(0.5 + side * far / ${f(2 * T.half)}, 0.0, 1.0); if (up) t.b = (min(floor(t.b * 8.0), 7.0) + 0.5) / 8.0;`
        : bow ? `    vec2 q = v_uv * vec2(${f(REV.w)}, ${f(REV.h)}) - vec2(${f(BOW.c[0])}, ${f(BOW.c[1])});
    bool up = dot(q, q) > ${f((BOW.r + 5.5) * (BOW.r + 5.5))};
    t.b = clamp(atan(q.x, -q.y) / ${f(2 * BOW.half)} + 0.5, 0.0, 1.0); if (up) t.b = (min(floor(t.b * 8.0), 7.0) + 0.5) / 8.0;`
        : `    bool up = v_uv.y * ${f(REV.h)} < ${f(REV.split)};`}
${holo ? `    if (up) {      // a line of light: faint, and it glows where it is lit
        float on = step(t.b * 8.0, u_lit) * u_look.z; vec3 hot = t.b > 0.75 ? ${RED} : ${YELLOW};
        c = mix(t.b > 0.75 ? mix(u_band, hot, 0.7) : u_band, mix(hot, vec3(1.0), 0.25 * t.a), on);
        a = max(max(t.g * 0.34, glow * 0.10) * u_look.y, max(t.a, glow * 0.75) * on);
    } else {       // glass: clear at its far edge, bright at the near one
        float past = clamp((u_revs - t.b) * 300.0 + 0.5, 0.0, 1.0), red = step(u_zone.y, t.b), yel = step(u_zone.x, t.b);
        vec3 z = red > 0.5 ? ${RED} : ${YELLOW};
        c = yel > 0.5 ? z : mix(u_rest, u_band, past); c = mix(c, vec3(1.0), past * deep * deep * (yel > 0.5 ? 0.10 : 0.40));
        a = t.a * mix(0.05 + 0.30 * deep * deep, 0.20 + 0.62 * deep * deep, past);
        // the end of the revs: a bright edge, with light running ahead of it into the glass
        float tip = u_revs < 0.0 ? 0.0 : t.a * max(clamp(1.6 - abs(u_revs - t.b) * 280.0, 0.0, 1.0), past * 0.45 * clamp(1.0 - (u_revs - t.b) * 9.0, 0.0, 1.0));
        a = max(a, tip); c = mix(c, u_line, tip * 0.7);
        a = max(a, glow * (0.22 + 0.33 * past));
        c = mix(c, yel > 0.5 && deep > 0.0 ? mix(z, u_line, 0.35) : u_line, t.r); if (deep <= 0.0) c = mix(c, vec3(1.0, 0.98, 0.93), t.r * 0.75);      // the numbers
        a = max(a, t.r * 0.95) * u_look.x;
    }` : `    if (up) {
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
    // the car: an arrow that stands still, folded along its middle, one side in the light; a glow round it
    float left = step(p.x, 0.0); p.x = abs(p.x); float outer = dot(p - vec2(0.0, 31.0), vec2(-0.7593, 0.6508)), inner = dot(p - vec2(0.0, 41.5), vec2(0.4472, -0.8944)), body = min(outer, inner);
    float car = clamp(body * ${f(k)} + 0.5, 0.0, 1.0), lit = mix(0.50, 0.92, left) + 0.25 * clamp(1.0 - abs(outer) * 0.6, 0.0, 1.0), far = clamp(1.0 + body / 7.0, 0.0, 1.0);
    if (car > 0.0) { a = max(a * (1.0 - car), car * min(lit, 1.0)); c = mix(u_band, u_line, left); } else if (p.y > 28.0 && far * far * 0.28 > a) { a = far * far * 0.28; c = u_band; }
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
const themes = {};
function make(place) {
    const key = placeKey(place); if (themes[key]) return themes[key];
    const S = shapeFor(place), REV = S.REV, GEAR = S.GEAR, SIDE = S.SIDE, k = place.k, X = (x) => Math.round(place.x + x * k), Y = (y) => Math.round(place.y + y * k), TEXTS = [];
    const text = (name, face, cap, base, x, w, align, max) => { const b = F.textBox(F[face], cap * k, place.y + base * k), ww = Math.round(w * k), x0 = align === 'right' ? X(x) - ww : align === 'center' ? X(x) - Math.round(ww / 2) : X(x); TEXTS.push({ name, face, align, max, spacing: 0, psize: b.size, cap: cap * k, room: ww, rect: { x: x0, y: Math.round(b.top), w: ww, h: Math.ceil(b.size) } }); };
    text('gear', 'wide', GEAR.cap, GEAR.y, GEAR.x, 96, 'center', 3); text('gearNo', 'wide', GEAR.small, GEAR.y, GEAR.x - (S.shaded ? 36 : 23), 60, 'right', 2);
    ['a', 'b'].forEach((s, i) => ['', 'arrow'].forEach((how) => { const x = SIDE.x + (how ? SIDE.arrow[i] + 8 : 0), w = SIDE.w - (how ? SIDE.arrow[i] + 8 : 0); text(s + 'Big' + how, 'narrow', SIDE.cap[i][0], SIDE.y[i][0], x, w, 'left', 16); text(s + 'Low' + how, 'narrow', SIDE.cap[i][1], SIDE.y[i][1], x, w, 'left', 40); }));
    const compass = S.style === 'compass', roseAt = roseSize(k); if (compass) text('head', 'narrow', 18, 16, W / 2, 60, 'center', 2);
    const rev = { x: place.x, y: place.y, w: Math.round(REV.w * k), h: Math.round(REV.h * k) }, arrow = (i) => ({ x: X(SIDE.x), y: Y(SIDE.y[i][1] - SIDE.arrow[i] + 1), w: Math.round(SIDE.arrow[i] * k), h: Math.round(SIDE.arrow[i] * k) });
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

function build(input) {
    const get = input.get, cfg = input.cfg || configOf(get), theme = input.theme || make(placeOf(get)), s = Bt.bounded(input.signals), z = Rl.of(get), rpm = num(input.rpm) ? clamp(Math.round(input.rpm / 10) * 10, 0, MAX) : null, shades = cfg.color === 'white' ? SHADES[shapeFor(theme.place).style] : null, line = vec(shades ? shades.line : COLORS[cfg.color][1]);
    const X = {}, hide = [], lit = litOf(rpm, z.red), spec = {}; theme.TEXTS.forEach((t) => { X[t.name] = { text: '', color: [1, 1, 1, 1] }; spec[t.name] = t; });
    const put = (name, str, color) => { const t = spec[name], face = theme.FACES[t.face]; let q = F.covers(face, str) ? str : F.fit(face, str); if (F.width(face, q, t.cap, 0) > t.room) { const cs = Array.from(q); while (cs.length && F.width(face, cs.join('') + '…', t.cap, 0) > t.room) cs.pop(); q = cs.join('').trim() + '…'; } X[name] = { text: q.slice(0, t.max), color: (Array.isArray(color) ? color : vec(color)).concat(1) }; };
    const U = { rev: { u_revs: [cfg.revs && rpm !== null ? r4(rpm / MAX) : -1], u_zone: [r4(z.warn / MAX), r4(z.red / MAX)], u_lit: [lit], u_line: line, u_look: [cfg.revs ? 1 : 0, cfg.lights === 'always' || (cfg.lights === 'climb' && lit > 0) ? 1 : 0, cfg.lights === 'off' || input.flash ? 0 : 1] }, aWay: { u_line: line, u_dir: [1, 0] }, bWay: { u_line: line, u_dir: [1, 0] } };
    // the shades of Arc, Blades and Compass
    const shape = shapeFor(theme.place), bow = shape.shaded, soft_ = shades ? vec(shades.marks) : line; if (bow) { if (shades) U.rev.u_line = vec(shades.rail); U.rev.u_band = shades ? vec(shades.band) : line; U.rev.u_rest = shades ? vec(shades.rest) : line.map((v) => r4(v * 0.38)); }
    if (shape.style === 'compass') { const h = headingOf(input.heading); U.tape = { u_head: [h === null ? -1 : h], u_glide: [-1], u_line: line, u_band: soft_ }; if (h === null) put('head', DASH, soft_); }
    if (!cfg.revs && cfg.lights === 'off') hide.push('rev');
    // the gear as on the cluster: the number small, before the letter; in manual the number alone
    const gear = s.gear || DASH, manual = /^M\d+$/.test(gear), split = /^[A-Z]\d+$/.test(gear) && !manual;
    if (cfg.gear !== 'off' && gear !== DASH) { put('gear', manual ? gear.slice(1) : split ? gear.charAt(0) : gear, line); if (split && cfg.gear === 'small') put('gearNo', gear.slice(1), line.map((v) => r4(v * 0.9))); }
    // the right side: what was chosen, or first of all what is wrong
    const bad = cfg.warn ? warning(s) : null, Q = [side(cfg.a, s), side(cfg.b, s)]; if (bad) { if (Q[0] && cfg.a === 'turn' && cfg.b !== 'turn') Q[1] = bad; else Q[0] = bad; }
    ['a', 'b'].forEach((n, i) => { const q = Q[i], how = q && q.dir ? 'arrow' : ''; if (how) U[n + 'Way'].u_dir = q.dir; else hide.push(n + 'Way'); if (!q) return; if (q.big) put(n + 'Big' + how, q.big, q.level ? tone(q.level, PLAIN) : soft_); if (q.low) put(n + 'Low' + how, q.low, q.level ? tone(q.level, PLAIN) : soft_.map((v) => r4(v * 0.8))); });
    return { uniforms: U, texts: X, hide };
}
/** The same view with other revs, and in Compass another heading: they run many times a second, and nothing else is looked at then. */
function withRevs(base, rpm, red, flash, heading) {
    const tape = base.uniforms.tape, moved = tape ? { tape: Object.assign({}, tape, { u_head: [num(heading) ? headingOf(heading) : -1] }) } : {};
    const r = num(rpm) ? clamp(Math.round(rpm / 10) * 10, 0, MAX) : null, u = base.uniforms.rev, cfg = base.cfg, lit = litOf(r, red);
    return Object.assign({}, base, { base, only: tape ? ['rev', 'tape'] : ['rev'], uniforms: Object.assign({}, base.uniforms, moved, { rev: Object.assign({}, u, { u_revs: [cfg.revs && r !== null ? r4(r / MAX) : -1], u_lit: [lit], u_look: [u.u_look[0], cfg.lights === 'always' || (cfg.lights === 'climb' && lit > 0) ? 1 : 0, cfg.lights === 'off' || flash ? 0 : 1] }) }) });
}
/** Whether it is to be seen in this driving mode. */
const SPORTY = ['sport', 'sportind', 'sportplus'];
const wanted = (cfg, mode, cluster) => cfg.on && (cfg.revs || cfg.lights !== 'off' || cfg.gear !== 'off' || cfg.warn || cfg.a !== 'none' || cfg.b !== 'none' || cfg.style === 'compass') && (cfg.when === 'always' || (cfg.when === 'sport' ? SPORTY.indexOf(mode) >= 0 : cluster));

module.exports = { SHADES, STYLES, SHAPES, shapeFor, plate, mirror, headingOf, TAPE, BOW, SCENE, COLORS, WHENS, LIGHTS, GEARS, SIDES, SIZES, STEPX, STEPY, KEYS, SETTINGS, configOf, placeOf, placeKey, make, picture, build, withRevs, wanted, litOf, side, warning, W, H, inset, soft, MAX };
