'use strict';
/**
 * mt_glass_geom.js - the Glass Wing design's measures, in panel px (1920 x 720), the one source for its shaders, sheets, view,
 * preview and the bake tool. The same numbers as in the design itself (tools/glass/design.html). Pure, Node 8. The right wing is the
 * left one's mirror image about x 960; both are given as the left.
 */
const W = 1920;
const mx = (x) => W - x;
/** The frame: its outer edge leans out down to BEND, then in. Everything on a wing is measured in from it. */
const TOP = 84, BEND = 282, BOT = 584;
const outerX = (y) => (y <= BEND ? 350 + (y - TOP) / (BEND - TOP) * (184 - 350) : 184 + (y - BEND) / (BOT - BEND) * (376 - 184));
/** The scale's channel, the thin inner line of light and the glass, in px in from the frame; and where the scales read 0 and full. */
const BAND = [11, 68], LINE = 82, GLASS = 108;
const S0 = 568, S1 = 100;
const scaleY = (t) => S0 + (S1 - S0) * t;
/** The center panel: its corners, how far they are rounded, and its layer (with the page dots under it). */
const TRAY = [[722, 134], [1198, 134], [1302, 330], [1198, 556], [722, 556], [618, 330]], ROUND = 26;
const trayX = (y) => 618 + (y - 330) / (556 - 330) * (722 - 618);
const MID_RECT = { x: 612, y: 126, w: 696, h: 464 };
const DOTS = { y: 580, step: 21 };
/** The part of the phone's 1088 x 480 map under the center panel, in the panel's own shape. */
const MAP = { x: 618, y: 134, w: 684, h: 422, src: { x: 155, y: 0, w: 778, h: 480 } };
/** A wing's layer, and its painted picture (mt_glass_art.js). */
const RECT_L = { x: 96, y: 44, w: 692, h: 562 }, RECT_R = { x: W - 96 - 692, y: 44, w: 692, h: 562 };
/** The two cards of a wing (left): top and bottom; `text`: where its words start, `room` for them, `song`: the same for a song, `tires`: the middle of the tires' two columns. */
const CARDS = [[356, 454], [464, 562]].map((c) => {
    const text = outerX(c[0] + 33) + GLASS + 86, room = trayX(c[0] + 66) - 14 - 18 - text;
    // tires: the middle of the glass, where both rows are inside its slanted sides
    const tires = (outerX(c[0] + 80) + GLASS + trayX(c[0] + 24) - 14) / 2;
    return { top: c[0], bottom: c[1], text, room, song: text - 36, songRoom: trayX(c[0] + 18) - 14 - 20 - (text - 36), tires };
});
/** The middle of the big figures: speed, and its mirror image, the gear. The driving mode's badge under the gear. */
const LX = 519, RX = W - 519;
const BADGE = { x: RX, y: 303, h: 42 };
/** The icons, painted side by side (mt_glass_art.js) in cells of ICON px. */
const ICONS = ['fuel', 'boost', 'batt', 'epower', 'plug', 'flag', 'leaf', 'adapt'], ICON = 28;
/** The cover on the song page. */
const COVER = { x: 838, y: 152, size: 244 };
/** The design ends above y 615. Under it the ground is black down to BMW's bottom row, so no half dial or sign of BMW's shows. */
const GROUND = require('./mt_config').GROUND, SAFE = 615;

module.exports = { W, mx, TOP, BEND, BOT, outerX, BAND, LINE, GLASS, S0, S1, scaleY, TRAY, trayX, ROUND, MID_RECT, DOTS, MAP, RECT_L, RECT_R, CARDS, LX, RX, BADGE, ICONS, ICON, COVER, GROUND, SAFE };
