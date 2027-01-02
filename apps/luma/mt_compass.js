'use strict';
/**
 * mt_compass.js - the widget `compass` of iD8 Focus and iD8 Drive, after its owner's photo of BMW's own and their brief (1 January 2027): a road that runs away between two white lines, across it a
 * level tape in two panels with the points of the compass, and the car as a silver arrow in front. The tape turns under the arrow; what is round it stays clear, so the theme shows. Pure, Node 8.
 *
 *   RECT; points(sheet)     its layer, in iD8 Road View's px; the eight points drawn into the sheet of small things (a client may have 16 sheets) when one of the two is chosen
 *   shader(); headOf(h)     u_head: where the car points, 0 to 359.9 degrees, or -1: not known. A turn past north is only another number
 *   pointOf(h)              the nearest of the eight
 *   fill(c)                 c: { s, U, B1, on }: its values; without a heading a quiet dash in place of the letters, and no marks
 *
 * All that moves is u_head, one number thirty times a second at most; the road and the arrow are in the same small layer.
 */
const F = require('./mt_fonts');
const G = require('./mt_mwing_geom');
const { HEAD, OUT, f, rgb } = require('./mt_ring_shaders'), v2 = (x, y) => `vec2(${f(x)}, ${f(y)})`;
const num = (v) => typeof v === 'number' && isFinite(v);
// the drawing's own px, as large as BMW's beside the gauges of iD8 Drive; a design gives its layer's place and size
const RECT = { x: 672, y: 336, w: 576, h: 232 }, CX = 960, DEG = 2.9, CELL = { w: 64, h: 32, base: 29, cap: 26, row: 3 }, POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
/** k times as large, its near end at y. */
const scaled = (k, y) => { const w = Math.round(RECT.w * k / 2) * 2, h = Math.round(RECT.h * k); return { x: CX - w / 2, y: Math.round(y - (ROAD.near[1] - RECT.y) * k), w, h }; };
/** The road: its half width and its height far off and near; the letters' top; the band, its half width and that of the gap round the arrow, over and under, how far a long mark goes and how much the marks lean; the arrow's tip, its ends, its notch. */
const ROAD = { far: [92, 342], near: [276, 512] }, LETTERS = 417, BAND = { y0: 461, y1: 505, x0: 196, x1: 206, gap: [13, 59], long: 517, lean: 1.2 }, ARROW = { tip: 467, out: 55, end: [532, 547], notch: 506 }, DASH = { y: 432, half: 11 };
/** It stands on the floor of the gauges: its lines end at the feet of iD8 Drive's strips of light, and at the lower corners of iD8 Focus's wings, past where those come closest. */
const DRIVE = scaled(1, 556), FOCUS = scaled(0.92, 562);
function points(s) { const Q = G.SMALL.points; POINTS.forEach((p, i) => s.text(F.narrow, p, Q[0] + (i % CELL.row + 0.5) * CELL.w, Q[1] + Math.floor(i / CELL.row) * CELL.h + CELL.base, CELL.cap, { align: 'center' })); }
const headOf = (h) => (num(h) ? Math.round((((h % 360) + 360) % 360) * 10) / 10 % 360 : -1);
const pointOf = (h) => (headOf(h) < 0 ? null : POINTS[Math.round(headOf(h) / 45) % 8]);
function shader() {
    const R = ROAD, B = BAND, A = ARROW, k = (R.near[0] - R.far[0]) / (R.near[1] - R.far[1]), c = 1 / Math.sqrt(1 + k * k), up = (A.end[0] - A.tip) / A.out, low = (A.end[1] - A.notch) / A.out, cu = 1 / Math.sqrt(1 + up * up), cl = 1 / Math.sqrt(1 + low * low);
    return HEAD + `
uniform float u_head;    // degrees, 0 is north; under 0: not known
uniform sampler2D u_sheet;
float pow2(vec2 a) { return dot(a, a); }
void main() {
    vec2 p = ${v2(RECT.x, RECT.y)} + v_uv * ${v2(RECT.w, RECT.h)}; float x = p.x - ${f(CX)}, ax = abs(x), on = step(0.0, u_head); vec4 acc = vec4(0.0);
    // the road: solid dark, so that no mesh is behind the letters, with a soft light behind the letters and a weaker one under the car, between two white lines; all of it gone in the distance, and softly on under the car
    float side = (ax - ${f(R.far[0])} - (p.y - ${f(R.far[1])}) * ${f(k)}) * ${f(c)}, near = clamp((p.y - ${f(R.far[1])}) * ${f(1 / (R.near[1] - R.far[1]))}, 0.0, 1.0), road = step(${f(R.far[1])}, p.y) * step(p.y, ${f(R.near[1])});
    float past = max(p.y - ${f(R.near[1])}, 0.0), in_ = step(${f(R.far[1])}, p.y) * clamp(0.5 - (side + past * 1.1) / (1.0 + past * 2.0), 0.0, 1.0) * (1.0 - smoothstep(14.0, 54.0, past)); acc = over(acc, ${rgb('#05070b')}, in_ * 0.96 * smoothstep(0.0, 0.30, near)); acc = over(acc, ${rgb('#8d939d')}, in_ * smoothstep(0.0, 0.30, near) * (0.46 * exp(-pow2(vec2(ax * 0.0085, (p.y - 420.0) * 0.019))) + 0.20 * exp(-pow2(vec2(ax * 0.009, (p.y - 528.0) * 0.045))))); acc = over(acc, ${rgb('#dfe5ee')}, road * clamp(mix(1.1, 2.6, near) - abs(side), 0.0, 1.0) * smoothstep(0.0, 0.28, near) * 0.9);
    // the points, all alike
    if (p.y > ${f(LETTERS)} && p.y < ${f(LETTERS + CELL.h)}) {
        float at = u_head + x * ${f(1 / DEG)}, to = floor(at / 45.0 + 0.5), n = mod(to, 8.0), row = floor((n + 0.5) * ${f(1 / CELL.row)});
        vec2 c = vec2(clamp((at - to * 45.0) * ${f(DEG)} + ${f(CELL.w / 2)}, 0.5, ${f(CELL.w - 0.5)}), p.y - ${f(LETTERS)}) + vec2((n - row * ${f(CELL.row)}) * ${f(CELL.w)}, row * ${f(CELL.h)} + ${f(G.SMALL.points[1])});
        float t = texture2D(u_sheet, c * vec2(${f(1 / G.SMALL.w)}, ${f(1 / G.SMALL.h)})).r;
        acc = over(acc, ${rgb('#f3eff3')}, min(t * 1.35, 1.0) * on * (1.0 - smoothstep(152.0, 178.0, ax)));
    }
    acc = over(acc, ${rgb('#8b95a3')}, (1.0 - on) * clamp(${f(DASH.half)} + 0.5 - ax, 0.0, 1.0) * clamp(2.0 - abs(p.y - ${f(DASH.y)}), 0.0, 1.0));    // no heading: a quiet dash
    // the tape: two panels that leave the car's place open, bright beside it, a line of light along their foot and up that edge; a mark every 9 degrees, at each point a long one, past the foot and through the gap
    float v = (p.y - ${f(B.y0)}) * ${f(1 / (B.y1 - B.y0))};
    if (v > -0.05 && p.y < ${f(B.long)}) {
        float gap = (ax - ${f(B.gap[0])} - v * ${f(B.gap[1] - B.gap[0])}) * ${f(1 / Math.sqrt(1 + Math.pow((B.gap[1] - B.gap[0]) / (B.y1 - B.y0), 2)))}, foot = p.y - ${f(B.y1)}, panel = max(max(-gap, foot), ${f(B.y0)} - p.y), fade = 1.0 - smoothstep(${f(B.x0 - 76)}, ${f(B.x1)}, ax), mid = exp(-max(gap, 0.0) * 0.030);
        float in2 = clamp(0.5 - panel, 0.0, 1.0);
        acc = over(acc, mix(${rgb('#0c3146')}, ${rgb('#23aec6')}, mid * mix(1.0, 0.72, v)), in2 * mix(0.92, 1.0, mid) * fade);
        acc = over(acc, ${rgb('#4fb6cc')}, 0.45 * in2 * fade * clamp(1.5 - abs(p.y - ${f(B.y0 + 1)}), 0.0, 1.0));
        acc = over(acc, ${rgb('#62d3e4')}, fade * 0.85 * clamp(1.4 - abs(panel + 1.0), 0.0, 1.0) * step(${f(B.y0 + 3)}, p.y));
        float wide = mix(1.0, ${f(B.lean)}, v) * ${f(DEG)}, d = u_head + x / wide, m = abs(fract(d / 9.0 + 0.5) - 0.5) * 9.0 * wide, big = step(abs(fract(d / 45.0 + 0.5) - 0.5) * 45.0, 1.0);
        acc = over(acc, mix(${rgb('#9fdce6')}, ${rgb('#f3eff3')}, big), on * fade * clamp(mix(0.9, 1.7, big) - m + 0.5, 0.0, 1.0) * mix(in2 * step(0.14, v) * step(v, 0.80) * 0.60, step(0.10, v) * step(p.y, ${f(A.tip + 4)} + ax * ${f(up)}), big));      // never under the car
    }
    // the car: two faces, the left one in the light, a dark edge under it
    float o = (p.y - ${f(A.tip)} - ax * ${f(up)}) * ${f(cu)}, n = (p.y - ${f(A.notch)} - ax * ${f(low)}) * ${f(cl)}, out_ = ax - ${f(A.out)}, body = max(max(-o, n), out_), under = max(max(-o - 2.5, n - 4.0), out_ - 2.5);
    acc = over(acc, ${rgb('#1a181d')}, clamp(0.5 - under, 0.0, 1.0)); acc = over(acc, mix(${rgb('#8f878d')}, ${rgb('#cbc2c6')}, clamp(0.5 - x, 0.0, 1.0)) * mix(0.55, 1.0, on) * mix(1.0, 0.86, clamp(ax / ${f(A.out)}, 0.0, 1.0)), clamp(0.5 - body, 0.0, 1.0)); acc = over(acc, ${rgb('#f2eef0')}, 0.7 * on * clamp(1.0 - abs(o - 1.0), 0.0, 1.0) * step(out_, 0.0));
    ${OUT}
}
`;
}
function fill(c) {
    const h = headOf(c.on ? c.s.heading : null); c.U.compass = { u_bright: c.B1, u_head: [h] };
}
module.exports = { RECT, DRIVE, FOCUS, CX, DEG, CELL, POINTS, ROAD, LETTERS, BAND, ARROW, points, shader, headOf, pointOf, fill, DASH };
