'use strict';
/* Luma's own alerts: only from what the car sends, once, and never in the way of a turn unless the engine is too hot. Node 8 compatible. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const A = '../apps/luma/';
const Al = require(A + 'mt_alerts');
const Tn = require(A + 'mt_turn');
const Vs = require(A + 'mt_vista_state');
const C = require(A + 'mt_config');
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps', 'luma', 'app.json'), 'utf8')), US = { temp: true, press: true, dist: true }, EU = { temp: false, press: false, dist: false };
const FINE = { coolant: 90, oil: 95, fuelL: 30, outside: 15, rangeKm: 400, speed: 60, modeName: 'comfort', tyreP: { FL: 2.5, FR: 2.5, RL: 2.5, RR: 2.5 }, tyreTarget: { FL: 2.4, FR: 2.4, RL: 2.4, RR: 2.4 } };
const sig = (o) => Object.assign(Vs.signalsOf(Object.assign({}, FINE, o), { rpm: 2000, tankLitres: 46, media: null, turn: null, limit: null, mapActive: false }));
/** Runs it for so many ms; returns [kind, level, first ms, last ms] of everything shown. */
function rig(off) {
    const a = new Al.Alerts(); let t = 1e6; const on = (k) => (off || []).indexOf(k) < 0;
    return { a, run(ms, o, busy) { const seen = []; const s = sig(o); for (let i = 0; i < ms; i += 100) { t += 100; const x = a.step(t, s, on, busy); const l = seen[seen.length - 1]; if (x) { if (l && l[0] === x.kind && l[1] === x.level && l[3] === i - 100) l[3] = i; else seen.push([x.kind, x.level, i, i]); } } return seen; }, now: () => t };
}

module.exports = {
    'all is well, or the car says nothing: no alert'() {
        assert.deepStrictEqual(rig().run(60000, {}), []); assert.deepStrictEqual(rig().run(60000, { coolant: null, oil: null, fuelL: null, outside: null, rangeKm: null, tyreP: null, tyreTarget: null, modeName: null, speed: null }), []);
    },
    'each of them: after a moment, for eight seconds, once; again only when it was well back in between'() {
        [['coolant', { coolant: C.GAUGE.coolant.hot + 1 }], ['oil', { oil: C.GAUGE.oil.hot + 1 }], ['fuel', { fuelL: 5 }], ['ice', { outside: 2 }], ['tire', { tyreP: { FL: 2.5, FR: 2.5, RL: 2.08, RR: 2.5 } }]].forEach((q) => {
            const r = rig(), x = r.run(120000, q[1]); assert.strictEqual(x.length, 1, q[0] + JSON.stringify(x)); assert.deepStrictEqual(x[0].slice(0, 2), [q[0], 1]); assert.ok(x[0][2] >= Al.HOLD - 100 && x[0][2] <= Al.HOLD + 200, String(x[0][2])); assert.ok(Math.abs(x[0][3] - x[0][2] - Al.SHOW) <= 300);
            assert.deepStrictEqual(r.run(5000, {}), []); assert.deepStrictEqual(r.run(20000, q[1]), [], 'only for a moment: not again'); r.run(Al.BACK + 1000, {}); assert.strictEqual(r.run(20000, q[1]).length, 1, 'again');
            assert.deepStrictEqual(rig([q[0]]).run(20000, q[1]), [], 'switched off'); assert.deepStrictEqual(rig().run(1000, q[1]), [], 'a single odd value is none');
        });
    },
    'too hot stays on as long as it is, comes before everything else and over a turn; the others wait for the turn and then have their time'() {
        const hot = { coolant: C.GAUGE.coolant.crit + 1, outside: 2, fuelL: 5 }, r = rig(), x = r.run(90000, hot); assert.strictEqual(x.length, 1); assert.deepStrictEqual(x[0].slice(0, 2), ['coolant', 2]); assert.strictEqual(x[0][3], 89900); assert.ok(rig().run(9000, hot, true).length === 1);
        const q = rig(); assert.deepStrictEqual(q.run(30000, { outside: 2 }, true), []); const y = q.run(30000, { outside: 2 }); assert.strictEqual(y.length, 1); assert.ok(Math.abs(y[0][3] - y[0][2] - Al.SHOW) <= 300, 'its whole time');
        const all = rig().run(60000, { outside: 2, fuelL: 5 }); assert.deepStrictEqual(all.map((e) => e[0]).sort(), ['fuel', 'ice'], 'one after the other');
        const v = rig().run(60000, { tyreP: { FL: 1.5, FR: 2.5, RL: 2.5, RR: 2.5 } }); assert.deepStrictEqual(v.map((e) => e.slice(0, 2)), [['tire', 2]]); assert.ok(Math.abs(v[0][3] - v[0][2] - Al.LONG) <= 300);
    },
    'another driving mode: its name for a moment, not at the start and not when the car says none in between; after every warning'() {
        const r = rig(); assert.deepStrictEqual(r.run(5000, { modeName: 'comfort' }), []); r.run(500, { modeName: null }); assert.deepStrictEqual(r.run(5000, { modeName: 'comfort' }), []);
        const x = r.run(9000, { modeName: 'battery' }); assert.strictEqual(x.length, 1); assert.deepStrictEqual(x[0].slice(0, 3), ['mode', 3, 0]); assert.ok(Math.abs(x[0][3] - Al.MODE) <= 200); const s = sig({ modeName: 'electric' }); assert.strictEqual(Al.words(r.a.step(r.now() + 100, s, () => true, false), US), 'ELECTRIC');
        const h = rig(); h.run(20000, { outside: 2 }); h.run(200, { modeName: 'sport', outside: 2 }); assert.deepStrictEqual(rig(['mode']).run(3000, { modeName: 'sport' }), []);
    },
    'its line: short enough for the card in every unit, and a test says that it is one'() {
        const a = new Al.Alerts(), L = []; for (let i = 0; i < 5; i++) { a.sample(1000 + i); L.push(a.test.alert); } L.push({ kind: 'tire', level: 2, n: 18.4, at: 3, more: 1 }, { kind: 'tire', level: 2, n: 18.4, at: 3, more: 4 }, { kind: 'oil', level: 2, n: 290, at: null, more: 0 }, { kind: 'fuel', level: 1, n: null, at: null, more: 0 }, { kind: 'mode', level: 3, n: 'SPORT INDIVIDUAL', at: null, more: 0 });
        L.forEach((x) => [US, EU].forEach((u) => { const U = {}, put = []; const at = Tn.card({ alert: x, units: u, turn: null, cx: 960, y: 100, U, B1: [1], hide: [], sheet: [1, 1], put: (n, t, X, y, al, px, c, room) => put.push([n, t, room]) }); assert.ok(U.turn.u_size[0] <= Tn.W - Tn.FOOT && at > 300, x.kind); assert.strictEqual(put.length, 1); assert.ok(put[0][1].length <= 48 && !/null|undefined|NaN/.test(put[0][1]), put[0][1]); assert.strictEqual(/^Test: /.test(put[0][1]), !!x.test); }));
        assert.strictEqual(Al.words({ kind: 'tire', level: 1, n: 30.2, at: 2, more: 1 }, US), 'Tire low, rear left: 30 psi'); assert.strictEqual(Al.words({ kind: 'ice', level: 1, n: 36 }, EU), 'Road may be icy: 2 \u00b0C');
    },
    'BMW\'s messages have one place in every design that keeps the cluster for them'() {
        const N = C.NOTE; ['mwing', 'slant', 'gallery', 'id8drive', 'msport'].forEach((d) => { const S = require(A + 'mt_' + d).shaders(), E = require(A + 'mt_' + d).EFFECTS.filter((e) => e.z < 3 && e.rect.x < N.x + N.w && e.rect.x + e.rect.w > N.x && e.rect.y < N.y + N.h && e.rect.y + e.rect.h > N.y); assert.ok(E.length, d); E.forEach((e) => assert.ok(/u_note/.test(S[e.shader]) && S[e.shader].indexOf(N.x + '.0, ' + N.y + '.0') > 0, d + ' ' + e.name)); });
        ['alertTire', 'alertHeat', 'alertFuel', 'alertIce', 'alertMode', 'alertBmw'].forEach((k) => assert.strictEqual(app.settings.filter((s) => s.key === k)[0].default, true));
    },
};
