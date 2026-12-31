'use strict';
/**
 * mt_boomerang_art.js - what stands still in the Boomerang design, worked out once here instead of in every frame by the cluster's graphics:
 * the brackets' carbon, folds, ticks and edges, the wings' glass, the corner gauges' lines. The shaders (mt_boomerang_shaders.js) read it and
 * add only what moves: the fill, the needle, the shift marks. Colours chosen in the settings stay uniforms, so a new one draws nothing again.
 * Pure, Node 8. All pictures are RGBA, a pixel of them a pixel of the panel; the left side is worked out, the right one is its mirror.
 *
 *   bracket(right, { edrive, tails, shade }, words)   R: how light it is empty; G: filled; B: 0..127 how opaque, 128..255 how near the middle of the line along the groove, 5 px round it (solid there); A: how much of G has the fill's colour
 *   glass(shade)                                      a wing. R: the glass; G: its edge. With the map in it: at the right B is the edge, at the left G; A: how opaque, 0 to 0.5 at the right's edge, 0.5 to 1 at the left's, which is further out
 *   corner(right, zone, words)                        a corner gauge without a value, in its colours
 *   scale()                                           where its value goes. R: the fill, G: its bright line, B: how far inside of the edge, (e - 5) / 16; A: the grey sheen under it
 */
const G = require('./mt_boomerang_geom');

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), cov = (d) => (d > 0.5 ? 0 : d < -0.5 ? 1 : 0.5 - d), mix = (a, b, t) => a + (b - a) * t, frac = (v) => v - Math.floor(v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
const byte = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255));
const root = Math.sqrt, abs = Math.abs, hex = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255);

/* ---------------- the brackets ---------------- */
/* Both ends of the ribbon: from TOP up and from HEEL down its two edges are paths, that run on into the tails without a break. */
/* Worked out where the brackets were first measured, G.OUT further in than they stand now: SPINE and INNER are the edges there. */
const SPINE = [G.FORGED.spine[0] + G.OUT].concat(G.FORGED.spine.slice(1)), INNER = [G.FORGED.inner[0] + G.OUT].concat(G.FORGED.inner.slice(1));
/** The heights of the scale's marks. */
const MARKS = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => G.heightOf(i / G.STEPS));
const TOP = 108, HEEL = 588, CREASE = [674, 594, 694, 618], curve = (c, y) => G.forgedX(c, y);
const bezier = (a, b, c, d, n) => { const o = []; for (let j = 1; j <= n; j++) { const t = j / n, r = 1 - t; o.push([0, 1].map((k) => r * r * r * a[k] + 3 * r * r * t * b[k] + 3 * r * t * t * c[k] + t * t * t * d[k])); } return o; };
/** Points along an edge, and how far each is along it, from `zero` on. */
const path = (pts, zero) => { const at = [0]; for (let j = 1; j < pts.length; j++) at.push(at[j - 1] + root((pts[j][0] - pts[j - 1][0]) * (pts[j][0] - pts[j - 1][0]) + (pts[j][1] - pts[j - 1][1]) * (pts[j][1] - pts[j - 1][1]))); return { pts, at: at.map((v) => v - at[zero]) }; };
const down = (c, from, to, step) => { const o = []; for (let y = from; step > 0 ? y <= to : y >= to; y += step) o.push([curve(c, y), y]); return o; };
const ENDS = (() => {
    const S = SPINE, I = INNER, up = (c) => { const p = [curve(c, TOP), TOP], q = [curve(c, TOP - 1), TOP - 1]; return [p, (n) => [p[0] + (q[0] - p[0]) * n, TOP - n]]; }, so = up(S), si = up(I), foot = [curve(S, 604), 604], tip = [787, 69];
    const lead = down(S, 148, 109, -4).concat([so[0]]), leadIn = down(I, 148, 109, -4).concat([si[0]]), heel = down(S, 552, 596, 4), heelIn = down(I, 552, 586, 4);
    return {
        // the rail: over the 8 into a thin blade; round the heel, along the foot, and behind the 0 up again
        top: path(lead.concat(bezier(so[0], so[1](19), [714, 83.5], tip, 22)), lead.length - 1), topIn: path(leadIn.concat(bezier(si[0], si[1](14), [735, 86], tip, 18)), leadIn.length - 1),
        foot: path(heel.concat(bezier(heel[heel.length - 1], [foot[0] + 5.5, 612], [foot[0] + 12, 618], [foot[0] + 28, 618], 12), [[690, 618]], bezier([690, 618], [712, 618], [713, 596.5], [731, 582.6], 14), [[784, 541.7]]), heel.length - 1),
        footIn: path(heelIn.concat(bezier(heelIn[heelIn.length - 1], [674.5, 595], [675, 596], [684, 589], 6), [[760, 541]]), heelIn.length - 1),
    };
})();
/** [how far a point is from a path: more than 0 on its right side as one goes along it; how far along that is] */
function beside(P, x, y) {
    let best = 1e9, at = 0, side = 1; const p = P.pts;
    for (let j = 1; j < p.length; j++) {
        const ax = p[j - 1][0], ay = p[j - 1][1], ex = p[j][0] - ax, ey = p[j][1] - ay, qx = x - ax, qy = y - ay, t = clamp((qx * ex + qy * ey) / (ex * ex + ey * ey)), dx = qx - ex * t, dy = qy - ey * t, d = dx * dx + dy * dy;
        if (d < best - 1e-6) { best = d; at = P.at[j - 1] + (P.at[j] - P.at[j - 1]) * t; side = ex * qy - ey * qx < 0 ? -1 : 1; }
    }
    return [side * root(best), at];
}
/** How far from its middle the line's own field reaches, px. */
const WIRE = 5;
const bodies = {};      // two at most: they are large, and only wanted again when a look changes
/** rows: only so many more of them, so that a head unit has room between two pieces. One bracket without its numbers: per pixel its light empty and filled, the part of that in the fill's colour, all times its opacity; that; the side line; and how far inside the inner edge it is. */
function body(edrive, tails, rows) {
    const key = (edrive ? 'edrive' : 'revs') + (tails ? ' tails' : ''); if (!bodies[key]) { const old = Object.keys(bodies); if (old.length > 1) delete bodies[old[0]]; }
    const B = bodies[key] || (bodies[key] = { row: 0, d: new Float32Array(G.RECT_L.w * G.RECT_L.h * 6) }), R = G.RECT_L, end = Math.min(R.h, rows ? B.row + rows : R.h); if (B.row >= end) return B.d;
    const F = G.FORGED, S = SPINE, I = INNER, RX = R.x + G.OUT, W = R.w, d = B.d, from = edrive ? G.EDRIVE.zero : 0, L = G.LEN;
    for (let y = B.row; y < end; y++) {
        const qy = y + 0.5 + R.y, ts = qy - S[2], rs = root(ts * ts + S[4] * S[4]), xs = S[0] - S[3] * S[4] + S[1] * ts + S[3] * rs, ti = qy - I[2], xi = I[0] - I[3] * I[4] + I[1] * ti + I[3] * root(ti * ti + I[4] * I[4]);
        const end = qy < TOP ? 1 : qy > HEEL ? 2 : 0, tail = tails && (qy < TOP || qy > 540);
        const lean = S[1] + S[3] * ts / rs, c = 1 / root(1 + lean * lean), u = (F.foot - qy) / L, bend = 1 / (1 + (qy - G.BENDS) * (qy - G.BENDS) * 0.00005), ends = qy - F.y1;
        // the tick this row is at
        const low = u <= from, st = from <= 0 ? 1 / G.STEPS : low ? from * 0.5 : (1 - from) * 0.25, o = low ? 0 : from, at = from > 0 ? 0 : MARKS.reduce((m, v, j) => (abs(u - v) < abs(u - MARKS[m]) ? j : m), 0), near = from > 0 ? o + Math.floor((clamp(u) - o) / st + 0.5) * st : MARKS[at], ty = (u - near) * L;
        const reach = near < 0.001 || near > 0.999 ? 19 : (from > 0 ? Math.floor((near - o) / st + 0.5) : at) % 2 === 0 ? 29 : 17, wy = qy / 4, row = Math.floor(wy), across = abs(frac(wy) - 0.5);
        for (let x = 0; x < W; x++) d[(y * W + x) * 6 + 5] = 99;
        for (let x = Math.max(0, Math.floor(xs - 14 - RX)), last = tail || end ? W : Math.min(W, Math.ceil(xs + 150 - RX)); x < last; x++) {
            const qx = x + 0.5 + RX, n = qx - xs, p = (y * W + x) * 6; let a = 0, e = 0, f = 0, k = 0, l = 0, i = 99;
            // over what is there: ce while empty, cf when filled, in its own light
            const over = (ce, cf, m) => { const r = 1 - m; e = e * r + ce * m; f = f * r + cf * m; k *= r; l *= r; a = a * r + m; };
            if ((n > -14 && n < 150) || tail || end) {
                // s: how far inside of the rail; i: past the inner edge; run, runIn: how far along the end; w: 0 on the bracket, 1 on its tail, over a sharp fold at the foot, softly at the top
                let s = n * c, run = 0, w = 0, fold = -99; i = (qx - xi) * c;
                if (end || (tail && qx > 684)) {
                    const o = beside(end === 1 ? ENDS.top : ENDS.foot, qx, qy), r = beside(end === 1 ? ENDS.topIn : ENDS.footIn, qx, qy); run = Math.max(o[1], 0);
                    if (end === 1) { s = o[0]; i = r[0]; w = smooth(690, 730, qx); } else { s = -o[0]; i = -r[0]; fold = ((qx - CREASE[0]) * (CREASE[3] - CREASE[1]) - (qy - CREASE[1]) * (CREASE[2] - CREASE[0])) / 31.2; w = cov(-fold); }
                }
                const out = clamp((qx - 694) / 66), groove = end ? 14 - (end === 1 ? 11 : 12.4) * smooth(end === 1 ? 12 : 0, end === 1 ? 66 : 60, run) : w ? 1.6 : 14, bare = end ? smooth(0, 24, run) : w ? 1 : 0;
                if (s > -6 && i < 12 && qy < F.y1 + 2 && (tails || w < 1)) {
                    const q = Math.max(-s, i, ends), v = clamp((s - groove) / Math.max(s - groove - i, 1)), face = cov(groove - 1 - s) * cov(q + 1), lies = w < 1 && qy < F.foot + 1 && u < 1 ? 1 : 0;
                    if (q < 1.5) {
                        // the body's side: the dark groove
                        const g = mix(0.006, 0.120, clamp((s - 5) / 9)); over(g, g, cov(q));
                        // the face: three planes, folded where it bends; each falls away to the groove and catches light along its middle
                        const hi = u - 0.728 - 0.050 * v, lo = u - 0.268 - 0.062 * v;
                        // each plane is brightest at its lower fold and falls away upward, so that the folds are edges, not lines
                        const plane = mix(mix(0.74 + 0.40 * clamp(1 + hi * 3.2), 0.82 + 0.34 * clamp(1 + lo * 5), cov(lo * L)), 0.52 + 0.20 * clamp(hi * 5), cov(-hi * L));
                        // a channel: light runs along both its sides and sinks towards the middle
                        const left = Math.exp(-Math.max(s - 16, 0) * 0.075), right = Math.exp(-Math.max(-i - 3, 0) * 0.10), round = 0.70 + 0.06 * v + 0.46 * left + 0.62 * right, sheen = 0.60 * left * left * (0.55 + 0.45 * bend);
                        // three slots near the top
                        const slot = hi > 0 ? 1 - 0.42 * smooth(0.10, 0.45, v) * [0.905, 0.930, 0.955].reduce((m, h) => Math.max(m, cov(abs(u - h - 0.012 * v) * L - 2.2)), 0) : 1;
                        // carbon: tows of thread over and under each other, each one round
                        const wx = qx / 4, warp = (Math.floor(wx) + row) % 4 < 2, weave = (warp ? 0.018 : -0.016) + 0.030 * (0.5 - (warp ? abs(frac(wx) - 0.5) : across) * 2);
                        let b = (0.345 * plane * round + 0.180 * sheen * plane) * (1 + weave * 0.7);      // satin while it is empty: the weave comes out with the light
                        if (hi <= 0) b += 0.05 * clamp(1 + hi * L * 0.35); if (lo <= 0) b += 0.05 * clamp(1 + lo * L * 0.35);
                        if (end === 2 && qy > F.foot) b *= 0.62 + 0.5 * clamp((qy - F.foot) / 15);
                        // the tail: the same ribbon, turned: dark in the fold, lighter outward
                        if (w > 0) { const back = end === 1 ? 0.24 + 0.20 * out : 0.06 + 0.40 * smooth(0, 1, out) + 0.10 * Math.exp(-Math.max(s - 3, 0) * 0.25); b = mix(b, back * (1 + weave * 0.7), w); }
                        b = Math.max(b, 0) * slot; over(b, b, face);
                        // filled: a satin light on the same shape, bright along both sides
                        const lit = (0.20 + 0.72 * round + 0.16 * sheen) * (0.48 + 0.60 * plane) * slot * (1 + weave * 2), m = 0.92 * face * lies; f = f * (1 - m) + lit * m; k = k * (1 - m) + lit * m;
                        // the line along the groove, or the wire of the redline: only how near its middle is, so that the shader can make either of it
                        l = !lies ? 0 : end === 1 ? clamp(1 - abs(n * c - 14.7) / WIRE) : clamp(1 - abs(s - groove - 0.7) / WIRE) * (1 - bare);      // straight on up to the 8, where the rail bends already if (!lies) f = e;
                        // the line at 0, across the face
                        if (w < 1 && qy > F.foot - 3) over(0.80, 0.80, 0.9 * cov(abs(qy - F.foot) - 0.7) * face);
                        // the inner edge: a bevel, bright on its lip
                        e *= 1 - 0.30 * cov(abs(i + 4.6) - 1.8) * face * (1 - w);
                        const lip = cov(Math.max(abs(i + 1.5 - 0.6 * w) - 1.5 + 0.7 * w, q)) * (1 - 0.45 * w), low = 1 - 0.38 * clamp(-0.6 - i); over(mix(0.52, 1, bend) * low, mix(0.52, 1, Math.max(bend, 0.8 * lies)) * low, lip);
                        if (!lies) { f = e; k = 0; l = 0; }
                    }
                    // the ticks: blades that grow out of the rail, broad there and fine at their tip, lit from above, each over its own shadow
                    if (s > 1 && w < 0.5) {
                        const t = clamp((s - 3) / (reach - 3)), half = mix(2.9, 1.3, t) + 2.6 * clamp((8 - s) / 5) * clamp((8 - s) / 5), far = Math.max(s - reach, 0), h = root(far * far + ty * ty) - half, drop = root(far * far + (ty + 2.6) * (ty + 2.6)) - half;
                        if (drop < 3 || h < 1) { const line = l; over(0, 0, 0.62 * smooth(2.6, -1, drop)); l = line; const c = mix(0.62, 1, clamp(0.55 + ty / (half * 1.6))); over(c, c, cov(h)); }
                    }
                    // the silver rail that holds it: a rounded bar of metal. Its outer side falls away, its crest catches the light, its inner side is dark
                    // One bar from tip to tip, that thins out along the foot and into the blade over the 8
                    const foot = end ? smooth(end === 1 ? 6 : 14, end === 1 ? 118 : 44, run) : w ? 1 : 0, z = s - 0.5 * foot, half = mix(3.8, end === 1 ? 0.7 : 1.1, foot);
                    const t = clamp((z + 0.5 + half) / (2 * half)), crest = Math.max(1 - abs(t - 0.40) / 0.24, 0), shine = 0.88 + 0.12 * Math.max(bend, smooth(0.62, 0.95, u)) - 0.10 * smooth(0.45, 0.05, u);
                    const metal = (t < 0.26 ? mix(0.42, 0.88, t / 0.26) : t < 0.76 ? mix(0.88, 0.80, (t - 0.26) / 0.50) : mix(0.80, 0.26, (t - 0.76) / 0.24)) * shine + 0.12 * smooth(0, 1, crest);
                    const dull = 1 - (end === 1 ? 0.10 : 0.30) * foot, grows = w < 0.5 ? cov(abs(ty) - 4.2) * smooth(0.45, 0.85, t) * (1 - foot) : 0, m0 = mix(metal * dull, mix(0.66, 0.97, clamp(0.55 + ty / 6)), grows);      // where a tick grows out of it its dark side is open
                    over(m0, Math.min(m0 * 1.06, 1), cov(Math.max(abs(z + 0.5) - half, w > 0 && end !== 1 ? 549.5 - qy : -9, tails || end !== 2 ? -9 : i - 0.2)));
                }
            }
            // the tails are glass: they let more through outward, and end in a clean cut
            const thin = !end && !(tail && qx > 684) ? 1 : end === 1 ? (tails ? 1 - 0.45 * smooth(716, 780, qx) : 1 - smooth(716, 744, qx)) : qx > 690 ? (1 - 0.30 * smooth(700, 760, qx)) * cov(549 - qy) : 1; if (thin < 1) { e *= thin; f *= thin; k *= thin; l *= thin; a *= thin; }
            // a last streak of it beyond, all but gone
            if (tail && end !== 1 && qx > 690 && qy < 550) { const hi = 571 - (qx - 687) * 0.674, lo = 601 - (qx - 704) * 0.755; over(0.60, 0.60, 0.14 * cov(Math.max(hi - qy, qy - lo)) * clamp((790 - qx) / 40) * clamp((qy - 512) / 24)); }
            d[p] = e; d[p + 1] = f; d[p + 2] = k; d[p + 3] = a; d[p + 4] = l; d[p + 5] = i;
        }
    }
    B.row = end; return d;
}
/**
 * How bright its light lines may be, beside BMW's own strip (measured on a photo of BMW's look and one of Luma, December 2026): full only at the bend, fading towards
 * both ends. The dark of the face stays as it is, and so do the numbers, which BMW has as bright as these were.
 */
const calm = (v, most) => { const t = clamp((v - 0.30) / 0.45), s = t * t * (3 - 2 * t); return v * (1 - (1 - most) * s); };
const dimmed = (y) => { const d = clamp(Math.abs(y - 345) / 235); return 0.94 - 0.22 * d * d * (3 - 2 * d); };
/** words: the sheet with its numbers (one byte a pixel, already the right way round for this side). */
function bracket(right, look, words) {
    const R = G.RECT_L, F = G.FORGED, W = R.w, H = R.h, src = body(look.edrive, look.tails), out = Buffer.alloc(W * H * 4), T = words.data;
    const ink = (x, y) => (x < 0 || y < 0 ? 0 : T[y * W + x]);
    for (let y = 0; y < H; y++) {
        const qy = y + 0.5 + R.y;
        for (let x = 0; x < W; x++) {
            const sx = right ? W - 1 - x : x, p = (y * W + sx) * 6, o = (y * W + x) * 4, qx = sx + 0.5 + R.x + G.OUT; let e = src[p], f = src[p + 1], k = src[p + 2], a = src[p + 3], l = src[p + 4];
            const over = (c, m) => { const r = 1 - m; e = e * r + c * m; f = f * r + c * m; k *= r; l *= r; a = a * r + m; };
            if (a > 0.003) { const m = dimmed(qy); e = calm(e / a, m) * a; f = calm(f / a, m) * a; }
            // the numbers, and the shadow they throw to the right and down
            if (look.shade && (a > 0.02 || qy > 572)) { const m = (ink(x - 2, y - 3) + ink(x - 3, y - 3) + ink(x - 2, y - 4) + ink(x - 3, y - 4)) / 1020; const line = l; if (m > 0) over(0, 0.60 * m); l = line; }
            if (T[y * W + x]) over(0.984, (qx < 610 ? 0.7 : 1) * T[y * W + x] / 255);
            if (a < 0.003) continue;
            out[o] = byte(e / a); out[o + 1] = byte(f / a); out[o + 2] = l > 0.004 && a > 0.99 ? 127 + Math.round(clamp(l) * 128) : Math.round(clamp(a) * 127); out[o + 3] = f > 0.001 ? byte(k / f) : 0;
        }
    }
    return { data: out };
}

/* ---------------- the wings' glass ---------------- */
const glasses = {};
/**
 * The wing's outline: 1000 / its distance from the point AT, every 3 degrees from 27 (clockwise, 0 to the right). Between two of them a smooth curve runs;
 * a straight side is a sine here, so straight stays straight.
 */
const AT = [330, 352], RAYS = [1.996, 2.199, 2.395, 2.585, 2.767, 2.943, 3.11, 3.268, 3.418, 3.558, 3.688, 3.808, 3.918, 4.017, 4.105, 4.182, 4.248, 4.301, 4.343, 4.374, 4.392, 4.398, 4.392, 4.374, 4.347, 4.316, 4.288, 4.273, 4.275, 4.294, 4.33, 4.379, 4.437, 4.5, 4.565, 4.627, 4.679, 4.721, 4.751, 4.77, 4.777, 4.774, 4.762, 4.74, 4.708, 4.668, 4.618, 4.56, 4.496, 4.429, 4.366, 4.312, 4.273, 4.256, 4.263, 4.296, 4.351, 4.422, 4.503, 4.587, 4.667, 4.742, 4.81, 4.873, 4.929, 4.977, 5.017, 5.047, 5.067, 5.075, 5.071, 5.056, 5.031, 4.997, 4.954, 4.906, 4.854, 4.801, 4.749, 4.698, 4.649, 4.597, 4.539, 4.474, 4.401, 4.318, 4.227, 4.127, 4.017, 3.898, 3.771, 3.638, 3.501, 3.359, 3.211, 3.056, 2.895, 2.73, 2.56, 2.385, 2.207];
/** How far a point is outside of it. */
function wingEdge(x, y) {
    const a = x - AT[0], b = y - AT[1]; let v = Math.atan2(b, a) * 57.29578; v = Math.min(Math.max(((v < 0 ? v + 360 : v) - 27) / 3, 1), RAYS.length - 3.001);
    const i = Math.floor(v), t = v - i, o = RAYS[i - 1], p = RAYS[i], q = RAYS[i + 1], r = RAYS[i + 2], c = (q - o) / 2, e = o - 2.5 * p + 2 * q - 0.5 * r, g = 1.5 * (p - q) + (r - o) / 2;
    const k = (((g * t + e) * t + c) * t + p) / 1000, l = ((3 * g * t + 2 * e) * t + c) * 0.01909859; return (root(a * a + b * b) * k - 1) / root(k * k + l * l);
}
/** A row of the fine pattern in the glass, 9.5 px apart: a soft dark dot where two of them cross, and hardly a line between. */
const thread = (v) => { const u = Math.abs(v / 9.5 - Math.floor(v / 9.5) - 0.5) * 9.5; return clamp(1.9 - u * 0.85); };
function glass(shade) {
    const key = shade ? 1 : 0; if (glasses[key]) return glasses[key];
    const R = G.BACK.left, O = G.FORGED.outer, W = R.w, out = Buffer.alloc(W * R.h * 4);
    for (let y = 0; y < R.h; y++) {
        // lightest at the top, and towards the bracket it goes into a wide soft shadow, wider at the head and the foot
        const py = y + 0.5 + R.y, t = py - O[2], xo = O[0] - O[3] * O[4] + O[1] * t + O[3] * root(t * t + O[4] * O[4]), light = 0.84 + 0.16 * smooth(330, 150, py), dark = xo - 79 - 0.00065 * (py - 330) * (py - 330), across = thread(py), upper = smooth(420, 250, py);
        for (let x = 0; x < W; x++) {
            const px = x + 0.5 + R.x, o = (y * W + x) * 4; out[o + 3] = 255; if (px >= xo + 8) continue;
            const d = wingEdge(px, py), m = wingEdge(G.HUB - (G.HUB - px) * G.NARROW, py), near = shade ? smooth(48, -52, px - dark) : clamp((xo + 2 - px) / 10);
            const run = (0.36 + 0.22 * upper) * smooth(mix(532, 604, upper), mix(478, 535, upper), px);
            if (px < xo) {
                // the pattern is clearest along the edge and gone in the middle; the thin line round it fades before it meets the bracket
                if (d < 1.5) { out[o] = byte(light * near * (1 - (0.27 * across * thread(px) + 0.03 * (across + thread(px))) * smooth(-85, -14, d)) * cov(d)); out[o + 1] = byte(run * cov(abs(d) - 0.7)); }
                if (m < 1.5) out[o + 2] = byte(run * cov(abs(m) - 0.7));
            }
            // the map: all of the wing, up to its edge and to the bracket
            if (py >= 103) out[o + 3] = byte(1 - 0.5 * (cov(m + 1.4) + cov(d + 1.4)) * clamp((xo + 6 - px) / 16));
        }
    }
    return (glasses[key] = out);
}

/** Slanting bands of light in one colour, three tones of it: what lies on the wing while it waits for the phone's map (drawn like a song's cover: large, dim, fading out). */
function bands(colour) {
    const n = G.THUMB.px, out = Buffer.alloc(n * n * 4), c = hex(colour), tones = [[66, 104, 1.30], [104, 140, 0.90], [140, 178, 0.52]];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const u = x + (y - n / 2) * 0.55, o = (y * n + x) * 4; let k = 0.10; tones.forEach((t) => { k = mix(k, t[2] * (1.12 - 0.35 * y / n), cov(t[0] - u) * cov(u - t[1])); });
        for (let i = 0; i < 3; i++) out[o + i] = byte(c[i] * k + Math.max(k - 1.2, 0) * 0.35); out[o + 3] = 255;
    }
    return out;
}

/* ---------------- the corner gauges ---------------- */
const COLD = hex('#3f9bf0'), HOT = hex('#f0202c'), WHITE = [1, 1, 1], GREY = hex('#77747a'), PALE = hex('#f0eeec'), SHEEN = '#8b8a90', SOFT = hex(SHEEN), WARM = HOT.map((c) => c * 0.86),
    COLDS = [0.92, 0.74].map((k) => COLD.map((c) => c * k)), HOTS = [0.92, 0.74].map((k) => HOT.map((c) => c * k)), TOPLINE = hex('#ff5a3a'), MIDBAR = hex('#8f8c8a'), EDGELINE = hex('#cfc9c4'), REDLINE = hex('#ff3a2e'), REDTICK = hex('#ff4a34');
const dot = (x, y, p, d) => (x - p[0]) * d[0] + (y - p[1]) * d[1];
/** Where a point is: how far along the gauge's edge, and how far inside of it. */
function along(x, y) {
    const P = G.EDGE.parts, line = (q) => [q.s + dot(x, y, q.p, q.d), dot(x, y, q.p, q.n)], bend = (q) => { const a = x - q.c[0], b = y - q.c[1]; return [q.s + q.r * Math.atan2(a * q.d[0] + b * q.d[1], -(a * q.n[0] + b * q.n[1])), q.r - root(a * a + b * b)]; }, past = (q) => dot(x, y, q.p, q.d);
    return past(P[0]) < P[0].len ? line(P[0]) : past(P[2]) < 0 ? bend(P[1]) : past(P[2]) < P[2].len ? line(P[2]) : past(P[4]) < 0 ? bend(P[3]) : line(P[4]);
}
/** A bar's own axes: along it from its outer end, and under it. */
const axes = (x, y, o, m) => { const l = root(1 + m * m), a = x - o[0], b = y - o[1]; return [(a - b * m) / l, (a * m + b) / l]; };
const seg = (x, y, a, b) => { const ex = b[0] - a[0], ey = b[1] - a[1], qx = x - a[0], qy = y - a[1], t = clamp((qx * ex + qy * ey) / (ex * ex + ey * ey)); return root((qx - ex * t) * (qx - ex * t) + (qy - ey * t) * (qy - ey * t)); };
const POINTS = { one: G.edgePoint(1, 5.7), none: G.edgePoint(0, 5.7), above: G.edgePoint(0.512, 5.7), below: G.edgePoint(0.488, 5.7) };
/** One pixel: the grey sheen first, then all that lies over the fill. zone: up to where it is red (below 0: blue), from where on it is (2: nowhere). Returns how much the latter lets through. */
function gauge(x, y, zone, acc) {
    const g = along(x, y), e = g[1], len = G.Z1 - G.Z0, u = (g[0] - G.Z0) / len; let through = 1; acc[0] = acc[1] = acc[2] = acc[3] = 0;
    if (!(e > -3 && e < 90)) return null;
    const over = (c, a) => { if (a <= 0) return; const r = 1 - a; acc[0] = acc[0] * r + c[0] * a; acc[1] = acc[1] * r + c[1] * a; acc[2] = acc[2] * r + c[2] * a; acc[3] = acc[3] * r + a; through *= r; };
    const t = axes(x, y, [45.5, 406], 0.18), h = axes(x, y, [48, 512], 0.27), z = axes(x, y, [146, 564.5], 0.40), low = abs(zone[0]) > 0.0001, top = zone[1] <= 1, cold = zone[0] < 0 ? COLD : HOT, away = Math.max(e - 7, 0);
    const sheen = e < 6 ? 0 : 0.50 * cov(-t[1]) * cov(Math.min(z[1] + 1, x - 147)) * clamp(1 - z[0] * 0.021) * Math.exp(-away * away * 0.0011);
    over(SOFT, sheen); through = 1;
    // the three bars: a bright edge and a softer band, gone after some 45 px
    const a = clamp(1 - t[0] * 0.022) * cov(-t[0] + t[1] * 0.8), b = clamp(1 - h[0] * 0.020) * cov(-h[0]), d = clamp(1 - z[0] * 0.0195) * cov(-z[0]);
    over(top ? WARM : GREY, 0.85 * a * cov(abs(t[1] + 5) - 4.6)); over(top ? TOPLINE : PALE, a * cov(abs(t[1]) - 1.7));
    over(MIDBAR, 0.55 * b * cov(abs(h[1] - 4) - 2.8)); over(PALE, b * cov(abs(h[1]) - 1.8));
    over(low ? (zone[0] < 0 ? COLDS : HOTS)[z[1] <= 4 ? 0 : 1] : GREY, 0.95 * d * cov(abs(z[1] - 5.2) - 4.8)); over(low ? cold : PALE, d * cov(abs(z[1]) - 1.2));
    // the double line, open at the middle's notch, with a tick at each quarter
    const cutL = u - abs(zone[0]), cutH = zone[1] - u, gap = Math.max(low ? cov(abs(cutL) * len - 0.8) : 0, cov(abs(cutH) * len - 0.8)), w = Math.min(abs(u - 0.25), abs(u - 0.75)) * len;
    over(EDGELINE, cov(abs(e) - 1) * cov(Math.max(-g[0], g[0] - G.EDGE.len - 3)));
    const k = Math.min(Math.max(abs(e - 5.7) - 1.9, Math.max(-u, u - 1) * len, 1.1 - abs(u - 0.5) * len), Math.max(w - 1.5, abs(e - 9) - 4));
    over(low && cutL < 0 ? cold : cutH < 0 ? REDLINE : WHITE, cov(k) * (1 - gap));
    // the notches: how the line turns into each bar
    over(top ? REDTICK : WHITE, cov(Math.min(seg(x, y, POINTS.one, [45, 407.2]), seg(x, y, [40.4, 396.6], [47.5, 403.6])) - 1.6));
    over(WHITE, cov(Math.min(seg(x, y, POINTS.above, [50, 511.6]), seg(x, y, POINTS.below, [58, 509.8])) - 1.6));
    over(low ? cold : WHITE, cov(Math.min(seg(x, y, POINTS.none, [145.4, 564.8]), seg(x, y, [148.4, 573.2], [149.4, 564.6])) - 1.5));
    return { e, z, sheen, through };
}
const OFF = G.toPanel([0, 0]);
/** Every pixel of a corner's box, in the size the gauge was measured in. */
function eachPixel(work) { const R = G.CORNER; for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) work(x, y, (x + 0.5 + R.x - OFF[0]) / G.SCALE, (y + 0.5 + R.y - OFF[1]) / G.SCALE); }
function corner(right, zone, words) {
    const W = G.CORNER.w, out = Buffer.alloc(W * G.CORNER.h * 4), acc = [0, 0, 0, 0];
    eachPixel((x, y, qx, qy) => {
        gauge(qx, qy, zone, acc); const at = y * W + (right ? W - 1 - x : x), o = at * 4, t = words.data[at] / 255;
        const a = acc[3] * (1 - t) + t; if (a < 0.003) return;
        if (acc[3] > 0.003) { const v = Math.max(acc[0], acc[1], acc[2]) / acc[3], grey = Math.min(acc[0], acc[1], acc[2]) / acc[3] > v * 0.8, m = calm(v, grey ? 0.68 : 0.88) / Math.max(v, 0.001); for (let i = 0; i < 3; i++) acc[i] *= m; }
        for (let i = 0; i < 3; i++) out[o + i] = byte((acc[i] * (1 - t) + t) / a); out[o + 3] = byte(a);
    });
    return { data: out };
}
let scaleArt = null;
function scale() {
    if (scaleArt) return scaleArt;
    const W = G.CORNER.w, out = Buffer.alloc(W * G.CORNER.h * 4), acc = [0, 0, 0, 0];
    eachPixel((x, y, qx, qy) => {
        const g = gauge(qx, qy, [0, 2], acc), o = (y * W + x) * 4; if (!g) return;
        const r = -smax(G.FILL - g.e, g.z[1] + 7.5, 12), in_ = Math.max(r, 0), run = clamp(1 - g.z[0] * 0.021) * g.through;
        out[o] = byte(cov(-r) * Math.exp(-in_ * in_ * 0.0015) * run); out[o + 1] = byte(cov(abs(r) - 1.3) * run); out[o + 2] = byte((g.e - 5) / 16); out[o + 3] = byte(g.sheen);
    });
    return (scaleArt = out);
}
/** The large ones in pieces, each short. looks: the brackets' [edrive, tails]. */
const steps = (shade, looks) => [() => glass(shade), scale].concat([].concat.apply([], looks.map((l) => [0, 1, 2, 3, 4, 5, 6, 7].map(() => () => body(l[0], l[1], 71)))));
module.exports = { wingEdge, bands, WIRE, steps, bracket, body, glass, corner, scale, SHEEN };
