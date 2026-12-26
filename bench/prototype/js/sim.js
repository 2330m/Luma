/* A pretend car: it drives the loop, shifts, warms up and plays music.
 * It only has to be believable enough to judge the theme. The numbers are not measured on a real X5. */
(function () {
  'use strict';

  const MPH = 0.44704;                      // m/s
  const GEARS = [5.25, 3.36, 2.17, 1.72, 1.32, 1.0, 0.82, 0.64], FINAL = 3.39, WHEEL = 2.36;
  const RED = 6500, TOP = 7000;

  /* Highest revs we suggest for the oil temperature (Celsius). One block of 500 at a time, full range from 80 C. */
  function coldLimit(oil) {
    const raw = oil < 20 ? 3500 - (20 - oil) / 30 * 500 : 3500 + (oil - 20) / 60 * (RED - 3500);
    return Math.max(3000, Math.min(RED, Math.floor(raw / 500 + 1e-6) * 500));
  }

  const SONGS = [
    { title: 'Paper Lanterns', artist: 'Mira Holt', len: 214, art: 0 },
    { title: 'Slow Tide', artist: 'Northbound', len: 187, art: 1 },
    { title: 'Glasshouse', artist: 'Ada & the Wires', len: 243, art: 2 },
    { title: 'Miles of Copper', artist: 'The Late Shift', len: 201, art: 3 }
  ];
  const RADIO = { title: 'Harbor Radio', artist: 'FM', len: 0, art: 4 };      // plays until the phone is there; a station has no length

  function Sim(map) {
    this.map = map;
    const r = map.route;
    this.len = r.len; this.turns = r.turns;
    this.stops = [this.sAt(4, 0.52)];       // one traffic light, on Harbor Ave
    this.calm = this.profile(1.5, 1.9); this.brisk = this.profile(2.5, 2.5);
    this.sport = false;                     // the car's drive mode: brisker driving, gears held longer
    this.t = 0; this.clock = 10 * 3600 + 24 * 60 + 12;
    this.song = 0; this.songAt = 71; this.playing = true;
    this.trip = 12.4; this.fuel = 0.71;
    this.held = { speed: null, rpm: null, oil: null };
    this.reset('cold');
  }

  /* metres along the loop, at a share of leg i */
  Sim.prototype.sAt = function (leg, share) {
    const L = this.map.route.leg; let a = -1, b = 0;
    for (let i = 0; i < L.length; i++) if (L[i] === leg) { if (a < 0) a = i; b = i; }
    return (a + (b - a) * share) * this.map.route.step;
  };

  /* The speed a calm driver would have at every point of the loop */
  Sim.prototype.profile = function (up, down) {
    const r = this.map.route, n = r.n, v = new Float32Array(n), ds = r.step;
    for (let i = 0; i < n; i++) {
      const a = r.H[(i - 4 + n) % n], b = r.H[(i + 4) % n];
      const bend = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) / (8 * ds);
      const legV = (r.legs[r.leg[i]] || r.legs[1]).mph * MPH + 0.6;
      v[i] = Math.min(legV, Math.sqrt(2.7 / Math.max(bend, 1e-4)));
    }
    this.stops.forEach((s) => { const k = Math.round(s / ds); for (let j = -1; j <= 1; j++) v[(k + j + n) % n] = 0.5; });
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i < n * 2; i++) { const k = i % n, p = (i - 1) % n; v[k] = Math.min(v[k], Math.sqrt(v[p] * v[p] + 2 * up * ds)); }
      for (let i = n * 2 - 2; i >= 0; i--) { const k = i % n, p = (i + 1) % n; v[k] = Math.min(v[k], Math.sqrt(v[p] * v[p] + 2 * down * ds)); }
    }
    return v;
  };

  Sim.prototype.reset = function (name) {
    this.name = name; this.since = 0;
    this.held = { speed: null, rpm: null, oil: null };
    this.phone = this.guided = name !== 'connect';      // CarPlay connected, and a route running in it
    this.radio = name === 'connect';
    this.cruise = name === 'highway' ? 66 : 0;
    this.stopped = false; this.wait = 0; this.passed = false;
    this.oil = 101; this.water = 95; this.outside = 6; this.warm = 1; this.boot = 99; this.belt = 0;
    this.call = null; this.message = null; this.blink = null;
    this.pos = 'D'; this.gear = 3; this.load = 0.2; this.idle = 640;
    const T = this.turns;
    if (name === 'cold') { this.s = 4; this.v = 0; this.oil = 1; this.water = 1; this.outside = 1; this.warm = 12; this.boot = 0; this.belt = 5; this.pos = 'P'; this.gear = 1; this.idle = 1150; }
    if (name === 'city') { this.s = T[0].s - 190; }
    if (name === 'highway') { this.s = T[3].s + 640; this.gear = 8; }
    if (name === 'connect') { this.s = this.sAt(2, 0.1); this.gear = 4; }
    if (name === 'light') { this.s = this.stops[0] - 70; this.gear = 4; }
    if (name === 'hot') { this.s = this.sAt(4, 0.62); this.gear = 4; this.held.oil = 128; }
    if (name !== 'cold') this.v = this.calm[Math.floor(this.s / this.map.route.step)];
    this.rpm = name === 'cold' ? 0 : this.wheelRpm();
    this.snap = true;
  };

  Sim.prototype.wheelRpm = function () { return this.v / WHEEL * 60 * GEARS[this.gear - 1] * FINAL; };
  Sim.prototype.nextSong = function () { this.phone = true; this.radio = false; this.song = (this.song + 1) % SONGS.length; this.songAt = 0; this.playing = true; this.songNew = (this.songNew || 0) + 1; };
  Sim.prototype.ring = function () { this.call = this.call ? null : { name: 'Anna', t: -4 }; };
  Sim.prototype.warn = function () { this.message = this.message ? null : { t: 0 }; };

  Sim.prototype.next = function () {
    const T = this.turns, L = this.len; let best = null, d = 1e9;
    for (const t of T) { const x = (t.s - this.s + L) % L; if (x < d) { d = x; best = t; } }
    return { turn: best, d };
  };

  Sim.prototype.step = function (dt) {
    this.t += dt; this.since += dt; this.clock += dt; this.boot += dt;
    if (!this.phone && this.since > 5) this.phone = true;      // CarPlay is up: the map comes with it
    const step = this.map.route.step, prof = this.sport ? this.brisk : this.calm;
    // speed
    let want = prof[Math.floor((((this.s + this.v * 0.25) % this.len) + this.len) % this.len / step)];
    if (this.name === 'cold') {
      if (this.since < 4.2) want = 0; else if (this.pos === 'P') this.pos = 'D';
      if (this.since < 4.8) want = 0;
    }
    const light = this.stops[0], gap = (light - this.s + this.len) % this.len;
    if (this.held.speed === null && gap < 3 && !this.passed) {
      this.wait += dt;
      if (this.wait < 7.5) { want = 0; this.stopped = this.wait > 1.4 && this.wait < 6.6 && this.oil > 60 && !this.sport; }   // BMW leaves the engine on in Sport
      else { this.passed = true; this.s = light + 0.6; this.stopped = false; want = 3; }
    } else if (gap > 60) { this.wait = 0; this.passed = false; }
    // one short push while cold, so the amber part of the rev bar can be seen
    this.push = this.name === 'cold' && this.since > 12.5 && this.since < 15.8 && this.v > 8 ? 1 : 0;
    if (this.push) want += 0.9;
    const v0 = this.v;
    if (this.held.speed !== null) { this.v += (this.held.speed - this.v) * (1 - Math.exp(-dt / 0.35)); this.stopped = false; }
    else {
      if (this.cruise && want > this.cruise * MPH) want = this.cruise * MPH;
      if (this.v < 0.4 && want > 0.4) this.v = 0.4;
      const up = this.push > 0 ? 3.6 : this.sport ? 2.9 : 1.9, down = 3.2;
      this.v += Math.max(-down * dt, Math.min(up * dt, want - this.v));
      if (want === 0 && this.v < 0.25) this.v = 0;
    }
    this.s = (this.s + this.v * dt) % this.len;
    this.trip += this.v * dt / 1609.34; this.fuel = Math.max(0.06, this.fuel - this.v * dt * 4e-7);
    // gearbox and revs
    const acc = (this.v - v0) / Math.max(dt, 1e-3), load = Math.max(0, Math.min(1, 0.12 + acc / 3.4 + this.v * this.v / 9000));
    this.load += (load - this.load) * (1 - Math.exp(-dt / 0.25));
    if (this.pos === 'D') {
      let upAt = this.push ? 5600 : 1750 + 1900 * this.load, downAt = 1180 + 420 * this.load;
      if (this.sport && !this.push) {          // up to the frosted blocks, not into them; the gap between 1st and 2nd is 1.56
        upAt = Math.min(2700 + 2200 * this.load, coldLimit(this.oil) - 200); downAt = Math.min(1900 + 200 * this.load, upAt / 1.62);
      }
      this.shift = (this.shift || 0) - dt;
      const r = this.wheelRpm();
      if (this.push && this.gear > 2 && this.shift <= 0.3) { this.gear--; this.shift = 0.42; }
      else if (this.shift <= 0 && r > upAt && this.gear < 8) { this.gear++; this.shift = 0.5; }
      else if (this.shift <= 0 && r < downAt && this.gear > 1) { this.gear--; this.shift = 0.4; }
    }
    this.idle += ((this.oil < 40 ? 980 : 660) - this.idle) * (1 - Math.exp(-dt / 6));
    let rpm = Math.max(this.idle + 620 * this.load * (this.v > 0.2 ? 1 : 0), this.pos === 'D' ? this.wheelRpm() + (this.push ? 320 : 0) : 0);
    if (this.name === 'cold' && this.since < 1.9) rpm = 0;
    if (this.stopped) rpm = 0;
    if (this.held.rpm !== null) { rpm = this.held.rpm; this.stopped = false; }
    this.rpm += (Math.min(rpm, TOP - 60) - this.rpm) * (1 - Math.exp(-dt / (this.held.rpm !== null ? 0.08 : 0.14)));
    // temperatures: real warm-up takes about ten minutes, this.warm speeds it up
    if (this.held.oil !== null) this.oil += (this.held.oil - this.oil) * (1 - Math.exp(-dt / 0.2));
    else if (this.rpm > 300) this.oil += (103 - this.oil) * (1 - Math.exp(-dt * this.warm / 470));
    const waterTo = this.held.oil !== null ? Math.min(96, Math.max(this.held.oil * 1.02 + 6, this.held.oil > 118 ? 96 + (this.held.oil - 118) * 0.9 : 0)) : 95;
    if (this.rpm > 300 || this.held.oil !== null) this.water += (waterTo - this.water) * (1 - Math.exp(-dt * (this.held.oil !== null ? 1.4 : this.warm / 230)));
    // music, call, message
    if (this.playing && !this.call && !this.radio) { this.songAt += dt; if (this.songAt > SONGS[this.song].len) this.nextSong(); }
    if (this.call) { this.call.t += dt; if (this.call.t > 16) this.call = null; }
    if (this.message) { this.message.t += dt; if (this.message.t > 9) this.message = null; }
    this.belt = Math.max(0, this.belt - dt);
    // indicators
    const n = this.next();
    this.near = n;
    const lead = n.turn.big ? 150 : 75;
    this.blink = this.v > 1 && n.d < lead ? (n.turn.type === 'left' ? 'left' : 'right') : null;
  };

  window.Sim = Sim;
  window.SONGS = SONGS; window.RADIO = RADIO;
  window.coldLimit = coldLimit;
  window.ENGINE = { RED, TOP, MPH };
})();
