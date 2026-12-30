'use strict';
/**
 * mt_apex_state.js - what the Apex design shows, apart from how it looks (mt_apex.js): the seven rows on the right, the Default and Sport
 * layouts, the center's pages, the power flow. Pure, Node 8. A value the car does not send is a dash, never a number.
 *
 *   signalsOf(t, extra)        the shared signals (mt_shared.js), and what only Apex shows
 *   row(id, s)                 { label, parts: [[text, colour]], level: 0 | 1 amber | 2 red, kind }
 *   rowsOf(get), sportRows(had)  the seven chosen rows; the Sport layout for a car that has sent `had`
 *   power(s)                   what the engine and the motor are doing
 */
const C = require('./mt_config');
const Gs = require('./mt_shared');
const { swap } = require('./mt_power');

const num = (v) => typeof v === 'number' && isFinite(v);
const KM = 1.609344, PSI = 14.5038, DASH = Gs.DASH;
const OK = '#f8fafc', AMBER = '#f59e0b', RED = '#ff4a43', BLUE = '#38bdf8', TEAL = '#2dd4bf', GRAY = '#94a3b8';
const TIRE = { warmF: 160 };

const CENTERS = ['map', 'gear', 'speed', 'tpms', 'power', 'media'];
const ROW_IDS = ['oil', 'batt', 'evrange', 'epower', 'trip', 'odo', 'tires', 'coolant', 'boost', 'mpg', 'outside', 'turn', 'gforce', 'none'];
const ROW_KEYS = ['apexR1', 'apexR2', 'apexR3', 'apexR4', 'apexR5', 'apexR6', 'apexR7'];
const DEFAULT_ROWS = ['oil', 'batt', 'evrange', 'epower', 'trip', 'odo', 'tires'];
/** Sport: a row the car has never sent a value for gives its place to the one after it. */
const SPORT_ROWS = [['gforce', 'boost'], ['evrange', 'mpg'], ['oil'], ['outside'], ['epower', 'coolant'], ['batt', 'trip'], ['tires']];
const SPORT_MODES = ['sport', 'sportind', 'sportplus'];
/** What a row needs from the car (telemetry keys), for the Sport layout's choice. */
const NEEDS = { gforce: ['gLat', 'gLon'], evrange: ['evRangeKm'], epower: ['evPower'], batt: ['soc'] };

const LABEL = { oil: 'OIL TEMP', batt: 'BATTERY', evrange: 'ELECTRIC RANGE', epower: 'E-POWER', trip: 'TRIP', odo: 'ODOMETER', tires: 'TIRES', coolant: 'COOLANT',
    boost: 'BOOST', mpg: 'AVG MPG', outside: 'OUTSIDE', turn: 'NEXT TURN', gforce: 'G-FORCE', none: '' };

function sportRows(had) { return SPORT_ROWS.map((l) => l.filter((id, i) => i === l.length - 1 || !NEEDS[id] || NEEDS[id].every((k) => had[k]))[0]); }
function rowsOf(get) {
    const own = ROW_KEYS.map((k, i) => (ROW_IDS.indexOf(get(k)) >= 0 ? get(k) : DEFAULT_ROWS[i]));
    return get('_petrol') === true ? swap(own, ['batt', 'evrange', 'epower'], ['mpg', 'outside', 'turn', 'coolant', 'boost', 'oil', 'trip', 'tires', 'odo']) : own;
}

function signalsOf(t, o) {
    return Object.assign(Gs.signalsOf(t, o), { odoMi: num(t.odoKm) ? t.odoKm / KM : null, boostPsi: num(t.boost) ? t.boost * PSI : null,
        gLat: num(t.gLat) ? t.gLat : null, gLon: num(t.gLon) ? t.gLon : null, stage: t.stage || null, program: t.program || null, gearNo: num(t.gear) && t.gear >= 1 && t.gear <= 8 ? t.gear : null });
}
/** The gear alone, for the badge: '5', or P R N; D without a gear number is D; not known: a dash. */
const gearText = (s) => (s.stage === 'P' || s.stage === 'R' || s.stage === 'N' ? s.stage : s.stage === 'D' ? (s.gearNo === null ? 'D' : String(s.gearNo)) : DASH);
/** Which letter of the selector's strip is lit (0 P, 1 R, 2 N, 3 D or S, 4 M; -1 none), and what its fourth letter is. */
function selector(s) {
    const at = s.stage === 'D' ? (s.program === 'M' ? 4 : 3) : ['P', 'R', 'N'].indexOf(s.stage);
    return { at, letters: ['P', 'R', 'N', s.stage === 'D' && s.program === 'S' ? 'S' : 'D', 'M'] };
}

/** Oil that is too hot while no row shows it takes the first one. The coolant always stands at the top left. was: it did a moment ago (it goes back 3 degC under). */
function withWarning(rows, oilC, was) {
    const hot = num(oilC) && oilC >= C.GAUGE.oil.hot - (was ? 3 : 0) && rows.indexOf('oil') < 0;
    return { rows: hot ? ['oil'].concat(rows.slice(1)) : rows, on: hot };
}

const comma = (v, d) => v.toFixed(d || 0).replace(/\B(?=(\d{3})+(?!\d)(?=\.|$))/, ',');
const show = (v, unit, d) => (num(v) ? comma(v, d) + unit : DASH);
const level = (v, amber, red) => (!num(v) ? 0 : v >= red ? 2 : v >= amber ? 1 : 0);
const toF = (c) => c * 9 / 5 + 32;
const oilLevel = (f) => level(f, toF(C.GAUGE.oil.hot), toF(C.GAUGE.oil.crit)), waterLevel = (f) => level(f, toF(C.GAUGE.coolant.hot), toF(C.GAUGE.coolant.crit));
const TONE = [OK, AMBER, RED];
const tireLevel = (w) => (w ? w.level : 0);
/** '+22 %', '–18 %'; with a dash of its own when there is none. */
function signed(p) { if (!num(p)) return DASH; const r = Math.round(p); return (r > 0 ? '+' : r < 0 ? '–' : '') + Math.abs(r) + ' %'; }

function row(id, s) {
    const one = (text, lv, tone) => ({ kind: 'text', label: LABEL[id], level: lv || 0, parts: [[text, text === DASH ? GRAY : lv ? TONE[lv] : tone || OK]] });
    switch (id) {
        case 'oil': return one(show(s.oilTempF, ' °F'), oilLevel(s.oilTempF));
        case 'coolant': return one(show(s.coolantTempF, ' °F'), waterLevel(s.coolantTempF));
        case 'boost': return one(show(s.boostPsi, ' psi', 1));
        case 'batt': return one(show(s.battSocPct, ' %'), 0, BLUE);
        case 'evrange': return one(show(s.evRangeMi, ' mi'));
        case 'epower': return one(signed(s.ePowerPct), 0, num(s.ePowerPct) && Math.abs(Math.round(s.ePowerPct)) >= Gs.STILL ? (s.ePowerPct < 0 ? TEAL : BLUE) : OK);
        case 'mpg': return one(show(s.tripMpg, ' mpg', 1));
        case 'outside': return one(show(s.ambientF, ' °F'), 0, num(s.ambientF) && s.ambientF <= 37.4 ? BLUE : OK);
        case 'trip': return one(show(s.tripMi, ' mi', num(s.tripMi) && s.tripMi < 1000 ? 1 : 0));
        case 'odo': return one(show(s.odoMi, ' mi'));
        case 'tires': {
            const t = s.tpms || {}, w = [t.fl, t.fr, t.rl, t.rr], lv = w.map(tireLevel);
            return { kind: 'text', label: LABEL.tires, level: Math.max.apply(null, lv), parts: w.map((x, i) => [x && num(x.psi) ? String(Math.round(x.psi)) : DASH, x && num(x.psi) ? TONE[lv[i]] : GRAY]).concat([['psi', OK]]) };
        }
        case 'turn': {
            const n = s.turn, arrow = n ? arrowOf(n.icon) : null;
            const text = n ? [n.dist, n.road || (/^arrive/.test(n.icon) ? 'Arriving' : '')].filter(Boolean).join(' · ') : '';
            return { kind: 'turn', label: LABEL.turn, level: 0, arrow: text ? arrow : null, parts: [[text || 'No route', text ? OK : GRAY]] };
        }
        case 'gforce': {
            const on = num(s.gLat) && num(s.gLon), g = on ? Math.sqrt(s.gLat * s.gLat + s.gLon * s.gLon) : 0, hot = g >= 0.8;
            // the dot: right is to the right, up is accelerating; over 1.2 g it stays on the rim, in its direction
            return { kind: 'g', label: LABEL.gforce, level: 0, hot, dot: on ? [s.gLat / Math.max(1.2, g), 0 - s.gLon / Math.max(1.2, g)] : null, parts: [[on ? g.toFixed(2) + ' G' : DASH, !on ? GRAY : hot ? AMBER : OK]] };
        }
        default: return { kind: 'none', label: '', level: 0, parts: [] };
    }
}
/** The way a turn's arrow points, in degrees from straight on, right positive; null: a turn without an arrow of its own. */
const ARROW = { straight: 0, turnL: -90, turnR: 90, slightL: -45, slightR: 45, sharpL: -135, sharpR: 135, forkL: -30, forkR: 30, uturnL: -180, uturnR: 180 };
function arrowOf(icon) { return Object.prototype.hasOwnProperty.call(ARROW, icon) ? ARROW[icon] : null; }

/** What drives, from rpm, speed and the electric power alone. The car sends no more: charging by the engine and braking look the same. */
function power(s) {
    const p = num(s.ePowerPct) ? Math.round(s.ePowerPct) : null, known = num(s.rpm), engine = known && s.rpm > 500, moving = num(s.speedMph) && s.speedMph >= 0.5;
    const drive = p !== null && p >= Gs.STILL, charge = p !== null && p <= -Gs.STILL;
    const text = !known && p === null ? DASH : charge ? (engine ? 'CHARGING' : 'REGENERATING') : engine && drive ? 'HYBRID BOOST' : drive ? 'E-DRIVE'
        : engine ? (moving ? 'ENGINE DRIVE' : 'ENGINE IDLE') : moving ? 'COASTING' : 'READY';
    return { p, known, engine, moving, drive, charge, text, tone: charge ? TEAL : drive && !engine ? BLUE : engine ? AMBER : GRAY, engineFlow: engine && (moving || charge) };
}

/** The tachometer's colours: along the scale to 2,900, 3,800 and 5,300 rpm (red from 6,000 whatever is chosen), the blade's light, a small accent. */
const COLORS = {
    amber: { label: 'Amber', scale: ['#f59e0b', '#fbbf24', '#f97316'], glow: '#f59e0b', accent: '#f59e0b' },
    sapphire: { label: 'Sapphire', scale: ['#1f6fe0', '#38a5ff', '#7cc4ff'], glow: '#38a5ff', accent: '#38a5ff' },
    emerald: { label: 'Emerald', scale: ['#0f9f63', '#2fdc92', '#8df0c2'], glow: '#2fdc92', accent: '#2fdc92' },
    violet: { label: 'Violet', scale: ['#7a3df0', '#a778ff', '#cbb0ff'], glow: '#a778ff', accent: '#a778ff' },
    ice: { label: 'Ice', scale: ['#0fa3bd', '#3fdcf2', '#a5f1fb'], glow: '#3fdcf2', accent: '#3fdcf2' },
    silver: { label: 'Silver', scale: ['#8794a8', '#c3cddc', '#f1f5fa'], glow: '#c3cddc', accent: '#c3cddc' },
};
const colorOf = (get) => (Object.prototype.hasOwnProperty.call(COLORS, get('apexColor')) ? COLORS[get('apexColor')] : COLORS.amber);

module.exports = { CENTERS, ROW_IDS, ROW_KEYS, DEFAULT_ROWS, SPORT_ROWS, SPORT_MODES, NEEDS, LABEL, TIRE, COLORS, OK, AMBER, RED, BLUE, TEAL, GRAY, TONE,
    sportRows, rowsOf, withWarning, signalsOf, gearText, selector, show, signed, oilLevel, waterLevel, tireLevel, row, arrowOf, power, colorOf };
