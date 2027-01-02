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
/** A car from above, drawn here in flat faces with sharp edges: no car of anybody's. Up to a fifth: how much of the pixel it covers; above that: how light it is. at: middle, half its width, half its length. */
function car(r, at) {
    const out = Buffer.alloc(r.w * r.h), cx = at[0] - r.x, cy = at[1] - r.y, W = at[2], H = at[3];
    // one half of it, mirrored: each face a convex outline, clockwise, in halves of its width and its length (nose -1); the distance to it, px
    const face = (p) => { const q = p.map((v) => [v[0] * W, v[1] * H]), E = q.map((a, i) => { const b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l, a[0], a[1]]; }); return (x, y) => E.reduce((d, e) => Math.max(d, (x - e[2]) * e[0] + (y - e[3]) * e[1]), -1e9); };
    const body = face([[-1, -1.0], [0.84, -1.0], [0.91, -0.975], [0.935, -0.72], [1.0, -0.30], [1.0, 0.90], [0.965, 0.985], [0.90, 1.0], [-1, 1.0]]);
    const front = face([[-1, -0.405], [0.30, -0.402], [0.62, -0.385], [0.84, -0.345], [0.63, -0.105], [-1, -0.105]]), roof = face([[-1, -0.085], [0.60, -0.085], [0.565, 0.415], [-1, 0.415]]), back = face([[-1, 0.445], [0.565, 0.445], [0.60, 0.735], [-1, 0.735]]);
    const side = face([[0.90, -0.285], [0.925, -0.02], [0.905, 0.40], [0.72, 0.395], [0.70, -0.02]]), flank = face([[0.80, -1.0], [1.1, -1.0], [1.1, -0.34], [0.90, -0.34]]), tail = face([[-1, 0.925], [1.1, 0.895], [1.1, 1.1], [-1, 1.1]]), hip = face([[0.91, 0.42], [1.1, 0.42], [1.1, 0.90], [0.84, 0.90]]);
    for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {
        const x0 = i + 0.5 - cx, x = Math.abs(x0), y = j + 0.5 - cy, v = y / H; if (x > W + 2 || Math.abs(v) > 1.02) continue;
        const c = cov(body(x, y)); if (c <= 0) continue;
        let t = 0.60 - 0.05 * v; const lay = (d, tone) => { const a = cov(d); t = t * (1 - a) + tone * a; };
        lay(flank(x, y), 0.43); lay(hip(x, y), 0.45); lay(tail(x, y), 0.34);
        // the lid's edge, three slats in the bonnet
        lay(Math.abs(y - 0.90 * H + 0.03 * x) - 0.3, 0.80); [-0.80, -0.765, -0.73].forEach((q) => lay(Math.max(Math.abs(y - q * H) - 0.75, x - W * 0.19), 0.30));
        // the glass in its light frame; on the roof the sky, from one corner to the other
        lay(front(x, y) - 1.6, 0.86); lay(front(x, y), 0.13 + 0.10 * clamp((v + 0.40) * 3)); lay(back(x, y) - 1.6, 0.80); lay(back(x, y), 0.15); lay(side(x, y) - 1.2, 0.74); lay(side(x, y), 0.14);
        lay(roof(x, y), (0.66 + 0.16 * clamp(0.5 + (x0 + y * 0.55 - 8) * 0.5)) - 0.05 * v);
        out[j * r.w + i] = Math.round(255 * (c < 0.98 ? 0.2 * c : 0.2 + 0.8 * clamp(t)));
    }
    return out;
}
module.exports = { AT, STOPS, reach, glass, steps, halves, car };
