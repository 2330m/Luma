'use strict';
/**
 * mt_ring_sheets.js - the Ring theme's static art, drawn once into R8 coverage sheets (mt_raster.js) that its shaders
 * colour: the dial's ticks and numerals, and each wing's scale labels and icons. Node 8.
 */
const R = require('./mt_ring_geom');
const { Sheet } = require('./mt_raster');
const { ring: FACE } = require('./mt_fonts');
const L = require('./mt_ring_looks');
const Rl = require('./mt_redline');

/** Capital height of a font size in px (the design gives sizes). */
const cap = (size) => size * FACE.capHeight / FACE.size;

function dial(get) {
    const Z = Rl.of(get || (() => undefined));
    const s = new Sheet(R.SHEET.w, R.SHEET.h, R.SHEET.x, R.SHEET.y);
    // butt-ended ticks: thin quads
    const tick = (deg, r0, r1, w) => {
        const a = R.polar(r0, deg), b = R.polar(r1, deg), t = deg * Math.PI / 180, nx = Math.cos(t) * w / 2, ny = Math.sin(t) * w / 2;
        s.fill([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]);
    };
    for (let rpm = 0; rpm <= R.MAX; rpm += 250) {
        if (rpm === Z.cut) continue;           // the white fuel-cut line is there
        const major = rpm % 1000 === 0;
        tick(R.degOf(rpm), major ? 262 : 275, 289, major ? 5.5 : 2);
    }
    for (let n = 0; n <= R.MAX / 1000; n++) {
        // the numeral on the red zone's edge stands a little before it, whole on the white
        const p = R.polar(232, R.degOf(n * 1000) - (n * 1000 === Z.red ? 6 : 0));
        s.text(FACE, String(n), p[0], p[1] + 13, cap(40), { align: 'center' });
    }
    s.text(FACE, '×1000', 1008, 608, cap(18));
    s.text(FACE, 'RPM', 1008, 627, cap(18));
    return s;
}

/** Strokes of an icon in its own coordinates from (x, y). */
function pen(s, x, y) {
    const at = (p) => [x + p[0], y + p[1]];
    return {
        line: (pts, w) => s.poly(pts.map(at), w),
        fill: (pts) => s.fill(pts.map(at)),
        disc: (cx, cy, r) => s.disc(x + cx, y + cy, r),
        wave: (x0, x1, y0, w) => {
            const pts = [];
            for (let i = 0; i <= 24; i++) pts.push([x0 + (x1 - x0) * i / 24, y0 - 2 * Math.sin((x1 - x0) * i / 24 * Math.PI / 8)]);
            s.poly(pts.map(at), w);
        },
    };
}

/** The icons, each from its own corner (x, y). */
const ICON = {
    coolant: (s, x, y) => {                    // a thermometer in water
        const i = pen(s, x, y);
        i.line([[16, 2], [16, 26]], 2.4);
        [8, 15, 22].forEach((k) => i.line([[16, k], [23, k]], 2.4));
        i.disc(16, 28, 4.4);
        i.wave(2, 32, 30, 2.4); i.wave(2, 32, 37, 2.4);
    },
    fuel: (s, x, y) => {                       // a pump, its filler side
        const i = pen(s, x, y);
        i.fill([[0, 12], [8, 7], [8, 17]]);
        i.line([[13, 32], [13, 5], [31, 5], [31, 32]], 2.2);
        i.fill([[16, 8], [28, 8], [28, 17], [16, 17]]);
        i.line([[31, 12], [36, 12], [36, 26], [34.5, 28], [32, 28], [31, 26]], 2.2);
        i.line([[10, 32], [34, 32]], 2.2);
    },
    oil: (s, x, y) => {                        // a can with a thermometer
        const i = pen(s, x, y);
        i.line([[22, 2], [22, 20]], 2.2);
        [7, 13].forEach((k) => i.line([[22, k], [27, k]], 2.2));
        i.line([[4, 24], [10, 18], [18, 22], [38, 14], [42, 18], [30, 28], [8, 28], [4, 24]], 2.2);
        i.wave(8, 44, 35, 2.2);
    },
    batt: (s, x, y) => {                       // the high-voltage battery: a cell with a bolt
        const i = pen(s, x, y);
        i.line([[2, 4], [32, 4], [32, 24], [2, 24], [2, 4]], 2.2);
        i.line([[36, 10], [36, 18]], 3);
        i.fill([[18.5, 7], [11, 15], [17, 15]]);
        i.fill([[15.5, 21], [23, 13], [17, 13]]);
    },
    boost: (s, x, y) => { s.ring(x + 16, y + 18, 11, 2.4); s.disc(x + 16, y + 18, 4); pen(s, x, y).line([[16, 7], [35, 7]], 2.4); pen(s, x, y).line([[27, 18], [35, 18], [35, 7]], 2.4); },
};
/** How far each icon reaches: [width, height]. */
const SIZE = { coolant: [32, 40], fuel: [37, 34], oil: [46, 38], batt: [38, 28], boost: [37, 31] };
/** The design's own places, set by eye: [text, x, baseline] and the icon's corner. */
const OWN = {
    left: { coolant: { at: 0, t: [['– 265 °F', 488, 136], ['– 210', 471, 190], ['– 160', 455, 245], ['– 100', 442, 316]], i: [498, 257] }, fuel: { at: 1, t: [['– 1/1', 444, 424], ['–', 462, 508], ['– 0', 498, 592]], i: [494, 468] } },
    right: { oil: { at: 0, t: [['320 °F –', 1432, 136], ['210 –', 1464, 218], ['100 –', 1478, 316]], i: [1372, 226] }, batt: { at: 1, t: [['100 –', 1476, 424], ['50 –', 1458, 508], ['0 % –', 1422, 592]], i: [1356, 474] } },
};
/** Where a mark at k (0..1) of an arc stands beside it: [x, baseline] on the left wing. */
function mark(k, low) {
    const a = low ? -R.ARC.hi + k * (R.ARC.hi - R.ARC.lo) : R.ARC.lo + k * (R.ARC.hi - R.ARC.lo), x = R.CX - R.ARC.r * Math.cos(a), y = R.CY - R.ARC.r * Math.sin(a);
    return [x + 8, y + (k > 0.9 && !low ? 15 : k < 0.1 && low ? -7 : 9)];
}
/** Where the lower gauge's icon stands, from y to y. On the left the design's place is free only beside the fuel's bare middle mark. */
const iconY = (name, id) => (name === 'left' && id !== 'fuel' ? [430, 472] : [(name === 'left' ? R.ICONS.L : R.ICONS.R)[1][1], (name === 'left' ? R.ICONS.L : R.ICONS.R)[1][3]]);
function side(name, get) {
    const right = name === 'right', w = right ? R.WING_R : R.WING_L, s = new Sheet(w.w, w.h, w.x, w.y), c = cap(21), all = L.configOf(get || (() => undefined)).gauges;
    (right ? all.slice(2) : all.slice(0, 2)).forEach((id, n) => {
        const own = OWN[name][id], g = L.GAUGES[id]; if (!g.icon) return;
        const write = (l) => s.text(FACE, l[0], l[1], l[2], c, right ? { align: 'right' } : undefined);
        if (own && own.at === n) { own.t.forEach(write); ICON[g.icon](s, own.i[0], own.i[1]); return; }
        g.marks.forEach((m) => { const p = mark(m[0], n === 1); write([right ? (m[1] + ' –').trim() : ('– ' + m[1]).trim(), Math.round(right ? 2 * R.CX - p[0] : p[0]), Math.round(p[1])]); });
        // the icon in the middle of its place, which the shader tints for a warning
        const b = (right ? R.ICONS.R : R.ICONS.L)[n], y = n ? iconY(name, id) : [b[1], b[3]], z = SIZE[g.icon]; ICON[g.icon](s, Math.round((b[0] + b[2] - z[0]) / 2), Math.round((y[0] + y[1] - z[1]) / 2));
    });
    return s;
}
const left = (get) => side('left', get), right = (get) => side('right', get);

module.exports = { ICON, SIZE, iconY, dial, left, right, cap };
