'use strict';
/**
 * mt_gallery_art.js - the iD8 Focus design's glass, worked out once: dark panes with a warm light in them. One byte a pixel, a place along a row of colours (AT, ROW) that
 * the shader has as well: nothing, the dark, slate blue, brown, bronze, cream. Both wings use the one sheet, the right one mirrored. Pure, Node 8.
 *
 *   glass()    the sheet { data, w, h }; steps(): the same in pieces, each short
 */
const G = require('./mt_gallery_geom');

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), cov = (d) => clamp(0.5 - d), bell = (v) => Math.exp(-v * v);
/** Under CLEAR there is nothing, and it comes evenly up to there. */
const CLEAR = 0.05, AT = [0, 0.07, 0.24, 0.38, 0.60, 0.78, 1], ROW = [[3, 4, 7], [5, 6, 10], [20, 28, 44], [48, 42, 51], [106, 84, 76], [158, 116, 95], [240, 208, 180]];

/** A shape of straight edges as the distance to it, its round corners each as two edges together. */
function shape(pts) {
    const n = pts.length, cx = pts.reduce((a, q) => a + q[0] / n, 0), cy = pts.reduce((a, q) => a + q[1] / n, 0);
    const E = pts.map((q, i) => { const w = pts[(i + 1) % n], l = Math.hypot(w[0] - q[0], w[1] - q[1]); let x = (w[1] - q[1]) / l, y = -(w[0] - q[0]) / l, d = -(x * q[0] + y * q[1]); if (x * cx + y * cy + d > 0) { x = -x; y = -y; d = -d; } return [x, y, d]; }), R = pts.map((q) => q[2]);
    return (x, y) => { const e = E.map((q) => q[0] * x + q[1] * y + q[2]); let d = Math.max.apply(null, e); for (let i = 0; i < n; i++) if (R[i]) { const a = e[(i + n - 1) % n] + R[i], b = e[i] + R[i]; if (a > 0 && b > 0) d = Math.max(d, Math.hypot(a, b) - R[i]); } return d; };
}
/** The distance to a line through two points, positive at its right as one goes from the one to the other. */
const side = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = -(b[1] - a[1]) / l, y = (b[0] - a[0]) / l; return (px, py) => -((px - a[0]) * x + (py - a[1]) * y); };
const P = G.PANES, EDGE = side(P.warm[3], P.warm[2]), SLOT = side(P.large[5], P.large[4]), FLARE = side([604, 249], [455, 398]);
/** How far along the row each part is at a place. */
const LIT = {
    field: (x, y) => 0.075 + 0.055 * clamp((y - 150) / 420) + 0.47 * bell(EDGE(x, y) / 62) * bell((y - 520) / 74),
    upper: (x, y) => 0.20 + 0.10 * clamp((y - 150) / 180),
    large: (x, y) => 0.20 + 0.05 * clamp((y - 300) / 260) + 0.25 * bell(SLOT(x, y) / 92) * bell((y - 440) / 125) + 0.025 * cov(-FLARE(x, y)) * clamp((560 - y) / 200),
    warm: (x, y) => { const u = EDGE(x, y); return 0.36 + 0.30 * clamp((y - 285) / 170) * (1 - 0.35 * clamp((u - 60) / 90)) + 0.38 * bell((u - 2) / 56) * bell((y - 486) / 82) + 0.10 * bell((u - 40) / 60) * bell((y - 540) / 60) - 0.02 * cov(-FLARE(x, y)); },
};
const NAMES = ['upper', 'large', 'warm']; let job = null, parts = null;
function glass(rows) {
    const R = G.GLASS, J = job || (job = { w: R.w, h: R.h, row: 0, data: Buffer.alloc(R.w * R.h) }), S = parts || (parts = NAMES.map((n) => shape(P[n]))), end = Math.min(R.h, rows ? J.row + rows : R.h);
    for (let j = J.row; j < end; j++) for (let i = 0; i < R.w; i++) {
        const x = i + R.x + 0.5, y = j + R.y + 0.5; let d = 9, k = -1; for (let n = 0; n < 3; n++) { const e = S[n](x, y); if (e < d) { d = e; k = n; } }
        // the field reaches from under the band to the panes, and ends at their foot and a little above the first of them
        const left = EDGE(x, y) < 0 || y < 345, on = left && x < 480 && y < G.FOOT && x > G.inner(y) - 4 ? LIT.field(x, y) * clamp((y - 134) / 30) : 0;
        let v = on; if (d < 4) { const c = cov(d); if (c > 0) { let own = LIT[NAMES[k]](x, y); own += (k === 2 ? 0.16 * clamp((y - 330) / 90) + 0.05 : k === 0 ? 0.10 : 0.07) * cov(Math.abs(d + 1) - 0.9); v = on + (own - on) * c; } else if (k < 3 && d < 3.5 && x > 300) v = on * clamp((d - 0.5) / 3); }
        if (v <= 0) continue;
        const q = 0.06711 * (x - 0.5) + 0.00584 * (y - 0.5), g = 52.9829 * (q - Math.floor(q)); J.data[j * R.w + i] = Math.min(255, Math.floor(clamp(v) * 255 + g - Math.floor(g)));
    }
    J.row = end; return J;
}
const steps = () => Array.from({ length: Math.ceil(G.GLASS.h / 10) }, () => () => glass(10));
module.exports = { CLEAR, AT, ROW, shape, glass, steps };
