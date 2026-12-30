'use strict';
/**
 * mt_brackets_geom.js - the Brackets design's measures, in panel px (1920 x 720): the one source for its shaders, sheets, view and preview.
 * Pure, Node 8. The right side is the left one mirrored at x 960.
 */
const W = 1920, GROUND = require('./mt_config').GROUND;
/**
 * A bracket: a part of a circle that bulges outward, from the foot (0) to the top (1). half: how far it reaches from the circle's middle to each
 * end, radians. Its bands, by their distance from the middle line: the light, the recess, the chrome; teeth inside, numerals outside.
 */
const ARC = { x: 789.4, y: 307, r: 281.9, half: 1.0533, fill: 12, recess: 17.5, chrome: 22.5, tooth: 19 };
ARC.len = ARC.r * ARC.half * 2;
const SPEED = { max: 160, step: 20, teeth: 16 }, REV = { max: 7000, step: 1000, teeth: 14, red: 6000, cut: 6500 };
/**
 * The other shape, a boomerang: a straight arm from the foot out to a bend, and another one in to the top. No teeth; slimmer bands. a: the foot,
 * k: where the arms would meet, b: the top, r: how round the bend is.
 */
const BOOM = (() => {
    const a = [650, 552], k = [403, 294], b = [615, 74], r = 32, unit = (p, q) => { const x = q[0] - p[0], y = q[1] - p[1], l = Math.sqrt(x * x + y * y); return { d: [x / l, y / l], l }; };
    const one = unit(a, k), two = unit(k, b), turn = Math.acos(one.d[0] * two.d[0] + one.d[1] * two.d[1]), cut = r * Math.tan(turn / 2), n = (d) => [d[1], -d[0]];
    const t1 = [k[0] - one.d[0] * cut, k[1] - one.d[1] * cut], t2 = [k[0] + two.d[0] * cut, k[1] + two.d[1] * cut], n1 = n(one.d), n2 = n(two.d), l1 = one.l - cut, l2 = two.l - cut;
    return { a, b, r, turn, t1, t2, d1: one.d, d2: two.d, n1, n2, l1, l2, c: [t1[0] - n1[0] * r, t1[1] - n1[1] * r], len: l1 + r * turn + l2, fill: 10, recess: 13, chrome: 17 };
})();
function boomPoint(u, off) {
    const B = BOOM, s = u * B.len, o = off || 0, on = (p, d, n, t) => [p[0] + d[0] * t + n[0] * o, p[1] + d[1] * t + n[1] * o];
    if (s <= B.l1) return on(B.a, B.d1, B.n1, s);
    if (s >= B.l1 + B.r * B.turn) return on(B.t2, B.d2, B.n2, s - B.l1 - B.r * B.turn);
    const g = (s - B.l1) / B.r, c = Math.cos(g), q = Math.sin(g);
    return [B.c[0] + (B.n1[0] * c - B.n1[1] * q) * (B.r + o), B.c[1] + (B.n1[0] * q + B.n1[1] * c) * (B.r + o)];
}
/**
 * The forged one: three curves over y (the outer edge, the silver spine, the inner edge), each two slants with a round bend: x = c + a (y - y0) + b (sqrt((y - y0)^2 + w^2) - w).
 * The scale runs straight up along y, from foot to top.
 */
const FORGED = { outer: [486.2, -0.2147, 269.7, 0.8865, 82.4], spine: [500.7, -0.2056, 267.4, 0.7357, 60.6], inner: [567.6, -0.1565, 270.6, 0.5468, 58.7], foot: 510, top: 96, y0: 76.5, y1: 526.5 };
const forgedX = (c, y) => c[0] + c[1] * (y - c[2]) + c[3] * (Math.sqrt((y - c[2]) * (y - c[2]) + c[4] * c[4]) - c[4]);
/** A point of the left one: u 0..1 along it, off px to the outside. */
function point(u, off, boom) { if (boom) return boomPoint(u, off); const a = (u - 0.5) * 2 * ARC.half, r = ARC.r + (off || 0); return [ARC.x - r * Math.cos(a), ARC.y - r * Math.sin(a)]; }
const FOOT = point(0), TOP = point(1);

const RECT_L = { x: 340, y: 0, w: 392, h: 612 }, RECT_R = { x: W - 732, y: 0, w: 392, h: 612 };
const LEFT = { x: 20, y: 160, w: 424, h: 392 }, RIGHT = { x: 1380, y: 128, w: 520, h: 424 };
const SIGN = { x: 398, y: 62, w: 60, h: 76 }, SIGN_RECT = { x: 390, y: 54, w: 172, h: 116 };
const BAR = { h: 10, y: [248, 328] };
/** A quarter ring in the lower corner: from its foot (0) up and out (1). */
const CORNER = { x: 178, y: 424, r: 108, a: 0.68, value: 208 };
const cornerPoint = (u, off) => { const g = Math.PI * (0.5 - CORNER.a * u), r = CORNER.r + (off || 0); return [CORNER.x - r * Math.cos(g), CORNER.y + r * Math.sin(g)]; };
/** The forged one's corner gauge: its middle, the share of a turn from foot to top (radians), and where its three numbers stand. */
const BEZEL = { x: 150, y: 430, span: 1.9, words: [[146, 519], [100, 475], [70, 417]] };
const BADGE = { y: 149, h: 34 };
const DIAL = { y: 276, r: 78, full: 0.8 }, CARD = { y: 196, h: 190, r: 16, thumb: 92, pad: 16 };
/** What stands beside the brackets, for either shape: the bars' width, the gear, the end of the revs, the badge's end, the dial, the tires' line under it, the box. */
const SPEEDO = { barX: 120, speed: [262, 142, 132], mph: [262, 178], sign: [0, 0], low: 0, value: 208, gearY: [142, 104, 172], revs: [112, 62], tireX: 260 };
const PLACES = { arc: { bar: 280, gear: 1482, rpm: 1720, badge: 1720, dial: 1612, tires: [1584, 172], card: [1492, 266] }, boom: { bar: 200, gear: 1546, rpm: 1776, badge: 1756, dial: 1660, tires: [1586, 148], card: [1560, 198] } };
const MID_RECT = { x: 596, y: 72, w: 728, h: 470 }, CAR = { x: 960, y: 315, k: 1.16, w: 205, h: 410 };
const CALL = { y: [215, 395], left: 771, right: 1149 }, TIRE = { x: [700, 1220], y: [215, 395], w: 170, h: 106 };
const COVER = { x: 848, y: 92, size: 224 }, WAVE = { x: 736, y: 446, n: 56, step: 8 };
const PILLS_RECT = { x: 196, y: 541, w: 1528, h: 56 }, PILL = { y: 545, h: 48, r: 12, left: [198, 320], mid: [790, 340] };
const DOTS = { x: 912, y: 60, step: 24, n: 5 }, DOTS_RECT = { x: 760, y: 0, w: 400, h: 76 };
/** The phone's map, pixel for pixel, between the brackets; and the ground's strips round its middle, so that nothing is drawn over the map itself. */
const MAP = { x: 416, y: 56, w: 1088, h: 480, src: { x: 0, y: 0, w: 1088, h: 480 }, whole: true, id: 'brackets' };
/** The same map in one of the track page's wings, its middle part, pixel for pixel: it ends before BMW's own signs. The ground opens onto it there. */
const WING_MAP = { left: { x: 156, y: 50, w: 400, h: 480, src: { x: 344, y: 0, w: 400, h: 480 }, id: 'brackets left' }, right: { x: 1364, y: 50, w: 400, h: 480, src: { x: 344, y: 0, w: 400, h: 480 }, id: 'brackets right' } };
/** The next turn over it: a box, its arrow at the left end. */
const TURN = { left: 178, right: 1592, y: 200, w: 150, h: 58 };
const EDGES = [{ x: 0, y: 0, w: 640, h: GROUND }, { x: 1280, y: 0, w: 640, h: GROUND }, { x: 640, y: 456, w: 640, h: GROUND - 456 }, { x: 640, y: 0, w: 640, h: 136 }];

/** The track page: a scale of revs at each side of the gear and the speed. */
/** With the forged ones the scale stands on the brackets themselves: shift marks from `shift` revs on, and the limit's sign under the bars. */
const SIGN_LOW = { x: 332, y: 392 }, SIGN_LOW_RECT = { x: 324, y: 384, w: 76, h: 92 }, SHIFT = 5500;
const TRACK = { x: 849.7, y: 303, r: 236, half: 1.084, line: 338 };
const trackPoint = (u, off) => { const a = (u - 0.5) * 2 * TRACK.half, r = TRACK.r + (off || 0); return [TRACK.x - r * Math.cos(a), TRACK.y - r * Math.sin(a)]; };
PLACES.forged = { bar: 262, gear: 1424, rpm: 1622, badge: 1666, dial: 1590, tires: [1562, 172], card: [1480, 262] };
Object.keys(PLACES).forEach((k) => { PLACES[k] = Object.assign({}, SPEEDO, PLACES[k]); });
Object.assign(PLACES.forged, { barX: 160, speed: [385, 168, 100], mph: [385, 193], sign: [92, 22], low: 24, value: 218, gearY: [168, 84, 193], revs: [140, 54], tireX: 244 });
PLACES.carbon = PLACES.curve = PLACES.plain = PLACES.arc;      // the same curve without teeth and numerals: with chevrons on it, or bare

module.exports = { W, GROUND, ARC, BOOM, FORGED, forgedX, BEZEL, TRACK, trackPoint, SIGN_LOW, SIGN_LOW_RECT, SHIFT, PLACES, SPEED, REV, point, FOOT, TOP, RECT_L, RECT_R, LEFT, RIGHT, SIGN, SIGN_RECT, BAR, CORNER, cornerPoint, BADGE, DIAL, CARD, MID_RECT, CAR, CALL, TIRE, COVER, WAVE,
    PILLS_RECT, PILL, DOTS, DOTS_RECT, MAP, WING_MAP, TURN, EDGES };
