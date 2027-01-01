'use strict';
/**
 * mt_boomerang_state.js - what the iD7 Track design shows, apart from how it looks (mt_boomerang.js): a widget at each side of the gear and the speed,
 * two corner gauges, and the driver's choices. Pure, Node 8. A value the car does not send is a dash, never a number.
 *
 *   configOf(get, right)   the choices, each one checked; right: the widget the BC button has put at the right, or null. Nothing stands at both sides
 *   Sides                  the BC button's steps through the right side's widgets
 */
const Bt = require('./mt_gauges');
const Ax = require('./mt_apex_state');
const Gs = require('./mt_shared');
const Power = require('./mt_power');
const Fm = require('./mt_format');
const Vs = require('./mt_vista_state');

const WIDGETS = ['scales', 'tires', 'g', 'trip', 'setup', 'cell', 'values', 'media', 'map', 'none'];
const GAUGES = Bt.GAUGES.concat('mpg'), CORNERS = Bt.CORNERS, TOPS = ['emblem', 'luma', 'drive', 'range', 'clock', 'mode', 'none'], ARCS = ['revs', 'speed', 'edrive'], BIG = ['gear', 'speed'];
const FILLS = { white: ['White', '#7f7f7d', '#e4e4e1'], blue: ['Blue', '#2f7fd6', '#8fd0ff'], amber: ['Amber', '#c9781a', '#ffd48a'], red: ['Red', '#b5262b', '#ff9a94'], green: ['Green', '#1f9a68', '#9df5cf'], violet: ['Violet', '#7049d0', '#d3c3ff'] };
const NEEDLES = { red: ['Red', '#e81c1f'], white: ['White', '#ffffff'], amber: ['Amber', '#ffb02e'], blue: ['Blue', '#38bdf8'] };
/** The wings' glass: [its name, its light, its edge]; match: in the brackets' own colour. */
const WINGS = { grey: ['Grey', '#1a1b1c', '#b2b4b6'], black: ['Black', '#000000', '#7b828e'], blue: ['Blue', '#0d2140', '#6aa6e8'], red: ['Red', '#330d12', '#d98288'], green: ['Green', '#0a2b20', '#6fc7a5'], violet: ['Violet', '#1f1640', '#a896e0'], amber: ['Amber', '#30200a', '#d9ab6a'], match: ['Same as the boomerang', null, null] };
/** The light on the floor under them. */
const FLOORS = { match: 'Same as the boomerang', white: 'White', none: 'Off' };
/** How much of BMW's own strip at the foot stays: all; without the street and the driving mode; without the electric range as well. */
const STRIPS = { all: 'Everything', clean: 'No street, no mode', least: 'Fuel, clock, gear, outside' };
/** How long the map's side waits for a phone, before another widget takes it. */
const WAIT_MS = 120000;
/** How long a map that was lost has to be there again before it takes its place back: from its own card, and from another widget. */
const BACK_MS = 3000, BACK_OTHER_MS = 30000;
/** The switch of each widget: off, it stands nowhere, and the BC button passes it over. */
const SWITCH = { scales: 'bmrOnScales', tires: 'bmrOnTires', g: 'bmrOnG', trip: 'bmrOnTrip', setup: 'bmrOnSetup', cell: 'bmrOnCell', values: 'bmrOnValues', media: 'bmrOnMedia', map: 'bmrOnMap' };
const KEYS = ['bmrL', 'bmrL1', 'bmrL2', 'bmrR', 'bmrR1', 'bmrR2', 'bmrCornerL', 'bmrCornerR', 'bmrArc', 'bmrBig', 'bmrFill', 'bmrNeedle', 'bmrFoot', 'bmrNumbers', 'bmrLimit', 'bmrTop', 'bmrRail', 'bmrFlipG', 'bmrWing', 'bmrFloor', 'bmrTails', 'bmrBars', 'bmrShade', 'bmrShift', 'bmrPure', 'bmrStrip', 'bmrGear', 'bmrGRange', 'bmrCount', 'bmrWait', 'bmrMessages'].concat(Object.keys(SWITCH).map((k) => SWITCH[k]));
const READS = KEYS.concat('_petrol', '_bmrLast');
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** Brackets' gauges, and the average use on a scale that runs down, as BMW's does. */
function gauge(id, s) {
    if (id !== 'mpg') return Bt.gauge(id, s);
    const v = s.tripMpg, on = typeof v === 'number' && isFinite(v); return { label: 'AVERAGE', text: Ax.show(v, '', 1), unit: ' mpg', at: on ? Math.max(0, Math.min(1, 1 - v / 50)) : null, from: 0, scale: ['50', '25', '0'], level: 0 };
}
const zoneOf = (id) => (id === 'mpg' ? [0, 2] : Bt.zoneOf(id));
/** The widgets that are switched on, in the BC button's order. A petrol car has no battery to show. */
const enabled = (get) => WIDGETS.filter((w) => w !== 'none' && get(SWITCH[w]) !== false && !(w === 'cell' && get('_petrol') === true));
/** What stands at a side when its own widget cannot: the first one there is that the other side has not (scales may stand at both). */
const REST = { left: ['tires', 'trip', 'scales', 'setup', 'cell', 'values', 'media', 'g'], right: ['scales', 'tires', 'trip', 'setup', 'cell', 'values', 'media', 'g'] };
const instead = (side, use, other) => REST[side].filter((w) => use.indexOf(w) >= 0 && (w !== other || w === 'scales'))[0] || 'none';
/** The first of a list that is not taken. */
const free = (list, taken) => list.filter((x) => taken.indexOf(x) < 0)[0];
/** The same widget never stands at both sides: the side that was changed last keeps it (`_bmrLast`), the other one shows something else meanwhile. */
function configOf(get, right) {
    // asked for several times a tick, and nearly always the same: made again only when one of the choices it comes from is another
    let m = null; const v = READS.map((k) => get(k)); v.push(right || null);
    for (let i = 0; i < made.length && !m; i++) if (made[i].v.every((x, j) => x === v[j])) m = made[i];
    if (!m) { m = { v, cfg: Object.freeze(make(get, right)) }; made.unshift(m); if (made.length > 4) made.pop(); }
    return m.cfg;
}
const made = [];
function make(get, right) {
    const pick = (list, k, d) => (list.indexOf(get(k)) >= 0 ? get(k) : d), petrol = get('_petrol') === true, key = (o, k, d) => (own(o, get(k)) ? get(k) : d);
    const use = enabled(get), off = (w) => w !== 'none' && use.indexOf(w) < 0;
    let left = pick(WIDGETS, 'bmrL', 'tires'), r = right || pick(WIDGETS, 'bmrR', 'scales');
    if (off(r)) r = instead('right', use, left); if (off(left)) left = instead('left', use, r);
    if (r === left && r !== 'none' && r !== 'scales') { if (get('_bmrLast') === 'L') r = instead('right', use, left); else left = instead('left', use, r); }
    let g = [pick(GAUGES, 'bmrL1', 'battery'), pick(GAUGES, 'bmrL2', 'power'), pick(GAUGES, 'bmrR1', 'coolant'), pick(GAUGES, 'bmrR2', 'boost'), pick(CORNERS, 'bmrCornerL', 'fuel'), pick(CORNERS, 'bmrCornerR', 'oil')];
    // a petrol car's electric gauges give their places to others; and with scales at both sides no gauge stands twice
    if (petrol) g = Power.swap(g, ['battery', 'power'], ['oil', 'fuel', 'coolant', 'boost']).map((x, i) => (x === 'none' ? ['coolant', 'boost', 'oil', 'fuel', 'fuel', 'oil'][i] : x));
    const all = petrol ? ['coolant', 'boost', 'oil', 'fuel', 'mpg'] : GAUGES, twice = (i, taken) => { if (taken.indexOf(g[i]) >= 0) g[i] = free(all, taken.concat(g[4], g[5])) || free(all, taken) || g[i]; };
    twice(1, [g[0]]); twice(2, left === 'scales' ? [g[0], g[1]] : []); twice(3, (left === 'scales' ? [g[0], g[1]] : []).concat(g[2]));
    // the right side has room for a third scale: a value that nothing else shows, if there is one
    const more = r === 'scales' && get('bmrCount') !== 'two' ? free((petrol ? ['mpg', 'oil', 'coolant', 'boost', 'fuel'] : ['battery', 'mpg', 'oil', 'power', 'coolant', 'boost', 'fuel']), [g[2], g[3], g[4], g[5]].concat(left === 'scales' ? [g[0], g[1]] : [])) : undefined;
    return { left, right: r, l: [g[0], g[1]], r: more ? [g[2], g[3], more] : [g[2], g[3]], corners: [g[4], g[5]], arc: petrol && get('bmrArc') === 'edrive' ? 'revs' : pick(ARCS, 'bmrArc', 'revs'), big: pick(BIG, 'bmrBig', 'gear'), fill: key(FILLS, 'bmrFill', 'white'), needle: key(NEEDLES, 'bmrNeedle', 'red'),
        foot: get('bmrFoot') !== false, numbers: get('bmrNumbers') === true, limit: get('bmrLimit') !== false, top: pick(TOPS, 'bmrTop', 'emblem'), rail: get('bmrRail') === true, flip: get('bmrFlipG') === true, petrol, use, wing: key(WINGS, 'bmrWing', 'grey'), floor: key(FLOORS, 'bmrFloor', 'match'), tails: get('bmrTails') !== false, bars: get('bmrBars') !== false, shade: get('bmrShade') !== false, shift: get('bmrShift') !== false, pure: get('bmrPure') === true, strip: key(STRIPS, 'bmrStrip', 'all'), gear: pick(['one', 'sport', 'small'], 'bmrGear', 'small'), gFull: get('bmrGRange') === '1.2' ? 1.2 : 0.6 };
}
/** Which side has the phone's map: 'left', 'right' or null. */
const mapSide = (cfg) => (cfg.left === 'map' ? 'left' : cfg.right === 'map' ? 'right' : null);
/** What the settings reader gives beside the settings (mt_engine.js): '_bmrR' the widget the BC button put at the right, '_bmrLive' whether the phone's map is there. */
const wantOf = (get) => configOf(get, get('_bmrR') || null), shownOf = (get) => shownCfg(wantOf(get), get('_bmrLive') === true, get('_bmrWait') === true);
/** The choices as they can be shown: a map that is not there leaves its side to something else. */
function shownCfg(cfg, live, wait) {
    const side = mapSide(cfg); if (!side || live) return cfg;
    if (wait) return Object.assign({}, cfg, { [side]: 'wait' });      // the phone may still come: its place says so meanwhile
    return Object.assign({}, cfg, { [side]: instead(side, cfg.use, side === 'left' ? cfg.right : cfg.left) });
}
/**
 * The car's values as far as this page can show them: a sensor's last digits run all the time, and each of them made a whole new view that looked like the one
 * before. What a value is rounded to here is never coarser than what stands on the panel; one that nothing shows only says whether it is there.
 */
function seen(t, cfg, limit, cal) {
    const num = (v) => typeof v === 'number' && isFinite(v), has = (w) => cfg.left === w || cfg.right === w, all = has('values'), scale = (id) => all || cfg.corners.indexOf(id) >= 0 || (cfg.left === 'scales' && cfg.l.indexOf(id) >= 0) || (cfg.right === 'scales' && cfg.r.indexOf(id) >= 0);
    const step = (v, n, on) => (!num(v) ? v : on ? Math.round(v * n) : 0), mph = num(t.speed) ? t.speed / 1.609344 : null;
    return Object.assign({}, t, { rpm: 0, clock: cfg.rail || cfg.top === 'clock' ? t.clock : null, boost: step(t.boost, 290.075, scale('boost')),      // a twentieth of a psi
        oil: step(t.oil, 10, true), coolant: step(t.coolant, 10, true), fuelL: step(t.fuelL, 20, true),
        evPower: step(t.evPower, 2, scale('power') || cfg.top === 'drive' || has('cell')), gLat: step(t.gLat, 250, has('g')), gLon: step(t.gLon, 250, has('g')),
        speed: cfg.arc === 'speed' || mph === null ? t.speed : Fm.speed(mph, cal) + (Vs.tooFast({ limit, speedMph: mph }) ? '!' : '') });
}
/** Four values that nothing else on this page shows. */
function spare(cfg, s) {
    const seen = cfg.corners.concat(cfg.left === 'scales' ? cfg.l : [], cfg.right === 'scales' ? cfg.r : []), show = Ax.show;
    const out = (cfg.petrol ? ['oil', 'coolant', 'boost', 'fuel'] : ['battery', 'power', 'oil', 'coolant', 'boost', 'fuel']).filter((k) => seen.indexOf(k) < 0).map((k) => gauge(k, s));
    const more = cfg.left === 'trip' || cfg.right === 'trip' ? [] : [['TRIP', show(s.tripMi, '', 1), ' mi'], ['AVERAGE', show(s.tripMpg, '', 1), ' mpg']];
    more.push(['AVG SPEED', show(s.tripAvgMph, ''), ' mph'], ['MILEAGE', show(s.odoMi, ''), ' mi'], ['IN THE TANK', show(s.fuelGal, '', 1), ' gal']); if (!cfg.rail) more.push(['OUTSIDE', show(s.ambientF, ''), ' °F']);
    return out.concat(more.map((m) => ({ label: m[0], text: m[1], unit: m[2], level: 0 }))).slice(0, 4);
}

/**
 * The drive as BMW's setup list looks: four rows of [word, how many steps, of how many]. Only what the car really says: its driving mode, the gearbox's
 * program, whether the engine runs, the tires. (Its separate settings for engine, dampers, steering and brakes are in no signal known so far.)
 */
function setup(s) {
    const DASH = Ax.show(null, ''), mode = Gs.resolveBadge(s.mode).label, at = levelOf(s.slot), g = /^[PRN]$/.test(s.gear) ? s.gear : s.gear === DASH ? '' : s.gear.charAt(0);
    const gear = { P: ['PARK', 1], R: ['REVERSE', 1], N: ['NEUTRAL', 1], D: ['DRIVE', 1], S: ['SPORT', 2], M: ['MANUAL', 3] }[g] || [DASH, 0], on = typeof s.rpm === 'number' ? s.rpm > 0 : null;
    const W = s.tpms ? ['fl', 'fr', 'rl', 'rr'].map((k) => s.tpms[k]) : [], known = W.length > 0 && W.every((w) => w && typeof w.psi === 'number'), low = W.some((w) => w && Ax.tireLevel(w) > 0);
    return [[mode, at, 3], [gear[0], gear[1], 3], [on === null ? DASH : on ? 'ENGINE ON' : 'ENGINE OFF', on === null ? 0 : on ? 2 : 1, 2], [low ? 'TIRE LOW' : known ? 'TIRES OK' : DASH, low ? 1 : known ? 2 : 0, 2]];
}

/** What drives the car now, in a word: only what the car says of its engine and its electric motor. '' : nothing heard. */
function driveOf(s) {
    if (typeof s.rpm !== 'number') return ''; const p = s.ePowerPct, known = typeof p === 'number';
    return s.rpm > 0 ? (known && p >= 2 ? 'ENGINE + ELECTRIC' : 'ENGINE') : known ? (p <= -2 ? 'CHARGING' : 'ELECTRIC') : 'ENGINE OFF';
}

class Sides {
    constructor(get) { this.get = get; this.at = null; this.live = false; this.last = 'R'; this.waiting = false; this.since = null; this.lostAt = null; this.rawSince = null; this.lost = 0; this.side = undefined; }
    reset() { this.at = null; this.live = false; this.lostAt = this.rawSince = this.since = null; }
    /** What the engine hears of the phone's map, every tick: whether it is in its place and drawn. `live` is what the page may show of it. */
    hear(raw, now) {
        if (mapSide(this.cfg()) !== this.side) this.await(now);
        if (!raw) { this.rawSince = null; if (this.live) { this.live = false; this.lostAt = now; this.lost++; } }
        else {
            if (this.rawSince === null || now < this.rawSince) this.rawSince = now;
            // the first time at once; a map that was lost has to stand still for a while, or its place would change hands with every gap in the phone's stream
            const need = this.lostAt === null || now < this.lostAt ? 0 : this.get('bmrWait') === 'other' ? BACK_OTHER_MS : BACK_MS;
            if (now - this.rawSince >= need) this.live = true;
        }
        return this.await(now);
    }
    /**
     * Whether the map's side says that it waits for the phone: from when the map is first wanted, or from when it was lost, WAIT_MS at most. A place that is the map's
     * is not given to another widget for less: tires that come and go with the phone's stream are worse than a card that stands still.
     */
    await(now) {
        const side = mapSide(this.cfg()); if (side !== this.side) { this.side = side; this.since = this.lostAt = this.rawSince = null; this.live = false; }      // chosen anew
        if (side === null) { this.since = this.lostAt = this.rawSince = null; this.live = false; return (this.waiting = false); }
        if (this.since === null || now < this.since) this.since = now;
        const from = this.lostAt === null || now < this.lostAt ? this.since : Math.max(this.since, this.lostAt);
        return (this.waiting = !this.live && this.get('bmrWait') !== 'other' && now - from < WAIT_MS);
    }
    cfg() { return configOf(this.get, this.at); }
    /** What the right side really shows: a map that is not there has given its place away. */
    get shown() { return shownCfg(this.cfg(), this.live, this.waiting).right; }
    /** What the left side really shows. */
    get shownLeft() { return shownCfg(this.cfg(), this.live, this.waiting).left; }
    /** The BC button: the next widget at the right, every one in turn but the one that the left shows, so that the left never changes with it; a map nobody sends is passed over too. */
    press(playing) {
        const c = this.cfg(), left = this.shownLeft, L = c.use.filter((w) => w !== left && (w !== 'map' || playing)); if (!L.length) return c.right;
        this.at = L[(L.indexOf(c.right) + 1) % L.length]; return this.at;
    }
    wantsMap(first, playing) { return mapSide(this.cfg()) !== null && !!playing; }
}

/** How sharp the driving mode sets the car, 1 to 3 (ECO PRO, COMFORT, SPORT); 0: no mode heard. */
const levelOf = (slot) => ({ ecopro: 1, comfort: 2, adaptive: 2, sport: 3, sportind: 3, sportplus: 3 }[slot] || 0);
module.exports = { WAIT_MS, BACK_MS, BACK_OTHER_MS, seen, STRIPS, driveOf, WINGS, FLOORS, levelOf, WIDGETS, SWITCH, enabled, GAUGES, CORNERS, TOPS, ARCS, BIG, FILLS, NEEDLES, KEYS, gauge, zoneOf, configOf, wantOf, shownOf, mapSide, shownCfg, spare, setup, Sides };
