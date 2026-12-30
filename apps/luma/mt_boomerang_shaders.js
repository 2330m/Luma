'use strict';
/**
 * mt_boomerang_shaders.js - the Boomerang design's fragment shaders (GLSL ES 1.00). Node 8. Few and short: that is what makes this design the quickest one.
 * At most two texture reads a pixel, no loops, alpha times u_alive (the watchdog). What has nothing to draw at a pixel leaves at once.
 */
const G = require('./mt_boomerang_geom');
const { HEAD, OUT, f, rgb } = require('./mt_ring_shaders');
const { ARROW } = require('./mt_apex_shaders');
const { SHEEN } = require('./mt_boomerang_art');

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
/** ... and a wing of dark glass at each side, open onto the phone's map while that is there. Its shape is a picture: mt_boomerang_art.js, glass(). */
function ground() {
    return HEAD + WIN + `
uniform vec3 u_base;
uniform vec3 u_wing;     // the glass
uniform vec3 u_rim;      // and its edge
uniform float u_map;     // 1: the phone's map is in this wing; -1: no glass at all, plain black
uniform sampler2D u_glass;
void main() {
    float x = u_rect.x + v_uv.x * u_rect.z, a = 1.0;
    vec4 t = vec4(0.0); if (u_map > -0.5) t = texture2D(u_glass, vec2(x > 960.0 ? 1.0 - v_uv.x : v_uv.x, v_uv.y));
    if (u_map > 0.5) { a = t.a; t.rg = vec2(0.0, t.b); }
    if (x > 1740.0) { vec2 p = vec2(x, u_rect.y + v_uv.y * u_rect.w); a *= win(p, u_holdWin, 3.0) * win(p, u_parkWin, 3.0); }
    gl_FragColor = vec4(mix(u_base + u_wing * t.r, u_rim, t.g) * u_bright, a * u_alive);
}
`;
}

/**
 * One bracket, or its mirror. The solid thing itself is a picture: mt_boomerang_art.js, bracket(). Here is what moves on it: the fill, the needle and its
 * light, the marks in the groove; and the colours that are chosen. All of these but the marks depend on the height alone.
 */
function bracket() {
    const F = G.FORGED, L = f(G.LEN);
    return HEAD + `
uniform float u_val;     // how far it is filled, 0..1; below 0: no value
uniform vec3 u_fill;
uniform vec3 u_line;     // the bright lines at the fill's sides
uniform vec3 u_needle;
uniform float u_hot;     // 1: red at the foot
uniform vec3 u_zone;     // where the yellow line, the red zone and the fuel cut's mark are on the revs' scale, 0..1 (mt_redline.js)
uniform float u_from;    // where the fill begins: 0 the foot; above it the eDrive gauge, which grows up and down from there
uniform vec2 u_revs;     // 1: it shows the revs, with shift marks; how bright those are (they flash near the cut)
uniform sampler2D u_sheet;
vec3 metal(float v) { return mix(vec3(0.873, 0.885, 1.0), vec3(0.975, 0.985, 1.0), smoothstep(0.35, 0.80, v)); }
void main() {
    vec4 t = texture2D(u_sheet, v_uv);
    if (t.b < 0.002) { gl_FragColor = vec4(0.0); return; }
    vec2 q = vec2(960.0 - abs(u_rect.x + v_uv.x * u_rect.z - 960.0), u_rect.y + v_uv.y * u_rect.w);
    float a = min(t.b * 2.00787, 1.0), side = max(t.b * 1.99219 - 0.99219, 0.0), face = min(t.a + side, 1.0);
    float u = (${f(F.foot)} - q.y) / ${L}, past = (u - u_val) * ${L};
    float on = u_val < 0.0 ? 0.0 : cov(u_from <= 0.0 ? past : max((u - max(u_val, u_from)) * ${L}, (min(u_val, u_from) - u) * ${L}));
    // empty: a cool grey, white where it is light
    vec3 c = t.r * metal(t.r);
    c = mix(c, ${RED}, u_hot * clamp(1.0 - u * 9.0, 0.0, 1.0) * 0.40 * face);
    // filled: its colour, brightest under the needle
    c = mix(c, t.g * mix(mix(metal(t.g), u_line, side), u_fill * (0.58 + 0.42 / (1.0 + abs(past) * 0.010)), t.a), on);
    if (u_val >= 0.0) {
        // the needle, and the light it throws up the face
        float glow = clamp(1.0 - past / 58.0, 0.0, 1.0) * (1.0 - on);
        c = mix(c, u_needle * 0.8, 0.34 * glow * glow * step(0.0, past) * step(u_from, u_val) * face * min(0.30 + 0.73 * t.g, 1.0));
        // a round bar that stands off the face: its shadow under it, a lit crest, a dark belly, a thin rim
        c *= 1.0 - 0.60 * face * smoothstep(-15.0, -4.0, past) * step(past, 0.0);
        float n = (past - 2.0) / 6.2, r = sqrt(max(1.0 - n * n, 0.0)), k = max(1.0 - abs(n - 0.42) * 3.2, 0.0);
        c = mix(c, u_needle * (0.34 + 0.44 * r + 0.34 * clamp(n + 0.35, 0.0, 1.0)) + (0.16 * k + 0.44 * k * k) * mix(u_needle, vec3(1.0), 0.62), cov(abs(past - 2.0) - 6.2) * face);
    }
    bool shift = u_revs.x > 0.5 && u > u_zone.x && u < 1.0;
    if ((shift || u_from > 0.0) && t.r < 0.9 && face < 0.5) {
        // how far inside of the white edge this is; the ticks lie over the marks
        ${slant('s', F.spine)}
        float lean = ${f(F.spine[1])} + ${f(F.spine[3])} * ts / rs;
        float s = (q.x - xs) * inversesqrt(1.0 + lean * lean), free = 1.0 - smoothstep(0.10, 0.90, t.r);
        if (s > 3.0 && s < 14.0) {
            float st = u_from <= 0.0 ? ${f(1 / G.STEPS)} : u < u_from ? u_from * 0.5 : (1.0 - u_from) * 0.25, tick = abs(fract((u - u_from) / st + 0.5) - 0.5) * st * ${L}, dim = 1.0 - 0.55 * cov(tick - 3.9);
            if (shift) {
                // the shift marks: yellow before the redline, red from there on, cut at every step; bright as they are reached. A white line where the fuel is cut
                float h = step(u_zone.y, u), k = (u - u_zone.x) * ${L}, len = (u_zone.y - u_zone.x) * ${L}, lit = u_val < 0.0 ? 0.0 : step(mix(u_zone.x, u_zone.y, h), u_val + 0.0001) * u_revs.y;
                vec3 m = h > 0.5 ? ${rgb('#f0232c')} : ${rgb('#f2b21c')};
                float cut = h > 0.5 ? 2.0 - (u - u_zone.y) * ${L} : max(1.8 - abs(k - len * 0.5), k - len + 1.4);
                c = mix(c, mix(m * 0.80, m, lit) * (0.86 + 0.20 * clamp((10.0 - s) * 0.2, 0.0, 1.0)) * dim, cov(max(abs(s - 8.8) - 3.6, cut)) * free);
                c = mix(c, vec3(1.0), cov(max(abs(u - u_zone.z) * ${L} - 1.3, abs(s - 8.8) - 5.0)) * free);
            } else if (u_from > 0.0) {
                // the eDrive gauge's two ranges: blue where the motor drives, grey where it charges; bright as far as they are used
                float drive = step(u_from, u), used = drive > 0.5 ? step(u, u_val) : step(u_val, u) * step(0.0, u_val);
                c = mix(c, (drive > 0.5 ? ${rgb('#3f97ee')} : ${rgb('#a9b4c4')}) * mix(0.42, 1.0, used) * dim, cov(max(abs(s - 8.8) - 2.6, max(2.2 - abs(u - u_from) * ${L}, -u * ${L}))) * free);
            }
        }
    }
    // the tails have a little of the fill's colour
    if (q.x > 690.0 && (q.y < 108.0 || q.y > 512.0)) c = mix(c, u_fill * (0.35 + t.r), 0.40 * smoothstep(690.0, 716.0, q.x) * (1.0 - smoothstep(0.60, 0.80, t.r)));
    gl_FragColor = vec4(c * u_bright, a * u_alive);
}
`;
}

/**
 * The floor under a bracket: a pool of its light, in its own colour; and its two legs mirrored in it, running out.
 */
function floor() {
    return HEAD + `
uniform vec3 u_glow;
uniform float u_on;      // the pool with the legs
float seg(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, q = p - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0.0, 1.0)); }
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw, q = vec2(960.0 - abs(p.x - 960.0), p.y);
    vec4 acc = vec4(0.0);
    if (u_on > 0.0 && q.y > 578.0) {
        vec2 e = (q - vec2(642.0, 617.0)) / vec2(152.0, 33.0), c = (q - vec2(646.0, 616.0)) / vec2(92.0, 15.0);
        float g = max(1.0 - dot(e, e), 0.0), k = max(1.0 - dot(c, c), 0.0);
        acc = over(acc, u_glow, u_on * (0.40 * g * g + 0.30 * k * k));
        float leg = min(min(seg(q, vec2(640.0, 627.0), vec2(614.0, 652.0)), seg(q, vec2(676.0, 627.0), vec2(664.0, 652.0))), seg(q, vec2(640.0, 627.0), vec2(676.0, 627.0)));
        acc = over(acc, mix(u_glow, vec3(1.0), 0.35), u_on * 0.62 * cov(leg - 0.8) * clamp((650.0 - q.y) / 22.0, 0.0, 1.0));
    }
    ${OUT}
}
`;
}

/**
 * Shift lights over the gear, after BMW's: slanted slats that light from both ends towards the middle as the revs near the redline, yellow, and red in the
 * middle from the redline on; near the fuel cut they flash. They lie over what else stands there, only while they are lit.
 */
function shift() {
    const S = G.SHIFT, R = f(G.REV.max);
    return HEAD + `
uniform float u_val;     // the revs, 0..1; below 0: no value
uniform vec3 u_zone;     // where the red begins: its second (mt_redline.js)
uniform vec2 u_revs;     // its second: how bright they are, when they flash
uniform vec3 u_base;
void main() {
    float over_ = (u_val - u_zone.y) * ${R};      // rpm past the redline
    if (u_val < 0.0 || over_ < ${f(-S.from)}) { gl_FragColor = vec4(0.0); return; }
    vec2 p = u_rect.xy + v_uv * u_rect.zw; float y = p.y - ${f(S.top)}, x = ${f(S.half)} - abs(p.x - 960.0) - (${f(S.tall)} - y) * 0.50, i = floor(x / ${f(S.step)});
    // the slats: 0 at the outer end; the last one is the red middle
    float red = step(${f(S.slats)}, i), slim = step(i, ${f(S.slats)}), at = ${f(S.step)} * i, d = max(max(-y, y - ${f(S.tall)}), max(-x, slim > 0.5 ? max(at + 1.2 - x, x - at - ${f(S.step - 1.2)}) : at + 1.2 - x) * 0.894);
    if (i > ${f(S.slats)}) d = max(max(-y, y - ${f(S.tall)}), (${f((S.slats + 1) * S.step + 1.2)} - x) * 0.894);
    float lit = red > 0.5 ? step(0.0, over_) : step(${f(-S.from)} + min(i, ${f(S.slats - 1)}) * ${f(S.from / S.slats)}, over_);
    vec3 c = red > 0.5 ? ${rgb('#f0202c')} : ${rgb('#ffd21f')};
    // each is a lamp under glass: a light core, a bright upper edge
    float h = y / ${f(S.tall)}, core = 0.80 + 0.28 * (1.0 - abs(h - 0.42) * 1.7), edge_ = cov(abs(d + 1.4) - 0.7) * step(h, 0.5);
    vec4 acc = vec4(u_base, clamp(min(min(p.x - u_rect.x, u_rect.x + u_rect.z - p.x) / 26.0, min(p.y - u_rect.y, u_rect.y + u_rect.w - p.y) / 14.0), 0.0, 1.0)); acc.rgb *= acc.a;
    // their light round them, as far in as they are lit
    vec2 o = max(vec2(-x * 0.894, abs(y - ${f(S.tall / 2)}) - ${f(S.tall / 2)}), 0.0); float full = step(0.0, over_), front = mix(${f(S.slats * S.step)} * clamp((over_ + ${f(S.from)}) / ${f(S.from)}, 0.0, 1.0) + 12.0, 999.0, full);
    acc.rgb += mix(${rgb('#c79a10')}, ${rgb('#c4141e')}, full * smoothstep(${f(S.slats * S.step - 30)}, ${f(S.slats * S.step + 20)}, x)) * 0.34 * exp(-dot(o, o) * 0.014) * smoothstep(front + 16.0, front - 14.0, x) * u_revs.y * acc.a;
    acc = over(acc, mix(c * 0.11, c * core + edge_ * 0.25, lit * mix(0.12, 1.0, step(0.9, u_revs.y))), cov(d));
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

/** A corner gauge, or its mirror, after BMW's own. Its lines, bars and words are a picture, and where its value goes is another: mt_boomerang_art.js. Here are the fill and the needle that glows. */
function corner() {
    return HEAD + `
uniform float u_val;     // 0..1; below 0: no value
uniform vec4 u_at;       // the needle's outer end, and its direction inward
uniform float u_level;
uniform vec3 u_fill;
uniform vec3 u_needle;
uniform vec3 u_hot;      // the needle's bright end
uniform sampler2D u_sheet;
uniform sampler2D u_scale;   // where the fill is, its bright line, how far inside of the edge, the sheen under it
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec4 acc = texture2D(u_sheet, v_uv);
    if (u_val >= 0.0) {
        vec4 s = texture2D(u_scale, vec2(p.x > 960.0 ? 1.0 - v_uv.x : v_uv.x, v_uv.y));
        // the numbers stay over all of it
        float words = 1.0 - smoothstep(0.80, 0.98, acc.a * acc.g) * step(0.99, s.b); s.rg *= words;
        acc.rgb *= acc.a;
        vec2 q = (vec2(960.0 - abs(p.x - 960.0), p.y) - ${v2(G.toPanel([0, 0])[0], G.toPanel([0, 0])[1])}) * ${f(1 / G.SCALE)} - u_at.xy, n = vec2(dot(q, u_at.zw), dot(q, vec2(-u_at.w, u_at.z)));
        float on = cov(-n.y); vec3 c = u_level > 1.5 ? ${RED} : u_level > 0.5 ? ${rgb('#fbb024')} : u_fill;
        // the fill, a little brighter under the needle, bright along its edge
        float seam = min(abs(fract(-n.y / 27.0) - 0.5) * 27.0, 9.0), k = s.r * on * mix(0.26, 0.56, clamp(1.0 + n.y / 70.0, 0.0, 1.0)) * (1.0 - 0.45 * cov(seam - 0.4));
        acc += k * vec4(c - ${rgb(SHEEN)} * s.a, 1.0 - s.a);
        acc = over(acc, mix(c, vec3(1.0), 0.6), on * s.g);
        // the needle: bright at its outer end, dark and gone inward
        float x = clamp(n.x / 50.0, 0.0, 1.0); k = max(abs(n.y) - 4.6, 12.5 - s.b * 16.0);
        acc = over(acc, u_needle, 0.35 * (1.0 - x) * exp(-max(k, 0.0) * max(k, 0.0) * 0.06) * step(-6.0, n.x) * step(0.001, s.b) * words);
        acc = over(acc, mix(mix(u_hot, u_needle, clamp(x * 2.6, 0.0, 1.0)), u_needle * 0.55, clamp(x * 1.6 - 0.6, 0.0, 1.0)), (1.0 - x * x) * cov(k) * words);
        acc.rgb /= max(acc.a, 0.001);
    }
    gl_FragColor = vec4(acc.rgb * u_bright, clamp(acc.a, 0.0, 1.0) * u_alive);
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

module.exports = { shift, emblem, floor, bars, flat, edge, middle, ground, bracket, wing, shade, corner, sign };
