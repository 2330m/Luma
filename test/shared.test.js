'use strict';
/* What the designs share (mt_shared.js, mt_gauges.js, mt_cover.js): the gear, the mode's badge, the pages, the turn in words, a cover's colours, and that no value
 * leaves its range. Node 8 compatible. */
const assert = require('assert');
const A = '../apps/luma/';
const D = require(A + 'mt_decode');
const S = require(A + 'mt_shared');
const Gg = require(A + 'mt_gauges');
const Cv = require(A + 'mt_cover');

module.exports = {
    'badge: the driving mode the car reports, by its own name; nothing heard is a dash, never a guess'() {
        const name = (v) => D.modeName({ actualValueModeDrivingExperience: v }), says = (v) => S.resolveBadge(name(v)).label;
        assert.deepStrictEqual([1, 2, 3, 4, 7, 10].map(says), ['SPORT', 'SPORT+', 'SPORT INDIVIDUAL', 'COMFORT', 'ECO PRO', 'ADAPTIVE']);
        assert.deepStrictEqual([15, 16, 17, 18, 19, 20, 21, 22, 23].map(says), ['SPORT', 'SPORT INDIVIDUAL', 'HYBRID', 'ECO PRO', 'HYBRID', 'ELECTRIC', 'ELECTRIC', 'BATTERY CONTROL', 'SPORT+']);
        assert.strictEqual(says('PHEV_BATTERYCONTROL'), 'BATTERY CONTROL'); [0, 14, 99, null, undefined, 'NEW_MODE'].forEach((v) => assert.strictEqual(says(v), '–', String(v)));
        assert.strictEqual(D.driveMode({ actualValueModeDrivingExperience: 17 }), 'comfort', 'the setting it follows is still COMFORT');
        assert.deepStrictEqual([S.resolveBadge('constructor').label, S.resolveBadge(null).icon], ['–', null]);
    },
    'gear: P R N, the program and the gear; not known is a dash, never P'() {
        const g = (o) => S.formatGear(Object.assign({ stage: 'D', gear: 3, program: null }, o));
        assert.deepStrictEqual([g(), g({ program: 'S' }), g({ program: 'M' }), g({ gear: null }), g({ stage: 'P' }), g({ stage: 'R' })], ['D3', 'S3', 'M3', 'D', 'P', 'R']);
        assert.strictEqual(g({ stage: null }), '–');
    },
    'boost: 0.01 bar, 255 invalid'() {
        const b = (v) => D.boost({ displayBoostPressure: v });
        assert.strictEqual(b(110), 1.1); assert.strictEqual(b(0), 0); assert.strictEqual(b(255), null); assert.strictEqual(D.boost(null), null); assert.strictEqual(D.boost({}), null);
        assert(Math.abs(D.boost({ displayBoostPressure: 200 }, 'psi') * 14.5038 - 20) < 0.01, 'a car set to psi: 0.1 psi a step'); assert.strictEqual(D.boost({ displayBoostPressure: 255 }, 'psi'), null);
        assert.deepStrictEqual([1, 2, 3, 'PSI', 0, undefined].map((u) => D.pressureUnit({ unitOfMeasurementAirPressure: u })), ['bar', 'kpa', 'psi', 'psi', null, null]);
    },
    'center: the map only while it is really drawn, else tires, or the trip on a car without them'() {
        const p = new S.Pages(), u = (now, playing, live, tires) => p.update(now, 'map', playing, live, tires !== false);
        assert.strictEqual(u(0, false, false), 'tpms'); assert.strictEqual(u(0, false, false, false), 'trip');
        assert.strictEqual(u(100, true, false), 'tpms', 'asked for'); assert.strictEqual(p.wantsMap('map', true), true);
        assert.strictEqual(u(200, true, true), 'tpms', 'live just now'); assert.strictEqual(u(200 + S.MAP_SETTLE_MS, true, true), 'map');
        assert.strictEqual(u(2000, false, true), 'tpms', 'the phone\'s map ended');
    },
    'center: the BC button steps the pages, the map only while there is one'() {
        const p = new S.Pages(['map', 'tpms', 'trip', 'media']);
        p.update(0, 'map', false, false, true);
        assert.deepStrictEqual([1, 2, 3, 4].map(() => p.press(false)), ['trip', 'media', 'tpms', 'trip']);
        assert.deepStrictEqual([1, 2, 3].map(() => p.press(true)), ['media', 'map', 'tpms']);
        p.reset(); assert.strictEqual(p.wanted('trip'), 'trip');
        // every page has its turn in every design, whichever could not come: without a map, with one that never gets there, without tires
        [[undefined, 'trip'], [require(A + 'mt_apex_state').CENTERS, 'speed'], [require(A + 'mt_vista_state').CENTERS, 'trip']].forEach((x) => [true, false].forEach((phone) => [true, false].forEach((tires) => {
            const q = new S.Pages(x[0], x[1]), first = 'map', seen = {}; let t = 0; const u = () => { t += 100; return q.update(t, first, phone, false, tires); }; for (let i = 0; i < 40; i++) u();
            for (let i = 0; i < q.list.length + 1; i++) { const was = u(); q.press(phone, null, first); for (let k = 0; k < 30; k++) u(); if (q.want !== 'map') assert.notStrictEqual(u(), was, 'a press does something'); seen[u()] = 1; }
            q.list.filter((p) => p !== 'map').forEach((p) => assert.ok(seen[p], p + ' of ' + q.list + ' ' + phone + ' ' + tires));
        })));
    },
    'the next turn, in words'() {
        assert.strictEqual(S.turnText({ icon: 'turnR', dist: '0.4 mi', road: 'Harbor Ave' }), '0.4 mi · Right on Harbor Ave');
        assert.strictEqual(S.turnText({ icon: 'follow', dist: '3 mi', road: 'I-5' }), '3 mi · I-5'); assert.strictEqual(S.turnText({ icon: 'arriveL', dist: '', road: '' }), 'Arriving, on the left');
    },
    'cover: its strongest colour, and a second well apart; gray or none is the cluster\'s blue'() {
        const pic = (f) => { const d = Buffer.alloc(64 * 64 * 4); for (let i = 0; i < 4096; i++) { const c = f(i % 64, i >> 6); d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255; } return { width: 64, height: 64, data: d }; };
        const c = Cv.colorsOf(pic((x) => (x < 44 ? [220, 40, 40] : [30, 90, 230]))); assert.ok(c.a.h < 15 || c.a.h > 345, String(c.a.h)); assert.ok(Math.abs(c.b.h - 220) < 15, String(c.b.h));
        assert.strictEqual(Cv.colorsOf(null), Cv.PLAIN); assert.strictEqual(Cv.colorsOf(pic((x) => [x * 3, x * 3, x * 3])), Cv.PLAIN);
        assert.deepStrictEqual([Cv.rgb({ h: 0, s: 1 }, 0.5), Cv.rgb({ h: 120, s: 1 }, 0.25), Cv.rgb({ h: 240, s: 1 }, 0.75)], ['#ff0000', '#008000', '#8080ff']);
    },
    'every value stays inside of its range, and NaN or Infinity is not known: a dash, never a number'() {
        const f = (c) => c * 9 / 5 + 32, P = 14.5038, L = Gg.LIMITS;
        assert.deepStrictEqual([L.speedMph, L.rpm, L.battSocPct, L.fuelPct, L.gLat, L.gLon, L.fuelRangeMi, L.tripMpg, L.tripMi], [[0, 200], [0, 8000], [0, 100], [0, 100], [-1.5, 1.5], [-1.5, 1.5], [0, 999], [0, 999], [0, 9999]]);
        assert.deepStrictEqual([L.coolantTempF, L.oilTempF, L.boostPsi, Gg.TIRE.psi, Gg.TIRE.temp], [[f(-40), f(150)], [f(-40), f(180)], [-P, 3 * P], [0, 6 * P], [f(-40), f(150)]]);
        Object.keys(L).forEach((k) => { const b = (v) => Gg.bounded({ [k]: v })[k]; assert.deepStrictEqual([b(L[k][0] - 1e6), b(1e6), b((L[k][0] + L[k][1]) / 2)], [L[k][0], L[k][1], (L[k][0] + L[k][1]) / 2], k); [NaN, Infinity, -Infinity, '7', null, undefined].forEach((v) => assert.strictEqual(b(v), null, k + ' ' + v)); });
        const t = Gg.bounded({ tpms: { fl: { psi: NaN, temp: 900, level: 0 }, fr: null }, limit: { value: NaN, us: true }, media: { title: 'x', progress: Infinity } }); assert.deepStrictEqual([t.tpms.fl.psi, t.tpms.fl.temp, t.tpms.fr, t.limit, t.media.progress], [null, f(150), null, null, null]);
    },
};
