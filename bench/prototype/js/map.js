/* The map in this prototype is a stand-in, drawn here from an invented town.
 * In the car this picture comes from the phone (CarPlay), so nothing in this file is part of the theme.
 * Its size and place are real: 1632 x 656 px, starting at x 144 on the 1920 x 720 cluster. */
(function () {
  'use strict';

  const MAP = { x: 144, y: 0, w: 1632, h: 656 };
  const PUCK = { x: 816, y: 498 };          // where the car sits, in map pixels
  const FOV = 40 * Math.PI / 180;
  const F = (MAP.h / 2) / Math.tan(FOV / 2);  // focal length in map pixels

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* The town is laid out on a grid and then bent a little, so nothing looks ruled. */
  function warp(u, v) {
    return [
      u + 46 * Math.sin(v / 520 + 0.6) + 20 * Math.sin(v / 230 + u / 900),
      v + 40 * Math.sin(u / 610 - 0.4) + 16 * Math.sin(u / 260 + v / 700)
    ];
  }

  const VERT = [
    [-1500, 'Orchard St'], [-1385, 'Pine St'], [-1270, 'Cedar St'], [-1150, 'Grant Ave', 1], [-1035, 'Walnut St'],
    [-925, 'Spruce St'], [-830, 'Vine St'], [-735, 'Mott St'], [-640, 'Mill Rd', 1], [-535, 'Quincy St'],
    [-430, 'Fulton St'], [-320, 'Canal St'], [-210, 'Oak Ave', 1], [-100, 'Birch St'], [10, 'Jay St'],
    [125, 'Union Ave', 1], [240, 'Park Pl'], [350, 'Cross St'], [460, 'Lake St'], [570, 'Garden St'], [680, 'Dean St'],
    [1010, 'Shore Dr'], [1125, 'Bay St'], [1240, 'Linden Ave', 1], [1355, 'Hill St'], [1470, 'West St']
  ];
  const HORZ = [
    [-1480, '2nd St'], [-1370, '3rd St'], [-1260, '4th St'], [-1150, '5th St'], [-760, 'River Rd', 1], [-650, '8th St'],
    [-540, '9th St'], [-430, '10th St'], [-320, 'Main St', 1], [-210, '12th St'], [-80, '13th St'], [60, 'Elm St'],
    [170, '15th St'], [280, '16th St'], [390, '17th St'], [500, '18th St'], [610, '19th St'], [720, 'Harbor Ave', 1],
    [830, '21st St'], [940, '22nd St'], [1050, '23rd St'], [1160, 'Crescent Ave', 1], [1270, '25th St'], [1380, '26th St'],
    [1490, '27th St']
  ];
  const HWY = { south: 868, north: 898 };
  const PARK = { u0: 240, u1: 570, v0: 170, v1: 500 };
  const RIVER = { v0: -1030, v1: -850 };

  /* The drive: one closed loop. r = corner radius in metres. */
  const LEGS = [
    { u: -640, v: -560 },
    { u: -640, v: 60, r: 14, turn: 'right', road: 'Elm St', mph: 30 },
    { u: -210, v: 60, r: 14, turn: 'left', road: 'Oak Ave', mph: 25 },
    { u: -210, v: 720, r: 16, turn: 'right', road: 'Harbor Ave', mph: 35 },
    { u: 868, v: 720, r: 150, turn: 'ramp', road: 'Route 9 South', mph: 45 },
    { u: 868, v: -760, r: 190, turn: 'exit', road: 'River Rd', exit: '14', mph: 65 },
    { u: -640, v: -760, r: 14, turn: 'right', road: 'Mill Rd', mph: 40 },
    { u: -640, v: -560, mph: 30 }
  ];

  function buildRoute() {
    const grid = [], marks = [];
    const push = (u, v, leg) => grid.push([u, v, leg]);
    let pu = LEGS[0].u, pv = LEGS[0].v;
    push(pu, pv, 1);
    for (let i = 1; i < LEGS.length; i++) {
      const c = LEGS[i], n = LEGS[i + 1];
      const dl = Math.hypot(c.u - pu, c.v - pv), dx = (c.u - pu) / dl, dy = (c.v - pv) / dl;
      const cut = c.r || 0, end = dl - cut;
      for (let d = 10; d < end; d += 10) push(pu + dx * d, pv + dy * d, i);
      const au = pu + dx * end, av = pv + dy * end;
      push(au, av, i);
      if (n && c.r) {
        const nl = Math.hypot(n.u - c.u, n.v - c.v), ex = (n.u - c.u) / nl, ey = (n.v - c.v) / nl;
        marks.push({ at: grid.length - 1, leg: i });
        const steps = Math.max(8, Math.round(c.r / 5));
        const ox = au + ex * c.r, oy = av + ey * c.r;     // arc centre
        for (let k = 1; k <= steps; k++) {
          const t = (k / steps) * Math.PI / 2;
          push(ox - ex * c.r * Math.cos(t) + dx * c.r * Math.sin(t), oy - ey * c.r * Math.cos(t) + dy * c.r * Math.sin(t), k > steps / 2 ? i + 1 : i);
        }
        pu = c.u + ex * c.r; pv = c.v + ey * c.r;
      } else { pu = c.u; pv = c.v; }
    }
    // bend, then resample every 2 m
    const raw = grid.map((g) => { const w = warp(g[0], g[1]); return [w[0], w[1], g[2]]; });
    const cum = [0];
    for (let i = 1; i < raw.length; i++) cum[i] = cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]);
    const len = cum[cum.length - 1], n = Math.floor(len / 2), step = len / n;
    const X = new Float32Array(n), Y = new Float32Array(n), leg = new Uint8Array(n);
    for (let i = 0, j = 0; i < n; i++) {
      const s = i * step;
      while (cum[j + 1] < s) j++;
      const t = (s - cum[j]) / (cum[j + 1] - cum[j] || 1);
      X[i] = raw[j][0] + (raw[j + 1][0] - raw[j][0]) * t;
      Y[i] = raw[j][1] + (raw[j + 1][1] - raw[j][1]) * t;
      leg[i] = raw[j][2];
    }
    const H = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = (i - 3 + n) % n, b = (i + 3) % n;
      H[i] = Math.atan2(X[b] - X[a], Y[b] - Y[a]);
    }
    const turns = marks.map((m) => {
      const c = LEGS[m.leg];
      return { s: cum[m.at] + (c.r < 40 ? c.r * 0.8 : 0), type: c.turn, road: c.road, exit: c.exit || '', big: c.r > 40, leg: m.leg };
    });
    return { X, Y, H, leg, n, step, len, turns, legs: LEGS };
  }

  /* ---------- geometry ---------- */
  const M = { block: 0, park: 1, water: 2, casing: 3, local: 4, main: 5, hwy: 6, ramp: 7, wallA: 8, wallB: 9, roof: 10, route: 11, routeEdge: 12, hwyCasing: 13, path: 14 };

  function buildGeometry(route) {
    const out = [], ranges = {};
    const R = rng(11);
    const vtx = (x, y, z, nx, ny, m, s) => out.push(x, y, z, nx, ny, m, s);
    const begin = () => out.length / 7;
    const mark = (name, from) => { ranges[name] = [from, out.length / 7 - from]; };

    const tri = (a, b, c, z, m) => { vtx(a[0], a[1], z, 0, 0, m, 0); vtx(b[0], b[1], z, 0, 0, m, 0); vtx(c[0], c[1], z, 0, 0, m, 0); };
    function gridPoly(pts, m) {                     // convex, edges subdivided so they follow the bend
      const w = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 30));
        for (let k = 0; k < n; k++) w.push(warp(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n));
      }
      for (let i = 1; i < w.length - 1; i++) tri(w[0], w[i], w[i + 1], 0, m);
    }
    function ribbon(P, half, m, withS) {            // P in world metres; the width is applied in the shader
      const n = P.length;
      let prev = null;
      for (let i = 0; i < n; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)];
        let dx = b[0] - a[0], dy = b[1] - a[1];
        const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        const cur = [P[i][0], P[i][1], -dy * half, dx * half, withS ? P[i][2] : 0];
        if (prev) {
          vtx(prev[0], prev[1], 0, prev[2], prev[3], m, prev[4]); vtx(prev[0], prev[1], 0, -prev[2], -prev[3], m, prev[4]); vtx(cur[0], cur[1], 0, cur[2], cur[3], m, cur[4]);
          vtx(cur[0], cur[1], 0, cur[2], cur[3], m, cur[4]); vtx(prev[0], prev[1], 0, -prev[2], -prev[3], m, prev[4]); vtx(cur[0], cur[1], 0, -cur[2], -cur[3], m, cur[4]);
        }
        prev = cur;
      }
    }
    function line(u0, v0, u1, v1) {
      const n = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / 22)), P = [];
      for (let k = 0; k <= n; k++) P.push(warp(u0 + (u1 - u0) * k / n, v0 + (v1 - v0) * k / n));
      return P;
    }
    function arc(cu, cv, r, a0, a1) {
      const n = Math.max(6, Math.round(Math.abs(a1 - a0) * r / 9)), P = [];
      for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; P.push(warp(cu + r * Math.cos(a), cv + r * Math.sin(a))); }
      return P;
    }

    // streets, cut where the river, the park and the highway are
    const local = [], main = [], hwy = [], ramp = [];
    const inPark = (u, v) => u > PARK.u0 + 1 && u < PARK.u1 - 1 && v > PARK.v0 + 1 && v < PARK.v1 - 1;
    const onRoute = (u, v) => (u === -640) || (v === 60 && u > -640 && u < -210) || (u === -210 && v > 60 && v < 720) || v === 720 || v === -760;
    for (const [u, , big] of VERT) {
      for (let j = 0; j < HORZ.length - 1; j++) {
        const a = HORZ[j][0], b = HORZ[j + 1][0], mid = (a + b) / 2, overRiver = a === -1150;
        if (big) { main.push(line(u, a, u, b)); continue; }
        if (overRiver) { local.push(line(u, a, u, -1050)); local.push(line(u, b, u, -835)); continue; }
        if (inPark(u, mid)) continue;
        if (!onRoute(u, mid) && R() < 0.13) continue;
        local.push(line(u, a, u, b));
      }
    }
    for (const [v, , big] of HORZ) {
      for (let i = 0; i < VERT.length - 1; i++) {
        const a = VERT[i][0], b = VERT[i + 1][0], mid = (a + b) / 2, overHwy = a === 680;
        if (big) { main.push(line(a, v, b, v)); continue; }
        if (overHwy) { local.push(line(a, v, 790, v)); local.push(line(975, v, b, v)); continue; }
        if (inPark(mid, v)) continue;
        if (!onRoute(mid, v) && R() < 0.13) continue;
        local.push(line(a, v, b, v));
      }
    }
    hwy.push(line(HWY.south, 1600, HWY.south, -1600), line(HWY.north, -1600, HWY.north, 1600));
    const q = Math.PI / 2;
    ramp.push(arc(718, 570, 150, q, 0), arc(678, -570, 190, 0, -q));                         // the two on the route
    ramp.push(arc(1048, 570, 150, 2 * q, q), arc(1088, -570, 190, -q, -2 * q));              // their twins on the other side
    ramp.push(arc(728, 860, 140, 0, -q), arc(1038, 860, 140, 3 * q, 2 * q));

    // blocks and buildings
    let from = begin();
    const lots = [];
    for (let i = 0; i < VERT.length - 1; i++) for (let j = 0; j < HORZ.length - 1; j++) {
      let u0 = VERT[i][0], u1 = VERT[i + 1][0], v0 = HORZ[j][0], v1 = HORZ[j + 1][0];
      if (u0 === 680) { // beside the highway: only a strip at the left
        u1 = 790;
        if (v0 > 480 && v0 < 860) continue;
        if (v0 < -540 && v0 > -800) continue;
      }
      if (v0 === -1150) { v1 = -1060; }
      if (inPark((u0 + u1) / 2, (v0 + v1) / 2)) continue;
      const iu0 = VERT[i][2] ? 13 : 9, iu1 = VERT[i + 1][2] ? 13 : 9, iv0 = HORZ[j][2] ? 13 : 9, iv1 = HORZ[j + 1][2] ? 13 : 9;
      const a = [u0 + iu0, v0 + iv0], c = [u1 - iu1, v1 - iv1];
      if (c[0] - a[0] < 20 || c[1] - a[1] < 20) continue;
      const byRamp = u0 === 1010 && ((v0 > 480 && v0 < 860) || (v0 < -540 && v0 > -800));
      const green = byRamp || R() < 0.05;
      gridPoly([[a[0], a[1]], [c[0], a[1]], [c[0], c[1]], [a[0], c[1]]], green ? M.park : M.block);
      if (!green) lots.push([a[0] + 5, a[1] + 5, c[0] - 5, c[1] - 5]);
    }
    mark('blocks', from);

    from = begin();
    gridPoly([[PARK.u0 + 9, PARK.v0 + 9], [PARK.u1 - 9, PARK.v0 + 9], [PARK.u1 - 9, PARK.v1 - 9], [PARK.u0 + 9, PARK.v1 - 9]], M.park);
    gridPoly([[-1600, RIVER.v1 - 6], [820, RIVER.v1 - 6], [820, RIVER.v1 + 74], [-1600, RIVER.v1 + 74]], M.park);
    // the river, with uneven banks
    let pr = null;
    for (let u = -1650; u <= 1650; u += 25) {
      const w = 10 * Math.sin(u / 170) + 6 * Math.sin(u / 61);
      const a = warp(u, RIVER.v0 - w), b = warp(u, RIVER.v1 + w);
      if (pr) { tri(pr[0], pr[1], a, 0, M.water); tri(a, pr[1], b, 0, M.water); }
      pr = [a, b];
    }
    const pond = [];
    for (let k = 0; k < 26; k++) { const a = k / 26 * 2 * Math.PI, r = 1 + 0.12 * Math.sin(3 * a); pond.push([420 + 84 * r * Math.cos(a), 350 + 58 * r * Math.sin(a)]); }
    gridPoly(pond, M.water);
    mark('nature', from);

    from = begin();
    const path = [];
    for (let k = 0; k <= 60; k++) { const a = k / 60 * 2 * Math.PI; path.push(warp(405 + 132 * Math.cos(a), 335 + 122 * Math.sin(a) * (1 + 0.1 * Math.cos(2 * a)))); }
    ribbon(path, 1.6, M.path);
    mark('paths', from);

    from = begin();
    local.forEach((P) => ribbon(P, 5.0 + 1.3, M.casing)); main.forEach((P) => ribbon(P, 8.2 + 1.5, M.casing));
    mark('casing', from);
    from = begin(); local.forEach((P) => ribbon(P, 5.0, M.local)); mark('local', from);
    from = begin(); main.forEach((P) => ribbon(P, 8.2, M.main)); mark('main', from);
    from = begin(); ramp.forEach((P) => ribbon(P, 5.4 + 1.6, M.hwyCasing)); hwy.forEach((P) => ribbon(P, 9 + 2, M.hwyCasing)); mark('hwyCasing', from);
    from = begin(); ramp.forEach((P) => ribbon(P, 5.4, M.ramp)); hwy.forEach((P) => ribbon(P, 9, M.hwy)); mark('hwy', from);

    // houses: low near the route so they never hide it
    from = begin();
    const near = (u, v) => {
      let d = 1e9;
      if (v > -760 && v < 80) d = Math.min(d, Math.abs(u + 640));
      if (u > -640 && u < -210) d = Math.min(d, Math.abs(v - 60));
      if (v > 60 && v < 720) d = Math.min(d, Math.abs(u + 210));
      if (u > -210 && u < 870) d = Math.min(d, Math.abs(v - 720));
      if (u > -640 && u < 870) d = Math.min(d, Math.abs(v + 760));
      return d;
    };
    for (const L of lots) {
      const nx = Math.max(1, Math.round((L[2] - L[0]) / 33)), ny = Math.max(1, Math.round((L[3] - L[1]) / 33));
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        if (R() < 0.24) continue;
        const w = (L[2] - L[0]) / nx, h = (L[3] - L[1]) / ny, g = 2.5 + R() * 5;
        const u0 = L[0] + i * w + g * R() + 1.5, u1 = L[0] + (i + 1) * w - g, v0 = L[1] + j * h + g * R() + 1.5, v1 = L[1] + (j + 1) * h - g;
        if (u1 - u0 < 8 || v1 - v0 < 8) continue;
        const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, town = Math.max(0, 1 - Math.hypot(cu - 60, cv - 330) / 620);
        let z = 6 + R() * 6 + town * town * (14 + R() * 46);
        const d = near(cu, cv);
        if (d < 45) z = Math.min(z, 12); else if (d < 100) z = Math.min(z, 22);
        const A = warp(u0, v0), B = warp(u1, v0), C = warp(u1, v1), D = warp(u0, v1);
        const wall = (p, r, m) => {
          vtx(p[0], p[1], 0, 0, 0, m, 0); vtx(r[0], r[1], 0, 0, 0, m, 0); vtx(p[0], p[1], z, 0, 0, m, 0);
          vtx(p[0], p[1], z, 0, 0, m, 0); vtx(r[0], r[1], 0, 0, 0, m, 0); vtx(r[0], r[1], z, 0, 0, m, 0);
        };
        wall(A, B, M.wallA); wall(B, C, M.wallB); wall(C, D, M.wallA); wall(D, A, M.wallB);
        tri(A, B, C, z, M.roof); tri(A, C, D, z, M.roof);
      }
    }
    mark('houses', from);

    // the route, twice: a darker edge and the line itself
    const P = [];
    for (let i = 0; i <= route.n; i += 2) { const k = i % route.n; P.push([route.X[k], route.Y[k], i * route.step]); }
    from = begin(); ribbon(P, 1.38, M.routeEdge, true); mark('routeEdge', from);
    from = begin(); ribbon(P, 1, M.route, true); mark('route', from);
    return { data: new Float32Array(out), ranges };
  }

  /* ---------- names next to the route ---------- */
  function buildLabels() {
    const L = [];
    const add = (u, v, text, kind) => { const w = warp(u, v); L.push({ x: w[0], y: w[1], text, kind: kind || 'street', a: 0 }); };
    let side = 1;
    for (const [v, name] of HORZ) if (v > -760 && v < 60) { add(-640 + side * 58, v, name); side = -side; }
    for (const [u, name] of VERT) if (u > -640 && u < -210) { add(u, 60 + side * 52, name); side = -side; }
    for (const [v, name] of HORZ) if (v > 60 && v < 720) { add(-210 + side * 58, v, name); side = -side; }
    for (const [u, name] of VERT) if (u > -210 && u < 720) { add(u, 720 + side * 62, name); side = -side; }
    for (const [u, name] of VERT) if (u > -640 && u < 700) { add(u, -760 + 60, name); }
    for (let v = 440; v > -480; v -= 300) add(HWY.south, v, '9', 'shield');
    add(405, 262, 'Lakeside Park', 'park'); add(-300, -935, 'Mill River', 'water'); add(330, -940, 'Mill River', 'water');
    return L;
  }

  const rgb = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  // order: block park water casing local main hwy ramp wallA wallB roof route routeEdge hwyCasing path
  const LOOK = {
    apple: {
      dark: { land: '#0f1216', fog: '#07090b', label: '#aeb8c3', halo: '#0c0f13', pal: ['#151a1f', '#15251f', '#0f2436', '#0a0c0f', '#2c343c', '#3e4851', '#5d6975', '#4c5762', '#1d242b', '#181e24', '#262e36', '#3d8dff', '#123f86', '#0b0d10', '#24352e'] },
      light: { land: '#eceef0', fog: '#dfe3e7', label: '#47515c', halo: '#f7f8f9', pal: ['#e4e7ea', '#cae3c4', '#a6d2ef', '#cfd5db', '#ffffff', '#ffffff', '#f9dc98', '#fbe7b8', '#d2d7dc', '#c8ced4', '#dde1e5', '#1f7bff', '#0c4fb8', '#e0bd70', '#e4efdf'] }
    },
    google: {
      dark: { land: '#1a212c', fog: '#0b0e13', label: '#a8b7c9', halo: '#151b24', pal: ['#202835', '#1b3230', '#0d2233', '#121821', '#38445a', '#4a5872', '#6f7f9b', '#5c6b86', '#29323f', '#232b37', '#313b4a', '#6f9bff', '#2b4fa8', '#121821', '#2a433f'] },
      light: { land: '#f1f2ef', fog: '#e2e5e6', label: '#515a63', halo: '#fafaf8', pal: ['#e9ebe8', '#c6e7c9', '#a4d7e8', '#d3d8dd', '#ffffff', '#ffffff', '#c3cede', '#d3dbe7', '#d9dcdf', '#ced2d6', '#e3e5e7', '#4569f0', '#243f9e', '#a7b5c9', '#dcefdc'] }
    },
    waze: {
      dark: { land: '#191c2b', fog: '#0a0b12', label: '#b3b8d1', halo: '#141726', pal: ['#1e2233', '#1b302f', '#11283f', '#10121d', '#373d55', '#495170', '#6b749a', '#586083', '#262b3f', '#202537', '#2e344a', '#a07bff', '#4b2fa0', '#10121d', '#29423e'] },
      light: { land: '#e6edf1', fog: '#d9e1e6', label: '#46515d', halo: '#f3f7f9', pal: ['#dee6eb', '#c5e4c9', '#a2d5f0', '#c6d0d8', '#ffffff', '#ffffff', '#ffdf8f', '#ffeab3', '#cfd8de', '#c4ced5', '#dae1e6', '#7a55f5', '#42279f', '#e5bf62', '#dceede'] }
    }
  };

  const VS = 'attribute vec3 p;attribute vec2 n;attribute float m;attribute float s;' +
    'uniform vec3 pal[15];uniform vec3 C,rx,fx,ux;uniform vec4 pr;uniform float wk;' +
    'varying vec3 c;varying float d;varying float vs;' +
    'void main(){vec3 q=vec3(p.xy+n*wk,p.z)-C;float ze=dot(fx,q);' +
    'gl_Position=vec4(dot(rx,q)*pr.x,dot(ux,q)*pr.y,ze*pr.z+pr.w,ze);c=pal[int(m+.5)];d=ze;vs=s;}';
  const FS = 'precision highp float;varying vec3 c;varying float d;varying float vs;' +
    'uniform vec3 fog;uniform vec2 fr;uniform vec4 rt;' +
    'void main(){if(rt.x>.5){float a=mod(vs-rt.y+rt.z,rt.z);if(a>rt.w)discard;}' +
    'gl_FragColor=vec4(mix(c,fog,smoothstep(fr.x,fr.y,d)),1.);}';

  function PhoneMap(canvas) {
    this.canvas = canvas;
    this.route = buildRoute();
    this.labels = buildLabels();
    this.app = 'apple'; this.look = 'dark'; this.free = false;       // free: just driving, no route line
    this.cam = { x: 0, y: 0, h: 120, phi: 37 * Math.PI / 180, yaw: null, wk: 1 };
    this.ok = false;
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return;
    this.gl = gl;
    const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pg = gl.createProgram();
    gl.attachShader(pg, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pg, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pg); gl.useProgram(pg);
    const geo = buildGeometry(this.route);
    this.ranges = geo.ranges;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, geo.data, gl.STATIC_DRAW);
    [['p', 3, 0], ['n', 2, 12], ['m', 1, 20], ['s', 1, 24]].forEach(([k, sz, off]) => {
      const a = gl.getAttribLocation(pg, k); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, sz, gl.FLOAT, false, 28, off);
    });
    this.u = {};
    ['pal[0]', 'C', 'rx', 'fx', 'ux', 'pr', 'wk', 'fog', 'fr', 'rt'].forEach((k) => { this.u[k] = gl.getUniformLocation(pg, k); });
    this.ok = true;
  }

  PhoneMap.prototype.at = function (s) {
    const r = this.route, i = Math.floor((((s % r.len) + r.len) % r.len) / r.step) % r.n, j = (i + 1) % r.n;
    const t = ((((s % r.len) + r.len) % r.len) / r.step) - i;
    return { x: r.X[i] + (r.X[j] - r.X[i]) * t, y: r.Y[i] + (r.Y[j] - r.Y[i]) * t, h: r.H[i], leg: r.leg[i] };
  };

  /* Follow the car. near: metres to the next turn; big: that turn is a ramp */
  PhoneMap.prototype.follow = function (s, mps, near, big, dt, snap) {
    const c = this.cam, here = this.at(s), ahead = this.at(s + 6 + mps * 0.7);
    c.x = here.x; c.y = here.y;
    const k = Math.min(1, mps / 29);
    let h = 112 + 150 * k * k + 26 * k, phi = 37 - 4 * k;
    if (near < 260) { const q = 1 - near / 260; h += ((big ? 170 : 98) - h) * q * 0.9; }
    phi *= Math.PI / 180;
    let dy = ahead.h - (c.yaw === null ? ahead.h : c.yaw);
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    if (snap || c.yaw === null) { c.yaw = ahead.h; c.h = h; c.phi = phi; }
    else {
      c.yaw += dy * (1 - Math.exp(-dt / 0.42));
      c.h += (h - c.h) * (1 - Math.exp(-dt / 1.3)); c.phi += (phi - c.phi) * (1 - Math.exp(-dt / 1.3));
    }
    c.wk = 0.72 + c.h / 420;
    c.s = s; c.turn = Math.atan2(Math.sin(here.h - c.yaw), Math.cos(here.h - c.yaw));
    const sp = Math.sin(c.phi), cp = Math.cos(c.phi), sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), q = (PUCK.y - MAP.h / 2) / F;
    const b = c.h * (cp - q * sp) / (sp + q * cp);
    this.C = [c.x - sy * b, c.y - cy * b, c.h];
    this.rx = [cy, -sy, 0]; this.fx = [sy * cp, cy * cp, -sp]; this.ux = [sy * sp, cy * sp, cp];
  };

  /* world -> cluster pixels */
  PhoneMap.prototype.project = function (x, y, z) {
    const q = [x - this.C[0], y - this.C[1], (z || 0) - this.C[2]];
    const dot = (a) => a[0] * q[0] + a[1] * q[1] + a[2] * q[2], ze = dot(this.fx);
    if (ze < 1) return null;
    return { x: MAP.x + MAP.w / 2 + F * dot(this.rx) / ze, y: MAP.h / 2 - F * dot(this.ux) / ze, z: ze };
  };

  PhoneMap.prototype.render = function (pxW, pxH) {
    if (!this.ok) return;
    const gl = this.gl, u = this.u, r = this.ranges, L = LOOK[this.app][this.look], c = this.cam;
    if (this.canvas.width !== pxW || this.canvas.height !== pxH) { this.canvas.width = pxW; this.canvas.height = pxH; }
    gl.viewport(0, 0, pxW, pxH);
    const land = rgb(L.land), fog = rgb(L.fog), pal = [];
    L.pal.forEach((h) => pal.push.apply(pal, rgb(h)));
    gl.clearColor(land[0], land[1], land[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const N = 8, Z = 5000;
    gl.uniform3fv(u['pal[0]'], new Float32Array(pal));
    gl.uniform3fv(u.C, this.C); gl.uniform3fv(u.rx, this.rx); gl.uniform3fv(u.fx, this.fx); gl.uniform3fv(u.ux, this.ux);
    gl.uniform4f(u.pr, 2 * F / MAP.w, 2 * F / MAP.h, (Z + N) / (Z - N), -2 * Z * N / (Z - N));
    gl.uniform3fv(u.fog, fog); gl.uniform2f(u.fr, c.h * 2.3, c.h * 5.4);
    gl.uniform4f(u.rt, 0, 0, 1, 0); gl.uniform1f(u.wk, c.wk);
    const draw = (k) => gl.drawArrays(gl.TRIANGLES, r[k][0], r[k][1]);
    gl.disable(gl.DEPTH_TEST);
    draw('blocks'); draw('nature'); draw('paths'); draw('casing'); draw('local'); draw('main'); draw('hwyCasing'); draw('hwy');
    gl.enable(gl.DEPTH_TEST); draw('houses'); gl.disable(gl.DEPTH_TEST);
    if (this.free) return;
    gl.uniform4f(u.rt, 1, c.s, this.route.len, 2600);
    gl.uniform1f(u.wk, 2.5 * c.h / 118 + 0.35);
    draw('routeEdge'); draw('route');
  };

  /* Names and the car arrow. They belong to the phone's picture too. */
  PhoneMap.prototype.paint = function (ctx, font, alpha, dt) {
    if (alpha <= 0.01) return;
    const L = LOOK[this.app][this.look], c = this.cam, taken = [];
    this.avoid = this.avoid || [];           // places the theme covers: no street name there
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const list = [];
    for (const l of this.labels) {
      const p = this.project(l.x, l.y, 0);
      let want = 0;
      if (p && p.z > c.h * 1.12 && p.z < c.h * 3.5 && p.x > 560 && p.x < 1360 && p.y > 30 && p.y < 455) want = 1;
      if (want) for (const r of this.avoid) if (p.x > r[0] - 66 && p.x < r[0] + r[2] + 66 && p.y > r[1] - 20 && p.y < r[1] + r[3] + 20) { want = 0; break; }
      list.push({ l, p, want });
    }
    list.sort((a, b) => (a.p ? a.p.z : 1e9) - (b.p ? b.p.z : 1e9));
    for (const o of list) {
      const { l, p } = o;
      if (o.want) for (const t of taken) if (Math.abs(t.x - p.x) < 128 && Math.abs(t.y - p.y) < 38) { o.want = 0; break; }
      if (o.want) taken.push(p);
      l.a += ((o.want ? 1 : 0) - l.a) * (1 - Math.exp(-dt / 0.22));
      if (l.a < 0.02 || !p) continue;
      ctx.globalAlpha = alpha * l.a * Math.min(1, (c.h * 4 - p.z) / (c.h * 1.4));
      if (l.kind === 'shield') {
        ctx.fillStyle = this.look === 'dark' ? '#e9edf1' : '#ffffff'; ctx.strokeStyle = '#1b2026'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(p.x - 19, p.y - 17, 38, 34, 9); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1b2026'; ctx.font = '700 24px ' + font; ctx.fillText(l.text, p.x, p.y + 1.5);
        continue;
      }
      ctx.font = (l.kind === 'street' ? '500 23px ' : 'italic 500 23px ') + font;
      ctx.strokeStyle = L.halo; ctx.lineWidth = 6; ctx.strokeText(l.text, p.x, p.y);
      ctx.fillStyle = l.kind === 'park' ? (this.look === 'dark' ? '#7fb596' : '#3d7a4d') : l.kind === 'water' ? (this.look === 'dark' ? '#6fa3cf' : '#2f77a8') : L.label;
      ctx.fillText(l.text, p.x, p.y);
    }
    // the car
    const x = MAP.x + PUCK.x, y = PUCK.y;
    ctx.globalAlpha = alpha;
    ctx.translate(x, y); ctx.scale(1, 0.74);
    const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 60);
    g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 6, 60, 0, 7); ctx.fill();
    ctx.rotate(c.turn || 0);
    ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(31, 36); ctx.quadraticCurveTo(0, 16, -31, 36); ctx.closePath();
    ctx.lineJoin = 'round'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 11; ctx.stroke();
    const f = ctx.createLinearGradient(-20, -30, 22, 34), rc = L.pal[11];
    f.addColorStop(0, rc); f.addColorStop(1, L.pal[12]);
    ctx.fillStyle = f; ctx.fill();
    ctx.restore();
  };

  window.PhoneMap = PhoneMap;
  window.MAP_RECT = MAP;
})();
