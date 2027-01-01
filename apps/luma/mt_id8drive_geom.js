'use strict';
/**
 * mt_id8drive_geom.js - the iD8 Drive design's measures, in panel px (1920 x 720), taken from its owner's drawing (January 2027), one px of it to one here: the one source for
 * its shaders, sheets, view and preview. Everything is given for the left wing; the right one is the same mirrored about the middle. Pure, Node 8.
 */
const W = 1920, mirror = (x) => W - x;
/** The wing's outer edge: its two arms (x at a height, how it leans), how round the bend is; how broad its metal is; the line along its top. */
const RIM = { top: 72, bot: 610, high: [543, 73, 0.973], low: [568, 610, 0.6536], round: 20, metal: 15, line: 681 };
/** The thin line inside of the band; the band ends GAP before it. */
const INNER = { high: [645, 76, 0.705], low: [678, 607, 0.578], round: 18 }, GAP = 7;
const arm = (q, y, sign) => q[0] + sign * q[2] * (y - q[1]), soft = (a, b, r) => (a + b + Math.sqrt((a - b) * (a - b) + r * r)) / 2;
const outer = (y) => soft(arm(RIM.high, y, -1), arm(RIM.low, y, 1), RIM.round), inner = (y) => soft(arm(INNER.high, y, -1), arm(INNER.low, y, 1), INNER.round);
/** A scale: its marks' heights and values, how many small ticks stand between two of them (one number for all, or one each). Its figures stand outside, GAP_N from the metal. */
const Y = [605, 524, 443, 362, 281, 213, 144.5, 73], CAP = 25, GAP_N = 23, TICK = [39, 19];
const SCALE = {
    mph: { y: Y, marks: [0, 20, 40, 60, 80, 100, 120, 140], small: 1 }, kmh: { y: Y, marks: [0, 30, 60, 90, 120, 150, 180, 220], small: [2, 2, 2, 2, 2, 2, 3] }, rpm: { y: Y, marks: [0, 1, 2, 3, 4, 5, 6, 7], small: 1 },
    power: { y: [479, 378, 278, 178, 73], marks: [0, 25, 50, 75, 100], small: 1 },
};
/** The height a value stands at: between two marks evenly. Under the power's zero, down to `foot`, the battery is charged. */
const CHARGE = { zero: 479, foot: 606, arrows: [[572, 524], [588, 551], [604, 578]] };
function heightOf(v, S) { if (S === SCALE.power && v < 0) return CHARGE.zero + (CHARGE.foot - CHARGE.zero) * Math.min(1, -v / 100); const M = S.marks, n = M.length - 1, x = Math.max(M[0], Math.min(M[n], v)); let i = 1; while (i < n && x > M[i]) i++; return S.y[i - 1] + (S.y[i] - S.y[i - 1]) * (x - M[i - 1]) / (M[i] - M[i - 1]); }
/** A figure's end at the wing, and its baseline. */
const figureAt = (y, last) => [last ? 518 : outer(Math.min(y, 598)) - GAP_N, (last ? 73 : Math.min(y, 598)) + CAP / 2];
const GAUGE = { x: 284, y: 56, w: 404, h: 558 };
/** The strip of glass inside of the line, in two parts with a dark cut between them, as corners in order. */
const GLASS = { x: 492, y: 112, w: 204, h: 458 }, PANES = { upper: [[647, 115, 0], [551, 269, 0], [516, 322, 0], [480, 322, 0], [480, 200, 0], [600, 115, 0]], lower: [[544, 291, 0], [690, 567, 0], [640, 567, 0], [505, 340, 0]] };
/** The strip's inner side at a height: what stands between the wings keeps clear of it. */
const edge = (y) => (y < 280 ? 647 - 0.6234 * (Math.max(y, 115) - 115) : 544 + 0.529 * (Math.min(y, 567) - 291));
const MESH = { step: 51.2, y: 292.8 };
/** The readouts outside: the speed by its right end, the gear by its left; what stands over the wings. */
const READ = { speed: 300, gear: 1605, y: 487, cap: 96, unit: 312, top: 62, topL: 566, topR: 1354, ready: [1605, 528], middle: [408, 458, 96] };
const TOP = 72, RAIL = 620, GROUNDS = { top: { x: 0, y: 0, w: W, h: TOP }, sideL: { x: 0, y: TOP, w: 540, h: RAIL - TOP }, scene: { x: 540, y: TOP, w: 840, h: RAIL - TOP }, sideR: { x: 1380, y: TOP, w: 540, h: RAIL - TOP }, foot: { x: 0, y: RAIL, w: W, h: 720 - RAIL } };
/** The lines along the foot, static: a silver shoulder outside, silver and then bronze inside with a bright end. */
const LINES = { shoulder: [90, 335, 348, 377, 392, 478, 577, 610], foot: [566, 722, 727, 816, 844, 610] };
const MAP = { x: 540, y: 108, w: 840, h: 460, src: { x: 106, y: 0, w: 876, h: 480 } }, OPEN = { top: 114, bot: 566 };
/** What stands at the foot. */
const ROW = { y: 704, soc: 122, clock: 332, outside: 1614, range: 1864 }, ICON = { left: { x: 52, y: 674, w: 64, h: 38 }, right: { x: 1670, y: 674, w: 52, h: 38 } };
module.exports = { W, mirror, RIM, INNER, GAP, outer, inner, SCALE, CAP, GAP_N, TICK, CHARGE, heightOf, figureAt, GAUGE, GLASS, PANES, edge, MESH, READ, TOP, RAIL, GROUNDS, LINES, MAP, OPEN, ROW, ICON };
