'use strict';
/**
 * mt_gallery_shaders.js - the iD8 Focus design's fragment shaders (GLSL ES 1.00). Node 8. Inside what KOMBIs were seen to take (docs/RESEARCH.md): one texture read a
 * pixel, no loops, alpha times u_alive (the watchdog). Glass, lettering and signs are in R8 sheets; here they get their colours, and what moves is worked out.
 * m: the distance from the outside, the same for both wings.
 */
const G = require('./mt_gallery_geom');
const MwG = require('./mt_mwing_geom');
const Art = require('./mt_gallery_art');
const { HEAD, OUT, f, rgb } = require('./mt_ring_shaders');
const MwS = require('./mt_mwing_shaders');
const Tn = require('./mt_turn');
const { shape } = MwS;

const v2 = (a, b) => 'vec2(' + f(a) + ', ' + f(b) + ')', v3 = (c) => 'vec3(' + c.map((v) => f(v / 255)).join(', ') + ')';
const ROUND = 'float rmax(float a, float b, float r) { return min(-r, max(a, b)) + length(max(vec2(a, b) + r, vec2(0.0))); }\n';
/** How far it is to the next line of the mesh. */
const MESH = `float mesh(vec2 p) { vec2 q = p - ${v2(960, G.MESH.y)}; vec3 d = abs(fract(vec3(q.x, dot(q, vec2(0.5, 0.8660254)), dot(q, vec2(0.5, -0.8660254))) * ${f(1 / G.MESH.step)} + 0.5) - 0.5) * ${f(G.MESH.step)}; return min(d.x, min(d.y, d.z)); }\n`;
/** The blue light on the floor behind the wings, and the dark that they throw on it. Half a step of grain, or so dark a slope shows its steps. */
const FLOOR = `vec3 ground_(vec2 p) {
    if (p.y < 380.0 || p.y > 649.0 || (p.y > 594.0 && abs(p.x - 960.0) > 460.0)) return ${v3([2, 3, 5])};      // its light does not reach there
    float x = (p.x - 960.0) * ${f(1 / 560)}, a = (552.0 - p.y) * ${f(1 / 76)}, m = min(p.x, 1920.0 - p.x), wide = exp(-x * x);
    float k = p.y < 552.0 ? exp(-a * a) : 1.0 - 0.30 * clamp((p.y - 552.0) * ${f(1 / 40)}, 0.0, 1.0);
    k *= (0.20 + 0.80 * wide) * (1.0 - clamp((p.y - 592.0) * mix(0.5, 0.0179, smoothstep(500.0, 760.0, m)), 0.0, 1.0));
    k *= 1.0 - 0.62 * clamp((p.y - 572.0) * 0.07, 0.0, 1.0) * clamp(1.0 - abs(m - 620.0) * 0.0125 + 0.6, 0.0, 1.0);
    return ${v3([2, 3, 5])} + ${v3([37, 67, 95])} * k + (fract(52.9829 * fract(dot(floor(p), vec2(0.06711, 0.00584)))) - 0.5) * 0.004;
}\n`;
const WIN = `uniform vec4 u_gearWin;
uniform vec4 u_holdWin;
uniform vec4 u_parkWin;
uniform vec2 u_strip;     // 1: BMW's own strip is to be seen, at its two ends; in its middle
float win(vec2 p, vec4 r, float f) {
    if (r.z <= 0.0) return 1.0;
    vec2 q = max(r.xy - p, p - r.xy - r.zw);
    return smoothstep(-f, 0.0, max(q.x, q.y));
}\n`;
const flat = () => HEAD + `
uniform vec3 u_base;
void main() { gl_FragColor = vec4((u_base + ${v3([2, 3, 5])}) * u_bright, u_alive); }
`;
/** The sides and the foot, with windows onto BMW's gear letter, AUTO H and the (P), and onto its strip with the row switched off. */
const ground = () => HEAD + FLOOR + WIN + `
uniform vec3 u_base;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float a = p.x > 1180.0 && (p.y < 280.0 || p.y > 640.0) ? win(p, u_gearWin, 0.01) * win(p, u_holdWin, 3.0) * win(p, u_parkWin, 3.0) : 1.0;
    if (p.y > 666.0) a *= 1.0 - (p.x < 632.0 || p.x > 1460.0 ? u_strip.x : u_strip.y);
    gl_FragColor = vec4((u_base + ground_(p)) * u_bright, a * u_alive);
}
`;
/** Between the wings: the mesh, which goes out before it reaches their outer sides, or the phone's map, which goes into the dark at its edges. */
const scene = () => HEAD + FLOOR + MESH + `
uniform vec3 u_base;
uniform float u_map;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw; float a = 1.0, m = min(p.x, 1920.0 - p.x);
    // under the large panes: nobody sees it
    if (p.y > 166.0 && p.y < 560.0 && p.y > 137.0 + (m - 516.0) * 1.5368 && p.y < 560.0 - max(m - 690.0, 0.0) * 1.1 && m > 600.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, u_alive); return; }
    vec3 c = ground_(p);
    if (u_map > 0.5) {
        vec2 q = clamp(vec2(m - ${f(G.OPEN.x)}, min((p.y - ${f(G.OPEN.top)}) * 1.3, ${f(G.OPEN.bot)} - p.y)) * ${f(1 / 46)}, 0.0, 1.0); q = q * q * (3.0 - 2.0 * q);
        a = 1.0 - q.x * q.y; c *= a;
    } else {
        float on = clamp((m - 590.0) * 0.006, 0.0, 1.0) * clamp((p.y - 100.0) * 0.010, 0.0, 1.0) * clamp((590.0 - p.y) * 0.0055, 0.0, 1.0);
        if (on > 0.0) c += ${v3([36, 36, 48])} * on * clamp(1.5 - mesh(p), 0.0, 1.0);
    }
    gl_FragColor = vec4((u_base + c) * u_bright, a * u_alive);
}
`;
/** A wing's glass as it was worked out, and the bright edge along its inner side. */
const glass = () => HEAD + ROUND + `
uniform float u_side;
uniform sampler2D u_sheet;
void main() {
    vec2 uv = vec2(mix(v_uv.x, 1.0 - v_uv.x, u_side), v_uv.y), p = ${v2(G.GLASS.x, G.GLASS.y)} + uv * u_rect.zw;
    float v = texture2D(u_sheet, uv).r; if (v < 0.002 && p.x < 528.0) { gl_FragColor = vec4(0.0); return; }
    float a = clamp(v * ${f(1 / Art.CLEAR)}, 0.0, 1.0);
    vec3 c = ${Art.AT.slice(1).reduce((s, v, i) => `mix(${s}, ${v3(Art.ROW[i + 1])}, seg(${f(Art.AT[i])}, ${f(1 / (v - Art.AT[i]))}, v))`, v3(Art.ROW[0]))};
    if (p.x > 528.0) {
        float d = ${shape(G.PANES.large)}, l = cov(abs(d + 0.9) - 1.3) * clamp((p.y - 150.0) * 0.012, 0.0, 1.0) * clamp((558.0 - p.y) * 0.016, 0.0, 1.0) * step(8.0, p.x - 528.0 - max(p.y - 470.0, 0.0) * 0.66);
        c = mix(c, mix(${rgb('#8e8d92')}, ${rgb('#a39a94')}, clamp((p.y - 200.0) * 0.004, 0.0, 1.0)), l); a = max(a, l);
    }
    gl_FragColor = vec4(c * u_bright, a * u_alive);
}
`;
/** A scale: metal round it, the band with its mesh, slate blue over the needle and warm under it, the needle's light. The figures are in the sheet; the ones the needle is near are bright. */
function gauge() {
    const R = G.RIM, I = G.INNER, M = G.MARKS, low = (M[0] - M[4]) / 4, high = M[5] - M[6];
    const edge = (q) => `soft(${f(q.high[0])} - ${f(q.high[2])} * (p.y - ${f(q.high[1])}), ${f(q.low[0])} - ${f(q.low[2])} * (${f(q.low[1])} - p.y), ${f(q.round * q.round)})`;
    return HEAD + MESH + `
uniform float u_side;
uniform vec2 u_val;      // the needle's height; 1: there is a value
uniform vec3 u_zone;     // heights: the yellow begins, the red begins, the fuel is cut (-1: no such mark)
uniform float u_hot;     // 1: in the red; with the electric motor's scale: READY stands there
uniform float u_part;    // 0 the whole sheet; the right one holds two scales: 1 the revs, 2 the electric motor's power
uniform sampler2D u_sheet;
float soft(float a, float b, float r) { float d = a - b; return 0.5 * (a + b + sqrt(d * d + r)); }
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw; float m = mix(p.x, 1920.0 - p.x, u_side), o = ${edge(R)}, n = ${edge(I)};
    // outside of the metal, and inside of the figures, there is nothing
    if (m < o - 1.5 || (m > n + mix(150.0, 230.0, step(1.5, u_part) * u_hot) && p.y > 142.0 && p.y < 560.0)) { gl_FragColor = vec4(0.0); return; }
    vec4 acc = vec4(0.0); float ends = max(${f(R.top)} - p.y, p.y - ${f(R.bot)}), up = step(p.y, ${f(M[4] - high / 2)}), w = mix(${f(R.metal[1])}, ${f(R.metal[0])}, clamp((330.0 - p.y) * 0.02, 0.0, 1.0)), v = mix(${f(R.bot + 8)}, u_val.x, u_val.y), x = m - o - w, c = 0.78;
    float e = step(1.5, u_part), zero = ${f(G.POWER.y[0])}, from = mix(${f(R.bot)}, zero, e), over_ = v - p.y, in_ = max(max(-x, m - n + 3.0) * c, max(ends + 3.0, -1.0));
    if (x > -40.0 && m < n + 26.0) {
        float back = e * step(zero, v), t = clamp(abs(over_) / max(abs(from - v), 1.0), 0.0, 1.0), lit_ = mix(clamp(0.5 - over_, 0.0, 1.0), clamp(0.5 + over_, 0.0, 1.0), back) * mix(1.0, mix(step(p.y, zero), step(zero, p.y), back), e);
        vec3 cold = mix(${v3([68, 97, 124])}, ${v3([26, 40, 56])}, clamp(over_ * 0.0045, 0.0, 1.0));
        vec3 warm = mix(mix(mix(${v3([247, 236, 226])}, ${v3([224, 189, 156])}, seg(0.0, 3.2, t)), ${v3([180, 128, 94])}, seg(0.30, 2.9, t)), ${v3([104, 53, 48])}, seg(0.62, 2.7, t));
        warm = mix(warm, ${v3([255, 74, 52])}, 0.55 * u_hot * (1.0 - e)); warm = mix(warm, mix(${v3([226, 234, 242])}, ${v3([122, 140, 158])}, t), back); cold = mix(cold, ${v3([22, 32, 45])}, e * step(zero, p.y));
        vec3 fill = mix(cold, warm, lit_) * mix(0.42, 1.0, clamp(x * 0.036, 0.0, 1.0));
        fill += vec3(0.16, 0.15, 0.145) * clamp(1.5 - mesh(vec2(m, p.y)), 0.0, 1.0);
        acc = over(acc, vec3(0.008, 0.012, 0.02), cov(max((m - n) * c, max(-x * c, ends + 2.0))));
        acc = over(acc, fill, cov(in_));
        // where the battery is charged: three angles that point down
        float s = p.y - 526.0, r_ = s - floor(s / 20.0) * 20.0, q = abs(x - (n - o - w) * 0.5);
        acc = over(acc, mix(${v3([150, 158, 170])}, ${v3([44, 50, 60])}, lit_ * back), e * 0.85 * step(0.0, s) * step(s, 60.0) * cov(max(abs(r_ - 14.0 + q * 0.8) * 0.78 - 1.5, q - 10.0)));
        // a tick at each mark but the first and the last
        float near = mix(abs(fract((p.y - ${f(M[4])}) * ${f(1 / low)} + 0.5) - 0.5) * ${f(low)}, abs(fract((p.y - ${f(M[5])}) * ${f(1 / high)} + 0.5) - 0.5) * ${f(high)}, up);
        if (e > 0.5) near = min(min(abs(p.y - ${f(G.POWER.y[0])}), abs(p.y - ${f(G.POWER.y[1])})), min(abs(p.y - ${f(G.POWER.y[2])}), abs(p.y - ${f(G.POWER.y[3])})));
        acc = over(acc, mix(${v3([196, 206, 216])}, ${v3([44, 36, 32])}, lit_), 0.92 * cov(max(near - 1.6, max(max(-x, x - mix(${f(G.TICK)}, 200.0, e * step(abs(p.y - zero), 4.0))), max(max(130.0 - p.y, p.y - 560.0), m - n + 4.0)))));
        // yellow before the red, red from there on, a white mark where the fuel is cut
        float strip = max(abs(m - n + 7.5) * c - 2.4, ends + 5.0);
        acc = over(acc, ${rgb('#ffcf33')}, step(0.0, u_zone.x) * cov(max(strip, max(p.y - u_zone.x, u_zone.y - p.y)))); acc = over(acc, ${rgb('#ff3b30')}, step(0.0, u_zone.y) * cov(max(strip, p.y - u_zone.y)));
        acc = over(acc, vec3(1.0), step(0.0, u_zone.z) * cov(max(max(abs(p.y - u_zone.z) - 1.2, n - 16.0 - m), m - n + 3.0)));
        acc = over(acc, mix(${v3([88, 98, 114])}, ${v3([176, 187, 202])}, clamp(1.0 - abs(p.y - 330.0) * 0.006, 0.0, 1.0)), cov(max(abs(m - n) * c - 0.9, ends + 3.0)));
        // the needle, and its light, which goes a little over the edge
        float far = max(m - n + 26.0, 0.0) * 0.038, g = over_ * 0.13;
        acc = over(acc, vec3(1.0, 0.97, 0.93), u_val.y * step(0.0, x) * 0.60 * exp(-g * g) * exp(-far * far));
        acc = over(acc, vec3(1.0), u_val.y * cov(max(abs(over_) - 1.7, max(-x, m - n - 8.0 + abs(over_) * 4.0))));
    }
    // a shade behind READY, which stands over the bright glass
    if (e * u_hot > 0.5) { vec2 q = max(abs(vec2(m - ${f(G.inner(G.POWER.y[0]) + 102)}, p.y - zero)) - vec2(36.0, 4.0), vec2(0.0)) * 0.055; acc = over(acc, vec3(0.03, 0.025, 0.03), 0.80 * exp(-dot(q, q))); }
    // the metal: brighter at the top, a dark and a light side; the lines it runs out into
    float k = clamp((p.y - ${f(R.top)}) * ${f(1 / (R.bot - R.top))}, 0.0, 1.0), cross_ = clamp((m - o) / w, 0.0, 1.0);
    vec3 metal = mix(mix(${v3([226, 232, 240])}, ${v3([190, 199, 214])}, seg(0.0, 2.6, k)), ${v3([118, 126, 138])}, seg(0.38, 1.9, k)) * mix(1.05, 0.84, cross_);
    acc = over(acc, metal, cov(max(max(-x - w, x) * c, ends)));
    acc = over(acc, mix(metal, ${v3([104, 110, 120])}, clamp((m - 330.0) * 0.007, 0.0, 1.0)), cov(max(abs(p.y - ${f(R.top + 2)}) - 2.0, max(o + 4.0 - m, m - ${f(R.line)} + (${f(R.top + 2)} - p.y)))));
    float last = m - ${f(R.foot[0])} + (p.y - ${f(R.bot - 3)}) * 1.6;
    acc = over(acc, mix(metal, ${v3([214, 217, 222])}, clamp((m - 400.0) * 0.008, 0.0, 1.0)), cov(max(abs(p.y - ${f(R.bot - 2.5)}) - 2.2, max(o + 4.0 - m, last))));
    acc = over(acc, vec3(1.0), cov(max(abs(p.y - ${f(R.bot - 4)}) - 3.8, max(-last, last - ${f(R.foot[1] - R.foot[0])}))));
    float ink = texture2D(u_sheet, v_uv).r, b_ = floor(ink * 255.0 + 0.5), h_ = floor(b_ / 16.0); ink = u_part < 0.5 ? ink : mix(b_ - h_ * 16.0, h_, e) / 15.0;
    float lit = u_val.y * (1.0 - clamp((abs(p.y - v) - 24.0) * 0.022, 0.0, 1.0));
    acc = over(acc, mix(${v3([112, 118, 134])}, vec3(1.0), lit), ink);
    ${OUT}
}
`;
}
/** The song's cover, or a record while there is none; the bar under the words, as far as the song is. */
const song = () => { const D = G.MEDIA, c = D.cover, b = D.bar; return HEAD + `
uniform vec2 u_song;     // how far it is (below 0: not known); 1: there is a cover
uniform float u_dim;     // 1: nothing plays
uniform sampler2D u_cover;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw, q = p - ${v2(c[0] + c[2] / 2, c[1] + c[2] / 2)}; vec4 acc = vec4(0.0); float in_ = max(abs(q.x), abs(q.y)) - ${f(c[2] / 2)};
    if (in_ < 0.0) {
        vec3 k;
        if (u_song.y > 0.5) k = texture2D(u_cover, q * ${f(1 / c[2])} + 0.5).rgb;
        else {
            float r = length(q); k = mix(${v3([76, 97, 133])}, ${v3([44, 60, 92])}, v_uv.y * 1.6);
            k = mix(k, ${v3([17, 17, 24])}, cov(r - 78.0)); k += 0.10 * (cov(abs(r - 66.0) - 0.4) + cov(abs(r - 56.0) - 0.4) + cov(abs(r - 46.0) - 0.4)); k = mix(k, mix(${v3([218, 142, 54])}, ${v3([96, 98, 106])}, u_dim), cov(r - 22.0)); k *= mix(1.0, 0.55, u_dim);
        }
        acc = vec4(k, 1.0);
    }
    float y = abs(p.y - ${f(b[2])}) - ${f(b[3] / 2)}, to = mix(${f(b[0])}, ${f(b[1])}, max(u_song.x, 0.0));
    acc = over(acc, ${v3([66, 66, 72])}, (1.0 - 0.5 * u_dim) * cov(max(y, max(${f(b[0])} - p.x, p.x - ${f(b[1])}))));
    // bronze into cream as far as the song is, and a light at its end
    float on = step(0.0, u_song.x), h = (p.y - ${f(b[2])}) * 0.20, w = (p.x - to) * 0.045;
    acc = over(acc, ${v3([236, 190, 150])}, on * 0.55 * exp(-h * h) * exp(-w * w) * step(${f(c[1] + c[2] + 60)}, p.y));
    acc = over(acc, mix(${v3([150, 98, 68])}, ${v3([250, 228, 206])}, clamp((p.x - ${f(b[0])}) / max(to - ${f(b[0])}, 1.0), 0.0, 1.0)), on * cov(max(y, max(${f(b[0])} - p.x, p.x - to))));
    acc = over(acc, vec3(1.0, 0.97, 0.94), on * cov(length(p - vec2(to, ${f(b[2])})) - 3.6));
    ${OUT}
}
`; };
/** A small leaning bar at the foot, in four parts: fuel (silver), a battery (bronze), a coolant's temperature (blue where it is cold, red where it is hot), a white mark where it stands. */
const mini = () => { const a = G.MINI.bar, b = G.MINI.rightBar, w = a[1] - a[0]; return HEAD + `
uniform float u_kind;    // 0 fuel, 1 the battery, 2 coolant
uniform float u_val;     // 0..1; below 0: no value
uniform vec3 u_tone;
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw; float s = step(0.5, u_kind), lean = mix(1.0, -1.0, s) * 0.9, y = p.y - ${f(a[2])}, x = p.x - mix(${f(a[0])}, ${f(b[0])}, s) - y * lean, n = mod(x, ${f(w / 4)}), on = max(u_val, 0.0) * ${f(w)};
    vec4 acc = vec4(0.0); float in_ = max(abs(y) - ${f(G.MINI.h / 2)}, max(-x, x - ${f(w)}) * 0.74), known = step(0.0, u_val);
    acc = over(acc, mix(${v3([58, 60, 64])}, ${v3([78, 80, 84])}, clamp(x * ${f(1 / w)}, 0.0, 1.0)), cov(in_));
    vec3 tone, ends = x < ${f(w * 0.26)} ? mix(${v3([86, 146, 232])}, ${v3([52, 78, 118])}, clamp(x * ${f(1 / (w * 0.26))}, 0.0, 1.0)) : ${v3([186, 48, 58])};
    tone = mix(u_tone * mix(0.62, 1.0, clamp(x / max(on, 1.0), 0.0, 1.0)), u_tone, 1.0 - s);
    acc = over(acc, mix(tone, ends, step(1.5, u_kind)), known * cov(max(in_, mix(x - on, min(x - ${f(w * 0.26)}, ${f(w * 0.74)} - x), step(1.5, u_kind)))));
    acc = over(acc, vec3(0.01), cov(max(in_ - 1.0, min(n, ${f(w / 4)} - n) - 1.1)) * step(8.0, x) * step(x, ${f(w - 8)}));
    acc = over(acc, vec3(1.0), known * s * cov(max((abs(x - on) - 4.0) * 0.74, abs(y) - ${f(G.MINI.h / 2 + 1.5)})));
    acc = over(acc, ${v3([150, 154, 162])}, texture2D(u_sheet, v_uv).r);
    ${OUT}
}
`; };
/**
 * iD8 Road View's widgets and its turn card in this design's own colours, bronze, cream and silver, in place of blue and red; a warning stays amber or red.
 * tint: each pair once: what stands there, what comes in its place. A change over there that leaves one without its place is an error here, not another look.
 */
function tint(src, pairs) { pairs.forEach((q) => { const a = src.split(q[0]); if (a.length !== 2) throw new Error('nothing to colour: ' + q[0]); src = a.join(q[1]); }); return src; }
const C = (a, b) => [rgb(a), rgb(b)], WARM = `mix(${rgb('#a66f4d')}, ${rgb('#f6dcc2')}, `;
const rows = () => { const U = MwG.ROWS.setup; return tint(MwS.rows(), [[`${rgb('#fbb024')} : white;`, `${rgb('#fbb024')} : ${WARM}clamp(x / max(to, 1.0), 0.0, 1.0));`], [`${rgb('#ff3148')} : white, 0.92`, `${rgb('#b8603f')} : ${rgb('#aab0bb')}, 0.92`], ['acc = over(acc, white, bar *', `acc = over(acc, ${WARM}clamp(x * ${f(1 / (U.x1 - U.x0))}, 0.0, 1.0)), bar *`], C('#ff2a3c', '#dfa679'), C('#35c98a', '#aebccb')]); };
const meter = () => tint(MwS.meter(), [C('#6ea6ea', '#6d7480'), C('#8fa9d8', '#c9ced6'), C('#f5162c', '#e0ab80'), C('#1f6cf0', '#a8714f'), C('#3f7fc4', '#8c929c'), C('#050b22', '#1a100c'), C('#ff1f2e', '#e6b48c'), C('#6f9fe0', '#9c9088')]);
const tires = () => tint(MwS.tires(), [C('#16264f', '#17181d'), C('#a5dcf5', '#d3d6dc'), C('#a9e34b', '#dcbd9f')]);
const turn = () => tint(Tn.shader(), [C('#0d2158', '#241c1b'), C('#0a1a47', '#161417'), C('#3c74fb', '#c8936b'), C('#2a5eea', '#8c5c41'), C('#4fc0fa', '#ecc9a8'), C('#c8d0e0', '#d5cdc6'), C('#7f8fb8', '#8f8680')]);
/** The tires as BMW shows them: an outline, a bar at each wheel, green or in its warning's colour. The title and the units are in the sheet. */
const tpms = () => { const T = G.TPMS, b = T.box, w = T.wheel; return HEAD + `
uniform vec4 u_a;        // each tire: 0 fine, 1 a little low, 2 low, 3 not known
uniform sampler2D u_sheet;
float box(vec2 q, vec2 h, float r) { vec2 a = abs(q) - h + r; return length(max(a, vec2(0.0))) + min(max(a.x, a.y), 0.0) - r; }
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw; float right = step(${f(b[0])}, p.x), low = step(${f((T.row[0] + T.row[1]) / 2)}, p.y), level = mix(mix(u_a.x, u_a.y, right), mix(u_a.z, u_a.w, right), low);
    vec4 acc = vec4(0.0); vec3 tone = level > 2.5 ? ${rgb('#6f747e')} : level > 1.5 ? ${rgb('#ff3b30')} : level > 0.5 ? ${rgb('#fbb024')} : ${rgb('#7fc98f')};
    float d = box(p - ${v2(b[0], b[1])}, ${v2(b[2], b[3])}, ${f(b[4])}), k = box(vec2(abs(p.x - ${f(b[0])}) - ${f(w[0])}, p.y - mix(${f(T.row[0])}, ${f(T.row[1])}, low)), ${v2(w[1], w[2])}, 4.0);
    acc = over(acc, vec3(0.012, 0.014, 0.022), 0.45 * cov(d)); acc = over(acc, ${rgb('#c3c6cf')}, cov(abs(d) - 1.1));
    acc = over(acc, tone * mix(1.0, 0.82, clamp((p.y - mix(${f(T.row[0])}, ${f(T.row[1])}, low)) * 0.016 + 0.5, 0.0, 1.0)), cov(k));
    acc = over(acc, ${rgb('#a2a6af')}, texture2D(u_sheet, v_uv).r);
    ${OUT}
}
`; };
module.exports = { tpms, rows, meter, tires, turn, flat, ground, scene, glass, gauge, song, mini };
