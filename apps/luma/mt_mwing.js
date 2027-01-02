'use strict';
/**
 * mt_mwing.js - the iD8 Road View design: the speed on a blue gauge at the left, the revs on a red one at the right, each bent like a wing's edge, speed and
 * gear large between them, and in the middle the phone's map, the driver's M, or a widget. What every layer shows, as plain data. Pure, Node 8. mt_cluster.js draws it.
 *
 *   build(input) -> { uniforms, texts, hide, move, bright }
 *   input = { signals (mt_vista_state signalsOf; peaks: mt_mwing_state Peaks, for the G meter), page, clock, demo, night, fresh (just started: BMW's strip may have something to say), get }
 */
const C = require('./mt_config');
const Rl = require('./mt_redline');
const F = require('./mt_fonts');
const Fm = require('./mt_format');
const G = require('./mt_mwing_geom');
const SH = require('./mt_mwing_shaders');
const Art = require('./mt_mwing_art');
const St = require('./mt_mwing_state');
const Bt = require('./mt_gauges');
const Ax = require('./mt_apex_state');
const Gs = require('./mt_shared');
const { tooFast } = require('./mt_vista_state');
const { Sheet } = require('./mt_raster');
const Tn = require('./mt_turn');
const jpeg = require('./mer_jpeg');
const Vs = require('./mt_vista_state');

const num = (v) => typeof v === 'number' && isFinite(v);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r3 = (v) => Math.round(v * 1000) / 1000, r2 = (v) => Math.round(v * 100) / 100, r1 = (v) => Math.round(v * 10) / 10, r4 = (v) => Math.round(v * 1e4) / 1e4;
const VEC = {};
const vec = (h) => VEC[h] || (VEC[h] = [1, 3, 5].map((i) => r3(parseInt(h.substr(i, 2), 16) / 255)));
/** The units' face with no more than they need. */
let few = null; const units = () => few || (few = F.subset(F.regular, 'mph km/h 1/min x1000 apm i°F–'));
const face = (k) => (k === 'w' ? F.wide : k === 'b' ? F.narrow : units());
const cap = (k, px) => face(k).capHeight * px / face(k).size;
const width = (k, s, px) => F.width(face(k), s, cap(k, px), 0);
/** The px at which a face's capitals are so tall. */
const pxOf = (k, c) => c * face(k).size / face(k).capHeight;
/** The wide face's 1 with a short flag: its own one reads as a 7 in small numbers. */
const ones = (s) => s.replace(/1/g, '¹');
const ZERO = [0, 0, 0, 0], INK = '#f8fafc', SOFT = '#c4c7cb', DIM = '#8b95a3', DASH = Gs.DASH;

const EFFECTS = [
    // the ground in pieces side by side (G.GROUNDS); mapGround takes the place of all but the foot while the map is there
    { name: 'bg', shader: 'ground', rect: G.FOOT, z: 0 }, { name: 'mapGround', shader: 'ground', rect: G.MAP_GROUND, z: 0 }, { name: 'sideR', shader: 'ground', rect: G.GROUNDS.sideR, z: 0 },
].concat(['top', 'sideL', 'inL', 'inR'].map((name) => ({ name, shader: 'plain', rect: G.GROUNDS[name], z: 0 })), Object.keys(G.GLASS).map((name) => ({ name, shader: 'glass', rect: G.GLASS[name], z: 0, sheet: name, exact: true })), [
    { name: 'pane', shader: 'pane', rect: G.PANE, z: 0 },
    { name: 'light', shader: 'light', rect: G.LIGHT_RECT, z: 4 }, { name: 'lineTop', shader: 'line', rect: G.LINE_TOP, z: 5 }, { name: 'lineFoot', shader: 'foot', rect: G.LINE_FOOT, z: 5 },
    { name: 'word', shader: 'mark', rect: G.WORD_RECT, z: 12, sheet: 'small' }, { name: 'badge', shader: 'mark', rect: G.BADGE_RECT, z: 12, sheet: 'small' },
    { name: 'notch', shader: 'notch', rect: G.NOTCH_RECT, z: 9 },
    { name: 'rangeIcon', shader: 'ink', rect: G.ICON_RECT, z: 8, sheet: 'small' },
    { name: 'glowL', shader: 'glow', rect: G.GLOW_L, z: 7 }, { name: 'glowE', shader: 'glow', rect: G.GLOW_E, z: 7 },
    { name: 'left', shader: 'gauge', rect: G.RECT_L, z: 10, sheet: 'left' },
    { name: 'right', shader: 'gauge', rect: G.RECT_R, z: 10, sheet: 'right' },
    { name: 'fuel', shader: 'sub', rect: G.SUB_L, z: 8, sheet: 'fuel' },
    { name: 'oil', shader: 'sub', rect: G.SUB_R, z: 8, sheet: 'oil' },
    { name: 'trap', shader: 'trap', rect: G.TRAP_RECT, z: 8 },
    { name: 'sign', shader: 'sign', rect: G.SIGN_RECT, z: 9, sheet: 'small' },
    // the widgets: one of them at a time. Last, so that the design's own shaders are there first
    { name: 'rows', shader: 'rows', rect: G.ROWS, z: 9, sheet: 'rows', exact: true }, { name: 'meter', shader: 'meter', rect: G.METER, z: 9, sheet: 'note' }, { name: 'tires', shader: 'tires', rect: G.TIRES, z: 9, sheet: 'tires', exact: true }, { name: 'cover', shader: 'media', rect: G.MEDIA, z: 9, pictures: { u_cover: 'thumb' } },
    { name: 'turn', shader: 'turn', rect: { x: G.TURN.cx - 190, y: G.TURN.y, w: Tn.W, h: Tn.H }, z: 14, sheet: 'small' },
]).map((e) => Object.assign({}, e, { rect: { x: e.rect.x, y: e.rect.y, w: e.rect.w, h: e.rect.h } }));
const PICTURES = { thumb: { w: G.MEDIA.px, h: G.MEDIA.px } };
/** The colours of the glass, as its shader takes them. */
const GLASS = {}; Object.keys(G.GLASS).forEach((n) => { const o = GLASS[n] = { u_side: [G.GLASS[n].x < 960 ? 0 : 1], u_far: Art.reach(n).map((v) => r4(v / 255)) }; Art.STOPS[n].forEach((c, i) => { o['u_c' + i] = c.map((v) => r4(v / 255)); }); });
/** The center is a widget: only these come and go with it, and nothing else on the cluster changes. */
const LAYER = { engine: 'rows', setup: 'rows', sport: 'rows', g: 'meter', tires: 'tires', media: 'cover' }, FRAME = ['top', 'sideL', 'sideR'], SIGN_ONLY = ['inL', 'inR'].concat(Object.keys(G.GLASS), 'light', 'word'), WIDGETS = ['rows', 'meter', 'tires', 'cover'];
const hidden = (page) => (page === 'map' ? FRAME.concat(SIGN_ONLY, 'pane', WIDGETS) : page === 'clean' ? ['mapGround', 'pane'].concat(WIDGETS) : ['mapGround'].concat(SIGN_ONLY, WIDGETS.filter((w) => w !== LAYER[page])));

/** Text layers: each is written from its left end and gets its place and size with its string. */
const TEXTS = [], TEXT = {};
function layer(name, k, px, max, w) {
    const f = face(k), h = Math.ceil(f.line * px / f.size), t = { name, face: k, cap: cap(k, px), px, x: 960, baseline: 360, align: 'left', w, max, spacing: 0, psize: f.line * px / f.size, z: 30, rect: { x: 960, y: 200, w, h, size: h } };
    TEXTS.push(t); TEXT[name] = t;
}
layer('speed', 'w', pxOf('w', G.READ.cap), 4, 300); layer('unit', 'r', 27, 4, 80); layer('second', 'w', pxOf('w', G.READ.secondCap), 4, 150); layer('secondUnit', 'r', 26, 5, 80);
layer('gear', 'w', pxOf('w', G.READ.cap), 2, 130);
layer('unitL', 'r', 24, 4, 70); layer('unitR', 'r', 24, 14, 180);
layer('mode0', 'b', G.TRAP.px, 18, 290); layer('mode1', 'b', G.TRAP.px, 12, 190);
layer('clock', 'w', pxOf('w', G.ROW.cap), 6, 180); layer('half', 'r', 27, 2, 50); layer('range', 'w', pxOf('w', G.ROW.cap), 6, 150); layer('rangeUnit', 'r', 27, 2, 50); layer('outside', 'w', pxOf('w', G.ROW.cap), 5, 140); layer('outsideUnit', 'r', 27, 2, 50);
layer('limit', 'b', 33, 3, 70);
// the widgets': figures, and words
for (let i = 0; i < 8; i++) layer('v' + i, 'w', pxOf('w', 22), 5, 110); for (let i = 0; i < 4; i++) layer('n' + i, 'b', 32, 34, 470); layer('demo', 'b', 29, 48, 440); layer('far', 'w', pxOf('w', 21.5), 6, 130);      // demo: DEMO, and the next turn's street (the demo has no turns)

/* ---------------- the sheets: numbers, ticks, signs ---------------- */
const sheet = (r) => new Sheet(r.w, r.h, r.x, r.y);
function scale(right) {
    const N = G.NUMBERS, B = G.BAND, s = sheet(right ? G.RECT_R : G.RECT_L), S = right ? G.REV : G.SPEED, X = (x) => (right ? G.mirror(x) : x), last = S.marks.length - 1;
    S.marks.forEach((v, i) => {
        const p = G.point(i / last);
        [-1, 1].forEach((k) => s.line(X(G.edge(p[1], B.tick[0][0], B.tick[0][1]) + (i > 4 ? -k : k) * 0.6), p[1] + k * 0.7, X(G.edge(p[1], B.tick[1][0], B.tick[1][1]) + (i > 4 ? -k : k) * 0.6), p[1] + k * 0.7, 2));
        s.text(F.wide, ones(String(v)), X(p[0] - N.gap), p[1] + N.cap / 2, N.cap, { align: right ? 'left' : 'right' });
    });
    return s;
}
/** A pump with its filler side; a can with a thermometer in it. */
const MARK = {
    fuel: (s, x, y) => { s.fill([[x - 16, y - 1], [x - 2, y - 1], [x - 2, y + 13], [x - 16, y + 13]]); s.poly([[x - 15, y], [x - 15, y - 13], [x - 3, y - 13], [x - 3, y]], 2); s.line(x - 18, y + 14, x, y + 14, 2); s.poly([[x - 2, y + 2], [x + 1, y + 3], [x + 1.6, y + 9], [x + 3.4, y + 11], [x + 5.4, y + 9], [x + 5.2, y - 4], [x + 1, y - 9.5]], 1.7); s.fill([[x + 11, y - 4.5], [x + 18, y], [x + 11, y + 4.5]]); },
    oil: (s, x, y) => { s.poly([[x - 21, y - 2], [x - 16, y - 5], [x - 11, y + 1], [x + 6, y + 1], [x + 19, y - 5]], 2); s.poly([[x - 21, y - 2], [x - 17, y + 2], [x - 11, y + 2], [x - 11, y + 13], [x + 8, y + 13], [x + 19, y - 5]], 2); s.poly([[x - 9, y - 4], [x + 0, y - 4]], 2); s.line(x - 4.5, y - 4, x - 4.5, y + 1, 2); s.line(x + 5, y - 15, x + 5, y + 4, 2.2); s.disc(x + 5, y + 6, 2.8); [-13, -8, -3].forEach((k) => s.line(x + 5, y + k, x + 10, y + k, 1.8)); s.disc(x + 21, y + 4, 1.8); },
};
function bar(right) {
    const s = sheet(right ? G.SUB_R : G.SUB_L), id = right ? 'oil' : 'fuel', S = G.SUB, X = (x) => (right ? G.mirror(x) : x), g = Bt.gauge(id, {});
    g.scale.forEach((t, i) => s.text(F.wide, ones(t), X(S.nums[i][0]), S.nums[i][1], S.cap, { align: right ? 'right' : 'left', broad: S.broad }));
    MARK[id](s, X(S.icon[0]), S.icon[1]);
    if (right) s.text(F.regular, '°F', X(S.unit[0]), S.unit[1], cap('r', 24), { align: 'center' });
    return s;
}
/** An arrow into a pump. */
function rangeSign(s) {
    const r = G.ICON_RECT, x = r.x + 27, y = r.y + 15;
    MARK.fuel(Object.assign(Object.create(s), { fill: (p) => { if (p.length > 3) s.fill(p); } }), x, y); s.line(r.x + 3, y + 2, r.x + 6, y + 2, 2); s.fill([[r.x + 4, y - 2], [r.x + 8, y + 2], [r.x + 4, y + 6]]);
}
/** The M, drawn for this design: two upright legs, cut at a slant, and a V that hangs between them, a thin gap at each fold. x, y: its middle; h: how tall. */
const EM = [[[-48, 34], [-48, -22], [-41.4, -34], [-32, -34], [-32, 24], [-37.5, 34]], [[-28, -34], [-15.5, -34], [0.4, -5.8], [0.4, 20], [-1.5, 20], [-28, -28]]];
function mark(s, x, y, h) {
    const k = h / 68, P = (q) => q.map((e) => [x + e[0] * k, y + e[1] * k]);
    EM.forEach((q) => { s.fill(P(q)); s.fill(P(q.map((e) => [-e[0], e[1]]))); });
}
/** A sheet over a part of another: what is drawn for a place on the panel goes to its place among the small things. */
function small() {
    const Q = G.SMALL, out = new Sheet(Q.w, Q.h, 0, 0), put = (part, r, draw) => { const t = new Sheet(part[2], part[3], r.x, r.y); draw(t); for (let y = 0; y < part[3]; y++) for (let x = 0; x < part[2]; x++) out.data[(part[1] + y) * Q.w + part[0] + x] = t.data[y * part[2] + x]; };
    put(Q.word, G.WORD_RECT, (s) => mark(s, 960, G.WORD_RECT.y + G.WORD_RECT.h / 2, G.MARK.word)); put(Q.badge, G.BADGE_RECT, (s) => mark(s, 960, G.BADGE_RECT.y + G.BADGE_RECT.h / 2, G.MARK.badge));
    put(Q.range, G.ICON_RECT, rangeSign);
    put(Q.sign, G.SIGN_RECT, (s) => { const r = G.SIGN_RECT, x = r.x + r.w / 2, y = r.y + 6; s.text(F.narrow, 'SPEED', x, y + 15.5, cap('b', 13), { align: 'center' }); s.text(F.narrow, 'LIMIT', x, y + 27, cap('b', 13), { align: 'center' }); });
    Tn.units(out);
    return out;
}
/** Engine's figures and signs, and setup's signs. */
function rows(metric) {
    const R = G.ROWS, a = sheet(R), b = sheet(R), E = R.engine, U = R.setup, unit = cap('r', 25), mid = (E.x0 + E.x1) / 2;
    (metric ? metric.rows : [[['0', '14.5', '29'], 'psi'], [['150', '210', '270'], '°F']]).forEach((q, i) => { const y = E.y[i]; a.text(F.wide, ones(q[0][0]), E.x0 + 2, y, 21, { align: 'left' }); a.text(F.wide, ones(q[0][1]), mid, y, 21, { align: 'center' }); a.text(F.wide, ones(q[0][2]), E.x1 + 5, y, 21, { align: 'right' }); a.text(F.regular, q[1], E.unit, y, unit, { align: 'left' }); });
    // a turbocharger: its wheel in its housing, and where the air goes out; a thermometer in water
    { const x = E.icon, y = E.y[0] + 3; a.ring(x, y, 14, 2.6); a.ring(x, y, 6.5, 2); for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4; a.line(x + 7 * Math.cos(t), y + 7 * Math.sin(t), x + 12 * Math.cos(t + 0.5), y + 12 * Math.sin(t + 0.5), 1.8); } a.disc(x, y, 2.6); a.poly([[x + 2, y - 14.5], [x + 18, y - 14.5], [x + 18, y - 4], [x + 13, y - 3]], 2.4); }
    { const x = E.icon, y = E.y[1] + 3; a.line(x, y - 17, x, y + 4, 4.5); a.disc(x, y + 6, 5); [-13, -7, -1].forEach((k) => a.line(x + 5, y + k, x + 11, y + k, 2)); [11, 17].forEach((k) => { for (let i = -1; i < 2; i++) a.poly([[x + i * 12 - 6, y + k + 1.5], [x + i * 12 - 3, y + k - 1], [x + i * 12, y + k], [x + i * 12 + 3, y + k + 1.5], [x + i * 12 + 6, y + k + 0.5]], 2); }); }
    // the driving mode: a dial; the gearbox: a selector's pattern; the engine; the tires
    const at = (i) => [U.icon, U.y[i] - 9];
    { const q = at(0); for (let i = 0; i < 20; i++) { const t = Math.PI * (0.8 + 1.4 * i / 20), v = Math.PI * (0.8 + 1.4 * (i + 1) / 20); b.line(q[0] + 14 * Math.cos(t), q[1] + 2 + 14 * Math.sin(t), q[0] + 14 * Math.cos(v), q[1] + 2 + 14 * Math.sin(v), 2.6); } b.line(q[0], q[1] + 3, q[0] + 6, q[1] - 5, 2.6); b.disc(q[0], q[1] + 3, 3.2); }
    { const q = at(1); [-10, 0, 10].forEach((k) => { b.line(q[0] + k, q[1] - 10, q[0] + k, q[1] + (k > 0 ? 0 : 10), 2.4); b.disc(q[0] + k, q[1] - 11, 3); if (k <= 0) b.disc(q[0] + k, q[1] + 11, 3); }); b.line(q[0] - 10, q[1], q[0] + 10, q[1], 2.4); }
    { const q = at(2), x = q[0], y = q[1]; b.poly([[x - 11, y + 8], [x - 11, y - 5], [x - 5, y - 5], [x - 2, y - 9], [x + 8, y - 9], [x + 11, y - 4], [x + 11, y + 4], [x + 7, y + 9], [x - 8, y + 9], [x - 11, y + 6]], 2.4); b.line(x - 15, y - 3, x - 15, y + 5, 2.4); b.line(x - 15, y + 1, x - 11, y + 1, 2.4); b.line(x + 11, y, x + 15, y, 2.4); b.line(x + 15, y - 5, x + 15, y + 5, 2.4); b.line(x - 1, y - 14, x + 5, y - 14, 2.4); b.line(x + 2, y - 14, x + 2, y - 9, 2.4); }
    { const q = at(3); b.ring(q[0], q[1], 12.5, 4); b.ring(q[0], q[1], 5, 1.8); for (let i = 0; i < 5; i++) { const t = -Math.PI / 2 + i * Math.PI * 0.4; b.line(q[0] + 5 * Math.cos(t), q[1] + 5 * Math.sin(t), q[0] + 11 * Math.cos(t), q[1] + 11 * Math.sin(t), 2); } }
    return { w: a.w, h: a.h, data: Art.halves(a.data, b.data) };
}
function note() { const s = sheet(G.METER); s.text(F.narrowlight, 'MAX G', G.METER.note[0], G.METER.note[1], 17, { align: 'left' }); return s; }
/** The units at the tires, and the car between them. */
function tires(metric) {
    const T = G.TIRES, s = sheet(T), c = cap('r', 24); T.y0.forEach((y) => T.unit.forEach((x) => { s.text(F.regular, metric ? metric.press : 'psi', x, y - 7, c, { align: 'left' }); s.text(F.regular, metric ? metric.temp : '°F', x, y + 27, c, { align: 'left' }); }));
    const car = Art.car(T, T.car); for (let i = 0; i < car.length; i++) if (car[i]) s.data[i] = car[i]; return s;      // they stand apart
}

/** Every setting build() reads: see mt_engine.js. */
const SETTINGS = ['redline', 'brightness', 'nightLevel', 'blackLevel', 'gearWindowX', 'carHold', 'tankLitres', 'speedCal', 'clock24', '_petrol', 'mwingRow', 'mwingLimit', 'mwingSecond', 'mwingTurn', 'bmrFlipG'];

/** BMW's gear letter is always left open: over it BMW would draw a black box. The driving mode beside it stands on the plate. */
function gearWindow(get) { const w = C.stripWindow(get), g = C.CAR.gearWindow.w + G.STRIP.gap; return [w[0] + w[2] - g, w[1], g, w[3]]; }

/* where the two needles stand: [height, 1], or nothing known, in tenths of a pixel */
const NONE = [G.SCALE.zero, 0], revs = (rpm) => Math.round(rpm / 10) * 10, isHot = (rpm, get) => num(rpm) && revs(rpm) >= Rl.of(get).red;
const speedNeedle = (mph) => (num(mph) ? [r1(G.heightOf(G.speedAt(mph))), 1] : NONE), revNeedle = (rpm) => (num(rpm) ? [r1(G.heightOf(rpm / G.REV.max)), 1] : NONE);

/** All that build() shows of the signals, as it shows it, apart from where the needles stand: while this stays the same, withNeedles() is all there is to do. */
function seen(s, get, page) {
    const b = Bt.bounded(s), cal = get('speedCal'), v = b.speedMph, g = (id) => { const x = Bt.gauge(id, b); return [x.at === null ? -1 : r3(x.at), x.level]; };
    return [num(v), num(b.rpm), isHot(Bt.newest(b), get), num(v) && Fm.speed(v, cal), num(v) && Fm.speed(v * 1.609344, cal), tooFast(b), Ax.gearText(b), St.modeOf(b, get('_petrol') === true), g('fuel'), g('oil'), Ax.show(b.fuelRangeMi, ''), num(b.ambientF) ? Math.round(b.ambientF) : null, b.limit, page, shows(b, page), Tn.shown(b.turn, get('mwingTurn'), page), b.alert];
}
/** What the widget in the center shows of them, as it shows it. */
function shows(s, page) {
    const m = s.media;
    switch (page) {
        case 'engine': return [0, 1].map((i) => { const x = scaled(i ? 'coolant' : 'boost', s); return [x.at, x.level]; });
        case 'sport': return power(s).map((q) => [q.at, q.text, q.unit, q.back]);
        case 'setup': return [St.setup(s), St.stepOf(s.slot)];
        case 'tires': return wheels(s).map((w) => [w.psi, w.temp, w.level]);
        case 'g': return [num(s.gLat) && num(s.gLon), s.peaks ? [s.peaks.r, s.peaks.up, s.peaks.down, s.peaks.left, s.peaks.right] : null];
        case 'media': return m && m.title ? [m.title, m.artist, m.cover && m.cover.id, clockOf(m)] : null;
        default: return null;
    }
}
/** Engine's two scales: 0 to 29 psi, 150 to 270 °F. */
function scaled(id, s) { const v = id === 'boost' ? s.boostPsi : s.coolantTempF, g = Bt.gauge(id, s), a = id === 'boost' ? [0, 29] : [150, 270]; return { at: num(v) ? Math.round(clamp((v - a[0]) / (a[1] - a[0]), 0, 1) * 200) / 200 : -1, level: g.level, known: num(v) }; }
/** Sport: what pushes the car now, as far as it says: the electric motor and the turbocharger. (Torque and horsepower are in no signal known so far.) A petrol car: boost, and the revs up to its redline's end. */
function power(s) {
    const e = num(s.ePowerPct) ? Math.round(clamp(s.ePowerPct, -100, 100)) : null, b = s.boostPsi, psi = { at: num(b) ? r2(clamp(b / 29, 0, 1)) : -1, text: Ax.show(num(b) ? Math.max(b, 0) : b, '', 1), unit: 'psi boost', back: false };
    return [{ at: e === null ? -1 : r2(Math.abs(e) / 100), text: e === null ? DASH : String(Math.abs(e)), unit: e !== null && e < 0 ? '% charging' : '% electric', back: e !== null && e < 0 }, psi];
}
/** The four tires, front left first: the figures as they are written. */
function wheels(s) { return Vs.wheels(s).map((w) => ({ psi: Ax.show(w && w.psi, ''), temp: Ax.show(w && w.temp, ''), level: w && num(w.psi) ? Ax.tireLevel(w) : 3 })); }
/** How far the song is, '1:24 / 3:30'; '': the phone does not say. */
const clockOf = (m) => (num(m.pos) && num(m.len) && m.len > 0 ? Vs.mmss(clamp(m.pos, 0, m.len)) + ' / ' + Vs.mmss(m.len) : '');
/** Where the G meter's dot is, px from its middle; full: the g at its rim. */
const rim = (k) => Math.max(0.7, k ? Math.max.apply(null, k.r) : 0), dotAt = (g, k) => g.map((v) => r1(clamp(v, -1.5, 1.5) * G.METER.r / rim(k)));
/** Where the needles are: mph as it moves between two values of the car, the revs as in s; pull: the G meter's [x, y] in g while it shows, or null. */
function needles(s, mph, pull) { const left = speedNeedle(Bt.within(mph, Bt.LIMITS.speedMph)), right = revNeedle(Bt.bounded(s).rpm), dot = pull ? dotAt(pull, s.peaks) : null; return { left, right, dot, key: [left, right, dot].join() }; }
/** The same picture with its needles elsewhere, thirty times a second: only the two gauges, and the G meter while it shows, are looked at and sent (mt_cluster.js, view.only). */
function withNeedles(base, at) {
    const U = base.uniforms, gauge = (k) => Object.assign({}, U[k], { u_val: at[k] }), o = { left: gauge('left'), right: gauge('right') }; if (at.dot) o.meter = Object.assign({}, U.meter, { u_dot: at.dot });
    return Object.assign({}, base, { base, only: Object.keys(o), uniforms: Object.assign({}, U, o) });
}

/** Writes str on a layer; wider than room: smaller. Returns its width. T: the design's text layers by name, X: what its view says. */
const writer = (T, X, bright) => (name, str, x, baseline, align, px, color, room) => {
    const k = T[name].face, f = face(k), own = k === 'w' ? ones(str) : str, t = F.covers(f, own) ? own : F.fit(f, own); let w = width(k, t, px);
    if (room && w > room) { px *= room / w; w = room; }
    X[name] = { text: t, color: vec(color).map((v) => r3(v * bright)).concat(1), x: Math.round(align === 'left' ? x : align === 'right' ? x - w : x - w / 2), y: Math.round(baseline - f.ascent * px / f.size), size: Math.round(f.line * px / f.size * 100) / 100 };
    return w;
};
const dim = (t, c) => (t === DASH || t === Fm.DASH ? DIM : c);
/**
 * What stands at the foot, in the same way in iD8 Sport: the plate, the speed limit beside it, the row. c: { s, get, input, put, U, B1, hide, limit, row: where the row's parts
 * are, null without it }. Returns where the speed limit's layer goes.
 */
const FOOT = ['mode0', 'mode1', 'clock', 'half', 'range', 'rangeUnit', 'outside', 'outsideUnit', 'limit', 'demo'];
function foot(c) {
    const s = c.s, get = c.get, input = c.input, put = c.put, U = c.U, B1 = c.B1, hide = c.hide, limit = c.limit;
    /* the plate with the driving mode, the speed limit beside it */
    const T = G.TRAP, words = input.fresh ? [] : St.modeOf(s, get('_petrol') === true), need = words.map((w, i) => Math.max(i ? T.second : T.first, width('b', w, T.px) + T.pad)), room = T.to - T.from - T.lean, small = Math.min(1, room / (need.reduce((a, w) => a + w, 0) || 1)), wide = need.map((w) => Math.floor(w * small)), sum = wide.reduce((a, w) => a + w, 0), all = words.length ? sum + (sum + T.last + T.lean <= T.to - T.from ? T.last : 0) : 0;
    const from = Math.round(Math.max(T.from - 69, Math.min(T.cx - (all + T.lean) / 2, T.to - T.lean - all))), ends = [from, from + (wide[0] || 0), from + (wide[0] || 0) + (wide[1] || 0), from + all];
    // BMW's message stands where the plate is: it makes room, the sign beside it stays
    if (input.note) hide.push('trap'); else words.forEach((w, i) => put('mode' + i, w, (ends[i] + ends[i + 1] + T.lean) / 2, T.line, 'center', T.px * small, INK));
    U.trap = { u_bright: B1, u_parts: ends };
    const sx = Math.round((all ? from - 6 : T.cx + G.SIGN_RECT.w / 2) - G.SIGN_RECT.w);
    const plate = !input.fresh && limit;
    U.sign = { u_bright: B1, u_kind: [plate ? (limit.us ? 1 : 2) : 0] };
    if (plate) put('limit', String(Math.round(limit.value)), sx + G.SIGN_RECT.w / 2, G.SIGN_RECT.y + (limit.us ? 62 : 48), 'center', limit.value < 100 ? 33 : 26, '#14171c'); else hide.push('sign');

    /* the row at the foot, in the place of BMW's; switched off, BMW's own clock, range and temperatures are there */
    const Q = c.row;
    if (Q && !input.fresh) {
        const h12 = get('clock24') === false, time = Fm.clock(input.clock, !h12), known = time.indexOf('-') < 0, clock = known ? time : DASH, far = Ax.show(s.fuelRangeMi, ''), out = num(s.ambientF) ? (Math.round(s.ambientF) >= 0 ? '+' : '–') + Math.abs(Math.round(s.ambientF)) : DASH, px = pxOf('w', Q.cap), GREY = '#e8e8e8';
        const w = put('clock', clock, Q.clock, Q.y, 'left', px, dim(clock, GREY)); if (known && h12) put('half', input.clock.h < 12 ? 'am' : 'pm', Q.clock + w + 4, Q.y, 'left', 27, SOFT);
        put('rangeUnit', 'mi', Q.range + put('range', far, Q.range, Q.y, 'left', px, dim(far, GREY)) + 4, Q.y, 'left', 27, SOFT);
        put('outside', out, Q.outside - 5 - put('outsideUnit', '°F', Q.outside, Q.y, 'right', 27, SOFT), Q.y, 'right', px, dim(out, GREY));
    } else hide.push('rangeIcon');
    return sx;
}

/** The widgets, here in the center and in iD8 Sport on its left pane. c: { s, get, page, put, U, B1 }. Sets the uniforms of their four layers and writes their words; returns the song's cover. */
function widget(c) {
    const s = c.s, get = c.get, page = c.page, put = c.put, U = c.U, B1 = c.B1, as = c.as;      // as: how a pressure, a temperature and boost are written in other units (iD8 Focus)
    U.rows = { u_bright: B1, u_kind: [page === 'sport' ? 2 : page === 'setup' ? 1 : 0], u_a: [-1, -1, 0, 0], u_b: [0, 0, 0, 0] }; U.meter = { u_bright: B1, u_on: [0], u_dot: [0, 0], u_a: ZERO, u_b: ZERO, u_c: ZERO, u_d: ZERO }; U.tires = { u_bright: B1, u_a: [3, 3, 3, 3] }; U.cover = { u_bright: B1, u_on: [0] };
    const fig = pxOf('w', 22), song = s.media && s.media.title ? s.media : null, cover = page === 'media' && song && song.cover ? song.cover : null;
    if (page === 'engine') {
        const q = [scaled('boost', s), scaled('coolant', s)]; U.rows.u_a = [q[0].at, q[1].at, q[0].level, q[1].level]; q.forEach((x, i) => { if (!x.known) put('v' + i, DASH, G.ROWS.engine.unit + 46, G.ROWS.engine.y[i], 'left', fig, DIM); });
    } else if (page === 'sport') {
        const P = G.ROWS.sport, q = power(s); if (as) as.boost(q[1], s); U.rows.u_a = [q[0].at, q[1].at, q[0].back ? 1 : 0, 0];
        q.forEach((x, i) => { const at = P.bars[i], left = at[0] + P.w + P.text, w = put('v' + i, x.text, left, at[1] + 21, 'left', fig, dim(x.text, INK)); put('n' + i, x.unit, left + w + 9, at[1] + 21, 'left', 29, SOFT); });
    } else if (page === 'setup') {
        const q = St.setup(s), P = G.ROWS.setup; q[0][1] = St.stepOf(s.slot); U.rows.u_a = q.map((x) => x[1]); U.rows.u_b = q.map((x) => x[2]); q.forEach((x, i) => put('n' + i, x[0], P.x0, P.y[i] - 8, 'left', 28, dim(x[0], x[0] === 'TIRE LOW' ? Bt.AMBER : INK), 330));
    } else if (page === 'g') {
        const M = G.METER, k = s.peaks, on = num(s.gLat) && num(s.gLon), two = (v) => (k && k.any ? v.toFixed(2) : DASH), ring = k ? St.outline(k.r) : ZERO, far = (a) => ring.slice(a, a + 4).map((v) => r1(v * M.r / rim(k)));
        U.meter.u_on = [on || (k && k.any) ? 1 : 0]; if (on) U.meter.u_dot = dotAt([get('bmrFlipG') === true ? -s.gLat : s.gLat, -s.gLon], k); if (k) ['a', 'b', 'c', 'd'].forEach((n, i) => { U.meter['u_' + n] = far(i * 4); });
        [[k && k.up, 0, -M.over], [k && k.left, -M.side, 0], [k && k.right, M.side, 0], [k && k.down, 0, M.over]].forEach((q, i) => { const t = two(q[0]); put('v' + i, t, M.cx + q[1], M.cy + q[2] + 11, 'center', fig, dim(t, INK)); });
    } else if (page === 'tires') {
        const T = G.TIRES, q = wheels(s); if (as) as.wheels(q, s); U.tires.u_a = q.map((w) => w.level); q.forEach((w, i) => { const x = T.num[i % 2], y = T.y0[i >> 1], al = i % 2 ? 'left' : 'right'; put('v' + i, w.psi, x, y - 7, al, fig, dim(w.psi, w.level === 2 ? Bt.RED : w.level === 1 ? Bt.AMBER : INK)); put('v' + (i + 4), w.temp, x, y + 29, al, fig, dim(w.temp, INK)); });
    } else if (page === 'media') {
        U.cover.u_on = [cover ? 1 : 0]; if (!song) put('n0', 'No active source.', 960, G.MEDIA.artist, 'center', 32, INK); else { put('n0', song.title, 960, G.MEDIA.title, 'center', 32, INK, 460); if (song.artist) put('n1', song.artist, 960, G.MEDIA.artist, 'center', 28, SOFT, 460); const t = clockOf(song); if (t) put('n2', t, 960, G.MEDIA.artist + 36, 'center', 24, DIM); }
    }
    return cover;
}
/** The cover as the picture a view brings. */
const picture = (cover) => ({ thumb: cover ? { key: cover.id, make: () => jpeg.scaleCrop(cover.image, G.MEDIA.px, G.MEDIA.px) } : { key: 0 } });

function build(input) {
    const get = input.get, s = Bt.bounded(input.signals), page = St.CENTERS.indexOf(input.page) >= 0 ? input.page : 'clean', map = page === 'map';
    const bright = clamp((num(get('brightness')) ? get('brightness') : 100) / 100, 0.3, 1) * (input.night ? clamp((num(get('nightLevel')) ? get('nightLevel') : 55) / 100, 0.25, 1) : 1);
    const black = clamp(num(get('blackLevel')) ? get('blackLevel') : 0, 0, 24) / 255, U = {}, X = {}, B1 = [bright], hide = [];
    TEXTS.forEach((l) => { X[l.name] = { text: '', color: [1, 1, 1, 1] }; });
    const put = writer(TEXT, X, bright);

    /* the ground, the wings, the middle */
    const win = (r) => [r.x, r.y, r.w, r.h];
    U.bg = { u_bright: B1, u_base: [black, black, r3(black * 1.15)], u_map: [map ? 1 : 0], u_note: [input.note ? 1 : 0], u_gearWin: gearWindow(get), u_strip: [input.fresh || get('mwingRow') === false ? 1 : 0, input.fresh ? 1 : 0], u_holdWin: get('carHold') !== false ? win(C.CAR.holdWindow) : [0, 0, 0, 0], u_parkWin: win(C.CAR.parkWindow) };
    U.mapGround = U.sideR = U.bg; ['top', 'sideL', 'inL', 'inR', 'pane'].forEach((k) => { U[k] = { u_bright: B1, u_base: U.bg.u_base }; }); Object.keys(G.GLASS).forEach((k) => { U[k] = Object.assign({ u_bright: B1, u_base: U.bg.u_base }, GLASS[k]); });
    hide.push.apply(hide, hidden(page));
    U.notch = U.lineFoot = U.light = U.lineTop = U.glowL = U.glowE = { u_bright: B1 };
    const part = (q) => [q[0] / G.SMALL.w, q[1] / G.SMALL.h, q[2] / G.SMALL.w, q[3] / G.SMALL.h].map(r4); U.rangeIcon = { u_bright: B1, u_tone: vec('#dfe0e2'), u_part: part(G.SMALL.range) }; U.word = { u_bright: B1, u_part: part(G.SMALL.word), u_fold: [r4(30 * G.MARK.word / 68 / G.WORD_RECT.w)] }; U.badge = { u_bright: B1, u_part: part(G.SMALL.badge), u_fold: [r4(30 * G.MARK.badge / 68 / G.BADGE_RECT.w)] };
    if (input.demo) put('demo', 'DEMO', 960, 164, 'center', 16, '#f58b1f');

    /* the two gauges */
    const Z = Rl.of(get), at = (rpm) => r1(G.heightOf(rpm / G.REV.max)), hot = isHot(Bt.newest(s), get);
    U.left = { u_bright: B1, u_side: [0], u_val: speedNeedle(s.speedMph), u_zone: [-1, -1, -1], u_hot: [0] };
    U.right = { u_bright: B1, u_side: [1], u_val: revNeedle(s.rpm), u_zone: [at(Z.warn), at(Z.red), Z.cut === null ? -1 : at(Z.cut)], u_hot: [hot ? 1 : 0] };
    put('unitL', 'mph', G.UNITS.left, G.UNITS.y, 'left', 24, '#b4b7bd'); put('unitR', '1/min x1000', G.UNITS.right, G.UNITS.y, 'right', 24, '#ee8088');

    /* speed and gear */
    const R = G.READ, big = pxOf('w', R.cap), mph = num(s.speedMph) ? Fm.speed(s.speedMph, get('speedCal')) : DASH, gear = Ax.gearText(s);
    const limit = get('mwingLimit') !== false && s.limit && num(s.limit.value) ? s.limit : null;
    put('speed', mph, R.speed, R.y, 'right', big, limit && tooFast(s) ? Bt.RED : dim(mph, INK)); put('unit', 'mph', R.speed, R.unit, 'right', 27, '#dfe3ea');
    if (get('mwingSecond') !== false) {
        const kmh = num(s.speedMph) ? Fm.speed(s.speedMph * 1.609344, get('speedCal')) : DASH;
        put('second', kmh, R.speed, R.second, 'right', pxOf('w', R.secondCap), dim(kmh, INK)); put('secondUnit', 'km/h', R.speed, R.secondUnit, 'right', 26, '#7fbdee');
    }
    put('gear', gear, R.gear, R.y, 'center', big, hot ? Bt.RED : dim(gear, INK));

    /* fuel and oil */
    [['fuel', 0], ['oil', 1]].forEach((g) => { const v = Bt.gauge(g[0], s); U[g[0]] = { u_bright: B1, u_side: [g[1]], u_val: [v.at === null ? -1 : r3(v.at)], u_tone: vec(v.level === 2 ? Bt.RED : v.level === 1 ? Bt.AMBER : v.at === null ? DIM : INK) }; });

    const cover = widget({ s, get, page, put, U, B1 });
    const sx = foot({ s, get, input, put, U, B1, hide, limit, row: get('mwingRow') !== false ? G.ROW : null });
    const tx = Tn.card({ alert: s.alert, turn: Tn.shown(s.turn, get('mwingTurn'), page), cx: G.TURN.cx, y: G.TURN.y, put, U, B1, hide, sheet: [G.SMALL.w, G.SMALL.h] });
    return { uniforms: U, texts: X, hide, move: Object.assign({ sign: sx }, tx === undefined ? {} : { turn: tx }), bright, pictures: picture(cover) };
}

module.exports = {
    SPIN: ['cover'],       // the layers with the song's cover, or the record in its place (mt_vinyl.js)
    id: 'mwing', rowsIn: rows, tiresIn: tires, writer, foot, FOOT, widget, picture, shows, dotAt, LAYER, WIDGETS, small, rangeSign, gearWindow, units, EM, SETTINGS, EFFECTS, TEXTS, TEXT, build, seen, needles, withNeedles,
    get FACES() { return { w: F.wide, b: F.narrow, r: units() }; },
    shaders: () => { const o = {}; EFFECTS.forEach((e) => { if (!o[e.shader]) o[e.shader] = SH[e.shader](); }); return o; },
    sheetSize: (e) => (e.sheet === 'small' ? G.SMALL : e.rect),
    PICTURES, paintKey: () => 'once', painted: () => ({}),
    art: { left: () => scale(false), right: () => scale(true), fuel: () => bar(false), oil: () => bar(true), small, rows: () => rows(), note, tires: () => tires(),
        glassHL: () => Art.glass('glassHL'), glassHR: () => Art.glass('glassHR'), glassLL: () => Art.glass('glassLL'), glassLR: () => Art.glass('glassLR') },
    paintSteps: () => Art.steps(),
    /** Nothing in the sheets depends on a setting: drawn once. */
    artKey: () => 'once',
};
