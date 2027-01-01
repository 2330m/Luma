'use strict';
/**
 * mt_mwing_geom.js - the M-Wing design's measures, in panel px (1920 x 720): the one source for its shaders, sheets, view and preview.
 * Pure, Node 8. Everything is given for the left side; the right one is mirrored about the middle (mirror()).
 */
const W = 1920, SAFE = 615, GROUND = require('./mt_config').GROUND;
const mirror = (x) => W - x;
/**
 * A gauge: a band that climbs from its foot out to the bend and back in to its top. foot, tip, head: the x of its middle line there; half: half its
 * breadth, measured level. bend: how far along the scale the bend is. The dash's edge hides what is higher than `top` at its ends, and BMW's AUTO H
 * begins 12 px outside of the right one's tip: so it is lower and narrower than it was drawn first.
 */
const BAND = { foot: 314, tip: 166, head: 333, top: 98, mid: 264, bot: 515, bend: 0.45, half: 26, fill: 18 };
/** A place on the scale (0..1): [x of the middle line, y]. */
function point(t) {
    const B = BAND, f = Math.max(0, Math.min(1, t));
    if (f <= B.bend) { const k = f / B.bend; return [B.foot + (B.tip - B.foot) * k, B.bot + (B.mid - B.bot) * k]; }
    const k = (f - B.bend) / (1 - B.bend); return [B.tip + (B.head - B.tip) * k, B.mid + (B.top - B.mid) * k];
}
const heightOf = (t) => point(t)[1];
/** The middle line's x at a height. */
const lineX = (y) => { const B = BAND; return y >= B.mid ? B.tip + (B.foot - B.tip) * (y - B.mid) / (B.bot - B.mid) : B.tip + (B.head - B.tip) * (B.mid - y) / (B.mid - B.top); };
const SPEED = { max: 200, marks: [0, 20, 40, 60, 80, 100, 120, 160, 200] }, REV = { max: 8000, marks: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
/** The numbers stand this far outside of the middle line; their size. */
const NUMBERS = { out: 39, px: 25, tick: 23 };
const RECT_L = { x: 72, y: 78, w: 316, h: 454 }, RECT_R = { x: 1532, y: 78, w: 300, h: 454 };
/** The two halves of colour between the gauges, their rails at the top and the foot, and where each half ends toward the middle: at the top, at the foot. */
const WINGS = { x: 184, y: 92, w: 1552, h: 430, in: [945, 790], rail: 5 };
/** Thin lines beside the middle: from, to. */
const SLASH = [[730, 134], [892, 496]];
/** Luma's own sign in the middle: the cluster's outline once more, small, round the name. */
const EMBLEM = { x: 760, y: 200, w: 400, h: 216, cy: 308, tip: 178, lean: 0.62, high: 92, word: 323 };
/** The phone's map, pixel for pixel and so at its sharpest; the wings' colours fade out over its two sides. */
const MAP = { x: 416, y: 100, w: 1088, h: 413, src: { x: 0, y: 33, w: 1088, h: 413 } };
/** A small bar beside each big one: from its foot to its top; the three numbers of its scale [x, baseline], its sign, its unit. */
const SUB = { foot: [408, 495], top: [308, 332], r: 5, nums: [[420, 503], [340, 421], [294, 340]], icon: [428, 436], unit: [420, 372] };
const SUB_L = { x: 240, y: 312, w: 220, h: 200 }, SUB_R = { x: 1460, y: 312, w: 220, h: 200 };
/** Speed, gear: their middle, their baselines. */
const READ = { speed: 540, gear: 1410, y: 291, px: 118, unit: 332, second: 383, secondUnit: 405 };
/** The units over the scales: inside of the wings, where the dash's edge hides nothing. */
const UNITS = { x: 372, y: 130 };
/** The row at the foot, over BMW's own strip. */
const ROW = { y: 594, clock: 88, range: 256, letter: 1416, outside: 1832 };
const TRAP = { cx: 960, y: 561, h: 44, lean: 24, pad: 34, gap: 52, line: 592, most: 268 }, TRAP_RECT = { x: 688, y: 556, w: 544, h: 54 };
const SIGN = { w: 60, h: 76 }, SIGN_RECT = { x: 600, y: 521, w: 76, h: 92 };

module.exports = { W, SAFE, GROUND, mirror, BAND, point, heightOf, lineX, SPEED, REV, NUMBERS, RECT_L, RECT_R, WINGS, SLASH, EMBLEM, MAP, SUB, SUB_L, SUB_R, READ, UNITS, ROW, TRAP, TRAP_RECT, SIGN, SIGN_RECT };
