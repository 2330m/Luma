'use strict';
/**
 * mt_brackets.js - the Brackets design: two heavy chrome brackets, the speed's on the left and the revs' on the right, with teeth that light up as they
 * are passed; between them the car, the phone's map, the song or the tires. What every layer shows, as plain data. Pure, Node 8. mt_cluster.js draws it.
 *
 *   build(input) -> { uniforms, texts, pictures, hide, bright }
 *   input = { signals (mt_vista_state signalsOf), wingMap (the live map is in the track page's wing now), page, cfg (mt_brackets_state configOf), demo, night, get }
 */
const C = require('./mt_config');
const Rl = require('./mt_redline');
const F = require('./mt_fonts');
const Fm = require('./mt_format');
const G = require('./mt_brackets_geom');
const SH = require('./mt_brackets_shaders');
const St = require('./mt_brackets_state');
const Vs = require('./mt_vista_state');
const Ax = require('./mt_apex_state');
const Gs = require('./mt_glass_state');
const Cv = require('./mt_glass_cover');
const jpeg = require('./mer_jpeg');
const png = require('./mer_png');
const { Sheet } = require('./mt_raster');

const num = (v) => typeof v === 'number' && isFinite(v);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r3 = (v) => Math.round(v * 1000) / 1000, r4 = (v) => Math.round(v * 10000) / 10000;
const VEC = {};
const vec = (h) => VEC[h] || (VEC[h] = [1, 3, 5].map((i) => r3(parseInt(h.substr(i, 2), 16) / 255)));
const face = (k) => (k === 'b' ? F.ring : F.regular);
const cap = (k, px) => face(k).capHeight * px / face(k).size;
const width = (k, s, px, sp) => F.width(face(k), s, cap(k, px), sp || 0);
const TXT = '#f4f7fb', DIM = St.DIM, DASH = Gs.DASH;

const EFFECTS = [
    { name: 'bg', shader: 'ground', rect: { x: 0, y: 0, w: G.W, h: G.GROUND }, z: 0 },
    // on the map's page the middle is the phone's alone: strips in the ground's place, so that nothing is drawn over the map itself
    { name: 'edgeL', shader: 'ground', rect: G.EDGES[0], z: 0 }, { name: 'edgeR', shader: 'ground', rect: G.EDGES[1], z: 0 }, { name: 'edgeF', shader: 'ground', rect: G.EDGES[2], z: 0 }, { name: 'edgeT', shader: 'ground', rect: G.EDGES[3], z: 0 },
    { name: 'mid', shader: 'mid', rect: G.MID_RECT, z: 5, pictures: { u_cover: 'cover', u_car: 'car' } },
    { name: 'speedo', shader: 'bracket', rect: G.RECT_L, z: 8, sheet: 'speedo' },
    { name: 'revs', shader: 'bracket', rect: G.RECT_R, z: 8, sheet: 'revs' },
    { name: 'left', shader: 'left', rect: G.LEFT, z: 10, sheet: 'left' },
    { name: 'right', shader: 'right', rect: G.RIGHT, z: 10, sheet: 'right', pictures: { u_thumb: 'thumb' } },
    { name: 'sign', shader: 'sign', rect: G.SIGN_RECT, z: 10, sheet: 'sign' },
    { name: 'signLow', shader: 'sign', rect: G.SIGN_LOW_RECT, z: 10, sheet: 'signLow' },
    { name: 'dots', shader: 'dots', rect: G.DOTS_RECT, z: 10 },
    { name: 'pills', shader: 'pills', rect: G.PILLS_RECT, z: 10 },
];
const PICTURES = { car: { w: G.CAR.w, h: G.CAR.h }, cover: { w: G.COVER.size, h: G.COVER.size }, thumb: { w: G.CARD.thumb, h: G.CARD.thumb } };

/** Text layers: each is written from its left end and gets its place and size with its string. */
const TEXTS = [], TEXT = {}, POOL = { b: [], r: [] };
function layer(name, k, px, max, w, spacing) {
    const f = face(k), h = Math.ceil(f.line * px / f.size), t = { name, face: k, cap: cap(k, px), px, x: 960, baseline: 360, align: 'left', w, max, spacing: spacing || 0, psize: f.line * px / f.size, z: 30, rect: { x: 960, y: 200, w, h, size: h } };
    TEXTS.push(t); TEXT[name] = t; return name;
}
layer('speed', 'b', 132, 4, 340, -3); layer('gear', 'b', 132, 2, 190); layer('rpm', 'b', 62, 6, 260); layer('mode', 'b', 18, 20, 220); layer('limit', 'b', 34, 3, 70); layer('title', 'b', 18, 10, 200, 3); layer('demo', 'b', 16, 5, 90);
for (let i = 0; i < 25; i++) POOL.b.push(layer('b' + i, 'b', 44, 64, 520));
for (let i = 0; i < 17; i++) POOL.r.push(layer('r' + i, 'r', 26, 64, 520));

/* ---------------- the sheets: numerals, ticks, words ---------------- */
const sheet = (r) => new Sheet(r.w, r.h, r.x, r.y);
const words = (s, k, str, x, y, px, al, sp) => s.text(face(k), str, x, y, cap(k, px), { align: al || 'left', spacing: sp || 0 });
function bracketSheet(right, shape) {
    const s = sheet(right ? G.RECT_R : G.RECT_L), S = right ? G.REV : G.SPEED, X = (x) => (right ? G.W - x : x), boom = shape === 'boom';
    if (shape !== 'boom' && shape !== 'arc') return s;      // no numerals
    for (let v = 0; v <= S.max; v += S.step) {
        const u = v / S.max, a = G.point(u, boom ? 19 : 25, boom), b = G.point(u, boom ? 30 : 34, boom), t = right ? String(v / 1000) : String(v), q = G.point(u, right || boom ? 50 : v >= 100 ? 58 : 53, boom);
        s.line(X(a[0]), a[1], X(b[0]), b[1], 2.5); words(s, 'b', t, X(q[0]), Math.min(604, q[1] + 7.5), 21, 'center');
    }
    return s;
}
/** The corner's scale and its name; x: mirrors for the right one. */
function cornerWords(s, id, X, shape) {
    const g = St.gauge(id, {}), K = G.CORNER, at = G.PLACES[shape];
    if (shape === 'forged') { G.BEZEL.words.forEach((q, i) => words(s, 'b', g.scale[i], X(q[0] + (g.scale[i].length > 2 && i !== 1 ? 8 : 0)), q[1], 21, 'center')); words(s, 'b', g.label, X(at.value), 456, 16, 'center', 1); return; }
    // its two ends: a number in the middle would stand under the pointer
    [0, 1].forEach((u) => { const q = G.cornerPoint(u, -34); words(s, 'b', g.scale[u * 2], X(q[0]), q[1] + 6, 16.5, 'center'); });
    words(s, 'b', g.label, X(K.value), 456, 16, 'center', 1);
}
function leftSheet(cfg) {
    const s = sheet(G.LEFT), B = G.BAR, at = G.PLACES[cfg.shape], wide = at.bar;
    words(s, 'b', 'MPH', at.mph[0], at.mph[1], 20, 'center', 4);
    [0, 1].forEach((i) => { const g = St.gauge(cfg.gauges[i], {}), y = B.y[i] - 13; words(s, 'b', g.label, at.barX, y, 18, 'left', 1); g.scale.forEach((t, j) => words(s, 'b', t, at.barX + wide * j / 2, y + 43, 16, ['left', 'center', 'right'][j])); });
    cornerWords(s, cfg.gauges[2], (x) => x, cfg.shape);
    return s;
}
/** The g meter's rings are 0.8, 0.4 and 0.2 g. */
function rightSheet(cfg) {
    const s = sheet(G.RIGHT), D = G.DIAL, at = G.PLACES[cfg.shape], x = at.dial;
    [1, 0.5].forEach((k) => words(s, 'b', (D.full * k).toFixed(1) + ' g', x + 5, D.y + at.low - D.r * k - 4, 14, 'left'));
    words(s, 'b', 'GEAR', at.gear, at.gearY[2], 16, 'center', 2); cornerWords(s, cfg.gauges[3], (q) => G.W - q, cfg.shape); return s; }
const LOW = [G.SIGN_LOW.x - G.SIGN.x, G.SIGN_LOW.y - G.SIGN.y];
function signSheet(rect, off) { const s = sheet(rect), x = G.SIGN.x + G.SIGN.w / 2 + off[0], y = G.SIGN.y + off[1]; words(s, 'b', 'SPEED', x, y + 20, 13, 'center'); words(s, 'b', 'LIMIT', x, y + 34, 13, 'center'); return s; }

/** Texts there was no layer left for: none, says the test. */
let missed = 0;
let carPic = null;
/** Vista's picture of an invented saloon, seen from above. */
const car = () => carPic || (carPic = png.decode(Buffer.from(require('./mt_vista_art').car, 'base64')).data);

/** Every setting build() reads: see mt_engine.js. */
const SETTINGS = ['redline', 'brightness', 'nightLevel', 'blackLevel', 'gearWindowX', 'carHold', 'tankLitres', 'speedCal', 'brkShape', 'brkBar1', 'brkBar2', 'brkCornerL', 'brkCornerR', 'brkDial', 'brkFlipG', 'brkLowL', 'brkLowR', 'brkTrackL', 'brkTrackR', 'brkColor', 'brkGlow', 'brkSport', 'brkLimit', 'brkCover', '_petrol'];
const TITLES = { vehicle: 'VEHICLE', map: 'MAP', media: 'MUSIC', tpms: 'TIRES', track: 'TRACK' };
const numeric = (s) => /^[-+–\d.,:%°/\sFmipsgG]+$/.test(s);

function build(input) {
    const get = input.get, s = St.bounded(input.signals), page = input.page, cfg = St.shownCfg(input.cfg || St.configOf(get), page === 'track' && input.wingMap === true), wing = page === 'track' ? St.mapWing(cfg) : null, tone = St.toneOf(cfg, s.slot), sport = tone[0] === St.COLORS.amber[1];
    const bright = clamp((num(get('brightness')) ? get('brightness') : 100) / 100, 0.3, 1) * (input.night ? clamp((num(get('nightLevel')) ? get('nightLevel') : 55) / 100, 0.25, 1) : 1);
    const black = clamp(num(get('blackLevel')) ? get('blackLevel') : 0, 0, 24) / 255;
    const boom = [cfg.shape === 'boom' ? 1 : 0], at = G.PLACES[cfg.shape], forged = cfg.shape === 'forged', track = page === 'track', onEdge = track && forged, U = {}, X = {}, used = { b: 0, r: 0 }, B1 = [bright], light = vec(tone[0]), deep = vec(tone[1]);
    TEXTS.forEach((l) => { X[l.name] = { text: '', color: [1, 1, 1, 1] }; });
    /** Writes str on a layer. Wider than room: smaller, to 0.8 of its size; words are then cut with an ellipsis, a number never is. Returns its width. */
    const put = (name, str, x, baseline, align, px, color, room) => {
        const k = TEXT[name].face, f = face(k), sp = TEXT[name].spacing;
        let t = F.covers(f, str) ? str : F.fit(f, str), w = width(k, t, px, sp);
        if (room && w > room) {
            const small = Math.max(numeric(t) ? 0.4 : 0.8, room / w); px *= small; w *= small;
            if (w > room + 0.5) { const cs = Array.from(t); while (cs.length && w > room) { cs.pop(); t = cs.join('').trim() + '…'; w = width(k, t, px, sp); } }
        }
        X[name] = { text: Array.from(t).slice(0, TEXT[name].max).join(''), color: vec(color).map((v) => r3(v * bright)).concat(1), x: Math.round(align === 'left' ? x : align === 'right' ? x - w : x - w / 2),
            y: Math.round(baseline - f.ascent * px / f.size), size: Math.round(f.line * px / f.size * 100) / 100 };
        return w;
    };
    const say = (pool, str, x, baseline, align, px, color, room) => { const n = POOL[pool][used[pool]++]; if (!n) missed++; return n ? put(n, str, x, baseline, align, px, color, room) : 0; };
    const dim = (t, c) => (t === DASH ? DIM : c), lvTone = (l, c) => (l === 2 ? St.RED : l === 1 ? St.AMBER : c);
    /** A number and its unit after it, as one. */
    const pair = (t, unit, x, baseline, align, px, small, color) => {
        const wa = width('b', t, px), wu = unit ? width('r', unit, small) : 0, x0 = align === 'left' ? x : align === 'right' ? x - wa - wu : x - (wa + wu) / 2;
        say('b', t, x0, baseline, 'left', px, dim(t, color)); if (unit) say('r', unit, x0 + wa, baseline, 'left', small, DIM);
    };
    /** Pieces after one another, in the middle of a box: [text, colour, pool]. */
    const strip = (parts, cx, baseline, px, room) => {
        const wide = (q) => parts.reduce((a, e) => a + width(e[2] || 'b', e[0], q), 0), w = wide(px), q = w > room ? px * Math.max(0.6, room / w) : px;
        let x = cx - wide(q) / 2; parts.forEach((e) => { x += say(e[2] || 'b', e[0], x, baseline, 'left', q, e[1]); });
    };

    /* the ground */
    const win = (r) => [r.x, r.y, r.w, r.h], song = s.media && s.media.title ? s.media : null, cover = song && song.cover ? song.cover : null, tint = page === 'media' && cover && cfg.cover ? cover.colors : null;
    U.bg = { u_bright: B1, u_base: [black, black, r3(black * 1.15)], u_gearWin: C.stripWindow(get), u_holdWin: get('carHold') !== false ? win(C.CAR.holdWindow) : [0, 0, 0, 0], u_parkWin: win(C.CAR.parkWindow), u_map: [page === 'map' ? 1 : wing === 'left' ? 2 : wing === 'right' ? 3 : 0], u_boom: boom, u_wing: [forged ? 1 : 0] };

    /* the brackets, and the numbers over them */
    const calmph = num(s.speedMph) ? Fm.speed(s.speedMph, get('speedCal')) : DASH, rpm = num(s.rpm) ? Math.max(0, Math.round(s.rpm / 10) * 10) : null, Z = Rl.of(get), zone = Rl.zone(get, G.REV.max), hot = rpm !== null && rpm >= Z.red, fast = Vs.tooFast(s);
    const lit = (v, max) => [num(v) ? r4(clamp(v / max, 0, 1)) : -1], both = { u_bright: B1, u_zone: zone, u_light: light, u_deep: deep, u_hot: [cfg.glow ? 1 : 0], u_boom: boom, u_track: [onEdge ? 1 : 0, onEdge && input.flash ? 0.25 : 1], u_look: [cfg.shape === 'arc' ? 0 : 1, forged ? 3 : cfg.shape === 'carbon' ? 2 : cfg.shape === 'curve' ? 1 : 0] };
    U.speedo = Object.assign({ u_val: onEdge ? lit(rpm, G.REV.max) : lit(calmph === DASH ? null : s.speedMph, G.SPEED.max) }, both); U.revs = Object.assign({ u_val: lit(rpm, G.REV.max) }, both);
    // the track page has the speed and the gear in its middle
    const wide = put('speed', calmph, track ? 960 : at.speed[0], track ? 424 : at.speed[1], 'center', track ? 92 : at.speed[2], fast ? St.RED : dim(calmph, sport ? tone[0] : TXT));
    const gear = Ax.gearText(s), rev = Ax.show(rpm, ''), badge = Gs.resolveBadge(s.mode);
    put('gear', gear, track ? 960 : at.gear, track ? 306 : at.gearY[0], 'center', track ? 132 : at.gearY[1], dim(gear, TXT)); if (wing !== 'right') { put('rpm', rev, at.rpm, at.revs[0], 'right', at.revs[1], hot ? St.RED : dim(rev, TXT)); say('r', 'RPM', at.rpm + 12, at.revs[0], 'left', 18, DIM); }
    const tag = !sport && Ax.SPORT_MODES.indexOf(s.slot) >= 0 ? St.RED : tone[0], known = badge.label !== DASH, bw = known ? Math.min(210, Math.round(width('b', badge.label, 18) + 38)) : 0;
    put('mode', badge.label, at.badge - (known ? bw / 2 : 20), 155.5 + at.low, 'center', 18, known ? tag : DIM, 176);
    const L = cfg.limit && s.limit && num(s.limit.value) ? s.limit : null;
    U.sign = { u_bright: B1, u_kind: [L ? (L.us ? 1 : 2) : 0], u_off: onEdge ? LOW : at.sign }; U.signLow = U.sign;
    const plate = onEdge ? LOW : at.sign;
    if (L) put('limit', String(L.value), G.SIGN.x + G.SIGN.w / 2 + plate[0], (L.us ? G.SIGN.y + 66 : G.SIGN.y + 49) + plate[1], 'center', L.us ? 31 : L.value > 99 ? 25 : 31, '#10151d');
    // what stands open, as the car says it; the car's page and the tires' page show where
    const open = s.open || [], isOpen = (k) => (open.indexOf(k) >= 0 ? 1 : 0), ajar = open.filter((k) => k.length === 2).length;
    put('title', ajar ? (ajar > 1 ? 'DOORS OPEN' : 'DOOR OPEN') : isOpen('trunk') ? 'TRUNK OPEN' : isOpen('hood') ? 'HOOD OPEN' : TITLES[page] || '', 961, 40, 'center', 18, open.length ? St.RED : '#c9d4e3'); U.dots = { u_bright: B1, u_plate: [cfg.shape === 'carbon' || forged ? 1 : 0], u_dot: [St.CENTERS.indexOf(page)] };

    /* the gauges at the sides */
    const Q = cfg.gauges.map((id) => St.gauge(id, s)), lev = (g) => (g.back ? -1 : g.level), span = (g) => (g.at === null ? [0, -1] : [r3(Math.min(g.from, g.at)), r3(Math.max(g.from, g.at))]);
    /** The next turn over a wing's map, as the phone says it: [1: there is one, its arrow's cosine and sine]. Without a route only the map. */
    const turnBox = (x) => {
        const n = s.turn, dist = n && n.dist ? String(n.dist) : '', road = n && n.road ? String(n.road) : ''; if (!dist && !road) return [0, 0, 0, 0];
        const way = Ax.arrowOf(n.icon), a = way === null ? 0 : way * Math.PI / 180, tx = x + (way === null ? 14 : 46), room = G.TURN.w - (way === null ? 24 : 54);
        if (dist) say('b', dist, tx, G.TURN.y + (road ? 27 : 37), 'left', 21, TXT, room); if (road) say('r', road, tx, G.TURN.y + (dist ? 48 : 37), 'left', dist ? 16 : 19, dist ? DIM : TXT, room);
        return way === null ? [1, 0, 0, 0] : [1, r3(Math.cos(a)), Math.abs(way) === 180 ? (way < 0 ? -0.001 : 0.001) : r3(Math.sin(a)), 0];
    };
    const rows = track && cfg.trackL !== 'bars' && cfg.trackL !== 'map' ? (cfg.trackL === 'hybrid' ? [St.gauge('battery', s), St.gauge('power', s)] : [{ label: 'TRIP', text: Vs.miles(s.tripMi), unit: ' mi' }, { label: 'AVERAGE', text: Ax.show(s.tripMpg, '', 1), unit: ' mpg' }]) : null;
    U.left = { u_bright: B1, u_zone: St.zoneOf(cfg.gauges[2]), u_hotAt: [0, 1].map((i) => { const z = St.zoneOf(cfg.gauges[i])[1]; return z === null ? 2 : r3(z); }), u_bars: wing === 'left' ? turnBox(G.TURN.left) : rows ? (cfg.trackL === 'hybrid' ? span(rows[0]) : [0, -1]).concat([0, -1]) : span(Q[0]).concat(span(Q[1])), u_at: [0, 1].map((i) => (Q[i].at === null ? -1 : r3(Q[i].at))), u_level: [lev(Q[0]), lev(Q[1]), lev(Q[2])], u_ring: [Q[2].at === null ? -1 : r3(Q[2].at)], u_wide: [at.bar], u_bars0: [at.barX], u_look: [forged ? 1 : 0, wing === 'left' ? 3 : rows ? 2 : track ? 1 : 0], u_light: light, u_deep: deep };
    if (rows) rows.forEach((g, i) => { const y = 247 + i * 56; say('r', g.label, at.barX + 14, y, 'left', 17, DIM); say('b', g.text + (g.text === DASH ? '' : g.unit), at.barX + at.bar - 14, y + 1, 'right', 25, dim(g.text, g.back ? St.GREEN : TXT), at.bar - 118); });
    else if (wing !== 'left') [0, 1].forEach((i) => pair(Q[i].text, Q[i].unit, at.barX + at.bar, G.BAR.y[i] - 13, 'right', 26, 17, lvTone(Q[i].level, TXT)));
    pair(Q[2].text, Q[2].unit, at.value, 430, 'center', 32, 17, lvTone(Q[2].level, TXT)); pair(Q[3].text, Q[3].unit, G.W - at.value, 430, 'center', 32, 17, lvTone(Q[3].level, TXT));

    /* the right side's middle: what the page leaves out */
    const W = Vs.wheels(s), psi = W.map((w) => Ax.show(w && w.psi, '')), lv = W.map(Ax.tireLevel), most = Math.max.apply(null, lv), all = psi.every((v) => v !== DASH), D = Object.assign({}, G.DIAL, { x: at.dial, y: G.DIAL.y + at.low }), K = Object.assign({ x: at.card[0], w: at.card[1] }, G.CARD), slim = K.w < 230;
    const low2 = St.lowerOf(cfg, page), wheel = (i) => [psi[i], psi[i] === DASH ? DIM : lvTone(lv[i], TXT)];
    const R = U.right = { u_bright: B1, u_kind: [track ? { tires: 5, g: 1, power: 2, values: 6, map: 7 }[cfg.trackR] : page === 'map' && song ? 4 : page === 'map' || page === 'media' ? 3 : cfg.dial === 'power' ? 2 : 1], u_mark: [0, 0, 0, 0], u_badge: vec(tag).concat(bw), u_zone: St.zoneOf(cfg.gauges[3]), u_ring: [Q[3].at === null ? -1 : r3(Q[3].at)], u_level: [lev(Q[3])], u_pic: [cover ? 1 : 0], u_place: [at.dial, K.x, K.w, at.badge], u_look: [forged ? 1 : 0, track ? 1 : 0, at.low], u_light: light, u_deep: deep };
    if (R.u_kind[0] === 7) R.u_mark = turnBox(G.TURN.right);
    else if (R.u_kind[0] === 6) St.spare(cfg, s, 4, page).forEach((g, i) => { const x = D.x + (i % 2 ? 54 : -54), y = D.y + 4 + (i >> 1 ? 31 : -31); say('r', g.label, x, y - 7, 'center', 13, DIM, 92); say('b', g.text + (g.text === DASH ? '' : g.unit), x, y + 17, 'center', 21, dim(g.text, lvTone(g.level, TXT)), 90); });
    else if (R.u_kind[0] === 5) {
        // the four tires large, each where its wheel is; under the pressure its temperature, as the car sends it
        const deg = W.map((w) => Ax.show(w && w.temp, '°')); R.u_mark = psi.map((v, i) => (v === DASH ? 3 : lv[i]));
        say('r', 'psi · °F', D.x, D.y - 62, 'center', 16, DIM);
        psi.forEach((v, i) => { const x = D.x + (i % 2 ? 62 : -62), y = D.y - 18 + (i >> 1) * 66; say('b', v, x, y, 'center', 30, wheel(i)[1]); say('r', deg[i], x, y + 22, 'center', 17, DIM); });
    } else if (R.u_kind[0] < 3) {
        if (R.u_kind[0] === 2) { const g = St.gauge('power', s); R.u_mark = g.at === null ? [0, 0, 0, 0] : [r3(g.at * 2 - 1), 0, 1, 0]; pair(g.text, g.unit, D.x, D.y + 16, 'center', 38, 19, TXT); say('b', g.back ? 'CHARGING' : 'E-POWER', D.x, D.y + 44, 'center', 15, DIM); }
        else {
            const on = num(s.gLat) && num(s.gLon), g = on ? Math.sqrt(s.gLat * s.gLat + s.gLon * s.gLon) : 0, k = D.r / D.full * Math.min(1, D.full / Math.max(g, 0.001)), t = on ? g.toFixed(2) : DASH;
            if (on) R.u_mark = [Math.round(s.gLat * k * 2) / 2 * (cfg.flip ? -1 : 1), Math.round(-s.gLon * k * 2) / 2, 1, 0];
            if (onEdge) { const sg = (v) => { const a = Math.abs(v).toFixed(1); return a === '0.0' ? a : (v > 0 ? '+' : '–') + a; }; [cfg.flip ? -s.gLat : s.gLat, s.gLon].forEach((v, i) => say('b', on ? sg(v) : DASH, D.x + (i ? 44 : -31), D.y + D.r + 24, 'center', 17, '#c4c3c2')); }
            else pair(t, ' g', D.x, D.y + D.r + 25, 'center', 20, 17, TXT);
        }
        if (page !== 'tpms' && !track && low2.indexOf('tires') < 0) {
            // each where its wheel is
            const x = at.tires[0], y = D.y + D.r + 53; say('b', most ? 'TIRE LOW' : all ? 'TIRES OK' : 'TIRES', x - 2, y + 11, 'right', 15, most ? lvTone(most) : all ? St.GREEN : DIM);
            psi.forEach((v, i) => say('b', v, x + 22 + (i % 2) * 34, y + (i >> 1) * 21, 'center', 18, wheel(i)[1]));
        }
    } else if (R.u_kind[0] === 4) {
        const x = K.x + K.pad, r = K.x + K.w - K.pad, on = num(song.pos) && num(song.len) && song.len > 0;
        say('b', song.title, x, K.y + 137, 'left', 23, TXT, K.w - 2 * K.pad); if (song.artist) say('r', song.artist, x, K.y + 166, 'left', 19, DIM, K.w - 2 * K.pad);
        if (on) { say('b', Vs.mmss(song.pos), r, K.y + 60, 'right', 22, TXT); say('r', 'of ' + Vs.mmss(song.len), r, K.y + 85, 'right', 17, DIM); }
    } else {
        const boxed = low2.indexOf('tires') >= 0; St.spare(cfg, s, boxed ? 3 : 2, page).forEach((g, i) => { const wl = say('b', g.label, K.x + 18, K.y + 47 + i * 54, 'left', slim ? 14 : 16, DIM); say('b', g.text + (g.text === DASH ? '' : g.unit), K.x + K.w - 18, K.y + 49 + i * 54, 'right', slim ? 22 : 26, dim(g.text, lvTone(g.level, TXT)), Math.min(150, K.w - 46 - wl)); });
        if (!boxed) say('b', 'TIRES', K.x + 18, K.y + 155, 'left', slim ? 14 : 16, DIM); if (!boxed) psi.forEach((v, i) => say('b', v, K.x + K.w - 18 - (3 - i) * (slim ? 29 : 38), K.y + (slim ? 156 : 157), 'right', slim ? 19 : 23, wheel(i)[1]));
    }

    /* the center */
    const m = U.mid = { u_bright: B1, u_zone: zone, u_doors: ['FL', 'FR', 'RL', 'RR'].map(isOpen), u_lids: [isOpen('hood'), isOpen('trunk')], u_page: [track ? 4 : page === 'tpms' ? 2 : page === 'media' ? 3 : 1], u_rev: onEdge ? [-2] : track ? lit(rpm, G.REV.max) : [-1], u_tires: [at.tireX], u_warn: W.map((w, i) => (psi[i] === DASH ? 3 : lv[i])), u_accent: page === 'media' && cover ? Cv.vec(cover.colors.a, 0.66) : light, u_tint: tint ? Cv.vec(tint.a, 0.5).concat(0.42) : [0, 0, 0, 0], u_song: [-1, cover ? 1 : 0, song ? 1 : 0] };
    if (page === 'vehicle') St.spare(cfg, s, 4, page).forEach((g, i) => {
        const y = G.CALL.y[i >> 1], al = i % 2 ? 'left' : 'right', x = i % 2 ? G.CALL.right : G.CALL.left;
        pair(g.text, g.unit, x, y, al, 38, 19, lvTone(g.level, TXT)); say('b', g.label, x, y + 25, al, 16, DIM);
    });
    if (page === 'tpms') ['FRONT LEFT', 'FRONT RIGHT', 'REAR LEFT', 'REAR RIGHT'].forEach((name, i) => { const x = 960 + (i % 2 ? 1 : -1) * at.tireX, y = G.TIRE.y[i >> 1]; pair(psi[i], ' psi', x, y, 'center', 44, 20, wheel(i)[1]); say('b', name, x, y + 28, 'center', 15, lv[i] ? '#ffb4ae' : DIM); });
    if (track) {
        [0, 2, 4, 6].forEach((v) => { const u = v * 1000 / G.REV.max, h = G.FORGED.foot - u * (G.FORGED.foot - G.FORGED.top), q = onEdge ? [G.forgedX(G.FORGED.inner, h) + 32, h] : G.trackPoint(u, -32); [q[0], G.W - q[0]].forEach((x) => say('b', String(v), x, q[1] + 9, 'center', onEdge ? 29 : 25, v * 1000 >= Z.red ? St.RED : '#dbe4f0')); });
        say('r', 'mph', 960 + wide / 2 + 14, 424, 'left', 24, DIM); say('r', 'RPM × 1000', 960, 506, 'center', 16, DIM);
    }
    if (page === 'media' && !song) say('b', 'No media', 960, 320, 'center', 44, DIM);
    if (page === 'media' && song) {
        const on = num(song.pos) && num(song.len) && song.len > 0, at = on ? clamp(song.pos / song.len, 0, 1) : num(song.progress) ? clamp(song.progress, 0, 1) : null, lone = song.title.replace(/\s*[([](feat|ft|with)\b.*$/i, '');
        m.u_song[0] = at === null ? -1 : Math.round(at * G.WAVE.n) / G.WAVE.n;
        say('b', lone && width('b', song.title, 36) * 0.8 > 516 ? lone : song.title, 960, 366, 'center', 36, TXT, 516); if (song.artist) say('r', song.artist, 960, 400, 'center', 25, '#cdd6e3', 520);
        if (on) { say('r', Vs.mmss(song.pos), G.WAVE.x - 14, 453, 'right', 20, '#cdd6e3'); say('r', Vs.mmss(song.len), G.WAVE.x + G.WAVE.n * G.WAVE.step + 14, 453, 'left', 20, DIM); }
    }

    /* the boxes at the foot */
    const box = (id, cx) => {
        const time = Vs.drive(s.tripMin), low = num(s.fuelPct) && s.fuelPct < C.GAUGE.fuel.low * 100, bare = !num(s.evRangeMi) && num(s.battSocPct), ev = bare ? Math.round(s.battSocPct) + '%' : Ax.show(s.evRangeMi, ' mi'), fuel = Ax.show(s.fuelRangeMi, ' mi'), oil = Ax.show(s.oilTempF, ' °F'), cool = Ax.show(s.coolantTempF, ' °F');
        if (id === 'range') strip((cfg.petrol ? [] : [['EV ', DIM, 'r'], [ev + '    ', dim(ev, St.GREEN)]]).concat([['FUEL ', DIM, 'r'], [fuel, dim(fuel, low ? St.AMBER : TXT)]]), cx, 572, 20, 292);
        else if (id === 'trip') strip([['TRIP ', DIM, 'r'], [Vs.miles(s.tripMi) + ' mi · ' + time[0] + time[1] + ' · ' + Ax.show(s.tripMpg, ' mpg', 1), TXT]], cx, 576, 19, 292);
        else if (id === 'temps') strip([['OIL ', DIM, 'r'], [oil + '    ', dim(oil, lvTone(Ax.oilLevel(s.oilTempF), TXT))], ['COOL ', DIM, 'r'], [cool, dim(cool, lvTone(Ax.waterLevel(s.coolantTempF), TXT))]], cx, 576, 20, 292);
        else strip([[most ? 'TIRE LOW   ' : all ? 'TIRES OK   ' : 'TIRES   ', most ? lvTone(most) : all ? St.GREEN : DIM]].concat([0, 1, 2, 3].map((i) => [psi[i] + ' ', wheel(i)[1]]), [['psi', DIM, 'r']]), cx, 576, 20, 292);
    };
    const P = G.PILL, showSong = !!song && page !== 'media' && page !== 'map';
    const run = !showSong ? -1 : num(song.pos) && num(song.len) && song.len > 0 ? clamp(song.pos / song.len, 0, 1) : num(song.progress) ? clamp(song.progress, 0, 1) : -1, sy = run < 0 ? 576 : 572, part = (v) => (num(v) ? r3(clamp(v / 100, 0, 1)) : -1);
    U.pills = { u_prog: [run < 0 ? -1 : Math.round(run * 138) / 138], u_range: [low2[0] === 'range' ? -1 : low2[1] === 'range' ? 1 : 0, cfg.petrol ? -1 : part(s.battSocPct), part(s.fuelPct), num(s.fuelPct) && s.fuelPct < C.GAUGE.fuel.low * 100 ? 1 : 0], u_bright: B1, u_song: [showSong ? 1 : 0], u_accent: light };
    box(low2[0], P.left[0] + P.left[1] / 2); box(low2[1], G.W - P.left[0] - P.left[1] / 2);
    if (showSong) { const w = say('b', song.title, 838, sy, 'left', 20, TXT, song.artist ? 190 : 276); if (song.artist) say('r', '· ' + song.artist, 844 + w, sy, 'left', 20, DIM, 270 - w); }
    if (input.demo) put('demo', 'DEMO', 1060, 40, 'center', 16, '#f58b1f');

    // what has nothing to draw on this page is taken off, not drawn empty
    const hide = page === 'map' ? ['bg', 'mid'] : ['edgeL', 'edgeR', 'edgeF', 'edgeT']; U.edgeL = U.edgeR = U.edgeF = U.edgeT = U.bg; hide.push(L && onEdge ? 'sign' : 'signLow'); if (!L) hide.push('sign'); if (page === 'media' && !song) hide.push('mid');
    const crop = (n) => () => jpeg.scaleCrop(cover.image, n, n);
    return { uniforms: U, texts: X, bright, hide, pictures: { cover: { key: cover ? cover.id : 0, make: crop(G.COVER.size) }, thumb: { key: cover ? cover.id : 0, make: crop(K.thumb) } } };
}

module.exports = {
    id: 'brackets', SETTINGS, EFFECTS, TEXTS, TEXT, PICTURES, build,
    missed: () => missed,
    get FACES() { return { b: F.ring, r: F.regular }; },
    shaders: () => ({ ground: SH.ground(), bracket: SH.bracket(), left: SH.left(), right: SH.right(), sign: SH.sign(), dots: SH.dots(), mid: SH.mid(), pills: SH.pills() }),
    sheetSize: (e) => e.rect,
    painted: () => ({ car: car() }), paintSteps: () => [car], paintKey: () => 'once',
    art: { speedo: (get) => bracketSheet(false, St.configOf(get).shape), revs: (get) => bracketSheet(true, St.configOf(get).shape), left: (get) => leftSheet(St.configOf(get)), right: (get) => rightSheet(St.configOf(get)), sign: (get) => signSheet(G.SIGN_RECT, G.PLACES[St.configOf(get).shape].sign), signLow: () => signSheet(G.SIGN_LOW_RECT, LOW) },
    artKey: (get) => St.configOf(get).gauges.concat(St.configOf(get).shape).join(),
    artKeys: { speedo: (get) => St.configOf(get).shape, revs: (get) => St.configOf(get).shape, left: (get) => St.configOf(get).gauges.slice(0, 3).concat(St.configOf(get).shape).join(), right: (get) => St.configOf(get).gauges[3] + St.configOf(get).shape, sign: (get) => St.configOf(get).shape, signLow: () => 'once' },
};
