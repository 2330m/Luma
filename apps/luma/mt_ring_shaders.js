'use strict';
/**
 * mt_ring_shaders.js - the Ring theme's fragment shaders (GLSL ES 1.00, cluster-render's vertex shader: v_uv 0,0 at
 * the layer's top-left). Node 8. Kept inside what KOMBIs were seen to take (docs/RESEARCH.md): at most 2 texture reads a pixel, constant loops only, few
 * uniforms, alpha times u_alive (the watchdog).
 *
 * Every layer is drawn 1:1 with the panel's pixels, so an edge is a signed distance in px turned into coverage by
 * cov(): no derivatives. The bezel's bands are distances from the centre; its 8 notches fold the plane onto one
 * 45 degree slice (abs() and the diagonal), so there is no loop and no angle; the red wedge and the fuel-cut line are
 * distances to straight lines through the centre.
 */
const C = require('./mt_config');
const R = require('./mt_ring_geom');

const f = (x) => { const s = Number(x).toFixed(5); return s.indexOf('.') < 0 ? s + '.0' : s; };
/** '#rrggbb' as a GLSL vec3. */
const rgb = (h) => 'vec3(' + [1, 3, 5].map((i) => f(parseInt(h.substr(i, 2), 16) / 255)).join(', ') + ')';
/** A gradient over t: stops [[t, '#rrggbb'], ...] as nested mixes. */
function grad(stops, t) {
    let s = rgb(stops[0][1]);
    for (let i = 1; i < stops.length; i++) s = 'mix(' + s + ', ' + rgb(stops[i][1]) + ', seg(' + f(stops[i - 1][0]) + ', ' + f(1 / (stops[i][0] - stops[i - 1][0])) + ', ' + t + '))';
    return s;
}
/** The same for one number a stop. */
function ramp(stops, t) {
    let s = f(stops[0][1]);
    for (let i = 1; i < stops.length; i++) s = 'mix(' + s + ', ' + f(stops[i][1]) + ', seg(' + f(stops[i - 1][0]) + ', ' + f(1 / (stops[i][0] - stops[i - 1][0])) + ', ' + t + '))';
    return s;
}
const dirOf = (deg) => { const a = deg * Math.PI / 180; return 'vec2(' + f(Math.sin(a)) + ', ' + f(-Math.cos(a)) + ')'; };

const HEAD = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv;
uniform vec4 u_rect;
uniform float u_alive;
uniform float u_bright;
float cov(float d) { return clamp(0.5 - d, 0.0, 1.0); }
// how far t is from a towards the next stop; k: 1 over their distance
float seg(float a, float k, float t) { return clamp((t - a) * k, 0.0, 1.0); }
vec4 over(vec4 d, vec3 c, float a) { return vec4(c * a + d.rgb * (1.0 - a), a + d.a * (1.0 - a)); }
`;
const OUT = 'gl_FragColor = vec4(acc.rgb / max(acc.a, 0.001) * u_bright, clamp(acc.a, 0.0, 1.0) * u_alive);';

/** The panel: the black ground, the two wing housings, the slide-out panel's lines and car, and the windows. */
function background() {
    const M = R.MAP, T = R.TRIP;
    return HEAD + `
uniform vec3 u_base;
uniform vec4 u_gearWin;
uniform vec4 u_holdWin;
uniform vec4 u_parkWin;
uniform vec2 u_right;   // the right wing: opacity, x offset
uniform vec2 u_trip;    // Tires / This Trip: opacity, x offset
uniform vec2 u_map;     // the map slot: 1 open (what is under the panel shows), its frame's opacity
uniform float u_dx;     // how far the ring has slid
uniform float u_left;   // and the left wing
float box(vec2 q, vec2 h, float r) { vec2 a = abs(q) - h + r; return length(max(a, vec2(0.0))) + min(max(a.x, a.y), 0.0) - r; }
// 0 inside a window onto the KOMBI's own drawing, 1 outside, the edge fading over f px
float win(vec2 p, vec4 r, float f) {
    if (r.z <= 0.0) return 1.0;
    vec2 q = max(r.xy - p, p - r.xy - r.zw);
    float d = max(q.x, q.y);
    return f > 0.0 ? smoothstep(-f, 0.0, d) : step(0.0, d);
}
// a wing housing (the left one's frame; its inner side stays open, so no line crosses the slide-out panel)
vec3 wing(vec3 col, vec2 p, float a) {
    float ay = abs(p.y - 360.0);
    float d = max(max(ay - 274.0, 250.0 - p.x), (-(p.x - 250.0) * 164.0 + (ay - 110.0) * 130.0) / 209.27);
    float t = (p.x - 250.0) / 490.0;
    col = mix(col, ${grad([[0, '#040507'], [0.65, '#090c11'], [1, '#010203']], 't')}, cov(d) * a);
    return mix(col, vec3(1.0), 0.09 * cov(abs(d) - 0.75) * a);
}
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    // the ring lies over this part, solid: nothing here is seen (BMW's gear letter is right of it or under y 655)
    vec2 o = p - vec2(960.0 + u_dx, 360.0);
    if (dot(o, o) < 113000.0 && p.y < 655.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, u_alive); return; }
    vec3 col = vec3(0.0);
    vec2 q = vec2(1920.0 - p.x + u_right.y, p.y);
    // with the ring slid away the left housing fades out towards its open side
    float lx = p.x - u_left;
    if (lx < 741.0) col = wing(col, vec2(lx, p.y), cov(lx - 740.0) * mix(1.0 - smoothstep(520.0, 740.0, lx), 1.0, u_right.x));
    else if (p.x > 1179.0 && u_right.x > 0.0) col = wing(col, q, u_right.x * cov(q.x - 740.0));
    if (u_trip.x > 0.0 && p.x > ${f(T.x - 68)} && p.x < ${f(T.x + 332)}) {
        vec2 s = p - vec2(${f(T.x)} + u_trip.y, ${f(T.y)});
        float line = cov(abs(s.x - 146.0) - 146.0) * (cov(abs(s.y - 14.0) - 0.5) + cov(abs(s.y - 232.0) - 0.5));
        col = mix(col, vec3(1.0), 0.12 * line * u_trip.x);
        vec2 c = s - vec2(146.0, 99.0);
        float cabin = box(c - vec2(0.0, -4.0), vec2(15.0, 29.0), 8.0);
        col = mix(col, ${rgb('#171e27')}, cov(cabin) * u_trip.x);
        col = mix(col, ${rgb('#475363')}, cov(abs(cabin) - 0.75) * u_trip.x);
        col = mix(col, ${rgb('#5b6776')}, cov(abs(box(c, vec2(24.0, 57.0), 18.0)) - 1.25) * u_trip.x);
    }
    col = max(col, u_base);
    // BMW's own drawing shows through only at the right
    float a = p.x > 1200.0 ? win(p, u_gearWin, 0.0) * win(p, u_holdWin, 3.0) * win(p, u_parkWin, 3.0) : 1.0;
    if (u_map.y > 0.0 && p.x > ${f(M.x - 4)} && p.x < ${f(M.x + M.w + 4)}) {
        float d = box(p - vec2(${f(M.x + M.w / 2)}, ${f(M.y + M.h / 2)}), vec2(${f(M.w / 2)}, ${f(M.h / 2)}), ${f(M.r)});
        col = mix(col, vec3(0.30), cov(abs(d) - 0.75) * u_map.y);
        a *= 1.0 - u_map.x * cov(d + 0.75);
    }
    gl_FragColor = vec4(col * u_bright, a * u_alive);
}
`;
}

/** The ring: glow, bezel, dial, red wedge, fuel-cut line, ticks and numerals (u_sheet), the dark well, the needle. */
function ring() {
    const W = R.WEDGE;
    return HEAD + `
uniform float u_dx;      // how far the ring has slid (its layer moves; the gear letter's window does not)
uniform vec4 u_gearWin;
uniform vec2 u_needle;   // the needle's direction; 0 0: no rpm
uniform vec4 u_glow;     // green, red, halo, wedge
uniform vec3 u_halo;
uniform vec4 u_zone;     // the directions in which the yellow line and the red zone begin (mt_redline.js)
uniform vec4 u_wedge;    // the red gradient's middle and half size
uniform float u_cut;     // 1: the white line where the fuel is cut
uniform float u_black;   // 1: the dial is black, its marks white
uniform vec3 u_metal;    // the bezel's tint
uniform vec3 u_dark;     // the needle: its dark side, body, light side
uniform vec3 u_body;
uniform vec3 u_light;
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec2 d = p - vec2(${f(R.CX)}, ${f(R.CY)});
    float r2 = dot(d, d);
    // outside the bezel with no glow, and the well's floor: most of the layer, and nothing to work out
    if (r2 > 115600.0 && u_glow.z <= 0.0) { gl_FragColor = vec4(0.0); return; }
    if (r2 < 28900.0) { gl_FragColor = vec4(${rgb('#010203')} * u_bright, u_alive); return; }
    float r = sqrt(r2);
    vec4 acc = vec4(0.0);
    if (r > 337.0) acc = over(acc, u_halo, u_glow.z * max(cov(r - 342.0), 0.43 * exp(-(r - 334.0) * (r - 334.0) / 438.0)));
    vec3 col = ${rgb('#06080b')};
    if (r > 289.0) {
        float to = 0.5 + (d.x + d.y) / 1304.0;
        float ti = dot(d / 596.0 + vec2(0.35, 0.40), vec2(0.7, 0.8)) / 1.13;
        vec3 outer = ${grad([[0, '#c9d0d8'], [0.18, '#5d656f'], [0.38, '#b8c0c9'], [0.56, '#2e333a'], [0.76, '#8b949e'], [1, '#454c56']], 'to')} * u_metal;
        // 8 notches, every 45 degrees: the distance to the nearer axis or diagonal
        vec2 a = abs(d);
        float n = min(min(a.x, a.y), abs(a.x - a.y) * 0.70711);
        outer = mix(outer, ${rgb('#1c2128')}, cov(n - 6.0));
        outer = mix(outer, vec3(1.0), 0.28 * cov(n - 0.75));
        vec3 inner = ${grad([[0, '#30363e'], [0.3, '#a2abb5'], [0.52, '#1e2228'], [0.78, '#c4ccd6'], [1, '#323840']], 'ti')} * u_metal;
        col = mix(outer, ${rgb('#11151b')}, cov(r - 313.0));
        col = mix(col, inner, cov(r - 302.0));
        col = mix(col, ${rgb('#06080b')}, cov(r - 294.0));
    }
    if (r < 291.0) {
        float t = r / 290.0;
        vec3 dial = ${grad([[0.63, '#e3e9ef'], [0.72, '#f5f8fc'], [0.93, '#eef3f8'], [1, '#cfd6df']], 't')};
        if (u_black > 0.5) dial = ${grad([[0.63, '#05070a'], [0.80, '#10151c'], [0.95, '#161c25'], [1, '#0a0d12']], 't')};
        if (u_glow.x > 0.0) dial = mix(dial, ${grad([[0.65, '#22ff66'], [0.82, '#22e85c'], [1, '#0ec245']], 't')}, u_glow.x * ${ramp([[0.65, 0.18], [0.82, 0.72], [1, 0.96]], 't')});
        if (u_glow.y > 0.0) dial = mix(dial, ${grad([[0.84, '#ff1a1a'], [1, '#d40000']], 't')}, u_glow.y * ${ramp([[0.65, 0.18], [0.84, 0.72], [1, 0.92]], 't')});
        // the red wedge: right of the redline and left of the line past 8,000; before it the yellow line, along the dial's edge
        vec2 e1 = u_zone.zw, e2 = ${dirOf(W.to)}, e3 = ${dirOf(R.degOf(R.CUT))};
        float s1 = e1.x * d.y - e1.y * d.x, s2 = d.x * e2.y - d.y * e2.x;
        float wedge = cov(-min(s1, s2));
        dial = mix(dial, ${rgb('#ffc21a')}, cov(max(max(s1, u_zone.y * d.x - u_zone.x * d.y), max(r - 288.5, 278.5 - r))));
        if (wedge > 0.0) {
        float g = length((p - u_wedge.xy) / u_wedge.zw);
        vec3 red = ${grad([[0.65, '#cc1010'], [0.82, '#f01818'], [1, '#9e0808']], 'g')};
        dial = mix(dial, mix(red, ${rgb('#ff2a2a')}, u_glow.w), wedge);
        }
        float art = texture2D(u_sheet, (p - vec2(${f(R.SHEET.x)}, ${f(R.SHEET.y)})) / ${f(R.SHEET.w)}).r;
        float hot = step(-3.0, s1) * step(0.0, s2);
        vec3 pen = mix(${rgb('#181e26')}, ${rgb('#e8eef5')}, u_black);
        vec3 ink = r > 256.0 ? mix(pen, ${rgb('#6e0808')}, hot) : mix(mix(${rgb('#171c24')}, ${rgb('#f1f5fa')}, u_black), vec3(1.0), step(0.5, wedge));
        dial = mix(dial, ink, art);
        dial = mix(dial, vec3(1.0), cov(abs(e3.x * d.y - e3.y * d.x) - 2.25) * step(0.0, dot(d, e3)) * u_cut);
        // the recessed well
        if (r < 197.5) {
        float w = r / 196.0;
        vec3 wc = ${grad([[0.88, '#010203'], [0.95, '#0a121c'], [0.985, '#384f64'], [1, '#c8dff4']], 'w')};
        dial = mix(dial, wc, cov(r - 196.0) * ${ramp([[0.95, 1], [0.985, 0.45], [1, 0.72]], 'w')});
        dial = mix(dial, ${rgb('#dceeff')}, 0.22 * cov(abs(r - 196.0) - 0.7));
        }
        col = mix(col, dial, cov(r - 290.0));
    }
    acc = over(acc, col, cov(r - 339.0));
    if (r > 176.0 && r < 302.0 && dot(u_needle, u_needle) > 0.5) {
        float along = dot(d, u_needle), side = dot(d, vec2(-u_needle.y, u_needle.x));
        float half_ = along > 196.0 ? 7.0 * (292.0 - along) / 96.0 : 0.7 * (along - 186.0);
        float n = max(max((abs(side) - half_) * (along > 196.0 ? 1.0 : 0.82), along - 292.0), 186.0 - along);
        acc = over(acc, u_body, 0.55 * exp(-max(n, 0.0) * max(n, 0.0) / 34.0));
        float x = side / 14.0 + 0.5;
        acc = over(acc, x < 0.45 ? mix(u_dark, u_body, seg(0.0, 2.22222, x)) : x < 0.72 ? mix(u_body, u_light, seg(0.45, 3.7037, x)) : mix(u_light, mix(u_dark, u_body, 0.24), seg(0.72, 3.57143, x)), cov(n));
        acc = over(acc, mix(u_light, vec3(1.0), 0.53), 0.85 * cov(max(abs(side) - 0.9, abs(along - 239.0) - 47.0)) * cov(n));
    }
    // never over BMW's gear letter
    vec2 q = p + vec2(u_dx, 0.0) - u_gearWin.xy;
    if (q.x > -1.0 && q.x < u_gearWin.z + 1.0 && q.y > 0.0) acc *= 0.0;
    ${OUT}
}
`;
}

/** The speed and the gear (distance-field glyph cells), the rule between them, and the badge's plate. */
function well() {
    const B = R.BADGE;
    return HEAD + `
uniform vec4 u_dst[4];
uniform vec4 u_src[4];
uniform vec2 u_aa;
uniform vec4 u_badge;    // its colour, half its width (0: none)
uniform sampler2D u_atlas;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec4 acc = vec4(0.0);
    acc = over(acc, vec3(1.0), 0.65 * cov(max(abs(p.y - 334.0) - 0.75, abs(p.x - 960.0) - 102.0)));
    if (u_badge.w > 0.0) {
        vec2 a = abs(p - vec2(960.0, ${f(B.y)})) - vec2(u_badge.w, ${f(B.h / 2)}) + 3.0;
        acc = over(acc, u_badge.rgb, cov(length(max(a, vec2(0.0))) + min(max(a.x, a.y), 0.0) - 3.0));
    }
    // the glyphs' cells overlap (each has room for its distance field), so every cell counts: the nearest outline wins
    float speed = 0.0, gear = 0.0;
    ${[0, 1, 2, 3].map((i) => `{ vec2 c = p - u_dst[${i}].xy; if (c.x >= 0.0 && c.y >= 0.0 && c.x < u_dst[${i}].z && c.y < u_dst[${i}].w) ${i < 3 ? 'speed' : 'gear'} = max(${i < 3 ? 'speed' : 'gear'}, texture2D(u_atlas, u_src[${i}].xy + c / u_dst[${i}].zw * u_src[${i}].zw).r); }`).join('\n    ')}
    // the speed a little lighter than the face, the gear a little heavier, as the design's 500 and 700 weights
    acc = over(acc, ${rgb('#f4f7fb')}, smoothstep(0.515 - u_aa.x, 0.515 + u_aa.x, speed));
    acc = over(acc, vec3(1.0), smoothstep(0.478 - u_aa.y, 0.478 + u_aa.y, gear));
    ${OUT}
}
`;
}

/** One wing's two arcs, folded onto the left wing for the maths; its labels and icons from u_sheet. */
function wing() {
    const A = R.ARC, I = R.ICONS;
    const pick = (l, r) => 'mix(vec4(' + l.map(f).join(', ') + '), vec4(' + r.map(f).join(', ') + '), step(0.0, u_side))';
    const P = R.POWER;
    return HEAD + `
uniform float u_side;
uniform float u_fade;
uniform vec4 u_val;      // the upper and lower arc's value (0..1, -1 none, -2 no arc), and their state (0, 1 amber, 2 red)
uniform vec2 u_red;      // where the upper and the lower arc's red zone starts; over 1: none
uniform vec2 u_icon;     // where the lower gauge's icon stands, from y to y
uniform vec2 u_power;    // the hybrid's power: -1 (full regeneration) .. 1, and 1 when the car sends it
uniform sampler2D u_sheet;
float inBox(vec2 p, vec4 b) { return step(b.x, p.x) * step(p.x, b.z) * step(b.y, p.y) * step(p.y, b.w); }
vec3 tint(vec3 c, float state) { return state > 1.5 ? ${rgb('#ff3b3b')} : (state > 0.5 ? ${rgb('#f59e0b')} : c); }
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec2 d = vec2(960.0 - (u_side > 0.0 ? 1920.0 - p.x : p.x), 360.0 - p.y);
    float r = length(d);
    vec4 acc = vec4(0.0);
    if (abs(r - ${f(A.r)}) < 12.0) {
        float upper = step(0.0, d.y);
        // px along the arc from its low end
        float s = (atan(d.y, d.x) - mix(${f(-A.hi)}, ${f(A.lo)}, upper)) * ${f(A.r)};
        float v = mix(u_val.y, u_val.x, upper), ends = cov(max(-s, s - ${f(A.len)})) * step(-1.5, v), red = mix(u_red.y, u_red.x, upper), state = mix(u_val.w, u_val.z, upper);
        acc = over(acc, ${rgb('#1e252e')}, cov(abs(r - ${f(A.r)}) - 8.0) * ends);
        acc = over(acc, ${rgb('#e61c1c')}, cov(max(abs(r - ${f(A.r + 3.5)}) - 2.5, red * ${f(A.len)} - s)) * ends);
        float t = clamp(s / max(v * ${f(A.len)}, 1.0), 0.0, 1.0);
        vec3 fill = ${grad([[0, '#88a4bd'], [0.55, '#dce7f2'], [1, '#f2f7fc']], 't')};
        if (state > 1.5) fill = ${grad([[0, '#b91c1c'], [1, '#ff2e2e']], 't')};
        else if (state > 0.5) fill = ${grad([[0, '#b45309'], [1, '#f59e0b']], 't')};
        acc = over(acc, fill, step(0.0, v) * cov(max(abs(r - ${f(A.r)}) - 7.0, s - v * ${f(A.len)})) * ends);
        acc = over(acc, vec3(1.0), 0.35 * cov(abs(r - ${f(A.r + 9)}) - 0.6) * ends);
    }
    float art = texture2D(u_sheet, v_uv).r;
    if (art > 0.0) {
    vec3 ink = ${rgb('#aeb8c4')};
    if (inBox(p, ${pick(I.L[0], I.R[0])}) > 0.5) ink = tint(${rgb('#b8c3cf')}, u_val.z);
    vec4 low = ${pick(I.L[1], I.R[1])};
    if (inBox(p, vec4(low.x, u_icon.x, low.z, u_icon.y)) > 0.5) ink = tint(${rgb('#b8c3cf')}, u_val.w);
    acc = over(acc, ink, art);
    }
    // power (right, white) and regeneration (left, green) about a centre mark
    if (u_side > 0.0 && u_power.y > 0.5 && abs(p.y - ${f(P.y)}) < 8.0) {
        float x = p.x - ${f(P.x)};
        acc = over(acc, ${rgb('#1e252e')}, cov(max(abs(x) - ${f(P.half)}, abs(p.y - ${f(P.y)}) - 3.0)));
        float e = u_power.x * ${f(P.half)};
        acc = over(acc, u_power.x < 0.0 ? ${rgb('#22e85c')} : ${rgb('#dce7f2')}, cov(max(max(min(e, 0.0) - x, x - max(e, 0.0)), abs(p.y - ${f(P.y)}) - 3.0)));
        acc = over(acc, vec3(1.0), 0.7 * cov(max(abs(x) - 0.75, abs(p.y - ${f(P.y)}) - 6.0)));
    }
    acc *= u_fade;
    ${OUT}
}
`;
}

/** Parked calibration: a grid, the hood line, BMW's bottom row and the windows onto BMW's own drawing. */
function testPattern() {
    const H = C.CAR.hood;
    // the hood line as straight pieces between the measured points
    let hood = '';
    for (let i = 1; i < H.length; i++) {
        const a = H[i - 1], b = H[i];
        hood += `    if (p.x >= ${f(a[0])} && p.x < ${f(b[0])}) hy = mix(${f(a[1])}, ${f(b[1])}, (p.x - ${f(a[0])}) / ${f(b[0] - a[0])});\n`;
    }
    const bl = C.CAR.belt;
    return HEAD + `
uniform vec4 u_gearWin;
uniform vec4 u_holdWin;
uniform vec4 u_parkWin;
/* inside a window (x, y, w, h; w 0: none), a tint; on its edge, 2 px solid */
float box(vec2 p, vec4 r) {
    if (r.z <= 0.0) return 0.0;
    vec2 a = step(r.xy, p) * step(p, r.xy + r.zw);
    vec2 e = min(abs(p - r.xy), abs(p - r.xy - r.zw));
    return a.x * a.y * (min(e.x, e.y) < 2.0 ? 1.0 : 0.45);
}
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec3 col = vec3(0.02);
    vec2 g = mod(p, 40.0);
    float grid = (1.0 - step(1.0, g.x)) + (1.0 - step(1.0, g.y));
    vec2 g2 = mod(p, 200.0);
    float major = (1.0 - step(2.0, g2.x)) + (1.0 - step(2.0, g2.y));
    col = mix(col, vec3(0.22), clamp(grid, 0.0, 1.0));
    col = mix(col, vec3(0.6), clamp(major, 0.0, 1.0));
    float edge = step(p.x, 2.0) + step(1918.0, p.x) + step(p.y, 2.0) + step(718.0, p.y);
    col = mix(col, vec3(1.0), clamp(edge, 0.0, 1.0));
    float hy = 0.0;
${hood}    col = mix(col, vec3(1.0, 0.62, 0.1), 1.0 - smoothstep(1.0, 2.5, abs(p.y - hy)));
    if (p.y < hy) col *= 0.45;
    float strip = 1.0 - smoothstep(1.0, 2.0, abs(p.y - ${f(C.CAR.stripY)}));
    col = mix(col, vec3(1.0, 0.2, 0.2), strip);
    col = mix(col, vec3(1.0, 0.2, 0.2), box(p, u_gearWin) * 0.6);
    vec2 bm = step(vec2(${f(bl[0])}, ${f(bl[1])}), p) * step(p, vec2(${f(bl[2])}, ${f(bl[3])}));
    col = mix(col, vec3(1.0, 0.2, 0.2), bm.x * bm.y * 0.5);
    col = mix(col, vec3(0.2, 0.85, 1.0), box(p, u_holdWin));
    col = mix(col, vec3(0.2, 0.85, 1.0), box(p, u_parkWin));
    float cross = (1.0 - step(1.5, abs(p.x - 960.0))) + (1.0 - step(1.5, abs(p.y - 360.0)));
    col = mix(col, vec3(0.3, 1.0, 0.4), clamp(cross, 0.0, 1.0));
    gl_FragColor = vec4(col * u_bright, u_alive);
}
`;
}

module.exports = { background, ring, well, wing, testPattern, HEAD, OUT, f, rgb };
