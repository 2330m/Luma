'use strict';
/**
 * mt_id8drive.js - the iD8 Drive design: two open wings of bronze and silver, the speed large outside of the left one and the gear outside of the right one; between them, over a
 * dark mesh, the song, the phone's map or a widget. What every layer shows, as plain data. Pure, Node 8. mt_cluster.js draws it. What its choices mean, and all that
 * stands in the middle, is iD8 Focus's (mt_gallery.js), which draws it from this design's settings.
 *
 *   build(input) -> { uniforms, texts, hide, move, bright }
 *   input = { signals (as iD8 Focus has them, and the speed limit), page (mt_id8drive_state PAGES), clock, demo, night, fresh (just started: BMW's strip may have something to say), get }
 */
const C = require('./mt_config');
const Rl = require('./mt_redline');
const F = require('./mt_fonts');
const Fm = require('./mt_format');
const G = require('./mt_id8drive_geom');
const SH = require('./mt_id8drive_shaders');
const Art = require('./mt_id8drive_art');
const Ps = require('./mt_id8drive_state');
const Fo = require('./mt_gallery');
const FoS = require('./mt_gallery_shaders');
const Mw = require('./mt_mwing');
const MwA = require('./mt_mwing_art');
const MwG = require('./mt_mwing_geom');
const MwS = require('./mt_mwing_shaders');
const Bt = require('./mt_gauges');
const Vs = require('./mt_vista_state');
const Ti = require('./mt_tint');
const Ce = require('./mt_center');
const Cp = require('./mt_compass');
const Rg = require('./mt_forecast');
const { Sheet } = require('./mt_raster');

const num = (v) => typeof v === 'number' && isFinite(v), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r1 = (v) => Math.round(v * 10) / 10, r3 = (v) => Math.round(v * 1000) / 1000, vec = (h) => [1, 3, 5].map((i) => r3(parseInt(h.substr(i, 2), 16) / 255));
const INK = '#f8fafc', SOFT = '#dfe2e7', GREY = '#7f8c96', QUIET = '#7d828c', AMBER = '#ffb02e', DASH = require('./mt_shared').DASH, KM = 1.609344;
const own = (r) => ({ x: r.x, y: r.y, w: r.w, h: r.h }), right = (r) => ({ x: G.W - r.x - r.w, y: r.y, w: r.w, h: r.h }), focus = (n) => Fo.EFFECTS.filter((e) => e.name === n)[0];

/** These stand larger and lower than in iD8 Focus. */
const OWN = { road: Cp.DRIVE, compass: Cp.LIVE_DRIVE, track: Rg.PLACE.DRIVE.track, car: Rg.PLACE.DRIVE.car, mark: Rg.SIGN.DRIVE };
const EFFECTS = [
    // the ground in pieces side by side (G.GROUNDS)
    { name: 'bg', shader: 'ground', rect: G.GROUNDS.foot, z: 0 }, { name: 'top', shader: 'flat', rect: G.GROUNDS.top, z: 0 }, { name: 'sideL', shader: 'ground', rect: G.GROUNDS.sideL, z: 0 }, { name: 'sideR', shader: 'ground', rect: G.GROUNDS.sideR, z: 0 }, { name: 'scene', shader: 'scene', rect: G.GROUNDS.scene, z: 0 },
    { name: 'glassL', shader: 'glass', rect: own(G.GLASS), z: 4, sheet: 'glass', exact: true }, { name: 'glassR', shader: 'glass', rect: right(G.GLASS), z: 4, sheet: 'glass', exact: true },
    { name: 'left', shader: 'gauge', rect: own(G.GAUGE), z: 10, sheet: 'left', exact: true }, { name: 'right', shader: 'gauge', rect: right(G.GAUGE), z: 10, sheet: 'right', exact: true },
    { name: 'store', shader: 'icon', rect: own(G.ICON.left), z: 8, sheet: 'store' }, { name: 'wayIcon', shader: 'icon', rect: own(G.ICON.right), z: 8, sheet: 'way' }, { name: 'sign', shader: 'sign', rect: own(MwG.SIGN_RECT), z: 9, sheet: 'small' },
].concat(['song', 'tpms', 'rows', 'meter', 'trip', 'tires', 'road', 'track', 'car', 'mark', 'compass', 'turn'].map(focus).map((e) => (OWN[e.name] ? Object.assign({}, e, { rect: OWN[e.name] }) : e)));
const PICTURES = Fo.PICTURES, CENTER = Fo.CENTER;

/** Text layers: each is written from its left end and gets its place and size with its string. l: a light face with no more than is needed; the middle's are iD8 Focus's own. */
let few = null; const light = () => few || (few = F.subset(F.narrowlight, '0123456789+–-.:%°/ DMNPRSEAYCFabcdefhiknoprtuvxwmjlP1'));
const TEXTS = [], TEXT = {}, face = (k) => (k === 'w' ? F.wide : k === 'b' ? F.narrow : light()), big = (c) => c * F.narrowlight.size / F.narrowlight.capHeight;
function layer(name, k, px, max, w) {
    const f = face(k), h = Math.ceil(f.line * px / f.size); TEXT[name] = { name, face: k, cap: f.capHeight * px / f.size, px, x: 960, baseline: 360, align: 'left', w, max, spacing: 0, psize: f.line * px / f.size, z: 30, rect: { x: 960, y: 200, w, h, size: h } }; TEXTS.push(TEXT[name]);
}
layer('speed', 'l', big(G.READ.cap), 4, 300); layer('gear', 'l', big(G.READ.cap), 2, 220); layer('unit', 'l', 36, 4, 100); layer('overL', 'l', 31, 4, 90); layer('overR', 'l', 31, 11, 180); layer('ready', 'l', 32, 5, 110);
layer('soc', 'l', 42, 3, 90); layer('socUnit', 'l', 38, 1, 40); layer('clock', 'l', 42, 5, 130); layer('half', 'l', 36, 2, 60); layer('outside', 'l', 42, 6, 130); layer('outsideUnit', 'l', 36, 2, 50); layer('range', 'l', 42, 4, 110); layer('rangeUnit', 'l', 36, 2, 60);
TEXT.limit = Mw.TEXT.limit; TEXTS.push(TEXT.limit); const MIDDLE = ['demo', 'far', 'tab'].concat(Object.keys(Mw.TEXT).filter((n) => /^[vn][0-9]$/.test(n)), ['e0', 'e1', 'e2', 'e3']); MIDDLE.forEach((n) => { TEXT[n] = Fo.TEXT[n]; TEXTS.push(TEXT[n]); });
/** Writes str on a layer; wider than room: smaller. Returns its width. */
const writer = (X, bright) => (name, str, x, baseline, align, px, color, room) => {
    const f = face(TEXT[name].face), t = F.fit(f, str); let w = F.width(f, t, f.capHeight * px / f.size, 0); if (room && w > room) { px *= room / w; w = room; }
    X[name] = { text: t, color: vec(color).map((v) => r3(v * bright)).concat(1), x: Math.round(align === 'left' ? x : align === 'right' ? x - w : x - w / 2), y: Math.round(baseline - f.ascent * px / f.size), size: Math.round(f.line * px / f.size * 100) / 100 }; return w;
};

/* ---------------- the sheets: figures and ticks, signs ---------------- */
const sheet = (r) => new Sheet(r.w, r.h, r.x, r.y), speedOf = (get) => (Ps.unitsOf(get || (() => undefined)).speed ? G.SCALE.mph : G.SCALE.kmh);
function scale(S, side) {
    const s = sheet(side ? right(G.GAUGE) : G.GAUGE), X = (x) => (side ? G.mirror(x) : x), n = S.marks.length - 1, tick = (y, long, level) => { const a = G.outer(y) + G.RIM.metal + 1, b = a + (long ? G.TICK[0] : G.TICK[1]); s.line(X(a), y, X(b), y, long ? 3 : 2.4, level); };
    S.marks.forEach((v, i) => { const at = G.figureAt(S.y[i], i === n); s.text(F.narrowlight, String(v), X(at[0]), at[1], G.CAP, { align: side ? 'left' : 'right' }); if (i && i < n) tick(S.y[i], true, 1); if (i < n) { const k = typeof S.small === 'number' ? S.small : S.small[i]; for (let j = 1; j <= k; j++) tick(S.y[i] + (S.y[i + 1] - S.y[i]) * j / (k + 1), false, 0.62); } });
    return s;
}
/** The right wing's two scales in one sheet, sixteen steps each (mt_mwing_art.js halves()): the one changes into the other at once. */
const both = () => { const a = scale(G.SCALE.rpm, 1); return { w: a.w, h: a.h, data: MwA.halves(a.data, scale(G.SCALE.power, 1).data) }; };
/** A battery, or a petrol car's pump; an arrow on a way. */
function store(get) {
    const R = G.ICON.left, s = sheet(R), y = R.y + 19, x = R.x + 32; if (get && get('_petrol') === true) { s.fill([[x - 12, y - 1], [x + 6, y - 1], [x + 6, y + 15], [x - 12, y + 15]]); s.poly([[x - 11, y], [x - 11, y - 15], [x + 5, y - 15], [x + 5, y]], 2.4); s.line(x - 15, y + 16, x + 9, y + 16, 2.4); s.poly([[x + 7, y + 2], [x + 11, y + 3], [x + 12, y + 11], [x + 14, y + 13], [x + 16, y + 11], [x + 16, y - 5], [x + 11, y - 11]], 2.1); return s; }
    [0, 5, 10].forEach((k) => { if (!k) s.poly([[x - 20, y - 9], [x + 18, y - 9], [x + 18, y + 9], [x - 20, y + 9], [x - 20, y - 9]], 2.4); else s.poly([[x - 20 + k * 0.9 + 2, y + 9 + k * 0.8], [x + 18 + k * 0.9, y + 9 + k * 0.8], [x + 18 + k * 0.9, y - 7 + k * 0.8]], 1.9); }); s.line(x - 14, y - 13, x - 8, y - 13, 3); s.line(x + 6, y - 13, x + 12, y - 13, 3); s.line(x - 14, y, x - 7, y, 2.3); s.line(x + 6, y, x + 13, y, 2.3); s.line(x + 9.5, y - 3.5, x + 9.5, y + 3.5, 2.3); s.fill([[x - 31, y], [x - 25, y - 5], [x - 25, y + 5]]); return s;
}
function way() { const R = G.ICON.right, s = sheet(R), y = R.y + 20, x = R.x + 30; s.line(x - 26, y + 3, x - 17, y + 3, 3); s.fill([[x - 18, y - 4], [x - 9, y + 3], [x - 18, y + 10]]); s.fill([[x - 5, y - 1], [x + 7, y - 1], [x + 7, y + 13], [x - 5, y + 13]]); s.poly([[x - 4, y], [x - 4, y - 13], [x + 6, y - 13], [x + 6, y]], 2.3); s.line(x - 8, y + 14, x + 10, y + 14, 2.3); s.poly([[x + 8, y + 2], [x + 11, y + 3], [x + 12, y + 10], [x + 14, y + 12], [x + 16, y + 10], [x + 16, y - 4], [x + 12, y - 9]], 1.9); return s; }

/* ---------------- what it says ---------------- */
/** 'D4', 'S4', 'M3', 'P'. */
const gearOf = (s) => Fo.gearOf(s).replace(' ', '');
const said = (s, get) => Fo.said(s, Ps.asFocus(get)), stored = (s, get) => { const v = get('_petrol') === true ? s.fuelPct : s.battSocPct; return num(v) ? String(Math.round(v)) : DASH; };
const signOf = (s, get) => (get('id8driveLimit') !== false && s.limit && num(s.limit.value) ? s.limit : null);

/** Every setting build() reads: see mt_engine.js. */
const SETTINGS = ['redline', 'brightness', 'nightLevel', 'blackLevel', 'gearWindowX', 'carHold', 'tankLitres', 'speedCal', 'clock24', '_petrol', 'merSpeedUnit', 'merDistUnit', 'merTempUnit', 'id8driveRow', 'id8driveLimit', 'id8driveTurn', 'id8driveRight', 'id8driveTires', 'id8driveUnits', 'id8driveColor', 'bmrFlipG'];
const isHot = (rpm, get) => num(rpm) && Math.round(rpm / 10) * 10 >= Rl.of(get).red, needle = (v, S) => (num(v) ? [r1(G.heightOf(v, S)), 1] : [S.y[0], 0]);
const rightNeedle = (b, get) => (Ps.powerOf(b, get) ? needle(num(b.ePowerPct) ? clamp(b.ePowerPct, -100, 100) : null, G.SCALE.power) : needle(num(b.rpm) ? b.rpm / 1000 : null, G.SCALE.rpm)), leftNeedle = (mph, get) => needle(num(mph) ? (Ps.unitsOf(get).speed ? mph : mph * KM) : null, speedOf(get));

/** All that build() shows of the signals, as it shows it, apart from where the needles stand (needles()). */
function seen(s, get, page) { const b = Bt.bounded(s), L = signOf(b, get); return [Fo.seen(s, Ps.asFocus(get), page), stored(b, get), L, !!L && Vs.tooFast(b)]; }
/** Where both needles are, mph: as it moves between two values of the car, revs and power as in s; pull: the G meter's [x, y] in g while it shows, or null. */
function needles(s, get, mph, pull) { const left = leftNeedle(Bt.within(mph, Bt.LIMITS.speedMph), get), R = rightNeedle(Bt.bounded(s), get), dot = pull ? Ce.dotAt(pull, s.peaks) : null, head = num(s.heading) ? [Cp.headOf(s.heading)] : null; return { left, right: R, dot, head, key: [left, R, dot, head].join() }; }
/** The same picture with them elsewhere: only these layers are looked at and sent (mt_cluster.js, view.only). */
const withNeedles = Fo.withNeedles;

function build(input) {
    const get = input.get, s = Bt.bounded(input.signals), as = Ps.asFocus(get), X = {}, page = Ps.PAGES.indexOf(input.page) >= 0 ? input.page : 'media', from = Fo.build(Object.assign({}, input, { page: page === 'speed' ? 'none' : page, get: as, drive: true })), U = {}, B1 = [from.bright], row = get('id8driveRow') !== false && !input.fresh;
    TEXTS.forEach((l) => { X[l.name] = { text: '', color: [1, 1, 1, 1] }; }); const put = writer(X, from.bright), dim = (t, c) => (t === DASH || t === Fm.DASH ? QUIET : c);

    /* the middle, as iD8 Focus has it: the song or a widget, the turn card */
    ['song', 'tpms', 'rows', 'meter', 'trip', 'tires', 'road', 'track', 'car', 'mark', 'compass', 'turn'].forEach((k) => { U[k] = from.uniforms[k]; }); MIDDLE.forEach((n) => { X[n] = from.texts[n]; }); const hide = from.hide.filter((n) => CENTER.indexOf(n) >= 0 || n === 'turn' || n === 'road' || n === 'car' || n === 'mark');
    ['top', 'scene', 'bg', 'sideL', 'sideR', 'glassL', 'glassR'].forEach((k) => { U[k] = from.uniforms[k]; }); if (!row) U.bg = U.sideL = U.sideR = Object.assign({}, U.bg, { u_strip: [1, input.fresh ? 1 : 0] }); else U.bg = U.sideL = U.sideR = Object.assign({}, U.bg, { u_strip: [0, 0] });

    const hue = Ti.hueOf(get('id8driveColor'), s.mode), toned = (need, o) => Object.assign(o, Ti.uniforms(need, hue)); U.scene = toned('pf', Object.assign({}, U.scene));

    /* the two wings, the speed and the gear outside of them */
    const Z = Rl.of(get), at = (rpm) => r1(G.heightOf(rpm / 1000, G.SCALE.rpm)), hot = isHot(Bt.newest(s), get), R = G.READ, q = said(s, get), E = Ps.powerOf(s, get), gear = gearOf(s), su = q.U.speed ? 'mph' : 'km/h', limit = signOf(s, get), none = [-1, -1, -1], ready = from.texts.ready.text !== '';
    U.left = toned('pb', { u_bright: B1, u_side: [0], u_val: leftNeedle(s.speedMph, get), u_zone: none, u_hot: [0], u_part: [0] }); U.right = toned('pb', { u_bright: B1, u_side: [1], u_val: rightNeedle(s, get), u_zone: E ? none : [at(Z.warn), at(Z.red), Z.cut === null ? -1 : at(Z.cut)], u_hot: [!E && hot ? 1 : 0], u_part: [E ? 2 : 1] });
    const quick = limit && Vs.tooFast(s) ? AMBER : dim(q.speed, INK), M = R.middle;
    if (page === 'speed') { put('speed', q.speed, 960, M[0], 'center', big(M[2]), quick); put('unit', su, 960, M[1], 'center', 36, GREY); } else { put('speed', q.speed, R.speed, R.y, 'right', big(R.cap), quick); put('unit', su, R.unit, R.y, 'left', 36, GREY); }
    put('gear', gear, R.gear, R.y, 'left', big(R.cap), hot ? Bt.RED : dim(gear, INK)); if (ready) put('ready', 'READY', R.ready[0], R.ready[1], 'left', 32, SOFT);
    put('overL', su, R.topL, R.top, 'left', 31, GREY); put('overR', E ? 'ePower %' : '1/min x1000', R.topR, R.top, 'right', 31, GREY);

    /* the foot: how full the battery is, or a petrol car's tank; the clock, the sign, outside, how far it goes */
    U.store = { u_bright: B1, u_tone: vec('#8c98a2') }; U.wayIcon = { u_bright: B1, u_tone: vec('#8c98a2') }; U.sign = { u_bright: B1, u_kind: [limit && !input.fresh ? (limit.us ? 1 : 2) : 0] };
    if (limit && !input.fresh) { const r = MwG.SIGN_RECT; put('limit', String(Math.round(limit.value)), r.x + r.w / 2, r.y + (limit.us ? 62 : 48), 'center', limit.value < 100 ? 33 : 26, '#14171c'); } else hide.push('sign');
    if (row) {
        const O = G.ROW, full = stored(s, get), h12 = get('clock24') === false, time = Fm.clock(input.clock, !h12), on = time.indexOf('-') < 0, clock = on ? time : DASH, du = q.U.dist ? 'mi' : 'km';
        put('socUnit', '%', O.soc + put('soc', full, O.soc, O.y, 'left', 42, dim(full, INK)) + 9, O.y, 'left', 38, GREY); const w = put('clock', clock, O.clock, O.y, 'left', 42, dim(clock, INK)); if (on && h12) put('half', input.clock.h < 12 ? 'am' : 'pm', O.clock + w + 9, O.y, 'left', 36, GREY);
        put('outside', q.outside, O.outside - 8 - put('outsideUnit', q.U.temp ? '°F' : '°C', O.outside, O.y, 'right', 36, GREY), O.y, 'right', 42, dim(q.outside, INK), 100); put('range', q.range, O.range - 9 - put('rangeUnit', du, O.range, O.y, 'right', 36, GREY), O.y, 'right', 42, dim(q.range, INK), 72);
    } else hide.push('store', 'wayIcon');
    return { uniforms: U, texts: X, hide, move: from.move, bright: from.bright, pictures: from.pictures };
}

const SHADERS = Object.assign({ compass: Cp.shader, still: Rg.still }, MwS, FoS, Ce.SHADERS, SH), unitOf = (get) => (speedOf(get) === G.SCALE.mph ? 'mph' : 'kmh'), storeOf = (get) => (get && get('_petrol') === true ? 'tank' : 'battery'), FoArt = (k) => (get) => Fo.art[k](Ps.asFocus(get)), FoKey = (k) => (get) => Fo.artKeys[k](Ps.asFocus(get)), once = () => 'once';
const artKeys = { glass: once, left: unitOf, right: once, store: storeOf, way: once, small: once, gsheet: once, trip: once, road: once, tpms: FoKey('tpms'), rows: FoKey('rows'), tires: FoKey('tires') };
module.exports = {
    SPIN: ['song'],       // the layers with the song's cover, or the record in its place (mt_vinyl.js)
    id: 'id8drive', SETTINGS, EFFECTS, TEXTS, TEXT, CENTER, gearOf, said, stored, unitsOf: Ps.unitsOf, build, seen, needles, withNeedles,
    get FACES() { return { w: F.wide, b: F.narrow, l: light() }; },
    shaders: () => { const o = {}; EFFECTS.forEach((e) => { if (!o[e.shader]) o[e.shader] = SHADERS[e.shader](); }); return o; },
    sheetSize: (e) => (e.sheet === 'small' ? MwG.SMALL : e.sheet === 'road' ? Rg.size('DRIVE') : e.sheet === 'trip' ? Ce.CAR : e.sheet === 'gsheet' ? Rg.low : e.rect),
    art: { glass: () => Art.glass(), left: (get) => scale(speedOf(get), 0), right: both, store, way, small: Fo.art.small, tpms: FoArt('tpms'), rows: FoArt('rows'), gsheet: () => Rg.beside(Ce.gsheet(), 'DRIVE'), trip: Ce.car, road: () => Rg.sheet('DRIVE'), tires: FoArt('tires') },
    paintSteps: () => Art.steps().concat(Rg.steps('DRIVE')), PICTURES, paintKey: once, painted: () => ({}),
    /** Only the figures whose unit can be chosen depend on a setting, and the sign at the left of the foot on the car. */
    artKey: (get) => Object.keys(artKeys).map((k) => artKeys[k](get)).join(), artKeys,
};
