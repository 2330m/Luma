'use strict';
/**
 * mt_boomerang_geom.js - the Boomerang design's measures, in panel px (1920 x 720): the one source for its shaders, sheets, view and preview.
 * Pure, Node 8. The right side is the left one mirrored at x 960. The brackets' curves are Brackets' forged ones (mt_brackets_geom.js).
 */
const B = require('./mt_brackets_geom');

const W = 1920, FORGED = B.FORGED, LEN = FORGED.foot - FORGED.top;
const REV = { max: 8000, step: 1000 }, SPEED = { max: 160, step: 20 }, STEPS = 8;
const RECT_L = { x: 476, y: 66, w: 232, h: 512 }, RECT_R = { x: W - 708, y: 66, w: 232, h: 512 };
/** The scale's five numbers, from the foot up: where each stands (its middle, its baseline); and the words under the right one. */
const NUMBERS = [[663, 563], [629, 447], [594, 323], [631, 196], [668, 96]], UNDER = [541, 565];
/** A widget's box; c: its middle. */
const WING = { w: 320, y: 180, h: 208, c: [349, 1571] };
const wing = (i) => ({ x: WING.c[i] - WING.w / 2, y: WING.y, w: WING.w, h: WING.h });
const BAR = { w: 188, y: [229, 309] }, DIAL = { y: 268, r: 78, full: 0.8 }, CROSS = { y: 306, dx: 57, dy: [268, 342] }, THUMB = { size: 100, y: 188 }, LINE = { y: 366, w: 200 }, TURN = { y: 196, w: 150, h: 58 };
const ROWS = { w: 220, y: [218, 262, 306, 350] };
/**
 * A corner gauge, measured on two photos of BMW's own: its outer edge is a line, a wide bend, a line, a tighter bend and a line, from the foot of the scale
 * (right) round to its top. Exact, so that every line in it keeps its distance: e, px inside of the edge; s, px along it. The scale runs from Z0 to Z1.
 */
const EDGE = (() => {
    const p = [151.27, 578.8], L = [5, 66.64, 24.55], R = [95.51, 61.68], T = [1.0908, 1.1792]; let h = 3.0567, at = p, s = 0; const dir = (a) => [Math.cos(a), Math.sin(a)], go = (q, d, n) => [q[0] + d[0] * n, q[1] + d[1] * n], parts = [];
    [0, 1, 2].forEach((i) => {
        const d = dir(h); parts.push({ line: true, p: at, d, n: [-d[1], d[0]], s, len: L[i] }); at = go(at, d, L[i]); s += L[i];
        if (i < 2) { const n = dir(h + Math.PI / 2), c = go(at, n, R[i]); parts.push({ c, d, n, r: R[i], s, len: R[i] * T[i] }); h += T[i]; at = go(c, dir(h + Math.PI / 2), -R[i]); s += R[i] * T[i]; }
    });
    return { parts, len: s };
})();
const Z0 = 4, Z1 = EDGE.len - 7;
/** The point at u (0..1 of the scale), e px inside of the edge. */
function edgePoint(u, e) {
    const s = Z0 + (Z1 - Z0) * u, q = EDGE.parts.filter((x) => s < x.s + x.len)[0] || EDGE.parts[4], t = s - q.s;
    if (q.line) return [0, 1].map((k) => q.p[k] + q.d[k] * t + q.n[k] * e);
    const a = t / q.r; return [0, 1].map((k) => q.c[k] - (q.n[k] * Math.cos(a) - q.d[k] * Math.sin(a)) * (q.r - e));
}
/** How much the needle rises inward: steep at the foot, nearly level at the top. */
const rise = (u) => 0.17 + 0.23 * (1 - u) * (1 - u);
/** Where the fill's bright line runs; where the scale's three numbers stand (middle, baseline): short ones, and three digits. */
const FILL = 20.5, NUMS = { short: [[149, 545], [103, 497], [70, 429]], long: [[136, 545], [101, 501], [90, 435]] };
const CORNER = { x: 0, y: 386, w: 208, h: 204, icon: [33, 541], unit: [25, 519], value: [190, 440] }, CORNER_R = { x: W - 208, y: 386, w: 208, h: 204 };
const SIGN = B.SIGN, PLATE = { x: 324, y: 392 }, SIGN_RECT = { x: 316, y: 384, w: 76, h: 92 };
const MID = { big: [270, 118], line: 293, low: [375, 76] }, TAB = { w: 208, h: 45 }, RAIL = { y: 565, left: 268, right: 1652 };

module.exports = { W, GROUND: B.GROUND, FORGED, forgedX: B.forgedX, LEN, REV, SPEED, STEPS, RECT_L, RECT_R, NUMBERS, UNDER, WING, wing, BAR, DIAL, CROSS, THUMB, LINE, TURN, ROWS, EDGE, Z0, Z1, edgePoint, rise, FILL, NUMS, CORNER, CORNER_R, SIGN, PLATE, SIGN_RECT, MID, TAB, RAIL, WING_MAP: B.WING_MAP };
