'use strict';
/**
 * mt_msport_cards.js - what stands inside iD7 M-Sport's right arc, one at a time, as BMW's own M display has it there: the song, the trip, coolant and boost, electric power and boost,
 * the G meter, the tires, the drive's setup. Their lines, icons and labels are drawn once into one sheet (six cells, two to a place); live are a few words and what the shader
 * fills. Pure, Node 8.
 *
 *   RECT, SONG            where the cards and the song are; sheet(metric)   the sheet; card(), song()   their shaders
 *   fill(c)               c: { page, s (signals), q (Focus's said()), put, metric, miles }: writes the words c0..c7; returns the card's uniforms, or null: no card
 *   seen(c)               what fill() shows of the car
 */
const Vn = require('./mt_vinyl');
const Vs = require('./mt_vista_state');
const Ax = require('./mt_apex_state');
const Bt = require('./mt_gauges');
const Ce = require('./mt_center');
const C = require('./mt_config');
const F = require('./mt_fonts');
const MwA = require('./mt_mwing_art');
const { Sheet } = require('./mt_raster');
const { HEAD, OUT, f } = require('./mt_ring_shaders');
const DASH = require('./mt_shared').DASH;

const num = (v) => typeof v === 'number' && isFinite(v), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), r3 = (v) => Math.round(v * 1000) / 1000, v2 = (a, b) => 'vec2(' + f(a) + ', ' + f(b) + ')';
const WHITE = '#f8fafc', SOFT = '#b4b8bf', QUIET = '#7d828c', RECT = { x: 1208, y: 190, w: 348, h: 340 }, ATLAS = { w: RECT.w, h: RECT.h * 3 };
const SONG = { x: 1252, y: 196, w: 304, h: 320, cover: [1340, 200, 138], title: 394, artist: 430, time: 484, bar: [1264, 1544, 505], mid: 1409 };
/** Which cell, and which half of it. */
const CELL = { trip: [0, 1], engine: [1, 1], sport: [2, 1], g: [0, 2], tires: [1, 2], setup: [2, 2] }, KIND = { trip: 0, tires: 0, engine: 1, sport: 2, g: 3, setup: 4 };
const TRIP = { total: 274, line: [1216, 1548, 293], head: 342, rows: [394, 442, 490], icon: 1314, value: 1360 };
const BARS = { x: [1298, 1500], y: [306, 434], icon: 1318 }, HOOK = { top: 240, mid: 368, foot: 494, x: 1407, next: 141, wide: 50, bend: 18, lean: 0.70 };
const PULL = { x: 1400, y: 353, r: 129, of: 1.2, in_: 86 }, TIRES = { x: 1400, y: 372, side: 56, rows: [[316, 352], [414, 450]], head: 238 };
const SETUP = { icon: 1243, x: 1282, y: [259, 321, 383, 445], bar: 19, seg: 82, gap: 6, n: [3, 3, 2, 2] };

/* ---------------- drawn once ---------------- */
const arc = (s, x, y, r, a, b, w, l) => { const n = Math.max(3, Math.ceil(Math.abs(b - a) * r / 5)); for (let i = 0; i < n; i++) { const t = a + (b - a) * i / n, u = a + (b - a) * (i + 1) / n; s.line(x + r * Math.cos(t), y + r * Math.sin(t), x + r * Math.cos(u), y + r * Math.sin(u), w, l); } };
const word = (s, t, x, y, cap, align, level) => s.text(F.narrow, t, x, y, cap, { align, level: level === undefined ? 1 : level }), figure = (s, t, x, y, cap, align) => s.text(F.narrow, t, x, y, cap, { align, level: 1 });
const dial = (s, x, y, r) => { arc(s, x, y, r, Math.PI * 0.75, Math.PI * 2.25, 2.4, 1); s.line(x - 1, y + 2, x + r * 0.48, y - r * 0.48, 2.6); s.disc(x - 1, y + 2, 2.4); };
const tire = (s, x, y, r) => { s.ring(x, y, r, 2.4); s.ring(x, y, r * 0.58, 1.6); s.disc(x, y, 2); for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4 - Math.PI / 2; s.line(x + 3 * Math.cos(a), y + 3 * Math.sin(a), x + r * 0.55 * Math.cos(a), y + r * 0.55 * Math.sin(a), 1.8); } };
const DRAW = {
    trip: (s) => {
        const T = TRIP, x = T.icon, y = T.rows.map((v) => v - 11); word(s, 'Total', T.line[0], T.total, 21, 'left', 0.72); s.line(T.line[0], T.line[2], T.line[1], T.line[2], 2.4, 0.85); s.line(T.line[0] + 40, T.line[2], T.line[0] + 88, T.line[2], 4, 1); word(s, 'Trip computer', T.value - 62, T.head, 21, 'left', 0.72);
        [-15, -8, -1].forEach((d) => s.disc(x + d, y[0], 2.2)); s.line(x, y[0], x + 9, y[0], 2.4); s.fill([[x + 5, y[0] - 6], [x + 13, y[0]], [x + 5, y[0] + 6]]); s.line(x + 16, y[0] - 8, x + 16, y[0] + 8, 2.6); dial(s, x, y[1] + 1, 13);
        const g = y[2]; s.poly([[x - 9, g + 11], [x - 9, g - 11], [x + 3, g - 11], [x + 3, g + 11]], 2.2); s.line(x - 12, g + 12, x + 6, g + 12, 2.4); s.line(x - 5, g - 6, x - 1, g - 6, 3); s.poly([[x + 4, g], [x + 8, g + 1], [x + 9, g + 8], [x + 12, g + 8], [x + 13, g - 4], [x + 8, g - 10]], 1.9);
    },
    engine: (s, m) => {
        const B = BARS, x = B.icon, a = B.y[0] - 32, b = B.y[1] - 32; s.line(x, a + 2, x, a - 15, 3); s.disc(x, a + 5, 4.4); s.line(x + 3, a - 12, x + 8, a - 12, 2); s.line(x + 3, a - 6, x + 8, a - 6, 2); [5, 12].forEach((d) => { for (let i = 0; i < 18; i++) { const u = x - 18 + i * 2, w = (v) => a + d + 2 * Math.sin(v * 0.55) + (d < 8 ? 2 : 1); if (d > 8 || Math.abs(u - x + 1) > 7) s.line(u, w(u), u + 2, w(u + 2), 2); } });
        s.ring(x, b, 12, 2.4); s.ring(x, b, 4, 2); for (let i = 0; i < 6; i++) { const t = i * Math.PI / 3; arc(s, x + 6.6 * Math.cos(t), b + 6.6 * Math.sin(t), 4, t + 1.4, t + 3.2, 1.7, 1); } s.line(x + 2, b - 12, x + 18, b - 12, 2.6); s.line(x + 12, b - 5, x + 18, b - 5, 2.2); s.line(x + 18, b - 13, x + 18, b - 4, 2);
        m.rows.forEach((r, i) => r[0].forEach((t, j) => { const w = B.x[0] + (B.x[1] - B.x[0]) * j / 2; figure(s, t, w, B.y[i] + 33, 19, 'center'); s.line(w, B.y[i] - 1, w - 2, B.y[i] + 7, 2, 0.8); }));
    },
    sport: (s, m) => { const H = HOOK; [['100', 'ePower %'], [m.boost, 'Boost ' + m.press]].forEach((t, i) => { const x = H.x + i * H.next; figure(s, t[0], x - 54, H.top + 9, 17, 'left'); figure(s, '0', x - 58, H.foot + 4, 17, 'left'); word(s, t[1], x - 146 + (i ? 6 : 0), H.foot + 27, 16, 'left', 0.8); }); },
    g: (s) => {
        const P = PULL, q = Math.PI / 2; for (let i = 0; i < 4; i++) { arc(s, P.x, P.y, P.r, i * q - q + (i ? 0 : 0.19), i * q - (i === 3 ? 0.19 : 0), 2, 0.72); arc(s, P.x, P.y, P.in_, i * q - q + (i ? 0 : 0.27), i * q - (i === 3 ? 0.27 : 0), 1.8, 0.6); arc(s, P.x, P.y, P.in_, i * q - q * 0.5 - 0.42 + q * 0.5, i * q + 0.42, i % 2 ? 0.1 : 6, i % 2 ? 0 : 0.5); }
        s.line(P.x - P.r - 14, P.y, P.x + P.r + 14, P.y, 1.6, 0.55); s.line(P.x, P.y - P.r + 15, P.x, P.y - P.in_ - 10, 1.6, 0.55); s.line(P.x, P.y - P.in_ + 13, P.x, P.y + P.r + 14, 1.6, 0.55); word(s, '1.2 g', P.x, P.y - P.r + 7, 15, 'center'); word(s, '0.8 g', P.x, P.y - P.in_ + 7, 15, 'center');
    },
    tires: (s, m) => {
        const T = TIRES, x = T.x; tire(s, x - 26, T.head - 9, 13); word(s, m.press, x - 4, T.head, 20, 'left', 0.85); word(s, m.temp, x - 4, T.head + 30, 20, 'left', 0.85); s.line(x - 92, T.y, x - 26, T.y, 1.8, 0.45); s.line(x + 26, T.y, x + 92, T.y, 1.8, 0.45); s.line(x, 284, x, 338, 1.8, 0.45); s.line(x, 408, x, 456, 1.8, 0.45);
        const c = T.y; s.poly([[x - 11, c - 20], [x - 8, c - 29], [x + 8, c - 29], [x + 11, c - 20], [x + 11, c + 22], [x + 8, c + 29], [x - 8, c + 29], [x - 11, c + 22], [x - 11, c - 20]], 2.2); s.poly([[x - 8, c - 9], [x - 5, c - 14], [x + 5, c - 14], [x + 8, c - 9]], 1.8); s.poly([[x - 8, c + 15], [x - 5, c + 19], [x + 5, c + 19], [x + 8, c + 15]], 1.8); [[-1, -17], [1, -17], [-1, 17], [1, 17]].forEach((e) => s.line(x + e[0] * 13, c + e[1] - 5, x + e[0] * 13, c + e[1] + 5, 3.4));
    },
    setup: (s) => {
        const S = SETUP, x = S.icon, y = S.y.map((v) => v + 4); dial(s, x, y[0], 15);
        const g = y[1]; s.poly([[x - 11, g - 10], [x - 11, g + 10]], 2.4); s.poly([[x, g - 10], [x, g + 10]], 2.4); s.poly([[x - 11, g], [x + 11, g], [x + 11, g - 10]], 2.4); [[-11, -12], [0, -12], [11, -12], [-11, 12], [0, 12]].forEach((e) => s.disc(x + e[0], g + e[1], 3.4));
        const e = y[2]; s.poly([[x - 12, e - 5], [x - 7, e - 5], [x - 4, e - 9], [x + 6, e - 9], [x + 9, e - 4], [x + 13, e - 4], [x + 13, e + 8], [x + 9, e + 8], [x + 6, e + 11], [x - 6, e + 11], [x - 9, e + 7], [x - 12, e + 7], [x - 12, e - 5]], 2.3); s.line(x - 16, e - 4, x - 16, e + 6, 2.3); s.line(x - 16, e + 1, x - 12, e + 1, 2.3); s.line(x + 1, e - 9, x + 1, e - 14, 2.3); s.line(x - 4, e - 14, x + 6, e - 14, 2.3);
        tire(s, x, y[3], 15);
    },
};
function sheet(m) {
    const one = (page) => { const s = new Sheet(RECT.w, RECT.h, RECT.x, RECT.y); DRAW[page](s, m); return s.data; }, half = (k) => Buffer.concat(Object.keys(CELL).filter((p) => CELL[p][1] === k).map(one));
    return { w: ATLAS.w, h: ATLAS.h, data: MwA.halves(half(1), half(2)) };
}

/* ---------------- shaders ---------------- */
const card = () => { const B = BARS, H = HOOK, P = PULL, S = SETUP, w = B.x[1] - B.x[0]; return HEAD + `
uniform vec4 u_at;       // what it is (KIND); its cell in the sheet; which half of it; 1: there is a pull
uniform vec4 u_val;      // engine, sport: how far each of the two is (below 0: not known), where the first one's red begins, 1: the battery is being charged; setup: which piece of each row
uniform vec2 u_dot;      // the G meter's dot, px from its middle
uniform sampler2D u_sheet;
float bar_(vec2 p, float y, float a, float b, float h) { float x = p.x + (p.y - y) * 0.8; return max(abs(p.y - y) - h, max(a - x, x - b) * 0.78); }
vec4 row_(vec4 acc, vec2 p, float y, float v, float red) {
    acc = over(acc, vec3(0.46, 0.47, 0.50), cov(bar_(p, y, ${f(B.x[0])}, ${f(B.x[1])}, 2.0))); acc = over(acc, vec3(0.88, 0.08, 0.12), step(red, 1.0) * cov(bar_(p, y, ${f(B.x[0])} + red * ${f(w)}, ${f(B.x[1])}, 3.2)));
    return over(acc, vec3(0.97), step(0.0, v) * cov(bar_(p, y, ${f(B.x[0])}, ${f(B.x[0] + 7)} + v * ${f(w - 7)}, 3.6)));
}
vec4 hook_(vec4 acc, vec2 p, float v, vec3 tone) {
    float y = p.y - ${f(H.mid)}, x = p.x - ${f(H.x + H.lean * H.bend)} + ${f(H.lean)} * sqrt(y * y + ${f(H.bend * H.bend)}), d = x * 0.82, e = max(${f(H.top)} - p.y, p.y - ${f(H.foot)});
    float in_ = max(max(d, ${f(-H.wide * 0.82)} - d), e), at = (${f(H.foot)} - p.y) * ${f(1 / (H.foot - H.top))}, lit = step(0.0, v) * cov((at - max(v, 0.012)) * ${f(H.foot - H.top)});
    acc = over(acc, mix(vec3(0.27, 0.28, 0.30), vec3(0.42, 0.43, 0.46), clamp(-d * ${f(1 / H.wide)}, 0.0, 1.0)), 0.85 * cov(in_)); acc = over(acc, tone * (0.72 + 0.28 * at), lit * cov(in_)); acc = over(acc, vec3(1.0, 0.75, 0.75), lit * step(0.02, v) * cov(max(in_, abs((at - v) * ${f(H.foot - H.top)}) - 1.6)));
    float q = abs(fract(at * 4.0 + 0.5) - 0.5) * ${f((H.foot - H.top) / 4)}; acc = over(acc, vec3(0.95), cov(max(in_, max(q - 1.0, ${f(-13)} - d))));
    return over(acc, vec3(0.97), cov(max(min(abs(d) - 1.5, max(abs(e) - 1.5, max(d, ${f(-H.wide * 0.82)} - d))), e - 1.5)));
}
float piece_(vec2 p, float y, float i, float n) { float x = p.x - ${f(S.x - 6)} + (p.y - y) * 0.9, k = floor(x * ${f(1 / (S.seg + S.gap))}); x -= k * ${f(S.seg + S.gap)}; return k < 0.0 || k >= n || (i >= 0.0 && k != i) ? 9.0 : max(abs(p.y - y) - 3.8, max(-x, x - ${f(S.seg)}) * 0.74); }
vec4 pick_(vec4 acc, vec2 p, float y, float i, float n) { acc = over(acc, vec3(0.42, 0.42, 0.50), cov(piece_(p, y, -1.0, n))); return i < 0.0 ? acc : over(acc, vec3(0.93, 0.08, 0.18), cov(piece_(p, y, i, n))); }
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw; float i = floor(texture2D(u_sheet, vec2(v_uv.x, (v_uv.y + u_at.y) * ${f(1 / 3)})).r * 255.0 + 0.5), h = floor(i * 0.0625), ink = (u_at.z > 1.5 ? h : i - h * 16.0) * 0.0666667; vec4 acc = vec4(0.0);
    if (u_at.x > 0.5) {
        if (u_at.x < 1.5) { if (p.y < ${f((B.y[0] + B.y[1]) / 2)}) acc = row_(acc, p, ${f(B.y[0])}, u_val.x, u_val.z); else acc = row_(acc, p, ${f(B.y[1])}, u_val.y, 2.0); }
        else if (u_at.x < 2.5) { float y = abs(p.y - ${f(H.mid)}), cut = ${f(H.x + 34)} - ${f(H.lean)} * y; vec3 red = vec3(0.90, 0.07, 0.12); if (p.x < cut) acc = hook_(acc, p, u_val.x, mix(red, vec3(0.16, 0.50, 0.95), u_val.w)); else acc = hook_(acc, p - vec2(${f(H.next)}, 0.0), u_val.y, red); }
        else if (u_at.x > 3.5) { float y = p.y - ${f(S.y[0] + S.bar)}, k = clamp(floor(y * ${f(1 / (S.y[1] - S.y[0]))} + 0.5), 0.0, 3.0); acc = pick_(acc, p, ${f(S.y[0] + S.bar)} + k * ${f(S.y[1] - S.y[0])}, k < 0.5 ? u_val.x : k < 1.5 ? u_val.y : k < 2.5 ? u_val.z : u_val.w, k < 1.5 ? 3.0 : 2.0); }
    }
    acc = over(acc, vec3(0.97, 0.98, 1.0), ink);
    if (u_at.x > 2.5 && u_at.x < 3.5) { float d = length(p - ${v2(P.x, P.y)} - u_dot); acc = over(acc, vec3(1.0, 0.24, 0.10), u_at.w * 0.55 * exp(-d * d * 0.008)); acc = over(acc, vec3(1.0, 0.33, 0.16), u_at.w * cov(d - 7.5)); }
    ${OUT}
}
`; };
const song = () => { const S = SONG, c = S.cover, b = S.bar; return HEAD + Vn.GLSL + `
uniform vec2 u_song;     // how far it is (below 0: not known); 1: there is a cover
uniform sampler2D u_cover;
float bar_(vec2 p, float a, float b, float h) { float y = p.y - ${f(b[2])}, x = p.x + y * 0.9; return max(abs(y) - h, max(a - x, x - b) * 0.74); }
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw, q = p - ${v2(c[0] + c[2] / 2, c[1] + c[2] / 2)}; vec4 acc = vec4(0.0); float d = max(abs(q.x), abs(q.y)) - ${f(c[2] / 2)};
    if (d < 0.0) {
        vec3 k = vec3(0.10, 0.10, 0.115);
        if (u_song.y > 0.5) k = texture2D(u_cover, q * ${f(1 / c[2])} + 0.5).rgb;
        else k = vinyl_(q, ${f(c[2])}, ${Vn.of('#e81a2a')}, vec3(0.20, 0.20, 0.215));
        acc = vec4(k, 1.0);
    }
    if (p.y > ${f(b[2] - 12)}) { float to = mix(${f(b[0])}, ${f(b[1])}, max(u_song.x, 0.0)); acc = over(acc, vec3(0.50, 0.51, 0.54), cov(bar_(p, ${f(b[0])}, ${f(b[1])}, 1.8))); acc = over(acc, vec3(0.94, 0.08, 0.14), step(0.0, u_song.x) * cov(bar_(p, ${f(b[0])}, to, 4.6))); }
    ${OUT}
}
`; };

/* ---------------- what they say ---------------- */
const MODE = { electric: 0, battery: 0, hybrid: 1, adaptive: 1, comfort: 1, ecopro: 0, sport: 2, sportind: 2, sportplus: 2 };
/** The drive's setup, of what the car tells: its driving mode, the gearbox's program, the engine, the tires. [what it says, which piece of its row is lit (-1: none)] */
function setup(s) {
    const B = require('./mt_shared').resolveBadge(s.mode), W = Vs.wheels(s), known = W.some((w) => w && num(w.psi)), low = W.some((w) => w && num(w.psi) && Ax.tireLevel(w) > 0), P = s.stage === 'D' ? (s.program === 'M' ? ['MANUAL', 2] : s.program === 'S' ? ['SPORT', 1] : ['DRIVE', 0]) : [{ P: 'PARK', R: 'REVERSE', N: 'NEUTRAL' }[s.stage] || DASH, -1];
    return [[B.label, MODE[s.mode] === undefined ? -1 : MODE[s.mode]], P, num(s.rpm) ? (s.rpm > 0 ? ['ENGINE ON', 1] : ['ENGINE OFF', 0]) : [DASH, -1], known ? (low ? ['CHECK TIRES', 0] : ['TIRES OK', 1]) : [DASH, -1]];
}
const songOf = (s) => (s.media && s.media.title ? s.media : null), gone = (m) => (m && num(m.pos) && num(m.len) && m.len > 0 ? r3(clamp(m.pos / m.len, 0, 1)) : -1), part = (v, a, b) => (num(v) ? r3(clamp((v - a) / (b - a), 0, 1)) : -1);
const boost = (s, m) => (num(s.boostPsi) ? (m.press === 'bar' ? (s.boostPsi / 14.5038).toFixed(1) : String(Math.round(s.boostPsi))) : DASH), warm = (v, m) => (num(v) ? String(Math.round(m.temp === '°C' ? (v - 32) / 1.8 : v)) : DASH), full = (m) => (m.press === 'bar' ? 29.0076 : 30);
function words(c) {
    const s = c.s, m = c.metric, u = (v, w) => (v === DASH ? DASH : v + ' ' + w);
    switch (c.page) {
        case 'media': { const g = songOf(s); return g ? [g.title, g.artist || '', num(g.pos) ? Vs.mmss(g.pos) : '', gone(g), g.cover ? g.cover.id : 0] : ['No active source', '', '', -1, 0]; }
        case 'trip': { const t = Ce.tripSeen(s, c.miles), L = c.miles ? 'mi' : 'km'; return [u(c.q.odo, L), u(t[2], L), u(t[3], c.miles ? 'mph' : 'km/h'), u(t[0], c.miles ? 'mpg' : 'l/100 km')]; }
        case 'engine': return [u(warm(s.coolantTempF, m), m.temp), u(boost(s, m), m.press), part(s.coolantTempF, 150, 270), part(s.boostPsi, 0, full(m)), Ax.waterLevel(s.coolantTempF)];
        case 'sport': { const v = num(s.ePowerPct) ? Math.round(clamp(s.ePowerPct, -100, 100)) : null; return [v === null ? DASH : (v < 0 ? '–' : '') + Math.abs(v), boost(s, m), v === null ? -1 : Math.abs(v) / 100, part(s.boostPsi, 0, full(m)), v !== null && v < 0 ? 1 : 0]; }
        case 'tires': return Vs.wheels(s).map((w) => [w && num(w.psi) ? (m.press === 'bar' ? (w.psi / 14.5038).toFixed(1) : String(Math.round(w.psi))) : DASH, w ? warm(w.temp, m) : DASH, w && num(w.psi) ? Ax.tireLevel(w) : 0]);
        case 'setup': return setup(s);
        default: return [];
    }
}
function fill(c) {
    const W = words(c), put = c.put, dim = (t, k) => (t === DASH ? QUIET : k || WHITE), at = CELL[c.page], out = (v) => ({ u_at: [KIND[c.page], at[0], at[1], 0], u_val: v || [-1, -1, 2, 0], u_dot: [0, 0] });
    switch (c.page) {
        case 'trip': { const T = TRIP; put('c0', W[0], T.line[0] + 70, T.total, 'left', 31, dim(W[0]), 230); T.rows.forEach((y, i) => put('c' + (i + 2), W[i + 1], T.value, y, 'left', 33, dim(W[i + 1]), 170)); return out(); }
        case 'engine': BARS.y.forEach((y, i) => put('c' + (i + 2), W[i], BARS.x[1] + 2, y - 22, 'right', 30, i === 0 && W[4] ? [0, Bt.AMBER, Bt.RED][W[4]] : dim(W[i]), 130)); return out([W[2], W[3], r3((C.GAUGE.coolant.hot * 1.8 + 32 - 150) / 120), 0]);
        case 'sport': put('c2', W[0], HOOK.x - 118, HOOK.mid + 10, 'center', 32, dim(W[0]), 110); put('c3', W[1], HOOK.x + 48, HOOK.mid + 10, 'center', 30, dim(W[1]), 62); return out([W[2], W[3], 2, W[4]]);
        case 'tires': W.forEach((w, i) => { const x = TIRES.x + (i % 2 ? 1 : -1) * TIRES.side, y = TIRES.rows[i >> 1]; put('c' + i, w[0], x, y[0], 'center', 33, w[2] === 2 ? Bt.RED : w[2] === 1 ? Bt.AMBER : dim(w[0]), 80); put('c' + (i + 4), w[1], x, y[1], 'center', 31, dim(w[1], SOFT), 80); }); return out();
        case 'setup': W.forEach((w, i) => put('c' + i, w[0], SETUP.x, SETUP.y[i], 'left', 30, dim(w[0]), 240)); return out(W.map((w) => w[1]));
        case 'g': return out();
        default: return null;
    }
}
/** The song's words, its part and its cover. */
function play(c, cut) {
    const W = words(c), S = SONG, m = songOf(c.s); put3(c.put, W, S, m, cut); return { u_song: [W[3], m && m.cover ? 1 : 0] };
}
function put3(put, W, S, m, cut) { put('c0', cut(W[0], 32, 300), S.mid, S.title, 'center', 32, m ? WHITE : QUIET, 300); if (W[1]) put('c1', cut(W[1], 30, 290), S.mid, S.artist, 'center', 30, SOFT, 290); if (W[2]) put('c2', W[2], S.bar[1], S.time, 'right', 27, SOFT); }
/** Where the dot is, px from the middle; a pull past the outer ring stays a little outside of it. */
const dotAt = (pull) => { const k = PULL.r / PULL.of, l = Math.sqrt(pull[0] * pull[0] + pull[1] * pull[1]) * k, t = l > PULL.r + 10 ? (PULL.r + 10) / l : 1; return pull.map((v) => Math.round(v * k * t * 10) / 10); };
module.exports = { RECT, ATLAS, SONG, CELL, TRIP, BARS, HOOK, PULL, TIRES, SETUP, sheet, card, song, fill, play, seen: words, setup, dotAt, songOf };
