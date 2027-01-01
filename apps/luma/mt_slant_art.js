'use strict';
/**
 * mt_slant_art.js - the iD8 Sport design's wing of glass, worked out once here instead of in every frame by the cluster's graphics: panes, bands, bright edges and thin lines.
 * Pure, Node 8. As iD8 Road View's (mt_mwing_art.js) it is one byte a pixel, a place along a row of colours (AT, ROW) that the shader has as well: black, the
 * glass from dark to bright, its light band, and then the pink band from its top down.
 *
 *   wing()     the sheet { data, w, h }
 *   steps()    the same in pieces, each short
 */
const G = require('./mt_slant_geom');

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), cov = (d) => clamp(0.5 - d), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** Measured on the drawing. GLASS: at its brightest. */
const BLACK = [3, 3, 9], GLASS = [48, 106, 250], LIGHT = [72, 145, 254];
const ROW = [BLACK, GLASS, LIGHT, [159, 93, 219], [249, 64, 140], [232, 50, 113], [140, 55, 135], [34, 73, 172]], AT = [0, 0.50, 0.58, 0.64, 0.74, 0.84, 0.93, 1];
/** How far along the row the pink band is at a height. */
const PINK = [[154, 0.64], [215, 0.74], [320, 0.84], [415, 0.93], [530, 1]], pinkAt = (y) => { for (let i = 1; i < PINK.length; i++) if (y <= PINK[i][0]) return PINK[i - 1][1] + (PINK[i][1] - PINK[i - 1][1]) * (y - PINK[i - 1][0]) / (PINK[i][0] - PINK[i - 1][0]); return -1; };
const colourAt = (v) => { for (let i = 1; i < AT.length; i++) if (v <= AT[i]) return mix(ROW[i - 1], ROW[i], (v - AT[i - 1]) / (AT[i] - AT[i - 1])); return ROW[ROW.length - 1]; };
const LIST = Array.from({ length: 256 }, (x, i) => colourAt(i / 255));
function nearest(c) { let best = 1e9, at = 0; for (let i = 0; i < 256; i++) { const q = LIST[i], a = q[0] - c[0], b = q[1] - c[1], d = q[2] - c[2], e = a * a + b * b + d * d; if (e < best) { best = e; at = i; } } return at; }

/** A shape of straight edges as the distances to them, its round corners each as two edges together. */
function shape(pts) {
    const n = pts.length, cx = pts.reduce((a, q) => a + q[0] / n, 0), cy = pts.reduce((a, q) => a + q[1] / n, 0);
    const E = pts.map((q, i) => { const w = pts[(i + 1) % n], l = Math.hypot(w[0] - q[0], w[1] - q[1]); let x = (w[1] - q[1]) / l, y = -(w[0] - q[0]) / l, d = -(x * q[0] + y * q[1]); if (x * cx + y * cy + d > 0) { x = -x; y = -y; d = -d; } return [x, y, d]; }), R = pts.map((q) => q[2]);
    return (x, y) => { const e = E.map((q) => q[0] * x + q[1] * y + q[2]); let d = Math.max.apply(null, e); for (let i = 0; i < n; i++) if (R[i]) { const a = e[(i + n - 1) % n] + R[i], b = e[i] + R[i]; if (a > 0 && b > 0) d = Math.max(d, Math.hypot(a, b) - R[i]); } return d; };
}
const segd = (x, y, a, b) => { const ex = b[0] - a[0], ey = b[1] - a[1], qx = x - a[0], qy = y - a[1], t = clamp((qx * ex + qy * ey) / (ex * ex + ey * ey)); return Math.hypot(qx - ex * t, qy - ey * t); };
/** How bright each pane is at a place, 1: GLASS. */
const LIT = [(x, y) => (0.55 + 0.45 * clamp((x - 134) / 700)) * (1 - 0.24 * (1 - Math.abs(y - 372) / 218)), (x, y) => 1 - 0.14 * (y - 154) / 108, (x, y) => 0.74 + 0.27 * (y - 400) / 189, (x, y) => 0.78 + 0.22 * clamp((y - 227) / 340)];
const BOX = G.PANES.map((p) => { const X = p.map((q) => q[0]), Y = p.map((q) => q[1]); return [Math.min.apply(null, X) - 1, Math.max.apply(null, X) + 1, Math.min.apply(null, Y) - 1, Math.max.apply(null, Y) + 1]; });
let job = null, parts = null;
/** rows: only so many more of them, so that a head unit has room between two pieces. */
function wing(rows) {
    const R = G.WING, J = job || (job = { w: R.w, h: R.h, row: 0, data: Buffer.alloc(R.w * R.h) }), P = parts || (parts = G.PANES.map(shape)), B = G.BANDS, end = Math.min(R.h, rows ? J.row + rows : R.h), cos = Math.cos(Math.atan(G.LEAN));
    for (let j = J.row; j < end; j++) for (let i = 0; i < R.w; i++) {
        const x = i + R.x + 0.5, y = j + R.y + 0.5; let d = 9, k = 0; for (let n = 0; n < 4; n++) { const b = BOX[n]; if (x < b[0] || x > b[1] || y < b[2] || y > b[3]) continue; const e = P[n](x, y); if (e < d) { d = e; k = n; } }
        const at = j * R.w + i; if (d >= 0.5) continue;
        // the glass, a little brighter along its edge; half a step of grain, or so wide a slope shows its steps
        const q = 0.06711 * (x - 0.5) + 0.00584 * (y - 0.5), g = 52.9829 * (q - Math.floor(q)), grain = g - Math.floor(g), f = Math.min(1, LIT[k](x, y) + 0.13 * clamp(1 - Math.abs(d + 1.2) / 1.6));
        let v = f * AT[1], c = 1, own = v; const u = x + (y - 154) * G.LEAN;
        // a band runs along the row of colours into the glass it lies on
        if (k === 0) { const b = Math.abs(u - B.blue[0] - B.blue[1] / 2) - B.blue[1] / 2, e = Math.abs(u - B.pink[0] - B.pink[1] / 2) - B.pink[1] / 2, t = clamp((y - 154) / (B.blue[2] - 154)), p = pinkAt(y); if (b * cos < 0.5) { own = v + (AT[2] - v) * (1 - t * t); c = cov(b * cos); } else if (p > 0 && e * cos < 0.5) { own = p; c = cov(e * cos) * clamp((530 - y) / 90); } }
        let hair = 9; if (own === v || c === 1) for (let h = 0; h < G.HAIR.length; h++) { const l = G.HAIR[h], m = l[0][1] === l[1][1] ? 0 : 1; if (m ? y > l[0][1] - 1 && y < l[1][1] + 1 && Math.abs(x - l[0][0] - (l[1][0] - l[0][0]) * (y - l[0][1]) / (l[1][1] - l[0][1])) < 2 : Math.abs(y - l[0][1]) < 2) hair = Math.min(hair, segd(x, y, l[0], l[1])); }
        if (c === 1 && d <= -0.5 && hair > 1) { J.data[at] = Math.min(255, Math.floor(own * 255 + grain)); continue; }
        let col = mix(colourAt(v), colourAt(own), c); if (hair < 1) col = mix(col, [150, 185, 255], 0.22 * cov(hair - 0.5)); J.data[at] = nearest(mix(BLACK, col, cov(d)));
    }
    J.row = end; return J;
}
const steps = () => Array.from({ length: Math.ceil(G.WING.h / 10) }, () => () => wing(10));
module.exports = { BLACK, ROW, AT, LIST, wing, steps };
