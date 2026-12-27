'use strict';
/**
 * mt_ring_looks.js - what of the Ring is the driver's choice: the four gauges on its wings, what stands in the well under the gear, and
 * the colours of dial, needle and bezel. Pure, Node 8.
 *
 *   configOf(get)      { dial, needle, bezel, gauges: [leftTop, leftBottom, rightTop, rightBottom], well, outside, clock, electric }, each one checked
 *   gauge(id, t, get)  { v: 0..1 or -1 (the car sends none), state: 0 fine, 1 amber, 2 red }
 *   GAUGES[id]         { icon, red: where its red part starts (0..1, 2: none), marks: [[place 0..1, text], ...] }
 */
const C = require('./mt_config');
const { swap } = require('./mt_power');

const num = (v) => typeof v === 'number' && isFinite(v);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const toF = (c) => c * 9 / 5 + 32;
const O = C.GAUGE.oil, W = C.GAUGE.coolant, r3 = (v) => Math.round(v * 1000) / 1000;
const part = (v, lo, hi) => (num(v) ? r3(clamp((v - lo) / (hi - lo), 0, 1)) : -1);

const GAUGES = {
    coolant: { icon: 'coolant', red: r3((toF(W.hot) - 100) / 165), marks: [[1, '265 °F'], [0.667, '210'], [0.364, '160'], [0, '100']] },
    fuel: { icon: 'fuel', red: 2, marks: [[1, '1/1'], [0.5, ''], [0, '0']] },
    oil: { icon: 'oil', red: r3((toF(O.hot) - 100) / 220), marks: [[1, '320 °F'], [0.5, '210'], [0, '100']] },
    batt: { icon: 'batt', red: 2, marks: [[1, '100'], [0.5, '50'], [0, '0 %']] },
    boost: { icon: 'boost', red: 2, marks: [[1, C.GAUGE.boost.maxPsi + ' psi'], [0.5, String(C.GAUGE.boost.maxPsi / 2)], [0, '0']] },
    none: { icon: null, red: 2, marks: [] },
};
const hot = (c, K) => (!num(c) ? 0 : c >= K.crit ? 2 : c >= K.hot ? 1 : 0);
function gauge(id, t, get) {
    switch (id) {
        case 'coolant': return { v: part(num(t.coolant) ? toF(t.coolant) : null, 100, 265), state: hot(t.coolant, W) };
        case 'oil': return { v: part(num(t.oil) ? toF(t.oil) : null, 100, 320), state: hot(t.oil, O) };
        case 'fuel': {
            const v = part(t.fuelL, 0, num(get('tankLitres')) && get('tankLitres') > 0 ? get('tankLitres') : 46);
            return { v, state: (num(t.rangeKm) && t.rangeKm < C.GAUGE.fuel.reserveKm) || (v >= 0 && v < C.GAUGE.fuel.low) ? 1 : 0 };
        }
        case 'batt': return { v: part(t.soc, 0, 100), state: 0 };
        case 'boost': return { v: part(num(t.boost) ? t.boost * 14.5038 : null, 0, C.GAUGE.boost.maxPsi), state: 0 };
        default: return { v: -2, state: 0 };                 // no gauge at all, not even its track
    }
}

/** The needle: dark side, body, light side. */
const NEEDLES = {
    blue: [[0, 0.224, 0.702], [0, 0.4, 1], [0.463, 0.769, 1]], red: [[0.62, 0.02, 0.03], [0.93, 0.08, 0.08], [1, 0.55, 0.50]], orange: [[0.72, 0.25, 0], [1, 0.42, 0.02], [1, 0.74, 0.42]],
    green: [[0, 0.42, 0.16], [0.02, 0.68, 0.28], [0.50, 0.95, 0.66]], violet: [[0.28, 0.06, 0.62], [0.48, 0.16, 0.95], [0.78, 0.62, 1]], white: [[0.55, 0.60, 0.66], [0.80, 0.85, 0.90], [1, 1, 1]],
};
const BEZELS = { silver: [1, 1, 1], black: [0.30, 0.32, 0.36], gold: [1.02, 0.82, 0.50], blue: [0.42, 0.62, 1.05] };
const DIALS = ['white', 'black'], WELLS = ['lap', 'trip', 'range', 'none'];
const HOME = ['coolant', 'fuel', 'oil', 'batt'];             // the design's own places
const KEYS = ['ringLT', 'ringLB', 'ringRT', 'ringRB'];

function configOf(get) {
    const pick = (list, k, d) => (list.indexOf(get(k)) >= 0 ? get(k) : d);
    const dial = pick(DIALS, 'ringDial', 'white'), needle = pick(Object.keys(NEEDLES), 'ringNeedle', 'blue');
    const own = KEYS.map((k, i) => pick(Object.keys(GAUGES), k, HOME[i])), petrol = get('_petrol') === true;
    return { dial, needle, bezel: pick(Object.keys(BEZELS), 'ringBezel', 'silver'), gauges: petrol ? swap(own, ['batt'], ['boost', 'oil', 'coolant', 'fuel']) : own, well: pick(WELLS, 'ringWell', 'lap'),
        outside: get('ringOutside') !== false, clock: get('ringClock') !== false, electric: get('ringElectric') !== false && !petrol };
}
const SETTINGS = ['ringDial', 'ringNeedle', 'ringBezel'].concat(KEYS, ['ringWell', 'ringOutside', 'ringClock', 'ringElectric']);

module.exports = { GAUGES, HOME, KEYS, NEEDLES, BEZELS, DIALS, WELLS, SETTINGS, configOf, gauge };
