'use strict';
/**
 * mt_boomerang_geom.js - the Boomerang design's measures, in panel px (1920 x 720): the one source for its shaders, sheets, view and preview.
 * Pure, Node 8. The right side is the left one mirrored at x 960. The brackets' curves are Brackets' forged ones (mt_brackets_geom.js).
 */
const B = require('./mt_brackets_geom');

const W = 1920, FORGED = B.FORGED, LEN = FORGED.foot - FORGED.top;
const REV = { max: 8000, step: 1000, shift: 5500, red: 6000, cut: 6500 }, SPEED = { max: 160, step: 20 }, STEPS = 8;
const RECT_L = { x: 476, y: 66, w: 232, h: 512 }, RECT_R = { x: W - 708, y: 66, w: 232, h: 512 };
/** The scale's five numbers, from the foot up: where each stands (its middle, its baseline); and the words under the right one. */
const NUMBERS = [[663, 563], [629, 447], [594, 323], [631, 196], [668, 96]], UNDER = [541, 565];
/** A widget's box; c: its middle. */
const WING = { w: 320, y: 180, h: 208, c: [349, 1571] };
const wing = (i) => ({ x: WING.c[i] - WING.w / 2, y: WING.y, w: WING.w, h: WING.h });
const BAR = { w: 188, y: [229, 309] }, DIAL = { y: 268, r: 78, full: 0.8 }, CROSS = { y: 306, dx: 57, dy: [268, 342] }, THUMB = { size: 100, y: 188 }, LINE = { y: 366, w: 200 }, TURN = { y: 196, w: 150, h: 58 };
const ROWS = { w: 220, y: [218, 262, 306, 350] };
/** A corner gauge, and where its value, its icon and its unit stand. */
const BEZEL = B.BEZEL, CORNER = { x: 20, y: 384, w: 200, h: 172, icon: [40, 518], unit: [44, 492], value: [186, 446] }, CORNER_R = { x: W - 220, y: 384, w: 200, h: 172 };
const SIGN = B.SIGN, PLATE = { x: 324, y: 392 }, SIGN_RECT = { x: 316, y: 384, w: 76, h: 92 };
const MID = { big: [270, 118], line: 293, low: [375, 76] }, TAB = { w: 208, h: 45 }, RAIL = { y: 565, left: 268, right: 1652 };

module.exports = { W, GROUND: B.GROUND, FORGED, forgedX: B.forgedX, LEN, REV, SPEED, STEPS, RECT_L, RECT_R, NUMBERS, UNDER, WING, wing, BAR, DIAL, CROSS, THUMB, LINE, TURN, ROWS, BEZEL, CORNER, CORNER_R, SIGN, PLATE, SIGN_RECT, MID, TAB, RAIL, WING_MAP: B.WING_MAP };
