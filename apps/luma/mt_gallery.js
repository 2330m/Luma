'use strict';
/**
 * mt_gallery.js - the iD8 Focus design: two wings of dark glass with a warm light in them, the speed on the left one, the gear on the right one, each with its scale along
 * the outside; between them the song, the phone's map or a widget. What every layer shows, as plain data. Pure, Node 8. mt_cluster.js draws it.
 *
 *   build(input) -> { uniforms, texts, hide, move, bright }
 *   input = { signals (mt_vista_state signalsOf; peaks: mt_mwing_state Peaks, for the G meter), page (mt_gallery_state PAGES), clock, demo, night, fresh (just started: BMW's strip may have something to say), get }
 */
const C = require('./mt_config');
const Rl = require('./mt_redline');
const F = require('./mt_fonts');
const Fm = require('./mt_format');
const G = require('./mt_gallery_geom');
const SH = require('./mt_gallery_shaders');
const Art = require('./mt_gallery_art');
const Ps = require('./mt_gallery_state');
const Mw = require('./mt_mwing');
const MwG = require('./mt_mwing_geom');
const MwS = require('./mt_mwing_shaders');
const MwA = require('./mt_mwing_art');
const Tn = require('./mt_turn');
const Ti = require('./mt_tint');
const Ce = require('./mt_center');
const Cp = require('./mt_compass');
const Rg = require('./mt_forecast');
const Bt = require('./mt_gauges');
const Ax = require('./mt_apex_state');
const Vs = require('./mt_vista_state');
const { Sheet } = require('./mt_raster');
const jpeg = require('./mer_jpeg');

const num = (v) => typeof v === 'number' && isFinite(v), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r1 = (v) => Math.round(v * 10) / 10, r3 = (v) => Math.round(v * 1000) / 1000, vec = (h) => [1, 3, 5].map((i) => r3(parseInt(h.substr(i, 2), 16) / 255));
const INK = '#f8fafc', SOFT = '#c6cad1', GREY = '#868b95', QUIET = '#7d828c', GOLD = '#e8912f', DASH = require('./mt_shared').DASH, KM = 1.609344, ones = (s) => s.replace(/1/g, '¹');
const wide = (c) => c * F.wide.size / F.wide.capHeight, own = (r) => ({ x: r.x, y: r.y, w: r.w, h: r.h });
const right = (r) => ({ x: G.W - r.x - r.w, y: r.y, w: r.w, h: r.h });

const EFFECTS = [
    // the ground in pieces side by side (G.GROUNDS)
    { name: 'bg', shader: 'ground', rect: G.GROUNDS.foot, z: 0 }, { name: 'top', shader: 'flat', rect: G.GROUNDS.top, z: 0 }, { name: 'sideL', shader: 'ground', rect: G.GROUNDS.sideL, z: 0 }, { name: 'sideR', shader: 'ground', rect: G.GROUNDS.sideR, z: 0 }, { name: 'scene', shader: 'scene', rect: G.GROUNDS.scene, z: 0 },
    { name: 'glassL', shader: 'glass', rect: own(G.GLASS), z: 4, sheet: 'glass', exact: true }, { name: 'glassR', shader: 'glass', rect: right(G.GLASS), z: 4, sheet: 'glass', exact: true },
    { name: 'left', shader: 'gauge', rect: own(G.GAUGE), z: 10, sheet: 'left' }, { name: 'right', shader: 'gauge', rect: right(G.GAUGE), z: 10, sheet: 'right', exact: true },
    { name: 'fuel', shader: 'mini', rect: own(G.MINI.fuel), z: 8, sheet: 'fuel' }, { name: 'store', shader: 'mini', rect: own(G.MINI.right), z: 8, sheet: 'store' },
    { name: 'tpms', shader: 'tpms', rect: own({ x: G.TPMS.x, y: G.TPMS.y, w: G.TPMS.w, h: G.TPMS.h }), z: 9, sheet: 'tpms' },
    { name: 'song', shader: 'song', rect: own(G.MEDIA), z: 9, pictures: { u_cover: 'thumb' } },
].concat(Mw.EFFECTS.filter((e) => ['rows', 'tires'].indexOf(e.name) >= 0).map((e) => Object.assign({}, e, { dy: -G.UP })),      // iD8 Road View's, a little higher
    { name: 'road', shader: 'still', rect: Cp.FOCUS, z: 8, sheet: 'road', rgba: true, exact: true }, { name: 'track', shader: 'still', rect: Rg.PLACE.FOCUS.track, z: 9, sheet: 'gsheet', exact: true }, { name: 'car', shader: 'still', rect: Rg.PLACE.FOCUS.car, z: 8, sheet: 'road', rgba: true, exact: true }, { name: 'mark', shader: 'still', rect: Rg.SIGN.FOCUS, z: 8, sheet: 'road', rgba: true, exact: true }, { name: 'compass', shader: 'compass', rect: Cp.LIVE_FOCUS, z: 9, sheet: 'small' },      // its own and iD8 Drive's
    { name: 'meter', shader: 'gforce', rect: own(Ce.METER), z: 9, sheet: 'gsheet', exact: true }, { name: 'trip', shader: 'trip', rect: own(Ce.TRIP), z: 9, sheet: 'trip', rgba: true, exact: true },      // its own and iD8 Drive's
    { name: 'turn', shader: 'turn', rect: { x: G.TURN.cx - 190, y: G.TURN.y, w: Tn.W, h: Tn.H }, z: 14, sheet: 'small' });
/** The layers whose colour is chosen (mt_tint.js). */
const HUED = { ground: 'f', scene: 'pf', glass: 'pg', gauge: 'pb', song: 'pb', rows: 'p', gforce: 'p', tires: 'p', turn: 'p' }, TINTED = EFFECTS.filter((e) => HUED[e.shader]);
const PICTURES = { thumb: { w: G.MEDIA.px, h: G.MEDIA.px } }, CENTER = ['song', 'rows', 'meter', 'trip', 'tires', 'tpms', 'compass', 'track'], LAYER = { compass: 'compass', range: 'track', media: 'song', engine: 'rows', sport: 'rows', setup: 'rows', trip: 'trip', g: 'meter', tires: 'tires' }, layerOf = (page, get) => (page === 'tires' && Ps.oem(get) ? 'tpms' : LAYER[page]);

/** Text layers: each is written from its left end and gets its place and size with its string. The widgets' are iD8 Road View's own. */
const TEXTS = [], TEXT = {}, face = (k) => (k === 'w' ? F.wide : k === 'b' ? F.narrow : Mw.units());
function layer(name, k, px, max, w) {
    const f = face(k), h = Math.ceil(f.line * px / f.size); TEXT[name] = { name, face: k, cap: f.capHeight * px / f.size, px, x: 960, baseline: 360, align: 'left', w, max, spacing: 0, psize: f.line * px / f.size, z: 30, rect: { x: 960, y: 200, w, h, size: h } }; TEXTS.push(TEXT[name]);
}
layer('gear', 'w', wide(G.READ.cap), 4, 260); layer('speed', 'w', wide(G.READ.cap), 4, 300); layer('unit', 'r', 27, 4, 80); layer('unitL', 'r', 27, 4, 80); layer('unitR', 'r', 27, 14, 190);
layer('unitE', 'b', 27, 8, 130); layer('ready', 'b', 27, 5, 100); layer('tab', 'b', 26, 16, 210); layer('e0', 'b', 27, 2, 50); layer('e1', 'b', 27, 2, 50); layer('e2', 'b', 23, 14, 150); layer('e3', 'b', 48, 4, 120);
layer('range', 'b', 30, 5, 80); layer('rangeUnit', 'b', 30, 2, 50); layer('clock', 'b', 32, 5, 100); layer('half', 'b', 28, 2, 50); layer('total', 'b', 30, 5, 80); layer('odo', 'b', 30, 9, 150); layer('odoUnit', 'b', 30, 2, 50); layer('outside', 'b', 30, 6, 100); layer('outsideUnit', 'b', 30, 2, 40);
['demo', 'far'].concat(Object.keys(Mw.TEXT).filter((n) => /^[vn][0-9]$/.test(n))).forEach((n) => { TEXT[n] = Mw.TEXT[n]; TEXTS.push(TEXT[n]); });

/* ---------------- the sheets: figures, signs ---------------- */
const sheet = (r) => new Sheet(r.w, r.h, r.x, r.y), barOf = (get) => !Ps.unitsOf(get).press, warmOf = (get) => !Ps.unitsOf(get).temp, marksOf = (get) => (Ps.unitsOf(get).speed ? G.SCALE.mph : G.SCALE.kmh);
function figures(side, get) {
    const s = sheet(side ? right(G.GAUGE) : G.GAUGE);
    (side ? G.SCALE.rpm : marksOf(get || (() => undefined))).forEach((v, i) => s.text(F.wide, ones(String(v)), side ? G.mirror(G.AT[i][0]) : G.AT[i][0], G.AT[i][1], G.CAP, { align: side ? 'right' : 'left' }));
    return s;
}
/** The right wing's two scales in one sheet, sixteen steps each (mt_mwing_art.js halves()): the revs, the electric motor's power. So the one changes into the other at once. */
function both() {
    const a = figures(1), s = sheet(right(G.GAUGE)), P = G.POWER; P.marks.forEach((v, i) => { const y = P.y[i] + (i === 4 ? 30 : 8 + i * 1.5); s.text(F.wide, ones(String(v)), G.mirror(i === 4 ? G.AT[7][0] : G.inner(y - 8) + 21), y, G.CAP, { align: 'right' }); });
    return { w: a.w, h: a.h, data: MwA.halves(a.data, s.data) };
}
/** What stands still of the tires: a title, the unit at each wheel. */
function tpms(get) {
    const T = G.TPMS, s = sheet(T), u = barOf(get || (() => undefined)) ? 'bar' : 'psi', c = (px) => F.narrow.capHeight * px / F.narrow.size; s.text(F.narrow, 'Tire pressure', T.box[0], T.title, c(24), { align: 'center' });
    T.unit.forEach((y) => { s.text(F.narrow, u, T.box[0] - T.num, y, c(21), { align: 'right' }); s.text(F.narrow, u, T.box[0] + T.num, y, c(21), { align: 'left' }); }); return s;
}
/** A pump with its filler side; a battery; a thermometer in water. Beside the bars, and the ends of the fuel's. */
function signs(id) {
    const R = id === 'fuel' ? G.MINI.fuel : G.MINI.right, s = sheet(R), y = R.y + 18, cap = 13;
    if (id === 'fuel') { const x = R.x + 20; s.fill([[x - 15, y - 1], [x - 1, y - 1], [x - 1, y + 13], [x - 15, y + 13]]); s.poly([[x - 14, y], [x - 14, y - 13], [x - 2, y - 13], [x - 2, y]], 2.2); s.line(x - 17, y + 14, x + 1, y + 14, 2.2); s.poly([[x, y + 2], [x + 3, y + 3], [x + 3.6, y + 9], [x + 5.4, y + 11], [x + 7.4, y + 9], [x + 7.2, y - 4], [x + 3, y - 9.5]], 1.9); s.fill([[x + 12, y - 4], [x + 18, y], [x + 12, y + 4]]); s.text(F.wide, '0', G.MINI.bar[0] - 13, G.MINI.bar[2] + 6, cap, { align: 'right' }); s.text(F.wide, '¹', G.MINI.bar[1] + 9, G.MINI.bar[2] + 6, cap, { align: 'left' }); }
    else if (id === 'battery') { const x = R.x + 226; s.poly([[x - 18, y - 7], [x + 18, y - 7], [x + 18, y + 14], [x - 18, y + 14], [x - 18, y - 7]], 2.4); s.fill([[x - 13, y - 12], [x - 6, y - 12], [x - 6, y - 7], [x - 13, y - 7]]); s.fill([[x + 6, y - 12], [x + 13, y - 12], [x + 13, y - 7], [x + 6, y - 7]]); s.line(x - 12, y + 3.5, x - 5, y + 3.5, 2.4); s.line(x + 5, y + 3.5, x + 12, y + 3.5, 2.4); s.line(x + 8.5, y, x + 8.5, y + 7, 2.4); }
    else { const x = R.x + 226; s.line(x, y - 14, x, y + 3, 5); s.disc(x, y + 5, 5); [-11, -6, -1].forEach((k) => s.line(x + 6, y + k, x + 11, y + k, 2)); [10, 15].forEach((k) => { for (let i = -1; i < 2; i++) s.poly([[x + i * 11 - 5.5, y + k + 1], [x + i * 11 - 3, y + k - 1], [x + i * 11 + 1, y + k], [x + i * 11 + 5.5, y + k + 1]], 1.9); }); }
    return s;
}

/* ---------------- what it says ---------------- */
/** 'D 8', 'S 4', 'M 3', 'P'. */
const gearOf = (s) => { if (['P', 'R', 'N', 'D'].indexOf(s.stage) < 0) return DASH; const l = s.stage === 'D' && (s.program === 'S' || s.program === 'M') ? s.program : s.stage; return s.stage === 'D' && num(s.gearNo) && s.gearNo >= 1 && s.gearNo <= 9 ? l + ' ' + s.gearNo : l; };
/** Right now in the driver's units: what is shown of the speed, range, mileage, outside temperature. */
function said(s, get) {
    const U = Ps.unitsOf(get), group = (n, by) => String(n).replace(/\B(?=(\d{3})+$)/g, by), far = (v) => (num(v) ? Math.round(U.dist ? v : v * KM) : null), t = num(s.ambientF) ? (U.temp ? Math.round(s.ambientF) : r1((s.ambientF - 32) / 1.8)) : null, range = far(s.fuelRangeMi), odo = num(s.odoMi) && s.odoMi >= 0 && s.odoMi < 1e6 ? far(s.odoMi) : null;
    return { speed: num(s.speedMph) ? Fm.speed(U.speed ? s.speedMph : s.speedMph * KM, get('speedCal')) : DASH, range: range === null ? DASH : String(range), odo: odo === null ? DASH : group(odo, U.dist ? ',' : ' '), outside: t === null ? DASH : (t >= 0 ? '+' : '–') + (U.temp ? String(Math.abs(t)) : Math.abs(t).toFixed(1)), U };
}
/** The right bar: a plug-in hybrid's battery; a petrol car's coolant, 150 to 270 °F. [0..1 or -1, its level] */
const storeOf = (s, get) => { const P = get('_petrol') === true, v = P ? s.coolantTempF : s.battSocPct; return num(v) ? [r3(clamp(P ? (v - 150) / 120 : v / 100, 0, 1)), P ? Ax.waterLevel(v) : 0] : [-1, 0]; };
/** A title or a name in so much room, and in no more letters than its layer takes. */
const cut = (str, px, room) => { const t = Tn.fitted(str, px, room); return Array.from(t).length > 34 ? Array.from(t).slice(0, 31).join('').trim() + '...' : t; };
/** iD8 Road View's widgets in this car's units: their sheets, and what is written. A scale's ends stay where they are, 29 psi is 2 bar. */
const NOW = (get) => get || (() => undefined), metricOf = (get) => { const b = barOf(NOW(get)), c = warmOf(NOW(get)); return b || c ? { press: b ? 'bar' : 'psi', temp: c ? '°C' : '°F', rows: [b ? [['0', '1.0', '2.0'], 'bar'] : [['0', '14.5', '29'], 'psi'], c ? [['66', '99', '132'], '°C'] : [['150', '210', '270'], '°F']] } : undefined; }, metricKey = (get) => JSON.stringify(metricOf(get) || 'us');
const asIn = (get) => (metricOf(get) ? { boost: (q, s) => { if (barOf(get)) { q.text = num(s.boostPsi) ? Math.max(0, s.boostPsi / 14.5038).toFixed(1) : DASH; q.unit = 'bar boost'; } },
    wheels: (q, s) => Vs.wheels(s).forEach((w, i) => { if (barOf(get) && w && num(w.psi)) q[i].psi = (w.psi / 14.5038).toFixed(1); if (warmOf(get) && w && num(w.temp)) q[i].temp = String(Math.round((w.temp - 32) / 1.8)).replace('-', '–'); }) } : null);
/** The pressures as they are written, in psi or bar; each tire's level. */
const pressures = (s, get) => Vs.wheels(s).map((w) => [w && num(w.psi) ? (barOf(get) ? (w.psi / 14.5038).toFixed(1) : String(Math.round(w.psi))) : DASH, w && num(w.psi) ? Ax.tireLevel(w) : 3]);
/** READY: the car stands, the engine too, and no power flows. s.ready: as mt_engine.js has it, which lets the car's own small needs come and go without it. */
const isReady = (s) => (s.ready !== undefined ? s.ready && num(s.speedMph) && s.speedMph < 0.5 && !(num(s.rpm) && s.rpm > 0) : readyNow(s)), readyNow = (s) => s.stage !== null && num(s.speedMph) && s.speedMph < 0.5 && !(num(s.rpm) && s.rpm > 0) && num(s.ePowerPct) && Math.abs(s.ePowerPct) < 3;
const songOf = (s) => (s.media && s.media.title ? s.media : null), leftOf = (m) => (num(m.pos) && num(m.len) && m.len > 0 ? '- ' + Vs.mmss(m.len - clamp(m.pos, 0, m.len)) : DASH), gone = (m) => (num(m.pos) && num(m.len) && m.len > 0 ? r3(clamp(m.pos / m.len, 0, 1)) : -1);

/** Every setting build() reads: see mt_engine.js. */
const SETTINGS = ['redline', 'brightness', 'nightLevel', 'blackLevel', 'gearWindowX', 'carHold', 'tankLitres', 'speedCal', 'clock24', '_petrol', 'merSpeedUnit', 'merDistUnit', 'merTempUnit', 'galleryRow', 'galleryTurn', 'galleryRight', 'galleryTires', 'galleryUnits', 'galleryColor', 'bmrFlipG'];
const NONE = [G.MARKS[0], 0], isHot = (rpm, get) => num(rpm) && Math.round(rpm / 10) * 10 >= Rl.of(get).red;
const powerNeedle = (v) => (num(v) ? [r1(G.powerAt(clamp(v, -100, 100))), 1] : [G.POWER.y[0], 0]), revNeedle = (rpm) => (num(rpm) ? [r1(G.heightOf(rpm / 1000, G.SCALE.rpm)), 1] : NONE), speedNeedle = (mph, get) => (num(mph) ? [r1(G.heightOf(Ps.unitsOf(get).speed ? mph : mph * KM, marksOf(get))), 1] : NONE);

/** All that build() shows of the signals, as it shows it, apart from where the needles stand (needles()). */
function seen(s, get, page) {
    const b = Bt.bounded(s), q = said(b, get), m = page === 'media' ? songOf(b) : null, fuel = Bt.gauge('fuel', b);
    return [Ti.hueOf(get('galleryColor'), b.mode), page, page === 'media' ? (m ? [m.title, m.artist, m.cover && m.cover.id, leftOf(m), gone(m)] : null) : page === 'tires' && Ps.oem(get) ? pressures(b, get) : page === 'compass' ? num(b.heading) : page === 'range' ? Rg.said(b, get, q.U.dist) : page === 'trip' ? Ce.tripSeen(b, q.U.dist) : Mw.shows(b, page), Ps.powerOf(b, get) && [isReady(b)], num(b.rpm), isHot(Bt.newest(b), get), q.speed, q.range, q.odo, q.outside, gearOf(b), fuel.at === null ? -1 : r3(fuel.at), fuel.level, storeOf(b, get), Tn.shown(b.turn, get('galleryTurn'), page), b.alert];
}
/** Where both needles are, mph: as it moves between two values of the car, the revs as in s; pull: the G meter's [x, y] in g while it shows, or null. */
function needles(s, get, mph, pull) { const left = speedNeedle(Bt.within(mph, Bt.LIMITS.speedMph), get), b = Bt.bounded(s), R = Ps.powerOf(b, get) ? powerNeedle(b.ePowerPct) : revNeedle(b.rpm), dot = pull ? Ce.dotAt(pull, s.peaks) : null, head = num(s.heading) ? [Cp.headOf(s.heading)] : null; return { left, right: R, dot, head, key: [left, R, dot, head].join() }; }
/** The same picture with them elsewhere: only these layers are looked at and sent (mt_cluster.js, view.only). */
function withNeedles(base, at) {
    const U = base.uniforms, o = { left: Object.assign({}, U.left, { u_val: at.left }), right: Object.assign({}, U.right, { u_val: at.right }) }; if (at.dot) o.meter = Object.assign({}, U.meter, { u_dot: at.dot }); if (at.head) o.compass = Object.assign({}, U.compass, { u_head: at.head });
    return Object.assign({}, base, { base, only: Object.keys(o), uniforms: Object.assign({}, U, o) });
}

function build(input) {
    const get = input.get, s = Bt.bounded(input.signals), U = {}, X = {}, hide = [], level = (k, d, lo) => clamp((num(get(k)) ? get(k) : d) / 100, lo, 1);
    const bright = level('brightness', 100, 0.3) * (input.night ? level('nightLevel', 55, 0.25) : 1), black = clamp(num(get('blackLevel')) ? get('blackLevel') : 0, 0, 24) / 255, B1 = [bright];
    TEXTS.forEach((l) => { X[l.name] = { text: '', color: [1, 1, 1, 1] }; });
    const hue = Ti.hueOf(get('galleryColor'), s.mode), put = Mw.writer(TEXT, X, bright), dim = (t, c) => (t === DASH || t === Fm.DASH ? QUIET : c), win = (r) => [r.x, r.y, r.w, r.h], row = get('galleryRow') !== false && !input.fresh, page = Ps.PAGES.indexOf(input.page) >= 0 || input.page === 'none' ? input.page : 'media', title = page === 'range' ? page : input.title, tab = title && Ce.TITLE[title] ? 1 : 0;      // the range prediction's name stays, as BMW has it

    const base = { u_bright: B1, u_base: [black, black, r3(black * 1.15)] }; U.top = base; U.scene = Object.assign({ u_map: [page === 'map' ? 1 : page === 'compass' ? -1 : page === 'range' ? -2 : 0], u_tab: [tab] }, base); if (tab) put('tab', Ce.TITLE[title], 960, Ce.TAB.name - (title === 'range' ? 3 : 0), 'center', title === 'range' ? 23 : 26, '#20242b');
    U.bg = U.sideL = U.sideR = Object.assign({ u_note: [input.note ? 1 : 0], u_gearWin: Mw.gearWindow(get), u_strip: [row ? 0 : 1, input.fresh ? 1 : 0], u_holdWin: get('carHold') !== false ? win(C.CAR.holdWindow) : [0, 0, 0, 0], u_parkWin: win(C.CAR.parkWindow) }, base);
    U.glassL = { u_bright: B1, u_side: [0] }; U.glassR = { u_bright: B1, u_side: [1] }; if (input.demo) put('demo', 'DEMO', 960, 150, 'center', 16, '#f58b1f');

    /* the two wings */
    const Z = Rl.of(get), at = (rpm) => r1(G.heightOf(rpm / 1000, G.SCALE.rpm)), hot = isHot(Bt.newest(s), get), R = G.READ, q = said(s, get), gear = gearOf(s), su = q.U.speed ? 'mph' : 'km/h', E = Ps.powerOf(s, get);
    U.left = { u_bright: B1, u_side: [0], u_val: speedNeedle(s.speedMph, get), u_zone: [-1, -1, -1], u_hot: [0], u_part: [0] }; U.right = E ? { u_bright: B1, u_side: [1], u_val: powerNeedle(s.ePowerPct), u_zone: [-1, -1, -1], u_hot: [isReady(s) ? 1 : 0], u_part: [2] } : { u_bright: B1, u_side: [1], u_val: revNeedle(s.rpm), u_zone: [at(Z.warn), at(Z.red), Z.cut === null ? -1 : at(Z.cut)], u_hot: [hot ? 1 : 0], u_part: [1] };
    put('speed', q.speed, R.speed, R.y, 'right', wide(R.cap), dim(q.speed, INK)); put('unit', su, R.speed, R.unit, 'right', 27, '#8f949e'); put('gear', gear, R.gear, R.y, 'center', wide(R.cap), hot ? Bt.RED : dim(gear, INK));
    const top = marksOf(get)[7], end = G.AT[7][0] + F.width(F.wide, ones(String(top)), G.CAP, 0); put('unitL', su, end + 9, R.unitTop + 3, 'left', 27, GREY); if (E) { put('unitE', 'eDrive %', G.mirror(G.AT[7][0] + F.width(F.wide, ones('100'), G.CAP, 0) + 10), R.unitTop + 3, 'right', 27, GREY); if (isReady(s)) put('ready', 'READY', G.mirror(G.inner(G.POWER.y[0]) + 21 + F.width(F.wide, '0', G.CAP, 0) + 14), G.POWER.y[0] + 8, 'right', 27, INK); } else put('unitR', '1/min x1000', G.mirror(G.AT[7][0] + F.width(F.wide, '7', G.CAP, 0) + 12), R.unitTop + 3, 'right', 27, GREY);

    /* between them: the song, the map or a widget */
    hide.push.apply(hide, CENTER.filter((n) => n !== layerOf(page, get))); if (page !== 'compass') hide.push('road'); if (page !== 'range') hide.push('car', 'mark');
    Mw.widget({ s, get, page: page === 'media' || page === 'g' || (page === 'tires' && Ps.oem(get)) ? '' : page, put: (n, str, x, y, al, px, c, room) => put(n, str, x, y - G.UP, al, px, c, room), U, B1, as: asIn(get) }); delete U.cover; Cp.fill({ s, U, B1, on: page === 'compass' }); const whose = input.drive ? 'DRIVE' : 'FOCUS'; Rg.fill({ s, get, put, U, B1, on: page === 'range', miles: q.U.dist, name: whose });
    const mid = { s, get, put, B1, miles: q.U.dist }; U.meter = page === 'g' ? Ce.gforce(mid) : Object.assign({ u_bright: B1 }, Ce.NO_PULL); U.trip = page === 'trip' ? Ce.trip(mid) : { u_bright: B1, u_val: [-1] };
    const T = G.TPMS, tp = pressures(s, get); U.tpms = { u_bright: B1, u_a: tp.map((w) => w[1]) };
    if (page === 'tires' && Ps.oem(get)) tp.forEach((w, i) => put('n' + i, w[0], T.box[0] + (i % 2 ? T.num : -T.num), T.base[i >> 1], i % 2 ? 'left' : 'right', 33, w[1] === 2 ? Bt.RED : w[1] === 1 ? Bt.AMBER : dim(w[0], INK)));
    const M = G.MEDIA, m = songOf(s), cover = page === 'media' && m && m.cover ? m.cover : null; U.song = { u_bright: B1, u_song: [m ? gone(m) : -1, cover ? 1 : 0], u_dim: [m ? 0 : 1] };
    if (page === 'media') {
        if (!m) put('n0', 'No active source.', 960, M.title, 'center', 30, QUIET);
        else { put('n0', cut(String(m.title).toUpperCase(), 32, 400), 960, M.title, 'center', 32, Ti.hex(GOLD, hue), 400); if (m.artist) put('n1', cut(m.artist, 30, 360), 960, M.artist, 'center', 30, SOFT, 360); const t = leftOf(m); put('n2', t, M.bar[1], M.left, 'right', 25, dim(t, SOFT)); }
    }

    /* the foot */
    const V = Bt.gauge('fuel', s), st = storeOf(s, get), O = G.ROW, petrol = get('_petrol') === true; U.fuel = { u_bright: B1, u_kind: [0], u_val: [V.at === null ? -1 : r3(V.at)], u_tone: vec(V.level ? Bt.AMBER : '#b9bdc4') }; U.store = { u_bright: B1, u_kind: [petrol ? 2 : 1], u_val: [st[0]], u_tone: vec(Ti.hex('#eec39c', hue)) };
    if (row) {
        const h12 = get('clock24') === false, time = Fm.clock(input.clock, !h12), known = time.indexOf('-') < 0, clock = known ? time : DASH, du = q.U.dist ? 'mi' : 'km', wd = (str, px) => F.width(F.narrow, str, F.narrow.capHeight * px / F.narrow.size, 0);
        const w = wd(q.range, 30) + 9 + wd(du, 30), x = O.range[0] - w / 2; put('range', q.range, x, O.range[1], 'left', 30, dim(q.range, INK)); put('rangeUnit', du, x + w, O.range[1], 'right', 30, GREY);
        const cw = put('clock', clock, O.clock, O.y, 'left', 32, dim(clock, INK)); if (known && h12) put('half', input.clock.h < 12 ? 'am' : 'pm', O.clock + cw + 7, O.y, 'left', 28, GREY);
        put('total', 'Total', O.total, O.y, 'left', 30, GREY); const e = O.totalEnd - put('odoUnit', du, O.totalEnd, O.y, 'right', 30, GREY); put('odo', q.odo, e - 14, O.y, 'right', 30, dim(q.odo, INK));
        const a = O.outside - put('outsideUnit', q.U.temp ? '°F' : '°C', O.outside, O.y, 'right', 30, GREY); put('outside', q.outside, a - 9, O.y, 'right', 30, dim(q.outside, INK));
    } else hide.push('fuel', 'store');
    const tx = Tn.card({ alert: s.alert, units: q.U, turn: Tn.shown(s.turn, get('galleryTurn'), page), cx: G.TURN.cx, y: G.TURN.y, put, U, B1, hide, sheet: [MwG.SMALL.w, MwG.SMALL.h] });
    TINTED.forEach((e) => { U[e.name] = Object.assign({}, U[e.name], Ti.uniforms(HUED[e.shader], hue)); });
    return { uniforms: U, texts: X, hide, move: tx === undefined ? {} : { turn: tx }, bright, pictures: { thumb: cover ? { key: cover.id, make: () => jpeg.scaleCrop(cover.image, M.px, M.px) } : { key: 0 } } };
}

const SHADERS = Object.assign({ compass: Cp.shader, still: Rg.still }, MwS, SH, Ce.SHADERS), sheetOf = (get) => (get && get('_petrol') === true ? 'coolant' : 'battery'), unitOf = (get) => (Ps.unitsOf(get || (() => undefined)).speed ? 'mph' : 'kmh');
module.exports = {
    SPIN: ['song'],       // the layers with the song's cover, or the record in its place (mt_vinyl.js)
    id: 'gallery', unitsOf: Ps.unitsOf, readyNow, SETTINGS, EFFECTS, TEXTS, TEXT, CENTER, LAYER, gearOf, said, build, seen, needles, withNeedles,
    get FACES() { return { w: F.wide, b: F.narrow, r: Mw.units() }; },
    shaders: () => { const o = {}; EFFECTS.forEach((e) => { if (!o[e.shader]) o[e.shader] = SHADERS[e.shader](); }); return o; },
    sheetSize: (e) => (e.sheet === 'small' ? MwG.SMALL : e.sheet === 'road' ? Rg.size('FOCUS') : e.sheet === 'trip' ? Ce.CAR : e.sheet === 'gsheet' ? Rg.low : e.rect),
    art: { glass: () => Art.glass(), left: (get) => figures(0, get), right: both, tpms, fuel: () => signs('fuel'), store: (get) => signs(sheetOf(get)), rows: (get) => Mw.rowsIn(metricOf(get)), gsheet: () => Rg.beside(Ce.gsheet(), 'FOCUS'), trip: Ce.car, road: () => Rg.sheet('FOCUS'), tires: (get) => Mw.tiresIn(metricOf(get)), small: () => { const s = Mw.small(); Cp.points(s); return s; } },
    paintSteps: () => Art.steps().concat(Rg.steps('FOCUS')),
    PICTURES, paintKey: () => 'once', painted: () => ({}),
    /** Only the figures whose unit can be chosen depend on a setting, and the sign of the bar at the right on the car. */
    artKey: (get) => unitOf(get) + sheetOf(get) + metricKey(get), artKeys: { left: unitOf, tpms: (get) => (barOf(NOW(get)) ? 'bar' : 'psi'), store: sheetOf, glass: () => 'once', right: () => 'once', fuel: () => 'once', rows: metricKey, gsheet: () => 'once', trip: () => 'once', road: () => 'once', tires: metricKey, small: () => 'once' },
};
