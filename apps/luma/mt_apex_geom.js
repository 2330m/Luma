'use strict';
/**
 * mt_apex_geom.js - the Apex design's measures, in panel px (1920 x 720): the one source for its shaders, sheets, view and preview.
 * Pure, Node 8.
 */
const W = 1920, SAFE = 615, GROUND = require('./mt_config').GROUND;
/** The tachometer: its upper edge climbs to 2,880 rpm, then runs flat; the band hangs BAR px under it. */
const TACH = { x0: 210, x1: 1520, top: 132, rise: 198, flat: 0.36, pow: 1.85, bar: 54, max: 8000, red: 6000, cut: 6500 };
const TACH_RECT = { x: 190, y: 76, w: 1352, h: 320 };
function tachPoint(t) {
    const f = Math.max(0, Math.min(1, t)), u = Math.max(0, 1 - f / TACH.flat);
    return [TACH.x0 + f * (TACH.x1 - TACH.x0), TACH.top + TACH.rise * Math.pow(u, TACH.pow)];
}
const upper = (x) => tachPoint((x - TACH.x0) / (TACH.x1 - TACH.x0))[1];
/** A line square to the upper edge at t: where it starts, its direction along the edge (c, s), its length down to the lower edge. */
function tachNormal(t) {
    const p = tachPoint(t), a = tachPoint(t - 0.004), b = tachPoint(t + 0.004), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, c = (b[0] - a[0]) / l, s = (b[1] - a[1]) / l;
    let lo = 0, hi = TACH.bar;
    for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (p[1] + c * m < upper(p[0] - s * m) + TACH.bar) lo = m; else hi = m; }
    return { x: p[0], y: p[1], c, s, len: hi, ex: p[0] - s * hi, ey: p[1] + c * hi };
}
/** Eleven shift lights: from 1,500 rpm under the redline (FROM, where it is 6,000) one more every PER, the last 500 over it. */
const LEDS = { x: 740, y: 42, step: 44, r: 8, n: 11, from: 4500, per: 200 }, LEDS_RECT = { x: 712, y: 14, w: 496, h: 56 };
/** The rpm in figures: left of BMW's AUTO H and under the dash's edge. */
const BOX = { x: 1540, y: 106, w: 204, h: 98, r: 8 }, BOX_RECT = { x: 1536, y: 102, w: 212, h: 106 };
/** Range, fuel, coolant and boost, over the tachometer's foot. */
const LEFT_RECT = { x: 150, y: 104, w: 176, h: 126 }, FUEL = { x: 158, y: 142, w: 20, h: 8, step: 24, n: 8 };
/** Speed, the selector's letters, the driving mode. */
const SPEED = { right: 468, y: 492, unit: 532 }, LETTERS = { x: 186, step: 50, y: 582 };
const MODE = { x: 566, y: 404, w: 150 }, MODE_RECT = { x: 486, y: 358, w: 160, h: 92 };
/** The center panel, its layer, the gear's badge in it, and the part of the phone's 1088 x 480 map that shows there. */
const MID = { x: 668, y: 248, w: 644, h: 326, r: 14, cx: 990 }, MID_RECT = { x: 660, y: 240, w: 660, h: 342 };
const GEAR = { x: 1210, y: 262, w: 84, h: 72 };
const MAP = { x: MID.x, y: MID.y, w: MID.w, h: MID.h, src: { x: 70, y: 0, w: 948, h: 480 } };
const COVER = { size: 148, x: MID.cx - 74, y: MID.y + 22 };
/** The power flow: three boxes [middle, width, height] and the two lines between them. */
const FLOW = { y: 417, engine: [792, 152, 84], wheels: [990, 124, 96], battery: [1188, 152, 84], left: [878, 918], right: [1062, 1102] };
/** The seven rows on the right: their baselines, their two ends. */
const ROWS = { x0: 1384, x1: 1780, y: 274, step: 45, n: 7 }, ROWS_RECT = { x: 1378, y: 250, w: 408, h: 310 };

module.exports = { W, SAFE, GROUND, TACH, TACH_RECT, tachPoint, tachNormal, upper, LEDS, LEDS_RECT, BOX, BOX_RECT, LEFT_RECT, FUEL, SPEED, LETTERS, MODE, MODE_RECT, MID, MID_RECT, GEAR, MAP, COVER, FLOW, ROWS, ROWS_RECT };
