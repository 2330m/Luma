'use strict';
/**
 * mt_boomerang.js - the Boomerang design: two brackets that fill with the revs, the gear and the speed between them, a widget at each side, a gauge in each
 * lower corner, and nothing else. What every layer shows, as plain data. Pure, Node 8. mt_cluster.js draws it.
 *
 *   build(input) -> { uniforms, texts, pictures, hide, bright }
 *   input = { signals (mt_vista_state signalsOf), cfg (mt_boomerang_state shownOf), clock, demo, night, flash, get }
 */
const C = require('./mt_config');
const Rl = require('./mt_redline');
const F = require('./mt_fonts');
const Fm = require('./mt_format');
const G = require('./mt_boomerang_geom');
const SH = require('./mt_boomerang_shaders');
const St = require('./mt_boomerang_state');
const Bt = require('./mt_brackets_state');
const Vs = require('./mt_vista_state');
const Ax = require('./mt_apex_state');
const Gs = require('./mt_glass_state');
const { ICON, SIZE } = require('./mt_ring_sheets');
const jpeg = require('./mer_jpeg');
const { Sheet } = require('./mt_raster');

const num = (v) => typeof v === 'number' && isFinite(v);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r3 = (v) => Math.round(v * 1000) / 1000, r4 = (v) => Math.round(v * 10000) / 10000;
const VEC = {};
const vec = (h) => VEC[h] || (VEC[h] = [1, 3, 5].map((i) => r3(parseInt(h.substr(i, 2), 16) / 255)));
const face = (k) => (k === 'b' ? F.ring : F.regular);
const cap = (k, px) => face(k).capHeight * px / face(k).size;
const width = (k, s, px) => F.width(face(k), s, cap(k, px), 0);
const TXT = '#f4f7fb', DIM = Bt.DIM, DASH = Gs.DASH;

const WINGS = [G.wing(0), G.wing(1)];
const EFFECTS = [
    { name: 'bg', shader: 'ground', rect: { x: 0, y: 0, w: G.W, h: G.GROUND }, z: 0 },
    { name: 'brkL', shader: 'bracket', rect: G.RECT_L, z: 8, sheet: 'brkL' },
    { name: 'brkR', shader: 'bracket', rect: G.RECT_R, z: 8, sheet: 'brkR' },
    { name: 'wingL', shader: 'wing', rect: WINGS[0], z: 10, sheet: 'wingL', pictures: { u_thumb: 'thumb' } },
    { name: 'wingR', shader: 'wing', rect: WINGS[1], z: 10, sheet: 'wingR', pictures: { u_thumb: 'thumb' } },
    { name: 'cornL', shader: 'corner', rect: G.CORNER, z: 10, sheet: 'cornL' },
    { name: 'cornR', shader: 'corner', rect: G.CORNER_R, z: 10, sheet: 'cornR' },
    { name: 'sign', shader: 'sign', rect: G.SIGN_RECT, z: 11, sheet: 'sign' },
];
const PICTURES = { thumb: { w: G.THUMB.size, h: G.THUMB.size } };

/** Text layers: each is written from its left end and gets its place and size with its string. */
const TEXTS = [], TEXT = {};
function layer(name, k, px, max, w) {
    const f = face(k), h = Math.ceil(f.line * px / f.size), t = { name, face: k, cap: cap(k, px), px, x: 960, baseline: 360, align: 'left', w, max, spacing: 0, psize: f.line * px / f.size, z: 30, rect: { x: 960, y: 200, w, h, size: h } };
    TEXTS.push(t); TEXT[name] = t;
}
layer('gear', 'b', 118, 3, 300); layer('speed', 'b', 118, 4, 300); layer('mph', 'r', 24, 4, 60); layer('mode', 'b', 17, 20, 200); layer('limit', 'b', 31, 3, 70);
layer('range', 'b', 19, 12, 130); layer('clock', 'b', 19, 10, 130); layer('outside', 'b', 19, 10, 130); layer('demo', 'b', 16, 5, 90); layer('valL', 'b', 22, 10, 110); layer('valR', 'b', 22, 10, 110);
['L', 'R'].forEach((s) => { for (let i = 0; i < 4; i++) { layer(s + 'b' + i, 'b', 30, 64, 280); layer(s + 'r' + i, 'r', 18, 64, 280); } });

/* ---------------- the sheets: numerals, units, icons ---------------- */
const sheet = (r) => new Sheet(r.w, r.h, r.x, r.y);
const words = (s, k, str, x, y, px, al) => s.text(face(k), str, x, y, cap(k, px), { align: al || 'left', spacing: 0 });
/** Ring's icons, smaller; and one it has not: a bolt, for the electric power. */
function icon(s, id, x, y, k) {
    if (id === 'power') { s.fill([[x + 12, y], [x + 3, y + 13], [x + 11, y + 13]]); s.fill([[x + 8, y + 22], [x + 17, y + 9], [x + 9, y + 9]]); return; }
    const at = (p) => [x + p[0] * k, y + p[1] * k], pen = { poly: (p, w) => s.poly(p.map(at), w * k * 1.12), fill: (p) => s.fill(p.map(at)), disc: (cx, cy, r) => s.disc(x + cx * k, y + cy * k, r * k), ring: (cx, cy, r, w) => s.ring(x + cx * k, y + cy * k, r * k, w * k * 1.12) };
    ICON[id === 'battery' ? 'batt' : id](pen, 0, 0);
}
const unitOf = (id) => Bt.gauge(id, {}).unit.trim();
function bracketSheet(right, get) {
    const s = sheet(right ? G.RECT_R : G.RECT_L), X = (x) => (right ? G.W - x : x), mph = !right && St.shownOf(get).arc === 'speed';
    G.NUMBERS.forEach((q, i) => words(s, 'b', String(mph ? i * G.SPEED.max / 4 : i * 2), X(q[0] + (mph && i > 2 ? 9 : 0)), q[1], mph && i > 2 ? 25 : 29, 'center'));
    if (right || mph) words(s, 'r', mph ? 'mph' : '1/min × 1000', X(G.UNDER[0]), G.UNDER[1], 16, 'center');
    return s;
}
function wingSheet(i, get) {
    const s = sheet(WINGS[i]), cfg = St.shownOf(get), kind = i ? cfg.right : cfg.left, c = G.WING.c[i], x = c - G.BAR.w / 2;
    if (kind === 'scales') (i ? cfg.r : cfg.l).forEach((id, n) => {
        const g = Bt.gauge(id, {}), y = G.BAR.y[n], z = SIZE[id === 'battery' ? 'batt' : id] || [20, 24], k = 0.58;
        icon(s, id, x - 4, y - 12 - (id === 'power' ? 22 : z[1] * k), k); words(s, 'b', unitOf(id), x + G.BAR.w + 2, y - 15, 19, 'right');
        g.scale.forEach((t, j) => words(s, 'b', t, x + 4 + G.BAR.w * j / 2, y + 26, 16, 'center'));
    });
    if (kind === 'tires') {
        // a wheel, and what the figures are
        const wx = c - 27, wy = 204; s.ring(wx, wy, 9, 1.8); s.disc(wx, wy, 1.8); for (let a = 0; a < 6; a++) s.line(wx, wy, wx + 7 * Math.cos(a * Math.PI / 3), wy + 7 * Math.sin(a * Math.PI / 3), 1.5);
        words(s, 'b', 'psi', c - 10, 210, 20); words(s, 'r', '°F', c + 5, 233, 16, 'center');
    }
    return s;
}
/** The two icons as BMW draws them: a pump with its filler side, a can with a thermometer in it. */
const MARKS = {
    fuel: (s, x, y) => { s.fill([[x - 21, y - 1], [x - 6, y - 1], [x - 6, y + 10], [x - 21, y + 10]]); s.poly([[x - 20, y], [x - 20, y - 11], [x - 7, y - 11], [x - 7, y]], 2); s.line(x - 22, y + 11.2, x - 5, y + 11.2, 2.2); s.poly([[x - 5, y + 1], [x - 3, y + 2], [x - 2.4, y + 8], [x - 0.4, y + 9.6], [x + 1.6, y + 8], [x + 1.4, y - 3], [x - 2.6, y - 7.4]], 1.7); s.fill([[x + 7, y - 5.6], [x + 16, y], [x + 7, y + 5.6]]); },
    oil: (s, x, y) => { s.poly([[x - 20, y - 4], [x - 15, y - 7], [x - 10, y - 2], [x + 7, y - 2], [x + 17, y - 7]], 2); s.poly([[x - 20, y - 4], [x - 9, y + 8], [x + 6, y + 8], [x + 17, y - 7]], 2); s.poly([[x - 8, y - 6], [x + 0, y - 6]], 2); s.line(x - 4, y - 6, x - 4, y - 2, 2); s.line(x + 4, y - 14, x + 4, y + 2, 2.2); s.disc(x + 4, y + 3, 2.8); [-12.5, -8.5].forEach((k) => s.line(x + 4, y + k, x + 9, y + k, 1.8)); s.disc(x + 20, y + 0, 1.7); },
};
function cornerSheet(right, get) {
    const s = sheet(right ? G.CORNER_R : G.CORNER), id = St.shownOf(get).corners[right ? 1 : 0], g = Bt.gauge(id, {}), X = (x) => (right ? G.W - x : x), K = G.CORNER, z = SIZE[id === 'battery' ? 'batt' : id], k = 0.62;
    G.NUMS[g.scale[1].length > 2 && g.scale[1] !== '1/2' ? 'long' : 'short'].forEach((q, i) => s.text(F.bold, g.scale[i], X(q[0]), q[1], 20.5, { align: 'center', spacing: 0.5 }));
    if (MARKS[id]) MARKS[id](s, X(K.icon[0]), K.icon[1]); else icon(s, id, X(K.icon[0]) - z[0] * k / 2, K.icon[1] - z[1] * k / 2, k);
    if (id !== 'fuel') words(s, 'b', unitOf(id), X(K.unit[0]), K.unit[1], 19, 'center');
    return s;
}
function signSheet() { const s = sheet(G.SIGN_RECT), x = G.PLATE.x + G.SIGN.w / 2, y = G.PLATE.y; words(s, 'b', 'SPEED', x, y + 20, 13, 'center'); words(s, 'b', 'LIMIT', x, y + 34, 13, 'center'); return s; }

/** Every setting build() reads: see mt_engine.js. */
const SETTINGS = ['redline', 'brightness', 'nightLevel', 'blackLevel', 'gearWindowX', 'carHold', 'tankLitres', 'speedCal', 'clock24', '_petrol', '_bmrR', '_bmrLive'].concat(St.KEYS);
const KIND = { none: 0, scales: 1, tires: 2, g: 3, trip: 4, values: 4, media: 5, map: 6 };
const numeric = (s) => /^[-+–\d.,:%°/\sFmipsgG]+$/.test(s);

function build(input) {
    const get = input.get, s = Bt.bounded(input.signals), cfg = input.cfg || St.shownOf(get);
    const bright = clamp((num(get('brightness')) ? get('brightness') : 100) / 100, 0.3, 1) * (input.night ? clamp((num(get('nightLevel')) ? get('nightLevel') : 55) / 100, 0.25, 1) : 1);
    const black = clamp(num(get('blackLevel')) ? get('blackLevel') : 0, 0, 24) / 255, U = {}, X = {}, B1 = [bright];
    TEXTS.forEach((l) => { X[l.name] = { text: '', color: [1, 1, 1, 1] }; });
    /** Writes str on a layer. Wider than room: smaller, to 0.8 of its size; words are then cut with an ellipsis, a number never is. Returns its width. */
    const put = (name, str, x, baseline, align, px, color, room) => {
        const k = TEXT[name].face, f = face(k);
        let t = F.covers(f, str) ? str : F.fit(f, str), w = width(k, t, px);
        if (room && w > room) {
            const small = Math.max(numeric(t) ? 0.4 : 0.8, room / w); px *= small; w *= small;
            if (w > room + 0.5) { const cs = Array.from(t); while (cs.length && w > room) { cs.pop(); t = cs.join('').trim() + '…'; w = width(k, t, px); } }
        }
        X[name] = { text: Array.from(t).slice(0, TEXT[name].max).join(''), color: vec(color).map((v) => r3(v * bright)).concat(1), x: Math.round(align === 'left' ? x : align === 'right' ? x - w : x - w / 2),
            y: Math.round(baseline - f.ascent * px / f.size), size: Math.round(f.line * px / f.size * 100) / 100 };
        return w;
    };
    const dim = (t, c) => (t === DASH ? DIM : c), tone = (l, c) => (l === 2 ? Bt.RED : l === 1 ? Bt.AMBER : c);

    /* the ground */
    const win = (r) => [r.x, r.y, r.w, r.h], side = St.mapSide(cfg), badge = Gs.resolveBadge(s.mode), named = cfg.mode && badge.label !== DASH;
    U.bg = { u_bright: B1, u_base: [black, black, r3(black * 1.15)], u_gearWin: C.stripWindow(get), u_holdWin: get('carHold') !== false ? win(C.CAR.holdWindow) : [0, 0, 0, 0], u_parkWin: win(C.CAR.parkWindow), u_map: [side === 'left' ? 1 : side === 'right' ? 2 : 0], u_tab: [named ? 1 : 0] };
    if (named) put('mode', badge.label, 960, 28, 'center', 17, Ax.SPORT_MODES.indexOf(s.slot) >= 0 ? Bt.RED : '#e2e8f0', 186);
    if (input.demo) put('demo', 'DEMO', 1100, 28, 'center', 16, '#f58b1f');

    /* the brackets */
    const mph = num(s.speedMph) ? Fm.speed(s.speedMph, get('speedCal')) : DASH, rpm = num(s.rpm) ? Math.max(0, Math.round(s.rpm / 10) * 10) : null;
    const lit = (v, max) => [num(v) ? r4(clamp(v / max, 0, 1)) : -1], fill = vec(St.FILLS[cfg.fill][1]), line = vec(St.FILLS[cfg.fill][2]), needle = vec(St.NEEDLES[cfg.needle][1]), look = { u_bright: B1, u_fill: fill, u_line: line, u_needle: needle }, foot = { u_hot: [cfg.foot ? 1 : 0] };
    const revs = Object.assign({ u_val: lit(rpm, G.REV.max), u_zone: Rl.zone(get, G.REV.max), u_revs: [1, input.flash ? 0.25 : 1] }, look, foot);
    U.brkR = revs; U.brkL = cfg.arc === 'speed' ? Object.assign({ u_val: lit(mph === DASH ? null : s.speedMph, G.SPEED.max), u_zone: revs.u_zone, u_revs: [0, 1] }, look, foot) : revs;

    /* the gear and the speed */
    const gear = s.gear || DASH, M = G.MID, first = cfg.big === 'gear', where = (up) => (up ? M.big : M.low), sp = where(!first), ge = where(first);
    put('gear', gear, 960, ge[0], 'center', ge[1], dim(gear, TXT));
    const wide = put('speed', mph, 960, sp[0], 'center', sp[1], Vs.tooFast(s) ? Bt.RED : dim(mph, TXT)); put('mph', 'mph', 960 + wide / 2 + 14, sp[0], 'left', first ? 21 : 24, DIM);

    /* the speed limit, as the car reads it */
    const L = cfg.limit && s.limit && num(s.limit.value) ? s.limit : null, off = [G.PLATE.x - G.SIGN.x, G.PLATE.y - G.SIGN.y];
    U.sign = { u_bright: B1, u_kind: [L ? (L.us ? 1 : 2) : 0], u_off: off };
    if (L) put('limit', String(L.value), G.PLATE.x + G.SIGN.w / 2, G.PLATE.y + (L.us ? 66 : 49), 'center', L.us || L.value <= 99 ? 31 : 25, '#10151d');

    /* the corners */
    [['cornL', 'valL'], ['cornR', 'valR']].forEach((n, i) => {
        const id = cfg.corners[i], g = Bt.gauge(id, s), at = G.CORNER.value;
        const u = g.at === null ? 0 : r3(g.at), tip = G.edgePoint(u, 18.5), m = G.rise(u), l = Math.sqrt(1 + m * m);
        U[n[0]] = { u_bright: B1, u_val: [g.at === null ? -1 : u], u_at: [r3(tip[0]), r3(tip[1]), r3(1 / l), r3(-m / l)], u_zone: Bt.zoneOf(id), u_level: [g.level], u_fill: vec(cfg.fill === 'white' ? '#f2f0ec' : St.FILLS[cfg.fill][1]), u_needle: needle, u_hot: vec(cfg.needle === 'red' ? '#ffa62b' : St.FILLS.white[2]) };
        if (cfg.numbers || g.at === null) put(n[1], g.text, i ? G.W - at[0] : at[0], at[1], 'center', 22, dim(g.text, tone(g.level, TXT)));
    });

    /* the widgets */
    const song = s.media && s.media.title ? s.media : null, cover = song && song.cover ? song.cover : null;
    const widget = (kind, ids, i) => {
        const c = G.WING.c[i], N = (k) => (i ? 'R' : 'L') + k, u = { u_bright: B1, u_kind: [KIND[kind]], u_bars: [0, -1, 0, -1], u_at: [-1, -1], u_hotAt: [2, 2], u_level: [0, 0], u_mark: [0, 0, 0, 0], u_song: [0, -1], u_needle: needle };
        if (kind === 'scales') {
            const q = ids.map((id) => Bt.gauge(id, s)), span = (g) => (g.at === null ? [0, -1] : [r3(Math.min(g.from, g.at)), r3(Math.max(g.from, g.at))]);
            u.u_bars = span(q[0]).concat(span(q[1])); u.u_at = q.map((g) => (g.at === null ? -1 : r3(g.at))); u.u_level = q.map((g) => (g.back ? -1 : g.level)); u.u_hotAt = ids.map((id) => { const z = Bt.zoneOf(id)[1]; return z === null ? 2 : r3(z); });
            // the figure itself if it is wanted; a dash, always, when the car sends none
            q.forEach((g, k) => { if (cfg.numbers || g.at === null) put(N('b' + k), g.text, c + G.BAR.w / 2 - 4 - width('b', unitOf(ids[k]), 19), G.BAR.y[k] - 15, 'right', 22, dim(g.text, tone(g.level, TXT))); });
        } else if (kind === 'tires') {
            const W = Vs.wheels(s); u.u_mark = W.map((w) => (w && num(w.psi) ? Ax.tireLevel(w) : 3));
            W.forEach((w, k) => { const t = Ax.show(w && w.psi, ''), x = c + (k % 2 ? 1 : -1) * G.CROSS.dx, y = G.CROSS.dy[k >> 1]; put(N('b' + k), t, x, y, 'center', 28, dim(t, tone(Ax.tireLevel(w), TXT))); put(N('r' + k), Ax.show(w && w.temp, ''), x, y + 23, 'center', 17, DIM); });
        } else if (kind === 'g') {
            const D = G.DIAL, on = num(s.gLat) && num(s.gLon), g = on ? Math.sqrt(s.gLat * s.gLat + s.gLon * s.gLon) : 0, k = D.r / D.full * Math.min(1, D.full / Math.max(g, 0.001)), lat = cfg.flip ? -s.gLat : s.gLat;
            if (on) u.u_mark = [Math.round(lat * k * 2) / 2, Math.round(-s.gLon * k * 2) / 2, 1, 0];
            const sg = (v) => { const a = Math.abs(v).toFixed(1); return a === '0.0' ? a : (v > 0 ? '+' : '–') + a; };
            [lat, s.gLon].forEach((v, n) => put(N('b' + n), on ? sg(v) : DASH, c + (n ? 44 : -31), D.y + D.r + 24, 'center', 17, on ? '#d6d3ce' : DIM));
        } else if (kind === 'trip' || kind === 'values') {
            const rows = kind === 'values' ? St.spare(cfg, s) : [['TRIP', Vs.miles(s.tripMi), ' mi'], ['AVERAGE', Ax.show(s.tripMpg, '', 1), ' mpg'], ['TRIP TIME'].concat(Vs.drive(s.tripMin)), ['AVG SPEED', Ax.show(s.tripAvgMph, ''), ' mph']].map((r) => ({ label: r[0], text: r[1], unit: r[2], level: 0 }));
            u.u_mark = [rows.length, 0, 0, 0];
            rows.forEach((g, k) => { const y = G.ROWS.y[k]; put(N('r' + k), g.label, c - G.ROWS.w / 2, y, 'left', 17, DIM); put(N('b' + k), g.text + (g.text === DASH ? '' : g.unit), c + G.ROWS.w / 2, y + 1, 'right', 23, dim(g.text, g.back ? Bt.GREEN : tone(g.level, TXT)), G.ROWS.w - 100); });
        } else if (kind === 'media') {
            if (!song) { u.u_kind = [0]; put(N('b0'), 'No media', c, 280, 'center', 24, DIM); return u; }
            u.u_song = [cover ? 1 : 0, num(song.pos) && num(song.len) && song.len > 0 ? Math.round(clamp(song.pos / song.len, 0, 1) * 200) / 200 : num(song.progress) ? Math.round(clamp(song.progress, 0, 1) * 200) / 200 : -1];
            put(N('b0'), song.title, c, 319, 'center', 22, TXT, 250); if (song.artist) put(N('r0'), song.artist, c, 345, 'center', 18, DIM, 250);
        } else if (kind === 'map') {
            // the next turn over it, as the phone says it. Without a route only the map
            const n = s.turn, dist = n && n.dist ? String(n.dist) : '', road = n && n.road ? String(n.road) : ''; if (!dist && !road) return u;
            const way = Ax.arrowOf(n.icon), a = way === null ? 0 : way * Math.PI / 180, x = c - G.TURN.w / 2 + (way === null ? 14 : 46), room = G.TURN.w - (way === null ? 24 : 54);
            if (dist) put(N('b0'), dist, x, G.TURN.y + (road ? 27 : 37), 'left', 21, TXT, room); if (road) put(N('r0'), road, x, G.TURN.y + (dist ? 48 : 37), 'left', dist ? 16 : 19, dist ? DIM : TXT, room);
            u.u_mark = way === null ? [1, 0, 0, 0] : [1, r3(Math.cos(a)), Math.abs(way) === 180 ? (way < 0 ? -0.001 : 0.001) : r3(Math.sin(a)), 0];
        }
        return u;
    };
    U.wingL = widget(cfg.left, cfg.l, 0); U.wingR = widget(cfg.right, cfg.r, 1);

    /* the line at the foot */
    if (cfg.rail) {
        const R = G.RAIL, low = num(s.fuelPct) && s.fuelPct < C.GAUGE.fuel.low * 100, range = Ax.show(s.fuelRangeMi, ' mi'), h12 = get('clock24') === false, t = Fm.clock(input.clock, !h12), known = t.indexOf('-') < 0, out = Ax.show(s.ambientF, '');
        const w = put('range', range, R.left, R.y, 'left', 19, dim(range, low ? Bt.AMBER : TXT)); put('clock', known ? t + (h12 ? (input.clock.h < 12 ? ' AM' : ' PM') : '') : DASH, R.left + w + 26, R.y, 'left', 19, known ? TXT : DIM);
        put('outside', out === DASH ? DASH : (num(s.ambientF) && Math.round(s.ambientF) > 0 ? '+' : '') + out + ' °F', R.right, R.y, 'right', 19, dim(out, TXT));
    }

    // what has nothing to draw is taken off, not drawn empty
    const hide = []; ['wingL', 'wingR'].forEach((n) => { const k = U[n].u_kind[0]; if (!k || (k === KIND.map && !U[n].u_mark[0])) hide.push(n); }); if (!L) hide.push('sign');
    return { uniforms: U, texts: X, bright, hide, pictures: { thumb: { key: cover && (cfg.left === 'media' || cfg.right === 'media') ? cover.id : 0, make: () => jpeg.scaleCrop(cover.image, G.THUMB.size, G.THUMB.size) } } };
}

const wingKey = (i) => (get) => { const c = St.shownOf(get), k = i ? c.right : c.left; return k === 'scales' ? k + (i ? c.r : c.l).join() : k === 'tires' ? k : ''; }, corner = (i) => (get) => St.shownOf(get).corners[i];
const artKeys = { brkL: (get) => St.shownOf(get).arc, brkR: () => 'revs', wingL: wingKey(0), wingR: wingKey(1), cornL: corner(0), cornR: corner(1), sign: () => 'once' };
module.exports = {
    id: 'boomerang', SETTINGS, EFFECTS, TEXTS, TEXT, PICTURES, build,
    get FACES() { return { b: F.ring, r: F.regular }; },
    shaders: () => ({ ground: SH.ground(), bracket: SH.bracket(), wing: SH.wing(), corner: SH.corner(), sign: SH.sign() }),
    sheetSize: (e) => e.rect,
    painted: () => ({}), paintSteps: () => [], paintKey: () => 'once',
    art: { brkL: (get) => bracketSheet(false, get), brkR: (get) => bracketSheet(true, get), wingL: (get) => wingSheet(0, get), wingR: (get) => wingSheet(1, get), cornL: (get) => cornerSheet(false, get), cornR: (get) => cornerSheet(true, get), sign: () => signSheet() },
    artKey: (get) => Object.keys(artKeys).map((k) => artKeys[k](get)).join('|'), artKeys,
};
