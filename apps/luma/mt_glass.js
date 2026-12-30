'use strict';
/**
 * mt_glass.js - the Glass Wing design: two smoked-glass wings (speed, gear, two cards each) over a six-sided center panel with the
 * phone's map, the tires, the trip or the song. What every layer shows, as plain data. Pure, Node 8. mt_cluster.js draws it.
 *
 *   build(input) -> { uniforms, texts, pictures }
 *   input = { state (buildGlassState), signals (signalsOf), glow (Glow.update), demo, night, get }
 *
 * The words of a card or a page are written in pieces, numbers in Inter Bold, units and labels in Regular. Which piece goes where
 * changes with the page, so the text layers are a small pool: a layer gets its place and size with its string.
 */
const C = require('./mt_config');
const Rl = require('./mt_redline');
const F = require('./mt_fonts');
const Fm = require('./mt_format');
const G = require('./mt_glass_geom');
const SH = require('./mt_glass_shaders');
const St = require('./mt_glass_state');
const Cv = require('./mt_glass_cover');
const Co = require('./mt_glass_colors');
const png = require('./mer_png');
const jpeg = require('./mer_jpeg');
const { Sheet } = require('./mt_raster');

const num = (v) => typeof v === 'number' && isFinite(v);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const VEC = {};      // the same few colours again and again; never changed after
const vec = (h) => VEC[h] || (VEC[h] = [1, 3, 5].map((i) => Math.round(parseInt(h.substr(i, 2), 16) / 255 * 1000) / 1000));
const face = (k) => (k === 'b' ? F.bold : F.regular);
/** The capitals' height at a type size, what mt_fonts measures by; and a string's width. */
const cap = (k, px) => face(k).capHeight * px / face(k).size;
const width = (k, s, px) => F.width(face(k), s, cap(k, px), 0);

const EFFECTS = [
    { name: 'bg', shader: 'ground', rect: { x: 0, y: 0, w: G.W, h: G.GROUND }, z: 0 },
    { name: 'mid', shader: 'mid', rect: G.MID_RECT, z: 5, pictures: { u_cover: 'cover' } },
    { name: 'wingL', shader: 'wing', rect: G.RECT_L, z: 10, sheet: 'left', atlas: 'b', pictures: { u_base: 'left' } },
    { name: 'wingR', shader: 'wing', rect: G.RECT_R, z: 10, sheet: 'right', atlas: 'b', pictures: { u_base: 'right' } },
];
/** The painted pictures and the cover, RGBA. */
const PICTURES = { left: G.RECT_L, right: G.RECT_R, cover: { w: G.COVER.size, h: G.COVER.size } };

/** Text layers: name, face, the largest size it takes, characters, width. Every one is written from its left end. */
const TEXTS = [], TEXT = {}, POOL = { mid: { b: [], r: [] }, sub: { b: [], r: [] }, rpm: { b: [], r: [] }, mode: { b: [], r: [] }, demo: { b: [], r: [] } };
function layer(pool, k, px, max, w) {
    const f = face(k), list = (POOL[pool] || (POOL[pool] = { b: [], r: [] }))[k], name = pool + k + list.length;
    const h = Math.ceil(f.line * px / f.size), t = { name, face: k, cap: cap(k, px), px, x: 960, baseline: 360, align: 'left', w, max, spacing: 0, psize: f.line * px / f.size, z: 30, rect: { x: 960, y: 300, w, h, size: h } };
    list.push(name); TEXTS.push(t); TEXT[name] = t;
}
for (let i = 0; i < 4; i++) layer('mid', 'b', 38, 48, 480);
for (let i = 0; i < 9; i++) layer('mid', 'r', 23, 64, 480);
[0, 1, 2, 3].forEach((n) => { for (let i = 0; i < 4; i++) layer('c' + n, 'b', 28, 44, 280); layer('c' + n, 'r', 23, 52, 280); layer('c' + n, 'r', 23, 8, 120); });
layer('sub', 'b', 32, 8, 160); layer('sub', 'r', 24, 10, 160); layer('sub', 'r', 24, 4, 60);
layer('rpm', 'r', 24, 12, 220); layer('mode', 'b', 22, 18, 220); layer('demo', 'b', 16, 5, 90);

/* ---------------- the static art: ticks, the cards' labels and icons ---------------- */
let pics = null;
const picture = (k) => { if (!pics) pics = require('./mt_glass_art'); return png.decode(Buffer.from(pics[k], 'base64')); };
/** The icons, and each wing as last painted: coming back to this design then waits for nothing. Never written to after. */
let icons_ = null;
const iconsOf = () => icons_ || (icons_ = picture('icons')), kept = {};
const STRIP = 4;             // where the wing's shader finds the badge's icons in the sheet: its top left corner
function art(side, get) {
    const r = side < 0 ? G.RECT_L : G.RECT_R, s = new Sheet(r.w, r.h, r.x, r.y), cfg = St.configOf(get || (() => undefined)), icons = iconsOf();
    const X = (x) => (side < 0 ? x : G.W - x), majors = side < 0 ? 6 : 8, minor = side < 0 ? 10 : 2, B = G.BAND[0];
    for (let i = 0; i <= majors * minor; i++) {
        const y = G.scaleY(i / (majors * minor)), x = G.outerX(y) + B, big = i % minor === 0, half = i % (minor / 2) === 0, w = big ? 4 : half ? 2 : 1.4;
        s.line(X(x + 1 + w / 2), y, X(x + (big ? 25 : half ? 17 : 12) - w / 2), y, w, big ? 1 : half ? 0.78 : 0.5);
    }
    const cut = Rl.of(get || (() => undefined)).cut; if (side > 0 && cut !== null) { const y = G.scaleY(cut / 8000), x = G.outerX(y) + B; s.line(X(x + 1.5), y, X(x + 32.5), y, 3); }      // the fuel cut
    if (side > 0) G.ICONS.forEach((id, i) => s.picture(icons, i * G.ICON, G.ICON, G.ICON, r.x + STRIP + i * G.ICON, r.y + STRIP));
    (side < 0 ? [cfg.leftTop, cfg.leftBottom] : [cfg.rightTop, cfg.rightBottom]).forEach((id, i) => {
        const c = G.CARDS[i], at = G.ICONS.indexOf(id);
        if (id === 'tpms') ['FL', 'FR', 'RL', 'RR'].forEach((k, n) => { const x = tyreX(side, i, n), y = tyreY(c, n); s.text(F.regular, k, x, y, cap('r', 16)); s.text(F.regular, 'psi', x + PSI_AT + PSI_W + 4, y, cap('r', 17)); });
        else if (id !== 'media') s.text(F.regular, St.buildSideCardData(id, {}).label, X(c.text), c.top + 35, cap('r', 21), { align: side < 0 ? 'left' : 'right' });
        if (at >= 0) s.picture(icons, at * G.ICON, G.ICON, G.ICON, X(c.text - 19) - G.ICON / 2, c.top + 28 - G.ICON / 2);
    });
    return s;
}
const PSI_AT = width('r', 'FR', 16) + 9, PSI_W = width('b', '00', 23), PSI_STEP = 108, TIRE_W = PSI_AT + PSI_W + 4 + width('r', 'psi', 17);
/** Where a tire's name starts: the same grid on both wings, in the middle of the card. */
const tyreX = (side, i, n) => Math.round((side < 0 ? G.CARDS[i].tires : G.W - G.CARDS[i].tires) - (PSI_STEP + TIRE_W) / 2) + (n % 2) * PSI_STEP;
const tyreY = (c, n) => c.top + (n < 2 ? 45 : 77);

/** Glyph cells (dst in panel px, src in atlas uv) of a big figure centred on x. */
function cells(str, px, baseline, x) {
    const f = F.bold, k = px / f.size, top = baseline - f.ascent * k, out = [];
    let pen = x - width('b', str, px) / 2;
    const cs = F.codes(str);
    cs.forEach((c, i) => {
        const g = f.glyphs[c]; if (!g) return;
        if (g[2] && g[3]) out.push({ dst: [pen + g[4] * k, top + g[5] * k, g[2] * k, g[3] * k], src: [g[0] / f.w, g[1] / f.h, g[2] / f.w, g[3] / f.h] });
        pen += (g[6] + (i + 1 < cs.length ? f.kern[c + ',' + cs[i + 1]] || 0 : 0)) * k;
    });
    return out.slice(0, 3);
}
/** Every setting build() and the state read: see mt_engine.js. */
const SETTINGS = ['redline', 'brightness', 'nightLevel', 'blackLevel', 'gearWindowX', 'carHold', 'tankLitres', 'speedCal', 'glassCenter', 'glassLT', 'glassLB', 'glassRT', 'glassRB', 'glassSub', 'glassColorL', 'glassColorR', 'glassCover', 'glassBadge'];
const WHITE = '#ffffff', GRAY = '#c2cbd9', DIM = '#6f7d92', AMBER = '#ffa51e', LOW = [WHITE, AMBER, '#ff5a50'];      // a tire's figure, by its level
const has = (s) => /\d/.test(s);
/** A value's pieces: numbers bold, units after them, the dots between. px, unit: their sizes. */
function pieces(value, px, unit) {
    const out = [];
    value.split(' ').forEach((s, i) => {
        if (s === '·') out.push([s, 'b', px - 2, '#c9d2e0', 7]);
        else if (/^[-\d–]/.test(s)) out.push([s, 'b', px, has(s) ? WHITE : DIM, i ? 7 : 0]);
        else out.push([s, 'r', unit, GRAY, 6]);
    });
    return out;
}

function build(input) {
    const get = input.get, st = input.state, sig = input.signals, glow = input.glow;
    const bright = clamp((num(get('brightness')) ? get('brightness') : 100) / 100, 0.3, 1) *
        (input.night ? clamp((num(get('nightLevel')) ? get('nightLevel') : 55) / 100, 0.25, 1) : 1);
    const black = clamp(num(get('blackLevel')) ? get('blackLevel') : 0, 0, 24) / 255;
    const win = (r) => [r.x, r.y, r.w, r.h], r3 = (v) => Math.round(v * 1000) / 1000;
    const gearWin = C.stripWindow(get);
    const U = {}, X = {}, page = st.activeCenter, used = {};
    // the wings' colours; `own`: a colour of the design (0..255), as a wing of the chosen colour has it (0..1)
    const col = { left: Co.of(get, 'left'), right: Co.of(get, 'right') }, own = (c, side) => Co.swap(c, col[side]).map((v) => r3(clamp(v / 255, 0, 1)));
    // blue says "nothing special" on a card: the left wing's colour takes its place, or white where that would look like a warning
    const plain = (hex, to) => (hex === St.PLAIN || hex === St.PLAIN_TEXT ? to : hex);
    TEXTS.forEach((l) => { X[l.name] = { text: '', color: [1, 1, 1, 1] }; });
    /**
     * One line of pieces [text, face, size, colour, gap before] from a pool's layers. Too wide for maxW: all of it shrinks, to minK of its
     * size at most; still too wide: the longest words are cut. A number never is (half a number is a wrong number): it shrinks on.
     */
    const line = (pool, list, x, baseline, align, maxW, minK) => {
        let k = 1;
        const wide = () => list.reduce((a, p) => a + ((p[4] || 0) + width(p[1], p[0], p[2])) * k, 0);
        let w = wide();
        if (maxW && w > maxW) {
            k = Math.max(minK || 0.72, maxW / w); w = wide();
            const n = list.reduce((m, p, i) => (!/^[-\d.,:%\s–]+$/.test(p[0]) && Array.from(p[0]).length > 7 && (m < 0 || p[0].length > list[m][0].length) ? i : m), -1);
            if (w > maxW + 0.5 && n < 0) { k = k * maxW / w; w = wide(); } else if (w > maxW + 0.5) {
                const p = list[n], room = Math.max(0, width(p[1], p[0], p[2]) * k - (w - maxW)), cs = Array.from(p[0]);
                while (cs.length && width(p[1], cs.join('').trim() + '…', p[2]) * k > room) cs.pop();
                list = list.slice(); list[n] = [cs.join('').trim() + '…'].concat(p.slice(1)); w = wide();
            }
        }
        let at = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
        list.forEach((p) => {
            at += (p[4] || 0) * k;
            const key = pool + p[1], i = used[key] || 0, name = POOL[pool][p[1]][i], f = face(p[1]), px = p[2] * k, s = F.covers(f, p[0]) ? p[0] : F.fit(f, p[0]);
            if (name) {
                used[key] = i + 1;
                X[name] = { text: Array.from(s).slice(0, TEXT[name].max).join(''), color: vec(p[3]).map((v) => r3(v * bright)).concat(1), x: Math.round(at), y: Math.round(baseline - f.ascent * px / f.size), size: Math.round(f.line * px / f.size * 100) / 100 };
            }
            at += width(p[1], p[0], p[2]) * k;
        });
        return w;
    };

    // the turn and the arrival over the map, when the phone sends a route
    const turn = page === 'map' ? sig.turn : null, pill = [0, 0, 0];
    const T1 = St.turnText(turn).split(' · '), T2 = turn ? [turn.left, turn.at].filter(Boolean).join(' · ') : '';
    const route = (list, px, y, room) => { const a = list[0], rest = list.slice(1).join(' · '); return Math.round(line('mid', has(a) && rest ? [[a, 'b', px, WHITE], ['· ' + rest, 'r', px, '#eef3fb', 7]] : [[list.join(' · '), 'r', px, '#eef3fb']], 960, y, 'center', room) / 2 + 24); };
    if (T1[0]) pill[1] = route(T1, 23, 192, 400);
    if (T2) pill[2] = route(T2.split(' · '), 22, 516, 330);

    U.bg = { u_rect: [0, 0, G.W, G.GROUND], u_bright: [bright], u_base: [black, black, r3(black * 1.15)], u_map: [page === 'map' ? 1 : -1],
        u_left: own([10, 38, 78], 'left'), u_right: own([84, 14, 24], 'right'), u_gearWin: gearWin, u_holdWin: get('carHold') !== false ? win(C.CAR.holdWindow) : [0, 0, 0, 0], u_parkWin: win(C.CAR.parkWindow) };
    const tp = sig.tpms || {}, media = sig.media, song = media && media.title ? media : null;
    const cover = song && song.cover ? song.cover : null, tone = col.left.id === 'sapphire' ? Cv.PLAIN : { a: col.left.tone, b: { h: (col.left.tone.h + 19) % 360, s: col.left.tone.s * 0.9 } };
    const colors = cover && get('glassCover') !== false ? cover.colors : tone, tint = Cv.uniformsOf(colors);
    const wheels = [tp.fl, tp.fr, tp.rl, tp.rr];
    U.mid = { u_rect: win(G.MID_RECT), u_bright: [bright], u_page: [St.CENTER_WIDGETS.indexOf(page)], u_prog: [song && num(song.progress) ? r3(clamp(song.progress, 0, 1)) : -1],
        u_pill: [960].concat(pill.slice(1), 0), u_warn: wheels.map((w) => (w ? w.level : 0)), u_ca: tint.u_ca, u_cb: tint.u_cb, u_art: [cover ? 1 : 0],
        // a tire that is fine must not have the colour of one that is low
        u_tire: vec(col.left.info), u_top: own([15, 40, 80], 'left'), u_low: own([7, 20, 46], 'left'), u_left: own([56, 138, 255], 'left'), u_right: own([240, 56, 76], 'right') };
    if (page === 'tpms') wheels.forEach((w, i) => {
        const c = w || {}, right = i % 2, x = 960 + (right ? 92 : -92), y = 344 + (i < 2 ? -52 : 66), al = right ? 'left' : 'right';
        line('mid', [[num(c.psi) ? String(Math.round(c.psi)) : St.DASH, 'b', 30, c.level ? LOW[c.level] : num(c.psi) ? WHITE : DIM], ['psi', 'r', 21, '#aab4c4', 6]], x, y, al);
        line('mid', [[num(c.temp) ? Math.round(c.temp) + ' °F' : St.DASH, 'r', 19, '#93a0b4']], x, y + 26, al);
    });
    if (page === 'trip') {
        line('mid', [['THIS TRIP', 'r', 17, '#93a0b4']], 960, 220, 'center');
        [['AVERAGE', num(sig.tripMpg) ? sig.tripMpg.toFixed(1) : null, 'mpg', -108, 306], ['DISTANCE', num(sig.tripMi) ? sig.tripMi.toFixed(sig.tripMi < 100 ? 1 : 0) : null, 'mi', 108, 306],
            ['AVG SPEED', num(sig.tripAvgMph) ? String(Math.round(sig.tripAvgMph)) : null, 'mph', -108, 420], ['TIME', sig.tripTime ? sig.tripTime.replace(' h', '') : null, 'h', 108, 420]].forEach((c) => {
            line('mid', [[c[1] === null ? St.DASH : c[1], 'b', 38, c[1] === null ? DIM : WHITE], [c[2], 'r', 23, '#aab4c4', 7]], 960 + c[3], c[4], 'center', 200);
            line('mid', [[c[0], 'r', 15, '#8290a6']], 960 + c[3], c[4] + 26, 'center');
        });
    }
    if (page === 'media') {
        line('mid', [[song ? song.title : 'No media', 'b', 32, song ? WHITE : '#93a0b4']], 960, 437, 'center', 400);
        if (song && song.artist) line('mid', [[song.artist, 'r', 22, '#dbe1ea']], 960, 468, 'center', 380);
    }

    // the wings
    const spd = num(sig.speedMph) ? Fm.speed(sig.speedMph, get('speedCal')) : St.DASH, badge = st.badge;
    const edge = clamp(0.65 / (F.bold.sdf * 2 * 98 / F.bold.size), 0.004, 0.25);
    const KIND = { bar: 1, bi_bar: 2, media_compact: 3 };
    const wing = (side, rect, val, text, x) => {
        const list = cells(text, 98, 228, x), pair = side < 0 ? [st.sideCards[0], st.sideCards[1]] : [st.sideCards[2], st.sideCards[3]];
        while (list.length < 3) list.push({ dst: [0, 0, 0, 0], src: [0, 0, 0, 0] });
        const flat = (k, p) => list.reduce((o, c) => o.concat(c[k].map((v) => Math.round(v * p) / p)), []);
        // a value the car does not send has no bar at all: an empty one would read as zero
        const accent = (c) => vec(c.kind === 'media_compact' ? Cv.rgb(colors.a, 0.6) : plain(c.accent, col.left.info)).concat(c.idle || c.value === St.DASH ? 0 : KIND[c.kind] || 0);
        const light = side < 0 ? [[64, 168, 255], [24, 126, 255], [14, 88, 232]] : [[255, 62, 56], [246, 24, 36], [196, 10, 28]], where = side < 0 ? 'left' : 'right';
        return { u_rect: win(rect), u_bright: [bright], u_side: [side, side > 0 && Rl.of(get).red !== Rl.DEFAULT ? 1 : 0], u_halo: [-1, -1], u_near: own(light[0], where), u_body: own(light[1], where), u_end: own(light[2], where), u_val: [val], u_c0: accent(pair[0]), u_c1: accent(pair[1]),
            u_ratio: pair.map((c) => r3(c.kind === 'media_compact' ? c.progress : c.kind === 'bi_bar' ? 0.5 + c.ratio / 2 : c.ratio || 0)),
            u_dst: flat('dst', 100), u_src: flat('src', 1e5), u_badge: [0, 0, 0, 0], u_back: [0, 0, 0, 0], u_icon: [-1, 0, r3(edge)] };
    };
    const frac = (v, max) => (num(v) ? r3(clamp(v / max, 0, 1)) : -1);
    U.wingL = wing(-1, G.RECT_L, frac(sig.speedMph, St.THRESHOLDS.MAX_SPEED_MPH), spd, G.LX);
    U.wingR = wing(1, G.RECT_R, frac(sig.rpm, St.THRESHOLDS.MAX_RPM), st.gear, G.RX);
    // green before the red zone; at the fuel cut red that stays, with a bright middle that beats (Glow's halo runs from 0.48 to 0.80)
    const Z = Rl.of(get), at = (v) => { const y = G.scaleY(v / 8000); return [r3(G.outerX(y) + G.BAND[0]), r3(y)]; }; U.wingR.u_zone = at(Z.red).concat(at(Z.warn));
    U.wingR.u_halo = glow.haloGreen > 0 ? [0.95, -1] : glow.halo > 0 ? [-1, r3(clamp((glow.halo - 0.48) / 0.32, 0, 1))] : [-1, -1];
    // the driving mode the car reports
    const most = badge.icon ? 176 : 200, full = width('b', badge.label, 22), mk = Math.min(1, most / full), lead = badge.icon ? 30 : 0, ww = full * mk, left = G.BADGE.x - (ww + lead) / 2;
    if (get('glassBadge') !== false) {
        line('mode', [[badge.label, 'b', 22 * mk, badge.tone]], left + lead, G.BADGE.y + 22 * mk * 0.36, 'left');
        U.wingR.u_badge = vec(badge.tone).concat(Math.round(Math.max(120, ww + lead + 40) / 2)); U.wingR.u_back = badge.back.slice(0, 3).map((v) => r3(v / 255)).concat(badge.back[3]);
        U.wingR.u_icon = [badge.icon ? G.ICONS.indexOf(badge.icon) : -1, Math.round(left + 10 - G.ICON / 2), U.wingR.u_icon[2]];
    }
    const rpm = num(sig.rpm) ? String(Math.round(sig.rpm / 10) * 10).replace(/(\d)(\d{3})$/, '$1,$2') : St.DASH;
    line('rpm', [[rpm + ' RPM', 'r', 24, '#c6c0c6']], G.RX, 260, 'center');
    if (st.subReadout) {
        const s = st.subReadout, v = s.value.split(' ');
        line('sub', [[s.label, 'r', 24, '#b9c1ce'], [v[0], 'b', 32, has(v[0]) ? plain(St.SEVERITY_COLOR[s.severity], col.left.text) : DIM, 9]].concat(v[1] ? [[v[1], 'r', 21, '#b9c1ce', 8]] : []), G.LX, 318, 'center');
    }
    if (input.demo) line('demo', [['DEMO', 'b', 16, '#f58b1f']], 960, 116, 'center');
    st.sideCards.forEach((c, n) => {
        const side = n < 2 ? -1 : 1, k = G.CARDS[n % 2], al = side < 0 ? 'left' : 'right', pool = 'c' + n, x = side < 0 ? k.text : G.W - k.text;
        if (c.kind === 'tpms_grid') c.corners.forEach((q, i) => line(pool, [[q.psi, 'b', 23, q.level ? LOW[q.level] : has(q.psi) ? WHITE : DIM]], tyreX(side, n % 2, i) + PSI_AT + PSI_W, tyreY(k, i), 'right', PSI_W));
        else if (c.kind === 'media_compact') {
            const at = side < 0 ? k.song : G.W - k.song;
            line(pool, [[c.title, 'b', 24, c.idle ? '#93a0b4' : WHITE]], at, k.top + 38, al, k.songRoom); if (c.artist) line(pool, [[c.artist, 'r', 18, GRAY]], at, k.top + 63, al, k.songRoom);
        } else if (c.kind === 'bi_bar') line(pool, pieces(c.value, 23, 18.5), x, k.top + 67, al, k.room);      // one size for every value: it must not grow and shrink as the number moves
        else if (c.kind !== 'none') line(pool, pieces(c.value, 28, 23), x, k.top + 67, al, k.room);
    });
    return { uniforms: U, texts: X, bright, pictures: { cover: { key: cover ? cover.id : 0, make: () => (cover ? jpeg.scaleCrop(cover.image, G.COVER.size, G.COVER.size) : null) } } };
}

module.exports = {
    id: 'glass', SETTINGS, EFFECTS, TEXTS, TEXT, PICTURES, build,
    get FACES() { return { b: F.bold, r: F.regular }; },
    shaders: () => ({ ground: SH.ground(), mid: SH.mid(), wing: SH.wing() }),
    sheetSize: (e) => e.rect,
    /** The painted pictures, in the chosen colours (another key: painted again). The revs' red zone stays red. */
    painted: (get, only) => {
        const out = {}, a6 = [G.outerX(G.scaleY(0.75)) + G.BAND[0], G.scaleY(0.75)];
        (only ? [only] : ['left', 'right']).forEach((side) => {
            const c = Co.of(get || (() => undefined), side);
            if (kept[side] && kept[side].id === c.id) { out[side] = kept[side].data; return; }
            const p = picture(side), R = side === 'left' ? G.RECT_L : G.RECT_R;
            const red = side === 'left' ? null : (x, y) => {
                const m = G.W - (R.x + x + 0.5), Y = R.y + y + 0.5, o = m - G.outerX(Y); if (o < G.BAND[0] - 1 || o > G.BAND[1] + 1 || Y > a6[1] + 60 || Y < G.S1 - 6) return 0;
                return clamp(((m - a6[0]) * 0.643 - (Y - a6[1]) * 0.767 + 14) / 14, 0, 1);
            };
            out[side] = c.id === Co.NATIVE[side] ? p.data : Co.paint(p.data, p.width, p.height, c.id, red);
            kept[side] = { id: c.id, data: out[side] };
        });
        return out;
    },
    /** The same in steps, for a quiet moment ahead (mt_cluster.js prepare). */
    paintSteps: (get) => ['left', 'right'].map((side) => () => module.exports.painted(get, side)),
    paintKey: (get) => Co.of(get, 'left').id + ',' + Co.of(get, 'right').id,
    art: { left: (get) => art(-1, get), right: (get) => art(1, get) },
    /** For the tests: where a card's tires stand. */
    tireBox: (side, i) => ({ x0: tyreX(side, i, 0), x1: tyreX(side, i, 1) + TIRE_W }),
    /** The art depends on the chosen cards: another key draws it again. */
    artKey: (get) => { const c = St.configOf(get); return [c.leftTop, c.leftBottom, c.rightTop, c.rightBottom, Rl.of(get).red].join(); },
};
