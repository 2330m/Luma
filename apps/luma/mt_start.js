'use strict';
/**
 * mt_start.js - the start-up animation of iD8 Road View, Sport, Focus and Drive and iD7 M-Sport: out of the dark the badge, the lines, the glass and the gauges light up one after another,
 * the needles run up their scales and back to what the car says, then comes what stands at the foot and in the middle. Pure, Node 8.
 *
 *   frame(theme, view, ms, sweep) -> the view at ms after the start (never the one it was given changed)
 *   sweep(k) -> the needles k (0 to 1) of the way up, as the theme's needles() gives them, and withNeedles
 *
 * Once at the start, and only while the car stands: the moment it moves the engine shows the true picture (mt_engine.js, _start). Meanwhile every figure is the car's own: only the needles
 * run. The speed limit, the turn card, a warning's card and BMW's own windows are left as they are. Lettering comes at once, not faded: a fade would fight the watchdog's (mt_cluster.js).
 */
const END = 2500, UP = [800, 1600], DOWN = [1600, 2400];

/* when a layer begins to light up, and how long it takes: by its name, else by its shader, else as the widget in the middle */
const NAMES = { mark: [0, 400], word: [0, 400], badge: [0, 400], glassLR: [150, 650], glassLL: [150, 650], glassHL: [150, 750], glassHR: [150, 750], wing: [250, 600], tip: [420, 400] };
const KINDS = {
    ground: [100, 500], plain: [100, 500], flat: [100, 500], side: [100, 500], pane: [150, 650], scene: [100, 500], line: [250, 400], foot: [250, 400], rail: [250, 400], light: [400, 400], notch: [150, 400], glow: [700, 300],
    glass: [100, 650], gauge: [400, 400], tach: [400, 400], arc: [400, 400], sub: [650, 350], mini: [900, 400], flank: [700, 400], bars: [650, 350], ink: [1300, 300], icon: [1300, 300], trap: [1300, 300],
};
const WIDGET = [2000, 400], ALWAYS = ['turn', 'sign'];
/* when the lettering comes */
const TEXTS = [[/^(speed|unit|gear|demo|limit|far)$/, 0], [/^(unitL|unitR|unitE|overL|overR|wordL|wordR|name)$/, 700], [/^(second|secondUnit|speed2|unit2|ready)$/, 900], [/^(mode|clock|half|range|outside|soc|total|odo)/, 1350], [/^d[0-9]$/, 1100]], LAST = 2050;
const memo = {}, comes = (n) => { if (memo[n] === undefined) { const q = TEXTS.filter((t) => t[0].test(n))[0]; memo[n] = q ? q[1] : LAST; } return memo[n]; };

const part = (ms, at) => Math.max(0, Math.min(1, (ms - at[0]) / at[1])), soft = (x) => x * x * (3 - 2 * x), steps = (x) => Math.round(x * 32) / 32;
/** How far up the needles are: 0, 1 at the top, 0 again. */
const upAt = (ms) => (ms <= UP[1] ? soft(part(ms, [UP[0], UP[1] - UP[0]])) : 1 - soft(part(ms, [DOWN[0], DOWN[1] - DOWN[0]])));
const whenOf = (e) => NAMES[e.name] || KINDS[e.shader] || WIDGET;
/** The small gauges (fuel, oil, the battery) fill up while the needles run: only those whose one value is how full they are. */
const FILLS = ['sub', 'mini'], FILL = [1000, 1100];

function frame(theme, view, ms, sweep) {
    const U = Object.assign({}, view.uniforms), X = Object.assign({}, view.texts), up = upAt(ms), dark = [];
    if (up > 0) { const q = sweep(up).uniforms; Object.keys(q).forEach((k) => { if (q[k] !== view.uniforms[k]) U[k] = q[k]; }); }
    theme.EFFECTS.forEach((e) => {
        const u = U[e.name]; if (!u || !u.u_bright || ALWAYS.indexOf(e.name) >= 0) return;
        const lit = steps(soft(part(ms, whenOf(e)))), fill = FILLS.indexOf(e.shader) >= 0 && u.u_val && u.u_val[0] > 0 ? soft(part(ms, FILL)) : 1; if (lit === 1 && fill === 1) return;
        if (lit === 0 && e.z) dark.push(e.name);      // unlit it would be a black shape on what shows already; a ground stays, or BMW's gauges showed through
        U[e.name] = Object.assign({}, u, { u_bright: [u.u_bright[0] * lit] }, fill < 1 ? { u_val: [Math.round(u.u_val[0] * fill * 1000) / 1000].concat(u.u_val.slice(1)) } : {});
    });
    Object.keys(X).forEach((n) => { if (X[n].text && ms < comes(n)) X[n] = Object.assign({}, X[n], { text: '' }); });
    const out = Object.assign({}, view, { uniforms: U, texts: X, hide: (view.hide || []).concat(dark) }); delete out.base; delete out.only; return out;      // looked at whole
}

/** The top of each theme's scales: what the needles run up to. */
const TOPS = { mwing: [200, 8000], slant: [200, 8000], gallery: [160, 7000], id8drive: [140, 8000], msport: [200, 8000] };
const num = (v) => typeof v === 'number' && isFinite(v);
/** s and mph with the speed, the revs and the electric power k of the way from where they are to the top. What the car does not say has no needle. */
function towards(design, s, mph, k) { const T = TOPS[design], go = (v, top) => (num(v) ? v + (top - v) * k : v); return { s: Object.assign({}, s, { rpm: go(s.rpm, T[1]), ePowerPct: go(s.ePowerPct, 100) }), mph: go(mph, T[0]) }; }

module.exports = { END, TOPS, upAt, whenOf, comes, towards, frame, has: (design) => !!TOPS[design] };
