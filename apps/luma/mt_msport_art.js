'use strict';
/**
 * mt_msport_art.js - what stands still of iD7 M-Sport, worked out once: one byte a pixel. Pure, Node 8.
 *
 *   ink(S, side), flanks(temp)   rails, ticks and figures, white by how strong they are. The right side's is kept mirrored, so that both sides look up the same place
 *   band(), small()              what a needle lights, for both sides: 0-100 the white line and its light; 104-119 the coloured stripe, 15 steps of cover; from 128 on the dark
 *                                pane inside, the more the nearer to its edge. steps(): the large ones in pieces, each short
 */
const G = require('./mt_msport_geom');
const F = require('./mt_fonts');
const MwA = require('./mt_mwing_art');
const { Sheet } = require('./mt_raster');

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), cov = (d) => clamp(0.5 - d);
/** The lines of a curve with a scale on it. */
function draw(s, C, S, side) {
    const X = (x) => (side ? G.mirror(x) : x), line = (a, b, w, l) => s.line(X(a[0]), a[1], X(b[0]), b[1], w, l), off = (q, m, n, t) => [q[0] - m[1] * n + m[0] * (t || 0), q[1] + m[0] * n + m[1] * (t || 0)], L = C.L;
    const to = (i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.sqrt(Math.pow(b[0] - a[0], 2) + Math.pow(b[1] - a[1], 2)); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    for (let i = 1; i < L.length; i++) { const a = to(i - 1), b = to(i); line(L[i - 1], L[i], 2.6, 0.72); line(off(L[i - 1], a, G.DEPTH.outer), off(L[i], b, G.DEPTH.outer), 1.7, 0.36); }
    const last = S.marks.length - 1, tick = (k) => { const m = C.mark(k); line(off(m.p, m.t, 0), off(m.p, m.t, 7.5), 2.6, 1); };
    S.at.forEach((k, i) => {
        const m = C.mark(k), e = C === G.ARC ? 1 : 0.85, tip = off(m.p, m.t, 11.5 * e); line(off(m.p, m.t, -1, -4.2 * e), tip, 2.5, 1); line(off(m.p, m.t, -1, 4.2 * e), tip, 2.5, 1);
        // the fine line from a mark to its figure
        const far = C === G.ARC ? 52 : 46, N = 12; if (i || C !== G.ARC) for (let j = 0; j < N; j++) line([m.p[0] + m.d[0] * (13 + (far - 13) * j / N), m.p[1] + m.d[1] * (13 + (far - 13) * j / N)], [m.p[0] + m.d[0] * (13 + (far - 13) * (j + 1) / N), m.p[1] + m.d[1] * (13 + (far - 13) * (j + 1) / N)], 2.4, 0.40 - 0.26 * j / N);
        const q = C.figure(k); s.text(F.wide, S.says ? S.says[i] : String(S.marks[i]), X(q[0] + (S.shift ? S.shift[i] : 0)), q[1] + S.cap / 2, S.cap, { align: 'center' });
        if (i < last) for (let j = 1; j <= S.small; j++) tick(k + (S.at[i + 1] - k) * j / (S.small + 1));
    });
    if (S.low !== undefined) { tick(S.low); tick((S.low + S.at[0]) / 2); }
}
function ink(S, side) {
    const A = G.ATLAS, out = Buffer.alloc(A.w * A.h);
    G.TILES.forEach((t) => { const s = new Sheet(t.w, t.h, side ? G.W - t.x - t.w : t.x, t.y); draw(s, G.ARC, S, side); for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) out[(t.to[1] + y) * A.w + t.to[0] + x] = s.data[y * t.w + (side ? t.w - 1 - x : x)]; });
    return { w: A.w, h: A.h, data: out };
}
/** The fuel's and the oil's, in one sheet, sixteen steps each; the oil's is kept mirrored. */
function flanks(temp) {
    const R = G.SIDE, a = new Sheet(R.w, R.h, R.x, R.y), b = new Sheet(R.w, R.h, G.W - R.x - R.w, R.y), x = 66, y = 588; draw(a, G.FLANK, G.SCALES.fuel, 0); draw(b, G.FLANK, temp ? G.SCALES.degF : G.SCALES.degC, 1);
    // a pump with its arrow; a can with a thermometer over it
    a.fill([[x - 13, y - 1], [x + 2, y - 1], [x + 2, y + 13], [x - 13, y + 13]]); a.poly([[x - 12, y], [x - 12, y - 13], [x + 1, y - 13], [x + 1, y]], 2); a.line(x - 15, y + 14, x + 4, y + 14, 2); a.poly([[x + 3, y + 1], [x + 7, y + 2], [x + 8, y + 9], [x + 10, y + 11], [x + 12, y + 9], [x + 12, y - 5], [x + 7, y - 10]], 1.7); a.fill([[x + 18, y - 4], [x + 24, y + 1], [x + 18, y + 6]]);
    const u = G.W - 64; b.text(F.narrow, temp ? '°F' : '°C', u, 576, 17, { align: 'center', level: 0.66 }); b.poly([[u - 12, 590], [u - 8, 599], [u + 9, 599], [u + 15, 590], [u + 5, 590], [u - 2, 587], [u - 12, 590]], 2); b.line(u + 1, 584, u + 1, 580, 2);
    const flip = Buffer.alloc(b.data.length); for (let j = 0; j < R.h; j++) for (let i = 0; i < R.w; i++) flip[j * R.w + i] = b.data[j * R.w + R.w - 1 - i]; return { w: R.w, h: R.h, data: MwA.halves(a.data, flip) };
}
/** One pixel of what a needle lights. A bound on the search: the angles along a curve only grow. */
function level(C, x, y, glow, strong) {
    const dx = x - C.c[0], dy = y - C.c[1], r = Math.sqrt(dx * dx + dy * dy), a = (Math.atan2(dy, dx) + 2 * Math.PI) % (2 * Math.PI), e = C.rim(a), L = C.L, A = C.angles; if (e && r < e + 0.5 && a > 0.9 && a < 5.75) return 128 + Math.round(127 * clamp(1 - (e - r) / G.DEPTH.pane) * (y > 400 ? clamp((502 - x) / 70) : 1));
    let lo = 0, hi = A.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (A[m] < a) lo = m; else hi = m; }
    let best = 1e9, d = 0; for (let i = Math.max(1, lo - 9); i <= Math.min(L.length - 1, lo + 11); i++) { const p = L[i - 1], ex = L[i][0] - p[0], ey = L[i][1] - p[1], l = ex * ex + ey * ey, t = clamp(((x - p[0]) * ex + (y - p[1]) * ey) / l), qx = x - p[0] - ex * t, qy = y - p[1] - ey * t, q = qx * qx + qy * qy; if (q < best) { best = q; d = Math.sqrt(q) * (ex * qy - ey * qx >= 0 ? 1 : -1); } }
    if (d < 1 || d > glow + 1) return 0;
    const D = G.DEPTH, ends = [C.mark(0), C.mark(C.last)].map((m, i) => ((x - m.p[0]) * -m.d[1] + (y - m.p[1]) * m.d[0]) * (i ? -1 : 1)), on = cov(ends[0]) * cov(ends[1]), s = cov(Math.abs(d - (D.stripe[0] + D.stripe[1]) / 2) - (D.stripe[1] - D.stripe[0]) / 2); if (s > 0.03) return on > 0.5 ? 104 + Math.round(15 * s) : 0;
    const white = cov(Math.abs(d - D.lit) - 1.7), light = d > D.glow[0] - 1 ? strong * Math.pow(clamp(1 - (d - D.glow[0]) / (glow - D.glow[0])), 1.4) : 0; return Math.round(100 * on * Math.max(white, light));
}
/** The two dark blades (204-255: how much of one) and, between them, how much of the phone's map is covered (0-204: none to all): a shadow along the blades, at the top and into the trim, more behind a widget. pure: no blades, and the map is gone where they would begin. */
const dusk = {};
function shade(rows, pure) {
    const S = G.SHADE, M = G.MAP, B = G.BLADE, C = G.ARC, J = dusk[pure ? 1 : 0] || (dusk[pure ? 1 : 0] = { w: S.w, h: S.h, at: 0, data: Buffer.alloc(S.w * S.h) }), out = J.data, end = Math.min(S.h, rows ? J.at + rows : S.h), mild = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
    for (; J.at < end; J.at++) for (let i = 0, j = J.at; i < S.w / 2; i++) {
        let n = 0; for (let k = 0; k < 4 && !pure; k++) { const x = S.x + (i + 0.25 + (k & 1) * 0.5) * S.cell, y = S.y + (j + 0.25 + (k >> 1) * 0.5) * S.cell, dx = x - C.c[0], dy = y - C.c[1]; if (y > B.top && y < B.bot && x < B.at(y)) { const a = (Math.atan2(dy, dx) + 2 * Math.PI) % (2 * Math.PI); if (a < 0.75 || a > 5.75 || dx * dx + dy * dy < Math.pow(C.rim(a), 2)) n += 0.25; } }
        const x = S.x + (i + 0.5) * S.cell, y = S.y + (j + 0.5) * S.cell, d = x - B.at(y), bend = Math.pow((960 - x) / 420, 2), low = pure ? 0 : S.edge * (1 - mild((y - 470) / 105));
        const open = d < 0 ? 0 : (low + (1 - low) * mild(d / S.reach)) * mild((y - S.top[0] - S.top[2] * bend) / S.top[1]) * mild((S.foot[0] - S.foot[2] * bend - y) / S.foot[1]);
        [x, G.W - x].forEach((x_, side) => { const o = S.dark.reduce((v, k) => v * (1 - k[4] * (1 - mild(Math.sqrt(Math.pow((x_ - k[0]) / k[2], 2) + Math.pow((y - k[1]) / k[3], 2))))), open); out[j * S.w + (side ? S.w - 1 - i : i)] = Math.round(Math.max(204 * (1 - o) * (n > 0 && n < 1 ? 1 - n : 1), 0) + (n === 1 ? 51 : n * 255)); });
    }
    return J;
}
let job = null;
function band(rows) {
    const A = G.ATLAS, J = job || (job = { w: A.w, h: A.h, at: 0, data: Buffer.alloc(A.w * A.h) }), N = G.TILES.reduce((n, t) => n + t.h, 0), end = Math.min(N, rows ? J.at + rows : N);
    for (; J.at < end; J.at++) { let y = J.at, k = 0; while (y >= G.TILES[k].h) y -= G.TILES[k++].h; const t = G.TILES[k]; for (let x = 0; x < t.w; x++) J.data[(t.to[1] + y) * A.w + t.to[0] + x] = level(G.ARC, t.x + x + 0.5, t.y + y + 0.5, G.DEPTH.glow[1], 0.48); }
    return J;
}
function small() { const R = G.SIDE, d = Buffer.alloc(R.w * R.h); for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) d[y * R.w + x] = level(G.FLANK, R.x + x + 0.5, R.y + y + 0.5, 52, 0.46); return { w: R.w, h: R.h, data: d }; }
const steps = (pure) => Array.from({ length: Math.ceil(G.TILES.reduce((n, t) => n + t.h, 0) / 20) }, () => () => band(20)).concat(Array.from({ length: Math.ceil(G.SHADE.h / 20) }, () => () => shade(20, pure)));
module.exports = { ink, flanks, band, small, shade, steps };
