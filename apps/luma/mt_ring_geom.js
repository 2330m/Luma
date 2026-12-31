'use strict';
/**
 * mt_ring_geom.js - the Ring theme's measures, in panel px (1920 x 720), the one source for its shaders, sheets, view
 * and preview. Pure, Node 8. Angles in degrees, 0 straight up, clockwise.
 */
const CX = 960, CY = 360;
/** The scale: 0 to 8,000 rpm, red from 6,000, the engine's fuel cut at 6,500 (B48 in a 530e). */
const MAX = 8000, RED = 6000, CUT = 6500;
/** rpm -> angle, a little tighter at the low end. */
const STOPS = [[0, 180], [1000, 200], [2000, 224], [3000, 252], [4000, 282], [5000, 314], [6000, 348], [6500, 366], [7000, 386], [8000, 424]];
function degOf(rpm) {
    const v = Math.max(0, Math.min(MAX, rpm));
    for (let i = 1; i < STOPS.length; i++) {
        const a = STOPS[i - 1], b = STOPS[i];
        if (v <= b[0]) return a[1] + (v - a[0]) / (b[0] - a[0]) * (b[1] - a[1]);
    }
    return STOPS[STOPS.length - 1][1];
}
function polar(r, deg) { const a = deg * Math.PI / 180; return [CX + r * Math.sin(a), CY - r * Math.cos(a)]; }

/**
 * The bezel's outer radius. Slid aside by SLIDE the ring ends at x 1417, before the black box that BMW draws over the panel (mt_config.js, CAR.box), and is
 * clear of BMW's gear letter. The left gauges give way by ASIDE meanwhile, so that the map between them is as large as it was.
 */
const OUTER = 339, SLIDE = 118, ASIDE = 138;
/** The red wedge: its two edges, and its gradient's centre and half size (the design's: the wedge's own box). */
const wedgeOf = (red) => {
    const from = degOf(red), to = degOf(MAX) + 12;
    const a = polar(290, from), b = polar(290, to), c = polar(196, to);
    return { from, to, gx: (a[0] + b[0]) / 2, gy: (CY - 290 + c[1]) / 2, gw: (b[0] - a[0]) / 2, gh: (c[1] - CY + 290) / 2 };
}, WEDGE = wedgeOf(RED);
const RECT = { x: CX - 380, y: 0, w: 760, h: 720 };
const SHEET = { x: CX - 290, y: CY - 290, w: 580, h: 580 };

/** The wings' arcs: radius, the angles above and below the horizontal (radians), their length in px. */
const RADS = Math.PI / 180;
const ARC = { r: 528, lo: 6 * RADS, hi: 27 * RADS, len: 21 * RADS * 528 };
const WING_L = { x: 420, y: 95, w: 180, h: 520 }, WING_R = { x: 1320, y: 95, w: 332, h: 520 };
/** The icons' boxes (x0, y0, x1, y1), upper and lower arc: the shader tints them for a warning. */
const ICONS = { L: [[493, 253, 535, 301], [488, 466, 534, 506]], R: [[1366, 222, 1420, 266], [1350, 468, 1398, 506]] };
/** The hybrid's power bar and the electric range over it, right of the battery arc. */
const POWER = { x: 1572, y: 522, half: 44 };
const RANGE = { x: 1572, label: 456, value: 486 };

/**
 * The live map's slot: 11 px clear of the slid bezel, 8 px of the left wing's icons. `src`: the middle of the phone's 1088 x 480 map, in the slot's
 * own shape, so nothing is stretched.
 */
const MAP = { x: 400, y: 160, w: 328, h: 400, r: 16, src: { x: 348, y: 0, w: 392, h: 480 } };
const TRIP = { x: 430, y: 188, w: 292 };
const BADGE = { y: 444.5, h: 27 };

module.exports = { CX, CY, MAX, RED, CUT, STOPS, degOf, polar, OUTER, SLIDE, ASIDE, wedgeOf, WEDGE, RECT, SHEET, ARC, WING_L, WING_R, ICONS, POWER, RANGE, MAP, TRIP, BADGE };
