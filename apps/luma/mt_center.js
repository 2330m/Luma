'use strict';
/**
 * mt_center.js - what iD8 Focus and iD8 Drive have between their wings and no other design has: a G meter and a trip page as the owner's photos have them (January 2027), and
 * for a moment after the BC button the page's name on a bar at the foot. Everything is drawn here; no picture, no badge. Pure, Node 8.
 *
 *   METER, TRIP             their places; gsheet(), car(): what stands still of them (the brackets and the mesh; a car from behind)
 *   SHADERS                 { gforce, trip }; TAB: tab_(p, m, c) for a scene's shader, with u_tab 1 while the bar is there
 *   gforce(c), trip(c)      write their words and give their uniforms. c: { s, get, put, B1, U, miles }
 *   dotAt(pull, peaks)      where the dot is; TITLE: the pages' names; tripSeen(s): what trip() shows of the car
 */
const F = require('./mt_fonts');
const Ti = require('./mt_tint');
const Mw = require('./mt_mwing');
const MwG = require('./mt_mwing_geom');
const Ax = require('./mt_apex_state');
const { Sheet } = require('./mt_raster');
const { HEAD, OUT, f, rgb } = require('./mt_ring_shaders'), v2 = (x, y) => `vec2(${f(x)}, ${f(y)})`;

const DASH = require('./mt_shared').DASH, num = (v) => typeof v === 'number' && isFinite(v), r1 = (v) => Math.round(v * 10) / 10, r3 = (v) => Math.round(v * 1000) / 1000;
const METER = { x: 664, y: 146, w: 592, h: 396, cx: 960, cy: 338, r: 82, glow: 104, up: 204, side: 192, down: 496, note: 528 }, K = METER.r / MwG.METER.r, STEP = 37;
const TRIP = { x: 844, y: 330, w: 232, h: 200, title: 250, bar: [856, 1064, 346, 4.5], foot: 560, car: [960, 522], full: { mpg: 50, l: 15 } };
const TAB = { y0: 586, y1: 612, x: 722, name: 608 }, TITLE = { media: 'Media', map: 'Map', engine: 'Engine', sport: 'Sport', trip: 'Trip data', g: 'G meter', tires: 'Tires', setup: 'Setup', speed: 'Speed' };
const TAB_MS = 3000;

/** The G meter: four brackets and two lines that fade outward, a tick over and under, MAX G; inside of the glow's rim a mesh, weaker outward. */
function gsheet() {
    const M = METER, s = new Sheet(M.w, M.h, M.x, M.y), fade = (x0, x1, y, w) => { const n = 16; for (let i = 0; i < n; i++) s.line(x0 + (x1 - x0) * i / n, y, x0 + (x1 - x0) * (i + 1) / n, y, w, 0.08 + 0.84 * i / (n - 1)); };
    [-1, 1].forEach((d) => { const X = (v) => M.cx + d * v;
        fade(X(290), X(182), M.cy - 98, 2.6); s.line(X(182), M.cy - 98, X(158), M.cy - 118, 5, 1);
        fade(X(212), X(146), M.cy + 112, 2.6); s.line(X(146), M.cy + 112, X(128), M.cy + 128, 5, 1); fade(X(286), X(236), M.cy, 2); });
    s.line(M.cx, M.cy - 124, M.cx, M.cy - 116, 2, 0.7); s.line(M.cx, M.cy + 116, M.cx, M.cy + 124, 2, 0.7); s.text(F.narrowlight, 'MAX G', M.cx, M.note, 15, { align: 'center' });
    for (let y = -M.glow; y <= M.glow; y++) for (let x = -M.glow; x <= M.glow; x++) {
        const r = Math.sqrt(x * x + y * y), far = [x, x * 0.5 + y * 0.8660254, x * 0.5 - y * 0.8660254].map((q) => Math.abs(q / STEP - Math.round(q / STEP)) * STEP), c = Math.max(0, Math.min(1, 1.4 - Math.min.apply(null, far))) * Math.max(0, 1 - r / (M.glow - 6));
        if (r < M.glow - 6) s.data[(M.cy + y - M.y) * M.w + M.cx + x - M.x] = Math.round(255 * c);
    }
    return s;
}
/** A car from behind, in greys: nothing of any make. 0 is nothing, a little more is black. */
function car() {
    const T = TRIP, s = new Sheet(T.w, T.h, T.x, T.y), cx = T.car[0], y0 = T.car[1], at = (p) => p.map((q) => [cx + q[0], y0 + q[1]]), both = (p) => p.concat(p.slice().reverse().map((q) => [-q[0], q[1]]));
    const lay = (pts, tone) => { const m = new Sheet(T.w, T.h, T.x, T.y); m.fill(at(pts)); for (let i = 0; i < m.data.length; i++) { const a = m.data[i] / 255; if (a) { const v = typeof tone === 'function' ? tone(Math.floor(i / T.w) + T.y - y0, i % T.w + T.x - cx) : tone; s.data[i] = Math.round(s.data[i] * (1 - a) + 255 * a * v); } } };
    const pair = (pts, tone) => { lay(pts, tone); lay(pts.map((q) => [-q[0], q[1]]).reverse(), tone); };
    pair([[-80, -22], [-60, -22], [-60, 5], [-66, 8], [-76, 8], [-80, 4]], 0.11);                                                      // tires
    lay(both([[-34, -117], [-46, -113], [-54, -102], [-68, -72], [-70, -62]]), (y) => 0.90 - (y + 117) * 0.003);                        // roof and its posts
    lay(both([[-40, -106], [-46, -102], [-58, -75]]), (y) => 0.16 + Math.max(0, -y - 78) * 0.004);                                       // the window
    pair([[-88, -80], [-74, -80], [-71, -74], [-73, -69], [-86, -70]], 0.62);                                                           // mirrors
    lay(both([[-62, -73], [-76, -65], [-84, -50], [-86, -30], [-84, -10], [-76, -2]]), (y, x) => 0.95 - (y + 73) * 0.0052 - Math.abs(x) * 0.0014);      // body
    lay(both([[-58, -69], [-60, -66.6]]), 0.55); lay(both([[-50, -35], [-53, -33.2]]), 0.42);                                             // the lid's edges
    lay(both([[-22, -31], [-22, -18]]), 0.50);                                                                                          // the plate, empty
    pair([[-82, -57], [-50, -53], [-46, -48], [-50, -43], [-82, -41]], 0.34);                                                           // lamps: red in the shader
    lay(both([[-66, -12], [-70, -4], [-58, 1]]), 0.15); pair([[-56, -8], [-42, -8], [-44, -2], [-54, -2]], 0.55);                         // under it
    return s;
}

const pick = (k) => ['a', 'b', 'c', 'd'].map((n, i) => `dot(u_${n}, vec4(equal(vec4(${k}), vec4(${[0, 1, 2, 3].map((j) => f(i * 4 + j)).join(', ')}))))`).join(' + ');
const gforce = () => HEAD + Ti.GLSL + `
float segd(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, q = p - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0.0, 1.0)); }
uniform vec2 u_dot;      // from the middle, px; u_on 0: not known
uniform float u_on;
uniform vec4 u_a;        // the 16 distances, from the right on, clockwise
uniform vec4 u_b;
uniform vec4 u_c;
uniform vec4 u_d;
uniform sampler2D u_sheet;
float far(float k) { return ${pick('k')}; }
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw - ${v2(METER.cx, METER.cy)}; float t = texture2D(u_sheet, v_uv).r, r = length(p);
    if (r > 132.0) { if (t < 0.004) { gl_FragColor = vec4(0.0); return; } gl_FragColor = vec4(${rgb('#dfe3e9')} * u_bright, t * u_alive); return; }
    vec4 acc = vec4(0.0); float g = max(0.0, 1.0 - r * ${f(1 / 112)}), on = mix(0.45, 1.0, u_on);
    acc = over(acc, mix(u_mid, u_glow, g * g), on * (0.62 * g * g + 0.30 * g));
    acc = r < ${f(METER.glow - 5)} ? over(acc, mix(u_glow, vec3(1.0), 0.35), on * 0.75 * t) : over(acc, ${rgb('#dfe3e9')}, t);
    if (u_on > 0.5) {
        float s = r > 0.01 ? atan(p.y, p.x) / 0.39269908 : 0.0, k = floor(s), i = mod(k, 16.0), j = mod(k + 1.0, 16.0);
        vec2 u = vec2(cos(k * 0.39269908), sin(k * 0.39269908)) * far(i), w = vec2(cos((k + 1.0) * 0.39269908), sin((k + 1.0) * 0.39269908)) * far(j), e = w - u;
        float there = step(5.0, length(u) + length(w)), in_ = step(0.0, e.x * (p.y - u.y) - e.y * (p.x - u.x)) * there;
        acc = over(acc, u_glow, 0.16 * in_); acc = over(acc, mix(u_glow, vec3(1.0), 0.55), 0.92 * there * cov(segd(p, u, w) - 1.2));
        vec2 q = p - u_dot; float d = length(q), ray = exp(-d * 0.055) * (exp(-abs(q.x) * 0.9) + exp(-abs(q.y) * 0.9));
        acc = over(acc, vec3(1.0), clamp(0.55 * exp(-d * d * 0.008) + 0.5 * ray, 0.0, 1.0)); acc = over(acc, vec3(1.0), cov(d - 5.0));
    }
    ${OUT}
}
`;
const trip = () => { const b = TRIP.bar; return HEAD + `
uniform float u_val;     // how far the bar goes, 0 to 1; -1: not known
uniform sampler2D u_sheet;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw; vec4 acc = vec4(0.0);
    if (p.y < 360.0) {
        float x = p.x + (p.y - ${f(b[2])}) * 0.6, y = abs(p.y - ${f(b[2])}) - ${f(b[3])}, to = mix(${f(b[0])}, ${f(b[1])}, max(u_val, 0.0));
        acc = over(acc, ${rgb('#8a8f99')}, 0.55 * cov(max(y, max(${f(b[0])} - x, x - ${f(b[1])}))));
        if (u_val >= 0.0) { acc = over(acc, ${rgb('#f6f8fb')}, cov(max(y, max(${f(b[0])} - x, x - to)))); acc = over(acc, vec3(1.0), cov(max(y - 2.0, abs(x - to) - 1.6))); }
    } else {
        float t = texture2D(u_sheet, v_uv).r, lamp = step(t, 0.40) * step(0.25, t) * step(44.0, abs(p.x - ${f(TRIP.car[0])})) * step(abs(p.y - ${f(TRIP.car[1] - 49)}), 9.0);
        acc = over(acc, mix(${rgb('#eef0f4')} * t, ${rgb('#9c2026')}, lamp), clamp(t * 14.0, 0.0, 1.0));
    }
    ${OUT}
}
`; };
/** For a scene's shader that has mt_tint.js's GLSL: two brackets over the middle and the bar with the page's name, in the palette. m: the distance from the nearer side. */
const TAB_GLSL = `uniform float u_tab;     // 1: the page's name stands at the foot
float seg_(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, q = p - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0.0, 1.0)); }
vec3 tab_(vec2 p, float m, vec3 c) {
    if (u_tab < 0.5) return c;
    vec2 q = vec2(m, p.y);
    if (p.y < 160.0) return mix(c, mix(u_mid, u_glow, 0.6), cov(min(seg_(q, vec2(650.0, 142.0), vec2(666.0, 118.0)), seg_(q, vec2(666.0, 118.0), vec2(742.0, 118.0))) - 2.0));
    if (p.y < 566.0) return c;
    float in_ = clamp(1.0 - (960.0 - m) * 0.0042, 0.0, 1.0); vec3 w = mix(u_mid, mix(u_glow, vec3(1.0), 0.45), in_ * in_ * (3.0 - 2.0 * in_));
    c = mix(c, w * mix(1.08, 0.86, clamp((p.y - ${f(TAB.y0)}) * ${f(1 / (TAB.y1 - TAB.y0))}, 0.0, 1.0)), cov(max(abs(p.y - ${f((TAB.y0 + TAB.y1) / 2)}) - ${f((TAB.y1 - TAB.y0) / 2)}, (${f(TAB.x)} + (p.y - ${f(TAB.y0)}) * 0.5 - m) * 0.894)));
    return mix(c, u_glow, cov(seg_(q, vec2(708.0, 570.0), vec2(716.0, ${f(TAB.y0)})) - 1.8));
}
`;

const ZERO = [0, 0, 0, 0], dotAt = (pull, peaks) => Mw.dotAt(pull, peaks).map((v) => r1(v * K));
/** c.put: (layer, text, x, baseline, align, px, colour, room). iD8 Road View's own meter reckons (mt_mwing.js widget()); here it is smaller. */
function gforceOf(c) {
    const M = METER, far = {}, k = c.s.peaks, own = { U: {} }; Mw.widget({ s: c.s, get: c.get, page: 'g', put: () => 0, U: own.U, B1: c.B1 });
    ['a', 'b', 'c', 'd'].forEach((n) => { far['u_' + n] = own.U.meter['u_' + n].map((v) => r1(v * K)); }); const two = (v) => (k && k.any ? v.toFixed(2) : DASH);
    [[k && k.up, 0, M.up], [k && k.left, -M.side, M.cy + 11], [k && k.right, M.side, M.cy + 11], [k && k.down, 0, M.down]].forEach((q, i) => { const t = two(q[0]); c.put('n' + i, t, M.cx + q[1], q[2], 'center', 32, t === DASH ? '#7d828c' : '#f8fafc'); });
    return Object.assign({ u_bright: c.B1, u_on: own.U.meter.u_on, u_dot: own.U.meter.u_dot.map((v) => r1(v * K)) }, far);
}
const NO_PULL = { u_on: [0], u_dot: [0, 0], u_a: ZERO, u_b: ZERO, u_c: ZERO, u_d: ZERO };
/** The car's own average and distance (its first on-board computer), in the design's units. */
const tripSeen = (s, miles) => { const g = num(s.tripMpg) && s.tripMpg > 0 ? (miles ? s.tripMpg : 235.2146 / s.tripMpg) : null, way = num(s.tripMi) ? s.tripMi * (miles ? 1 : 1.609344) : null, v = num(s.tripAvgMph) ? s.tripAvgMph * (miles ? 1 : 1.609344) : null; return [Ax.show(g, '', 1), g === null ? -1 : r3(Math.min(1, g / (miles ? TRIP.full.mpg : TRIP.full.l))), Ax.show(way, '', num(way) && way < 1000 ? 1 : 0), Ax.show(v, '')]; };
function tripOf(c) {
    const T = TRIP, q = tripSeen(c.s, c.miles), tone = (t) => (t === DASH ? '#7d828c' : '#f8fafc');
    c.put('n0', 'Values this trip', 960, T.title, 'center', 30, '#dfe2e7'); c.put('n1', q[0], T.bar[0] - 16, T.bar[2] + 11, 'right', 32, tone(q[0])); c.put('n2', c.miles ? 'mpg' : 'l/100 km', T.bar[1] + 16, T.bar[2] + 10, 'left', 26, '#a2a6af');
    c.put('n3', 'Trip ' + q[2] + (c.miles ? ' mi' : ' km') + '   Avg ' + q[3] + (c.miles ? ' mph' : ' km/h'), 960, T.foot, 'center', 28, q[2] === DASH && q[3] === DASH ? '#7d828c' : '#dfe2e7', 360);
    return { u_bright: c.B1, u_val: [q[1]] };
}
module.exports = { METER, TRIP, TAB, TAB_MS, TITLE, TAB_GLSL, NO_PULL, gsheet, car, dotAt, gforce: gforceOf, trip: tripOf, tripSeen, SHADERS: { gforce, trip } };
