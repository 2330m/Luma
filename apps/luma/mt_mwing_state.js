'use strict';
/**
 * mt_mwing_state.js - what the iD8 Road View design shows, apart from how it looks (mt_mwing.js). Pure, Node 8. A value the car does not send is a dash.
 *
 *   CENTERS               the pages between the gauges: the phone's map, or the driver's M
 *   enabled(get)          the ones that are switched on; Peaks: the largest pull so far, for the G meter; setup(s): four rows of the drive (mt_boomerang_state.js)
 *   modeOf(s)             the words on the plate: the driving mode, and what drives the car if it has an electric motor
 */
const Power = require('./mt_power');
const Gs = require('./mt_shared');
const Bs = require('./mt_boomerang_state');
const { driveOf } = Bs;

const num = (v) => typeof v === 'number' && isFinite(v);
/** What can stand in the center: the phone's map, the M, the widgets. Every one but the sign has its switch: off, the BC button passes it over. */
const CENTERS = ['map', 'clean', 'engine', 'sport', 'g', 'tires', 'setup', 'media'], SWITCH = { map: 'mwingOnMap', engine: 'mwingOnEngine', sport: 'mwingOnSport', g: 'mwingOnG', tires: 'mwingOnTires', setup: 'mwingOnSetup', media: 'mwingOnMedia' };
/**
 * The line round them: where a direction has had no pull of its own, or a small one between two large ones, it runs nearly straight from the one to the other instead
 * of in to the middle. Never outside of what is measured.
 */
function outline(r) {
    const n = r.length, step = 2 * Math.PI / n;
    return r.map((v, k) => { let m = v; for (let a = 1; a < n / 2; a++) for (let b = 1; a + b < n / 2; b++) { const p = r[(k + n - a) % n], q = r[(k + b) % n]; if (p > 0 && q > 0) m = Math.max(m, 0.9 * p * q * Math.sin((a + b) * step) / (p * Math.sin(a * step) + q * Math.sin(b * step))); } return m; });
}
/** The ones the button steps through; the one chosen in the settings is always among them. */
const enabled = (get) => Power.without(CENTERS.filter((c) => c === 'clean' || c === get('mwingCenter') || get(SWITCH[c]) !== false), get);
/** The largest pull so far, in g: in 16 directions round the middle (from the right, clockwise as it is drawn), and along the two axes. */
class Peaks {
    constructor() { this.reset(); }
    reset() { this.r = new Array(16).fill(0); this.right = this.down = this.left = this.up = 0; this.any = false; }
    /** x to the right, y down: the way the dot goes. */
    add(x, y) {
        if (!num(x) || !num(y)) return; x = Math.max(-1.5, Math.min(1.5, x)); y = Math.max(-1.5, Math.min(1.5, y)); this.any = true;
        const k = (Math.round(Math.atan2(y, x) / (Math.PI / 8)) + 16) % 16, up = (v, was) => Math.max(was, Math.round(Math.max(v, 0) * 100) / 100); this.r[k] = up(Math.sqrt(x * x + y * y), this.r[k]);
        this.right = up(x, this.right); this.left = up(-x, this.left); this.down = up(y, this.down); this.up = up(-y, this.up);
    }
}
/** The car does not say whether two or four wheels drive, so nothing here does either. */
function modeOf(s, petrol) {
    const mode = Gs.resolveBadge(s.mode).label, drive = petrol || typeof s.ePowerPct !== 'number' ? '' : driveOf(s).replace('ENGINE + ELECTRIC', 'HYBRID');
    return [mode === Gs.DASH ? '' : mode, drive === mode ? '' : drive].filter(Boolean);
}

/** The driving mode's step as BMW's own list counts: SPORT stands at the second, SPORT PLUS at the third. */
const stepOf = (slot) => ({ ecopro: 1, comfort: 1, adaptive: 1, sport: 2, sportind: 2, sportplus: 3 }[slot] || 0);

module.exports = { stepOf, CENTERS, SWITCH, enabled, Peaks, outline, modeOf, setup: Bs.setup };
