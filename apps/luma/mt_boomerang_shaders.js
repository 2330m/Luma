'use strict';
/**
 * mt_boomerang_shaders.js - the Boomerang design's fragment shaders (GLSL ES 1.00). Node 8. Few and short: that is what makes this design the quickest one.
 * At most two texture reads a pixel, no loops, alpha times u_alive (the watchdog). What has nothing to draw at a pixel leaves at once.
 */
const G = require('./mt_boomerang_geom');
const { HEAD, OUT, f, rgb } = require('./mt_ring_shaders');
const { ARROW } = require('./mt_apex_shaders');
const { sign, slant, SMAX, BOX } = require('./mt_brackets_shaders');

const v2 = (a, b) => 'vec2(' + f(a) + ', ' + f(b) + ')';
const RED = rgb('#ff3b30'), TICK = rgb('#d6d3ce');

/** Everything behind: black, a wing of dark glass at each side, the line in the middle, the plate at the top; windows onto BMW's own signs and onto the map. */
function ground() {
    return HEAD + SMAX + `
uniform vec3 u_base;
uniform vec4 u_gearWin;
uniform vec4 u_holdWin;
uniform vec4 u_parkWin;
uniform float u_map;     // 1, 2: the phone's map is in the left, in the right wing
uniform float u_tab;     // 1: the plate at the top
float win(vec2 p, vec4 r, float f) {
    if (r.z <= 0.0) return 1.0;
    vec2 q = max(r.xy - p, p - r.xy - r.zw);
    return smoothstep(-f, 0.0, max(q.x, q.y));
}
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float a = 1.0, x = 960.0 - abs(p.x - 960.0);
    vec3 c = u_base;
    if (x > 800.0) {
        // two thirds of the pixels end here or at the next line
        float y = abs(p.y - ${f(G.MID.line)}), e = 960.0 - x;
        if (y < 3.0) c = mix(c, ${rgb('#e6eaf0')}, max(cov(y - 0.8) * clamp((119.0 - e) / 100.0, 0.0, 1.0) * 0.9, cov(max(y - 1.3, abs(e - 138.0) - 8.0))));
        if (u_tab > 0.5 && p.y < ${f(G.TAB.h + 1)}) {
            vec2 q = vec2(e - ${f(G.TAB.w / 2 - 12)}, p.y - ${f(G.TAB.h - 12)}); float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 12.0;
            c = mix(c, mix(${rgb('#141821')}, ${rgb('#07090d')}, p.y / ${f(G.TAB.h)}), cov(d)); c = mix(c, ${rgb('#2a303b')}, cov(abs(d + 0.7) - 0.7));
        }
    } else if (x < 720.0 && p.y < 580.0) {
        vec2 q = vec2(x, p.y); ${slant('o', G.FORGED.outer)}
        float d = smax(smax((72.0 - 0.118 * (x - 350.0) - p.y) * 0.993, (260.0 - x) * 0.694 + (105.0 - p.y) * 0.72, 40.0), smax((97.0 - x) * 0.856 + (p.y - 380.0) * 0.519, p.y - 575.0, 44.0), 70.0);
        if (d < 1.5 && x < xo) {
            float high = clamp(1.0 - abs(p.y - 290.0) / 330.0, 0.0, 1.0), near = clamp((xo - 6.0 - x) / 90.0, 0.0, 1.0);
            c += vec3(0.030, 0.042, 0.055) * high * near * cov(d);
            c = mix(c, ${rgb('#9aa3af')}, (0.12 + 0.50 * high * high) * near * cov(abs(d + 1.2) - 1.1));
        }
        if (u_map > 0.5 && step(960.0, p.x) == step(1.5, u_map)) {
            // open onto the map: up to the wing's edge, and dark towards its outer end, its foot and the bracket
            vec3 k = clamp(vec3((x - 158.0) / 110.0, (524.0 - p.y) / 130.0, (xo - 4.0 - x) / 46.0), 0.0, 1.0); k *= k * (3.0 - 2.0 * k);
            a = 1.0 - 0.94 * k.x * k.y * k.z * clamp((554.0 - x) / 110.0, 0.0, 1.0) * cov(d + 3.0) * step(51.0, p.y);
        }
    }
    if (p.x > 1180.0 && (p.y < 280.0 || p.y > 640.0)) a *= win(p, u_gearWin, 0.01) * win(p, u_holdWin, 3.0) * win(p, u_parkWin, 3.0);
    gl_FragColor = vec4(c * u_bright, a * u_alive);
}
`;
}

/** One bracket, or its mirror: carbon in a silver frame, filled up to the value, with a needle, a spike at every step, and the shift marks. */
function bracket() {
    const F = G.FORGED, R = G.REV, L = f(G.LEN), at = (v) => f(v / R.max);
    return HEAD + `
uniform float u_val;     // how far it is filled, 0..1; below 0: no value
uniform vec3 u_fill;
uniform vec3 u_line;     // the bright line along the groove
uniform vec3 u_needle;
uniform float u_hot;     // 1: red at the foot
uniform vec3 u_zone;     // where the yellow line, the red zone and the fuel cut's mark are on the revs' scale, 0..1 (mt_redline.js)
uniform vec2 u_revs;     // 1: it shows the revs, with shift marks; how bright those are (they flash near the cut)
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw, q = vec2(960.0 - abs(p.x - 960.0), p.y);
    vec4 acc = vec4(0.0);
    ${slant('s', F.spine)}
    ${slant('i', F.inner)}
    ${slant('o', F.outer)}
    // both ends run out to a point inward
    float up = max(102.0 - q.y, 0.0) / 26.0, dn = max(q.y - 511.0, 0.0) / 16.0, bow = dn * 6.0 - up * 3.8; up *= up; dn *= dn;
    float lean = ${f(F.spine[1])} + ${f(F.spine[3])} * ts / rs + bow, c = inversesqrt(1.0 + lean * lean);
    float o = (xo + 55.0 * up + 58.0 * dn - q.x) * c, j = q.x - xs - 52.0 * up - 48.0 * dn, s = j * c, i = (q.x - xi - 26.0 * up - 20.0 * dn) * c;
    if (o < 2.0 && i < 12.0 && q.y > 74.0 && q.y < 529.0) {
        float u = (${f(F.foot)} - q.y) * ${f(1 / G.LEN)}, d = max(max(o, i), max(${f(F.y0)} - q.y, q.y - ${f(F.y1)})), past = (u - u_val) * ${L};
        float bend = 1.0 / (1.0 + (q.y - 270.0) * (q.y - 270.0) * 0.00012), on = u_val < 0.0 ? 0.0 : cov(past), fall = max(s - 13.0, 0.0);
        if (d < 1.5) {
            // the lip outside of the spine, and the carbon: a twill, lighter at the bend
            float w = mod(floor(p.x * 0.25) + floor(p.y * 0.34), 4.0);
            vec3 body = s < 0.0 ? mix(${rgb('#08090c')}, ${rgb('#3a414b')}, bend * clamp(1.0 + s * 0.04, 0.2, 1.0)) : ${rgb('#07090c')} + vec3(0.070, 0.073, 0.079) * step(w, 1.5) * (0.30 + 0.70 * bend);
            if (s > 19.0 && u > 0.90 && u < 0.99) body = mix(body, ${rgb('#46536e')}, 0.75 * step(fract((q.y + q.x * 0.28) * 0.095), 0.5));
            acc = over(acc, body, cov(d));
            acc = over(acc, vec3(0.0), 0.80 * cov(max(abs(s - 9.5) - 6.0, d)));
            acc = over(acc, ${rgb('#66738a')}, 0.75 * cov(max(abs(s - 16.0) - 0.7, d)));
            // filled up to the value, falling off inward; with revs a little brighter before the redline
            acc = over(acc, u_fill, (0.82 + 0.12 * u_revs.x * clamp((u_val - u_zone.y + ${at(1500)}) * ${f(R.max / 1500)}, 0.0, 1.0)) * on * step(13.0, s) * exp(-fall * fall * 0.0020) * cov(d));
            acc = over(acc, u_line, on * cov(max(abs(s - 16.0) - 1.1, d)));
            float foot = u_hot * clamp(1.0 - u * 9.0, 0.0, 1.0);
            acc = over(acc, ${RED}, foot * 0.55 * step(0.0, s) * exp(-fall * fall * 0.0045) * cov(d));
            acc = over(acc, ${RED}, foot * cov(max(abs(s - 9.5) - 3.6, d)));
            acc = over(acc, ${RED}, u_hot * cov(max(abs(q.y - 523.5) - 1.3, max(16.0 - s, d))));
            if (u_val >= 0.0) acc = over(acc, u_needle, clamp(1.9 - (s - 9.0) * 0.036, 0.0, 1.0) * cov(max(abs(past - 2.5) - 3.4, max(9.0 - s, d + 1.5))));
            // the shift marks lie in the groove: two yellow dashes before the redline, red from there on; bright as they are reached. A white line where the fuel is cut
            if (u_revs.x > 0.5 && u > u_zone.x && u < 1.0 && s < 17.0) {
                float h = step(u_zone.y, u), k = (u - u_zone.x) * ${L}, len = (u_zone.y - u_zone.x) * ${L}, lit = u_val < 0.0 ? 0.0 : step(mix(u_zone.x, u_zone.y, h), u_val + 0.0001) * u_revs.y;
                vec3 m = h > 0.5 ? ${RED} : ${rgb('#ffc21a')};
                float cut = h > 0.5 ? 1.5 - (u - u_zone.y) * ${L} : max(1.5 - abs(k - len * 0.5), k - len + 1.0), e = max(max(abs(s - 9.5) - 3.8, cut), d);
                acc = over(acc, mix(m * 0.72, m, lit), cov(e));
                acc = over(acc, vec3(1.0), cov(max(abs(u - u_zone.z) * ${L} - 1.3, max(abs(s - 9.5) - 5.5, d))));
            }
            acc = over(acc, mix(${rgb('#5d6673')}, ${rgb('#eef2f7')}, bend), cov(max(abs(i + 1.3) - 1.1, d)));
            acc = over(acc, mix(${rgb('#4a515c')}, ${rgb('#c4ccd7')}, bend), cov(max(abs(o + 0.9) - 0.8, d)));
        }
        // the spine, and its spikes, long and short in turn
        float m = floor(clamp(u, 0.0, 1.0) * ${f(G.STEPS)} + 0.5), y = abs(u - m / ${f(G.STEPS)}) * ${L}, reach = m < 0.5 || m > ${f(G.STEPS - 0.5)} ? 19.0 : mix(34.0, 23.0, mod(m, 2.0)), z = j * inversesqrt(1.0 + (lean - bow) * (lean - bow)), h = 3.3 * (1.0 - z / reach);
        acc = over(acc, mix(${rgb('#98a3b4')}, vec3(1.0), max(on, 0.55 * bend)), cov(max(abs(s) - 2.3 - 1.3 * bend, max(80.0 - q.y, q.y - 524.0))));
        if (z > -3.5 && z < reach && y < 7.0) { acc = over(acc, vec3(0.0), cov(y - h)); acc = over(acc, mix(${rgb('#b9c2cf')}, vec3(1.0), step(m / ${f(G.STEPS)} - 0.001, u_val)), cov(max(abs(y - h) - 1.1, -3.5 - z))); }
    }
    if (i > -14.0 || q.y > 528.0) acc = over(acc, ${rgb('#f4f7fb')}, (q.y > 545.0 && q.x < 610.0 ? 0.6 : 1.0) * texture2D(u_sheet, v_uv).r);
    ${OUT}
}
`;
}

/** A widget at either side, from its middle: two scales, the four tires, the g meter, rows of values, the song, or the next turn over the map. */
function wing() {
    const D = G.DIAL, b = G.BAR, T = G.TURN, H = G.THUMB, N = G.LINE;
    return HEAD + BOX + ARROW + `
uniform float u_kind;    // 0 nothing, 1 two scales, 2 the tires, 3 the g meter, 4 rows, 5 the song, 6 the map
uniform vec4 u_bars;     // each scale: from, to (0..1; below 0: no value)
uniform vec2 u_at;       // where their needles stand (below 0: no value)
uniform vec2 u_hotAt;    // from where on each is red (2: nowhere)
uniform vec2 u_level;    // 1 amber, 2 red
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
        // slim scales with slanted ends: white up to the value, the needle there, red where it is too much
        float low = step(270.0, p.y), y = p.y - mix(${f(b.y[0])}, ${f(b.y[1])}, low), x = p.x - y + ${f(b.w / 2 + 2)};
        if (abs(y) < 12.0) {
            vec2 e = low > 0.5 ? u_bars.zw : u_bars.xy, a = low > 0.5 ? vec2(u_at.y, u_hotAt.y) : vec2(u_at.x, u_hotAt.x);
            float l = low > 0.5 ? u_level.y : u_level.x, k = max(-x, x - ${f(b.w)}) * 0.707, t = x * ${f(2 / b.w)}, g = abs(t - floor(t + 0.5)) * ${f(b.w / 2)};
            vec3 hot = x > a.y * ${f(b.w)} - 1.0 ? ${rgb('#e5262b')} : vec3(0.0);
            acc = over(acc, hot.r > 0.0 ? hot : ${rgb('#85827f')}, cov(max(abs(y - 1.0) - 1.0, k)));
            if (e.y >= 0.0) acc = over(acc, l > 1.5 ? ${RED} : l > 0.5 ? ${rgb('#fbb024')} : l < -0.5 ? ${rgb('#34e39a')} : vec3(1.0), cov(max(abs(y) - 2.0, max(k, max(e.x * ${f(b.w)} - x, x - e.y * ${f(b.w)}) * 0.707))));
            if (t > -0.1 && t < 2.1) acc = over(acc, hot.r > 0.0 ? hot : ${TICK}, cov(max(g * 0.707 - 0.6, abs(y - 5.0) - 3.0)));
            if (a.x >= 0.0) acc = over(acc, u_needle, cov(max(abs(x - a.x * ${f(b.w)}) * 0.707 - 1.4, abs(y - 0.5) - 6.5)));
        }
    } else if (u_kind < 2.5) {
        // a cross of hairlines, and in its middle a small car: each wheel green, amber, red, or grey without a value
        vec2 c = p - vec2(0.0, ${f(G.CROSS.y)}), w = abs(c) - 11.0; float k = box(c, vec2(9.0, 23.0), 6.5), l = c.y < 0.0 ? (c.x < 0.0 ? u_mark.x : u_mark.y) : (c.x < 0.0 ? u_mark.z : u_mark.w);
        acc = over(acc, vec3(1.0), 0.20 * cov(min(max(abs(c.x) - 0.6, abs(abs(c.y) - 46.0) - 14.0), max(abs(c.y) - 0.6, abs(abs(c.x) - 57.0) - 28.0))));
        acc = over(acc, l > 2.5 ? ${rgb('#5b5957')} : l > 1.5 ? ${RED} : l > 0.5 ? ${rgb('#fbb024')} : ${rgb('#43d13a')}, cov(box(w, vec2(2.2, 5.0), 1.5)));
        acc = over(acc, ${rgb('#a7a29c')}, cov(k)); acc = over(acc, ${rgb('#15171b')}, cov(min(box(c - vec2(0.0, -9.0), vec2(6.0, 3.6), 2.0), box(c - vec2(0.0, 13.0), vec2(5.6, 2.6), 2.0))));
    } else if (u_kind < 3.5) {
        // thin rings with a tick every 15 degrees, a quiet cross, a white line to the dot; under it two arrows beside its figures
        vec2 q = p - vec2(0.0, ${f(D.y)}), a = abs(q); float r = length(q);
        if (r < ${f(D.r + 8)}) {
            float ray = abs(fract(atan(q.y, q.x) * ${f(12 / Math.PI)} + 0.5) - 0.5) * r * ${f(Math.PI / 12)}, main = step(min(a.x, a.y), 3.0);
            acc = over(acc, ${rgb('#8f8c88')}, cov(abs(r - ${f(D.r)}) - 0.8)); acc = over(acc, ${rgb('#8f8c88')}, 0.9 * cov(abs(r - ${f(D.r / 2)}) - 0.5));
            acc = over(acc, ${TICK}, cov(max(ray - 0.6, abs(r - ${f(D.r)} + mix(2.0, 4.5, main)) - mix(2.0, 4.5, main))));
            acc = over(acc, ${TICK}, 0.32 * cov(max(min(a.x, a.y) - 0.5, abs(r - ${f(D.r * 0.47)}) - ${f(D.r * 0.33)})));
            if (u_mark.z > 0.5) { acc = over(acc, vec3(1.0), cov(seg2(q, vec2(0.0), u_mark.xy) - 1.4)); acc = over(acc, u_needle, cov(length(q - u_mark.xy) - 6.0)); }
        } else if (q.y > ${f(D.r + 6)}) {
            vec2 g = q - vec2(q.x < 0.0 ? -66.0 : 14.0, ${f(D.r + 18)}); if (q.x > 0.0) g = g.yx;
            acc = over(acc, ${TICK}, 0.60 * cov(min(seg2(g, vec2(-7.0, 0.0), vec2(7.0, 0.0)), seg2(abs(g), vec2(7.0, 0.0), vec2(3.5, 3.5))) - 0.8));
        }
    } else if (u_kind < 4.5) {
        // a hairline between two rows
        float k = floor((p.y - ${f(G.ROWS.y[0] - 10)}) / 44.0 + 0.5), y = p.y - ${f(G.ROWS.y[0] + 15 - 44)} - k * 44.0;
        if (k > 0.5 && k < u_mark.x - 0.5) acc = over(acc, vec3(1.0), 0.18 * cov(max(abs(y) - 0.6, abs(p.x) - ${f(G.ROWS.w / 2)})));
    } else if (u_kind < 5.5) {
        vec2 t = p - vec2(0.0, ${f(H.y + H.size / 2)}); float k = box(t, vec2(${f(H.size / 2)}), 9.0);
        if (k < 1.0) acc = over(acc, u_song.x > 0.5 ? texture2D(u_thumb, t / ${f(H.size)} + 0.5).rgb : mix(${rgb('#2a323f')}, ${rgb('#141b27')}, (t.y + 50.0) * 0.01), cov(k));
        if (u_song.y >= 0.0) { float y = abs(p.y - ${f(N.y)}), x = p.x + ${f(N.w / 2)}; acc = over(acc, x < u_song.y * ${f(N.w)} ? vec3(1.0) : ${rgb('#4b5058')}, cov(max(y - 1.5, max(-x, x - ${f(N.w)})))); }
    } else if (u_mark.x > 0.5) {
        vec2 q = p - vec2(${f(-T.w / 2)}, ${f(T.y)});
        acc = over(acc, ${rgb('#070a10')}, 0.92 * cov(box(q - ${v2(T.w / 2, T.h / 2)}, ${v2(T.w / 2, T.h / 2)}, 5.0)));
        if (dot(u_mark.yz, u_mark.yz) > 0.5 && q.x < 42.0) acc = over(acc, ${rgb('#e2e8f0')}, cov(arrow(q - vec2(22.0, 29.0), u_mark.yz)));
    }
    if (u_kind < 2.5) acc = over(acc, ${rgb('#dfe5ed')}, texture2D(u_sheet, v_uv).r);
    ${OUT}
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
    vec2 p = u_rect.xy + v_uv * u_rect.zw, q = vec2(960.0 - abs(p.x - 960.0), p.y), g;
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
        acc = over(acc, ${rgb('#8d8a88')}, 0.62 * inside * exp(-away * away * 0.0011));
        // the fill, set in from the line: up to the needle, bright along its edge
        float r = -smax(${f(G.FILL)} - e, z.y + 7.5, 12.0), in_ = max(r, 0.0), run = clamp(1.0 - z.x * 0.021, 0.0, 1.0);
        if (u_val >= 0.0) {
            float on = cov(-n.y) * run; vec3 c = u_level > 1.5 ? ${RED} : u_level > 0.5 ? ${rgb('#fbb024')} : u_fill;
            acc = over(acc, c, mix(0.55, 0.97, clamp(1.0 + n.y / 80.0, 0.0, 1.0)) * on * cov(-r) * exp(-in_ * in_ * 0.0026));      // brightest under the needle
            acc = over(acc, mix(c, vec3(1.0), 0.8), on * cov(abs(r) - 1.1));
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

module.exports = { ground, bracket, wing, corner, sign };
