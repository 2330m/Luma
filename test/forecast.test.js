'use strict';
/* The range prediction of iD8 Focus and iD8 Drive: what each number is, in miles and km, and what it does without a value. Node 8 compatible. */
const assert = require('assert');
const EventEmitter = require('events');
const fs = require('fs');
const os = require('os');
const path = require('path');
const A = '../apps/luma/';
const R = require(A + 'mt_forecast');
const Ce = require(A + 'mt_center');
const F = require(A + 'mt_fonts');
const Vs = require(A + 'mt_vista_state');
const { Engine } = require(A + 'mt_engine');
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps', 'luma', 'app.json'), 'utf8'));
const DESIGNS = { gallery: require(A + 'mt_gallery'), id8drive: require(A + 'mt_id8drive') }, NAME = { gallery: 'FOCUS', id8drive: 'DRIVE' }, EACH = Object.keys(DESIGNS);
const quiet = { info() {}, warn() {}, error() {}, debug() {} }, KM = 1.609344, hybrid = () => undefined, petrol = (k) => (k === '_petrol' ? true : undefined), metric = (k) => (k === 'merDistUnit' ? 'metric' : undefined);
const view = (W, car, get, page) => W.build({ signals: Vs.signalsOf(Object.assign({ speed: 60, stage: 'D' }, car), { rpm: 2000, tankLitres: 46 }), page: page || 'range', clock: { h: 9, m: 39 }, get: get || hybrid }), says = (v) => ['e3', 'n2', 'n0', 'e0', 'e2', 'n1', 'e1', 'n3'].map((k) => v.texts[k].text.replace(/¹/g, '1'));

module.exports = {
    'each number is the car\'s own or follows from it; nothing is added to the range it sends'() {
        const s = { fuelRangeMi: 298, fuelPct: 80, evRangeMi: 17.4 }; assert.deepStrictEqual(R.said(s, hybrid, true), { total: '298', near: '17', nearIs: 'Electric', far: '375', low: false, line: true });
        // a petrol car, or a hybrid that sends no electric range: how far until the reserve, 15 % of the tank
        [[s, petrol], [Object.assign({}, s, { evRangeMi: null }), hybrid]].forEach((q) => assert.deepStrictEqual(R.said(q[0], q[1], true), { total: '298', near: '240', nearIs: 'To reserve', far: '375', low: false, line: false }));
        assert.strictEqual(R.said(Object.assign({ battSocPct: 64.4 }, s), hybrid, true).nearIs, 'Electric 64 %'); EACH.forEach((k) => assert.deepStrictEqual([{ evRangeKm: 20, soc: 64 }, {}].map((c) => view(DESIGNS[k], c).uniforms.track.u_ramp), [[2], [1]], 'the chequered line: where a hybrid\'s electric range ends'));
        assert.strictEqual(R.LOW, 15); assert.deepStrictEqual(R.said({ fuelRangeMi: 39, fuelPct: 11 }, petrol, true), { total: '39', near: '0', nearIs: 'To reserve', far: '355', low: true, line: false }); assert.strictEqual(R.said({ fuelRangeMi: 9, fuelPct: 4 }, petrol, true).far, '–', 'too little to reckon a full tank from'); assert.deepStrictEqual(R.said({ fuelRangeMi: 0, fuelPct: 0 }, petrol, true), { total: '0', near: '–', nearIs: 'To reserve', far: '–', low: true, line: false });
    },
    'miles and km: everything turns over with the one choice, in both'() {
        const s = { fuelRangeMi: 200, fuelPct: 50, evRangeMi: 20 }; assert.deepStrictEqual(R.said(s, hybrid, false), { total: '322', near: '32', nearIs: 'Electric', far: '645', low: false, line: true });
        for (let mi = 0; mi <= 999; mi += 37) assert.strictEqual(R.said({ fuelRangeMi: mi, fuelPct: 50 }, hybrid, false).total, String(Math.round(mi * KM)));
        EACH.forEach((k) => { const car = { rangeKm: 200 * KM, fuelL: 23, evRangeKm: 20 * KM }; assert.deepStrictEqual(says(view(DESIGNS[k], car)), ['200', 'mi', '20', 'mi', 'Electric', '400', 'mi', 'Full tank'], k); assert.deepStrictEqual(says(view(DESIGNS[k], car, metric)), ['322', 'km', '32', 'km', 'Electric', '645', 'km', 'Full tank'], k); });
    },
    'without a value: a quiet dash, alone; the road, the car and the gate stay; low: amber'() {
        const grey = [0.49, 0.51, 0.549, 1], none = { total: '–', near: '–', nearIs: 'To reserve', far: '–', low: false, line: false }; [{}, { fuelRangeMi: null, fuelPct: null, evRangeMi: null }, { fuelRangeMi: NaN, fuelPct: undefined }, { fuelRangeMi: '300', fuelPct: '50' }, { fuelRangeMi: -4 }].forEach((s) => assert.deepStrictEqual(R.said(s, hybrid, true), none, JSON.stringify(s)));
        assert.deepStrictEqual(R.said({ fuelRangeMi: 300 }, hybrid, true), Object.assign({}, none, { total: '300' }), 'no level: no guess'); assert.deepStrictEqual(R.said({ evRangeMi: 12, fuelPct: 50 }, hybrid, true), Object.assign({}, none, { near: '12', nearIs: 'Electric', line: true }));
        EACH.forEach((k) => { const W = DESIGNS[k], v = view(W, {}), full = view(W, { rangeKm: 480, fuelL: 40 }), low = view(W, { rangeKm: 62, fuelL: 5 }); ['e3', 'n0', 'n1'].forEach((n) => { assert.strictEqual(v.texts[n].text, '–'); assert.deepStrictEqual(v.texts[n].color.map((c) => Math.round(c * 1000) / 1000), grey, k + ' ' + n); assert.notDeepStrictEqual(full.texts[n].color, grey); });
            [v, full].forEach((x) => ['track', 'car', 'mark'].forEach((n) => assert.ok(x.hide.indexOf(n) < 0, n))); assert.ok(['track', 'car', 'mark'].every((n) => view(W, {}, hybrid, 'g').hide.indexOf(n) >= 0)); assert.ok(low.texts.e3.color[0] > 0.95 && low.texts.e3.color[2] < 0.3, 'amber'); assert.ok(full.texts.e3.color[2] > 0.9); });
    },
    'what stands there is clear of the road, of each other and of the wings, with the widest numbers too'() {
        EACH.forEach((k) => { const W = DESIGNS[k], n = NAME[k], P = R.PLACE[n].track; [hybrid, metric, (q) => petrol(q) || metric(q)].forEach((get) => [[999 * KM, 46, 88], [88, 5, 8], [500, 46, 0]].forEach((c) => {
            const v = view(W, { rangeKm: c[0], fuelL: c[1], evRangeKm: c[2], soc: 100 }, get), box = {}; ['e3', 'n2', 'n0', 'e0', 'e2', 'n1', 'e1', 'n3', 'tab'].forEach((l) => { const x = v.texts[l], f = W.FACES.b, q = x.size / f.line, b = x.y + f.ascent * q; box[l] = [x.x, x.x + F.width(f, x.text, f.capHeight * q, 0), b - f.capHeight * q, b]; });
            [['e3', 'n2'], ['n0', 'e0'], ['n1', 'e1']].forEach((q) => assert.ok(box[q[0]][1] + 3 < box[q[1]][0], k + ' ' + q)); assert.ok(box.e3[0] >= R.SIGN[n].x + R.SIGN[n].w, 'after its sign'); [['n0', 'e2'], ['n1', 'n3']].forEach((q) => assert.ok(box[q[0]][3] + 3 < box[q[1]][2])); assert.ok(box.tab[3] < Ce.TAB.y1 - 5 && box.tab[2] > Ce.TAB.y0, 'its name is on the bar, with its tails');
            // no letter on the light
            const beam = R.track(n).beam; ['e3', 'n2', 'n0', 'e0', 'e2', 'n1', 'e1', 'n3'].forEach((l) => { const b = box[l]; for (let y = Math.floor(b[2]); y <= b[3]; y++) for (let x = Math.floor(b[0]); x <= b[1]; x++) { const i = x - P.x, j = y - P.y; if (i >= 0 && j >= 0 && i < P.w && j < P.h) assert.ok(beam[j * P.w + i] < 70, [k, l, x, y, beam[j * P.w + i]].join()); } });
            const edge = (y) => (k === 'gallery' ? (y < 492 ? 528 + 0.6507 * (y - 137) : 759 - 0.9067 * (y - 492)) : y < 566 ? 535 + 0.56 * (y - 296) : 690); ['e1', 'n3'].forEach((l) => assert.ok(box[l][1] < 1920 - Math.max(edge(box[l][2]), edge(box[l][3])) - 3, k + ' ' + l + ' ' + box[l])); assert.ok(box.e2[3] < Ce.TAB.y0 - 8); })); });
    },
    'the road comes from the lower left corner, runs on under the car and goes: no edge at either end'() {
        ['DRIVE', 'FOCUS'].forEach((n) => { const J = R.track(n), c = R.PLACE[n].car, t = R.PLACE[n].track, W = R.WHOLE[n], a = (x, y) => J.car[(y * c.w + x) * 4 + 3], corner = n === 'DRIVE' ? [690, 566] : [690, 568]; assert.ok(Math.abs(c.x - corner[0]) < 60 && c.y + c.h > corner[1] - 30 && c.y + c.h < Ce.TAB.y0 + 8, n + ' ' + JSON.stringify(c));
            for (let y = 0; y < c.h; y++) assert.ok(a(0, y) < 6, n + ' left at ' + y); for (let x = 0; x < c.w; x++) assert.ok(a(x, c.h - 1) < 40, n + ' foot at ' + x); for (let y = 0; y < t.h; y++) assert.ok(J.beam[y * t.w + t.w - 1] < 6, n + ' right at ' + y); assert.ok(W.x + W.w <= 1340);
            // on its middle it only ever grows by little as far as the car
            const mid = (x) => { const k = n === 'DRIVE' ? 1 : R.K, X = R.RECT[n].x + x / k, y = (R.FAR(X) + R.NEAR(X)) / 2; return a(x, Math.round((y - R.RECT[n].y) * k) - (c.y - W.y)); }; for (let x = 1; x < 20; x++) assert.ok(Math.abs(mid(x) - mid(x - 1)) < 14, n + ' step at ' + x); });
    },
    'drawn once, in short pieces that give the whole; the light goes over from the one sheet into the other without a seam'() {
        const fresh = () => { const f = require.resolve(A + 'mt_forecast'), was = require.cache[f]; delete require.cache[f]; const X = require(f); require.cache[f] = was; return X; };
        ['DRIVE', 'FOCUS'].forEach((n) => { const X = fresh(), Y = fresh(), a = X.track(n), list = Y.steps(n); list.forEach((f) => f()); const b = Y.track(n); assert.ok(list.length > 30 && a.car.equals(b.car) && a.beam.equals(b.beam), n); const S = Y.sheet(n), c = R.PLACE[n].car, t = R.PLACE[n].track; assert.deepStrictEqual([S.w, S.h, S.w % 4, S.data.length], [R.size(n).w, R.size(n).h, 0, S.w * S.h * 4]);
            ['road', 'car', 'mark'].forEach((w) => { const q = R.spot(n, w); assert.ok(q[0] + q[2] <= S.w && q[1] + q[3] <= S.h, n + ' ' + w); }); const q = R.spot(n, 'track'); assert.ok(q[0] + q[2] <= R.low.w && q[1] + q[3] <= R.low.h); assert.deepStrictEqual([R.low.h, c.x + c.w], [Ce.METER.sheet, t.x]);
            const g = Ce.gsheet(), both = Y.beside(g, n); assert.ok(Buffer.from(both.data.slice(0, g.data.length)).equals(Buffer.from(g.data.buffer, g.data.byteOffset, g.data.length)), 'the G meter keeps its own');
            let sum = 0, cnt = 0; for (let y = t.y + 60; y < t.y + t.h; y++) { const i = ((y - c.y) * c.w + c.w - 1) * 4; if (y < c.y || y >= c.y + c.h) continue; const o = R.ramp(a.beam[(y - t.y) * t.w] / 255); for (let m = 0; m < 3; m++) { cnt++; sum += Math.abs(a.car[i + m] * a.car[i + 3] / 255 - o[0][m] * o[1] * 255); } } assert.ok(cnt > 150 && sum / cnt < 4, n + ' ' + sum / cnt); });
        EACH.forEach((k) => { const W = DESIGNS[k]; assert.ok(Object.keys(W.art).length + Object.keys(W.PICTURES).length + Object.keys(W.FACES).length <= 16 && Object.keys(W.shaders()).length <= 16, k); assert.strictEqual(W.artKeys.road(hybrid) + W.artKeys.gsheet(hybrid), 'onceonce'); });
    },
    'on the turn-signal button of these two alone; a picture is sent only when a number changes; a car that goes quiet gets dashes'() {
        EACH.forEach((k) => {
            const v = {}; app.settings.forEach((x) => { v[x.key] = x.default; }); Object.keys(v).filter((q) => /^mode[A-Z]/.test(q)).forEach((q) => { v[q] = k; }); Object.assign(v, { bcMode: 'mtrack', [k + 'Center']: 'range' }); assert.strictEqual(v[k + 'OnRange'], true); const IF = 'de.bmw.infotainment.'; let t = 1e9, last = null, n = 0;
            class Out extends EventEmitter { start() {} stop() {} sheets() {} setPreload() {} testPattern() {} watchdog() {} hostMap() {} setShown() {} state() { return { link: 'ready', target: 'shown', features: {} }; } apply(w) { if (w !== last) n++; last = w; return 0; } }
            const eng = new Engine({ log: quiet, settings: { get: (q) => v[q], set() {}, onChange() {} }, signals: null, dataDir: os.tmpdir(), Out, now: () => t, mapSocket: '/nonexistent/x' }); eng.sig = { want() {}, poll() {}, stop() {}, status: () => ({}) }; eng.started = t - 1e6; const feed = (i, f, x, polled) => eng._signal(IF + i, f, x, polled); feed('checkcontrol.CheckControlMaster', 'basicList', []);
            const go = (ms) => { for (let i = 0; i * 33 < ms; i++) { t += 33; if (i % 3 === 0) { feed('vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: 50 * 64 }); feed('vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 8000 }); } eng._tick(); } }, tank = (l, km, polled) => feed('KombiIF', 'statusRangeTankStatus', { fluidLevelFuelTank: l, range: km, mileageKilometre: 20000 }, polled), total = () => last.texts.e3.text;
            go(1500); assert.strictEqual(total(), '–'); tank(37, 480, true); go(1500); assert.strictEqual(total(), '298'); assert.strictEqual(last.texts.tab.text, 'Range prediction'); let was = n; go(900); assert.strictEqual(n, was, 'at rest nothing is sent'); tank(37, 470); go(200); assert.strictEqual(total(), '292'); assert.ok(n > was && n < was + 4);
            tank(255, 4095); go(4000); assert.strictEqual(total(), '–', 'the car says none'); tank(37, 480, true); go(300); assert.strictEqual(total(), '298'); go(125000); assert.strictEqual(total(), '–', 'two minutes without a word'); tank(20, 300, true); go(300); assert.strictEqual(total(), '186');
        });
        assert.ok(!app.settings.some((x) => !/^(gallery|id8drive)/.test(x.key) && JSON.stringify(x).indexOf('Range prediction') >= 0));
    }
};
