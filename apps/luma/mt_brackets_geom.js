'use strict';
/**
 * mt_brackets_geom.js - the Brackets design's measures, in panel px (1920 x 720): the one source for its shaders, sheets, view and preview.
 * Pure, Node 8. The right side is the left one mirrored at x 960.
 */
const W = 1920, GROUND = 668;
/**
 * A bracket: a part of a circle that bulges outward, from the foot (0) to the top (1). half: how far it reaches from the circle's middle to each
 * end, radians. Its bands, by their distance from the middle line: the light, the recess, the chrome; teeth inside, numerals outside.
 */
const ARC = { x: 789.4, y: 307, r: 281.9, half: 1.0533, fill: 12, recess: 17.5, chrome: 22.5, tooth: 19 };
ARC.len = ARC.r * ARC.half * 2;
const SPEED = { max: 160, step: 20, teeth: 16 }, REV = { max: 7000, step: 1000, teeth: 14, red: 6000, cut: 6500 };
/** A point of the left one: u 0..1 along it, off px to the outside. */
function point(u, off) { const a = (u - 0.5) * 2 * ARC.half, r = ARC.r + (off || 0); return [ARC.x - r * Math.cos(a), ARC.y - r * Math.sin(a)]; }
const FOOT = point(0), TOP = point(1);

const RECT_L = { x: 428, y: 0, w: 304, h: 612 }, RECT_R = { x: W - 732, y: 0, w: 304, h: 612 };
const LEFT = { x: 48, y: 160, w: 364, h: 392 }, RIGHT = { x: 1452, y: 128, w: 420, h: 424 };
const SIGN = { x: 398, y: 62, w: 60, h: 76 }, SIGN_RECT = { x: 390, y: 54, w: 76, h: 92 };
const BAR = { x: 120, w: 280, h: 10, y: [248, 328] };
/** A quarter ring in the lower corner: from its foot (0) up and out (1). */
const CORNER = { x: 178, y: 424, r: 108, a: 0.68, value: 208 };
const cornerPoint = (u, off) => { const g = Math.PI * (0.5 - CORNER.a * u), r = CORNER.r + (off || 0); return [CORNER.x - r * Math.cos(g), CORNER.y + r * Math.sin(g)]; };
const BADGE = { right: 1720, y: 149, h: 34 }, GEAR = { x: 1482 };
const DIAL = { x: 1612, y: 276, r: 78, full: 0.8 }, CARD = { x: 1492, y: 196, w: 266, h: 190, r: 16, thumb: 92, pad: 16 };
const MID_RECT = { x: 596, y: 72, w: 728, h: 470 }, CAR = { x: 960, y: 315, k: 1.16, w: 205, h: 410 };
const CALL = { y: [215, 395], left: 771, right: 1149 }, TIRE = { x: [700, 1220], y: [215, 395], w: 170, h: 106 };
const COVER = { x: 848, y: 92, size: 224 }, WAVE = { x: 736, y: 446, n: 56, step: 8 };
const PILLS_RECT = { x: 196, y: 541, w: 1528, h: 56 }, PILL = { y: 545, h: 48, r: 12, left: [198, 320], mid: [790, 340] };
const DOTS = { x: 924, y: 60, step: 24, n: 4 }, DOTS_RECT = { x: 912, y: 50, w: 96, h: 20 };
/** The phone's map, pixel for pixel, between the brackets; and the ground's strips round its middle, so that nothing is drawn over the map itself. */
const MAP = { x: 416, y: 56, w: 1088, h: 480, src: { x: 0, y: 0, w: 1088, h: 480 }, whole: true, id: 'brackets' };
const EDGES = [{ x: 0, y: 0, w: 640, h: GROUND }, { x: 1280, y: 0, w: 640, h: GROUND }, { x: 640, y: 456, w: 640, h: GROUND - 456 }, { x: 640, y: 0, w: 640, h: 136 }];

module.exports = { W, GROUND, ARC, SPEED, REV, point, FOOT, TOP, RECT_L, RECT_R, LEFT, RIGHT, SIGN, SIGN_RECT, BAR, CORNER, cornerPoint, BADGE, GEAR, DIAL, CARD, MID_RECT, CAR, CALL, TIRE, COVER, WAVE,
    PILLS_RECT, PILL, DOTS, DOTS_RECT, MAP, EDGES };
