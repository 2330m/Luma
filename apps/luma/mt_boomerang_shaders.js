'use strict';
/**
 * mt_boomerang_shaders.js - the Boomerang design's fragment shaders (GLSL ES 1.00). Node 8. Few and short: that is what makes this design the quickest one.
 * At most two texture reads a pixel, no loops, alpha times u_alive (the watchdog). What has nothing to draw at a pixel leaves at once.
 */
const G = require('./mt_boomerang_geom');
const { HEAD, OUT, f, rgb } = require('./mt_ring_shaders');
const { ARROW } = require('./mt_apex_shaders');
const { SHEEN, WIRE } = require('./mt_boomerang_art');

const v2 = (a, b) => 'vec2(' + f(a) + ', ' + f(b) + ')';
/** Roughly how far a point is outside of a wing's edge (within some 3 px; the exact outline is in mt_boomerang_art.js). */
const EDGE = `float wingEdge(vec2 p) { return smax(smax(smax(156.4 - 0.0889 * p.x - 0.9960 * p.y, 256.7 - 0.5885 * p.x - 0.8085 * p.y, 89.7), 280.5 - 0.6817 * p.x - 0.7316 * p.y, 40.2), smax(0.5257 * p.y - 0.8507 * p.x - 112.7, p.y - 0.0033 * p.x - 578.1, 60.6), 96.6); }\n`;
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
    float l = p.y - ${f(G.MID.line)}, y = abs(l), e = abs(p.x - 960.0), s = ${f(G.MID.half)} - e - l * 0.9;      // s: in from the slanted end, which is cut twice
    float k = max(cov(max(y - 1.5, e - ${f(G.MID.dash - 3)})) * 0.95, cov(max(y - 3.0, max(max(-s, s - ${f(G.MID.half - G.MID.dash - 4)}) * 0.74, 1.1 - 0.74 * min(abs(s - 7.0), abs(s - 14.0))))));
    gl_FragColor = vec4(${rgb('#eef1f5')} * u_bright, k * u_alive);
}
`;
/** ... and a wing of dark glass at each side, open onto the phone's map while that is there. Its shape is a picture: mt_boomerang_art.js, glass(). */
function ground() {
    return HEAD + WIN + `
uniform vec3 u_base;
uniform vec3 u_wing;     // the glass
uniform vec3 u_rim;      // its edge
uniform float u_map;     // 1: the phone's map is here; -1: plain black
uniform sampler2D u_glass;
void main() {
    float x = u_rect.x + v_uv.x * u_rect.z, a = 1.0;
    vec4 t = vec4(0.0); if (u_map > -0.5) t = texture2D(u_glass, vec2(x > 960.0 ? 1.0 - v_uv.x : v_uv.x, v_uv.y));
    if (u_map > 0.5) { t.a *= 2.0; t.r = 0.0; a = max(t.a - 1.0, 0.0); if (x > 960.0) { a = min(t.a, 1.0); t.g = t.b; } }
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
uniform vec3 u_zone;     // where the yellow line and the red zone begin on the revs' scale, 0..1 (mt_redline.js); the fuel cut, its third, has no mark here
uniform float u_from;    // where the fill begins: 0 the foot; above it the eDrive gauge, which grows up and down from there
uniform vec2 u_revs;     // 1: it shows the revs, with shift marks; how bright those are (they flash near the cut)
uniform sampler2D u_sheet;
// a round wire: lit along its middle, dark at its sides, white where it catches the light
vec3 wire(vec3 c, float d, float r) { float h = sqrt(max(1.0 - d * d / (r * r), 0.0)); return c * (0.30 + 0.80 * h) + 0.42 * smoothstep(0.90, 1.0, h); }
vec3 metal(float v) { return mix(vec3(0.945, 0.940, 0.955), vec3(0.990, 0.990, 0.980), smoothstep(0.40, 0.80, v)); }
void main() {
    vec4 t = texture2D(u_sheet, v_uv);
    if (t.b < 0.002) { gl_FragColor = vec4(0.0); return; }
    vec2 q = vec2(960.0 - abs(u_rect.x + v_uv.x * u_rect.z - 960.0), u_rect.y + v_uv.y * u_rect.w);
    float a = min(t.b * 2.00787, 1.0), d = (1.0 - max(t.b * 1.99219 - 0.99219, 0.0)) * ${f(WIRE)};      // d: from the middle of the line along the groove
    float u = (${f(F.foot)} - q.y) / ${L}; if (u_from <= 0.0 && u > 0.0 && u < 1.0) u += u * (1.0 - u) * (${f(G.EVEN[0])} + ${f(G.EVEN[1])} * u);      // where it stands on the scale: G.onScale
    float past = (u - u_val) * ${L};
    float on = u_val < 0.0 ? 0.0 : cov(u_from <= 0.0 ? past : max((u - max(u_val, u_from)) * ${L}, (min(u_val, u_from) - u) * ${L}));
    // what lies along the groove: the redline's wire, yellow, then red, cut where one becomes the other; the eDrive gauge's, blue where the motor drives, grey where it charges; else a thin silver line
    bool shift = u_revs.x > 0.5 && u > u_zone.x && u < 1.0, both = u_from > 0.0 && u > 0.0 && u < 1.0; float R = shift || both ? 3.3 : 1.9, end_ = 9.0; vec3 along = mix(vec3(0.62, 0.63, 0.66), u_line * 0.82, on);
    if (shift) {
        float h = step(u_zone.y, u), lit = u_val < 0.0 ? 0.0 : step(mix(u_zone.x, u_zone.y, h), u_val + 0.0001) * u_revs.y;
        end_ = min(h > 0.5 ? (u - u_zone.y) * ${L} - 0.9 : min(u - u_zone.x, u_zone.y - u) * ${L} - 0.9, (1.0 - u) * ${L});
        along = (h > 0.5 ? ${rgb('#f0232c')} : ${rgb('#f7bd1e')}) * mix(0.78, 1.06, lit);
    } else if (both) {
        float drive = step(u_from, u), used = drive > 0.5 ? step(u, u_val) : step(u_val, u) * step(0.0, u_val);
        end_ = abs(u - u_from) * ${L} - 1.4; along = (drive > 0.5 ? ${rgb('#3f97ee')} : ${rgb('#a9b4c4')}) * mix(0.42, 1.0, used);
    }
    float line = length(vec2(d, max(R - end_, 0.0))) - R, on_ = cov(line) * step(d, ${f(WIRE - 0.05)}), face = max(t.a, on_);
    // empty: a cool grey, white where it is light
    vec3 c = t.r * metal(t.r);
    c = mix(c, ${RED}, u_hot * cov(abs((u - 0.021) * ${L}) - 6.5) * 0.92 * face * smoothstep(0.02, 0.10, t.r));
    // filled: its colour, brightest under the needle
    c = mix(c, t.g * mix(metal(t.g), u_fill * (0.58 + 0.42 / (1.0 + abs(past) * 0.010)), t.a), on);
    if (d < ${f(WIRE - 0.05)}) { c *= 1.0 - 0.55 * smoothstep(2.4, -0.5, line); c = mix(c, wire(along, d, R + 0.4) * (R > 3.0 ? 1.0 : 0.80), on_); }
    if (u_val >= 0.0) {
        // the needle, and the light it throws up the face
        float glow = clamp(1.0 - past / 112.0, 0.0, 1.0) * (1.0 - on), net = 1.0 - 0.34 * max(step(4.2, mod(q.x, 5.5)), step(4.2, mod(q.y, 5.5)));      // with a fine net in it
        c = mix(c, u_needle * 0.92 * net, 0.86 * glow * glow * step(0.0, past) * step(u_from, u_val) * face * min(0.30 + 0.73 * t.g, 1.0));
        // a round bar that stands off the face: its shadow under it, a lit crest, a dark belly, a thin rim
        c *= 1.0 - 0.60 * face * smoothstep(-15.0, -4.0, past) * step(past, 0.0);
        float n = (past - 2.0) / 6.2, r = sqrt(max(1.0 - n * n, 0.0)), k = max(1.0 - abs(n - 0.42) * 3.2, 0.0);
        c = mix(c, u_needle * (0.34 + 0.44 * r + 0.34 * clamp(n + 0.35, 0.0, 1.0)) + (0.16 * k + 0.44 * k * k) * mix(u_needle, vec3(1.0), 0.62), cov(abs(past - 2.0) - 6.2) * face);
    }
    // the tails have a little of the fill's colour
    if (q.x > ${f(690 - G.OUT)} && (q.y < 108.0 || q.y > 512.0)) c = mix(c, u_fill * (0.35 + t.r), 0.40 * smoothstep(${f(690 - G.OUT)}, ${f(716 - G.OUT)}, q.x) * (1.0 - smoothstep(0.60, 0.80, t.r)));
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
    vec4 acc = vec4(0.0); q.x += ${f(G.OUT)};
    if (u_on > 0.0 && q.y > 578.0) {
        vec2 e = (q - vec2(642.0, 617.0)) / vec2(152.0, 33.0), c = (q - vec2(646.0, 616.0)) / vec2(92.0, 15.0);
        float g = max(1.0 - dot(e, e), 0.0), k = max(1.0 - dot(c, c), 0.0);
        acc = over(acc, u_glow, u_on * (0.24 * g * g + 0.20 * k * k));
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
    if (u_kind < 4.5 || u_kind > 6.5) p = vec2(p.x, p.y - ${f(G.ZOOM.y)}) * (u_kind > 1.5 && u_kind < 2.5 ? ${f(1 / G.ZOOM.tires)} : ${f(1 / G.ZOOM.k)}) + vec2(0.0, ${f(G.ZOOM.y)});
    vec4 acc = vec4(0.0);
    if (u_kind < 0.5) { gl_FragColor = acc; return; }
    if (u_kind < 1.5) {
        // as BMW draws them: a thin slanted bar with its hot end red, and up to the value a deeper one that hangs from it and brightens towards its end; a red tip while there is next to nothing
        float one = step((u_rows.x + u_rows.y) * 0.5, p.y), two = step(1.0, u_rows.z) * step((u_rows.y + u_rows.z) * 0.5, p.y), y = p.y - mix(mix(u_rows.x, u_rows.y, one), u_rows.z, two), x = p.x - (y + 7.0) * 0.75 + ${f(b.w / 2)};
        if (abs(y) < 16.0) {
            vec2 e = two > 0.5 ? u_third.xy : one > 0.5 ? u_bars.zw : u_bars.xy, a = two > 0.5 ? u_third.zw : one > 0.5 ? vec2(u_at.y, u_hotAt.y) : vec2(u_at.x, u_hotAt.x);
            float l = two > 0.5 ? u_level.z : one > 0.5 ? u_level.y : u_level.x, k = max(-x, x - ${f(b.w)}) * 0.80, m = abs(x - ${f(b.w / 2)}), end_ = min(abs(x - 4.0), min(abs(x - ${f(b.w - 1)}), m)), span = e.y - e.x;
            acc = over(acc, mix(${rgb('#a3a2a0')}, ${rgb('#d01e29')}, step(a.y * ${f(b.w)}, x)), cov(max(abs(y + 4.2) - 2.8, k)));
            acc = over(acc, ${rgb('#a8a7a5')}, cov(max(end_ - 1.0, abs(y - 3.2) - 2.0)));
            if (e.y >= 0.0 && span > 0.03) acc = over(acc, (l > 1.5 ? ${RED} : l > 0.5 ? ${rgb('#fbb024')} : l < -0.5 ? ${rgb('#34e39a')} : vec3(1.0)) * mix(0.48, 0.90, clamp((x - e.x * ${f(b.w)}) / (span * ${f(b.w)}), 0.0, 1.0)), cov(max(abs(y + 0.8) - 6.2, max(k, max(e.x * ${f(b.w)} - x, x - e.y * ${f(b.w)}) * 0.80))));
            else if (a.x >= 0.0) acc = over(acc, ${rgb('#f02434')}, cov(max(abs(y + 1.6) - 5.4, abs(x - clamp(a.x * ${f(b.w)}, 7.0, ${f(b.w - 7)})) * 0.80 - 5.5)));
            acc = over(acc, vec3(0.02), 0.75 * cov(max(m * 0.80 - 0.7, abs(y + 4.2) - 3.0)));
        }
    } else if (u_kind < 2.5) {
        // a cross of hairlines, and in its middle a small car: each wheel green, amber, red, or grey without a value
        vec2 c = (p - vec2(0.0, ${f(G.CROSS.y)})), w = abs(c) - vec2(10.4, 14.5); float k = box(c, vec2(9.6 - 0.0022 * c.y * c.y, 25.0), 5.5), l = c.y < 0.0 ? (c.x < 0.0 ? u_mark.x : u_mark.y) : (c.x < 0.0 ? u_mark.z : u_mark.w);
        acc = over(acc, vec3(1.0, 1.0, 0.97), 0.62 * cov(min(max(abs(c.x) - 0.9, abs(abs(c.y) - 56.0) - 22.0), max(abs(c.y) - 0.9, abs(abs(c.x) - 52.0) - 30.0))));
        acc = over(acc, l > 2.5 ? ${rgb('#5b5957')} : l > 1.5 ? ${RED} : l > 0.5 ? ${rgb('#f2ae2e')} : ${rgb('#43c433')}, cov(box(w, vec2(1.7, 4.6), 1.0)));
        acc = over(acc, mix(${rgb('#424242')}, ${rgb('#929290')}, 1.0 - abs(c.x) * 0.10), cov(k)); acc = over(acc, ${rgb('#0d0e11')}, cov(max(box(c - vec2(0.0, 3.0), vec2(7.0 - 0.09 * abs(c.y - 3.0), 13.5), 4.0), 0.9 - abs(abs(c.y - 3.0) - 7.6)))); acc = over(acc, ${rgb('#757573')}, cov(box(c - vec2(0.0, 3.0), vec2(5.0, 6.4), 1.6)));
    } else if (u_kind < 3.5) {
        // two rings, after BMW's: the outer one in four long arcs, open for its number; in the inner one a broad arc over and under the line at each side; a cross that stands out, and the dot
        vec2 q = p - vec2(0.0, ${f(D.y)}), a = abs(q); float r = length(q), t = atan(a.x, -q.y), I = ${f(D.r * 0.64)};
        if (r < ${f(D.r + 34)}) {
            float side = abs(t - 1.5708), broad = max(max(abs(r - I + 5.0) - 6.0, 3.4 - a.y), (side - 0.80) * r);
            acc = over(acc, ${rgb('#c9c9cc')}, cov(max(abs(r - ${f(D.r)}) - 1.0, max((0.27 - t) * r, 4.0 - min(abs(t - 0.70), abs(t - 2.44)) * r))));
            acc = over(acc, ${rgb('#c9c9cc')}, cov(max(abs(r - I) - 1.0, max((0.42 - t) * r, 4.0 - (side - 0.80) * r))));
            acc = over(acc, ${rgb('#d3d2d6')}, cov(broad));
            float words = step(q.y, 0.0) * step(a.x, 3.0) * max(cov(abs(-q.y - ${f(D.r)}) - 11.0), cov(abs(-q.y - I) - 11.0));
            acc = over(acc, ${rgb('#a6a6aa')}, cov(max(min(a.x, a.y) - 0.7, r - ${f(D.r + 25)})) * (1.0 - words));
            if (u_mark.z > 0.5) { float k = length(q - u_mark.xy); acc = over(acc, u_needle, 0.30 * exp(-max(k - 8.5, 0.0) * max(k - 8.5, 0.0) * 0.06)); acc = over(acc, mix(u_needle, vec3(1.0, 0.45, 0.25), 0.25), cov(k - 9.0)); }
        }
    } else if (u_kind < 4.5) {
        // a hairline between two rows
        float k = floor((p.y - ${f(G.ROWS.y[0] - 10)}) / ${f(G.ROWS.step)} + 0.5), y = p.y - ${f(G.ROWS.y[0] + 18 - G.ROWS.step)} - k * ${f(G.ROWS.step)};
        if (k > 0.5 && k < u_mark.x - 0.5) acc = over(acc, vec3(1.0), 0.18 * cov(max(abs(y) - 0.6, abs(p.x) - ${f(G.ROWS.w / 2)})));
    } else if (u_kind < 5.5) {
        vec2 t = p - vec2(0.0, ${f(H.y + H.size / 2)}); float k = box(t, vec2(${f(H.size / 2)}), 9.0);
        if (k < 1.0) acc = over(acc, u_song.x > 0.5 ? texture2D(u_thumb, t / ${f(H.size)} + 0.5).rgb : mix(${rgb('#2a323f')}, ${rgb('#141b27')}, t.y / ${f(H.size)} + 0.5), cov(k));
if (u_song.y >= 0.0) { float y = p.y - ${f(N.y)}, x = p.x + ${f(N.w / 2)}, w = max(-x, x - ${f(N.w)}); acc = over(acc, x < u_song.y * ${f(N.w)} ? u_needle : u_needle * 0.32, cov(max(abs(y + 6.0) - 4.0, w))); acc = over(acc, vec3(0.96), cov(max(abs(y) - 1.2, w))); acc = over(acc, vec3(0.96), cov(max(min(abs(x), abs(x - ${f(N.w)})) - 1.0, abs(y - 3.0) - 3.0))); }
    } else if (u_kind > 7.5 && u_kind < 8.5) {
        // BMW's single line: the body stands still on the sheet's place, from grey to white, cut at every mark, pointed at its end; the average is a white mark that stands proud of it; the thin part fills blue while braking charges
        float y = p.y - ${f(G.CELL.y)}, x = p.x - y * ${f(G.CELL.lean)}, g = (x - ${f(G.CELL.zero)}) * ${f(4 / (G.CELL.x1 - G.CELL.zero))};
        if (abs(y) < 16.0) {
            float body = max(max(abs(y) - 6.0, ${f(G.CELL.zero)} - x), x - ${f(G.CELL.x1 + 15)} + abs(y) * 0.9 + max(y, 0.0) * 0.45), m = abs(x - u_at.x);
            acc = over(acc, mix(${rgb('#5f5d72')}, vec3(0.80), clamp(g * 0.36, 0.0, 1.0)), cov(body));
            acc = over(acc, vec3(0.02), 0.9 * cov(max(max(abs(abs(fract(g + 0.5) - 0.5) * ${f((G.CELL.x1 - G.CELL.zero) / 4)}) - 0.8, 0.5 - g), body)));
            if (u_at.x > -900.0) { acc = over(acc, vec3(0.02), 0.9 * cov(max(m - 5.6, body))); acc = over(acc, vec3(1.0), cov(max(m - 4.2, max(-10.0 - y, y - 6.0)))); }
            acc = over(acc, ${rgb('#a5a2bd')}, cov(max(abs(y + 3.6) - 2.4, max(${f(G.CELL.x0)} - x, x - ${f(G.CELL.zero - 3)}))));
            acc = over(acc, ${rgb('#58c4e6')}, u_mark.x * cov(max(max(abs(y + 1.0) - 5.0, x - ${f(G.CELL.zero - 3)}), u_at.y - x)));
        }
    } else if (u_kind > 6.5 && u_kind < 7.5) {
        // the drive: under every word its steps, slanted, red as far as they go
        float k = floor((p.y - ${f(G.SETUP.y[0] - 30)}) / 60.0), y = p.y - ${f(G.SETUP.y[0] + 15)} - k * 60.0, x = p.x - ${f(G.SETUP.x0)} + y * 1.1, i = floor(x / ${f(G.SETUP.step)});
        if (k > -0.5 && k < 3.5 && x > 0.0) {
            float n = k < 0.5 ? u_mark.x : k < 1.5 ? u_mark.y : k < 2.5 ? u_mark.z : u_mark.w, of = k < 1.5 ? 3.0 : 2.0;
            if (i < of) acc = over(acc, abs(i - n + 1.0) < 0.5 ? ${rgb('#cc1e28')} : ${rgb('#85848a')}, cov(max(abs(y) - 3.6, max(x - i * ${f(G.SETUP.step)} - ${f(G.SETUP.step - 5)}, 0.5 - x + i * ${f(G.SETUP.step)}) * 0.67)));
        }
    } else if (u_mark.x > 0.5) {
        vec2 q = p - vec2(u_rect.x > 960.0 ? ${f(T.x[1])} : ${f(T.x[0])}, ${f(T.y)});
        acc = over(acc, ${rgb('#08090d')}, 0.86 * cov(box(q - ${v2(T.w / 2, T.h / 2)}, ${v2(T.w / 2, T.h / 2)}, 12.0)));
        if (dot(u_mark.yz, u_mark.yz) > 0.5 && q.x < 50.0) acc = over(acc, vec3(1.0), cov(arrow((q - vec2(27.0, 28.0)) * 0.78, u_mark.yz) * 1.28));
    }
    if (u_kind < 4.5 || u_kind > 6.5) acc = over(acc, (u_kind < 1.5 && p.x < -54.0 && dot(step(abs(vec3(p.y + 28.0) - u_rows), vec3(22.0)), u_mark.xyz) > 0.5) || u_kind > 7.5 && p.y > ${f(G.CELL.icon[1] - 8)} && p.x < ${f(G.CELL.icon[0] + 42)} ? ${rgb('#6fd0ee')} : ${rgb('#dcdcd9')}, texture2D(u_sheet, v_uv).r);
    ${OUT}
}
`.replace(/ *\/\/ [^\n]*/g, '').replace(/\n +/g, '\n');
}

/** The song's cover, large, like a shadow on the wing's glass: darkened, its colours half gone, fading towards the bracket, the edge and the foot. */
function shade() {
    return HEAD + SMAX + EDGE + `
uniform sampler2D u_cover;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw, q = vec2(960.0 - abs(p.x - 960.0), p.y);
    float d = wingEdge(q), a = clamp(-d / 5.0 - 0.6, 0.0, 1.0) * clamp((q.x - 104.0) / 90.0, 0.0, 1.0) * clamp((555.0 - q.x) / 260.0, 0.0, 1.0) * clamp((576.0 - p.y) / 110.0, 0.0, 1.0) * clamp((p.y - 100.0) / 70.0, 0.0, 1.0);
    vec3 c = texture2D(u_cover, v_uv).rgb;
    gl_FragColor = vec4(mix(vec3(dot(c, vec3(0.30, 0.59, 0.11))), c, 0.80) * 0.46 * u_bright, 0.72 * a * (2.0 - a) * u_alive);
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
uniform sampler2D u_sheet;
void main() {
    vec2 q = (v_uv - 0.5) * u_rect.zw;      // the layer is moved, its middle is the sign's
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

/** The line over a message of BMW's: level, and down at both ends. */
const note = () => HEAD + `
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float t = clamp((248.0 - abs(p.x - 960.0)) / 38.0, 0.0, 1.0), y = 617.0 - 16.0 * t * t * (3.0 - 2.0 * t), lean = 2.526 * t * (1.0 - t);
    float k = cov(abs(p.y - y) / sqrt(1.0 + lean * lean) - 1.3) * smoothstep(250.0, 240.0, abs(p.x - 960.0));
    gl_FragColor = vec4(${rgb('#eef1f5')} * u_bright, k * 0.95 * u_alive);
}
`;
module.exports = { note, shift, emblem, floor, bars, flat, edge, middle, ground, bracket, wing, shade, corner, sign };
