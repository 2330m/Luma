'use strict';
/* The compass widget of iD8 Focus and iD8 Drive: its points, the way past north, and what it does without a heading. Node 8 compatible. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const EventEmitter = require('events');
const A = '../apps/luma/';
const C = require(A + 'mt_compass');
const M = require(A + 'mt_mwing_geom');
const Vs = require(A + 'mt_vista_state');
const { Engine } = require(A + 'mt_engine');
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps', 'luma', 'app.json'), 'utf8'));
const OTHERS = { mwing: require(A + 'mt_mwing'), slant: require(A + 'mt_slant') }, DESIGNS = { gallery: require(A + 'mt_gallery'), id8drive: require(A + 'mt_id8drive') }, HAVE = Object.keys(DESIGNS);
const quiet = { info() {}, warn() {}, error() {}, debug() {} }, turn = (a, b) => ((a - b) % 360 + 540) % 360 - 180;
const view = (W, heading, page) => W.build({ signals: Object.assign(Vs.signalsOf({ speed: 60, stage: 'D' }, { rpm: 2000, tankLitres: 46 }), { heading }), page: page || 'compass', clock: { h: 9, m: 39 }, get: () => undefined });

function drive(design, set) {
    const v = {}; app.settings.forEach((x) => { v[x.key] = x.default; }); Object.keys(v).filter((k) => /^mode[A-Z]/.test(k)).forEach((k) => { v[k] = design; }); Object.assign(v, { bcMode: 'mtrack' }, set); const IF = 'de.bmw.infotainment.', d = { t: 1e9, asked: [], views: 0 };
    class Out extends EventEmitter { start() {} stop() {} sheets() {} setPreload() {} testPattern() {} watchdog() {} hostMap() {} setShown() {} state() { return { link: 'ready', target: 'shown', features: {} }; } apply(w) { if (w !== d.view) d.views++; d.view = w; return 0; } }
    d.eng = new Engine({ log: quiet, settings: { get: (k) => v[k], set() {}, onChange() {} }, signals: null, dataDir: os.tmpdir(), Out, now: () => d.t, mapSocket: '/nonexistent/x' }); d.eng.sig = { want: (k) => d.asked.push(k), poll() {}, stop() {}, status: () => ({}) };
    d.feed = (i, f, x) => d.eng._signal(IF + i, f, x); d.eng.started = d.t - 1e6; d.feed('checkcontrol.CheckControlMaster', 'basicList', []); d.gps = (b) => d.feed('GPSData', 'GPSPositionExtendedCAN', { statusHeadingGPSCAN: b });
    d.go = (ms, kmh) => { for (let i = 0; i * 33 < ms; i++) { d.t += 33; if (i % 3 === 0) { d.feed('vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: (kmh === undefined ? 50 : kmh) * 64 }); d.feed('vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 8000 }); } d.eng._tick(); } };
    d.head = () => d.view.uniforms.compass.u_head[0]; return d;
}

module.exports = {
    'the eight points, each for the 45 degrees round it, and past north without an end'() {
        assert.deepStrictEqual([0, 45, 90, 135, 180, 225, 270, 315].map(C.pointOf), ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']);
        assert.deepStrictEqual([22.4, 22.6, 42, 67.4, 337.4, 337.6, 359, 359.96, 360, 361, 405, -1, -45, 1e6 * 360 + 90].map(C.pointOf), ['N', 'NE', 'NE', 'NE', 'NW', 'N', 'N', 'N', 'N', 'N', 'NE', 'N', 'NW', 'E']);
        for (let h = -720; h <= 720; h += 0.07) { const v = C.headOf(h); assert.ok(v >= 0 && v < 360 && Math.abs(turn(v, h)) <= 0.0501, h + ': ' + v); }
        [null, undefined, NaN, Infinity, '42'].forEach((v) => { assert.strictEqual(C.headOf(v), -1); assert.strictEqual(C.pointOf(v), null); });
    },
    'its letters: whole in their cells, each in the middle, on the sheet of small things that both have anyway'() {
        const Q = M.SMALL, s = DESIGNS.gallery.art.small(); assert.deepStrictEqual([s.w, s.h, Q.points], [Q.w, Q.h, [0, Q.h - 3 * C.CELL.h, 3 * C.CELL.w, 3 * C.CELL.h]]); ['word', 'badge', 'range', 'sign'].forEach((k) => assert.ok(Q[k][1] + Q[k][3] <= Q.points[1], k));
        C.POINTS.forEach((p, i) => { const x0 = (i % 3) * C.CELL.w, y0 = Q.points[1] + Math.floor(i / 3) * C.CELL.h, on = []; for (let y = 0; y < C.CELL.h; y++) for (let x = 0; x < C.CELL.w; x++) if (s.data[(y0 + y) * s.w + x0 + x] > 60) { on.push(x); assert.ok(x > 1 && x < C.CELL.w - 2 && y > 1 && y < C.CELL.h - 2, p + ' cut'); } const a = Math.min.apply(null, on), b = Math.max.apply(null, on); assert.ok(on.length > 40 && Math.abs((a + b) / 2 - C.CELL.w / 2 + 0.5) < 2, p + ' ' + a + '-' + b); });
        Object.keys(DESIGNS).forEach((k) => assert.strictEqual(DESIGNS[k].EFFECTS.filter((e) => e.name === 'compass')[0].sheet, 'small', k));
    },
    'its place: on the floor of the gauges in both, its lines at their feet and clear of them on the way; the letters stand between the lines'() {
        const at = (k) => DESIGNS[k].EFFECTS.filter((e) => e.name === 'compass')[0].rect, d = at('id8drive'), g = at('gallery'), z = (r) => r.w / C.RECT.w, y = (r, v) => r.y + (v - C.RECT.y) * z(r); assert.deepStrictEqual([d, g], [C.DRIVE, C.FOCUS]);
        [d, g].forEach((r) => { assert.ok(Math.abs(r.h / C.RECT.h - z(r)) < 0.01 && r.x + r.w / 2 === 960); const near = y(r, C.ROAD.near[1]), foot = y(r, C.ARROW.end[1]); assert.ok(near > 550 && near < 566 && foot > 585 && foot < 602 && r.y + r.h <= 616, [near, foot, r.y + r.h].join()); });
        const half = (v) => C.ROAD.far[0] + (C.ROAD.near[0] - C.ROAD.far[0]) * (v - C.ROAD.far[1]) / (C.ROAD.near[1] - C.ROAD.far[1]), own = (v) => C.RECT.y + (v - g.y) / z(g); assert.ok(half(own(488)) * z(g) < 200, 'past the wings where they are closest'); assert.ok(half(C.LETTERS + C.CELL.base - 14) > 45 * C.DEG + 25);
    },
    'without a heading: a quiet dash, no letters and no marks; the road, the tape and the car stay; the same in both'() {
        const src = C.shader(); assert.ok(/min\(t \* 1\.35, 1\.0\) \* on \*/.test(src) && /on \* fade \* clamp/.test(src) && /\(1\.0 - on\) \* clamp/.test(src)); assert.ok((src.match(/texture2D/g) || []).length === 1);
        Object.keys(DESIGNS).forEach((k) => { const W = DESIGNS[k], none = view(W, null), at = view(W, 42); assert.deepStrictEqual([none.uniforms.compass.u_head, at.uniforms.compass.u_head], [[-1], [42]], k); assert.ok(none.hide.indexOf('compass') < 0 && at.hide.indexOf('compass') < 0, k); assert.deepStrictEqual(none.texts, at.texts, k + ': nothing else says it');
            assert.ok(view(W, 42, 'g').hide.indexOf('compass') >= 0, k); });
    },
    'between two pictures of the theme only the compass is sent, and only when it turned'() {
        HAVE.forEach((k) => { const d = drive(k, { [k + 'Center']: 'compass' }); d.go(2000); assert.strictEqual(d.head(), -1, k + ': none yet'); assert.ok(d.asked.indexOf('heading') >= 0); d.gps(0); d.go(1500); assert.strictEqual(d.head(), 0); const n = d.views; d.go(900); assert.strictEqual(d.views, n, 'at rest nothing is sent');
            d.gps(200); d.go(100); assert.ok(d.view.only && d.view.only.indexOf('compass') >= 0 && d.view.only.length <= 3, k + ': ' + d.view.only); });
    },
    'past north the short way, a little at a time; a heading that went quiet on the road is let go'() {
        HAVE.forEach((k) => { const d = drive(k, { [k + 'Center']: 'compass' }); d.gps(4); d.go(1000); assert.ok(Math.abs(d.head() - 354.4) < 0.6, k + ' ' + d.head()); d.gps(252); let last = d.head(), most = 0, seen = 0;
            for (let i = 0; i < 70; i++) { d.go(33); const h = d.head(); assert.ok(h > 350 || h < 10, k + ': through north, not south: ' + h); most = Math.max(most, Math.abs(turn(h, last))); if (Math.abs(h - last) > 180) seen++; last = h; } assert.ok(most < 2.5 && seen === 1, k + ' steps ' + most + ', past north ' + seen); assert.ok(Math.abs(last - 5.6) < 0.6);
            d.go(6000); assert.strictEqual(d.head(), -1, 'quiet for over 5 s at 50 km/h'); d.gps(128); d.go(300); assert.ok(Math.abs(d.head() - 180) < 0.6); d.gps(255); d.go(300); assert.strictEqual(d.head(), -1, 'the car says none'); d.gps(64); d.go(300, 0); d.go(9000, 0); assert.ok(Math.abs(d.head() - 270) < 0.6, 'parked it points where it pointed'); });
    },
    'on the turn-signal button in iD8 Focus and iD8 Drive, unless switched off; iD8 Road View and iD8 Sport have none'() {
        const walk = (k, set) => { const d = drive(k, set), seen = []; d.go(1500); for (let i = 0; i < 10; i++) { d.eng.simulateBc(); d.go(900); seen.push(d.eng.status()[k].page); } return seen.indexOf('compass') >= 0; };
        assert.deepStrictEqual([walk('gallery'), walk('id8drive'), walk('gallery', { galleryOnCompass: false }), walk('id8drive', { id8driveOnCompass: false }), walk('mwing'), walk('slant')], [true, true, false, false, false, false]);
        Object.keys(OTHERS).forEach((k) => assert.ok(!OTHERS[k].EFFECTS.some((e) => e.name === 'compass'), k)); assert.ok(!app.settings.some((x) => /^(mwing|slant)/.test(x.key) && JSON.stringify(x).toLowerCase().indexOf('compass') >= 0));
        const d = drive('gallery'); d.go(1500); assert.strictEqual(d.asked.indexOf('heading'), -1, 'not asked for while it is not there');
    }
};
