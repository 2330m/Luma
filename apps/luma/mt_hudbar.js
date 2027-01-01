'use strict';
/**
 * mt_hudbar.js - the head-up display's sixth style, iD8 Road (ids and files say `bar`; not the cluster's iD8 Road View), after its owner's drawing (1 January 2027): a blue line over a strip with slanted cuts. Pure, Node 8.
 *
 * The strip's first cell is where BMW shows its own speed limit sign and speed (measured in mt_hud.js), and they stay BMW's: nothing of them is drawn here. The second has the gear, large.
 * Over the line a window stays free, for the next turn, two values, or the phone's map.
 *
 * It is not known whether BMW draws over Luma there or under it. So the strip is a light blue laid on thinly and not a dark blue: alone it gives the drawing's navy, and
 * over white figures it takes a quarter of their light at most. In px of the display at place (0, 0); `place` only moves it: its size is given by BMW's figures.
 */
const { HEAD, f } = require('./mt_ring_shaders');
const BAR = { x: 118, w: 604, line: [300, 304], y: [314, 395], cuts: [[390, 360], [668, 638]], gap: 4.5 }, THIN = 0.235;
/** The window over the line, and which part of the phone's map (1088 x 480) is put there, in the same proportions. */
const WINDOW = { x: 118, y: 100, w: 604, h: 196 }, MAP_PART = { x: 0, y: 64, w: 1088, h: 353 };
/** The gear: the number ends where the letter begins. The two places in the window. */
const GEAR = { cap: 50, base: 380, letter: 504, number: 494 }, SIDE = { x: [150, 436], w: 250, big: [242, 34], low: [280, 21], arrow: 58 };
const HUES = { line: '#ffffff', rail: '#2a72c4', band: '#66aaff', marks: '#d8e8f8' };
const rect = (p, x, y, w, h) => ({ x: p.x + x - BAR.x, y: p.y + y - BAR.line[0], w, h });
const SHADERS = {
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
module.exports = { BAR, WINDOW, MAP_PART, GEAR, SIDE, HUES, THIN, SHADERS, rect, mapSlot };
