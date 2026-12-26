'use strict';
/**
 * mt_ring.js - the Ring design: one white 0-8 dial around a dark well, two wings of curved gauges, and a panel that
 * opens beside the ring (Tires / This Trip, or the live phone map). Miles, mph, degF, psi and mpg. What every layer
 * shows, as plain data. Pure, Node 8. mt_cluster.js draws it.
 *
 *   build(input) -> { uniforms, texts, move: { layer: x } }
 *   input = { t, rpm (displayed), glow (Glow.update), panel (Slide.update), lap (text), badge, demo, night, get }
 */
const C = require('./mt_config');
const F = require('./mt_fonts');
const Fm = require('./mt_format');
const R = require('./mt_ring_geom');
const S = require('./mt_ring_sheets');
const SH = require('./mt_ring_shaders');
const St = require('./mt_ring_state');

const FACE = F.ring;
const num = (v) => typeof v === 'number' && isFinite(v);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rgba = (h, a) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255).concat([a === undefined ? 1 : a]);
const KM = 1.609344;
const toF = (c) => c * 9 / 5 + 32;

const WELL = { x: 840, y: 200, w: 240, h: 262 };
/** The effect layers, bottom to top. `rides`: moves with the ring ('ring') or with the right wing ('right'). */
const EFFECTS = [
    { name: 'bg', shader: 'background', rect: { x: 0, y: 0, w: C.PANEL.w, h: C.PANEL.h }, z: 0 },
    { name: 'wingL', shader: 'wing', rect: R.WING_L, z: 10, sheet: 'left' },
    { name: 'wingR', shader: 'wing', rect: R.WING_R, z: 10, sheet: 'right', rides: 'right' },
    { name: 'ring', shader: 'ring', rect: R.RECT, z: 40, sheet: 'dial', rides: 'ring' },
    { name: 'well', shader: 'well', rect: WELL, z: 50, atlas: 'ring', rides: 'ring' },
];

/** A text layer: font size in px, baseline, anchor x, as the design gives them. z 30 under the ring, 60 in its well. */
function T(name, size, baseline, x, align, w, max, spacing, rides) {
    const cap = S.cap(size), b = F.textBox(FACE, cap, baseline);
    const top = Math.round(b.top), rx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    const rect = { x: Math.round(rx), y: top, w, h: Math.min(Math.ceil(b.size), C.PANEL.h - top), size: b.size };
    return { name, face: 'ring', cap, baseline, x, align, w, max, spacing: spacing || 0, rides: rides || null,
        rect, psize: b.size, z: rides === 'ring' ? 60 : 30 };
}
const TX = R.TRIP.x, TY = R.TRIP.y;
const TYRES = [['FL', 76, 72, 'right'], ['FR', 216, 72, 'left'], ['RL', 76, 136, 'right'], ['RR', 216, 136, 'left']];
const STATS = [['Mpg', 'Average', 0, 264], ['Dist', 'Distance', 164, 264], ['Avg', 'Avg speed', 0, 330], ['Time', 'Time', 164, 330]];
const TRIP_TEXTS = [T('tiresTitle', 20, TY, TX, 'left', 140, 8, 1, 'trip'), T('tiresUnit', 16, TY, TX + 292, 'right', 120, 10, 0, 'trip'),
    T('tripTitle', 20, TY + 218, TX, 'left', 160, 10, 1, 'trip')];
TYRES.forEach((c) => {
    TRIP_TEXTS.push(T('p' + c[0], 28, TY + c[2], TX + c[1], c[3], 70, 3, 0, 'trip'));
    TRIP_TEXTS.push(T('t' + c[0], 16, TY + c[2] + 20, TX + c[1], c[3], 60, 5, 0, 'trip'));
});
STATS.forEach((c) => {
    TRIP_TEXTS.push(T('s' + c[0] + 'Label', 15, TY + c[3], TX + c[2], 'left', 110, 10, 0, 'trip'));
    TRIP_TEXTS.push(T('s' + c[0], 26, TY + c[3] + 30, TX + c[2], 'left', 100, 7, 0, 'trip'));
    TRIP_TEXTS.push(T('s' + c[0] + 'Unit', 15, TY + c[3] + 30, TX + c[2], 'left', 50, 4, 0, 'trip'));
});
const TEXTS = [
    T('ambient', 36, 370, 338, 'right', 100, 4), T('ambientUnit', 24, 370, 346, 'left', 50, 2),
    T('clockLeft', 22, 406, 342, 'center', 100, 5),
    T('clock', 36, 374, 1578, 'center', 150, 5, 0, 'right'),
    T('evLabel', 13, R.RANGE.label, R.RANGE.x, 'center', 120, 8, 1, 'right'),
    T('evRange', 26, R.RANGE.value, R.RANGE.x, 'center', 120, 6, 0, 'right'),
    T('power', 13, R.POWER.y + 24, R.POWER.x, 'center', 90, 5, 1, 'right'),
    T('mph', 22, 318, 961, 'center', 90, 3, 3, 'ring'),
    T('gearP', 36, 408, 836, 'center', 40, 1, 0, 'ring'), T('gearR', 36, 408, 884, 'center', 40, 1, 0, 'ring'), T('gearN', 36, 408, 935, 'center', 40, 1, 0, 'ring'),
    T('badge', 17, 451, 960, 'center', 220, 18, 0.5, 'ring'),
    T('lapStart', 18, 476, 960, 'center', 120, 8, 0, 'ring'), T('lap', 31, 505, 960, 'center', 230, 12, 1, 'ring'), T('lapReset', 17, 527, 960, 'center', 120, 8, 0, 'ring'),
    T('demo', 16, 350, 960, 'center', 120, 5, 4, 'ring'),
].concat(TRIP_TEXTS);

/** Glyph cells (dst in the well's design px, src in atlas uv) of a string centred on x. */
function cells(str, size, baseline, x, spacing) {
    const k = size / FACE.size, cs = F.codes(str), w = F.width(FACE, str, S.cap(size), spacing);
    let pen = x - w / 2;
    const top = baseline - FACE.ascent * k, out = [];
    cs.forEach((c, i) => {
        const g = FACE.glyphs[c];
        if (!g) return;
        if (g[2] && g[3]) out.push({ dst: [pen + g[4] * k, top + g[5] * k, g[2] * k, g[3] * k], src: [g[0] / FACE.w, g[1] / FACE.h, g[2] / FACE.w, g[3] / FACE.h] });
        pen += g[6] * k + spacing + (i + 1 < cs.length ? (FACE.kern[c + ',' + cs[i + 1]] || 0) * k : 0);
    });
    return out;
}
const edge = (size) => clamp(0.65 / (FACE.sdf * 2 * size / FACE.size), 0.004, 0.25);

/** The big gear figure: P, R and N as letters, else the engaged gear, else D. */
function gearText(t) {
    if (t.stage === 'P' || t.stage === 'R' || t.stage === 'N') return t.stage;
    if (num(t.gear) && t.gear >= 1 && t.gear <= 9) return String(t.gear);
    return t.stage === 'D' ? 'D' : '–';
}

/** Every setting build() reads: a view is made again only when one of them, or its other inputs, changed (mt_engine.js). */
const SETTINGS = ['brightness', 'nightLevel', 'blackLevel', 'gearWindowX', 'carHold', 'tankLitres', 'speedCal', 'clock24'];

function build(input) {
    const get = input.get, t = input.t, panel = input.panel, glow = input.glow, b = input.badge;
    const bright = clamp((num(get('brightness')) ? get('brightness') : 100) / 100, 0.3, 1) *
        (input.night ? clamp((num(get('nightLevel')) ? get('nightLevel') : 55) / 100, 0.25, 1) : 1);
    const black = clamp(num(get('blackLevel')) ? get('blackLevel') : 4, 0, 24) / 255;
    const s = panel.slide, dx = Math.round(R.SLIDE * s), rightA = Math.max(0, 1 - 1.6 * s), rightDx = Math.round(60 * s);
    const tripA = s * s * panel.trip, tripDx = Math.round(-28 * (1 - s));
    const win = (r) => [r.x, r.y, r.w, r.h];
    const gw = C.CAR.gearWindow, gx = num(get('gearWindowX')) && get('gearWindowX') > 0 ? get('gearWindowX') : gw.x;
    // 4 px taller: a 530e's gear box starts at y 656 (Cockpit+'s measurement)
    const gearWin = [gx, gw.y - 4, gw.w, gw.h + 4];
    const U = {}, X = {};
    const r3 = (v) => Math.round(v * 1000) / 1000;

    U.bg = {
        u_rect: [0, 0, C.PANEL.w, C.PANEL.h], u_bright: [bright], u_base: [black, black, black * 1.15], u_gearWin: gearWin,
        u_holdWin: get('carHold') !== false ? win(C.CAR.holdWindow) : [0, 0, 0, 0], u_parkWin: win(C.CAR.parkWindow),
        u_right: [r3(rightA), rightDx], u_trip: [r3(tripA), tripDx], u_map: [panel.map ? 1 : 0, r3(1 - panel.trip)], u_dx: [dx],
    };
    const wing = (side, rect, a, c, sa, sc, red, fade, power) => ({ u_rect: [rect.x, rect.y, rect.w, rect.h], u_bright: [bright], u_side: [side],
        u_fade: [r3(fade)], u_val: [a, c, sa, sc], u_red: [red], u_power: power });
    const frac = (v, lo, hi) => (num(v) ? r3(clamp((v - lo) / (hi - lo), 0, 1)) : -1);
    const tank = num(get('tankLitres')) && get('tankLitres') > 0 ? get('tankLitres') : 46;
    const fuel = frac(t.fuelL, 0, tank);
    const lowFuel = (num(t.rangeKm) && t.rangeKm < C.GAUGE.fuel.reserveKm) || (fuel >= 0 && fuel < C.GAUGE.fuel.low);
    U.wingL = wing(-1, R.WING_L, frac(num(t.coolant) ? toF(t.coolant) : null, 100, 265), fuel, 0, lowFuel ? 1 : 0, 0.8, 1, [0, 0]);
    U.wingR = wing(1, R.WING_R, frac(num(t.oil) ? toF(t.oil) : null, 100, 320), frac(t.soc, 0, 100), St.oilLevel(t.oil), 0,
        r3((toF(C.GAUGE.oil.hot) - 100) / 220), rightA, num(t.evPower) ? [r3(clamp(t.evPower / 100, -1, 1)), 1] : [0, 0]);
    const a = num(input.rpm) ? R.degOf(input.rpm) * Math.PI / 180 : null;
    U.ring = {
        u_rect: [R.RECT.x, R.RECT.y, R.RECT.w, R.RECT.h], u_bright: [bright], u_dx: [dx], u_gearWin: gearWin,
        u_needle: a === null ? [0, 0] : [Math.round(Math.sin(a) * 1e4) / 1e4, Math.round(-Math.cos(a) * 1e4) / 1e4],
        u_glow: [r3(glow.green), r3(glow.red), r3(Math.max(glow.halo, glow.haloGreen)), r3(glow.wedge)],
        u_halo: glow.haloGreen > 0 ? [0.133, 1, 0.4] : [1, 0.102, 0.102],
    };
    const spd = Fm.speed(num(t.speed) ? t.speed / KM : null, get('speedCal'));
    const list = cells(spd, 94, 286, 960, -2).slice(0, 3);
    while (list.length < 3) list.push(null);
    list.push(cells(gearText(t), 84, 416, 996, 0)[0] || null);
    const flat = (k, p) => list.reduce((o, c) => o.concat((c ? c[k] : [0, 0, 0, 0]).map((v) => Math.round(v * p) / p)), []);
    const plate = { crit: [0.902, 0.110, 0.110, 84], hot: [0.961, 0.620, 0.043, 84], ev: [0.133, 0.784, 0.361, 24] }[b.kind] || [0, 0, 0, 0];
    U.well = { u_rect: [WELL.x, WELL.y, WELL.w, WELL.h], u_bright: [bright], u_dst: flat('dst', 100), u_src: flat('src', 1e5),
        u_aa: [edge(94), edge(84)], u_badge: plate };

    const at = { ring: dx, right: rightDx, trip: tripDx }, alpha = { ring: 1, right: rightA, trip: tripA };
    const put = (name, text, colour, x) => {
        const l = TEXT[name], k = l.rides ? alpha[l.rides] : 1, c = rgba(colour);
        const fade = name === 'clockLeft' ? s : k;
        X[name] = { text: fade > 0.01 ? text : '', color: [c[0] * bright, c[1] * bright, c[2] * bright, r3(fade)], x: (x === undefined ? l.x : x) + (l.rides ? at[l.rides] : 0) };
    };
    const DIM = '#5b6675', shade = (v, on) => (v === Fm.DASH || v === '--:--' || v === '-:--' ? DIM : on);
    const after = (name, text, gap) => TEXT[name].x + F.width(FACE, text, TEXT[name].cap, TEXT[name].spacing) + gap;
    const amb = num(t.outside) ? String(Math.round(toF(t.outside))) : Fm.DASH, clock = Fm.clock(t.clock, get('clock24') !== false);
    put('ambient', amb, shade(amb, '#d9e2ec')); put('ambientUnit', '°F', '#9fb0c2');
    put('clockLeft', clock, shade(clock, '#aeb8c4')); put('clock', clock, shade(clock, '#d9e2ec'));
    // the electric range: only on a car that reports a battery
    const hybrid = num(t.soc) || num(t.evRangeKm);
    const ev = num(t.evRangeKm) ? Math.round(t.evRangeKm / KM) + ' mi' : Fm.DASH;
    put('evLabel', hybrid ? 'ELECTRIC' : '', '#8b97a6'); put('evRange', hybrid ? ev : '', shade(ev, '#e8eef5'));
    put('power', num(t.evPower) ? (t.evPower < -0.5 ? 'REGEN' : t.evPower > 0.5 ? 'POWER' : '') : '', '#8b97a6');
    put('mph', 'MPH', '#d0dae5');
    ['P', 'R', 'N'].forEach((g) => put('gear' + g, g, t.stage === g ? '#ffffff' : '#3a424d'));
    put('badge', b.text, b.kind === 'crit' ? '#ffffff' : '#120b03');
    put('lapStart', input.lapRunning ? '■ Stop' : '▲ Start', '#d6e0ea'); put('lap', input.lap, '#ffffff'); put('lapReset', '▼ Reset', '#c3cfdc');
    put('demo', input.demo ? 'DEMO' : '', '#f58b1f');
    put('tiresTitle', 'TIRES', '#8b97a6'); put('tiresUnit', 'psi / °F', '#637080'); put('tripTitle', 'THIS TRIP', '#8b97a6');
    const tp = t.tyreP || {}, tt = t.tyreT || {}, tg = t.tyreTarget || {};
    TYRES.forEach((c) => {
        const k = c[0], v = num(tp[k]) ? String(Math.round(tp[k] * 14.5038)) : Fm.DASH, d = num(tt[k]) ? Math.round(toF(tt[k])) + '°' : Fm.DASH;
        put('p' + k, v, num(tp[k]) && num(tg[k]) && tp[k] < tg[k] - 0.3 ? '#f59e0b' : shade(v, '#e8eef5'));
        put('t' + k, d, shade(d, '#7c8a9b'));
    });
    const vals = { Mpg: [num(t.consumption) && t.consumption > 0 ? Fm.dec1(235.214583 / t.consumption) : Fm.DASH, 'mpg'], Dist: [num(t.tripKm) ? Fm.int(t.tripKm / KM) : Fm.DASH, 'mi'],
        Avg: [num(t.avgSpeed) ? Fm.int(t.avgSpeed / KM) : Fm.DASH, 'mph'], Time: [Fm.duration(t.tripMin), 'h'] };
    STATS.forEach((c) => {
        const v = vals[c[0]], n = 's' + c[0];
        put(n + 'Label', c[1], '#6f7d8f'); put(n, v[0], shade(v[0], '#e8eef5')); put(n + 'Unit', v[1], '#7d8b9e', after(n, v[0], 7));
    });
    return { uniforms: U, texts: X, bright, move: { wingR: R.WING_R.x + rightDx, ring: R.RECT.x + dx, well: WELL.x + dx } };
}

const TEXT = {};
TEXTS.forEach((t) => { TEXT[t.name] = t; });

module.exports = {
    id: 'ring', SETTINGS, EFFECTS, TEXTS, TEXT, FACES: { ring: FACE }, build, cells, gearText,
    shaders: () => ({ background: SH.background(), ring: SH.ring(), well: SH.well(), wing: SH.wing() }),
    sheetSize: (e) => (e.sheet === 'dial' ? R.SHEET : e.rect),
    art: { dial: S.dial, left: S.left, right: S.right },
};
