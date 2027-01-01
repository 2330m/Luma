'use strict';
/**
 * mt_gallery_geom.js - the iD8 Focus design's measures, in panel px (1920 x 720), taken from its owner's drawing (January 2027): the one source for its shaders, sheets,
 * view and preview. Everything is given for the left wing; the right one is the same mirrored about the middle. Pure, Node 8.
 */
const W = 1920, mirror = (x) => W - x;
/** The wing's outer edge: its two arms (x at a height, how it leans), how round the bend is; how broad its metal is, over the bend and under it. */
const RIM = { top: 97, bot: 608, high: [281, 97, 0.946], low: [301, 608, 0.71], round: 26, metal: [15, 17], line: 505, foot: [530, 557] };
/** The band's inner edge, where a thin bright line runs. */
const INNER = { high: [383, 102, 1.0], low: [373, 602, 0.62], round: 20 };
const arm = (q, y, sign) => q[0] + sign * q[2] * (y - q[1]);
const soft = (a, b, r) => (a + b + Math.sqrt((a - b) * (a - b) + r * r)) / 2;
const outer = (y) => soft(arm(RIM.high, y, -1), arm(RIM.low, y, 1), RIM.round), inner = (y) => soft(arm(INNER.high, y, -1), arm(INNER.low, y, 1), INNER.round);
/** The eight marks of a scale: their heights, where their figures stand [x of the left end, baseline], the figures' height; how long a tick is. */
const MARKS = [602, 525.25, 448.5, 371.75, 295, 231, 167, 103], AT = [[388, 595], [343, 532], [293, 458], [249, 384], [217, 314], [274, 251], [336, 189], [391, 133]], CAP = 22, TICK = 34;
const SCALE = { mph: [0, 20, 40, 60, 80, 100, 130, 160], kmh: [0, 30, 60, 90, 120, 150, 200, 260], rpm: [0, 1, 2, 3, 4, 5, 6, 7] };
/** The electric motor's scale in the revs' place, 0 to 100 %: its marks' heights, and under its zero the part where the battery is charged, down to `foot`. */
const POWER = { marks: [0, 25, 50, 75, 100], y: [486, 394, 299, 200, 103], foot: 602, ready: 24 };
const powerAt = (v) => { const P = POWER; if (v < 0) return P.y[0] + (P.foot - P.y[0]) * Math.min(1, -v / 100); const x = Math.min(4, v / 25), i = Math.min(3, Math.floor(x)); return P.y[i] + (P.y[i + 1] - P.y[i]) * (x - i); };
/** The height a value stands at: between two marks evenly. */
function heightOf(v, marks) { const n = marks.length - 1, x = Math.max(marks[0], Math.min(marks[n], v)); let i = 1; while (i < n && x > marks[i]) i++; return MARKS[i - 1] + (MARKS[i] - MARKS[i - 1]) * (x - marks[i - 1]) / (marks[i] - marks[i - 1]); }
const GAUGE = { x: 88, y: 92, w: 472, h: 524 };
/** The glass: its sheet, and the panes in it as corners in order, how round a corner is as its third number: the field the figures stand on, the small upper pane, the large one, the one with the light in it. */
const GLASS = { x: 184, y: 134, w: 584, h: 436 }, FOOT = 567;
const PANES = { upper: [[435, 137, 0], [493, 137, 0], [293, 337, 0], [281, 305, 16]], large: [[503, 137, 0], [528, 137, 22], [759, 492, 22], [691, FOOT, 8], [591, FOOT, 0], [384, 257, 0]], warm: [[377, 263, 0], [581, FOOT, 0], [433, FOOT, 0], [296, 345, 0]] };
/** The mesh behind the middle and in the bands: lines so far apart, a knot of it at the middle. */
const MESH = { step: 50, y: 278 };
const READ = { speed: 630, gear: 1386, y: 367, cap: 59, unit: 396, unitTop: 130 };
/** The ground in pieces side by side, each place drawn once. */
const TOP = 92, RAIL = 616, GROUNDS = { top: { x: 0, y: 0, w: W, h: TOP }, sideL: { x: 0, y: TOP, w: 520, h: RAIL - TOP }, scene: { x: 520, y: TOP, w: 880, h: RAIL - TOP }, sideR: { x: 1400, y: TOP, w: 520, h: RAIL - TOP }, foot: { x: 0, y: RAIL, w: W, h: 720 - RAIL } };
/** The phone's map between the wings: they lie over its sides, and it goes into the dark at its top and its foot. OPEN: the part left open for it. */
const MAP = { x: 540, y: 104, w: 840, h: 460, src: { x: 106, y: 0, w: 876, h: 480 } }, OPEN = { x: 566, top: 112, bot: 556 };
/** The song: its layer, the cover in it, the bar under the words. */
const MEDIA = { x: 780, y: 178, w: 360, h: 360, cover: [853, 182, 214], px: 160, title: 433, artist: 468, left: 505, bar: [804, 1116, 519, 4] };
/** The tires as BMW shows them: an outline from above, a bar at each wheel, the pressures beside it. */
const TPMS = { x: 840, y: 168, w: 240, h: 364, box: [960, 374, 52, 152, 30], wheel: [65, 10, 31], row: [294, 451], num: 90, base: [302, 459], unit: [326, 483], title: 196 };
/** iD8 Road View's widgets stand so much higher here, clear of where the wings come closest. */
const UP = 50, TURN = { cx: 960, y: 98 };
/** What stands at the foot: fuel and range, clock, mileage, outside temperature, and at the right the battery, or a petrol car's coolant. */
const ROW = { y: 704, range: [205, 672], clock: 352, total: 818, totalEnd: 1100, outside: 1592 }, MINI = { fuel: { x: 48, y: 676, w: 264, h: 36 }, right: { x: 1604, y: 676, w: 264, h: 36 }, bar: [126, 288, 697], rightBar: [1620, 1782, 697], h: 9 };
module.exports = { POWER, powerAt, TPMS, W, mirror, RIM, INNER, outer, inner, MARKS, AT, CAP, TICK, SCALE, heightOf, GAUGE, GLASS, FOOT, PANES, MESH, READ, GROUNDS, TOP, RAIL, MAP, OPEN, MEDIA, UP, TURN, ROW, MINI };
