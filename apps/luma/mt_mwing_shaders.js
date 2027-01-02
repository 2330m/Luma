'use strict';
/**
 * mt_mwing_shaders.js - the iD8 Road View design's fragment shaders (GLSL ES 1.00). Node 8. Inside what KOMBIs were seen to take (docs/RESEARCH.md): one
 * texture read a pixel, no loops, alpha times u_alive (the watchdog). Lettering and ticks are in R8 sheets (mt_mwing.js); the shaders colour them.
 */
const Vn = require('./mt_vinyl');
const C = require('./mt_config');
const G = require('./mt_mwing_geom');
const Art = require('./mt_mwing_art');
const { HEAD, OUT, f, rgb } = require('./mt_ring_shaders');

const v2 = (a, b) => 'vec2(' + f(a) + ', ' + f(b) + ')';
const v3 = (a, b, c) => 'vec3(' + [a, b, c].map(f).join(', ') + ')';
const v4 = (a, b, c, d) => 'vec4(' + [a, b, c, d].map(f).join(', ') + ')';
const BOX = 'float box(vec2 q, vec2 h, float r) { vec2 a = abs(q) - h + r; return length(max(a, vec2(0.0))) + min(max(a.x, a.y), 0.0) - r; }\n';
/** The corner of two edges made round, r: the distance to what is inside of both. */
const ROUND = 'float rmax(float a, float b, float r) { return min(-r, max(a, b)) + length(max(vec2(a, b) + r, vec2(0.0))); }\n';
const B = G.BAND;
/** x at a height, so far from the gauge's outer edge, over the bend and under it (mt_mwing_geom.js edge()); arms(): both arms there. */
const LINE = `vec2 arms(float y) { return vec2(${f(B.head)} - ${f(B.high)} * (y - ${f(B.top)}), ${f(B.foot)} - ${f(B.low)} * (${f(B.bot)} - y)); }
float edge(vec2 a, vec2 o) { a += o; float d = a.x - a.y; return 0.5 * (a.x + a.y + sqrt(d * d + ${f(B.round * B.round)})); }\n`;
/** The night the gauges stand in: a blue light at the left one, a red one at the right. Half a step of grain, or so dark a slope shows its steps. */
const NIGHT = `vec3 night(vec2 p) {
    vec2 a = (p - vec2(370.0, 345.0)) / vec2(400.0, 250.0), b = (p - vec2(1560.0, 345.0)) / vec2(360.0, 250.0);
    return ${rgb('#010203')} + ${rgb('#081a2b')} * exp(-dot(a, a)) + ${rgb('#24080c')} * exp(-dot(b, b)) + (fract(52.9829 * fract(dot(floor(p), vec2(0.06711, 0.00584)))) - 0.5) * 0.004;
}\n`;
/** The light under the foot, thinner and weaker toward the middle. */
const GLOW = `vec4 glow(vec2 p) {
    float right = step(960.0, p.x), m = mix(p.x, 1920.0 - p.x, right), k = (m - ${f(B.foot + 3)}) / ${f(G.WINGS.glow[2])}, h = p.y - ${f(G.WINGS.glow[0])};
    float d = max(max(-h, h - ${f(G.WINGS.glow[1] - G.WINGS.glow[0])} * (1.0 - k)), (${f(B.foot + 5)} - h * 0.36 - m) * 0.94);
    return vec4(mix(${rgb('#35a0de')}, ${rgb('#f0262f')}, right), cov(d) * clamp(1.0 - k, 0.0, 1.0) * mix(0.95, 0.12, clamp(h / 24.0, 0.0, 1.0)));
}\n`;
const SEG = 'float segd(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, q = p - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0.0, 1.0)); }\n';
const pt = (q) => v2(q[0], q[1]);

/** The night alone. */
const plain = () => HEAD + NIGHT + `
uniform vec3 u_base;
void main() { gl_FragColor = vec4((u_base + night(u_rect.xy + v_uv * u_rect.zw)) * u_bright, u_alive); }
`;
/** The night, with windows onto BMW's gear letter, AUTO H and the (P), and onto the phone's map: from one gauge to the other, in one slope that is dark at the gauges, where the figures stand, and clear in the middle; its rim goes into the dark. */
function ground() {
    const M = G.MAP, c = 1 / Math.sqrt(1 + B.low * B.low);
    return HEAD + NIGHT + LINE + `
float sm_(float x) { x = clamp(x, 0.0, 1.0); return x * x * x * (x * (x * 6.0 - 15.0) + 10.0); }
uniform vec3 u_base;
uniform vec4 u_gearWin;
uniform vec4 u_holdWin;
uniform vec4 u_parkWin;
uniform float u_map;
uniform vec2 u_strip;     // 1: BMW's own strip is to be seen, at its two ends; in its middle
uniform float u_note;     // 1: BMW's message has its place at the foot
#define NOTE_ vec4(740.0, 629.0, 426.0, 48.0)      // its letters reach a little into the strip, which is covered here
float win(vec2 p, vec4 r, float f) {
    if (r.z <= 0.0) return 1.0;
    vec2 q = max(r.xy - p, p - r.xy - r.zw);
    return smoothstep(-f, 0.0, max(q.x, q.y));
}
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float a = p.x > 1180.0 && (p.y < 280.0 || p.y > 640.0) ? win(p, u_gearWin, 0.01) * win(p, u_holdWin, 3.0) * win(p, u_parkWin, 3.0) : 1.0;
    if (p.y > ${f(G.STRIP.y)}) a *= 1.0 - (p.x < ${f(G.STRIP.left)} || p.x > ${f(G.STRIP.right)} ? u_strip.x : u_strip.y);
    if (u_note > 0.5 && p.y > 620.0 && p.y < 680.0) a *= win(p, NOTE_, 2.0);      // BMW's message
    if (u_map > 0.5 && p.x > ${f(M.x)} && p.x < ${f(M.x + M.w)} && p.y > ${f(M.y)} && p.y < ${f(M.y + M.h)}) {
        float right = step(960.0, p.x), m = mix(p.x, 1920.0 - p.x, right), el = edge(arms(p.y), ${v2(B.thin[0], B.thin[1])}), d = m - 215.0 - (el - 215.0) * 0.55;
        a = mix(0.84, 0.06, smoothstep(0.0, 1.0, (d - 150.0) / 560.0)) + (fract(52.9829 * fract(dot(floor(p), vec2(0.06711, 0.00584)))) - 0.5) * 0.012;      // a grain, or so long a slope shows its steps
        a = max(a, max(1.0 - sm_((p.y - ${f(B.top)}) / 80.0), 1.0 - sm_((${f(B.bot)} - p.y) / 60.0))); a = max(a, 1.0 - sm_((m - el) / 110.0));
        a = max(a, cov((m - el) * ${f(c)}));      // nothing of it outside of the gauges' inner lines
    }
    gl_FragColor = vec4((u_base + night(p)) * u_bright, a * u_alive);
}
`;
}
/** The night with the glass in it, as it was worked out (mt_mwing_art.js): one read, and the row of colours that it is a place on. */
const glass = () => HEAD + `
uniform vec3 u_base;
uniform vec3 u_c0;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;
uniform vec3 u_c4;
uniform vec3 u_far;      // the other side's light where the two meet: it reaches in a little
uniform float u_side;
uniform sampler2D u_sheet;
void main() {
    float v = texture2D(u_sheet, v_uv).r, x = clamp(1.0 - abs(v_uv.x - 1.0 + u_side) * u_rect.z * ${f(1 / 300)}, 0.0, 1.0);
    vec3 c = ${Art.AT.slice(1).reduce((s, v, i) => `mix(${s}, u_c${i + 1}, seg(${f(Art.AT[i])}, ${f(1 / (v - Art.AT[i]))}, v))`, 'u_c0')};
    gl_FragColor = vec4((c + (u_base + u_far * (x * x)) * clamp((${f(Art.AT[1] + 0.06)} - v) * 16.0, 0.0, 1.0)) * u_bright, u_alive);
}
`;
/** Two lines of light that reach into each other, and a beam through the sign: blue at its left, red at its right, brightest at the sign, as far as the blue line. */
function light() {
    const E = G.EMBLEM, b = G.LIGHT.blue, r = G.LIGHT.red;
    return HEAD + SEG + `
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec4 acc = vec4(0.0);
    float q = p.x - 960.0 - (${f(E.cy)} - p.y) * ${f(E.lean)}, far = clamp(1.0 - (abs(p.y - ${f(E.cy)}) - ${f(E.high - 14)}) / 165.0, 0.0, 1.0);
    vec3 c = mix(${rgb('#2f86f5')}, ${rgb('#ee2436')}, smoothstep(-14.0, 14.0, q)); far *= cov(3.0 - ((p.x - ${f(b[0][0])}) * ${f((b[1][1] - b[0][1]) / Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1]))} - (p.y - ${f(b[0][1])}) * ${f((b[1][0] - b[0][0]) / Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1]))}));      // it ends at the blue line, clear of the glass
    acc = over(acc, c, far * far * 0.36 * cov((abs(q) - ${f(E.beam)}) * 0.87)); acc = over(acc, c, far * far * 0.32 * cov((abs(abs(q) - ${f(E.beam - 1)}) - 0.5) * 0.87));
    acc = over(acc, ${rgb('#74bdee')}, cov(min(segd(p, ${pt(b[0])}, ${pt(b[1])}), segd(p, ${pt(b[1])}, ${pt(b[2])})) - 1.3)); acc = over(acc, ${rgb('#fb2c34')}, cov(segd(p, ${pt(r[0])}, ${pt(r[1])}) - 1.3));
    ${OUT}
}
`;
}
/** The lines along the top, and along the foot. */
const line = () => HEAD + `
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw; float right = step(960.0, p.x), m = mix(p.x, 1920.0 - p.x, right);
    float d = max(abs(p.y - ${f(B.top)}) - 2.0, max(${f(B.head)} - m, m - ${f(G.WINGS.top)}));
    vec4 acc = vec4(mix(${rgb('#52bdf4')}, ${rgb('#fb2c34')}, right), 1.0) * cov(d);
    ${OUT}
}
`;
/** The line along the foot with the light under it at the right, as far as BMW's letters let it: one layer. */
const foot = () => HEAD + GLOW + `
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw; float right = step(960.0, p.x), m = mix(p.x, 1920.0 - p.x, right);
    float d = max(abs(p.y - ${f(B.bot - 1)}) - 2.6, max(${f(B.foot + B.thin[1] - 4)} - m, m - mix(${f(G.LIGHT.blue[2][0])}, ${f(1920 - G.LIGHT.red[1][0])}, right)));
    vec4 acc = vec4(mix(${rgb('#52bdf4')}, ${rgb('#fb2c34')}, right), 1.0) * cov(d), g = glow(p); acc = over(acc, g.rgb, g.a * step(632.0, p.y) * step(1232.0, p.x));
    ${OUT}
}
`;
/* ---------------- the center's widgets ---------------- */
/** The glass behind them: the distance to a shape of straight edges, its corners in order; a round corner takes its two edges together. */
function shape(pts) {
    const n = pts.length, c = [pts.reduce((a, q) => a + q[0] / n, 0), pts.reduce((a, q) => a + q[1] / n, 0)];
    const edge = (i) => { const q = pts[i], w = pts[(i + 1) % n], l = Math.hypot(w[0] - q[0], w[1] - q[1]); let x = (w[1] - q[1]) / l, y = -(w[0] - q[0]) / l, d = -(x * q[0] + y * q[1]); if (x * c[0] + y * c[1] + d > 0) { x = -x; y = -y; d = -d; } return `dot(p, ${v2(x, y)}) + ${f(d)}`; };
    const used = {}, parts = []; pts.forEach((q, i) => { if (q[2]) { const k = (i + n - 1) % n; used[k] = used[i] = 1; parts.push(`rmax(${edge(k)}, ${edge(i)}, ${f(q[2])})`); } }); for (let i = 0; i < n; i++) if (!used[i]) parts.push(edge(i));
    return parts.reduce((a, q) => `max(${a}, ${q})`);
}
function pane() {
    const P = G.PANES, S = G.SLASH, slash = P.mid[1], k = (P.mid[2][0] - slash[0]) / (P.mid[2][1] - slash[1]), least = (l) => l.map(shape).reduce((a, q) => `min(${a}, ${q})`), c = 1 / Math.sqrt(1 + S.lean * S.lean);
    return HEAD + NIGHT + ROUND + SEG + `
uniform vec3 u_base;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec3 col = u_base + night(p); float d, t = clamp((p.y - 143.0) / 438.0, 0.0, 1.0);
    vec3 glass = mix(mix(${rgb(G.BLUE[0])}, ${rgb(G.BLUE[1])}, smoothstep(0.0, 0.55, t)), ${rgb(G.BLUE[2])}, smoothstep(0.55, 1.0, t));
    if (p.x - ${f(slash[0] + 5.5)} - (p.y - ${f(slash[1])}) * ${f(k)} > 0.0) d = ${least(P.right)};
    else {
        d = ${shape(P.mid)};
        if (d < 0.5) {
            // the two bands across it, clear at the top and gone toward the foot; thin lines in the glass
            float x = p.x + (p.y - 143.0) * ${f(S.lean)}, fade = clamp((${f(S.to)} - p.y) / ${f(S.to - 143)}, 0.0, 1.0);
            glass = mix(glass, ${rgb('#4f8df0')}, 0.62 * fade * cov((abs(x - ${f(S.blue[0] + S.blue[1] / 2)}) - ${f(S.blue[1] / 2)}) * ${f(c)}));
            glass = mix(glass, ${rgb('#c8254f')}, 0.66 * fade * cov((abs(x - ${f(S.red[0] + S.red[1] / 2)}) - ${f(S.red[1] / 2)}) * ${f(c)}));
            float h = ${G.HAIR.map((q) => `segd(p, ${pt(q[0])}, ${pt(q[1])})`).reduce((a, q) => `min(${a}, ${q})`)};
            glass = mix(glass, ${rgb('#6ea6ea')}, 0.42 * cov(h - 0.35));
        } else d = min(d, ${least(P.left)});
    }
    gl_FragColor = vec4(mix(col, glass, cov(d)) * u_bright, u_alive);
}
`;
}
/** Two things in one sheet, sixteen steps each: the lower half of the byte and the upper one. */
const HALVES = 'vec2 halves(float v) { v = floor(v * 255.0 + 0.5); float h = floor(v / 16.0); return vec2(v - h * 16.0, h) / 15.0; }\n';
/** Engine: two scales, segment by segment; setup: four rows of steps; sport: two slanting bars. The setup's steps lean; the one it stands at has the color, those above it are faint. What is written and the signs are in the sheet (mt_mwing.js rows()). */
function rows() {
    const R = G.ROWS, E = R.engine, U = R.setup, P = R.sport, seg_ = (E.x1 - E.x0) / 4, step_ = (U.x1 - U.x0) / 3, mid = (a) => f((a[0] + a[1]) / 2), third = (a, x) => `mix(mix(${f(a[0])}, ${f(a[1])}, step(${f((a[0] + a[1]) / 2)}, ${x})), mix(${f(a[2])}, ${f(a[3])}, step(${f((a[2] + a[3]) / 2)}, ${x})), step(${f((a[1] + a[2]) / 2)}, ${x}))`;
    return HEAD + HALVES + `
uniform float u_kind;    // 0 engine, 1 setup, 2 sport
uniform vec4 u_a;        // engine, sport: how far each is filled (-1: not known), then how urgent; setup: how many steps are lit
uniform vec4 u_b;        // setup: of how many
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw, ink = halves(texture2D(u_sheet, v_uv).r);
    vec4 acc = vec4(0.0); vec3 white = ${rgb('#f8fafc')};
    if (u_kind < 0.5) {
        float low = step(${mid([E.y[0] + 12, E.y[1] + 12])}, p.y), y = p.y - mix(${f(E.y[0])}, ${f(E.y[1])}, low), at = mix(u_a.x, u_a.y, low), hot = mix(u_a.z, u_a.w, low), x = p.x + (y - 10.0) * 0.45 - ${f(E.x0)}, n = mod(x, ${f(seg_)});
        float in_ = max(-x, x - ${f(E.x1 - E.x0)}), to = at * ${f(E.x1 - E.x0)};
        acc = over(acc, white, ink.x);
        float upper = cov(max(max(abs(y - 10.5) - 2.6, in_), 2.0 - min(n, ${f(seg_)} - n)));
        vec3 tone = hot > 1.5 ? ${rgb('#ff3b30')} : hot > 0.5 ? ${rgb('#fbb024')} : white;
        acc = over(acc, white, 0.26 * upper); acc = over(acc, tone, step(0.0, at) * upper * cov(x - to));
        acc = over(acc, low > 0.5 && x > ${f((E.x1 - E.x0) * 0.84)} ? ${rgb('#ff3148')} : white, 0.92 * cov(max(abs(y - 18.5) - 1.3, in_)));      // the scale's end is red where the coolant is too hot
        acc = over(acc, white, 0.45 * cov(max(abs(y - 10.5) - 0.8, max(${f(E.x1 - E.x0 + 6)} - x, x - ${f(E.x1 - E.x0 + 52)}))));
        acc = over(acc, white, step(0.0, at) * cov(max(abs(x - to) - 1.8, abs(y - 10.5) - 6.0)));
    } else if (u_kind < 1.5) {
        float y = ${third(U.y, 'p.y')}; vec4 pick = vec4(equal(vec4(y), ${v4(U.y[0], U.y[1], U.y[2], U.y[3])}));
        float x = p.x - ${f(U.x0)} + (p.y - y) * 0.50, n = floor(x / ${f(step_)}), r = x - n * ${f(step_)}, bar = cov(max(abs(p.y - y) - 2.7, max(-x, max(r - ${f(step_ - 6)}, -r)) * 0.89)), at = dot(u_a, pick);
        vec3 tick = mix(white, ${rgb('#f0425a')}, step(abs(n + 1.0 - at), 0.5) * (1.0 - pick.w));      // the step it stands at is red (in iD8 Focus and Drive in their color), those above it faint; not the tires', where red is a warning
        acc = over(acc, white, ink.y); acc = over(acc, tick, bar * step(n + 0.5, dot(u_b, pick)) * mix(0.30, 1.0, step(n + 0.5, at)));
    } else {
        float low = step(${mid([P.bars[0][1] + P.h, P.bars[1][1]])}, p.y); vec2 o = mix(${pt(P.bars[0])}, ${pt(P.bars[1])}, low), q = p - o; float x = q.x - (${f(P.h)} - q.y) * 0.55, at = mix(u_a.x, u_a.y, low), to = max(at, 0.0) * ${f(P.w - 14)};
        float in_ = max(max(-x, x - ${f(P.w - 12)}) * 0.88, max(-q.y, q.y - ${f(P.h)})); vec3 lit = mix(${rgb('#ff2a3c')}, ${rgb('#35c98a')}, mix(u_a.z, u_a.w, low));
        acc = over(acc, lit * 0.34, 0.9 * cov(in_)); acc = over(acc, mix(vec3(1.0), lit, 0.72) * 0.62, cov(max(in_, q.y - ${f(P.h * 0.45)})) * 0.55);
        acc = over(acc, mix(mix(lit, vec3(1.0), 0.22), lit, step(${f(P.h * 0.45)}, q.y)), cov(max(in_, x - to)));
        acc = over(acc, lit, cov(max(in_, -2.0 - in_))); acc = over(acc, white, step(0.0, at) * cov(max(abs(x - to - 2.0) * 0.88 - 2.6, in_)));
    }
    ${OUT}
}
`;
}
/** The G meter: the dot, and a line round the largest pulls so far, in 16 directions. */
function meter() {
    const M = G.METER, pick = (k) => ['a', 'b', 'c', 'd'].map((n, i) => `dot(u_${n}, vec4(equal(vec4(${k}), ${v4(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 3)})))`).join(' + ');
    return HEAD + SEG + `
uniform vec2 u_dot;      // from the middle, px; u_on 0: not known
uniform float u_on;
uniform vec4 u_a;        // the 16 distances, from the right on, clockwise
uniform vec4 u_b;
uniform vec4 u_c;
uniform vec4 u_d;
uniform sampler2D u_sheet;
float far(float k) { return ${pick('k')}; }
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw - ${v2(M.cx, M.cy)}, a = abs(p);
    vec4 acc = vec4(0.0); vec3 white = ${rgb('#f8fafc')};
    acc = over(acc, ${rgb('#6ea6ea')}, 0.55 * cov(max(min(a.x, a.y) - 0.7, max(a.x, a.y) - 92.0)));
    // brackets beside the upper and the lower figure
    float y = ${f(M.over)} - a.y, x = a.x - 67.0, bar = max(abs(y) - 2.6, max(-x, x - 84.0)), leg = max(abs(x - 84.0 - y * 0.6) * 0.86 - 2.6, max(-y - 2.6, y - 38.0));
    vec3 c = p.y < 0.0 ? (p.x < 0.0 ? ${rgb('#8fa9d8')} : ${rgb('#dfe7f6')}) : (p.x < 0.0 ? ${rgb('#1f6cf0')} : ${rgb('#3f7fc4')});
    acc = over(acc, c, max(cov(bar) * mix(0.55, 1.0, clamp(x / 84.0, 0.0, 1.0)), cov(leg)));
    if (u_on > 0.5) {
        float s = length(p) > 0.01 ? atan(p.y, p.x) / 0.39269908 : 0.0, k = floor(s), i = mod(k, 16.0), j = mod(k + 1.0, 16.0);
        vec2 u = vec2(cos(k * 0.39269908), sin(k * 0.39269908)) * far(i), w = vec2(cos((k + 1.0) * 0.39269908), sin((k + 1.0) * 0.39269908)) * far(j), e = w - u;
        float in_ = step(0.0, e.x * (p.y - u.y) - e.y * (p.x - u.x)) * step(6.0, length(u) + length(w));
        acc = over(acc, ${rgb('#050b22')}, max(0.62 * in_, 0.85 * step(6.0, length(u) + length(w)) * cov(segd(p, u, w) - 4.5))); acc = over(acc, ${rgb('#ff1f2e')}, step(6.0, length(u) + length(w)) * cov(segd(p, u, w) - 1.9));
        vec2 q = abs(p - u_dot);
        acc = over(acc, white, cov(length(q) - 8.0)); acc = over(acc, white, cov(max(min(q.x, q.y) - 1.4, abs(max(q.x, q.y) - 15.5) - 4.0)));
    }
    acc = over(acc, ${rgb('#6f9fe0')}, texture2D(u_sheet, v_uv).r);
    ${OUT}
}
`;
}
/** The tires: a car from above in the sheet's middle, units beside it; a line at each tire, green, or in its warning's colour. */
function tires() {
    const T = G.TIRES;
    return HEAD + `
uniform vec4 u_a;        // each tire: 0 fine, 1 a little low, 2 low, 3 not known
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw; float ink = texture2D(u_sheet, v_uv).r;
    float right = step(960.0, p.x), low = step(${f((T.y0[0] + T.y0[1]) / 2)}, p.y), x = mix(960.0 - p.x, p.x - 960.0, right), y = abs(p.y - mix(${f(T.y0[0])}, ${f(T.y0[1])}, low));
    float level = mix(mix(u_a.x, u_a.y, right), mix(u_a.z, u_a.w, right), low);
    vec4 acc = vec4(0.0); vec3 pale = ${rgb('#e8eefb')};
    if (x < 68.0) acc = over(acc, mix(${rgb('#16264f')}, ${rgb('#a5dcf5')}, clamp((ink - 0.2) * 1.25, 0.0, 1.0)), clamp(ink * 5.0, 0.0, 1.0));
    else acc = over(acc, pale, 0.9 * ink);
    // a warning stands on a dark plate: its red was not to be read on the red stripe (in the car, 1 January 2027)
    vec2 q = abs(vec2(x - 172.0, p.y - mix(${f(T.y0[0])}, ${f(T.y0[1])}, low) + 15.0)) - vec2(28.0, 15.0); float plate = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 6.0;
    acc = over(acc, ${rgb('#060912')}, step(0.5, level) * step(level, 2.5) * 0.94 * cov(plate));
    acc = over(acc, pale, cov(max(y - 1.5, max(73.0 - x, x - 137.0))));
    acc = over(acc, level > 2.5 ? ${rgb('#8b95a3')} : level > 1.5 ? ${rgb('#ff3b30')} : level > 0.5 ? ${rgb('#fbb024')} : ${rgb('#a9e34b')}, cov(max(y - 2.0, max(141.0 - x, x - 199.0))));
    ${OUT}
}
`;
}
/** The song's cover with a thin edge; without one, or with nothing playing, the record. */
const media = () => HEAD + Vn.GLSL + `
uniform float u_on;      // 1: there is a cover
uniform sampler2D u_cover;
void main() {
    vec2 q = (v_uv - 0.5) * u_rect.zw; vec3 c;
    if (u_on > 0.5) c = texture2D(u_cover, v_uv).rgb;
    else c = vinyl_(q, u_rect.z, ${Vn.of('#ff2a3c')}, ${Vn.of('#3466dc')});
    c = mix(c, ${rgb('#9db9ee')}, 0.8 * step(${f(G.MEDIA.w / 2 - 2)}, max(abs(q.x), abs(q.y))));
    gl_FragColor = vec4(c * u_bright, u_alive);
}
`;
/** The light under the foot, as far down as it goes. */
const glow = () => HEAD + GLOW + `
void main() { vec4 acc = glow(u_rect.xy + v_uv * u_rect.zw); acc.rgb *= acc.a; ${OUT} }
`;

/** The notch at the top: black, with a dim bevel round it; a small sign at each side of the name. Over the map it is smaller, and the name stands under it. */
function notch() {
    const N = G.NOTCH, k = (N.half - N.foot) / N.h;
    return HEAD + ROUND + `
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float m = abs(p.x - 960.0), a = (m - ${f(N.half)} + p.y * ${f(k)}) * ${f(1 / Math.sqrt(1 + k * k))}, b = p.y - ${f(N.h)}, d = rmax(a, b, ${f(N.round)});
    // the bevel: its foot a little brighter than its sides, and darker outward
    vec3 c = mix(mix(${rgb('#11131a')}, ${rgb('#16171d')}, step(a, b)), ${rgb('#090a10')}, clamp(d / ${f(N.rim)}, 0.0, 1.0));
    vec4 acc = over(vec4(0.0), c, cov(d - ${f(N.rim)}) * smoothstep(-10.0, 60.0, p.y));
    acc = over(acc, ${rgb('#010102')}, cov(d));
    ${OUT}
}
`;
}

/** The sign before the range, from its sheet. */
/** The M: a light blue leg, the V between in a deep blue, a red leg. u_fold: how far from the middle the folds are. */
const mark = () => HEAD + `
uniform vec4 u_part;
uniform float u_fold;
uniform sampler2D u_sheet;
void main() {
    float x = v_uv.x - 0.5; vec3 c = x < -u_fold ? ${rgb('#4fc0fa')} : x > u_fold ? ${rgb('#ff2a36')} : ${rgb('#2f6bf2')};
    gl_FragColor = vec4(c * mix(1.12, 0.88, v_uv.y) * u_bright, texture2D(u_sheet, u_part.xy + v_uv * u_part.zw).r * u_alive);
}
`;
/** A part of the sheet of small things (G.SMALL) in one colour: the arrow and pump. */
const ink = () => HEAD + `
uniform vec3 u_tone;
uniform vec4 u_part;     // where it is in the sheet
uniform sampler2D u_sheet;
void main() { gl_FragColor = vec4(u_tone * u_bright, texture2D(u_sheet, u_part.xy + v_uv * u_part.zw).r * u_alive); }
`;

/**
 * One gauge, blue for the speed or red for the revs. Under the value it is bright over its whole breadth; a silver bar stands at the value; over it there are
 * the bright line outside, the ticks, the yellow and the red zone, and the dark band. The two numbers next to the value are white.
 */
function gauge() {
    const H = C.CAR.holdWindow, step_ = (G.SCALE.zero - G.SCALE.full) / 8, part = (r) => `max(edge(arm, ${pt(r[0])}) - m, m - edge(arm, ${pt(r[1])})) * ${f(B.cos)}`;
    return HEAD + ROUND + LINE + `
uniform float u_side;    // 0 the left gauge, 1 the right one
uniform vec2 u_val;      // the height it is filled up to; 1: there is a value
uniform vec3 u_zone;     // heights: the yellow begins, the red begins, the fuel is cut (-1: no such mark)
uniform float u_hot;     // 1: in the red
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    if (p.x > ${f(H.x - 1)} && p.y > ${f(H.y - 1)} && p.y < ${f(H.y + H.h + 1)}) { gl_FragColor = vec4(0.0); return; }      // BMW's AUTO H
    float m = mix(p.x, 1920.0 - p.x, u_side), v = mix(2000.0, u_val.x, u_val.y);
    vec2 arm = arms(p.y);
    float o = edge(arm, vec2(0.0)) - m, i = m - edge(arm, ${pt(B.all)}) - max(p.y - ${f(B.bot - 15)}, 0.0) * 1.5;      // outside of it, inside of it; at the foot it runs out into the line there
    vec4 acc = vec4(0.0);
    if (i > 40.0) { gl_FragColor = acc; return; }
    acc = over(acc, mix(${rgb('#52bdf4')}, ${rgb('#fb2c34')}, u_side), cov(max(abs(rmax((edge(arm, ${pt(B.thin)}) - m) * ${f(B.cos)}, ${f(B.top)} - p.y, ${f(G.WINGS.corner)})) - 1.35, p.y - ${f(B.bot)})));      // the thin line inside of it
    vec3 bright = mix(${rgb('#52bdf4')}, mix(${rgb('#fb2c34')}, ${rgb('#ff5a4c')}, u_hot), u_side);
    float ink = texture2D(u_sheet, v_uv).r;
    if (o > 8.0) {
        float mark = ${f(G.SCALE.zero)} - floor((${f(G.SCALE.zero)} - p.y) / ${f(step_)} + 0.5) * ${f(step_)};
        acc = over(acc, mix(mix(${rgb('#78aff6')}, ${rgb('#fb757d')}, u_side), vec3(1.0), step(abs(mark - v), ${f(step_ - 0.5)})), ink);
    }
    float ends = max(${f(B.top)} - p.y, p.y - ${f(B.bot)}), up = max(ends, p.y - v + 7.0), all_ = max(max(o, i) * ${f(B.cos)}, ends);
    if (p.y < v + 7.0) {
        // over the value. Dark as far as the wing's own thin line, which is drawn under this one; round the silver bar over the whole breadth
        acc = over(acc, ${rgb('#01040a')}, cov(max(max(o, m - edge(arm, ${v2(B.thin[0] - 4, B.thin[1] - 4)})) * ${f(B.cos)}, ends))); acc = over(acc, ${rgb('#010306')}, cov(max(all_, abs(p.y - v) - 7.0)));
        vec3 band = mix(mix(${rgb('#15337c')}, ${rgb('#1b4cab')}, clamp((560.0 - p.y) / 330.0, 0.0, 1.0)), mix(mix(${rgb('#4e0c17')}, ${rgb('#67101e')}, clamp((520.0 - p.y) / 250.0, 0.0, 1.0)), ${rgb('#8e1420')}, u_hot), u_side);
        acc = over(acc, band, cov(max(${part(B.band)}, up)));
        acc = over(acc, bright, cov(max(${part(B.line)}, up)));
        float strip = max((abs(m - edge(arm, ${pt(B.zone)})) - 2.0) * ${f(B.cos)}, max(up, ${f(G.SCALE.full)} - p.y));
        acc = over(acc, ${rgb('#ffd21f')}, step(0.0, u_zone.x) * cov(max(strip, max(p.y - u_zone.x, u_zone.y + 4.0 - p.y))));
        acc = over(acc, ${rgb('#f5841f')}, step(0.0, u_zone.y) * cov(max(strip, p.y - u_zone.y)));
        acc = over(acc, vec3(1.0), 0.9 * step(0.0, u_zone.z) * cov(max(max(abs(p.y - u_zone.z) - 1.0, ${part([[14, 10], [25, 21]])}), up)));
        if (o <= 8.0) acc = over(acc, mix(bright, ${rgb('#fb757d')}, u_side), ink * cov(up));
    }
    // under it
    if (u_val.y > 0.5) {
        vec3 c = mix(${rgb('#42c0fd')}, mix(${rgb('#ff272e')}, ${rgb('#ff4a38')}, u_hot), u_side);
        c = mix(c, vec3(1.0), 0.28 * clamp(1.0 - (p.y - v - 7.0) / 30.0, 0.0, 1.0));
        if (p.y > v) { float k = max(all_, v + 7.0 - p.y), g = max(k, 0.0); acc = over(acc, c, mix(0.0, 0.45, u_hot) * exp(-g * g / 40.0) * cov(ends)); acc = over(acc, c, cov(k)); }
        acc = over(acc, mix(${rgb('#fbfbf9')}, ${rgb('#c9cacd')}, clamp((p.y - v + 4.0) / 8.0, 0.0, 1.0)), cov(max(max(o - 3.0, i - 1.0) * ${f(B.cos)}, abs(p.y - v) - 3.4)));
    }
    ${OUT}
}
`;
}

/** The small bar in four parts with a thin line beside it: the fuel at the left, the oil at the right, whose line is blue where it is cold and red where it is too hot. */
function sub() {
    const S = G.SUB, h = S.foot[1] - S.top[1], k = (S.top[0] - S.foot[0]) / h, c = 1 / Math.sqrt(1 + k * k);
    return HEAD + `
uniform float u_side;
uniform float u_val;     // 0..1; below 0: no value
uniform vec3 u_tone;     // the bar's colour, and its sign's
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw; float m = mix(p.x, 1920.0 - p.x, u_side);
    float u = (${f(S.foot[1])} - p.y) / ${f(h)}, x = m - ${f(S.foot[0])} - (${f(S.foot[1])} - p.y) * ${f(k)}, ends = max(${f(S.top[1])} - p.y, p.y - ${f(S.foot[1])});
    float gap = abs(fract(u * 4.0 + 0.5) - 0.5) * ${f(h / 4)}, bar = cov(max((abs(x) - ${f(S.half)}) * ${f(c)}, ends)) * (u > 0.1 && u < 0.9 ? clamp(gap - 1.0, 0.0, 1.0) : 1.0);
    vec4 acc = vec4(0.0);
    acc = over(acc, mix(${rgb('#3f4145')}, ${rgb('#66686c')}, clamp(2.0 - u * 1.6, 0.0, 1.0)), bar);
    acc = over(acc, u_tone * mix(0.72, 1.0, clamp(u * 4.5, 0.0, 1.0)), bar * step(0.0, u_val) * cov((u - u_val) * ${f(h)}));
    vec3 line_ = mix(${rgb('#d9dadd')}, u > 0.911 ? ${rgb('#ff3138')} : u < 0.11 ? ${rgb('#5cc6fb')} : ${rgb('#d9dadd')}, u_side);
    acc = over(acc, line_, cov(max((abs(x + 14.0) - 1.7) * ${f(c)}, ends)));
    vec3 ink = length(vec2(m, p.y) - ${v2(S.icon[0], S.icon[1])}) < 23.0 ? mix(u_tone, ${rgb('#7cc4f2')}, u_side * step(0.95, u_tone.r * u_tone.g)) : ${rgb('#f8fafc')};
    acc = over(acc, ink, texture2D(u_sheet, v_uv).r);
    ${OUT}
}
`;
}

/** The plate with the driving mode: leaning parts side by side. */
function trap(top, foot) {
    const T = G.TRAP, k = T.lean / T.h;
    return HEAD + `
uniform vec4 u_parts;    // where the parts begin and the last one ends, at the foot; the same twice: no such part
float part(float x, float a, float b) { return b - a < 1.0 ? 99.0 : max(a + ${f(T.gap / 2)} - x, x - b + ${f(T.gap / 2)}) * ${f(1 / Math.sqrt(1 + k * k))}; }
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float x = p.x - (${f(T.y + T.h)} - p.y) * ${f(k)}, y = (p.y - ${f(T.y)}) / ${f(T.h)};
    float d = max(min(part(x, u_parts.x, u_parts.y), min(part(x, u_parts.y, u_parts.z), part(x, u_parts.z, u_parts.w))), abs(p.y - ${f(T.y + T.h / 2)}) - ${f(T.h / 2)});
    vec4 acc = over(vec4(0.0), mix(${rgb(top || '#0a1a42')}, ${rgb(foot || '#173a80')}, clamp(y, 0.0, 1.0)), cov(d));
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
        float d = u_kind < 1.5 ? box(q, ${v2(S.w / 2, S.h / 2)}, 7.0) : length(q) - 30.0;
        acc = over(acc, ${rgb('#f4f5f3')}, cov(d));
        if (u_kind < 1.5) { acc = over(acc, ${rgb('#14171c')}, cov(abs(d + 3.4) - 0.9)); acc = over(acc, ${rgb('#14171c')}, texture2D(u_sheet, ${v2(G.SMALL.sign[0] / G.SMALL.w, G.SMALL.sign[1] / G.SMALL.h)} + v_uv * ${v2(G.SMALL.sign[2] / G.SMALL.w, G.SMALL.sign[3] / G.SMALL.h)}).r); } else acc = over(acc, ${rgb('#d3202a')}, cov(abs(d + 4.5) - 4.0));
    }
    ${OUT}
}
`;
}

module.exports = { foot, turn: () => require('./mt_turn').shader(), shape, glow, notch, mark, ink, plain, ground, glass, light, line, gauge, sub, trap, sign, pane, rows, meter, tires, media };
