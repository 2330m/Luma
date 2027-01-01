'use strict';
/**
 * mt_apex.js - the Apex design: a tachometer that climbs and then runs across the whole cluster, the speed, a center panel with six
 * pages, and seven rows of the driver's choice. What every layer shows, as plain data. Pure, Node 8. mt_cluster.js draws it.
 *
 *   build(input) -> { uniforms, texts, pictures, bright }
 *   input = { signals (mt_apex_state signalsOf), page, rows (seven ids), demo, night, get, phase (the power flow's dashes, px) }
 */
const C = require('./mt_config');
const Rl = require('./mt_redline');
const F = require('./mt_fonts');
const Fm = require('./mt_format');
const G = require('./mt_apex_geom');
const SH = require('./mt_apex_shaders');
const St = require('./mt_apex_state');
const Gs = require('./mt_shared');
const Cv = require('./mt_cover');
const jpeg = require('./mer_jpeg');
const { Sheet } = require('./mt_raster');

const num = (v) => typeof v === 'number' && isFinite(v);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r3 = (v) => Math.round(v * 1000) / 1000;
const VEC = {};
const vec = (h) => VEC[h] || (VEC[h] = [1, 3, 5].map((i) => r3(parseInt(h.substr(i, 2), 16) / 255)));
const face = (k) => (k === 'b' ? F.bold : F.regular);
const cap = (k, px) => face(k).capHeight * px / face(k).size;
const width = (k, s, px) => F.width(face(k), s, cap(k, px), 0);

const EFFECTS = [
    { name: 'bg', shader: 'ground', rect: { x: 0, y: 0, w: G.W, h: G.GROUND }, z: 0 },
    { name: 'mid', shader: 'mid', rect: G.MID_RECT, z: 5, pictures: { u_cover: 'cover' } },
    { name: 'rows', shader: 'rows', rect: G.ROWS_RECT, z: 8, sheet: 'rows' },
    { name: 'left', shader: 'left', rect: G.LEFT_RECT, z: 8, sheet: 'left' },
    { name: 'mode', shader: 'mode', rect: G.MODE_RECT, z: 8 },
    { name: 'box', shader: 'rpmBox', rect: G.BOX_RECT, z: 8 },
    { name: 'leds', shader: 'leds', rect: G.LEDS_RECT, z: 8 },
    { name: 'tach', shader: 'tach', rect: G.TACH_RECT, z: 10, sheet: 'tach' },
];
const PICTURES = { cover: { w: G.COVER.size, h: G.COVER.size } };

/** Text layers: each is written from its left end and gets its place and size with its string. */
const TEXTS = [], TEXT = {}, POOL = { b: [], r: [], row: [] };
function layer(name, k, px, max, w) {
    const f = face(k), h = Math.ceil(f.line * px / f.size), t = { name, face: k, cap: cap(k, px), px, x: 960, baseline: 360, align: 'left', w, max, spacing: 0, psize: f.line * px / f.size, z: 30, rect: { x: 960, y: 200, w, h, size: h } };
    TEXTS.push(t); TEXT[name] = t; return name;
}
layer('speed', 'b', 132, 4, 320); layer('unit', 'r', 28, 8, 160);
layer('big', 'b', 228, 4, 560); layer('bigUnit', 'r', 34, 6, 160);
layer('rpm', 'b', 50, 6, 200); layer('rpmUnit', 'b', 20, 4, 80); layer('gear', 'b', 44, 2, 80); layer('gearWord', 'b', 14, 5, 80);
layer('range', 'b', 26, 10, 180); layer('coolant', 'b', 24, 8, 120); layer('boost', 'b', 24, 9, 120);
for (let i = 0; i < 5; i++) layer('sel' + i, 'b', 32, 1, 50);
layer('mode0', 'b', 24, 12, 160); layer('mode1', 'b', 24, 12, 160); layer('demo', 'b', 16, 5, 90);
for (let i = 0; i < 8; i++) POOL.b.push(layer('b' + i, 'b', 32, 64, 600));
for (let i = 0; i < 8; i++) POOL.r.push(layer('r' + i, 'r', 21, 64, 600));
for (let i = 0; i < 12; i++) POOL.row.push(layer('row' + i, 'b', 23, 48, 320));

/* ---------------- the sheets: numerals, ticks, labels ---------------- */
function tachSheet(get) {
    const Z = Rl.of(get || (() => undefined)), r = G.TACH_RECT, s = new Sheet(r.w, r.h, r.x, r.y), T = G.TACH;
    for (let n = 1; n <= 8; n++) {
        const q = G.tachNormal(n / 8), red = n * 1000 >= Z.red;
        s.text(F.bold, String(n), q.x, q.y - 16, cap('b', 28), { align: 'center' });
        s.line(q.x, q.y + 1, q.ex, q.ey - 1, 2, red ? 0.75 : 0.45);
    }
    const cut = G.tachPoint((Z.cut || 0) / T.max); if (Z.cut !== null) s.line(cut[0], cut[1] + 1.5, cut[0], cut[1] + T.bar - 1.5, 3);
    s.text(F.bold, 'x1000 RPM', T.x1, 212, cap('b', 17), { align: 'right' });
    return s;
}
function leftSheet() {
    const r = G.LEFT_RECT, s = new Sheet(r.w, r.h, r.x, r.y);
    s.text(F.bold, 'TEMP', 158, 184, cap('b', 16)); s.text(F.bold, 'BOOST', 158, 222, cap('b', 16));
    return s;
}
function rowsSheet(rows) {
    const r = G.ROWS_RECT, s = new Sheet(r.w, r.h, r.x, r.y);
    rows.forEach((id, i) => { if (St.LABEL[id]) s.text(F.bold, St.LABEL[id], G.ROWS.x0, G.ROWS.y + i * G.ROWS.step, cap('b', 18)); });
    return s;
}
/** The rows a settings reader stands for: the engine's own reader (mt_engine.js) knows whether the Sport layout is on. */
const rowsIn = (get) => (get && get.rows ? get.rows : St.rowsOf(get || (() => undefined)));

/** Every setting build() reads: see mt_engine.js. */
const SETTINGS = ['redline', 'brightness', 'nightLevel', 'blackLevel', 'gearWindowX', 'carHold', 'tankLitres', 'speedCal', 'apexColor', 'apexCover', 'apexMode', 'apexFlipG'];
const numeric = (s) => /^[-+–\d.,:%°\sFmipsgG]+$/.test(s);

function build(input) {
    const get = input.get, s = input.signals, page = input.page, rows = input.rows, col = St.colorOf(get);
    const bright = clamp((num(get('brightness')) ? get('brightness') : 100) / 100, 0.3, 1) *
        (input.night ? clamp((num(get('nightLevel')) ? get('nightLevel') : 55) / 100, 0.25, 1) : 1);
    const black = clamp(num(get('blackLevel')) ? get('blackLevel') : 0, 0, 24) / 255;
    const U = {}, X = {}, used = { b: 0, r: 0, row: 0 };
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
    const next = (pool) => POOL[pool][used[pool]++];
    const say = (pool, str, x, baseline, align, px, color, room) => { const n = next(pool); return n ? put(n, str, x, baseline, align, px, color, room) : 0; };
    const dim = (t, c) => (t === St.show(null) ? St.GRAY : c);

    /* the ground */
    const win = (r) => [r.x, r.y, r.w, r.h];
    U.bg = { u_bright: [bright], u_base: [black, black, r3(black * 1.15)], u_map: [page === 'map' ? 1 : 0], u_gearWin: C.stripWindow(get),
        u_holdWin: get('carHold') !== false ? win(C.CAR.holdWindow) : [0, 0, 0, 0], u_parkWin: win(C.CAR.parkWindow) };

    /* the revs */
    const rpm = num(s.rpm) ? Math.max(0, s.rpm) : null, T = G.TACH, Z = Rl.of(get), shown = rpm === null ? null : Math.round(rpm / 10) * 10, hot = shown !== null && shown >= Z.red;
    const n = G.tachNormal(clamp((rpm || 0) / T.max, 0.005, 0.995)), glow = shown === null || shown < Z.red - 1800 ? col.glow : shown < Z.red - 400 ? (col === St.COLORS.amber ? '#f97316' : col.glow) : '#ff3b36';
    U.tach = { u_bright: [bright], u_blade: [Math.round(n.x * 10) / 10, Math.round(n.y * 10) / 10, r3(n.c), r3(n.s)], u_len: [Math.round(n.len * 10) / 10, rpm === null ? 0 : 1], u_s0: vec(col.scale[0]), u_s1: vec(col.scale[1]), u_s2: vec(col.scale[2]), u_glow: vec(glow), u_zone: [Z.warn, Z.red, Z.cut === null ? 99999 : Z.cut].map((v) => (v === 99999 ? 3000 : r3(G.tachPoint(v / T.max)[0]))) };
    U.leds = { u_bright: [bright], u_lit: [rpm === null || rpm < Z.red - 1500 ? 0 : Math.min(G.LEDS.n, 1 + Math.floor((rpm - Z.red + 1500) / G.LEDS.per))] };
    U.box = { u_bright: [bright], u_hot: [hot ? 1 : 0] };
    const B = G.BOX; put('rpm', St.show(shown, ''), B.x + B.w - 18, B.y + 57, 'right', 50, shown === null ? St.GRAY : hot ? '#ffb4ae' : St.OK); put('rpmUnit', 'RPM', B.x + B.w - 18, B.y + 85, 'right', 20, hot ? St.RED : St.GRAY);

    /* range, fuel, coolant, boost */
    const range = St.show(s.fuelRangeMi, ' mi'), low = num(s.fuelPct) && s.fuelPct < C.GAUGE.fuel.low * 100, water = St.waterLevel(s.coolantTempF);
    U.left = { u_bright: [bright], u_fuel: [num(s.fuelPct) ? Math.max(s.fuelPct > 0 ? 1 : 0, Math.round(s.fuelPct / 100 * G.FUEL.n)) : -1], u_tone: vec(low ? St.AMBER : '#cbd5e1'), u_hot: [water] };
    put('range', range, 158, 130, 'left', 26, dim(range, low ? St.AMBER : St.OK));
    const cool = St.show(s.coolantTempF, ' °F'), boost = St.show(s.boostPsi, ' psi', 1);
    put('coolant', cool, 212, 184, 'left', 24, dim(cool, St.TONE[water])); put('boost', boost, 224, 222, 'left', 24, dim(boost, St.OK));

    /* the speed, or the average use while the speed is in the middle; the selector; the driving mode */
    const mph = num(s.speedMph) ? Fm.speed(s.speedMph, get('speedCal')) : St.show(null), mpg = num(s.tripMpg) ? String(Math.round(s.tripMpg)) : St.show(null), mid = page === 'speed';
    put('speed', mid ? mpg : mph, G.SPEED.right, G.SPEED.y, 'right', 132, dim(mid ? mpg : mph, '#ffffff')); put('unit', mid ? 'AVG MPG' : 'MPH', G.SPEED.right, G.SPEED.unit, 'right', 28, '#cbd5e1');
    const sel = St.selector(s); sel.letters.forEach((l, i) => put('sel' + i, l, G.LETTERS.x + i * G.LETTERS.step, G.LETTERS.y, 'center', i === sel.at ? 32 : 28, i === sel.at ? '#ffffff' : '#5a616c'));
    const badge = Gs.resolveBadge(s.mode), words = badge.label.split(' ').length === 2 && width('b', badge.label, 24) > G.MODE.w - 24 ? badge.label.split(' ') : [badge.label], box = get('apexMode') !== false;
    U.mode = { u_bright: [bright], u_tone: vec(badge.tone), u_half: [box ? (words.length > 1 ? 38 : 25) : 0] };
    if (box) words.forEach((w, i) => put('mode' + i, w, G.MODE.x, G.MODE.y + (words.length > 1 ? (i ? 23 : -5) : 9), 'center', words.length > 1 ? 21 : 24, badge.tone, G.MODE.w - 20));

    /* the center */
    const M = G.MID, song = s.media && s.media.title ? s.media : null, cover = song && song.cover ? song.cover : null, P = St.power(s), tint = cover && get('apexCover') !== false ? Cv.uniformsOf(cover.colors) : { u_ca: [0, 0, 0, 0], u_cb: [0, 0, 0, 0] };
    const wheels = s.tpms ? [s.tpms.fl, s.tpms.fr, s.tpms.rl, s.tpms.rr] : [null, null, null, null], warm = (w) => !!w && num(w.temp) && w.temp >= St.TIRE.warmF;
    const flowing = page === 'power' && (P.engineFlow || P.drive || P.charge), pill = [0, 0, 0, 0];
    const u = U.mid = { u_bright: [bright], u_page: [St.CENTERS.indexOf(page)], u_accent: tint.u_ca[3] && page === 'media' ? Cv.vec(cover.colors.a, 0.62) : vec(col.accent), u_warn: wheels.map((w) => (!w || !num(w.psi) ? 3 : St.tireLevel(w) || (warm(w) ? 1 : 0))),
        u_flow: [P.engine ? 1 : 0, P.engineFlow ? 1 : 0, P.drive ? 1 : P.charge ? -1 : 0, flowing ? input.phase || 0 : 0], u_moves: [P.moving ? 1 : 0], u_status: vec(P.tone), u_volt: vec(P.charge ? St.TEAL : St.BLUE), u_pill: pill,
        u_ca: tint.u_ca, u_cb: tint.u_cb, u_song: [song && num(song.progress) ? r3(clamp(song.progress, 0, 1)) : -1, cover ? 1 : 0] };
    if (page !== 'gear') { put('gear', St.gearText(s), G.GEAR.x + G.GEAR.w / 2, G.GEAR.y + 45, 'center', 44, dim(St.gearText(s), '#ffffff')); put('gearWord', 'GEAR', G.GEAR.x + G.GEAR.w / 2, G.GEAR.y + 64, 'center', 14, '#cbd5e1'); }
    if (page === 'gear') { put('big', St.gearText(s), M.cx, 492, 'center', 228, dim(St.gearText(s), '#ffffff')); put('bigUnit', 'GEAR', M.cx, 540, 'center', 34, '#cbd5e1'); }
    if (page === 'speed') { put('bigUnit', 'MPH', M.cx, 314, 'center', 30, '#cbd5e1'); put('big', mph, M.cx, 498, 'center', 210, dim(mph, '#ffffff')); }
    if (page === 'map' && s.turn) {
        const t = s.turn, a = St.arrowOf(t.icon), way = [t.dist, a === null ? Gs.turnText({ icon: t.icon, road: t.road }) : t.road].filter(Boolean).join(' · '), left = [t.left, t.at].filter(Boolean).join(' · '), lead = a === null ? 16 : 52;
        if (way) { pill[0] = Math.round(say('b', way, M.x + 18 + lead, M.y + 41, 'left', 20, St.OK, 480 - lead - 16) + lead + 16); if (a !== null) { pill[2] = r3(Math.cos(a * Math.PI / 180)); pill[3] = r3(Math.sin(a * Math.PI / 180)); if (Math.abs(a) === 180) pill[3] = a < 0 ? -0.001 : 0.001; } }
        if (left) pill[1] = Math.round(say('b', left, M.x + 34, M.y + M.h - 26, 'left', 18, '#e2e8f0', 420) + 32);
    }
    if (page === 'tpms') [['FL', -1, 369], ['FR', 1, 369], ['RL', -1, 463], ['RR', 1, 463]].forEach((c, i) => {
        const w = wheels[i], x = M.cx + c[1] * 140, al = c[1] < 0 ? 'right' : 'left', psi = St.show(w && w.psi, ' psi'), deg = St.show(w && w.temp, ' °F');
        say('r', c[0], x, c[2] - 27, al, 15, St.GRAY); say('b', psi, x, c[2] + 6, al, 30, dim(psi, St.TONE[St.tireLevel(w)])); say('r', deg, x, c[2] + 32, al, 19, warm(w) ? St.AMBER : '#a9b5c6');
    });
    if (page === 'power') {
        const L = G.FLOW, eng = !P.known ? St.show(null) : P.engine ? St.show(shown, ' RPM') : 'OFF', batt = St.show(s.battSocPct, ' %'), volt = P.charge ? St.TEAL : St.BLUE;
        [[L.engine, 'ENGINE', eng, P.engine, St.AMBER], [L.wheels, 'WHEELS', mph + (num(s.speedMph) ? ' MPH' : ''), P.moving, '#e2e8f0'], [L.battery, 'BATTERY', batt, P.drive || P.charge, volt]].forEach((b) => {
            say('b', b[1], b[0][0], L.y - 8, 'center', 16, b[3] ? St.OK : St.GRAY); say('b', b[2], b[0][0], L.y + 20, 'center', 22, b[3] ? b[4] : St.GRAY, b[0][1] - 14);
        });
        say('b', P.text, M.x + 113, M.y + 40, 'center', 17, P.tone, 174); say('b', 'E-POWER  ' + St.signed(s.ePowerPct), M.cx, M.y + M.h - 26, 'center', 18, '#cbd5e1');
    }
    if (page === 'media') {
        say('b', song ? song.title : 'No media', M.cx, M.y + 214, 'center', 32, song ? St.OK : St.GRAY, 580);
        if (song && song.artist) say('r', song.artist, M.cx, M.y + 246, 'center', 21, '#c3cedd', 580);
    }

    /* the rows */
    const lv = [0, 0, 0, 0, 0, 0, 0], R = U.rows = { u_bright: [bright], u_wa: [0, 0, 0, 0], u_wb: [0, 0, 0, 0], u_g: [0, 0, 0, 0], u_ghot: [0], u_arrow: [0, 0, 0, 0] };
    const seen = {};
    rows.forEach((id, i) => {
        const w = St.row(id, s), y = G.ROWS.y + i * G.ROWS.step, room = G.ROWS.x1 - G.ROWS.x0 - width('b', w.label, 18) - 18;
        lv[i] = w.level;
        if (w.kind === 'none') return;
        if (id === 'tires' && !seen.tires) {               // each tire in its own colour; the same row a second time is one string
            let x = G.ROWS.x1; seen.tires = true;
            w.parts.slice().reverse().forEach((p, k) => { x -= say('row', p[0], x, y, 'right', 23, p[1]) + (k === 0 ? 6 : 13); });
            return;
        }
        if (id === 'tires') { say('row', w.parts.map((p) => p[0]).join('  '), G.ROWS.x1, y, 'right', 23, St.TONE[w.level], room); return; }
        const first = w.kind === 'g' && !seen.g, arrow = w.kind === 'turn' && w.arrow !== null && !seen.turn;
        const wide = say('row', w.parts[0][0], G.ROWS.x1 - (first ? 42 : 0), y, 'right', 23, w.parts[0][1], room - (arrow ? 30 : first ? 42 : 0));
        if (first) { seen.g = true; const flip = get('apexFlipG') === true ? -1 : 1; R.u_g = [y - 7, w.dot ? r3(w.dot[0] * flip) : 0, w.dot ? r3(w.dot[1]) : 0, w.dot ? 1 : 0]; R.u_ghot = [w.hot ? 1 : 0]; }
        if (arrow) { seen.turn = true; const a = w.arrow * Math.PI / 180; R.u_arrow = [Math.round(G.ROWS.x1 - wide - 18), y - 9, r3(Math.cos(a)), Math.abs(w.arrow) === 180 ? (w.arrow < 0 ? -0.001 : 0.001) : r3(Math.sin(a))]; }
    });
    R.u_wa = lv.slice(0, 4); R.u_wb = lv.slice(4).concat(0);
    if (input.demo) put('demo', 'DEMO', 960, 88, 'center', 16, '#f58b1f');
    return { uniforms: U, texts: X, bright, flowing, pictures: { cover: { key: cover ? cover.id : 0, make: () => (cover ? jpeg.scaleCrop(cover.image, G.COVER.size, G.COVER.size) : null) } } };
}

module.exports = {
    SPIN: ['mid'],       // the layers with the song's cover, or the record in its place (mt_vinyl.js)
    id: 'apex', SETTINGS, EFFECTS, TEXTS, TEXT, PICTURES, build,
    get FACES() { return { b: F.bold, r: F.regular }; },
    shaders: () => ({ ground: SH.ground(), mid: SH.mid(), rows: SH.rows(), left: SH.left(), mode: SH.mode(), rpmBox: SH.rpmBox(), leds: SH.leds(), tach: SH.tach() }),
    sheetSize: (e) => e.rect,
    painted: () => ({}), paintKey: () => 'none',
    art: { tach: tachSheet, left: leftSheet, rows: (get) => rowsSheet(rowsIn(get)) },
    /** Only the rows' labels ever change; the other sheets are drawn once. */
    artKey: (get) => rowsIn(get).concat(Rl.of(get).red).join(),
    artKeys: { tach: (get) => String(Rl.of(get).red), left: () => 'once', rows: (get) => rowsIn(get).join() },
};
