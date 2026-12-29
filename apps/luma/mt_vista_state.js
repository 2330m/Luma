'use strict';
/**
 * mt_vista_state.js - what the Vista design shows, apart from how it looks (mt_vista.js): its choices, its pages, what stands on the two
 * wings and in the pills. Pure, Node 8. A value the car does not send is a dash, never a number.
 *
 *   configOf(get)              the driver's choices, each one checked
 *   signalsOf(t, extra)        Apex's signals, and what only Vista shows: the drive's minutes, the speed limit
 *   shownOf(cfg, s, page)      { left, right }: what the wings show now. Only oil or coolant that is too hot and that nothing else on the
 *                              cluster shows changes the driver's choice; a tire does not (BMW warns of it, and it can stay low for days)
 */
const Gs = require('./mt_glass_state');
const Ax = require('./mt_apex_state');

const num = (v) => typeof v === 'number' && isFinite(v);
const CENTERS = ['map', 'media', 'tpms', 'trip', 'clean'];
const LEFTS = ['range', 'trip', 'tires'], RIGHTS = ['temps', 'trip', 'boost'], PILLS = ['range', 'mode', 'none'], FITS = ['native', 'fit', 'fill', 'inside'], BANNERS = ['pages', 'always', 'off'], INSETS = [0, 10, 20, 30, 40];
const COLORS = {
    bronze: { label: 'Bronze', edge: '#dfb898', light: '#f3d3ba' }, sapphire: { label: 'Sapphire', edge: '#5c9dff', light: '#a9ccff' }, emerald: { label: 'Emerald', edge: '#4fdca0', light: '#b4f5d6' },
    violet: { label: 'Violet', edge: '#b48cff', light: '#dccbff' }, ice: { label: 'Ice', edge: '#6fe3f5', light: '#c4f6fd' }, silver: { label: 'Silver', edge: '#cfd8e6', light: '#ffffff' },
};
const SPORT = { edge: '#60a5fa', light: '#a9ccff' };
const GREEN = '#7fbfa4', AMBER = '#fbb024', RED = '#ff5a50', EV = '#7dd3fc', REGEN = '#5eead4', FUEL = '#dcae8e', GRAY = '#a3aebc';
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function configOf(get) {
    const pick = (list, k) => (list.indexOf(get(k)) >= 0 ? get(k) : list[0]);
    return { center: pick(CENTERS, 'vistaCenter'), left: pick(LEFTS, 'vistaLeft'), right: pick(RIGHTS, 'vistaRight'), pill: pick(PILLS, 'vistaPill'), fit: pick(FITS, 'vistaMap'), banner: pick(BANNERS, 'vistaTurn'), inset: pick(INSETS, 'vistaInset'),
        color: own(COLORS, get('vistaColor')) ? get('vistaColor') : 'bronze', sport: get('vistaSport') !== false, limit: get('vistaLimit') !== false, cover: get('vistaCover') !== false, petrol: get('_petrol') === true };
}
/** The wings' colour now: blue in a sporty mode unless that is switched off. mode: the driving mode's slot (mt_modes.js). */
const toneOf = (cfg, mode) => (cfg.sport && Ax.SPORT_MODES.indexOf(mode) >= 0 ? SPORT : COLORS[cfg.color]);

const psiOf = (bar) => (num(bar) ? bar * 14.5038 : null);
function signalsOf(t, o) { const W = t.tyreTarget; return Object.assign(Ax.signalsOf(t, o), { targets: W ? ['FL', 'FR', 'RL', 'RR'].map((k) => psiOf(W[k])) : null, tripMin: num(t.tripMin) && t.tripMin >= 0 ? t.tripMin : null, slot: t.mode || null, fuelGal: num(t.fuelL) ? t.fuelL / 3.785412 : null, limit: o.limit || null, open: t.doors || [] }); }

const wheels = (s) => (s.tpms ? [s.tpms.fl, s.tpms.fr, s.tpms.rl, s.tpms.rr] : [null, null, null, null]);
const worst = (s) => Math.max.apply(null, wheels(s).map((w) => (w ? w.level : 0)));
function shownOf(cfg, s) {
    const hot = Ax.oilLevel(s.oilTempF), water = Ax.waterLevel(s.coolantTempF);
    const temps = cfg.right !== 'temps' && (water > 0 || (hot > 0 && cfg.right !== 'boost'));
    return { left: cfg.left, right: temps ? 'temps' : cfg.right };
}

/** Under an hour '12 min', after that '1:12 h': [number, unit]. */
function drive(min) {
    if (!num(min)) return [Gs.DASH, ' min'];
    const m = Math.floor(min);
    return m < 60 ? [String(m), ' min'] : [Math.floor(m / 60) + ':' + (m % 60 < 10 ? '0' : '') + m % 60, ' h'];
}
const miles = (v) => Ax.show(v, '', num(v) && v < 99.95 ? 1 : 0);
const mmss = (s) => { if (!num(s) || s < 0) return Gs.DASH; const v = Math.floor(s), h = Math.floor(v / 3600), m = Math.floor(v / 60) % 60, two = (n) => (n < 10 ? '0' : '') + n; return h ? h + ':' + two(m) + ':' + two(v % 60) : m + ':' + two(v % 60); };

/** Faster than the sign says, by more than a little: 5 mph, or 8 km/h where the sign is in km/h. */
function tooFast(s) { const L = s.limit; return !!L && num(L.value) && num(s.speedMph) && (L.us ? s.speedMph > L.value + 5 : s.speedMph * 1.609344 > L.value + 8); }
/** The lanes at the turn, at most `room` of them, the ones to take among them: [{ a: the way it goes in degrees, on }]. */
function lanesOf(turn, room) {
    const L = turn && turn.lanes ? turn.lanes : [];
    if (L.length < 2) return [];
    const first = Math.max(0, L.findIndex((l) => l.on)), from = L.length <= room ? 0 : Math.max(0, Math.min(L.length - room, first - 1));
    return L.slice(from, from + room).map((l) => ({ a: Ax.arrowOf(l.way) || 0, on: !!l.on }));
}

module.exports = { CENTERS, LEFTS, RIGHTS, PILLS, FITS, BANNERS, INSETS, COLORS, SPORT, GREEN, AMBER, RED, EV, REGEN, FUEL, GRAY, configOf, toneOf, signalsOf, wheels, worst, shownOf, drive, miles, mmss, tooFast, lanesOf };
