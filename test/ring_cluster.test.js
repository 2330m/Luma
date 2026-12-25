'use strict';
/** web/ring-cluster/index.html: its #core script (no DOM) run in Node. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '../web/ring-cluster/index.html'), 'utf8');
const core = /<script id="core">([\s\S]*?)<\/script>/.exec(html)[1];
const load = () => new Function(core + '\nreturn { CONFIG, FIELDS, Telemetry, Spring, BcView, Simulator, rpmPhase };')();
const REQUESTED = ['rpm', 'maxRpm', 'speedMph', 'gear', 'driveMode', 'coolantTemp', 'oilTemp', 'batteryPct', 'eDriveKw', 'fuelRange', 'gForceX', 'gForceY', 'turnSignalLeft', 'turnSignalRight'];

module.exports = {
    'ring: a partial message keeps the other values, an invalid one clears its own'() {
        const T = new (load().Telemetry)();
        assert.strictEqual(T.get('rpm', 0), null);
        T.ingest({ rpm: 3000, speedMph: 40, gear: 'm3', batteryPct: 0 }, 0);
        T.ingest({ rpm: 3100 }, 100);
        assert.strictEqual(T.get('rpm', 100), 3100);
        assert.strictEqual(T.get('speedMph', 100), 40);
        assert.strictEqual(T.get('gear', 100), 'M3');
        assert.strictEqual(T.get('batteryPct', 100), 0);        // zero is a value
        T.ingest({ rpm: NaN, speedMph: '40', gear: 'M9', batteryPct: 101 }, 200);
        ['rpm', 'speedMph', 'gear', 'batteryPct'].forEach((k) => assert.strictEqual(T.get(k, 200), null, k));
        assert.strictEqual(T.ingest(null, 0), false);
        assert.strictEqual(T.ingest({ unknown: 1 }, 0), false);
    },
    'ring: speed and rpm never freeze, slow values last as long as the link'() {
        const T = new (load().Telemetry)();
        T.ingest({ rpm: 3000, speedMph: 40, oilTemp: 95 }, 0);
        for (let t = 100; t <= 2000; t += 100) T.ingest({ gForceX: 0 }, t);
        assert.strictEqual(T.get('speedMph', 1000), 40);
        assert.strictEqual(T.get('speedMph', 1001), null);
        assert.strictEqual(T.get('rpm', 1501), null);
        assert.strictEqual(T.get('oilTemp', 2000), 95);
        assert.strictEqual(T.get('oilTemp', 3501), null);       // nothing at all for 1.5 s
    },
    'ring: scale, redline and colour zones'() {
        const c = load(), T = new c.Telemetry();
        assert.strictEqual(T.maxRpm(), 8000);
        assert.strictEqual(T.redline(), 6500);
        assert.strictEqual(c.rpmPhase(5499, 6500), 'normal');
        assert.strictEqual(c.rpmPhase(5500, 6500), 'warn');
        assert.strictEqual(c.rpmPhase(6500, 6500), 'red');
        T.ingest({ maxRpm: 7000, redlineRpm: 6200 }, 0);
        assert.strictEqual(T.maxRpm(), 7000);
        assert.strictEqual(T.redline(), 6200);
    },
    'ring: a lost drive mode keeps the layout'() {
        const T = new (load().Telemetry)();
        assert.strictEqual(T.mode(), 'COMFORT');
        T.ingest({ driveMode: 'SPORT' }, 0);
        assert.strictEqual(T.mode(), 'SPORT');
        T.ingest({ driveMode: 'nonsense' }, 1);
        assert.strictEqual(T.mode(), 'SPORT');
    },
    'ring: the needle moves the same at 30 and 60 fps, without overshoot'() {
        const c = load(), a = new c.Spring(26), b = new c.Spring(26);
        for (let i = 0; i < 60; i++) { a.step(6000, 1 / 60); assert(a.x <= 6000.001); if (i % 2) b.step(6000, 1 / 30); }
        assert(Math.abs(a.x - b.x) < 0.01 && Math.abs(a.x - 6000) < 1);
    },
    'ring: the BC button opens the view, steps through it and closes it; in Sport it stays open'() {
        const b = new (load().BcView)(4);
        assert.strictEqual(b.shown(false), false);
        for (let i = 0; i < 4; i++) { b.press(false); assert.deepStrictEqual([b.shown(false), b.sel], [true, i]); }
        b.press(false); assert.strictEqual(b.shown(false), false);
        for (let i = 1; i < 6; i++) { b.press(true); assert.deepStrictEqual([b.shown(true), b.sel], [true, i % 4]); }
        assert.strictEqual(b.shown(false), false, 'leaving Sport centres the ring');
    },
    'ring: gears with and without a number'() {
        const g = load().FIELDS.gear;
        ['P', 'R', 'N', 'D', 'D1', 'S', 'S3', 'M8'].forEach((x) => assert.strictEqual(g(x), x));
        ['M', 'M9', 'D0', 'P1', '', null].forEach((x) => assert.strictEqual(g(x), null, String(x)));
    },
    'ring: ten minutes of simulated driving send only valid values, and reach everything'() {
        const c = load(), s = new c.Simulator(), seen = {};
        s.startDemo();
        let hi = 0, lo = 0, rev = 0;
        for (let i = 0; i < 600 * 60; i++) {
            const p = s.step(1 / 60);
            REQUESTED.forEach((k) => { assert(k in p, k); assert.notStrictEqual(c.FIELDS[k](p[k]), null, k + ' ' + p[k]); });
            seen[p.driveMode] = seen[p.gear] = true;
            hi = Math.max(hi, p.eDriveKw); lo = Math.min(lo, p.eDriveKw); rev = Math.max(rev, p.rpm);
        }
        ['COMFORT', 'ECO_HYBRID', 'SPORT', 'D1', 'S3'].forEach((k) => assert(seen[k], k));
        assert(hi > 70 && lo < -30 && rev >= 6500, [hi, lo, rev].join());
    },
    'ring: manual gears stay within 1 to 8 and refuse an over-rev'() {
        const c = load(), s = new c.Simulator();
        for (let i = 0; i < 12; i++) s.shift(1);
        assert.strictEqual(s.packet(0).gear, 'M8');
        s.mps = 45;
        for (let i = 0; i < 12; i++) s.shift(-1);
        assert(s.rpmAt(s.g) <= 7200 && s.g > 1);
    },
};
