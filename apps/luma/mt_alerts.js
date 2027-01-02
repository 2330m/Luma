'use strict';
/**
 * mt_alerts.js - what Luma itself warns of, in iD8 Road View, Sport, Focus and Drive: a tire low on air, hot coolant or oil, little fuel, a road that may be icy. Only from values the
 * car sends, and beside BMW's own warnings, never in their place. Pure, Node 8.
 *
 *   new Alerts().step(now, s, on, busy)   s: the signals of a picture (mt_vista_state.js signalsOf()); on(kind): whether that kind is switched on; busy: the turn card shows; all but an engine or oil that is too hot wait for it.
 *                                         Returns what to show: { kind, level (1 amber, 2 red), n, at, more }, or null
 * Another driving mode (HYBRID, ELECTRIC, BATTERY CONTROL, SPORT ...) is no warning: a blue card with its name for 3.5 s, level 3, after everything else.
 * s.refuel: BMW says "Refueling possible." (by the number of its message, which the car was shown once: mt_engine.js teachRefuel()): a blue card as long as it does, also over a turn.
 *   words(alert, units)                   its one line; units: { temp, press, dist } true: US
 *
 * A value has to stay past its limit for a moment first. Amber shows for 8 s, once, and again only after the value was well back for a while. Coolant and oil that are too hot stay on as
 * long as they are; a tire that is very low for 15 s, once (BMW's lamp stays on).
 */
const C = require('./mt_config');
const Gs = require('./mt_shared');
const KINDS = ['tire', 'coolant', 'oil', 'fuel', 'ice'], ICON = { tire: 1, coolant: 2, oil: 3, fuel: 4, ice: 5, mode: 6, refuel: 4 };
/** The switch each has. */
const SWITCH = { tire: 'alertTire', coolant: 'alertHeat', oil: 'alertHeat', fuel: 'alertFuel', ice: 'alertIce', mode: 'alertMode', refuel: 'alertFuel' };
const HOLD = 2000, SHOW = 8000, LONG = 15000, BACK = 20000, MODE = 3500, KM = 1.609344, BAR = 14.5038;
const num = (v) => typeof v === 'number' && isFinite(v), F0 = (c) => c * 9 / 5 + 32, W = ['fl', 'fr', 'rl', 'rr'], WHERE = ['front left', 'front right', 'rear left', 'rear right'];

/** How it stands with one of them: { level, n, back: well on the good side again }, or null while the car sends nothing of it. */
function look(kind, s) {
    const hot = (f, g) => (num(f) ? { level: f >= F0(g.crit) ? 2 : f >= F0(g.hot) ? 1 : 0, n: Math.round(f), back: f < F0(g.hot - 5) } : null);
    switch (kind) {
        case 'coolant': return hot(s.coolantTempF, C.GAUGE.coolant);
        case 'oil': return hot(s.oilTempF, C.GAUGE.oil);
        case 'fuel': { const low = C.GAUGE.fuel.low * 100; return num(s.fuelPct) ? { level: s.fuelPct < low ? 1 : 0, n: num(s.fuelRangeMi) ? Math.round(s.fuelRangeMi) : null, back: s.fuelPct > low + 5 } : null; }
        case 'ice': return num(s.ambientF) ? { level: s.ambientF <= F0(3) ? 1 : 0, n: Math.round(s.ambientF), back: s.ambientF > F0(6) } : null;
        default: {
            const L = W.map((k, i) => { const w = s.tpms && s.tpms[k]; return w && num(w.psi) ? { i, psi: w.psi, level: w.level || 0 } : null; }).filter(Boolean); if (!L.length) return null;
            const low = L.filter((w) => w.level > 0), worst = low.sort((a, b) => b.level - a.level || a.psi - b.psi)[0]; return worst ? { level: worst.level, n: Math.round(worst.psi * 10) / 10, at: worst.i, more: low.length, back: false } : { level: 0, n: null, back: true };
        }
    }
}

class Alerts {
    constructor() { this.k = {}; this.test = null; KINDS.forEach((n) => { this.k[n] = { level: 0, since: null, told: 0, left: 0, backAt: null }; }); this.at = null; this.mode = null; }
    step(now, s, on, busy) {
        const dt = this.at === null || now < this.at ? 0 : Math.min(now - this.at, 1000); this.at = now; let best = null;
        KINDS.forEach((n) => {
            const q = this.k[n], v = on(n) ? look(n, s) : null;
            if (!v) { q.since = null; return; }
            if (v.level !== q.level) { q.level = v.level; q.since = now; }
            if (q.since === null || now < q.since) q.since = now;
            if (v.level > q.told && now - q.since >= HOLD) { q.told = v.level; q.left = v.level === 2 ? LONG : SHOW; }
            if (!v.back) q.backAt = null; else if (q.backAt === null || now < q.backAt) q.backAt = now; else if (now - q.backAt >= BACK) { q.told = 0; q.left = 0; }
            // too hot: as long as it is
            const stays = (n === 'coolant' || n === 'oil') && v.level === 2 && q.told === 2; if (!v.level) q.left = 0;
            if ((stays || q.left > 0) && (!best || v.level > best.v.level)) best = { n, v, q, stays };
        });
        if (this.test && now >= this.test.at && now - this.test.at < this.test.ms) { if (!best || best.v.level < 2) return this.test.alert; } else this.test = null;
        // the mode as the car names it; none for a moment, or the first one of all, is no change
        const mode = s.mode || null, M = this.mode; if (mode && (!M || M.name !== mode)) this.mode = { name: mode, at: M ? now : -1e9 };
        if (!best && !busy && !s.refuel && on('mode') && this.mode && now >= this.mode.at && now - this.mode.at < MODE) { const t = Gs.resolveBadge(this.mode.name).label; if (/[A-Z]/.test(t)) return { kind: 'mode', level: 3, n: t, at: null, more: 0 }; }
        if (s.refuel && on('refuel') && (!best || best.v.level < 2)) return { kind: 'refuel', level: 3, n: null, at: null, more: 0 };
        if (!best || (busy && !best.stays)) return null;
        if (!best.stays) best.q.left = Math.max(0, best.q.left - dt);
        const v = best.v; return { kind: best.n, level: v.level, n: v.n, at: v.at === undefined ? null : v.at, more: v.more || 0 };
    }
    /** One to look at while the car is parked: each time the next one. It says that it is a test. */
    sample(now) {
        const L = [{ kind: 'tire', level: 1, n: 30, at: 2, more: 1 }, { kind: 'coolant', level: 2, n: 250, at: null, more: 0 }, { kind: 'oil', level: 1, n: 270, at: null, more: 0 }, { kind: 'fuel', level: 1, n: 31, at: null, more: 0 }, { kind: 'ice', level: 1, n: 36, at: null, more: 0 }, { kind: 'refuel', level: 3, n: null, at: null, more: 0 }];
        this.turn = ((this.turn === undefined ? -1 : this.turn) + 1) % L.length; this.test = { at: now, ms: 6000, alert: Object.assign({ test: true }, L[this.turn]) };
    }
}

function words(a, u) {
    const T = (f) => (u.temp ? Math.round(f) + ' \u00b0F' : Math.round((f - 32) / 1.8) + ' \u00b0C'), red = a.level === 2; let t; if (a.kind === 'mode') return a.n;
    if (a.kind === 'tire') { const p = u.press ? Math.round(a.n) + ' psi' : (a.n / BAR).toFixed(1) + ' bar'; t = a.more > 1 ? a.more + ' tires ' + (red ? 'very low' : 'low') + ', ' + p : (red ? 'Tire very low, ' : 'Tire low, ') + WHERE[a.at] + ': ' + p; }
    else if (a.kind === 'coolant') t = red ? 'Engine too hot: stop safely' : 'Engine hot: ' + T(a.n) + ', ease off';
    else if (a.kind === 'oil') t = red ? 'Oil too hot: stop safely' : 'Oil hot: ' + T(a.n) + ', ease off';
    else if (a.kind === 'refuel') t = 'Ready to refuel';
    else if (a.kind === 'fuel') t = 'Low fuel' + (num(a.n) ? ': ' + (u.dist ? a.n + ' mi' : Math.round(a.n * KM) + ' km') + ' left' : '');
    else t = 'Road may be icy: ' + T(a.n);
    return (a.test ? 'Test: ' : '') + t;
}
module.exports = { KINDS, ICON, SWITCH, HOLD, SHOW, LONG, BACK, MODE, Alerts, look, words };
