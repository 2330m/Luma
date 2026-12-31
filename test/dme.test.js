'use strict';
/* Boost from the engine's unit: that it can only read, when it asks, and what it makes of the answers. Node 8 compatible. */
const assert = require('assert');
require('./kit_path');
const fs = require('fs');
const path = require('path');
const APP = path.join(__dirname, '..', 'apps', 'luma');
const Dme = require(path.join(APP, 'mt_dme'));
const { check } = require('../kit/runtime/readonly-diag');
const quiet = { info() {}, warn() {}, error() {}, debug() {} };
const wait = (ms) => new Promise((r) => setTimeout(r, ms || 2));
/** A unit that answers some identifiers: { F40B: [0xC8] }. Every request passes the kit's own check, as in the car. */
function rig(answers) {
    const sent = []; let t = 1e6, cancelled = 0;
    const link = { init: () => Promise.resolve(), error: null, cancel() { cancelled++; }, physical(ecu, sid, data) {
        check(ecu, sid, data, false); const id = sid === 0x22 ? ((data[0] << 8) | data[1]).toString(16).toUpperCase() : 'OBD' + data[0].toString(16); sent.push(id); const a = answers[id];
        return Promise.resolve(a === undefined ? null : a === 'no' ? [0x7F, sid, 0x31] : [sid + 0x40].concat(data, a)); } };
    const b = new Dme.EngineBoost({ source: null, log: quiet, now: () => t, link: () => link });
    return { b, sent, answers, link, cancelled: () => cancelled, at: () => t, async run(ms, wanted) { for (let i = 0; i < ms; i += 100) { t += 100; b.tick(wanted !== false, t); await wait(); } } };
}

module.exports = {
    async 'only reads leave it, only to the engine\'s unit'() {
        Dme.BOOST.concat(Dme.AIR).forEach((c) => { assert.ok(/^F4[0-9A-F]{2}$/.test(c.did || 'F400')); check(Dme.ECU, c.obd ? 1 : 0x22, c.obd ? [parseInt(c.obd, 16)] : [0xF4, parseInt(c.did.slice(2), 16)], false); });
        [0x10, 0x11, 0x14, 0x27, 0x2E, 0x2F, 0x31, 0x34, 0x3E, 0x85].forEach((sid) => assert.throws(() => check(Dme.ECU, sid, [1, 2], false), /read-only/));
        const src = fs.readFileSync(path.join(APP, 'mt_dme.js'), 'utf8'); assert.ok(src.indexOf('new ReadOnlyDiag(') > 0); assert.ok(!/kit\/diag'|sendTasu|\.physical\(|\.functional\(/.test(src));
        fs.readdirSync(APP).filter((f) => /\.js$/.test(f) && f !== 'mt_dme.js').forEach((f) => assert.ok(!/kit\/(diag|dids|readonly-diag)|sendTasu/.test(fs.readFileSync(path.join(APP, f), 'utf8')), f));
    },
    async 'pressure over the air outside; none of it is none, never less than nothing'() {
        const r = rig({ F433: [100], F470: 'no', F40B: [200] }); await r.run(2000); assert.strictEqual(r.b.value(r.at()), 1); assert.ok(/1\.00 bar/.test(r.b.info()));
        r.answers.F40B = [40]; await r.run(1000); assert.strictEqual(r.b.value(r.at()), 0, 'vacuum'); const n = r.sent.length; await r.run(400); assert.ok(r.sent.slice(n).every((x) => x === 'F40B'), 'the one that answered goes on first');
        const w = rig({ F433: [100], F470: [3, 0, 0, 0x12, 0xC0, 0, 0, 0, 0] }); await w.run(1000); assert.strictEqual(w.b.value(w.at()), 0.5, '0x12C0 / 32 = 150 kPa');
    },
    async 'no answer: a dash, asked less and less often, and the page says why'() {
        const r = rig({ F470: 'no', F487: 'no', F40B: 'no' }); await r.run(10000); assert.strictEqual(r.b.value(r.at()), null); assert.ok(/F470 NRC 31.*OBD 0B no reply/.test(r.b.info()), r.b.info());
        const n = r.sent.length; await r.run(20000); assert.ok(r.sent.length - n <= 4, 'at most one round in 20 s'); r.answers.F40B = [150]; await r.run(30000); assert.strictEqual(r.b.last !== null, true, 'found when it answers');
    },
    async 'a value does not outlive its unit; nothing is asked when nothing shows it'() {
        const r = rig({ F433: [100], F40B: [200] }); await r.run(1000, false); assert.strictEqual(r.sent.length, 0); await r.run(1000); assert.strictEqual(r.b.value(r.at()), 1);
        delete r.answers.F40B; await r.run(4000); assert.strictEqual(r.b.value(r.at()), null); r.answers.F40B = [200]; await r.run(6000); assert.strictEqual(r.b.value(r.at()), 1);
        await r.run(100, false); assert.strictEqual(r.b.value(r.at()), null); assert.ok(r.cancelled() > 0); const n = r.sent.length; await r.run(3000, false); assert.strictEqual(r.sent.length, n); r.b.stop(); await r.run(1000); assert.strictEqual(r.sent.length, n);
    },
    async 'a head unit without the link: nothing thrown, the page says so'() {
        const b = new Dme.EngineBoost({ source: {}, log: quiet, link: () => ({ error: 'not there', init: () => Promise.resolve(), cancel() {}, physical() { throw new Error('never'); } }) }); b.tick(true, 1); await wait(); b.tick(true, 9e5); await wait(); assert.strictEqual(b.value(9e5), null); assert.ok(/no link/.test(b.info()));
    },
};
