'use strict';
/**
 * mt_vista.js - the Vista design: the phone's map (or the song, the tires, the trip, a quiet view of the dusk) over the whole width, the speed
 * on the left wing of glass, and on the right one gauge for the electric power and the revs. What every layer shows, as plain data.
 * Pure, Node 8. mt_cluster.js draws it.
 *
 *   build(input) -> { uniforms, texts, pictures, bright }
 *   input = { signals (mt_vista_state signalsOf), page, cfg (configOf), full (the phone's picture is the large one), demo, night, get }
 */
const C = require('./mt_config');
const Rl = require('./mt_redline');
const F = require('./mt_fonts');
const Fm = require('./mt_format');
const G = require('./mt_vista_geom');
const SH = require('./mt_vista_shaders');
const St = require('./mt_vista_state');
const Ax = require('./mt_apex_state');
const Gs = require('./mt_shared');
const Cv = require('./mt_cover');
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
const OK = '#f4f7fb', WHITE = '#ffffff', GRAY = St.GRAY, LABEL = '#9fb0c5', SOFT = '#b4c1d2', DASH = Gs.DASH;

const EFFECTS = [
    { name: 'bg', shader: 'ground', rect: { x: 0, y: 0, w: G.W, h: G.GROUND }, z: 0, pictures: { u_dusk: 'dusk', u_sky: 'sky' } },
    // on the map's page the middle is the phone's alone: strips in the ground's place, so that nothing is drawn over the map itself
    { name: 'edgeL', shader: 'ground', rect: G.EDGES[0], z: 0, pictures: { u_dusk: 'dusk', u_sky: 'sky' } }, { name: 'edgeR', shader: 'ground', rect: G.EDGES[1], z: 0, pictures: { u_dusk: 'dusk', u_sky: 'sky' } }, { name: 'edgeF', shader: 'ground', rect: G.EDGES[2], z: 0, pictures: { u_dusk: 'dusk', u_sky: 'sky' } }, { name: 'edgeT', shader: 'ground', rect: G.EDGES[3], z: 0, pictures: { u_dusk: 'dusk', u_sky: 'sky' } },
    { name: 'mid', shader: 'mid', rect: G.MID_RECT, z: 5, pictures: { u_cover: 'cover', u_car: 'car' } },
    { name: 'left', shader: 'wing', rect: G.RECT_L, z: 8, sheet: 'left' },
    { name: 'right', shader: 'wing', rect: G.RECT_R, z: 8, sheet: 'right' },
    { name: 'arc', shader: 'arc', rect: G.ARC_RECT, z: 10, sheet: 'arc' },
    { name: 'sign', shader: 'sign', rect: G.SIGN_RECT, z: 10, sheet: 'sign' },
    { name: 'top', shader: 'top', rect: G.TOP_RECT, z: 10 },
    { name: 'pills', shader: 'pills', rect: G.PILL_RECT, z: 10, sheet: 'icons', pictures: { u_thumb: 'thumb' } },
];
const PICTURES = { dusk: { w: G.DUSK.w, h: G.DUSK.h }, sky: { w: G.SKY.w, h: G.SKY.h }, car: { w: G.CAR.w, h: G.CAR.h }, cover: { w: G.COVER.px, h: G.COVER.px }, thumb: { w: G.PILL.thumb, h: G.PILL.thumb } };

/** Text layers: each is written from its left end and gets its place and size with its string. */
const TEXTS = [], TEXT = {}, POOL = { b: [], r: [] };
function layer(name, k, px, max, w, spacing) {
    const f = face(k), h = Math.ceil(f.line * px / f.size), t = { name, face: k, cap: cap(k, px), px, x: 960, baseline: 360, align: 'left', w, max, spacing: spacing || 0, psize: f.line * px / f.size, z: 30, rect: { x: 960, y: 200, w, h, size: h } };
    TEXTS.push(t); TEXT[name] = t; return name;
}
layer('speed', 'r', 160, 4, 440, -6); layer('gear', 'r', 60, 2, 90); layer('mode0', 'b', 18, 12, 150); layer('mode1', 'b', 18, 12, 150); layer('rpm', 'r', 46, 6, 200); layer('rpmUnit', 'r', 22, 4, 80);
layer('limit', 'b', 34, 3, 70); layer('power', 'b', 19, 5, 80); layer('big', 'r', 176, 6, 640, -8); layer('demo', 'b', 16, 5, 90);
for (let i = 0; i < 16; i++) POOL.b.push(layer('b' + i, 'b', 84, 64, 680));
for (let i = 0; i < 22; i++) POOL.r.push(layer('r' + i, 'r', 52, 64, 680));

/* ---------------- the sheets: words, numerals, icons ---------------- */
const sheet = (r) => new Sheet(r.w, r.h, r.x, r.y);
/** Icons in strokes, from (x, y); k: how large. */
function bolt(s, x, y, k) { const q = (a) => a.map((p) => [x + p[0] * k, y + p[1] * k]); s.fill(q([[9, 0], [0, 12], [6, 12]])); s.fill(q([[9, 0], [6, 12], [8.6, 9]])); s.fill(q([[4, 21], [13, 9], [7, 9]])); s.fill(q([[4, 21], [7, 9], [5.5, 12]])); s.fill(q([[0, 12], [13, 9], [6, 12]])); s.fill(q([[0, 12], [7, 9], [13, 9]])); }
function pump(s, x, y, k) { const w = 2.1 * k, l = (p) => s.poly(p.map((q) => [x + q[0] * k, y + q[1] * k]), w); l([[0, 20], [0, 2], [11, 2], [11, 20]]); l([[-2, 20], [13, 20]]); l([[2.5, 6], [8.5, 6], [8.5, 11], [2.5, 11], [2.5, 6]]); l([[11, 10], [14, 10], [14, 17], [15.5, 18.2], [17, 16.5], [17, 6], [13, 2]]); }
function wave(s, x, y) { for (let i = 0; i < 4; i++) s.poly([[x + i * 6, y], [x + i * 6 + 1.5, y + (i % 2 ? 1.2 : -1.2)], [x + i * 6 + 3, y + (i % 2 ? 1.7 : -1.7)], [x + i * 6 + 4.5, y + (i % 2 ? 1.2 : -1.2)], [x + i * 6 + 6, y]], 1.9); }
function oilCan(s, x, y) { s.poly([[x + 1, y + 9], [x + 7, y + 11], [x + 20, y + 11], [x + 28, y + 8], [x + 21, y + 18], [x + 8, y + 18], [x + 5, y + 13]], 1.9); s.line(x + 13, y + 11, x + 13, y + 3, 1.9); s.line(x + 10, y + 3, x + 16, y + 3, 1.9); s.disc(x + 30, y + 15, 1.5); }
function water(s, x, y) { s.line(x + 13, y + 11, x + 13, y + 1, 1.9); s.line(x + 13, y + 3, x + 19, y + 3, 1.9); s.line(x + 13, y + 7.5, x + 19, y + 7.5, 1.9); wave(s, x + 1, y + 15.5); wave(s, x + 1, y + 21); }

/** Letters with a little air between them. */
const words = (s, k, str, x, y, px, al, sp) => s.text(face(k), str, x, y, cap(k, px), { align: al || 'left', spacing: sp || 0 });
const cells = { trip: [80, 216, 340], tires: [80, 182, 284, 386] };
function leftSheet(cfg) {
    const s = sheet(G.RECT_L), B = G.BAR;
    words(s, 'r', 'MPH', G.SPEED.x + 2, G.SPEED.unit, 27, 'center', 4);
    if (cfg.left === 'range' && cfg.petrol) pump(s, B.x[0] + 3, 517, 1);
    else if (cfg.left === 'range') { bolt(s, B.x[0] + 3, 517, 1); pump(s, B.x[1] + 3, 517, 1); }
    if (cfg.left === 'trip') ['TRIP', 'TIME', 'AVG'].forEach((t, i) => words(s, 'b', t, cells.trip[i], 517, 16, 'left', 1));
    if (cfg.left === 'tires') ['FL', 'FR', 'RL', 'RR'].forEach((t, i) => words(s, 'b', t, cells.tires[i], 517, 16, 'left', 1));
    return s;
}
function rightSheet(right) {
    const s = sheet(G.RECT_R);
    if (right === 'temps') {
        oilCan(s, 1440, 505); water(s, 1650, 505);
        words(s, 'r', 'OIL', 1482, 525, 21); words(s, 'r', 'COOL', 1690, 525, 21); words(s, 'r', '°F', 1579, 525, 19); words(s, 'r', '°F', 1821, 525, 19);
        words(s, 'r', 'TIRES', 1482, 573, 21); words(s, 'r', 'psi', 1798, 573, 21); s.disc(1605, 566, 1.6);
    }
    if (right === 'trip') { words(s, 'b', 'TRIP', 1466, 521, 16, 'left', 1); words(s, 'b', 'TIME', 1606, 521, 16, 'left', 1); words(s, 'b', 'AVG', 1848, 521, 16, 'right', 1); }
    if (right === 'boost') { words(s, 'b', 'BOOST', 1466, 521, 16, 'left', 1); words(s, 'b', 'OIL', 1616, 521, 16, 'left', 1); words(s, 'b', 'OUTSIDE', 1848, 521, 16, 'right', 1); }
    return s;
}
/** The numerals stand square to the arch, and so do the words along its electric part. */
function arcSheet(petrol) {
    const s = sheet(G.ARC_RECT), z = G.arcZero(petrol), A = G.ARC;
    for (let i = 0; i <= 7; i++) { const k = petrol && !i ? 0.008 : G.arcRev(i * 1000, petrol), q = G.arcPoint(k, 21); s.text(F.regular, String(i), q[0], q[1], cap('r', 17), { align: 'center', angle: G.arcAngle(k) }); }
    if (petrol) { const q = G.arcPoint(0.5, -36); words(s, 'b', 'RPM × 1000', q[0], q[1], 15, 'center', 1); return s; }
    let x = 1;                                        // px along the arch
    const L = A.x1 - A.x0;
    Array.from('E-DRIVE / REGEN').forEach((ch) => {
        const w = width('r', ch, 16.5) + 0.7, m = G.arcSlope((x + w / 2) / L), k = (x + w / 2) / L / Math.hypot(1, m), q = G.arcPoint(k, 21);
        if (ch !== ' ') s.text(F.regular, ch, q[0], q[1], cap('r', 16.5), { align: 'center', angle: G.arcAngle(k) });
        x += w;
    });
    const q = G.arcPoint(z, -25); s.poly([[q[0] - 6, q[1] + 5], [q[0], q[1] - 3], [q[0] + 6, q[1] + 5]], 2.2);
    return s;
}
function signSheet() { const s = sheet(G.SIGN_RECT), x = G.SIGN.x + G.SIGN.w / 2; words(s, 'b', 'SPEED', x, G.SIGN.y + 22, 13, 'center'); words(s, 'b', 'LIMIT', x, G.SIGN.y + 36, 13, 'center'); return s; }
function iconSheet() { const s = new Sheet(G.ICONS.w, G.ICONS.h, 0, 0); bolt(s, 8, 3, 1.2); pump(s, 36, 3.5, 1.2); return s; }

/* ---------------- the pictures ---------------- */
let duskPic = null, skyPic = null, carPic = null;
/** Both sides go to black (BMW's signs stand there), and so does the foot: how much of a picture is left at (x, y), panel px. */
const footOf = (y) => { const t = clamp((y - 490) / 122, 0, 1); return 1 - t * t * (3 - 2 * t); };
const sideOf = (x) => { const e = Math.min(x, 1920 - x), s = e / 640, t = clamp((e - 170) / 260, 0, 1); return (1 - clamp(s < 0.45 ? 0.97 - 0.75 * s : (1 - s) * 1.15, 0, 1)) * t * t * (3 - 2 * t); };
/** The plain night sky with a breath of light in the middle: painted once, so that the cluster only reads it. */
function sky() {
    if (skyPic) return skyPic;
    const W = G.SKY.w, H = G.SKY.h, d = Buffer.alloc(W * H * 4), S = []; for (let x = 0; x < W; x++) S.push(sideOf(x * 4 + 2));
    for (let y = 0, p = 0; y < H; y++) {
        const py = y * 4 + 2, f = footOf(py) * 255, gy = (py - 330) / 300;
        for (let x = 0; x < W; x++, p += 4) {
            const gx = (x * 4 + 2 - 960) / 760, t = Math.max(0, 1 - Math.sqrt(gx * gx + gy * gy)), g = t * (0.30 + 0.25 * t), k = f * S[x], grain = 0.5 + ((x * 7 + y * 13) % 5 - 2) / 5;
            d[p] = (0.02 + 0.149 * g) * k + grain; d[p + 1] = (0.032 + 0.176 * g) * k + grain; d[p + 2] = (0.06 + 0.254 * g) * k + grain; d[p + 3] = 255;
        }
    }
    return (skyPic = d);
}
/** Hills at dusk under a few stars: painted once, at half size. */
function dusk() {
    if (duskPic) return duskPic;
    const W = G.DUSK.w, H = G.DUSK.h, d = Buffer.alloc(W * H * 4), stops = [[0, '#0d1526'], [0.4, '#252c47'], [0.62, '#5d5266'], [0.72, '#96705f'], [1, '#1a2030']].map((s) => [s[0], vec(s[1])]);
    const hill = (y, a, b, q) => { const o = []; for (let i = 0; i < W; i++) { const x = i * 2 + 1; o.push((y - a * Math.sin(x / b + q) - a * 0.45 * Math.sin(x / (b * 0.37) + q * 2) - 3 * Math.sin(x / 29 + q)) / 2); } return o; };
    const hills = [[hill(400, 26, 190, 1), vec('#343a55')], [hill(446, 22, 150, 3.2), vec('#232a3e')], [hill(505, 18, 230, 0.4), vec('#141a28')]], sun = vec('#e9a67d');
    // each column's hills by their tops: over the first one there is only sky
    const top = hills.map((h) => Float64Array.from(h[0])), tone = hills.map((h) => h[1].map((c) => c * 255)), S = sun.map((c) => c * 255), A = top[0], B = top[1], D = top[2], side = new Float64Array(W); for (let x = 0; x < W; x++) side[x] = sideOf(x * 2 + 1);
    for (let y = 0, p = 0; y < H; y++) {
        const v = (y + 0.5) / H; let i = 1; while (i < stops.length - 1 && v > stops[i][0]) i++;
        const t = clamp((v - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]), 0, 1), sky = [0, 1, 2].map((c) => (stops[i - 1][1][c] + (stops[i][1][c] - stops[i - 1][1][c]) * t) * 255), r0 = sky[0], g0 = sky[1], b0 = sky[2];
        const foot = footOf(y * 2 + 1), gy = (y * 2 + 1 - 400) / 150, g2 = gy * gy, reach = g2 < 1 ? 410 * Math.sqrt(1 - g2) : 0;      // how far the sun's light goes in this row
        for (let x = 0; x < W; x++, p += 4) {
            let r = r0, g = g0, b = b0; const dx = x + 0.5 - 480;
            if (dx < reach && dx > -reach) { const n = 1 - Math.sqrt(dx * dx / 168100 + g2), k = n * (0.22 + 0.28 * n); r += (S[0] - r) * k; g += (S[1] - g) * k; b += (S[2] - b) * k; }
            const at = y + 1;
            if (at > A[x] || at > B[x] || at > D[x]) for (let h = 0; h < 3; h++) { const a = at - top[h][x]; if (a > 0) { const c = tone[h], k = a > 1 ? 1 : a; r += (c[0] - r) * k; g += (c[1] - g) * k; b += (c[2] - b) * k; } }
            const grain = ((x * 7 + y * 13) % 5 - 2) / 5 + 0.5, k = foot * side[x]; r *= k; g *= k; b *= k;               // evens out the steps of a dark gradient
            d[p] = r + grain; d[p + 1] = g + grain; d[p + 2] = b + grain; d[p + 3] = 255;
        }
    }
    for (let i = 0, z = 11; i < 70; i++) {
        z = z * 16807 % 2147483647; const x = Math.floor(z % 1920 / 2); z = z * 16807 % 2147483647; const y = Math.floor(z % 230 / 2), a = (0.15 + (i % 4) * 0.12) * (i % 5 ? 0.6 : 1), p = (y * W + x) * 4;
        for (let c = 0; c < 3; c++) d[p + c] += (255 - d[p + c]) * a;
    }
    return (duskPic = d);
}
const car = () => carPic || (carPic = png.decode(Buffer.from(require('./mt_vista_art').car, 'base64')).data);

/** Every setting build() reads: see mt_engine.js. */
const SETTINGS = ['redline', 'brightness', 'nightLevel', 'blackLevel', 'gearWindowX', 'carHold', 'tankLitres', 'speedCal', 'vistaLeft', 'vistaRight', 'vistaPill', 'vistaMap', 'vistaTurn', 'vistaInset', 'vistaColor', 'vistaSport', 'vistaLimit', 'vistaCover', 'vistaSharp', '_petrol'];
const numeric = (s) => /^[-+–\d.,:%°\sFmipsgG]+$/.test(s);

function build(input) {
    const get = input.get, s = input.signals, page = input.page, cfg = input.cfg || St.configOf(get), shown = St.shownOf(cfg, s, page), tone = St.toneOf(cfg, s.slot), sport = tone === St.SPORT;
    const bright = clamp((num(get('brightness')) ? get('brightness') : 100) / 100, 0.3, 1) *
        (input.night ? clamp((num(get('nightLevel')) ? get('nightLevel') : 55) / 100, 0.25, 1) : 1);
    const black = clamp(num(get('blackLevel')) ? get('blackLevel') : 0, 0, 24) / 255;
    const U = {}, X = {}, used = { b: 0, r: 0 }, B1 = [bright];
    TEXTS.forEach((l) => { X[l.name] = { text: '', color: [1, 1, 1, 1] }; });
    /** Writes str on a layer. Wider than room: smaller, to 0.85 (or `least`) of its size; words are then cut with an ellipsis, a number never is. Returns its width. */
    const put = (name, str, x, baseline, align, px, color, room, least) => {
        const k = TEXT[name].face, f = face(k), sp = TEXT[name].spacing;
        let t = F.covers(f, str) ? str : F.fit(f, str), w = width(k, t, px, sp);
        if (room && w > room) {
            const small = Math.max(numeric(t) ? 0.4 : least || 0.85, room / w); px *= small; w *= small;
            if (w > room + 0.5) { const cs = Array.from(t); while (cs.length && w > room) { cs.pop(); t = cs.join('').trim() + '…'; w = width(k, t, px); } }
        }
        X[name] = { text: Array.from(t).slice(0, TEXT[name].max).join(''), color: vec(color).map((v) => r3(v * bright)).concat(1), x: Math.round(align === 'left' ? x : align === 'right' ? x - w : x - w / 2),
            y: Math.round(baseline - f.ascent * px / f.size), size: Math.round(f.line * px / f.size * 100) / 100 };
        return w;
    };
    const say = (pool, str, x, baseline, align, px, color, room, least) => { const n = POOL[pool][used[pool]++]; return n ? put(n, str, x, baseline, align, px, color, room, least) : 0; };
    /** A number and its unit after it, as one: [text, px, colour, pool]. */
    const pair = (a, u, x, baseline, align) => {
        const wa = width(a[3] || 'b', a[0], a[1]), wu = u[0] ? width('r', u[0], u[1]) : 0, x0 = align === 'left' ? x : align === 'right' ? x - wa - wu : x - (wa + wu) / 2;
        say(a[3] || 'b', a[0], x0, baseline, 'left', a[1], a[2]); if (u[0]) say('r', u[0], x0 + wa, baseline, 'left', u[1], u[2]);
        return wa + wu;
    };
    const dim = (t, c) => (t === DASH ? GRAY : c);

    /* the ground: the map's window, or what a page has behind it */
    const win = (r) => [r.x, r.y, r.w, r.h], slot = G.mapSlot(cfg.fit, input.full), song = s.media && s.media.title ? s.media : null, cover = song && song.cover ? song.cover : null;
    const tint = page === 'media' && cover && cfg.cover ? Cv.uniformsOf(cover.colors) : null;
    U.bg = { u_bright: B1, u_base: [black, black, r3(black * 1.15)], u_gearWin: C.stripWindow(get),
        u_holdWin: get('carHold') !== false ? win(C.CAR.holdWindow) : [0, 0, 0, 0], u_parkWin: win(C.CAR.parkWindow),
        u_scene: [page === 'map' ? 0 : page === 'clean' || page === 'trip' ? 1 : tint ? 3 : 2, page === 'trip' ? 0.42 : 0], u_map: win(slot), u_edge: [{ native: 3, fit: 1, inside: 2, fill: 0 }[cfg.fit]],
        u_ca: tint ? tint.u_ca : [0, 0, 0, 0], u_cb: tint ? tint.u_cb : [0, 0, 0, 0] };

    /* the speed and the sign */
    const fast = St.tooFast(s), mph = num(s.speedMph) ? Fm.speed(s.speedMph, get('speedCal')) : DASH, sw = width('r', mph, 160, -6);
    put('speed', mph, Math.min(G.SPEED.x + sw / 2, G.SIGN.x - 4), G.SPEED.y, 'right', 160, fast ? St.AMBER : dim(mph, '#f7f8fb'));
    const L = cfg.limit && s.limit && num(s.limit.value) ? s.limit : null;
    U.sign = { u_bright: B1, u_kind: [L ? (L.us ? 1 : 2) : 0] };
    if (L) put('limit', String(L.value), G.SIGN.x + G.SIGN.w / 2, L.us ? G.SIGN.y + 69 : G.SIGN.y + 52, 'center', L.us ? 32 : L.value > 99 ? 27 : 33, '#161d29');

    /* the left wing's row */
    const low = num(s.fuelPct) && s.fuelPct < C.GAUGE.fuel.low * 100, fuel = low ? St.AMBER : St.FUEL, part = (p) => (num(p) ? r3(clamp(p / 100, p > 0 ? 0.02 : 0, 1)) : -1), pct = (p) => (num(p) ? ' (' + Math.round(p) + '%)' : '');
    const range = shown.left === 'range';
    U.left = { u_bright: B1, u_edge: vec(tone.edge), u_light: vec(tone.light), u_line: [G.WING.line, 80, 456, 0], u_bars: range ? (cfg.petrol ? [part(s.fuelPct), -1, 1, 1] : [part(s.battSocPct), part(s.fuelPct), 0, 1]) : [-1, -1, 0, 0],
        u_ink0: vec(range ? (cfg.petrol ? fuel : '#86bfe8') : LABEL), u_ink1: vec(range ? fuel : LABEL), u_fuel: vec(low ? St.AMBER : '#f3cdb0'), u_split: [G.BAR.x[1] - 10] };
    const far = (v) => Ax.show(v, '');
    // an empty battery has no electric range to send: then its charge alone, not a dash before it
    const bare = !num(s.evRangeMi) && num(s.battSocPct), ev = bare ? [Math.round(s.battSocPct) + '%', ''] : [far(s.evRangeMi), ' mi' + pct(s.battSocPct)];
    if (range && cfg.petrol) pair([far(s.fuelRangeMi), 29, dim(far(s.fuelRangeMi), WHITE)], [' mi' + pct(s.fuelPct), 23, fuel], 110, 538, 'left');
    else if (range) { pair([ev[0], 29, dim(ev[0], WHITE)], [ev[1], 23, '#86bfe8'], 110, 538, 'left'); pair([far(s.fuelRangeMi), 29, dim(far(s.fuelRangeMi), WHITE)], [' mi', 23, fuel], 316, 538, 'left'); }
    const time = St.drive(s.tripMin), mi = St.miles(s.tripMi), mpg = Ax.show(s.tripMpg, '', 1), W = St.wheels(s), psi = W.map((w) => Ax.show(w && w.psi, '')), lv = W.map(Ax.tireLevel);
    const lvTone = (l, c) => (l === 2 ? St.RED : l === 1 ? St.AMBER : c);
    if (shown.left === 'trip') [[mi, ' mi'], time, [mpg, ' mpg']].forEach((c, i) => pair([c[0], 28, dim(c[0], OK)], [c[1], 20, LABEL], cells.trip[i], 554, 'left'));
    if (shown.left === 'tires') psi.forEach((v, i) => say('b', v, cells.tires[i], 554, 'left', 29, dim(v, lvTone(lv[i], OK))));

    /* gear, mode and revs over the right wing */
    const gear = Ax.gearText(s), badge = Gs.resolveBadge(s.mode), names = badge.label.split(' ').length === 2 && width('b', badge.label, 18) > 96 ? badge.label.split(' ') : [badge.label];
    put('gear', gear, G.HEAD.gear, G.HEAD.y, 'left', 60, dim(gear, '#f7f8fb'));
    names.forEach((t, i) => put('mode' + i, t, G.HEAD.mode, G.HEAD.y - (names.length - 1 - i) * 20, 'right', names.length > 1 ? 16 : 18, badge.tone, 112));
    const Z = Rl.of(get), rpm = num(s.rpm) ? Math.max(0, Math.round(s.rpm / 10) * 10) : null, hot = rpm !== null && rpm >= Z.red, rev = Ax.show(rpm, '');
    put('rpm', rev, G.HEAD.rpm, G.HEAD.y, 'right', 46, hot ? '#ffa39b' : rpm !== null && rpm >= Z.warn ? St.AMBER : dim(rev, tone.light)); put('rpmUnit', 'RPM', G.HEAD.unit, G.HEAD.y, 'right', 22, hot ? St.RED : GRAY);
    const z = G.arcZero(cfg.petrol), p = !cfg.petrol && num(s.ePowerPct) ? clamp(Math.round(s.ePowerPct), -100, 100) : null, way = p === null || p === 0 ? 0 : p > 0 ? 1 : -1;
    U.arc = { u_bright: B1, u_zone: Rl.zone(get, G.ARC.max), u_zero: [r4(z)], u_ev: way > 0 ? [0, r4(z * p / 100), 1, 1] : way < 0 ? [r4(z * (1 + p / 100)), r4(z), -1, 1] : [0, 0, 0, cfg.petrol ? 0 : 1], u_rev: [rpm === null ? 0 : r4(G.arcRev(rpm, cfg.petrol)), rpm !== null && rpm > 60 ? 1 : 0],
        u_r0: vec(sport ? '#3f78c8' : '#b48a5e').map((v, i) => (sport || cfg.color === 'bronze' ? v : r3(vec(tone.edge)[i] * 0.72))), u_r1: vec(tone.edge), u_tip: vec(hot ? St.RED : sport ? '#8db9ff' : cfg.color === 'bronze' ? '#ffc79a' : tone.light) };
    if (!cfg.petrol) { const q = G.arcPoint(z * 0.5, -32); put('power', p === null ? DASH : Math.abs(p) + '%', q[0] + 4, q[1] + 6, 'center', 19, way > 0 ? St.EV : way < 0 ? St.REGEN : LABEL); }

    /* the right wing's rows */
    U.right = { u_bright: B1, u_edge: vec(tone.edge), u_light: vec(tone.light), u_line: [shown.right === 'temps' ? 541 : 0, 1464, 1848, 1], u_bars: [-1, -1, 0, 0], u_ink0: vec(shown.right === 'temps' ? GRAY : LABEL), u_ink1: vec(shown.right === 'temps' ? GRAY : LABEL), u_fuel: [0, 0, 0], u_split: [0] };
    const oil = Ax.show(s.oilTempF, ''), cool = Ax.show(s.coolantTempF, ''), OL = Ax.oilLevel(s.oilTempF), CL = Ax.waterLevel(s.coolantTempF), most = Math.max.apply(null, lv), known = psi.every((v) => v !== DASH);
    if (shown.right === 'temps') {
        say('b', oil, 1573, 525, 'right', 25, dim(oil, lvTone(OL, WHITE))); say('b', cool, 1815, 525, 'right', 25, dim(cool, lvTone(CL, WHITE)));
        say('b', most ? 'LOW' : known ? 'OK' : DASH, 1571, 573, 'center', 21, most ? lvTone(most) : known ? St.GREEN : GRAY); psi.forEach((v, i) => say('b', v, 1642 + i * 41, 573, 'center', 21, dim(v, lvTone(lv[i], St.GREEN))));
    }
    if (shown.right === 'trip') { pair([mi, 27, dim(mi, OK)], [' mi', 20, LABEL], 1466, 557, 'left'); pair([time[0], 27, dim(time[0], OK)], [time[1], 20, LABEL], 1606, 557, 'left'); pair([mpg, 27, dim(mpg, OK)], [' mpg', 20, LABEL], 1848, 557, 'right'); }
    if (shown.right === 'boost') {
        const bo = Ax.show(s.boostPsi, '', 1), out = Ax.show(s.ambientF, '');
        pair([bo, 27, dim(bo, OK)], [' psi', 20, LABEL], 1466, 557, 'left'); pair([oil, 27, dim(oil, lvTone(OL, OK))], [' °F', 20, LABEL], 1616, 557, 'left'); pair([out, 27, dim(out, num(s.ambientF) && s.ambientF <= 37.4 ? St.EV : OK)], [' °F', 20, LABEL], 1848, 557, 'right');
    }

    /* the page's dots and the next turn */
    const turn = s.turn && page !== 'clean' && cfg.banner !== 'off' && (page !== 'map' || cfg.banner === 'always') ? s.turn : null, top = U.top = { u_bright: B1, u_dot: [St.CENTERS.indexOf(page)], u_turn: [0, 0, 0, 0], u_lane: [0, 0, 0, 0] };
    if (turn) {
        const a = Ax.arrowOf(turn.icon), lanes = St.lanesOf(turn, G.TURN.lanes), room = 1222 - 786 - (lanes.length ? lanes.length * G.TURN.lane + 10 : 0), cut = /^(\S+)( .*)$/.exec(turn.dist || ''), way_ = Gs.turnText({ icon: turn.icon, road: turn.road });
        top.u_turn = [1, a === null ? 0 : r3(Math.cos(a * Math.PI / 180)), a === null ? 0 : Math.abs(a) === 180 ? (a < 0 ? -0.001 : 0.001) : r3(Math.sin(a * Math.PI / 180)), lanes.length];
        lanes.forEach((l, i) => { top.u_lane[i] = l.a + 200 + (l.on ? 1000 : 0); });
        const road = a === null ? way_ || turn.road : turn.road || way_;
        let x = 786;
        if (cut) { x += say('b', cut[1], x, 119, 'left', 37, WHITE); x += say('r', cut[2] + (road ? ' · ' : ''), x, 119, 'left', 28, GRAY); } else if (turn.dist) x += say('b', turn.dist + (road ? '  ' : ''), x, 119, 'left', 33, WHITE);
        if (road) say('b', road, x, 119, 'left', 29, WHITE, Math.max(60, 786 + room - x));
        const rest = [turn.left, turn.at].filter(Boolean).join(' · '); if (rest) say('r', rest, 786, 157, 'left', 25, '#a9b4c3', room);
    }

    /* the center */
    const up = turn ? 0 : 1, m = U.mid = { u_bright: B1, u_page: [page === 'media' && song ? 1 : page === 'tpms' ? 2 : page === 'trip' ? 3 : 0, up], u_warn: W.map((w, i) => (psi[i] === DASH ? 3 : lv[i])), u_accent: tint ? Cv.vec(cover.colors.a, 0.66) : vec(tone.edge), u_song: [-1, cover ? 1 : 0] };
    if (page === 'media' && !song) say('b', 'No media', 960, 330, 'center', 50, GRAY);
    if (page === 'media' && song) {
        const V = up ? G.COVER.high : G.COVER.low, x = V.x + V.size + 38, w = G.COVER.right - x, y = V.y + V.size / 2, on = num(song.pos) && num(song.len) && song.len > 0;
        const at = on ? clamp(song.pos / song.len, 0, 1) : num(song.progress) ? clamp(song.progress, 0, 1) : null;
        m.u_song[0] = at === null ? -1 : Math.round(at * w * 2) / 2 / w;
        // too long: first without its guests, then smaller, then cut
        const px = up ? 46 : 54, lone = song.title.replace(/\s*[([](feat|ft|with)\b.*$/i, ''), title = lone && width('b', song.title, px) * 0.8 > w ? lone : song.title;
        say('b', title, x, y - 34, 'left', up ? 46 : 54, WHITE, w, 0.66); if (song.artist) say('r', song.artist, x, y + 12, 'left', 31, '#c0cad8', w, 0.75);
        if (on) { say('r', St.mmss(song.pos), x, y + 94, 'left', 23, SOFT); say('r', '-' + St.mmss(Math.max(0, song.len - Math.floor(song.pos))), x + w, y + 94, 'right', 23, SOFT); }
    }
    if (page === 'tpms') {
        const K = up ? G.CAR.high : G.CAR.low, target = s.targets || [null, null, null, null];
        ['Front left', 'Front right', 'Rear left', 'Rear right'].forEach((name, i) => {
            const side = i % 2 ? 1 : -1, al = side < 0 ? 'right' : 'left', x = 960 + side * 122 * K.k, y = K.y + (i > 1 ? 92 : -88) * K.k, bad = lv[i] > 0, c = lvTone(lv[i], WHITE), aim = Ax.show(target[i], '');
            pair([psi[i], 68 * K.k, dim(psi[i], c)], [' psi', 26 * K.k, bad ? c : GRAY], x, y + 16 * K.k, al);
            say('r', name + (bad ? ' · low' : ''), x, y + 48 * K.k, al, 22 * K.k, bad ? c : SOFT); if (aim !== DASH) say('r', 'Target ' + aim, x, y - 50 * K.k, al, 19 * K.k, '#8996a8');
        });
    }
    if (page === 'trip') {
        const y = up ? G.TRIP.high : G.TRIP.low, w = width('r', mi, 176, -8) + width('r', ' mi', 50);
        say('b', 'THIS TRIP', 960, 232 + y, 'center', 20, SOFT); put('big', mi, 960 - w / 2, 382 + y, 'left', 176, dim(mi, WHITE)); say('r', ' mi', 960 + w / 2, 382 + y, 'right', 50, '#c0cad8');
        const out = Ax.show(s.ambientF, ''); [['TIME', time[0], time[1], 722], ['AVERAGE', mpg, ' mpg', 960], ['OUTSIDE', out, ' °F', 1198]].forEach((c) => { say('b', c[0], c[3], 452 + y, 'center', 17, GRAY); pair([c[1], 48, dim(c[1], WHITE)], [c[2], 25, SOFT], c[3], 502 + y, 'center'); });
    }

    /* the pills */
    const P = G.PILL, pills = U.pills = { u_bright: B1, u_left: [0, 0, 0], u_right: [0, 0, 2], u_tone: [1, 1, 1, 0], u_accent: vec(tone.edge), u_song: [-1, 0, cover ? 1 : 0] };
    if (song && page !== 'media' && page !== 'clean') {
        const x = P.left + cfg.inset, x0 = x + 65, wt = say('b', song.title, x0, 562, 'left', 20, WHITE, 224 - cfg.inset), wa = song.artist ? say('r', ' — ' + song.artist, x0 + wt, 562, 'left', 20, GRAY, 158 - cfg.inset) : 0, w = Math.round(Math.max(150, wt + wa));
        const at = num(song.pos) && num(song.len) && song.len > 0 ? song.pos / song.len : num(song.progress) ? song.progress : null;
        pills.u_left = [x, w + 84, x0]; pills.u_song[0] = at === null ? -1 : Math.round(clamp(at, 0, 1) * w * 2) / 2 / w; pills.u_song[1] = w;
    }
    if (cfg.pill !== 'none' && page !== 'clean') {
        const right = P.right - cfg.inset;
        if (cfg.pill === 'mode') { const w = Math.round(width('b', badge.label, 22) + 44); pills.u_right = [right - w, w, 2]; pills.u_tone = vec(badge.tone).concat(1); say('b', badge.label, right - w + 22, 575, 'left', 22, badge.tone); }
        else {
            const c = cfg.petrol ? fuel : '#86bfe8', a = !cfg.petrol && bare ? ev[0] : far(cfg.petrol ? s.fuelRangeMi : s.evRangeMi) + ' mi', b = !cfg.petrol && bare ? '' : pct(cfg.petrol ? s.fuelPct : s.battSocPct), at = s.turn && s.turn.at ? ' · ' + s.turn.at : '', wa = width('b', a, 24), wb = b ? width('r', b, 24) : 0, wc = at ? width('r', at, 23) : 0, w = Math.round(wa + wb + wc + 74), x = right - w + 52;
            pills.u_right = [right - w, w, cfg.petrol ? 1 : 0]; pills.u_tone = vec(c).concat(0);
            say('b', a, x, 575, 'left', 24, WHITE); if (b) say('r', b, x + wa, 575, 'left', 24, c); if (at) say('r', at, x + wa + wb, 575, 'left', 23, '#e6ebf2');
        }
    }
    if (input.demo) put('demo', 'DEMO', 1106, 46, 'center', 16, '#f58b1f');
    // what has nothing to draw on this page is taken off, not drawn empty
    const strips = page === 'map' && cfg.fit !== 'inside', hide = strips ? (cfg.fit === 'native' ? ['bg'] : ['bg', 'edgeT']) : ['edgeL', 'edgeR', 'edgeF', 'edgeT']; U.edgeL = U.edgeR = U.edgeF = U.edgeT = U.bg; if (!m.u_page[0]) hide.push('mid'); if (!L) hide.push('sign'); if (!pills.u_left[1] && !pills.u_right[1]) hide.push('pills');
    // both pictures come with a new song, not with the page that shows them
    const crop = (n) => () => jpeg.scaleCrop(cover.image, n, n);
    return { uniforms: U, texts: X, bright, hide, pictures: { cover: { key: cover ? cover.id : 0, make: crop(G.COVER.px) }, thumb: { key: cover ? cover.id : 0, make: crop(P.thumb) } } };
}

/** What the sheets depend on. The right wing's row can be another one than the chosen one (mt_vista_state.shownOf): the engine's reader says which. */
const rightOf = (get) => (get && get.right) || St.configOf(get).right;
/** The same picture with other revs on the arc, thirty times a second: that layer alone is looked at and sent (mt_cluster.js, view.only). Their figure comes with the base. */
function withRevs(base, rpm, petrol) {
    const U = base.uniforms, r = num(rpm) ? Math.max(0, rpm) : null;
    return Object.assign({}, base, { base, only: ['arc'], uniforms: Object.assign({}, U, { arc: Object.assign({}, U.arc, { u_rev: [r === null ? 0 : r4(G.arcRev(r, petrol)), r !== null && r > 60 ? 1 : 0] }) }) });
}
module.exports = {
    SPIN: ['mid', 'pills'],       // the layers with the song's cover, or the record in its place (mt_vinyl.js)
    id: 'vista', wide: true, SETTINGS, EFFECTS, TEXTS, TEXT, PICTURES, withRevs, build,
    get FACES() { return { b: F.ring, r: F.regular }; },
    shaders: () => ({ ground: SH.ground(), wing: SH.wing(), arc: SH.arc(), sign: SH.sign(), top: SH.top(), mid: SH.mid(), pills: SH.pills() }),
    sheetSize: (e) => (e.sheet === 'icons' ? G.ICONS : e.rect),
    painted: () => ({ dusk: dusk(), sky: sky(), car: car() }), paintSteps: () => [dusk, sky, car], paintKey: () => 'once',
    art: { left: (get) => leftSheet(St.configOf(get)), right: (get) => rightSheet(rightOf(get)), arc: (get) => arcSheet(St.configOf(get).petrol), sign: signSheet, icons: iconSheet },
    artKey: (get) => { const c = St.configOf(get); return [c.left, rightOf(get), c.petrol].join(); },
    artKeys: { left: (get) => { const c = St.configOf(get); return c.left + c.petrol; }, right: rightOf, arc: (get) => String(St.configOf(get).petrol), sign: () => 'once', icons: () => 'once' },
};
