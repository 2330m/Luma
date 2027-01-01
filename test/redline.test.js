'use strict';
/* The redline setting: one number that moves the yellow line, the red, the shift lights and the warnings of all ten designs. Node 8 compatible. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const A = '../apps/luma/';
const Rl = require(A + 'mt_redline'), Vs = require(A + 'mt_vista_state'), Gs = require(A + 'mt_shared'), RS = require(A + 'mt_ring_state'), RG = require(A + 'mt_ring_geom'), Ax = require(A + 'mt_apex_state');
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps', 'luma', 'app.json'), 'utf8'));
const DARK = { green: 0, red: 0, halo: 0, haloGreen: 0, wedge: 0 }, get = (red, more) => (k) => (k === 'redline' ? red : (more || {})[k]), near = (a, b, e) => Math.abs(a - b) <= (e || 0.002);
const T = { speed: 90, stage: 'D', gear: 3, modeName: 'sport', mode: 'sport' }, sig = (rpm) => Vs.signalsOf(T, { rpm, tankLitres: 46 });
const VIEW = {
    ring: (red, rpm) => require(A + 'mt_ring').build({ t: Object.assign({ rpm }, T), rpm, glow: DARK, panel: { page: 'off', slide: 0, trip: 0, map: 0 }, badge: RS.badge(T), lap: '', demo: false, night: false, get: get(red) }),
    apex: (red, rpm) => require(A + 'mt_apex').build({ signals: Ax.signalsOf(T, { rpm, tankLitres: 46 }), page: 'speed', rows: Ax.DEFAULT_ROWS, demo: false, night: false, get: get(red) }),
    vista: (red, rpm) => require(A + 'mt_vista').build({ signals: sig(rpm), page: 'trip', cfg: Vs.configOf(get(red)), demo: false, night: false, get: get(red) }),
    mwing: (red, rpm) => require(A + 'mt_mwing').build({ signals: sig(rpm), page: 'clean', clock: null, demo: false, night: false, get: get(red) }),
    slant: (red, rpm) => require(A + 'mt_slant').build({ signals: sig(rpm), page: 'clean', clock: null, demo: false, night: false, get: get(red) }),
    gallery: (red, rpm) => require(A + 'mt_gallery').build({ signals: sig(rpm), page: 'media', clock: null, demo: false, night: false, get: get(red) }),
    id8drive: (red, rpm) => require(A + 'mt_id8drive').build({ signals: sig(rpm), page: 'media', clock: null, demo: false, night: false, get: get(red) }),
    msport: (red, rpm) => require(A + 'mt_msport').build({ signals: sig(rpm), page: 'gear', clock: null, demo: false, night: false, get: get(red) }),
    boomerang: (red, rpm) => require(A + 'mt_boomerang').build({ signals: sig(rpm), clock: null, demo: false, night: false, get: get(red) }),
};

module.exports = {
    'the setting: 4,500 to 6,750; anything else is 6,000; the yellow line 500 before it, the fuel cut\'s mark only while it is over the red'() {
        const s = app.settings.filter((x) => x.key === 'redline')[0]; assert.deepStrictEqual(s.steps, Rl.STEPS); assert.strictEqual(s.default, Rl.DEFAULT);
        assert.deepStrictEqual(Rl.of(() => undefined), { warn: 5500, red: 6000, cut: 6500, flash: 6400 }); ['x', null, NaN, 100, 9000, 6001].forEach((v) => assert.strictEqual(Rl.of(() => v).red, 6000)); assert.strictEqual(Rl.of(() => '5500').red, 5500);
        assert.deepStrictEqual(Rl.of(() => 5000), { warn: 4500, red: 5000, cut: 6500, flash: 5400 }); assert.deepStrictEqual(Rl.of(() => 6500), { warn: 6000, red: 6500, cut: null, flash: 6500 });
    },
    'every design moves its yellow line and its red with it, and knows the setting as one it reads'() {
        Object.keys(VIEW).forEach((d) => {
            const D = require(A + 'mt_' + d); assert.ok(D.SETTINGS.indexOf('redline') >= 0, d);
            const zones = (red) => { const U = VIEW[d](red, 3000).uniforms; return Object.keys(U).filter((l) => U[l].u_zone && U[l].u_zone.length > 2).map((l) => JSON.stringify(U[l].u_zone)).join(); };
            const seen = {}; Rl.STEPS.forEach((r) => { const z = zones(r); assert.ok(z && !seen[z], d + ' ' + r); seen[z] = 1; });
            const src = D.shaders(); assert.ok(Object.keys(src).some((k) => /uniform vec[34] u_zone/.test(src[k])), d); Object.keys(src).forEach((k) => { if (/\bu_zone\b/.test(src[k])) assert.ok(/uniform vec\d u_zone/.test(src[k]), d + ' ' + k); });
        });
        assert.deepStrictEqual(VIEW.boomerang(5000, 0).uniforms.brkR.u_zone, [0.5625, 0.625, 0.8125]);
        const z = VIEW.ring(5000, 0).uniforms.ring.u_zone, a = RG.degOf(5000) * Math.PI / 180; assert.ok(near(z[2], Math.sin(a)) && near(z[3], -Math.cos(a)));
    },
    'the figures and lights warn at the chosen redline, not at 6,000'() {
        [['vista', 'rpm']].forEach((x) => { const c = (red, rpm) => JSON.stringify(VIEW[x[0]](red, rpm).texts[x[1]].color); assert.strictEqual(c(5000, 5000), c(6000, 6000), x[0]); assert.notStrictEqual(c(5000, 4990), c(5000, 5000), x[0]); assert.notStrictEqual(c(6000, 5000), c(5000, 5000), x[0]); });
        const box = (red, rpm) => VIEW.apex(red, rpm).uniforms.box.u_hot[0], leds = (red, rpm) => VIEW.apex(red, rpm).uniforms.leds.u_lit[0]; assert.deepStrictEqual([box(5000, 4990), box(5000, 5000), box(6500, 6000)], [0, 1, 0]); assert.deepStrictEqual([leds(6000, 4499), leds(6000, 4500), leds(6000, 6500), leds(5000, 3500), leds(5000, 5500)], [0, 1, 11, 1, 11]);
        const g = (red, rpm) => { const w = new RS.Glow(); return w.update(rpm, 1e6, true, Rl.of(() => red)); }; assert.ok(g(5000, 4700).green > 0 && g(5000, 5000).green === 0 && g(5000, 5000).wedge > 0 && g(5000, 5460).red > 0); assert.ok(g(6000, 5460).wedge === 0 && g(6000, 6450).red > 0 && g(6500, 6300).red === 0 && g(6500, 6300).green > 0 && g(6500, 6500).red > 0);
    },
    'numerals and marks are drawn again for another redline, and only those'() {
        ['ring', 'apex'].forEach((d) => { const D = require(A + 'mt_' + d), k = Object.keys(D.artKeys).filter((n) => D.artKeys[n](get(6000)) !== D.artKeys[n](get(5000))); assert.strictEqual(k.length, 1, d + ' ' + k); assert.notStrictEqual(D.artKey(get(6000)), D.artKey(get(5000))); });
        ['vista', 'boomerang'].forEach((d) => { const D = require(A + 'mt_' + d); assert.strictEqual(D.artKey(get(6000)), D.artKey(get(5000)), d); });
    },
    'Horizon: the number is in its shaders'() {
        const S = require(A + 'mer_shaders'); ['REVS', 'SCALE'].forEach((k) => assert.ok(/REDLINE/.test(typeof S[k] === 'string' ? S[k] : JSON.stringify(S[k])), k));
        assert.ok(/red\(S\.REVS\)/.test(fs.readFileSync(path.join(__dirname, A, 'mer_theme.js'), 'utf8')));
    },
};
