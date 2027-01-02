'use strict';
/**
 * mt_slant_shaders.js - the iD8 Sport design's fragment shaders (GLSL ES 1.00). Node 8. Inside what KOMBIs were seen to take (docs/RESEARCH.md): one texture read a pixel, no
 * loops, alpha times u_alive (the watchdog). Glass, lettering and signs are in R8 sheets (mt_slant.js, mt_slant_art.js); only what moves is worked out here.
 */
const G = require('./mt_slant_geom');
const Art = require('./mt_slant_art');
const { HEAD, OUT, f, rgb } = require('./mt_ring_shaders');
const { shape } = require('./mt_mwing_shaders');

const ROUND = 'float rmax(float a, float b, float r) { return min(-r, max(a, b)) + length(max(vec2(a, b) + r, vec2(0.0))); }\n';
const v3 = (c) => 'vec3(' + c.map((v) => f(v / 255)).join(', ') + ')', lean = f(G.LEAN), cos = f(1 / Math.sqrt(1 + G.LEAN * G.LEAN));
/** Plain ground; and with windows onto BMW's gear letter, AUTO H and the (P), and BMW's own strip with the row switched off. */
const flat = () => HEAD + `
uniform vec3 u_base;
void main() { gl_FragColor = vec4((u_base + ${v3(Art.BLACK)}) * u_bright, u_alive); }
`;
const ground = () => HEAD + `
uniform vec3 u_base;
uniform vec4 u_gearWin;
uniform vec4 u_holdWin;
uniform vec4 u_parkWin;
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
    float a = p.x > 1180.0 ? win(p, u_gearWin, 0.01) * win(p, u_holdWin, 3.0) * win(p, u_parkWin, 3.0) : 1.0;
    if (p.y > 666.0) a *= 1.0 - (p.x < 632.0 || p.x > 1460.0 ? u_strip.x : u_strip.y);
    if (u_note > 0.5 && p.y > 620.0 && p.y < 680.0) a *= win(p, NOTE_, 2.0);      // BMW's message
    gl_FragColor = vec4((u_base + ${v3(Art.BLACK)}) * u_bright, a * u_alive);
}
`;
/** The wing, as it was worked out: one read, and the row of colours that it is a place on. With the phone's map its left pane is open, in its own shape, a thin bright edge round it. */
const wing = () => HEAD + ROUND + `
uniform vec3 u_base;
uniform float u_map;
uniform sampler2D u_sheet;
void main() {
    float v = texture2D(u_sheet, v_uv).r, a = 1.0;
    vec3 c = ${Art.AT.slice(1).reduce((s, v, i) => `mix(${s}, ${v3(Art.ROW[i + 1])}, seg(${f(Art.AT[i])}, ${f(1 / (v - Art.AT[i]))}, v))`, v3(Art.ROW[0]))};
    if (u_map > 0.5 && v_uv.x * u_rect.z < ${f(G.PANES[0][1][0] - G.WING.x + 2)}) {
        vec2 p = u_rect.xy + v_uv * u_rect.zw; float d = ${shape(G.PANES[0])};
        a = clamp(d + 2.5, 0.0, 1.0); if (d < 0.5) c = mix(c, ${rgb('#4a86f5')}, 0.75);
        // the map goes into the dark a little along its edge
        a = max(a, 0.55 * clamp(1.0 + d / 34.0, 0.0, 1.0) * step(d, 0.0)); if (d < -2.5) c = ${v3(Art.BLACK)};
    }
    gl_FragColor = vec4((c + u_base * clamp(1.0 - v * 8.0, 0.0, 1.0)) * u_bright, a * u_alive);
}
`;
/** The four bars: a dark tray, filled segment by segment, a thin line under it whose ends say where it is cold or hot. Figures and signs are in the sheet. */
function rows() {
    const R = G.ROWS, w = R.x1 - R.x0, Y = R.y, mid = (i) => f((Y[i] + R.bar + Y[i + 1] + R.bar) / 2 + 2);
    return HEAD + `
uniform vec4 u_a;        // how far each is filled; below 0: not known
uniform vec4 u_hot;      // 0 as it should be, 1 amber, 2 red, 3 green (the battery is being charged)
uniform vec4 u_ends;     // each row's line: 0 plain, 1 red at its end, 2 blue at its start too
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw; vec4 pick = p.y < ${mid(1)} ? (p.y < ${mid(0)} ? vec4(1.0, 0.0, 0.0, 0.0) : vec4(0.0, 1.0, 0.0, 0.0)) : (p.y < ${mid(2)} ? vec4(0.0, 0.0, 1.0, 0.0) : vec4(0.0, 0.0, 0.0, 1.0));
    float y = p.y - dot(pick, vec4(${Y.map((v) => f(v + R.bar + R.h1 / 2)).join(', ')})), at = dot(pick, u_a), hot = dot(pick, u_hot), ends = dot(pick, u_ends), x = p.x + y * ${lean} - ${f(R.x0)}, to = at * ${f(w)}, n = mod(x, ${f(w / 4)});
    vec4 acc = vec4(0.0); vec3 white = ${rgb('#f6f8fe')}, tone = hot > 2.5 ? ${rgb('#4fe08f')} : hot > 1.5 ? ${rgb('#ff3b30')} : hot > 0.5 ? ${rgb('#fbb024')} : white;
    float in_ = max(-x, x - ${f(w)}) * ${cos};
    acc = over(acc, ${rgb('#04081a')}, 0.90 * cov(max(in_ - 2.5, abs(y) - ${f(R.h1 / 2 + 1.5)})));
    acc = over(acc, mix(tone, tone * 0.90, clamp(-y * 0.2, 0.0, 1.0)), step(0.0, at) * cov(max(max(in_, x - to), max(abs(y + 1.8) - 5.0, 1.6 - min(n, ${f(w / 4)} - n)))));
    acc = over(acc, vec3(1.0), step(0.0, at) * cov(max(abs(x - to) * ${cos} - 2.6, abs(y + 2.4) - 6.4)));
    vec3 line_ = ends > 0.5 && x > ${f(w * 0.84)} ? ${rgb('#ff2f45')} : ends > 1.5 && x < ${f(w * 0.17)} ? ${rgb('#4aa6ff')} : white;
    acc = over(acc, line_, cov(max(in_, abs(y - 5.6) - 1.3)));
    acc = over(acc, white, 0.55 * cov(max(abs(y + 1.0) - 0.8, max(${f(w + 4)} - x, x - ${f(w + 48)}))));
    acc = over(acc, white, texture2D(u_sheet, v_uv).r);
    ${OUT}
}
`;
}
/** The revs: a leaning bar, filled to a level line under its needle. Figures are in the sheet; the one the needle is at is white. */
function tach() {
    const T = G.TACH, B = T.broad, step_ = (T.zero - T.full) / 8;
    return HEAD + `
uniform vec2 u_val;      // the height it is filled up to; 1: there is a value
uniform vec3 u_zone;     // heights: the yellow begins, the red begins, the fuel is cut (-1: no such mark)
uniform float u_hot;     // 1: in the red
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw; float x = p.x - ${f(T.x0)} + (p.y - ${f(T.y0)}) * ${lean}, v = mix(2000.0, u_val.x, u_val.y);
    vec4 acc = vec4(0.0); vec3 red = mix(${rgb('#fd2a38')}, ${rgb('#ff5340')}, u_hot), pale = ${rgb('#f07a84')};
    if (x > ${f(B + 6)}) {
        float mark = ${f(T.zero)} - floor((${f(T.zero)} - p.y) / ${f(step_)} + 0.5) * ${f(step_)};
        acc = over(acc, mix(pale, vec3(1.0), step(abs(mark - v), ${f(step_ * 0.5)})), texture2D(u_sheet, v_uv).r); ${OUT} return;
    }
    float ends = max(${f(T.top)} - p.y, p.y - ${f(T.bot)}), side = max(-x, x - ${f(B)}) * ${cos};
    // its foot: round at the right, and at the left it runs out into the line along the foot
    vec2 q = vec2((x - ${f(B)}) * ${cos}, p.y - ${f(T.bot)}) + 22.0; float round_ = min(-22.0, max(q.x - 22.0, q.y - 22.0)) + length(max(q, vec2(0.0))) - 0.0;
    float all_ = max(max((-x - max(p.y - ${f(T.bot - 16)}, 0.0) * 1.1) * ${cos}, ends), round_);
    // the line along its top
    acc = over(acc, red, cov(max(abs(p.y - ${f(T.top + 1.5)}) - 1.6, max(1353.0 - p.x, x - ${f(B)}))));
    if (p.y < v) {
        float up = max(ends, p.y - v + 8.0);
        acc = over(acc, mix(${rgb('#9c1122')}, ${rgb('#bb122b')}, clamp((p.y - 130.0) / 240.0, 0.0, 1.0)), cov(max(max(7.0 - x, x - 111.0) * ${cos}, max(up, ${f(T.top + 5)} - p.y))));
        acc = over(acc, pale, cov(max((abs(x - 2.0) - 1.6) * ${cos}, max(up, ${f(T.top + 3)} - p.y))));
        acc = over(acc, mix(${rgb('#ff4a52')}, red, clamp((p.y - 120.0) / 200.0, 0.0, 1.0)), cov(max((abs(x - ${f(B - 8)}) - 8.0) * ${cos}, up)));
        // a tick at each thousand; yellow before the red, a white mark where the fuel is cut
        float near = ${f(T.zero)} - floor((${f(T.zero)} - p.y) / ${f(step_)} + 0.5) * ${f(step_)};
        acc = over(acc, red, cov(max(max(abs(p.y - near) - 1.4, max(114.0 - x, x - 141.0)), up)));
        float strip = max((abs(x - 129.0) - 2.2) * ${cos}, max(up, ${f(T.full)} - p.y));
        acc = over(acc, ${rgb('#ffd21f')}, step(0.0, u_zone.x) * cov(max(strip, max(p.y - u_zone.x, u_zone.y + 3.0 - p.y))));
        acc = over(acc, ${rgb('#f59a1f')}, step(0.0, u_zone.y) * cov(max(strip, p.y - u_zone.y)));
        acc = over(acc, vec3(1.0), 0.9 * step(0.0, u_zone.z) * cov(max(max(abs(p.y - u_zone.z) - 1.2, max(118.0 - x, x - 140.0)), up)));
    }
    if (u_val.y > 0.5) {
        acc = over(acc, mix(vec3(1.0), red, clamp((p.y - v - 6.0) / 3.0, 0.72, 1.0)), cov(max(all_, v + 7.0 - p.y)));
        acc = over(acc, ${rgb('#ffffff')}, cov(max(max(-x - 2.0, x - ${f(B + 1)}) * ${cos}, abs(p.y - v) - 3.2)));
    }
    ${OUT}
}
`;
}
/** Oil and fuel: a narrow bar in four parts, a thin line beside it. */
function sub() {
    const S = G.SUB, h = S.foot - S.top, c = f(1 / Math.sqrt(1 + S.lean * S.lean));
    return HEAD + `
uniform float u_side;    // 0 oil, 1 fuel
uniform float u_val;     // 0..1; below 0: no value
uniform vec3 u_tone;     // the bar's colour, and its sign's
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float up = ${f(S.foot)} - p.y, u = up / ${f(h)}, x = p.x - mix(${f(S.x[0])}, ${f(S.x[1])}, u_side) - up * ${f(S.lean)}, ends = max(-up, up - ${f(h)});
    float gap = abs(fract(u * 4.0 + 0.5) - 0.5) * ${f(h / 4)}, bar = cov(max((abs(x) - ${f(S.half)}) * ${c}, ends)) * (u > 0.1 && u < 0.9 ? clamp(gap - 0.8, 0.0, 1.0) : 1.0);
    vec4 acc = vec4(0.0);
    acc = over(acc, mix(${rgb('#4b4c5c')}, ${rgb('#77788a')}, clamp(u, 0.0, 1.0)), bar);
    acc = over(acc, u_tone * mix(0.90, 1.0, clamp(u * 3.0, 0.0, 1.0)), bar * step(0.0, u_val) * cov((u - u_val) * ${f(h)}));
    vec3 line_ = mix(u > 0.88 ? ${rgb('#ff4a52')} : u < 0.12 ? ${rgb('#4aa6ff')} : ${rgb('#f2f4fa')}, ${rgb('#f2f4fa')}, u_side);
    acc = over(acc, line_, cov(max((abs(x - ${f(S.line)}) - 2.4) * ${c}, ends)));
    vec2 icon = mix(vec2(${f(S.icon[0][0])}, ${f(S.icon[0][1])}), vec2(${f(S.icon[1][0])}, ${f(S.icon[1][1])}), u_side);
    acc = over(acc, length(p - icon) < 25.0 ? u_tone : ${rgb('#f8fafc')}, texture2D(u_sheet, v_uv).r);
    ${OUT}
}
`;
}
/** The lines along the foot: a blue one that comes round the wing's corner, the red one the revs run out into; the light under both. And the short one over the wing. */
const rail = () => HEAD + `
float segd(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, q = p - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0.0, 1.0)); }
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw; vec3 blue = ${rgb('#58b0f4')}, red = ${rgb('#fd3040')}; vec4 acc = vec4(0.0);
    acc = over(acc, blue, cov(min(segd(p, vec2(777.0, 600.0), vec2(788.0, 619.0)), min(segd(p, vec2(788.0, 619.0), vec2(797.0, 627.0)), segd(p, vec2(797.0, 627.0), vec2(810.0, 630.0)))) - 1.9));
    acc = over(acc, blue, cov(max(abs(p.y - 630.0) - 2.6, max(808.0 - p.x, p.x - 885.0 - (p.y - 630.0) * 0.6))));
    acc = over(acc, red, cov(max(abs(p.y - 630.5) - 2.8, max(957.0 - p.x + (p.y - 630.0) * 0.6, p.x - 1165.0))));
    float y = p.y - 636.0, s = y * ${lean};
    acc = over(acc, mix(blue, ${rgb('#2c6cf0')}, 0.5), 0.9 * step(0.0, y) * clamp(1.0 - y / 12.0, 0.0, 1.0) * clamp((900.0 - p.x) / 70.0, 0.0, 1.0) * cov(791.0 - s - p.x));
    acc = over(acc, red, 0.9 * step(0.0, y) * clamp(1.0 - y / 12.0, 0.0, 1.0) * clamp((p.x - 1150.0) / 90.0, 0.0, 1.0) * cov(p.x - 1300.0 - s));
    ${OUT}
}
`;
const tip = () => HEAD + `
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw; float x = p.x - 725.0 + (p.y - 114.5) * ${lean};
    vec4 acc = vec4(${rgb('#58b0f4')}, 1.0) * max(cov(max(abs(p.y - 114.5) - 2.0, max(-x, p.x - 777.0))), cov(max((abs(x - 2.0) - 2.0) * ${cos}, max(113.0 - p.y, p.y - 142.0))));
    ${OUT}
}
`;
module.exports = { flat, ground, wing, rows, tach, sub, rail, tip };
