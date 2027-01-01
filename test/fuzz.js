'use strict';
/**
 * A search for faults, not one of the tests (run.js does not take it): every design under random values of the car, settings and presses of the BC button.
 *   node test/fuzz.js [seconds a design] [seed] [design ...]
 * It looks for: a fault in the engine's guard; a number that is none; a picture kept although what it shows has changed (the same moment drawn anew must be the same);
 * a text longer than its layer; and, over all of it, the app's pages: each drawn and a random place pressed.
 */
const fs = require('fs'), os = require('os'), path = require('path'), Module = require('module'), EventEmitter = require('events'), ROOT = path.join(__dirname, '..'), A = path.join(ROOT, 'apps', 'luma'), real = Module._resolveFilename;
Module._resolveFilename = function (r, a, b, c) { return real.call(this, r.indexOf('./kit/') === 0 ? path.join(ROOT, 'kit', 'runtime', r.slice(6)) : r, a, b, c); };
const { Page, TABS, PARTS } = require(path.join(A, 'mt_page')), { Engine } = require(path.join(A, 'mt_engine')), { KEYS } = require(path.join(A, 'mt_telemetry')), { Recorder } = require(path.join(ROOT, 'kit', 'runtime', 'record')), themes = require(path.join(ROOT, 'kit', 'runtime', 'themes'));
const app = JSON.parse(fs.readFileSync(path.join(A, 'app.json'), 'utf8')), arg = process.argv.slice(2), SECONDS = Number(arg[0] || 20); let seed = Number(arg[1] || 1);
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, pick = (L) => L[Math.floor(rnd() * L.length)], some = (a, b) => a + rnd() * (b - a), wheels = (a, b) => ({ FL: some(a, b), FR: pick([null, some(a, b)]), RL: some(a, b), RR: some(a, b) });
const R = { speed: () => pick([0, 0, 3, some(0, 260), 300]), rpm: () => pick([0, 0, 800, some(0, 7000), 8000]), gear: () => pick([null, 1, 5, 8]), stage: () => pick(['P', 'R', 'N', 'D', 'D', 'D', null]), program: () => pick(['S', 'M', null]), oil: () => some(-40, 170), coolant: () => some(-40, 150), fuelL: () => some(0, 60), rangeKm: () => some(0, 999), soc: () => some(0, 100), evPower: () => some(-100, 100), evRangeKm: () => pick([null, some(0, 60)]), outside: () => some(-40, 50), boost: () => some(-1, 2.5), gLat: () => some(-2, 2), gLon: () => some(-2, 2), yaw: () => some(-60, 60), heading: () => some(0, 360), tripKm: () => some(0, 20000), tripMin: () => some(0, 9000), avgSpeed: () => some(0, 200), consumption: () => some(0, 99), engine: () => pick([0, 1, null]), ccCount: () => 0, odoKm: () => some(0, 999999), tyreP: () => wheels(0, 4), tyreT: () => wheels(-30, 120), tyreTarget: () => wheels(2, 3), clock: () => ({ h: Math.floor(some(0, 24)), m: Math.floor(some(0, 60)) }), dayNight: () => pick(['day', 'night']), modeName: () => pick(['electric', 'hybrid', 'comfort', null]) };
const MODES = [1, 2, 3, 4, 6, 7, 17], faults = {}; let n = 0; const fault = (what, detail) => { if (!faults[what]) { faults[what] = 1; console.log('FAULT ' + what + '\n      ' + String(detail).slice(0, 600)); } else faults[what]++; };
const bad = (x, at) => { if (typeof x === 'number') return isFinite(x) ? null : at; if (x === undefined) return at; if (x && typeof x === 'object' && !Buffer.isBuffer(x)) for (const k of Object.keys(x)) { const b = bad(x[k], at + '.' + k); if (b) return b; } return null; };
const differ = (a, b, at) => { if (a === b || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < (/u_blade/.test(at) ? (Math.abs(a) > 100 ? 1.5 : 5e-3) : 1e-3))) return null; if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return at + ': ' + JSON.stringify(a) + ' / ' + JSON.stringify(b); for (const k of Object.keys(Object.assign({}, a, b))) { const d = differ(a[k], b[k], at + '.' + k); if (d) return d; } return null; };
const DESIGNS = arg.slice(2).length ? arg.slice(2) : ['mtrack', 'apex', 'vista', 'boomerang', 'mwing', 'slant', 'gallery', 'id8drive', 'msport', 'factory'];
DESIGNS.forEach((d) => {
    const v = {}; app.settings.forEach((s) => { v[s.key] = s.default; }); v.oneTheme = d; const errors = [], log = { info() {}, debug() {}, warn() {}, error: (m) => errors.push(String(m)) }, fns = [], item = (k) => app.settings.filter((s) => s.key === k)[0];
    const settings = { get: (k) => v[k], set: (k, x) => { v[k] = x; fns.forEach((f) => f(k, x)); }, onChange: (f) => fns.push(f), item, display: (k) => String(v[k]) };
    class Out extends EventEmitter { start() {} stop() {} sheets() {} setPreload() {} testPattern() {} watchdog() {} hostMap() {} setShown() {} spin() {} apply() { return 0; } state() { return { link: 'ready', target: 'shown', features: {}, layers: {}, errors: [] }; } }
    let t = 1e9; const eng = new Engine({ log, settings, signals: null, dataDir: os.tmpdir(), now: () => t, Out, MeridianOut: Out, mapSocket: '/nonexistent/x' }); eng.started = t - 60000; eng._signal('de.bmw.infotainment.checkcontrol.CheckControlMaster', 'basicList', []);
    const say = (k, x) => { eng.tele.v[k] = x; eng.tele.at[k] = t; }; let spots = []; const lent = { media: null, turn: null, limit: null, wide: false }; eng._lent = () => (eng.demo ? null : lent);
    const ctx = { settings, spec: app, log, canvas: (w, h) => { const c = new Recorder(w, h); spots = c.targets; return c; }, theme: () => themes.THEMES.m_tricolour, ui: { image: (q, c) => { spots = c.targets; const f = new Float32Array(c.words().buffer, 0, 0); void f; } }, loop: () => ({ kick() {} }) }, page = new Page(ctx, eng); page.start();
    KEYS.forEach((k) => { if (R[k]) say(k, R[k]()); });
    for (let i = 0; i < SECONDS * 30; i++) {
        t += 33; n++; if (i % 3 === 0) { say('speed', rnd() < 0.97 ? eng.tele.v.speed : R.speed()); say('rpm', rnd() < 0.9 ? Math.max(0, Math.min(8000, (eng.tele.v.rpm || 0) + some(-300, 300))) : R.rpm()); }
        if (rnd() < 0.25) { const k = pick(KEYS); if (R[k]) say(k, rnd() < 0.15 ? null : R[k]()); }
        if (rnd() < 0.02) eng._signal('de.bmw.infotainment.drivingexcitement.FES', 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: pick(MODES) });
        if (rnd() < 0.05) { lent.media = pick([null, { title: pick(['Song', 'A very long name of a song that goes on and on (feat. Somebody Else)', '夜に駆ける']), artist: pick(['', null, 'Artist']), progress: rnd(), pos: some(0, 300), len: pick([0, 300]), playing: rnd() < 0.5, cover: null }]); lent.turn = pick([null, { icon: pick(['left', 'right', 'uturn', 'arrive', 'odd']), dist: pick(['0.4 mi', '', null, '500 ft']), road: pick(['Harbor Ave', null]), lanes: pick([null, []]), at: '5:31', left: '10 min' }]); lent.limit = pick([null, { value: pick([25, 45, 130]), us: rnd() < 0.5 }]); }
        if (rnd() < 0.04) { const s = pick(app.settings); if (['oneTheme', 'enabled', 'autoStart', 'dmeBoost'].indexOf(s.key) < 0 && !/^(mode|follow|fixed)/.test(s.key)) settings.set(s.key, s.type === 'bool' ? rnd() < 0.5 : s.type === 'choice' ? pick(s.options)[0] : s.steps ? pick(s.steps) : s.default); }
        if (rnd() < 0.02) eng.simulateBc();
        eng._tick();
        if (d !== 'factory' && eng.design !== 'meridian') {
            try {
                const a = Object.assign({}, eng._view(t, 0)), keep = [eng.lastBuilt, eng.revView, eng.needleView]; eng.lastBuilt = eng.revView = eng.needleView = null; const b = Object.assign({}, eng._view(t, 0)); eng.lastBuilt = keep[0]; eng.revView = keep[1]; eng.needleView = keep[2];
                const q = bad(a.uniforms, 'u') || bad(a.texts, 't') || bad(a.move || {}, 'm'); if (q) fault(d + ' not a number: ' + q, JSON.stringify(eng.tele.v)); (a.hide || []).forEach((h) => { if ((b.hide || []).indexOf(h) >= 0) { a.uniforms = Object.assign({}, a.uniforms, { [h]: 0 }); b.uniforms = Object.assign({}, b.uniforms, { [h]: 0 }); } });      // what does not show may be old
                ['uniforms', 'texts', 'hide', 'move'].forEach((k) => { const x = differ(a[k], b[k], k); if (x) fault(d + ' kept an old picture: ' + x.split(':')[0], x); });
            } catch (e) { fault(d + ' view: ' + e.message, e.stack); }
        }
        if (i % 15 === 0) { if (rnd() < 0.5) { page.tab = pick(TABS); page.part[page.tab] = Math.floor(rnd() * (PARTS[page.tab] || [0]).length); } page.render(); if (spots.length && rnd() < 0.7) { const s = pick(spots), e0 = errors.length; if (!/oneTheme|enabled|restore|demo|theme now|^set:mode|^mode|btn:use|dtest|dwd/.test(s.key)) { s.run(); page.render(); } if (errors.length > e0) fault('app ' + page.tab + ' ' + s.key, errors[errors.length - 1]); } if (v.oneTheme !== d) settings.set('oneTheme', d); if (v.enabled === false) settings.set('enabled', true); }
    }
    if (errors.length) fault(d + ' logged', errors[0]); if (eng.guard.count()) fault(d + ' guard', eng.guard.count()); eng.map.stop(); console.log(d + ': ' + SECONDS * 30 + ' pictures, shown ' + eng.decision.show + ' ' + (eng.decision.reason || ''));
});
console.log(n + ' pictures, ' + Object.keys(faults).length + ' kinds of fault'); process.exit(Object.keys(faults).length ? 1 : 0);
