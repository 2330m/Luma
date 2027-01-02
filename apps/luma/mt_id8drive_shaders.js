'use strict';
/**
 * mt_id8drive_shaders.js - the iD8 Drive design's fragment shaders (GLSL ES 1.00). Node 8. Inside what KOMBIs were seen to take (docs/RESEARCH.md): one texture read a pixel, no
 * loops, alpha times u_alive (the watchdog). Glass, figures, ticks and signs are in R8 sheets; here they get their colours, and what moves is worked out. All that stands between
 * the wings, the song with it, is iD8 Focus's. m: the distance from the outside, the same for both wings.
 */
const G = require('./mt_id8drive_geom');
const Art = require('./mt_id8drive_art');
const { HEAD, OUT, f, rgb } = require('./mt_ring_shaders');
const Ce = require('./mt_center');
const Cp = require('./mt_compass');
const Ti = require('./mt_tint'), HUE = HEAD + Ti.GLSL;

const v2 = (a, b) => 'vec2(' + f(a) + ', ' + f(b) + ')', v3 = (c) => 'vec3(' + c.map((v) => f(v / 255)).join(', ') + ')', BLACK = [1, 3, 5];
const SEG = 'float seg2(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, q = p - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0.0, 1.0)); }\n';
/** The light on the floor, strongest under the wings. Half a step of grain, or so dark a slope shows its steps. */
const FLOOR = `vec3 floor_(vec2 p, float m) {
    if (p.y < 360.0 || p.y > 655.0 || (p.y > 598.0 && m < 392.0)) return ${v3(BLACK)};
    float a = (566.0 - p.y) * 0.0125, x = (m - 520.0) * 0.0044, k = p.y < 566.0 ? exp(-a * a) : 1.0;
    k *= 0.10 + 0.90 * exp(-x * x); k *= 1.0 - clamp((p.y - 594.0) / mix(3.0, 58.0, smoothstep(392.0, 700.0, m)), 0.0, 1.0);
    return ${v3(BLACK)} + u_floor * k + (fract(52.9829 * fract(dot(floor(p), vec2(0.06711, 0.00584)))) - 0.5) * 0.004;
}\n`;
const WIN = `uniform vec4 u_gearWin;
uniform vec4 u_holdWin;
uniform vec4 u_parkWin;
uniform vec2 u_strip;     // 1: BMW's own strip is to be seen, at its two ends; in its middle
uniform float u_note;     // 1: BMW's message has its place at the foot
#define NOTE_ vec4(740.0, 629.0, 426.0, 48.0)      // its letters reach a little into the strip, which is covered here
float win(vec2 p, vec4 r, float f) {
    if (r.z <= 0.0) return 1.0;
    vec2 q = max(r.xy - p, p - r.xy - r.zw);
    return smoothstep(-f, 0.0, max(q.x, q.y));
}\n`;
const flat = () => HEAD + `
uniform vec3 u_base;
void main() { gl_FragColor = vec4((u_base + ${v3(BLACK)}) * u_bright, u_alive); }
`;
/** The sides and the foot, with windows onto BMW's gear letter, AUTO H and the (P), and onto its strip with the row switched off; the silver shoulder outside of the wing. */
const ground = () => { const L = G.LINES.shoulder; return HEAD + Ti.FLOOR + FLOOR + WIN + `
uniform vec3 u_base;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw; float m = min(p.x, 1920.0 - p.x);
    float a = p.x > 1180.0 && (p.y < 280.0 || p.y > 640.0) ? win(p, u_gearWin, 0.01) * win(p, u_holdWin, 3.0) * win(p, u_parkWin, 3.0) : 1.0;
    if (p.y > 666.0) a *= 1.0 - (p.x < 632.0 || p.x > 1460.0 ? u_strip.x : u_strip.y);
    if (u_note > 0.5 && p.y > 620.0 && p.y < 680.0) a *= win(p, NOTE_, 2.0);      // BMW's message
    vec3 c = floor_(p, m);
    if (p.y > 572.0 && p.y < 616.0 && m < ${f(L[5] + 8)}) {
        float s = (p.y - ${f(L[6])}) * ${f((L[3] - L[1]) / (L[7] - L[6]))}, d = max(abs(p.y - ${f(L[6])}) - 1.5, m - ${f(L[2])});
        d = min(d, max(abs(m - ${f((L[1] + L[2]) / 2)} - s) * 0.64 - 4.4, max(${f(L[6] - 1.5)} - p.y, p.y - ${f(L[7] + 1.5)})));
        d = min(d, max(abs(p.y - ${f(L[7])}) - 1.5, max(${f(L[4] - 8)} - m, m - ${f(L[5])} - (${f(L[7])} - p.y))));
        c = mix(c, ${v3([128, 148, 158])}, cov(d) * clamp((m - ${f(L[0])}) * 0.0055, 0.0, 0.95));
    }
    gl_FragColor = vec4((u_base + c) * u_bright, a * u_alive);
}
`; };
/** Between the wings: the mesh (u_map under 0: none), or the phone's map, which goes into the dark at its edges; the lines along the foot. */
const scene = () => { const L = G.LINES.foot; return HUE + Ti.FLOOR + Ce.TAB_GLSL + FLOOR + `
uniform vec3 u_base;
uniform float u_map;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw; float a = 1.0, m = min(p.x, 1920.0 - p.x), e = p.y < 280.0 ? 647.0 - 0.6234 * (max(p.y, 115.0) - 115.0) : 544.0 + 0.529 * (min(p.y, 567.0) - 291.0); vec3 c = floor_(p, m);
    if (u_map > 0.5) {
        vec2 q = clamp(vec2(m - e + 2.0, min((p.y - ${f(G.OPEN.top)}) * 1.2, ${f(G.OPEN.bot)} - p.y)) * 0.026, 0.0, 1.0); q = q * q * (3.0 - 2.0 * q);
        a = 1.0 - q.x * q.y; c *= a;
    } else if (u_map > -0.5 && m > e && p.y > 112.0 && p.y < 560.0) {
        vec2 q = p - ${v2(960, G.MESH.y)}; vec3 d = abs(fract(vec3(q.x, dot(q, vec2(0.5, 0.8660254)), dot(q, vec2(0.5, -0.8660254))) * ${f(1 / G.MESH.step)} + 0.5) - 0.5) * ${f(G.MESH.step)};
        float on = clamp((p.y - 112.0) * 0.008, 0.0, 1.0) * clamp((560.0 - p.y) * 0.006, 0.0, 1.0) * clamp((m - e) * 0.014, 0.0, 1.0);
        c += ${v3([21, 28, 41])} * on * clamp(1.5 - min(d.x, min(d.y, d.z)), 0.0, 1.0);
    }
    ${Cp.sky(308, 236)}
    if (p.y > 598.0 && m < ${f(L[4] + 60)}) {
        float y = abs(p.y - ${f(L[5])}), s = m + (p.y - ${f(L[5])}), glow = (p.y - 614.0) * 0.16, g = (m - ${f((L[3] + L[4]) / 2)}) * 0.040;
        c = mix(c, ${v3([138, 156, 164])}, cov(max(y - 1.6, max(${f(L[0])} - m, s - ${f(L[1])}))));
        c = mix(c, hued(mix(${v3([140, 92, 62])}, ${v3([244, 200, 152])}, clamp((m - ${f(L[2])}) * 0.011, 0.0, 1.0))), cov(max(y - 1.6, max(${f(L[2])} - s, s - ${f(L[4])}))));
        c = mix(c, hued(${v3([255, 236, 212])}), cov(max(abs(p.y - ${f(L[5] - 2.6)}) - 4.2, max(${f(L[3] + 8)} - m - (p.y - ${f(L[5])}) * 1.5, m + (p.y - ${f(L[5])}) - ${f(L[4])}))));
        c += hued(${v3([120, 84, 58])}) * 0.6 * exp(-glow * glow) * exp(-g * g) * step(${f(L[5])}, p.y);
    }
    c = tab_(p, m, c);
    gl_FragColor = vec4((u_base + c) * u_bright, a * u_alive);
}
`; };
const glass = () => HUE + Ti.PANE + `
uniform float u_side;
uniform sampler2D u_sheet;
void main() {
    float v = texture2D(u_sheet, vec2(mix(v_uv.x, 1.0 - v_uv.x, u_side), v_uv.y)).r; if (v < 0.002) { gl_FragColor = vec4(0.0); return; }
    vec3 c = ${Ti.ramp(Art.AT, Art.ROW, 1, 'u_pane')};
    gl_FragColor = vec4(c * u_bright, clamp(v * ${f(1 / Art.CLEAR)}, 0.0, 1.0) * u_alive);
}
`;
/** A wing: metal outside, a band of fine lines, cold over the needle and glowing under it, a thin line inside. Figures and ticks are in the sheet; the figures the needle is near are bright. */
function gauge() {
    const R = G.RIM, I = G.INNER, A = G.CHARGE.arrows, edge = (q) => `soft(${f(q.high[0])} - ${f(q.high[2])} * (p.y - ${f(q.high[1])}), ${f(q.low[0])} - ${f(q.low[2])} * (${f(q.low[1])} - p.y), ${f(q.round * q.round)})`;
    const arrow = (i) => `min(seg2(q, ${v2(A[i][0] + 5, A[i][1] - 15)}, ${v2(A[i][0], A[i][1])}), seg2(q, ${v2(A[i][0], A[i][1])}, ${v2(A[i][0] - 16, A[i][1] - 6)})) - 2.0`;
    return HUE + Ti.BAND + SEG + `
uniform float u_side;
uniform vec2 u_val;      // the needle's height; 1: there is a value
uniform vec3 u_zone;     // heights: the yellow begins, the red begins, the fuel is cut (-1: no such mark)
uniform float u_hot;     // 1: in the red
uniform float u_part;    // 0 the whole sheet; the right one holds two scales: 1 the revs, 2 the electric motor's power
uniform sampler2D u_sheet;
float soft(float a, float b, float r) { float d = a - b; return 0.5 * (a + b + sqrt(d * d + r)); }
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw; float m = mix(p.x, 1920.0 - p.x, u_side), o = ${edge(R)}, n = ${edge(I)}, e = step(1.5, u_part);
    if (m > n + 22.0 && p.y > ${f(R.top + 8)}) { gl_FragColor = vec4(0.0); return; }
    float ink = texture2D(u_sheet, v_uv).r, b_ = floor(ink * 255.0 + 0.5), h_ = floor(b_ / 16.0); ink = u_part < 0.5 ? ink : mix(b_ - h_ * 16.0, h_, e) / 15.0;
    vec4 acc = vec4(0.0); float zero = ${f(G.CHARGE.zero)}, from = mix(${f(R.bot)}, zero, e), v = mix(from, u_val.x, u_val.y), over_ = v - p.y;
    if (m < o - 2.0) {
        float lit = u_val.y * (1.0 - clamp((abs(over_) - 14.0) * 0.04, 0.0, 1.0));
        acc = over(acc, mix(${v3([116, 130, 142])}, vec3(1.0), lit), ink);
        acc = over(acc, vec3(1.0), u_val.y * 0.35 * clamp(1.0 - (o - m) * 0.05, 0.0, 1.0) * cov(abs(over_) - 0.8)); ${OUT} return;
    }
    float ends = max(${f(R.top)} - p.y, p.y - ${f(R.bot)}), w = ${f(R.metal)} + 5.0 * clamp(1.0 - abs(p.y - 284.0) * 0.016, 0.0, 1.0), x = m - o - w, c = 0.78, back = e * step(zero, v), t = clamp(abs(over_) / max(abs(from - v), 1.0), 0.0, 1.0);
    float lit_ = mix(clamp(0.5 - over_, 0.0, 1.0), clamp(0.5 + over_, 0.0, 1.0), back) * mix(1.0, mix(step(p.y, zero), step(zero, p.y), back), e), under = e * step(zero, p.y), on = max(-x, m - n + ${f(G.GAP)}) * c;
    acc = over(acc, vec3(0.004, 0.006, 0.010), cov(max((m - n) * c, max(-x * c, ends + 1.0))));
    if (on < 0.5) {
        float far = clamp(over_ * 0.0042, 0.0, 1.0), line_ = abs(fract((m * 0.60 + p.y * 0.80) * 0.1408) - 0.5) * 2.0;
        vec3 cold = mix(${v3([74, 94, 110])}, ${v3([24, 36, 47])}, sqrt(far)) * mix(1.28 - 0.56 * line_, 1.0, min(far * 1.3, 0.72));
        vec3 warm = mix(mix(mix(mix(vec3(1.0), ${v3([252, 236, 200])}, seg(0.14, 8.0, t)), ${v3([222, 172, 128])}, seg(0.27, 5.5, t)), ${v3([150, 92, 74])}, seg(0.46, 4.0, t)), ${v3([64, 32, 34])}, seg(0.70, 3.3, t)) * (1.0 + (0.11 - 0.22 * line_) * clamp(t * 6.0 - 0.6, 0.0, 1.0));
        warm = hued(warm); warm = mix(warm, ${v3([255, 70, 48])}, 0.80 * u_hot);
        // under the power's zero: dark blue, and bright blue as far as the battery is charged
        cold = mix(cold, ${v3([19, 34, 51])}, under) * u_band; warm = mix(warm, mix(${v3([196, 228, 255])}, ${v3([38, 104, 172])}, clamp(t * 1.3, 0.0, 1.0)), back);
        vec3 fill = mix(cold, warm, lit_) * mix(0.34, 1.0, clamp(x * 0.030, 0.0, 1.0));
        fill = mix(fill, mix(${v3([178, 196, 206])}, ${v3([44, 34, 32])}, lit_), ink * mix(0.95, 0.80, lit_));
        acc = over(acc, fill, cov(max(on, ends + 3.0)));
        if (under > 0.5) {
            vec2 q = vec2(m, p.y); float k = back * clamp((v - zero) * ${f(1 / (G.CHARGE.foot - G.CHARGE.zero))}, 0.0, 1.0); vec3 dark = ${v3([42, 84, 132])}, blue = ${v3([36, 158, 255])};
            acc = over(acc, mix(dark, blue, max(0.55, step(0.02, k))), cov(${arrow(0)})); acc = over(acc, mix(dark, blue, step(0.34, k)), cov(${arrow(1)})); acc = over(acc, mix(dark, blue, step(0.67, k)), cov(${arrow(2)}));
        }
        acc = over(acc, vec3(0.01), e * cov(max(abs(p.y - zero - 1.0) - 4.0, on))); acc = over(acc, ${v3([92, 108, 122])}, e * cov(max(abs(p.y - zero - 1.0) - 0.8, on)));
        // yellow before the red, red from there on, a white mark where the fuel is cut
        float strip = max(abs(m - n + ${f(G.GAP + 4)}) * c - 2.4, ends + 4.0);
        acc = over(acc, ${rgb('#ffc233')}, step(0.0, u_zone.x) * cov(max(strip, max(p.y - u_zone.x, u_zone.y - p.y)))); acc = over(acc, ${rgb('#ff3b30')}, step(0.0, u_zone.y) * cov(max(strip, p.y - u_zone.y)));
        acc = over(acc, vec3(1.0), step(0.0, u_zone.z) * cov(max(max(abs(p.y - u_zone.z) - 1.2, n - 22.0 - m), m - n + ${f(G.GAP)})));
    }
    acc = over(acc, mix(mix(${v3([92, 104, 116])}, ${v3([196, 198, 196])}, clamp(1.0 - abs(p.y - 300.0) * 0.007, 0.0, 1.0)), ${v3([52, 142, 232])}, under), cov(max(abs(m - n) * c - 1.0, ends + 3.0)));
    // the needle, and its light, which goes a little over the edges
    float g = over_ * 0.16, q_ = max(m - n + 14.0, 0.0) * 0.045;
    acc = over(acc, vec3(1.0, 0.98, 0.95), u_val.y * step(0.0, x) * 0.55 * exp(-g * g) * exp(-q_ * q_)); acc = over(acc, vec3(1.0), u_val.y * cov(max(abs(over_) - 1.8, max(-x, m - n - 6.0 + abs(over_) * 3.0))));
    // the metal: silver, and glowing white as far as the band is lit; the line along the top
    vec3 metal = mix(${v3([150, 168, 174])}, ${v3([196, 210, 213])}, clamp(1.0 - abs(p.y - 250.0) * 0.005, 0.0, 1.0)); metal = mix(metal, ${v3([255, 254, 252])}, lit_ * (1.0 - back) * clamp(1.5 - t * 1.6, 0.0, 1.0)); metal *= mix(1.03, 0.90, clamp((m - o) / w, 0.0, 1.0));
    acc = over(acc, metal, cov(max(max(-x - w, x) * c, ends)));
    acc = over(acc, ${v3([142, 160, 168])}, cov(max(abs(p.y - ${f(R.top + 1.8)}) - 1.8, max(o + 4.0 - m, m - ${f(R.line)} + (p.y - ${f(R.top)})))));
    ${OUT}
}
`;
}
/** A sign of the foot in one colour. */
const icon = () => HEAD + `
uniform vec3 u_tone;
uniform sampler2D u_sheet;
void main() { gl_FragColor = vec4(u_tone * u_bright, texture2D(u_sheet, v_uv).r * u_alive); }
`;
module.exports = { flat, ground, scene, glass, gauge, icon };
