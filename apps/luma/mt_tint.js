'use strict';
/**
 * mt_tint.js - the colour of iD8 Focus and iD8 Drive: four palettes, named as BMW names its modes. Pure, Node 8.
 *
 *   COLORS, PALETTES       the choices in order, and for each: mid (its accent), glow (its highlight), deep (its shadow: the band over the needle and the light on the floor)
 *   numberOf(v)            a choice's number, 0 (bronze) for anything else
 *   GLSL                   hued(c): a warm colour of the drawing in the palette, as bright as it was: shadow, accent, highlight; white, silver and blue stay. Warnings never go through it
 *   BAND, FLOOR            the two further uniforms, for the shaders that have a band or a floor; uniforms(need, n): the values, need = letters: p hued, b BAND, f FLOOR
 *   ramp(at, row, n)       a colour ramp, in GLSL;   hex('#rrggbb', n): hued() for a text, or for the preview
 */
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255);
const PALETTES = { personal: { mid: '#C88A55', glow: '#EBB482', deep: '#3B5978' }, sport: { mid: '#D92B2B', glow: '#FF5E1A', deep: '#4A0D0D' }, efficient: { mid: '#007ACC', glow: '#38D4FF', deep: '#082847' }, relax: { mid: '#179C8C', glow: '#5CE1C6', deep: '#093632' } };
const COLORS = Object.keys(PALETTES), numberOf = (v) => Math.max(0, COLORS.indexOf(v));
/** How bright (0-1, the strongest channel of the drawing's own colour) the shadow, the accent and the highlight stand; PURE: from which share of colour on nothing of the old one is left. */
const AT = [0.29, 0.74, 0.93], PURE = 2.2;
/** Bronze has a cold shadow, so its own accent goes dark under it; the others go to their shadow. band: what the cold band is multiplied by: the drawing's own slate is bronze's. */
const SETS = COLORS.map((k, n) => { const q = PALETTES[k], mid = rgb(q.mid), deep = rgb(q.deep), slate = rgb(PALETTES.personal.deep); return { u_low: n ? deep : mid.map((v) => v * 0.4), u_mid: mid, u_glow: rgb(q.glow), u_band: deep.map((v, i) => v / slate[i]), u_floor: n ? deep : deep.map((v) => v * 0.72) }; });
const NAMES = { p: ['u_low', 'u_mid', 'u_glow'], b: ['u_band'], f: ['u_floor'] }, LISTS = {};
const uniforms = (need, n) => LISTS[need + n] || (LISTS[need + n] = need.split('').reduce((o, l) => { NAMES[l].forEach((u) => { o[u] = SETS[n][u].map((v) => Math.round(v * 1e4) / 1e4); }); return o; }, {}));
const f = (x) => { const s = Number(x).toFixed(5); return s.indexOf('.') < 0 ? s + '.0' : s; }, v3 = (a) => 'vec3(' + a.map(f).join(', ') + ')';
const GLSL = `uniform vec3 u_low;      // the palette: in the shade, its accent, its highlight
uniform vec3 u_mid;
uniform vec3 u_glow;
vec3 hued(vec3 c) {
    float v = c.r, far = c.r - c.b; vec3 q = u_low * min(v * ${f(1 / AT[0])}, 1.0);
    q = mix(mix(q, u_mid, clamp((v - ${f(AT[0])}) * ${f(1 / (AT[1] - AT[0]))}, 0.0, 1.0)), u_glow, clamp((v - ${f(AT[1])}) * ${f(1 / (AT[2] - AT[1]))}, 0.0, 1.0));
    float k = clamp(far * ${f(PURE)} / max(v, 0.001), 0.0, 1.0); return mix(mix(c, vec3(v), min(k * 4.0, 1.0)), q, k);     // what is half white is white with the palette in it, not cream
}
`, BAND = 'uniform vec3 u_band;     // the palette: what the cold band is multiplied by\n', FLOOR = 'uniform vec3 u_floor;    // the palette: the light on the floor\n';
/** Stops at[], colours row[] (0-255): up to stop n as it is; what is brighter lies over it as light of its own, and only that light takes the palette. */
function ramp(at, row, n) {
    const c3 = (a) => v3(a.map((x) => x / 255)), part = (from, to, first, over) => { let s = first; for (let i = from; i <= to; i++) s = `mix(${s}, ${c3(row[i].map((x, k) => x - over[k]))}, clamp((v - ${f(at[i - 1])}) * ${f(1 / (at[i] - at[i - 1]))}, 0.0, 1.0))`; return s; };
    return part(1, n, c3(row[0]), [0, 0, 0]) + ' + hued(' + part(n + 1, row.length - 1, 'vec3(0.0)', row[n]) + ')';
}
const lim = (v) => Math.max(0, Math.min(1, v)), two = (v) => ('0' + Math.round(lim(v) * 255).toString(16)).slice(-2), blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function hex(h, n) {
    const c = rgb(h), v = c[0], S = SETS[n]; if (v <= c[2]) return h;
    const q = blend(blend(S.u_low.map((x) => x * Math.min(v / AT[0], 1)), S.u_mid, lim((v - AT[0]) / (AT[1] - AT[0]))), S.u_glow, lim((v - AT[1]) / (AT[2] - AT[1])));
    const k = lim((v - c[2]) * PURE / Math.max(v, 0.001)); return '#' + blend(blend(c, [v, v, v], Math.min(k * 4, 1)), q, k).map(two).join('');
}
const shade = (n, k) => '#' + SETS[n].u_floor.map((v) => two(v * k)).join('');
module.exports = { PALETTES, COLORS, numberOf, uniforms, GLSL, BAND, FLOOR, ramp, hex, shade };
