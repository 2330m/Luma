'use strict';
/* From Meridian by Drake1804 (GPL-3.0-or-later), changed for Luma on 2026-12-25. */
/* server.js - the test bench. It builds the app as the car's Store does, runs it against a pretend car (car.js) and a
 * stand-in for the car's drawing service (render.js), and serves a page that draws what the app sends.
 *
 *   node bench/server.js            then open http://localhost:8078
 *
 * APP_NODE=<path of another node> runs the app itself on that one: the car has Node 8.16.2.
 *
 * Nothing here goes into the car. */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { fork, spawn, spawnSync } = require('child_process');
const { Render } = require('./render');
const { Car } = require('./car');

const ROOT = path.join(__dirname, '..'), PROTO = path.join(__dirname, 'prototype'), ID = 'luma', PORT = Number(process.env.PORT) || 8078;
const TMP = fs.mkdtempSync(path.join(process.env.BENCH_TMP || os.tmpdir(), 'mb-')), COVERS = path.join(TMP, 'covers'), SOCKET = path.join(TMP, 'r.sock'), MAPDIR = path.join(TMP, 'map');
fs.mkdirSync(COVERS);
if (Buffer.byteLength(SOCKET) > 103) { console.error('The temporary folder’s path is too long for a socket. Set BENCH_TMP to a shorter one.'); process.exit(2); }

/* ---------- the page's live line ---------- */
const pages = new Set();
const tell = (type, o) => { const s = 'data: ' + JSON.stringify(Object.assign({ t: type }, o)) + '\n\n'; pages.forEach((p) => p.write(s)); };
const lines = [], refused = [];
const say = (l, s) => { lines.push({ l, s, at: Date.now() }); if (lines.length > 800) lines.shift(); tell('log', { l, s }); if (l === 'error' || process.env.VERBOSE) console.log(l + ' ' + s); };

/* ---------- the drawing service ---------- */
const render = new Render(SOCKET, MAPDIR, path.join(ROOT, 'dist', ID, 'source', 'cluster-map-layouts.json'));
let stats = {};
render.on('op', (m) => tell('op', { m }));
render.on('reset', () => tell('reset', {}));
render.on('log', (s) => say('info', 'service: ' + s));
render.on('refused', (op, reason) => { refused.push({ op, reason, at: Date.now() }); say('error', 'REFUSED ' + op + ': ' + reason); });
render.on('map', (m) => tell('map', { m }));
render.on('stats', (s) => { stats = s; tell('stats', { s }); });

/* the car's own service beside it, if there is one: REAL_SERVICE=<a program that takes the path of a socket> node bench/server.js */
const real = { state: {}, layers: {}, status: '', says: [] };
if (process.env.REAL_SERVICE) {
  const at = path.join(TMP, 's.sock'), p = spawn(process.env.REAL_SERVICE, [at], { stdio: ['pipe', 'pipe', 'inherit'] });
  p.stdout.on('data', (d) => String(d).split('\n').forEach((s) => { if (s.trim() === 'ready') render.real = at; else if (s.trim()) { real.says.push(s.slice(0, 400)); if (real.says.length > 400) real.says.shift(); } }));
  p.on('exit', (c) => say('error', 'REAL: the service ended, code ' + c)); process.on('exit', () => p.kill());
  const no = (e, s) => { refused.push({ op: e.op || e.ev, reason: 'real service: ' + s, at: Date.now() }); say('error', 'REAL ' + s); };
  render.on('real', (e) => {
    if (e.ev === 'error') no(e, 'REFUSED ' + e.op + ' ' + (e.ref || '') + ': ' + e.reason);
    else if (/^(gone|unreadable|quarantine)$/.test(e.ev) || /^(error|refused|lost)$/.test(e.state)) no(e, e.ev + ' ' + (e.ref || e.target || '') + ' ' + (e.state || '') + ': ' + (e.reason || ''));
    else if (e.ev === 'layer') real.layers[e.ref] = e.state + (e.reason ? ' (' + e.reason + ')' : '');
    else if (e.ev === 'status') real.status = e.text;
    else { real.state[e.ev + (e.target ? ' ' + e.target : '')] = e; if (e.ev === 'hello') { real.layers = {}; real.hellos = (real.hellos || 0) + 1; } }
  });
}

/* ---------- the app ---------- */
let app = null, appState = 'stopped', settings = null, soft = null, said = {}, load = null, gone = [], noScreens = false, wasOn = 0, node = '';
function build() {
  const r = spawnSync(process.execPath, ['tools/build_local.js'], { cwd: ROOT, encoding: 'utf8' });
  fs.rmSync(path.join(ROOT, 'kit', 'tools', '__pycache__'), { recursive: true, force: true });
  if (r.status !== 0) { say('error', 'build failed\n' + r.stdout + r.stderr); return false; }
  say('info', 'built'); return true;
}
function start() {
  if (app) return;
  const env = Object.assign({}, process.env, { MTRACK_CR_SOCKET: SOCKET, MERIDIAN_COVERS: COVERS, MERIDIAN_MAP_DIR: MAPDIR, MERIDIAN_MAP_PLAN: path.join(MAPDIR, 'inmem-carplay.plan'), MGU_PANIC_DIR: TMP, REAL_SERVICE: '', BMW_GONE: gone.join(','), NO_SCREENS: noScreens ? '1' : '' });
  const p = fork(path.join(__dirname, 'run-app.js'), [path.join(ROOT, 'dist', ID), path.join(TMP, 'data')], { cwd: TMP, env, execPath: process.env.APP_NODE || process.execPath, stdio: ['ignore', 'inherit', 'inherit', 'ipc'], execArgv: process.env.BENCH_GC ? ['--expose-gc'] : [] });
  app = p; appState = 'running'; wasOn = Date.now(); said = {};
  p.on('message', (m) => {
    if (m.t === 'log') say(m.l, m.s);
    else if (m.t === 'ready') say('info', 'the app runs on Node ' + (node = m.node));
    else if (m.t === 'query') { const v = car.query(); setTimeout(() => { if (p.connected) p.send({ t: 'reply', id: m.id, v }); }, 30); } else if (m.t === 'settings') { settings = { schema: m.schema, values: m.values }; tell('settings', settings); } else if (m.t === 'load') load = m; else if (m.t === 'soft') { soft = m.png; said = m.said; tell('soft', { png: m.png }); }
  });
  p.on('error', (e) => { if (e.code !== 'EPIPE' && e.code !== 'ERR_IPC_CHANNEL_CLOSED') say('error', 'the app: ' + e.message); });      // it ended while something was on its way to it
  p.on('exit', (code, sig) => { if (app === p) app = null; appState = 'ended, code ' + code + (sig ? ' ' + sig : ''); say(code ? 'error' : 'info', 'the app ' + appState); tell('app', { s: appState }); });
  car.resend();
}
const toApp = (m) => { if (app && app.connected) app.send(m); };
function stop() { return new Promise((ok) => { if (!app) return ok(); const p = app; p.once('exit', () => ok()); p.kill('SIGTERM'); }); }

/* ---------- the car ---------- */
const down = {};
const BROADCAST = /TrafficSignRecognition|newCCMessage|volumeChanged/;
const car = new Car({
  prototype: PROTO, coverDir: COVERS,
  feed: (i, f, v, n) => toApp({ t: 'feed', i, f, v, n: n || '1', b: BROADCAST.test(f) }),
  hold: (i, f, v, n) => toApp({ t: 'hold', i, f, v, n: n || '1' }),
  picture: (on) => { if (render.map.picture !== on) render.setMap({ picture: on }); }
});
setInterval(() => tell('truth', { v: car.truth }), 33);

/* ---------- http ---------- */
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', png: 'image/png', svg: 'image/svg+xml', jpg: 'image/jpeg', json: 'application/json', woff2: 'font/woff2' };
const inside = (base, p) => { const f = path.resolve(base, '.' + path.sep + p); return f === base || f.startsWith(base + path.sep) ? f : null; };
function file(res, f) {
  if (!f || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('not here'); }
  res.writeHead(200, { 'content-type': TYPE[path.extname(f).slice(1)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(res);
}
const json = (res, o) => { res.writeHead(200, { 'content-type': TYPE.json, 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
const body = (req) => new Promise((ok) => { const b = []; req.on('data', (d) => b.push(d)); req.on('end', () => ok(Buffer.concat(b))); });
const SAVE = [path.join(__dirname, 'shots'), path.join(__dirname, 'covers'), path.join(ROOT, 'apps', ID, 'art')], ICON = path.join(ROOT, 'apps', ID, 'icon.png');

const state = () => ({ app: appState, node, stats, map: render.map, hosting: render.scene.hosting('map'), refused: refused.slice(-60), truth: car.truth, scene: car.name, still: !!car.frozen, settings, gone, down, tmp: TMP, up: app ? Date.now() - wasOn : 0 });

/* Meridian's names for its settings, as the checks use them, and Luma's */
const NAMES = { unit_speed: ['merSpeedUnit'], unit_distance: ['merDistUnit'], unit_temp: ['merTempUnit'], unit_fuel: ['merFuelUnit'], speed: ['merSpeedKind'], tank_l: ['tankLitres'],
  clock: ['clock24', (v) => v === '24h'], map: ['merMap', (v) => v !== 'off'], turns: ['merTurns', (v) => v !== 'off'], cold: ['merCold', (v) => v !== 'off'], messages: ['merMessages', (v) => v !== 'off'] };
const SPORT = ['modeSport', 'modeSportInd', 'modeSportPlus'], CALM = ['modeEcoPro', 'modeComfort', 'modeAdaptive', 'modeFallback'];
const modes = (v) => { const n = {}; SPORT.forEach((k) => { n[k] = v === 'calm' ? 'factory' : 'meridian'; }); CALM.forEach((k) => { n[k] = v === 'sport' ? 'factory' : 'meridian'; }); return n; };
const luma = (o) => { const n = {}; Object.keys(o).forEach((k) => { const t = NAMES[k]; if (k === 'modes') Object.assign(n, modes(o[k])); else if (k === 'autostart') n.enabled = o[k] !== 'off'; else if (t) n[t[0]] = t[1] ? t[1](o[k]) : o[k]; else n[k] = o[k]; }); return n; };
const SEED = Object.assign({ clock24: false, tankLitres: 83 }, modes('all'));         // what the checks were written for
const seed = (o) => { fs.mkdirSync(path.join(TMP, 'data'), { recursive: true }); fs.writeFileSync(path.join(TMP, 'data', 'settings.json'), JSON.stringify(Object.assign({}, SEED, luma(o || {})))); };
seed();

const POST = {
  car(o) {                                     // { scene } { event } { hold } { still } { go: like still, but only what changes } { set } { raw: [[interface, field, value], ...] }
    if (o.scene) car.scene(o.scene); if (o.still) car.still(o.still); if (o.go) car.go(o.go); if (o.event) car.event(o.event); if (o.hold) car.hold(o.hold); if (o.set) car.set(o.set);
    if (o.raw) o.raw.forEach((r) => toApp({ t: 'feed', i: r[0], f: r[1], v: r[2], b: true }));      // as it is, whatever it is: how does the app take nonsense?
  },
  cr(o) {                                      // the drawing service: { restart: ms } { quarantine } { hello: {...} } { map: {...}, see maptool.js } { cut: true } { screen: is the cluster lit } { guard: count losses as the service does, from none } { load: ms the cluster takes to load our picture } { late: ms some layers take longer } { lock: ms BMW's warning has the screen }
    if (o.map) render.setMap(o.map); if (o.others) render.others = o.others;                 // other apps on the cluster: { name: how many layers }
    if (o.hello) Object.assign(render.hello, o.hello);
    if (o.quarantine !== undefined) { render.quarantine = o.quarantine; if (render.client) render.client.destroy(); }      // as the service: the connection is closed, and the next one hears why
    if (o.restart) render.restart(o.restart);
    if (o.cut && render.client) render.client.destroy();
    if (o.load !== undefined) render.load = o.load; if (o.late !== undefined) { render.late = o.late; if (!o.late && render.panel === 'shown') render._layers(); } if (o.guard !== undefined) render.watch(o.guard); if (o.screen !== undefined) render.screen(o.screen); if (o.lock) render.lock(o.lock);
  },
  async app(o) {                               // { restart, build, gone: [...], noScreens, saved: { the settings an earlier version left behind } } { set: { key: value } } { click } { open } { down: iface, on } { crash } { stop } { wipe } { panic: on } { heap: name }
    if (o.gone) gone = o.gone; if (o.noScreens !== undefined) noScreens = o.noScreens;
    if (o.stop || o.restart || o.build || o.wipe) await stop();
    if (o.wipe) { fs.rmSync(path.join(TMP, 'data'), { recursive: true, force: true }); seed(); }
    if (o.saved) seed(o.saved);      // goes with restart: the running app would write over it
    if (o.build && !build()) return;
    if (o.restart || o.build || o.wipe) start();
    if (!app) return;
    if (o.set) { const n = luma(o.set); for (const k in n) toApp({ t: 'set', k, v: n[k] }); }
    if (o.click === 'BTN_TOGGLE') toApp({ t: 'set', k: 'enabled', v: !settings.values.enabled }); else if (o.click) toApp({ t: 'click', id: o.click });
    if (o.open !== undefined) toApp({ t: 'open', on: o.open });
    if (o.down) { down[o.down] = o.on; toApp({ t: 'down', i: o.down, on: o.on }); if (!o.on) car.resend(); }
    if (o.panic !== undefined) toApp({ t: 'set', k: 'enabled', v: !o.panic });      // Luma's kit has no "Stop all": its own switch does the same
    if (o.heap) toApp({ t: 'heap', name: String(o.heap).replace(/\W/g, '') });
    if (o.crash) toApp({ t: 'crash' });
  }
};

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), p = decodeURIComponent(u.pathname);
  try {
    if (req.method === 'POST') {
      const b = await body(req);
      if (p === '/save') {
        const to = path.resolve(ROOT, u.searchParams.get('to') || ''), ok = to === ICON || SAVE.some((d) => to.startsWith(d + path.sep));
        if (!ok) { res.writeHead(403); return res.end('only into the bench’s own folders'); }
        fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, b); return json(res, { saved: path.relative(ROOT, to), bytes: b.length });
      }
      const f = POST[p.slice(1)]; if (!f) { res.writeHead(404); return res.end(); }
      await f(b.length ? JSON.parse(b.toString()) : {}); return json(res, { ok: true });
    }
    if (p === '/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      res.write('data: ' + JSON.stringify({ t: 'snapshot', scene: render.scene.toJSON(), pixels: Array.from(render.pixels.keys()), settings, soft, stats, map: render.map }) + '\n\n');
      pages.add(res); req.on('close', () => pages.delete(res)); return;
    }
    if (p.startsWith('/px/')) { const b = render.pixels.get(Number(p.slice(4))); if (!b) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' }); return res.end(b); }
    if (p === '/state') return json(res, state());
    if (p === '/scene') return json(res, { now: Date.now(), scene: render.scene.toJSON(), app: appState, refused: refused.length, stats, load, map: render.map, quiet: Date.now() - render.tool.at, pixelAt: render.pixelAt, panel: render.panel, page: said, up: app ? Date.now() - wasOn : 0 });
    if (p === '/page.png') { res.writeHead(200, { 'content-type': TYPE.png, 'cache-control': 'no-store' }); return res.end(Buffer.from(soft || '', 'base64')); }
    if (p === '/real') { render.askReal(); await new Promise((ok) => setTimeout(ok, 300)); return json(res, real); }
    if (p === '/log') return json(res, lines.slice(-(Number(u.searchParams.get('n')) || 200)));
    if (p === '/') return file(res, path.join(__dirname, 'page.html'));
    if (p === '/bake') return file(res, path.join(__dirname, 'bake.html'));
    if (p.startsWith('/bench/')) return file(res, inside(__dirname, p.slice(7)));
    if (p.startsWith('/prototype/')) return file(res, inside(PROTO, p.slice(11)));
    if (p.startsWith('/art/')) return file(res, inside(path.join(ROOT, 'apps', ID, 'art'), p.slice(5)));
    res.writeHead(404); res.end();
  } catch (e) { console.error(e); if (!res.headersSent) res.writeHead(500); res.end(String(e && e.stack || e)); }
}).listen(PORT, '127.0.0.1', () => { console.log('bench on http://localhost:' + PORT); if (!process.env.NO_APP && build()) start(); });

let ending = false;
function end() { if (ending) return; ending = true; stop().then(() => { car.stop(); render.close(); fs.rmSync(TMP, { recursive: true, force: true }); process.exit(0); }); setTimeout(() => process.exit(0), 2000).unref(); }
process.on('SIGTERM', end); process.on('SIGINT', end);
