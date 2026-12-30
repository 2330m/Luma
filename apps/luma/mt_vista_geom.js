'use strict';
/**
 * mt_vista_geom.js - the Vista design's measures, in panel px (1920 x 720): the one source for its shaders, sheets, view and preview.
 * Pure, Node 8.
 */
const W = 1920, SAFE = 615, GROUND = require('./mt_config').GROUND;
/** A wing: open to the outside, its inner side slanted. The right one is the left one mirrored. e: a point of the slanted edge, n: the way out of it. */
const WING = { top: 378, bot: 598, e: [549, 416], n: [0.9322, 0.3619], r: 30, rb: 26, line: 480 };
const RECT_L = { x: 0, y: 364, w: 584, h: 250 }, RECT_R = { x: 1336, y: 320, w: 584, h: 294 };
const wingX = (y) => WING.e[0] - (y - WING.e[1]) * WING.n[1] / WING.n[0];
/** The range bars: two for a hybrid, one for a petrol car. */
const BAR = { y: 556, h: 11, x: [80, 286], w: 170, parts: 4, wide: 376, wideParts: 8 };
/**
 * The gauge, one gentle arch. For a hybrid the electric power is left of the zero and the revs right of it; a petrol car's revs have all of it.
 * k: 0..1 along it. Points stand square to it: off px over its middle line.
 */
const ARC = { x0: 1424, x1: 1848, zero: 1594, y: 462, bow: 120, half: 9, max: 7000, red: 6000, warm: 5000, cut: 6500 };
const ARC_RECT = { x: 1406, y: 384, w: 464, h: 104 };
const arcZero = (petrol) => (petrol ? 0 : (ARC.zero - ARC.x0) / (ARC.x1 - ARC.x0));
const arcSlope = (k) => -ARC.bow * (1 - 2 * k) / (ARC.x1 - ARC.x0);
function arcPoint(k, off) { const m = arcSlope(k), l = Math.hypot(1, m), o = off || 0; return [ARC.x0 + (ARC.x1 - ARC.x0) * k + o * m / l, ARC.y - ARC.bow * k * (1 - k) - o / l]; }
const arcAngle = (k) => Math.atan(arcSlope(k));
/** Where a rev is on it, 0..1. */
const arcRev = (rpm, petrol) => { const z = arcZero(petrol); return z + (1 - z) * Math.max(0, Math.min(1, rpm / ARC.max)); };

const SPEED = { x: 270, y: 410, px: 160, unit: 459 }, SIGN = { x: 424, y: 349, w: 64, h: 80 }, SIGN_RECT = { x: 418, y: 343, w: 80, h: 94 };
const HEAD = { gear: 1424, mode: 1580, line: 1594, rpm: 1782, unit: 1846, y: 364 };
/** The pager's dots, and the next turn under them. */
const DOTS = { x: 896, y: 40, step: 32, n: 5 }, TURN = { x: 681, y: 70, w: 558, h: 110, r: 16, lane: 35, lanes: 4 }, TOP_RECT = { x: 676, y: 26, w: 568, h: 160 };
/** The center's own drawing. low: with the next turn over it; high: without one it moves up and grows. */
const MID_RECT = { x: 556, y: 58, w: 808, h: 478 };
const COVER = { low: { x: 572, y: 204, size: 310 }, high: { x: 572, y: 98, size: 390 }, px: 300, right: 1348 };
/** The car's picture is as large as it gets (k 1.22); its middle is 2 px under the car's own. */
const CAR = { low: { y: 360, k: 1 }, high: { y: 300, k: 1.22 }, w: 205, h: 410, dx: 84, dy: 166 };
const TRIP = { low: 0, high: -52, line: 416 };
/** The ground's strips on the map's page: left, right, foot, top. Between them there is only the map. */
const EDGES = [{ x: 0, y: 0, w: 496, h: GROUND }, { x: 1424, y: 0, w: 496, h: GROUND }, { x: 496, y: 456, w: 928, h: GROUND - 456 }, { x: 496, y: 0, w: 928, h: 136 }];
/** The dusk is painted once at half size and drawn twice as large. */
const DUSK = { w: 960, h: 308 }, SKY = { w: 480, h: 154 };
/** The pills' icons: a small sheet of cells. */
const ICONS = { w: 64, h: 32, cell: 32 };
/** The pills at the foot: the song's from the left, the range's to the right. */
const PILL = { y: 536, h: 62, left: 531, right: 1389, r: 15, thumb: 42 }, PILL_RECT = { x: 528, y: 532, w: 864, h: 70 };
/**
 * The phone's map. Its picture is 1088 x 480, or 1632 x 656 where CarPlay was started with the patch for it (cluster-map-layouts.json).
 * native: pixel for pixel, not stretched: the sharpest, and the least to draw; fit: all of it, as high as the design; fill: as wide as it can be without lying under BMW's AUTO H and (P) (from x 1768), an eighth of its height cut; inside: small, clear of both wings.
 */
const MAPS = {
    native: { small: { x: 416, y: 56, w: 1088, h: 480 }, full: { x: 416, y: 77, w: 1088, h: 438 } },
    fit: { small: { x: 263, y: 0, w: 1394, h: 615 }, full: { x: 195, y: 0, w: 1530, h: 615 } },
    fill: { small: { x: 160, y: 0, w: 1600, h: 615, src: { x: 0, y: 31, w: 1088, h: 418 } } },
    inside: { small: { x: 552, y: 92, w: 816, h: 360 }, full: { x: 552, y: 108, w: 816, h: 328 } },
};
Object.keys(MAPS).forEach((k) => Object.keys(MAPS[k]).forEach((s) => { const m = MAPS[k][s]; m.whole = !m.src; m.src = m.src || { x: 0, y: 0, w: 1088, h: 480 }; m.id = k + ' ' + s; }));
/** The same places, with the phone asked for the large picture (the setting Sharper phone map). It is more work for phone, head unit and cluster: not by itself. */
const SHARP = {};
Object.keys(MAPS).forEach((k) => { SHARP[k] = {}; Object.keys(MAPS[k]).forEach((s) => { const m = MAPS[k][s]; SHARP[k][s] = m.whole ? Object.assign({}, m, { id: m.id + ' sharp', layout: 'luma/wide' }) : m; }); });
const mapSlot = (fit, full, sharp) => { const m = (sharp ? SHARP : MAPS)[fit] || (sharp ? SHARP : MAPS).native; return (sharp && full && m.full) || m.small; };

module.exports = { W, SAFE, GROUND, WING, RECT_L, RECT_R, wingX, BAR, ARC, ARC_RECT, arcZero, arcSlope, arcPoint, arcAngle, arcRev, SPEED, SIGN, SIGN_RECT, HEAD, DOTS, TURN, TOP_RECT, MID_RECT, COVER, CAR, DUSK, ICONS, TRIP,
    PILL, PILL_RECT, MAPS, SHARP, SKY, EDGES, mapSlot };
