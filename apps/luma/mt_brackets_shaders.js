'use strict';
/**
 * mt_brackets_shaders.js - the Brackets design's fragment shaders (GLSL ES 1.00). Node 8. Inside what KOMBIs were seen to take
 * (docs/RESEARCH.md): at most two texture reads a pixel, no loops, alpha times u_alive (the watchdog). Lettering that stands still is in R8 sheets.
 * What has nothing to draw at a pixel leaves at once: most of a bracket's box is empty.
 */
const G = require('./mt_brackets_geom');
const { HEAD, OUT, f, rgb } = require('./mt_ring_shaders');
const { ARROW } = require('./mt_apex_shaders');

const v2 = (a, b) => 'vec2(' + f(a) + ', ' + f(b) + ')';
const BOX = 'float box(vec2 q, vec2 h, float r) { vec2 a = abs(q) - h + r; return length(max(a, vec2(0.0))) + min(max(a.x, a.y), 0.0) - r; }\n';
const RED = rgb('#ff3b30'), GREEN = rgb('#34e39a'), RECESS = rgb('#05080d');
/** Frosted glass: the boxes. */
const FROST = `vec4 frost(vec4 acc, float d, float v) {
    acc = over(acc, mix(${rgb('#1b2432')}, ${rgb('#04060a')}, clamp(v, 0.0, 1.0)), cov(d));
    return over(acc, vec3(1.0), mix(0.38, 0.18, clamp(v * 5.0, 0.0, 1.0)) * cov(abs(d + 0.7) - 0.7));
}
`;

/** Where a point is on the boomerang: x, how far along it in px from the foot; y, how far outside of its middle line. */
const BOOM = (() => {
    const B = G.BOOM, dot = (p, d) => 'dot(q - ' + v2(p[0], p[1]) + ', ' + v2(d[0], d[1]) + ')';
    return `vec2 boom(vec2 q) {
    float a = ${dot(B.t1, B.d1)}, b = ${dot(B.t2, B.d2)}, m = ${dot(B.t1, B.n1)}, n = ${dot(B.t2, B.n2)};
    if (a > 0.0 && b < 0.0) { vec2 e = q - ${v2(B.c[0], B.c[1])}; return vec2(${f(B.l1)} + ${f(B.r)} * atan(dot(e, ${v2(B.d1[0], B.d1[1])}), dot(e, ${v2(B.n1[0], B.n1[1])})), length(e) - ${f(B.r)}); }
    return b < 0.0 || (a <= 0.0 && m > n) ? vec2(${f(B.l1)} + a, m) : vec2(${f(B.l1 + B.r * B.turn)} + b, n);
}
`;
})();

/** The forged one's edges. x of a curve at height y, and how it leans there. */
const slant = (n, c) => `float t${n} = q.y - ${f(c[2])}, r${n} = sqrt(t${n} * t${n} + ${f(c[4] * c[4])}), x${n} = ${f(c[0] - c[3] * c[4])} + ${f(c[1])} * t${n} + ${f(c[3])} * r${n};`;
const SMAX = 'float smax(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return max(a, b) + h * h * k * 0.25; }\n';

/** Everything behind: black, open between the brackets on the map's page, with windows onto BMW's own signs. */
function ground() {
    const A = G.ARC, M = G.MAP;
    return HEAD + BOOM + SMAX + `
uniform vec3 u_base;
uniform vec4 u_gearWin;
uniform vec4 u_holdWin;
uniform vec4 u_parkWin;
uniform float u_map;     // 1: the phone's map is between the brackets; 2, 3: it is in the left, in the right wing
uniform float u_boom;    // 1: they are boomerangs
uniform float u_wing;    // 1: the forged ones, with a wing of dark glass at each side
float win(vec2 p, vec4 r, float f) {
    if (r.z <= 0.0) return 1.0;
    vec2 q = max(r.xy - p, p - r.xy - r.zw);
    return smoothstep(-f, 0.0, max(q.x, q.y));
}
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float a = 1.0, x = 960.0 - abs(p.x - 960.0);
    if (abs(u_map - 1.0) < 0.5 && x > mix(480.0, 416.0, u_boom) && p.y < ${f(M.y + M.h)}) {
        float k = clamp(1.0 + (abs(p.y - ${f(M.y + M.h / 2)}) - ${f(M.h / 2)}) / 70.0, 0.0, 1.0);
        a = max(k * k * (3.0 - 2.0 * k), u_boom > 0.5 ? cov(-13.0 - boom(vec2(x, p.y)).y) : x < ${f(A.x)} ? 1.0 - cov(length(vec2(x, p.y) - ${v2(A.x, A.y)}) - ${f(A.r - 23)}) : 0.0);
    }
    vec3 c = u_base;
    if (u_wing > 0.5 && x < 720.0 && p.y < 580.0) {
        vec2 q = vec2(x, p.y); ${slant('o', G.FORGED.outer)} ${slant('i', G.FORGED.inner)}
        float d = smax(smax((72.0 - 0.118 * (x - 350.0) - p.y) * 0.993, (260.0 - x) * 0.694 + (105.0 - p.y) * 0.72, 40.0), smax((97.0 - x) * 0.856 + (p.y - 380.0) * 0.519, p.y - 575.0, 44.0), 70.0);
        if (d < 1.5 && x < xo) {
            float high = clamp(1.0 - abs(p.y - 290.0) / 330.0, 0.0, 1.0), near = clamp((xo - 6.0 - x) / 90.0, 0.0, 1.0);
            c += vec3(0.050, 0.068, 0.088) * high * near * (1.0 - 0.30 * cov(xo - 158.0 - x)) * cov(d);
            c = mix(c, ${rgb('#cfd8e4')}, (0.16 + 0.60 * high * high) * near * cov(abs(d + 1.2) - 1.1) * clamp(max((385.0 - p.y) / 40.0, (x - 178.0) / 40.0), 0.0, 1.0));
        }
        if (u_map > 1.5 && step(960.0, p.x) == step(2.5, u_map)) {
            // open onto the map: up to the wing's edge, and dark towards its outer end, its foot and the bracket
            vec3 k = clamp(vec3((x - 158.0) / 110.0, (524.0 - p.y) / 130.0, (xo - 4.0 - x) / 46.0), 0.0, 1.0); k *= k * (3.0 - 2.0 * k);
            a = 1.0 - 0.94 * k.x * k.y * k.z * clamp((554.0 - x) / 110.0, 0.0, 1.0) * cov(d + 3.0) * step(51.0, p.y);
        }
        if (abs(u_map - 1.0) < 0.5 && p.y < ${f(M.y + M.h)}) { float k = clamp(1.0 + (abs(p.y - ${f(M.y + M.h / 2)}) - ${f(M.h / 2)}) / 70.0, 0.0, 1.0); a = max(k * k * (3.0 - 2.0 * k), cov(x - xi + 3.0)); }
    }
    if (p.x > 1180.0 && (p.y < 280.0 || p.y > 640.0)) a *= win(p, u_gearWin, 0.01) * win(p, u_holdWin, 3.0) * win(p, u_parkWin, 3.0);
    gl_FragColor = vec4(c * u_bright, a * u_alive);
}
`;
}

/** One bracket: the left one, or its mirror with the red zone. */
function bracket() {
    const A = G.ARC, R = G.REV;
    return HEAD + BOOM + `
uniform float u_boom;    // 1: a boomerang, not a part of a circle
uniform vec2 u_track;    // 1: the track page, where both show the revs, with shift marks at the left too; how bright the marks are (they flash near the cut)
uniform vec2 u_look;     // 1: no teeth, a round bright end in the needle's place; 1: chevrons, 2: carbon, 3: forged
uniform float u_val;     // how far it is lit, 0..1; below 0: no value
uniform vec3 u_light;    // the colour, and the deep one at the top
uniform vec3 u_deep;
uniform float u_hot;     // 1: red and orange at the foot
uniform vec3 u_zone;     // where the yellow line, the red zone and the fuel cut's mark are on the revs' scale, 0..1 (mt_redline.js)
uniform sampler2D u_sheet;
vec3 lit(float u) {
    vec3 c = mix(u_light, u_deep, clamp((u - 0.34) * 1.515, 0.0, 1.0));
    return u_hot < 0.5 || u > 0.34 ? c : mix(mix(${RED}, ${rgb('#ff7a2c')}, clamp(u * 5.88, 0.0, 1.0)), c, clamp((u - 0.20) * 10.0, 0.0, 1.0));
}
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw, q = p;
    float right = step(900.0, u_rect.x);
    if (right > 0.5) q.x = 1920.0 - p.x;
    right = max(right, u_track.x);
    if (u_look.y > 2.5) {
        if (q.y < 74.0 || q.y > 529.0) { gl_FragColor = vec4(0.0); return; }
        ${slant('o', G.FORGED.outer)}
        ${slant('s', G.FORGED.spine)}
        ${slant('i', G.FORGED.inner)}
        // both ends run out to a point inward
        float up = max(102.0 - q.y, 0.0) / 26.0, dn = max(q.y - 511.0, 0.0) / 16.0, bow = dn * 6.0 - up * 3.8; up *= up; dn *= dn;
        float lean = ${f(G.FORGED.spine[1])} + ${f(G.FORGED.spine[3])} * ts / rs + bow, c = inversesqrt(1.0 + lean * lean);
        float o = (xo + 55.0 * up + 58.0 * dn - q.x) * c, s = (q.x - xs - 52.0 * up - 48.0 * dn) * c, i = (q.x - xi - 26.0 * up - 20.0 * dn) * c;
        float u = (${f(G.FORGED.foot)} - q.y) * ${f(1 / (G.FORGED.foot - G.FORGED.top))}, d = max(max(o, i), max(${f(G.FORGED.y0)} - q.y, q.y - ${f(G.FORGED.y1)}));
        if (o > 40.0 || i > 26.0) { gl_FragColor = vec4(0.0); return; }
        float n = mix(${f(G.SPEED.max / G.SPEED.step)}, ${f(R.max / R.step)}, right), red = mix(9.0, u_zone.y, right), past = (u - u_val) * ${f(G.FORGED.foot - G.FORGED.top)};
        float bend = 1.0 / (1.0 + (q.y - 270.0) * (q.y - 270.0) * 0.00012), ends = clamp((q.y - 74.0) * 0.03, 0.0, 1.0) * clamp((529.0 - q.y) * 0.03, 0.0, 1.0), on = u_val < 0.0 ? 0.0 : cov(past), soft = u_val < 0.0 ? 0.0 : clamp(0.5 - past * 0.028, 0.0, 1.0); soft *= soft * (3.0 - 2.0 * soft);
        vec3 fire = u > red ? ${RED} : right > 0.5 && u_hot > 0.5 ? mix(${RED}, ${rgb('#ff7a2c')}, clamp(u * 5.0, 0.0, 1.0)) : lit(max(u, 0.0));
        vec4 acc = vec4(0.0);
        if (o > 0.0) acc = over(acc, mix(fire, u_light, 0.25), (1.0 - u_track.x) * 0.42 * exp(-o * o * 0.007) * ends * (0.18 + 0.82 * soft));
        if (d < 1.5) {
            // the lip outside of the spine, and the carbon: a twill, lighter at the bend
            float w = mod(floor(p.x * 0.25) + floor(p.y * 0.34), 4.0), k = 1.0 - clamp((s - 14.0) / 60.0, 0.0, 1.0);
            vec3 body = s < 0.0 ? mix(${rgb('#08090c')}, ${rgb('#3a414b')}, bend * clamp(1.0 + s * 0.04, 0.2, 1.0)) : ${rgb('#0a0c10')} + vec3(0.084, 0.087, 0.094) * step(w, 1.5) * (0.35 + 0.65 * bend) + 0.02 * k;
            if (s > 19.0 && u > 0.90 && u < 0.99) body = mix(body, ${rgb('#46536e')}, 0.75 * step(fract((q.y + q.x * 0.28) * 0.095), 0.5));
            acc = over(acc, body, cov(d));
            acc = over(acc, vec3(0.0), 0.80 * cov(max(abs(s - 9.5) - 6.0, d)));
            acc = over(acc, ${rgb('#66738a')}, 0.75 * cov(max(abs(s - 16.0) - 0.7, d)));
            // the light: in the groove along the spine, and what falls from it onto the carbon
            float foot = u_hot * clamp(1.0 - u * 9.0, 0.0, 1.0), l = max(on * (1.0 - u_track.x), 0.60 * foot), lf = max(soft * (1.0 - u_track.x), 0.60 * foot), fall = max(s - 13.0, 0.0);
            acc = over(acc, fire, lf * step(0.0, s) * 0.62 * exp(-fall * fall * 0.0045) * cov(d));
            if (u_track.x > 0.5) {
                // the track page: grey up to the revs, falling off inward and a little brighter from 4,500 to 6,000, a white line along the groove, and a red needle
                acc = over(acc, ${rgb('#a3a8b0')}, (0.80 + 0.12 * clamp((u_val - u_zone.y + ${f(1500 / R.max)}) * ${f(R.max / 1500)}, 0.0, 1.0)) * on * step(13.0, s) * exp(-fall * fall * 0.0022) * cov(d));
                acc = over(acc, ${rgb('#e5e7eb')}, on * cov(max(abs(s - 16.0) - 1.1, d)));
                if (u_val >= 0.0) acc = over(acc, ${rgb('#ff1f12')}, clamp(1.9 - (s - 9.0) * 0.036, 0.0, 1.0) * cov(max(abs(past - 2.5) - 3.4, max(9.0 - s, d + 1.5))));
            }
            vec3 core = mix(fire, vec3(1.0), 0.85 * clamp((past + 12.0) * 0.08, 0.0, 1.0) * on * (1.0 - u_track.x));
            float zone = right * step(u_zone.x, u) * step(u, 1.0);
            acc = over(acc, core, l * (1.0 - zone) * cov(max(abs(s - 9.5) - 3.6, d)));
            // the shift marks lie in the same groove: two yellow dashes before the redline, red from there on; bright as they are reached
            if (zone > 0.5) {
                float h = step(red, u), at = (u - u_zone.x) * ${f(G.FORGED.foot - G.FORGED.top)}, len = (u_zone.y - u_zone.x) * ${f(G.FORGED.foot - G.FORGED.top)}, on2 = u_val < 0.0 ? 0.0 : step(mix(u_zone.x, red, h), u_val + 0.0001) * u_track.y;
                vec3 c = h > 0.5 ? ${RED} : ${rgb('#ffc21a')};
                float cut = h > 0.5 ? 1.5 - (u - red) * ${f(G.FORGED.foot - G.FORGED.top)} : max(1.5 - abs(at - len * 0.5), at - len + 1.0), k = max(max(abs(s - 9.5) - 3.8, cut), d);
                acc = over(acc, c, 0.60 * on2 * exp(-max(k, 0.0) * max(k, 0.0) * 0.02) * cov(d)); acc = over(acc, mix(c * 0.72, c, on2), cov(k));
            }
            acc = over(acc, ${RED}, u_hot * cov(max(abs(q.y - 523.5) - 1.3, max(16.0 - s, d))));
            if (right > 0.5) acc = over(acc, vec3(1.0), cov(max(abs(u - u_zone.z) * ${f(G.FORGED.foot - G.FORGED.top)} - 1.3, max(abs(s - 9.5) - 5.5, d))));
            acc = over(acc, mix(${rgb('#5d6673')}, ${rgb('#eef2f7')}, bend), cov(max(abs(i + 1.3) - 1.1, d)));
            acc = over(acc, mix(${rgb('#4a515c')}, ${rgb('#c4ccd7')}, bend), cov(max(abs(o + 0.9) - 0.8, d)));
        }
        // the spine, and its spikes: one every ${G.SPEED.step} mph or ${R.step} revs, long and short in turn
        float m = floor(clamp(u, 0.0, 1.0) * n + 0.5), y = abs(u - m / n) * ${f(G.FORGED.foot - G.FORGED.top)}, reach = m < 0.5 || m > n - 0.5 ? 19.0 : mix(34.0, 23.0, mod(m, 2.0)), j = (q.x - xs - 52.0 * up - 48.0 * dn) * inversesqrt(1.0 + (lean - bow) * (lean - bow)), h = 3.3 * (1.0 - j / reach);
        vec3 steel = mix(${rgb('#98a3b4')}, vec3(1.0), max(on, 0.55 * bend));
        acc = over(acc, steel, cov(max(abs(s) - 2.3 - 1.3 * bend, max(80.0 - q.y, q.y - 524.0))));
        if (j > -3.5 && j < reach && y < 7.0) { acc = over(acc, vec3(0.0), cov(y - h)); acc = over(acc, mix(${rgb('#b9c2cf')}, vec3(1.0), step(m / n - 0.001, u_val)), cov(max(abs(y - h) - 1.1, -3.5 - j))); }
        ${OUT}
        return;
    }
    vec2 e = q - ${v2(A.x, A.y)}, w = (q - ${v2(G.FOOT[0], G.FOOT[1] + 5)}) * vec2(0.0125, 0.0417);
    vec2 at = u_boom > 0.5 ? boom(q) : vec2(0.0);
    float o = u_boom > 0.5 ? at.y : length(e) - ${f(A.r)}, pool = u_hot * max(1.0 - length(w), 0.0);
    if ((o > 86.0 || o < -52.0) && pool <= 0.0) { gl_FragColor = vec4(0.0); return; }
    float len = mix(${f(A.len)}, ${f(G.BOOM.len)}, u_boom), u = u_boom > 0.5 ? at.x / len : atan(-e.y, -e.x) * ${f(0.5 / A.half)} + 0.5;
    float d = u < 0.0 ? length(q - ${v2(G.FOOT[0], G.FOOT[1])}) : u > 1.0 ? length(q - mix(${v2(G.TOP[0], G.TOP[1])}, ${v2(G.BOOM.b[0], G.BOOM.b[1])}, u_boom)) : abs(o);
    vec3 band = mix(vec3(${f(A.fill)}, ${f(A.recess)}, ${f(A.chrome)}), vec3(${f(G.BOOM.fill)}, ${f(G.BOOM.recess)}, ${f(G.BOOM.chrome)}), u_boom);      // the light, the recess, the chrome
    float n = mix(${f(G.SPEED.teeth)}, ${f(R.teeth)}, right), red = mix(9.0, u_zone.y, right), past = (u - u_val) * len;
    vec4 acc = over(vec4(0.0), ${RED}, 0.60 * pool);
    // the teeth: each is ${G.SPEED.max / G.SPEED.teeth} mph or ${R.max / R.teeth} revs, and lights up as it is passed
    if (u_look.x < 0.5 && o < -19.0 && u > 0.0 && u < 1.0) {
        float t = u * n, i = floor(t), k = t - i, h = (k - 0.12) * ${f(A.tooth / 0.76)}, on = step((i + 0.5) / n, u_val), hot = step(red - 0.001, i / n);
        acc = over(acc, hot > 0.5 ? mix(${rgb('#6a1115')}, ${RED}, on) : mix(${rgb('#3a4452')}, lit((i + 0.5) / n), on), cov(max((-o - 20.0 - h) * 0.78, (k - 0.88) * ${f(A.len)} / n)));
    }
    // the chevrons along the inner edge: one every ${G.SPEED.max / G.SPEED.teeth} mph or ${R.max / R.teeth} revs, lit as it is passed
    if (abs(u_look.y - 1.0) < 0.5 && o < -23.0) {
        float i = floor(u * n + 0.5), y = abs(u - i / n) * ${f(A.len)}, on = step(i / n, u_val);
        if (i > 0.5 && i < n - 0.5) acc = over(acc, i / n > red - 0.001 ? mix(${rgb('#8a1a20')}, ${RED}, on) : mix(${rgb('#8b97a8')}, mix(lit(i / n), vec3(1.0), 0.25), on), cov(max(abs(y - (o + 41.0) * 0.6) * 0.86 - 1.5, max(-41.5 - o, o + 27.0))));
    }
    if (u_look.y > 1.5) {
        // carbon: a glow at both edges, a silver rim, the weave with notches, and the light as a strip along the inner side
        vec3 side = right > 0.5 ? mix(${RED}, ${rgb('#7d8796')}, clamp(u * 1.5, 0.0, 1.0)) : mix(${RED}, u_light, clamp((u - 0.10) * 4.0, 0.0, 1.0));
        float k = u * n, i = floor(k + 0.5), y = abs(u - i / n) * ${f(A.len)}, on = step(i / n, u_val), mark = step(0.5, i) * step(i, n - 0.5) * (1.0 - right * step(abs(i / n - u_zone.z), 0.01)), away = max(d - 22.0, 0.0);
        if (u_hot < 0.5) side = u_light;
        acc = over(acc, side, 0.55 * exp(-away * away * 0.006) * clamp(1.25 - u, 0.25, 1.0));
        acc = over(acc, mix(mix(mix(${rgb('#94a3b8')}, ${rgb('#f1f5f9')}, clamp(u * 2.0, 0.0, 1.0)), ${rgb('#64748b')}, clamp(u * 2.0 - 1.0, 0.0, 1.0)), ${rgb('#f87171')}, u_hot * clamp(1.0 - u * 6.0, 0.0, 1.0)), cov(d - 22.5));
        if (d < 21.0) {
            vec2 w = p / 6.0, c = floor(w); float weave = mod(c.x + c.y, 2.0);
            vec3 body = mix(${rgb('#0d131d')}, ${rgb('#1c2636')}, weave) + 0.05 * weave * step(fract(w.y), 0.34);
            body *= 1.0 - 0.45 * abs(o) / 20.0;
            if (u > red) body = mix(body, ${rgb('#7a1016')}, 0.62);
            acc = over(acc, body, cov(d - 19.0));
            acc = over(acc, mix(${rgb('#8f9bb0')}, ${rgb('#f8fafc')}, on), mark * cov(max(abs(y - (o + 5.0) * 0.30) - 1.3, abs(o - 5.0) - 10.0)));
            if (right > 0.5) acc = over(acc, ${rgb('#ffc21a')}, cov(max(abs(o - 16.0) - 2.5, max(u_zone.x - u, u - red) * len)));
            if (right > 0.5) acc = over(acc, vec3(1.0), cov(max(abs(u - u_zone.z) * len - 1.5, abs(o) - 19.0)));
            if (u > 0.0 && u < 1.0) acc = over(acc, vec3(1.0), 0.10 * cov(abs(o + 13.5) - 4.0));
        }
        if (u_val > 0.003 && u > -0.03 && u < 1.03) {
            vec3 c = u > red ? ${RED} : right > 0.5 && u_hot > 0.5 ? ${rgb('#ff7a2c')} : lit(max(u, 0.0));
            float q = max(max(past, -u * len), 0.0), t = length(vec2(q, o + 13.5)) - 4.4;
            c = mix(c, vec3(1.0), 0.9 * clamp((past + 12.0) * 0.08, 0.0, 1.0));
            acc = over(acc, c, 0.55 * exp(-max(t, 0.0) * max(t, 0.0) * 0.03)); acc = over(acc, c, cov(t));
        }
        // the fine scale inside: a line, two ticks to each notch, and a pointer that runs along it
        if (o < -26.0 && u > 0.0 && u < 1.0) {
            float g = floor(k * 2.0 + 0.5), tall = 1.0 - mod(g, 2.0), z = abs(u - g / (2.0 * n)) * ${f(A.len)};
            acc = over(acc, ${rgb('#cbd5e1')}, 0.40 * cov(abs(o + 40.0) - 0.7));
            acc = over(acc, u > red - 0.002 ? ${RED} : ${rgb('#cbd5e1')}, mix(0.45, 0.85, tall) * cov(max(z - 0.8, abs(o + 43.0 + 1.5 * tall) - 3.0 - 1.5 * tall)));
            if (u_val >= 0.0) acc = over(acc, vec3(1.0), cov(max((abs(past) - (o + 39.0) * 0.6) * 0.86, o + 28.0)));
        }
    } else if (d < 40.0) {
        vec3 rim = mix(mix(${rgb('#5f6b7c')}, ${rgb('#8b98ab')}, clamp(u * 2.6, 0.0, 1.0)), ${rgb('#f1f5f9')}, clamp((u - 0.5) * 2.0, 0.0, 1.0));
        rim = mix(rim, ${rgb('#ff4a3d')}, u_hot * clamp(1.0 - u * 3.6, 0.0, 1.0)) * mix(0.86, 1.0, step(0.0, o));
        if (u_look.x > 0.5) { float away = max(d - band.z, 0.0); acc = over(acc, mix(u_light, ${RED}, u_hot * clamp(1.0 - u * 3.6, 0.0, 1.0)), 0.24 * exp(-away * away * 0.012)); }
        acc = over(acc, rim, cov(d - band.z));
        acc = over(acc, ${RECESS}, cov(d - band.y));
        acc = over(acc, vec3(1.0), 0.05 * cov(max(abs(o + 10.0) - 4.5, d - band.y)));
        if (u > red) acc = over(acc, ${rgb('#5c0c10')}, cov(d - band.x));
        if (u_val > 0.003) {
            vec3 c = u > red ? ${RED} : lit(max(u, 0.0));
            float tip = u_look.x > 0.5 && past > 0.0 ? length(vec2(past, o)) - band.x : max(d - band.x, past - u_look.x * 900.0), away = max(tip, 0.0);
            acc = over(acc, c, 0.42 * exp(-away * away * 0.0075) * step(away, 26.0));
            if (u_look.x > 0.5) c = mix(c, vec3(1.0), 0.85 * clamp((past + 16.0) * 0.06, 0.0, 1.0));      // its end is bright: that is the pointer
            acc = over(acc, c, cov(tip));
            acc = over(acc, vec3(1.0), 0.32 * cov(max(abs(o - 6.0 + u_boom) - 2.5 + u_boom, max(past, -u * 600.0))));
            acc = over(acc, vec3(0.0), 0.22 * cov(max(abs(o + 8.0 - u_boom * 2.0) - 3.0 + u_boom, max(past, -u * 600.0))));
        }
        if (right > 0.5) acc = over(acc, ${rgb('#ffc21a')}, cov(max(abs(o - band.x + 2.5) - 2.5, max(u_zone.x - u, u - red) * len)));
        if (right > 0.5) acc = over(acc, vec3(1.0), cov(max(abs(u - u_zone.z) * len - 1.5, abs(o) - band.y)));
        if (u_val >= 0.0 && u_look.x < 0.5) {
            float k = max(abs(past) - 2.4, abs(o - 1.0) - 23.0);
            acc = over(acc, vec3(1.0), 0.35 * exp(-max(k, 0.0) * max(k, 0.0) * 0.03));
            acc = over(acc, vec3(1.0), cov(k));
        }
    }
    if (o > band.z - 0.5) acc = over(acc, u > red - 0.012 ? ${RED} : ${rgb('#dbe4f0')}, texture2D(u_sheet, v_uv).r);
    ${OUT}
}
`;
}

/** The corner's quarter ring, at q (mirrored on the right). */
function corner() {
    const K = G.CORNER, L = Math.PI * K.a, foot = G.cornerPoint(0), top = G.cornerPoint(1);
    return `vec4 corner(vec4 acc, vec2 q, float v, vec3 c) {
    vec2 e = q - ${v2(K.x, K.y)};
    float r = length(e), o = r - ${f(K.r)};
    if (o < -36.0 || o > 24.0) return acc;
    float u = (${f(Math.PI / 2)} - atan(e.y, -e.x)) * ${f(1 / L)}, d = u < 0.0 ? length(q - ${v2(foot[0], foot[1])}) : u > 1.0 ? length(q - ${v2(top[0], top[1])}) : abs(o);
    if (u < -0.6) return acc;
    acc = over(acc, mix(${rgb('#4a5565')}, ${rgb('#f1f5f9')}, clamp(u, 0.0, 1.0)), cov(d - 13.0));
    acc = over(acc, ${RECESS}, cov(d - 10.0));
    if (v >= 0.0) {
        float past = (u - v) * ${f(L * K.r)}, tip = past > 0.0 && u > 0.0 ? length(vec2(past, o)) : d, side = abs(u - v) * ${f(L)} * r;
        if (v > 0.004) { acc = over(acc, c, 0.40 * exp(-max(tip - 7.0, 0.0) * max(tip - 7.0, 0.0) * 0.012)); acc = over(acc, c, cov(tip - 7.0)); }
        acc = over(acc, ${rgb('#ff8a3c')}, cov(max(side - (${f(K.r - 6)} - r) * 0.23, max(r - ${f(K.r - 6)}, ${f(K.r - 32)} - r))));
    }
    return acc;
}
`;
}
/** The forged one's corner, in corner()'s place: a double silver line with ticks round a band of light. */
function bezel() {
    const K = G.BEZEL;
    return SMAX + `// calm: 1 the track page's look, a grey fill with a red needle and coloured ends (zone: see mt_brackets_state.js)
vec4 bezel(vec4 acc, vec2 q, float v, vec3 c, float calm, vec2 zone) {
    vec2 e = q - ${v2(K.x, K.y)};
    float r = length(e), u = (${f(Math.PI / 2)} - atan(e.y, -e.x)) * ${f(1 / K.span)}, d = smax(smax((32.0 - q.x) * 0.819 + (q.y - 452.0) * 0.575, q.y - 546.0, 50.0), (39.0 - q.x) * 0.894 + (392.0 - q.y) * 0.447, 40.0);
    if (d > 3.0 || d < -44.0 || u < -0.03 || u > 1.03) return acc;
    float in01 = cov(max(-u, u - 1.0) * ${f(K.span)} * r), g = u * 8.0, i = floor(g + 0.5), big = 1.0 - step(0.5, mod(i, 4.0)), z = abs(g - i) * ${f(K.span / 8)} * r;
    acc = over(acc, ${rgb('#2b3a4a')}, 0.62 * in01 * clamp((d + 44.0) / 34.0, 0.0, 1.0) * cov(d + 5.0));
    acc = over(acc, ${rgb('#a9b3c1')}, 0.70 * in01 * cov(abs(d) - 0.9));
    acc = over(acc, ${rgb('#e9eef4')}, 0.95 * in01 * cov(abs(d + 6.0) - 1.5));
    if (calm > 0.5) {
        float past = (u - v) * ${f(K.span)} * r, e0 = max(-d - 12.0, 0.0), low = cov((u - abs(zone.x)) * ${f(K.span)} * r), high = cov((zone.y - u) * ${f(K.span)} * r);
        if (v >= 0.0) {
            float on = cov(max(past, d + 11.0)) * in01;
            acc = over(acc, c, 0.85 * on * exp(-e0 * e0 * 0.0034)); acc = over(acc, vec3(0.95), cov(abs(d + 11.5) - 0.9) * on);
        }
        acc = over(acc, zone.x < 0.0 ? ${rgb('#2a8fe6')} : ${RED}, 0.95 * in01 * low * cov(abs(d + 6.0) - 1.7));
        acc = over(acc, ${RED}, 0.95 * in01 * high * cov(abs(d + 6.0) - 1.7));
    } else if (v >= 0.0) {
        float past = (u - v) * ${f(K.span)} * r, k = max(abs(d + 14.0) - 4.0, max(past, -u * ${f(K.span)} * r)), t = max(k, 0.0);
        acc = over(acc, c, 0.40 * exp(-t * t * 0.03) * in01); acc = over(acc, c, cov(k));
    }
    acc = over(acc, vec3(1.0), mix(0.55, 0.95, big) * cov(max(z - mix(0.7, 1.2, big), max(d + 6.0, -d - mix(12.0, 24.0, big)))));
    if (v >= 0.0 && calm > 0.5) acc = over(acc, ${rgb('#ff1f12')}, clamp((d + 42.0) * 0.045, 0.0, 1.0) * cov(max(abs((u - v) * ${f(K.span)} * r - 2.0) - 2.9, d + 4.0)));
    else if (v >= 0.0) { float k = max(abs(u - v) * ${f(K.span)} * r - 1.8, max(d + 3.0, -d - 27.0)), t = max(k, 0.0); acc = over(acc, ${RED}, 0.55 * exp(-t * t * 0.04)); acc = over(acc, ${rgb('#ff6a4d')}, cov(k)); }
    return acc;
}
`;
}
/** level: 1 amber, 2 red; -1: power that comes back. */
const TONE = `vec3 tone(float l, vec3 c) { return l > 1.5 ? ${RED} : l > 0.5 ? ${rgb('#fbb024')} : l < -0.5 ? ${GREEN} : c; }\n`;

/** The track page's corners: grey, or amber and red as elsewhere. Over the map, the next turn's box; t: 1: there is one, its arrow (0 0: none). */
const CALM = `vec3 grey(float l, vec3 c, float calm) { return calm > 0.5 && abs(l) < 0.5 ? ${rgb('#a3a8b0')} : c; }
vec4 turn(vec4 acc, vec2 q, vec3 t) {
    if (t.x < 0.5) return acc;
    acc = over(acc, ${rgb('#070a10')}, 0.92 * cov(box(q - ${v2(G.TURN.w / 2, G.TURN.h / 2)}, ${v2(G.TURN.w / 2, G.TURN.h / 2)}, 5.0)));
    return dot(t.yz, t.yz) > 0.5 && q.x < 42.0 ? over(acc, ${rgb('#e2e8f0')}, cov(arrow(q - vec2(22.0, 29.0), t.yz))) : acc;
}
`;

/** The left side: two bars, the corner, and its words. */
function left() {
    const B = G.BAR;
    return HEAD + BOX + TONE + FROST + ARROW + CALM + corner() + bezel() + `
uniform vec4 u_bars;     // each bar: from, to (0..1; below 0: no value); over the map: the next turn
uniform vec2 u_zone;     // the corner's coloured ends
uniform vec3 u_level;    // both bars' and the corner's
uniform float u_ring;    // the corner, 0..1
uniform vec3 u_light;
uniform vec3 u_deep;
uniform float u_wide;    // the bars' width
uniform float u_bars0;   // and where they begin
uniform vec2 u_look;     // 1: the forged one's corner; 1: the track page, which has the speed in its middle; 2: and two rows in the bars' place; 3: and the map there
uniform vec2 u_hotAt;    // from where on each bar is red (2: nowhere)
uniform vec2 u_at;       // where the bars' pointers stand (below 0: no value)
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec4 acc = vec4(0.0);
    if (u_look.y > 2.5) acc = turn(acc, p - ${v2(G.TURN.left, G.TURN.y)}, u_bars.xyz);
    else if (u_look.y > 1.5) {
        if (p.y < 350.0) {
            float x = p.x - u_bars0 - u_wide * 0.5, low = step(267.0, p.y), k = box(vec2(x, p.y - 338.0), vec2(u_wide * 0.5, 4.0), 4.0);
            if (u_look.x < 0.5) {
                acc = frost(acc, box(vec2(x, p.y - mix(239.0, 295.0, low)), vec2(u_wide * 0.5, 23.0), 10.0), (p.y - mix(216.0, 272.0, low)) / 46.0);
                if (u_bars.y >= 0.0) { acc = over(acc, vec3(1.0), 0.14 * cov(k)); acc = over(acc, mix(u_deep, u_light, clamp((p.x - u_bars0) / u_wide, 0.0, 1.0)), cov(max(k, p.x - u_bars0 - u_wide * u_bars.y))); }
            } else {
                // the forged ones: a hairline between the rows, or the battery there as a slim scale
                if (u_bars.y < 0.0) acc = over(acc, vec3(1.0), 0.18 * cov(max(abs(p.y - 263.0) - 0.6, abs(x) - u_wide * 0.5)));
                float y = p.y - 265.0, z = p.x - y - u_bars0, e = max(-z, z - u_wide) * 0.707;
                if (u_bars.y >= 0.0 && abs(y) < 12.0) { acc = over(acc, ${rgb('#85827f')}, cov(max(abs(y - 1.0) - 1.0, e))); acc = over(acc, vec3(1.0), cov(max(abs(y) - 2.0, max(e, (z - u_wide * u_bars.y) * 0.707)))); acc = over(acc, ${rgb('#ff1f12')}, cov(max(abs(z - u_wide * u_bars.y) * 0.707 - 1.2, abs(y - 0.5) - 6.0))); }
            }
        }
    } else if (u_look.y > 0.5 && u_look.x > 0.5 && p.y < 345.0) {
        // the track page: a slim scale with slanted ends, white up to the value, a red needle there, red where it is too much
        float low = step(300.0, p.y), y = p.y - mix(${f(B.y[0] + B.h / 2)}, ${f(B.y[1] + B.h / 2)}, low), x = p.x - y - u_bars0, h = low > 0.5 ? u_at.y : u_at.x, hot = low > 0.5 ? u_hotAt.y : u_hotAt.x;
        if (abs(y) < 12.0) {
            vec2 b = low > 0.5 ? u_bars.zw : u_bars.xy; float l = low > 0.5 ? u_level.y : u_level.x, k = max(-x, x - u_wide) * 0.707, t = x / u_wide * 2.0, e = abs(t - floor(t + 0.5)) * u_wide * 0.5;
            acc = over(acc, x > hot * u_wide ? ${rgb('#e5262b')} : ${rgb('#85827f')}, cov(max(abs(y - 1.0) - 1.0, k)));
            if (b.y >= 0.0) acc = over(acc, tone(l, vec3(1.0)), cov(max(abs(y) - 2.0, max(k, max(b.x * u_wide - x, x - b.y * u_wide) * 0.707))));
            if (t > -0.1 && t < 2.1) acc = over(acc, x > hot * u_wide - 1.0 ? ${rgb('#e5262b')} : ${rgb('#d6d3ce')}, cov(max(e * 0.707 - 0.6, abs(y - 5.0) - 3.0)));
            if (h >= 0.0) acc = over(acc, ${rgb('#ff1f12')}, cov(max(abs(x - h * u_wide) * 0.707 - 1.2, abs(y - 0.5) - 6.0)));
        }
    } else if (p.y < 345.0) {
        float low = step(300.0, p.y), y = p.y - mix(${f(B.y[0] + B.h / 2)}, ${f(B.y[1] + B.h / 2)}, low), x = (p.x - u_bars0) / u_wide;
        if (abs(y) < 14.0) {
            vec2 b = low > 0.5 ? u_bars.zw : u_bars.xy; float l = low > 0.5 ? u_level.y : u_level.x, k = box(vec2(p.x - u_bars0 - u_wide * 0.5, y), vec2(u_wide * 0.5, ${f(B.h / 2)}), ${f(B.h / 2)});
            acc = over(acc, vec3(1.0), 0.14 * cov(k));
            if (b.y >= 0.0) acc = over(acc, tone(l, mix(u_deep, u_light, clamp(x, 0.0, 1.0))), cov(max(k, max(b.x - x, x - b.y) * u_wide)));
            float h = (low > 0.5 ? u_at.y : u_at.x), s = x * 6.0, e = abs(fract(s + 0.5) - 0.5) * u_wide / 6.0;
            if (s > 0.5 && s < 5.5) acc = over(acc, vec3(0.0), 0.80 * cov(max(e - 1.0, k)));
            if (h >= 0.0) { float m = box(vec2((x - h) * u_wide, y), vec2(1.6, 8.0), 1.6); acc = over(acc, tone(l, u_light), 0.55 * exp(-max(m, 0.0) * max(m, 0.0) * 0.06)); acc = over(acc, vec3(1.0), cov(m)); }
        }
    }
    if (p.y > 340.0 && p.x < 200.0) acc = u_look.x > 0.5 ? bezel(acc, p, u_ring, grey(u_level.z, tone(u_level.z, u_light), u_look.y), step(0.5, u_look.y), u_zone) : corner(acc, p, u_ring, tone(u_level.z, u_light));
    acc = over(acc, p.y > 366.0 && (p.x < 164.0 || p.y > 470.0) ? ${rgb('#dbe4f0')} : ${rgb('#97a3b5')}, (p.y < (u_look.y > 1.5 ? 384.0 : u_look.y > 0.5 ? 204.0 : 0.0) && p.x > 150.0 ? 0.0 : 1.0) * texture2D(u_sheet, v_uv).r);
    ${OUT}
}
`;
}

/** The right side: the driving mode's outline, the dial or the box, the corner, and its words. */
function right() {
    const D = G.DIAL, K = G.CARD, b = G.BADGE;
    return HEAD + BOX + TONE + FROST + ARROW + CALM + corner() + bezel() + `
uniform float u_kind;    // 1 the g meter, 2 the electric power, 3 a box, 4 a box with the song's cover, 5 the four tires, 6 four values, 7 the map
uniform vec2 u_zone;     // the corner's coloured ends
uniform vec4 u_mark;     // over the map: the next turn; the g meter's dot: x, y in px, 1: there is one; or the power -1..1, 0, 1: known
uniform vec4 u_badge;    // the driving mode's colour, and its outline's width
uniform float u_ring;
uniform float u_level;
uniform float u_pic;     // 1: there is a cover
uniform vec4 u_place;    // the dial's middle, the box's left end and width, the end of the driving mode's outline
uniform vec3 u_look;     // 1: the forged one's corner; 1: the track page, which has the gear in its middle; how much lower the outline and the dial stand
uniform vec3 u_light;
uniform vec3 u_deep;
uniform sampler2D u_sheet;
uniform sampler2D u_thumb;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec4 acc = vec4(0.0);
    if (p.y < 170.0 + u_look.z) {
        if (u_badge.w > 0.0) {
            float d = box(p - vec2(u_place.w - u_badge.w * 0.5, ${f(b.y)} + u_look.z), vec2(u_badge.w * 0.5, ${f(b.h / 2)}), ${f(b.h / 2)});
            acc = over(acc, u_badge.rgb, 0.14 * cov(d)); acc = over(acc, u_badge.rgb, cov(abs(d + 1.0) - 1.0));
        }
    } else if (u_kind > 6.5) acc = turn(acc, p - ${v2(G.TURN.right, G.TURN.y)}, u_mark.xyz);
    else if (u_look.y > 0.5 && u_look.x > 0.5 && u_kind > 0.5 && u_kind < 1.5 && p.y < 402.0) {
        // the track page's g meter: thin rings with a tick every 15 degrees, a quiet cross, a white line to the dot; under it two arrows beside its figures
        vec2 q = p - vec2(u_place.x, ${f(D.y)} + u_look.z), a = abs(q); float r = length(q);
        if (r < ${f(D.r + 8)}) {
            float ray = abs(fract(atan(q.y, q.x) * ${f(12 / Math.PI)} + 0.5) - 0.5) * r * ${f(Math.PI / 12)}, main = step(min(a.x, a.y), 3.0);
            acc = over(acc, ${rgb('#8f8c88')}, cov(abs(r - ${f(D.r)}) - 0.8)); acc = over(acc, ${rgb('#8f8c88')}, 0.9 * cov(abs(r - ${f(D.r / 2)}) - 0.5));
            acc = over(acc, ${rgb('#d6d3ce')}, cov(max(ray - 0.6, abs(r - ${f(D.r)} + mix(2.0, 4.5, main)) - mix(2.0, 4.5, main))));
            acc = over(acc, ${rgb('#d6d3ce')}, 0.32 * cov(max(min(a.x, a.y) - 0.5, abs(r - ${f(D.r * 0.47)}) - ${f(D.r * 0.33)})));
            if (u_mark.z > 0.5) { acc = over(acc, vec3(1.0), cov(seg2(q, vec2(0.0), u_mark.xy) - 1.4)); acc = over(acc, ${rgb('#ff1f12')}, cov(length(q - u_mark.xy) - 6.0)); }
        } else if (q.y > ${f(D.r + 6)}) {
            vec2 g = q - vec2(q.x < 0.0 ? -66.0 : 14.0, ${f(D.r + 18)}); if (q.x > 0.0) g = g.yx;
            acc = over(acc, ${rgb('#d6d3ce')}, 0.60 * cov(min(seg2(g, vec2(-7.0, 0.0), vec2(7.0, 0.0)), seg2(vec2(abs(g.x), abs(g.y)), vec2(7.0, 0.0), vec2(3.5, 3.5))) - 0.8));
            acc = over(acc, vec3(1.0), 0.18 * cov(max(abs(q.x) - 0.6, abs(q.y - ${f(D.r + 18)}) - 8.0)));
        }
    }
    else if (p.x < u_place.y + u_place.z + 1.0 && p.y < 390.0) {
        vec2 q = p - vec2(u_place.x, ${f(D.y)} + u_look.z); float r = length(q);
        if (u_kind > 5.5) acc = frost(acc, box(vec2(abs(q.x) - 54.0, abs(q.y - 4.0) - 31.0), vec2(50.0, 27.0), 10.0), fract((q.y + 58.0) / 62.0));
        else if (u_kind > 4.5) {
            // a cross of hairlines, and in its middle a small car: each wheel green, amber, red, or grey without a value
            vec2 c = q - vec2(0.0, 17.0), w = vec2(abs(c.x) - 11.0, abs(c.y) - 11.0); float b = box(c, vec2(9.0, 23.0), 6.5), l = c.y < 0.0 ? (c.x < 0.0 ? u_mark.x : u_mark.y) : (c.x < 0.0 ? u_mark.z : u_mark.w);
            acc = over(acc, vec3(1.0), 0.20 * cov(min(max(abs(c.x) - 0.6, abs(abs(c.y) - 48.0) - 16.0), max(abs(c.y) - 0.6, abs(abs(c.x) - 62.0) - 28.0))));
            acc = over(acc, l > 2.5 ? ${rgb('#5b5957')} : l > 1.5 ? ${RED} : l > 0.5 ? ${rgb('#fbb024')} : ${rgb('#43d13a')}, cov(box(w, vec2(2.2, 5.0), 1.5)));
            acc = over(acc, ${rgb('#a7a29c')}, cov(b)); acc = over(acc, ${rgb('#15171b')}, cov(min(box(c - vec2(0.0, -9.0), vec2(6.0, 3.6), 2.0), box(c - vec2(0.0, 13.0), vec2(5.6, 2.6), 2.0))));
        } else if (u_kind > 2.5) {
            acc = frost(acc, box(p - vec2(u_place.y + u_place.z * 0.5, ${f(K.y + K.h / 2)}), vec2(u_place.z * 0.5, ${f(K.h / 2)}), ${f(K.r)}), (p.y - ${f(K.y)}) / ${f(K.h)});
            vec2 t = p - vec2(u_place.y + ${f(K.pad)}, ${f(K.y + K.pad)});
            if (u_kind > 3.5) { float k = box(t - ${f(K.thumb / 2)}, vec2(${f(K.thumb / 2)}), 9.0); if (k < 1.0) acc = over(acc, u_pic > 0.5 ? texture2D(u_thumb, t / ${f(K.thumb)}).rgb : mix(u_deep, ${rgb('#141b27')}, (t.x + t.y) / ${f(K.thumb * 2)}), cov(k)); }
        } else if (u_kind > 1.5) {
            float a = atan(q.x, -q.y) * ${f(1 / (Math.PI * 0.72))}, o = abs(r - ${f(D.r)}) - 6.5, v = u_mark.x;      // -1..1, zero at the top
            acc = over(acc, vec3(1.0), 0.14 * cov(max(o, (abs(a) - 1.0) * ${f(D.r * Math.PI * 0.72)})));
            if (u_mark.z > 0.5) acc = over(acc, v < 0.0 ? ${GREEN} : mix(u_deep, u_light, clamp(a, 0.0, 1.0)), cov(max(o, max(min(v, 0.0) - a, a - max(v, 0.0)) * ${f(D.r * Math.PI * 0.72)})));
            acc = over(acc, vec3(1.0), cov(max(abs(q.x) - 1.5, abs(q.y + ${f(D.r)}) - 10.0)));
        } else if (u_kind > 0.5 && r < ${f(D.r + 4)}) {
            acc = over(acc, vec3(1.0), 0.03 * cov(r - ${f(D.r)}));
            acc = over(acc, vec3(1.0), 0.28 * cov(abs(r - ${f(D.r)}) - 1.0) + 0.16 * cov(abs(r - ${f(D.r / 4)}) - 0.6));
            acc = over(acc, vec3(1.0), 0.16 * cov(max(min(abs(q.x), abs(q.y)) - 0.5, r - ${f(D.r)})));
            float ray = abs(fract(atan(q.y, q.x) * ${f(12 / Math.PI)} + 0.5) - 0.5) * r * ${f(Math.PI / 12)};
            acc = over(acc, u_light, 0.62 * cov(abs(r - ${f(D.r / 2)}) - 0.9)); acc = over(acc, vec3(1.0), 0.34 * cov(max(ray - 0.6, abs(r - ${f(D.r - 4)}) - 3.0)));
            if (u_mark.z > 0.5) { float k = length(q - u_mark.xy); acc = over(acc, ${RED}, 0.5 * exp(-max(k - 10.0, 0.0) * max(k - 10.0, 0.0) * 0.012)); acc = over(acc, vec3(1.0), cov(k - 11.5)); acc = over(acc, ${RED}, cov(k - 9.5)); }
        }
    }
    if (p.y > 340.0 && p.x > 1720.0) acc = u_look.x > 0.5 ? bezel(acc, vec2(1920.0 - p.x, p.y), u_ring, grey(u_level, tone(u_level, u_light), u_look.y), step(0.5, u_look.y), u_zone) : corner(acc, vec2(1920.0 - p.x, p.y), u_ring, tone(u_level, u_light));
    // the g meter's own figures stand in the sheet, and show with it only
    float ink = (p.y > 176.0 + u_look.z && p.y < 362.0 + u_look.z && p.x < 1745.0 && (u_kind < 0.5 || u_kind > 1.5)) || (u_look.y > 0.5 && p.y < 176.0 + u_look.z) ? 0.0 : 1.0;
    acc = over(acc, p.y > 362.0 && (p.x > 1756.0 || p.y > 470.0) ? ${rgb('#dbe4f0')} : ${rgb('#97a3b5')}, ink * texture2D(u_sheet, v_uv).r);
    ${OUT}
}
`;
}

/** The speed limit's sign: the American plate, or a red ring where the car's limits are in km/h. */
function sign() {
    const S = G.SIGN;
    return HEAD + BOX + `
uniform float u_kind;    // 0 none, 1 the plate, 2 the ring
uniform vec2 u_off;      // where it stands
uniform sampler2D u_sheet;
void main() {
    vec2 q = u_rect.xy + v_uv * u_rect.zw - u_off - ${v2(S.x + S.w / 2, S.y + S.h / 2)};
    vec4 acc = vec4(0.0);
    if (u_kind > 0.5) {
        float d = u_kind < 1.5 ? box(q, ${v2(S.w / 2, S.h / 2)}, 8.0) : length(q) - 34.0;
        acc = over(acc, ${rgb('#eef1f5')}, cov(d));
        if (u_kind < 1.5) acc = over(acc, ${rgb('#10151d')}, texture2D(u_sheet, v_uv).r); else acc = over(acc, ${rgb('#d3202a')}, cov(abs(d + 4.5) - 4.0));
    }
    ${OUT}
}
`;
}

/** The pager's dots, on the carbon brackets with a plate behind them and the title. */
function dots() {
    const D = G.DOTS;
    return HEAD + `
uniform float u_dot;
uniform float u_plate;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float i = clamp(floor((p.x - ${f(D.x)}) / ${f(D.step)} + 0.5), 0.0, ${f(D.n - 1)});
    vec4 acc = vec4(0.0);
    if (u_plate > 0.5) {
        float e = (abs(p.x - 960.0) - 192.0 + p.y * 0.70) * 0.82, k = max(e, p.y - 73.0);
        acc = over(acc, mix(${rgb('#151b25')}, ${rgb('#020304')}, p.y / 73.0), cov(k));
        acc = over(acc, vec3(1.0), 0.24 * cov(abs(k + 0.7) - 0.7) * step(3.0, p.y));
    }
    acc = over(acc, vec3(1.0), mix(0.28, 1.0, 1.0 - step(0.5, abs(i - u_dot))) * cov(length(p - vec2(${f(D.x)} + i * ${f(D.step)}, ${f(D.y)})) - 5.0));
    ${OUT}
}
`;
}

/** The center's own shapes: the car with its callouts or its tires, the song's cover and its progress. */
function mid() {
    const K = G.CAR, V = G.COVER, W = G.WAVE, T = G.TIRE, C = G.CALL, A = G.TRACK, R = G.REV;
    return HEAD + BOX + FROST + `
uniform float u_page;    // 1 the car with its callouts, 2 the tires, 3 the song, 4 the track page
uniform vec3 u_zone;     // where the yellow line, the red zone and the fuel cut's mark are on the revs' scale, 0..1 (mt_redline.js)
uniform float u_rev;     // its revs, 0..1 (-1: no value; -2: the brackets show them)
uniform float u_tires;   // how far the tires' boxes stand from the middle
uniform vec4 u_warn;     // a tire: 0 good, 1 amber, 2 red, 3 no value
uniform vec4 u_doors;    // 1: open. Front left, front right, rear left, rear right
uniform vec2 u_lids;     // the hood, the trunk
uniform vec3 u_accent;
uniform vec4 u_tint;     // the light behind the song: its colour and how much of it
uniform vec3 u_song;     // how far it is (below 0: not known); 1: there is a cover; 1: there is a song
uniform sampler2D u_cover;
uniform sampler2D u_car;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec4 acc = vec4(0.0);
    if (u_page > 3.5) {
        if (u_rev > -1.5) {
        // a tick every 100 revs at each side, long ones every 1,000; lit as they are passed
        vec2 e = vec2(960.0 - abs(p.x - 960.0), p.y) - ${v2(A.x, A.y)};
        float r = length(e), o = r - ${f(A.r)}, u = atan(-e.y, -e.x) * ${f(0.5 / A.half)} + 0.5, n = ${f(R.max / 100)};
        if (abs(o) < 26.0 && u > -0.01 && u < 1.01) {
            float i = floor(u * n + 0.5), z = abs(u * n - i) * ${f(2 * A.half * 100 / R.max)} * r, big = 1.0 - step(0.5, mod(i, 10.0)), on = step(i / n, u_rev + 0.0001) * step(0.0, u_rev), red = step(u_zone.y - 0.0001, i / n);
            vec3 c = red > 0.5 ? mix(${rgb('#7a1a20')}, ${RED}, on) : mix(${rgb('#7d889a')}, i / n > u_zone.x - 0.0001 ? ${rgb('#ffc21a')} : u_accent, max(on, 0.75 * step(u_zone.x - 0.0001, i / n)));
            float k = max(z - mix(1.3, 1.9, big), abs(o - mix(0.0, 3.0, big)) - mix(8.0, 12.0, big));
            acc = over(acc, c, on * 0.35 * exp(-max(k, 0.0) * max(k, 0.0) * 0.03)); acc = over(acc, c, cov(k));
        }
        }
        float x = abs(p.x - 960.0);
        acc = over(acc, vec3(1.0), mix(0.90, 0.25, clamp(x / 122.0, 0.0, 1.0)) * cov(max(abs(p.y - ${f(A.line)}) - 0.9, x - 122.0))); acc = over(acc, vec3(1.0), 0.72 * cov(max(abs(p.y - ${f(A.line)}) - 1.1, abs(x - 139.0) - 7.0)));
    } else if (u_page > 2.5) {
        if (u_song.z < 0.5) { gl_FragColor = vec4(0.0); return; }
        float g = max(1.0 - length((p - vec2(960.0, 305.0)) * vec2(0.00278, 0.00426)), 0.0);
        acc = over(acc, u_tint.rgb, u_tint.a * g);
        vec2 q = p - ${v2(V.x + V.size / 2, V.y + V.size / 2)}; float k = box(q, vec2(${f(V.size / 2)}), 14.0);
        if (k < 1.0) {
            vec3 pic;
            if (u_song.y > 0.5) pic = texture2D(u_cover, q * ${f(1 / V.size)} + 0.5).rgb;
            else {                                     // no cover: a tile with a note
                vec2 n = q * 0.62; pic = mix(u_accent * 0.6, ${rgb('#141b27')}, (q.x + q.y) * ${f(0.5 / V.size)} + 0.5);
                pic = mix(pic, vec3(1.0), 0.92 * cov(min(min(length((n - vec2(-13.0, 19.0)) * vec2(1.0, 1.25)) - 9.0, length((n - vec2(17.0, 13.0)) * vec2(1.0, 1.25)) - 9.0), min(min(max(abs(n.x + 5.5) - 1.6, abs(n.y) - 19.0), max(abs(n.x - 24.5) - 1.6, abs(n.y + 6.0) - 19.0)), max(abs(n.x - 9.5) - 16.6, abs(n.y + 20.0 + (n.x - 9.5) * 0.19) - 4.0))) / 0.62));
            }
            acc = over(acc, pic, cov(k)); acc = over(acc, vec3(1.0), 0.20 * cov(abs(k + 0.7) - 0.7));
        }
        float x = p.x - ${f(W.x)}, i = floor(x * ${f(1 / W.step)});
        if (u_song.x >= 0.0 && i >= 0.0 && i < ${f(W.n)} && abs(p.y - ${f(W.y)}) < 24.0) {      // only the shape of the progress bar, not the sound
            float h = 4.0 + 17.0 * abs(sin(i * 0.45) * cos(i * 0.13));
            acc = over(acc, i < u_song.x * ${f(W.n)} ? u_accent : ${rgb('#4a5361')}, cov(box(vec2(x - i * ${f(W.step)} - 4.0, p.y - ${f(W.y)}), vec2(2.25, h), 2.2)));
        }
    } else {
        vec2 q = (p - ${v2(K.x, K.y)}) * ${f(1 / K.k)}, s = vec2(p.x < 960.0 ? -1.0 : 1.0, p.y < 305.0 ? -1.0 : 1.0);
        float g = max(1.0 - length((p - vec2(960.0, 318.0)) * vec2(0.00667, 0.00465)), 0.0);
        acc = over(acc, u_accent, 0.20 * g);
        if (abs(q.x) < 92.0) {
            vec2 w = vec2(abs(q.x) - 72.0, q.y < 2.0 ? q.y + 88.0 : q.y - 92.0);
            float l = q.y < 2.0 ? (q.x < 0.0 ? u_warn.x : u_warn.y) : (q.x < 0.0 ? u_warn.z : u_warn.w);
            acc = over(acc, l > 2.5 || l < 0.5 ? ${rgb('#434d5b')} : l > 1.5 ? ${RED} : ${rgb('#fbb024')}, cov(box(w, vec2(8.5, 30.0), 7.0) * ${f(K.k)}));
            vec2 c = (q + vec2(84.0, 166.0)) / vec2(168.0, 336.0);
            if (c.x > 0.0 && c.x < 1.0 && c.y > 0.0 && c.y < 1.0) { vec4 pic = texture2D(u_car, c); acc = over(acc, mix(pic.rgb, ${RED}, 0.62 * max(u_lids.x * cov((q.y + 72.0) * ${f(K.k)}), u_lids.y * cov((110.0 - q.y) * ${f(K.k)}))), pic.a); }
        }
        // an open door: a red leaf that swings out from its hinge
        float rear = step(5.0, q.y), ajar = rear > 0.5 ? (q.x < 0.0 ? u_doors.z : u_doors.w) : (q.x < 0.0 ? u_doors.x : u_doors.y);
        if (ajar > 0.5) {
            vec2 h = vec2(abs(q.x) - 62.0, q.y - mix(-44.0, 25.0, rear)), leaf = mix(vec2(47.0, 29.0), vec2(43.0, 21.0), rear);
            float k = (length(h - leaf * clamp(dot(h, leaf) / dot(leaf, leaf), 0.0, 1.0)) - 4.0) * ${f(K.k)};
            acc = over(acc, ${RED}, 0.45 * exp(-max(k, 0.0) * max(k, 0.0) * 0.008)); acc = over(acc, ${RED}, cov(k));
        }
        if (u_page < 1.5) {
            float x = abs(p.x - 960.0), y = p.y - (s.y < 0.0 ? ${f(C.y[0] - 8)} : ${f(C.y[1] - 8)});
            acc = over(acc, u_accent, 0.70 * cov(max(abs(x - 130.0) - 44.0, abs(y) - 1.0)));
            acc = over(acc, u_accent, cov(length(vec2(x - 86.0, y)) - 5.0));
        } else {
            float y = s.y < 0.0 ? ${f(T.y[0] - 9)} : ${f(T.y[1] - 9)}, d = box(vec2(abs(p.x - 960.0) - u_tires, p.y - y), ${v2(T.w / 2, T.h / 2)}, 16.0), l = s.y < 0.0 ? (s.x < 0.0 ? u_warn.x : u_warn.y) : (s.x < 0.0 ? u_warn.z : u_warn.w);
            if (d < 2.0) {
                acc = frost(acc, d, (p.y - y) * ${f(1 / T.h)} + 0.5);
                if (l > 0.5 && l < 2.5) { vec3 c = l > 1.5 ? ${RED} : ${rgb('#fbb024')}; acc = over(acc, c, 0.16 * cov(d)); acc = over(acc, c, cov(abs(d + 1.0) - 1.0)); }
            }
        }
    }
    ${OUT}
}
`;
}

/** The boxes at the foot, and the song's note. */
function pills() {
    const P = G.PILL, cy = f(P.y + P.h / 2), at = (r) => 'box(p - vec2(' + f(r[0] + r[1] / 2) + ', ' + cy + '), vec2(' + f(r[1] / 2) + ', ' + f(P.h / 2) + '), ' + f(P.r) + ')';
    return HEAD + BOX + FROST + `
uniform float u_song;    // 1: the song's box is there
uniform float u_prog;    // how far the song is (below 0: not known)
uniform vec4 u_range;    // the box with the ranges: -1 the left one, 1 the right one, 0 none; the battery (below 0: none), the tank, 1: the tank is low
uniform vec3 u_accent;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float x = 960.0 - abs(p.x - 960.0), side = step(x, 640.0);
    if (x > ${f(P.left[0] + P.left[1] + 2)} && (u_song < 0.5 || x < ${f(P.mid[0] - 2)})) { gl_FragColor = vec4(0.0); return; }
    float d = side > 0.5 ? box(vec2(x - ${f(P.left[0] + P.left[1] / 2)}, p.y - ${cy}), ${v2(P.left[1] / 2, P.h / 2)}, ${f(P.r)}) : ${at(P.mid)};
    vec4 acc = frost(vec4(0.0), d, (p.y - ${f(P.y)}) / ${f(P.h)});
    if (side < 0.5 && u_prog >= 0.0 && abs(p.y - 584.0) < 8.0) {
        float at = 838.0 + 276.0 * u_prog;
        acc = over(acc, vec3(1.0), 0.16 * cov(box(p - vec2(976.0, 584.0), vec2(138.0, 1.5), 1.5)));
        acc = over(acc, u_accent, cov(max(box(p - vec2(976.0, 584.0), vec2(138.0, 1.5), 1.5), p.x - at))); acc = over(acc, vec3(1.0), cov(length(p - vec2(at, 584.0)) - 3.5));
    }
    if (side > 0.5 && u_range.x * (p.x - 960.0) > 0.0 && abs(p.y - 584.0) < 8.0) {
        float two = step(0.0, u_range.y), l = p.x - ${f(P.left[0])} - step(960.0, p.x) * ${f(G.W - 2 * P.left[0] - P.left[1])}, first = two * step(l, 160.0), wide = mix(272.0, 128.0, two), v = first > 0.5 ? u_range.y : u_range.z, z = l - 24.0 - (1.0 - first) * two * 144.0;
        float k = box(vec2(z - wide * 0.5, p.y - 584.0), vec2(wide * 0.5, 2.0), 2.0);
        acc = over(acc, vec3(1.0), 0.14 * cov(k));
        if (v >= 0.0) { acc = over(acc, first > 0.5 ? ${rgb('#34e39a')} : u_range.w > 0.5 ? ${rgb('#fbb024')} : ${rgb('#aebbd0')}, cov(max(k, z - wide * v))); acc = over(acc, vec3(1.0), cov(max(abs(z - wide * v) - 1.0, abs(p.y - 584.0) - 4.5))); }
    }
    if (side < 0.5 && p.x < 832.0) {
        vec2 n = p - vec2(815.0, 569.0);
        acc = over(acc, u_accent, cov(min(min(length(n - vec2(-6.0, 8.0)) - 4.2, length(n - vec2(6.0, 5.0)) - 4.2), min(max(abs(n.x + 3.0) - 1.3, abs(n.y) - 8.5), min(max(abs(n.x - 9.0) - 1.3, abs(n.y + 3.0) - 8.5), max(abs(n.x - 3.0) - 7.3, abs(n.y + 9.5 + (n.x - 3.0) * 0.25) - 2.2))))));
    }
    ${OUT}
}
`;
}

module.exports = { slant, SMAX, BOX, ground, bracket, left, right, sign, dots, mid, pills };
