'use strict';
/* From Meridian by Drake1804 (GPL-3.0-or-later), changed for Luma on 2026-12-25. */
/* run-app.js - runs the built app (dist/luma) on this computer the way the head unit runs it, inside the
 * kit's stand-in for the head unit (kit/tools/hu-stub.js). Started by server.js as a child of its own:
 *
 *   node bench/run-app.js <dist folder> <data folder>
 *
 * Signals come from the pretend car as raw values. A signal the app subscribes to late is answered with its last
 * value, as the car does. This car has the services in tools/car-services.json, and the app gets only what its manifest
 * asks for: a real car is as strict. BMW_GONE names services this one does not have. NO_SCREENS=1 starts the app as the
 * car does after switching on: without its screens. An uncaught exception ends the process, as on the car. */
const fs = require('fs');
const path = require('path');

const stage = path.resolve(process.argv[2]), dataDir = path.resolve(process.argv[3]);
const send = (m) => { if (process.connected) process.send(m); };
const fmt = (a) => a.map((x) => (x && x.stack) ? x.stack : (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(' ');
const log = {};
['error', 'warn', 'info', 'debug'].forEach((l) => { log[l] = (...a) => { if (l !== 'debug') send({ t: 'log', l, s: fmt(a) }); }; });
process.on('uncaughtException', (e) => { log.error('UNCAUGHT, the car would end the app here: ' + (e && e.stack || e)); process.exit(1); });
process.on('unhandledRejection', (e) => { log.error('UNHANDLED REJECTION: ' + (e && e.stack || e)); });

if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir);          // Node 8 does not know { recursive }
const { headUnit } = require('../kit/tools/hu-stub.js');
const page = { said: {}, what: '' };                    // the app's own page in words: { what a line is about: what it says }
const image = (name, cv) => { try { send({ t: 'soft', name, png: (Buffer.isBuffer(cv) ? cv : cv.png()).toString('base64'), said: page.said }); } catch (e) { log.warn('screen: ' + e); } return Promise.resolve(); };
const hu = headUnit(stage, { live: true, dataDir, log, image, noScreens: process.env.NO_SCREENS === '1' });
const canvas = hu.ctx.canvas;
hu.ctx.canvas = (w, h) => {
  const cv = canvas(w, h); page.said = {}; page.what = '';
  if (!cv.heard) { const text = cv.text; cv.heard = true; cv.text = (s, x, y, ...more) => { if (x < 100) page.what = s; else page.said[page.what] = (page.said[page.what] ? page.said[page.what] + ' ' : '') + s; return text.call(cv, s, x, y, ...more); }; }      // the kit hands out the same canvas again
  return cv;
};

/* the car's side of the signals */
const last = {}, held = {}, gone = (process.env.BMW_GONE || '').split(',').filter(Boolean), down = {}, watched = {};
const cars = require('./car-services.json'), asks = JSON.parse(fs.readFileSync(path.join(stage, 'source', 'manifest.json'), 'utf8')).proxies, list = (x) => (x === undefined ? [] : [].concat(x));
/* why the car does not connect the app to this instance of a service, or '' */
function barred(iface, inst) {
  const has = cars[iface], a = asks[iface]; if (!has || gone.some((g) => iface.indexOf(g) >= 0)) return 'no such interface on this unit';
  if (list(has._instances).indexOf(String(inst)) < 0) return 'the car has no instance ' + inst;
  return !a ? 'the manifest does not ask for it' : a.instances === '*' || list(a.instances).indexOf(String(inst)) >= 0 ? '' : 'the manifest does not ask for instance ' + inst;
}
let speaks = '';                                                 // the instance whose value is on its way, '' for all of them
const S = hu.ctx.signals, watch = S.watch;
S.watch = (iface, inst, handlers, own, ...rest) => {
  const no = barred(iface, inst), a = asks[iface] || {}, known = Object.keys(a.attributes || {}).concat(list(a.broadcasts)), mine = {};
  if (no) { if (own && !gone.length) own.warn('signals ' + iface + ': ' + no); return Promise.resolve({ iface, available: false, proxy: null, error: no, shutdown: () => Promise.resolve() }); }
  Object.keys(handlers || {}).forEach((f) => {
    if (known.indexOf(f) >= 0) mine[f] = (v) => { if (!speaks || speaks === String(inst)) handlers[f](v); };
    else if (own) own.warn('subscribe ' + iface + '.' + f + ': the manifest does not ask for it');
  });
  return watch(iface, inst, mine, own, ...rest).then((res) => {
    (watched[iface] = watched[iface] || []).push(res);
    res.proxy = { getValue: (f) => new Promise((ok, no) => setTimeout(() => {               // the car asked for a value of its own
      const k = iface + ' ' + inst, v = [held[k], last[k]].filter((x) => x && x[f] !== undefined)[0]; if (v && !down[iface]) ok(v[f]); else no(new Error('timeout'));
    }, 20)) };
    setTimeout(() => {
      if (down[iface]) return;
      const L = last[iface + ' ' + inst] || {};
      if (held[iface + ' ' + inst]) res.available = true;
      Object.keys(L).forEach((f) => { if (mine[f]) { res.available = true; try { mine[f](L[f]); } catch (e) { log.warn(iface + '.' + f + ': ' + e); } } });
    }, 60);
    return res;
  });
};
let nextId = 1; const waiting = {};
S.proxy = (iface, inst) => { const no = barred(iface, inst); return no ? Promise.reject(new Error(no)) : Promise.resolve({ iface }); };
S.call = (proxy, method) => new Promise((ok, no) => {
  if (list(asks[proxy.iface].methods).indexOf(method) < 0) return no(new Error('the manifest does not ask for ' + method));
  if (!/GuidanceEventList$/.test(proxy.iface) || method !== 'queryContent') return no(new Error('the bench does not answer ' + method));
  const id = nextId++; waiting[id] = ok; send({ t: 'query', id });
  setTimeout(() => { if (waiting[id]) { delete waiting[id]; no(new Error('timeout')); } }, 900);
});

/* a setting, pressed the way the car's own settings page does it */
function press(key, value) {
  const s = hu.settings.item(key); if (!s) return log.warn('bench: no setting ' + key);
  const comp = hu.ui.comp('SET_' + key.toUpperCase());
  if (s.type === 'bool') { if (!!hu.settings.get(key) !== !!value) comp.emit('action', {}); return; }
  const row = (s.type === 'choice' ? s.options.map((o) => o[0]) : s.steps).indexOf(value);
  if (row < 0) return log.warn('bench: ' + key + ' has no value ' + value);
  comp.emit('action', { row });
}
const settings = () => send({ t: 'settings', schema: hu.spec.settings, values: Object.assign({}, hu.settings.values) });
hu.settings.onChange(settings);

process.on('message', (m) => {
  if (m.t === 'feed') {
    if (!m.b) { const k = m.i + ' ' + m.n; (last[k] = last[k] || {})[m.f] = m.v; if (held[k]) delete held[k][m.f]; } else { const k = m.i + ' ' + (m.n || '1'); (held[k] = held[k] || {})[m.f] = m.v; }           // b: a broadcast, which the car does not repeat
    if (!down[m.i]) { speaks = m.n || ''; hu.feed(m.i, m.f, m.v); speaks = ''; }
  } else if (m.t === 'hold') { const k = m.i + ' ' + m.n; (held[k] = held[k] || {})[m.f] = m.v; if (last[k]) delete last[k][m.f]; (watched[m.i] || []).forEach((r) => { r.available = !down[m.i]; }); }      // the reading at the start has failed: it is there, and nobody has said it
  else if (m.t === 'reply') { const f = waiting[m.id]; delete waiting[m.id]; if (f) f(m.v); }
  else if (m.t === 'down') { down[m.i] = m.on; (watched[m.i] || []).forEach((r) => { r.available = !m.on; }); }
  else if (m.t === 'set') press(m.k, m.v);
  else if (m.t === 'click') hu.ui.comp(m.id).emit('action', {});
  else if (m.t === 'open') { if (m.on) hu.ui.open(hu.spec.screens[0].name); else hu.ui.home(); }
  else if (m.t === 'panic') { if (hu.panic) hu.panic.set(m.on); }                    // "Stop all", pressed in any app of the kit
  else if (m.t === 'heap') { if (global.gc) global.gc(); require('v8').writeHeapSnapshot(path.join(process.cwd(), m.name + '.heapsnapshot')); }      // everything in memory, into the bench's folder
  else if (m.t === 'crash') setTimeout(() => { throw new Error('a crash made by the bench'); }, 0);
});
process.on('disconnect', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));

/* what the app costs: memory, and the share of one processor since the last time. With BENCH_GC=1 the memory is cleaned up
 * first, and kb and ext are what is really held: they show whether something grows */
let used = process.cpuUsage(), since = Date.now();
setInterval(() => { if (global.gc) global.gc(); const u = process.cpuUsage(), t = Date.now(), m = process.memoryUsage(); send({ t: 'load', mb: Math.round(m.rss / 1048576), heap: Math.round(m.heapUsed / 1048576), kb: Math.round(m.heapUsed / 1024), ext: Math.round(m.external / 1024), cpu: Math.round((u.user + u.system - used.user - used.system) / (t - since) / 1) / 10 }); used = u; since = t; }, 5000).unref();

hu.start();
settings();
send({ t: 'ready', node: process.version });
