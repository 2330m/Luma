'use strict';
/**
 * mt_msport_geom.js - the iD7 M-Sport design's measures, in panel px (1920 x 720): traced from its owner's drawing (January 2027, 2576 x 966), a little smaller, so that the dash hides
 * nothing of the outer gauges. Everything is given for the left side; the right one is the same mirrored about the middle. Pure, Node 8.
 *
 *   ARC, FLANK        two curves: pose(at) -> { p, q, n, a }: the needle at a place on the scale (at counts the marks of TICKS): its outer and inner end, across it, its angle about `c`
 *   SCALES            the marks of a scale, where on the curve they stand (`at`), how many small ticks between; placeOf(v, S): a value's place
 */
const W = 1920, K = 0.955, PIC = 966 / 720, mirror = (x) => W - x;
/** From the drawing's px to the panel's. */
const at = (x, y) => [960 + (x / PIC - 960) * K, 645 - (650 - y / PIC) * K], all = (L) => L.map((q) => at(q[0], q[1]));
const num = (v) => typeof v === 'number' && isFinite(v), D2 = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t, angle = (x, y) => { const a = Math.atan2(y, x); return a < 0 ? a + 2 * Math.PI : a; };
const along = (X, Y, x) => { let i = 1; while (i < X.length - 1 && X[i] < x) i++; const t = Math.max(0, Math.min(1, (x - X[i - 1]) / (X[i] - X[i - 1]))); return Y[i - 1] + (Y[i] - Y[i - 1]) * t; };
/** A smooth line through points, in short steps. */
function smooth(p, n) { const o = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let j = 0; j < n; j++) { const t = j / n, q = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); o.push([q(0), q(1)]); } } o.push(p[p.length - 1]); return o; }
/**
 * line: the rail from the foot of 0 on; c: what the angles are counted about, from the right, clockwise; ticks: the marks' places; way: how a needle leans there (degrees);
 * edge: where the needles end, either a line (the dark pane inside) or a length.
 */
function curve(o) {
    const L = smooth(all(o.line), 6), c = at(o.c[0], o.c[1]), S = [0]; for (let i = 1; i < L.length; i++) S.push(S[i - 1] + Math.sqrt(Math.pow(L[i][0] - L[i - 1][0], 2) + Math.pow(L[i][1] - L[i - 1][1], 2)));
    const near = (q) => { let b = 1e9, s = 0; for (let i = 1; i < L.length; i++) { const ex = L[i][0] - L[i - 1][0], ey = L[i][1] - L[i - 1][1], t = Math.max(0, Math.min(1, ((q[0] - L[i - 1][0]) * ex + (q[1] - L[i - 1][1]) * ey) / (ex * ex + ey * ey))), d = Math.pow(q[0] - L[i - 1][0] - ex * t, 2) + Math.pow(q[1] - L[i - 1][1] - ey * t, 2); if (d < b) { b = d; s = S[i - 1] + (S[i] - S[i - 1]) * t; } } return s; };
    const TICKS = all(o.ticks).map(near), N = TICKS.map((s, i) => i), X = L.map((q) => q[0]), Y = L.map((q) => q[1]), point = (s) => [along(S, X, s), along(S, Y, s)];
    const edge = o.edge ? smooth(all(o.edge), 6) : null, EA = edge && edge.map((q) => angle(q[0] - c[0], q[1] - c[1])), ER = edge && edge.map((q) => Math.sqrt(Math.pow(q[0] - c[0], 2) + Math.pow(q[1] - c[1], 2)));
    /** How far from c the pane's edge is, at an angle. */
    const rim = (a) => (edge ? along(EA, ER, a) : 0);
    /** A mark's place on the line, which way it points, and which way the line goes on. */
    const mark = (k) => { const s = along(N, TICKS, k), a = point(s - 1), b = point(s + 1), l = Math.sqrt(Math.pow(b[0] - a[0], 2) + Math.pow(b[1] - a[1], 2)), w = along(N, o.way, k) * D2; return { s, p: point(s), t: [(b[0] - a[0]) / l, (b[1] - a[1]) / l], d: [Math.cos(w), Math.sin(w)] }; };
    function pose(k) {
        const m = mark(k), p = m.p, d = m.d; let r = o.reach ? o.reach * K : 30; if (edge) while (r < 140) { const x = p[0] + d[0] * r - c[0], y = p[1] + d[1] * r - c[1]; if (x * x + y * y <= Math.pow(rim(angle(x, y)), 2)) break; r += 0.5; }
        return { p: [p[0] + d[0] * 3, p[1] + d[1] * 3], q: [p[0] + d[0] * r, p[1] + d[1] * r], n: [-d[1], d[0]], a: angle(p[0] - c[0], p[1] - c[1]) };
    }
    /** The same for a needle, thirty times a second: from a table of 240 places a mark (a quarter of a pixel apart), between two of them. */
    const TABLE = [], FINE = 240;
    function posed(k) {
        const f = Math.max(0, Math.min((TICKS.length - 1) * FINE, k * FINE)), i = Math.floor(f), t = f - i, get = (n) => TABLE[n] || (TABLE[n] = pose(n / FINE)), a = get(i); if (t < 1e-6) return a;
        const b = get(i + 1); return Math.abs(b.a - a.a) > Math.PI ? pose(k) : { p: [mix(a.p[0], b.p[0], t), mix(a.p[1], b.p[1], t)], q: [mix(a.q[0], b.q[0], t), mix(a.q[1], b.q[1], t)], a: mix(a.a, b.a, t) };
    }
    /** A figure's middle. */
    const figure = (k) => { const m = mark(k), X_ = o.figures.map((q, i) => at(q[0], q[1])[0] - mark(i).p[0]), Y_ = o.figures.map((q, i) => at(q[0], q[1])[1] - mark(i).p[1]); return [m.p[0] + along(N, X_, k), m.p[1] + along(N, Y_, k)]; };
    return { L, S, c, TICKS, rim, mark, pose, posed, figure, last: TICKS.length - 1, angles: L.map((q) => angle(q[0] - c[0], q[1] - c[1])) };
}
const px = (L) => L.map((q) => [q[0] * PIC, q[1] * PIC]);
/** The large one: eleven marks, 0 to 200 mph. */
const ARC = curve({
    c: [520, 470], line: px([[374, 644.6], [345, 644.5], [317, 643], [290.7, 638], [264.6, 626], [223.6, 592.5], [190, 545.6], [160, 499], [132, 447], [110.5, 404], [97, 371], [92, 334.7], [99, 299], [117.5, 268], [141, 240.5], [164.5, 216.5], [188.5, 194.5], [212.5, 175], [236.3, 156.5], [260.5, 138.7], [286, 122], [313, 105.5], [342, 92.5], [373.7, 83.5], [406.8, 77], [442, 70.5], [480.5, 65], [523.6, 59.5], [583.6, 54], [645, 49.5], [708, 45.5]]),
    ticks: [[502, 864], [357, 842], [256, 735], [178, 603], [126, 459], [198, 323], [320, 213], [460, 131], [619, 95], [783, 77], [945, 62]], way: [-29, -24, -14, -7, 0, 10, 18, 27, 32, 35, 38],
    figures: [[592, 780], [455, 780], [366, 690], [295, 571], [250, 457], [328, 337], [430, 253], [547, 188], [682, 155], [815, 135], [945, 129]],
    edge: [[803, 782], [620, 782], [500, 782], [470, 779], [440, 767], [400, 722], [365, 670], [330, 620], [300, 565], [283, 520], [277, 470], [290, 430], [325, 380], [380, 325], [440, 273], [520, 228], [600, 196], [690, 174], [760, 163], [860, 152], [945, 148], [1005, 140]] });
/** The small one outside: empty, half, full. */
const FLANK = curve({ c: [190, 730], line: [[210, 864], [186, 864], [167.5, 862.5], [150, 860], [125, 849], [95, 820], [65, 775], [40, 722], [25, 682], [17.5, 655], [22.5, 635], [34, 617], [49, 603]], ticks: [[208, 864], [64, 774], [47, 605]], way: [-20, -13, -8], reach: 68, figures: [[213, 807], [140, 732], [93, 628]] });
/** Where a scale's marks stand, counted in ARC's marks. */
const even = (n, a, b) => Array.from({ length: n + 1 }, (x, i) => mix(a, b, i / n)), turned = (L) => L.map((q) => { let b = 1e9, k = 0; for (let i = 0; i <= 2000; i++) { const p = ARC.mark(i / 200).p, t = at(q[0], q[1]), d = Math.pow(p[0] - t[0], 2) + Math.pow(p[1] - t[1], 2); if (d < b) { b = d; k = i / 200; } } return k; });
const REVS = turned([[502, 864], [321, 803], [204, 645], [126, 459], [221, 298], [376, 177], [554, 107], [750, 80], [945, 62]]);
const SCALES = {
    mph: { marks: even(10, 0, 200), at: even(10, 0, 10), small: 1, cap: 20 }, kmh: { marks: even(11, 0, 330), at: [0, 1, 2, 3].concat(even(7, 4, 10)), small: 2, cap: 20 },
    rpm: { marks: even(8, 0, 8), at: REVS, small: 1, cap: 28 }, power: { marks: [0, 25, 50, 75, 100], at: [REVS[2]].concat([0.25, 0.5, 0.75, 1].map((t) => mix(REVS[2], 10, t))), small: 1, cap: 22, low: 0 },
    fuel: { marks: [0, 50, 100], at: [0, 1, 2], small: 1, cap: 19, says: ['0', '1/2', '1'] }, degF: { marks: [120, 210, 300], at: [0, 1, 2], small: 1, cap: 18, shift: [-2, 1, 17] }, degC: { marks: [50, 100, 150], at: [0, 1, 2], small: 1, cap: 18, shift: [0, 3, 17] } };
/** Under the power's zero, down to the curve's foot, the battery is charged. */
function placeOf(v, S) { const M = S.marks; if (S.low !== undefined && v < M[0]) return mix(S.at[0], S.low, Math.min(1, -v / 100)); return along(M, S.at, v); }
/** What of the large gauges is kept in a sheet: three pieces, `to`: where in it. Between them is nothing. */
const TILES = [{ x: 122, y: 62, w: 348, h: 590, to: [0, 0] }, { x: 470, y: 62, w: 300, h: 176, to: [0, 590] }, { x: 470, y: 476, w: 36, h: 176, to: [304, 590] }], ATLAS = { w: 348, h: 768 };
const GAUGE = { x: 122, y: 62, w: 648, h: 590 }, SIDE = { x: 44, y: 440, w: 212, h: 212 };
/** Across the curve, from the rail inward: the outer line, the coloured stripe, the white line of what is lit, its light. */
const DEPTH = { outer: -6, stripe: [3, 8], lit: 11, glow: [12.5, 62], pane: 72 };
const TOP = 60, RAIL = 650, GROUNDS = { top: { x: 0, y: 0, w: W, h: TOP }, sideL: { x: 0, y: TOP, w: 712, h: RAIL - TOP }, scene: { x: 712, y: TOP, w: 496, h: RAIL - TOP }, sideR: { x: 1208, y: TOP, w: 712, h: RAIL - TOP }, foot: { x: 0, y: RAIL, w: W, h: 720 - RAIL } };
/** The rail's way on along the foot, and the line under the speed. */
const LINE = { x: at(505, 0)[0], y: at(0, 644.6 * PIC)[1], low: at(0, 650.7 * PIC)[1], bend: [at(945, 0)[0], at(1000, 0)[0], at(1140, 0)[0]], up: at(0, 834)[1] }, BAR = { x: [at(385, 0)[0], at(468, 0)[0], 712], y: at(0, 550)[1] };
/**
 * The phone's map, from the one dark blade inside the arcs to the other and down to the trim, nearly px for px. BLADE: a blade's inner edge, x by y; its outer one is the arc's pane (ARC.rim).
 * The blades and the map's shadow are drawn once (mt_msport_art.js shade()), half as fine: SHADE, its place and px to a cell; edge: how much of the map is left at a blade, reach: how far its shadow goes; top, foot: where the map is gone, over how many px it goes, how far that line bends at the sides; dark: how dark it gets behind the widget and behind the speed.
 */
const MAP = { x: 500, y: 132, w: 920, h: 505, src: { x: 107, y: 0, w: 874, h: 480 } };
const BLADE = (() => { const L = smooth(all([[1004, 146], [935, 161], [856, 190], [803, 253], [718, 368], [684, 463], [692, 547], [728, 641], [797, 779]]), 8), X = L.map((q) => q[0]), Y = L.map((q) => q[1]); return { at: (y) => along(Y, X, y), top: Y[0], bot: Y[Y.length - 1] }; })();
const SHADE = { x: 240, y: 120, w: 720, h: 260, cell: 2, edge: 0.5, reach: 240, top: [138, 128, 26], foot: [633, 118, 26], dark: [[1375, 365, 300, 290, 0.55], [610, 410, 260, 210, 0.45]] };
const READ = { speed: 630, y: 401, cap: 58, unit: 652, low: 479, lowCap: 31, gear: 1330, word: [452, 1396, 629] }, SIGN = { x: 520, y: 556, w: 64, h: 74 }, BADGE = { x: 930, y: 167, w: 60, h: 45 }, ICON = { x: 170, y: 672, w: 40, h: 32 };
/** The next turn's card: in the badge's place, over the map, clear of 200 and 8 and of a camera over the cluster. */
const TURN = { y: 166 };
const ROW = { y: 701, range: 222, clock: 404, outside: 1690 }, STREET = [640, 1190], MODE = [1204, 655, 176, 65];      // two lines in a 530e ("COMFORT / BATTERY C."): the upper one begins at 657 (mt_config.js, STRIP_TOP)
module.exports = { W, mirror, at, num, ARC, FLANK, SCALES, placeOf, TILES, ATLAS, GAUGE, SIDE, DEPTH, TOP, RAIL, GROUNDS, LINE, BAR, MAP, BLADE, SHADE, READ, SIGN, BADGE, ICON, TURN, ROW, STREET, MODE };
