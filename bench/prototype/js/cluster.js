/* Meridian, the theme itself. Every position is a pixel of the 1920 x 720 cluster.
 *
 * Shape language: the driver's strip of the 2027 X5. Two dark glass panels lean towards each other like the
 * sides of a road, each with one thick bright edge. Numbers are wide, units small. Small things sit on thin lines.
 * Left panel = the road, right panel = the engine, foot line = outside, song, time, top right = the route.
 * The rest of the screen belongs to the phone's map. */
(function () {
  'use strict';

  const W = 1920, H = 720, RAD = Math.PI / 180, LEAN = Math.tan(20 * RAD);
  const FACE = 'Saira, "Helvetica Neue", Arial, sans-serif', WIDE = '"Saira Wide", ' + FACE;      // numbers are wide, words are not
  const MAPFONT = '"Instrument Sans", "Helvetica Neue", Arial, sans-serif';      // stands in for the phone's own lettering
  const BMWFONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';

  const C = { ink: '#f4f7fa', soft: '#c6cfd9', dim: '#93a0b0', ice: '#9ad4ff', amber: '#ffb020', red: '#ff5648', green: '#3ddc84' };
  const ICE = [143, 208, 255], SILVER = [212, 218, 226], COPPER = [214, 152, 106], AMBER = [255, 172, 38], RED = [255, 70, 56], WHITE = [240, 245, 250];

  /* First visible y at a given x: the hood over the screen hides everything above. */
  const HOOD = [[0, 273], [100, 138], [200, 85], [300, 57], [400, 36], [500, 21], [600, 18], [700, 12], [800, 3], [900, 2], [1000, 1], [1100, 2],
    [1200, 5], [1300, 10], [1400, 19], [1500, 37], [1600, 67], [1700, 84], [1800, 128], [1900, 196], [1920, 240]];

  /* Places BMW draws itself, over or under us. */
  const ZONES = {
    gear: [1190, 660, 260, 60], belts: [495, 663, 131, 37], lampsL: [0, 280, 80, 440], lampsR: [1841, 260, 79, 460],
    arrowL: [806, 132, 54, 44], arrowR: [1060, 132, 54, 44], message: [640, 606, 540, 114]
  };

  /* The two panels. L and R are the inner top corners; the turn card continues the line of the right one. */
  const WING = { y: 404, h: 220, L: 555, R: 1365, out: 84, edge: 13 };
  const xl = (y) => WING.L - (y - WING.y) * LEAN, xr = (y) => WING.R + (y - WING.y) * LEAN;
  const REV = { x: 1412, u: 57, y: 456, h: 58, step: 0.5 };
  const CARD = { y: 90, h: 150, w: 366 };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const k01 = (v) => clamp(v, 0, 1);
  const mix = (a, b, k) => a + (b - a) * k;
  const ease = (k) => { k = k01(k); return k * k * (3 - 2 * k); };
  const out3 = (k) => 1 - Math.pow(1 - k01(k), 3);
  const blend = (a, b, k) => a.map((v, i) => mix(v, b[i], k01(k)));
  const rgba = (c, a) => 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a + ')';

  function hoodY(x) {
    for (let i = 1; i < HOOD.length; i++) if (x <= HOOD[i][0]) { const a = HOOD[i - 1], b = HOOD[i]; return mix(a[1], b[1], (x - a[0]) / (b[0] - a[0])); }
    return HOOD[HOOD.length - 1][1];
  }

  /* ---------- lettering ---------- */
  const face = (px, wt, wide) => wt + (wide ? ' expanded ' : ' ') + px + 'px ' + (wide ? WIDE : FACE);
  function text(ctx, s, x, y, px, wt, col, al, wide) {
    ctx.font = face(px, wt, wide); ctx.textAlign = al || 'left'; ctx.fillStyle = col; ctx.fillText(s, x, y);
  }
  function plain(ctx, s, x, y, px, wt, col, al, font) { ctx.font = wt + ' ' + px + 'px ' + font; ctx.textAlign = al || 'left'; ctx.fillStyle = col; ctx.fillText(s, x, y); }
  const wide = (ctx, s, px, wt, w) => { ctx.font = face(px, wt, w); return ctx.measureText(s).width; };
  function digits(ctx, s, right, y, px, wt, col) {      // fixed cells ending at "right", so the unit never moves
    ctx.font = face(px, wt, true); ctx.textAlign = 'center'; ctx.fillStyle = col;
    const cell = ctx.measureText('0').width * 0.98;
    for (let i = s.length - 1, x = right; i >= 0; i--) { const w = s[i] === '1' ? cell * 0.6 : cell; ctx.fillText(s[i], x - w / 2, y); x -= w; }
  }
  function value(ctx, num, unit, x, y, px, col, al) {   // wide number, small grey unit right behind it
    const a = wide(ctx, num, px, 500, true), gap = /^[°%]/.test(unit) ? 2 : px * 0.2, b = unit ? gap + wide(ctx, unit, px * 0.66, 500) : 0;
    const x0 = al === 'right' ? x - a - b : al === 'center' ? x - (a + b) / 2 : x;
    text(ctx, num, x0, y, px, 500, col, 'left', true); if (unit) text(ctx, unit, x0 + a + gap, y, px * 0.66, 500, C.dim);
    return a + b;
  }
  function fit(ctx, s, max) {
    if (ctx.measureText(s).width <= max) return s;
    while (s.length > 1 && ctx.measureText(s + '…').width > max) s = s.slice(0, -1);
    return s.trim() + '…';
  }
  function box(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function slab(ctx, x, y, w, h) { const d = h * LEAN; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w + d, y + h); ctx.lineTo(x + d, y + h); ctx.closePath(); }   // leans like "\"

  /* ---------- one glass panel ----------
   * x, y: top corner of the bright edge. side 1: edge on the left, leaning like "\". side -1: the mirror image.
   * run: 1 = the far side runs out into the dark, 0 = a closed card. grow: 0..1, the edge rises from the bottom.
   * bare: the glass without its edge, as the welcome needs it while the edge is still on its way. */
  function glass(ctx, o) {
    const T = o.edge || 11, x = o.x, y = o.y, w = o.w, h = o.h, d = h * LEAN, g = o.grow === undefined ? 1 : o.grow, c = o.light;
    ctx.save();
    if (o.side < 0) { ctx.translate(2 * x, 0); ctx.scale(-1, 1); }
    const r = 12, shape = () => { ctx.beginPath(); ctx.moveTo(x + T - 1, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w + r * 0.34, y + r * 0.94); ctx.lineTo(x + w + d - 2, y + h - 6); ctx.quadraticCurveTo(x + w + d, y + h, x + w + d - 8, y + h); ctx.lineTo(x + T + d - 1, y + h); ctx.closePath(); };
    ctx.save(); ctx.globalAlpha *= g;
    if (!o.run) { ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10; }
    let f = ctx.createLinearGradient(x, 0, x + w + d, 0);
    f.addColorStop(0, 'rgba(17,24,39,.95)'); f.addColorStop(o.run ? 0.45 : 0.7, 'rgba(8,12,21,.95)'); f.addColorStop(1, o.run ? 'rgba(0,0,0,0)' : 'rgba(7,10,18,.95)');
    if (o.run) f.addColorStop(0.8, 'rgba(2,4,8,.92)');
    ctx.fillStyle = f; shape(); ctx.fill(); ctx.restore();
    ctx.save(); ctx.globalAlpha *= g; shape(); ctx.clip();
    f = ctx.createLinearGradient(x + T + d / 2, y + h / 2, x + T + d / 2 + 190, y + h / 2 - 190 * LEAN);          // light falling off the edge
    f.addColorStop(0, rgba(c, 0.24)); f.addColorStop(0.35, rgba(c, 0.09)); f.addColorStop(1, rgba(c, 0)); ctx.fillStyle = f; ctx.fillRect(x, y, w + d, h);
    ctx.restore();
    ctx.globalAlpha *= g;
    f = ctx.createLinearGradient(x, 0, x + w * 0.8, 0); f.addColorStop(0, rgba(c, 0.6)); f.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = f; ctx.fillRect(x + T, y, w * 0.8, 1.4);
    f = ctx.createLinearGradient(x + d, 0, x + d + w * 0.92, 0); f.addColorStop(0, rgba(c, 0.95)); f.addColorStop(0.5, rgba(c, 0.5)); f.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = f; ctx.fillRect(x + d + T - 2, y + h - 2.2, w * 0.92, 2.2);
    if (o.bare) { ctx.restore(); return; }
    // the edge itself
    const top = y + h * (1 - g);
    ctx.save(); ctx.beginPath(); ctx.rect(x - 40, top, w + d + 80, h + 40); ctx.clip();
    ctx.shadowColor = rgba(c, 0.45); ctx.shadowBlur = 16;
    f = ctx.createLinearGradient(0, y, 0, y + h); f.addColorStop(0, rgba(blend(c, WHITE, 0.22), 1)); f.addColorStop(0.5, rgba(c, 1)); f.addColorStop(1, rgba(blend(c, [0, 0, 0], 0.16), 1));
    ctx.fillStyle = f; slab(ctx, x, y, T, h); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = rgba(blend(c, WHITE, 0.6), 0.75); slab(ctx, x, y, 1.6, h); ctx.fill();
    ctx.restore(); ctx.restore();
  }

  /* ---------- pictograms, in a box of 32 ---------- */
  function draw32(ctx, x, y, s, col, f) { ctx.save(); ctx.translate(x, y); ctx.scale(s / 32, s / 32); ctx.fillStyle = ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.lineCap = ctx.lineJoin = 'round'; f(ctx); ctx.restore(); }
  const ICON = {
    outside: (c) => {                                    // plain thermometer, as BMW draws it
      c.beginPath(); c.arc(13, 24, 5.6, -Math.PI * 0.32, Math.PI * 1.32); c.lineTo(9.7, 7.3); c.arc(13, 7.3, 3.3, Math.PI, 0); c.closePath(); c.stroke();
      c.beginPath(); c.arc(13, 24, 2.7, 0, 7); c.fill(); c.lineWidth = 2.2; c.beginPath(); c.moveTo(13, 23); c.lineTo(13, 12.5); c.stroke();
      c.lineWidth = 2.3; c.beginPath(); [6, 11.5, 17].forEach((y) => { c.moveTo(21.5, y); c.lineTo(27, y); }); c.stroke();
    },
    flake: (c) => { c.translate(16, 16); c.lineWidth = 2.4; for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -13.6); c.moveTo(-4, -11.8); c.lineTo(0, -7.8); c.lineTo(4, -11.8); c.stroke(); } },
    oil: (c) => {                                        // the oil can everyone knows from the warning lamp
      c.beginPath(); c.moveTo(6.4, 14.2); c.lineTo(17, 14.2); c.lineTo(20.4, 16.4); c.lineTo(29, 11.4); c.lineTo(21.2, 24.2); c.lineTo(6.4, 24.2); c.closePath(); c.stroke();
      c.beginPath(); c.moveTo(6.4, 19.6); c.lineTo(1.8, 16.6); c.lineTo(1.8, 12.4); c.lineTo(6.4, 14.4); c.moveTo(11.8, 14); c.lineTo(11.8, 10); c.moveTo(8.2, 9.4); c.lineTo(15.4, 9.4); c.stroke();
      c.beginPath(); c.moveTo(29.4, 16.6); c.bezierCurveTo(31.4, 19.4, 31.9, 20.4, 31.9, 21.5); c.arc(29.4, 21.5, 2.5, 0, Math.PI); c.bezierCurveTo(26.9, 20.4, 27.4, 19.4, 29.4, 16.6); c.fill();
    },
    water: (c) => {                                      // thermometer standing in coolant
      c.lineWidth = 3.4; c.beginPath(); c.moveTo(14.5, 4); c.lineTo(14.5, 18); c.stroke(); c.beginPath(); c.arc(14.5, 19, 4.3, 0, 7); c.fill();
      c.lineWidth = 2.3; c.beginPath(); [4.4, 9, 13.6].forEach((y) => { c.moveTo(19, y); c.lineTo(24.4, y); }); c.stroke();
      const wave = (y, a, b) => { c.beginPath(); c.moveTo(a, y); for (let x = a; x < b - 0.1; x += 4.6) c.quadraticCurveTo(x + 2.3, y + ((x - a) / 4.6 % 2 < 1 ? 3.6 : -3.6), x + 4.6, y); c.stroke(); };
      wave(22.4, 0.8, 7.5); wave(22.4, 21.4, 30.6); wave(28.4, 2, 29);
    },
    fuel: (c) => {
      c.beginPath(); c.roundRect(5, 3.4, 14.4, 25.2, 2.4); c.fill();
      c.fillStyle = '#0b101b'; c.beginPath(); c.roundRect(8.2, 7, 8, 6.8, 1); c.fill();
      c.lineWidth = 2.4; c.beginPath(); c.moveTo(19.4, 16); c.lineTo(21.6, 16); c.quadraticCurveTo(23.4, 16, 23.4, 18); c.lineTo(23.4, 22.6); c.quadraticCurveTo(23.4, 25.2, 25.6, 25.2); c.quadraticCurveTo(27.8, 25.2, 27.8, 22.6); c.lineTo(27.8, 11.6); c.lineTo(23.2, 6.8); c.stroke();
    },
    road: (c) => { c.lineWidth = 2.4; c.beginPath(); [[5, 27.5, 11.6, 5], [27, 27.5, 20.4, 5], [16, 5.4, 16, 8.6], [16, 13.6, 16, 18], [16, 23, 16, 27.5]].forEach((l) => { c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); }); c.stroke(); },
    flag: (c) => { c.lineWidth = 2.8; c.beginPath(); c.moveTo(7, 4); c.lineTo(7, 29); c.stroke(); c.beginPath(); c.moveTo(7, 5); c.lineTo(27, 5); c.lineTo(22.6, 11.4); c.lineTo(27, 18); c.lineTo(7, 18); c.closePath(); c.fill(); },
    cruise: (c) => { c.beginPath(); c.arc(15, 17.5, 11.4, Math.PI * 0.78, Math.PI * 1.98); c.stroke(); c.beginPath(); c.moveTo(15, 17.5); c.lineTo(9.6, 11.4); c.stroke(); c.beginPath(); c.moveTo(31, 8.6); c.lineTo(23.2, 9.2); c.lineTo(27.6, 15); c.closePath(); c.fill(); }
  };
  const icon = (ctx, name, x, y, s, col) => draw32(ctx, x, y, s, col, ICON[name]);

  function handset(ctx, x, y, r, bg, fg) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    const s = r / 22; ctx.scale(s, s); ctx.rotate(-0.78); ctx.strokeStyle = fg; ctx.lineCap = 'round'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 6.5, 11, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
    ctx.fillStyle = fg; box(ctx, -12.4, -2.4, 7.4, 6.6, 2); ctx.fill(); box(ctx, 5, -2.4, 7.4, 6.6, 2); ctx.fill();
    ctx.restore();
  }
  function arrow(ctx, type, x, y, s) {          // box of 64 around x, y
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 64, s / 64); if (type === 'left') ctx.scale(-1, 1);
    ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const slant = type === 'ramp' || type === 'exit';
    ctx.strokeStyle = 'rgba(255,255,255,.26)'; ctx.beginPath();
    if (slant) { ctx.moveTo(-10, 28); ctx.lineTo(-10, -28); } else { ctx.moveTo(-8, 28); ctx.lineTo(-8, -26); ctx.moveTo(-8, -8); ctx.lineTo(-29, -8); }
    ctx.stroke();
    ctx.strokeStyle = C.ink; ctx.fillStyle = C.ink; ctx.beginPath();
    if (slant) { ctx.moveTo(-10, 28); ctx.lineTo(-10, 12); ctx.quadraticCurveTo(-10, 4, -4, -2); ctx.lineTo(11, -17); }
    else { ctx.moveTo(-8, 28); ctx.lineTo(-8, 4); ctx.quadraticCurveTo(-8, -8, 4, -8); ctx.lineTo(13, -8); }
    ctx.stroke();
    ctx.beginPath();
    if (slant) { ctx.moveTo(25, -31); ctx.lineTo(23, -8); ctx.lineTo(2, -29); } else { ctx.moveTo(31, -8); ctx.lineTo(13, -23); ctx.lineTo(13, 7); }
    ctx.closePath(); ctx.lineWidth = 4; ctx.stroke(); ctx.fill();
    ctx.restore();
  }


  /* invented covers for invented songs */
  function covers() {
    const N = 256, make = (f) => { const c = document.createElement('canvas'); c.width = c.height = N; f(c.getContext('2d')); return c; };
    const grad = (g, a, b, c) => { const l = g.createLinearGradient(0, 0, N * 0.3, N); l.addColorStop(0, a); l.addColorStop(0.55, b); l.addColorStop(1, c); g.fillStyle = l; g.fillRect(0, 0, N, N); };
    return [
      make((g) => {
        grad(g, '#1d1b3a', '#3b2350', '#8d3f4d');
        [[70, 78, 30], [168, 58, 20], [196, 138, 38], [104, 176, 46], [38, 216, 16]].forEach(([x, y, r]) => {
          const q = g.createRadialGradient(x, y, r * 0.2, x, y, r * 2); q.addColorStop(0, 'rgba(255,214,140,.95)'); q.addColorStop(0.45, 'rgba(255,150,90,.55)'); q.addColorStop(1, 'rgba(255,120,80,0)');
          g.fillStyle = q; g.beginPath(); g.arc(x, y, r * 2, 0, 7); g.fill(); g.fillStyle = '#ffdca4'; g.beginPath(); g.ellipse(x, y, r * 0.62, r * 0.78, 0, 0, 7); g.fill();
        });
      }),
      make((g) => {
        grad(g, '#d9e4df', '#93bcc0', '#2f6d7d');
        g.fillStyle = '#f4efe2'; g.beginPath(); g.arc(178, 82, 34, 0, 7); g.fill();
        ['#5b97a1', '#3c7b89', '#22596a', '#123c4c'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 128 + i * 32); for (let x = 0; x <= N; x += 8) g.lineTo(x, 128 + i * 32 + 12 * Math.sin(x / 34 + i * 1.7)); g.lineTo(N, N); g.lineTo(0, N); g.fill(); });
      }),
      make((g) => {
        g.fillStyle = '#e9e4d8'; g.fillRect(0, 0, N, N);
        [['#29554a', 0, 0, 0, 170, 128, 85], ['#4c8a74', 0, 170, 128, 85, 128, 256], ['#e7a48d', 256, 0, 128, 85, 0, 0], ['#c65f4a', 256, 0, 256, 150, 128, 85], ['#9cc3ae', 128, 256, 128, 85, 256, 150], ['#1d3b38', 256, 150, 256, 256, 128, 256], ['#f1c9a8', 0, 170, 128, 256, 0, 256]].forEach((t) => { g.fillStyle = t[0]; g.beginPath(); g.moveTo(t[1], t[2]); g.lineTo(t[3], t[4]); g.lineTo(t[5], t[6]); g.fill(); });
      }),
      make((g) => {
        g.fillStyle = '#17120f'; g.fillRect(0, 0, N, N);
        for (let i = 0; i < 9; i++) { g.strokeStyle = 'rgba(' + (226 - i * 9) + ',' + (138 - i * 9) + ',' + (84 - i * 5) + ',' + (1 - i * 0.07) + ')'; g.lineWidth = 7; g.beginPath(); g.arc(44, 256, 34 + i * 25, -Math.PI / 2 - 0.2, 0.2); g.stroke(); }
      }),
      make((g) => {                                     // the radio station
        g.fillStyle = '#12343b'; g.fillRect(0, 0, N, N); g.fillStyle = g.strokeStyle = '#f0e6d2'; g.lineWidth = 15; g.lineCap = 'round';
        g.beginPath(); g.arc(128, 128, 18, 0, 7); g.fill();
        [50, 86].forEach((r) => [0, Math.PI].forEach((a) => { g.beginPath(); g.arc(128, 128, r, a - 0.72, a + 0.72); g.stroke(); }));
      })
    ];
  }

  /* ---------- the theme ---------- */
  function Theme() {
    this.k = { map: 1, card: 0, msg: 0, call: 0, turn: 0, off: 0, over: 0, cruise: 0, cold: 0, fast: 0, three: 0 };
    this.frost = new Array(14).fill(0);         // one per block of 500 revs: 1 = still too cold for it
    this.seen = null; this.openFor = 0;
    this.covers = covers(); this.backs = []; this.behind = null; this.before = null; this.blend = 1;      // behind: whose cover is behind the music
  }

  Theme.prototype.tick = function (m, dt, snap) {
    const k = this.k, step = (v, on, t) => { const to = on ? 1 : 0; return snap ? to : to > v ? Math.min(to, v + dt / t) : Math.max(to, v - dt / t); };
    const go = (n, on, t) => { k[n] = step(k[n], on, t); };
    if (this.seen === null) this.seen = m.songNew;
    if (m.songNew !== this.seen) { this.seen = m.songNew; this.openFor = 6; }
    this.openFor = snap ? 0 : Math.max(0, this.openFor - dt);
    this.blend = Math.min(1, this.blend + dt / 0.7); if (k.map === 1) this.behind = null; else if (this.behind !== m.song.art) { this.before = this.behind; this.behind = m.song.art; this.blend = this.before === null || snap ? 1 : 0; }
    const ringing = !!(m.call && m.call.t < 0);
    go('map', m.hasMap && m.boot > 1.1, 1.1);
    go('msg', !!m.message, 0.35); go('call', !!m.call, 0.3);
    go('card', (this.openFor > 0 || ringing) && !m.message && m.hasMap, 0.42);
    go('turn', m.hasMap && !!m.turn && m.boot > 1.8, 0.35);
    go('off', m.engineOff, 0.4); go('over', m.rpm > m.coldLimit + 40 && m.coldLimit < m.red, 0.18);
    go('cruise', m.cruise > 0, 0.3); go('cold', m.coldLimit < m.red, 0.6); go('fast', m.limit > 0 && m.speed > m.limit + (m.us ? 5 : 8), 0.3);
    go('three', m.speed > (k.three > 0 ? 94 : 98), 0.3);
    for (let i = 0; i < 14; i++) this.frost[i] = step(this.frost[i], i * 500 >= m.coldLimit && i * 500 < m.red, 0.9);
  };

  /* The engine lights its own panel: ice blue while the oil is cold, copper once it is warm, amber and red when too hot. */
  Theme.prototype.engineLight = function (m) {
    const w = k01((m.oilC - 20) / 60), c = w < 0.6 ? blend(ICE, SILVER, w / 0.6) : blend(SILVER, COPPER, (w - 0.6) / 0.4);
    return blend(blend(c, AMBER, Math.max((m.oilC - 118) / 5, (m.waterC - 109) / 4)), RED, Math.max((m.oilC - 127) / 4, (m.waterC - 115) / 4));
  };

  Theme.prototype.draw = function (ctx, m, dt, map) {
    this.tick(m, dt, m.snap);
    const k = this.k, txt = out3((m.boot - 1.5) / 0.5), grow = ease((m.boot - 0.1) / 0.8);
    if (map) {
      map.avoid = [[WING.out, WING.y, WING.L - WING.out, WING.h], [WING.R, WING.y, W - WING.R, WING.h]];
      if (m.turn) map.avoid.push([xr(CARD.y), CARD.y, CARD.w + CARD.h * LEAN, CARD.h]);
    }
    ctx.clearRect(0, 0, W, H);
    ctx.textBaseline = 'alphabetic';
    this.mapAlpha = ease((k.map - 0.25) / 0.75);                     // what was there leaves first, then the map comes
    if (map) map.paint(ctx, MAPFONT, this.mapAlpha, dt);
    this.shade(ctx);
    this.noMap = m.hasMap && m.boot < 4 ? 0 : 1 - ease(k.map / 0.5);  // while the car wakes up, the map simply fades in
    if (this.noMap > 0) this.quiet(ctx, m, this.noMap * txt);
    const engine = this.engineLight(m), road = blend(COPPER, AMBER, ease(k.fast));
    this.floor(ctx, road, engine, grow);
    glass(ctx, { x: WING.L, y: WING.y, w: WING.L - WING.out, h: WING.h, side: -1, run: 1, light: road, edge: WING.edge, grow });
    glass(ctx, { x: WING.R, y: WING.y, w: WING.L - WING.out, h: WING.h, side: 1, run: 1, light: engine, edge: WING.edge, grow });
    this.route(ctx, m, engine);
    this.road(ctx, m, txt);
    this.engine(ctx, m, txt, grow);
    this.foot(ctx, m, txt);
    this.bmw(ctx, m);
    this.hood(ctx);
    if (m.zones) this.zones(ctx);
  };

  /* the map runs out softly on every side: at the left and right, into the foot line, and at the top along the hood's curve */
  let soft = null;
  Theme.prototype.shade = function (ctx) {
    const M = window.MAP_RECT;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, M.x + 1, H); ctx.fillRect(M.x + M.w - 1, 0, W, H); ctx.fillRect(0, M.h - 1, W, H);
    if (!soft) {                                       // made once, for every point of the map
      soft = document.createElement('canvas'); soft.width = M.w; soft.height = M.h; const c = soft.getContext('2d'), im = c.createImageData(M.w, M.h), s = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
      for (let y = 0.5, i = 3; y < M.h; y++) for (let x = 0.5; x < M.w; x++, i += 4) { const u = Math.abs(x / M.w * 2 - 1); im.data[i] = 255 * (1 - s(x / 190) * s((M.w - x) / 190) * s((M.h - y) / 96) * s((y + 36 - 148 * u * u * u) / 124)); }
      c.putImageData(im, 0, 0);
    }
    ctx.drawImage(soft, M.x, 0);
  };

  /* the panels stand on glossy black: a short reflection of the edge and of the bottom line */
  Theme.prototype.floor = function (ctx, a, b, grow) {
    const y = WING.y + WING.h, one = (x, c) => {                 // x: lower inner corner, drawn as if on the right
      let f = ctx.createLinearGradient(x - 16, 0, x + 64, 0); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,1)');
      ctx.fillStyle = f; ctx.fillRect(x - 16, y, 80, 40); ctx.fillStyle = '#000'; ctx.fillRect(x + 63, y, W, 40);
      const deep = 24, t = WING.edge, l = deep * LEAN;
      f = ctx.createLinearGradient(0, y + 2, 0, y + deep); f.addColorStop(0, rgba(c, 0.4 * grow)); f.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = f; ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x + t, y + 2); ctx.lineTo(x + t - l, y + deep); ctx.lineTo(x - l, y + deep); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.moveTo(x + t, y + 2); ctx.lineTo(x + 330, y + 2); ctx.lineTo(x + 330, y + deep); ctx.lineTo(x + t - l, y + deep); ctx.clip();
      ctx.translate(x + t, y + 2); ctx.scale(1, 0.075); f = ctx.createRadialGradient(0, 0, 0, 0, 0, 290); f.addColorStop(0, rgba(c, 0.3 * grow)); f.addColorStop(0.5, rgba(c, 0.1 * grow)); f.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = f; ctx.fillRect(-60, 0, 400, 300); ctx.restore();
    };
    one(xr(y), b);
    ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1); one(W - xl(y), a); ctx.restore();
  };

  const sweepOf = (b) => (b < 2.3 ? Math.sin(Math.PI * k01((b - 0.75) / 1.45)) : 0);

  /* ---------- small widgets: a value on a thin line, beside a picture or under a name ---------- */
  const COL = { a: 112, b: 294, c: 1480, d: 1662, w: 166 };               // four columns, shared by the panels and the foot line
  const ROW = { panel: 595, foot: 698 };                                   // baselines of the values
  function widget(ctx, o) {                                                // x y icon name num unit col quiet w
    const c = o.col || C.ink, q = o.col || C.soft, x = o.x, y = o.y;
    if (o.icon) icon(ctx, o.icon, x - 3, y - 43, 44, q);
    if (o.name) text(ctx, o.name, x, y - 34, 22, 500, C.dim);
    value(ctx, o.num, o.unit, x + (o.icon ? 50 : -1), o.name ? y : y - 9, 33, c);      // without a name: in the middle of the picture
  }
  function rule(ctx, x, y, w, col, h) { ctx.fillStyle = col; ctx.fillRect(x, y + 11, w, h || 2.4); }
  const LINE = 'rgba(255,255,255,.3)';

  /* a temperature: large picture and number, no word. Below them a scale: cold, right, hot. The part it is in lights up. */
  function heat(ctx, o) {
    const cold = o.c < o.warm, hot = o.c >= o.max, high = o.c >= o.high, x = o.x, y = o.y + 11, w = COL.w;
    const col = o.alarm > 0.5 ? C.amber : hot ? C.red : high ? C.amber : cold ? C.ice : null;
    icon(ctx, o.icon, x - 3, o.y - 45, 48, col || C.soft); value(ctx, o.num, o.unit, x + 54, o.y - 7, 37, col || C.ink);   // three wide digits still end with the line
    const a = 0.34, b = 0.8, g = 3;
    for (const s of [[0, a, '#58b4ff', cold], [a, b, '#eef3f8', !cold && !high], [b, 1, '#ff4a3c', high]]) {
      const x0 = x + s[0] * w + (s[0] ? g / 2 : 0), x1 = x + s[1] * w - (s[1] < 1 ? g / 2 : 0);
      ctx.save(); ctx.globalAlpha *= s[3] ? 1 : 0.4; ctx.fillStyle = s[2]; ctx.fillRect(x0, y, x1 - x0, 3); ctx.restore();
    }
    const p = cold ? mix(0, a, k01((o.c - o.min) / (o.warm - o.min))) : !high ? mix(a, b, (o.c - o.warm) / (o.high - o.warm)) : mix(b, 1, k01((o.c - o.high) / (o.end - o.high)));
    const mx = x + 3 + p * (w - 12);
    ctx.fillStyle = '#04060b'; slab(ctx, mx - 5.5, y - 5.5, 12, 14); ctx.fill(); ctx.fillStyle = col || C.ink; slab(ctx, mx - 2.5, y - 5.5, 6, 14); ctx.fill();
  }

  /* left panel: speed, set speed and limit, below them range and fuel use */
  Theme.prototype.road = function (ctx, m, txt) {
    const k = this.k, fast = ease(k.fast), base = 522;
    ctx.save(); ctx.globalAlpha = txt;
    digits(ctx, String(Math.round(m.speed)), 334, base, mix(130, 106, ease(k.three)), 500, fast > 0.5 ? C.amber : C.ink);   // three digits must stay clear of BMW's side lamps
    text(ctx, m.us ? 'mph' : 'km/h', 347, base, 27, 500, C.dim);
    this.sign(ctx, m, txt);
    const low = m.fuel < 0.13, y = ROW.panel;
    widget(ctx, { x: COL.a, y, icon: 'fuel', num: String(Math.round(m.range)), unit: m.us ? 'mi' : 'km', col: low ? C.amber : null });
    rule(ctx, COL.a, y, COL.w, 'rgba(255,255,255,.2)', 3); rule(ctx, COL.a, y, COL.w * k01(m.fuel), low ? C.amber : C.ink, 3);
    widget(ctx, { x: COL.b, y, num: m.eco, unit: m.us ? 'mpg' : 'l/100 km' }); rule(ctx, COL.b, y, 154, 'rgba(255,255,255,.2)', 3);
    if (k.cruise > 0) {                                                    // over the unit, which is its own as well
      ctx.globalAlpha = txt * ease(k.cruise); icon(ctx, 'cruise', 344, 424, 44, C.green); value(ctx, String(m.cruise), '', 347, 491, 33, C.green);
    }
    ctx.restore();
  };

  Theme.prototype.sign = function (ctx, m, txt) {
    if (!m.limit) return;
    const p = 1 + 0.12 * Math.sin(Math.PI * k01(this.k.fast)) * (this.k.fast < 1 ? 1 : 0), ink = '#15191e';
    ctx.save(); ctx.globalAlpha = txt * 0.95; ctx.translate(m.us ? 456 : 459, 468); ctx.scale(p, p);
    if (m.us) {
      ctx.fillStyle = '#e6eaed'; box(ctx, -31, -39, 62, 78, 8); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = 2.2; box(ctx, -27.6, -35.6, 55.2, 71.2, 5.6); ctx.stroke();
      text(ctx, 'SPEED', 0, -20, 14, 700, ink, 'center'); text(ctx, 'LIMIT', 0, -6, 14, 700, ink, 'center'); text(ctx, String(m.limit), 0, 27, 38, 700, ink, 'center');
    } else {
      ctx.fillStyle = '#e6eaed'; ctx.beginPath(); ctx.arc(0, 0, 37, 0, 7); ctx.fill();
      ctx.strokeStyle = '#d8231c'; ctx.lineWidth = 8.2; ctx.beginPath(); ctx.arc(0, 0, 31.8, 0, 7); ctx.stroke();
      text(ctx, String(m.limit), 0, 12.5, m.limit > 99 ? 29 : 35, 600, ink, 'center');
    }
    ctx.restore();
  };

  /* right panel: revs as a leaning bar of blocks, below them the two temperatures that decide how many of them are free */
  Theme.prototype.engine = function (ctx, m, txt, grow) {
    const R = REV, k = this.k, live = 1 - 0.6 * ease(k.off), over = ease(k.over), sw = sweepOf(m.boot), G = 4;
    const rpm = (m.boot < 2.3 ? sw * m.top : m.rpm) / 1000, lim = m.coldLimit / 1000, red = m.red / 1000, top = m.top / 1000, n = Math.round(top / R.step);
    const at = (v) => R.x + v * R.u;
    const mid = at((Math.min(lim, red - R.step) + red) / 2) + R.h * LEAN / 2;
    this.frostX = this.frostX && !m.snap ? this.frostX + (mid - this.frostX) * (1 - Math.exp(-(m.dt || 0) / 0.3)) : mid;
    ctx.save(); ctx.globalAlpha = grow;
    for (let i = 0; i < n; i++) {
      const a = i * R.step, b = a + R.step, w = R.step * R.u - G, x = at(a) + G / 2, seen = ease(grow * 2.2 - i / n), ice = ease(this.frost[i]), hot = a >= red - 0.001;
      if (seen <= 0) continue;
      ctx.globalAlpha = seen * live;
      let f = ctx.createLinearGradient(0, R.y, 0, R.y + R.h);
      if (hot) { f.addColorStop(0, 'rgba(235,48,38,.95)'); f.addColorStop(1, 'rgba(150,22,18,.85)'); } else { f.addColorStop(0, 'rgba(200,215,235,.17)'); f.addColorStop(1, 'rgba(160,180,210,.07)'); }
      ctx.fillStyle = f; slab(ctx, x, R.y, w, R.h); ctx.fill();
      if (ice > 0) {                            // frosted: stay out of it until the oil is warmer
        f = ctx.createLinearGradient(0, R.y, 0, R.y + R.h); f.addColorStop(0, rgba(ICE, 0.72 * ice)); f.addColorStop(0.5, rgba([88, 164, 232], 0.42 * ice)); f.addColorStop(1, rgba([60, 128, 200], 0.24 * ice));
        ctx.fillStyle = f; slab(ctx, x, R.y, w, R.h); ctx.fill();
      }
      const part = k01((rpm - a) / R.step);
      if (part > 0) {                           // brighter towards the front, like BMW's power bar
        const near = Math.pow(k01((b - 0.1) / Math.max(rpm, 0.5)), 1.5), lit = mix(0.26, 0.98, near), late = a >= lim - 0.001 && lim < red;
        const c = hot ? RED : late ? blend(WHITE, AMBER, over) : WHITE;
        f = ctx.createLinearGradient(0, R.y, 0, R.y + R.h); f.addColorStop(0, rgba(c, lit)); f.addColorStop(1, rgba(blend(c, [60, 74, 96], 0.42), lit));
        ctx.fillStyle = f; slab(ctx, x, R.y, part >= 1 ? w : Math.max(0, part * R.step * R.u - G / 2), R.h); ctx.fill();
      }
    }
    if (k.cold > 0 && this.frostX) {            // one snowflake in the middle of the frosted part
      ctx.globalAlpha = ease(k.cold) * live * txt * (1 - over) * (1 - ease(k.off)); icon(ctx, 'flake', this.frostX - 13, R.y + R.h / 2 - 13, 26, '#eaf6ff');
    }
    if (rpm > 0.02 && m.boot > 0.7) {           // the front edge stands a little proud of the bar: this is the needle
      const e = 8, c = over > 0.5 ? AMBER : rpm > red ? RED : WHITE;
      ctx.globalAlpha = live; ctx.save(); ctx.shadowColor = rgba(c, 0.8); ctx.shadowBlur = 14; ctx.fillStyle = rgba(c, 1);
      slab(ctx, at(rpm) - 3 - e * LEAN, R.y - e, 6, R.h + 2 * e); ctx.fill(); ctx.restore();
    }
    for (let v = 1; v <= top; v++) {
      const cold = v > lim + 0.01 && lim < red, on = k01((rpm - v + 0.35) / 0.35);
      ctx.globalAlpha = ease(grow * 2.2 - v / top) * live * (cold || v > red ? 0.9 : mix(0.62, 1, on));
      text(ctx, String(v), at(v) - 7, 441, 27, 500, v > red ? '#ff7568' : cold ? C.ice : C.ink, 'center', true);
    }
    ctx.globalAlpha = txt * ease(k.off);        // engine off at a light: zero revs on purpose
    if (k.off > 0) text(ctx, m.word || 'READY', at(top / 2) + R.h * LEAN / 2, R.y + 42, 37, 500, m.word === 'OFF' ? C.soft : C.green, 'center', true);
    ctx.globalAlpha = txt;
    const deg = (c) => String(Math.round(m.us ? c * 1.8 + 32 : c)), u = m.us ? '°F' : '°C', y = ROW.panel;
    heat(ctx, { x: COL.c, y, icon: 'oil', num: deg(m.oilC), unit: u, c: m.oilC, min: -10, warm: 79, high: 122, max: 130, end: 138, alarm: over });
    heat(ctx, { x: COL.d, y, icon: 'water', num: deg(m.waterC), unit: u, c: m.waterC, min: -10, warm: 72, high: 112, max: 118, end: 124, alarm: 0 });
    ctx.restore();
  };

  /* next turn and arrival: a glass card on the same leaning line as the right panel */
  Theme.prototype.route = function (ctx, m, light) {
    const t = m.turn || this.lastTurn; if (m.turn) this.lastTurn = m.turn;
    const K = ease(this.k.turn); if (!t || K < 0.01) return;
    const near = k01(1 - t.d / (t.big ? 800 : 320)), dy = -14 * (1 - K), y = CARD.y + dy, x = xr(CARD.y), w = CARD.w, h = CARD.h, mid = 99;
    ctx.save(); ctx.globalAlpha = K;
    glass(ctx, { x, y, w, h, side: 1, run: 0, light, edge: 9 });
    ctx.fillStyle = 'rgba(75,150,255,.24)'; slab(ctx, x + 9, y + 1.4, Math.max(0, (w - 14) * near), mid); ctx.fill();        // fills up as the turn comes closer
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(x + 11 + mid * LEAN, y + mid + 1, w - 12, 1.4);
    arrow(ctx, t.type, x + 72, y + 52, 62);
    const p = t.dist.split(' '), tx = x + 120;
    value(ctx, p[0], p[1], tx, y + 48, 44, C.ink);
    let rx = tx + 1;
    if (t.exit) { const s = 'EXIT ' + t.exit, bw = wide(ctx, s, 22, 600) + 16; ctx.fillStyle = '#1c7a47'; box(ctx, rx, y + 60, bw, 28, 5); ctx.fill(); text(ctx, s, rx + 8, y + 82, 22, 600, '#fff'); rx += bw + 10; }
    ctx.font = face(27, 500); text(ctx, fit(ctx, t.road, x + w + 12 - rx), rx, y + 84, 27, 500, C.soft);
    icon(ctx, 'flag', x + 68, y + 113, 25, C.soft); text(ctx, m.eta.at, x + 97, y + 135, 27, 500, C.ink, 'left', true);
    text(ctx, m.eta.left, x + w + h * LEAN - 32, y + 135, 24, 500, C.dim, 'right');
    ctx.restore();
  };

  function cover(ctx, img, x, y, s, r) { ctx.save(); box(ctx, x, y, s, s, r); ctx.clip(); ctx.drawImage(img, x, y, s, s); ctx.restore(); ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 1.2; box(ctx, x + 0.6, y + 0.6, s - 1.2, s - 1.2, r); ctx.stroke(); }
  const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  /* foot line: outside temperature, mileage, song or call, time. BMW keeps its own gear window. */
  Theme.prototype.foot = function (ctx, m, txt) {
    const k = this.k, y = ROW.foot, icy = m.outC <= 3, w = COL.w;
    ctx.save(); ctx.globalAlpha = txt;
    widget(ctx, { x: COL.a, y, icon: icy ? 'flake' : 'outside', num: String(Math.round(m.us ? m.outC * 1.8 + 32 : m.outC)), unit: m.us ? '°F' : '°C', col: icy ? C.ice : null });
    rule(ctx, COL.a, y, w, icy ? C.ice : LINE);
    const far = m.mileage.toLocaleString('en-US'); widget(ctx, { x: 296, y, icon: 'road', num: far, unit: m.us ? 'mi' : 'km' }); rule(ctx, 296, y, far.length > 6 ? 258 : 226, LINE);
    widget(ctx, { x: COL.d, y, name: m.date, num: m.clock, unit: '' }); rule(ctx, COL.d, y, w, LINE);
    const show = txt * (1 - ease(k.msg));
    if (show > 0.01) {
      if (m.hasMap || this.mapAlpha > 0.5) this.song(ctx, m, show * this.mapAlpha);
      if (this.noMap > 0) {
        ctx.globalAlpha = show * this.noMap;
        const s = [['Trip', m.trip, m.us ? 'mi' : 'km'], ['Driving time', m.tripTime, 'min']];
        s.forEach((p, i) => { const x = 650 + i * 180; widget(ctx, { x, y, name: p[0], num: p[1], unit: p[2] }); rule(ctx, x, y, 154, LINE); });
      }
    }
    ctx.restore();
  };

  const LINEY = ROW.foot + 11;
  Theme.prototype.song = function (ctx, m, alpha) {
    const e = ease(this.k.card), callK = this.k.call > 0.5, X = 646, Y = mix(LINEY - 60, 554, e), w = 484, h = 158;
    ctx.save(); ctx.globalAlpha = alpha;
    if (e > 0) { ctx.save(); ctx.globalAlpha = alpha * e; glass(ctx, { x: X - 6, y: Y, w, h, side: 1, run: 0, light: COPPER, edge: 9 }); ctx.restore(); }
    const cs = mix(54, 104, e), cx = mix(X, X + 58, e), cy = mix(650, Y + 24, e), tx = cx + cs + mix(16, 22, e), right = mix(1174, X + w + 20, e);
    const talk = callK && !!m.call; let a, c, p = null;
    if (talk) {
      const r = cs / 2, live = m.call.t >= 0;
      if (!live) { const q = (performance.now() / 1400) % 1; ctx.save(); ctx.globalAlpha = alpha * (1 - q) * 0.7; ctx.strokeStyle = C.green; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx + r, cy + r, r * (0.72 + 0.4 * q), 0, 7); ctx.stroke(); ctx.restore(); }
      handset(ctx, cx + r, cy + r, r * mix(0.92, 0.74, e), '#23a35a', '#fff');
      a = m.call.name; c = live ? mmss(m.call.t) : 'Incoming call';
    } else {
      const s = m.song;
      ctx.save(); if (!m.playing) ctx.globalAlpha = alpha * 0.55; cover(ctx, this.covers[s.art], cx, cy, cs, mix(5, 8, e)); ctx.restore();
      if (!m.playing) { ctx.fillStyle = '#fff'; const q = cs / 44; ctx.fillRect(cx + 15 * q, cy + 13 * q, 5 * q, 18 * q); ctx.fillRect(cx + 24 * q, cy + 13 * q, 5 * q, 18 * q); }
      a = s.title; c = s.artist; if (s.len) p = s.at / s.len;
    }
    const s1 = mix(29, 35, e), s2 = mix(24, 27, e);
    ctx.font = face(s1, 500); text(ctx, fit(ctx, a, right - tx), tx, mix(673, Y + 60, e), s1, 500, m.playing || callK ? C.ink : C.soft);
    ctx.font = face(s2, 400); text(ctx, fit(ctx, c, right - tx), tx, mix(700, Y + 95, e), s2, 400, C.dim);
    const px = mix(X, tx, e), pw = right - px, py = mix(LINEY, Y + 118, e);
    ctx.fillStyle = talk ? rgba([61, 220, 132], 0.9 * (1 - e)) : 'rgba(255,255,255,.2)'; ctx.fillRect(px, py, pw, 3); if (p !== null) { ctx.fillStyle = rgba(COPPER, m.playing ? 1 : 0.55); ctx.fillRect(px, py, Math.max(3, pw * k01(p)), 3); }
    ctx.restore();
  };

  /* the cover behind the music: its middle, blurred, dimmed, and running out like the map, only softer. The car makes it the
   * same way (backdrop.js, BACKDROP in shaders.js) */
  function backdrop(img) {
    const w = 204, h = 82, n = w * h, M = window.MAP_RECT, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h;
    g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, img.height * (0.5 - h / w / 2), img.width, img.height * h / w, 0, 0, w, h);
    const im = g.getImageData(0, 0, w, h), at = (v, a, b) => Math.min(b, Math.max(a, v)), s = (t) => { t = k01(t); return t * t * (3 - 2 * t); }, light = (p, i) => p[i] * 0.2126 + p[i + 1] * 0.7152 + p[i + 2] * 0.0722; let a = Float32Array.from(im.data);
    for (let k = 0; k < 6; k++) { const b = new Float32Array(n * 4); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++) for (let q = 0; q < 4; q++, i++) for (let d = -2; d < 3; d++) b[i] += a[((k % 2 ? at(y + d, 0, h - 1) : y) * w + (k % 2 ? x : at(x + d, 0, w - 1))) * 4 + q] / 5; a = b; }
    let sum = 0; for (let i = 0; i < n; i++) sum += light(a, i * 4); const all = Math.min(1.1, 0.42 / Math.max(0.01, sum / n / 255));
    for (let i = 0; i < n; i++) {
      const x = (i % w + 0.5) / w, px = x * M.w, py = (Math.floor(i / w) + 0.5) / h * M.h, u = Math.abs(x * 2 - 1), y = light(a, i * 4), v = Math.max(0.001, y / 255 * all), dim = all * 0.54 * (1 - Math.exp(-v / 0.54)) / v, dx = (px - 816) / 520, dy = (py - 300) / 230;
      const k = dim * s(px / 280) * s((M.w - px) / 280) * s((M.h - py) / 150) * s((py + 36 - 148 * u * u * u) / 150) * (1 - 0.5 * Math.exp(-1.2 * (dx * dx + dy * dy))); for (let q = 0; q < 3; q++) im.data[i * 4 + q] = (y + (a[i * 4 + q] - y) * 1.3) * k;
    }
    g.putImageData(im, 0, 0); return c;
  }

  /* no phone yet: the middle shows what is playing, large. A song has its progress below, a station or a call is two lines. */
  Theme.prototype.quiet = function (ctx, m, a) {
    if (a < 0.01) return;
    const s = m.song, call = m.call, bar = !call && s.len > 0, y = 168, S = 226, room = 440;
    const big = call ? call.name : s.title, small = call ? (call.t < 0 ? 'Incoming call' : mmss(call.t)) : s.artist;
    const w = bar ? room : Math.min(room, Math.max(wide(ctx, big, 48, 500), wide(ctx, call ? 'Incoming call' : small, 32, 400)));
    const x = 960 - (S + 40 + w) / 2, tx = x + S + 40, d = bar ? 0 : 22;
    ctx.save();
    if (!call) {
      const M = window.MAP_RECT, put = (art, k) => { ctx.globalAlpha = a * k * (m.playing ? 1 : 0.5); ctx.drawImage(this.backs[art] || (this.backs[art] = backdrop(this.covers[art])), M.x, M.y, M.w, M.h); };
      ctx.imageSmoothingQuality = 'high'; if (this.blend < 1) put(this.before, 1); put(this.behind, ease(this.blend));
    }
    ctx.globalAlpha = a;
    if (call) handset(ctx, x + S / 2, y + S / 2, 84, '#23a35a', '#fff'); else cover(ctx, this.covers[s.art], x, y, S, 10);
    ctx.font = face(48, 500); text(ctx, fit(ctx, big, room), tx, y + 82 + d, 48, 500, C.ink);
    ctx.font = face(32, 400); text(ctx, fit(ctx, small, room), tx, y + 128 + d, 32, 400, call ? C.dim : C.soft);
    if (bar) {
      ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(tx, y + 170, w, 4); ctx.fillStyle = rgba(COPPER, 1); ctx.fillRect(tx, y + 170, Math.max(4, w * k01(s.at / s.len)), 4);
      text(ctx, mmss(s.at), tx, y + 210, 25, 500, C.soft, 'left', true); text(ctx, '-' + mmss(Math.max(0, s.len - s.at)), tx + w, y + 210, 25, 500, C.soft, 'right', true);
    }
    if (!call) text(ctx, 'Waiting for your phone', 960, 520, 27, 400, C.soft, 'center');
    ctx.restore();
  };

  /* what BMW's own cluster draws. In the prototype it only stands here to show that it has room. */
  Theme.prototype.bmw = function (ctx, m) {
    const on = (performance.now() / 380) % 2 < 1;
    ctx.save();
    ctx.fillStyle = '#000'; ctx.fillRect(1190, 660, 260, 60);
    if (m.boot > 0.4) { plain(ctx, m.mode, 1206, 700, 24, 500, '#b9c1c9', 'left', BMWFONT); plain(ctx, m.letter, 1426, 704, 40, 500, '#fff', 'right', BMWFONT); }
    if (m.blink && on) {
      const s = m.blink === 'left' ? -1 : 1, x = m.blink === 'left' ? 833 : 1087, y = 154;
      ctx.fillStyle = '#2fd45f'; ctx.beginPath(); ctx.moveTo(x + s * 27, y); ctx.lineTo(x + s * 3, y - 21); ctx.lineTo(x + s * 3, y - 9); ctx.lineTo(x - s * 24, y - 9); ctx.lineTo(x - s * 24, y + 9); ctx.lineTo(x + s * 3, y + 9); ctx.lineTo(x + s * 3, y + 21); ctx.fill();
    }
    if (m.belt) {
      ctx.fillStyle = ctx.strokeStyle = '#ff2b20'; ctx.lineCap = 'round'; const x = 606, y = 681;
      ctx.beginPath(); ctx.arc(x, y - 12, 5.4, 0, 7); ctx.fill(); ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x, y - 1); ctx.lineTo(x, y + 9); ctx.stroke(); ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(x - 11, y - 5); ctx.lineTo(x + 11, y + 14); ctx.stroke();
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 10, y + 16); ctx.lineTo(x + 10, y + 16); ctx.stroke();
    }
    const q = ease(this.k.msg);
    if (q > 0.01) {
      ctx.globalAlpha = q; ctx.fillStyle = '#000'; box(ctx, 632, 720 - 118 * q, 548, 140, 22); ctx.fill();
      ctx.strokeStyle = '#f7a600'; ctx.lineWidth = 4.5; ctx.lineCap = ctx.lineJoin = 'round';
      const x = 688, y = 660; ctx.beginPath(); ctx.moveTo(x - 17, y + 20); ctx.bezierCurveTo(x - 34, y - 4, x - 22, y - 24, x - 20, y - 24); ctx.moveTo(x + 17, y + 20); ctx.bezierCurveTo(x + 34, y - 4, x + 22, y - 24, x + 20, y - 24); ctx.moveTo(x - 17, y + 20); ctx.lineTo(x + 17, y + 20); ctx.moveTo(x, y - 14); ctx.lineTo(x, y + 2); ctx.moveTo(x, y + 10.5); ctx.lineTo(x, y + 11); ctx.stroke();
      plain(ctx, 'Tire pressure low', 744, 654, 31, 500, '#fff', 'left', BMWFONT); plain(ctx, 'Check tires at the next stop.', 744, 690, 25, 400, '#b9c1c9', 'left', BMWFONT);
    }
    ctx.restore();
  };

  Theme.prototype.hood = function (ctx) {
    const path = (dy) => { ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(-4, HOOD[0][1] + dy); for (let i = 0; i < HOOD.length; i++) { const p = HOOD[i], q = HOOD[i + 1]; if (q) ctx.quadraticCurveTo(p[0], p[1] + dy, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + dy); else ctx.lineTo(p[0] + 4, p[1] + dy); } ctx.lineTo(W + 4, -4); ctx.closePath(); };
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
    path(0); ctx.fillStyle = '#0b0c0e'; ctx.fill(); ctx.restore();
    const edge = (x0, y0, x1, y1, r) => { const f = ctx.createLinearGradient(x0, y0, x1, y1); f.addColorStop(0, 'rgba(11,12,14,1)'); f.addColorStop(1, 'rgba(11,12,14,0)'); ctx.fillStyle = f; ctx.fillRect(r[0], r[1], r[2], r[3]); };
    edge(0, 0, 60, 0, [0, 0, 60, H]); edge(W, 0, W - 60, 0, [W - 60, 0, 60, H]); edge(0, H, 0, H - 10, [0, H - 10, W, 10]);
  };

  Theme.prototype.zones = function (ctx) {
    ctx.save(); ctx.setLineDash([9, 7]); ctx.lineWidth = 2.2;
    const col = '#ff8ad8', z = (r, s, x, y, al) => { ctx.strokeStyle = col; ctx.fillStyle = 'rgba(255,138,216,.13)'; ctx.fillRect(r[0], r[1], r[2], r[3]); ctx.strokeRect(r[0] + 1, r[1] + 1, r[2] - 2, r[3] - 2); if (s) { const w = wide(ctx, s, 22, 600), bx = al === 'right' ? x - w : al === 'center' ? x - w / 2 : x; ctx.fillStyle = 'rgba(10,6,12,.86)'; box(ctx, bx - 8, y - 22, w + 16, 30, 7); ctx.fill(); text(ctx, s, bx, y, 22, 600, col); } };
    z(ZONES.gear, 'BMW gear and mode', 1320, 648, 'center'); z(ZONES.belts, 'Seat-belt lamps', 486, 648, 'right');
    z(ZONES.message, 'BMW messages', 910, 594, 'center');
    z(ZONES.lampsL, 'Warning lamps', 12, 266); z(ZONES.lampsR, 'Warning lamps', 1908, 246, 'right');
    z(ZONES.arrowL, '', 0, 0); z(ZONES.arrowR, 'Turn signals', 960, 162, 'center');
    const M = window.MAP_RECT; ctx.strokeStyle = '#7ee0c3'; ctx.strokeRect(M.x, 2, M.w, M.h - 2);
    text(ctx, 'Phone map, 1632 × 656', 960, 52, 22, 600, '#7ee0c3', 'center');
    ctx.restore();
  };

  /* share of the visible screen where nothing of ours covers the map */
  Theme.prototype.share = function (card) {
    const M = window.MAP_RECT; let seen = 0, free = 0;
    for (let x = 4; x < W; x += 8) for (let y = 4; y < H; y += 8) {
      if (y < hoodY(x)) continue; seen++;
      if (x < M.x + 40 || x > M.x + M.w - 40 || y > 636) continue;
      if (y > WING.y - 4 && (x < xl(y) + 4 || x > xr(y) - 4)) continue;
      if (card && y > CARD.y && y < CARD.y + CARD.h && x > xr(y) && x < xr(y) + CARD.w) continue;
      free++;
    }
    return free / seen;
  };

  window.Theme = Theme;
  window.CLUSTER = { W, H, HOOD, ZONES, WING, FACE, C, face, REV, LEAN, COPPER, RED, WHITE, MAPFONT, glass, slab, text, value, wide, blend, rgba };
})();
