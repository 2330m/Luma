'use strict';
/**
 * mt_brackets_state.js - what the Brackets design shows, apart from how it looks (mt_brackets.js): its choices, its gauges, and what goes where
 * so that no value stands on the cluster twice. Pure, Node 8. A value the car does not send is a dash, never a number.
 *
 *   configOf(get)        the driver's choices, each one checked; a petrol car's electric gauges have given their places to others
 *   gauge(id, s)         { label, text, unit, at (0..1, null: not known), from, scale, level }: from where the bar grows; level 1 amber, 2 red
 *   lowerOf(cfg, page)   [left, right]: the two boxes at the foot, without what the page shows already
 *   spare(cfg, s, n)     n values that no gauge shows, for the car's four callouts and the list on the right
 */
const Ax = require('./mt_apex_state');
const C = require('./mt_config');
const Power = require('./mt_power');
const Vs = require('./mt_vista_state');

const num = (v) => typeof v === 'number' && isFinite(v);
const CENTERS = ['vehicle', 'map', 'media', 'tpms', 'track'];
const GAUGES = ['coolant', 'oil', 'boost', 'fuel', 'battery', 'power'], CORNERS = GAUGES.slice(0, 5), LOWS = ['range', 'trip', 'tires', 'temps'], DIALS = ['g', 'power'], WINGS_L = ['bars', 'hybrid', 'eco'], WINGS_R = ['tires', 'g', 'values', 'power'], SHAPES = ['forged', 'carbon', 'curve', 'plain', 'boom', 'arc'];
const COLORS = { blue: ['Blue', '#38bdf8', '#1d5fe0'], ice: ['Ice', '#e8f4ff', '#7fa8d6'], amber: ['Amber', '#ffb02e', '#e06a00'], red: ['Red', '#ff5a4f', '#c8102e'], green: ['Green', '#34e39a', '#0a9a66'], violet: ['Violet', '#b79bff', '#6a3df0'] };
const RED = '#ff3b30', AMBER = '#fbb024', GREEN = '#5ee6b0', DIM = '#97a3b5';
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function configOf(get) {
    const pick = (list, k, d) => (list.indexOf(get(k)) >= 0 ? get(k) : d), petrol = get('_petrol') === true;
    const ids = [pick(GAUGES, 'brkBar1', 'coolant'), pick(GAUGES, 'brkBar2', 'boost'), pick(CORNERS, 'brkCornerL', 'fuel'), pick(CORNERS, 'brkCornerR', 'oil')];
    return { gauges: petrol ? Power.swap(ids, ['battery', 'power'], ['fuel', 'oil', 'coolant', 'boost']).map((g, i) => (g === 'none' ? ['coolant', 'boost', 'fuel', 'oil'][i] : g)) : ids, shape: pick(SHAPES, 'brkShape', 'forged'), center: pick(CENTERS, 'brkCenter', 'vehicle'),
        left: pick(LOWS, 'brkLowL', 'range'), right: pick(LOWS, 'brkLowR', 'trip'), trackL: petrol && get('brkTrackL') === 'hybrid' ? 'eco' : pick(WINGS_L, 'brkTrackL', 'bars'), trackR: petrol && get('brkTrackR') === 'power' ? 'tires' : pick(WINGS_R, 'brkTrackR', 'tires'), dial: petrol ? 'g' : pick(DIALS, 'brkDial', 'g'), flip: get('brkFlipG') === true, color: own(COLORS, get('brkColor')) ? get('brkColor') : 'blue',
        glow: get('brkGlow') !== false, sport: get('brkSport') === true, limit: get('brkLimit') !== false, cover: get('brkCover') !== false, petrol };
}
/** [light, deep]: amber in a sporty mode unless that is switched off. */
const toneOf = (cfg, mode) => (cfg.sport && Ax.SPORT_MODES.indexOf(mode) >= 0 ? COLORS.amber : COLORS[cfg.color]).slice(1);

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
/** The tires' page and the list beside the song have the tires already: there a box chosen for them has something else. */
function lowerOf(cfg, page) {
    const shown = page === 'track' ? (cfg.trackR === 'tires' ? ['tires'] : []).concat(cfg.trackL === 'eco' ? ['trip'] : []) : page === 'map' || page === 'vehicle' ? [] : ['tires'], next = (k, no) => [k, 'range', 'trip', 'temps'].filter((q) => shown.indexOf(q) < 0 && q !== no)[0], left = next(cfg.left);
    return [left, next(cfg.right, left)];
}
function spare(cfg, s, n, page) {
    const low = lowerOf(cfg, page), seen = cfg.gauges.concat(low.indexOf('temps') >= 0 ? ['oil', 'coolant'] : [], page === 'track' ? (cfg.trackL === 'hybrid' ? ['battery', 'power'] : []) : cfg.dial === 'power' && page !== 'media' && page !== 'map' ? ['power'] : []);
    const out = (cfg.petrol ? ['oil', 'coolant', 'boost', 'fuel'] : ['battery', 'power', 'oil', 'coolant', 'boost', 'fuel']).filter((k) => seen.indexOf(k) < 0).map((k) => gauge(k, s));
    const time = Vs.drive(s.tripMin), more = low.indexOf('trip') < 0 && !(page === 'track' && cfg.trackL === 'eco') ? [['TRIP', Vs.miles(s.tripMi), ' mi'], ['AVERAGE', Ax.show(s.tripMpg, '', 1), ' mpg'], ['TRIP TIME', time[0], time[1]]] : [];
    more.push(['OUTSIDE', Ax.show(s.ambientF, ''), ' °F'], ['MILEAGE', Ax.show(s.odoMi, ''), ' mi'], ['AVG SPEED', Ax.show(s.tripAvgMph, ''), ' mph'], ['IN THE TANK', Ax.show(s.fuelGal, '', 1), ' gal']); if (low.indexOf('range') < 0) more.push(['FUEL RANGE', Ax.show(s.fuelRangeMi, ''), ' mi']);
    return out.concat(more.map((m) => ({ label: m[0], text: m[1], unit: m[2], level: 0 }))).slice(0, n);
}

module.exports = { CENTERS, GAUGES, CORNERS, LOWS, DIALS, SHAPES, WINGS_L, WINGS_R, COLORS, RED, AMBER, GREEN, DIM, configOf, toneOf, gauge, lowerOf, spare };
