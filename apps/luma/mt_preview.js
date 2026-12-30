'use strict';
/**
 * mt_preview.js - a live miniature of each design for the centre screen, drawn with the MGU App Kit's 2D canvas (the centre
 * screen cannot run the cluster's shaders): the same geometry (mt_ring_geom.js) and texts, flat colours, no glows. Node 8.
 *
 *   draw(cv, x, y, scale, m)   m: engine.previewModel() ({ view, t, rpm, page, get })
 */
const C = require('./mt_config');
const Rl = require('./mt_redline');
const R = require('./mt_ring_geom');
const Rg = require('./mt_ring');
const Lk = require('./mt_ring_looks');
const Sr = require('./mt_ring_sheets');
const Gg = require('./mt_glass_geom');
const Gl = require('./mt_glass');
const Gs = require('./mt_glass_state');
const Co = require('./mt_glass_colors');
const Ag = require('./mt_apex_geom');
const Ap = require('./mt_apex');
const As = require('./mt_apex_state');
const Vg = require('./mt_vista_geom');
const Vs = require('./mt_vista');
const Bg = require('./mt_brackets_geom');
const Br = require('./mt_brackets');
const Bt = require('./mt_brackets_state');
const Mg = require('./mt_boomerang_geom');
const Mr = require('./mt_boomerang');
const Ms = require('./mt_boomerang_state');

const hex2 = (v) => { const n = Math.max(0, Math.min(255, Math.round(v * 255))); return (n < 16 ? '0' : '') + n.toString(16); };
const hex = (c) => '#' + hex2(c[0]) + hex2(c[1]) + hex2(c[2]);
const num = (v) => typeof v === 'number' && isFinite(v);
/**
 * A filled convex shape. The car's canvas (kit/record.js) draws four corners at a time; only the kit's software one has convex(), so that is never
 * used here: a call the car does not know once took Luma off the cluster.
 */
function shape(cv, p, col) { for (let i = 1; i + 1 < p.length; i += 2) cv.quad([p[0], p[i], p[i + 1], p[Math.min(i + 2, p.length - 1)]], col); }

/** The Glass Wing: the wings and the center as flat shapes, the scales, the cards, every text. */
function drawGlass(cv, x0, y0, k, m) {
    const P = (x, y) => [x0 + x * k, y0 + y * k], U = m.view.uniforms, st = m.view, O = Gg.outerX;
    const text = (s, x, y, size, col, align) => { const p = P(x, y); cv.text(s, p[0], p[1], Math.max(7, size * k), col, { align, font: 'bold', literal: true }); };
    const poly = (pts, col) => shape(cv, pts, col), cfg = Gs.configOf(m.get), ids = [cfg.leftTop, cfg.leftBottom, cfg.rightTop, cfg.rightBottom];
    cv.roundRect(x0 - 6, y0 - 6, C.PANEL.w * k + 12, C.PANEL.h * k + 12, 14, '#0a0b0e');
    cv.roundRect(x0, y0, C.PANEL.w * k, C.PANEL.h * k, 10, '#000000');
    const song = m.page === 'media', ca = U.mid.u_ca, shade = (f) => hex(ca.slice(0, 3).map((v) => v * ca[3] * f));
    poly(Gg.TRAY.map((p) => P(p[0], p[1])), song ? shade(0.3) : hex(U.mid.u_top.map((v, i) => (v + U.mid.u_low[i]) / 2)));
    if (m.page === 'map') text('Live phone map', 960, 350, 26, '#7dd3fc', 'center');
    if (m.page === 'tpms') { const a = P(906, 226); cv.roundRect(a[0], a[1], 108 * k, 236 * k, 38 * k, hex(U.mid.u_top.map((v) => v * 1.7))); }
    if (song) { const a = P(Gg.COVER.x, Gg.COVER.y); cv.roundRect(a[0], a[1], Gg.COVER.size * k, Gg.COVER.size * k, 20 * k, hex(ca)); }
    [[-1, U.wingL, ['#0a3a86', '#0a2350', '#0d2f6e', '#2f8cff'], 180, 6], [1, U.wingR, ['#7c1024', '#3a0a16', '#560c1c', '#ff3148'], 8, 8]].forEach((w) => {
        const side = w[0], u = w[1], chosen = Co.of(m.get, side < 0 ? 'left' : 'right'), q = w[2].map((h) => hex(Co.swap([1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255), chosen))), X = (x) => (side < 0 ? x : Gg.W - x), at = (o, y) => P(X(O(y) + o), y), mid = (Gg.BAND[0] + Gg.BAND[1]) / 2, thick = (Gg.BAND[1] - Gg.BAND[0]) * 0.8 * k;
        cv.polyline([P(X(720), Gg.TOP), at(0, Gg.TOP), at(0, Gg.BEND), at(0, Gg.BOT), P(X(728), Gg.BOT)], Math.max(1.5, 5 * k), q[3]);
        cv.polyline([at(mid, Gg.S1), at(mid, Gg.BEND), at(mid, Gg.S0)], thick, q[2]);
        if (side > 0) { const Z = Rl.zone(m.get, 8000); cv.polyline([at(mid, Gg.S1), at(mid, Gg.BEND < Gg.scaleY(Z[1]) ? Gg.BEND : Gg.scaleY(Z[1])), at(mid, Gg.scaleY(Z[1]))], thick, '#b01820'); cv.line.apply(cv, at(Gg.BAND[0] + 4, Gg.scaleY(Z[1])).concat(at(Gg.BAND[0] + 4, Gg.scaleY(Z[0])), Math.max(1.5, 9 * k), '#ffc21a')); }
        const v = u.u_val[0], y = Gg.scaleY(v);
        if (v >= 0) { cv.polyline(y < Gg.BEND ? [at(mid, Gg.S0), at(mid, Gg.BEND), at(mid, y)] : [at(mid, Gg.S0), at(mid, y)], thick, hex(u.u_body)); const a = at(Gg.BAND[0] - 3, y), b = at(Gg.BAND[1] + 1, y); cv.line(a[0], a[1], b[0], b[1], Math.max(1.5, 5 * k), '#ffffff'); }
        for (let i = 0; i <= w[4]; i++) { const t = Gg.scaleY(i / w[4]); text(String(w[3] * i / w[4]), X(O(t) - 30), t + 9, 27, '#b4bac4', side < 0 ? 'right' : 'left'); }
        poly([[O(104) + Gg.GLASS + 14, 104], [600, 104], [762, 306], [736, 346], [O(346) + Gg.GLASS, 346], [O(Gg.BEND) + Gg.GLASS, Gg.BEND]].map((p) => P(X(p[0]), p[1])), q[0]);
        Gg.CARDS.forEach((c, i) => {
            const e = i ? u.u_c1 : u.u_c0, r = u.u_ratio[i], y1 = c.bottom - 19;
            cv.quad([at(Gg.GLASS, c.top), P(X(Gg.trayX(c.top) - 14), c.top), P(X(Gg.trayX(c.bottom) - 14), c.bottom), at(Gg.GLASS, c.bottom)], q[1]);
            text(Gs.buildSideCardData(ids[(side < 0 ? 0 : 2) + i], {}).label, X(c.text), c.top + 35, 21, '#c2cbd9', side < 0 ? 'left' : 'right');
            if (e[3] < 1) return;
            const isSong = e[3] > 2.5, x = isSong ? c.song : c.text, room = isSong ? c.songRoom : c.room, fromLeft = side < 0 || e[3] > 1.5, from = e[3] === 2 ? 0.5 : 0, lo = Math.min(from, r), hi = Math.max(from, r), left = side < 0 ? x : Gg.W - x - room;
            const bar = (a0, a1, col) => { const p = P(left + room * (fromLeft ? a0 : 1 - a1), y1); cv.fillRect(p[0], p[1], Math.max(1, room * (a1 - a0) * k), Math.max(1, 6 * k), col); };
            bar(0, 1, '#ffffff30'); if (hi - lo > 0.004) bar(lo, hi, hex(e));
        });
    });
    const b = U.wingR.u_badge; if (b[3] > 0) { const bp = P(Gg.BADGE.x - b[3], Gg.BADGE.y - Gg.BADGE.h / 2); cv.roundRect(bp[0], bp[1], b[3] * 2 * k, Gg.BADGE.h * k, Gg.BADGE.h * k / 2, '#141a26'); }
    const t = m.t || {};
    text(num(t.speed) ? String(Math.round(t.speed / 1.609344)) : '–', Gg.LX, 228, 98, '#ffffff', 'center'); text('MPH', Gg.LX, 260, 24, '#b9c1ce', 'center'); text(m.gear, Gg.RX, 228, 98, '#ffffff', 'center');
    Gl.TEXTS.forEach((s) => { const x = st.texts[s.name]; if (x && x.text) { const f = Gl.FACES[s.face], px = x.size * f.size / f.line; text(x.text, x.x, x.y + f.ascent * px / f.size, px, hex(x.color), 'left'); } });
}

/** Apex: the band up to the rpm, the lights, the center's panel, the rows, every text. */
function drawApex(cv, x0, y0, k, m) {
    const P = (x, y) => [x0 + x * k, y0 + y * k], U = m.view.uniforms, T = Ag.TACH, col = As.colorOf(m.get), M = Ag.MID;
    const text = (s, x, y, size, c, align) => { const p = P(x, y); cv.text(s, p[0], p[1], Math.max(5, size * k), c, { align, font: 'bold', literal: true }); };
    const rect = (x, y, w, h, r, c) => { const p = P(x, y); cv.roundRect(p[0], p[1], Math.max(1, w * k), Math.max(1, h * k), r * k, c); };
    cv.roundRect(x0 - 6, y0 - 6, C.PANEL.w * k + 12, C.PANEL.h * k + 12, 14, '#0a0b0e');
    cv.roundRect(x0, y0, C.PANEL.w * k, C.PANEL.h * k, 10, '#000000');
    const band = (a, b, c) => { const o = [], n = Math.max(2, Math.ceil((b - a) * 40)); for (let i = 0; i <= n; i++) { const q = Ag.tachNormal(a + (b - a) * i / n); o.push(P((q.x + q.ex) / 2, (q.y + q.ey) / 2)); } cv.polyline(o, Math.max(2, 50 * k), c); };
    const Z = Rl.zone(m.get, 8000); band(0, Z[1], '#161a22'); band(Z[1], 1, '#3a0b11');
    const v = num(m.rpm) ? Math.max(0, Math.min(1, m.rpm / T.max)) : -1;
    if (v > 0.004) [[0, 0.36, col.scale[0]], [0.36, 0.56, col.scale[1]], [0.56, 0.74, col.scale[2]], [0.74, 1, '#ef4444']].forEach((s) => { if (v > s[0]) band(s[0], Math.min(v, s[1]), s[2]); });
    if (v >= 0) { const q = Ag.tachNormal(v), a = P(q.x, q.y), b = P(q.ex, q.ey); cv.line(a[0], a[1], b[0], b[1], Math.max(1.5, 5 * k), '#ffffff'); }
    for (let n = 1; n <= 8; n++) { const q = Ag.tachPoint(n / 8); text(String(n), q[0], q[1] - 16, 28, n >= 6 ? '#ff4a43' : '#e2e8f0', 'center'); }
    for (let i = 0; i < Ag.LEDS.n; i++) { const c = P(Ag.LEDS.x + i * Ag.LEDS.step, Ag.LEDS.y); cv.circle(c[0], c[1], Math.max(1.5, 8 * k), i < U.leds.u_lit[0] ? (i < 4 ? '#22c55e' : i < 7 ? '#f59e0b' : i < 10 ? '#ff3b36' : '#38bdf8') : '#1b1e24'); }
    for (let i = 0; i < Ag.FUEL.n; i++) rect(Ag.FUEL.x + i * Ag.FUEL.step, Ag.FUEL.y, Ag.FUEL.w, Ag.FUEL.h, 0, i < U.left.u_fuel[0] ? hex(U.left.u_tone) : '#2a2d33');
    text('TEMP', 158, 184, 16, '#38bdf8', 'left'); text('BOOST', 158, 222, 16, '#94a3b8', 'left');
    { const B = Ag.BOX, hot = U.box.u_hot[0] > 0; rect(B.x, B.y, B.w, B.h, B.r, hot ? '#ff4a43' : '#4a4d53'); rect(B.x + 3, B.y + 3, B.w - 6, B.h - 6, B.r - 2, hot ? '#2a0d10' : '#0d0f13'); }
    if (U.mode.u_half[0] > 0) rect(Ag.MODE.x - Ag.MODE.w / 2, Ag.MODE.y - U.mode.u_half[0], Ag.MODE.w, U.mode.u_half[0] * 2, 9, hex(U.mode.u_tone.map((x) => x * 0.22)));
    if (m.page !== 'gear' && m.page !== 'speed') rect(M.x, M.y, M.w, M.h, M.r, m.page === 'media' && U.mid.u_ca[3] ? hex(U.mid.u_ca.slice(0, 3).map((x) => x * 0.25)) : '#0b1018');
    if (m.page === 'map') text('Live phone map', M.cx, M.y + M.h / 2, 26, '#7dd3fc', 'center');
    if (m.page === 'tpms') { rect(M.cx - 46, 313, 92, 196, 30, '#1e293b'); [[-54, 349], [40, 349], [-54, 439], [40, 439]].forEach((w, i) => rect(M.cx + w[0], w[1], 14, 34, 4, ['#38bdf8', '#f59e0b', '#ff4a43', '#475569'][U.mid.u_warn[i]])); }
    if (m.page === 'power') [Ag.FLOW.engine, Ag.FLOW.wheels, Ag.FLOW.battery].forEach((b) => rect(b[0] - b[1] / 2, Ag.FLOW.y - b[2] / 2, b[1], b[2], 12, '#172033'));
    if (m.page === 'media') { rect(Ag.COVER.x, Ag.COVER.y, Ag.COVER.size, Ag.COVER.size, 14, hex(U.mid.u_accent)); if (U.mid.u_song[0] >= 0) { rect(M.cx - 210, 526, 420, 7, 3, '#3a3f49'); rect(M.cx - 210, 526, 420 * U.mid.u_song[0], 7, 3, hex(U.mid.u_accent)); } }
    if (m.page !== 'gear') { rect(Ag.GEAR.x, Ag.GEAR.y, Ag.GEAR.w, Ag.GEAR.h, 10, col.accent); rect(Ag.GEAR.x + 3, Ag.GEAR.y + 3, Ag.GEAR.w - 6, Ag.GEAR.h - 6, 8, '#080b10'); }
    m.rows.forEach((id, i) => text(As.LABEL[id], Ag.ROWS.x0, Ag.ROWS.y + i * Ag.ROWS.step, 18, '#94a3b8', 'left'));
    Ap.TEXTS.forEach((s) => { const x = m.view.texts[s.name]; if (x && x.text) { const f = Ap.FACES[s.face], px = x.size * f.size / f.line; text(x.text, x.x, x.y + f.ascent * px / f.size, px, hex(x.color), 'left'); } });
}

/** Vista: the sky or the page behind, both wings, the arch, the bars, the pills, every text. */
function drawVista(cv, x0, y0, k, m) {
    const P = (x, y) => [x0 + x * k, y0 + y * k], U = m.view.uniforms, W = Vg.WING, page = m.page, petrol = U.arc.u_zero[0] < 0.01, z = U.arc.u_zero[0];
    const text = (s, x, y, size, c, align) => { const p = P(x, y); cv.text(s, p[0], p[1], Math.max(5, size * k), c, { align, font: 'bold', literal: true }); };
    const rect = (x, y, w, h, r, c) => { const p = P(x, y); cv.roundRect(p[0], p[1], Math.max(1, w * k), Math.max(1, h * k), r * k, c); };
    cv.roundRect(x0 - 6, y0 - 6, C.PANEL.w * k + 12, C.PANEL.h * k + 12, 14, '#0a0b0e');
    cv.roundRect(x0, y0, C.PANEL.w * k, C.PANEL.h * k, 10, '#000000');
    const sky = page === 'clean' || page === 'trip' ? [[0, '#0d1526'], [0.45, '#2c3250'], [0.8, page === 'clean' ? '#8a6a62' : '#3d3a48'], [1, '#1a2030']] : [[0, '#04070c'], [0.6, '#10172a'], [1, '#010204']];
    cv.gradientRect(x0, y0 + 2, C.PANEL.w * k, 470 * k, sky); cv.gradientRect(x0, y0 + 470 * k, C.PANEL.w * k, 145 * k, [[0, page === 'clean' ? '#141a28' : '#05080d'], [1, '#000000']]);
    const tone = U.left.u_light, soft = hex(tone.map((v) => v * 0.65)), row = m.get.right;
    [(x) => x, (x) => Vg.W - x].forEach((X) => { const q = [[4, W.top], [540, W.top], [555, 402], [492, 582], [474, W.bot], [4, W.bot]].map((p) => P(X(p[0]), p[1])); shape(cv, q, '#141a24'); cv.polyline(q, Math.max(1, 3 * k), soft); });
    // the left wing
    text('MPH', 272, 459, 27, '#8b96a6', 'center');
    if (U.sign.u_kind[0] > 0) rect(Vg.SIGN.x, Vg.SIGN.y, Vg.SIGN.w, Vg.SIGN.h, 9, '#e6e9f0');
    const bars = U.left.u_bars; if (bars[3]) (bars[2] ? [[Vg.BAR.x[0], Vg.BAR.wide, bars[0], U.left.u_ink0]] : [[Vg.BAR.x[0], Vg.BAR.w, bars[0], U.left.u_ink0], [Vg.BAR.x[1], Vg.BAR.w, bars[1], U.left.u_ink1]]).forEach((b) => { rect(b[0], Vg.BAR.y, b[1], Vg.BAR.h, 5, '#3a414d'); if (b[2] > 0) rect(b[0], Vg.BAR.y, b[1] * b[2], Vg.BAR.h, 5, hex(b[3])); });
    // the arch
    const arch = (a, b, c, w) => { const o = [], n = Math.max(2, Math.ceil((b - a) * 24)); for (let i = 0; i <= n; i++) { const q = Vg.arcPoint(a + (b - a) * i / n); o.push(P(q[0], q[1])); } cv.polyline(o, Math.max(2, (w || 18) * k), c); }, Z = Rl.of(m.get), red = Vg.arcRev(Z.red, petrol), warm = Vg.arcRev(Z.warn, petrol);
    arch(0, red, '#4c5664'); arch(red, 1, '#7a2329');
    if (U.arc.u_ev[1] > U.arc.u_ev[0]) arch(U.arc.u_ev[0], U.arc.u_ev[1], U.arc.u_ev[2] > 0 ? '#7dd3fc' : '#5eead4');
    if (U.arc.u_rev[1] > 0) { const v = U.arc.u_rev[0]; [[z, warm, hex(U.arc.u_r1)], [warm, red, '#f59e0b'], [red, 1, '#ef4444']].forEach((s) => { if (v > s[0]) arch(s[0], Math.min(v, s[1]), s[2]); }); const a = Vg.arcPoint(v, 14), b = Vg.arcPoint(v, -14), p = P(a[0], a[1]), q = P(b[0], b[1]); cv.line(p[0], p[1], q[0], q[1], Math.max(1.5, 4 * k), '#ffffff'); }
    for (let i = 0; i <= 7; i++) { const q = Vg.arcPoint(Vg.arcRev(i * 1000, petrol), 21); text(String(i), q[0], q[1], 17, i > 5 ? '#e2766f' : '#a3aebc', 'center'); }
    // what stands in the sheets
    const say = (l) => l.forEach((w) => text(w[0], w[1], w[2], w[3] || 16, '#9fb0c5', w[4] || 'left'));
    if (m.get('vistaLeft') === 'trip') say([['TRIP', 80, 517], ['TIME', 216, 517], ['AVG', 340, 517]]); if (m.get('vistaLeft') === 'tires') say([['FL', 80, 517], ['FR', 182, 517], ['RL', 284, 517], ['RR', 386, 517]]);
    if (row === 'temps') say([['OIL', 1482, 525, 21], ['COOL', 1690, 525, 21], ['TIRES', 1482, 573, 21], ['psi', 1798, 573, 21]]); if (row === 'trip') say([['TRIP', 1466, 521], ['TIME', 1606, 521], ['AVG', 1848, 521, 16, 'right']]); if (row === 'boost') say([['BOOST', 1466, 521], ['OIL', 1616, 521], ['OUTSIDE', 1848, 521, 16, 'right']]);
    // the center
    for (let i = 0; i < Vg.DOTS.n; i++) { const c = P(Vg.DOTS.x + i * Vg.DOTS.step, Vg.DOTS.y); cv.circle(c[0], c[1], Math.max(1.5, 7 * k), i === U.top.u_dot[0] ? '#ffffff' : '#4b5361'); }
    if (U.top.u_turn[0]) rect(Vg.TURN.x, Vg.TURN.y, Vg.TURN.w, Vg.TURN.h, Vg.TURN.r, '#2b3340');
    if (page === 'map') text('Live phone map', 960, 300, 30, '#7dd3fc', 'center');
    const up = U.mid.u_page[1];
    if (U.mid.u_page[0] === 1) { const V = up ? Vg.COVER.high : Vg.COVER.low, x = V.x + V.size + 38, w = Vg.COVER.right - x, y = V.y + V.size / 2 + 52; rect(V.x, V.y, V.size, V.size, 20, hex(U.mid.u_accent.map((v) => v * 0.6))); if (U.mid.u_song[0] >= 0) { rect(x, y, w, 8, 4, '#3a3f49'); rect(x, y, w * U.mid.u_song[0], 8, 4, hex(U.mid.u_accent)); } }
    if (U.mid.u_page[0] === 2) { const K = up ? Vg.CAR.high : Vg.CAR.low, c = K.k; rect(960 - 64 * c, K.y - 160 * c, 128 * c, 322 * c, 44 * c, '#4a5462'); rect(960 - 44 * c, K.y - 58 * c, 88 * c, 160 * c, 20 * c, '#0a1018'); [[-87, -118], [70, -118], [-87, 62], [70, 62]].forEach((w, i) => rect(960 + w[0] * c, K.y + w[1] * c, 17 * c, 60 * c, 6 * c, ['#8b98aa', '#fbb024', '#ff5a50', '#5d6878'][U.mid.u_warn[i]])); }
    const L = U.pills.u_left, R = U.pills.u_right; if (L[1]) { rect(L[0], Vg.PILL.y, L[1], Vg.PILL.h, 15, '#29313d'); rect(L[0] + 10, Vg.PILL.y + 10, 42, 42, 7, hex(U.pills.u_accent.map((v) => v * 0.6))); if (U.pills.u_song[0] >= 0) { rect(L[2], 578, U.pills.u_song[1], 3, 1, '#58606d'); rect(L[2], 577, U.pills.u_song[1] * U.pills.u_song[0], 5, 2, hex(U.pills.u_accent)); } }
    if (R[1]) rect(R[0], Vg.PILL.y, R[1], Vg.PILL.h, 15, '#29313d');
    Vs.TEXTS.forEach((s) => { const x = m.view.texts[s.name]; if (x && x.text) { const f = Vs.FACES[s.face], px = x.size * f.size / f.line; text(x.text, x.x, x.y + f.ascent * px / f.size, px, hex(x.color), 'left'); } });
}

/** Brackets: both brackets with their teeth and numerals, the gauges, the dial or the box, the center, the boxes at the foot, every text. */
function drawBrackets(cv, x0, y0, k, m) {
    const RED = Rl.of(m.get).red;
    const P = (x, y) => [x0 + x * k, y0 + y * k], U = m.view.uniforms, cfg = Bt.configOf(m.get), light = hex(U.left.u_light), deep = hex(U.left.u_deep), page = m.page, boom = cfg.shape === 'boom', soft = cfg.shape !== 'arc', carbon = cfg.shape === 'carbon', curve = cfg.shape === 'curve', forged = cfg.shape === 'forged', track = page === 'track', bare = curve || carbon || forged || cfg.shape === 'plain', pl = Bg.PLACES[cfg.shape];
    const text = (s, x, y, size, c, align) => { const p = P(x, y); cv.text(s, p[0], p[1], Math.max(5, size * k), c, { align, font: 'bold', literal: true }); };
    const rect = (x, y, w, h, r, c) => { const p = P(x, y); cv.roundRect(p[0], p[1], Math.max(1, w * k), Math.max(1, h * k), r * k, c); };
    cv.roundRect(x0 - 6, y0 - 6, C.PANEL.w * k + 12, C.PANEL.h * k + 12, 14, '#0a0b0e');
    cv.roundRect(x0, y0, C.PANEL.w * k, C.PANEL.h * k, 10, '#000000');
    const tone = (l, c) => (l > 1.5 ? Bt.RED : l > 0.5 ? Bt.AMBER : l < -0.5 ? '#34e39a' : c), glow = U.speedo.u_hot[0] > 0;
    const line = (pts, w, c, X) => cv.polyline(pts.map((q) => P(X(q[0]), q[1])), Math.max(1, w * k), c);
    if (forged) [(x) => x, (x) => Bg.W - x].forEach((X) => shape(cv, [[600, 46], [350, 72], [284, 90], [128, 230], [84, 296], [90, 366], [180, 520], [250, 575], [520, 575], [470, 290]].map((q) => P(X(q[0]), q[1])), '#111820'));
    [[U.speedo, Bg.SPEED, (x) => x], [U.revs, Bg.REV, (x) => Bg.W - x]].forEach((b, right) => {
        const v = b[0].u_val[0], S = b[1], X = b[2], at = (u, o) => { const q = Bg.point(u, o, boom); return P(X(q[0]), q[1]); };
        if (forged) {
            const revs = right || U.speedo.u_track[0] > 0, F0 = Bg.FORGED, y = (u) => F0.foot - u * (F0.foot - F0.top), edge = (n, a, z, dx) => { const p = [], N = Math.max(2, Math.ceil((z - a) * 16)); for (let i = 0; i <= N; i++) { const h = y(a + (z - a) * i / N); p.push([Bg.forgedX(F0[n], h) + (dx || 0), h]); } return p; };
            const lo = 0.0, body = edge('outer', lo, 1), inn = edge('inner', lo, 1), T = revs ? Bg.REV : S, marks = T.max / T.step, red = revs ? RED / T.max : 2;
            for (let i = 0; i + 1 < body.length; i++) cv.quad([body[i], inn[i], inn[i + 1], body[i + 1]].map((q) => P(X(q[0]), q[1])), '#1c2027');
            line(body, 2, '#8b95a3', X); line(inn, 2, '#c9d1dc', X); line(edge('spine', lo, 1), 5, '#aab3c0', X);
            [[0, 0.14, '#ff3b30'], [0.14, 0.3, '#ff7a2c'], [0.3, red < 1 ? red : 1, light], [red, 1, '#ff3b30']].forEach((q) => { const z = Math.min(v, q[1]); if (v > q[0] && z > q[0]) line(edge('spine', q[0], z, 11), 7, !glow && q[1] <= 0.3 ? light : revs && glow && q[2] === light ? '#ff7a2c' : q[2], X); });
            if (revs) { line(edge('spine', (RED - Rl.WARN) / T.max, red, 11), 7, '#c89a18', X); line(edge('spine', red, 1, 11), 7, '#c8352c', X); }
            for (let i = 0; i <= marks; i++) { const h = y(i / marks), x = Bg.forgedX(F0.spine, h); line([[x, h], [x + (i % 2 ? 22 : 32), h]], 3, v >= i / marks ? '#ffffff' : '#aab3c0', X); }
            return;
        }
        const band = (a, z, w, c, o) => { const p = [], n = Math.max(2, Math.ceil((z - a) * 20)); for (let i = 0; i <= n; i++) p.push(at(a + (z - a) * i / n, o || 0)); cv.polyline(p, Math.max(1, w * k), c); };
        const lw = boom ? 20 : 24; band(0, 1, boom ? 34 : 45, '#8b98ab'); band(0, 1, boom ? 26 : 36, '#05080d'); if (right) band(RED / S.max, 1, lw, '#5c0c10'); if (right) band((RED - Rl.WARN) / S.max, RED / S.max, 5, '#ffc21a', 9);
        const red = right ? RED / S.max : 1, parts = (glow ? [[0, 0.1, '#ff3b30'], [0.1, 0.26, '#ff7a2c'], [0.26, 0.7, light]] : [[0, 0.7, light]]).concat([[0.7, red, deep], [red, 1, '#ff3b30']]);
        parts.forEach((s) => { if (v > s[0]) band(s[0], Math.min(v, s[1]), carbon ? 7 : lw, right && carbon && glow && s[0] < red ? '#ff7a2c' : s[2], carbon ? -14 : 0); });
        for (let i = 1; carbon && i < S.teeth; i++) { const u = i / S.teeth, a = at(u, -7), y = at(u - 0.008, 14), z = at(u + 0.008, 14), c = v >= u ? '#f1f5f9' : '#77839a'; cv.line(y[0], y[1], a[0], a[1], Math.max(1, 2.6 * k), c); cv.line(z[0], z[1], a[0], a[1], Math.max(1, 2.6 * k), c); }
        for (let i = 0; !soft && i < S.teeth; i++) { const u = (i + 0.5) / S.teeth, hot = right && i / S.teeth >= red - 0.001, on = v >= u; shape(cv, [at((i + 0.12) / S.teeth, -21), at((i + 0.88) / S.teeth, -39), at((i + 0.88) / S.teeth, -21)], hot ? (on ? '#ff3b30' : '#6a1115') : on ? light : '#3a4452'); }
        for (let i = 1; curve && i < S.teeth; i++) { const u = i / S.teeth, on = v >= u, hot = right && u >= red - 0.001; cv.polyline([at(u - 0.016, -27), at(u, -41), at(u + 0.016, -27)], Math.max(1, 3 * k), hot ? (on ? '#ff3b30' : '#8a1a20') : on ? light : '#8b97a8'); }
        for (let n = 0; !bare && n <= S.max; n += S.step) { const q = Bg.point(n / S.max, right || boom ? 50 : n >= 100 ? 58 : 53, boom); text(String(right ? n / 1000 : n), X(q[0]), Math.min(604, q[1] + 7), 21, right && n >= RED ? '#ff3b30' : '#dbe4f0', 'center'); }
        if (v >= 0 && !soft) { const a = at(v, 23), z = at(v, -22); cv.line(a[0], a[1], z[0], z[1], Math.max(1.5, 5 * k), '#ffffff'); }
    });
    if (!track) text('MPH', pl.mph[0], pl.mph[1], 20, '#97a3b5', 'center'); if (!track) text('GEAR', pl.gear, pl.gearY[2], 16, '#97a3b5', 'center'); if (U.sign.u_kind[0] > 0) rect(Bg.SIGN.x + U.sign.u_off[0], Bg.SIGN.y + U.sign.u_off[1], Bg.SIGN.w, Bg.SIGN.h, 8, '#eef1f5');
    if (U.right.u_badge[3] > 0) rect(pl.badge - U.right.u_badge[3], Bg.BADGE.y + pl.low - 17, U.right.u_badge[3], 34, 17, '#1b2533');
    if (U.left.u_look[1] > 1.5) { [216, 272].forEach((y) => rect(pl.barX, y, pl.bar, 46, 10, '#141b26')); if (U.left.u_bars[1] >= 0) { rect(pl.barX, 334, pl.bar, 8, 4, '#242932'); rect(pl.barX, 334, pl.bar * U.left.u_bars[1], 8, 4, light); } }
    else [0, 1].forEach((i) => { const g = Bt.gauge(cfg.gauges[i], {}), y = Bg.BAR.y[i], a = U.left.u_bars[i * 2], b = U.left.u_bars[i * 2 + 1]; text(g.label, pl.barX, y - 13, 18, '#97a3b5', 'left'); g.scale.forEach((t, j) => text(t, pl.barX + pl.bar * j / 2, y + 30, 16, '#97a3b5', ['left', 'center', 'right'][j])); rect(pl.barX, y, pl.bar, 10, 5, '#242932'); if (b > a) rect(pl.barX + pl.bar * a, y, pl.bar * (b - a), 10, 5, tone(U.left.u_level[i], light)); });
    [[(x) => x, U.left.u_ring[0], U.left.u_level[2], 2], [(x) => Bg.W - x, U.right.u_ring[0], U.right.u_level[0], 3]].forEach((q) => {
        if (forged) {
            const pts = [[150, 540], [112, 538], [88, 520], [62, 480], [40, 440], [33, 418], [43, 394]], g = Bt.gauge(cfg.gauges[q[3]], {}), n = Math.max(0, q[1]) * 6, cut = pts.slice(0, Math.floor(n) + 1), f0 = n - Math.floor(n), a = pts[Math.floor(n)], z = pts[Math.min(6, Math.floor(n) + 1)];
            line(pts, 14, '#26323f', (x) => q[0](x + 6)); line(pts, 3, '#e4e9f0', q[0]); cut.push([a[0] + (z[0] - a[0]) * f0, a[1] + (z[1] - a[1]) * f0]); if (n > 0.05) line(cut, 7, tone(q[2], light), (x) => q[0](x + 8));
            Bg.BEZEL.words.forEach((w, i) => text(g.scale[i], q[0](w[0]), w[1], 20, '#dbe4f0', 'center')); text(g.label, q[0](pl.value), 456, 16, '#97a3b5', 'center'); return;
        }
        const ring = (z, w, c) => { const p = [], n = Math.max(2, Math.ceil(z * 14)); for (let i = 0; i <= n; i++) { const a = Bg.cornerPoint(z * i / n); p.push(P(q[0](a[0]), a[1])); } cv.polyline(p, Math.max(1, w * k), c); };
        ring(1, 26, '#8b98ab'); ring(1, 20, '#05080d'); if (q[1] > 0.004) ring(q[1], 14, tone(q[2], light));
        const g = Bt.gauge(cfg.gauges[q[3]], {}); [0, 1].forEach((i) => { const a = Bg.cornerPoint(i, -34); text(g.scale[i * 2], q[0](a[0]), a[1] + 6, 16, '#dbe4f0', 'center'); }); text(g.label, q[0](Bg.CORNER.value), 456, 16, '#97a3b5', 'center');
    });
    const D = { y: Bg.DIAL.y + pl.low, r: Bg.DIAL.r }, kind = U.right.u_kind[0], dc = P(pl.dial, D.y);
    if (kind === 6) [-104, 4].forEach((x) => [-54, 8].forEach((y) => rect(pl.dial + x, D.y + y, 100, 54, 10, '#141b26')));
    else if (kind === 5) rect(pl.dial - 15, D.y - 28, 30, 68, 11, '#34e39a');
    else if (kind > 2) { rect(pl.card[0], Bg.CARD.y, pl.card[1], Bg.CARD.h, 16, '#18202d'); if (kind > 3) rect(pl.card[0] + 16, Bg.CARD.y + 16, 92, 92, 9, deep); }
    else { cv.circle(dc[0], dc[1], D.r * k, '#4a5260'); cv.circle(dc[0], dc[1], Math.max(1, D.r * k - 1), '#07090c'); if (kind === 1 && U.right.u_mark[2]) { const q = P(pl.dial + U.right.u_mark[0], D.y + U.right.u_mark[1]); cv.circle(q[0], q[1], Math.max(2, 10 * k), '#ff3b30'); } }
    for (let i = 0; i < Bg.DOTS.n; i++) { const c = P(Bg.DOTS.x + i * Bg.DOTS.step, Bg.DOTS.y); cv.circle(c[0], c[1], Math.max(1.2, 5 * k), i === U.dots.u_dot[0] ? '#ffffff' : '#474747'); }
    if (page === 'map') text('Live phone map', 960, 300, 30, '#7dd3fc', 'center');
    if (track && U.mid.u_rev[0] > -1.5) {
        const v = U.mid.u_rev[0]; [(x) => x, (x) => Bg.W - x].forEach((X) => { for (let i = 0; i <= 35; i++) { const u = i / 35, on = v >= u - 0.0001, hot = u >= RED / Bg.REV.max - 0.0001; line([Bg.trackPoint(u, -8), Bg.trackPoint(u, i % 5 ? 8 : 14)], 4, hot ? (on ? '#ff3b30' : '#7a1a20') : on ? light : '#7d889a', X); } });
    }
    if (track) {
        line([[840, Bg.TRACK.line], [1080, Bg.TRACK.line]], 2, '#aab3c0', (x) => x);
    }
    if (page === 'vehicle' || page === 'tpms') {
        rect(886, 128, 148, 374, 52, '#5a6677'); rect(908, 250, 104, 186, 22, '#0a1018'); rect(916, 296, 88, 96, 14, '#5a6677');
        U.mid.u_doors.forEach((o, i) => { if (!o) return; const x = i % 2 ? 1 : -1, y = i > 1 ? 344 : 264, p = P(960 + x * 72, y), q = P(960 + x * (i > 1 ? 122 : 127), y + (i > 1 ? 24 : 34)); cv.line(p[0], p[1], q[0], q[1], Math.max(2, 9 * k), '#ff3b30'); });
        U.mid.u_lids.forEach((o, i) => { if (o) rect(894, i ? 442 : 136, 132, i ? 52 : 92, 24, '#c8352c'); });
        if (page === 'tpms') [[960 - pl.tireX, 215], [960 + pl.tireX, 215], [960 - pl.tireX, 395], [960 + pl.tireX, 395]].forEach((q, i) => rect(q[0] - 85, q[1] - 62, 170, 106, 16, U.mid.u_warn[i] === 2 ? '#4a1518' : U.mid.u_warn[i] === 1 ? '#43320f' : '#18202d'));
        else [207, 387].forEach((y) => [[786, 874], [1046, 1134]].forEach((q) => { const a = P(q[0], y), b = P(q[1], y); cv.line(a[0], a[1], b[0], b[1], Math.max(1, 2 * k), light); }));
    }
    if (page === 'media' && U.mid.u_song[2]) { const V = Bg.COVER, W = Bg.WAVE; rect(V.x, V.y, V.size, V.size, 14, hex(U.mid.u_accent.map((v) => v * 0.6))); if (U.mid.u_song[0] >= 0) { rect(W.x, W.y - 4, W.n * W.step, 8, 4, '#4a5361'); rect(W.x, W.y - 4, W.n * W.step * U.mid.u_song[0], 8, 4, hex(U.mid.u_accent)); } }
    [Bg.PILL.left].concat(U.pills.u_song[0] ? [Bg.PILL.mid] : [], [[Bg.W - Bg.PILL.left[0] - Bg.PILL.left[1], Bg.PILL.left[1]]]).forEach((q) => rect(q[0], Bg.PILL.y, q[1], Bg.PILL.h, 12, '#18202d'));
    Br.TEXTS.forEach((s) => { const x = m.view.texts[s.name]; if (x && x.text) { const f = Br.FACES[s.face], px = x.size * f.size / f.line; text(x.text, x.x, x.y + f.ascent * px / f.size, px, hex(x.color), 'left'); } });
}

/** Boomerang: both brackets with their fill and needle, the widgets, the corners, every text. */
function drawBoomerang(cv, x0, y0, k, m) {
    const P = (x, y) => [x0 + x * k, y0 + y * k], U = m.view.uniforms, cfg = Ms.shownOf(m.get), F0 = Mg.FORGED, white = '#f4f7fb', dim = '#97a3b5';
    const text = (s, x, y, size, c, align) => { const p = P(x, y); cv.text(s, p[0], p[1], Math.max(5, size * k), c, { align, font: 'bold', literal: true }); };
    const rect = (x, y, w, h, r, c) => { const p = P(x, y); cv.roundRect(p[0], p[1], Math.max(1, w * k), Math.max(1, h * k), r * k, c); };
    const line = (pts, w, c, X) => cv.polyline(pts.map((q) => P(X ? X(q[0]) : q[0], q[1])), Math.max(1, w * k), c), needle = Ms.NEEDLES[cfg.needle][1], fill = Ms.FILLS[cfg.fill][1], sides = [(x) => x, (x) => Mg.W - x];
    cv.roundRect(x0 - 6, y0 - 6, C.PANEL.w * k + 12, C.PANEL.h * k + 12, 14, '#0a0b0e'); cv.roundRect(x0, y0, C.PANEL.w * k, C.PANEL.h * k, 10, '#000000');
    sides.forEach((X, i) => {
        const u = i ? U.brkR : U.brkL, v = u.u_val[0], revs = u.u_revs[0] > 0, y = (t) => F0.foot - t * Mg.LEN, edge = (n, a, z, dx) => { const p = [], N = Math.max(2, Math.ceil((z - a) * 16)); for (let j = 0; j <= N; j++) { const h = y(a + (z - a) * j / N); p.push([Mg.forgedX(F0[n], h) + (dx || 0), h]); } return p; };
        const band = (a, z, c) => { const o = edge('spine', a, z, 12), q = edge('inner', a, z); for (let j = 0; j + 1 < Math.min(o.length, q.length); j++) cv.quad([o[j], q[j], q[j + 1], o[j + 1]].map((e) => P(X(e[0]), e[1])), c); };
        line([[560, 47], [350, 72], [284, 95], [128, 230], [84, 296], [90, 366], [180, 520], [250, 575], [470, 575]], 2, '#4a515c', X); band(0, 1, '#14171c'); if (v > 0) { band(0, v, fill); const h = y(v); line([[Mg.forgedX(F0.spine, h) + 8, h], [Mg.forgedX(F0.inner, h), h]], 7, needle, X); }
        line(edge('outer', 0, 1), 2, '#8b95a3', X); line(edge('inner', 0, 1), 2, '#c9d1dc', X); line(edge('spine', 0, 1), 5, '#c9d1dc', X); if (cfg.foot) line(edge('spine', 0, 0.09, 10), 7, '#ff3b30', X);
        if (revs) { const S = Mg.REV, RED = Rl.of(m.get).red; line(edge('spine', (RED - Rl.WARN) / S.max, RED / S.max, 10), 7, '#ffc21a', X); line(edge('spine', RED / S.max, 1, 10), 7, '#d8322a', X); }
        for (let j = 0; j <= Mg.STEPS; j++) { const h = y(j / Mg.STEPS), x = Mg.forgedX(F0.spine, h); line([[x, h], [x + (j % 2 ? 22 : 32), h]], 3, '#ffffff', X); }
        Mg.NUMBERS.forEach((q, j) => text(String(revs ? j * 2 : j * 40), X(q[0]), q[1], 28, white, 'center'));
        // the corner
        const g = Bt.gauge(cfg.corners[i], {}), w = i ? U.cornR : U.cornL, v2 = w.u_val[0], run = (a, z, e) => { const p = [], N = Math.max(2, Math.ceil((z - a) * 14)); for (let j = 0; j <= N; j++) p.push(Mg.edgePoint(a + (z - a) * j / N, e)); return p; }, bar = (u, e, c, t) => { const p = Mg.edgePoint(u, e), h = Mg.rise(u); line([p, [p[0] + 34, p[1] - 34 * h]], t, c, X); };
        if (v2 > 0.02) line(run(0, v2, 27), 13, w.u_level[0] > 1.5 ? Bt.RED : w.u_level[0] > 0.5 ? Bt.AMBER : fill, X);
        line(run(0, 1, 0), 2, '#cfc9c4', X); line(run(0, 1, 5.7), 4, '#ffffff', X); const Z = Bt.zoneOf(cfg.corners[i]), end = Z[0] < 0 ? '#3f9bf0' : Z[0] > 0 ? '#f0202c' : '#a5a2a6';
        if (Z[0]) line(run(0, Math.abs(Z[0]), 5.7), 4, end, X); if (Z[1] <= 1) line(run(Z[1], 1, 5.7), 4, '#f0202c', X); bar(0, 10, end, 9); bar(0.5, 6, '#c9c6c3', 5); bar(1, 8, Z[1] <= 1 ? '#f0202c' : '#a5a2a6', 8); if (v2 >= 0) bar(v2, 18.5, needle, 9);
        Mg.NUMS[g.scale[1].length > 2 && g.scale[1] !== '1/2' ? 'long' : 'short'].forEach((q, j) => text(g.scale[j], X(q[0]), q[1], 27, white, 'center')); text(g.label, X(190), 580, 15, dim, 'center');
        // the widget
        const q = i ? U.wingR : U.wingL, kind = q.u_kind[0], c = Mg.WING.c[i], l = c - Mg.BAR.w / 2;
        if (kind === 1) (i ? cfg.r : cfg.l).forEach((id, j) => { const s = Bt.gauge(id, {}), h = Mg.BAR.y[j], p = q.u_bars.slice(j * 2, j * 2 + 2); text(s.label, l, h - 14, 17, dim, 'left'); text(s.unit.trim(), l + Mg.BAR.w, h - 14, 18, white, 'right'); rect(l, h - 1, Mg.BAR.w, 3, 1, '#85827f'); if (p[1] > p[0]) rect(l + Mg.BAR.w * p[0], h - 2, Mg.BAR.w * (p[1] - p[0]), 5, 1, '#ffffff'); if (q.u_at[j] >= 0) rect(l + Mg.BAR.w * q.u_at[j] - 2, h - 8, 4, 16, 1, needle); s.scale.forEach((t, e) => text(t, l + Mg.BAR.w * e / 2, h + 26, 16, white, 'center')); });
        if (kind === 2) { text('psi · °F', c, 214, 18, white, 'center'); rect(c - 9, Mg.CROSS.y - 23, 18, 46, 7, '#a7a29c'); q.u_mark.forEach((v2, j) => rect(c + (j % 2 ? 9 : -13), Mg.CROSS.y + (j > 1 ? 6 : -16), 4, 10, 1, ['#43d13a', Bt.AMBER, Bt.RED, '#5b5957'][v2])); }
        if (kind === 3) { const D = Mg.DIAL, p = P(c, D.y); cv.circle(p[0], p[1], D.r * k, '#8f8c88'); cv.circle(p[0], p[1], Math.max(1, D.r * k - 1), '#050608'); if (q.u_mark[2]) { const e = P(c + q.u_mark[0], D.y + q.u_mark[1]); cv.circle(e[0], e[1], Math.max(1.5, 6 * k), needle); } }
        if (kind === 5) { rect(c - 50, Mg.THUMB.y, 100, 100, 9, '#2a323f'); if (q.u_song[1] >= 0) { rect(c - 100, Mg.LINE.y - 1, 200, 3, 1, '#4b5058'); rect(c - 100, Mg.LINE.y - 1, 200 * q.u_song[1], 3, 1, '#ffffff'); } }
        if (kind === 6) text('Live phone map', c, 330, 24, '#7dd3fc', 'center');
    });
    line([[845, Mg.MID.line], [1075, Mg.MID.line]], 2, '#aab3c0'); if (U.sign.u_kind[0]) rect(Mg.PLATE.x, Mg.PLATE.y, Mg.SIGN.w, Mg.SIGN.h, 8, '#eef1f5'); if (U.bg.u_tab[0]) rect(960 - Mg.TAB.w / 2, 0, Mg.TAB.w, Mg.TAB.h, 12, '#141821');
    Mr.TEXTS.forEach((s) => { const x = m.view.texts[s.name]; if (x && x.text) { const f = Mr.FACES[s.face], px = x.size * f.size / f.line; text(x.text, x.x, x.y + f.ascent * px / f.size, px, hex(x.color), 'left'); } });
}

/** Horizon: its two panels with their values, the foot line, and where the phone's map is. Its own code draws it on the cluster; this is a likeness. */
function drawHorizon(cv, x0, y0, k, m) {
    const P = (x, y) => [x0 + x * k, y0 + y * k], t = m.t, us = (key) => m.get(key) !== 'metric', tone = m.accent, KM = 1.609344, DASH = '-';
    const text = (s, x, y, size, c, align) => { const p = P(x, y); cv.text(s, p[0], p[1], Math.max(5, size * k), c, { align, font: 'bold', literal: true }); };
    const bar = (x, y, w, c) => { const p = P(x, y); cv.fillRect(p[0], p[1], Math.max(1, w * k), Math.max(1, 3 * k), c); };
    cv.roundRect(x0 - 6, y0 - 6, C.PANEL.w * k + 12, C.PANEL.h * k + 12, 14, '#0a0b0e');
    cv.roundRect(x0, y0, C.PANEL.w * k, C.PANEL.h * k, 10, '#000000');
    cv.gradientRect(x0 + 144 * k, y0 + 2, 1632 * k, 640 * k, [[0, '#101722'], [0.7, '#0c121b'], [1, '#000000']]);
    text(m.map ? 'Live phone map' : 'Phone map or song', 960, 300, 30, '#7dd3fc', 'center');
    [(x) => x, (x) => 1920 - x].forEach((X) => { shape(cv, [[40, 405], [548, 405], [470, 622], [40, 622]].map((q) => P(X(q[0]), q[1])), '#0a0e16'); const a = P(X(548), 405), b = P(X(470), 622); cv.line(a[0], a[1], b[0], b[1], Math.max(1.5, 11 * k), tone); });
    const far = (km) => (num(km) ? String(Math.round(us('merDistUnit') ? km / KM : km)) : DASH), D = us('merDistUnit') ? ' mi' : ' km', deg = (c) => (num(c) ? Math.round(us('merTempUnit') ? c * 1.8 + 32 : c) + (us('merTempUnit') ? ' °F' : ' °C') : DASH), on = (key) => m.get(key) !== false;
    text(num(t.speed) ? String(Math.round(us('merSpeedUnit') ? t.speed / KM : t.speed)) : DASH, 330, 522, 122, '#ffffff', 'right'); text(us('merSpeedUnit') ? 'mph' : 'km/h', 347, 522, 28, '#94a3b8', 'left');
    if (on('merRange')) { text(far(t.rangeKm) + D, 112, 590, 32, '#ffffff', 'left'); bar(112, 604, 166, '#8a93a2'); }
    if (on('merUse')) { const f = t.consumption; text(num(f) && f > 0 ? (us('merFuelUnit') ? (235.215 / f).toFixed(1) + ' mpg' : f.toFixed(1) + ' l') : DASH, 294, 590, 32, '#ffffff', 'left'); bar(294, 604, 154, '#59616e'); }
    for (let i = 1; i <= 7; i++) text(String(i), 1461 + (i - 1) * 57, 442, 26, i * 1000 >= Rl.of(m.get).red ? '#d9695f' : '#9aa3b1', 'center');
    for (let i = 0; i < 14; i++) { const p = P(1412 + i * 29, 458), v = num(t.rpm) ? t.rpm / 500 : 0; cv.fillRect(p[0], p[1], Math.max(1, 25 * k), 54 * k, i * 500 >= Rl.of(m.get).red ? '#c8281e' : i * 500 >= Rl.of(m.get).warn ? '#ffc21a' : i < v ? '#d7dbe2' : '#222832'); }
    if (on('merTemps')) { text(deg(t.oil), 1540, 590, 32, '#ffffff', 'left'); text(deg(t.coolant), 1722, 590, 32, '#ffffff', 'left'); text('OIL', 1484, 590, 20, '#94a3b8', 'left'); text('H2O', 1670, 590, 20, '#94a3b8', 'left'); }
    if (on('merOutside')) { text(deg(t.outside), 112, 692, 32, '#ffffff', 'left'); bar(112, 706, 166, '#59616e'); }
    const el = on('merElectric') && (num(t.soc) || num(t.evRangeKm));
    if (el) text(far(t.evRangeKm) + D + (num(t.soc) ? '  ' + Math.round(t.soc) + ' %' : ''), 294, 692, 32, '#ffffff', 'left'); else if (on('merMileage')) text(far(t.odoKm) + D, 294, 692, 32, '#ffffff', 'left');
    if (el || on('merMileage')) bar(294, 706, 226, '#59616e');
    if (t.clock) { text((m.get('clock24') === false ? t.clock.h % 12 || 12 : t.clock.h) + ':' + (t.clock.m < 10 ? '0' : '') + t.clock.m, 1662, 692, 32, '#ffffff', 'left'); bar(1662, 706, 166, '#59616e'); }
}

/** The Ring. */
function draw(cv, x0, y0, k, m) {
    if (m.glass) { drawGlass(cv, x0, y0, k, m); return; }
    if (m.horizon) { drawHorizon(cv, x0, y0, k, m); return; }
    if (m.vista) { drawVista(cv, x0, y0, k, m); return; }
    if (m.brackets) { drawBrackets(cv, x0, y0, k, m); return; }
    if (m.boomerang) { drawBoomerang(cv, x0, y0, k, m); return; }
    if (m.apex) { drawApex(cv, x0, y0, k, m); return; }
    const P = (x, y) => [x0 + x * k, y0 + y * k], W = C.PANEL.w, H = C.PANEL.h;
    cv.roundRect(x0 - 6, y0 - 6, W * k + 12, H * k + 12, 14, '#0a0b0e');
    cv.roundRect(x0, y0, W * k, H * k, 10, '#000000');
    const U = m.view.uniforms, dx = U.ring.u_dx[0];
    const arcPts = (r, a, b, cx) => { const o = [], n = Math.max(2, Math.ceil(Math.abs(b - a) / 4)); for (let i = 0; i <= n; i++) { const q = R.polar(r, a + (b - a) * i / n); o.push(P(q[0] - R.CX + cx, q[1])); } return o; };
    const text = (s, x, y, size, col, align) => { const p = P(x, y); cv.text(s, p[0], p[1], Math.max(8, size * k), col, { align, font: 'bold', literal: true }); };
    const house = (side) => {
        const at = (x, y) => P(side > 0 ? W - x : x, y);
        cv.quad([at(380, 86), at(740, 86), at(740, 634), at(380, 634)], '#0d1218');
        cv.quad([at(250, 250), at(380, 86), at(380, 634), at(250, 470)], '#0d1218');
    };
    const gauge = (side, lo, v, state) => {
        const a = side < 0 ? lo : 360 - lo, dir = side < 0 ? 1 : -1;
        if (v < -1.5) return;
        cv.polyline(arcPts(R.ARC.r, a, a + 21 * dir, R.CX), Math.max(2, 16 * k), '#1e252e');
        if (v > 0) cv.polyline(arcPts(R.ARC.r, a, a + 21 * v * dir, R.CX), Math.max(2, 14 * k), ['#dce7f2', '#f59e0b', '#ff2e2e'][state]);
    };
    const L = U.wingL.u_val, Q = U.wingR.u_val, look = Lk.configOf(m.get), metal = Lk.BEZELS[look.bezel], black = look.dial === 'black', ink = black ? '#f1f5fa' : '#171c24', tinted = (h) => hex([1, 3, 5].map((i, n) => Math.min(1, parseInt(h.substr(i, 2), 16) / 255 * metal[n])));
    house(-1); gauge(-1, 276, L[0], L[2]); gauge(-1, 243, L[1], L[3]);
    if (m.page === 'off') { house(1); gauge(1, 276, Q[0], Q[2]); gauge(1, 243, Q[1], Q[3]); }
    if (m.page === 'map') {
        const M = R.MAP, a = P(M.x, M.y);
        cv.roundRect(a[0], a[1], M.w * k, M.h * k, M.r * k, '#101823');
        text('Live phone map', M.x + M.w / 2, M.y + M.h / 2, 26, '#7dd3fc', 'center');
    }
    // the ring
    const c = P(R.CX + dx, R.CY);
    [[R.OUTER, tinted('#7c858f')], [313, '#11151b'], [302, tinted('#8b949e')], [294, '#06080b'], [290, black ? '#10151c' : '#eef3f8']].forEach((r) => cv.circle(c[0], c[1], r[0] * k, r[1]));
    cv.polyline(arcPts(243, R.degOf(Rl.of(m.get).red), R.WEDGE.to, R.CX + dx), 94 * k, '#d91212'); cv.polyline(arcPts(283, R.degOf(Rl.of(m.get).warn), R.degOf(Rl.of(m.get).red), R.CX + dx), Math.max(1.5, 10 * k), '#ffc21a');
    cv.circle(c[0], c[1], 196 * k, '#020305');
    const ray = (deg, r0, r1, w, col) => { const a = R.polar(r0, deg), b = R.polar(r1, deg), p = P(a[0] + dx, a[1]), q = P(b[0] + dx, b[1]); cv.line(p[0], p[1], q[0], q[1], w, col); };
    for (let n = 0; n <= 8; n++) {
        const rpm = n * 1000, d = R.degOf(rpm), p = R.polar(232, d - (rpm === Rl.of(m.get).red ? 6 : 0));
        ray(d, 264, 288, Math.max(1, 5 * k), rpm >= Rl.of(m.get).red ? '#6e0808' : ink);
        text(String(n), p[0] + dx, p[1] + 13, 40, rpm > Rl.of(m.get).red ? '#ffffff' : ink, 'center');
    }
    if (Rl.of(m.get).cut) ray(R.degOf(R.CUT), 198, 288, Math.max(1, 4.5 * k), '#ffffff');
    if (num(m.rpm)) ray(R.degOf(m.rpm), 188, 288, Math.max(2, 9 * k), hex(Lk.NEEDLES[look.needle][1]));
    const l0 = P(858 + dx, 334); cv.fillRect(l0[0], l0[1], 204 * k, 1, '#ffffffa0');
    const bd = U.well.u_badge;
    if (bd[3] > 0) { const a = P(960 + dx - bd[3], 431); cv.roundRect(a[0], a[1], bd[3] * 2 * k, 27 * k, 2, hex(bd)); }
    const kph = m.t && num(m.t.speed) ? String(Math.round(m.t.speed / 1.609344)) : '--';
    text(kph, 960 + dx, 286, 94, '#f4f7fb', 'center');
    text(Rg.gearText(m.t || {}), 996 + dx, 416, 84, '#ffffff', 'center');
    Rg.TEXTS.forEach((spec) => {
        const s = m.view.texts[spec.name];
        if (!s || !s.text || s.color[3] < 0.3) return;
        text(s.text.replace(/[\u25b2\u25bc\u25a0]\s*/g, ''), s.x, spec.baseline, spec.cap / Sr.cap(1), hex(s.color), spec.align);
    });
}

module.exports = { draw };
