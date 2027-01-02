'use strict';
/**
 * mt_mwing_geom.js - the iD8 Road View design's measures, in panel px (1920 x 720): the one source for its shaders, sheets, view and preview.
 * Pure, Node 8. Everything is given for the left side; the right one is mirrored about the middle (mirror()).
 */
const W = 1920, SAFE = 615, GROUND = require('./mt_config').GROUND;
const mirror = (x) => W - x;
/**
 * A gauge: bands side by side that run from the foot out to a bend and back in to the top. Its outer edge: the x at the top and at the foot, the slopes of both
 * arms; round: how round the bend is. Everything in it is a pair of distances from that edge, over the bend and under it, for over it the gauge is broader.
 * The dash's edge hides what is higher than `top` at its ends, and BMW's AUTO H and (P) stand outside of the right one.
 */
const BAND = { top: 98, bot: 626, head: 241.6, foot: 325, high: 0.569, low: 0.625, round: 12, cos: 0.86,
    line: [[0, 0], [13, 8]], tick: [[14, 10], [28, 24]], zone: [17.5, 13], band: [[36, 31], [86, 63]], thin: [95, 72], all: [97, 74] };
/** The scale begins and ends inside of the gauge: its first and its last mark's height; all marks are equally far apart. */
const SCALE = { zero: 612, full: 167 };
/** The x at a height, so far from the outer edge: over the bend, under it. */
function edge(y, over, under) { const B = BAND, a = B.head - B.high * (y - B.top) + over, b = B.foot - B.low * (B.bot - y) + under; return (a + b + Math.sqrt((a - b) * (a - b) + B.round * B.round)) / 2; }
const heightOf = (t) => SCALE.zero + (SCALE.full - SCALE.zero) * Math.max(0, Math.min(1, t));
/** A place on the scale (0..1): [x of the outer edge, y]. */
const point = (t) => { const y = heightOf(t); return [edge(y, 0, 0), y]; };
const SPEED = { max: 200, marks: [0, 20, 40, 60, 80, 100, 120, 160, 200] }, REV = { max: 8000, marks: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
/** Where a speed stands, 0..1: between two marks evenly. Over 120 a step is 40 mph. */
function speedAt(v) {
    const M = SPEED.marks, x = Math.max(0, Math.min(SPEED.max, v)); let i = 1;
    while (i < M.length - 1 && x > M[i]) i++;
    return (i - 1 + (x - M[i - 1]) / (M[i] - M[i - 1])) / (M.length - 1);
}
/** The numbers stand this far outside of the band; their capitals' height. */
const NUMBERS = { gap: 17, cap: 24 };
const RECT_L = { x: 20, y: 86, w: 404, h: 544 }, RECT_R = { x: 1496, y: 86, w: 336, h: 544 };
/** The space between the gauges: how far its line at the top goes, the round corner there; the light under its foot. */
const WINGS = { x: 196, y: 92, w: 1528, h: 556, top: 636, corner: 24, glow: [637, 662, 352] };
/** What of the light under the foot is lower than BMW's letters begin: two small layers beside them. */
const GLOW_L = { x: 308, y: 632, w: 380, h: 32 }, GLOW_E = { x: 1460, y: 648, w: 152, h: 16 };      // none under 648 before BMW's gear letter
/** The panels in it, those at the left and those at the right: top, foot, the left edge at both, the right edge at both, the round corners (top left, top right, foot right, foot left); x from the outside. */
const FACETS = [
    [[138, 334, 365, 260, 477, 376, 46, 0.01, 30, 4], [138, 334, 365, 266, 482, 381, 46, 0.01, 30, 4]],
    [[138, 287, 482, 401, 545, 628, 0.01, 44, 0.01, 0.01], [138, 287, 488, 407, 560, 653, 0.01, 48, 0.01, 0.01]],
    [[287, 584, 637, 812, 762, 938, 0.01, 40, 14, 0.01], [287, 572, 668, 828, 782, 940, 0.01, 44, 4, 4]],
    [[382, 584, 406, 528, 686, 809, 2, 2, 0.01, 40], [382, 584, 411, 528, 713, 832, 2, 2, 0.01, 40]]];
/** The right third one has one more edge: x at a height, how it leans, how round the corner to it is. */
const CUT = { x: 890, y: 480, lean: 0.41, r: 70 };
/** Thin lines in the glass: from, to. */
const SCRATCH = [[[562, 175], [507, 287]], [[772, 324], [643, 584]]];
/** The lines of light toward the middle: the blue one, the red one. They reach into each other, and the foot's lines end where they do. */
const LIGHT = { blue: [[755, 192], [988, 578], [960, 626]], red: [[932, 402], [1064, 626]] };
/** The notch at the top: half its width at the top and at its foot, its height, its rim; the name in it. */
const NOTCH = { half: 262, foot: 199, h: 119, round: 14, rim: 19, word: 99, cy: 90 }, NOTCH_RECT = { x: 676, y: 0, w: 568, h: 160 };
/** With the phone's map: smaller, and the name under it. */
/** Luma's own sign in the middle: two angles round the name, and a beam of light through it. */
const EMBLEM = { x: 768, y: 292, w: 384, h: 156, cy: 370, lean: 0.55, high: 68, beam: 66 };
/** The phone's map over the whole space between the gauges, from one gauge's inner line to the other's, a third larger than the phone sends it: its top and its foot are cut, its sides are not. */
const MAP = { x: 208, y: 100, w: 1504, h: 526, src: { x: 0, y: 50, w: 1088, h: 380 } };
/** A small bar beside each big one: from its foot to its top, half its breadth; the three numbers of its scale [x, baseline], its sign, its unit. */
const SUB = { foot: [432, 604], top: [317, 422], half: 9, nums: [[452, 603], [399, 522], [347, 442]], cap: 20, broad: 0.8, icon: [450, 552], unit: [397, 480] };
const SUB_L = { x: 292, y: 410, w: 212, h: 204 }, SUB_R = { x: 1396, y: 410, w: 232, h: 204 };
/** The speed's column by its right end, the gear's middle; the baselines. */
const READ = { speed: 606, gear: 1434, y: 364, cap: 60, unit: 393, second: 446, secondCap: 30, secondUnit: 472 };
/** The units over the scales, where the dash's edge just leaves them free. */
const UNITS = { left: 261, right: 1624, y: 91 };
/**
 * The row at the foot stands in the place of BMW's own strip, which the ground covers, all but its gear letter. Its telltales are drawn over the panel, and
 * the seat belt's has its place between the range and the speed limit. STRIP: BMW's strip at the left, its middle, its right, for when it is to be seen.
 */
const STRIP = { y: GROUND, left: 632, right: 1460, gap: 14 };
const ROW = { y: 706, cap: 27, clock: 54, icon: 297, range: 344, outside: 1867 };
/** The plate: leaning parts side by side, the last one empty, if there is room for it between `from` and `to` (BMW's letters). lean: how far the top is to the right of the foot. */
const TRAP = { cx: 953, y: 649, h: 56, lean: 31, gap: 5, pad: 50, first: 178, second: 110, last: 82, line: 688, px: 31, from: 729, to: 1186 }, TRAP_RECT = { x: 660, y: 644, w: 528, h: 66 }, ICON_RECT = { x: 294, y: 679, w: 40, h: 32 };
const SIGN = { w: 50, h: 62 }, SIGN_RECT = { x: 660, y: 646, w: 64, h: 74 };

/**
 * The ground in pieces that lie side by side, so that each place is drawn once. Always: the foot, with BMW's strip. With the sign: top, the sides and GLASS, in two
 * parts a side (only where there are panels, for the memory's sake; a multiple of four wide, or it arrives slanted). With a widget: top, the two outer sides and PANE.
 * With the map: MAP_GROUND in place of all of them.
 */
const FOOT_Y = 584, GROUNDS = { top: { x: 0, y: 0, w: W, h: 138 }, sideL: { x: 0, y: 138, w: 256, h: 446 }, sideR: { x: 1664, y: 138, w: 256, h: 446 }, inL: { x: 256, y: 334, w: 148, h: 250 }, inR: { x: 1516, y: 334, w: 148, h: 250 } };
const GLASS = { glassHL: { x: 256, y: 138, w: 704, h: 196 }, glassHR: { x: 960, y: 138, w: 704, h: 196 }, glassLL: { x: 404, y: 334, w: 556, h: 250 }, glassLR: { x: 960, y: 334, w: 556, h: 250 } };
/**
 * The glass behind a widget, measured on photos of BMW's own look (January 2027): one large pane and three at each side, as corners in order; how round a corner is as
 * its third number. The pane's left edge stands 18 px further in than there, clear of the speed. SLASH: a blue band and a red one across it (x at the top, how broad), their lean.
 */
const PANE = { x: 256, y: 138, w: 1408, h: 446 }, PANES = {
    mid: [[714, 143, 22], [1465, 143, 0], [1204, 581, 0], [562, 581, 18], [519, 508, 0]],
    left: [[[375, 143, 20], [429, 143, 0], [336, 337, 0], [274, 337, 0]], [[437, 143, 0], [549, 143, 40], [626, 257, 0], [609, 288, 0], [367, 288, 0]], [[424, 386, 0], [558, 386, 0], [498, 502, 0]]],
    right: [[[1476, 143, 0], [1546, 143, 40], [1596, 246, 0], [1571, 288, 0], [1389, 288, 0]], [[1600, 252, 0], [1645, 337, 0], [1591, 337, 0], [1571, 296, 0]], [[1331, 386, 0], [1506, 386, 0], [1402, 581, 40], [1215, 581, 0]]],
}, SLASH = { blue: [1026, 82], red: [1190, 82], lean: 0.56, to: 512 }, HAIR = [[[592, 288], [827, 288]], [[827, 288], [676, 560]], [[1030, 143], [1263, 545]], [[1127, 288], [1378, 288]], [[977, 545], [1263, 545]]];
/** The widgets, on the same photos. ROWS: engine, setup and sport have one layer. */
const ROWS = { x: 712, y: 256, w: 476, h: 244, engine: { x0: 859, x1: 1131, y: [328, 403], icon: 796, unit: 1148 }, setup: { x0: 841, x1: 1177, y: [296, 360, 424, 488], icon: 775 }, sport: { w: 266, h: 22, bars: [[760, 334], [722, 398]], text: 18 } };
const METER = { x: 720, y: 208, w: 480, h: 368, cx: 960, cy: 388, r: 106, side: 189, over: 157, note: [826, 569] };
const TIRES = { x: 744, y: 236, w: 432, h: 280, num: [816, 1104], unit: [821, 1034], y0: [279, 481], car: [960, 380, 52, 119] }, MEDIA = { x: 840, y: 160, w: 240, h: 240, px: 160, title: 450, artist: 488 };
const FOOT = { x: 0, y: FOOT_Y, w: W, h: 720 - FOOT_Y }, MAP_GROUND = { x: 0, y: 0, w: W, h: FOOT_Y };
/** The lines of light and the beam between the panels; the lines along the top and the foot; the M on the sign; that on the notch. */
const LIGHT_RECT = { x: 750, y: 148, w: 400, h: 480 }, LINE_TOP = { x: 236, y: 95, w: 1448, h: 6 }, LINE_FOOT = { x: 325, y: 621, w: 1287, h: 27 }, WORD_RECT = { x: 888, y: 288, w: 144, h: 104 }, BADGE_RECT = { x: 936, y: 72, w: 48, h: 36 }, MARK = { word: 96, badge: 28 };
/** The glass: its top, its middle, its foot. */
const BLUE = ['#234e9a', '#1a3f82', '#1f4790'];
/** Small things in one sheet, each in its place: the M on the sign, the one on the notch, the range's sign, the plate's words. */
const SMALL = { w: 192, h: 242, points: [0, 178, 192, 64], word: [0, 0, 144, 104], badge: [144, 0, 48, 36], range: [144, 40, 40, 32], sign: [0, 104, 64, 74] };      // and the turn card's units in the corner left (mt_turn.js); the compass's eight points (mt_compass.js)
/** The next turn's card: under the notch, over the map or a widget. */
const TURN = { cx: 960, y: 146 };
module.exports = { TURN, BLUE, MARK, PANE, PANES, SLASH, HAIR, ROWS, METER, TIRES, MEDIA, SMALL, FOOT_Y, GROUNDS, GLASS, FOOT, MAP_GROUND, LIGHT_RECT, LINE_TOP, LINE_FOOT, WORD_RECT, BADGE_RECT, W, SAFE, GROUND, mirror, BAND, SCALE, edge, point, heightOf, speedAt, SPEED, REV, NUMBERS, RECT_L, RECT_R, WINGS, GLOW_L, GLOW_E, FACETS, CUT, SCRATCH, LIGHT, NOTCH, NOTCH_RECT, ICON_RECT, EMBLEM, MAP, SUB, SUB_L, SUB_R, STRIP, READ, UNITS, ROW, TRAP, TRAP_RECT, SIGN, SIGN_RECT };
