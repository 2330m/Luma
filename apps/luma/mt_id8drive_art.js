'use strict';
/**
 * mt_id8drive_art.js - the strip of glass inside of iD8 Drive's wings, worked out once: dark, with a warm light along its inner side that goes down into brown. One byte a pixel,
 * a place along a row of colours (AT, ROW) that the shader has as well. Both wings use the one sheet, the right one mirrored. Pure, Node 8.
 *
 *   glass()    the sheet { data, w, h }; steps(): the same in pieces, each short
 */
const G = require('./mt_id8drive_geom');
const { shape } = require('./mt_gallery_art');

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), cov = (d) => clamp(0.5 - d), bell = (v) => Math.exp(-v * v);
const CLEAR = 0.05, AT = [0, 0.08, 0.28, 0.48, 0.68, 0.84, 1], ROW = [[2, 3, 5], [14, 15, 23], [34, 29, 38], [84, 48, 49], [150, 106, 84], [206, 176, 146], [250, 232, 206]];
let job = null, parts = null;
function glass(rows) {
    const R = G.GLASS, J = job || (job = { w: R.w, h: R.h, row: 0, data: Buffer.alloc(R.w * R.h) }), S = parts || (parts = [shape(G.PANES.upper), shape(G.PANES.lower)]), end = Math.min(R.h, rows ? J.row + rows : R.h);
    for (let j = J.row; j < end; j++) for (let i = 0; i < R.w; i++) {
        const x = i + R.x + 0.5, y = j + R.y + 0.5, n = G.inner(y), a = S[0](x, y), b = S[1](x, y), low = b < a, d = Math.max(low ? b : a, (n + 1.5 - x) * 0.85); if (d >= 0.5) continue;
        // u: how far from the line, 0, to the inner side, 1
        const u = clamp((x - n) / Math.max(G.edge(y) - n, 1));
        let v = low ? 0.10 + 0.84 * bell((u - 0.80) / 0.42) * (1 - clamp((y - 318) / 250)) * clamp(0.72 + (y - 290) / 120) + 0.10 * u * clamp((567 - y) / 60) : 0.10 + 0.05 * u + 0.52 * bell((y - 312) / 46) * bell((u - 0.55) / 0.5);
        // a fine bright edge along the inner side
        if (u > 0.8) v += (low ? 0.26 : 0.34) * cov(Math.abs(d + 1) - 0.7) * clamp((560 - y) / 160) * clamp((y - 130) / 90);
        const q = 0.06711 * (x - 0.5) + 0.00584 * (y - 0.5), g = 52.9829 * (q - Math.floor(q)); J.data[j * R.w + i] = Math.min(255, Math.floor(clamp(v) * cov(d) * 255 + g - Math.floor(g)));
    }
    J.row = end; return J;
}
const steps = () => Array.from({ length: Math.ceil(G.GLASS.h / 20) }, () => () => glass(20));
module.exports = { CLEAR, AT, ROW, glass, steps };
