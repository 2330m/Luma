'use strict';
/**
 * mt_mwing_shaders.js - the M-Wing design's fragment shaders (GLSL ES 1.00). Node 8. Inside what KOMBIs were seen to take (docs/RESEARCH.md): one
 * texture read a pixel, no loops, alpha times u_alive (the watchdog). Lettering and ticks are in R8 sheets (mt_mwing.js); the shaders colour them.
 */
const C = require('./mt_config');
const G = require('./mt_mwing_geom');
const { HEAD, OUT, f, rgb } = require('./mt_ring_shaders');

const v2 = (a, b) => 'vec2(' + f(a) + ', ' + f(b) + ')';
const BOX = 'float box(vec2 q, vec2 h, float r) { vec2 a = abs(q) - h + r; return length(max(a, vec2(0.0))) + min(max(a.x, a.y), 0.0) - r; }\n';
const B = G.BAND, LOW = (B.foot - B.tip) / (B.bot - B.mid), HIGH = (B.head - B.tip) / (B.mid - B.top);
/** The band's middle line at a height, and how much a level distance from it is more than a square one. m: x, from the outside of either half. */
const LINE = `vec2 line(float y) { return y > ${f(B.mid)} ? vec2(${f(B.tip)} + (y - ${f(B.mid)}) * ${f(LOW)}, ${f(1 / Math.sqrt(1 + LOW * LOW))}) : vec2(${f(B.tip)} + (${f(B.mid)} - y) * ${f(HIGH)}, ${f(1 / Math.sqrt(1 + HIGH * HIGH))}); }\n`;

/** The ground, and windows onto BMW's gear letter, AUTO H, the (P) and the hosted map. */
function ground() {
    const M = G.MAP;
    return HEAD + `
uniform vec3 u_base;
uniform vec4 u_gearWin;
uniform vec4 u_holdWin;
uniform vec4 u_parkWin;
uniform float u_map;
float win(vec2 p, vec4 r, float f) {
    if (r.z <= 0.0) return 1.0;
    vec2 q = max(r.xy - p, p - r.xy - r.zw);
    return smoothstep(-f, 0.0, max(q.x, q.y));
}
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float a = p.x > 1180.0 && (p.y < 280.0 || p.y > 640.0) ? win(p, u_gearWin, 0.01) * win(p, u_holdWin, 3.0) * win(p, u_parkWin, 3.0) : 1.0;
    if (u_map > 0.5) a *= win(p, vec4(${f(M.x)}, ${f(M.y)}, ${f(M.w)}, ${f(M.h)}), 0.01);
    gl_FragColor = vec4(u_base * u_bright, a * u_alive);
}
`;
}

/** Blue from the left, red from the right, the rails at the top and the foot; over the phone's map only their outer part, and a shade under the figures. */
function wings() {
    const N = G.WINGS, x0 = B.tip + B.half, span = N.in[0] - x0, S = G.SLASH, sx = (S[1][0] - S[0][0]) / (S[1][1] - S[0][1]), R = G.READ;
    return HEAD + LINE + `
uniform float u_map;     // 1: the phone's map lies under it
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float right = step(960.0, p.x), m = mix(p.x, 1920.0 - p.x, right);
    vec2 l = line(p.y);
    float in_ = cov((l.x + ${f(B.half)} - m) * l.y) * cov(max(${f(B.top)} - p.y, p.y - ${f(B.bot)}));
    float t = clamp((m - ${f(x0)}) / ${f(span)}, 0.0, 1.0);
    vec3 c = mix(mix(${rgb('#0b2d67')}, ${rgb('#0c2e63')}, t / 0.55), ${rgb('#010205')}, smoothstep(0.42, 1.0, t));
    vec3 r = mix(mix(${rgb('#650c13')}, ${rgb('#4e0a0f')}, t / 0.55), ${rgb('#030001')}, smoothstep(0.42, 1.0, t));
    // half a step of grain, or so wide a slope of so dark a colour shows its steps
    c = mix(c, r, right) + (fract(52.9829 * fract(dot(floor(p), vec2(0.06711, 0.00584)))) - 0.5) * 0.0045;
    vec4 acc = vec4(0.0);
    if (u_map < 0.5) {
        float end = ${f(N.in[0])} - (p.y - ${f(B.top)}) * ${f((N.in[0] - N.in[1]) / (B.bot - B.top))};
        acc = vec4(c, 1.0) * in_ * cov(m - end);
        float s = abs(m - ${f(S[0][0])} - (p.y - ${f(S[0][1])}) * ${f(sx)}) * ${f(1 / Math.sqrt(1 + sx * sx))} - 1.0;
        acc = over(acc, vec3(1.0), mix(0.24, 0.18, right) * cov(max(s, max(${f(S[0][1])} - p.y, p.y - ${f(S[1][1])}))));
    } else {
        // whole as far as the map begins, then thinner; a shade where the speed and the gear are read; the map's top and foot go into the dark
        float side = 1.0 - smoothstep(${f(G.MAP.x + 2)}, ${f(G.MAP.x + 190)}, m);
        vec2 q = vec2((p.x - mix(${f(R.speed)}, ${f(R.gear)}, right)) / mix(215.0, 165.0, right), (p.y - 300.0) / 185.0);
        float shade = 0.72 * (1.0 - smoothstep(0.35, 1.0, length(q)));
        shade = max(shade, 0.85 * (1.0 - smoothstep(0.0, 46.0, min(p.y - ${f(B.top)}, ${f(B.bot)} - p.y))));
        acc = vec4(0.0, 0.0, 0.0, shade) * in_;
        acc = over(acc, c, side * in_);
    }
    // the rails: bright outside, going out toward the middle
    float k = clamp((m - 340.0) / 605.0, 0.0, 1.0), y = min(abs(p.y - ${f(B.top)}), abs(p.y - ${f(B.bot)})) - ${f(N.rail / 2)};
    float from = p.y < 300.0 ? ${f(B.head + B.half)} : ${f(B.foot + B.half)};
    vec3 a = mix(mix(${rgb('#38b6ff')}, ${rgb('#1b78d6')}, k / 0.72), ${rgb('#0b2a5c')}, seg(0.72, 3.5714, k)), b = mix(mix(${rgb('#ff2a32')}, ${rgb('#b8181f')}, k / 0.72), ${rgb('#4a090d')}, seg(0.72, 3.5714, k));
    acc = over(acc, mix(a, b, right), mix(1.0, 0.2, seg(0.72, 3.5714, k)) * cov(max(y, max(from - m, m - ${f(N.in[0])}))));
    ${OUT}
}
`;
}

/** One gauge, blue for the speed or red for the revs: the band, its light up to the value, the yellow and the red zone, the numbers' sheet, the mark at the value. */
function gauge() {
    const H = C.CAR.holdWindow;
    return HEAD + BOX + LINE + `
uniform float u_side;    // 0 the left gauge, 1 the right one
uniform vec2 u_val;      // the height it is filled up to; 1: there is a value
uniform vec3 u_zone;     // heights: the yellow begins, the red begins, the fuel is cut (-1: no such mark)
uniform float u_num;     // numbers over this height are red
uniform float u_hot;     // 1: in the red
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    if (p.x > ${f(H.x - 1)} && p.y > ${f(H.y - 1)} && p.y < ${f(H.y + H.h + 1)}) { gl_FragColor = vec4(0.0); return; }      // BMW's AUTO H
    float m = mix(p.x, 1920.0 - p.x, u_side);
    vec2 l = line(p.y);
    float q = m - l.x, ends = max(${f(B.top)} - p.y, p.y - ${f(B.bot)}), d = max((abs(q) - ${f(B.half)}) * l.y, ends);
    vec4 acc = vec4(0.0);
    vec3 edge = mix(${rgb('#38b6ff')}, ${rgb('#ff2a32')}, u_side);
    acc = over(acc, mix(${rgb('#091629')}, ${rgb('#290709')}, u_side), cov(d));
    if (u_val.y > 0.5) {
        float k = max(max((abs(q) - ${f(B.fill)}) * l.y, u_val.x - p.y), p.y - ${f(B.bot)}), t = (${f(B.bot)} - p.y) / ${f(B.bot - B.top)};
        vec3 c = mix(mix(${rgb('#4cc9ff')}, ${rgb('#2286f5')}, t / 0.6), ${rgb('#38b6ff')}, seg(0.6, 2.5, t));
        vec3 r = mix(mix(${rgb('#ff4d3d')}, ${rgb('#e31922')}, t / 0.55), ${rgb('#ff2a32')}, seg(0.55, 2.2222, t));
        c = mix(c, mix(r, ${rgb('#ff5a46')}, 0.75 * u_hot), u_side);
        float g = max(k, 0.0);
        acc = over(acc, c, mix(0.42, 0.75, u_hot) * exp(-g * g / mix(40.0, 90.0, u_hot)) * cov(max(k - 24.0, p.y - ${f(B.bot + 2)})));
        acc = over(acc, c, 0.94 * cov(k));
    }
    // the redline, along the outer edge
    float strip = max(max(-20.0 - q, q + 12.0) * l.y, ends);
    acc = over(acc, ${rgb('#ffc21a')}, step(0.0, u_zone.x) * cov(max(strip, max(p.y - u_zone.x, u_zone.y - p.y))));
    acc = over(acc, ${rgb('#ff6a5c')}, step(0.0, u_zone.y) * cov(max(strip, p.y - u_zone.y)));
    acc = over(acc, vec3(1.0), step(0.0, u_zone.z) * cov(max(abs(p.y - u_zone.z) - 1.5, (abs(q) - ${f(B.half)}) * l.y)));
    acc = over(acc, edge, cov(abs(d + 0.25) - 1.75));
    float ink = texture2D(u_sheet, v_uv).r, red = u_side * step(q, ${f(-B.half - 4)}) * step(p.y, u_num);
    acc = over(acc, mix(${rgb('#f8fafc')}, ${rgb('#ff5a50')}, red), ink);
    if (u_val.y > 0.5) {
        float n = box(vec2(q, p.y - u_val.x), vec2(27.0, 2.5), 2.5), g = max(n, 0.0);
        acc = over(acc, vec3(1.0), 0.35 * exp(-g * g / 20.0) * cov(n - 12.0));
        acc = over(acc, vec3(1.0), cov(n));
    }
    ${OUT}
}
`;
}

/** The small bar: the fuel at the left, the oil at the right. */
function sub() {
    const S = G.SUB;
    return HEAD + `
uniform float u_side;
uniform float u_val;     // 0..1; below 0: no value
uniform vec3 u_tone;     // the bar's colour, and its sign's
uniform sampler2D u_sheet;
float seg2(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, q = p - a; return length(q - e * clamp(dot(q, e) / max(dot(e, e), 0.001), 0.0, 1.0)); }
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw, q = vec2(mix(p.x, 1920.0 - p.x, u_side), p.y), a = ${v2(S.foot[0], S.foot[1])}, b = ${v2(S.top[0], S.top[1])};
    vec4 acc = over(vec4(0.0), vec3(1.0), 0.24 * cov(seg2(q, a, b) - ${f(S.r)}));
    if (u_val >= 0.0) acc = over(acc, u_tone, cov(seg2(q, a, mix(a, b, u_val)) - ${f(S.r)}));
    vec3 c = length(q - ${v2(S.icon[0], S.icon[1])}) < 21.0 ? u_tone : ${rgb('#f8fafc')};
    acc = over(acc, c, texture2D(u_sheet, v_uv).r);
    ${OUT}
}
`;
}

/** Luma's sign: two angles like the gauges', blue and red, and a thin one inside of each. */
function emblem() {
    const E = G.EMBLEM, cs = 1 / Math.sqrt(1 + E.lean * E.lean);
    return HEAD + `
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float y = abs(p.y - ${f(E.cy)}), x = ${f(E.tip)} - y * ${f(E.lean)} - abs(p.x - 960.0), ends = y - ${f(E.high)};
    vec3 c = mix(${rgb('#38b6ff')}, ${rgb('#ff2a32')}, step(960.0, p.x));
    vec4 acc = over(vec4(0.0), c, cov(max((abs(x - 9.0) - 9.0) * ${f(cs)}, ends)));
    acc = over(acc, c, 0.45 * cov(max((abs(x - 28.0) - 3.0) * ${f(cs)}, ends)));
    ${OUT}
}
`;
}

/** The plate under the driving mode, as wide as its words; a thin line between two of them. */
function trap() {
    const T = G.TRAP;
    return HEAD + `
uniform vec2 u_wide;     // half its width at the foot (0 none); the line between two words, from the middle (999 none)
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float y = (p.y - ${f(T.y)}) / ${f(T.h)}, x = abs(p.x - ${f(T.cx)});
    float d = max((x - u_wide.x + (1.0 - y) * ${f(T.lean)}) * ${f(T.h / Math.hypot(T.h, T.lean))}, abs(p.y - ${f(T.y + T.h / 2)}) - ${f(T.h / 2)});
    vec4 acc = over(vec4(0.0), mix(${rgb('#183f87')}, ${rgb('#091b40')}, clamp(y, 0.0, 1.0)), step(1.0, u_wide.x) * cov(d));
    acc = over(acc, ${rgb('#38b6ff')}, 0.7 * step(1.0, u_wide.x) * cov(max(d, p.y - ${f(T.y + 1.5)})));
    float s = (p.x - ${f(T.cx)} - u_wide.y + (p.y - ${f(T.y + T.h / 2)}) * 0.29) * 0.96;
    acc = over(acc, vec3(1.0), 0.34 * cov(max(abs(s) - 0.8, abs(p.y - ${f(T.y + T.h / 2)}) - 9.0)));
    ${OUT}
}
`;
}

/** The speed limit: a plate with words, or a ring. */
function sign() {
    const S = G.SIGN;
    return HEAD + BOX + `
uniform float u_kind;    // 0 none, 1 the plate, 2 the ring
uniform sampler2D u_sheet;
void main() {
    vec2 q = (v_uv - 0.5) * u_rect.zw;      // the layer is moved, its middle is the sign's
    vec4 acc = vec4(0.0);
    if (u_kind > 0.5) {
        float d = u_kind < 1.5 ? box(q, ${v2(S.w / 2, S.h / 2)}, 7.0) : length(q) - 34.0;
        acc = over(acc, ${rgb('#f4f5f3')}, cov(d));
        if (u_kind < 1.5) { acc = over(acc, ${rgb('#14171c')}, cov(abs(d + 3.4) - 0.9)); acc = over(acc, ${rgb('#14171c')}, texture2D(u_sheet, v_uv).r); } else acc = over(acc, ${rgb('#d3202a')}, cov(abs(d + 4.5) - 4.0));
    }
    ${OUT}
}
`;
}

module.exports = { ground, wings, gauge, sub, emblem, trap, sign };
