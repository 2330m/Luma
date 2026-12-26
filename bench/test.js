'use strict';
/* From Meridian by Drake1804 (GPL-3.0-or-later), changed for Luma on 2026-12-25. */
/* test.js - takes the app through everything a drive can bring and checks what the driver would read.
 *
 *   node bench/test.js              all of it, about 25 minutes, on a bench of its own (port 8079)
 *   node bench/test.js titles stop  only the checks with these words in their names
 *
 * BENCH_PORT=<number> in front: a second bench beside the first, from a copy of this folder, because both build into dist/
 * BENCH_PART=2/4 in front: only every fourth check, from the second on. Four copies with four ports do it all in a quarter of the time */
const fs = require('fs');
const http = require('http');
const path = require('path');
const { fork } = require('child_process');
const eyes = require('./eyes');
const { I } = require('./car');
const { FRESH } = require('./maptool');
const spec = require('../apps/luma/app.json');
const { PhoneMap, pictureOf, FULL } = require('../apps/luma/mer_phonemap');
const { wayTo } = require('../apps/luma/mer_turns');
const { Feed } = require('../apps/luma/mer_feed');
const { backdrop, W: BW, H: BH } = require('../apps/luma/mer_backdrop');
const jpeg = require('../apps/luma/mer_jpeg');
const { Media } = require('../apps/luma/mer_media');
const { Model } = require('../apps/luma/mer_model');
const { Start } = require('../apps/luma/mer_start');

const PORT = Number(process.env.BENCH_PORT) || 8079, want = process.argv.slice(2), tests = [], wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const test = (name, f, o) => tests.push({ name, f, o: o || {} });

/* ---------- the bench ---------- */
const call = (method, p, o) => new Promise((ok, no) => {
  const r = http.request({ host: '127.0.0.1', port: PORT, path: p, method, headers: { 'content-type': 'application/json' } }, (res) => { const b = []; res.on('data', (d) => b.push(d)); res.on('end', () => { const s = Buffer.concat(b).toString(); try { ok(s ? JSON.parse(s) : null); } catch (e) { no(new Error(p + ': ' + s.slice(0, 300))); } }); });
  r.on('error', no); if (o) r.write(JSON.stringify(o)); r.end();
});
const pixels = (ref) => new Promise((ok, no) => { http.get({ host: '127.0.0.1', port: PORT, path: '/px/' + ref }, (res) => { const b = []; res.on('data', (d) => b.push(d)); res.on('end', () => ok(Buffer.concat(b))); }).on('error', no); });
const car = (o) => call('POST', '/car', o), cr = (o) => call('POST', '/cr', o), app = (o) => call('POST', '/app', o), set = (o) => app({ set: o });
const still = (o) => car({ still: Object.assign({ kmh: 45, rpm: 1650 }, o) });
const look = async () => { const r = await call('GET', '/scene'), see = eyes(r.scene, r.now); see.app = r.app; see.page = r.page; see.shown = r.map.shows; see.made = r.map.made.join(); see.quiet = r.quiet; see.panel = r.panel; see.pixelAt = r.pixelAt; see.lamp = eyes.lamp(r.scene); see.stats = r.stats; see.refused = r.refused; return see; };
const show = (s) => { const c = Object.assign({}, s); ['alpha', 'wide', 'stats', 'refused', 'app', 'moves', 'lamp'].forEach((k) => delete c[k]); return JSON.stringify(c); };

/* waits until f holds, or says what there was instead */
async function until(what, f, ms) {
  const end = Date.now() + (ms || 6000); let s;
  for (;;) { s = await look(); if (f(s)) return s; if (Date.now() > end) throw new Error('never came: ' + what + '\n      ' + show(s)); await wait(90); }
}
async function stays(what, f, ms) { const end = Date.now() + ms; while (Date.now() < end) { const s = await look(); if (!f(s)) throw new Error('did not last: ' + what + '\n      ' + show(s)); await wait(90); } }
/* what: { name: text | regular expression | null (not to be seen) | [text, color] }. page.<line>: the app's own page */
/* page.: Meridian's own page on the center screen. Luma has pages of its own, so these are passed over */
const fits = (s, w) => Object.keys(w).filter((k) => k.slice(0, 5) !== 'page.').filter((k) => {
  const v = w[k], is = /^(on|dial|page)\./.test(k) ? s[k.split('.')[0]][k.slice(k.indexOf('.') + 1)] : s[k];
  if (v === null) return is !== undefined; if (Array.isArray(v) && typeof v[1] === 'string') return is !== v[0] || s.color[k] !== v[1];
  return v instanceof RegExp ? !v.test(String(is)) : typeof v === 'function' ? !v(is) : JSON.stringify(is) !== JSON.stringify(v);
});
async function reads(w, ms) {
  let bad = []; try { return await until('', (s) => { bad = fits(s, w); return !bad.length; }, ms); } catch (e) { throw new Error('should be ' + bad.map((k) => k + ' = ' + (w[k] instanceof RegExp || typeof w[k] === 'function' ? String(w[k]) : JSON.stringify(w[k]))).join(', ') + e.message.slice(e.message.indexOf('\n'))); }
}
const HOLE = '1190,660,260,60', BOX = '640,606,540,114', WIDE = '144,0,1632,656', SMALL = '416,88,1088,480';
const DRIVE = { theme: true, speed: '30', unit: 'mph', limit: '30', range: '312 mi', cruise: null, oil: ['214°F', 'ink'], water: ['203°F', 'ink'], flake: null, ready: null, outside: ['43°F', 'ink'], mileage: ['<road>24,318 mi', 'ink'], date: /^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d+$/, time: /^1?\d:\d\d$/, hint: null, trip: null, average: ['24.8 mpg', 'ink'], driving: null,
  'big.title': null, 'big.sub': null, 'foot.title': ['Paper Lanterns', 'ink'], 'foot.sub': ['Mira Holt', 'dim'], arrow: '<turnR>', dist: '400 ft', exit: null, road: 'Harbor Ave', arrive: /^1?\d:\d\d$/, left: /^12 min · 8\.\d mi$/, flag: '<flag>', map: true, shown: true, window: WIDE, made: '1632,656', holes: HOLE, 'dial.lim': 13, 'dial.live': 1, 'dial.grow': 1 };
const SETTLED = Object.assign({ quiet: (ms) => ms > 1500 }, DRIVE);                       // and the app, which looks about once a second, knows the map's last word
const NOTHING = { theme: false, holes: '' };
const METRIC = { unit_speed: 'metric', unit_distance: 'metric', unit_temp: 'metric', unit_fuel: 'metric' };
const TOOL = Object.assign({}, FRESH); delete TOOL.picture;                              // Maps on cluster as it should be. The car says whether the phone sends a map

/* ---------- the start ---------- */
test('start: everything an everyday drive shows', async () => { await still({}); await app({ restart: true }); await reads(DRIVE, 9000); });
test('start: not on the cluster before the speed comes', async () => { await car({ set: { missing: { speed: true } } }); await app({ restart: true }); await wait(1500); await stays('BMW’s own gauges', (s) => !s.theme, 2500); await car({ set: { missing: {} } }); await reads(DRIVE, 6000); });
test('start: without screens, as the car starts it', async () => { await app({ restart: true, noScreens: true }); await reads(DRIVE, 9000); await app({ restart: true, noScreens: false }); await reads(DRIVE, 9000); });
test('start: off in the settings, then the button', async () => {
  await set({ autostart: 'off' }); await wait(700); await app({ restart: true }); await wait(1500); await stays('BMW’s own gauges', (s) => !s.theme, 2000);
  await app({ click: 'BTN_TOGGLE' }); await reads(DRIVE); await app({ click: 'BTN_TOGGLE' }); await reads(NOTHING, 1500); await set({ autostart: 'on' }); await reads(DRIVE);
});

/* ---------- settings ---------- */
test('units: all of them metric, and so is the phone', async () => {
  await set(METRIC); await car({ set: { us: false } }); await still({ limit: 50, eco: 24.8 });
  await reads({ speed: '48', unit: 'km/h', limit: '50', range: '502 km', oil: '101°C', water: '95°C', outside: '6°C', mileage: '<road>39,137 km', average: '9.5 l/100 km', dist: '130 m', left: /^12 min · 13\.\d km$/, date: /^[A-Z][a-z]{2} \d+ [A-Z][a-z]{2}$/ });
  await still({ limit: 120, map: false, phone: false, eco: 9.5 }); await reads({ limit: '120', average: '25 l/100 km', trip: / km$/, driving: / min$/ }, 8000);
  await still({ limit: 50, map: false, phone: false, eco: 24 }); await reads({ average: '9.8 l/100 km' }, 8000);
});
test('units: each on its own', async () => {
  const us = { speed: '30', unit: 'mph', limit: '30', range: '312 mi', oil: '214°F', water: '203°F', outside: '43°F', mileage: '<road>24,318 mi', average: '24.8 mpg', dist: '400 ft', left: DRIVE.left, date: DRIVE.date };
  for (const [key, w] of [['unit_speed', { speed: '48', unit: 'km/h' }], ['unit_distance', { range: '502 km', mileage: '<road>39,137 km', dist: '120 m', left: /^12 min · 13\.\d km$/ }], ['unit_temp', { oil: '101°C', water: '95°C', outside: '6°C' }], ['unit_fuel', { average: '9.5 l/100 km' }]]) {
    await set({ [key]: 'metric' }); await reads(Object.assign({}, us, w)); await set({ [key]: 'us' }); await reads(us);
  }
  await set({ unit_speed: 'metric' }); await still({ kmh: 60, limit: 30 }); await reads({ speed: ['63', 'amber'], limit: '30' }); await still({ kmh: 47, limit: 30 }); await reads({ speed: ['50', 'ink'] }); await set({ unit_speed: 'us' });      // the sign says 30 miles an hour
  await still({ map: false, phone: false }); await set({ unit_fuel: 'metric' }); await reads({ average: '9.5 l/100 km', trip: / mi$/, range: '312 mi' }, 8000);
  await set({ unit_fuel: 'us', unit_distance: 'metric' }); await reads({ average: '24.8 mpg', trip: / km$/, range: '502 km', speed: '30', oil: '214°F' });
});
test('units: the way to a turn, when the phone counts otherwise', async () => {
  const say = (t, us) => { const w = t.split(' '), r = wayTo({ dist: w[0], unit: w[1] }, us); return r.dist + ' ' + r.unit; };
  const bad = [['0.1 mi', false, '160 m'], ['0.5 mi', false, '800 m'], ['1.2 mi', false, '1.9 km'], ['120 mi', false, '193 km'], ['50 ft', false, '20 m'], ['400 ft', false, '120 m'], ['500 yd', false, '450 m'], ['0.5 mi', true, '0.5 mi'], ['500 yd', true, '500 yd'],
    ['10 m', true, '50 ft'], ['130 m', true, '450 ft'], ['160 m', true, '0.1 mi'], ['13,2 km', true, '8.2 mi'], ['250 km', true, '155 mi'], ['0,5 km', false, '0.5 km'], ['40 m', false, '40 m']].filter((x) => say(x[0], x[1]) !== x[2]);
  if (bad.length) throw new Error(bad.map((x) => x[0] + ' is ' + say(x[0], x[1]) + ', should be ' + x[2]).join(', '));
  await car({ set: { us: false } }); await still({ turn: { type: 'left', road: 'Harbor Ave', exit: '', big: false, d: 640 } }); await reads({ dist: '0.4 mi', road: 'Harbor Ave' }); await set({ unit_distance: 'metric' }); await reads({ dist: '650 m' });
});
test('units: cruise control counts in its own', async () => {
  // its number is in mph and the driver reads km/h: known after five steady seconds, and from then on for good
  await app({ saved: { unit_speed: 'metric' }, restart: true }); await reads({ speed: '48', unit: 'km/h' }, 9000); await still({ kmh: 72.4, cruise: 45 }); await reads({ cruise: ['72', 'green'] }, 12000);
  await app({ restart: true }); const s = await until('cruise control', (x) => x.cruise !== undefined, 9000); if (s.cruise !== '72') throw new Error('after a new start it says ' + s.cruise);
});
test('settings: true speed or as BMW shows it', async () => { await set({ speed: 'true' }); await reads({ speed: '28' }); await set({ speed: 'bmw' }); await reads({ speed: '30' }); });
test('settings: 24-hour clock', async () => {
  // the right hour, not only two digits: before midnight 11:59 has those as well. The arrival is 12 minutes away
  const hour = (...min) => (t) => min.some((m) => { const h = new Date(Date.now() + m * 60000).getHours(); return new RegExp('^' + (h < 10 ? '0' : '') + h + ':\\d\\d$').test(t); });
  await set({ clock: '24h' }); await reads({ time: hour(0), arrive: hour(11, 13) });
});
test('settings: no map', async () => {
  await set({ map: 'off' }); await reads({ map: false, hosted: false, 'big.title': 'Paper Lanterns', 'foot.title': null, trip: / mi$/, average: '24.8 mpg', hint: null, dist: '400 ft' });
  await set({ map: 'on' }); await reads(DRIVE);
});
test('settings: no turn card', async () => { await set({ turns: 'off' }); await reads({ dist: null, road: null, arrive: null, arrow: null, map: true }); await set({ turns: 'on' }); await reads(DRIVE); });
test('settings: no rev limit in the cold', async () => {
  await still({ oil: 20, water: 24 }); await reads({ 'dial.lim': 7, flake: '<flake>', oil: ['68°F', 'ice'], water: ['75°F', 'ice'] }); await set({ cold: 'off' }); await reads({ 'dial.lim': 13, flake: null, oil: ['68°F', 'ice'] }, 9000); await set({ cold: 'on' }); await reads({ 'dial.lim': 7, flake: '<flake>' }, 9000);
});
test('settings: no room for BMW’s messages', async () => {
  await still({ message: true }); await reads({ holes: HOLE + ' + ' + BOX, 'foot.title': null }); await still({ message: false }); await reads({ holes: HOLE, 'foot.title': 'Paper Lanterns' });
  await set({ messages: 'off' }); await still({ message: true }); await reads(NOTHING, 2500);      // Luma: without room for it, BMW's own gauges come for the message
});
test('settings: only in Sport, only outside Sport', async () => {
  await still({ mode: 'COMFORT' }); await set({ modes: 'sport' }); await reads(NOTHING); await still({ mode: 'SPORT_DYNAMIC' }); await reads(DRIVE); await set({ modes: 'calm' }); await reads(NOTHING); await still({ mode: 'ECOPRO' }); await reads(DRIVE);
  await still({ mode: 'SPORT_DYNAMIC' }); await reads(NOTHING); await set({ modes: 'all' }); await reads(DRIVE);
});

/* ---------- the phone's map ---------- */
const IN_FULL = 'on the cluster, in full size', IN_SMALL = 'on the cluster, but small. For the full size: ';
const small = (why) => Object.assign({}, DRIVE, { window: SMALL, made: '1088,480', 'page.Phone map': (t) => String(t).indexOf(IN_SMALL) === 0 && why.test(t.slice(IN_SMALL.length)) });
test('map: the picture, its window and what we ask for are of one size', async () => {
  const l = require('../apps/luma/cluster-map-layouts.json').layouts; if (l.length !== 1 || FULL.join() !== [l[0].w, l[0].h].join()) throw new Error('phonemap.js and cluster-map-layouts.json differ');
  await reads(Object.assign({}, DRIVE, { 'page.Phone map': IN_FULL }));
});
test('map: small, and what to do about it', async () => {
  const RESTART = /^restart the head unit \(Store > Settings\), then connect the phone again$/;
  for (const [m, why] of [[{ sizes: 'one', plan: 'all' }, RESTART], [{ plan: '' }, RESTART], [{ plan: 'one' }, /^the CarPlay in this car does not offer it$/], [{ sizes: 'off', plan: 'all' }, /^restart the head unit .*\. CarPlay said: the phone refused the built-in layouts: carplay's one area$/], [{ sizes: 'old' }, /^update Maps on cluster in the Store$/], [{ sizes: 'all', takes: null }, /^connect the phone again\./]]) {
    await cr({ map: m }); await reads(small(why), 12000);
  }
  await cr({ map: TOOL }); await reads(DRIVE, 12000);
});
test('map: small at first, in full size later', async () => {
  // a phone that needs seven seconds for our size. Its small picture never fills the large window
  await still({ phone: false, map: false, guided: false, turn: null }); await reads({ map: false }); await cr({ map: { takes: 7000 } }); await still({}); const seen = [], end = Date.now() + 16000; let s;
  do { s = await look(); if (s.map) { const k = s.window + ' with ' + s.made; if (seen.indexOf(k) < 0) seen.push(k); } await wait(50); } while (Date.now() < end && s.window !== WIDE);
  if (seen[0] !== SMALL + ' with 1088,480' || seen[seen.length - 1] !== WIDE + ' with 1632,656' || seen.indexOf(WIDE + ' with 1088,480') >= 0) throw new Error('windows and pictures: ' + seen.join(' | '));
});
test('map: soft on every side, in both sizes', async () => {
  const FRAME = [[160, 103], [210, 78], [260, 54], [310, 36], [460, 16], [700, 6], [960, 2], [1210, 6], [1460, 16], [1610, 36], [1660, 49], [1710, 71], [1760, 94]];      // where the cluster's frame ends, measured in the car
  const hard = (s) => {                                        // from one pixel to the next the map never changes much, and its last pixel is black
    const r = s.window.split(',').map(Number), at = (x, y) => (x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3] ? s.light(x, y) : 0), bad = [];
    for (let y = r[1] ? r[1] - 3.5 : 0.5; y < r[1] + r[3] + 4; y++) for (let x = r[0] - 3.5; x < r[0] + r[2] + 4; x += y % 8 === 4.5 ? 1 : 8) if (Math.max(Math.abs(at(x, y) - at(x + 1, y)), Math.abs(at(x, y) - at(x, y + 1))) > 0.03) bad.push('hard at ' + x + ', ' + y);
    if (!r[1]) FRAME.forEach(([x, y]) => { const k = at(x, y + 0.5); if (k > 0.3) bad.push(Math.round(k * 100) + '% of it at the frame at ' + x + ', ' + y); });
    if (at(960, 330) < 1) bad.push('dark in the middle'); if (bad.length) throw new Error(s.window + ': ' + bad.length + ' x, ' + bad.slice(0, 5).join(' | '));
  };
  hard(await reads(DRIVE)); await cr({ map: { sizes: 'one', plan: 'all' } }); hard(await reads(small(/./), 12000)); await cr({ map: TOOL }); hard(await reads(DRIVE, 12000));
});
test('map: the car stands, and so does the map', async () => {
  await app({ restart: true });                                 // "Waiting for your phone" comes only in the first minute
  const s = await reads(DRIVE, 9000), t = s.quiet; await stays('the map', (x) => x.map && x.window === WIDE, 14000); const q = (await look()).quiet; if (q < 13000) throw new Error('this proves nothing: Maps on cluster has written its files ' + q + ' ms ago (' + t + ')');
  await still({ phone: false, map: false, guided: false, turn: null }); await reads({ map: false, hint: 'Waiting for your phone', 'page.Phone map': 'waiting for your phone' }); await stays('the hint', (x) => x.hint === 'Waiting for your phone', 9000);
});
test('map: Maps on cluster breaks down with “showing” as its last word', async () => {
  await cr({ map: { dead: true } }); await reads({ map: false, 'big.title': 'Paper Lanterns', hint: null, 'page.Phone map': 'Maps on cluster is not running' }, 12000); await stays('no map', (s) => !s.map, 2500);
  await app({ restart: true }); await reads({ theme: true, map: false, 'big.title': 'Paper Lanterns', 'page.Phone map': 'Maps on cluster is not running' }, 16000); await stays('no map after a new start', (s) => !s.map, 5000); await cr({ map: { dead: false } }); await reads(DRIVE, 9000);
});
test('map: how Maps on cluster words the size of its picture', () => {
  const sps = (s) => 'decoder: up (812 frames decoded), output in display order\nsps: udp: High (profile_idc 100) level 4.0, ' + s + ', pic_order_cnt_type 2, bitstream_restriction none\nstream: whole\n', aa = '\naa layouts: no session\n';
  const areas = 'session 3 1920x720 [0 1088x480+0+0 woc/map, 1 1920x720+0+0 woc/panel, 2 1632x656+0+0 luma/wide]; wanted luma/wide (asked for area 2); active ';
  const list = [[sps('1920x720') + 'layouts: ' + areas + 'luma/wide: 1632x656+0+0 made at 1632x656; last notice 1632x656+0+0 at 81234 ms' + aa, '1632,656 sizes '], [sps('1920x720') + 'layouts: ' + areas + 'woc/map: 1088x480+0+0 made at 1088x480; no notice' + aa, '1088,480 sizes '],
    [sps('1088x480') + 'layouts: no session' + aa, '1088,480 one '], [sps('1088x480') + 'layouts: session off (off)' + aa, '1088,480 off off'], [sps('1088x480') + 'layouts: session off (Cinemo refused the areas: carplay\'s one area)' + aa, '1088,480 off Cinemo refused the areas: carplay\'s one area'],
    [sps('1088x480'), '1088,480 old '], ['', '1088,480 old '], [sps('1920x1080') + 'layouts: no session\naa layouts: ' + areas + 'luma/wide: 1632x656+144+0 made at 1632x656; no notice; last switch: 312 ms\n', '1632,656 sizes ']];
  const bad = list.map(([t, w]) => { const p = pictureOf(t), is = p.size.join() + ' ' + p.how + ' ' + p.why; return is === w ? '' : is + ' instead of ' + w; }).filter(Boolean); if (bad.length) throw new Error(bad.join(' | '));
});
test('map: who asks while its files are being read waits for them', async () => {
  const m = new PhoneMap({}), early = await new Promise((ok) => { m.read(1e6); m.read(1e6, () => ok(m.busy)); }); if (early) throw new Error('the answer came before the files were read');
});

/* ---------- the app's own page ---------- */

/* ---------- the engine ---------- */
test('engine: cold, and too many revs for it', async () => {
  await still({ oil: 20, water: 24, rpm: 2400 }); await reads({ 'dial.lim': 7, 'dial.over': 0, 'dial.rpm': (v) => Math.abs(v - 2.4) < 0.02, oil: ['68°F', 'ice'], flake: '<flake>' });
  await still({ oil: 20, water: 24, rpm: 4200 }); await reads({ 'dial.over': 1, oil: ['68°F', 'amber'], flake: null }); await still({ oil: 20, water: 24, rpm: 2400 }); await reads({ 'dial.over': 0, oil: ['68°F', 'ice'], flake: '<flake>' });
  await still({ oil: -12, water: -12 }); await reads({ 'dial.lim': 6, oil: ['10°F', 'ice'] }); await still({ oil: 81 }); await reads({ 'dial.lim': 13, flake: null, oil: ['178°F', 'ink'] }, 12000);
});
test('engine: hot, too hot', async () => { await still({ oil: 124, water: 113 }); await reads({ oil: ['255°F', 'amber'], water: ['235°F', 'amber'] }); await still({ oil: 133, water: 120 }); await reads({ oil: ['271°F', 'red'], water: ['248°F', 'red'] }); });
test('engine: standing still at a light, then off', async () => {
  await still({ kmh: 0, rpm: 0 }); await reads({ speed: '0', 'dial.live': 0.4, ready: 'READY', 'dial.rpm': 0 }); await still({ kmh: 0, rpm: 650 }); await reads({ 'dial.live': 1, ready: null });
  await still({ kmh: 0, rpm: 0, condition: 3 }); await reads(NOTHING); await stays('BMW’s own gauges', (s) => !s.theme, 1500); await still({ kmh: 0, rpm: 650, condition: 10 }); await reads({ theme: true, speed: '0', oil: '214°F' });
});
test('speed: over the limit, and through a hundred', async () => {
  await still({ kmh: 60, limit: 30 }); await reads({ speed: ['39', 'amber'] }); await still({ kmh: 47, limit: 30 }); await reads({ speed: ['31', 'ink'] });
  await still({ kmh: 160, limit: 0, rpm: 3000 }); await reads({ speed: '103', limit: '30' }); await still({ kmh: 0 }); await reads({ speed: '0' });
});
test('cruise control', async () => { await still({ cruise: 45 }); await reads({ cruise: ['45', 'green'], unit: 'mph', range: '312 mi', average: '24.8 mpg' }); await still({ cruise: 45, cruiseOn: false }); await reads({ cruise: ['45', 'dim'] }); await still({ cruise: 0 }); await reads({ cruise: null }); });
test('fuel use, in whatever unit the car counts', async () => {
  const says = (n, unit) => car({ raw: [[I.kombi, 'statusBordcomputerAverage', { consumptionAverage1BC1: n, statusUnitOfMeasurementConsumptionBC: unit }]] }); await car({ set: { missing: { average: true } } });
  for (const [n, unit, us, metric] of [[231, 'VERBRAUCH_IN_MPG_US', '23.1 mpg', '10.2 l/100 km'], [118, 'VERBRAUCH_IN_L_S_100KM', '19.9 mpg', '11.8 l/100 km'], [300, 'VERBRAUCH_IN_MPG_UK', '25.0 mpg', '9.4 l/100 km'], [80, 'VERBRAUCH_IN_KM_S_L', '18.8 mpg', '12.5 l/100 km'], [274, 3, '27.4 mpg', '8.6 l/100 km'], [135, 1, '17.4 mpg', '13.5 l/100 km']]) {
    await says(n, unit); await reads({ average: us }); await set({ unit_fuel: 'metric' }); await reads({ average: metric }); await set({ unit_fuel: 'us' }); await reads({ average: us });
  }
  for (const [n, unit] of [[4093, 'VERBRAUCH_IN_MPG_US'], [0, 'VERBRAUCH_IN_MPG_US'], [231, 'SIGNAL_UNGUELTIG'], [231, undefined]]) { await says(n, unit); await reads({ average: null, range: '312 mi' }); await says(231, 'VERBRAUCH_IN_MPG_US'); await reads({ average: '23.1 mpg' }); }
});
test('left panel: the longest values have room', async () => {
  const room = (s) => { if (s.cut) throw new Error('cut: ' + s.cut); };
  await still({ kmh: 201, cruise: 125, limit: 70, eco: 199.9, rangeKm: 1005 }); room(await reads({ speed: '129', cruise: '125', limit: '70', average: '199.9 mpg', range: '624 mi' }, 9000));
  await set(METRIC); await car({ set: { us: false } }); await still({ kmh: 201, cruise: 200, limit: 130, eco: 18.9, rangeKm: 1005 }); room(await reads({ speed: '208', cruise: '200', limit: '130', average: '12.4 l/100 km', range: '1005' }, 9000));
});
test('mileage: as the car has it, or nothing', async () => {
  const says = (n) => car({ raw: [[I.kombi, 'statusRangeTankStatus', { fluidLevelFuelTank: 59, range: 502, mileageKilometre: n }]] }); await car({ set: { missing: { fuel: true } } });
  for (const [n, us, metric] of [[1, '0 mi', '1 km'], [1609, '999 mi', '1,609 km'], [1610, '1,000 mi', '1,610 km'], [160934, '99,999 mi', '160,934 km'], [160935, '100,000 mi', '160,935 km']]) {
    await says(n); await reads({ mileage: '<road>' + us }); await set({ unit_distance: 'metric' }); await reads({ mileage: '<road>' + metric }); await set({ unit_distance: 'us' });
  }
  for (const n of [0, 16777215, 4294967295, -5, 'x', null, undefined]) { await says(n); await reads({ mileage: null, range: '312 mi', outside: '43°F' }); await says(39137); await reads({ mileage: DRIVE.mileage }); }
});
test('mileage: it stays, whatever the middle shows', async () => {
  const M = { mileage: DRIVE.mileage, outside: DRIVE.outside }; await still({ message: true }); await reads(Object.assign({ 'foot.title': null, holes: (h) => h.indexOf(BOX) >= 0 }, M)); await still({ call: { name: 'Anna Berg', t: 1 } }); await reads(Object.assign({ 'foot.title': 'Anna Berg' }, M), 9000);
  await still({ map: false, phone: false, guided: false, turn: null }); await reads(Object.assign({ trip: / mi$/, 'big.title': 'Paper Lanterns' }, M), 8000);
});
test('mileage: the longest has room', async () => {
  const fit = (s) => { const w = s.wide.mileage; if (s.cut || w > 646 - 16) throw new Error('it ends at ' + w + (s.cut ? ', cut: ' + s.cut : '')); };      // the song begins at 646
  await still({ odoKm: 1430300 }); fit(await reads({ mileage: '<road>888,747 mi' })); await set({ unit_distance: 'metric' }); await still({ odoKm: 888888 }); fit(await reads({ mileage: '<road>888,888 km' }));
});
test('a tank that runs low', async () => { await still({ fuel: 0.12 }); await reads({ range: ['312 mi', 'amber'], average: ['24.8 mpg', 'ink'] }); await still({ fuel: 0.14 }); await reads({ range: ['312 mi', 'ink'] }); });
test('a tank of another size', async () => {
  await still({ fuel: 0.5 }); await reads({ tank: 51, range: ['312 mi', 'ink'] });                    // 42 of 83 liters
  await set({ tank_l: 59 }); await reads({ tank: 71 }); await set({ tank_l: 40 }); await reads({ tank: 100 });      // never longer than the line
  await set({ tank_l: 83 }); await still({ fuel: 0.1 }); await reads({ range: ['312 mi', 'amber'], tank: 10 }); await set({ tank_l: 59 }); await reads({ range: ['312 mi', 'ink'], tank: 14 });      // 8 liters
  await app({ saved: { tank: '60' }, restart: true }); await reads({ range: ['312 mi', 'amber'], tank: 10 }, 9000);      // the setting up to 0.1.1 is not read
});
test('ice on the road', async () => { await still({ out: 2.5 }); await reads({ outside: [/3[67]°F/.test('37°F') ? '37°F' : '36°F', 'ice'] }); await still({ out: -8 }); await reads({ outside: ['18°F', 'ice'] }); await still({ out: 21 }); await reads({ outside: ['70°F', 'ink'] }); });

/* ---------- phone, map, turns ---------- */
test('phone: nothing, connected, map, gone', async () => {
  await still({ phone: false, map: false, guided: false, turn: null }); await app({ restart: true }); await reads({ theme: true, 'big.title': 'Paper Lanterns', hint: 'Waiting for your phone', map: false, trip: / mi$/, dist: null }, 9000);
  await still({ phone: true, map: false, guided: false, turn: null }); await reads({ hint: null, 'big.title': 'Paper Lanterns' }); await still({ phone: true, map: true, guided: false, turn: null }); await reads({ map: true, 'big.title': null, 'foot.title': 'Paper Lanterns', trip: null, dist: null, hint: null }, 4000);
  await still({ phone: false, map: false, guided: false, turn: null }); await reads({ map: false, 'big.title': 'Paper Lanterns', 'foot.title': null, trip: / mi$/ }, 4000);
});
test('phone: connected but no map for 20 seconds', async () => { await still({ phone: false, map: false, guided: false, turn: null }); await wait(500); await still({ phone: true, map: false, guided: false, turn: null }); await wait(17000); await stays('no hint yet', (s) => s.hint === undefined, 1500); await reads({ hint: 'Start a route on your phone', 'big.title': 'Paper Lanterns' }, 4000); await still({}); await reads(DRIVE); });
test('phone: BMW’s own navigation has the map', async () => { await cr({ map: { bmwRoute: true } }); await reads({ map: false, 'big.title': 'Paper Lanterns', hint: null }); await cr({ map: { bmwRoute: false } }); await reads(DRIVE); });
test('phone: Maps on cluster stops and comes back', async () => { await cr({ map: { tool: false } }); await reads({ map: false, 'big.title': 'Paper Lanterns', hint: null }, 8000); await cr({ map: { tool: true } }); await reads(DRIVE); });
test('turns: Waze sends none', async () => { await car({ set: { app: 'waze' } }); await still({ app: 'waze' }); await reads({ dist: null, road: null, map: true, 'foot.title': 'Paper Lanterns' }); await still({}); await reads({ dist: '400 ft' }); });
test('turns: an exit and a long road name', async () => {
  await still({ turn: { type: 'exit', road: 'De Anza Boulevard / Sunnyvale-Saratoga Road', exit: '14B', big: true, d: 640 } }); await reads({ exit: 'EXIT 14B', 'on.plate': true, road: /^De Anz.*…$/, dist: '0.4 mi', arrow: '<slightR>' });
  await still({ turn: { type: 'left', road: '', exit: '', big: false, d: 900 } }); await reads({ exit: null, 'on.plate': null, road: null, dist: '0.6 mi', arrow: '<turnL>' });
});

/* ---------- songs and calls ---------- */
const song = (title, artist, more) => Object.assign({ title, artist, len: 214, art: 0, at: 20, radio: false }, more);
test('songs: a new one opens the card for six seconds', async () => {
  await still({ song: song('Northern Line', 'The Tidewater', { art: 1 }) }); await reads({ 'card.title': 'Northern Line', 'card.sub': 'The Tidewater', 'foot.title': null, 'on.card': true, 'on.card.cover': true });
  const t = Date.now(); await until('the card to close', (s) => !s.on.card && s['foot.title'] === 'Northern Line', 9000); if (Date.now() - t < 4500) throw new Error('the card was open for only ' + (Date.now() - t) + ' ms');
});
test('songs: titles of every kind', async () => {
  const long = 'Symphony No. 9 in D minor, Op. 125 "Choral": IV. Finale. Presto – Allegro assai – Alla marcia – Andante maestoso';
  for (const [title, artist, a, b] of [[long, long, /^Symphony No\. 9.*…$/, /^Symphony No\. 9.*…$/], ['Группа крови', 'Кино', /./, /./], ['Μια πόλη', 'Ελένη', 'Music', /^$|undefined/], ['夜に駆ける', 'YOASOBI', 'YOASOBI', /^$|undefined/], ['🔥🔥🔥', 'Mira Holt', 'Mira Holt', /^$|undefined/],
    ['Für Elise', 'Béla Bartók', 'Für Elise', 'Béla Bartók'], ['Łódź', 'Šarūnas', /dź$/, /ar.nas$/], ['1979', 'The Band', '1979', 'The Band'], ['Only a title', '', 'Only a title', /^$|undefined/], ['A\u0000B\u202e\nC', 'x\ty', /^A.*B.*C$/, /x.*y/], ['a'.repeat(3000), 'b'.repeat(3000), /^a+…$/, /^b+…$/]]) {
    await still({ map: true, song: song(title, artist) }); const s = await until(title.slice(0, 30), (x) => x['card.title'] !== undefined && (a instanceof RegExp ? a.test(x['card.title']) : x['card.title'] === a) && (b instanceof RegExp ? b.test(String(x['card.sub'])) : x['card.sub'] === b), 4000); if (s.cut) throw new Error('cut: ' + s.cut);
  }
  await still({ map: false, phone: false, guided: false, turn: null, song: song(long, long) }); let s = await reads({ 'big.title': /^Symphony No\. 9.*…$/ }); if (s.cut) throw new Error('cut: ' + s.cut);
  await still({ map: false, phone: true, song: song(long, long) }); s = await reads({ 'big.title': /^Symphony.*…$/, dist: '400 ft' }); if (s.cut) throw new Error('cut: ' + s.cut);
});
test('songs: radio, nothing, paused', async () => {
  await still({ song: { title: 'KEXP', artist: '90.3 FM', len: 0, at: 0, art: undefined, radio: true } }); await reads({ 'card.title': 'KEXP' }); await reads({ 'foot.title': 'KEXP', 'foot.sub': '90.3 FM', 'dial.song': -1 }, 9000);
  await still({ song: song('Paper Lanterns', 'Mira Holt'), playing: false }); await reads({ 'dial.pause': 1 }); await reads({ 'foot.title': ['Paper Lanterns', 'soft'] }, 9000); await still({ song: song('Paper Lanterns', 'Mira Holt') }); await reads({ 'dial.pause': 0, 'foot.title': ['Paper Lanterns', 'ink'] }, 9000);
});
const ALONE = { phone: false, map: false, guided: false, turn: null };
const cover = (n) => backdrop(jpeg.decode(fs.readFileSync(path.join(__dirname, 'covers', n + '.jpg')))), isBehind = async (n) => { const s = await until('the cover behind the music to rest', (x) => x.on.back && x.dial.mix % 1 === 0, 4000); await wait(900); const t = await look(); if (!cover(n).equals(await pixels(t.behind))) throw new Error('not cover ' + n + ' behind the music'); return s; };
test('cover behind the music: only without a map', async () => {
  const n = (await look()).backs; await still({ song: song('Northern Line', 'The Tidewater', { art: 1 }) }); await reads({ 'card.title': 'Northern Line', 'on.back': null }); await wait(1500); if ((await look()).backs !== n) throw new Error('made although the map is there');
  await still(Object.assign({ song: song('Northern Line', 'The Tidewater', { art: 1 }) }, ALONE)); await reads({ 'on.back': true, 'big.title': ['Northern Line', 'ink'], 'big.sub': ['The Tidewater', 'soft'], 'big.left': (v) => /^-/.test(v), 'on.big.cover': true }, 4000); await isBehind(1);
  const m = (await look()).backs; await wait(1500); if ((await look()).backs !== m) throw new Error('made again and again');
  await still({ song: song('Northern Line', 'The Tidewater', { art: 1 }) }); await reads({ map: true, 'on.back': null }, 4000);
});
test('cover behind the music: from song to song', async () => {
  await still(Object.assign({ song: song('One', 'A', { art: 1 }) }, ALONE)); await isBehind(1);
  await still(Object.assign({ song: song('Two', 'B', { art: 2 }) }, ALONE)); await stays('a cover behind the music', (s) => s.on.back, 2500); await isBehind(2);
  for (const k of [3, 0, 4, 1, 3]) { await still(Object.assign({ song: song('Song ' + k, 'C', { art: k }) }, ALONE)); await stays('a cover behind the music', (s) => s.on.back, 450); }
  await reads({ 'big.title': 'Song 3' }); await isBehind(3);
  const n = (await look()).backs; await still(Object.assign({ song: song('Same album', 'C', { art: 3 }) }, ALONE)); await reads({ 'big.title': 'Same album' }); await isBehind(3); if ((await look()).backs > n + 1) throw new Error('made more than once for one song');
});
test('songs: the newest cover, in a folder full of old ones', async () => {
  const dir = path.join((await call('GET', '/state')).tmp, 'covers'), old = Array.from({ length: 150 }, (_, i) => path.join(dir, 'cover_A_' + i + '.jpg')), t = Date.now() / 1000 - 3600;
  try {
    old.forEach((f) => { fs.copyFileSync(path.join(__dirname, 'covers', '0.jpg'), f); fs.utimesSync(f, t, t); });
    for (const k of [2, 1]) { await still(Object.assign({ song: song('Song ' + k, 'A', { art: k }) }, ALONE)); await reads({ 'big.title': 'Song ' + k }); await isBehind(k); }
  } finally { old.forEach((f) => fs.unlinkSync(f)); }
});
/* Which song a cover goes to. A line is what happens, [ms, a station or song] or [ms, 'phone' | 'tuner', cover], and then every title and cover the
 * driver sees. All lines run at the same time, on the real clock. */
const at = (t, album) => ({ uiType: 'TWO_LINES', firstLineText: t, firstLineType: 'TITLE', secondLineText: album || '', secondLineType: 'ALBUM' }), tuned = (t) => ({ uiType: 'THREE_ROWS_TEXT', firstLineText: t, secondLineText: 'FM' });
const WHOSE = [
  ['a station without one, the next one\'s 400 ms before its name', [[0, tuned('KEXP')], [1200, 'tuner', 4], [1600, tuned('Harbor')]], 'KEXP -, Harbor 4'],
  ['a station without one, the next one\'s 150 ms before its name', [[0, tuned('KEXP')], [2050, 'tuner', 4], [2200, tuned('Harbor')]], 'KEXP -, Harbor 4'],
  ['a song without one, the next one\'s 400 ms before its name', [[0, at('A')], [3000, 'phone', 1], [3400, at('B')]], 'A -, B 1'],
  ['the phone connects while a station plays', [[0, tuned('KEXP')], [3000, 'phone', 1], [6000, at('B')]], 'KEXP -, B 1'],
  ['a song, a station without one, the song again', [[0, at('A')], [200, 'phone', 1], [2000, tuned('KEXP')], [4500, at('A')]], 'A 1, KEXP -, A 1'],
  ['a quick skip, the first one\'s just before it', [[0, at('A')], [900, 'phone', 1], [960, at('B')], [1500, 'phone', 2]], 'B 2'],
  ['a quick skip, the first one\'s already up', [[0, at('A')], [500, 'phone', 1], [900, at('B')], [1500, 'phone', 2]], 'A 1, B 2'],
  ['a song without one after a song with one', [[0, at('A')], [300, 'phone', 1], [2500, at('B')]], 'A 1, B -'],
  ['a song without one after a late one', [[0, at('A')], [2500, 'phone', 1], [5000, at('B')]], 'A -, A 1, B -'],
  ['always before the name', [[0, 'phone', 1], [300, at('A')], [3000, 'phone', 2], [3300, at('B')], [6000, 'phone', 3], [6300, at('C')]], 'A 1, B 2, C 3'],
  ['one album, one file', [[0, at('A', 'X')], [300, 'phone', 1], [2500, at('B', 'X')]], 'A 1, B 1'],
  ['one album, the file written again', [[0, at('A', 'X')], [300, 'phone', 1], [2500, at('B', 'X')], [3100, 'phone', 1]], 'A 1, B 1'],
  ['written again, then a station without one', [[0, at('A')], [300, 'phone', 1], [4000, 'phone', 1], [6000, tuned('KEXP')]], 'A 1, KEXP -'],
  ['as in most cars, 240 ms after the name', [[0, at('A')], [240, 'phone', 1], [2500, at('B')], [2740, 'phone', 2]], 'A 1, B 2']
];
test('covers: every one goes to its own song', async () => {
  const files = [0, 1, 2, 3, 4].map((n) => fs.readFileSync(path.join(__dirname, 'covers', n + '.jpg'))), print = (p) => p.width + '|' + Buffer.from(p.data).slice(4000, 4400).toString('hex'), prints = files.map((b) => print(jpeg.decode(b)));
  const tmp = (await call('GET', '/state')).tmp;
  const bad = (await Promise.all(WHOSE.map(async (c, i) => {
    const dir = path.join(tmp, 'whose' + i), seen = []; let say = null, n = 0; fs.mkdirSync(dir);
    const m = new Media({ dir, log: { info() {}, warn() {} }, signals: { watch: (iface, inst, h) => { if (iface === I.hmi) say = h.playerMetadata; return { available: true, shutdown() {} }; } }, onCover: (p, s) => seen.push(s.title + ' ' + (p ? prints.indexOf(print(p)) : '-')) });
    m.start(); await wait(20);
    c[1].forEach((e) => setTimeout(() => { if (typeof e[1] === 'string') fs.writeFileSync(path.join(dir, 'cover_' + (e[1] === 'phone' ? 'MGU_MediaEngineWifi_' : 'TUNER_') + (++n) + '.jpg'), files[e[2]]); else say(e[1]); }, e[0]));
    for (const end = Date.now() + c[1][c[1].length - 1][0] + 3400; Date.now() < end;) { m.tick(); await wait(100); }
    m.stop(); return seen.join(', ') === c[2] ? '' : c[0] + ': ' + seen.join(', ') + ' instead of ' + c[2];
  }))).filter((s) => s);
  if (bad.length) throw new Error(bad.join('\n      '));
});
test('cover behind the music: the next station\'s, there before its name', async () => {
  const dir = path.join((await call('GET', '/state')).tmp, 'covers'), on = (title, artist) => still(Object.assign({ song: { title, artist, len: 0, at: 0, art: undefined, radio: true } }, ALONE));
  fs.readdirSync(dir).forEach((f) => fs.utimesSync(path.join(dir, f), Date.now() / 1000 - 3600, Date.now() / 1000 - 3600));      // nothing new for KEXP
  await on('KEXP', '90.3 FM'); await reads({ 'big.title': 'KEXP', 'on.back': null }, 6000);
  fs.writeFileSync(path.join(dir, 'cover_TUNER_early.jpg'), fs.readFileSync(path.join(__dirname, 'covers', '4.jpg'))); await wait(400);
  await on('Harbor Radio', '98.1 FM'); await reads({ 'big.title': 'Harbor Radio', 'on.back': true }, 4000); await stays('the cover of Harbor Radio', (s) => s.on.back, 3000); await isBehind(4);
});
test('cover behind the music: none, a call, radio, paused', async () => {
  await still(Object.assign({}, ALONE)); await reads({ 'on.back': true }, 4000); await still(Object.assign({ call: { name: 'Anna Berg', t: -1 } }, ALONE)); await reads({ 'big.title': 'Anna Berg', 'big.sub': ['Incoming call', 'dim'], 'on.back': null }, 4000); await still(Object.assign({ call: null }, ALONE)); await reads({ 'on.back': true, 'big.sub': ['Mira Holt', 'soft'] }, 4000);
  await still(Object.assign({ playing: false }, ALONE)); await reads({ 'on.back': true, 'dial.pause': 1 }); await still(Object.assign({ playing: true }, ALONE)); await reads({ 'on.back': true, 'dial.pause': 0 });
  await still(Object.assign({ song: { title: 'KEXP', artist: '90.3 FM', len: 0, at: 0, art: undefined, radio: true } }, ALONE)); await reads({ 'big.title': 'KEXP', 'big.sub': ['90.3 FM', 'dim'], 'on.back': null, 'on.big.cover': true }, 6000);
  await still(Object.assign({ song: { title: 'Harbor Radio', artist: '98.1 FM', len: 0, at: 0, art: 4, radio: true } }, ALONE)); await reads({ 'big.title': 'Harbor Radio', 'big.sub': ['98.1 FM', 'soft'] }, 6000); await isBehind(4);
  await cr({ cut: true }); await until('nothing', (s) => !s.theme, 3000).catch(() => {}); await reads({ 'on.back': true, 'big.title': 'Harbor Radio' }, 12000); await isBehind(4);
}, { lines: /lost the cluster|cluster-render/ });
test('cover behind the music: the picture itself', () => {
  const make = (w, h, f) => { const data = Buffer.alloc(w * h * 4, 255); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) f(x, y).forEach((v, c) => { data[(y * w + x) * 4 + c] = v; }); return { data, width: w, height: h }; };
  const look = (p) => { const o = backdrop(p), y = []; if (o.length !== BW * BH * 4) throw new Error('its size is ' + o.length); for (let i = 0; i < BW * BH; i++) { y.push((o[i * 4] * 0.2126 + o[i * 4 + 1] * 0.7152 + o[i * 4 + 2] * 0.0722) / 255); if (o[i * 4 + 3] !== 255) throw new Error('not solid'); } return { o, min: Math.min(...y), max: Math.max(...y), mean: y.reduce((a, b) => a + b) / y.length }; };
  const near = (what, v, a, b) => { if (!(v >= a && v <= b)) throw new Error(what + ' is ' + v + ', not ' + a + ' to ' + b); };
  const white = look(make(337, 337, () => [255, 255, 255])); near('white', white.mean, 0.2, 0.36); near('white, even', white.max - white.min, 0, 0.01);
  const black = look(make(337, 337, () => [0, 0, 0])); near('black', black.max, 0, 0.01);
  const bars = look(make(600, 337, (x) => (x < 131 || x > 468 ? [0, 0, 0] : [200, 200, 200]))); near('no black bars', bars.max - bars.min, 0, 0.03);
  near('a bright spot in the dark', look(make(300, 300, (x, y) => (Math.hypot(x - 150, y - 150) < 40 ? [255, 255, 255] : [8, 8, 8]))).max, 0.3, 0.55);
  near('half white, half black', look(make(300, 300, (x) => (x < 150 ? [255, 255, 255] : [0, 0, 0]))).max, 0.3, 0.55);
  const red = look(make(64, 64, () => [180, 30, 30])).o; if (!(red[0] > 2 * red[1])) throw new Error('red has lost its color'); [[1, 1], [3, 900], [2000, 40], [50, 50]].forEach((s) => look(make(s[0], s[1], (x) => [x % 256, 90, 40])));
});
test('calls: rings, talks, hangs up', async () => {
  await still({ call: { name: 'Anna Berg', t: -1 } }); await reads({ 'on.card': true, 'card.title': 'Anna Berg', 'card.sub': 'Incoming call', 'on.card.phone': true, 'on.card.cover': null });
  await still({ call: { name: 'Anna Berg', t: 1 } }); await reads({ 'on.card': null, 'foot.title': 'Anna Berg', 'foot.sub': /^0:\d\d$/, 'on.foot.phone': true, 'on.foot.cover': null }, 9000);
  await still({ call: null }); await reads({ 'foot.title': 'Paper Lanterns', 'on.foot.phone': null, 'on.foot.cover': true });
  await still({ call: { name: '', t: -1 }, map: false, phone: false, guided: false, turn: null }); await reads({ 'big.title': 'Phone call', 'big.sub': 'Incoming call', 'on.big.phone': true, 'on.big.cover': null }, 4000); await still({}); await reads(DRIVE);
});

/* ---------- the car is switched off ---------- */
const says = (condition) => car({ raw: [[I.cond, 'VehicleCondition', { statusConditionVehicle: condition }]] });
const PARKED = { theme: true, speed: '0', ready: ['OFF', 'soft'], 'dial.live': 0.4, 'dial.rpm': 0, range: '312 mi', oil: '214°F', water: '203°F', outside: '43°F', mileage: '<road>24,318 mi', average: '24.8 mpg', hint: null };
test('off: the theme stays until the driver has left', async () => {
  await still({ kmh: 0, rpm: 0 }); await reads({ ready: ['READY', 'green'] }); await still({ kmh: 0, rpm: 0, condition: 12 }); await reads(Object.assign({ map: true }, PARKED)); await still({ kmh: 0, rpm: 0, condition: 5 });
  await stays('the theme, with OFF', (s) => !fits(s, PARKED).length, 4000); await still({ kmh: 0, rpm: 0, condition: 3 }); await reads(NOTHING, 5000); await stays('BMW’s own gauges', (s) => !s.theme, 1500);
  await still({ kmh: 0, rpm: 650, condition: 8 }); await reads({ theme: true, ready: null }); await still({}); await reads(DRIVE);
});
test('off: music goes on, and the engine starts again', async () => {
  const M = { kmh: 0, rpm: 0, map: false, phone: false, guided: false, turn: null }; await still(M); await reads({ 'big.title': 'Paper Lanterns', 'on.back': true, ready: 'READY' }, 8000);
  await still(Object.assign({ condition: 5 }, M)); await reads(Object.assign({ 'big.title': 'Paper Lanterns', 'on.back': true }, PARKED), 16500);      // the goodbye and the drive in numbers come first
  await still(Object.assign({}, M, { rpm: 650 })); await reads({ ready: null, 'dial.live': 1, 'big.title': 'Paper Lanterns' });
});
test('off: its units fall asleep one after the other', async () => {
  const asleep = [[I.v2, 'statusCarSpeed2', { speedVehicleCentreOfGravity: 65535 }], [I.cds, 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 65535 }], [I.cds, 'statusEngineTemperature', { temperatureEngineDrive: 255, temperatureEngineOilDrive: 255 }], [I.env, 'ExteriorTemperature', { temperatureExterior: 255 }],
    [I.kombi, 'statusRangeTankStatus', { fluidLevelFuelTank: 255, range: 4095, mileageKilometre: 16777215 }], [I.kombi, 'statusBordcomputerAverage', { consumptionAverage1BC1: 4095 }]];
  await still({ kmh: 0, rpm: 0 }); await reads({ ready: 'READY' }); await car({ raw: asleep }); await wait(1200); await says('FAHRBEREITSCHAFT_BEENDEN'); await reads(PARKED, 6000); await says('WOHNEN'); await stays('every number', (s) => !fits(s, PARKED).length, 4000);      // the word that it is off comes last
  await says(15); await stays('the theme, without a word from the car', (s) => !fits(s, PARKED).length, 1500); await says('PARKEN_BN_IO'); await reads(NOTHING, 5000); await says(15); await stays('BMW’s own gauges', (s) => !s.theme, 2000);
  await still({}); await reads(DRIVE);
  const L = [I.v2, I.cds, I.env, I.kombi, I.cond]; await still({ kmh: 0, rpm: 0, condition: 5 }); await reads(PARKED); for (const i of L) await app({ down: i, on: true }); await stays('every number, all services gone', (s) => !fits(s, PARKED).length, 4000);
  for (const i of L) await app({ down: i, on: false }); await still({}); await reads(DRIVE, 9000);
});
test('off: the speed is gone and the car is not off', async () => { await still({ kmh: 0, rpm: 650 }); await reads({ speed: '0' }); await car({ raw: [[I.v2, 'statusCarSpeed2', { speedVehicleCentreOfGravity: 65535 }]] }); await reads(NOTHING, 4000); await still({}); await reads(DRIVE); });
test('off: the cluster goes dark', async () => {
  await still({ kmh: 0, rpm: 0, condition: 5 }); await reads(PARKED); await cr({ screen: false }); await reads(NOTHING, 1500); await cr({ screen: true }); await stays('BMW’s own gauges', (s) => !s.theme, 2000); await still({}); await reads(DRIVE);
  await cr({ screen: false }); await stays('the theme, on the road', (s) => s.theme, 1500); await cr({ screen: true });
});
test('off: once gone it does not come back by itself', async () => {
  await still({ kmh: 0, rpm: 0, condition: 5 }); await reads(PARKED); await cr({ cut: true }); await until('nothing', (s) => !s.theme, 3000); await wait(3000); await stays('BMW’s own gauges', (s) => !s.theme, 2500);
  await still({}); await reads(DRIVE, 9000);
}, { lines: /lost the cluster renderer/ });
test('off: it rolls, or drives without a word that it is on', async () => {
  await still({ kmh: 0, rpm: 0, condition: 5 }); await reads(PARKED); await still({ kmh: 12, rpm: 0, condition: 5 }); await reads(NOTHING, 1500); await says(15); await reads({ theme: true, speed: '9', ready: null }, 3000); await still({}); await reads(DRIVE);
});
test('off: a car that never says that it was left', async () => {
  const f = new Feed({ log: { info() {} }, signals: {}, cruise: {} }), on = (what, is) => { if (f.resting() !== is) throw new Error(what + ': ' + (is ? 'should stay' : 'should have left')); };
  f.put('kmh', 0); f.state(10); on('on', false); f.state(12); on('just off', true); f.state(5); f.off.at -= 1700000; f.off.wall -= 1700000; on('28 minutes', true); f.state(null); on('no word', true);
  f.off.at -= 200000; on('half an hour', false); f.off.at += 200000; f.off.wall -= 40000000; on('the head unit slept', false); if (!f.isOff()) throw new Error('it is still off'); f.state(8); if (f.isOff() || f.off) throw new Error('it is on');
});

/* ---------- tires, doors, volume, lanes, the next limit, minutes until warm, the drive in three numbers ---------- */
const LOW = [2.42, 2.14, 2.7, 2.72], ALONE_ = { map: false, phone: false, guided: false, turn: null }, STANDS = { kmh: 0, rpm: 700, gear: 'P' }, GOOD = { 'on.note': null, 'on.notice': null, sign: null, low: null, gap: null, calm: null };
const quiet = (f) => new Feed(Object.assign({ log: { info() {} }, signals: {}, cruise: { known: () => null, learned() {} } }, f)), is = (what, got, should) => { if (JSON.stringify(got) !== JSON.stringify(should)) throw new Error(what + ': ' + JSON.stringify(got) + ', should be ' + JSON.stringify(should)); };
test('tires: one is low', async () => {
  await still({ tires: LOW }); await stays('no word before it is sure', (s) => !fits(s, GOOD).length, 2500);
  await reads({ 'on.notice': true, low: ['31', 'amber'], gap: ['4 psi low', 'amber'], calm: ['35 39 40 Should be 35', 'soft'], 'foot.title': null, 'on.note': null, arrow: '<turnR>' });      // the small sign waits while the card says it
  await reads({ 'on.notice': null, low: null, calm: null, sign: ['31 psi', 'amber'], 'foot.title': ['Paper Lanterns', 'ink'] }, 9000); await stays('the small sign', (s) => s.sign === '31 psi' && !s.on.notice, 2000);
  await still({ tires: [2.42, 1.8, 2.7, 2.72] }); await reads({ 'on.notice': true, low: ['26', 'red'], gap: ['9 psi low', 'red'] }, 4000); await reads({ 'on.notice': null, sign: ['26 psi', 'red'] }, 9000);
  await still({}); await reads(Object.assign({}, DRIVE, GOOD), 9000);
});
test('tires: in bar, and over the music', async () => {
  await set(METRIC); await still(Object.assign({ tires: [2.4, 2.4, 2.7, 2.3] }, ALONE_)); await reads({ low: ['2.3', 'amber'], gap: '0.4 bar low', calm: '2.4 2.4 2.7 Should be 2.7' }, 9000); await reads({ 'on.notice': null, 'big.title': 'Paper Lanterns', sign: '2.3 bar' }, 9000);
});
test('tires: a little is missing, or nobody says', async () => {
  await still({ tires: [2.25, 2.4, 2.7, 2.7] }); await stays('no word about it', (s) => !fits(s, GOOD).length, 5500); await still({ tires: [null, null, null, null] }); await stays('no word', (s) => !fits(s, GOOD).length, 5500);
  await still({ tires: [2.4, 2.14, null, 2.7] }); await reads({ low: '31', calm: '35 39 Should be 35' }, 6000);
});
test('doors: open while it stands, and while it drives', async () => {
  await still(Object.assign({ open: ['FL'] }, STANDS)); await reads({ 'on.note': true, sign: null, 'on.notice': null }); await stays('no card at a standstill', (s) => !s.on.notice && s.on.note, 2000); await still(STANDS); await reads(GOOD);
  await still({ open: ['trunk'], gear: 'D3' }); await reads({ 'on.notice': true, calm: ['Tailgate open', 'ink'], low: null, 'on.note': null }); await reads({ 'on.notice': null, 'on.note': true, 'foot.title': 'Paper Lanterns' }, 8000);
  await still({ open: ['trunk', 'RL'] }); await reads({ calm: 'Door open' }); await still({}); await reads(GOOD, 2000); await still({ open: ['hood'] }); await reads({ calm: 'Hood open' }); await still({}); await reads(DRIVE);
});
test('doors: a low tire and an open door', async () => {
  await still(Object.assign({ open: ['RR'], tires: LOW }, STANDS)); await reads({ 'on.notice': true, low: '31', 'on.note': null }); await still({ open: ['RR'], tires: LOW }); await reads({ calm: 'Door open', low: null }, 9000); await still({});
});
test('volume: while somebody turns it', async () => {
  await still({ volume: 20 }); await app({ restart: true }); await reads(DRIVE, 9000); await stays('how loud it is at the start is no news', (s) => s['foot.sub'] === 'Mira Holt', 1500); await car({ go: { volume: 21 } }); await reads({ 'foot.title': ['Paper Lanterns', 'ink'], 'foot.sub': ['<speaker1>21', 'ink'] }, 900);
  await car({ go: { volume: 62 } }); await reads({ 'foot.sub': '<speaker2>62' }, 900); await reads({ 'foot.sub': ['Mira Holt', 'dim'] }, 3800); await car({ go: { volume: 0 } }); await reads({ 'foot.sub': '<speaker0>0' }, 900);
  await still(Object.assign({ volume: 30 }, ALONE_)); await reads({ 'big.title': 'Paper Lanterns', 'big.left': /^[-−]/ }, 9000); await car({ go: { volume: 31 } }); await reads({ 'big.volume': ['<speaker1>31', 'ink'], 'big.sub': 'Mira Holt', 'big.at': null }, 900); await reads({ 'big.volume': null, 'big.left': /^[-−]/ }, 4000);
});
const lane = (w, take) => ({ ways: w.split('+'), take: take || '' }), turn = (o) => ({ turn: Object.assign({ type: 'right', road: 'Harbor Ave', exit: '', big: false, d: 200 }, o) });
test('lanes: which one, and what comes right after', async () => {
  await still(turn({ lanes: [lane('left'), lane('straight'), lane('straight+right', 'right'), lane('right', 'right')], then: { type: 'left', gap: 90 } })); await reads({ 'on.lanes': true, lanes: 'turnL | straight | straight TURNR | TURNR', then: 'turnL' });
  await still(turn({ lanes: [lane('left'), lane('right', 'right')] })); await reads({ lanes: 'turnL | TURNR', then: null }); await still(turn({ then: { type: 'right', gap: 90 } })); await reads({ lanes: null, then: 'turnR', 'on.lanes': true });
  await still(turn({ lanes: [lane('straight'), lane('right', 'right')], d: 1200 })); await reads({ 'on.lanes': null, lanes: null, arrow: '<turnR>' }); await still(turn({ type: 'exit', exit: '14B', big: true, lanes: [lane('straight'), lane('slightRight', 'slightRight')], d: 1200 })); await reads({ lanes: 'straight | SLIGHTR' });
  await still({}); await reads(Object.assign({ 'on.lanes': null, lanes: null, then: null }, DRIVE));
});
test('lanes: eight of them have room', async () => {
  const L = ['left', 'left', 'straight', 'straight', 'straight'].map((w) => lane(w)).concat([lane('straight+right', 'right'), lane('right', 'right'), lane('right', 'right')]);
  await still(turn({ lanes: L })); let s = await reads({ lanes: /^turnL \| turnL \| .*TURNR$/ }); if (s.cut) throw new Error('cut: ' + s.cut); await still(turn({ lanes: L, then: { type: 'left', gap: 90 } })); s = await reads({ then: 'turnL', lanes: /TURNR/ }); if (s.cut) throw new Error('cut: ' + s.cut);
});
test('next limit: once two signs have shown its unit', async () => {
  await app({ restart: true }); await reads(DRIVE, 9000); await still({ limit: 30, next: 45 }); await stays('nobody knows the unit yet', (s) => s.next === undefined, 2500); await still({ limit: 45 }); await reads({ limit: '45' }); await wait(3600); await still({ limit: 30 }); await wait(3600);
  await still({ limit: 30, next: 45 }); await reads({ limit: '30', next: '45' }, 4000); await car({ go: { limit: 45 } }); await reads({ limit: '45', next: null }, 3000); await still({ limit: 30, next: 25 }); await reads({ next: '25' }, 4000); await stays('the sign ahead', (s) => s.next === '25', 3000); await still({ limit: 25, next: 0 }); await reads({ limit: '25', next: null }, 3000);
});
test('next limit: a class that comes before its sign misleads nobody', () => {
  const f = quiet(), at = (us, sign, cls, t) => { f.car.limit = { value: sign, us }; f.class_.n = cls; f.classes(t); };
  at(true, 35, 55, 0); at(true, 55, 55, 900); is('in a hurry', f.classUs, null); at(true, 55, 55, 4000); is('one sign', f.classUs, null); at(true, 40, 40, 5000); at(true, 40, 40, 9000); is('two signs', f.classUs, true); is('45 ahead', f.ahead(45), { value: 45, us: true });
  at(true, 35, 55, 10000); at(true, 35, 55, 14000); is('they disagree', f.classUs, null); is('no number then', f.ahead(45), null);
  const g = quiet(); [[50, 50, 0], [50, 50, 4000], [80, 80, 5000], [80, 80, 9000]].forEach((x) => { g.car.limit = { value: x[0], us: false }; g.class_.n = x[1]; g.classes(x[2]); }); is('kilometers', g.classUs, false); is('100 ahead', g.ahead(100), { value: 100, us: false });
});
test('minutes until warm: they count down, and only when somebody can say', () => {
  // an engine that nears 103 degrees, told in whole degrees, as the car does
  const run = (tau, from) => { const m = { o: { feed: { car: { oil: null } } }, warm: { from: null, tau: null, min: null, at: 0 } }, said = []; for (let t = 0; t < 1500000; t += 1000) { const oil = HOT - (HOT - from) * Math.exp(-t / tau); if (oil >= 80) return { said, end: t }; m.o.feed.car.oil = Math.floor(oil); const v = Model.prototype.minutes.call(m, t); if (!said.length || said[said.length - 1].v !== v) said.push({ t, v }); } return { said, end: 1500000 }; }, HOT = 103;
  [[500000, 5], [300000, 20], [700000, -10]].forEach((x) => { const r = run(x[0], x[1]), n = r.said.filter((p) => p.v !== null); is('silent for two minutes', r.said[0].v === null && n[0].t >= 120000, true);
    n.forEach((p, i) => { const left = (r.end - p.t) / 60000; if (Math.abs(p.v - left) > Math.max(1, left * 0.2)) throw new Error(p.v + ' min said, ' + left.toFixed(1) + ' left'); if (i && p.v > n[i - 1].v) throw new Error('it went up to ' + p.v); }); is('the last', n[n.length - 1].v, 1); });
});
test('fuel of one drive: only when it can be told', () => {
  const drive = (from, to, km) => { const f = quiet(); f.car.average = to[1]; f.car.way = to[0]; f.rough = 0.5 / (to[1] * 10); f.trip = { km, ms: 0, idle: 0, from: { way: from[0], liters: from[0] * from[1] / 100, km: 0 } }; return f.used(); };
  is('reset for this drive', drive([0, 9.5], [12, 9.1], 12), { l: 9.1, sure: true }); is('long after a reset', drive([4000, 9.5], [4012, 9.5], 12), null); is('under a kilometer', drive([0, 9.5], [0, 9.1], 0.6), null); is('reset on the way', drive([400, 9.5], [3, 8], 12), null);
  const u = drive([60, 10], [180, 9], 120); if (!u || Math.abs(u.l - 8.5) > 0.01) throw new Error('two readings: ' + JSON.stringify(u));
});
const OVER = { kmh: 0, rpm: 0, gear: 'P', condition: 5 }, over = async () => { await car({ go: { kmh: 0, rpm: 700, gear: 'P' } }); await wait(400); await car({ go: OVER }); };      // it stops first, then the button
test('summary: how far and how long, for ten seconds', async () => {
  await app({ restart: true }); await reads(DRIVE, 9000); await still({ kmh: 240 }); await wait(6500); await over(); const s = await reads({ sum: /^0\.\d mi, 1 min$/, 'on.sum': true, dist: null, 'on.notice': null, ready: 'OFF' }, 3000); if (s.cut) throw new Error('cut: ' + s.cut);
  await stays('the numbers', (x) => x.sum !== undefined, 7500); await reads({ sum: null, 'on.sum': null, dist: '400 ft', theme: true }, 4500); await still({ kmh: 0, rpm: 700, gear: 'P' }); await wait(700); await over(); await stays('nothing new to say', (x) => x.sum === undefined, 2500); await still({}); await reads(DRIVE);
});
test('summary: with the fuel, over the music, in kilometers', async () => {
  await still({ wayKm: 0, kmh: 0, gear: 'P' }); await app({ restart: true }); await reads({ theme: true, speed: '0' }, 9000); await still(Object.assign({ wayKm: 0, kmh: 245 }, ALONE_)); await wait(16500); await car({ go: { wayKm: 1 } }); await wait(1200); await over();
  let s = await reads({ sum: /^0\.[678] mi, 1 min, 24\.8 mpg$/, 'big.title': null, trip: null }, 7000); if (s.cut) throw new Error('cut: ' + s.cut); await set(METRIC); s = await reads({ sum: /^1\.\d km, 1 min, 9\.5 l\/100 km$/ }, 2500); if (s.cut) throw new Error('cut: ' + s.cut); await reads({ sum: null, 'big.title': 'Paper Lanterns' }, 12000);
}, {});
test('summary: getting out ends it', async () => {
  await still({ kmh: 240 }); await wait(6000); await over(); await reads({ sum: / mi, / }, 7000); await car({ go: { condition: 3 } }); await reads({ sum: null }, 1500); await reads(NOTHING, 6000); await still({}); await reads(DRIVE, 9000);
});

/* ---------- somebody gets in ---------- */
const AWAY = { kmh: 0, rpm: 0, condition: 3 }, SEATED = { kmh: 0, rpm: 0, condition: 5 }, leave = async () => { await still(AWAY); await reads(NOTHING, 5000); await wait(600); };
test('in: the theme comes, and stays when the car is started', async () => {
  await leave(); await still(SEATED); await stays('BMW’s own gauges, for a moment', (s) => !s.theme, 1500); await reads(Object.assign({ map: true }, PARKED), 9000); await stays('the theme, with OFF', (s) => !fits(s, PARKED).length, 3000); await still(Object.assign({}, SEATED, { oil: 14, water: 14 })); await reads({ ready: ['OFF', 'soft'], oil: ['57°F', 'ice'], 'dial.lim': 6, flake: null }, 6000);          // a cold engine: the frosted part, but no snowflake beside OFF
  await still({ kmh: 0, rpm: 0, condition: 7 }); await stays('the theme, ignition on', (s) => s.theme && s.speed === '0', 1500); await still({ kmh: 0, rpm: 650, condition: 8 }); await stays('the theme, starting', (s) => s.theme && s.speed === '0', 1500);
  await still({ kmh: 0, rpm: 650 }); await reads({ theme: true, ready: null, 'dial.live': 1 }); await still({}); await reads(DRIVE);
});
test('in: and out again, at once and later', async () => {
  await leave(); await still(SEATED); await wait(900); await still(AWAY); await stays('BMW’s own gauges', (s) => !s.theme, 3000);
  await still(SEATED); await reads(PARKED, 9000); await still(AWAY); await reads(NOTHING, 1500); await stays('BMW’s own gauges', (s) => !s.theme, 2500); await still(SEATED); await reads(PARKED, 9000); await still({}); await reads(DRIVE);
});
test('in: the car’s units still sleep', async () => {
  const asleep = { speed: true, rpm: true, temps: true, out: true, fuel: true, average: true, gear: true }, EMPTY = { theme: true, speed: '0', ready: ['OFF', 'soft'], oil: null, water: null, range: null, outside: null, mileage: null, average: null };
  await still(AWAY); await car({ set: { missing: asleep } }); await app({ restart: true }); await wait(2500); await stays('BMW’s own gauges, nobody in it', (s) => !s.theme, 1500);
  await still(SEATED); await reads(EMPTY, 9000); await stays('the theme, with what there is', (s) => !fits(s, EMPTY).length, 3500);
  await still({ kmh: 0, rpm: 650, condition: 8 }); await stays('the theme, its speed not there yet', (s) => s.theme && s.speed === '0', 1700); await car({ set: { missing: {} } }); await stays('the theme, now with a speed', (s) => s.theme, 2500); await still({}); await reads(DRIVE);
  await still(AWAY); await car({ set: { missing: asleep } }); await app({ restart: true }); await wait(2500); await still(SEATED); await reads(EMPTY, 9000); await still({ kmh: 0, rpm: 650, condition: 10 }); await reads(NOTHING, 5000);      // a car that never gives a speed
  await car({ set: { missing: {} } }); await still({}); await reads(DRIVE, 6000);
});
test('in: the car does not say that it stands', async () => {      // it says its speed when that changes. A parked one may stay silent until it rolls
  await car({ set: { shy: { speed: true } } }); await still({ kmh: 0, rpm: 650, gear: 'P' }); await app({ restart: true, noScreens: true }); await reads({ theme: true, speed: '0' }, 6000); await stays('the theme, while it stands', (s) => s.theme && s.speed === '0', 4000);
  await leave(); await still(SEATED); await reads(PARKED, 9000); await still({ kmh: 0, rpm: 650, gear: 'P' }); await stays('the theme, with the engine on', (s) => s.theme && s.speed === '0', 6000);
  await car({ go: { kmh: 45, rpm: 1650, gear: 'D3' } }); await reads({ theme: true, speed: '30' }); await car({ set: { shy: {} } }); await still({}); await app({ restart: true, noScreens: false }); await reads(DRIVE, 9000);
});
test('in: it asks for a speed only while it has none', async () => {
  let n = 0; const f = new Feed({ log: { info() {} }, signals: {}, cruise: {} }), asks = async (o) => { n = 0; f.sought.at = -1e9; f.gone = {}; Object.assign(f.car, o); f.tick(); await wait(10); return n; }; f.heard = () => {}; f.subs = [{ key: 'speed', clear() {}, res: { available: true, proxy: { getValue: () => { n++; return Promise.resolve({}); } } } }];
  f.at.kmh = 0; for (const [o, want, what] of [[{ kmh: 100, condition: 10 }, 0, 'silent on the road: an old answer must not bring it back'], [{ kmh: 0, condition: 10 }, 0, 'it stands'], [{ kmh: null, condition: 10 }, 1, 'on, and no speed'], [{ kmh: null, condition: null }, 1, 'no word about the car'], [{ kmh: null, condition: 5 }, 0, 'switched off'], [{ kmh: null, condition: 3 }, 0, 'nobody in it']]) { const got = await asks(o); if (got !== want) throw new Error(what + ': asked ' + got + ' times'); }
});
test('in: what a start waited for', async () => {
  const run = (o, steps) => { const said = [], s = new Start(Object.assign({ log: { info: (l) => said.push(l) } }, o)); let t = 0; steps.forEach((x) => { for (const end = t + x[0]; t < end; t += 100) s.tick(t, x[1], x[2], x[3]); }); return said.join(' | '); }, OFF = 'the car is off', NO = 'no speed from the car';
  const all = [[{ app: -5000, unit: 9000 }, [[3000, false, OFF, false], [25000, true, NO, false], [900, true, '', false], [9000, true, '', true]], 'start: 26 s: no speed from the car 25 s, the cluster 0.9 s'],
    [{ app: -2500, unit: 21 }, [[1000, null, 'no cluster renderer', false], [500, true, 'no cluster renderer', false], [3000, true, '', true]], 'start: 25 s: the head unit 21 s, the app\'s own start 3.5 s, no cluster renderer 0.5 s'],
    [{ app: -5000, unit: 9000 }, [[2000, false, '', true], [3000, true, '', true], [2000, false, OFF, false], [1000, true, NO, false], [1000, true, '', true]], 'start: already there when the car was switched on | start: 1.0 s: no speed from the car 1.0 s'],
    [{ app: -5000, unit: 9000 }, [[1000, false, OFF, false], [700000, true, 'only in Sport', false], [1000, true, '', true]], '']];
  all.forEach((a) => { const s = run(a[0], a[1]); if (s !== a[2]) throw new Error('says "' + s + '", should say "' + a[2] + '"'); });
  await still(AWAY); await car({ set: { missing: { speed: true } } }); await app({ restart: true }); await wait(2500); await still({ kmh: 0, rpm: 0, condition: 10, gear: 'P' }); await wait(2000); await car({ set: { missing: {} } }); await reads({ theme: true, 'page.Last start': /^\d\.\d s: no speed from the car \d\.\d s/ }, 9000); await still({}); await reads(DRIVE);
});
test('in: the head unit starts with somebody in the car', async () => { await still(SEATED); await app({ restart: true, noScreens: true }); await reads(PARKED, 9000); await still({}); await app({ restart: true, noScreens: false }); await reads(DRIVE, 9000); });
test('in: the cluster is not lit yet', async () => {
  await leave(); await cr({ screen: false }); await still(SEATED); await stays('nothing', (s) => !s.theme, 3500); await cr({ screen: true }); await stays('BMW’s own gauges, until it has settled', (s) => !s.theme, 1500); await reads(PARKED, 8000); await still({}); await reads(DRIVE);
});
test('in: only in the drive modes that are set, and not with another theme', async () => {
  await leave(); await set({ modes: 'sport' }); await still(SEATED); await stays('BMW’s own gauges, not in Sport', (s) => !s.theme, 4000); await set({ modes: 'all' }); await reads(PARKED, 7000);
  await leave(); await cr({ others: { some_theme: 9 } }); await wait(4500); await still(SEATED); await stays('the other theme', (s) => !s.theme, 4500); await cr({ others: {} }); await still({}); await reads(DRIVE, 9000);
});
test('in: one try, and the drawing service never locks the app out', async () => {
  await leave(); await cr({ guard: true });
  try {
    await still(SEATED); await reads(PARKED, 9000); await cr({ screen: false }); await reads(NOTHING, 1500); await wait(1500); await cr({ screen: true }); await stays('BMW’s own gauges, sitting in the car', (s) => !s.theme, 4500);      // the first strike
    await leave(); await still(SEATED); await stays('BMW’s own gauges, in again within ten minutes', (s) => !s.theme, 5000); await cr({ screen: false }); await wait(500); await cr({ screen: true });      // dark once more, but not with the theme on it
    await still({ kmh: 0, rpm: 650, condition: 8 }); await stays('BMW’s own gauges, until it has settled', (s) => !s.theme, 3500); await cr({ screen: false }); await wait(500); await cr({ screen: true }); await stays('BMW’s own gauges, from then on', (s) => !s.theme, 3500); await reads({ theme: true, speed: '0', ready: null }, 5000);
    await still({}); await reads(DRIVE); await cr({ guard: false });
    await leave(); await still(SEATED); await reads(PARKED, 9000); await still({}); await reads(DRIVE);      // the service has forgotten it
  } finally { await cr({ guard: false }); }
});
test('in: what counts as getting in', async () => {
  const ways = [[[3, 5], true], [[2, 5], true], [[1, 3, 5], true], [[5], true], [[null, 5], true], [[3, null, 5], true], [[5, 5], true], [[10, 12, 5], false], [[10, 5], false], [[10, null, 5], false], [[3, 5, 3], false], [[3, 5, 8], false], [[3, 5, 7, 12, 5], false], [[3, 12], false]];
  ways.forEach((w) => { const f = new Feed({ log: { info() {} }, signals: {}, cruise: {} }); w[0].forEach((n) => f.state(n)); if (f.came !== w[1]) throw new Error(w[0].join(' > ') + ' should ' + (w[1] ? '' : 'not ') + 'count'); });
  [[[3, 5], true, false], [[3, 5, 8, 10], true, false], [[3, 8], true, false], [[10], false, false], [[10, 12], false, true], [[10, 12, 5], false, true], [[7, 5], false, true], [[3, 5, 12], true, false], [[10, 5, 3], false, false], [[10, 5, 8], false, false], [[10, 5, 3, 5], true, false], [[5], true, false]].forEach((w) => { const f = new Feed({ log: { info() {} }, signals: {}, cruise: {} }); w[0].forEach((n) => f.state(n)); if (f.fresh !== w[1] || f.bye !== w[2]) throw new Error(w[0].join(' > ') + ': welcome ' + f.fresh + ', goodbye ' + f.bye); });
  const f = new Feed({ log: { info() {} }, signals: {}, cruise: {} }); f.state(3); f.state(5); if (f.speed() !== 0 || !f.resting()) throw new Error('no speed yet: the car stands'); f.came = false; f.state(5); if (f.came) throw new Error('said again is not in again');
  f.put('kmh', 20); if (f.resting()) throw new Error('it rolls');
  const g = new Feed({ log: { info() {} }, signals: {}, cruise: {} }); [[10, 0, false], [12, 0, false], [5, 0, false], [3, 0, true], [3, null, true], [2, null, true], [3, 12, false], [8, 0, false]].forEach((w) => { g.state(w[0]); g.put('kmh', w[1]); if (g.left() !== w[2]) throw new Error('state ' + w[0] + ' at ' + w[1] + ' km/h ' + (w[2] ? 'is' : 'is not') + ' having left'); });
});

/* ---------- the light that welcomes, and the one that says goodbye ---------- */
const lit = (s) => s.on.light === true, LIGHTS = ['u_line', 'u_beam', 'u_ray', 'u_glow'];
/* somebody has driven for a while and leaves: only then the next one to get in is welcomed at once */
const away = async () => { await reads(DRIVE); await wait(12500); await leave(); };
/* it is with the cluster whole, before it begins: four lists of keys, sent at the same moment, that nobody touches until it is over */
const whole = (s, ms) => {
  const L = LIGHTS.map((n) => s.lamp[n]); if (L.some((x) => !x)) throw new Error('the light is not whole: ' + Object.keys(s.lamp));
  if (Math.max(...L.map((x) => x.at)) - Math.min(...L.map((x) => x.at)) > 25) throw new Error('its parts do not start together: ' + L.map((x) => x.at - L[0].at)); L.forEach((x, i) => { if (x.end !== ms || x.interp !== 'linear' || x.keys > 120) throw new Error(LIGHTS[i] + ': ' + JSON.stringify(x)); });
  return L.map((x) => x.at).join();
};
/* what is seen from now on until f holds: [[ms, what the driver sees], ...] */
const film = async (f, ms) => { const t0 = Date.now(), all = []; for (;;) { const s = await look(); all.push([Date.now() - t0, s]); if (f(s)) return all; if (Date.now() - t0 > ms) throw new Error('it never ended\n      ' + show(s)); await wait(40); } };
const first = (all, what, f) => { const x = all.filter((e) => f(e[1]))[0]; if (!x) throw new Error('never seen: ' + what); return x[0]; };
/* a door opens, as in the car: BMW's own gauges and the word about the door are there for about eight seconds, whatever the app draws. And it is shut again */
const opens = async (d, o) => { await car({ go: Object.assign({ open: [d], doorSays: true }, o) }); await cr({ lock: 8200 }); }, shuts = (o) => car({ go: Object.assign({ open: [], doorSays: false }, o) });
/* how the driver has seen a light in a film: from which moment, for how long, and whether from its very beginning. ms: how long that has to be, full: how long the light is, if that is more */
const sight = (all, ms, full) => {
  const on = all.filter((e) => lit(e[1])), saw = on.filter((e) => e[1].panel === 'shown'); if (!saw.length) throw new Error(on.length ? 'the light played while BMW had the screen' : 'no light');
  const end = saw[saw.length - 1], id = (e) => e[1].lamp.u_line.at, last = saw.filter((e) => id(e) === id(end)); if (end[1].lamp.u_line.end !== (full || ms)) throw new Error('another light: ' + end[1].lamp.u_line.end);
  const cut = on.filter((e) => id(e) === id(end) && e[1].panel !== 'shown').length; if (cut || last[last.length - 1][0] - last[0][0] < ms - 400) throw new Error('only a part of the light was to be seen: ' + (last[last.length - 1][0] - last[0][0]) + ' ms' + (cut ? ', BMW had the screen in between' : '')); return last[0][0];
};
const welcomed = (s) => !lit(s) && s.panel === 'shown' && s.speed === '0' && s.dial.grow === 1 && s.holes.indexOf(HOLE) === 0, IN_MS = 4200, OUT_MS = 3460;
/* switched off with the button, somebody still in it; and the theme when the goodbye is over */
const OFF = { kmh: 0, rpm: 0, condition: 5, gear: 'P' }, back = (s) => !lit(s) && s.theme && s.speed === '0' && s.ready === 'OFF' && s.holes.indexOf(HOLE) === 0;
test('light: it welcomes', async () => {
  await away(); await still(SEATED); await stays('BMW’s own gauges, for a moment', (s) => !s.theme, 1500); const all = await film((s) => !lit(s) && s.map && !fits(s, PARKED).length, 9000), on = first(all, 'the light', lit), at = (what, f) => first(all, what, f) - on, during = all.filter((e) => lit(e[1]));
  const id = whole(during[0][1], 4200); if (during.some((e) => whole(e[1], 4200) !== id)) throw new Error('it was sent again while it played'); if (during.some((e) => e[1].pixelAt > Date.now() - (Date.now() - during[0][1].lamp.u_line.at) + 50)) throw new Error('pictures went to the cluster while it played');
  if (all.some((e) => e[0] < on && (e[1].speed || e[1].holes || e[1].dial.grow > 0))) throw new Error('something came before the light'); const dark = first(all, 'the black ground', (s) => s.on.ground); if (on - dark < 200) throw new Error('BMW’s gauges were still to be seen ' + (on - dark) + ' ms before the light');
  const T = { 'the panels': at('the panels', (s) => s.dial.grow > 0.3), 'the speed': at('the speed', (s) => s.speed === '0'), 'the revs at 7': at('the revs at 7', (s) => s.dial['rpm'] > 6.6), 'the range': at('the range', (s) => !!s.range), 'BMW’s gear': at('BMW’s gear', (s) => s.holes === HOLE), 'the map': at('the map', (s) => s.map), OFF: at('OFF', (s) => !!s.ready) }, S = { 'the panels': 2540, 'the speed': 2830, 'the revs at 7': 3190, 'the range': 3050, 'BMW’s gear': 3600, 'the map': 4260, OFF: 3950 };
  Object.keys(S).forEach((k) => { if (Math.abs(T[k] - S[k]) > 450) throw new Error(k + ' after ' + T[k] + ' ms, not about ' + S[k] + ': ' + JSON.stringify(T)); });
  await reads({ 'on.light': undefined, holes: HOLE, 'dial.grow': 1 }); await still({}); await reads(DRIVE);
});
test('light: it waits until the cluster has everything', async () => {
  await away(); await wait(2600); await cr({ load: 1200, late: 900 }); await still(SEATED); const all = await film(lit, 9000), up = first(all, 'the picture on the cluster', (s) => s.panel === 'shown'), on = first(all, 'the light', lit); await cr({ load: 250, late: 0 });
  if (on - up < 900) throw new Error('it began ' + (on - up) + ' ms after the picture, some layers were not there yet'); if (on - up > 2600) throw new Error('it waited too long: ' + (on - up)); await reads(PARKED, 7000); await still({}); await reads(DRIVE);
  await away(); await wait(2600); await cr({ late: 20000 }); await still(SEATED); await until('the light all the same, a layer never comes', lit, 9000); await cr({ late: 0 }); await reads(PARKED, 7000); await still({}); await reads(DRIVE);
});
test('light: the driver goes before it is over', async () => {
  for (const ms of [100, 1000, 2600]) {
    await away(); await still(SEATED); await until('the light', lit, 7000); await wait(ms); await still({ kmh: 0, rpm: 650, condition: 8 }); await reads({ speed: '0', range: '312 mi', oil: '214°F', holes: HOLE, ready: null, 'on.light': undefined, 'dial.grow': 1 }, 1600); await until('the map', (s) => s.map, 4000); await stays('the theme', (s) => s.theme && !lit(s) && s.speed === '0' && s.dial.rpm < 1.2, 1500); await still({}); await reads(DRIVE);
  }
  await away(); await wait(2600); await cr({ load: 1500 }); await still(SEATED); await until('the theme, still loading', (s) => s.theme, 5000); await wait(300); await still({ kmh: 0, rpm: 650, condition: 8 }); await stays('no light', (s) => !lit(s), 1500); await cr({ load: 250 }); await reads({ speed: '0', holes: HOLE, ready: null, 'dial.grow': 1 }, 3000); await still({}); await reads(DRIVE);
});
test('light: the engine is started, and the car stays in P', async () => {
  await away(); await still(SEATED); await until('the light', lit, 7000); await wait(900); await car({ go: { rpm: 650, condition: 8, gear: 'P' } }); await wait(700); await car({ go: { condition: 10 } }); sight(await film(welcomed, 9000), IN_MS - 1700, IN_MS); await reads({ speed: '0', ready: null, oil: '214°F', range: '312 mi', map: true }, 3000); if (!((await look()).dial.rpm < 1.2)) throw new Error('the revs'); await still({}); await reads(DRIVE);
  await away(); await still({ kmh: 0, rpm: 650, condition: 8, gear: 'P' }); await wait(500); await car({ go: { condition: 10 } }); sight(await film(welcomed, 9000), IN_MS); await still({}); await reads(DRIVE);      // the car never said that somebody is in it
  await app({ restart: true }); await still({ kmh: 0, rpm: 650, gear: 'P' }); const all = await film((s) => s.theme && s.speed === '0' && s.holes === HOLE, 9000); if (all.some((e) => lit(e[1]))) throw new Error('nobody has got in'); await still({}); await reads(DRIVE);
});
test('light: BMW has a message', async () => {
  await away(); await still(SEATED); await until('the light', lit, 7000); await wait(700); await still(Object.assign({ message: true }, SEATED)); await reads({ holes: HOLE + ' + ' + BOX, 'on.light': undefined, speed: '0' }, 2000); await still({ message: false }); await reads(DRIVE); await wait(12500);
  await leave(); await still(Object.assign({ message: true }, SEATED)); const all = await film(welcomed, 9000); sight(all, IN_MS); if (all.some((e) => lit(e[1]) && e[1].holes.indexOf(BOX) >= 0)) throw new Error('a hole in the light'); await reads({ holes: HOLE + ' + ' + BOX }, 1500); await still({ message: false }); await reads(DRIVE);      // it was there before: it can wait until the light is over
});
test('light: it says goodbye', async () => {
  await reads(DRIVE); await wait(12500); await still(OFF); const all = await film(back, 7000), on = first(all, 'the light', lit), during = all.filter((e) => lit(e[1])), end = during[during.length - 1][0], id = whole(during[0][1], OUT_MS);
  if (during.some((e) => whole(e[1], OUT_MS) !== id)) throw new Error('it was sent again while it played'); if (on > 600 || end - on < 3000 || end - on > 3700) throw new Error('it came after ' + on + ' ms and took ' + (end - on)); const gone = first(all, 'no values', (s) => !s.speed && !s.range && !s.oil && !s.mileage && !s.time && !s.holes); if (gone - on > 1100) throw new Error('the values were there for ' + (gone - on) + ' ms');
  if (all.some((e) => !e[1].theme || !e[1].hosted)) throw new Error('BMW’s own gauges, or the map let go'); during.forEach((e) => { const t = e[0] - on; if (t < 850 && !e[1].map) throw new Error('the map went before the light had covered it: ' + t); if (t > 1600 && (e[1].map || e[1].speed)) throw new Error('something is still there under the light: ' + t); });
  await reads(PARKED, 3000); await still(AWAY); const out = await film((s) => !s.theme, 1500); if (out.some((e) => lit(e[1]))) throw new Error('a second goodbye'); await stays('BMW’s own gauges', (s) => !s.theme, 1500);
  await still(SEATED); await until('the light, though it was only a moment', lit, 7000); await reads(PARKED, 7000); await still({}); await reads(DRIVE);
});
test('light: the goodbye, with music and no map', async () => {
  const song = { phone: false, map: false, guided: false }; await still(song); await reads({ 'big.title': 'Paper Lanterns', map: false }, 9000); await wait(12500); await still(Object.assign({}, song, OFF)); const all = await film(back, 7000); sight(all, OUT_MS);
  const on = first(all, 'the light', lit); if (all.some((e) => lit(e[1]) && e[0] - on > 1600 && (e[1]['big.title'] || e[1].on.scene))) throw new Error('the music is still there under the light'); await reads({ 'big.title': 'Paper Lanterns', ready: 'OFF' }, 13000); await still({}); await reads(DRIVE, 9000);
});
test('light: the goodbye is cut short', async () => {
  const go = async () => { await still({}); await reads(DRIVE, 9000); await wait(12500); await still(OFF); await until('the light', lit, 1500); await wait(700); };
  await go(); await still({ kmh: 0, rpm: 650, condition: 8 }); await reads({ theme: true, speed: '0', range: '312 mi', 'on.light': undefined, holes: HOLE, ready: null }, 1800); await until('the map', (s) => s.map, 2000);
  await go(); await still(Object.assign({ message: true }, OFF)); await reads({ theme: true, speed: '0', 'on.light': undefined, holes: HOLE + ' + ' + BOX }, 2500);
  await go(); await still(AWAY); await reads(NOTHING, 600); await still(SEATED); await until('the light, somebody is back', lit, 7000); await reads(PARKED, 7000);
  await go(); await opens('FL'); await wait(8600); await reads({ panel: 'shown', theme: true, speed: '0', ready: 'OFF', 'on.light': undefined, holes: (h) => h.indexOf(HOLE) === 0 }, 1500); await car({ go: { condition: 3 } }); await reads(NOTHING, 1000);
  await go(); await cr({ screen: false }); await reads(NOTHING, 600); await cr({ screen: true }); await stays('BMW’s own gauges', (s) => !s.theme, 1500);
  await go(); await app({ panic: true }); await reads(NOTHING, 600); await app({ panic: false }); await still({}); await reads(DRIVE, 9000);
});
test('light: only for getting in and leaving', async () => {
  await still({}); await app({ restart: true }); const all = await film((s) => !fits(s, DRIVE).length, 9000); if (all.some((e) => lit(e[1]))) throw new Error('a light while driving'); await still(OFF); await stays('no light', (s) => s.theme && !lit(s), 1500); await still(AWAY); await reads(NOTHING, 1000);      // off again before it had been there for long: no goodbye
  await still(SEATED); const back = await film((s) => !fits(s, PARKED).length, 7000); if (back.some((e) => lit(e[1]))) throw new Error('a light though it had been gone for a moment only'); await still({}); await reads(DRIVE);
});

/* ---------- an open door: the cluster takes the screen back for it ---------- */
test('door: getting in, the light waits until it is shut', async () => {
  await away(); await opens('FL', { condition: 5 }); await wait(4000); await shuts(); let all = await film(welcomed, 16000); sight(all, IN_MS); await reads(PARKED, 4000); await still({}); await reads(DRIVE);
  await away(); await opens('FL', { condition: 5 }); await wait(11000); await stays('BMW’s own gauges, the door is still open', (s) => !s.theme, 1500); await shuts(); all = await film(welcomed, 9000); if (sight(all, IN_MS) > 4000) throw new Error('it came late: ' + sight(all, IN_MS)); await still({}); await reads(DRIVE);
});
test('door: getting in, somebody else gets in too', async () => {
  await away(); await opens('FL', { condition: 5 }); await wait(9000); await shuts(); await until('the light', (s) => lit(s) && s.panel === 'shown', 7000); await wait(1200); await opens('FR'); await wait(3000); await shuts();
  sight(await film(welcomed, 16000), IN_MS); await reads(PARKED, 4000); await still({}); await reads(DRIVE);
});
test('door: the car takes somebody for being in it when it is unlocked', async () => {
  await away(); await still(SEATED); await film(welcomed, 9000); await wait(1500); await opens('FL'); await wait(4000); await shuts(); sight(await film(welcomed, 16000), IN_MS); await reads(PARKED, 4000);
  await opens('RR'); await wait(1500); await shuts(); await wait(7500); await stays('the theme, and no third light', (s) => s.theme && !lit(s), 3000); await still({}); await reads(DRIVE);
});
test('door: getting in, the car does not tell about its doors', async () => {
  await car({ set: { missing: { doors: true } } }); try { await away(); await opens('FL', { condition: 5 }); await wait(4000); await shuts(); sight(await film(welcomed, 16000), IN_MS); } finally { await car({ set: { missing: {} } }); } await still({}); await reads(DRIVE);
});
test('door: getting in, and the engine is started at once', async () => {
  await away(); await opens('FL', { condition: 5 }); await wait(4000); await shuts(); await wait(1200); await car({ go: { condition: 8, rpm: 650, gear: 'P' } }); await wait(900); await car({ go: { condition: 10 } }); sight(await film(welcomed, 16000), IN_MS); await reads({ theme: true, speed: '0', ready: null }); await still({}); await reads(DRIVE);
});
test('door: the goodbye comes with the button, before a door opens', async () => {
  await reads(DRIVE); await wait(12500); await still({ kmh: 0, rpm: 700, gear: 'P' }); await reads({ speed: '0' }); await car({ go: { condition: 12, rpm: 0 } }); await wait(150); await car({ go: { condition: 5 } }); const all = await film(back, 7000); if (sight(all, OUT_MS) > 700) throw new Error('it came late');
  if (all.some((e) => !e[1].theme)) throw new Error('BMW’s own gauges were to be seen'); await stays('the theme, until a door opens', (s) => s.theme && !lit(s), 3000); await opens('FL'); await wait(1500); await car({ go: { condition: 3 } }); await reads(NOTHING, 1500); await still({}); await reads(DRIVE, 9000);
});

/* ---------- what can go wrong ---------- */
test('trouble: the speed stops coming', async () => { await car({ set: { missing: { speed: true } } }); await reads(NOTHING, 6000); await car({ set: { missing: {} } }); await reads(DRIVE, 5000); });
test('trouble: “Stop all”', async () => {
  await app({ panic: true }); await reads(NOTHING, 1500); await stays('BMW’s own gauges', (s) => !s.theme, 1500); await app({ panic: false }); await reads(DRIVE); await app({ panic: true }); await reads(NOTHING, 1500); await app({ restart: true }); await wait(1500);
  await stays('BMW’s own gauges', (s) => !s.theme, 1500); await app({ panic: false }); await reads(DRIVE);
});
test('trouble: the drawing service restarts', async () => { await cr({ restart: 3000 }); await until('nothing', (s) => !s.theme, 2000); await reads(DRIVE, 12000); await cr({ cut: true }); await reads(DRIVE, 12000); }, { lines: /lost the cluster renderer/ });
test('trouble: a drawing service from before', async () => {
  await cr({ hello: { host_layout: 0, text: 0 } }); await cr({ cut: true }); await wait(1500); await stays('BMW’s own gauges', (s) => !s.theme, 3000); await cr({ hello: { host_layout: 1, text: 1 } }); await cr({ cut: true }); await reads(DRIVE, 12000);
}, { lines: /lost the cluster renderer|too old/ });
test('trouble: the drawing service has paused the app', async () => { try { await cr({ quarantine: true }); await reads(NOTHING, 3000); await stays('BMW’s own gauges', (s) => !s.theme, 6000); } finally { await cr({ quarantine: false }); } await reads(DRIVE, 40000); }, { lines: /lost the cluster renderer|paused/ });
test('trouble: another theme is on the cluster', async () => {
  await cr({ others: { cluster_themes: 6 } }); await reads(NOTHING, 6000); await stays('the other theme alone', (s) => !s.theme, 3000); await cr({ others: {} }); await reads(DRIVE, 6000);
  await cr({ others: { 'waze-on-cluster': 5, a_small_addition: 2, cluster_themes_2: 3 } }); await wait(4500); await stays('ours', (s) => s.theme, 2500);
  await cr({ others: { cluster_themes: 3, cluster_themes_2: 3 } }); await reads(NOTHING, 6000); await app({ restart: true }); await wait(1500); await stays('the other theme alone, from the start', (s) => !s.theme, 3000);
  await cr({ others: {} }); await reads(DRIVE, 6000);
});
test('trouble: the app crashes', async () => { await app({ crash: true }); await until('nothing', (s) => !s.theme && /ended/.test(s.app), 3000); await app({ restart: true }); await reads(DRIVE, 9000); }, { lines: /UNCAUGHT|the app ended/ });

/* what the driver misses when the car does not have a kind of signal. "": nothing at all */
const CARD = { dist: null, road: null, arrow: null, arrive: null, left: null, flag: null };
const LACKS = {
  'vehicle.CDS': NOTHING, 'vehicle.Vehicle2': NOTHING, EnvironmentalInformation: { outside: null }, VehicleCondition: {}, VehicleInformation: {}, KombiIF: { range: null, mileage: null, average: null }, 'drivingexcitement.FES': {}, ResetLogic: {}, FASuS: {}, 'dass.TrafficSignRecognition': {},
  SignRecognitionFrontCamera: { limit: null, 'on.sign': null }, CheckControlMaster: {}, KombiInterface_2: {}, 'guiding.Guidance': CARD, GuidanceEventList: CARD, ProjectedModeGuiding: {}, CarPlayManager: (s) => true, HmiMediaState: (s) => true, MediaPlayer: (s) => true, ConnectivityAggregator: {}, VoiceCall: {}, TPMS: {}, DoorsWindowsRoofMirrors: {}, CommandControl: {} };
Object.keys(require('../test/meridian_signals.json')).forEach((iface) => {      // without revs Luma leaves BMW's gauges there
  const key = Object.keys(LACKS).filter((k) => iface.endsWith(k))[0];
  test('missing: a car without ' + iface.split('.').pop(), async () => {
    const lack = LACKS[key]; if (lack === undefined) throw new Error('nobody has said what is missing then');
    await app({ restart: true, gone: [iface] }); const w = typeof lack === 'function' ? { theme: true, speed: '30' } : lack === NOTHING ? NOTHING : Object.assign({}, DRIVE, lack);
    if (lack === NOTHING) { await wait(2500); await stays('BMW’s own gauges', (s) => !s.theme, 2000); } else { let s = await reads(w, 9000); if (typeof lack === 'function') { await wait(8000); s = await look(); } if (typeof lack === 'function') console.log('      then: ' + ['big.title', 'big.sub', 'foot.title', 'foot.sub', 'dist', 'road', 'arrive', 'left', 'hint'].filter((k) => s[k] !== undefined).map((k) => k + ' ' + s[k]).join(', ') + (s.map ? ', map' : ', no map')); }
    if (lack !== NOTHING) { await app({ gone: [], restart: true }); await reads(DRIVE, 9000); await app({ down: iface, on: true }); await wait(2500); const s = await look(); if (!s.theme && key !== 'vehicle.CDS') throw new Error('the theme left when it stopped'); await app({ down: iface, on: false }); await reads(DRIVE, 9000); }
    else await app({ gone: [], restart: true });
  });
});
test('nonsense from the car, in every signal', async () => {
  const junk = [null, undefined, '', 'SIGNAL_UNFILLED', NaN, -1, 1e99, 65535, 254, [], [null], {}, { value: null }, [[[]]], true, 'x'.repeat(5000), { list: 5 }, { list: [null, 7, { ccmId: {} }] }, { trafficSign: 'no', trafficSignRecognition: 3 }, { trafficSign: [null, { type: 7 }] }, { firstLineText: {}, secondLineText: 9 }, [{ key: 'TITLE' }, null, { value: 3 }],
    { speedVehicleCentreOfGravity: 'fast', actualValueRPMEngineCrankshaft: {}, temperatureEngineDrive: [], temperatureEngineOilDrive: '99', temperatureExterior: 'cold', fluidLevelFuelTank: -4, range: 'far', mileageKilometre: 'far', travelTime: -7, elapsed: 'x', total: -3 }, { state: { state: {} } }];
  const L = spec.interfaces || spec.signals, raw = []; Object.keys(L).forEach((i) => { const f = Object.keys(L[i]).filter((k) => k[0] !== '_').concat(L[i]._broadcasts || []); f.forEach((k) => junk.forEach((v) => raw.push([i, k, v]))); });
  await car({ raw }); await wait(3000); await car({ raw: raw.reverse() }); await wait(3000); const s = await look(); if (s.app !== 'running') throw new Error('the app ended'); await app({ restart: true }); await reads(DRIVE, 9000);
}, { lines: /./, after: 'nonsense' });

/* ---------- run ---------- */
(async () => {
  const server = fork(path.join(__dirname, 'server.js'), [], { env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: ['ignore', 'pipe', 'inherit', 'ipc'] }); let done = 0, bad = 0;
  server.stdout.on('data', () => {}); const over = (c) => { server.kill('SIGTERM'); setTimeout(() => process.exit(c), 1500); }; process.on('SIGINT', () => over(1));
  for (let i = 0; ; i++) { try { const s = await call('GET', '/scene'); if (s.app === 'running') break; } catch (e) { /* not up yet */ } if (i > 150) { console.log('the bench does not start'); return over(1); } await wait(200); }
  let failed = false; const base = { autostart: 'on', modes: 'all', unit_speed: 'us', unit_distance: 'us', unit_temp: 'us', unit_fuel: 'us', speed: 'bmw', clock: '12h', map: 'on', turns: 'on', cold: 'on', messages: 'on', tank_l: 83 };
  const part = (process.env.BENCH_PART || '1/1').split('/').map(Number);
  for (const t of tests.filter((x) => !want.length || want.some((w) => x.name.toLowerCase().indexOf(w.toLowerCase()) >= 0)).filter((x, i) => i % part[1] === part[0] - 1)) {
    const from = Date.now(); let why = '';
    try {
      if (failed) await app({ restart: true, gone: [], noScreens: false, panic: false }); failed = false;
      await cr({ map: TOOL, others: {} }); await car({ set: { us: true, app: 'apple', mode: 'COMFORT', missing: {} } }); await still({}); await set(base); await reads(SETTLED, 12000);
      const n = (await look()).refused, at = Date.now(); await t.f(); const s = await look(); if (s.refused !== n) why = 'the drawing service refused something';
      const log = (await call('GET', '/log?n=400')).filter((l) => l.at >= at && (l.l === 'error' || l.l === 'warn') && !(t.o.lines && t.o.lines.test(l.s))); if (log.length) why = 'in the log: ' + log.slice(0, 4).map((l) => l.s.slice(0, 300)).join(' | ');
    } catch (e) { why = e.message; }
    done++; if (why) { bad++; failed = true; } console.log((why ? 'FAIL ' : 'ok   ') + t.name + ' (' + ((Date.now() - from) / 1000).toFixed(1) + ' s)' + (why ? '\n      ' + why : ''));
    if (why) { const s = await call('GET', '/state'), said = (await call('GET', '/log?n=400')).filter((l) => l.at >= from).slice(-8); console.log('      the app: ' + s.app + said.map((l) => '\n        ' + l.l + ' ' + l.s.slice(0, 400)).join('')); }
  }
  console.log(done + ' checks, ' + bad + ' failed, the app on Node ' + (await call('GET', '/state')).node); over(bad ? 1 : 0);
})();
