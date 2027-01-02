'use strict';
/**
 * mt_compass.js - the widget `compass` of iD8 Focus and iD8 Drive, after its owner's photo of BMW's own and their brief (1 January 2027): a road that runs away between two white lines, across it a
 * gently arched tape with the points of the compass, and the car as a silver arrow in front. The tape turns under the arrow; what is round it stays clear, so the theme shows. Pure, Node 8.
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
/** The road: its half width and its height far off and near; the letters' top; the band; the arrow's tip, its ends, its notch. */
const ROAD = { far: [92, 342], near: [276, 512] }, LETTERS = 417, ARCH = 0.00015, BAND = { y0: 460, y1: 512, x0: 172, x1: 212 }, ARROW = { tip: 470, out: 56, end: [526, 550], notch: 506 }, DASH = { y: 432, half: 11 };
/** In iD8 Focus, whose wings come closer. */
const FOCUS = scaled(0.78, 445);
function points(s) { const Q = G.SMALL.points; POINTS.forEach((p, i) => s.text(F.narrow, p, Q[0] + (i % CELL.row + 0.5) * CELL.w, Q[1] + Math.floor(i / CELL.row) * CELL.h + CELL.base, CELL.cap, { align: 'center' })); }
const headOf = (h) => (num(h) ? Math.round((((h % 360) + 360) % 360) * 10) / 10 % 360 : -1);
const pointOf = (h) => (headOf(h) < 0 ? null : POINTS[Math.round(headOf(h) / 45) % 8]);
function shader() {
    const R = ROAD, B = BAND, A = ARROW, k = (R.near[0] - R.far[0]) / (R.near[1] - R.far[1]), c = 1 / Math.sqrt(1 + k * k), up = (A.end[0] - A.tip) / A.out, low = (A.end[1] - A.notch) / A.out, cu = 1 / Math.sqrt(1 + up * up), cl = 1 / Math.sqrt(1 + low * low);
    return HEAD + `
uniform float u_head;    // degrees, 0 is north; under 0: not known
uniform sampler2D u_sheet;
void main() {
    vec2 p = ${v2(RECT.x, RECT.y)} + v_uv * ${v2(RECT.w, RECT.h)}; float x = p.x - ${f(CX)}, ax = abs(x), on = step(0.0, u_head); vec4 acc = vec4(0.0);
    // the road: solid dark, so that no mesh is behind the letters, with a soft light far off, between two white lines; all of it gone in the distance, and softly on under the car
    float side = (ax - ${f(R.far[0])} - (p.y - ${f(R.far[1])}) * ${f(k)}) * ${f(c)}, near = clamp((p.y - ${f(R.far[1])}) * ${f(1 / (R.near[1] - R.far[1]))}, 0.0, 1.0), road = step(${f(R.far[1])}, p.y) * step(p.y, ${f(R.near[1])});
    float past = max(p.y - ${f(R.near[1])}, 0.0), in_ = step(${f(R.far[1])}, p.y) * clamp(0.5 - side / (1.0 + past * 2.0), 0.0, 1.0) * (1.0 - smoothstep(0.0, 52.0, past)); acc = over(acc, ${rgb('#05070b')}, in_ * 0.96 * smoothstep(0.0, 0.30, near)); acc = over(acc, ${rgb('#8d939d')}, in_ * 0.34 * smoothstep(0.0, 0.35, near) * (1.0 - smoothstep(0.35, 0.95, near)) * (1.0 - 0.6 * ax * ${f(1 / R.near[0])})); acc = over(acc, ${rgb('#dfe5ee')}, road * clamp(mix(0.6, 1.7, near) - abs(side), 0.0, 1.0) * smoothstep(0.0, 0.45, near) * 0.9);
    // the points, on the same arch as the tape: the nearest as large as it is drawn, the others a little smaller
    float q = p.y - ax * ax * ${f(ARCH)};
    if (q > ${f(LETTERS)} && q < ${f(LETTERS + CELL.h)}) {
        float at = u_head + x * ${f(1 / DEG)}, to = floor(at / 45.0 + 0.5) * 45.0, by = clamp(1.0 - abs(to - u_head) * ${f(1 / 30)}, 0.0, 1.0), size = mix(0.90, 1.0, by);
        float n = mod(floor(to / 45.0 + 0.5), 8.0), row = floor((n + 0.5) * ${f(1 / CELL.row)});
        vec2 c = vec2(clamp((at - to) * ${f(DEG)} / size + ${f(CELL.w / 2)}, 0.5, ${f(CELL.w - 0.5)}), clamp((q - ${f(LETTERS + CELL.base)}) / size + ${f(CELL.base)}, 0.5, ${f(CELL.h - 0.5)})) + vec2((n - row * ${f(CELL.row)}) * ${f(CELL.w)}, row * ${f(CELL.h)} + ${f(G.SMALL.points[1])});
        float t = texture2D(u_sheet, c * vec2(${f(1 / G.SMALL.w)}, ${f(1 / G.SMALL.h)})).r;
        acc = over(acc, mix(${rgb('#dfe4ec')}, vec3(1.0), by), t * on * (1.0 - smoothstep(150.0, 178.0, ax)));
    }
    acc = over(acc, ${rgb('#8b95a3')}, (1.0 - on) * clamp(${f(DASH.half)} + 0.5 - ax, 0.0, 1.0) * clamp(2.0 - abs(p.y - ${f(DASH.y)}), 0.0, 1.0));    // no heading: a quiet dash
    // the band, wider toward the driver; a mark every 5 degrees, a long one at each point
    float v = (q - ${f(B.y0)}) * ${f(1 / (B.y1 - B.y0))}, half_ = mix(${f(B.x0)}, ${f(B.x1)}, v);
    if (v > 0.0 && v < 1.0 && ax < half_) {
        float fade = 1.0 - smoothstep(0.70, 1.0, ax / half_), mid = exp(-ax * ax * 0.00055), top = 1.0 - smoothstep(0.0, 0.10, v);
        acc = over(acc, mix(${rgb('#0e3c50')}, ${rgb('#2fb9cc')}, mid * (1.0 - 0.35 * v)), fade * mix(0.95, 0.60, v)); acc = over(acc, ${rgb('#7fd8e4')}, top * fade * 0.55);
        float wide = mix(1.0, ${f(B.x1 / B.x0)}, v) * ${f(DEG)}, d = u_head + x / wide, m = abs(fract(d / 5.0 + 0.5) - 0.5) * 5.0 * wide, big = step(abs(fract(d / 45.0 + 0.5) - 0.5) * 45.0, 1.0);
        acc = over(acc, mix(${rgb('#8fd3de')}, vec3(1.0), big), on * fade * clamp(mix(0.8, 1.6, big) - m + 0.5, 0.0, 1.0) * mix(step(0.16, v) * step(v, 0.74) * 0.55, step(0.10, v), big));
    }
    // the car: two faces, the left one in the light, a dark edge under it
    float o = (p.y - ${f(A.tip)} - ax * ${f(up)}) * ${f(cu)}, n = (p.y - ${f(A.notch)} - ax * ${f(low)}) * ${f(cl)}, out_ = ax - ${f(A.out)}, body = max(max(-o, n), out_), under = max(max(-o, n - 7.0), out_);
    acc = over(acc, ${rgb('#26232a')}, clamp(0.5 - under, 0.0, 1.0)); acc = over(acc, mix(${rgb('#77727c')}, ${rgb('#bab4bb')}, clamp(0.5 - x, 0.0, 1.0)) * mix(0.55, 1.0, on) * mix(1.0, 0.86, clamp(ax / ${f(A.out)}, 0.0, 1.0)), clamp(0.5 - body, 0.0, 1.0)); acc = over(acc, ${rgb('#f2eef0')}, 0.7 * on * clamp(1.0 - abs(o - 1.0), 0.0, 1.0) * step(out_, 0.0));
    ${OUT}
}
`;
}
function fill(c) {
    const h = headOf(c.on ? c.s.heading : null); c.U.compass = { u_bright: c.B1, u_head: [h] };
}
module.exports = { RECT, FOCUS, CX, DEG, CELL, POINTS, ROAD, LETTERS, ARCH, BAND, ARROW, points, shader, headOf, pointOf, fill, DASH };
