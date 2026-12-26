'use strict';
/**
 * mt_ring_sheets.js - the Ring theme's static art, drawn once into R8 coverage sheets (mt_raster.js) that its shaders
 * colour: the dial's ticks and numerals, and each wing's scale labels and icons. Node 8.
 */
const R = require('./mt_ring_geom');
const { Sheet } = require('./mt_raster');
const { ring: FACE } = require('./mt_fonts');

/** Capital height of a font size in px (the design gives sizes). */
const cap = (size) => size * FACE.capHeight / FACE.size;

function dial() {
    const s = new Sheet(R.SHEET.w, R.SHEET.h, R.SHEET.x, R.SHEET.y);
    // butt-ended ticks: thin quads
    const tick = (deg, r0, r1, w) => {
        const a = R.polar(r0, deg), b = R.polar(r1, deg), t = deg * Math.PI / 180, nx = Math.cos(t) * w / 2, ny = Math.sin(t) * w / 2;
        s.fill([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]);
    };
    for (let rpm = 0; rpm <= R.MAX; rpm += 250) {
        if (rpm === R.CUT) continue;           // the white fuel-cut line is there
        const major = rpm % 1000 === 0;
        tick(R.degOf(rpm), major ? 262 : 275, 289, major ? 5.5 : 2);
    }
    for (let n = 0; n <= R.MAX / 1000; n++) {
        // the numeral on the red zone's edge stands a little before it, whole on the white
        const p = R.polar(232, R.degOf(n * 1000) - (n * 1000 === R.RED ? 6 : 0));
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

function left() {
    const s = new Sheet(R.WING_L.w, R.WING_L.h, R.WING_L.x, R.WING_L.y), c = cap(21);
    [['– 265 °F', 488, 136], ['– 210', 471, 190], ['– 160', 455, 245], ['– 100', 442, 316],
        ['– 1/1', 444, 424], ['–', 462, 508], ['– 0', 498, 592]].forEach((l) => s.text(FACE, l[0], l[1], l[2], c));
    let i = pen(s, 498, 257);                  // coolant: a thermometer in water
    i.line([[16, 2], [16, 26]], 2.4);
    [8, 15, 22].forEach((y) => i.line([[16, y], [23, y]], 2.4));
    i.disc(16, 28, 4.4);
    i.wave(2, 32, 30, 2.4); i.wave(2, 32, 37, 2.4);
    i = pen(s, 494, 468);                      // fuel pump, its filler side
    i.fill([[0, 12], [8, 7], [8, 17]]);
    i.line([[13, 32], [13, 5], [31, 5], [31, 32]], 2.2);
    i.fill([[16, 8], [28, 8], [28, 17], [16, 17]]);
    i.line([[31, 12], [36, 12], [36, 26], [34.5, 28], [32, 28], [31, 26]], 2.2);
    i.line([[10, 32], [34, 32]], 2.2);
    return s;
}

function right() {
    const s = new Sheet(R.WING_R.w, R.WING_R.h, R.WING_R.x, R.WING_R.y), c = cap(21);
    [['320 °F –', 1432, 136], ['210 –', 1464, 218], ['100 –', 1478, 316],
        ['100 –', 1476, 424], ['50 –', 1458, 508], ['0 % –', 1422, 592]].forEach((l) => s.text(FACE, l[0], l[1], l[2], c, { align: 'right' }));
    let i = pen(s, 1372, 226);                 // oil temperature: a can with a thermometer
    i.line([[22, 2], [22, 20]], 2.2);
    [7, 13].forEach((y) => i.line([[22, y], [27, y]], 2.2));
    i.line([[4, 24], [10, 18], [18, 22], [38, 14], [42, 18], [30, 28], [8, 28], [4, 24]], 2.2);
    i.wave(8, 44, 35, 2.2);
    i = pen(s, 1356, 474);                     // the high-voltage battery: a cell with a bolt
    i.line([[2, 4], [32, 4], [32, 24], [2, 24], [2, 4]], 2.2);
    i.line([[36, 10], [36, 18]], 3);
    i.fill([[18.5, 7], [11, 15], [17, 15]]);
    i.fill([[15.5, 21], [23, 13], [17, 13]]);
    return s;
}

module.exports = { dial, left, right, cap };
