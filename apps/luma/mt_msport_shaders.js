'use strict';
/**
 * mt_msport_shaders.js - the iD7 M-Sport design's fragment shaders (GLSL ES 1.00). Node 8. No loops, alpha times u_alive (the watchdog). Rails, ticks, figures and what a needle
 * lights are in R8 sheets (mt_msport_art.js); here stand the needle, which part is lit, and the colours. A gauge reads two sheets, and only near its curve. m: the distance from
 * the outside, the same for both sides.
 */
const G = require('./mt_msport_geom');
const Ce = require('./mt_center');
const Tn = require('./mt_turn');
const { HEAD, OUT, f, rgb } = require('./mt_ring_shaders');

const v2 = (a, b) => 'vec2(' + f(a) + ', ' + f(b) + ')';
const SEG = 'float seg2(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, q = p - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0.0, 1.0)); }\n';
const WIN = `uniform vec4 u_gearWin;
uniform vec4 u_holdWin;
uniform vec4 u_parkWin;
uniform vec3 u_strip;     // 1: BMW's own strip is to be seen, at its two ends; in its middle; 1: only its street and its driving mode
uniform float u_note;     // 1: BMW's message has its place at the foot
#define NOTE_ vec4(740.0, 629.0, 426.0, 48.0)      // its letters reach a little into the strip, which is covered here
float win(vec2 p, vec4 r, float f) {
    if (r.z <= 0.0) return 1.0;
    vec2 q = max(r.xy - p, p - r.xy - r.zw);
    return smoothstep(-f, 0.0, max(q.x, q.y));
}\n`;
/** The rail's two lines on their way along the foot, and up to the middle. */
const FOOT = (() => { const L = G.LINE, B = L.bend, d = L.low - L.y; return `vec3 foot_(vec2 q, vec3 c) {
    if (q.y < ${f(L.up - 6)} || q.y > ${f(L.low + 3)} || q.x < ${f(L.x - 2)}) return c;
    float in_ = min(seg2(q, ${v2(L.x, L.y)}, ${v2(B[0], L.y)}), min(seg2(q, ${v2(B[0], L.y)}, ${v2(B[1], L.up)}) - 0.8, seg2(q, ${v2(B[1], L.up)}, ${v2(B[2], L.up)}))), low = min(seg2(q, ${v2(L.x, L.low)}, ${v2(B[0] + 2, L.low)}), min(seg2(q, ${v2(B[0] + 2, L.low)}, ${v2(B[1] + 2.5, L.up + d)}), seg2(q, ${v2(B[1] + 2.5, L.up + d)}, ${v2(B[2], L.up + d)})));
    float away = 1.0 - clamp((q.x - ${f(B[1] + 20)}) * ${f(1 / (B[2] - B[1] - 20))}, 0.0, 1.0); return mix(mix(c, vec3(0.36), cov(low - 0.85) * away), vec3(0.72), cov(in_ - 1.3) * away);
}\n`; })();
/** The dark blades, and what covers the phone's map between them: looked up, never worked out. x: how much is covered, y: how much of a blade. */
const SHADE = (() => { const S = G.SHADE; return `uniform float u_map;     // 1: the phone's map is there
uniform sampler2D u_sheet;
vec2 shade_(vec2 p) { if (p.x < ${f(S.x)} || p.x > ${f(1920 - S.x)} || p.y < ${f(S.y)} || p.y > ${f(S.y + S.h * S.cell)}) return vec2(1.0, 0.0); float v = texture2D(u_sheet, (p - ${v2(S.x, S.y)}) * ${v2(1 / (S.w * S.cell), 1 / (S.h * S.cell))}).r; return vec2(u_map > 0.5 ? min(v * 1.25, 1.0) : 1.0, clamp((v - 0.80) * 5.0, 0.0, 1.0)); }\n`; })();
/** The black ground, with windows onto BMW's gear letter, AUTO H and the (P), and onto what of its strip is to be seen; the line under the speed and the gear. */
const ground = (side) => { const B = G.BAR, M = G.MODE; return HEAD + SEG + WIN + FOOT + (side ? SHADE : '') + `
uniform vec3 u_base;
uniform float u_bar;     // 1: a line under the gear too
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw, q = vec2(min(p.x, 1920.0 - p.x), p.y);
    float a = p.x > 1180.0 && (p.y < 280.0 || p.y > 640.0) ? win(p, u_gearWin, 0.01) * win(p, u_holdWin, 3.0) * win(p, u_parkWin, 3.0) : 1.0;
    if (p.y > 666.0) a *= 1.0 - (p.x < 632.0 || p.x > 1460.0 ? u_strip.x : u_strip.y);
    if (u_note > 0.5 && p.y > 620.0 && p.y < 680.0) a *= win(p, NOTE_, 2.0);      // BMW's message
    if (p.y > 654.0 && u_strip.z > 0.5 && ((p.y > 660.0 && p.x > ${f(G.STREET[0])} && p.x < ${f(G.STREET[1])}) || (p.x > ${f(M[0])} && p.x < ${f(M[0] + M[2])} && p.y > ${f(M[1])}))) a = 0.0;
    vec3 c = foot_(q, vec3(0.0));
    if (abs(p.y - ${f(B.y)}) < 6.0 && q.x > ${f(B.x[0] - 6)} && (p.x < 960.0 || u_bar > 0.5)) {
        float s = q.x + (p.y - ${f(B.y)}) * -1.0, y = p.y - ${f(B.y)};
        float solid = max(abs(y) - 3.2, max(${f(B.x[0] + 24)} - s, s - ${f(B.x[1])})) , thin = max(abs(y) - 3.2, max(abs(s - ${f(B.x[0] + 10)}) - 7.0, 1.3 - abs(abs(s - ${f(B.x[0] + 10)}) - 3.6)));
        c = mix(c, vec3(0.97), cov(min(solid, thin))); c = mix(c, vec3(0.45), cov(max(abs(y) - 1.5, ${f(B.x[1] + 5)} - q.x)));
    }
${side ? '    vec2 s_ = shade_(p); a *= max(s_.x, min(c.r * 2.2, 1.0)); c = max(c, vec3(0.072, 0.073, 0.077) * s_.y);\n' : ''}    gl_FragColor = vec4((u_base + c) * u_bright, a * u_alive);
}
`; };
/** Between the arcs: black, or the phone's map, which goes into the dark at its edges. */
const scene = () => HEAD + SEG + FOOT + SHADE + `
uniform float u_note;     // 1: BMW's message has its place at the foot
uniform vec3 u_base;
uniform float u_tab;     // 1: the page's name stands on its dark bar
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw; float m = min(p.x, 1920.0 - p.x); vec3 c = foot_(vec2(m, p.y), vec3(0.0)); vec2 s_ = shade_(p); float a = max(s_.x, min(c.r * 2.2, 1.0)); c = max(c, vec3(0.072, 0.073, 0.077) * s_.y);
    if (u_tab > 0.5) { float y = p.y - ${f(Ce.TAB.name - 9)}, d = max(abs(y) - 19.0, abs(p.x - 960.0) - 212.0 - y * 0.7); c = mix(c, mix(vec3(0.17, 0.175, 0.19), vec3(0.06, 0.062, 0.07), clamp(y * 0.0264 + 0.5, 0.0, 1.0)), cov(d)); c = mix(c, vec3(0.78, 0.79, 0.81), cov(max(d, abs(y + 18.0) - 1.0))); a = max(a, cov(d)); }
    if (u_note > 0.5 && p.y > 620.0) { vec2 o = max(vec2(740.0, 629.0) - p, p - vec2(1166.0, 666.0)); a *= smoothstep(-2.0, 0.0, max(o.x, o.y)); }
    gl_FragColor = vec4((u_base + c) * u_bright, a * u_alive);
}
`;
/** A gauge: what of its curve is lit, the needle, and the pane's edge glowing beside it, with fine dots in it. large: an arc; else one of the small ones outside. */
function gauge(large) {
    const C = large ? G.ARC.c : G.FLANK.c, A = large ? G.ATLAS : G.SIDE, T = G.TILES;
    const where = large ? `    if (q.x < ${f(T[0].x + T[0].w)}) s = q - ${v2(T[0].x, T[0].y)}; else if (q.y < ${f(T[1].y + T[1].h)}) s = q - ${v2(T[1].x - T[1].to[0], T[1].y - T[1].to[1])};
    else if (q.x < ${f(T[2].x + T[2].w)} && q.y > ${f(T[2].y)}) s = q - ${v2(T[2].x - T[2].to[0], T[2].y - T[2].to[1])}; else { gl_FragColor = vec4(0.0); return; }` : `    s = q - ${v2(A.x, A.y)};`;
    return HEAD + `
uniform float u_side;
uniform vec4 u_ndl;      // the needle's outer end, its inner end
uniform vec4 u_ang;      // its angle; 1: there is a value; the angle the lit part begins at; 1: the battery is being charged
uniform vec3 u_zone;     // angles: up to the first one cold or empty, yellow from the second on, red from the third on
uniform vec3 u_low;      // the colour of the first
uniform float u_part;    // 0 the whole sheet; one that holds two: 1, 2
uniform sampler2D u_sheet;
uniform sampler2D u_band;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw, q = vec2(mix(p.x, 1920.0 - p.x, u_side), p.y), s;
${where}
    s *= ${v2(1 / A.w, 1 / A.h)};
    float b = texture2D(u_band, s).r * 255.0, ink = texture2D(u_sheet, s).r; if (u_part > 0.5) { float i = floor(ink * 255.0 + 0.5), h = floor(i * 0.0625); ink = (u_part > 1.5 ? h : i - h * 16.0) * 0.0666667; }
    if (b < 0.5 && ink < 0.004) { gl_FragColor = vec4(0.0); return; }
    vec4 acc = vec4(0.0); vec2 e = u_ndl.zw - u_ndl.xy; float l = max(length(e), 1.0); e /= l; vec2 n = vec2(-e.y, e.x), r = q - ${v2(C[0], C[1])}, o = q - u_ndl.xy;
    float a = atan(r.y, r.x), past = -dot(o, n); a += a < 0.0 ? 6.2831853 : 0.0; float far = a - u_ang.x, near_ = step(abs(far), 0.5);
    float on = u_ang.y * mix(step(far, 0.0), cov(past), near_), from = clamp((a - u_ang.z) * 180.0 + 0.5, 0.0, 1.0); on = mix(on * from, u_ang.y * (1.0 - on) * (1.0 - from), u_ang.w);
    vec3 red = vec3(0.84, 0.07, 0.11);
    if (b > 127.5) {
        float k = (b - 128.0) * ${f(1 / 127)}, t = dot(q - u_ndl.zw, n) * ${large ? '0.0200' : '0.05'}, glow = u_ang.y * exp(-t * t) * k * k;
        float dot_ = cov((length(fract(q * 0.125) - 0.5) - 0.30) * 8.0);
        vec3 c = red * glow * (0.34 + 0.56 * dot_) + red * 0.7 * u_ang.y * exp(-t * t) * step(0.965, k);
        acc = vec4(c, max(c.r, max(c.g, c.b)));      // light on the black, so that what is under it stays
    } else if (b > 103.5) {
        float k = (b - 104.0) * 0.0666667; vec3 c = a >= u_zone.z ? vec3(0.90, 0.09, 0.12) : vec3(1.0, 0.80, 0.07); float there = max(step(u_zone.y, a), step(u_zone.z, a)); if (a < u_zone.x) { c = u_low; there = 1.0; }
        acc = over(acc, c, k * there);
    } else {
        float k = min(b * 0.01, 1.0), white = smoothstep(0.55, 0.70, k), light = min(k, 0.5) * (1.0 - white);
        vec3 tone = mix(vec3(0.93, 0.94, 0.96), vec3(0.30, 0.66, 1.0), u_ang.w);
        acc = over(acc, tone, on * k); acc = over(acc, vec3(0.62, 0.66, 0.72), (1.0 - on) * light * 0.24);
        acc = over(acc, red, u_ang.y * near_ * (1.0 - u_ang.w) * step(0.0, past) * exp(-past * 0.045) * min(light * 2.2, 1.0) * 0.75);
    }
    // the needle, a little broader outside, with a lit upper side
    float x = dot(o, e), y = abs(past) - mix(3.1, 2.3, clamp(x / l, 0.0, 1.0)), d = max(y, max(-x, x - l)); acc = over(acc, vec3(0.0), u_ang.y * 0.55 * cov(d - 1.6)); acc = over(acc, mix(red, vec3(1.0, 0.24, 0.26), cov(abs(past - 1.2) - 0.6)), u_ang.y * cov(d));
    acc = over(acc, vec3(1.0), ink);
    ${OUT}
}
`;
}
/** The turn card (mt_turn.js) in greys with a red line under it, as BMW's M display has it. */
const turn = () => [['#0d2158', '#25272c'], ['#0a1a47', '#141518'], ['#3c74fb', '#4a4d55'], ['#2a5eea', '#33353b'], ['#4fc0fa', '#d81e2c'], ['#7f8fb8', '#82868f']].reduce((t, q) => { const a = t.split(rgb(q[0])); if (a.length !== 2) throw new Error('nothing to colour: ' + q[0]); return a.join(rgb(q[1])); }, Tn.shader());
module.exports = { ground: () => ground(false), side: () => ground(true), scene, turn, arc: () => gauge(true), flank: () => gauge(false) };
