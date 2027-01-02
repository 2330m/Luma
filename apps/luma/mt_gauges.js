'use strict';
/**
 * mt_gauges.js - iD7 Track's gauges, apart from how they look: a value, its place on its scale and its level. Pure, Node 8.
 *
 *   gauge(id, s)         { label, text, unit, at (0..1, null: not known), from, scale, level }: from where the bar grows; level 1 amber, 2 red
 *   zoneOf(id)           where its scale is red or blue
 *   bounded(signals)     the same signals, each inside of the range it can have; what is no number is not known
 */
const Ax = require('./mt_apex_state');
const C = require('./mt_config');
const Vs = require('./mt_vista_state');

const num = (v) => typeof v === 'number' && isFinite(v);
const GAUGES = ['coolant', 'oil', 'boost', 'fuel', 'battery', 'power'], CORNERS = GAUGES.slice(0, 5);
const RED = '#ff3b30', AMBER = '#fbb024', GREEN = '#5ee6b0', DIM = '#97a3b5';
const part = (v, a, b) => (num(v) ? Math.max(0, Math.min(1, (v - a) / (b - a))) : null);
function gauge(id, s) {
    switch (id) {
        case 'coolant': return { label: 'COOLANT', text: Ax.show(s.coolantTempF, ''), unit: ' °F', at: part(s.coolantTempF, 160, 260), from: 0, scale: ['160', '210', '260'], level: Ax.waterLevel(s.coolantTempF) };
        case 'oil': return { label: 'OIL', text: Ax.show(s.oilTempF, ''), unit: ' °F', at: part(s.oilTempF, 120, 300), from: 0, scale: ['120', '210', '300'], level: Ax.oilLevel(s.oilTempF) };
        case 'boost': return { label: 'BOOST', text: Ax.show(s.boostPsi, '', 1), unit: ' psi', at: part(s.boostPsi, 0, 30), from: 0, scale: ['0', '15', '30'], level: 0 };
        case 'fuel': return { label: 'FUEL', text: Ax.show(s.fuelPct, ''), unit: ' %', at: part(s.fuelPct, 0, 100), from: 0, scale: ['0', '1/2', '1'], level: num(s.fuelPct) && s.fuelPct < C.GAUGE.fuel.low * 100 ? 1 : 0 };
        case 'battery': return { label: 'BATTERY', text: Ax.show(s.battSocPct, ''), unit: ' %', at: part(s.battSocPct, 0, 100), from: 0, scale: ['0', '1/2', '1'], level: 0 };
        default: { const v = num(s.ePowerPct) ? Math.max(-100, Math.min(100, Math.round(s.ePowerPct))) : null; return { label: 'E-POWER', text: v === null ? Vs.drive(null)[0] : String(v), unit: ' %', at: part(v, -100, 100), from: 0.5, scale: ['-100', '0', '100'], level: 0, back: v !== null && v < 0 }; }
    }
}
/** The range a value can have. Past it, its end; NaN, Infinity and anything that is no number are not known (a dash), never a number of our own. */
const PSI = 14.5038, F0 = (c) => c * 9 / 5 + 32;
const LIMITS = { speedMph: [0, 200], rpm: [0, 8000], coolantTempF: [F0(-40), F0(150)], oilTempF: [F0(-40), F0(180)], boostPsi: [-PSI, 3 * PSI], battSocPct: [0, 100], fuelPct: [0, 100], fuelRangeMi: [0, 999], tripMpg: [0, 999], tripMi: [0, 9999], gLat: [-1.5, 1.5], gLon: [-1.5, 1.5] };
const TIRE = { psi: [0, 6 * PSI], temp: [F0(-40), F0(150)] };
const within = (v, r) => (num(v) ? Math.max(r[0], Math.min(r[1], v)) : null);
const BOUND = Object.keys(LIMITS).map((k) => [k, LIMITS[k][0], LIMITS[k][1]]), DONE = new WeakSet();
/** What it has handed out comes back as it is: a picture is made in several steps, and each asks for it. */
function bounded(s) {
    if (DONE.has(s)) return s;
    const o = Object.assign({}, s); for (let i = 0; i < BOUND.length; i++) { const q = BOUND[i], v = s[q[0]]; o[q[0]] = num(v) ? (v < q[1] ? q[1] : v > q[2] ? q[2] : v) : null; }
    if (s.tpms) { o.tpms = {}; Object.keys(s.tpms).forEach((k) => { const w = s.tpms[k]; o.tpms[k] = w && typeof w === 'object' ? Object.assign({}, w, { psi: within(w.psi, TIRE.psi), temp: within(w.temp, TIRE.temp) }) : w; }); }
    if (s.limit) o.limit = num(s.limit.value) ? Object.assign({}, s.limit, { value: within(s.limit.value, [0, 200]) }) : null;
    if (s.media && s.media.progress !== undefined) o.media = Object.assign({}, s.media, { progress: within(s.media.progress, [0, 1]) });
    DONE.add(o); return o;
}
/** The ends of a corner's scale that are coloured: up to where it is red (below 0: blue, cold), and from where on it is red (2: nowhere). */
function zoneOf(id) {
    if (id === 'fuel') return [C.GAUGE.fuel.low, 2];
    if (id === 'oil') return [-0.125, part(F0(C.GAUGE.oil.crit), 120, 300)];
    return [0, id === 'coolant' ? part(F0(C.GAUGE.coolant.crit), 160, 260) : 2];
}

/** The revs as the car last sent them (newest), for a warning: the needle, s.rpm, is a step behind them. */
const newest = (s) => (s.newest === undefined ? s.rpm : s.newest);

module.exports = { newest, GAUGES, CORNERS, RED, AMBER, GREEN, DIM, LIMITS, TIRE, within, bounded, zoneOf, gauge };
