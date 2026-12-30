'use strict';
/**
 * mt_vista_shaders.js - the Vista design's fragment shaders (GLSL ES 1.00). Node 8. Inside what KOMBIs were seen to take
 * (docs/RESEARCH.md): at most two texture reads a pixel, no loops, alpha times u_alive (the watchdog). Lettering that stands still is in R8
 * sheets, the dusk and the car are pictures (mt_vista.js); the shaders add the glass, the light and what moves.
 */
const G = require('./mt_vista_geom');
const { HEAD, OUT, f, rgb } = require('./mt_ring_shaders');

const v2 = (a, b) => 'vec2(' + f(a) + ', ' + f(b) + ')';
const BOX = 'float box(vec2 q, vec2 h, float r) { vec2 a = abs(q) - h + r; return length(max(a, vec2(0.0))) + min(max(a.x, a.y), 0.0) - r; }\n';
const SEG = 'float seg2(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, q = p - a; return length(q - e * clamp(dot(q, e) / max(dot(e, e), 0.001), 0.0, 1.0)); }\n';
/** Dark glass with a light rim: the pills and the next turn. */
const GLASS = `vec4 glass(vec4 acc, float d, float v, vec3 rim, float k) {
    acc = over(acc, mix(${rgb('#3a4454')}, ${rgb('#1f2733')}, clamp(v, 0.0, 1.0)), 0.90 * cov(d));
    return over(acc, rim, k * cov(abs(d + 0.85) - 0.85));
}
`;

/** Everything behind: the night sky, the dusk, the cover's light or the phone's map, and windows onto BMW's own signs. */
function ground() {
    return HEAD + BOX + `
uniform vec3 u_base;
uniform vec4 u_gearWin;
uniform vec4 u_holdWin;
uniform vec4 u_parkWin;
uniform vec2 u_scene;    // 0 the phone's map, 1 the dusk, 2 plain, 3 the song's light; how much the dusk is dimmed
uniform vec4 u_map;      // the map's place
uniform float u_edge;    // its edges: 0 straight, 1 both sides melt into the sky, 2 a small round window, 3 all four melt
uniform vec4 u_ca;       // the cover's colours
uniform vec4 u_cb;
uniform sampler2D u_dusk;   // painted, their sides and foot already dark
uniform sampler2D u_sky;
float win(vec2 p, vec4 r, float f) {
    if (r.z <= 0.0) return 1.0;
    vec2 q = max(r.xy - p, p - r.xy - r.zw);
    return smoothstep(-f, 0.0, max(q.x, q.y));
}
float light(vec2 p, vec2 c) { float t = max(1.0 - length((p - c) * vec2(0.0023256, 0.0030303)), 0.0); return t * (0.15 + 0.40 * t); }
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec3 col = vec3(0.0);
    float a = 1.0;
    if (p.y < ${f(G.SAFE)} && (u_scene.x < 0.5 || abs(p.x - 960.0) < 790.0)) {          // further out it is black: BMW's signs are there
        vec2 t = vec2(v_uv.x, p.y * ${f(1 / G.SAFE)});
        if (u_scene.x < 0.5) {                          // the phone's map: only its edges and the foot are ours
            float foot = smoothstep(490.0, 612.0, p.y);
            vec2 h = u_map.zw * 0.5, q = abs(p - u_map.xy - h) - h;
            if (u_edge > 2.5) { vec2 k = clamp(1.0 + q / 70.0, 0.0, 1.0); k *= k * (3.0 - 2.0 * k); a = 1.0 - (1.0 - k.x) * (1.0 - k.y); }      // melts into black on every side
            else if (u_edge > 1.5) { float d = box(p - u_map.xy - h, h, 18.0), rim = 0.20 * cov(abs(d + 0.8) - 0.8); a = max(1.0 - cov(d), rim); col = vec3(rim); }
            else if (u_edge > 0.5) a = clamp(1.0 + q.x / 90.0, 0.0, 1.0);
            else a = 1.0 - smoothstep(170.0, 430.0, min(p.x, 1920.0 - p.x));      // black where BMW's signs are: their windows then have no edge to be seen
            a = max(a, foot);
        } else if (u_scene.x < 1.5) col = texture2D(u_dusk, t).rgb * (1.0 - u_scene.y);
        else {
            col = texture2D(u_sky, t).rgb;
            if (u_scene.x > 2.5 && p.y < 612.0) col = mix(mix(col, u_ca.rgb * u_ca.a, light(p, vec2(800.0, 330.0))), u_cb.rgb * u_cb.a, light(p, vec2(1150.0, 300.0))) * (1.0 - smoothstep(490.0, 612.0, p.y));
        }
    }
    col = max(col, u_base);
    if (p.x > 1180.0 && (p.y < 280.0 || p.y > 640.0)) a *= win(p, u_gearWin, 0.01) * win(p, u_holdWin, 3.0) * win(p, u_parkWin, 3.0);
    gl_FragColor = vec4(col * u_bright, a * u_alive);
}
`;
}

/** One wing: the left one, or its mirror. Its glass, its glowing edge, its lines, the range bars and its sheet. */
function wing() {
    const W = G.WING, B = G.BAR, r = W.r, rb = W.rb, n = W.n;
    // where the slanted edge meets the top and the bottom, both moved in by the corner's radius
    const corner = (r0, y) => { const k = W.e[0] * n[0] + W.e[1] * n[1] - r0; return [(k - y * n[1]) / n[0], y]; };
    const a = corner(r, W.top + r), b = corner(rb, W.bot - rb);
    return HEAD + BOX + `
uniform vec3 u_edge;     // the edge's colour, and where it is brightest
uniform vec3 u_light;
uniform vec4 u_line;     // a thin line: y, from, to, 1 on the right wing: the upright one between gear and revs
uniform vec4 u_bars;     // how full each bar is (below 0: not known); 1: one wide bar; 1: there are bars
uniform vec3 u_ink0;     // the sheet left of u_split, and right of it
uniform vec3 u_ink1;
uniform vec3 u_fuel;     // the fuel bar's light end
uniform float u_split;
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw, q = vec2(u_rect.x > 900.0 ? 1920.0 - p.x : p.x, p.y);
    float s = dot(q - ${v2(W.e[0], W.e[1])}, ${v2(n[0], n[1])}), d = max(max(${f(W.top)} - q.y, q.y - ${f(W.bot)}), s);
    vec2 e = q - ${v2(a[0], a[1])};
    if (e.x > 0.0 && dot(e, ${v2(n[1], -n[0])}) > 0.0) d = length(e) - ${f(r)};
    e = q - ${v2(b[0], b[1])};
    if (e.x > 0.0 && dot(e, ${v2(-n[1], n[0])}) > 0.0) d = length(e) - ${f(rb)};
    float x = q.x / 556.0, in_ = cov(d);
    vec4 acc = vec4(0.0);
    if (in_ > 0.0) {
        vec3 g = x < 0.35 ? mix(${rgb('#070c14')}, ${rgb('#1a212d')}, x / 0.35) : x < 0.75 ? mix(${rgb('#1a212d')}, ${rgb('#262e3b')}, (x - 0.35) * 2.5) : mix(${rgb('#262e3b')}, ${rgb('#3a4450')}, min((x - 0.75) * 4.0, 1.0));
        acc = vec4(g, 1.0) * mix(0.60, 0.88, min(x * 2.5, 1.0)) * in_;
        float t = dot(q - vec2(300.0, 600.0), vec2(0.00302, -0.00247));
        acc = over(acc, u_edge, in_ * 0.09 * max(1.0 - abs(t - 0.25) * 4.0, 0.0));
        acc = over(acc, ${rgb('#8fa6bd')}, in_ * 0.12 * clamp(t * 2.0 - 1.0, 0.0, 1.0));
    }
    float on = x < 0.3 ? x * 0.533 : x < 0.75 ? 0.16 + (x - 0.3) * 0.978 : min(0.60 + (x - 0.75) * 1.6, 1.0);
    vec3 rim = mix(u_edge, u_light, clamp((x - 0.75) * 4.0, 0.0, 1.0));
    if (abs(d) < 16.0) {
        acc = over(acc, rim, on * 0.24 * exp(-d * d / 42.0) * (1.0 - smoothstep(9.0, 16.0, abs(d))));
        acc = over(acc, rim, on * cov(abs(d) - 1.4));
    }
    acc = over(acc, vec3(1.0), 0.11 * cov(abs(p.y - u_line.x) - 0.8) * step(u_line.y, p.x) * step(p.x, u_line.z));
    acc = over(acc, vec3(1.0), 0.33 * u_line.w * cov(max(abs(p.x - ${f(G.HEAD.line)}) - 0.8, abs(p.y - 351.0) - 25.0)));
    if (u_bars.w > 0.5 && abs(p.y - ${f(B.y + B.h / 2)}) < 14.0) {
        float second = u_bars.z < 0.5 ? step(${f((B.x[0] + B.w + B.x[1]) / 2)}, p.x) : 0.0, w = u_bars.z > 0.5 ? ${f(B.wide)} : ${f(B.w)}, l = p.x - ${f(B.x[0])} - second * ${f(B.x[1] - B.x[0])};
        float full = second > 0.5 ? u_bars.y : u_bars.x, k = box(vec2(l - w * 0.5, p.y - ${f(B.y + B.h / 2)}), vec2(w * 0.5, ${f(B.h / 2)}), ${f(B.h / 2)}), part = w / (u_bars.z > 0.5 ? ${f(B.wideParts)} : ${f(B.parts)});
        bool fuel = second > 0.5 || u_bars.z > 0.5;
        vec3 c = fuel ? mix(u_fuel * 0.68, u_fuel, min(l / 130.0, 1.0)) : mix(${rgb('#5b95cf')}, ${rgb('#9fe0f0')}, min(l / 125.0, 1.0));
        acc = over(acc, vec3(1.0), 0.17 * cov(k));
        if (full > 0.0) {
            float tip = l - w * full;
            acc = over(acc, c, 0.45 * step(0.02, full) * exp(-(tip + 3.0) * (tip + 3.0) / 60.0 - (p.y - 561.5) * (p.y - 561.5) / 60.0));
            acc = over(acc, c, cov(k) * cov(tip));
        }
        float gap = abs(mod(l + part * 0.5, part) - part * 0.5) - 1.2;
        acc = over(acc, ${rgb('#1a222e')}, cov(k) * cov(gap) * step(part * 0.5, l) * step(l, w - part * 0.5));
    }
    acc = over(acc, p.y < 470.0 ? ${rgb('#8b96a6')} : p.x < u_split ? u_ink0 : u_ink1, texture2D(u_sheet, v_uv).r);
    ${OUT}
}
`;
}

/** The gauge: electric power left of the zero, the revs right of it; a petrol car's revs have the whole arch. */
function arc() {
    const A = G.ARC, L = A.x1 - A.x0;
    return HEAD + `
uniform float u_zero;    // where the revs begin, 0..1
uniform vec4 u_ev;       // the electric part that is lit: from, to; its colour: 1 driving, -1 regenerating; 1: a car that has it
uniform vec2 u_rev;      // where the revs are, 0..1; 1: there are any
uniform vec3 u_r0;       // their colour at the zero and where the yellow begins
uniform vec3 u_r1;
uniform vec3 u_tip;
uniform vec3 u_zone;     // where the yellow line, the red zone and the fuel cut's mark are, as parts of the revs' scale (mt_redline.js)
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    // the nearest place on the arch: straight down first, then once along its slope
    float k = (p.x - ${f(A.x0)}) / ${f(L)}, m, l, o;
    m = ${f(-A.bow / L)} * (1.0 - 2.0 * k); l = 1.0 / sqrt(1.0 + m * m); o = (${f(A.y)} - ${f(A.bow)} * k * (1.0 - k) - p.y) * l;
    k -= o * m * l / ${f(L)};
    m = ${f(-A.bow / L)} * (1.0 - 2.0 * k); l = 1.0 / sqrt(1.0 + m * m); o = (${f(A.y)} - ${f(A.bow)} * k * (1.0 - k) - p.y) * l;
    float u = ${f(L)} / l, z = u_zero, part = 1.0 - z, red = z + part * u_zone.y, warm = z + part * u_zone.x, cut = z + part * u_zone.z;
    float ends = max(-k, k - 1.0) * u, band = max(abs(o) - ${f(A.half)}, ends), split = z > 0.01 ? cov(1.2 - abs(k - z) * u) : 1.0;
    vec4 acc = over(vec4(0.0), vec3(1.0), 0.08 * cov(max(abs(o + 13.0) - 2.0, ends)));
    acc = over(acc, k > red ? ${rgb('#7a2329')} : mix(${rgb('#5a6472')}, ${rgb('#414b59')}, clamp(0.5 - o / 18.0, 0.0, 1.0)), (k > red ? 1.0 : 0.75) * cov(band) * split);
    acc = over(acc, k > red ? ${rgb('#d04444')} : vec3(1.0), (k > red ? 1.0 : 0.29) * cov(max(abs(o - 13.8) - 0.8, ends)));
    acc = over(acc, ${rgb('#ffc21a')}, cov(max(abs(o - 13.8) - 2.2, max(warm - k, k - red) * u)));
    // the electric part
    if (u_ev.y > u_ev.x && k < z + 0.02) {
        float e = max(max(u_ev.x - k, k - u_ev.y) * u, abs(o) - ${f(A.half)}), t = k / max(z, 0.001);
        vec3 c = u_ev.z > 0.0 ? mix(${rgb('#5d9bd8')}, ${rgb('#9ff0ea')}, t) : mix(${rgb('#8ff5d8')}, ${rgb('#2dbfa6')}, t);
        acc = over(acc, c, 0.35 * exp(-max(e, 0.0) * max(e, 0.0) / 40.0) * step(0.0, 14.0 - e));
        acc = over(acc, c, cov(e) * split);
        float tip = abs(k - (u_ev.z > 0.0 ? u_ev.y : u_ev.x)) * u;
        acc = over(acc, ${rgb('#e2fbff')}, cov(max(tip - 1.0, abs(o - 1.5) - 12.5)));
    }
    // the revs
    float past = (k - u_rev.x) * u;
    if (u_rev.y > 0.5) {
        vec3 c = k > red ? ${rgb('#ef4444')} : k > warm ? ${rgb('#f59e0b')} : mix(u_r0, u_r1, clamp((k - z) / (warm - z), 0.0, 1.0));
        acc = over(acc, c, cov(band) * split * cov(past) * step(z, k));
    }
    float mark = (k - z) / part * 7.0, near = abs(fract(mark + 0.5) - 0.5) * u * part / 7.0;
    acc = over(acc, vec3(1.0), 0.25 * step(0.5, mark) * step(mark, 6.5) * cov(max(near - 0.7, abs(o - 2.5) - 11.5)));
    acc = over(acc, vec3(1.0), cov(max(abs(k - cut) * u - 1.2, abs(o) - 13.0)));
    if (u_rev.y > 0.5) {
        float y = max(abs(o - 1.0) - 13.0, 0.0);
        acc = over(acc, u_tip, 0.60 * exp(-(past * past + y * y) / 42.0));
        acc = over(acc, mix(u_tip, vec3(1.0), 0.75), cov(length(vec2(past, y)) - 2.0));
    }
    if (z > 0.01) acc = over(acc, ${rgb('#cfeaff')}, cov(max(abs(k - z) * u - 1.5, abs(o - 2.5) - 14.5)));
    vec3 ink = ${rgb('#a3aebc')};
    if (o > 14.0 && k > red - 0.015) ink = ${rgb('#e2766f')};
    else if (o > 14.0 && k < z - 0.03 && u_ev.z > 0.5 && k < z * 0.485) ink = ${rgb('#7dd3fc')};
    else if (o > 14.0 && k < z - 0.03 && u_ev.z < -0.5 && k > z * 0.53) ink = ${rgb('#5eead4')};
    acc = over(acc, ink, texture2D(u_sheet, v_uv).r);
    ${OUT}
}
`;
}

/** The speed limit's sign: the American plate, or a red ring where the car's limits are in km/h. */
function sign() {
    const S = G.SIGN, cx = S.x + S.w / 2, cy = S.y + S.h / 2;
    return HEAD + BOX + `
uniform float u_kind;    // 0 none, 1 the plate, 2 the ring
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw, q = p - ${v2(cx, cy)};
    vec4 acc = vec4(0.0);
    if (u_kind > 0.5) {
        float d = u_kind < 1.5 ? box(q, ${v2(S.w / 2, S.h / 2)}, 9.0) : length(q) - 36.0;
        acc = over(acc, vec3(0.0), 0.40 * (1.0 - smoothstep(-6.0, 9.0, u_kind < 1.5 ? box(q - vec2(0.0, 3.0), ${v2(S.w / 2, S.h / 2)}, 9.0) : d - 1.0)));
        acc = over(acc, ${rgb('#e6e9f0')}, cov(d));
        if (u_kind < 1.5) { acc = over(acc, ${rgb('#161d29')}, cov(abs(d + 4.6) - 1.1)); acc = over(acc, ${rgb('#161d29')}, texture2D(u_sheet, v_uv).r); }
        else acc = over(acc, ${rgb('#d3202a')}, cov(abs(d + 5.0) - 4.0));
    }
    ${OUT}
}
`;
}

/** The pager's dots, and the next turn: its glass, its arrow, the lanes. */
function top() {
    const D = G.DOTS, T = G.TURN;
    return HEAD + BOX + SEG + GLASS + `
uniform float u_dot;     // the page
uniform vec4 u_turn;     // 1: there is a turn; its arrow: cosine, sine (0 0: a flag); how many lanes
uniform vec4 u_lane;     // each lane's way in degrees plus 200, plus 1000 when it is one to take
float head(vec2 p, vec2 tip, vec2 d) { vec2 q = p - tip, n = vec2(-d.y, d.x); float a = -dot(q, d), b = abs(dot(q, n)); return max((b - a * 0.80) * 0.78, a - 20.0); }
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec4 acc = vec4(0.0);
    if (p.y < 56.0) {
        float i = clamp(floor((p.x - ${f(D.x)}) / ${f(D.step)} + 0.5), 0.0, ${f(D.n - 1)}), on = 1.0 - step(0.5, abs(i - u_dot)), k = length(p - vec2(${f(D.x)} + i * ${f(D.step)}, ${f(D.y)})), r = 6.0 + 2.0 * on;
        acc = over(acc, mix(${rgb('#0b1017')}, vec3(1.0), on), mix(0.40, 0.13, on) * cov(k - r));
        acc = over(acc, vec3(1.0), mix(0.50, 0.95, on) * cov(abs(k - r) - 0.8));
        acc = over(acc, vec3(1.0), on * cov(k - 4.5));
    } else if (u_turn.x > 0.5) {
        float d = box(p - ${v2(T.x + T.w / 2, T.y + T.h / 2)}, ${v2(T.w / 2, T.h / 2)}, ${f(T.r)}), v = (p.y - ${f(T.y)}) / ${f(T.h)};
        acc = glass(acc, d, v, vec3(1.0), mix(0.36, 0.16, clamp(v, 0.0, 1.0)));
        vec2 q = p - vec2(731.0, 125.0), t = u_turn.yz;
        if (abs(q.x) < 42.0) {
            float k;
            if (dot(t, t) < 0.5) {                     // a flag: there
                k = min(seg2(q, vec2(-14.0, 32.0), vec2(-14.0, -28.0)) - 3.5, max(max(-14.0 - q.x, q.x - 24.0), abs(q.y + 14.0) - 14.0));
            } else {
                float back = step(t.x, -0.99), side = t.y < 0.0 ? -1.0 : 1.0, bent = step(0.05, abs(t.y) + back);
                vec2 w = back > 0.5 ? vec2(0.0, 1.0) : vec2(t.y, -t.x), foot = vec2(-10.0 * side * bent, 32.0), bend = vec2(foot.x, -6.0 * bent), from = back > 0.5 ? vec2(-foot.x, bend.y) : bend, tip = from + w * (back > 0.5 ? 34.0 : bent > 0.5 ? 34.0 : 32.0);
                k = min(seg2(q, foot, bend), seg2(q, from, tip - w * 16.0)) - 4.5;
                if (back > 0.5) k = min(k, seg2(q, bend, from) - 4.5);
                if (bent > 0.5 && back < 0.5) acc = over(acc, vec3(1.0), 0.28 * cov(seg2(q, bend, bend + vec2(0.0, -22.0) - vec2(6.0 * side, 0.0) * step(0.3, t.x)) - 4.5) * step(t.x, 0.95));
                k = min(k, head(q, tip, w) - 1.0);
            }
            acc = over(acc, vec3(1.0), cov(k));
        }
        float n = u_turn.w, x = p.x - (${f(T.x + T.w - 41 + T.lane / 2)} - n * ${f(T.lane)}), i = floor(x / ${f(T.lane)});
        if (n > 0.5 && i >= 0.0 && i < n && abs(p.y - 107.0) < 22.0) {
            float c = dot(1.0 - step(0.5, abs(vec4(i) - vec4(0.0, 1.0, 2.0, 3.0))), u_lane), on = step(700.0, c), a = radians(c - 200.0 - on * 1000.0);
            vec2 l = vec2(x - (i + 0.5) * ${f(T.lane)}, p.y - 107.0), w = vec2(sin(a), -cos(a)), tip = w * 13.0;
            float k = min(seg2(l, vec2(0.0, 14.0), vec2(0.0)), seg2(l, vec2(0.0), tip));
            k = min(k, min(seg2(l, tip, tip - w * 7.0 + vec2(-w.y, w.x) * 6.5), seg2(l, tip, tip - w * 7.0 - vec2(-w.y, w.x) * 6.5)));
            acc = over(acc, mix(${rgb('#97a2b2')}, vec3(1.0), on), mix(0.75, 1.0, on) * cov(k - mix(1.7, 2.5, on)));
        }
    }
    ${OUT}
}
`;
}

/** The center's own shapes: the song's cover and progress, the car and its tires, the trip's line. */
function mid() {
    const V = G.COVER, K = G.CAR;
    return HEAD + BOX + `
uniform vec2 u_page;     // 1 the song, 2 the tires, 3 the trip, else nothing; 1: moved up, there is no turn over it
uniform vec4 u_warn;     // a tire: 0 good, 1 amber, 2 red, 3 no value
uniform vec3 u_accent;
uniform vec2 u_song;     // how far it is (below 0: not known); 1: there is a cover
uniform sampler2D u_cover;
uniform sampler2D u_car;
vec3 tone(float l) { return l > 2.5 ? ${rgb('#5d6878')} : l > 1.5 ? ${rgb('#ff5a50')} : l > 0.5 ? ${rgb('#fbb024')} : ${rgb('#8b98aa')}; }
void main() {
    if (u_page.x < 0.5) { gl_FragColor = vec4(0.0); return; }      // the map and the clean view have nothing here
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec4 acc = vec4(0.0);
    float up = u_page.y;
    if (u_page.x > 0.5 && u_page.x < 1.5) {
        float size = mix(${f(V.low.size)}, ${f(V.high.size)}, up), y0 = mix(${f(V.low.y)}, ${f(V.high.y)}, up);
        vec2 q = p - vec2(${f(V.low.x)}, y0) - size * 0.5;
        float k = box(q, vec2(size * 0.5), 20.0);
        if (k < 34.0) acc = over(acc, vec3(0.0), 0.50 * (1.0 - smoothstep(-10.0, 30.0, box(q - vec2(0.0, 6.0), vec2(size * 0.5), 20.0))));
        if (k < 1.0) {
            vec3 pic;
            if (u_song.y > 0.5) pic = texture2D(u_cover, q / size + 0.5).rgb;
            else {                                     // no cover: a tile with a note
                float t = (q.x + q.y) / (size * 2.0) + 0.5; vec2 n = q * 0.42;
                pic = mix(u_accent * 0.62, ${rgb('#1a2434')}, t);
                pic = mix(pic, vec3(1.0), 0.92 * cov(min(min(length((n - vec2(-13.0, 19.0)) * vec2(1.0, 1.25)) - 9.0, length((n - vec2(17.0, 13.0)) * vec2(1.0, 1.25)) - 9.0), min(min(max(abs(n.x + 5.5) - 1.6, abs(n.y) - 19.0), max(abs(n.x - 24.5) - 1.6, abs(n.y + 6.0) - 19.0)), max(abs(n.x - 9.5) - 16.6, abs(n.y + 20.0 + (n.x - 9.5) * 0.19) - 4.0))) / 0.42));
            }
            acc = over(acc, pic, cov(k));
            acc = over(acc, vec3(1.0), 0.22 * cov(abs(k + 0.8) - 0.8));
        }
        float x = p.x - ${f(V.low.x + 38)} - size, w = ${f(V.right - V.low.x - 38)} - size, y = p.y - y0 - size * 0.5 - 56.0;
        if (u_song.x >= 0.0) {
            float b = box(vec2(x - w * 0.5, y), vec2(w * 0.5, 4.0), 4.0), at = w * u_song.x;
            acc = over(acc, vec3(1.0), 0.19 * cov(b)); acc = over(acc, u_accent, cov(b) * cov(x - at));
            acc = over(acc, vec3(1.0), cov(length(vec2(x - at, y)) - 9.0));
        }
    } else if (u_page.x > 1.5 && u_page.x < 2.5) {
        float k = mix(${f(K.low.k)}, ${f(K.high.k)}, up);
        vec2 q = (p - vec2(960.0, mix(${f(K.low.y)}, ${f(K.high.y)}, up))) / k;
        float g = max(1.0 - length((q - vec2(0.0, 8.0)) / vec2(250.0, 185.0)), 0.0);
        acc = over(acc, ${rgb('#4c5f80')}, g * (0.36 + 0.14 * g));
        vec2 w = vec2(abs(q.x) - 78.5, q.y < 2.0 ? q.y + 88.0 : q.y - 92.0);
        float l = q.y < 2.0 ? (q.x < 0.0 ? u_warn.x : u_warn.y) : (q.x < 0.0 ? u_warn.z : u_warn.w), t = box(w, vec2(8.5, 30.0), 7.0) * k, bad = step(0.5, l) * step(l, 2.5);
        acc = over(acc, tone(l), bad * 0.55 * exp(-max(t, 0.0) * max(t, 0.0) / 60.0) * step(t, 20.0));
        acc = over(acc, tone(l), cov(t));
        acc = over(acc, l > 2.5 ? tone(3.0) : bad > 0.5 ? tone(l) : ${rgb('#7fbfa4')}, 0.8 * cov(max(abs(w.y) - 1.25, abs(w.x - 23.5) - 10.0) * k));
        vec2 c = (q + ${v2(K.dx, K.dy)}) / vec2(168.0, 336.0);
        if (c.x > 0.0 && c.x < 1.0 && c.y > 0.0 && c.y < 1.0) { vec4 pic = texture2D(u_car, c); acc = over(acc, pic.rgb, pic.a); }
    } else if (u_page.x > 2.5) acc = over(acc, vec3(1.0), 0.19 * cov(abs(p.y - ${f(G.TRIP.line)} - ${f(G.TRIP.high)} * up) - 0.8) * step(610.0, p.x) * step(p.x, 1310.0));
    ${OUT}
}
`;
}

/** The two pills at the foot: the song with its little cover and its wave, and the range or the driving mode. */
function pills() {
    const P = G.PILL, cy = P.y + P.h / 2;
    return HEAD + BOX + GLASS + `
uniform vec3 u_left;     // the song's: x, width (0 none), where its line starts
uniform vec3 u_right;    // the range's: x, width (0 none), its icon: 0 a bolt, 1 a pump, 2 none
uniform vec4 u_tone;     // the icon's colour; 1: the rim has it too
uniform vec3 u_accent;
uniform vec3 u_song;     // how far the song is (below 0: not known), its line's width, 1: there is a cover
uniform sampler2D u_sheet;
uniform sampler2D u_thumb;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec4 acc = vec4(0.0);
    float v = (p.y - ${f(P.y)}) / ${f(P.h)}, soft = mix(0.36, 0.16, clamp(v, 0.0, 1.0));
    if (p.x < 1030.0) {
        if (u_left.y > 0.0) {
            acc = glass(acc, box(p - vec2(u_left.x + u_left.y * 0.5, ${f(cy)}), vec2(u_left.y * 0.5, ${f(P.h / 2)}), ${f(P.r)}), v, vec3(1.0), soft);
            vec2 q = p - vec2(u_left.x + 10.0, ${f(P.y + 10)}); float k = box(q - 21.0, vec2(21.0), 7.0);
            if (k < 1.0) {
                vec3 pic = mix(u_accent * 0.7, ${rgb('#1a2434')}, (q.x + q.y) / 84.0);
                if (u_song.z > 0.5) pic = texture2D(u_thumb, q / 42.0).rgb;
                else { vec2 n = (q - 21.0) * 1.9; pic = mix(pic, vec3(1.0), cov(min(min(length(n - vec2(-11.0, 17.0)) - 7.0, length(n - vec2(13.0, 12.0)) - 7.0), min(min(max(abs(n.x + 5.5) - 1.6, abs(n.y) - 17.0), max(abs(n.x - 18.5) - 1.6, abs(n.y + 5.0) - 17.0)), max(abs(n.x - 6.5) - 13.6, abs(n.y + 17.0 + (n.x - 6.5) * 0.19) - 4.0))) / 1.9)); }
                acc = over(acc, pic, cov(k));
            }
            float x = p.x - u_left.z, at = u_song.y * u_song.x, y = abs(p.y - ${f(P.y + 44)});
            if (u_song.x >= 0.0 && x > -5.0 && x < u_song.y + 5.0) {
                float i = floor(x / 4.0), h = 1.5 + 4.5 * abs(sin(i * 1.7) * cos(i * 0.6 + 1.0));
                acc = over(acc, u_accent, step(0.0, x) * step(x, at - 7.0) * step(mod(x, 4.0), 2.0) * cov(y - h));
                acc = over(acc, vec3(1.0), 0.22 * cov(max(max(at - x, x - u_song.y), y - 1.2)));
                acc = over(acc, u_accent, cov(length(vec2(x - at, y)) - 4.0));
            }
        }
    } else if (u_right.y > 0.0) {
        acc = glass(acc, box(p - vec2(u_right.x + u_right.y * 0.5, ${f(cy)}), vec2(u_right.y * 0.5, ${f(P.h / 2)}), ${f(P.r)}), v, mix(vec3(1.0), u_tone.rgb, u_tone.a), mix(soft, 0.75, u_tone.a));
        vec2 q = p - vec2(u_right.x + 15.0, ${f(P.y + 15)});
        if (u_right.z < 1.5 && q.x > 0.0 && q.x < 32.0 && q.y > 0.0 && q.y < 32.0) acc = over(acc, u_tone.rgb, texture2D(u_sheet, (q + vec2(32.0 * u_right.z, 0.0)) / ${v2(G.ICONS.w, G.ICONS.h)}).r);
    }
    ${OUT}
}
`;
}

module.exports = { ground, wing, arc, sign, top, mid, pills };
