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
const Ag = require('./mt_apex_geom');
const Ap = require('./mt_apex');
const As = require('./mt_apex_state');
const Vg = require('./mt_vista_geom');
const Vs = require('./mt_vista');
const Bt = require('./mt_gauges');
const Mg = require('./mt_boomerang_geom');
const Mr = require('./mt_boomerang');
const Ms = require('./mt_boomerang_state');
const Wg = require('./mt_mwing_geom');
const Wi = require('./mt_mwing');
const Lg = require('./mt_slant_geom');
const Tn = require('./mt_turn');
const Li = require('./mt_slant');
const Gg = require('./mt_gallery_geom');
const Gi = require('./mt_gallery');
const Dg = require('./mt_id8drive_geom');
const Di = require('./mt_id8drive');
const Xg = require('./mt_msport_geom');
const Xi = require('./mt_msport');
const Xc = require('./mt_msport_cards');
const Ti = require('./mt_tint');
const Ce = require('./mt_center');
const Cp = require('./mt_compass');
const Fc = require('./mt_forecast');
/** A canvas that draws every warm colour in the chosen one; a warning keeps its own, and texts have theirs from the view. */
const KEEP = ['#ff3b30', '#fbb024', '#ffcf33', '#ffc233', '#ffb02e'], BLUES = { '#122537': 0.5, '#1b3852': 0.8, '#0a1e27': 0.4, '#12303d': 0.7 };
function inHue(cv, n) {
    const T = (c) => (KEEP.indexOf(c) >= 0 ? c : BLUES[c] ? Ti.shade(n, BLUES[c]) : Ti.hex(c, n));
    return { quad: (q, c) => cv.quad(q, T(c)), line: (a, b, c, d, w, col) => cv.line(a, b, c, d, w, T(col)), roundRect: (x, y, w, h, r, c) => cv.roundRect(x, y, w, h, r, T(c)), circle: (x, y, r, c) => cv.circle(x, y, r, T(c)), polyline: (q, w, c) => cv.polyline(q, w, T(c)), text: function () { return cv.text.apply(cv, arguments); } };
}
const Hd = require('./mt_hud');

const hex2 = (v) => { const n = Math.max(0, Math.min(255, Math.round(v * 255))); return (n < 16 ? '0' : '') + n.toString(16); };
const hex = (c) => '#' + hex2(c[0]) + hex2(c[1]) + hex2(c[2]);
const num = (v) => typeof v === 'number' && isFinite(v);
/**
 * A filled convex shape. The car's canvas (kit/record.js) draws four corners at a time; only the kit's software one has convex(), so that is never
 * used here: a call the car does not know once took Luma off the cluster.
 */
function shape(cv, p, col) { for (let i = 1; i + 1 < p.length; i += 2) cv.quad([p[0], p[i], p[i + 1], p[Math.min(i + 2, p.length - 1)]], col); }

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

/** The widgets' colours in iD8 Focus: bronze and silver for blue and red (mt_gallery_shaders.js). */
const WARM = { '#f0425a': '#d8874f', '#4d6ba3': '#5a514c', '#5a1020': '#4a382c', '#ff2a3c': '#dfa679', '#35c98a': '#aebccb', '#4d78b8': '#6d7480', '#ff1f2e': '#e6b48c', '#9ccdea': '#bfc3ca', '#16264f': '#17181d', '#a9e34b': '#dcbd9f' };
/** What stands between the wings in iD8 Focus and iD8 Drive: the song, the tires, a widget. */
/** mt_compass.js's drawing, plainly; R: the layer's place and size in the design. */
function compass(cv, P, m, text, line, R) {
    const Q = Cp, r = Q.ROAD, B = Q.BAND, A = Q.ARROW, h = m.view.uniforms.compass.u_head[0], c = Q.CX, z = R.w / Q.RECT.w, at = (x, y) => [R.x + (x - Q.RECT.x) * z, R.y + (y - Q.RECT.y) * z], poly = (q, col) => shape(cv, q.map((e) => { const o = at(e[0], e[1]); return P(o[0], o[1]); }), col), sq = (x, y, w, t, col) => poly([[x, y], [x + w, y], [x + w, y + t], [x, y + t]], col);
    poly([[c - r.far[0], r.far[1]], [c + r.far[0], r.far[1]], [c + r.near[0], r.near[1]], [c - r.near[0], r.near[1]]], '#0e1015'); [-1, 1].forEach((d) => line(at(c + d * r.far[0], r.far[1]), at(c + d * r.near[0], r.near[1]), 2, '#dfe5ee'));
    if (h < 0) sq(c - Q.DASH.half, Q.DASH.y - 1, Q.DASH.half * 2, 3, '#8b95a3'); sq(c - B.x0, B.y0, B.x0 * 2, B.y1 - B.y0, '#14606f');
    if (h >= 0) Q.POINTS.forEach((n, i) => { const off = ((i * 45 - h + 540) % 360 - 180) * Q.DEG, o = at(c + off, Q.LETTERS + Q.CELL.base); if (Math.abs(off) < 160) text(n, o[0], o[1], 38 * z, '#f4f6fa', 'center'); });
    [[-1, '#bab4bb'], [1, '#77727c']].forEach((q) => poly([[0, A.tip], [A.out, A.end[0]], [A.out, A.end[1]], [0, A.notch]].map((e) => [c + q[0] * e[0], e[1]]), q[1]));
}
/** mt_forecast.js's, plainly; n: 'DRIVE' or 'FOCUS'. What is written there is among the texts. */
function forecast(cv, P, m, text, line, n) {
    const at = Fc.at[n], poly = (q, c) => shape(cv, q.map((e) => { const o = at(e[0], e[1]); return P(o[0], o[1]); }), c), T = m.view.texts, A = Fc.GATE.a, B = Fc.GATE.b;
    poly([[690, 474], [1300, 314], [1300, 355], [690, 559]], '#55779f'); line(at(A[0], A[1]), at(B[0], B[1]), 3, '#ffffff'); if (m.view.uniforms.track.u_ramp[0] > 1) line(at(Fc.LINE.a[0], Fc.LINE.a[1]), at(Fc.LINE.b[0], Fc.LINE.b[1]), 4, '#dfe5ee'); [A, B].forEach((p) => line(at(p[0], p[1]), at(p[0], Fc.GATE.top), 1.5, '#c4e6ff'));
    poly([[700, 457], [736, 407], [806, 401], [856, 417], [902, 427], [904, 467], [816, 499], [704, 487]], '#dfe3e8'); poly([[740, 411], [804, 405], [848, 421], [836, 433], [726, 435]], '#27313c');
    [['e3', 'left'], ['n2', 'left'], ['n0', 'left'], ['n1', 'left']].forEach((e) => { const t = T[e[0]], s = Fc.SIGN[n]; if (!t || !t.text) return; const big = e[0] === 'e3' || e[0] === 'n2', y = big ? s.y + 32 : e[0] === 'n0' ? at(950, 510)[1] : at(1110, 454)[1]; text(t.text, t.x, y, e[0] === 'e3' ? 46 : 32, e[0] === 'n2' ? '#a2a6af' : '#f8fafc', 'left'); });
}
function focusMiddle(cv, P, k, m, text, line, box, rose) {
    const U = m.view.uniforms, M = Gg.MEDIA, c = M.cover;
    if (m.page === 'media') { const on = !U.song.u_dim[0]; box(c[0], c[1], c[2], c[2], 0, on ? '#40547a' : '#232d42'); const q = P(960, c[1] + c[2] / 2); cv.circle(q[0], q[1], 78 * k, '#121218'); cv.circle(q[0], q[1], Math.max(2, 22 * k), on ? '#da8e36' : '#4a4c52'); line([M.bar[0], M.bar[2]], [M.bar[1], M.bar[2]], 4, '#4a6080'); if (U.song.u_song[0] > 0) line([M.bar[0], M.bar[2]], [M.bar[0] + (M.bar[1] - M.bar[0]) * U.song.u_song[0], M.bar[2]], 4, '#ced4dc'); }
    else if (m.view.hide.indexOf('tpms') < 0) { const T = Gg.TPMS, b = T.box, w = T.wheel; box(b[0] - b[2], b[1] - b[3], 2 * b[2], 2 * b[3], b[4], '#c3c6cf'); box(b[0] - b[2] + 3, b[1] - b[3] + 3, 2 * b[2] - 6, 2 * b[3] - 6, b[4] - 3, '#06080d'); text('Tire pressure', b[0], T.title, 24, '#a2a6af', 'center'); [0, 1, 2, 3].forEach((n) => { const l = U.tpms.u_a[n], d = n % 2 ? 1 : -1; box(b[0] + d * w[0] - w[1], T.row[n >> 1] - w[2], 2 * w[1], 2 * w[2], 4, l > 2 ? '#6f747e' : l > 1 ? '#ff3b30' : l ? '#fbb024' : '#7fc98f'); text(Gi.unitsOf(m.get).dist ? 'psi' : 'bar', b[0] + d * T.num, T.unit[n >> 1], 21, '#a2a6af', d > 0 ? 'left' : 'right'); }); }
    else if (m.page === 'g') {
        const T = Ce.METER, at = P(T.cx, T.cy), R = []; ['a', 'b', 'c', 'd'].forEach((n) => U.meter['u_' + n].forEach((v) => R.push(v))); cv.circle(at[0], at[1], 92 * k, '#2a1a10'); cv.circle(at[0], at[1], 60 * k, '#5a3a24');
        [-1, 1].forEach((d) => { line([T.cx + d * 290, T.cy - 98], [T.cx + d * 182, T.cy - 98], 3, '#8b9098'); line([T.cx + d * 182, T.cy - 98], [T.cx + d * 158, T.cy - 118], 5, '#dfe3e9'); line([T.cx + d * 212, T.cy + 112], [T.cx + d * 146, T.cy + 112], 3, '#8b9098'); line([T.cx + d * 146, T.cy + 112], [T.cx + d * 128, T.cy + 128], 5, '#dfe3e9'); });
        if (U.meter.u_on[0]) { const e = R.map((r, i) => [T.cx + Math.cos(i * Math.PI / 8) * r, T.cy + Math.sin(i * Math.PI / 8) * r]); e.forEach((q, i) => line(q, e[(i + 1) % 16], 2, '#f6dcc2')); const q = P(T.cx + U.meter.u_dot[0], T.cy + U.meter.u_dot[1]); cv.circle(q[0], q[1], Math.max(2, 6 * k), '#ffffff'); }
    } else if (m.page === 'trip') {
        const T = Ce.TRIP, b = T.bar, c0 = T.car[0], y = T.car[1]; line([b[0], b[2]], [b[1], b[2]], 9, '#4a4d54'); if (U.trip.u_val[0] > 0) line([b[0], b[2]], [b[0] + (b[1] - b[0]) * U.trip.u_val[0], b[2]], 9, '#f6f8fb');
        box(c0 - 50, y - 116, 100, 50, 14, '#d2d4d9'); box(c0 - 42, y - 105, 84, 32, 6, '#26282c'); box(c0 - 85, y - 70, 170, 68, 16, '#b9bcc2'); box(c0 - 80, y - 57, 32, 14, 3, '#9c2026'); box(c0 + 48, y - 57, 32, 14, 3, '#9c2026'); box(c0 - 64, y - 12, 128, 12, 3, '#26282c');
    } else if (m.page === 'range') forecast(cv, P, m, text, line, rose === Cp.DRIVE ? 'DRIVE' : 'FOCUS'); else if (m.page === 'compass') compass(cv, P, m, text, line, rose); else if (m.page !== 'map' && m.page !== 'speed') mwingWidget(cv, (x, y) => P(x, y - Gg.UP), k, m, (s, x, y, z, col, al) => text(s, x, y - Gg.UP, z, col, al), (p, q, w, col) => line([p[0], p[1] - Gg.UP], [q[0], q[1] - Gg.UP], w, col), true, (col) => WARM[col] || col);
}
/** iD8 Drive: the two open wings up to their needles, the strips of glass, what is between them, every text. */
function drawId8Drive(cv, x0, y0, k, m) {
    const P = (x, y) => [x0 + x * k, y0 + y * k], U = m.view.uniforms, R = Dg.RIM, L = Dg.LINES, white = '#f6f8fc', us = Di.unitsOf(m.get).speed;
    const text = (s, x, y, size, col, align) => { const p = P(x, y); cv.text(s, p[0], p[1], Math.max(5, size * k), col, { align, font: 'bold', literal: true }); };
    const line = (a, b, w, col) => { const p = P(a[0], a[1]), q = P(b[0], b[1]); cv.line(p[0], p[1], q[0], q[1], Math.max(1, w * k), col); }, box = (x, y, w, h, r, col) => { const p = P(x, y); cv.roundRect(p[0], p[1], Math.max(1, w * k), Math.max(1, h * k), r * k, col); };
    cv.roundRect(x0 - 6, y0 - 6, C.PANEL.w * k + 12, C.PANEL.h * k + 12, 14, '#0a0b0e'); cv.roundRect(x0, y0, C.PANEL.w * k, C.PANEL.h * k, 10, '#010305'); [[150, 560], [1210, 560]].forEach((q) => { box(q[0], 530, q[1], 66, 0, '#0a1e27'); box(q[0] + 130, 548, 300, 48, 0, '#12303d'); });
    if (m.page === 'map') { shape(cv, [[640, 114], [1280, 114], [1376, 285], [1230, 566], [690, 566], [544, 285]].map((e) => P(e[0], e[1])), '#131c2e'); text('Live phone map', 960, 330, 30, '#7dd3fc', 'center'); }
    [(x) => x, Dg.mirror].forEach((X, i) => {
        const u = i ? U.right : U.left, E = u.u_part[0] === 2, zero = E ? Dg.CHARGE.zero : R.bot, known = u.u_val[1] > 0, v = known ? u.u_val[0] : zero, lo = Math.min(v, zero), hi = Math.max(v, zero), o = (y) => Dg.outer(y) + R.metal, n = (y) => Dg.inner(y) - Dg.GAP, at = (y, g) => P(X(g(y)), y);
        const band = (a, b, f, g, col) => { const c = Math.max(1, Math.ceil((b - a) / 45)); for (let j = 0; j < c; j++) { const y = a + (b - a) * j / c, z = a + (b - a) * (j + 1) / c; cv.quad([at(y, f), at(y, g), at(z, g), at(z, f)], typeof col === 'function' ? col((y + z) / 2) : col); } };
        band(R.top, lo, o, n, (y) => (lo - y < 110 ? '#3f5363' : '#22313d')); if (hi < R.bot) band(hi, R.bot, o, n, E ? '#132233' : '#22313d'); if (known && hi > lo) band(lo, hi, o, n, (y) => { const t = Math.abs(y - v) / (hi - lo); return E && v > zero ? (t < 0.4 ? '#8fc4f4' : '#2a6cae') : t < 0.2 ? '#fdfaf2' : t < 0.42 ? '#eed0a6' : t < 0.7 ? '#b8815f' : '#5c3330'; });
        band(R.top, R.bot, Dg.outer, o, (y) => (known && !(E && v > zero) && y > v && y < zero ? '#ffffff' : '#a9bdc2')); band(150, 285, (y) => Dg.inner(y) + 2, Dg.edge, '#1c1820'); band(330, 560, (y) => Dg.inner(y) + 14, Dg.edge, (y) => (y < 420 ? '#c6a486' : y < 490 ? '#7d5546' : '#33232a'));
        line([X(R.high[0]), 74], [X(R.line), 74], 4, '#92a4ab'); line([X(L.foot[0]), 610], [X(L.foot[1]), 610], 4, '#92a4ab'); line([X(L.foot[2]), 610], [X(L.foot[4]), 610], 4, '#e0b084'); line([X(120), 577], [X(341), 577], 3, '#6f818a'); line([X(341), 577], [X(385), 610], 9, '#7f929b'); line([X(385), 610], [X(478), 610], 3, '#7f929b');
        if (i && u.u_zone[1] > 0) { const e = (y) => X(Dg.inner(y) - 11); line([e(u.u_zone[0]), u.u_zone[0]], [e(u.u_zone[1]), u.u_zone[1]], 5, '#ffc233'); line([e(u.u_zone[1]), u.u_zone[1]], [e(76), 76], 5, '#ff3b30'); } if (E) line([X(o(zero)), zero], [X(n(zero)), zero], 4, '#5c6c7a');
        if (known) line([X(o(v)), v], [X(Dg.inner(v) + 6), v], 5, white); const S = i ? (E ? Dg.SCALE.power : Dg.SCALE.rpm) : us ? Dg.SCALE.mph : Dg.SCALE.kmh, last = S.marks.length - 1; S.marks.forEach((d, j) => { const a = Dg.figureAt(S.y[j], j === last); text(String(d), X(a[0]), a[1], 36, known && Math.abs(S.y[j] - v) < 30 ? '#ffffff' : '#77858f', i ? 'left' : 'right'); });
    });
    focusMiddle(cv, P, k, m, text, line, box, Cp.DRIVE); turnCard((q, col) => cv.quad(q.map((e) => P(e[0], e[1])), col), line, m, m.view.move.turn, Gg.TURN.y, true);
    if (U.sign.u_kind[0]) { const p = P(Wg.SIGN_RECT.x + 8, Wg.SIGN_RECT.y + 8); cv.roundRect(p[0], p[1], Wg.SIGN.w * k, Wg.SIGN.h * k, 3, '#f4f5f3'); }
    Di.TEXTS.forEach((s) => { const x = m.view.texts[s.name]; if (x && x.text) { const f = Di.FACES[s.face], px = x.size * f.size / f.line; text(x.text.replace(/¹/g, '1'), x.x, x.y + f.ascent * px / f.size, px, hex(x.color), 'left'); } });
}
/** What is inside the right arc: its lines and fills; its words come with the texts. */
function drawCard(m, U, text, line, box) {
    const v = U.card.u_val, white = '#f2f4f7', grey = '#6d7178', red = '#ef1a2c';
    if (m.page === 'media') { const c = Xc.SONG.cover, b = Xc.SONG.bar, t = U.song.u_song[0]; box(c[0], c[1], c[2], c[2], 0, U.song.u_song[1] ? '#5a6a8a' : '#1c1d21'); line([b[0], b[2]], [b[1], b[2]], 4, grey); if (t > 0) line([b[0], b[2]], [b[0] + (b[1] - b[0]) * t, b[2]], 9, red); }
    if (m.page === 'trip') { const T = Xc.TRIP; text('Total', T.line[0], T.total, 30, '#a5a9b0', 'left'); line([T.line[0], T.line[2]], [T.line[1], T.line[2]], 3, white); text('Trip computer', T.value - 62, T.head, 30, '#a5a9b0', 'left'); T.rows.forEach((y) => box(T.icon - 9, y - 20, 18, 18, 9, grey)); }
    if (m.page === 'engine') Xc.BARS.y.forEach((y, i) => { const a = Xc.BARS.x, w = a[1] - a[0]; line([a[0], y], [a[1], y], 4, grey); if (!i) line([a[0] + w * v[2], y], [a[1], y], 6, red); if (v[i] >= 0) line([a[0], y], [a[0] + 7 + (w - 7) * v[i], y], 7, white); box(Xc.BARS.icon - 11, y - 42, 22, 22, 11, grey); });
    if (m.page === 'sport') { const H = Xc.HOOK; [0, 1].forEach((i) => { const X = H.x + i * H.next, at = (t) => { const y = H.foot + (H.top - H.foot) * t; return [X - H.lean * Math.abs(y - H.mid) - H.wide / 2, y]; }, go = (a, b, c) => { const mid = (H.foot - H.mid) / (H.foot - H.top); if (b <= mid) line(at(a), at(b), H.wide * 0.8, c); else { line(at(a), at(mid), H.wide * 0.8, c); line(at(mid), at(b), H.wide * 0.8, c); } }; go(0, 1, '#4b4d52'); if (v[i] > 0.01) go(0, v[i], i === 0 && v[3] ? '#2f86f0' : red); text(i ? 'Boost' : 'ePower', X - 140, H.foot + 27, 24, '#a5a9b0', 'left'); }); }
    if (m.page === 'g') { const P = Xc.PULL; [P.r, P.in_].forEach((r) => { for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, b = a + Math.PI / 12; line([P.x + r * Math.cos(a), P.y + r * Math.sin(a)], [P.x + r * Math.cos(b), P.y + r * Math.sin(b)], 3, grey); } }); line([P.x - P.r, P.y], [P.x + P.r, P.y], 2, grey); line([P.x, P.y - P.r], [P.x, P.y + P.r], 2, grey); box(P.x + U.card.u_dot[0] - 8, P.y + U.card.u_dot[1] - 8, 16, 16, 8, '#ff5a2c'); }
    if (m.page === 'tires') { const T = Xc.TIRES; line([T.x - 92, T.y], [T.x - 26, T.y], 2, grey); line([T.x + 26, T.y], [T.x + 92, T.y], 2, grey); box(T.x - 11, T.y - 28, 22, 56, 7, '#8a8f98'); }
    if (m.page === 'setup') { const S = Xc.SETUP; S.y.forEach((y, i) => { box(S.icon - 12, y - 8, 24, 24, 12, grey); for (let j = 0; j < S.n[i]; j++) { const x = S.x - 6 + j * (S.seg + S.gap); line([x, y + S.bar], [x + S.seg, y + S.bar], 7, v[i] === j ? red : '#6a6b7c'); } }); }
}
/** iD7 M-Sport: the arcs and the small gauges outside with what is lit of them, the needles, what is between them, every text. */
function drawMsport(cv, x0, y0, k, m) {
    const P = (x, y) => [x0 + x * k, y0 + y * k], U = m.view.uniforms, us = Xi.unitsOf(m.get), SC = Xg.SCALES;
    const text = (s, x, y, size, col, align) => { const p = P(x, y); cv.text(s, p[0], p[1], Math.max(5, size * k), col, { align, font: 'bold', literal: true }); };
    const line = (a, b, w, col) => { const p = P(a[0], a[1]), q = P(b[0], b[1]); cv.line(p[0], p[1], q[0], q[1], Math.max(1, w * k), col); }, box = (x, y, w, h, r, col) => { const p = P(x, y); cv.roundRect(p[0], p[1], Math.max(1, w * k), Math.max(1, h * k), r * k, col); };
    cv.roundRect(x0 - 6, y0 - 6, C.PANEL.w * k + 12, C.PANEL.h * k + 12, 14, '#0a0b0e'); cv.roundRect(x0, y0, C.PANEL.w * k, C.PANEL.h * k, 10, '#000000');
    { const M = Xg.MAP, B = Xg.BLADE, A = Xg.ARC, ys = [150, 185, 230, 290, 350, 410, 470, 530, 570], in_ = ys.map((y) => B.at(y)), map = U.scene.u_map[0], out = (y, x) => { let q = x; while (q > 240) { const dx = q - A.c[0], dy = y - A.c[1]; if (dx < 0 && Math.sqrt(dx * dx + dy * dy) > A.rim((Math.atan2(dy, dx) + 2 * Math.PI) % (2 * Math.PI))) break; q -= 8; } return q; };
        for (let i = 0; i + 1 < ys.length; i++) { const a = ys[i], b = ys[i + 1]; if (map && i) cv.quad([P(in_[i], a), P(Xg.mirror(in_[i]), a), P(Xg.mirror(in_[i + 1]), b), P(in_[i + 1], b)], '#131c2e'); if (m.get('msportPure') !== true) [(x) => x, Xg.mirror].forEach((X) => cv.quad([P(X(out(a, in_[i])), a), P(X(in_[i]), a), P(X(in_[i + 1]), b), P(X(out(b, in_[i + 1])), b)], '#151619')); }
        if (map) { box(590, 570, 740, 50, 0, '#0c121d'); text('Live phone map', 960, 350, 30, '#7dd3fc', 'center'); } }
    const E = U.right.u_part[0] === 2; [[Xg.ARC, U.left, 0, us.speed ? SC.mph : SC.kmh], [Xg.ARC, U.right, 1, E ? SC.power : SC.rpm], [Xg.FLANK, U.fuel, 0, SC.fuel], [Xg.FLANK, U.oil, 1, us.temp ? SC.degF : SC.degC]].forEach((g) => {
        const Q = g[0], u = g[1], X = (q) => [g[2] ? Xg.mirror(q[0]) : q[0], q[1]], S = g[3], n = u.u_ang, big = Q === Xg.ARC, at = [], N = big ? 30 : 12; for (let i = 0; i <= N; i++) at.push(Q.pose(Q.last * i / N));
        const inner = (p, t) => X([p.p[0] + (p.q[0] - p.p[0]) * t, p.p[1] + (p.q[1] - p.p[1]) * t]);
        for (let i = 0; i < N; i++) { const a = at[i], b = at[i + 1], mid = (a.a + b.a) / 2, lit = n[1] && (n[3] ? mid > n[0] && mid < n[2] : mid < n[0] && mid > n[2]); if (lit) { cv.quad([inner(a, 0.1), inner(a, 0.62), inner(b, 0.62), inner(b, 0.1)].map((q) => P(q[0], q[1])), n[3] ? '#1c3a5c' : '#3a3c41'); line(inner(a, 0.12), inner(b, 0.12), 5, n[3] ? '#5aa9ff' : '#f2f4f7'); } const z = mid >= u.u_zone[2] ? '#ff3b30' : mid >= u.u_zone[1] ? '#ffc233' : mid < u.u_zone[0] ? hex(u.u_low) : ''; if (z) line(inner(a, 0.05), inner(b, 0.05), 7, z); line(X(a.p), X(b.p), 4, '#b9bdc4'); }
        S.at.forEach((c, i) => { const q = Q.figure(c), p = X([q[0] + (S.shift ? S.shift[i] : 0), q[1]]); text(S.says ? S.says[i] : String(S.marks[i]), p[0], p[1] + S.cap * 0.55, S.cap * 1.4, '#f6f8fc', 'center'); });
        if (n[1]) line(X([u.u_ndl[0], u.u_ndl[1]]), X([u.u_ndl[2], u.u_ndl[3]]), 7, '#e0202c');
    });
    const L = Xg.LINE, B = Xg.BAR; [(x) => x, Xg.mirror].forEach((X, i) => { line([X(L.x), L.y], [X(L.bend[0]), L.y], 4, '#b9bdc4'); line([X(L.bend[0]), L.y], [X(L.bend[1]), L.up], 5, '#b9bdc4'); line([X(L.bend[1]), L.up], [X(L.bend[2]), L.up], 3, '#6d7178'); if (!i || m.page === 'gear') { line([X(B.x[1]), B.y], [X(B.x[2]), B.y], 3, '#73777e'); line([X(B.x[0]), B.y], [X(B.x[1] - 4), B.y], 7, '#f2f4f7'); } });
    if (m.view.hide.indexOf('badge') < 0) text('M', 960, Xg.BADGE.y + 36, 40, '#6f9cf4', 'center');
    drawCard(m, U, text, line, box);
    turnCard((q, col) => cv.quad(q.map((e) => P(e[0], e[1])), col), line, m, m.view.move.turn, Xg.TURN.y, 'grey');
    if (U.sign.u_kind[0]) { const p = P(Xg.SIGN.x + 8, Xg.SIGN.y + 8); cv.roundRect(p[0], p[1], Wg.SIGN.w * k, Wg.SIGN.h * k, 3, '#f4f5f3'); }
    Xi.TEXTS.forEach((s) => { const x = m.view.texts[s.name]; if (x && x.text) { const f = Xi.FACES[s.face], px = x.size * f.size / f.line; text(x.text.replace(/¹/g, '1'), x.x, x.y + f.ascent * px / f.size, px, hex(x.color), 'left'); } });
}
/** iD8 Focus: the two wings with their light, the scales up to their needles, the song or what else is between them, the foot, every text. */
function drawGallery(cv, x0, y0, k, m) {
    const P = (x, y) => [x0 + x * k, y0 + y * k], U = m.view.uniforms, T = Gg.PANES, sides = [(x) => x, Gg.mirror], white = '#f6f8fc', M = Gg.MEDIA, c = M.cover, petrol = m.get('_petrol') === true;
    const text = (s, x, y, size, col, align) => { const p = P(x, y); cv.text(s, p[0], p[1], Math.max(5, size * k), col, { align, font: 'bold', literal: true }); };
    const line = (a, b, w, col) => { const p = P(a[0], a[1]), q = P(b[0], b[1]); cv.line(p[0], p[1], q[0], q[1], Math.max(1, w * k), col); }, box = (x, y, w, h, r, col) => { const p = P(x, y); cv.roundRect(p[0], p[1], Math.max(1, w * k), Math.max(1, h * k), r * k, col); };
    cv.roundRect(x0 - 6, y0 - 6, C.PANEL.w * k + 12, C.PANEL.h * k + 12, 14, '#0a0b0e'); cv.roundRect(x0, y0, C.PANEL.w * k, C.PANEL.h * k, 10, '#020305');
    box(420, 520, 1080, 70, 0, '#122537'); box(540, 540, 840, 40, 0, '#1b3852');
    if (m.page === 'map') { box(566, 112, 788, 444, 0, '#131c2e'); text('Live phone map', 960, 330, 30, '#7dd3fc', 'center'); }
    sides.forEach((X, i) => {
        const u = i ? U.right : U.left, known = u.u_val[1] > 0, E = u.u_part[0] === 2, zero = E ? Gg.POWER.y[0] : Gg.RIM.bot, v = known ? u.u_val[0] : zero, lo = Math.min(v, zero), hi = Math.max(v, zero), at = (y, g) => P(X(g(y)), y), band = (a, b, f, g, col) => { const n = Math.max(1, Math.ceil((b - a) / 45)); for (let j = 0; j < n; j++) { const y = a + (b - a) * j / n, z = a + (b - a) * (j + 1) / n; cv.quad([at(y, f), at(y, g), at(z, g), at(z, f)], typeof col === 'function' ? col((y + z) / 2) : col); } };
        const o = (y) => Gg.outer(y) + 15; shape(cv, T.upper.map((e) => P(X(e[0]), e[1])), '#191d2b'); shape(cv, T.large.map((e) => P(X(e[0]), e[1])), '#1a2233'); shape(cv, T.warm.map((e) => P(X(e[0]), e[1])), '#5a4640');
        cv.quad([[345, 420], [420, 420], [530, 566], [433, 566]].map((e) => P(X(e[0]), e[1])), '#b08a72'); cv.quad([[372, 455], [405, 455], [455, 540], [420, 540]].map((e) => P(X(e[0]), e[1])), '#e6c8ae');
        band(Gg.RIM.top, lo, o, Gg.inner, (y) => (lo - y < 120 ? '#3b566f' : '#22354a')); if (hi < Gg.RIM.bot) band(hi, Gg.RIM.bot, o, Gg.inner, '#1a2634'); if (known && hi > lo) band(lo, hi, o, Gg.inner, (y) => { const t = Math.abs(y - v) / (hi - lo); if (E && v > zero) return t < 0.4 ? '#dbe2ea' : '#8a9aac'; return t < 0.12 ? '#f4e7da' : t < 0.42 ? '#d8b08c' : t < 0.72 ? '#a97552' : '#70403a'; });
        band(Gg.RIM.top, Gg.RIM.bot, Gg.outer, o, (y) => (y < 340 ? '#cdd5e0' : '#8f98a6')); line([X(Gg.outer(97)), 99], [X(Gg.RIM.line), 99], 4, '#9aa3b0'); line([X(301), 605], [X(557), 605], 5, '#c9ced6');
        if (i && u.u_zone[1] > 0) { const e = (y) => X(Gg.inner(y) - 7); line([e(u.u_zone[0]), u.u_zone[0]], [e(u.u_zone[1]), u.u_zone[1]], 5, '#ffcf33'); line([e(u.u_zone[1]), u.u_zone[1]], [e(Gg.MARKS[7]), Gg.MARKS[7]], 5, '#ff3b30'); }
        if (known) line([X(o(v)), v], [X(Gg.inner(v) + 6), v], 5, white);
        if (E) { line([X(o(zero)), zero], [X(Gg.inner(zero)), zero], 3, '#8f98a6'); Gg.POWER.marks.forEach((d, n) => { const y = Gg.POWER.y[n] + (n === 4 ? 30 : 9); text(String(d), X(n === 4 ? Gg.AT[7][0] : Gg.inner(y - 8) + 21), y, 30, known && Math.abs(y - 11 - v) < 40 ? '#ffffff' : '#747a88', 'right'); }); }
        else (i ? Gg.SCALE.rpm : Gi.unitsOf(m.get).speed ? Gg.SCALE.mph : Gg.SCALE.kmh).forEach((d, n) => text(String(d), X(Gg.AT[n][0]), Gg.AT[n][1], 30, known && Math.abs(Gg.AT[n][1] - 11 - v) < 40 ? '#ffffff' : '#747a88', i ? 'right' : 'left'));
    });
    focusMiddle(cv, P, k, m, text, line, box, Cp.FOCUS);
    if (m.view.hide.indexOf('fuel') < 0) [['fuel', Gg.MINI.bar, hex(U.fuel.u_tone)], ['store', Gg.MINI.rightBar, petrol ? '#5b97e6' : hex(U.store.u_tone)]].forEach((b) => { const a = b[1], v = U[b[0]].u_val[0], w = a[1] - a[0]; box(a[0], a[2] - 4, w, 9, 0, '#47494e'); if (v > 0) box(a[0], a[2] - 4, w * v, 9, 0, b[2]); if (v >= 0 && b[0] === 'store') box(a[0] + w * v - 3, a[2] - 6, 7, 13, 0, white); });
    turnCard((q, col) => cv.quad(q.map((e) => P(e[0], e[1])), col), line, m, m.view.move.turn, Gg.TURN.y, true);
    Gi.TEXTS.forEach((s) => { const x = m.view.texts[s.name]; if (x && x.text) { const f = Gi.FACES[s.face], px = x.size * f.size / f.line; text(x.text.replace(/¹/g, '1'), x.x, x.y + f.ascent * px / f.size, px, hex(x.color), 'left'); } });
}
/** The next turn's card in all three: its grounds and a plain arrow; its words come with the texts. */
function turnCard(quad, line, m, x, y, warm) {
    if (m.view.hide.indexOf('turn') >= 0) return;
    const u = m.view.uniforms.turn, g = Tn.grounds(x, y, u.u_size[0]), c = [x + Tn.FOOT + 20, y + Tn.H / 2], w = u.u_turn[0] === 0 || u.u_turn[0] === 3 ? [u.u_turn[2], -u.u_turn[1]] : null;
    quad(g[0], warm === 'grey' ? '#1c1d21' : warm ? '#1c1718' : '#0b1c4c'); quad(g[1], warm === 'grey' ? '#3e4148' : warm ? '#aa7753' : '#2f66f6'); if (w) { line([c[0] - w[0] * 14, c[1] - w[1] * 14], [c[0] + w[0] * 14, c[1] + w[1] * 14], 5, '#ffffff'); [-1, 1].forEach((n) => line([c[0] + w[0] * 14, c[1] + w[1] * 14], [c[0] + w[0] * 3 - n * w[1] * 10, c[1] + w[1] * 3 + n * w[0] * 10], 5, '#ffffff')); }
}
/** iD8 Sport: the wing and its bars, the revs, oil and fuel, the plate, every text. */
function drawSlant(cv, x0, y0, k, m) {
    const P = (x, y) => [x0 + x * k, y0 + y * k], U = m.view.uniforms, R = Lg.ROWS, T = Lg.TACH, S = Lg.SUB, Q = Wg.TRAP, white = '#f4f6fc', L = Lg.LEAN;
    const text = (s, x, y, size, c, align) => { const p = P(x, y); cv.text(s, p[0], p[1], Math.max(5, size * k), c, { align, font: 'bold', literal: true }); }, quad = (q, c) => cv.quad(q.map((e) => P(e[0], e[1])), c);
    const line = (a, b, w, c) => { const p = P(a[0], a[1]), q = P(b[0], b[1]); cv.line(p[0], p[1], q[0], q[1], Math.max(1, w * k), c); };
    cv.roundRect(x0 - 6, y0 - 6, C.PANEL.w * k + 12, C.PANEL.h * k + 12, 14, '#0a0b0e'); cv.roundRect(x0, y0, C.PANEL.w * k, C.PANEL.h * k, 10, '#030309');
    Lg.PANES.forEach((p, n) => shape(cv, p.map((e) => P(e[0], e[1])), n ? '#2b60de' : '#2350b8')); [[Lg.BANDS.blue, '#3f7ff0'], [Lg.BANDS.pink, '#d8407f']].forEach((b) => quad([[b[0][0], 154], [b[0][0] + b[0][1], 154], [b[0][0] + b[0][1] - 260 * L, 414], [b[0][0] - 260 * L, 414]], b[1]));
    if (m.page === 'map') { shape(cv, Lg.PANES[0].map((e) => P(e[0], e[1])), '#131c2e'); text('Live phone map', 470, 380, 30, '#7dd3fc', 'center'); } else if (m.page !== 'bars') mwingWidget(cv, (x, y) => P(x + Lg.SHIFT, y), k, m, (s, x, y, z, c, al) => text(s, x + Lg.SHIFT, y, z, c, al), (p, q, w, c) => line([p[0] + Lg.SHIFT, p[1]], [q[0] + Lg.SHIFT, q[1]], w, c), true);
    if (m.page === 'bars') Li.barsOf(m.get).forEach((id, i) => { const y = R.y[i] + 14, w = R.x1 - R.x0, a = U.bars.u_a[i], h = U.bars.u_hot[i]; quad([[R.x0, y - 7], [R.x1, y - 7], [R.x1 - 8, y + 7], [R.x0 - 8, y + 7]], '#04081a'); if (a > 0) quad([[R.x0, y - 6], [R.x0 + w * a, y - 6], [R.x0 + w * a - 6, y + 3], [R.x0 - 6, y + 3]], h > 2 ? '#4fe08f' : h > 1 ? '#ff3b30' : h ? '#fbb024' : white); line([R.x0 - 6, y + 5], [R.x1 - 6, y + 5], 3, white);
        const B = Li.BARS[id]; [[B.scale[0], R.x0, 'left'], [B.scale[1], (R.x0 + R.x1) / 2, 'center'], [B.scale[2], R.x1, 'right'], [B.unit, R.x1 + 48, 'right']].forEach((q) => text(q[0], q[1], R.y[i], 27, white, q[2])); });
    { const e = Lg.edge, v = U.tach.u_val, y = v[1] ? v[0] : T.bot, side = (a, b, f, g, c) => quad([[e(a) + f, a], [e(a) + g, a], [e(b) + g, b], [e(b) + f, b]], c); side(T.top, y, 7, 111, '#b0122a'); side(T.top, y, T.broad - 16, T.broad, '#ff3a46'); if (v[1]) { side(y + 6, T.bot, 0, T.broad, U.tach.u_hot[0] ? '#ff5340' : '#fd2a38'); side(y - 4, y + 4, 0, T.broad, white); }
        line([1353, T.top], [e(T.top) + T.broad, T.top], 4, '#ff3a46'); line([957, 630], [1160, 630], 5, '#ff3a46'); line([800, 630], [885, 630], 5, '#58b0f4'); Lg.REV.marks.forEach((n) => { const h = Lg.heightOf(n / 8); text(String(n), e(h) + T.broad + 45, h + 12, 33, v[1] && Math.abs(h - y) < 29 ? '#ffffff' : '#f07a84', 'center'); }); }
    ['oil', 'fuel'].forEach((id, i) => { const u = U[id].u_val[0], a = [S.x[i], S.foot], b = [S.x[i] + (S.foot - S.top) * S.lean, S.top]; line(a, b, 16, '#5c5d6d'); if (u > 0) line(a, [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], 16, hex(U[id].u_tone)); line([a[0] + 17, a[1]], [b[0] + 17, b[1]], 4, white); (i ? ['0', '1/2', '1'] : ['120', '210', '300']).forEach((t, n) => text(t, S.nums[i][n][0], S.nums[i][n][1], 26, white, 'right')); });
    Wi.EM.forEach((q, n) => [1, -1].forEach((d) => shape(cv, q.map((e) => P(230 + d * e[0] * 0.6, 620 + e[1] * 0.6)), n ? '#2f6bf2' : d > 0 ? '#4fc0fa' : '#ff2a36')));
    { const q = U.trap.u_parts; for (let n = 0; n < 3; n++) if (q[n + 1] - q[n] > 1) quad([[q[n] + 2, Q.y + Q.h], [q[n + 1] - 2, Q.y + Q.h], [q[n + 1] - 2 + Q.lean, Q.y], [q[n] + 2 + Q.lean, Q.y]], '#264cb6'); }
    if (U.sign.u_kind[0]) { const p = P(m.view.move.sign + 8, Wg.SIGN_RECT.y + 8); cv.roundRect(p[0], p[1], Wg.SIGN.w * k, Wg.SIGN.h * k, 3, '#f4f5f3'); }
    turnCard(quad, line, m, Lg.TURN.x - Tn.FOOT, Lg.TURN.y);
    Li.TEXTS.forEach((s) => { const x = m.view.texts[s.name]; if (x && x.text) { const f = Li.FACES[s.face], px = x.size * f.size / f.line; text(x.text.replace(/¹/g, '1'), x.x, x.y + f.ascent * px / f.size, px, hex(x.color), 'left'); } });
}

/** iD8 Road View: the two halves of colour, the gauges up to their values, the small bars, the plate, every text. */
/** The widget in iD8 Road View's center, its glass first; its words come with the texts. */
function mwingWidget(cv, P, k, m, text, line, bare, hue) {
    const H = hue || ((c) => c), draw = line; line = (p, q, w, c) => draw(p, q, w, H(c));
    const U = m.view.uniforms, R = Wg.ROWS, Q = Wg.PANES, white = '#f8fafc', bar = (x, y, w, h, c) => { const p = P(x, y); cv.roundRect(p[0], p[1], Math.max(1, w * k), Math.max(1, h * k), 0, H(c)); }, lean = Wg.SLASH.lean;
    if (!bare) [Q.mid].concat(Q.left, Q.right).forEach((q) => shape(cv, q.map((e) => P(e[0], e[1])), '#1c3d7a')); if (!bare) [[Wg.SLASH.blue, '#2f5fae'], [Wg.SLASH.red, '#5e2f63']].forEach((b) => cv.quad([P(b[0][0], 143), P(b[0][0] + b[0][1], 143), P(b[0][0] + b[0][1] - 300 * lean, 443), P(b[0][0] - 300 * lean, 443)], b[1]));
    const a = U.rows.u_a;
    if (m.page === 'engine') { const E = R.engine; [['0', '14.5', '29', 'psi'], ['150', '210', '270', '°F']].forEach((q, i) => { const y = E.y[i], w = E.x1 - E.x0; bar(E.x0, y + 8, w, 5, '#4d6ba3'); if (a[i] > 0) bar(E.x0, y + 8, w * a[i], 5, white); bar(E.x0, y + 17, w, 3, white); text(q[0], E.x0, y, 28, white, 'left'); text(q[1], (E.x0 + E.x1) / 2, y, 28, white, 'center'); text(q[2], E.x1, y, 28, white, 'right'); text(q[3], E.unit, y, 25, '#dfe3ea', 'left'); }); }
    if (m.page === 'sport') R.sport.bars.forEach((b, i) => { bar(b[0], b[1], R.sport.w, R.sport.h, '#5a1020'); if (a[i] > 0) bar(b[0], b[1], R.sport.w * a[i], R.sport.h, a[i + 2] ? '#35c98a' : '#ff2a3c'); });
    if (m.page === 'setup') R.setup.y.forEach((y, i) => { for (let n = 0; n < U.rows.u_b[i]; n++) bar(R.setup.x0 + n * 112, y - 2, 106, 4, i < 3 && n === a[i] - 1 ? '#f0425a' : n < a[i] ? white : '#4d6ba3'); });
    if (m.page === 'g') { const M = Wg.METER, r = U.meter.u_a.concat(U.meter.u_b, U.meter.u_c, U.meter.u_d), d = U.meter.u_dot; line([M.cx - 92, M.cy], [M.cx + 92, M.cy], 2, '#4d78b8'); line([M.cx, M.cy - 92], [M.cx, M.cy + 92], 2, '#4d78b8'); if (Math.max.apply(null, r) > 3) { const pts = r.map((v, i) => P(M.cx + v * Math.cos(i * Math.PI / 8), M.cy + v * Math.sin(i * Math.PI / 8))); cv.polyline(pts.concat([pts[0]]), Math.max(1, 4 * k), H('#ff1f2e')); } if (U.meter.u_on[0]) bar(M.cx + d[0] - 8, M.cy + d[1] - 8, 16, 16, white); }
    if (m.page === 'tires') { const T = Wg.TIRES, c = T.car; { const p = P(c[0] - c[2], c[1] - c[3]); cv.roundRect(p[0], p[1], 2 * c[2] * k, 2 * c[3] * k, 20 * k, H('#9ccdea')); } bar(c[0] - 38, c[1] - 44, 76, 26, '#16264f'); bar(c[0] - 34, c[1] + 48, 68, 22, '#16264f'); T.y0.forEach((y, n) => [0, 1].forEach((i) => { const l = U.tires.u_a[n * 2 + i]; bar(i ? 1101 : 761, y - 2, 58, 4, l > 2 ? '#8b95a3' : l > 1 ? '#ff3b30' : l ? '#fbb024' : '#a9e34b'); text('psi', T.unit[i], y - 7, 24, '#dfe3ea', 'left'); text('°F', T.unit[i], y + 27, 24, '#dfe3ea', 'left'); })); }
    if (m.page === 'media') { const M = Wg.MEDIA; bar(M.x, M.y, M.w, M.h, '#5b7fd0'); bar(M.x + 96, M.y + 70, 74, 14, white); bar(M.x + 96, M.y + 70, 8, 96, white); bar(M.x + 162, M.y + 70, 8, 86, white); bar(M.x + 76, M.y + 154, 28, 22, white); bar(M.x + 142, M.y + 144, 28, 22, white); }
}
function drawMwing(cv, x0, y0, k, m) {
    const P = (x, y) => [x0 + x * k, y0 + y * k], U = m.view.uniforms, B = Wg.BAND, S = Wg.SUB, T = Wg.TRAP, sides = [(x) => x, Wg.mirror], map = m.page === 'map';
    const text = (s, x, y, size, c, align) => { const p = P(x, y); cv.text(s, p[0], p[1], Math.max(5, size * k), c, { align, font: 'bold', literal: true }); };
    const line = (a, b, w, c) => { const p = P(a[0], a[1]), q = P(b[0], b[1]); cv.line(p[0], p[1], q[0], q[1], Math.max(1, w * k), c); };
    const mark = (x, y, h) => Wi.EM.forEach((q, n) => [1, -1].forEach((d) => shape(cv, q.map((e) => P(x + d * e[0] * h / 68, y + e[1] * h / 68)), n ? '#2f6bf2' : d > 0 ? '#4fc0fa' : '#ff2a36')));
    cv.roundRect(x0 - 6, y0 - 6, C.PANEL.w * k + 12, C.PANEL.h * k + 12, 14, '#0a0b0e');
    cv.roundRect(x0, y0, C.PANEL.w * k, C.PANEL.h * k, 10, '#000000');
    if (map) { const a = P(Wg.MAP.x, Wg.MAP.y); cv.roundRect(a[0], a[1], Wg.MAP.w * k, Wg.MAP.h * k, 2, '#131c2e'); text('Live phone map', 960, 320, 30, '#7dd3fc', 'center'); }
    if (!map && m.page !== 'clean') mwingWidget(cv, P, k, m, text, line);
    sides.forEach((X, i) => {
        const u = i ? U.right : U.left, edge = i ? '#ff3037' : '#5cc8fc', pale = i ? '#f4727a' : '#6fa9f0', known = u.u_val[1] > 0, v = known ? u.u_val[0] : 2000, lo = Math.min(B.bot, v - 7);
        if (m.page === 'clean') Wg.FACETS.map((q) => q[i]).forEach((q) => cv.quad([P(X(q[2]), q[0]), P(X(q[4]), q[0]), P(X(q[5]), q[1]), P(X(q[3]), q[1])], '#1c3d7a'));
        const at = (y, off) => P(X(Wg.edge(y, off[0], off[1])), y), part = (a, b, r, c) => { const n = Math.max(1, Math.ceil((a - b) / 45)); for (let j = 0; j < n; j++) { const y = a + (b - a) * j / n, z = a + (b - a) * (j + 1) / n; cv.quad([at(y, r[0]), at(y, r[1]), at(z, r[1]), at(z, r[0])], c); } };
        part(lo, B.top, B.band, i ? '#640f1c' : '#1a4aa6'); part(lo, B.top, B.line, edge); part(B.bot, B.top, [B.thin, [B.thin[0] + 3, B.thin[1] + 3]], edge);
        if (u.u_zone[0] > 0 && lo > u.u_zone[1]) { part(Math.min(lo, u.u_zone[0]), u.u_zone[1], [[15, 11], [21, 16]], '#ffd21f'); part(u.u_zone[1], Wg.SCALE.full, [[15, 11], [21, 16]], '#f5841f'); }
        if (known) { part(B.bot, v + 7, [[0, 0], B.all], i ? '#ff262d' : '#3fbefc'); part(v + 4, v - 4, [[0, 0], B.all], '#f0f0ee'); }
        line([X(B.head), B.top], [X(Wg.WINGS.top), B.top], 4, edge); line([X(B.foot), B.bot - 1], [i ? Wg.LIGHT.red[1][0] : Wg.LIGHT.blue[2][0], B.bot - 1], 4.5, edge);
        const D = i ? Wg.REV : Wg.SPEED, last = D.marks.length - 1; D.marks.forEach((d, n) => { const p = Wg.point(n / last); text(String(d), X(p[0] - Wg.NUMBERS.gap), p[1] + 12, 33, Math.abs(p[1] - v) < 44 ? '#ffffff' : pale, i ? 'left' : 'right'); });
        const q = i ? U.oil : U.fuel, w = q.u_val[0], a = [X(S.foot[0]), S.foot[1]], b = [X(S.top[0]), S.top[1]]; line(a, b, 13, '#4e5157'); if (w > 0) line(a, [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w], 13, hex(q.u_tone));
        (i ? ['120', '210', '300'] : ['0', '1/2', '1']).forEach((t, n) => text(t, X(S.nums[n][0]), S.nums[n][1], 20, '#f8fafc', i ? 'right' : 'left'));
    });
    if (m.page === 'clean') { mark(960, Wg.WORD_RECT.y + Wg.WORD_RECT.h / 2, Wg.MARK.word);
        [[Wg.LIGHT.blue, '#5cc6fb'], [Wg.LIGHT.red, '#ff3138']].forEach((l) => cv.polyline(l[0].map((q) => P(q[0], q[1])), Math.max(1, 3 * k), l[1])); }
    { const N = Wg.NOTCH, o = N.rim; cv.quad([P(960 - N.half - o, 0), P(960 + N.half + o, 0), P(960 + N.foot + o, N.h + o), P(960 - N.foot - o, N.h + o)], '#14161d'); cv.quad([P(960 - N.half, 0), P(960 + N.half, 0), P(960 + N.foot, N.h), P(960 - N.foot, N.h)], '#010103'); }
    mark(960, Wg.BADGE_RECT.y + Wg.BADGE_RECT.h / 2, Wg.MARK.badge + 6);
    { const q = U.trap.u_parts; for (let n = 0; n < 3; n++) if (q[n + 1] - q[n] > 1) cv.quad([P(q[n] + 2, T.y + T.h), P(q[n + 1] - 2, T.y + T.h), P(q[n + 1] - 2 + T.lean, T.y), P(q[n] + 2 + T.lean, T.y)], '#122f68'); }
    if (U.sign.u_kind[0]) { const p = P(m.view.move.sign + 8, Wg.SIGN_RECT.y + 8); cv.roundRect(p[0], p[1], Wg.SIGN.w * k, Wg.SIGN.h * k, 3, '#f4f5f3'); }
    turnCard((q, c) => cv.quad(q.map((e) => P(e[0], e[1])), c), line, m, m.view.move.turn, Wg.TURN.y);
    Wi.TEXTS.forEach((s) => { const x = m.view.texts[s.name]; if (x && x.text) { const f = Wi.FACES[s.face], px = x.size * f.size / f.line; text(x.text.replace(/¹/g, '1'), x.x, x.y + f.ascent * px / f.size, px, hex(x.color), 'left'); } });
}

/** iD7 Track: both brackets with their fill and needle, the widgets, the corners, every text. */
/** iD7 Track's wing, from above the bracket round to below it. */
const WING_LINE = [[577, 108], [480, 113], [400, 122], [267, 158], [231, 181], [197, 205], [164, 231], [131, 263], [102, 304], [98, 352], [116, 397], [137, 438], [160, 475], [185, 513], [207, 541], [235, 565], [270, 577], [306, 579], [514, 579]];
function drawBoomerang(cv, x0, y0, k, m) {
    const P = (x, y) => [x0 + x * k, y0 + y * k], U = m.view.uniforms, cfg = Ms.shownOf(m.get), F0 = Mg.FORGED, white = '#f4f7fb', dim = '#97a3b5';
    const text = (s, x, y, size, c, align) => { const p = P(x, y); cv.text(s, p[0], p[1], Math.max(5, size * k), c, { align, font: 'bold', literal: true }); };
    const rect = (x, y, w, h, r, c) => { const p = P(x, y); cv.roundRect(p[0], p[1], Math.max(1, w * k), Math.max(1, h * k), r * k, c); };
    const line = (pts, w, c, X) => cv.polyline(pts.map((q) => P(X ? X(q[0]) : q[0], q[1])), Math.max(1, w * k), c), needle = Ms.NEEDLES[cfg.needle][1], fill = Ms.FILLS[cfg.fill][1], sides = [(x) => x, (x) => Mg.W - x];
    cv.roundRect(x0 - 6, y0 - 6, C.PANEL.w * k + 12, C.PANEL.h * k + 12, 14, '#0a0b0e'); cv.roundRect(x0, y0, C.PANEL.w * k, C.PANEL.h * k, 10, '#000000');
    sides.forEach((X, i) => {
        const u = i ? U.brkR : U.brkL, v = u.u_val[0], revs = u.u_revs[0] > 0, from = (u.u_from || [0])[0], own = hex(u.u_fill), y = (t) => F0.foot - ((u.u_from || [0])[0] > 0 ? t : Mg.heightOf(t)) * Mg.LEN, edge = (n, a, z, dx) => { const p = [], N = Math.max(2, Math.ceil((z - a) * 16)); for (let j = 0; j <= N; j++) { const h = y(a + (z - a) * j / N); p.push([Mg.forgedX(F0[n], h) + (dx || 0), h]); } return p; };
        const band = (a, z, c) => { const o = edge('spine', a, z, 12), q = edge('inner', a, z); for (let j = 0; j + 1 < Math.min(o.length, q.length); j++) cv.quad([o[j], q[j], q[j + 1], o[j + 1]].map((e) => P(X(e[0]), e[1])), c); };
        const bg = i ? U.bgR : U.bgL, fl = i ? U.floorR : U.floorL, low = (c, f) => hex(c.map((q) => q * f)), glass = bg.u_map[0] >= 0; if (glass) shape(cv, WING_LINE.concat([[470, 350]]).map((q) => P(X(q[0]), q[1])), hex(bg.u_wing));
        if (fl.u_on[0]) [[142, 26, 0.16], [92, 15, 0.38]].forEach((e) => { const a = P(642 - Mg.OUT - e[0], 0), b = P(642 - Mg.OUT + e[0], 0), y1 = P(0, 617 - e[1])[1], w = b[0] - a[0], h = 2 * e[1] * k; cv.roundRect(i ? P(X(642 - Mg.OUT + e[0]), 0)[0] : a[0], y1, w, h, h / 2, low(fl.u_glow, e[2])); });
        if (cfg.tails) { cv.quad([[690, 580], [731, 551], [762, 551], [706, 595]].map((q) => P(X(q[0] - Mg.OUT), q[1])), '#4b4c58'); cv.quad([[692, 88], [784, 70], [784, 70], [702, 97]].map((q) => P(X(q[0] - Mg.OUT), q[1])), '#8b8c99'); }
        if (glass) line(WING_LINE, 2, '#4a515c', X); band(0, 1, '#14171c'); if (v > 0 || (from && v >= 0)) { if (Math.abs(v - from) > 0.004) band(Math.min(v, from), Math.max(v, from), own); const h = y(v); line([[Mg.forgedX(F0.spine, h) + 8, h], [Mg.forgedX(F0.inner, h), h]], 7, needle, X); }
        line(edge('outer', 0, 1), 2, '#8b95a3', X); line(edge('inner', 0, 1), 2, '#c9d1dc', X); line(edge('spine', 0, 1), 5, '#c9d1dc', X); if (cfg.foot && !from) line(edge('spine', 0, 0.09, 10), 7, '#ff3b30', X);
        if (revs) { const S = Mg.REV, RED = Rl.of(m.get).red; line(edge('spine', (RED - Rl.WARN) / S.max, RED / S.max, 10), 7, '#ffc21a', X); line(edge('spine', RED / S.max, 1, 10), 7, '#d8322a', X); }
        for (let j = 0; j <= Mg.STEPS; j++) { const h = y(j / Mg.STEPS), x = Mg.forgedX(F0.spine, h); line([[x, h], [x + (j % 2 ? 22 : 32), h]], 3, '#ffffff', X); }
        if (from) { line(edge('spine', from + 0.01, 1, 10), 6, '#3f97ee', X); line(edge('spine', 0, from - 0.01, 10), 6, '#7e8794', X); Mg.EDRIVE.words.forEach((q) => text(q[0], Mg.forgedX(F0.inner, y(q[1])) + 17, y(q[1]) + 14, q[2], white, 'left')); }
        else Mg.NUMBERS.forEach((q, j) => text(String(revs ? j * 2 : j * 40), X(q[0]), q[1], revs || j < 3 ? 40 : 32, white, 'center'));
        // the corner
        const g = Ms.gauge(cfg.corners[i], {}), w = i ? U.cornR : U.cornL, v2 = w.u_val[0], run = (a, z, e) => { const p = [], N = Math.max(2, Math.ceil((z - a) * 14)); for (let j = 0; j <= N; j++) p.push(Mg.toPanel(Mg.edgePoint(a + (z - a) * j / N, e))); return p; }, bar = (u, e, c, t) => { const p = Mg.toPanel(Mg.edgePoint(u, e)), h = Mg.rise(u); line([p, [p[0] + 40, p[1] - 40 * h]], t, c, X); };
        if (v2 > 0.02) line(run(0, v2, 27), 13, w.u_level[0] > 1.5 ? Bt.RED : w.u_level[0] > 0.5 ? Bt.AMBER : hex(w.u_fill), X);
        line(run(0, 1, 0), 2, '#cfc9c4', X); line(run(0, 1, 5.7), 4, '#ffffff', X); const Z = Ms.zoneOf(cfg.corners[i]), end = Z[0] < 0 ? '#3f9bf0' : Z[0] > 0 ? '#f0202c' : '#a5a2a6';
        if (Z[0]) line(run(0, Math.abs(Z[0]), 5.7), 4, end, X); if (Z[1] <= 1) line(run(Z[1], 1, 5.7), 4, '#f0202c', X); bar(0, 10, end, 9); bar(0.5, 6, '#c9c6c3', 5); bar(1, 8, Z[1] <= 1 ? '#f0202c' : '#a5a2a6', 8); if (v2 >= 0) bar(v2, 18.5, needle, 9);
        Mg.NUMS[g.scale[1].length > 2 && g.scale[1] !== '1/2' ? 'long' : 'short'].forEach((q, j) => text(g.scale[j], X(q[0]), q[1], 33, white, 'center')); text(g.label, X(214), 610, 17, dim, 'center');
        // the widget
        const q = i ? U.wingR : U.wingL, kind = q.u_kind[0], c = Mg.middle(i, i ? cfg.right : cfg.left, ((i ? cfg.r : cfg.l) || []).length > 2), l = c - Mg.BAR.w / 2;
        const zk = kind === 5 || kind === 6 ? 1 : kind === 2 ? Mg.ZOOM.tires : Mg.ZOOM.k, ZX = (x) => c + (x - c) * zk, ZY = (y) => Mg.ZOOM.y + (y - Mg.ZOOM.y) * zk;
        { const plain = { P, rect, text }, P2 = (x, y) => plain.P(ZX(x), ZY(y)), rect2 = (x, y, w, h, r, col) => plain.rect(ZX(x), ZY(y), w * zk, h * zk, r, col), text2 = (t, x, y, z, col, al) => plain.text(t, ZX(x), ZY(y), z * zk, col, al);
        if (kind === 1) (i ? cfg.r : cfg.l).forEach((id, j) => { const s = Ms.gauge(id, {}), h = q.u_rows[j], p = j > 1 ? q.u_third : q.u_bars.slice(j * 2, j * 2 + 2); text2(s.label, l, h - 17, 20, dim, 'left'); text2(s.unit.trim(), l + Mg.BAR.w, h - 17, 23, white, 'right'); rect2(l, h - 1, Mg.BAR.w, 3, 1, '#f0f0f0'); if (p[1] > p[0]) rect2(l + Mg.BAR.w * p[0], h - 9, Mg.BAR.w * (p[1] - p[0]), 9, 1, '#ffffff'); s.scale.forEach((t, e) => text2(t, l + Mg.BAR.w * e / 2, h + 31, 22, white, 'center')); });
        if (kind === 2) { text2('psi · °F', c, 272, 24, white, 'center'); rect2(c - 9, Mg.CROSS.y - 23, 18, 46, 7, '#a7a29c'); q.u_mark.forEach((v2, j) => rect2(c + (j % 2 ? 9 : -13), Mg.CROSS.y + (j > 1 ? 6 : -16), 4, 10, 1, ['#43d13a', Bt.AMBER, Bt.RED, '#5b5957'][v2])); }
        if (kind === 3) { const D = Mg.DIAL, p = P2(c, D.y); cv.circle(p[0], p[1], D.r * zk * k, '#8f8c88'); cv.circle(p[0], p[1], Math.max(1, D.r * zk * k - 1), '#050608'); if (q.u_mark[2]) { const e = P2(c + q.u_mark[0], D.y + q.u_mark[1]); cv.circle(e[0], e[1], Math.max(1.5, 6 * k), needle); } }
        if (kind === 5) { rect2(c - Mg.THUMB.size / 2, Mg.THUMB.y, Mg.THUMB.size, Mg.THUMB.size, 9, '#2a323f'); if (q.u_song[1] >= 0) { rect2(c - 115, Mg.LINE.y - 1, 230, 3, 1, '#4b5058'); rect2(c - 115, Mg.LINE.y - 1, 230 * q.u_song[1], 3, 1, '#ffffff'); } }
        if (kind === 8) { const B = Mg.CELL; rect2(c + B.x0, B.y - 6, B.zero - B.x0 - 3, 4, 1, '#a5a2bd'); rect2(c + B.zero, B.y - 6, B.x1 + 12 - B.zero, 12, 2, '#d9d8e2'); if (q.u_at[0] > -900) rect2(c + q.u_at[0] - 4, B.y - 11, 9, 18, 1, '#ffffff'); }
        if (kind === 9) { text2('Phone map', c, 322, 38, white, 'center'); text2('waiting for the phone', c, 358, 26, dim, 'center'); } }
        if (kind === 6) text('Live phone map', c, 330, 24, '#7dd3fc', 'center');
    });
    if (cfg.top === 'emblem') [-1, 1].forEach((e) => cv.quad([[960 + e * 28, 150], [960 + e * 40, 167], [960 + e * 27, 188], [960 + e * 18, 188]].map((q) => P(q[0], q[1])), fill));
    if (U.bars.u_at[2]) { const x = m.view.move.bars, z = U.bars.u_at[1], b = U.bars.u_at[0]; [0, 17, 34].forEach((q) => rect(x, b - (47 - q) * z, 48 * z, 12 * z, 1, 3 - q / 17 <= U.bars.u_at[2] ? white : '#3a3f48')); }
    line([[712, Mg.MID.line], [1208, Mg.MID.line]], 4, '#aab3c0'); if (U.sign.u_kind[0]) rect(Mg.PLATE.x, Mg.PLATE.y, Mg.SIGN.w, Mg.SIGN.h, 8, '#eef1f5');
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
    if (m.hud) { drawHud(cv, x0, y0, k, m); return; }
    if (m.horizon) { drawHorizon(cv, x0, y0, k, m); return; }
    if (m.vista) { drawVista(cv, x0, y0, k, m); return; }
    if (m.boomerang) { drawBoomerang(cv, x0, y0, k, m); return; }
    if (m.mwing) { drawMwing(cv, x0, y0, k, m); return; }
    if (m.msport) { drawMsport(cv, x0, y0, k, m); return; }
    if (m.id8drive) { drawId8Drive(inHue(cv, Ti.hueOf(m.get('id8driveColor'), m.t && m.t.modeName)), x0, y0, k, m); return; }
    if (m.gallery) { drawGallery(inHue(cv, Ti.hueOf(m.get('galleryColor'), m.t && m.t.modeName)), x0, y0, k, m); return; }
    if (m.slant) { drawSlant(cv, x0, y0, k, m); return; }
    if (m.apex) { drawApex(cv, x0, y0, k, m); return; }
    const P = (x, y) => [x0 + x * k, y0 + y * k], W = C.PANEL.w, H = C.PANEL.h;
    cv.roundRect(x0 - 6, y0 - 6, W * k + 12, H * k + 12, 14, '#0a0b0e');
    cv.roundRect(x0, y0, W * k, H * k, 10, '#000000');
    const U = m.view.uniforms, dx = U.ring.u_dx[0], lx = U.bg.u_left[0];
    const arcPts = (r, a, b, cx) => { const o = [], n = Math.max(2, Math.ceil(Math.abs(b - a) / 4)); for (let i = 0; i <= n; i++) { const q = R.polar(r, a + (b - a) * i / n); o.push(P(q[0] - R.CX + cx, q[1])); } return o; };
    const text = (s, x, y, size, col, align) => { const p = P(x, y); cv.text(s, p[0], p[1], Math.max(8, size * k), col, { align, font: 'bold', literal: true }); };
    const house = (side) => {
        const at = (x, y) => P(side > 0 ? W - x : x + lx, y);
        cv.quad([at(380, 86), at(740, 86), at(740, 634), at(380, 634)], '#0d1218');
        cv.quad([at(250, 250), at(380, 86), at(380, 634), at(250, 470)], '#0d1218');
    };
    const gauge = (side, lo, v, state) => {
        const a = side < 0 ? lo : 360 - lo, dir = side < 0 ? 1 : -1;
        if (v < -1.5) return;
        cv.polyline(arcPts(R.ARC.r, a, a + 21 * dir, R.CX + (side < 0 ? lx : 0)), Math.max(2, 16 * k), '#1e252e');
        if (v > 0) cv.polyline(arcPts(R.ARC.r, a, a + 21 * v * dir, R.CX + (side < 0 ? lx : 0)), Math.max(2, 14 * k), ['#dce7f2', '#f59e0b', '#ff2e2e'][state]);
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

/** The head-up display's iD8 Road and iD8 Sport. */
function drawHudBar(cv, x0, y0, k0, m) {
    const B = Hd.Br, w = 1920 * k0, k = w / 640, h = 384 * k, S = m.place, U = m.view.uniforms.rev, T = m.view.texts, dx = S.x - B.BAR.x - 90, dy = S.y - B.BAR.line[0] - 62, P = (x, y) => [x0 + (x + dx) * k, y0 + (y + dy) * k], faint = '#ffffff66';
    cv.roundRect(x0, y0, w, h, 10, '#0d1014'); shape(cv, [[x0 + w * 0.44, y0 + 8], [x0 + w * 0.56, y0 + 8], [x0 + w * 0.92, y0 + h - 4], [x0 + w * 0.08, y0 + h - 4]], '#15191f');
    const L = B.BAR.x, R = L + B.BAR.w, y = B.BAR.y, C = B.BAR.cuts, g = B.BAR.gap, at = Math.max(0, U.u_revs[0]), line = U.u_lit[0] > 7 ? '#ff2a1a' : at >= U.u_zone[0] ? '#ffb400' : hex(U.u_line), fill = hex(U.u_band.map((v) => v * B.THIN + 0.03));
    const sport = S.style === 'sport', N = B.SPORT, E = sport ? N.gear : B.GEAR, D = sport ? N.side : B.SIDE;
    if (sport) {
        const Z = N.blocks, V = N.revs, lean = (x0, x1, a, b, f) => [P(x0 + (f - a) * N.lean, a), P(x1 + (f - a) * N.lean, a), P(x1 + (f - b) * N.lean, b), P(x0 + (f - b) * N.lean, b)], X = (v) => V.x[0] + (V.x[1] - V.x[0]) * v / 8, v = at * 8, red = U.u_zone[1] * 8;
        for (let i = 0; i < 8; i++) { const x = Z.x + i * Z.step, q = lean(x, x + Z.w, Z.y[0], Z.y[1], Z.y[1]); if (i < U.u_lit[0] && U.u_look[2]) shape(cv, q, U.u_lit[0] > 7 ? '#ff1a10' : '#ffd700'); else if (U.u_look[1]) cv.polyline(q.concat([q[0]]), 1, '#666666'); if (U.u_look[1]) shape(cv, lean(x, x + Z.w, Z.dash[0], Z.dash[1], Z.y[1]), '#666666'); }
        if (U.u_look[0]) { if (v < red) shape(cv, lean(X(v), X(red), V.y[1] - V.low, V.y[1], V.y[1]), '#5c5c5c'); shape(cv, lean(X(Math.max(v, red)), X(8), V.y[1] - V.low, V.y[1], V.y[1]), '#ff080a'); if (v > 0.1) shape(cv, lean(X(0), X(v), V.y[0], V.y[1], V.y[1]), '#d80a10'); if (U.u_revs[0] >= 0) shape(cv, lean(X(v) - 2, X(v) + 3, V.y[0], V.y[1], V.y[1]), '#ffffff'); [0, 2, 4, 6, 8].forEach((n) => { const p = P(X(n) + N.words.off, N.words.base); cv.text(String(n), p[0], p[1], Math.max(6, 19 * k), Math.round(v / 2) * 2 === n ? '#ffffff' : '#757575', { align: 'center', font: 'bold', literal: true }); }); }
    } else shape(cv, [P(L, B.BAR.line[0]), P(R, B.BAR.line[0]), P(R, B.BAR.line[1]), P(L, B.BAR.line[1])], line);
    [[[L, L], [C[0][0] - g, C[0][1] - g]], [[C[0][0] + g, C[0][1] + g], [C[1][0] - g, C[1][1] - g]], [[C[1][0] + g, C[1][1] + g], [R, R]]].forEach((c) => shape(cv, [P(c[0][0], y[0]), P(c[1][0], y[0]), P(c[1][1], y[1]), P(c[0][1], y[1])], fill));
    if (sport) [[L, C[0][0] - g], [C[0][0] + g, C[1][0] - g], [C[1][0] + g, R]].forEach((c) => shape(cv, [P(c[0], N.line[0]), P(c[1], N.line[0]), P(c[1] - 1.5, N.line[1]), P(c[0] - (c[0] === L ? 0 : 1.5), N.line[1])], hex(U.u_line)));
    const say = (n, x, base, cap, align) => { if (T[n] && T[n].text) { const p = P(x, base); cv.text(T[n].text, p[0], p[1], Math.max(6, cap * 1.385 * k), hex(T[n].color), { align, font: 'bold', literal: true }); } };
    say('gear', E.letter, E.base, E.cap, 'left'); say('gearNo', E.number, E.base, E.cap, 'right');
    ['a', 'b'].forEach((n, i) => ['', 'arrow'].forEach((how) => { const x = D.x[i] + (how ? D.arrow + 12 : 0); say(n + 'Big' + how, x, D.big[0], D.big[1], 'left'); say(n + 'Low' + how, x, D.low[0], D.low[1], 'left'); if (how && T[n + 'Big' + how].text) { const c = P(D.x[i] + 26, D.low[0] - 26), a = 22 * k; cv.polyline([[c[0], c[1] + a], [c[0], c[1] - a]], 3, '#ffffff'); cv.polyline([[c[0] - a / 2, c[1] - a / 2], [c[0], c[1] - a], [c[0] + a / 2, c[1] - a / 2]], 3, '#ffffff'); } }));
    const b = P(160, 322), t = (s, x, base, size, al) => { const p = P(x, base); cv.text(s, p[0], p[1], Math.max(6, size * k), faint, { align: al, font: 'bold', literal: true }); }; cv.strokeRoundRect(b[0], b[1], 55 * k, 64 * k, 3, 1, faint); t('25', 187, 370, 24, 'center'); t('BMW\'s speed', 228, 370, 20, 'left');
    if (m.cfg.map) t('Phone map', 420, 180, 24, 'center');
}
/** iD8 Wing HUD. */
function drawHudWing(cv, x0, y0, k0, m) {
    const Wg = Hd.Wi, B = Wg.BOX, V = Wg.WING, w = 1920 * k0, k = w / 640, h = 384 * k, S = m.place, U = m.view.uniforms, T = m.view.texts, dx = S.x - B.x - 78, dy = S.y - Hd.Br.BAR.line[0] - 62, P = (x, y) => [x0 + (x + dx) * k, y0 + (y + dy) * k], own = m.cfg.color === 'white', col = Hd.COLORS[m.cfg.color][1], c = (q) => (own ? q : col);
    cv.roundRect(x0, y0, w, h, 10, '#000000'); const both = (pts, q) => [1, -1].forEach((s) => shape(cv, pts.map((p) => P(B.cx + s * (p[0] - B.cx), p[1])), q)), L = B.x + 4, F0 = B.y + B.h - 2;
    [[[L, B.y], [L + 56, B.y], [L + 51, B.y + 4], [L, B.y + 4]], [[L, B.y], [L + 4.5, B.y], [L + 4.5, B.y + 18], [L, B.y + 23]], [[L, F0 - 4], [L + 51, F0 - 4], [L + 56, F0], [L, F0]], [[L, F0 - 23], [L + 4.5, F0 - 18], [L + 4.5, F0], [L, F0]]].forEach((q) => both(q, c('#ffd58c')));
    both([[159, 308], [366, 285], [373, 282], [370, 290], [161, 315]], c('#ffdca0')); both([[126, 341], [154, 311], [160, 308], [161, 315], [136, 341]], c('#e88a62')); both([[379, 266], [381, 267], [376, 280], [372, 280]], c('#fff1d2'));
    if (U.frame.u_wing[0]) {
        const Z = V.pts, at = (v, y) => Z[0][0] + (V.tip - Z[0][0]) * v - (y - 262) * V.lean, top = (x) => (x < 252 ? 262 - (x - 214) * 21 / 38 : 241 - (x - 252) * 16 / 126), cut = (v) => { const x = at(v, 245); return [[at(v, 262), 262], [x + 2, Math.min(262, top(x + 2))]]; }, a = Math.max(0, U.rev.u_revs[0]), red = Wg.RED_AT;
        both(Z, c('#24415c')); if (a > 0.02) { const e = cut(Math.min(a, red)); both([Z[0]].concat(at(Math.min(a, red), 245) > 252 ? [Z[1]] : [], [e[1], e[0]]), hex(U.rev.u_band)); } both([[V.red, 262], [V.red + 8, 226.5], Z[2], Z[3], Z[4]], a > red ? '#ff2a12' : c('#d63a26')); both([Z[0], [216, 259], [369, 259], Z[4]], c('#ffffff'));
    }
    const say = (n, x, base, cap, align) => { if (T[n] && T[n].text) { const p = P(x, base); cv.text(T[n].text, p[0], p[1], Math.max(6, cap * 1.385 * k), hex(T[n].color), { align, font: 'bold', literal: true }); } };
    say('speed', B.cx, Wg.SPEED.base, Wg.SPEED.cap, 'center'); say('unit', (T.unit.x || 0) - S.x + B.x, Wg.SPEED.base, Wg.SPEED.unit, 'left'); say('title', B.cx, Wg.TITLE.base, Wg.TITLE.cap, 'center'); say('gear', Wg.GEAR.letter, Wg.GEAR.base, Wg.GEAR.cap, 'left'); say('gearNo', Wg.GEAR.number, Wg.GEAR.base, Wg.GEAR.cap, 'right');
    ['a', 'b'].forEach((n, i) => ['', 'arrow'].forEach((how) => { const x = Wg.SIDE.x[i] + (how ? Wg.SIDE.arrow + 10 : 0); say(n + 'Big' + how, x, Wg.SIDE.big[0], Wg.SIDE.big[1], 'left'); say(n + 'Low' + how, x, Wg.SIDE.low[0], Wg.SIDE.low[1], 'left'); }));
    const b = P(160, 322), faint = '#ffffff66', t = (s, x, base, size, al) => { const p = P(x, base); cv.text(s, p[0], p[1], Math.max(6, size * k), faint, { align: al, font: 'bold', literal: true }); }; cv.strokeRoundRect(b[0], b[1], 55 * k, 64 * k, 3, 1, faint); t('25', 187, 370, 24, 'center'); t('BMW\'s speed', 228, 370, 20, 'left');
}
/** The head-up display: the part of it a driver sees, on a dark road, with a stand-in for BMW's own speed. */
function drawHud(cv, x0, y0, k0, m) {
    if (m.place.style === 'bar' || m.place.style === 'sport') { drawHudBar(cv, x0, y0, k0, m); return; }
    if (m.place.style === Hd.Wi.KEY) { drawHudWing(cv, x0, y0, k0, m); return; }
    const w = 1920 * k0, k = w / 640, h = 384 * k, S = m.place, Q = Hd.shapeFor(S), col = Hd.COLORS[m.cfg.color][1], U = m.view.uniforms.rev, faint = '66', bow = Q.shaded, ice = bow && m.cfg.color === 'white', hue = ice ? Hd.SHADES[Q.style] : null, band = ice ? hue.band : col, rail = ice ? hue.rail : col, marks = ice ? hue.marks : col, YEL = Q.holo ? '#ffb400' : bow ? '#f0b428' : '#ffd21f', RED = Q.holo ? '#ff2a1a' : bow ? '#df3a40' : '#ff3b30';
    cv.roundRect(x0, y0, w, h, 10, '#0d1014'); shape(cv, [[x0 + w * 0.44, y0 + 8], [x0 + w * 0.56, y0 + 8], [x0 + w * 0.92, y0 + h - 4], [x0 + w * 0.08, y0 + h - 4]], '#15191f');
    const G0 = (p) => [x0 + (p[0] - 78) * k, y0 + (p[1] - 62) * k], P = (p) => G0([S.x + p[0] * S.k, S.y + p[1] * S.k]), text = (s, p, size, c, align) => cv.text(s, p[0], p[1], Math.max(6, size * k), c, { align, font: 'bold', literal: true });
    const along = (a, b, d0, d1, c) => { const s = Q.strip(a, b, d0, d1), n = s.length / 2; for (let i = 0; i + 1 < n; i++) cv.quad([P(s[i]), P(s[i + 1]), P(s[s.length - 2 - i]), P(s[s.length - 1 - i])], c); };
    const both = (pts, c) => [pts, Hd.mirror(pts)].forEach((p) => shape(cv, p.map(P), c));
    if (m.cfg.revs && Q.style === 'angle') {
        const A = (a, b, d0, d1, c, flip) => Hd.angleBand(Math.max(0, a), Math.min(1, b), d0, d1).forEach((p) => shape(cv, (flip ? Hd.mirror(p) : p).map(P), c)), r = Math.max(0, U.u_revs[0]), p = Math.max(0, U.u_power[0]), red = U.u_zone[1], dim = ice ? hue.rest : col + '55', V = Q.VALUE, T = m.view.texts;
        const batt = U.u_left[1] > 0; if (batt) { A(0, 1, 3, 12, dim); A(0, U.u_left[0], 3, 12, ice ? hue.charge : col); } else { A(0, 1, 3, 12, dim); } if (!batt && r > 0.01) A(0, r, 3, 12, r >= red ? RED : band); A(0, 1, 3, 12, dim, true); if (p > 0.01) A(0, p, 3, 12, U.u_power[1] ? '#29e680' : ice ? hue.power : col, true); A(0, 1, 0, 1.6, rail); if (!batt) A(red, 1, 0, 1.6, RED); A(0, 1, 0, 1.6, rail, true);
        text(T.revNo.text, P([V.x, V.y]), 20 * S.k, col, 'center'); text(T.powNo.text, P([400 - V.x, V.y]), 20 * S.k, col, 'center');
    } else if (m.cfg.revs && Q.twin) {
        const r = Math.max(0, U.u_revs[0]) * 8, warn = U.u_zone[0] * 8, red = U.u_zone[1] * 8, part = (a, b, c) => { if (b - a > 0.05) both(Hd.plate(a, b), c); };
        part(r, warn, (ice ? hue.rest : col) + '66'); part(0, Math.min(r, warn), band + (ice ? '' : 'b0')); part(warn, red, YEL + (r >= red ? '' : '70')); part(red, 8, RED + (r >= 7.9 ? '' : '70')); both(Q.strip(1, Q.lengthOf(8), 0, 3.4), rail);
        text(m.view.texts.revNo.text, P([Q.VALUE.x, Q.VALUE.y]), 15 * S.k, col, 'center');
    } else if (m.cfg.revs) {
        along(1, Q.lengthOf(8), -2.15, 2.15, rail); for (let i = 0; i <= 8; i++) along(Q.lengthOf(i) - 2.4, Q.lengthOf(i) + 2.4, 0, 6.8, rail);
        const r = Math.max(0, U.u_revs[0]) * 8; if (bow) along(2, Q.lengthOf(7.95), 4, 12.5, (ice ? hue.rest : col) + '66'); if (r > 0.1) along(2, Q.lengthOf(r), 4, 12.5, band + (ice ? '' : 'b0'));
        [[U.u_zone[0] * 8, U.u_zone[1] * 8, YEL], [U.u_zone[1] * 8, 7.9, RED]].forEach((z) => { const a = Math.max(z[0], r); if (z[1] > a) along(Q.lengthOf(a), Q.lengthOf(z[1]), bow ? 4 : 2.9, bow ? 12.5 : 6.5, z[2]); });
        Q.NUMBERS.forEach((n) => text(String(n[0]), P([n[1], n[2]]), 18 * S.k, col, 'center'));
    }
    if (m.cfg.lights !== 'off') Q.BLOCKS.forEach((b, i) => { const c = i < 6 ? YEL : RED, q = (b.corners || b.out).map(P); (Q.twin ? [q, (b.corners || b.out).map((p) => [400 - p[0], p[1]]).map(P)] : [q]).forEach((one) => { if (i < U.u_lit[0]) shape(cv, one, c); else if (m.cfg.lights === 'always') cv.polyline(one.concat([one[0]]), 1.2, c + 'c0'); }); });
    if (Q.style === 'compass') {
        const deg = m.view.uniforms.tape.u_head[0], T = Hd.TAPE; T.points.forEach((p, i) => { const off = ((i * 45 - deg) % 360 + 540) % 360 - 180; if (deg >= 0 && Math.abs(off) < 58) { text(p, P([200 + off * T.deg, 13]), (i % 2 ? 13 : 16) * S.k, col, 'center'); cv.polyline([P([200 + off * T.deg, 18]), P([200 + off * T.deg * 1.3, 32])], 1.5, marks); } });
        cv.polyline([[186, 47], [200, 36], [214, 47]].map(P), 2.2, col);
    }
    if (Q.BAY && U.u_bay[0]) { const B = Q.BAY, f = (x, y) => P([B.c[0] + x, B.c[1] + y]), c = U.u_bay[0] > 1 ? (U.u_bay[0] > 2 ? RED : YEL) : '#9fb5c7'; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((q) => cv.polyline([f(q[0] * B.w * 0.62, q[1] * B.h), f(q[0] * (B.w - B.cut), q[1] * B.h), f(q[0] * B.w, q[1] * (B.h - B.cut)), f(q[0] * B.w, q[1] * B.h * 0.34)], 1.6, c)); }
    const T = m.view.texts, say = (n, x, y, size, align) => { if (T[n] && T[n].text) text(T[n].text, P([x, y]), size * S.k, hex(T[n].color), align); };
    say('gear', Q.GEAR.x, Q.GEAR.y, Q.GEAR.cap * 1.385, 'center'); say('gearNo', Q.GEAR.x - Q.GEAR.small, Q.GEAR.y, Q.GEAR.small * 1.39, 'right');
    ['a', 'b'].forEach((n, i) => ['', 'arrow'].forEach((how) => { const sx = Hd.sideX(Q.SIDE, i), x = sx + (how ? Q.SIDE.arrow[i] + 8 : 0); say(n + 'Big' + how, x, Q.SIDE.y[i][0], Q.SIDE.cap[i][0] * 1.38, 'left'); say(n + 'Low' + how, x, Q.SIDE.y[i][1], Q.SIDE.cap[i][1] * 1.38, 'left'); if (how && T[n + 'Big' + how].text) { const c = P([sx + 10, Q.SIDE.y[i][1] - 18]); cv.polyline([[c[0], c[1] + 10], [c[0], c[1] - 3], [c[0] + 12, c[1] - 3]], 2.5, col); shape(cv, [[c[0] + 11, c[1] - 8], [c[0] + 17, c[1] - 3], [c[0] + 11, c[1] + 2]], col); } }));
    // BMW's own, where it stands
    const b = G0([160, 322]); cv.strokeRoundRect(b[0], b[1], 55 * k, 64 * k, 3, 1, '#ffffff' + faint); text('25', [b[0] + 27 * k, b[1] + 48 * k], 24, '#ffffff' + faint, 'center'); text('BMW\'s speed', [b[0] + 68 * k, b[1] + 48 * k], 18, '#ffffff' + faint, 'left');
}

module.exports = { draw };
