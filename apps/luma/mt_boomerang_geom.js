'use strict';
/**
 * mt_boomerang_geom.js - the Boomerang design's measures, in panel px (1920 x 720): the one source for its shaders, sheets, view and preview.
 * Pure, Node 8. The right side is the left one mirrored at x 960.
 */

const W = 1920;
/** An edge over y, two slants with a round bend: x = c + a (y - y0) + b (sqrt((y - y0)^2 + w^2) - w). */
const forgedX = (c, y) => c[0] + c[1] * (y - c[2]) + c[3] * (Math.sqrt((y - c[2]) * (y - c[2]) + c[4] * c[4]) - c[4]);
/** How much further apart the brackets stand than where they were first measured: as BMW has them with a widget in each wing (two photos laid over each other, December 2026). */
const OUT = 35;
/** The brackets, measured on a photo of BMW's M view beside this design in the same 530e (December 2026): as tall as BMW's, over the strip's letters. */
const FORGED = { outer: [513.98 - OUT, -0.1925, 313.2, 0.6904, 69.9], spine: [518.5 - OUT, -0.1925, 313.2, 0.6904, 69.9], inner: [600.38 - OUT, -0.1403, 310.8, 0.4758, 50.3], foot: 603, top: 100, y0: 80, y1: 625, sole: 618 }, LEN = FORGED.foot - FORGED.top, BENDS = 340, SHIFT = { x: 716, y: 124, w: 488, h: 92, top: 140, tall: 52, half: 226, slats: 7, step: 22.5, from: 1400 };
const REV = { max: 8000, step: 1000 }, SPEED = { max: 160, step: 20 }, STEPS = 8;
/**
 * Where a value v (0..1) stands on the scale, as a part of the height: BMW's marks are as far apart along the curve, so where it bends they are further apart in
 * height than on the slant at the top. onScale(u): the value at a height; heightOf(v): the height of a value. The eDrive gauge's own scale is even.
 */
const EVEN = [0.126, -0.415], onScale = (u) => (u <= 0 || u >= 1 ? u : u + u * (1 - u) * (EVEN[0] + EVEN[1] * u)), heightOf = (v) => { if (v <= 0 || v >= 1) return v; let u = v; for (let i = 0; i < 12; i++) u += v - onScale(u); return u; };
const RECT_L = { x: 488 - OUT, y: 66, w: 304, h: 564 }, RECT_R = { x: W - 792 + OUT, y: 66, w: 304, h: 564 };
/** The scale's five numbers, from the foot up: where each stands (its middle, its baseline), their size; and the words under the right one. */
const NUMBERS = [[665, 612], [630, 495], [606, 357], [640, 221], [693, 117]], NUMBER = 41.5, UNDER = [507, 607];
/** A widget's box; c: its middle. */
const WING = { w: 392, y: 112, h: 380, c: [296, 1624] };
/** The broad ones stand this much nearer to the bracket, where the wing is tall enough for them; its layer moves there. BMW's own two scales and tires stand at c. */
const NEARER = { media: 32, three: 34, trip: [24, 10], setup: [40, 18], values: 16, cell: 16, wait: 30, map: 62 }, middle = (i, kind, three) => { const n = NEARER[kind === 'scales' && three ? 'three' : kind] || 0; return WING.c[i] + (i ? -1 : 1) * (n.length ? n[i] : n); };
/** Every widget but the song and the map is drawn this much larger about (c, y): as long as BMW's scales between the same brackets, and as near to them (two photos, December 2026). */
const ZOOM = { k: 1.12, tires: 0.95, y: 350 }, zoomOf = (kind) => (kind === 'media' || kind === 'map' ? 1 : kind === 'tires' ? ZOOM.tires : ZOOM.k), zoomY = (y, k) => ZOOM.y + (y - ZOOM.y) * k;
const wing = (i) => ({ x: WING.c[i] - WING.w / 2, y: WING.y, w: WING.w, h: WING.h });
/** Scales: three, or two; tires: the cross and its two rows, each a pressure over a temperature. */
const BAR = { w: 194, three: [245, 346, 447], two: [298, 409] }, DIAL = { y: 340, r: 104 }, CROSS = { y: 371, dx: 60, dy: [323, 417], under: 34 }, THUMB = { size: 172, px: 240, y: 180 }, LINE = { y: 438, w: 230 }, TURN = { x: [-26, -192], y: 116, w: 218, h: 56 };
/** This trip: its left end, where its units begin (from the middle), and its lines. */
const TRIP = { x0: -124, unit: 56, total: 258, line: 278, head: 314, y: [352, 392, 432] };
/** The drive's four rows: where the words and the steps begin, their baselines, a step's width. */
const SETUP = { x0: -76, y: [236, 296, 356, 416], step: 62 };
/**
 * The battery bar, after BMW's single line: from x0 a thin part that braking fills as it charges; from `zero` to x1 the average use, 0 to `full` mpg; its line, its
 * words over and under it, the battery.
 */
const CELL = { x0: -124, zero: -68, x1: 100, y: 330, lean: 0.62, full: 50, power: 262, average: 311, words: 366, icon: [-122, 347], charge: 412 };
const ROWS = { w: 246, y: [262, 316, 370, 424], step: 54 };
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
const FILL = 20.5, NUMS = { short: [[159, 621], [117, 566], [72, 480]], long: [[152, 622], [109, 572], [90, 494]] };
/** The gauge was measured at another size: from there onto the panel. */
const SCALE = 1.15, toPanel = (p) => [5 + (p[0] - 12) * SCALE, 439 + (p[1] - 396) * SCALE];
const CORNER = { x: 0, y: 426, w: 232, h: 228, icon: [28, 602], unit: [21, 577], value: [214, 516] }, CORNER_R = { x: W - 232, y: 426, w: 232, h: 228 };
const SIGN = { x: 398, y: 62, w: 60, h: 76 }, PLATE = { x: 283, y: 516 }, SIGN_RECT = { x: 275, y: 508, w: 76, h: 92 };
const MID = { big: [388, 139], line: 410, low: [511, 85], half: 250, dash: 188, unit: [1208, 470] }, MODE = 176, RAIL = { y: 570, left: 268, right: 1652 };
/**
 * The phone's map across a whole wing, pixel for pixel, from behind the bracket to the wing's tip. With the map the right wing is drawn a little narrower
 * (NARROW, measured from HUB): its tip, and the map, then end at x 1768, where BMW's own signs begin.
 */
const HUB = 640, NARROW = 544 / 485, map = (x, w, id) => ({ x, y: 102, w, h: 480, src: { x: 544 - w / 2, y: 0, w, h: 480 }, id }), WING_MAP = { left: map(92, 564, 'boomerang left'), right: map(W - 656, 504, 'boomerang right') };
/** The song's cover, large, behind the widget. */
const SHADE = { x: 112, y: 106, w: 480, h: 476 }, SHADE_R = { x: W - 592, y: 106, w: 480, h: 476 };

/** The ground's parts: a wing at each side, the line in the middle, and plain black round them: at the top, between the wings, left, right (BMW's signs) and at the foot (its strip). */
const GL = { x: 92, y: 96, w: 568, h: 488 }, FOOT = GL.y + GL.h, BACK = { top: { x: 0, y: 0, w: W, h: GL.y }, mid: { x: GL.x + GL.w, y: GL.y, w: W - 2 * (GL.x + GL.w), h: GL.h }, out: { x: 0, y: GL.y, w: GL.x, h: GL.h },
    signs: { x: W - GL.x, y: GL.y, w: GL.x, h: GL.h }, foot: { x: 0, y: FOOT, w: W, h: require('./mt_config').GROUND - FOOT }, left: GL, right: { x: W - GL.x - GL.w, y: GL.y, w: GL.w, h: GL.h } };
/** Where BMW's cluster puts a message, over its strip's middle (the hole for it, measured on a photo of one in this car, December 2026; between the ends of BMW's own line, which rises there from x 725, y 645); and the line over it, that turns down at its ends. */
const NOTE = { x: 740, y: 629, w: 426, h: 37 }, NOTE_LINE = { x: 706, y: 594, w: 508, h: 30 };
const LINE_RECT = { x: 960 - MID.half - 4, y: MID.line - 6, w: MID.half * 2 + 8, h: 12 };

/**
 * The left bracket as BMW's eDrive gauge: from `zero` up to the top the electric motor drives, 0 to 100 %; from it down to the foot braking charges the battery,
 * 0 to 100 %. at(p): where p (-100..100) stands on the bracket. words: [the word, 0..1 on the bracket, how large].
 */
const EDRIVE = { zero: 0.25, at: (p) => (p < 0 ? 0.25 * (1 + p / 100) : 0.25 + 0.75 * p / 100), words: [['0', 0.25, 38], ['50', 0.625, 38], ['100', 1, 33], ['eDRIVE', 0.44, 27], ['CHARGE', 0.09, 27]] };
/** The floor under a bracket's foot, with what lies on it; and the three bars beside the gear, which move with it (BARS.w, h: their size at the large gear). */
const FLOOR_L = { x: 488 - OUT, y: 508, w: 312, h: 140 }, FLOOR_R = { x: W - 800 + OUT, y: 508, w: 312, h: 140 }, BARS = { x: 1080, y: 280, w: 56, h: 224, size: [50, 47], gap: 17 };
/** Luma's own emblem over the gear: the two boomerangs, small. */
const EMBLEM = { x: 912, y: 146, w: 96, h: 46 };
module.exports = { NOTE, NOTE_LINE, middle, OUT, EVEN, onScale, heightOf, CELL, SHIFT, EMBLEM, FLOOR_L, FLOOR_R, BARS, EDRIVE, BACK, LINE_RECT, W, GROUND: require('./mt_config').GROUND, FORGED, forgedX, LEN, BENDS, REV, SPEED, STEPS, RECT_L, RECT_R, NUMBERS, NUMBER, UNDER, WING, ZOOM, zoomOf, zoomY, wing, BAR, DIAL, CROSS, THUMB, LINE, TURN, TRIP, SETUP, ROWS, EDGE, Z0, Z1, edgePoint, rise, FILL, NUMS, CORNER, CORNER_R, SIGN, PLATE, SIGN_RECT, SCALE, toPanel, MID, MODE, RAIL, HUB, NARROW, SHADE, SHADE_R, WING_MAP };
