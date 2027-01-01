'use strict';
/**
 * mt_slant_geom.js - the iD8 Sport design's measures, in panel px (1920 x 720), taken from its owner's drawing (January 2027): the one source for its shaders, sheets, view
 * and preview. Everything in it leans by LEAN, 30 degrees. Pure, Node 8.
 */
const W = 1920, LEAN = 0.577;
/** iD8 Road View's widgets stand this much further left here: their middle at 470. The phone's map, cut out in the shape of the left pane. */
const SHIFT = -490, MAP = { x: 130, y: 154, w: 750, h: 435, src: { x: 130, y: 0, w: 828, h: 480 } };
/** The ground in pieces side by side, each place drawn once: WING (glass and ground, worked out once; a multiple of four wide, or it arrives slanted) and four round it. */
const WING = { x: 132, y: 152, w: 1156, h: 440 }, GROUNDS = { top: { x: 0, y: 0, w: W, h: 152 }, left: { x: 0, y: 152, w: 132, h: 440 }, right: { x: 1288, y: 152, w: 632, h: 440 }, foot: { x: 0, y: 592, w: W, h: 128 } };
/** The panes of glass, as corners in order; how round a corner is as its third number. */
const PANES = [
    [[277, 154, 0], [880, 154, 0], [627.5, 589, 0], [246, 589, 24], [130, 400, 22]],
    [[887, 154, 0], [1173, 154, 0], [1210, 220, 0], [1186, 262, 0], [824, 262, 0]],
    [[743, 400, 0], [1104.5, 400, 0], [995.5, 589, 0], [634, 589, 0]],
    [[1214, 227, 0], [1282.5, 345, 0], [1143, 589, 30], [1002, 589, 0]]];
/** Two bands across the first pane: x at its top, how broad; where they have gone. Thin lines in the glass. */
const BANDS = { blue: [529, 84, 560], pink: [696, 81] }, HAIR = [[[640, 292], [796, 292]], [[640, 292], [778, 548]], [[866, 400], [740, 589]], [[1140, 154], [1282, 400]], [[478, 548], [452, 589]]];
/** The four bars in the left pane. */
const ROWS = { x: 252, top: 224, w: 444, h: 288, x0: 354, x1: 642, y: [256, 330, 405, 479], bar: 7, h1: 15, icon: 290, unit: 659, cap: 20 };
/** Gear and speed. */
const READ = { gear: 1028, gearY: 384, gearCap: 104, speed: 1071, speedY: 485, speedCap: 48, unit: 1081 };
/** The revs: x of its left edge at a height, how broad it is, its scale. */
const TACH = { x: 1136, y: 108, w: 524, h: 532, x0: 1267, y0: 422, broad: 159, top: 113, bot: 633, zero: 612, full: 143, gap: 30, cap: 25 }, RECT_ROWS = { x: ROWS.x, y: ROWS.top, w: ROWS.w, h: ROWS.h };
const edge = (y) => TACH.x0 - LEAN * (y - TACH.y0), heightOf = (t) => TACH.zero + (TACH.full - TACH.zero) * Math.max(0, Math.min(1, t));
const REV = { max: 8000, marks: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
/** The two small bars at the right: the middle of their foot; how they lean; their figures' right ends. */
const SUB = { top: 427, foot: 612.5, lean: 0.556, half: 10, line: 17, x: [1538.5, 1683.5], oil: { x: 1444, y: 418, w: 228, h: 204 }, fuel: { x: 1632, y: 418, w: 184, h: 204 }, cap: 20, nums: [[[1519, 610], [1566, 528], [1613, 447]], [[1664, 610], [1712, 529], [1760, 447]]], unit: [1567, 486], icon: [[1516, 566], [1672, 568]] };
/** The lines along the foot and the light under them; the short line over the wing; the red one over the revs is in TACH's layer. */
const RAIL = { x: 768, y: 596, w: 556, h: 52 }, TIP = { x: 704, y: 108, w: 76, h: 38 };
/** The next turn's card hangs from the top edge of the left pane, over the first bar's figures. */
const TURN = { x: 290, y: 154 };
const MARK = { x: 196, y: 594, w: 68, h: 51 }, ROW = { y: 706, cap: 27, clock: 140, range: 434, outside: 1867 }, ICON = { x: 384, y: 679, w: 40, h: 32 };
module.exports = { TURN, SHIFT, MAP, W, LEAN, WING, GROUNDS, PANES, BANDS, HAIR, ROWS, RECT_ROWS, READ, TACH, edge, heightOf, REV, SUB, RAIL, TIP, MARK, ROW, ICON };
