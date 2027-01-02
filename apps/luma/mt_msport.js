'use strict';
/**
 * mt_msport.js - the iD7 M-Sport design, after its owner's drawing of BMW's M display: two thin white arcs on black, the speed on the left one and the gear on the right one, a red
 * needle on each with the light behind it, a small gauge outside of either (fuel, oil); inside the right arc the gear or a widget (mt_msport_cards.js), between the arcs the phone's map. What every layer shows, as plain
 * data. Pure, Node 8. mt_cluster.js draws it. What its choices mean, the page's name and the turn card are iD8 Focus's (mt_gallery.js).
 *
 *   build(input) -> { uniforms, texts, hide, move, bright }
 *   input = { signals (as iD8 Focus has them, and the speed limit), page (mt_msport_state PAGES), map (the phone's map is there), title, clock, demo, night, fresh (just started: BMW's strip may have something to say), get }
 */
const C = require('./mt_config');
const jpeg = require('./mer_jpeg');
const Rl = require('./mt_redline');
const F = require('./mt_fonts');
const Fm = require('./mt_format');
const G = require('./mt_msport_geom');
const SH = require('./mt_msport_shaders');
const Art = require('./mt_msport_art');
const Ps = require('./mt_msport_state');
const Fo = require('./mt_gallery');
const FoS = require('./mt_gallery_shaders');
const Tn = require('./mt_turn');
const Mw = require('./mt_mwing');
const MwA = require('./mt_mwing_art');
const MwG = require('./mt_mwing_geom');
const Cd = require('./mt_msport_cards');
const MwS = require('./mt_mwing_shaders');
const Bt = require('./mt_gauges');
const Vs = require('./mt_vista_state');
const Ce = require('./mt_center');

const num = G.num, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), r1 = (v) => Math.round(v * 10) / 10, r3 = (v) => Math.round(v * 1000) / 1000, r4 = (v) => Math.round(v * 10000) / 10000, vec = (h) => [1, 3, 5].map((i) => r3(parseInt(h.substr(i, 2), 16) / 255));
const INK = '#f8fafc', GREY = '#8a8f98', SOFT = '#aab0b8', DIM = '#63676f', QUIET = '#7d828c', AMBER = '#ffb02e', DASH = require('./mt_shared').DASH, KM = 1.609344;
const own = (r) => ({ x: r.x, y: r.y, w: r.w, h: r.h }), right = (r) => ({ x: G.W - r.x - r.w, y: r.y, w: r.w, h: r.h }), focus = (n) => Fo.EFFECTS.filter((e) => e.name === n)[0], both = { u_band: 'band' }, each = { u_band: 'small2' };

const EFFECTS = [
    { name: 'bg', shader: 'ground', rect: G.GROUNDS.foot, z: 0 }, { name: 'top', shader: 'ground', rect: G.GROUNDS.top, z: 0 }, { name: 'sideL', shader: 'side', rect: G.GROUNDS.sideL, z: 0, sheet: 'shade' }, { name: 'sideR', shader: 'side', rect: G.GROUNDS.sideR, z: 0, sheet: 'shade' }, { name: 'scene', shader: 'scene', rect: G.GROUNDS.scene, z: 0, sheet: 'shade' },
    { name: 'fuel', shader: 'flank', rect: own(G.SIDE), z: 7, sheet: 'flanks', exact: true, also: each }, { name: 'oil', shader: 'flank', rect: right(G.SIDE), z: 7, sheet: 'flanks', exact: true, also: each },
    { name: 'left', shader: 'arc', rect: own(G.GAUGE), z: 10, sheet: 'left', exact: true, also: both }, { name: 'right', shader: 'arc', rect: right(G.GAUGE), z: 10, sheet: 'right', exact: true, also: both },
    { name: 'sign', shader: 'sign', rect: own(G.SIGN), z: 12, sheet: 'small' }, { name: 'badge', shader: 'mark', rect: own(G.BADGE), z: 9, sheet: 'small' }, { name: 'rangeIcon', shader: 'ink', rect: own(G.ICON), z: 8, sheet: 'small' },
    { name: 'card', shader: 'card', rect: own(Cd.RECT), z: 11, sheet: 'cards', exact: true }, { name: 'song', shader: 'song', rect: own(Cd.SONG), z: 11, pictures: { u_cover: 'thumb' } },
    Object.assign({}, focus('turn'), { rect: { x: 770, y: G.TURN.y, w: Tn.W, h: Tn.H } }),
];
const PICTURES = Fo.PICTURES, CENTER = ['card', 'song'];

/** Text layers: each is written from its left end and gets its place and size with its string. l: a light face with no more than is needed; the middle's are iD8 Focus's own. */
let few = null; const light = () => few || (few = F.subset(F.narrowlight, '0123456789+–-.:%°/ mphkicaFCxenPowrREADYW'));
const TEXTS = [], TEXT = {}, face = (k) => (k === 'w' ? F.wide : k === 'b' ? F.narrow : light()), wide = (c) => c * F.wide.size / F.wide.capHeight;
function layer(name, k, px, max, w) {
    const f = face(k), h = Math.ceil(f.line * px / f.size); TEXT[name] = { name, face: k, cap: f.capHeight * px / f.size, px, x: 960, baseline: 360, align: 'left', w, max, spacing: 0, psize: f.line * px / f.size, z: 30, rect: { x: 960, y: 200, w, h, size: h } }; TEXTS.push(TEXT[name]);
}
layer('speed', 'w', wide(G.READ.cap), 4, 260); layer('unit', 'l', 32, 4, 80); layer('speed2', 'w', wide(G.READ.lowCap), 4, 150); layer('unit2', 'l', 30, 4, 80); layer('gear', 'w', wide(G.READ.cap), 2, 130); layer('wordL', 'l', 32, 4, 80); layer('wordR', 'l', 32, 11, 190); layer('name', 'b', 46, 6, 160);
layer('range', 'l', 42, 4, 110); layer('rangeUnit', 'l', 34, 2, 60); layer('clock', 'l', 42, 5, 130); layer('half', 'l', 34, 2, 60); layer('outside', 'l', 42, 6, 130); layer('outsideUnit', 'l', 34, 2, 50);
TEXT.limit = Mw.TEXT.limit; TEXTS.push(TEXT.limit); const MIDDLE = ['demo', 'far', 'tab']; MIDDLE.forEach((n) => { TEXT[n] = Fo.TEXT[n]; TEXTS.push(TEXT[n]); });
/* the card's own: two long ones, six short ones */
for (let i = 0; i < 8; i++) layer('c' + i, 'b', 33, i < 2 ? 36 : 14, i < 2 ? 320 : 190);
/** Writes str on a layer; wider than room: smaller. Returns its width. */
const writer = (X, bright) => (name, str, x, baseline, align, px, color, room) => {
    const f = face(TEXT[name].face), t = F.fit(f, str); let w = F.width(f, t, f.capHeight * px / f.size, 0); if (room && w > room) { px *= room / w; w = room; }
    X[name] = { text: t, color: vec(color).map((v) => r3(v * bright)).concat(1), x: Math.round(align === 'left' ? x : align === 'right' ? x - w : x - w / 2), y: Math.round(baseline - f.ascent * px / f.size), size: Math.round(f.line * px / f.size * 100) / 100 }; return w;
};

const cut = (str, px, room) => { const t = Tn.fitted(str, px, room); return Array.from(t).length > 35 ? Array.from(t).slice(0, 32).join('').trim() + '...' : t; };

/* ---------------- what it says ---------------- */
const NOW = (get) => get || (() => undefined), speedOf = (get) => (Ps.unitsOf(NOW(get)).speed ? G.SCALES.mph : G.SCALES.kmh), warmOf = (get) => Ps.unitsOf(NOW(get)).temp, pureOf = (get) => NOW(get)('msportPure') === true;
/** '4', in manual and in S as well: the letter is BMW's own, at the foot; 'P', 'R', 'N'. */
const gearOf = (s) => { const g = Fo.gearOf(s); return /\d$/.test(g) ? g.slice(-1) : g; };
const said = (s, get) => Fo.said(s, Ps.asFocus(get)), signOf = (s, get) => (get('msportLimit') !== false && s.limit && num(s.limit.value) ? s.limit : null);
/** The speed in the other unit. */
const otherOf = (s, get) => (get('msportBoth') === false ? null : num(s.speedMph) ? Fm.speed(Ps.unitsOf(get).speed ? s.speedMph * KM : s.speedMph, get('speedCal')) : DASH);
/** Fuel in percent, by halves; oil by whole degrees Fahrenheit: how finely the small needles go. */
const outer = (s) => [num(s.fuelPct) ? Math.round(clamp(s.fuelPct, 0, 100) * 2) / 2 : null, num(s.oilTempF) ? Math.round(s.oilTempF) : null];

/** Every setting build() reads: see mt_engine.js. */
const SETTINGS = ['redline', 'brightness', 'nightLevel', 'blackLevel', 'gearWindowX', 'carHold', 'tankLitres', 'speedCal', 'clock24', '_petrol', 'merSpeedUnit', 'merDistUnit', 'merTempUnit', 'msportRow', 'msportLimit', 'msportTurn', 'msportRight', 'msportOnMap', 'msportUnits', 'msportBadge', 'msportBoth', 'msportStreet', 'msportPure', 'bmrFlipG'];
const isHot = (rpm, get) => num(rpm) && Math.round(rpm / 10) * 10 >= Rl.of(get).red;
/** A needle: its two ends, and [its angle, 1: there is a value, the angle the light begins at, 1: charging]. */
function needle(C_, S, v) {
    const from = S.low === undefined ? 0 : r4(C_.posed(S.at[0]).a), q = C_.posed(G.placeOf(num(v) ? v : S.marks[0], S)); return [q.p.concat(q.q).map(r1), [r4(q.a), num(v) ? 1 : 0, from, num(v) && S.low !== undefined && v < 0 ? 1 : 0]];
}
const leftNeedle = (mph, get) => needle(G.ARC, speedOf(get), num(mph) ? (Ps.unitsOf(get).speed ? mph : mph * KM) : null);
const rightNeedle = (b, get) => (Ps.powerOf(b, get) ? needle(G.ARC, G.SCALES.power, num(b.ePowerPct) ? clamp(b.ePowerPct, -100, 100) : null) : needle(G.ARC, G.SCALES.rpm, num(b.rpm) ? b.rpm / 1000 : null));

/** Focus shows a turn the whole way only over its map: what it is told to have in the middle. */
const wayOf = (get) => (get('msportTurn') === 'map' ? 'map' : 'none');
/** °F or °C, psi or bar: the card's units, and its scales' figures. */
const metricOf = (get) => { const u = Ps.unitsOf(NOW(get)), p = u.press, t = u.temp; return { press: p ? 'psi' : 'bar', temp: t ? '°F' : '°C', boost: p ? '30' : '2.0', rows: [[t ? ['150', '210', '270'] : ['66', '99', '132']], [p ? ['0', '15', '30'] : ['0', '1.0', '2.0']]] }; };
const cardOf = (b, get, page, put) => ({ page, s: b, q: said(b, get), put, metric: metricOf(get), miles: Ps.unitsOf(get).dist });
/** What the page is called, for three seconds after the BC button. */
const TITLE = { gear: 'Gear', media: 'Media', trip: 'Trip data', engine: 'Engine', sport: 'Sport', g: 'G meter', tires: 'Tires', setup: 'Setup', clean: 'Nothing' };
/** All that build() shows of the signals, as it shows it, apart from where the large needles stand (needles()). */
function seen(s, get, page, map) { const b = Bt.bounded(s), L = signOf(b, get); return [Fo.seen(s, Ps.asFocus(get), wayOf(get)), !!map, Cd.seen(cardOf(b, get, page)), otherOf(b, get), outer(b), L, !!L && Vs.tooFast(b)]; }
/** Where both needles are, mph: as it moves between two values of the car, revs and power as in s; pull: the G meter's [x, y] in g while it shows, or null. */
function needles(s, get, mph, pull) { const left = leftNeedle(Bt.within(mph, Bt.LIMITS.speedMph), get), R = rightNeedle(Bt.bounded(s), get), dot = pull ? Cd.dotAt(pull) : null; return { left, right: R, dot, key: [left, R, dot].join() }; }
/** The same picture with them elsewhere: only these layers are looked at and sent (mt_cluster.js, view.only). */
function withNeedles(base, at) {
    const U = base.uniforms, go = (u, n) => Object.assign({}, u, { u_ndl: n[0], u_ang: n[1] }), o = { left: go(U.left, at.left), right: go(U.right, at.right) }; if (at.dot) o.card = Object.assign({}, U.card, { u_dot: at.dot, u_at: U.card.u_at.slice(0, 3).concat(1) });
    return Object.assign({}, base, { base, only: Object.keys(o), uniforms: Object.assign({}, U, o) });
}

const NONE = 9, part = (q) => [q[0] / MwG.SMALL.w, q[1] / MwG.SMALL.h, q[2] / MwG.SMALL.w, q[3] / MwG.SMALL.h].map(r4), RED = [0.9, 0.09, 0.12], BLUE = [0.16, 0.42, 0.85], BLACK = [0, 0, 0], angleAt = (C_, S, v) => r4(C_.posed(G.placeOf(v, S)).a);
function build(input) {
    const get = input.get, s = Bt.bounded(input.signals), as = Ps.asFocus(get), X = {}, page = Ps.PAGES.indexOf(input.page) >= 0 ? input.page : 'gear', from = Fo.build(Object.assign({}, input, { page: wayOf(get), title: null, get: as })), U = {}, B1 = [from.bright], row = get('msportRow') !== false && !input.fresh;
    TEXTS.forEach((l) => { X[l.name] = { text: '', color: [1, 1, 1, 1] }; }); const put = writer(X, from.bright), dim = (t, c) => (t === DASH || t === Fm.DASH ? QUIET : c);

    /* the middle: the phone's map, the turn card, the page's name */
    X.demo = from.texts.demo; const hide = [], way = input.demo ? null : Tn.shown(s.turn, get('msportTurn'), wayOf(get)), tx = Tn.card({ turn: way, cx: 960, y: G.TURN.y, put, U, B1, hide, sheet: [MwG.SMALL.w, MwG.SMALL.h] }), tab = input.title && TITLE[input.title];
    if (tab) put('tab', tab, 960, Ce.TAB.name, 'center', 27, INK);

    /* inside the right arc: the gear over its line, or a card */
    const card = cardOf(s, get, page, put), m = page === 'media' ? Cd.songOf(s) : null, cover = m && m.cover ? m.cover : null;
    U.card = Object.assign({ u_bright: B1 }, Cd.fill(card) || { u_at: [0, 0, 1, 0], u_val: [-1, -1, 2, 0], u_dot: [0, 0] }); U.song = Object.assign({ u_bright: B1 }, page === 'media' ? Cd.play(card, cut) : { u_song: [-1, 0] }); if (!Cd.CELL[page]) hide.push('card'); if (page !== 'media') hide.push('song');
    const was = Object.assign({}, from.uniforms.bg, pureOf(get) ? { u_base: [0, 0, 0] } : {}); U.scene = { u_bright: B1, u_base: was.u_base, u_map: [input.map ? 1 : 0], u_tab: [tab ? 1 : 0], u_note: [input.note ? 1 : 0] };
    U.bg = U.top = { u_bright: B1, u_base: was.u_base, u_bar: [page === 'gear' ? 1 : 0], u_note: [input.note ? 1 : 0], u_gearWin: was.u_gearWin, u_holdWin: was.u_holdWin, u_parkWin: was.u_parkWin, u_strip: [row ? 0 : 1, input.fresh ? 1 : 0, get('msportStreet') !== false ? 1 : 0] }; U.sideL = U.sideR = Object.assign({ u_map: [input.map ? 1 : 0] }, U.bg);

    /* the arcs */
    const Z = Rl.of(get), hot = isHot(Bt.newest(s), get), R = G.READ, q = said(s, get), E = Ps.powerOf(s, get), gear = gearOf(s), su = q.U.speed ? 'mph' : 'km/h', limit = signOf(s, get), other = otherOf(s, get), ready = from.texts.ready.text !== '', L = leftNeedle(s.speedMph, get), N = rightNeedle(s, get), rev = (rpm) => angleAt(G.ARC, G.SCALES.rpm, rpm / 1000);
    U.left = { u_bright: B1, u_side: [0], u_ndl: L[0], u_ang: L[1], u_zone: [-1, NONE, NONE], u_low: BLACK, u_part: [0] }; U.right = { u_bright: B1, u_side: [1], u_ndl: N[0], u_ang: N[1], u_zone: E ? [-1, NONE, NONE] : [-1, rev(Z.warn), rev(Z.red)], u_low: BLACK, u_part: [E ? 2 : 1] };
    put('speed', q.speed, R.speed, R.y, 'right', wide(R.cap), limit && Vs.tooFast(s) ? AMBER : dim(q.speed, INK)); put('unit', su, R.unit, R.y, 'left', 32, SOFT); if (other !== null) { put('speed2', other, R.speed, R.low, 'right', wide(R.lowCap), dim(other, INK)); put('unit2', q.U.speed ? 'km/h' : 'mph', R.unit, R.low, 'left', 30, SOFT); }
    if (page === 'gear') put('gear', gear, R.gear, R.y, 'center', wide(R.cap), hot ? Bt.RED : dim(gear, INK)); put('wordL', su, R.word[0], R.word[2], 'center', 32, DIM); put('wordR', E ? (ready ? 'READY' : 'ePower %') : '1/min x1000', R.word[1], R.word[2], 'center', 32, ready && E ? INK : DIM);

    /* fuel and oil, outside */
    const O = outer(s), T = warmOf(get) ? G.SCALES.degF : G.SCALES.degC, deg = (v) => (warmOf(get) ? v : (v - 32) / 1.8), f0 = needle(G.FLANK, G.SCALES.fuel, O[0]), o0 = needle(G.FLANK, T, O[1] === null ? null : deg(O[1])), crit = C.GAUGE.oil.crit * 1.8 + 32;
    U.fuel = { u_bright: B1, u_side: [0], u_ndl: f0[0], u_ang: f0[1], u_zone: [angleAt(G.FLANK, G.SCALES.fuel, 12.5), NONE, NONE], u_low: RED, u_part: [1] }; U.oil = { u_bright: B1, u_side: [1], u_ndl: o0[0], u_ang: o0[1], u_zone: [angleAt(G.FLANK, T, deg(140)), NONE, angleAt(G.FLANK, T, deg(crit))], u_low: BLUE, u_part: [2] };

    /* over the middle: a badge, out of a turn's way; the sign */
    const badge = input.demo || tx !== undefined ? 'none' : Ps.badgeOf(get); U.badge = { u_bright: B1, u_part: part(MwG.SMALL.badge), u_fold: from0.badge }; if (badge !== 'm') hide.push('badge'); if (badge === 'name') put('name', '530e', 960, G.BADGE.y + 36, 'center', 46, '#d4d8de');
    U.sign = { u_bright: B1, u_kind: [limit && !input.fresh ? (limit.us ? 1 : 2) : 0] };
    if (limit && !input.fresh) { const r = G.SIGN; put('limit', String(Math.round(limit.value)), r.x + r.w / 2, r.y + (limit.us ? 62 : 48), 'center', limit.value < 100 ? 33 : 26, '#14171c'); } else hide.push('sign');

    /* the foot: how far it goes, the clock, outside; the street, the driving mode and the gear's letter are BMW's own */
    U.rangeIcon = { u_bright: B1, u_tone: vec('#a4a9b1'), u_part: part(MwG.SMALL.range) };
    if (row) {
        const W_ = G.ROW, h12 = get('clock24') === false, time = Fm.clock(input.clock, !h12), on = time.indexOf('-') < 0, clock = on ? time : DASH;
        put('rangeUnit', q.U.dist ? 'mi' : 'km', W_.range + put('range', q.range, W_.range, W_.y, 'left', 42, dim(q.range, INK), 76) + 8, W_.y, 'left', 34, GREY); const w = put('clock', clock, W_.clock, W_.y, 'left', 42, dim(clock, INK)); if (on && h12) put('half', input.clock.h < 12 ? 'am' : 'pm', W_.clock + w + 9, W_.y, 'left', 34, GREY);
        put('outside', q.outside, W_.outside - 8 - put('outsideUnit', q.U.temp ? '°F' : '°C', W_.outside, W_.y, 'right', 34, GREY), W_.y, 'right', 42, dim(q.outside, INK), 110);
    } else hide.push('rangeIcon');
    return { uniforms: U, texts: X, hide, move: tx === undefined ? {} : { turn: tx }, bright: from.bright, pictures: { thumb: cover ? { key: cover.id, make: () => jpeg.scaleCrop(cover.image, PICTURES.thumb.w, PICTURES.thumb.h) } : { key: 0 } } };
}
/** How the badge's M folds, as iD8 Road View has it. */
const from0 = { badge: [r4(30 * MwG.MARK.badge / 68 / MwG.BADGE_RECT.w)] };

const SHADERS = Object.assign({}, MwS, FoS, SH, { card: Cd.card, song: Cd.song }), once = () => 'once';
/** The right arc's two scales in one sheet, sixteen steps each (mt_mwing_art.js halves()): the one changes into the other at once. */
const pair = () => { const a = Art.ink(G.SCALES.rpm, 1); return { w: a.w, h: a.h, data: MwA.halves(a.data, Art.ink(G.SCALES.power, 1).data) }; };
const artKeys = { left: (get) => (speedOf(get) === G.SCALES.mph ? 'mph' : 'kmh'), right: once, band: once, shade: (get) => (pureOf(get) ? 'black' : 'blades'), flanks: (get) => (warmOf(get) ? 'F' : 'C'), small2: once, small: once, cards: (get) => JSON.stringify(metricOf(get)) };
module.exports = {
    SPIN: ['song'],       // the layers with the song's cover, or the record in its place (mt_vinyl.js)
    id: 'msport', SETTINGS, EFFECTS, TEXTS, TEXT, CENTER, gearOf, said, outer, unitsOf: Ps.unitsOf, build, seen, needles, withNeedles,
    get FACES() { return { w: F.wide, b: F.narrow, l: light() }; },
    shaders: () => { const o = {}; EFFECTS.forEach((e) => { if (!o[e.shader]) o[e.shader] = SHADERS[e.shader](); }); return o; },
    sheetSize: (e) => (e.sheet === 'small' ? MwG.SMALL : e.sheet === 'left' || e.sheet === 'right' || e.sheet === 'band' ? G.ATLAS : e.sheet === 'cards' ? Cd.ATLAS : e.sheet === 'shade' ? G.SHADE : e.rect),
    art: { left: (get) => Art.ink(speedOf(get), 0), right: pair, band: () => Art.band(), flanks: (get) => Art.flanks(warmOf(get)), small2: Art.small, shade: (get) => Art.shade(0, pureOf(get)), small: Fo.art.small, cards: (get) => Cd.sheet(metricOf(get)) },
    paintSteps: (get) => Art.steps(pureOf(get)), PICTURES, paintKey: (get) => (pureOf(get) ? 'black' : 'once'), painted: () => ({}),
    artKey: (get) => Object.keys(artKeys).map((k) => artKeys[k](get)).join(), artKeys,
};
