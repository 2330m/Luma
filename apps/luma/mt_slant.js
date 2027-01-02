'use strict';
/**
 * mt_slant.js - the iD8 Sport design: everything leans. At the left four bars on a wing of glass, then the gear, very large, over the speed; at the right the revs on a
 * leaning bar, oil and fuel. What every layer shows, as plain data. Pure, Node 8. mt_cluster.js draws it. The foot is iD8 Road View's (mt_mwing.js foot()).
 *
 *   build(input) -> { uniforms, texts, hide, move, bright }
 *   input = { signals (mt_vista_state signalsOf; peaks: mt_mwing_state Peaks, for the G meter), page (mt_slant_state PAGES), clock, demo, night, fresh (just started: BMW's strip may have something to say), get }
 */
const C = require('./mt_config');
const Rl = require('./mt_redline');
const F = require('./mt_fonts');
const Fm = require('./mt_format');
const G = require('./mt_slant_geom');
const SH = require('./mt_slant_shaders');
const Art = require('./mt_slant_art');
const Mw = require('./mt_mwing');
const MwG = require('./mt_mwing_geom');
const MwS = require('./mt_mwing_shaders');
const St = require('./mt_mwing_state');
const Ps = require('./mt_slant_state');
const Tn = require('./mt_turn');
const Bt = require('./mt_gauges');
const Ax = require('./mt_apex_state');
const { tooFast } = require('./mt_vista_state');
const { Sheet } = require('./mt_raster');

const num = (v) => typeof v === 'number' && isFinite(v), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r1 = (v) => Math.round(v * 10) / 10, r3 = (v) => Math.round(v * 1000) / 1000, r4 = (v) => Math.round(v * 1e4) / 1e4, vec = (h) => [1, 3, 5].map((i) => r3(parseInt(h.substr(i, 2), 16) / 255));
const INK = '#f8fafc', DIM = '#8b95a3', DASH = require('./mt_shared').DASH, ones = (s) => s.replace(/1/g, '¹');
const wide = (c) => c * F.wide.size / F.wide.capHeight, unit = (px) => F.regular.capHeight * px / F.regular.size;

const own = (r) => ({ x: r.x, y: r.y, w: r.w, h: r.h }), SIGNS = { trap: MwG.TRAP_RECT, sign: MwG.SIGN_RECT };
const EFFECTS = [
    // the ground in pieces side by side (G.GROUNDS), the wing among them
    { name: 'bg', shader: 'ground', rect: G.GROUNDS.foot, z: 0 }, { name: 'right', shader: 'ground', rect: G.GROUNDS.right, z: 0 }, { name: 'top', shader: 'flat', rect: G.GROUNDS.top, z: 0 }, { name: 'left', shader: 'flat', rect: G.GROUNDS.left, z: 0 },
    { name: 'wing', shader: 'wing', rect: own(G.WING), z: 0, sheet: 'wing', exact: true },
    { name: 'rail', shader: 'rail', rect: G.RAIL, z: 5 }, { name: 'tip', shader: 'tip', rect: G.TIP, z: 5 },
    { name: 'bars', shader: 'bars', rect: G.RECT_ROWS, z: 8, sheet: 'bars' }, { name: 'tach', shader: 'tach', rect: own(G.TACH), z: 10, sheet: 'revs' },
    { name: 'oil', shader: 'sub', rect: G.SUB.oil, z: 8, sheet: 'oil' }, { name: 'fuel', shader: 'sub', rect: G.SUB.fuel, z: 8, sheet: 'fuel' },
    { name: 'mark', shader: 'mark', rect: G.MARK, z: 8, sheet: 'small' }, { name: 'rangeIcon', shader: 'ink', rect: G.ICON, z: 8, sheet: 'small' }, { name: 'trap', shader: 'trap', rect: SIGNS.trap, z: 8 }, { name: 'sign', shader: 'sign', rect: SIGNS.sign, z: 9, sheet: 'small' },
].concat(Mw.EFFECTS.filter((e) => Mw.WIDGETS.indexOf(e.name) >= 0),      // moved to the left pane (G.SHIFT)
    // last, so that the service has the design's own shaders first: it takes 16 at once, then one every 125 ms
    { name: 'turn', shader: 'turn', rect: { x: G.TURN.x - Tn.FOOT, y: G.TURN.y, w: Tn.W, h: Tn.H }, z: 14, sheet: 'small' });

/** Text layers: each is written from its left end and gets its place and size with its string. The foot's are iD8 Road View's own. */
const TEXTS = [], TEXT = {}, face = (k) => (k === 'w' ? F.wide : k === 'b' ? F.narrow : Mw.units());
function layer(name, k, px, max, w) {
    const f = face(k), h = Math.ceil(f.line * px / f.size); TEXT[name] = { name, face: k, cap: f.capHeight * px / f.size, px, x: 960, baseline: 360, align: 'left', w, max, spacing: 0, psize: f.line * px / f.size, z: 30, rect: { x: 960, y: 200, w, h, size: h } }; TEXTS.push(TEXT[name]);
}
layer('gear', 'w', wide(G.READ.gearCap), 2, 260); layer('speed', 'w', wide(G.READ.speedCap), 4, 240); layer('unit', 'r', 27, 4, 80); layer('unitR', 'r', 27, 14, 200); for (let i = 0; i < 4; i++) layer('d' + i, 'w', wide(20), 1, 40);
Mw.FOOT.concat('far', Object.keys(Mw.TEXT).filter((n) => /^[vn][0-9]$/.test(n))).forEach((n) => { TEXT[n] = Mw.TEXT[n]; TEXTS.push(TEXT[n]); });

/* ---------------- the four bars ---------------- */
const F0 = (c) => c * 9 / 5 + 32;
/**
 * What the bars show: only what the car sends. A plug-in hybrid: boost, coolant, the electric motor's power, the battery's charge. A petrol car has no electric motor: oil and the
 * average use in their places. { id, scale, unit, ends (which ends of its line are coloured), of(signals) -> [value, from, to, level] }
 */
const BARS = {
    boost: { scale: ['0', '14.5', '29'], unit: 'psi', ends: 0, of: (s) => [s.boostPsi, 0, 29, 0] },
    coolant: { scale: ['150', '210', '270'], unit: '°F', ends: 1, of: (s) => [s.coolantTempF, 150, 270, Ax.waterLevel(s.coolantTempF)] },
    power: { scale: ['0', '50', '100'], unit: '%', ends: 0, of: (s) => [num(s.ePowerPct) ? Math.abs(Math.round(s.ePowerPct)) : null, 0, 100, num(s.ePowerPct) && s.ePowerPct < 0 ? 3 : 0] },
    battery: { scale: ['0', '50', '100'], unit: '%', ends: 0, of: (s) => [s.battSocPct, 0, 100, 0] },
    oil: { scale: ['120', '210', '300'], unit: '°F', ends: 2, of: (s) => [s.oilTempF, 120, 300, Ax.oilLevel(s.oilTempF)] },
    use: { scale: ['0', '25', '50'], unit: 'mpg', ends: 0, of: (s) => [s.tripMpg, 0, 50, 0] },
};
const barsOf = (get) => (get('_petrol') === true ? ['boost', 'coolant', 'oil', 'use'] : ['boost', 'coolant', 'power', 'battery']);
/** [how far it is filled, its level]; -1: not known. Steps of half a pixel. */
const fill = (id, s) => { const q = BARS[id].of(s), w = 2 * (G.ROWS.x1 - G.ROWS.x0); return num(q[0]) ? [r4(Math.round(clamp((q[0] - q[1]) / (q[2] - q[1]), 0, 1) * w) / w), q[3]] : [-1, 0]; };

/* ---------------- the sheets: figures, signs ---------------- */
const sheet = (r) => new Sheet(r.w, r.h, r.x, r.y);
const ICON = {
    boost: (s, x, y) => { s.ring(x, y, 15, 3.2); s.ring(x, y, 7, 2); for (let i = 0; i < 10; i++) { const t = i * Math.PI / 5; s.line(x + 7 * Math.cos(t), y + 7 * Math.sin(t), x + 13 * Math.cos(t + 0.5), y + 13 * Math.sin(t + 0.5), 1.8); } s.disc(x, y, 3); s.fill([[x + 1, y - 16.5], [x + 20, y - 16.5], [x + 20, y - 5], [x + 12, y - 5]]); s.fill([[x - 20, y + 5], [x - 12, y + 5], [x - 1, y + 16.5], [x - 20, y + 16.5]]); },
    coolant: (s, x, y) => { s.line(x, y - 17, x, y + 3, 7); s.disc(x, y + 6, 6.5); [-14, -8, -2].forEach((k) => s.line(x + 6, y + k, x + 12, y + k, 2.6)); [12, 18].forEach((k) => { for (let i = -1; i < 2; i++) s.poly([[x + i * 13 - 6.5, y + k + 1.5], [x + i * 13 - 3, y + k - 1.2], [x + i * 13 + 1, y + k + 0.5], [x + i * 13 + 6.5, y + k + 1]], 2.6); }); },
    power: (s, x, y) => { s.fill([[x + 5, y - 19], [x + 9, y - 19], [x + 2.5, y - 3], [x - 10, y + 2]]); s.fill([[x - 5, y + 19], [x - 9, y + 19], [x - 2.5, y + 3], [x + 10, y - 2]]); s.fill([[x - 10, y + 2], [x - 1, y - 4], [x + 10, y - 2], [x + 1, y + 4]]); },
    battery: (s, x, y) => { s.poly([[x - 19, y - 9], [x + 19, y - 9], [x + 19, y + 14], [x - 19, y + 14], [x - 19, y - 9]], 3); s.fill([[x - 14, y - 15], [x - 6, y - 15], [x - 6, y - 9], [x - 14, y - 9]]); s.fill([[x + 6, y - 15], [x + 14, y - 15], [x + 14, y - 9], [x + 6, y - 9]]); s.line(x - 13, y + 2.5, x - 5, y + 2.5, 3); s.line(x + 5, y + 2.5, x + 13, y + 2.5, 3); s.line(x + 9, y - 1.5, x + 9, y + 6.5, 3); },
    oil: (s, x, y) => { s.fill([[x - 15, y], [x + 9, y], [x + 9, y + 14], [x - 11, y + 14]]); s.poly([[x - 15, y + 1], [x - 22, y - 4], [x - 24, y]], 2.6); s.poly([[x + 9, y + 11], [x + 22, y - 3]], 2.8); s.line(x + 1, y - 18, x + 1, y + 2, 4.5); [-16, -11, -6].forEach((k) => s.line(x + 5, y + k, x + 11, y + k, 2.2)); s.disc(x + 23, y + 8, 2.4); },
    use: (s, x, y) => { s.ring(x, y + 5, 11, 3); s.fill([[x, y - 18], [x + 9, y - 1], [x - 9, y - 1]]); s.line(x - 4, y + 5, x + 4, y + 5, 2.4); },
    fuel: (s, x, y) => { s.fill([[x - 15, y - 1], [x - 1, y - 1], [x - 1, y + 13], [x - 15, y + 13]]); s.poly([[x - 14, y], [x - 14, y - 13], [x - 2, y - 13], [x - 2, y]], 2.4); s.line(x - 17, y + 14, x + 1, y + 14, 2.4); s.poly([[x, y + 2], [x + 3, y + 3], [x + 3.6, y + 9], [x + 5.4, y + 11], [x + 7.4, y + 9], [x + 7.2, y - 4], [x + 3, y - 9.5]], 2); s.fill([[x + 12, y - 4], [x + 18, y], [x + 12, y + 4]]); },
};
function bars(get) {
    const R = G.ROWS, s = sheet(G.RECT_ROWS);
    barsOf(get || (() => undefined)).forEach((id, i) => { const B = BARS[id], y = R.y[i], put = (t, x, align) => s.text(F.wide, ones(t), x, y, R.cap, { align }); put(B.scale[0], R.x0 + 5, 'left'); put(B.scale[1], (R.x0 + R.x1) / 2 + 5, 'center'); put(B.scale[2], R.x1 + 5, 'right'); s.text(F.regular, B.unit, R.x1 + 15, y, unit(21), { align: 'left' });      // over the bar's upper corners, which lean; the units in one column
        ICON[id](s, R.icon, y + 5); });
    return s;
}
function revs() { const T = G.TACH, s = sheet(own(T)); G.REV.marks.forEach((v) => { const y = G.heightOf(v * 1000 / G.REV.max); s.text(F.wide, ones(String(v)), G.edge(y) + T.broad + T.gap + 15, y + T.cap / 2, T.cap, { align: 'center' }); }); return s; }
function bar(i) {
    const S = G.SUB, id = i ? 'fuel' : 'oil', s = sheet(S[id]); (i ? ['0', '1/2', '1'] : ['120', '210', '300']).forEach((t, n) => s.text(F.wide, ones(t), S.nums[i][n][0], S.nums[i][n][1], S.cap, { align: 'right' })); if (!i) s.text(F.regular, '°F', S.unit[0], S.unit[1], unit(24), { align: 'center' });
    if (i) ICON.fuel(s, S.icon[i][0], S.icon[i][1]); else { const k = new Sheet(60, 50, -30, -25), x = S.icon[0][0], y = S.icon[0][1]; ICON.oil(k, 0, 0); for (let b = 0; b < 48; b++) for (let a = 0; a < 58; a++) { const u = (a - 29) * 1.25, v = (b - 24) * 1.25, px = Math.round(u + 29.5), py = Math.round(v + 24.5); if (px >= 0 && px < 60 && py >= 0 && py < 50) s.plot(x - S.oil.x + a - 29, y - S.oil.y + b - 24, k.data[py * 60 + px] / 255); } }
    return s;
}

/** Every setting build() reads: see mt_engine.js. */
const SETTINGS = ['redline', 'brightness', 'nightLevel', 'blackLevel', 'gearWindowX', 'carHold', 'tankLitres', 'speedCal', 'clock24', '_petrol', 'slantRow', 'slantLimit', 'slantTurn', 'bmrFlipG'];
const NONE = [G.TACH.zero, 0], isHot = (rpm, get) => num(rpm) && Math.round(rpm / 10) * 10 >= Rl.of(get).red, needle = (rpm) => (num(rpm) ? [r1(G.heightOf(rpm / G.REV.max)), 1] : NONE);

/** All that build() shows of the signals, as it shows it, apart from what moves thirty times a second (needles()). */
function seen(s, get, page) {
    const b = Bt.bounded(s), v = b.speedMph, g = (id) => { const x = Bt.gauge(id, b); return [x.at === null ? -1 : r3(x.at), x.level]; };
    return [page, page !== 'bars' && Mw.shows(b, page), num(b.rpm), isHot(Bt.newest(b), get), num(v) && Fm.speed(v, get('speedCal')), tooFast(b), Ax.gearText(b), St.modeOf(b, get('_petrol') === true), g('fuel'), g('oil'), Ax.show(b.fuelRangeMi, ''), num(b.ambientF) ? Math.round(b.ambientF) : null, b.limit, barsOf(get).map((id) => { const f = fill(id, b); return [f[0] < 0, f[1]]; }), Tn.shown(b.turn, get('slantTurn'), page), b.alert];
}
/** Where the revs are, and what moves on the left pane: the four bars, or the G meter's dot (pull: [x, y] in g). s: the signals with what moves evenly between two values of the car already in them. */
function needles(s, get, page, pull) { const b = Bt.bounded(s), tach = needle(b.rpm), bars = page === 'bars' ? barsOf(get).map((id) => fill(id, b)[0]) : null, dot = page === 'g' && pull ? Mw.dotAt(pull, s.peaks) : null; return { tach, bars, dot, key: [tach, bars, dot].join() }; }
/** The same picture with them elsewhere: only these layers are looked at and sent (mt_cluster.js, view.only). */
function withNeedles(base, at) {
    const U = base.uniforms, o = { tach: Object.assign({}, U.tach, { u_val: at.tach }) }; if (at.bars) o.bars = Object.assign({}, U.bars, { u_a: at.bars }); if (at.dot) o.meter = Object.assign({}, U.meter, { u_dot: at.dot });
    return Object.assign({}, base, { base, only: Object.keys(o), uniforms: Object.assign({}, U, o) });
}

function build(input) {
    const get = input.get, s = Bt.bounded(input.signals), U = {}, X = {}, hide = [], level = (k, d, lo) => clamp((num(get(k)) ? get(k) : d) / 100, lo, 1);
    const bright = level('brightness', 100, 0.3) * (input.night ? level('nightLevel', 55, 0.25) : 1), black = clamp(num(get('blackLevel')) ? get('blackLevel') : 0, 0, 24) / 255, B1 = [bright];
    TEXTS.forEach((l) => { X[l.name] = { text: '', color: [1, 1, 1, 1] }; });
    const put = Mw.writer(TEXT, X, bright), dim = (t, c) => (t === DASH ? DIM : c), win = (r) => [r.x, r.y, r.w, r.h], row = get('slantRow') !== false, page = Ps.PAGES.indexOf(input.page) >= 0 ? input.page : 'bars';

    const base = { u_bright: B1, u_base: [black, black, r3(black * 1.15)] }; U.top = U.left = base; U.wing = Object.assign({ u_map: [page === 'map' ? 1 : 0] }, base);
    U.bg = U.right = Object.assign({ u_note: [input.note ? 1 : 0], u_gearWin: Mw.gearWindow(get), u_strip: [input.fresh || !row ? 1 : 0, input.fresh ? 1 : 0], u_holdWin: get('carHold') !== false ? win(C.CAR.holdWindow) : [0, 0, 0, 0], u_parkWin: win(C.CAR.parkWindow) }, base);
    U.rail = U.tip = { u_bright: B1 }; if (input.demo) put('demo', 'DEMO', 960, 142, 'center', 16, '#f58b1f');

    /* the revs, the gear, the speed */
    const Z = Rl.of(get), at = (rpm) => r1(G.heightOf(rpm / G.REV.max)), hot = isHot(Bt.newest(s), get), R = G.READ, limit = get('slantLimit') !== false && s.limit && num(s.limit.value) ? s.limit : null;
    U.tach = { u_bright: B1, u_val: needle(s.rpm), u_zone: [at(Z.warn), at(Z.red), Z.cut === null ? -1 : at(Z.cut)], u_hot: [hot ? 1 : 0] }; put('unitR', '1/min x1000', 1504, 103, 'center', 27, '#c9ccd4');
    const gear = Ax.gearText(s), mph = num(s.speedMph) ? Fm.speed(s.speedMph, get('speedCal')) : DASH;
    put('gear', gear, R.gear, R.gearY, 'center', wide(R.gearCap), hot ? Bt.RED : dim(gear, INK)); put('speed', mph, R.speed, R.speedY, 'right', wide(R.speedCap), limit && tooFast(s) ? '#ffb02e' : dim(mph, INK)); put('unit', 'mph', R.unit, R.speedY, 'left', 27, '#e6ecfb');

    /* the left pane: the four bars, the map, or a widget; oil and fuel */
    hide.push.apply(hide, ['bars'].concat(Mw.WIDGETS).filter((n) => n !== (page === 'bars' ? 'bars' : Mw.LAYER[page])));
    const cover = Mw.widget({ s, get, page, put: (n, str, x, y, al, px, c, room) => put(n, str, x + G.SHIFT, y, al, px, c, room && Math.min(room, 400)), U, B1 });
    const ids = barsOf(get), q = ids.map((id) => fill(id, s)); U.bars = { u_bright: B1, u_a: q.map((x) => x[0]), u_hot: q.map((x) => x[1]), u_ends: ids.map((id) => BARS[id].ends) };
    if (page === 'bars') q.forEach((x, i) => { if (x[0] < 0) put('d' + i, DASH, (G.ROWS.x0 + G.ROWS.x1) / 2 - 2, G.ROWS.y[i] + 24, 'center', wide(20), '#a9b4cc'); });
    ['oil', 'fuel'].forEach((id, i) => { const v = Bt.gauge(id, s); U[id] = { u_bright: B1, u_side: [i], u_val: [v.at === null ? -1 : r3(v.at)], u_tone: vec(v.level === 2 ? Bt.RED : v.level === 1 ? Bt.AMBER : v.at === null ? DIM : '#e9edf7') }; });

    /* the M; the foot */
    const S = MwG.SMALL, part = (p) => [p[0] / S.w, p[1] / S.h, p[2] / S.w, p[3] / S.h].map(r4); U.mark = { u_bright: B1, u_part: part(S.badge), u_fold: [r4(30 * MwG.MARK.badge / 68 / MwG.BADGE_RECT.w)] }; U.rangeIcon = { u_bright: B1, u_tone: vec('#dfe0e2'), u_part: part(S.range) };
    const sx = Mw.foot({ s, get, input, put, U, B1, hide, limit, row: row ? G.ROW : null });
    Tn.card({ alert: s.alert, turn: Tn.shown(s.turn, get('slantTurn'), page), x: G.TURN.x, y: G.TURN.y, put, U, B1, hide, sheet: [MwG.SMALL.w, MwG.SMALL.h] });
    return { uniforms: U, texts: X, hide, move: Object.assign({ sign: sx }, MOVE), bright, pictures: Mw.picture(cover) };
}

const MOVE = {}; Mw.EFFECTS.forEach((e) => { if (Mw.WIDGETS.indexOf(e.name) >= 0) MOVE[e.name] = e.rect.x + G.SHIFT; });
const SHADERS = Object.assign({}, MwS, SH, { bars: SH.rows, rows: MwS.rows, trap: () => MwS.trap('#1c3a96', '#2f5cd6'), sign: MwS.sign, mark: MwS.mark, ink: MwS.ink });
module.exports = {
    SPIN: ['cover'],       // the layers with the song's cover, or the record in its place (mt_vinyl.js)
    id: 'slant', SETTINGS, EFFECTS, TEXTS, TEXT, BARS, barsOf, build, seen, needles, withNeedles,
    get FACES() { return { w: F.wide, b: F.narrow, r: Mw.units() }; },
    shaders: () => { const o = {}; EFFECTS.forEach((e) => { if (!o[e.shader]) o[e.shader] = SHADERS[e.shader](); }); return o; },
    sheetSize: (e) => (e.sheet === 'small' ? MwG.SMALL : e.rect),
    art: { wing: () => Art.wing(), bars, revs, rows: Mw.art.rows, note: Mw.art.note, tires: Mw.art.tires, oil: () => bar(0), fuel: () => bar(1), small: Mw.small },
    paintSteps: () => Art.steps(),
    PICTURES: Mw.PICTURES, paintKey: () => 'once', painted: () => ({}),
    /** Only the bars' figures and signs depend on the car. */
    artKey: (get) => (get('_petrol') === true ? 'petrol' : 'hybrid'), artKeys: { bars: (get) => (get('_petrol') === true ? 'petrol' : 'hybrid'), wing: () => 'once', revs: () => 'once', oil: () => 'once', fuel: () => 'once', small: () => 'once', rows: () => 'once', note: () => 'once', tires: () => 'once' },
};
