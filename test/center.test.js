'use strict';
const assert = require('assert');
const path = require('path');
const A = path.join(__dirname, '..', 'apps', 'luma') + path.sep;
const Ce = require(A + 'mt_center'), Fo = require(A + 'mt_gallery'), Dr = require(A + 'mt_id8drive'), Mw = require(A + 'mt_mwing'), Vs = require(A + 'mt_vista_state'), { Peaks } = require(A + 'mt_mwing_state');
const sig = (t, o) => Object.assign(Vs.signalsOf(Object.assign({ speed: 70, stage: 'D', gear: 4, program: 'D' }, t || {}), Object.assign({ rpm: 3000, tankLitres: 46 }, o || {})));
const both = [[Fo, 'gallery'], [Dr, 'id8drive']], view = (D, page, s, set, more) => D.build(Object.assign({ signals: s, page, clock: { h: 9, m: 39 }, get: (k) => (set || {})[k] }, more || {}));
const pulled = () => { const k = new Peaks(); [[0.42, 0.05], [0.02, -0.36], [-0.45, 0.04], [0, 0.30]].forEach((g) => k.add(g[0], g[1])); return k; };

module.exports = {
    'the G meter: iD8 Focus\'s and iD8 Drive\'s alone; the other designs keep theirs'() {
        const uses = (D) => D.EFFECTS.some((e) => e.shader === 'gforce' || e.shader === 'trip'); both.forEach((d) => assert.ok(uses(d[0]) && !d[0].shaders().meter));
        ['mt_mwing', 'mt_slant', 'mt_boomerang', 'mt_vista', 'mt_apex', 'mt_ring'].forEach((n) => { const D = require(A + n); assert.ok(!uses(D), n); }); assert.ok(Mw.EFFECTS.some((e) => e.shader === 'meter') && Mw.art.note);
    },
    'the G meter: four figures, a trail and a dot inside of the glow; nothing known: dashes, no dot'() {
        both.forEach((d) => { const s = sig({ gLat: 0.1, gLon: 0.05 }); s.gLat = 0.1; s.gLon = 0.05; s.peaks = pulled(); const v = view(d[0], 'g', s), U = v.uniforms.meter, far = [].concat(U.u_a, U.u_b, U.u_c, U.u_d); assert.deepStrictEqual(U.u_on, [1]); assert.ok(Math.max.apply(null, far) > 30 && Math.max.apply(null, far) <= Ce.METER.r + 0.2, String(far)); assert.ok(Math.abs(U.u_dot[0]) < Ce.METER.r);
            ['n0', 'n1', 'n2', 'n3'].forEach((n) => assert.ok(/^0\.[0-9]{2}$/.test(v.texts[n].text), n)); const at = d[0].needles(s, () => undefined, 40, [0.1, -0.05]); assert.deepStrictEqual(at.dot, U.u_dot); assert.deepStrictEqual(d[0].withNeedles(v, at).uniforms.meter.u_dot, at.dot);
            const no = view(d[0], 'g', sig()); assert.deepStrictEqual(no.uniforms.meter.u_on, [0]); ['n0', 'n1', 'n2', 'n3'].forEach((n) => assert.strictEqual(no.texts[n].text, '–')); });
    },
    'trip data: the car\'s own values, in the design\'s units; what it does not send is a dash'() {
        const t = { consumption: 5.7, tripKm: 20, avgSpeed: 50 }; both.forEach((d) => { const say = (set, x) => { const v = view(d[0], 'trip', sig(x), set); return [v.texts.n1.text, v.texts.n2.text, v.texts.n3.text, v.uniforms.trip.u_val[0]]; }, K = d[1] + 'Units';
            const us = say({ [K]: 'us' }, t), eu = say({ [K]: 'metric' }, t); assert.deepStrictEqual(us.slice(0, 3), ['41.3', 'mpg', 'Trip 12.4 mi   Avg 31 mph']); assert.deepStrictEqual(eu.slice(0, 3), ['5.7', 'l/100 km', 'Trip 20.0 km   Avg 50 km/h']); assert.ok(us[3] > 0.8 && us[3] < 0.84 && eu[3] === 0.38);
            assert.deepStrictEqual(say({}, {}).slice(0, 4), ['–', 'mpg', 'Trip – mi   Avg – mph', -1]); const a = d[0].seen(sig(t), () => undefined, 'trip'), b = d[0].seen(sig(Object.assign({}, t, { tripKm: 21 })), () => undefined, 'trip'); assert.notDeepStrictEqual(a, b); });
    },
    'iD8 Drive without a widget: the speed in the middle and not outside; every other page has it outside'() {
        const G = require(A + 'mt_id8drive_geom'); require(A + 'mt_id8drive_state').PAGES.forEach((p) => { const v = view(Dr, p, sig()), x = v.texts.speed; assert.strictEqual(x.text, '43'); assert.ok(p === 'speed' ? Math.abs(x.x + 65 - 960) < 30 : x.x < G.READ.speed, p + ' ' + x.x); }); const v = view(Dr, 'speed', sig()); Dr.CENTER.forEach((n) => assert.ok(v.hide.indexOf(n) >= 0, n));
    },
    'the page\'s name: three seconds after the button, then gone; not at the start'() {
        const E = require(A + 'mt_engine').Engine || require(A + 'mt_engine'), T = E.prototype, o = {}; assert.strictEqual(T._title.call(o, 1000, 'g'), null); o.turned = null; assert.strictEqual(T._title.call(o, 5000, 'g'), 'g'); assert.strictEqual(T._title.call(o, 7999, 'g'), 'g'); assert.strictEqual(T._title.call(o, 8000, 'g'), null);
        both.forEach((d) => { Object.keys(Ce.TITLE).forEach((p) => { const v = view(d[0], 'g', sig(), {}, { title: p }); assert.deepStrictEqual(v.uniforms.scene.u_tab, [1]); assert.strictEqual(v.texts.tab.text, Ce.TITLE[p]); }); const v = view(d[0], 'g', sig()); assert.deepStrictEqual(v.uniforms.scene.u_tab, [0]); assert.strictEqual(v.texts.tab.text, ''); });
    },
};
