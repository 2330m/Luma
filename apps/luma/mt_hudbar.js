'use strict';
/**
 * mt_hudbar.js - the head-up display's sixth style, iD8 Road (ids and files say `bar`; not the cluster's iD8 Road View), after its owner's drawing (1 January 2027): a blue line over a strip with slanted cuts. Pure, Node 8.
 *
 * The strip's first cell is where BMW shows its own speed limit sign and speed (measured in mt_hud.js), and they stay BMW's: nothing of them is drawn here. The second has the gear, large.
 * Over the line a window stays free, for the next turn, two values, or the phone's map.
 *
 * The seventh, iD8 Sport (`sport`), has the same strip with the line on its edge, and over it, after a second drawing: eight slanted blocks that light up towards the redline, the revs as a red
 * bar with a white edge, 0 to 8 under it (drawn beforehand, in one picture), and above all that one line of words for the two places of the driver's choice.
 *
 * It is not known whether BMW draws over Luma there or under it. So the strip is a light blue laid on thinly and not a dark blue: alone it gives the drawing's navy, and
 * over white figures it takes a quarter of their light at most. In px of the display at place (0, 0); `place` only moves it: its size is given by BMW's figures.
 */
const F = require('./mt_fonts');
const { Sheet } = require('./mt_raster');
const { HEAD, f } = require('./mt_ring_shaders');
const BAR = { x: 118, w: 604, line: [300, 304], y: [314, 395], cuts: [[390, 360], [668, 638]], gap: 4.5 }, THIN = 0.235;
/** The window over the line, and which part of the phone's map (1088 x 480) is put there, in the same proportions. */
const WINDOW = { x: 118, y: 100, w: 604, h: 196 }, MAP_PART = { x: 0, y: 64, w: 1088, h: 353 };
/** The gear: the number ends where the letter begins. The two places in the window. */
const GEAR = { cap: 50, base: 380, letter: 504, number: 494 }, SIDE = { x: [150, 436], w: 250, big: [242, 34], low: [280, 21], arrow: 58 };
const HUES = { line: '#ffffff', rail: '#2a72c4', band: '#66aaff', marks: '#d8e8f8' }, SPORT_HUES = { line: '#ffffff', rail: '#2fb4ec', band: '#66aaff', marks: '#ffffff' };
const rect = (p, x, y, w, h) => ({ x: p.x + x - BAR.x, y: p.y + y - BAR.line[0], w, h });
/** iD8 Sport, in the same px. Everything leans by `lean` px a px up. blocks: the first one's foot, the step, its width, top and foot, the dash under it; revs: the foot of 0 and 8, top and foot, the thin line beyond the revs. */
const SPORT = { top: 158, lean: 0.56, blocks: { x: 191, step: 57.4, w: 51, y: [160, 204], dash: [207.5, 211.5] }, revs: { x: [181, 639], y: [255, 281], low: 5.5 }, words: { y: 287, h: 20, base: 304, cap: 14, off: 8 }, side: { x: [150, 436], w: 250, big: [126, 24], low: [148, 15], arrow: 40 }, line: [314, 318.5], gear: { cap: 50, base: 380, letter: 493, number: 483 } };
/** The cuts through the strip, as iD8 Road has them: how far a place is from the nearer one. */
const CUT = `abs(p.x - mix(${BAR.cuts[0].map(f).join(', ')}, t)), abs(p.x - mix(${BAR.cuts[1].map(f).join(', ')}, t))`;
const SHADERS = {
    sport: () => { const S = SPORT, B = S.blocks, V = S.revs, N = S.words, per = (V.x[1] - V.x[0]) / 8; return HEAD + `
uniform sampler2D u_pic; // the figures under the revs
uniform float u_revs;    // 0..1 of the scale; under 0: none
uniform vec2 u_zone;     // where it turns yellow, where red
uniform float u_lit;     // how many blocks are lit
uniform vec3 u_look;     // the revs, the blocks' outlines, the lit blocks: how strong
uniform vec3 u_line;     // the strip's edge
uniform vec3 u_band;     // the strip
float in_(float d) { return clamp(0.5 - d, 0.0, 1.0); }
void main() {
    vec2 p = vec2(${f(BAR.x)}, ${f(S.top)}) + v_uv * u_rect.zw; vec3 c = vec3(1.0); float a = 0.0;
    if (p.y < ${f((B.dash[1] + V.y[0]) / 2)}) {
        // a block: whole when it is lit, a fine outline until then, a dash under it; at the redline all of them are red
        float q = p.x - ${f(B.x)} + (p.y - ${f(B.y[1])}) * ${f(S.lean)}, i = clamp(floor((q + ${f((B.step - B.w) / 2)}) * ${f(1 / B.step)}), 0.0, 7.0), x = q - i * ${f(B.step)}, side = max(-x, x - ${f(B.w)}) * 0.873;
        float d = max(side, max(${f(B.y[0])} - p.y, p.y - ${f(B.y[1])})), on = step(i + 0.5, u_lit) * u_look.z, whole = in_(d), rim = whole - in_(d + 1.8);
        float dash = in_(max(side, max(${f(B.dash[0])} - p.y, p.y - ${f(B.dash[1])})));
        c = on > 0.5 && dash < 0.01 ? (u_lit > 7.5 ? vec3(1.0, 0.10, 0.06) : vec3(1.0, 0.843, 0.0)) : vec3(0.40); a = max(whole * on, max(rim, dash) * u_look.y);
    } else if (p.y < ${f(N.y)}) {
        float q = p.x + (p.y - ${f(V.y[1])}) * ${f(S.lean)}, v = (q - ${f(V.x[0])}) * ${f(1 / per)}, at = u_revs * 8.0, tall = max(${f(V.y[0])} - p.y, p.y - ${f(V.y[1])}), px = (v - max(at, 0.0)) * ${f(per * 0.873)};
        // the revs, brighter towards their edge
        float fill = in_(max(tall, max(-v * ${f(per * 0.873)}, px + 4.5))) * step(0.05, at);
        c = mix(vec3(0.56, 0.06, 0.07), vec3(1.0, 0.03, 0.04), clamp(v / max(at, 0.5), 0.0, 1.0)); a = fill;
        float edge = in_(max(tall, abs(px) - 2.6)) * step(0.0, at); c = mix(c, vec3(1.0), edge); a = max(a, edge);
        // what is left of the scale: a thin line with a mark at each thousand, red from the redline on
        float zone = step(u_zone.y * 8.0 - 0.02, v), low = in_(max(${f(V.y[1] - V.low)} - p.y, p.y - ${f(V.y[1])})), mark = in_(max(tall, (abs(v - floor(v + 0.5)) * ${f(per)} - 1.9) * 0.873)) * 0.72;
        float left = max(low, mark) * in_(max(4.5 - px, (v - 8.03) * ${f(per * 0.873)})) * step(-0.05, v); c = mix(c, mix(vec3(0.36), vec3(1.0, 0.03, 0.04), zone), step(a, left)); a = max(a, left) * u_look.x;
    } else if (p.y < ${f(S.line[0] - 1)}) {
        // the figures: the one the revs are next to is white
        float y = (p.y - ${f(N.y)}) * ${f(1 / N.h)}, n = floor((p.x - ${f(V.x[0] + N.off)}) * ${f(1 / (2 * per))} + 0.5), now = floor(u_revs * 4.0 + 0.5);
        a = y < 1.0 ? texture2D(u_pic, vec2(v_uv.x, y)).r * u_look.x : 0.0; c = vec3(u_revs >= 0.0 && abs(n - now) < 0.5 ? 1.0 : 0.46);
    } else {
        float t = (p.y - ${f(BAR.y[0])}) * ${f(1 / (BAR.y[1] - BAR.y[0]))}, cut = clamp(min(${CUT}) * 0.938 - ${f(BAR.gap - 0.5)}, 0.0, 1.0), e = clamp(${f(S.line[1] + 0.5)} - p.y, 0.0, 1.0);
        float glow = exp(-abs(p.x - ${f(BAR.cuts[0][0])}) * 0.008);
        c = mix(u_band, u_line, e); a = mix(${f(THIN)}, mix(0.34, 1.0, glow), e) * cut * clamp(p.y - ${f(S.line[0] - 0.5)}, 0.0, 1.0);
    }
    if (a < 0.004) discard;
    gl_FragColor = vec4(c, a * u_alive);
}`; },
    rev: () => HEAD + `
uniform float u_revs;    // 0..1 of the scale; under 0: none
uniform vec2 u_zone;     // where it turns yellow, where red
uniform float u_lit;     // 8: at the redline
uniform vec3 u_look;     // z 0: dark, it flashes
uniform vec3 u_line;     // the line
uniform vec3 u_band;     // the strip
void main() {
    vec2 p = vec2(${f(BAR.x)}, ${f(BAR.line[0])}) + v_uv * u_rect.zw; vec3 c = u_line; float a = 0.0;
    if (p.y < ${f((BAR.line[1] + BAR.y[0]) / 2)}) {
        a = clamp(${f((BAR.line[1] - BAR.line[0]) / 2 + 0.5)} - abs(p.y - ${f((BAR.line[0] + BAR.line[1]) / 2)}), 0.0, 1.0);
        if (u_revs >= u_zone.x) { c = u_lit > 7.5 ? vec3(1.0, 0.165, 0.102) : vec3(1.0, 0.706, 0.0); if (u_lit > 7.5) a *= mix(0.25, 1.0, u_look.z); }
    } else {
        float t = (p.y - ${f(BAR.y[0])}) * ${f(1 / (BAR.y[1] - BAR.y[0]))}, d = min(abs(p.x - mix(${BAR.cuts[0].map(f).join(', ')}, t)), abs(p.x - mix(${BAR.cuts[1].map(f).join(', ')}, t))) * 0.938;
        c = u_band; a = ${f(THIN)} * clamp(d - ${f(BAR.gap - 0.5)}, 0.0, 1.0) * clamp(p.y - ${f(BAR.y[0] - 0.5)}, 0.0, 1.0);
    }
    if (a < 0.004) discard;
    gl_FragColor = vec4(c, a * u_alive);
}`,
    // the map's edges go to black, which is clear glass; without a map nothing
    veil: () => HEAD + `
uniform float u_map;
void main() {
    vec2 q = min(v_uv, 1.0 - v_uv) * u_rect.zw; float a = u_map * (1.0 - smoothstep(0.0, 26.0, q.x) * smoothstep(0.0, 18.0, q.y));
    gl_FragColor = vec4(0.0, 0.0, 0.0, a * u_alive);
}` };
const mapSlot = (p) => Object.assign(rect(p, WINDOW.x, WINDOW.y, WINDOW.w, WINDOW.h), { src: MAP_PART });
/** 0 to 8 under iD8 Sport's revs, RGBA, as the renderer takes a picture. */
let words = null;
function figures() {
    if (words) return words; const N = SPORT.words, V = SPORT.revs, s = new Sheet(BAR.w, N.h, BAR.x, N.y), out = Buffer.alloc(BAR.w * N.h * 4);
    [0, 2, 4, 6, 8].forEach((n) => s.text(F.wide, String(n), V.x[0] + N.off + n * (V.x[1] - V.x[0]) / 8, N.base, N.cap, { align: 'center' }));
    for (let i = 0; i < s.data.length; i++) out[i * 4] = out[i * 4 + 3] = s.data[i]; words = out; return out;
}
module.exports = { SPORT, figures, BAR, WINDOW, MAP_PART, GEAR, SIDE, HUES, SPORT_HUES, THIN, SHADERS, rect, mapSlot };
