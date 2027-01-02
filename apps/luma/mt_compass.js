'use strict';
/**
 * mt_compass.js - the widget `compass` of iD8 Focus and iD8 Drive, after its owner's photos of BMW's own, their drawing and their brief (January 2027): a road that runs away between two
 * lines, across it a tape in two panes of lit glass with the points of the compass, and the car as an arrow of brushed metal in front. The tape turns under the arrow. Pure, Node 8.
 *
 *   road(name), steps(name) what never moves, drawn once at its own size ('DRIVE', 'FOCUS'; RGBA; mt_forecast.js puts it into a sheet with its own): the road, its light and its lines, the panes, the arrow; the same in short pieces, for a
 *                           quiet moment (mt_cluster.js keeps it, mt_artstore.js on disk too)
 *   shader(); LIVE          what turns, in a layer of its own over it, as small as it can be: the points and the marks. u_head: where the car points, 0 to 359.9 degrees, or -1: not known
 *   points(sheet)           the eight points, into the sheet of small things (a client may have 16 sheets)
 *   headOf(h), pointOf(h)   u_head (a turn past north is only another number); the nearest of the eight
 *   fill(c)                 c: { s, U, B1, on }: its values; without a heading a quiet dash in place of the letters, and no marks
 *
 * All that is sent while it turns is u_head, one number thirty times a second at most. The mesh behind it is off and a little blue stands over the horizon: the scene's own shader, u_map -1.
 */
const F = require('./mt_fonts');
const G = require('./mt_mwing_geom');
const { HEAD, OUT, f, rgb } = require('./mt_ring_shaders'), v2 = (x, y) => `vec2(${f(x)}, ${f(y)})`;
const num = (v) => typeof v === 'number' && isFinite(v);
// the drawing's own px, as large as BMW's beside the gauges of iD8 Drive; a design gives its layer's place and size
const RECT = { x: 672, y: 308, w: 576, h: 264 }, CX = 960, DEG = 2.9, CELL = { w: 64, h: 32, base: 29, cap: 26, row: 3 }, POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
/** A place in the drawing k times as large, the road's near end at y. */
const placed = (r, k, y) => ({ x: Math.round(CX - r.w * k / 2), y: Math.round(y - (ROAD.near[1] - r.y) * k), w: Math.round(r.w * k), h: Math.round(r.h * k) });
/** The road: its half width and its height far off and near; the letters' top; the band, its half width and that of the gap round the arrow, over and under, how far a long mark goes and how much the marks lean; the arrow's tip, its ends, its notch. */
const ROAD = { far: [52, 304], near: [278, 512] }, LETTERS = 417, BAND = { y0: 462, y1: 506, x0: 212, x1: 228, gap: [7, 62], long: 516, lean: 1.21, step: 7.5 }, ARROW = { tip: 476, out: 54, end: [534, 546], in: 51, notch: 510, edge: [498, 539] }, DASH = { y: 432, half: 11 };
/** It stands on the floor of the gauges: its lines end at the feet of iD8 Drive's strips of light, and at the lower corners of iD8 Focus's wings, past where those come closest. */
const DRIVE = placed(RECT, 1, 556), FOCUS = placed(RECT, 11 / 12, 562);
/** What turns. */
const LIVE = { x: 732, y: 416, w: 456, h: 104 }, LIVE_DRIVE = placed(LIVE, 1, 556), LIVE_FOCUS = placed(LIVE, 11 / 12, 562);
function points(s) { const Q = G.SMALL.points; POINTS.forEach((p, i) => s.text(F.narrow, p, Q[0] + (i % CELL.row + 0.5) * CELL.w, Q[1] + Math.floor(i / CELL.row) * CELL.h + CELL.base, CELL.cap, { align: 'center' })); }
const headOf = (h) => (num(h) ? Math.round((((h % 360) + 360) % 360) * 10) / 10 % 360 : -1);
const pointOf = (h) => (headOf(h) < 0 ? null : POINTS[Math.round(headOf(h) / 45) % 8]);
const un = (q) => 1 / Math.sqrt(1 + q * q), UP = (ARROW.end[0] - ARROW.tip) / ARROW.out;
const shader = () => { const B = BAND, A = ARROW; return HEAD + `
uniform float u_head;    // degrees, 0 is north; under 0: not known
uniform sampler2D u_sheet;
void main() {
    vec2 p = ${v2(LIVE.x, LIVE.y)} + v_uv * ${v2(LIVE.w, LIVE.h)}; float x = p.x - ${f(CX)}, ax = abs(x), on = step(0.0, u_head); vec4 acc = vec4(0.0);
    if (p.y < ${f(LETTERS + CELL.h)}) {      // the points, all alike; without a heading a quiet dash
        float at = u_head + x * ${f(1 / DEG)}, to = floor(at / 45.0 + 0.5), n = mod(to, 8.0), row = floor((n + 0.5) * ${f(1 / CELL.row)});
        vec2 c = vec2(clamp((at - to * 45.0) * ${f(DEG)} + ${f(CELL.w / 2)}, 0.5, ${f(CELL.w - 0.5)}), max(p.y - ${f(LETTERS)}, 0.5)) + vec2((n - row * ${f(CELL.row)}) * ${f(CELL.w)}, row * ${f(CELL.h)} + ${f(G.SMALL.points[1])});
        float t = texture2D(u_sheet, c * vec2(${f(1 / G.SMALL.w)}, ${f(1 / G.SMALL.h)})).r;
        acc = over(acc, vec3(1.0), min(t * 1.5, 1.0) * on * (1.0 - smoothstep(152.0, 178.0, ax)));
        acc = over(acc, ${rgb('#8b95a3')}, (1.0 - on) * clamp(${f(DASH.half)} + 0.5 - ax, 0.0, 1.0) * clamp(2.0 - abs(p.y - ${f(DASH.y)}), 0.0, 1.0));
    } else {      // the marks, leaning as the road does, never over the car; a short one every ${B.step} degrees, at each point a long one past the panes' foot
        float v = (p.y - ${f(B.y0)}) * ${f(1 / (B.y1 - B.y0))}, fade = 1.0 - smoothstep(110.0, ${f(B.x1)}, ax), free = step((p.y - ${f(A.tip)} - ax * ${f(UP)}) * ${f(un(UP))}, -1.0) * on * fade * smoothstep(0.13, 0.17, v);
        float w = mix(1.0, ${f(B.lean)}, v) * ${f(DEG)}, d = u_head + x / w, m = abs(fract(d * ${f(1 / B.step)} + 0.5) - 0.5) * ${f(B.step)} * w, big = step(abs(fract(d / 45.0 + 0.5) - 0.5) * 45.0, ${f(B.step / 2)});
        acc = over(acc, mix(${rgb('#35c3e6')}, vec3(1.0), exp(-ax * ax * 0.0012)), (1.0 - big) * free * clamp(1.9 - m, 0.0, 1.0) * mix(0.55, 0.9, exp(-ax * 0.012)) * (1.0 - smoothstep(0.73, 0.77, v)));
        acc = over(acc, ${rgb('#dfe6ea')}, big * free * clamp(3.2 - m, 0.0, 1.0) * mix(0.50, 0.72, step(1.0, v)) * step(p.y, ${f(B.long)}));
    }
    ${OUT}
}
`; };
/** What never moves, as GLSL would have it: d is a colour that lies over nothing yet, so far with its cover (premultiplied, 0 to 1). */
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), mix = (a, b, t) => a + (b - a) * t, soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, col = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255), blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const INK = { dark: col('#050608'), grey: col('#80868d'), glow: col('#8a98a3'), line: [col('#8e8f92'), col('#d2d3d6')], thin: col('#77797e'), pane: [col('#0b2a38'), col('#08a9cf')], edge: col('#14d8f8'), head: col('#1fa9cc'), foot: col('#18cdef'), halo: col('#12b4d6'), round: col('#22b8d6'), black: [0, 0, 0] };
const R = ROAD, K = (R.near[0] - R.far[0]) / (R.near[1] - R.far[1]), LOW = (ARROW.end[1] - ARROW.notch) / ARROW.in, FOLD = (ARROW.edge[1] - ARROW.edge[0]) / ARROW.in, TILT = (ARROW.out - ARROW.in) / (ARROW.end[1] - ARROW.end[0]), LEAN = (BAND.gap[1] - BAND.gap[0]) / (BAND.y1 - BAND.y0);
function dot(px, y, d) {
    const x = px - CX, ax = Math.abs(x), B = BAND, A = ARROW, over = (c, a) => { if (!(a > 0)) return; const q = 1 - a; d[0] = c[0] * a + d[0] * q; d[1] = c[1] * a + d[1] * q; d[2] = c[2] * a + d[2] * q; d[3] = a + d[3] * q; };
    d[0] = d[1] = d[2] = d[3] = 0;
    // the road: dark under the car, a grey light behind the letters that comes up slowly out of the distance, and the light the car throws under itself: no edge anywhere
    const side = (ax - R.far[0] - (y - R.far[1]) * K) * un(K), near = clamp((y - R.far[1]) / (R.near[1] - R.far[1])), past = Math.max(y - R.near[1], 0), come = soft(312, 452, y), on = clamp(0.5 - (side + 9 * near + past * 1.1) / (1 + 40 * (1 - come) * (1 - come) + past * 2)) * (1 - soft(6, 56, past));
    over(INK.dark, on * 0.85 * soft(0.45, 0.95, near)); over(INK.grey, on * come * (0.16 + 0.46 * Math.exp(-ax * ax * 0.00011)) * (1 - 0.6 * soft(456, 520, y)));
    if (y > 470) { const gx = ax * 0.0118, gy = (y - 537) * (y > 537 ? 0.075 : 0.06); over(INK.glow, 0.8 * Math.exp(-gx * gx - gy * gy) * (1 - soft(556, 570, y))); }
    // its lines: a broad one and a thin dim one outside of it, gone in the distance; at the near end whole, only as if in a light shadow
    if (y <= R.near[1] && Math.abs(side) < 12) {
        const c = blend(INK.line[0], INK.line[1], soft(0.2, 0.7, near) * clamp(0.75 - side * 0.12)).map((v) => v * (1 - 0.32 * soft(0.8, 1, near))); over(c, soft(0.02, 0.5, near) * clamp(mix(0.4, 3, near) + 0.5 - Math.abs(side)));
        over(INK.thin, soft(0.25, 0.9, near) * 0.45 * clamp(mix(0.3, 0.8, near) + 0.5 - Math.abs(side - 1 - near * 6.5)));
    }
    const o = (y - A.tip - ax * UP) * un(UP), v = (y - B.y0) / (B.y1 - B.y0);      // o under 0: over the car
    // the two panes of dark glass leave the car's place open, lit from that edge, a line of light along their foot; its glow once more on the road round the car
    if (v > -0.2 && v < 1.45 && ax < B.x1) {
        const fade = 1 - soft(110, B.x1, ax), gap = (ax - B.gap[0] - v * (B.gap[1] - B.gap[0])) * un(LEAN), low = y - B.y1, c = 4, qx = Math.max(c - gap, 0), qy = Math.max(low + c, 0), pane = Math.max(Math.sqrt(qx * qx + qy * qy) - c, -gap, low, B.y0 - y), in_ = clamp(0.5 - pane), lit = Math.exp(-Math.max(gap, 0) * 0.034);
        over(blend(INK.pane[0], INK.pane[1], lit * mix(1, 0.7, v)), in_ * mix(0.8, 0.96, lit) * fade); if (gap >= 0) over(INK.edge, in_ * (1 - soft(2.5, 7, gap)) * mix(1, 0.25, soft(0.1, 1, v)));
        over(INK.head, 0.75 * in_ * fade * clamp(1.5 - Math.abs(y - B.y0 - 0.8))); if (y >= B.y0 + 3) over(INK.foot, fade * clamp(1.3 - Math.abs(pane + 1))); if (y >= B.y0 - 6) over(INK.halo, 0.28 * fade * Math.exp(-Math.abs(pane) * 0.35));
        const ring = Math.abs(Math.max(o + 6, y - 515)); over(INK.round, (1 - soft(60, 150, ax)) * (0.55 * clamp(1.4 - ring) + 0.22 * Math.exp(-ring * 0.5)));
    }
    // the car, of brushed metal: an upper and a lower face at each side of its ridge, its shadow on the road
    if (ax < A.out + 12 && y > A.tip - 12) {
        const n = (y - A.notch - ax * LOW) * un(LOW), e = (ax - A.out + (y - A.end[0]) * TILT) * un(TILT), body = Math.max(-o, n, e), fold = (y - A.edge[0] - ax * FOLD) * un(FOLD), right = clamp(x + 0.5), q = clamp(ax / A.out);
        over(INK.black, 0.8 * (1 - soft(0, 9, Math.max(body, 0))) * soft(-8, 4, n)); if (body > 0.5) return;
        const top = mix(mix(0.9, 0.66, soft(0, 0.55, q)) + 0.12 * soft(0.55, 1, q), mix(0.6, 0.84, soft(0, 0.4, q)) - 0.05 * q, right), foot = mix(0.95 - 0.12 * q, 0.7 + 0.1 * q, right);
        const t = Math.min(1, mix(top, foot, clamp(fold + 0.5)) + 0.14 * clamp(1.2 - Math.abs(fold)) + 0.12 * clamp(1 - Math.abs(o - 1)) * (1 - right * 0.4)) * 0.94; over([0.985 * t, 0.985 * t, t], clamp(0.5 - body));
    }
}
const PLACE = { DRIVE, FOCUS }, PIECE = 12, jobs = {};
/** rows: so many more of them; none given: all that are left. */
function road(name, rows) {
    const P = PLACE[name], J = jobs[name] || (jobs[name] = { w: P.w, h: P.h, row: 0, data: Buffer.alloc(P.w * P.h * 4) }), end = Math.min(P.h, rows ? J.row + rows : P.h), kx = RECT.w / P.w, ky = RECT.h / P.h, d = [0, 0, 0, 0];
    for (let j = J.row; j < end; j++) for (let i = 0; i < P.w; i++) {
        dot(RECT.x + (i + 0.5) * kx, RECT.y + (j + 0.5) * ky, d); if (d[3] < 0.002) continue;
        // its cover in 255 steps, spread a little, so that the light has no rings
        const q = 0.06711 * i + 0.00584 * j, g = 52.9829 * (q - Math.floor(q)), at = (j * P.w + i) * 4; for (let n = 0; n < 3; n++) J.data[at + n] = Math.round(255 * Math.min(1, d[n] / d[3])); J.data[at + 3] = Math.min(255, Math.floor(d[3] * 255 + g - Math.floor(g)));
    }
    J.row = end; return J;
}
const steps = (name) => Array.from({ length: Math.ceil(PLACE[name].h / PIECE) }, () => () => road(name, PIECE));
/** In a scene's shader: the blue over the horizon, for its two widgets with a road that runs away; where it is for the compass (u_map -1) and for the range prediction (-2: mt_forecast.js). */
const sky = (y, high) => `if (u_map < -0.5) { float y_ = p.y + (u_map < -1.5 ? ${f(y - high)} : 0.0); c += ${rgb('#09141f')} * (u_map < -1.5 ? 1.7 : 1.0) * smoothstep(${f(y - 42)}, ${f(y)}, y_) * (1.0 - smoothstep(${f(y)}, ${f(y + 20)}, y_)) * (1.0 - smoothstep(60.0, 260.0, abs(p.x - ${f(CX)})));
        if (u_map < -1.5) { float f_ = clamp((p.y - 372.0) * 0.0055, 0.0, 1.0); c += ${rgb('#173a63')} * f_ * f_ * (1.0 - smoothstep(572.0, 604.0, p.y)) * (1.0 - smoothstep(120.0, 330.0, abs(p.x - ${f(CX)}))); } }`;      // the floor under the raised road is lit
function fill(c) {
    const h = headOf(c.on ? c.s.heading : null); c.U.compass = { u_bright: c.B1, u_head: [h] };
}
module.exports = { RECT, DRIVE, FOCUS, LIVE, LIVE_DRIVE, LIVE_FOCUS, CX, DEG, CELL, POINTS, ROAD, LETTERS, BAND, ARROW, DASH, points, shader, sky, road, steps, headOf, pointOf, fill };
