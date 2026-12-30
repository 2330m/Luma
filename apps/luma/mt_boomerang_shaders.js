'use strict';
/**
 * mt_boomerang_shaders.js - the Boomerang design's fragment shaders (GLSL ES 1.00). Node 8. Few and short: that is what makes this design the quickest one.
 * At most two texture reads a pixel, no loops, alpha times u_alive (the watchdog). What has nothing to draw at a pixel leaves at once.
 */
const G = require('./mt_boomerang_geom');
const { HEAD, OUT, f, rgb } = require('./mt_ring_shaders');
const { ARROW } = require('./mt_apex_shaders');

const v2 = (a, b) => 'vec2(' + f(a) + ', ' + f(b) + ')';
/** How far a point is outside of a wing's edge. */
const EDGE = `float wingEdge(vec2 p) { float x = p.x; return smax(smax((133.9 - 0.122 * (x - 350.0) - p.y) * 0.9926, (206.0 - x) * 0.716 + (221.9 - p.y) * 0.698, 62.9), smax((180.0 - x) * 0.8324 + (p.y - 474.5) * 0.5542, p.y - 578.9, 47.7), 91.0); }\n`;
const RED = rgb('#ee2a2c'), TICK = rgb('#d6d3ce');

const BOX = 'float box(vec2 q, vec2 h, float r) { vec2 a = abs(q) - h + r; return length(max(a, vec2(0.0))) + min(max(a.x, a.y), 0.0) - r; }\n';
const SMAX = 'float smax(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return max(a, b) + h * h * k * 0.25; }\n';
/** The curves: x of each at this height (xo, xs, xi), and how far the height is from its bend. */
const slant = (n, c) => `float t${n} = q.y - ${f(c[2])}, r${n} = sqrt(t${n} * t${n} + ${f(c[4] * c[4])}), x${n} = ${f(c[0] - c[3] * c[4])} + ${f(c[1])} * t${n} + ${f(c[3])} * r${n};`;
const WIN = `uniform vec4 u_holdWin;
uniform vec4 u_parkWin;
float win(vec2 p, vec4 r, float f) {
    if (r.z <= 0.0) return 1.0;
    vec2 q = max(r.xy - p, p - r.xy - r.zw);
    return smoothstep(-f, 0.0, max(q.x, q.y));
}
`;
/** Everything behind is in parts, so that most of the panel costs next to nothing: plain black where nothing else is ... */
const flat = () => HEAD + `
uniform vec3 u_base;
void main() { gl_FragColor = vec4(u_base * u_bright, u_alive); }
`;
/** ... black with windows onto BMW's own signs ... */
const edge = () => HEAD + WIN + `
uniform vec3 u_base;
uniform vec4 u_gearWin;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    gl_FragColor = vec4(u_base * u_bright, win(p, u_gearWin, 0.01) * win(p, u_holdWin, 3.0) * win(p, u_parkWin, 3.0) * u_alive);
}
`;
/** ... the line between the gear and the speed ... */
const middle = () => HEAD + `
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float y = abs(p.y - ${f(G.MID.line)}), e = abs(p.x - 960.0);
    float k = max(cov(max(y - 1.5, e - ${f(G.MID.dash - 3)})) * 0.95, cov(max(y - 2.8, abs(e - y - ${f((G.MID.half + G.MID.dash) / 2)}) - ${f((G.MID.half - G.MID.dash) / 2 - 2)})));
    gl_FragColor = vec4(${rgb('#eef1f5')} * u_bright, k * u_alive);
}
`;
/** ... and a wing of dark glass at each side, open onto the phone's map while that is there. */
function ground() {
    return HEAD + SMAX + EDGE + WIN + `
uniform vec3 u_base;
uniform float u_shade;   // 1: the bracket throws its shadow on the glass
uniform vec3 u_wing;     // the glass
uniform vec3 u_rim;      // and its edge
uniform float u_map;     // 1: the phone's map is in this wing
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float a = 1.0, x = 960.0 - abs(p.x - 960.0);
    vec3 c = u_base; vec2 q = vec2(x, p.y); ${slant('o', G.FORGED.outer)}
    if (x < xo + 8.0) {
        float d = wingEdge(vec2(mix(x, ${f(G.HUB)} - (${f(G.HUB)} - x) * ${f(G.NARROW)}, u_map), p.y));
        if (d < 1.5 && x < xo) {
            // dark glass, lighter towards the bracket; its edge is clear at the top and all but gone at the outer end
            float high = clamp(1.0 - abs(p.y - 345.0) / 330.0, 0.0, 1.0), near = mix(clamp((xo + 2.0 - x) / 10.0, 0.0, 1.0), smoothstep(14.0, 104.0, xo - x), u_shade), in_ = clamp((x - 110.0) / 330.0, 0.0, 1.0);
            float mesh = 0.10 * max(step(3.0, mod(p.x, 4.0)), step(3.0, mod(p.y, 4.0))) * clamp((330.0 - p.y) / 200.0, 0.0, 1.0);      // a fine weave, clearest at the top
            c += u_wing * (0.30 + 0.70 * high) * near * mix(0.35, 1.0, in_) * (1.0 - mesh * 2.5) * cov(d);
            c = mix(c, u_rim, (0.16 + 0.62 * clamp(abs(p.y - 380.0) / 200.0, 0.0, 1.0)) * clamp((640.0 - x) / 160.0, 0.0, 1.0) * near * cov(abs(d + 1.2) - 1.1));
        }
        // the map: all of the wing, up to its edge and to the bracket
        if (u_map > 0.5) a = 1.0 - cov(d + 2.6) * clamp((xo + 6.0 - x) / 16.0, 0.0, 1.0) * step(103.0, p.y);
        if (p.x > 1740.0) a *= win(p, u_holdWin, 3.0) * win(p, u_parkWin, 3.0);
    }
    gl_FragColor = vec4(c * u_bright, a * u_alive);
}
`;
}

/**
 * One bracket, or its mirror, as a solid thing: a white edge, a groove behind it with the shift marks, and a broad face of satin carbon that is lit from
 * above: dark where it leaves the groove, a sheen along it, folds where it bends, a bright inner edge. It fills up to a red needle that glows on it, and
 * stands on a floor that mirrors a little of its light.
 */
function bracket() {
    const F = G.FORGED, R = G.REV, L = f(G.LEN), at = (v) => f(v / R.max);
    return HEAD + `
uniform float u_val;     // how far it is filled, 0..1; below 0: no value
uniform vec3 u_fill;
uniform vec3 u_line;     // the bright lines at the fill's sides
uniform vec3 u_needle;
uniform float u_hot;     // 1: red at the foot
uniform vec3 u_zone;     // where the yellow line, the red zone and the fuel cut's mark are on the revs' scale, 0..1 (mt_redline.js)
uniform float u_from;    // where the fill begins: 0 the foot; above it the eDrive gauge, which grows up and down from there
uniform float u_tail;
uniform float u_shade;   // 1: the numbers throw a shadow on what lies under them
uniform vec2 u_revs;     // 1: it shows the revs, with shift marks; how bright those are (they flash near the cut)
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw, q = vec2(960.0 - abs(p.x - 960.0), p.y);
    vec4 acc = vec4(0.0);
    ${slant('s', F.spine)}
    // away from the bracket nothing else is worked out
    float near = q.x - xs, i = 99.0;
    if (near > -14.0 && near < 150.0) {
    ${slant('i', F.inner)}
    // both ends run out to a point inward
    float up = max(${f(F.top + 6)} - q.y, 0.0) / 26.0, dn = max(q.y - ${f(F.foot + 1)}, 0.0) / 16.0, bow = dn * 6.0 - up * 5.4; up *= up; dn *= dn;
    float lean = ${f(F.spine[1])} + ${f(F.spine[3])} * ts / rs + bow, c = inversesqrt(1.0 + lean * lean);
    float j = near - 78.0 * up - 52.0 * dn, s = j * c; i = (q.x - xi - 40.0 * up - 20.0 * dn) * c;
    if (s > -6.0 && i < 12.0 && q.y > ${f(F.y0 - 2)} && q.y < ${f(F.y1 + 2)}) {
        float u = (${f(F.foot)} - q.y) * ${f(1 / G.LEN)}, d = max(max(-s, i), max(${f(F.y0)} - q.y, q.y - ${f(F.y1)})), past = (u - u_val) * ${L};
        float bend = 1.0 / (1.0 + (q.y - ${f(G.BENDS)}) * (q.y - ${f(G.BENDS)}) * 0.00005), on = u_val < 0.0 ? 0.0 : cov(u_from <= 0.0 ? past : max((u - max(u_val, u_from)) * ${L}, (min(u_val, u_from) - u) * ${L}));
        // v: across the face, 0 at the groove, 1 at its inner edge
        float v = clamp((s - 14.0) / max(s - 14.0 - i, 1.0), 0.0, 1.0), face = cov(13.0 - s) * cov(d + 1.0);
        if (d < 1.5) {
            // the body's side: the dark groove
            acc = over(acc, mix(${rgb('#020204')}, ${rgb('#15161c')}, clamp(s / 13.0, 0.0, 1.0)), cov(d));
            // the face. Three planes, folded where it bends; each falls away to the groove and catches light along its middle
            float hi = u - 0.715 - 0.055 * v, lo = u - 0.300 + 0.075 * v, plane = hi > 0.0 ? 0.62 : lo < 0.0 ? 1.12 : 0.88;
            float r1 = clamp(v * 1.15 + 0.10, 0.0, 1.0) * 0.8276, round_ = 0.34 + 2.64 * r1 * (1.0 - r1), k0 = max(1.0 - (v - 0.40) * (v - 0.40) * 9.0, 0.0), sheen = k0 * k0 * (0.35 + 0.65 * bend);
            // carbon: tows of thread over and under each other, each one round
            vec2 w = vec2(q.x + q.y * 0.30, q.y) / 3.0; float row = floor(w.y), tow = fract((w.x + row) * 0.25), warp = step(0.5, tow), thread = warp > 0.5 ? abs(fract(tow * 2.0) - 0.5) : abs(fract(w.y) - 0.5);
            float weave = (warp > 0.5 ? 0.024 : -0.016) + 0.030 * (0.5 - thread * 2.0);
            vec3 body = ${rgb('#4b4c56')} * plane * round_ + ${rgb('#8f91a3')} * 0.30 * sheen * plane + weave * (0.30 + 0.70 * round_) * 0.85;
            body += 0.05 * clamp(1.0 + hi * ${L} * 0.35, 0.0, 1.0) * step(0.0, -hi) + 0.05 * clamp(1.0 + lo * ${L} * 0.35, 0.0, 1.0) * step(0.0, -lo);
            acc = over(acc, max(body, 0.0), face);
            // filled: a satin light on the same shape, white along both sides
            acc = over(acc, u_fill * (0.20 + 0.72 * round_ + 0.16 * sheen) * (0.76 + 0.24 * plane) * (0.58 + 0.42 / (1.0 + abs(past) * 0.010)) + weave * 0.35, 0.92 * on * face);
            acc = over(acc, u_line, on * cov(max(abs(s - 14.5) - 1.3, d)));
            float foot = u_hot * clamp(1.0 - u * 9.0, 0.0, 1.0);
            acc = over(acc, ${RED}, foot * 0.40 * face * (1.0 - on));
            // the needle throws its light up the face
            if (u_val >= 0.0) {
                float glow = clamp(1.0 - past / 58.0, 0.0, 1.0) * (1.0 - on);
                acc = over(acc, u_needle * 0.8, 0.34 * glow * glow * step(0.0, past) * step(u_from, u_val) * face * (0.45 + 0.55 * round_));
                float n = max(abs(past - 2.0) - 5.2, max(11.5 - s, d + 1.0));
                acc = over(acc, u_needle * mix(0.82, 1.04, clamp(0.5 + (past - 2.0) * 0.10, 0.0, 1.0)), cov(n));
            }
            // the shift marks lie in the groove: yellow before the redline, red from there on, cut at every step; bright as they are reached. A white line where the fuel is cut
            if (u_revs.x > 0.5 && u > u_zone.x && u < 1.0 && s < 14.0) {
                float h = step(u_zone.y, u), k = (u - u_zone.x) * ${L}, len = (u_zone.y - u_zone.x) * ${L}, lit = u_val < 0.0 ? 0.0 : step(mix(u_zone.x, u_zone.y, h), u_val + 0.0001) * u_revs.y;
                vec3 m = h > 0.5 ? ${rgb('#f0232c')} : ${rgb('#f2b21c')};
                float cut = h > 0.5 ? 2.0 - (u - u_zone.y) * ${L} : max(1.8 - abs(k - len * 0.5), k - len + 1.4), e = max(max(abs(s - 8.8) - 3.6, cut), d);
                acc = over(acc, mix(m * 0.80, m, lit) * (0.86 + 0.20 * clamp((10.0 - s) * 0.2, 0.0, 1.0)), cov(e));
                acc = over(acc, vec3(1.0), cov(max(abs(u - u_zone.z) * ${L} - 1.3, max(abs(s - 8.8) - 5.0, d))));
            }
            // the eDrive gauge's two ranges, in the groove: blue where the motor drives, grey where it charges; bright as far as they are used
            if (u_from > 0.0 && s < 14.0) {
                float up = step(u_from, u), used = up > 0.5 ? step(u, u_val) : step(u_val, u) * step(0.0, u_val), e = max(max(abs(s - 8.8) - 2.6, 2.2 - abs(u - u_from) * ${L}), d);
                acc = over(acc, (up > 0.5 ? ${rgb('#3f97ee')} : ${rgb('#a9b4c4')}) * mix(0.42, 1.0, used), cov(e));
            }
            // the inner edge: a bevel, bright on its lip
            acc = over(acc, vec3(0.0), 0.45 * cov(abs(i + 5.0) - 2.2) * face * (1.0 - on));
            acc = over(acc, mix(${rgb('#6f717d')}, ${rgb('#f4f5f8')}, max(bend, 0.8 * on)), cov(max(abs(i + 1.4) - 1.3, d)));
        }
        // the white edge, and its ticks: blunt bars, long and short in turn, each with a thin shadow
        float lower = step(u, u_from), st = u_from <= 0.0 ? ${f(1 / G.STEPS)} : lower > 0.5 ? u_from * 0.5 : (1.0 - u_from) * 0.25, o = lower > 0.5 ? 0.0 : u_from, m = floor((clamp(u, 0.0, 1.0) - o) / st + 0.5), y = (u - o - m * st) * ${L};
        m = o + m * st; m = m < 0.001 ? 0.0 : m > 0.999 ? ${f(G.STEPS)} : mod(floor((m - o) / st + 0.5), 2.0) < 0.5 ? 2.0 : 1.0; float reach = m < 0.5 || m > ${f(G.STEPS - 0.5)} ? 16.0 : mix(29.0, 17.0, mod(m, 2.0)), h = length(vec2(max(s - reach, 0.0), y)) - 2.1;
        if (s > 2.0) { acc = over(acc, vec3(0.0), 0.55 * cov(h - 1.8)); acc = over(acc, ${rgb('#f1f2f5')}, cov(h)); }
        acc = over(acc, mix(${rgb('#d5d8e0')}, vec3(1.0), max(on, bend)), (1.0 - u_tail * step(q.y, 100.0) * smoothstep(686.0, 716.0, q.x)) * cov(max(abs(s) - 3.2, max(${f(F.y0 + 3.5)} - q.y, q.y - ${f(F.y1 - 2.5)}))));
    }
    }
    // the tail at the top: a thin blade of glass that the white edge runs out into
    if (q.y < 100.0 && u_tail > 0.5) {
        float hi = 88.0 - (q.x - 692.0) * 0.196, lo = 98.0 - (q.x - 700.0) * 0.337, t = clamp((q.x - 690.0) / 94.0, 0.0, 1.0);
        acc = over(acc, mix(${rgb('#c9cad8')}, u_fill, 0.25), cov(max(hi - q.y, q.y - lo)) * smoothstep(0.0, 0.15, t) * mix(0.60, 0.34, t));
        acc = over(acc, vec3(1.0), cov(abs(q.y - hi) - mix(1.6, 0.4, t)) * smoothstep(690.0, 704.0, q.x) * step(q.x, 784.0) * (1.0 - t * 0.5));
    }
    if (u_shade > 0.5 && (acc.a > 0.02 || q.y > 572.0) && i > -30.0) acc = over(acc, vec3(0.0), 0.60 * texture2D(u_sheet, v_uv - vec2(2.5, 3.5) / u_rect.zw).r);
    if (i > -14.0 || q.y > ${f(F.y1 + 1)} || q.x < 610.0) acc = over(acc, ${rgb('#f4f7fb')}, (q.x < 610.0 ? 0.7 : 1.0) * texture2D(u_sheet, v_uv).r);
    ${OUT}
}
`;
}

/**
 * The floor under a bracket: a pool of its light, in its own colour; its two legs mirrored in it, running out; and the tail at the foot, a blade of glass that
 * runs up and inward behind the 0.
 */
function floor() {
    return HEAD + `
uniform vec3 u_glow;
uniform vec2 u_on;       // the pool with the legs, the tail
float seg(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, q = p - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0.0, 1.0)); }
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw, q = vec2(960.0 - abs(p.x - 960.0), p.y);
    vec4 acc = vec4(0.0);
    if (u_on.x > 0.0 && q.y > 578.0) {
        vec2 e = (q - vec2(642.0, 617.0)) / vec2(152.0, 33.0), c = (q - vec2(646.0, 616.0)) / vec2(92.0, 15.0);
        float g = max(1.0 - dot(e, e), 0.0), k = max(1.0 - dot(c, c), 0.0);
        acc = over(acc, u_glow, u_on.x * (0.40 * g * g + 0.30 * k * k));
        float leg = min(min(seg(q, vec2(640.0, 627.0), vec2(614.0, 652.0)), seg(q, vec2(676.0, 627.0), vec2(664.0, 652.0))), seg(q, vec2(640.0, 627.0), vec2(676.0, 627.0)));
        acc = over(acc, mix(u_glow, vec3(1.0), 0.35), u_on.x * 0.62 * cov(leg - 0.8) * clamp((650.0 - q.y) / 22.0, 0.0, 1.0));
    }
    if (u_on.y > 0.0 && q.x > 676.0 && q.y < 604.0) {
        float up = 580.0 - (q.x - 687.0) * 0.674, dn = 596.0 - (q.x - 704.0) * 0.755, t = clamp((q.x - 684.0) / 78.0, 0.0, 1.0), d = max(up - q.y, q.y - dn);
        acc = over(acc, mix(${rgb('#a9a9ba')}, u_glow, 0.45), cov(max(d, 551.0 - q.y)) * mix(0.16, 0.52, t));
        acc = over(acc, vec3(1.0), 0.55 * t * cov(max(max(d, 551.0 - q.y), min(552.4 - q.y, dn - 1.4 - q.y) * 0.0 + 1.0 - step(q.y, 552.4))));
        // a last streak of it beyond, all but gone
        acc = over(acc, u_glow, 0.13 * cov(max(max(up - 9.0 - q.y, q.y - dn - 5.0), q.y - 551.0)) * clamp((798.0 - q.x) / 50.0, 0.0, 1.0) * clamp((q.y - 512.0) / 24.0, 0.0, 1.0));
    }
    ${OUT}
}
`;
}

/** Three bars, one over the other, each falling away to the right: how sharp the car is set. Beside the gear, on its line. */
function bars() {
    return HEAD + `
uniform vec3 u_at;       // the line they stand on, their size, how many are lit
float bar(vec2 p, float y, float h, float drop, float flat_) { float s = max(p.x - 27.0, 0.0) * drop; return max(max(-p.x, p.x - 50.0), max(y + s - p.y, p.y - y - h - s * flat_)); }
void main() {
    vec2 p = v_uv * u_rect.zw; p = vec2(p.x, p.y + u_rect.y - u_at.x) / u_at.y + vec2(0.0, 47.0);
    vec3 d = vec3(bar(p, 33.0, 14.0, 0.33, 0.0), bar(p, 16.5, 12.5, 0.58, 0.55), bar(p, 0.0, 12.5, 0.70, 0.80)), on = mix(vec3(0.24), vec3(1.0), step(vec3(0.5, 1.5, 2.5), vec3(u_at.z)));
    vec3 a = clamp(0.5 - d * u_at.y, 0.0, 1.0) * on;
    gl_FragColor = vec4(${rgb('#eef0f4')} * u_bright, max(a.x, max(a.y, a.z)) * step(0.5, u_at.z) * u_alive);
}
`;
}

/** Luma's emblem: two small boomerangs back to back, lit from above in the colour of the large ones, and a fine line between them. */
function emblem() {
    return HEAD + `
uniform vec3 u_fill;
void main() {
    vec2 p = v_uv * u_rect.zw - vec2(48.0, 23.0); float x = abs(p.x), y = p.y;
    float o = 40.0 - 0.30 * abs(y + 2.0) * step(y, -2.0) * 2.6 - 0.62 * max(y + 2.0, 0.0), i = o - 13.0 + 0.10 * abs(y + 2.0), d = max(max(x - o, i - x) * 0.80, abs(y) - 19.0);
    float light = clamp(0.62 - y * 0.020 + (x - i) * 0.018, 0.0, 1.0);
    vec4 acc = vec4(0.0);
    acc = over(acc, u_fill * (0.45 + 0.75 * light), cov(d));
    acc = over(acc, vec3(1.0), cov(max(abs(x - o) * 0.80 - 1.0, abs(y) - 19.0)));
    acc = over(acc, vec3(0.93), 0.9 * cov(max(abs(y + 2.0) - 0.9, x - 12.0)) * clamp((14.0 - x) / 8.0, 0.0, 1.0));
    ${OUT}
}
`;
}

/** A widget at either side, from its middle: two scales, the four tires, the g meter, rows of values, the song, or the next turn over the map. */
function wing() {
    const D = G.DIAL, b = G.BAR, T = G.TURN, H = G.THUMB, N = G.LINE;
    return HEAD + BOX + ARROW + `
uniform float u_kind;    // 0 nothing, 1 two scales, 2 the tires, 3 the g meter, 4 rows, 5 the song, 6 the map, 7 the drive
uniform vec4 u_bars;     // each scale: from, to (0..1; below 0: no value)
uniform vec2 u_at;       // where their pointers stand (below 0: no value)
uniform vec2 u_hotAt;    // from where on each is red (2: nowhere)
uniform vec3 u_level;    // 1 amber, 2 red
uniform vec4 u_third;    // a third scale: from, to, its pointer, from where on it is red
uniform vec3 u_rows;     // where the scales stand (0: no third)
uniform vec4 u_mark;     // the g meter's dot: x, y in px, 1: there is one; a tire: 0 good, 1 amber, 2 red, 3 no value; the turn: 1: there is one, its arrow; the rows: how many
uniform vec2 u_song;     // 1: there is a cover; how far the song is (below 0: not known)
uniform vec3 u_needle;
uniform sampler2D u_sheet;
uniform sampler2D u_thumb;
void main() {
    vec2 p = vec2((v_uv.x - 0.5) * u_rect.z, u_rect.y + v_uv.y * u_rect.w);
    vec4 acc = vec4(0.0);
    if (u_kind < 0.5) { gl_FragColor = acc; return; }
    if (u_kind < 1.5) {
        // as BMW draws them: one slanted bar, white up to the value, cut at every mark; a red pointer that stands proud of it, red where it is too much
        float one = step((u_rows.x + u_rows.y) * 0.5, p.y), two = step(1.0, u_rows.z) * step((u_rows.y + u_rows.z) * 0.5, p.y), y = p.y - mix(mix(u_rows.x, u_rows.y, one), u_rows.z, two), x = p.x - y * 0.8 + ${f(b.w / 2)};
        if (abs(y) < 22.0) {
            vec2 e = two > 0.5 ? u_third.xy : one > 0.5 ? u_bars.zw : u_bars.xy, a = two > 0.5 ? u_third.zw : one > 0.5 ? vec2(u_at.y, u_hotAt.y) : vec2(u_at.x, u_hotAt.x);
            float l = two > 0.5 ? u_level.z : one > 0.5 ? u_level.y : u_level.x, k = max(-x, x - ${f(b.w)}) * 0.78, t = x * ${f(4 / b.w)}, i = floor(t + 0.5), g = abs(t - i) * ${f(b.w / 4)} * 0.78, red = step(a.y * ${f(b.w)}, x);
            vec3 hot = ${rgb('#e8262e')};
            acc = over(acc, mix(${rgb('#9d9fc4')}, hot, red), cov(max(abs(y) - 4.2, k)));
            if (e.y >= 0.0) acc = over(acc, l > 1.5 ? ${RED} : l > 0.5 ? ${rgb('#fbb024')} : l < -0.5 ? ${rgb('#34e39a')} : vec3(1.0), cov(max(abs(y) - 4.2, max(k, max(e.x * ${f(b.w)} - x, x - e.y * ${f(b.w)}) * 0.78))));
            if (i > 0.5 && i < 3.5) acc = over(acc, ${rgb('#07080c')}, 0.9 * cov(max(g - 0.9, abs(y) - 4.4)));
            if (i > -0.5 && i < 4.5) acc = over(acc, mix(${rgb('#c3c5e0')}, hot, red), cov(max(g - 0.9, abs(y - 7.5) - 3.0)));
            if (a.x >= 0.0) acc = over(acc, u_needle, cov(max(abs(x - a.x * ${f(b.w)}) * 0.78 - 2.6, abs(y + 3.5) - 9.0)));
        }
    } else if (u_kind < 2.5) {
        // a cross of hairlines, and in its middle a small car: each wheel green, amber, red, or grey without a value
        vec2 c = (p - vec2(0.0, ${f(G.CROSS.y)})), w = abs(c) - vec2(10.4, 14.5); float k = box(c, vec2(9.6 - 0.0022 * c.y * c.y, 25.0), 5.5), l = c.y < 0.0 ? (c.x < 0.0 ? u_mark.x : u_mark.y) : (c.x < 0.0 ? u_mark.z : u_mark.w);
        acc = over(acc, vec3(1.0), 0.55 * cov(min(max(abs(c.x) - 0.9, abs(abs(c.y) - 56.0) - 22.0), max(abs(c.y) - 0.9, abs(abs(c.x) - 52.0) - 30.0))));
        acc = over(acc, l > 2.5 ? ${rgb('#5b5957')} : l > 1.5 ? ${RED} : l > 0.5 ? ${rgb('#f2ae2e')} : ${rgb('#4fae5b')}, cov(box(w, vec2(1.7, 4.6), 1.0)));
        acc = over(acc, mix(${rgb('#5a5c62')}, ${rgb('#b9bbc1')}, 1.0 - abs(c.x) * 0.10), cov(k)); acc = over(acc, ${rgb('#0d0e11')}, cov(max(box(c - vec2(0.0, 3.0), vec2(7.0 - 0.09 * abs(c.y - 3.0), 13.5), 4.0), 0.9 - abs(abs(c.y - 3.0) - 7.6)))); acc = over(acc, ${rgb('#8f9197')}, cov(box(c - vec2(0.0, 3.0), vec2(5.0, 6.4), 1.6)));
    } else if (u_kind < 3.5) {
        // two rings, 0.6 and 0.4 g, the inner one with a broad arc at each side; a cross through both, and the dot
        vec2 q = p - vec2(0.0, ${f(D.y)}), a = abs(q); float r = length(q), ang = atan(a.y, a.x);
        if (r < ${f(D.r + 18)}) {
            float ray = abs(fract(atan(q.y, q.x) * ${f(6 / Math.PI)} + 0.5) - 0.5) * r * ${f(Math.PI / 6)}, label = step(q.y, 0.0) * step(a.x, 26.0);
            acc = over(acc, ${rgb('#c9cbd6')}, 0.90 * cov(abs(r - ${f(D.r)}) - 0.9) * cov(1.6 - ray));
            acc = over(acc, ${rgb('#c9cbd6')}, 0.70 * cov(abs(r - ${f(D.r * 2 / 3)}) - 0.8) * step(0.72, ang));
            acc = over(acc, ${rgb('#8d90a8')}, 0.85 * cov(max(abs(r - ${f(D.r * 2 / 3)}) - 4.2, max((ang - 0.70) * r, 3.0 - a.y))));
            acc = over(acc, ${rgb('#c9cbd6')}, 0.75 * cov(max(min(a.x, a.y) - 0.8, r - ${f(D.r + 14)})) * (1.0 - label * step(${f(D.r * 2 / 3 - 4)}, a.y)));
            if (u_mark.z > 0.5) { float k = length(q - u_mark.xy); acc = over(acc, u_needle, 0.5 * exp(-max(k - 7.0, 0.0) * max(k - 7.0, 0.0) * 0.03)); acc = over(acc, u_needle, cov(k - 7.5)); }
        }
    } else if (u_kind < 4.5) {
        // a hairline between two rows
        float k = floor((p.y - ${f(G.ROWS.y[0] - 10)}) / ${f(G.ROWS.step)} + 0.5), y = p.y - ${f(G.ROWS.y[0] + 18 - G.ROWS.step)} - k * ${f(G.ROWS.step)};
        if (k > 0.5 && k < u_mark.x - 0.5) acc = over(acc, vec3(1.0), 0.18 * cov(max(abs(y) - 0.6, abs(p.x) - ${f(G.ROWS.w / 2)})));
    } else if (u_kind < 5.5) {
        vec2 t = p - vec2(0.0, ${f(H.y + H.size / 2)}); float k = box(t, vec2(${f(H.size / 2)}), 9.0);
        if (k < 1.0) acc = over(acc, u_song.x > 0.5 ? texture2D(u_thumb, t / ${f(H.size)} + 0.5).rgb : mix(${rgb('#2a323f')}, ${rgb('#141b27')}, t.y / ${f(H.size)} + 0.5), cov(k));
if (u_song.y >= 0.0) { float y = p.y - ${f(N.y)}, x = p.x + ${f(N.w / 2)}, w = max(-x, x - ${f(N.w)}); acc = over(acc, x < u_song.y * ${f(N.w)} ? u_needle : u_needle * 0.32, cov(max(abs(y + 6.0) - 4.0, w))); acc = over(acc, vec3(0.96), cov(max(abs(y) - 1.2, w))); acc = over(acc, vec3(0.96), cov(max(min(abs(x), abs(x - ${f(N.w)})) - 1.0, abs(y - 3.0) - 3.0))); }
    } else if (u_kind > 6.5) {
        // the drive: under every word its steps, slanted, red as far as they go
        float k = floor((p.y - ${f(G.SETUP.y[0] - 30)}) / 60.0), y = p.y - ${f(G.SETUP.y[0] + 15)} - k * 60.0, x = p.x - ${f(G.SETUP.x0)} + y * 1.1, i = floor(x / ${f(G.SETUP.step)});
        if (k > -0.5 && k < 3.5 && x > 0.0) {
            float n = k < 0.5 ? u_mark.x : k < 1.5 ? u_mark.y : k < 2.5 ? u_mark.z : u_mark.w, of = k < 1.5 ? 3.0 : 2.0;
            if (i < of) acc = over(acc, i < n - 0.5 ? ${rgb('#c9241f')} : ${rgb('#74767e')}, cov(max(abs(y) - 3.4, max(x - i * ${f(G.SETUP.step)} - ${f(G.SETUP.step - 5)}, 0.5 - x + i * ${f(G.SETUP.step)}) * 0.67)));
        }
    } else if (u_mark.x > 0.5) {
        vec2 q = p - vec2(${f(-T.w / 2)}, ${f(T.y)});
        acc = over(acc, ${rgb('#070a10')}, 0.92 * cov(box(q - ${v2(T.w / 2, T.h / 2)}, ${v2(T.w / 2, T.h / 2)}, 5.0)));
        if (dot(u_mark.yz, u_mark.yz) > 0.5 && q.x < 48.0) acc = over(acc, ${rgb('#e2e8f0')}, cov(arrow(q - vec2(25.0, 33.0), u_mark.yz)));
    }
    if (u_kind < 4.5 || u_kind > 6.5) acc = over(acc, ${rgb('#f2f4f8')}, texture2D(u_sheet, v_uv).r);
    ${OUT}
}
`;
}

/** The song's cover, large, like a shadow on the wing's glass: darkened, its colours half gone, fading towards the bracket, the edge and the foot. */
function shade() {
    return HEAD + SMAX + EDGE + `
uniform sampler2D u_cover;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw, q = vec2(960.0 - abs(p.x - 960.0), p.y);
    float d = wingEdge(q), a = cov(d + 2.0) * clamp((q.x - 118.0) / 90.0, 0.0, 1.0) * clamp((590.0 - q.x) / 260.0, 0.0, 1.0) * clamp((576.0 - p.y) / 110.0, 0.0, 1.0) * clamp((p.y - 100.0) / 70.0, 0.0, 1.0);
    vec3 c = texture2D(u_cover, v_uv).rgb;
    gl_FragColor = vec4(mix(vec3(dot(c, vec3(0.30, 0.59, 0.11))), c, 0.55) * 0.62 * u_bright, 0.72 * a * (2.0 - a) * u_alive);
}
`;
}

/** A corner gauge, or its mirror, after BMW's own: a double line with notches, a bar at both ends and in the middle, the fill set in from it, a needle that glows. */
function corner() {
    const P = G.EDGE.parts, at = (p) => v2(p[0], p[1]), pt = (u, e) => at(G.edgePoint(u, e)), H = 0.5, len = f(G.Z1 - G.Z0);
    const line = (q) => `vec2(${f(q.s)} + dot(q - ${at(q.p)}, ${at(q.d)}), dot(q - ${at(q.p)}, ${at(q.n)}))`;
    const bend = (q) => `{ vec2 k = q - ${at(q.c)}; g = vec2(${f(q.s)} + ${f(q.r)} * atan(dot(k, ${at(q.d)}), -dot(k, ${at(q.n)})), ${f(q.r)} - length(k)); }`;
    const past = (q) => `dot(q - ${at(q.p)}, ${at(q.d)})`;
    const dir = (m) => at([1 / Math.sqrt(1 + m * m), -m / Math.sqrt(1 + m * m)]);
    return HEAD + SMAX + `
uniform float u_val;     // 0..1; below 0: no value
uniform vec4 u_at;       // the needle's outer end, and its direction inward
uniform vec2 u_zone;     // up to where it is red (below 0: blue, cold; 0: neither), and from where on it is red (2: nowhere)
uniform float u_level;
uniform vec3 u_fill;
uniform vec3 u_needle;
uniform vec3 u_hot;      // the needle's bright end
uniform sampler2D u_sheet;
float seg2(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, q = p - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0.0, 1.0)); }
// a bar's own axes: along it from its outer end, and under it
vec2 axes(vec2 q, vec2 o, vec2 d) { q -= o; return vec2(dot(q, d), dot(q, vec2(-d.y, d.x))); }
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw, q = (vec2(960.0 - abs(p.x - 960.0), p.y) - ${at(G.toPanel([0, 0]))}) * ${f(1 / G.SCALE)}, g;      // in the size it was measured in
    // where this is: x, how far along the edge; y, how far inside of it
    if (${past(P[0])} < ${f(P[0].len)}) g = ${line(P[0])};
    else if (${past(P[2])} < 0.0) ${bend(P[1])}
    else if (${past(P[2])} < ${f(P[2].len)}) g = ${line(P[2])};
    else if (${past(P[4])} < 0.0) ${bend(P[3])}
    else g = ${line(P[4])};
    vec4 acc = vec4(0.0);
    float e = g.y, u = (g.x - ${f(G.Z0)}) * ${f(1 / (G.Z1 - G.Z0))};
    if (e > -3.0 && e < 90.0) {
        vec2 t = axes(q, ${v2(45.5, 406.0)}, ${dir(0.18)}), h = axes(q, ${v2(48.0, 512.0)}, ${dir(0.27)}), z = axes(q, ${v2(146.0, 564.5)}, ${dir(0.40)}), n = axes(q, u_at.xy, u_at.zw);
        float inside = cov(-t.y) * cov(min(z.y + 1.0, q.x - 147.0)) * step(6.0, e) * clamp(1.0 - z.x * 0.021, 0.0, 1.0), away = max(e - 7.0, 0.0), low = step(0.0001, abs(u_zone.x)), top = step(u_zone.y, 1.0);
        vec3 cold = u_zone.x < 0.0 ? ${rgb('#3f9bf0')} : ${rgb('#f0202c')}, warm = ${rgb('#f0202c')};
        // the empty scale: a grey sheen that falls off inward
        acc = over(acc, ${rgb('#8b8a90')}, 0.50 * inside * exp(-away * away * 0.0011));
        // the fill, set in from the line: up to the needle, bright along its edge
        float r = -smax(${f(G.FILL)} - e, z.y + 7.5, 12.0), in_ = max(r, 0.0), run = clamp(1.0 - z.x * 0.021, 0.0, 1.0);
        if (u_val >= 0.0) {
            float on = cov(-n.y) * run; vec3 c = u_level > 1.5 ? ${RED} : u_level > 0.5 ? ${rgb('#fbb024')} : u_fill;
            float seam = min(abs(fract(-n.y / 27.0) - 0.5) * 27.0, 9.0), lit = mix(0.26, 0.56, clamp(1.0 + n.y / 70.0, 0.0, 1.0));      // a little brighter under the needle
            acc = over(acc, c, lit * on * cov(-r) * exp(-in_ * in_ * 0.0015) * (1.0 - 0.45 * cov(seam - 0.4)));
            acc = over(acc, mix(c, vec3(1.0), 0.6), on * cov(abs(r) - 1.3));
        }
        // the three bars: a bright edge and a softer band, gone after some 45 px
        float a = clamp(1.0 - t.x * 0.022, 0.0, 1.0) * cov(-t.x + t.y * 0.8), b = clamp(1.0 - h.x * 0.020, 0.0, 1.0) * cov(-h.x), d = clamp(1.0 - z.x * 0.0195, 0.0, 1.0) * cov(-z.x);
        acc = over(acc, mix(${rgb('#77747a')}, warm * 0.86, top), 0.85 * a * cov(abs(t.y + 5.0) - 4.6));
        acc = over(acc, mix(${rgb('#f0eeec')}, ${rgb('#ff5a3a')}, top), a * cov(abs(t.y) - 1.7));
        acc = over(acc, ${rgb('#8f8c8a')}, 0.55 * b * cov(abs(h.y - 4.0) - 2.8));
        acc = over(acc, ${rgb('#f0eeec')}, b * cov(abs(h.y) - 1.8));
        acc = over(acc, mix(${rgb('#77747a')}, cold * mix(0.74, 0.92, step(z.y, 4.0)), low), 0.95 * d * cov(abs(z.y - 5.2) - 4.8));
        acc = over(acc, mix(${rgb('#f0eeec')}, cold, low), d * cov(abs(z.y) - 1.2));
        // the double line, open at the middle's notch, with a tick at each quarter
        float cutL = u - abs(u_zone.x), cutH = u_zone.y - u, m = abs(u - 0.5) * ${len};
        vec3 ink = low > 0.5 && cutL < 0.0 ? cold : cutH < 0.0 ? ${rgb('#ff3a2e')} : vec3(1.0);
        float gap = max(low * cov(abs(cutL) * ${len} - 0.8), cov(abs(cutH) * ${len} - 0.8));
        acc = over(acc, ${rgb('#cfc9c4')}, cov(abs(e) - 1.0) * cov(max(-g.x, g.x - ${f(G.EDGE.len + 3)})));
        float k = max(abs(e - 5.7) - 1.9, max(-u, u - 1.0) * ${len}), w = min(abs(u - 0.25), abs(u - 0.75)) * ${len};
        k = min(max(k, 1.1 - m), max(w - 1.5, abs(e - 9.0) - 4.0));
        acc = over(acc, ink, cov(k) * (1.0 - gap));
        // the notches: how the line turns into each bar
        k = min(seg2(q, ${pt(1, 5.7)}, ${v2(45.0, 407.2)}), seg2(q, ${v2(40.4, 396.6)}, ${v2(47.5, 403.6)})) - 1.6;
        acc = over(acc, mix(vec3(1.0), ${rgb('#ff4a34')}, top), cov(k));
        acc = over(acc, vec3(1.0), cov(min(seg2(q, ${pt(H + 0.012, 5.7)}, ${v2(50.0, 511.6)}), seg2(q, ${pt(H - 0.012, 5.7)}, ${v2(58.0, 509.8)})) - 1.6));
        k = min(seg2(q, ${pt(0, 5.7)}, ${v2(145.4, 564.8)}), seg2(q, ${v2(148.4, 573.2)}, ${v2(149.4, 564.6)})) - 1.5;
        acc = over(acc, mix(vec3(1.0), cold, low), cov(k));
        // the needle: bright at its outer end, dark and gone inward
        if (u_val >= 0.0) {
            float x = clamp(n.x / 50.0, 0.0, 1.0); k = max(abs(n.y) - 4.6, 17.5 - e);
            acc = over(acc, u_needle, 0.35 * (1.0 - x) * exp(-max(k, 0.0) * max(k, 0.0) * 0.06) * step(-6.0, n.x));
            acc = over(acc, mix(mix(u_hot, u_needle, clamp(x * 2.6, 0.0, 1.0)), u_needle * 0.55, clamp(x * 1.6 - 0.6, 0.0, 1.0)), (1.0 - x * x) * cov(k));
        }
    }
    acc = over(acc, vec3(1.0), texture2D(u_sheet, v_uv).r);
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

module.exports = { emblem, floor, bars, flat, edge, middle, ground, bracket, wing, shade, corner, sign };
