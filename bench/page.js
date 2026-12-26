/* page.js - the bench page: draws what the app sends (panel.js), the pretend phone's map under it, BMW's own items and
 * the hood around it, and can put the approved prototype on top to compare the two. */
(function () {
  'use strict';
/* From Meridian by Drake1804 (GPL-3.0-or-later), changed for Luma on 2026-12-25. */
  const $ = (id) => document.getElementById(id), post = (p, o) => fetch(p, { method: 'POST', body: JSON.stringify(o) });
  const W = 1920, H = 720, MPH = 0.44704, MAP = window.MAP_RECT;
  const panel = new window.Panel($('app'), W, H), under = $('under').getContext('2d'), top = $('top').getContext('2d'), protoCtx = $('proto').getContext('2d');
  const map = new window.PhoneMap($('mapgl')), theme = new window.Theme(), looks = new window.Theme();
  const mapCv = document.createElement('canvas'); mapCv.width = MAP.w; mapCv.height = MAP.h; const mapCtx = mapCv.getContext('2d');
  const smallCv = document.createElement('canvas'), CUT = [272, 134];      // the phone's smaller picture: less of the map, not a smaller map
  const B = window.BENCH = { panel, map, theme, scene: new Scene(), truth: null, mapState: { made: [MAP.w, MAP.h], shows: false }, view: 'app', extras: true, showMap: true, refused: [], log: [], stats: {}, settings: null, boot: 99, clock: () => Date.now(), rec: null, replay: false };
  let over = {};                                       // values the prototype is told that the car does not know (boot, trip)

  /* ---------- live line ---------- */
  const pixels = async (ref, version) => { const r = await fetch('/px/' + ref + '?v=' + version); if (!r.ok) return; const b = new Uint8Array(await r.arrayBuffer()), a = B.scene.items.get(ref); if (a) panel.texture(ref, a, b); };
  const line = (l, s) => { B.log.push({ l, s }); if (B.log.length > 400) B.log.shift(); const el = document.createElement('div'); el.className = l; el.textContent = s; const L = $('log'), end = L.scrollTop + L.clientHeight > L.scrollHeight - 40; L.append(el); while (L.childNodes.length > 400) L.firstChild.remove(); if (end) L.scrollTop = 1e9; };
  const es = new EventSource('/events');
  es.onmessage = (e) => {
    const m = JSON.parse(e.data); if (B.rec) B.rec.push([Date.now(), m]); if (B.replay && /^(snapshot|op|reset|truth|map)$/.test(m.t)) return;
    if (m.t === 'snapshot') { B.scene = Scene.from(m.scene); m.pixels.forEach((r) => pixels(r, 0)); B.settings = m.settings; B.stats = m.stats; B.mapState = m.map; if (m.soft) $('soft').src = 'data:image/png;base64,' + m.soft; controls(); }
    else if (m.t === 'op') { if (m.m.op === 'pixels') { const a = B.scene.items.get(m.m.ref); if (a) a.version = m.m.version; pixels(m.m.ref, m.m.version); } else { const why = B.scene.apply(m.m, m.m.now); if (why) line('error', 'page: ' + why); } }
    else if (m.t === 'reset') { B.scene = new Scene(); }
    else if (m.t === 'truth') B.truth = m.v;
    else if (m.t === 'map') B.mapState = m.m;
    else if (m.t === 'log') { line(m.l, m.s); if (/^REFUSED/.test(m.s)) B.refused.push(m.s); }
    else if (m.t === 'stats') { B.stats = m.s; }
    else if (m.t === 'settings') { B.settings = m; controls(); }
    else if (m.t === 'soft') $('soft').src = 'data:image/png;base64,' + m.png;
    else if (m.t === 'app') line('warn', 'app ' + m.s);
  };

  /* ---------- the prototype, told what the pretend car is doing ---------- */
  const hm = (s) => { const h = Math.floor(s / 3600) % 12 || 12, m = Math.floor(s / 60) % 60; return h + ':' + String(m).padStart(2, '0'); };
  function distText(m, us) {
    if (us) { const mi = m / 1609.34; return mi >= 0.095 ? mi.toFixed(1) + ' mi' : Math.max(50, Math.round(m * 3.281 / 50) * 50) + ' ft'; }
    return m >= 950 ? (m / 1000).toFixed(1) + ' km' : Math.max(10, Math.round(m / (m > 250 ? 50 : 10)) * (m > 250 ? 50 : 10)) + ' m';
  }
  B.model = function (t, dt) {
    const us = t.us, now = new Date(), sec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds(), T = t.turn;
    return Object.assign({
      us, dt, snap: false, zones: false, boot: B.boot, hasMap: t.map, speed: us ? t.kmh / 3.6 / MPH : t.kmh, limit: t.limit, cruise: t.cruise, fuel: t.fuel, range: us ? t.rangeKm / 1.609344 : t.rangeKm, mileage: Math.floor(us ? t.odoKm / 1.609344 : t.odoKm),
      rpm: t.rpm, red: 6500, top: 7000, coldLimit: window.coldLimit(t.oil), gear: t.gear, oilC: t.oil, waterC: t.water, engineOff: t.rpm < 1, outC: t.out, clock: hm(sec),
      date: us ? now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', ''),
      trip: '0.0', eco: us ? t.eco.toFixed(1) : (235.215 / t.eco).toFixed(1), tripTime: '0', song: t.song, songNew: t.songNew, playing: t.playing, call: t.call, message: t.message, blink: t.blink, belt: t.belt, letter: t.gear[0], mode: /SPORT/.test(t.mode) ? 'SPORT' : 'COMFORT',
      turn: !t.guided || !T || t.app === 'waze' ? null : { type: T.type, road: T.road, exit: T.exit, big: T.big, d: T.d, dist: distText(T.d, us) },
      eta: { at: hm(sec + t.leftS), left: Math.max(1, Math.round(t.leftS / 60)) + ' min · ' + (us ? (t.leftM / 1609.34).toFixed(1) + ' mi' : (t.leftM / 1000).toFixed(1) + ' km') }
    }, over);
  };
  B.over = (o) => { over = o || {}; };
  theme.bmw = theme.hood = function () {};                      // compared without what is not ours
  const shadeOnly = theme.shade;

  /* ---------- drawing ---------- */
  let last = 0, mapOn = false;
  B.frame = function (dt) {
    const t = B.truth; if (!t) return;
    const m = B.model(t, dt);
    const shown = B.mapState.shows && !!(B.scene.hosting('map') && B.scene.hosting('map').state === 'live'), made = B.mapState.made;
    if (t.map && B.showMap) {                          // the phone draws its map; both pictures get the same one
      map.app = t.app; map.look = 'dark'; map.free = t.free; map.follow(t.s, t.v, t.near, t.big, dt, !mapOn); mapOn = true;
      map.render(MAP.w, MAP.h); map.avoid = [[84, 404, 471, 220], [1365, 404, 555, 220]]; if (m.turn) map.avoid.push([1250, 90, 421, 150]);
      mapCtx.setTransform(1, 0, 0, 1, 0, 0); mapCtx.drawImage($('mapgl'), 0, 0); mapCtx.translate(-MAP.x, -MAP.y); map.paint(mapCtx, '"Instrument Sans", "Helvetica Neue", Arial, sans-serif', 1, dt);
      if (made[0] === MAP.w && made[1] === MAP.h) panel.mapTexture(mapCv);
      else { smallCv.width = made[0]; smallCv.height = made[1]; smallCv.getContext('2d').drawImage(mapCv, -CUT[0], -CUT[1]); panel.mapTexture(smallCv); }
    } else mapOn = false;
    under.clearRect(0, 0, W, H); top.clearRect(0, 0, W, H);
    const n = B.view === 'proto' ? 0 : panel.draw(B.scene, B.clock(), shown && B.showMap && mapOn);
    if (B.extras) {
      if (!n && B.view === 'app') { under.fillStyle = '#6b7480'; under.font = '34px "Helvetica Neue", Arial'; under.textAlign = 'center'; under.fillText('BMW’s own gauges', 960, 380); }
      looks.k.msg = t.message ? Math.min(1, looks.k.msg + dt / 0.35) : Math.max(0, looks.k.msg - dt / 0.35);
      looks.bmw(B.view === 'proto' ? top : under, m); looks.hood(top);
    }
    if (B.view !== 'app') {
      protoCtx.setTransform(1, 0, 0, 1, 0, 0); protoCtx.clearRect(0, 0, W, H);
      const cv = B._pc || (B._pc = document.createElement('canvas')); cv.width = W; cv.height = H; const c = cv.getContext('2d');
      theme.shade = shadeOnly; theme.draw(c, m, dt, null);
      protoCtx.fillStyle = '#000'; protoCtx.fillRect(0, 0, W, H);
      if (mapOn) { protoCtx.globalAlpha = theme.mapAlpha; protoCtx.drawImage(mapCv, MAP.x, MAP.y); protoCtx.globalAlpha = 1; }
      protoCtx.drawImage(cv, 0, 0);
    }
  };
  function loop(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    if (!B.hold) { try { B.frame(dt); } catch (e) { B.hold = true; line('error', String(e && e.stack || e)); } }
    requestAnimationFrame(loop);
  }
  B.set = function (view) { B.view = view; $('proto').hidden = view !== 'proto' && view !== 'half'; $('proto').style.clipPath = view === 'half' ? 'inset(0 0 0 50%)' : ''; controls(); };

  /* everything the driver would see, as one picture */
  B.compose = function (what) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    if (what !== 'proto') { if (B.extras) x.drawImage($('under'), 0, 0); x.drawImage($('app'), 0, 0); } else x.drawImage($('proto'), 0, 0);
    if (B.extras) x.drawImage($('top'), 0, 0);
    return c;
  };
  const save = (cv, to) => new Promise((ok) => cv.toBlob(async (b) => { ok(await (await fetch('/save?to=' + encodeURIComponent(to), { method: 'POST', body: b })).json()); }));
  B.shot = (name, what) => save(B.compose(what), 'bench/shots/' + name + '.png');
  /* app and prototype from the same state: how far apart are they? Saves app, prototype and a picture of the difference */
  B.compare = async function (name, o) {
    o = o || {}; const was = B.view, ex = B.extras; B.extras = false; B.set('proto');
    if (o.settle) for (let i = 0; i < 400; i++) { theme.seen = B.model(B.truth, 0.01).songNew; theme.openFor = o.card ? 5 : 0; theme.tick(B.model(B.truth, 0.05), 0.05, false); }
    theme.openFor = o.card ? 5 : 0; if (o.settle) theme.frostX = 0; B.frame(0.001);
    const p = B.compose('proto'); B.view = 'app'; B.frame(0.001); const a = B.compose('app');
    const A = a.getContext('2d').getImageData(0, 0, W, H), P = p.getContext('2d').getImageData(0, 0, W, H), D = new ImageData(W, H); let sum = 0, big = 0; const hot = {};
    for (let i = 0; i < A.data.length; i += 4) {
      const d = Math.max(Math.abs(A.data[i] - P.data[i]), Math.abs(A.data[i + 1] - P.data[i + 1]), Math.abs(A.data[i + 2] - P.data[i + 2])); sum += d;
      if (d > 40) { big++; const px = i / 4, k = Math.floor(px % W / 120) + ',' + Math.floor(px / W / 90); hot[k] = (hot[k] || 0) + 1; }
      D.data[i] = Math.min(255, d * 3); D.data[i + 1] = Math.min(255, d * 1.5); D.data[i + 2] = d; D.data[i + 3] = 255;
    }
    if (name) { const c = document.createElement('canvas'); c.width = W; c.height = H * 3; const x = c.getContext('2d'); x.drawImage(a, 0, 0); x.drawImage(p, 0, H); x.putImageData(D, 0, H * 2); await save(c, 'bench/shots/' + name + '.png'); }
    B.extras = ex; B.set(was);
    return { mean: +(sum / (W * H)).toFixed(3), over40: big, where: Object.entries(hot).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([k, n]) => { const [cx, cy] = k.split(',').map(Number); return (cx * 120) + '..' + (cx * 120 + 120) + ' x ' + (cy * 90) + '..' + (cy * 90 + 90) + ': ' + n; }) };
  };
  B.car = (o) => post('/car', o); B.app = (o) => post('/app', o); B.cr = (o) => post('/cr', o);
  B.wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  B.report = () => ({ errors: panel.errors, refused: B.refused, layers: B.scene.count('layer'), shown: B.scene.stack('panel').length, assets: B.scene.count('asset'), fonts: B.scene.count('font'), values: B.scene.count('value'), memory: +(B.scene.memory() / 1e6).toFixed(2), draws: panel.draws, stats: B.stats });

  /* ---------- buttons ---------- */
  function controls() {
    const bar = $('bar'); bar.textContent = '';
    const group = (name, items) => { const d = document.createElement('div'), l = document.createElement('label'); l.textContent = name; d.append(l); items.forEach(([s, f, on]) => { const b = document.createElement('button'); b.textContent = s; if (on) b.className = 'on'; b.onclick = f; d.append(b); }); bar.append(d); };
    group('Drive', ['city', 'cold', 'highway', 'connect', 'light', 'hot'].map((s) => [s, () => B.car({ scene: s })]));
    group('Happens', ['song', 'call', 'warn', 'pause', 'tire', 'door', 'softer', 'louder', 'off'].map((s) => [s, () => B.car({ event: s })]));
    group('Phone', [['Apple Maps', () => B.car({ set: { app: 'apple' } })], ['Waze', () => B.car({ set: { app: 'waze' } })]]);
    group('Signs, cruise control and phone count in', [['miles', () => B.car({ set: { us: true } })], ['kilometers', () => B.car({ set: { us: false } })]]);
    group('Map from the phone', [['full size', () => B.cr({ map: { sizes: 'all' } })], ['small', () => B.cr({ map: { sizes: 'one' } })]]);
    group('Mode', [['Comfort', () => B.car({ set: { mode: 'COMFORT' } })], ['Sport', () => B.car({ set: { mode: 'SPORT_DYNAMIC' } })]]);
    group('View', ['app', 'proto', 'half'].map((s) => [s, () => B.set(s), B.view === s]));
    if (B.settings) B.settings.schema.forEach((s) => { if (s.options) group(s.key, s.options.map(([v, l]) => [typeof l === 'string' ? l : v, () => { B.app({ set: { [s.key]: v } }); }, B.settings.values[s.key] === v])); });
    group('App', [['Restart', () => B.app({ restart: true })], ['Build and restart', () => B.app({ build: true })], ['Service restarts', () => B.cr({ restart: 3000 })]]);
  }
  setInterval(() => { $('stats').textContent = JSON.stringify(B.report(), null, 1); }, 1000);
  controls();
  document.fonts.load('500 40px "Saira Wide"').then(() => Promise.all(['400 30px Saira', '500 30px Saira', '600 30px Saira', '700 30px Saira', '500 30px "Instrument Sans"'].map((f) => document.fonts.load(f)))).catch(() => {}).then(() => requestAnimationFrame(loop));      // offline there are no web fonts: only the prototype beside it needs them
})();
