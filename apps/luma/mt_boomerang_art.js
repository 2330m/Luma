'use strict';
/**
 * mt_boomerang_art.js - what stands still in the Boomerang design, worked out once here instead of in every frame by the cluster's graphics:
 * the brackets' carbon, folds, ticks and edges, the wings' glass, the corner gauges' lines. The shaders (mt_boomerang_shaders.js) read it and
 * add only what moves: the fill, the needle, the shift marks. Colours chosen in the settings stay uniforms, so a new one draws nothing again.
 * Pure, Node 8. All pictures are RGBA, a pixel of them a pixel of the panel; the left side is worked out, the right one is its mirror.
 *
 *   bracket(right, { edrive, tails, shade }, words)   R: how light it is empty; G: filled; B: 0..127 how opaque, 128..255 the fill's side line; A: how much of G has the fill's colour
 *   glass(shade)                                      a wing. R: the glass; G: its edge. With the map in it: B: its edge, A: how opaque
 *   corner(right, zone, words)                        a corner gauge without a value, in its colours
 *   scale()                                           where its value goes. R: the fill, G: its bright line, B: how far inside of the edge, (e - 5) / 16; A: the grey sheen under it
 */
const G = require('./mt_boomerang_geom');

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), cov = (d) => (d > 0.5 ? 0 : d < -0.5 ? 1 : 0.5 - d), mix = (a, b, t) => a + (b - a) * t, frac = (v) => v - Math.floor(v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
const byte = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255));
const root = Math.sqrt, abs = Math.abs;

/* ---------------- the brackets ---------------- */
/** How far inside of two edges that meet in a round corner. */
const heel = (a, b) => { const x = G.HEEL - a, y = G.HEEL - b; return x > 0 && y > 0 ? G.HEEL - root(x * x + y * y) : Math.min(a, b); };
const bodies = {};      // two at most: they are large, and only wanted again when a look changes
/** rows: only so many more of them, so that a head unit has room between two pieces. One bracket without its numbers: per pixel its light empty and filled, the part of that in the fill's colour, all times its opacity; that; the side line; and how far inside the inner edge it is. */
function body(edrive, tails, rows) {
    const key = (edrive ? 'edrive' : 'revs') + (tails ? ' tails' : ''); if (!bodies[key]) { const old = Object.keys(bodies); if (old.length > 1) delete bodies[old[0]]; }
    const B = bodies[key] || (bodies[key] = { row: 0, d: new Float32Array(G.RECT_L.w * G.RECT_L.h * 6) }), R = G.RECT_L, end = Math.min(R.h, rows ? B.row + rows : R.h); if (B.row >= end) return B.d;
    const F = G.FORGED, S = F.spine, I = F.inner, W = R.w, d = B.d, from = edrive ? G.EDRIVE.zero : 0, L = G.LEN;
    for (let y = B.row; y < end; y++) {
        const qy = y + 0.5 + R.y, ts = qy - S[2], rs = root(ts * ts + S[4] * S[4]), xs = S[0] - S[3] * S[4] + S[1] * ts + S[3] * rs, ti = qy - I[2], xi = I[0] - I[3] * I[4] + I[1] * ti + I[3] * root(ti * ti + I[4] * I[4]);
        let up = Math.max(F.top + 6 - qy, 0) / 26; const bow = -up * 5.4, under = F.sole - qy; up *= up;
        const lean = S[1] + S[3] * ts / rs + bow, c = 1 / root(1 + lean * lean), u = (F.foot - qy) / L, bend = 1 / (1 + (qy - G.BENDS) * (qy - G.BENDS) * 0.00005), ends = Math.max(F.y0 - qy, qy - F.y1);
        // the tick this row is at
        const low = u <= from, st = from <= 0 ? 1 / G.STEPS : low ? from * 0.5 : (1 - from) * 0.25, o = low ? 0 : from, near = o + Math.floor((clamp(u) - o) / st + 0.5) * st, ty = (u - near) * L;
        const reach = near < 0.001 || near > 0.999 ? 16 : Math.floor((near - o) / st + 0.5) % 2 === 0 ? 29 : 17, wy = qy / 3, row = Math.floor(wy), across = abs(frac(wy) - 0.5);
        const tail = tails && qy < 100; for (let x = 0; x < W; x++) d[(y * W + x) * 6 + 5] = 99;
        for (let x = Math.max(0, Math.floor(xs - 14 - R.x)), last = tail ? W : Math.min(W, Math.ceil(xs + 150 - R.x)); x < last; x++) {
            const qx = x + 0.5 + R.x, n = qx - xs, p = (y * W + x) * 6; let a = 0, e = 0, f = 0, k = 0, l = 0, i = 99;
            // over what is there: ce while empty, cf when filled, in its own light
            const over = (ce, cf, m) => { const r = 1 - m; e = e * r + ce * m; f = f * r + cf * m; k *= r; l *= r; a = a * r + m; };
            if (n > -14 && n < 150) {
                // inside of the rail, which turns a round corner at the foot and closes it; and past the inner edge
                const s = heel((n - 78 * up) * c, under); i = (qx - xi - 40 * up) * c;
                if (s > -6 && i < 12 && qy > F.y0 - 2 && qy < F.y1 + 2) {
                    const q = Math.max(-s, i, ends), v = clamp((s - 14) / Math.max(s - 14 - i, 1)), face = cov(13 - s) * cov(q + 1);
                    if (q < 1.5) {
                        // the body's side: the dark groove
                        const g = mix(0.006, 0.120, clamp((s - 5) / 9)); over(g, g, cov(q));
                        // the face: three planes, folded where it bends; each falls away to the groove and catches light along its middle
                        const hi = u - 0.728 - 0.050 * v, lo = u - 0.268 - 0.062 * v;
                        // each plane is brightest at its lower fold and falls away upward, so that the folds are edges, not lines
                        const plane = mix(mix(0.74 + 0.40 * clamp(1 + hi * 3.2), 0.82 + 0.34 * clamp(1 + lo * 5), cov(lo * L)), 0.52 + 0.20 * clamp(hi * 5), cov(-hi * L));
                        // a channel: light runs along both its sides and sinks towards the middle
                        const left = Math.exp(-Math.max(s - 16, 0) * 0.075), right = Math.exp(-Math.max(-i - 3, 0) * 0.10), round = 0.70 + 0.06 * v + 0.52 * left + 0.34 * right, sheen = 0.60 * left * left * (0.55 + 0.45 * bend);
                        // three slots near the top
                        const slot = hi > 0 ? 1 - 0.42 * smooth(0.10, 0.45, v) * [0.905, 0.930, 0.955].reduce((m, h) => Math.max(m, cov(abs(u - h - 0.012 * v) * L - 2.2)), 0) : 1;
                        // carbon: tows of thread over and under each other, each one round
                        const tow = frac(((qx + qy * 0.30) / 3 + row) * 0.25), warp = tow >= 0.5, weave = (warp ? 0.024 : -0.016) + 0.030 * (0.5 - (warp ? abs(frac(tow * 2) - 0.5) : across) * 2);
                        let b = 0.325 * plane * round + 0.639 * 0.30 * sheen * plane + weave * (0.30 + 0.70 * round) * 0.85;
                        if (hi <= 0) b += 0.05 * clamp(1 + hi * L * 0.35); if (lo <= 0) b += 0.05 * clamp(1 + lo * L * 0.35);
                        b = Math.max(b, 0) * slot; over(b, b, face);
                        // filled: a satin light on the same shape, bright along both sides
                        const lit = (0.20 + 0.72 * round + 0.16 * sheen) * (0.48 + 0.60 * plane) * slot + weave * 0.35, m = 0.92 * face; f = f * (1 - m) + lit * m; k = k * (1 - m) + lit * m;
                        const side = cov(Math.max(abs(s - 14.7) - 1.7, q)); f = f * (1 - side) + side; k *= 1 - side; l = side; e = e * (1 - side) + side * (0.66 + 0.22 * bend);
                        // the inner edge: a bevel, bright on its lip
                        e *= 1 - 0.30 * cov(abs(i + 4.6) - 1.8) * face;
                        const lip = cov(Math.max(abs(i + 1.5) - 1.5, q)), low = 1 - 0.38 * clamp(-0.6 - i); over(mix(0.52, 1, bend) * low, mix(0.52, 1, Math.max(bend, 0.8)) * low, lip);
                    }
                    // the ticks: blades that grow out of the rail, broad there and fine at their tip, lit from above, each over its own shadow
                    if (s > 1 && near > 0.001) {      // at 0 the silver line turns with the rail: it is the tick
                        const t = clamp((s - 3) / (reach - 3)), half = mix(3.1, 1.3, t), far = Math.max(s - reach, 0), h = root(far * far + ty * ty) - half, drop = root(far * far + (ty + 2.6) * (ty + 2.6)) - half;
                        if (drop < 3 || h < 1) { over(0, 0, 0.62 * smooth(2.6, -1, drop)); const c = mix(0.62, 1, clamp(0.55 + ty / (half * 1.6))); over(c, c, cov(h)); }
                    }
                    // the silver rail that holds it: a rounded bar of metal. Its outer side falls away, its crest catches the light, its inner side is dark
                    // It is made of plates: each begins a little further out than the last one ended, with a dark cut between them, right under its tick. Along the foot it thins out
                    const plate = near > 0.001 && near < 0.999 ? ty : 99, along = from <= 0 ? frac(clamp(u) * G.STEPS) : 0.5, z = s + (qy < F.foot ? 2.4 * (0.5 - along) : 1.2), foot = qy > F.foot ? clamp((qx - xs - 34) / 60) : 0, half = 4.5 - 2.2 * foot;
                    const t = clamp((z + 0.5 + half) / (2 * half)), crest = Math.max(1 - abs(t - 0.40) / 0.24, 0), shine = 0.88 + 0.12 * Math.max(bend, smooth(0.62, 0.95, u)) - 0.10 * smooth(0.45, 0.05, u);
                    const metal = (t < 0.30 ? mix(0.50, 0.92, t / 0.30) : t < 0.72 ? mix(0.92, 0.84, (t - 0.30) / 0.42) : mix(0.84, 0.34, (t - 0.72) / 0.28)) * shine + 0.22 * smooth(0, 1, crest);
                    const cut = 1 - 0.85 * cov(abs(plate + 4.4) - 0.9), dull = (1 - 0.35 * foot) * cut; over(metal * dull, Math.min(metal * 1.06, 1) * dull, (tails && qy <= 100 ? 1 - smooth(686, 716, qx) : 1) * cov(Math.max(abs(z + 0.5) - half, F.y0 + 3.5 - qy, qy - F.y1 + 1, qy > F.foot ? i - 0.2 : -9)));
                }
            }
            // over the 8 the bracket itself runs out softly
            if (qy < 100 && qx > 716) { const m = 1 - smooth(716, 744, qx); e *= m; f *= m; k *= m; l *= m; a *= m; }
            // the tail at the top: a thin blade of glass that the white edge runs out into
            if (tail && qx > 688) {
                const hi = 88 - (qx - 692) * 0.196, lo = 98 - (qx - 700) * 0.337, t = clamp((qx - 690) / 94);
                over(0.847, 0.847, cov(Math.max(hi - qy, qy - lo)) * smooth(0, 0.15, t) * mix(0.60, 0.34, t));
                if (qx <= 784) over(1, 1, cov(abs(qy - hi) - mix(1.6, 0.4, t)) * smooth(690, 704, qx) * (1 - t * 0.5));
            }
            d[p] = e; d[p + 1] = f; d[p + 2] = k; d[p + 3] = a; d[p + 4] = l; d[p + 5] = i;
        }
    }
    B.row = end; return d;
}
/** words: the sheet with its numbers (one byte a pixel, already the right way round for this side). */
function bracket(right, look, words) {
    const R = G.RECT_L, F = G.FORGED, W = R.w, H = R.h, src = body(look.edrive, look.tails), out = Buffer.alloc(W * H * 4), T = words.data;
    const ink = (x, y) => (x < 0 || y < 0 ? 0 : T[y * W + x]);
    for (let y = 0; y < H; y++) {
        const qy = y + 0.5 + R.y;
        for (let x = 0; x < W; x++) {
            const sx = right ? W - 1 - x : x, p = (y * W + sx) * 6, o = (y * W + x) * 4, i = src[p + 5], qx = sx + 0.5 + R.x; let e = src[p], f = src[p + 1], k = src[p + 2], a = src[p + 3], l = src[p + 4];
            const over = (c, m) => { const r = 1 - m; e = e * r + c * m; f = f * r + c * m; k *= r; l *= r; a = a * r + m; };
            // the numbers, and the shadow they throw to the right and down
            if (look.shade && (a > 0.02 || qy > 572) && i > -30) { const m = (ink(x - 2, y - 3) + ink(x - 3, y - 3) + ink(x - 2, y - 4) + ink(x - 3, y - 4)) / 1020; if (m > 0) over(0, 0.60 * m); }
            if ((i > -14 || qy > F.y1 + 1 || qx < 610) && T[y * W + x]) over(0.984, (qx < 610 ? 0.7 : 1) * T[y * W + x] / 255);
            if (a < 0.003) continue;
            out[o] = byte(e / a); out[o + 1] = byte(f / a); out[o + 2] = l > 0.004 && a > 0.99 ? 127 + Math.round(clamp(l) * 128) : Math.round(clamp(a) * 127); out[o + 3] = f > 0.001 ? byte(k / f) : 0;
        }
    }
    return { data: out };
}

/* ---------------- the wings' glass ---------------- */
const glasses = {};
const wingEdge = (x, y) => smax(smax((133.9 - 0.122 * (x - 350) - y) * 0.9926, (206 - x) * 0.716 + (221.9 - y) * 0.698, 62.9), smax((180 - x) * 0.8324 + (y - 474.5) * 0.5542, y - 578.9, 47.7), 91);
function glass(shade) {
    const key = shade ? 1 : 0; if (glasses[key]) return glasses[key];
    const R = G.BACK.left, O = G.FORGED.outer, W = R.w, out = Buffer.alloc(W * R.h * 4);
    for (let y = 0; y < R.h; y++) {
        const py = y + 0.5 + R.y, t = py - O[2], xo = O[0] - O[3] * O[4] + O[1] * t + O[3] * root(t * t + O[4] * O[4]), high = clamp(1 - abs(py - 345) / 330), wide = 34 + 34 * smooth(20, 230, abs(py - 325)), top = clamp((330 - py) / 200), tall = 0.16 + 0.62 * clamp(abs(py - 380) / 200);
        for (let x = 0; x < W; x++) {
            const px = x + 0.5 + R.x, o = (y * W + x) * 4; out[o + 3] = 255; if (px >= xo + 8) continue;
            const d = wingEdge(px, py), m = wingEdge(G.HUB - (G.HUB - px) * G.NARROW, py), near = shade ? smooth(wide, wide + 38, xo - px) : clamp((xo + 2 - px) / 10), run = tall * clamp((640 - px) / 160) * near;
            if (px < xo) {
                // dark glass, lighter towards the bracket, with a fine weave that is clearest at the top; its edge is all but gone at the outer end
                if (d < 1.5) { const mesh = 0.10 * (px % 4 >= 3 || py % 4 >= 3 ? 1 : 0) * top; out[o] = byte((0.30 + 0.70 * high) * near * (shade ? mix(0.12, 1, smooth(130, 480, px)) : mix(0.35, 1, clamp((px - 110) / 330))) * (1 - mesh * 2.5) * cov(d)); out[o + 1] = byte(run * cov(abs(d + 1.2) - 1.1)); }
                if (m < 1.5) out[o + 2] = byte(run * cov(abs(m + 1.2) - 1.1));
            }
            // the map: all of the wing, up to its edge and to the bracket
            if (py >= 103) out[o + 3] = byte(1 - cov(m + 2.6) * clamp((xo + 6 - px) / 16));
        }
    }
    return (glasses[key] = out);
}

/* ---------------- the corner gauges ---------------- */
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255), COLD = hex('#3f9bf0'), HOT = hex('#f0202c'), WHITE = [1, 1, 1], GREY = hex('#77747a'), PALE = hex('#f0eeec'), SHEEN = '#8b8a90', SOFT = hex(SHEEN), WARM = HOT.map((c) => c * 0.86),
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
module.exports = { steps, bracket, body, glass, corner, scale, SHEEN };
