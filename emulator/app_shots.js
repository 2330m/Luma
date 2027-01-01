'use strict';
/**
 * Pictures of the app's pages on the center screen, straight from its own drawing (no browser): node emulator/app_shots.js [page[:part] ...] [--out dir] [--set key=value,...]
 * The pages run over a real engine that is fed a few of the car's signals. Without names: the pages of the README (screenshots/centre).
 */
const fs = require('fs'), os = require('os'), path = require('path'), EventEmitter = require('events'), Module = require('module');
const ROOT = path.join(__dirname, '..'), A = path.join(ROOT, 'apps', 'luma'), real = Module._resolveFilename;
Module._resolveFilename = function (r, a, b, c) { return real.call(this, r.indexOf('./kit/') === 0 ? path.join(ROOT, 'kit', 'runtime', r.slice(6)) : r, a, b, c); };
const arg = process.argv.slice(2), opt = (n, d) => { const i = arg.indexOf(n); return i < 0 ? d : arg.splice(i, 2)[1]; }, out = opt('--out', path.join(ROOT, 'screenshots', 'centre')), set = opt('--set', '');
const { Page } = require(path.join(A, 'mt_page')), { Engine } = require(path.join(A, 'mt_engine')), rec = require(path.join(ROOT, 'kit', 'runtime', 'record')), { Canvas } = require(path.join(ROOT, 'kit', 'runtime', 'canvas')), themes = require(path.join(ROOT, 'kit', 'runtime', 'themes'));
const app = JSON.parse(fs.readFileSync(path.join(A, 'app.json'), 'utf8')), IF = 'de.bmw.infotainment.', v = {}; app.settings.forEach((s) => { v[s.key] = s.default; });
Object.assign(v, { modeComfort: 'gallery', modeSport: 'gallery', modeSportInd: 'msport', modeSportPlus: 'mwing', modeAdaptive: 'id8drive', modeEcoPro: 'meridian', hudOn: true, hudStyle: 'sport' }); set.split(',').filter(Boolean).forEach((q) => { const p = q.split('='); v[p[0]] = p[1] === 'true' ? true : p[1] === 'false' ? false : p[1]; });
const item = (k) => app.settings.filter((s) => s.key === k)[0], display = (k) => { const it = item(k); if (it.options) return (it.options.filter((o) => o[0] === v[k])[0] || ['', ''])[1]; return it.labels && it.labels[String(v[k])] || v[k] + (it.unit ? ' ' + it.unit : ''); };
const fns = [], settings = { get: (k) => v[k], set: (k, x) => { v[k] = x; fns.forEach((f) => f(k, x)); }, onChange: (f) => fns.push(f), item, display }, log = { info() {}, debug() {}, warn() {}, error: (m) => console.error(String(m)) };
class Out extends EventEmitter { start() {} stop() {} sheets() {} setPreload() {} testPattern() {} watchdog() {} hostMap() {} apply() { return 0; } setShown() {} state() { return { link: 'ready', target: 'shown', features: {}, layers: {}, errors: [] }; } }
let t = Date.now(); const eng = new Engine({ log, settings, signals: null, dataDir: os.tmpdir(), now: () => t, Out, MeridianOut: Out, mapSocket: '/nonexistent/x' }); eng.started = t - 60000;
const feed = () => { eng._signal(IF + 'checkcontrol.CheckControlMaster', 'basicList', []); eng._signal(IF + 'vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: 0 }); eng._signal(IF + 'vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 3200 }); eng._signal(IF + 'drivingexcitement.FES', 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: 1 }); };
for (let i = 0; i < 40; i++) { t += 100; feed(); eng._tick(); }
let last = null; const ctx = { settings, spec: app, log, canvas: (w, h) => new rec.Recorder(w, h, { textScale: 1 }), theme: () => themes.THEMES.m_tricolour, ui: { image: (n, cv) => { last = cv; } }, loop: () => ({ kick() {} }) };
const page = new Page(ctx, eng), wait = (ms) => new Promise((r) => setTimeout(r, ms)); page.start();
(async () => {
    for (const q of (arg.length ? arg : ['home', 'themes', 'use', 'gallery', 'boomerang', 'hud', 'settings'])) {
        const [name, part, pick] = q.split(':'); if (part) page.part[name] = Number(part); page.pick = pick || null; page.goTab(name); page.was = null;
        for (let i = 0; i < 12; i++) { page.render(); await wait(25); } const t0 = process.hrtime(); page.render(); const d = process.hrtime(t0), cv = new Canvas(1600, 520);
        rec.play(last.words(), cv); const f = path.join(out, name + (part && part !== '0' ? '-' + part : '') + (pick ? '-' + pick : '') + '.png'); fs.writeFileSync(f, cv.png(9)); console.log(f, (d[0] * 1e3 + d[1] / 1e6).toFixed(1) + ' ms', last.n + ' words');
    }
    eng.stop(); process.exit(0);
})();
