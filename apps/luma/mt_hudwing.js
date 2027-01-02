'use strict';
/**
 * mt_hudwing.js - the head-up display's eighth style, iD8 Wing HUD (`id8-wing-hud`), after its owner's photo of a Sport view on the glass and their brief (1 January 2027). Pure, Node 8.
 *
 * Two wings that point to each other fill from their outer tips toward red blocks at the middle: the revs, and with the engine off the electric power (green while the brakes charge).
 * Under them two bronze lines climb from the lower corners to the gap, there the speed stands in a soft teal light; round it all four amber corners, at the top the driving mode's name.
 *
 * BMW draws its own speed limit sign and speed at x 160..352, y 322..388 (measured in mt_hud.js) and no app can take them away: the left line passes over them, a little flatter than in the
 * photo, and the speed here stands to their right. In px of the display at place (0, 0); `place` only moves it: its size is given by BMW's figures.
 *
 * All that stands still is one picture (half of it, the other half is its mirror), drawn once, 1:1, when the style is chosen: frame(). What moves is one small layer: the wings' fill.
 */
const { HEAD, f } = require('./mt_ring_shaders');
const KEY = 'id8-wing-hud';
const BOX = { x: 118, y: 120, w: 564, h: 276, cx: 400 };
/** The left wing: its corners from the outer tip on; the red block's foot and top begin; how all that crosses it leans (px a px down); the layer that fills them. */
const WING = { pts: [[214, 262], [252, 241], [378, 225], [378, 249], [371, 262]], red: 357, lean: 0.235, tip: 373, rect: [212, 223, 376, 41] };
/** How far along the wing (0..1) the red block begins: there the redline is, whatever it is set to. */
const RED_AT = (WING.red - WING.pts[0][0]) / (WING.tip - WING.pts[0][0]);
const SPEED = { cap: 38, base: 379, gap: 7, unit: 14 }, TITLE = { cap: 17, base: 160 }, GEAR = { cap: 34, base: 380, letter: 566, number: 560 };
const SIDE = { x: [176, 418], w: 210, big: [191, 18], low: [209, 12], arrow: 32 };
const HUES = { line: '#ffffff', rail: '#bfe3ff', band: '#8fc6ee', marks: '#ffe6bd', power: '#3a9dff', charge: '#35e0a0' };
const PARTS = ['revs', 'edrive'];      // what the wings can be held to; else they change with the engine

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), hex = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** The distance to a convex shape, its corners clockwise. */
const shape = (pts) => { const at = (k, m) => m.apply(null, pts.map((p) => p[k])), E = pts.map((a, i) => { const b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l, a[0], a[1]]; }); const far = (x, y) => E.reduce((d, e) => Math.max(d, (x - e[2]) * e[0] + (y - e[3]) * e[1]), -1e9); far.box = [at(0, Math.min), at(1, Math.min), at(0, Math.max), at(1, Math.max)]; return far; };
const AMBER = hex('#ffc873'), PALE = hex('#fff1d2'), BRONZE = hex('#e88a62'), WHITE = [255, 255, 255], SLATE = hex('#4f86b4'), DEEP = hex('#274a6b'), RED = hex('#ff3a24'), TEAL = hex('#18d3b0');
/** What stands still, the left half: each { d: distance, c: its colour there, a: how strong, glow: the haze round it }. Whole shapes with hard edges; the haze is thin, or it is fog on the glass. */
const pieces = () => {
    const B = BOX, L = B.x + 4, R = L + 56, T = B.y, F = B.y + B.h - 2, gold = (x) => mix(AMBER, PALE, clamp((x - L) / 56) * 0.5), line = (x) => mix(BRONZE, mix(AMBER, PALE, 0.75), clamp((x - 140) / 190)), W = shape(WING.pts), foot = (x, y) => Math.max(W(x, y), 258.6 - y), red = (x, y) => Math.max(W(x, y), (WING.red - (y - 262) * WING.lean - x) * 0.973), all = (c) => () => c;
    foot.box = [214, 258, 378, 262]; red.box = [357, 225, 378, 262];
    return [
        { d: shape([[L, T], [R, T], [R - 5, T + 4], [L, T + 4]]), c: gold, a: 1, glow: 1 }, { d: shape([[L, T], [L + 4.5, T], [L + 4.5, T + 18], [L, T + 23]]), c: gold, a: 1, glow: 1 },
        { d: shape([[L, F - 4], [R - 5, F - 4], [R, F], [L, F]]), c: gold, a: 1, glow: 1 }, { d: shape([[L, F - 23], [L + 4.5, F - 18], [L + 4.5, F], [L, F]]), c: gold, a: 1, glow: 1 },
        // the wing: blue glass, darker at its foot; a bright foot, a fine top, the outer tip lit
        { d: W, c: (x, y) => mix(SLATE, DEEP, clamp((y - 228) / 26)), a: 0.42, glow: 0 }, { d: foot, c: all(WHITE), a: 0.95, glow: 0.8 },
        { d: (x, y) => Math.max(W(x, y), -1.5 - W(x, y), y - 246), c: all(hex('#cfe9ff')), a: 0.85, glow: 0 }, { d: shape([[214, 262], [250, 242], [253, 242], [253, 251]]), c: all(WHITE), a: 0.95, glow: 0.8 },
        { d: red, c: all(RED), a: 0.9, glow: 0.8 },
        // the bronze line: a tick in the gap, the long slope over BMW's figures, the end that drops to the corner; white along its upper edge
        { d: shape([[379, 266], [381, 266.8], [376.5, 280], [372.5, 280]]), c: all(PALE), a: 1, glow: 1 },
        { d: shape([[159, 308.4], [369, 283.5], [374, 283.5], [370, 290.5], [161, 315]]), c: line, a: 1, glow: 1 }, { d: shape([[127, 341], [154, 310.6], [159.5, 308.3], [161.5, 314.5], [136.5, 341]]), c: line, a: 1, glow: 1 },
        { d: shape([[159, 308.4], [369, 283.5], [369, 285.4], [159, 310.3]]), c: all(WHITE), a: 0.9, glow: 0 },
    ];
};
let drawn = null;
const HALF = BOX.w / 2;
/** In strips of 23 rows, so that no step holds anything up; the last one leaves the picture. */
function steps() {
    if (drawn) return []; const out = Buffer.alloc(HALF * BOX.h * 4), P = pieces().map((p) => Object.assign({ box: p.d.box || [214, 225, 378, 262] }, p)), N = 23, L = [];
    for (let from = 0; from < BOX.h; from += N) L.push(() => {
        for (let j = from; j < Math.min(BOX.h, from + N); j++) { const near = P.filter((p) => BOX.y + j > p.box[1] - 8 && BOX.y + j < p.box[3] + 8); for (let i = 0; i < HALF; i++) {
            const x = BOX.x + i + 0.5, y = BOX.y + j + 0.5; let c = [0, 0, 0], a = 0; const over = (q, s) => { if (s <= 0) return; const t = s + a * (1 - s); c = c.map((v, n) => (q[n] * s + v * a * (1 - s)) / t); a = t; };
            const r = y > 308 && x > 316 ? Math.hypot((x - BOX.cx) / 84, (y - 358) / 50) : 1; if (r < 1) over(TEAL, 0.30 * (1 - r) * (1 - r));
            for (let n = 0; n < near.length; n++) { const p = near[n], q = p.box; if (!p.glow || x < q[0] - 7 || x > q[2] + 7) continue; const off = Math.hypot(Math.max(q[0] - x, x - q[2], 0), Math.max(q[1] - y, y - q[3], 0)), d = off > 7 ? 7 : Math.max(p.d(x, y), off); if (d > 0 && d < 7) over(p.c(x, y), p.glow * 0.20 * (1 - d / 7) * (1 - d / 7)); }
            for (let n = 0; n < near.length; n++) { const p = near[n], q = p.box; if (x < q[0] - 1 || x > q[2] + 1 || y < q[1] - 1 || y > q[3] + 1) continue; const d = p.d(x, y); if (d < 0.5) over(p.c(x, y), p.a * clamp(0.5 - d)); }
            if (a === 0) continue;
            const o = (j * HALF + i) * 4; out[o] = Math.round(c[0]); out[o + 1] = Math.round(c[1]); out[o + 2] = Math.round(c[2]); out[o + 3] = Math.round(a * 255);
        } }
        if (from + N >= BOX.h) drawn = out;
    });
    return L;
}
/** RGBA, as the renderer takes a picture. */
function frame() { if (!drawn) steps().forEach((s) => s()); return drawn; }

const SHADERS = {
    frame: () => HEAD + `
uniform sampler2D u_pic;
uniform vec4 u_tint;     // another colour than the picture's own: w 1
uniform float u_wing;    // 0: without the wings
void main() {
    vec2 p = v_uv * vec2(${f(BOX.w)}, ${f(BOX.h)}); vec4 t = texture2D(u_pic, vec2((${f(HALF)} - abs(p.x - ${f(HALF)})) * ${f(1 / HALF)}, v_uv.y));
    vec3 c = mix(t.rgb, u_tint.rgb * max(t.r, max(t.g, t.b)), u_tint.w); float a = t.a;
    if (u_wing < 0.5 && p.y > ${f(218 - BOX.y)} && p.y < ${f(265 - BOX.y)}) a = 0.0;
    if (a < 0.004) discard;
    gl_FragColor = vec4(c, a * u_alive);
}`,
    rev: () => { const P = WING.pts, e = (i) => { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (b[1] - a[1]) / l, y = -(b[0] - a[0]) / l; return `dot(p, vec2(${f(x)}, ${f(y)})) + ${f(-(a[0] * x + a[1] * y))}`; }, len = WING.tip - P[0][0]; return HEAD + `
uniform float u_revs;    // how far the wings are full, 0..1; under 0: not known
uniform vec2 u_zone;     // where it turns yellow, where the red block begins
uniform float u_lit;     // 8: at the redline
uniform vec3 u_look;     // y: the yellow before the red; z 0: dark, it flashes
uniform vec3 u_band;     // the fill
void main() {
    vec2 p = vec2(${f(WING.rect[0])}, ${f(WING.rect[1])}) + v_uv * u_rect.zw; p.x = ${f(BOX.cx)} - abs(p.x - ${f(BOX.cx)});
    float d = max(max(${e(0)}, ${e(1)}), max(${e(2)}, ${e(3)})) + 1.6, foot = p.x + (p.y - 262.0) * ${f(WING.lean)}, v = (foot - ${f(P[0][0])}) * ${f(1 / len)}, px = (v - u_revs) * ${f(len * 0.973)};
    float in_ = clamp(0.5 - d, 0.0, 1.0) * clamp(259.1 - p.y, 0.0, 1.0), full = in_ * clamp(0.5 - px, 0.0, 1.0) * step(0.004, u_revs), edge = in_ * clamp(1.9 - abs(px + 1.4), 0.0, 1.0) * step(0.004, u_revs);
    bool red = v >= u_zone.y;
    vec3 c = red ? vec3(1.0, 0.16, 0.07) : u_look.y > 0.5 && u_revs >= u_zone.x && v >= u_zone.x - 0.12 ? vec3(1.0, 0.70, 0.0) : u_band;
    float a = full * (red ? 1.0 : mix(0.34, 0.95, clamp(v / max(u_revs, 0.05), 0.0, 1.0)));
    if (u_lit > 7.5) { c = vec3(1.0, 0.16, 0.07); a = full * mix(0.25, 1.0, u_look.z); }
    c = mix(c, vec3(1.0), edge); a = max(a, edge);
    if (a < 0.004) discard;
    gl_FragColor = vec4(c, a * u_alive);
}`; } };

const num = (v) => typeof v === 'number' && isFinite(v), r4 = (v) => Math.round(v * 10000) / 10000;
/** How full the wings are and with what: [0..1 or -1, 'revs' | 'power' | 'charge']. red: the redline as a part of the scale, which the red block begins at. */
function fillOf(part, rpm, power, red, max) {
    const off = num(rpm) && rpm < 300, electric = part === 'edrive' || (part !== 'revs' && off && num(power));
    if (electric) return num(power) ? [r4(clamp(Math.abs(power) / 100)), power < 0 ? 'charge' : 'power'] : [-1, 'power'];
    if (!num(rpm)) return [-1, 'revs']; const v = clamp(rpm / max); return [r4(v < red ? v / red * RED_AT : RED_AT + (v - red) / Math.max(0.01, 1 - red) * (1 - RED_AT)), 'revs'];
}
/** 'Sport view', as the car names its driving mode; nothing heard: a dash. */
const NAMES = { comfort: 'Comfort', sport: 'Sport', sportind: 'Sport', sportplus: 'Sport Plus', adaptive: 'Adaptive', ecopro: 'Eco Pro', hybrid: 'Hybrid', electric: 'Electric', battery: 'Battery Control' };
const titleOf = (mode, dash) => (mode ? (NAMES[mode] || String(mode).charAt(0).toUpperCase() + String(mode).slice(1)) + ' view' : dash);
module.exports = { KEY, BOX, HALF, WING, RED_AT, SPEED, TITLE, GEAR, SIDE, HUES, PARTS, SHADERS, frame, steps, fillOf, titleOf };
