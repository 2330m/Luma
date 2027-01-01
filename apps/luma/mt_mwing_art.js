'use strict';
/**
 * mt_mwing_art.js - the iD8 Road View design's glass, worked out once here instead of in every frame by the cluster's graphics. Pure, Node 8.
 *
 * One byte a pixel (a picture in full colour would take ten times the memory that is free beside another design): how far along a row of colours it is
 * (STOPS), from the black of the night over its light and the darker and lighter glass to the thin lines in it. The shader (mt_mwing_shaders.js
 * glass()) gets the same row. An edge is the place along the row whose colour is nearest to the mixture, so it stays smooth.
 *
 *   glass(name)        the sheet { data, w, h } of one of G.GLASS
 *   steps()            the same in pieces, each short
 */
const G = require('./mt_mwing_geom');

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), cov = (d) => clamp(0.5 - d), rgb = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rmax = (a, b, r) => { const x = Math.max(a + r, 0), y = Math.max(b + r, 0); return Math.min(-r, Math.max(a, b)) + Math.sqrt(x * x + y * y); };
const segd = (x, y, a, b) => { const ex = b[0] - a[0], ey = b[1] - a[1], qx = x - a[0], qy = y - a[1], t = clamp((qx * ex + qy * ey) / (ex * ex + ey * ey)); return Math.hypot(qx - ex * t, qy - ey * t); };

/** The night behind it (mt_mwing_shaders.js night()): black, the light of this side, where it is and how wide. */
const NIGHT = { base: rgb('#010203'), light: [rgb('#081a2b'), rgb('#24080c')], at: [[370, 345, 400, 250], [1560, 345, 360, 250]] };
/** The glass from its top over 58 % of its height to its foot; a thin line in it. */
const GLASS = [0, 1].map(() => G.BLUE.map(rgb)), LINE = [0, 1].map(() => rgb('#6ea6ea')), TOP = 138, HIGH = 446;
/** Where along a row its colours are: black, the night's light, the darkest glass, the lightest, a thin line in that. One row for each sheet: the lower ones have the foot's glass. */
const AT = [0, 0.38, 0.55, 0.82, 1], sideOf = (name) => (G.GLASS[name].x < 960 ? 0 : 1);
const STOPS = {}; Object.keys(G.GLASS).forEach((n) => { const s = sideOf(n), g = GLASS[s], light = G.GLASS[n].y < 300 ? g[0] : g[2]; STOPS[n] = [NIGHT.base, NIGHT.base.map((v, i) => v + NIGHT.light[s][i]), g[1], light, mix(light, LINE[s], 0.55)]; });
const colourAt = (S, v) => { for (let i = 1; i < 5; i++) if (v <= AT[i]) return mix(S[i - 1], S[i], (v - AT[i - 1]) / (AT[i] - AT[i - 1])); return S[4]; };
const ROW = {}; Object.keys(STOPS).forEach((n) => { ROW[n] = Array.from({ length: 256 }, (x, i) => colourAt(STOPS[n], i / 255)); });
/** The other side's light where the two meet, which reaches in a little (at the middle of its height it is a quarter stronger). */
const reach = (name) => { const o = 1 - sideOf(name), N = NIGHT.at[o], k = 0.75 * Math.exp(-Math.pow((960 - N[0]) / N[2], 2)); return NIGHT.light[o].map((v) => v * k); };
/** The place along the row that is nearest to a colour, 0..255. */
function nearest(name, c) { let best = 1e9, at = 0; const R = ROW[name]; for (let i = 0; i < 256; i++) { const q = R[i], a = q[0] - c[0], b = q[1] - c[1], d = q[2] - c[2], e = a * a + b * b + d * d; if (e < best) { best = e; at = i; } } return at; }
const glassAt = (s, y) => { const t = clamp((y - TOP) / HIGH), g = GLASS[s]; return mix(mix(g[0], g[1], smooth(0, 0.58, t)), g[2], smooth(0.58, 1, t)); };

/** How far a point (m: from the outside) is from the nearest panel of glass. */
function panels(s, m, y) {
    let d = 1e9;
    G.FACETS.forEach((q, n) => {
        const F = q[s]; if (y < F[0] - 2 || y > F[1] + 2) return; const h = F[1] - F[0], l = (F[3] - F[2]) / h, r = (F[5] - F[4]) / h;
        const a = (F[2] + (y - F[0]) * l - m) / Math.sqrt(1 + l * l), b = (m - F[4] - (y - F[0]) * r) / Math.sqrt(1 + r * r), t = F[0] - y, f = y - F[1];
        let e = Math.max(Math.max(rmax(a, t, F[6]), rmax(b, t, F[7])), Math.max(rmax(b, f, F[8]), rmax(a, f, F[9])));
        if (s && n === 2) e = rmax(e, (m - G.CUT.x + (y - G.CUT.y) * G.CUT.lean) * 0.92, G.CUT.r); d = Math.min(d, e);
    });
    return d;
}
const jobs = {};
/** rows: only so many more of them, so that a head unit has room between two pieces. */
function glass(name, rows) {
    const R = G.GLASS[name], s = sideOf(name), J = jobs[name] || (jobs[name] = { w: R.w, h: R.h, row: 0, data: Buffer.alloc(R.w * R.h) }), N = NIGHT.at[s], L = NIGHT.light[s], end = Math.min(R.h, rows ? J.row + rows : R.h);
    for (let j = J.row; j < end; j++) {
        const y = j + R.y + 0.5, g = glassAt(s, y), plain = nearest(name, g), by = (y - N[1]) / N[3], ky = Math.exp(-by * by);
        for (let i = 0; i < R.w; i++) {
            const x = i + R.x + 0.5, m = s ? 1920 - x : x, ax = (x - N[0]) / N[2], k = Math.exp(-ax * ax) * ky, d = panels(s, m, y), at = j * R.w + i;
            // half a step of grain in the night, or so dark a slope shows its steps
            if (d >= 0.5) { const q = 0.06711 * (x - 0.5) + 0.00584 * (y - 0.5), n = 52.9829 * (q - Math.floor(q)); J.data[at] = Math.floor(k * AT[1] * 255 + n - Math.floor(n)); continue; }
            const thin = Math.min(segd(m, y, G.SCRATCH[0][0], G.SCRATCH[0][1]), segd(m, y, G.SCRATCH[1][0], G.SCRATCH[1][1])), c = 0.55 * cov(thin - 0.4) * cov(d + 1);
            if (d <= -0.5 && c === 0) { J.data[at] = plain; continue; }
            J.data[at] = nearest(name, mix(mix(NIGHT.base.map((v, n) => v + L[n] * k), g, cov(d)), LINE[s], c));
        }
    }
    J.row = end; return J;
}
const steps = () => [].concat.apply([], Object.keys(G.GLASS).map((n) => Array.from({ length: Math.ceil(G.GLASS[n].h / 32) }, () => () => glass(n, 32))));
/* ---------------- the widgets' sheets ---------------- */
/** Two sheets of coverage in one, sixteen steps each (halves() in the shaders). */
function halves(low, high) { const o = Buffer.alloc(low.length); for (let i = 0; i < o.length; i++) o[i] = Math.round(low[i] / 17) + Math.round(high[i] / 17) * 16; return o; }
/** A car from above, drawn here: no car of anybody's. Up to a fifth: how much of the pixel it covers; above that: how light it is. at: middle, half its width, half its length. */
function car(r, at) {
    const out = Buffer.alloc(r.w * r.h), cx = at[0] - r.x, cy = at[1] - r.y, W = at[2], H = at[3];
    const round = (x, y, w, h, q) => { const a = Math.abs(x) - w + q, b = Math.abs(y) - h + q; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - q; };
    for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {
        const x = i + 0.5 - cx, y = j + 0.5 - cy, v = y / H, X = Math.abs(x); if (X > W + 8 || Math.abs(v) > 1.05) continue;
        // the body: a little narrower at its nose and its tail, and at its waist
        const w = W - 7 * smooth(0.62, 1, -v) - 5 * smooth(0.7, 1, v) - 2.2 * Math.exp(-(v - 0.05) * (v - 0.05) * 9), body = round(x, y, w, H, 21), mirror = round(X - W - 1, y + H * 0.30, 5.5, 3.2, 2.5), d = Math.min(body, mirror), c = cov(d); if (c <= 0) continue;
        let t = 0.80 - 0.34 * smooth(0.55, 1, X / w) + 0.10 * (1 - X / w); if (body > 0) t = 0.55;
        // glass: the windscreen, the rear one, the sides; the roof is the lightest
        const wide = W * (0.70 + 0.10 * clamp((-v - 0.10) * 3)), front = Math.max(Math.abs(v + 0.245 - 0.05 * (X / W) * (X / W)) * H - 15, X - wide - (-v - 0.245) * 40), back = Math.max(Math.abs(v - 0.50 + 0.04 * (X / W) * (X / W)) * H - 11, X - W * 0.66 + (v - 0.50) * 30), side = Math.max(Math.abs(X - W * 0.80) - 3.2, Math.abs(v - 0.12) * H - 36);
        const roof = Math.max(X - W * 0.62, Math.abs(v - 0.13) * H - 27); if (roof < 0) t = 0.94; const glass_ = Math.min(front, back, side); t = t * (1 - cov(glass_)) + 0.10 * cov(glass_);
        // the edges of the bonnet and the boot, the lamps
        const seam = Math.min(Math.abs(X - W * 0.55 - (v + 0.9) * 8) + (v < -0.42 && v > -0.90 ? 0 : 99), Math.abs(y - H * 0.74) + (X < W * 0.66 ? 0 : 99)); t *= 1 - 0.28 * cov(seam - 0.4);
        if (X > W * 0.46 && X < w - 4) { if (v < -0.90 && v > -0.955) t = 1; if (v > 0.925 && v < 0.96) t = 0.42; }
        out[j * r.w + i] = Math.round(255 * (c < 0.98 ? 0.2 * c : 0.2 + 0.8 * clamp(t)));
    }
    return out;
}
module.exports = { AT, STOPS, reach, glass, steps, halves, car };
