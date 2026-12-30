'use strict';
/**
 * mt_apex_shaders.js - the Apex design's fragment shaders (GLSL ES 1.00). Node 8. Inside what KOMBIs were seen to take
 * (docs/RESEARCH.md): one texture read a pixel, no loops, alpha times u_alive (the watchdog). Everything that stands still and is
 * lettering or a tick is in an R8 sheet (mt_apex.js); the shaders colour it and add what moves.
 */
const G = require('./mt_apex_geom');
const { HEAD, OUT, f, rgb } = require('./mt_ring_shaders');

const v2 = (a, b) => 'vec2(' + f(a) + ', ' + f(b) + ')';
const BOX = 'float box(vec2 q, vec2 h, float r) { vec2 a = abs(q) - h + r; return length(max(a, vec2(0.0))) + min(max(a.x, a.y), 0.0) - r; }\n';
const at = (r) => v2(r.x + r.w / 2, r.y + r.h / 2) + ', ' + v2(r.w / 2, r.h / 2);
/** An arrow in a 24 px square about the origin: up from below, then the way it turns (c, s: the turn's cosine and sine). */
const ARROW = `float seg2(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, q = p - a; return length(q - e * clamp(dot(q, e) / max(dot(e, e), 0.001), 0.0, 1.0)); }
float arrow(vec2 p, vec2 t) {
    float back = step(t.x, -0.99), side = t.y < 0.0 ? -1.0 : 1.0;
    vec2 d = back > 0.5 ? vec2(0.0, 1.0) : vec2(t.y, -t.x);
    vec2 foot = vec2(-5.0 * side * step(0.3, abs(t.y) + back), 10.0), bend = vec2(foot.x, -3.0), from = back > 0.5 ? vec2(-foot.x, -3.0) : bend, tip = from + d * (back > 0.5 ? 11.0 : 12.0);
    float k = min(seg2(p, foot, bend), seg2(p, from, tip));
    if (back > 0.5) k = min(k, seg2(p, bend, from));
    vec2 n = vec2(-d.y, d.x);
    return min(k, min(seg2(p, tip, tip - d * 6.0 + n * 5.5), seg2(p, tip, tip - d * 6.0 - n * 5.5))) - 1.3;
}
`;

/** The ground, and windows onto BMW's gear letter, AUTO H, the (P) and the hosted map. */
function ground() {
    return HEAD + BOX + `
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
    if (u_map > 0.5) a *= 1.0 - cov(box(p - ${at(G.MID)}, ${f(G.MID.r)}));
    gl_FragColor = vec4(u_base * u_bright, a * u_alive);
}
`;
}

/** The band, its light up to the blade, the grid, the red zone, the numerals' sheet, the blade. */
function tach() {
    const T = G.TACH, n0 = G.tachNormal(0), px = (rpm) => G.tachPoint(rpm / T.max)[0], span = T.flat * (T.x1 - T.x0), stop = (t) => T.x0 + t * (T.x1 - T.x0);
    return HEAD + `
uniform vec4 u_blade;    // where the blade meets the upper edge, and the edge's direction there
uniform vec2 u_len;      // the blade's length; 1: there is an rpm
uniform vec3 u_s0;       // the scale's colours
uniform vec3 u_s1;
uniform vec3 u_s2;
uniform vec3 u_glow;     // the blade's light
uniform vec3 u_zone;     // x where the yellow line, the red zone and the fuel cut's mark are (mt_redline.js)
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    if (p.x > 690.0 && p.y > 222.0) { gl_FragColor = vec4(0.0); return; }      // under the flat part there is nothing
    vec4 acc = vec4(0.0);
    vec2 q = p - u_blade.xy; q = vec2(dot(q, u_blade.zw), dot(q, vec2(-u_blade.w, u_blade.z)));
    float w = clamp(1.0 - (p.x - ${f(T.x0)}) / ${f(span)}, 0.0, 1.0), up = ${f(T.top)} + ${f(T.rise)} * pow(w, ${f(T.pow)});
    float lean = ${f(T.rise * T.pow / span)} * pow(w, ${f(T.pow - 1)}), cs = 1.0 / sqrt(1.0 + lean * lean);
    // the distance to the band: under 0 inside
    float d = max(max((up - p.y) * cs, (p.y - up - ${f(T.bar)}) * cs), max(${f(T.x0)} + (p.y - ${f(n0.y)}) * ${f(-n0.s / n0.c)} - p.x, p.x - ${f(T.x1)}));
    if (d < 1.5) {
        float red = step(u_zone.y, p.x), x = ${f(T.x0)} + (p.x - ${f(T.x0)}) * ${f(px(T.red) - T.x0)} / (u_zone.y - ${f(T.x0)});      // x: the scale's colours end where the red begins
        acc = vec4(mix(${rgb('#161a22')}, ${rgb('#26070b')}, red), mix(0.88, 1.0, red));
        float lit = u_len.y * cov(q.x);
        vec3 c = mix(u_s0, u_s1, seg(${f(stop(0))}, ${f(1 / (stop(0.48) - stop(0)))}, x));
        c = mix(c, u_s2, seg(${f(stop(0.48))}, ${f(1 / (stop(0.66) - stop(0.48)))}, x));
        c = mix(c, ${rgb('#ef4444')}, seg(${f(stop(0.66))}, ${f(1 / (stop(0.75) - stop(0.66)))}, x));
        acc = over(acc, c, lit);
        vec2 g = vec2(mod(p.x - ${f(T.x0 - 7)}, 14.0) - 7.0, mod(p.y - ${f(T.top - 4.5)}, 9.0) - 4.5);
        acc = over(acc, vec3(0.0), 0.36 * max(clamp(1.2 - abs(g.x), 0.0, 1.0), clamp(1.2 - abs(g.y), 0.0, 1.0)));
        acc = over(acc, u_glow, 0.40 * lit * clamp(1.0 + q.x / 56.0, 0.0, 1.0));
        acc = over(acc, ${rgb('#ffc21a')}, cov(max(max(u_zone.x - p.x, p.x - u_zone.y), (p.y - up) * cs - 9.0)));
        acc *= cov(d);
        acc = over(acc, vec3(1.0), 0.26 * cov(abs(d + 0.4) - 0.6));
    }
    float s = texture2D(u_sheet, v_uv).r;
    vec3 ink = p.x > 1390.0 && p.y > 194.0 ? ${rgb('#94a3b8')} : p.x > u_zone.y - 14.0 && abs(p.x - u_zone.z) > 4.0 ? ${rgb('#ff4a43')} : ${rgb('#eef2f8')};
    acc = over(acc, ink, s);
    if (u_len.y > 0.5 && abs(q.x) < 26.0 && q.y > -26.0 && q.y < u_len.x + 26.0) {
        float over_ = max(max(-q.y - 3.0, q.y - u_len.x - 3.0), 0.0), k = max(abs(q.x) - 4.0, 0.0);
        acc = over(acc, u_glow, 0.70 * exp(-(k * k + over_ * over_) / 60.0));
        float mid = q.y - u_len.x * 0.5, half_ = u_len.x * 0.5 + 5.0;
        acc = over(acc, vec3(0.0), 0.85 * cov(max(abs(q.x) - 4.25, abs(mid) - half_)));
        float cap = max(abs(q.x) - 5.0, abs(abs(mid) - half_ + 0.25) - 1.25);
        acc = over(acc, ${rgb('#fffaf2')}, cov(min(max(abs(q.x) - 1.75, abs(mid) - half_), cap)));
    }
    ${OUT}
}
`;
}

/** Eleven shift lights. */
function leds() {
    const L = G.LEDS;
    return HEAD + `
uniform float u_lit;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float i = clamp(floor((p.x - ${f(L.x)}) / ${f(L.step)} + 0.5), 0.0, ${f(L.n - 1)}), k = length(p - vec2(${f(L.x)} + i * ${f(L.step)}, ${f(L.y)})) - ${f(L.r)};
    vec3 c = i < 3.5 ? ${rgb('#22c55e')} : i < 6.5 ? ${rgb('#f59e0b')} : i < 9.5 ? ${rgb('#ff3b36')} : ${rgb('#38bdf8')};
    float on = step(i + 0.5, u_lit), g = max(k, 0.0);
    vec4 acc = over(vec4(0.0), c, on * 0.6 * exp(-g * g / 42.0) * cov(k - 19.0));
    acc = over(acc, mix(vec3(1.0), c, on), mix(0.09, 1.0, on) * cov(k));
    ${OUT}
}
`;
}

/** The box round the rpm: red from the redline on. */
function rpmBox() {
    return HEAD + BOX + `
uniform float u_hot;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float d = box(p - ${at(G.BOX)}, ${f(G.BOX.r)});
    vec4 acc = over(vec4(0.0), mix(vec3(1.0), ${rgb('#ef4444')}, u_hot), mix(0.04, 0.17, u_hot) * cov(d));
    acc = over(acc, mix(vec3(1.0), ${rgb('#ff4a43')}, u_hot), mix(0.30, 1.0, u_hot) * cov(abs(d + 1.0) - 1.0));
    ${OUT}
}
`;
}

/** The fuel gauge's segments and the two labels under it. */
function left() {
    const S = G.FUEL;
    return HEAD + `
uniform float u_fuel;    // segments that are full; -1: no value
uniform vec3 u_tone;
uniform float u_hot;     // the coolant's label: 1 amber, 2 red
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec4 acc = vec4(0.0);
    if (p.y < 160.0) {
        float i = clamp(floor((p.x - ${f(S.x)}) / ${f(S.step)}), 0.0, ${f(S.n - 1)});
        float d = max(abs(p.x - ${f(S.x + S.w / 2)} - i * ${f(S.step)}) - ${f(S.w / 2)}, abs(p.y - ${f(S.y + S.h / 2)}) - ${f(S.h / 2)}), on = step(i + 0.5, u_fuel);
        acc = over(acc, mix(vec3(1.0), u_tone, on), mix(0.15, 1.0, on) * cov(d));
    } else acc = over(acc, p.y > 196.0 ? ${rgb('#94a3b8')} : u_hot > 1.5 ? ${rgb('#ff4a43')} : u_hot > 0.5 ? ${rgb('#f59e0b')} : ${rgb('#38bdf8')}, texture2D(u_sheet, v_uv).r);
    ${OUT}
}
`;
}

/** The driving mode's box. */
function mode() {
    return HEAD + BOX + `
uniform vec3 u_tone;
uniform float u_half;    // half its height; 0 none
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float d = u_half > 0.0 ? box(p - ${v2(G.MODE.x, G.MODE.y)}, vec2(${f(G.MODE.w / 2)}, u_half), 9.0) : 9.0;
    vec4 acc = over(vec4(0.0), u_tone, 0.15 * cov(d));
    acc = over(acc, u_tone, cov(abs(d + 1.2) - 1.2));
    ${OUT}
}
`;
}

/** The center panel and each page's shapes (the words are text layers). */
function mid() {
    const M = G.MID, V = G.COVER, F = G.FLOW, node = (b) => 'box(p - ' + v2(b[0], F.y) + ', ' + v2(b[1] / 2, b[2] / 2) + ', 12.0)';
    const line = (l) => `max(${f(l[0])} - p.x, p.x - ${f(l[1])})`;
    return HEAD + BOX + ARROW + `
uniform float u_page;    // 0 map, 1 gear, 2 speed, 3 tires, 4 power flow, 5 song
uniform vec3 u_accent;
uniform vec4 u_warn;     // a tire: 0 good, 1 amber, 2 red, 3 no value
uniform vec4 u_flow;     // engine runs, the engine's line runs, the battery's: 1 to the wheels, -1 from them; how far the dashes are
uniform float u_moves;   // the wheels turn
uniform vec3 u_status;
uniform vec3 u_volt;     // the battery's line
uniform vec4 u_pill;     // map: the width of the turn's and the arrival's ground; the turn's arrow (cosine, sine), 0 0 none
uniform vec4 u_ca;       // song: the cover's colours
uniform vec4 u_cb;
uniform vec2 u_song;     // how far it is (below 0 not known), 1: there is a cover
uniform sampler2D u_cover;
vec4 node(vec4 acc, float d, vec3 c, float on) {
    acc = over(acc, ${rgb('#0f172a')}, mix(0.45, 0.92, on) * cov(d));
    return over(acc, mix(${rgb('#94a3b8')}, c, on), mix(0.38, 1.0, on) * cov(abs(d + 1.0) - mix(0.3, 0.8, on)));
}
vec4 dashes(vec4 acc, float x, float y, float in_, vec3 c, float on, float shift) {
    if (on < 0.5) return over(acc, ${rgb('#94a3b8')}, 0.32 * cov(max(in_, abs(y) - 1.0)));
    float k = length(vec2(max(abs(mod(x - shift, 22.0) - 11.0) - 5.0, 0.0), y)) - 2.5;
    acc = over(acc, c, 0.55 * exp(-max(k, 0.0) * max(k, 0.0) / 22.0) * cov(in_));
    return over(acc, c, cov(k) * cov(in_));
}
vec3 tone(float l) { return l > 2.5 ? ${rgb('#475569')} : l > 1.5 ? ${rgb('#ff4a43')} : l > 0.5 ? ${rgb('#f59e0b')} : ${rgb('#38bdf8')}; }
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec4 acc = vec4(0.0);
    float d = box(p - ${at(M)}, ${f(M.r)}), framed = u_page < 0.5 || u_page > 2.5 ? 1.0 : 0.0;
    vec2 c = p - ${v2(M.cx, M.y + M.h / 2)};
    if (framed > 0.5 && d < 1.0) {
        if (u_page > 4.5) {                                          // the song
            float v = (p.y - ${f(M.y)}) / ${f(M.h)};
            vec3 g = u_ca.rgb * u_ca.a * mix(0.34, 0.12, v);
            g = mix(g, u_cb.rgb * u_cb.a * 0.7, 0.40 * clamp(1.0 - length(p - vec2(1240.0, 540.0)) / 330.0, 0.0, 1.0));
            acc = vec4(mix(${rgb('#070b12')}, g, step(0.001, u_ca.a)), 1.0);
            vec2 q = p - ${v2(V.x + V.size / 2, V.y + V.size / 2)};
            float k = box(q, ${v2(V.size / 2, V.size / 2)}, 14.0);
            acc = over(acc, vec3(0.0), 0.45 * (1.0 - smoothstep(-6.0, 18.0, k)));
            if (k < 1.0) {
                vec3 pic = texture2D(u_cover, (p - ${v2(V.x, V.y)}) * ${f(1 / V.size)}).rgb;
                if (u_song.y < 0.5) {                                // no cover: a tile with a note
                    float t = (q.x + q.y) / ${f(V.size * 2)} + 0.5;
                    pic = t < 0.55 ? mix(u_accent, u_accent * 0.55, t / 0.55) : mix(u_accent * 0.55, ${rgb('#1e293b')}, (t - 0.55) / 0.45);
                    float note = min(min(length((q - vec2(-13.0, 19.0)) * vec2(1.0, 1.25)) - 9.0, length((q - vec2(17.0, 13.0)) * vec2(1.0, 1.25)) - 9.0), min(max(abs(q.x + 5.5) - 1.6, abs(q.y) - 19.0), max(abs(q.x - 24.5) - 1.6, abs(q.y + 6.0) - 19.0)));
                    pic = mix(pic, vec3(1.0), cov(min(note, max(abs(q.x - 9.5) - 16.6, abs(q.y + 20.0 + (q.x - 9.5) * 0.19) - 4.0))));
                }
                acc = over(acc, pic, cov(k));
            }
            acc = over(acc, vec3(1.0), 0.30 * cov(abs(k + 0.5) - 0.5));
            if (u_song.x >= 0.0) {
                float b = box(p - vec2(${f(M.cx)}, 529.5), vec2(210.0, 3.5), 3.5), x = p.x - ${f(M.cx - 210)};
                acc = over(acc, vec3(0.75), 0.28 * cov(b));
                acc = over(acc, mix(u_accent, vec3(1.0), 0.35 * clamp(x / 420.0, 0.0, 1.0)), cov(b) * cov(x - 420.0 * u_song.x) * step(0.002, u_song.x));
            }
        } else if (u_page > 0.5) acc = vec4(${rgb('#070b12')}, 1.0);
        if (u_page > 2.5 && u_page < 3.5) {                          // the car from above
            float body = box(c, vec2(46.0, 98.0), 30.0);
            acc = over(acc, ${rgb('#1e293b')}, 0.55 * cov(body)); acc = over(acc, ${rgb('#94a3b8')}, 0.60 * cov(abs(body) - 1.0));
            float glass = min(box(c + vec2(0.0, 37.0), vec2(32.0, 15.0), 8.0), box(c - vec2(0.0, 40.0), vec2(30.0, 12.0), 7.0));
            acc = over(acc, ${rgb('#94a3b8')}, 0.38 * cov(abs(glass) - 1.0));
            vec2 w = vec2(abs(c.x) - 47.0, c.y < 0.0 ? c.y + 45.0 : c.y - 45.0);
            float l = c.y < 0.0 ? (c.x < 0.0 ? u_warn.x : u_warn.y) : (c.x < 0.0 ? u_warn.z : u_warn.w);
            acc = over(acc, tone(l), cov(box(w, vec2(7.0, 17.0), 4.0)));
        } else if (u_page > 3.5 && u_page < 4.5) {                   // the power flow
            float y = p.y - ${f(F.y)};
            if (abs(y) < 60.0) {
                acc = dashes(acc, p.x, y, ${line(F.left)}, ${rgb('#f59e0b')}, u_flow.y, u_flow.w);
                acc = dashes(acc, p.x, y, ${line(F.right)}, u_volt, abs(u_flow.z), -u_flow.z * u_flow.w);
                acc = node(acc, ${node(F.engine)}, ${rgb('#f59e0b')}, u_flow.x);
                acc = node(acc, ${node(F.wheels)}, ${rgb('#e2e8f0')}, u_moves);
                acc = node(acc, ${node(F.battery)}, u_volt, abs(u_flow.z));
            }
            float s = box(p - ${v2(M.x + 113, M.y + 34)}, vec2(95.0, 20.0), 8.0);
            acc = over(acc, ${rgb('#0f172a')}, 0.85 * cov(s)); acc = over(acc, u_status, cov(abs(s + 0.8) - 0.8));
        } else if (u_page < 0.5 && u_pill.x + u_pill.y > 0.0) {
            float t = u_pill.x > 0.0 ? box(p - vec2(${f(M.x + 18)} + u_pill.x * 0.5, ${f(M.y + 34)}), vec2(u_pill.x * 0.5, 20.0), 8.0) : 1e3, b = u_pill.y > 0.0 ? box(p - vec2(${f(M.x + 18)} + u_pill.y * 0.5, ${f(M.y + M.h - 32)}), vec2(u_pill.y * 0.5, 18.0), 8.0) : 1e3, k = min(t, b);
            acc = over(acc, ${rgb('#080b10')}, 0.92 * cov(k)); acc = over(acc, u_accent, 0.55 * cov(abs(k + 0.6) - 0.6));
            if (dot(u_pill.zw, u_pill.zw) > 0.5) acc = over(acc, vec3(1.0), cov(arrow((p - ${v2(M.x + 42, M.y + 34)}) * 1.15, u_pill.zw) / 1.15));
        }
        acc *= cov(d);
    }
    acc = over(acc, vec3(1.0), framed * 0.26 * cov(abs(d + 0.8) - 0.8));
    if (abs(u_page - 1.0) > 0.5) {                                   // the gear, always in the same place
        float b = box(p - ${at(G.GEAR)}, 10.0);
        acc = over(acc, ${rgb('#080b10')}, 0.92 * cov(b)); acc = over(acc, u_accent, 0.90 * cov(abs(b + 1.0) - 1.0));
    }
    ${OUT}
}
`;
}

/** The rows' labels and lines, the friction circle, the next turn's arrow. */
function rows() {
    const R = G.ROWS;
    return HEAD + ARROW + `
uniform vec4 u_wa;       // each row's warning: 0 none, 1 amber, 2 red
uniform vec4 u_wb;
uniform vec4 u_g;        // the circle's middle height (0 none), the dot -1..1, 1: there is a dot
uniform float u_ghot;
uniform vec4 u_arrow;    // the arrow's place, its turn (cosine, sine), 0 0 none
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec4 acc = vec4(0.0);
    float i = clamp(floor((p.y - ${f(R.y - 30)}) / ${f(R.step)}), 0.0, ${f(R.n - 1)});
    vec4 at_ = 1.0 - step(0.5, abs(vec4(mod(i, 4.0)) - vec4(0.0, 1.0, 2.0, 3.0)));
    float l = i < 3.5 ? dot(at_, u_wa) : dot(at_, u_wb);
    acc = over(acc, l > 1.5 ? ${rgb('#ff4a43')} : l > 0.5 ? ${rgb('#f59e0b')} : ${rgb('#94a3b8')}, texture2D(u_sheet, v_uv).r);
    float y = p.y - ${f(R.y + 12)} - i * ${f(R.step)};
    acc = over(acc, vec3(1.0), 0.10 * step(i, ${f(R.n - 1.5)}) * cov(abs(y) - 0.5) * cov(max(${f(R.x0)} - p.x, p.x - ${f(R.x1)})));
    if (u_g.x > 0.0) {
        vec2 q = p - vec2(${f(R.x1 - 14)}, u_g.x);
        float k = length(q) - 14.0;
        if (k < 2.0) {
            acc = over(acc, vec3(1.0), 0.06 * cov(k)); acc = over(acc, vec3(1.0), 0.18 * cov(k) * cov(min(abs(q.x), abs(q.y)) - 0.5));
            acc = over(acc, ${rgb('#94a3b8')}, 0.75 * cov(abs(k + 0.7) - 0.7));
            acc = over(acc, mix(${rgb('#38bdf8')}, ${rgb('#f59e0b')}, u_ghot), u_g.w * cov(length(q - u_g.yz * 10.0) - 4.0));
        }
    }
    if (dot(u_arrow.zw, u_arrow.zw) > 0.5) acc = over(acc, ${rgb('#f8fafc')}, cov(arrow(p - u_arrow.xy, u_arrow.zw)));
    ${OUT}
}
`;
}

module.exports = { ARROW, ground, tach, leds, rpmBox, left, mode, mid, rows };
