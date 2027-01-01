'use strict';
/**
 * mt_shared.js - what several designs share: the telemetry in the driver's units, the gear, the mode's badge, a tire's level, the next turn in words,
 * and the pages in the center. Pure, Node 8. A value the car does not send is a dash, never a number: no rpm is not 0, no gear is not P.
 *
 *   signalsOf(t, extra)     the telemetry snapshot in miles, mph, degF and psi
 *   Pages                   the center page: the BC button steps it, the map only while a phone sends one
 */
const C = require('./mt_config');
const Fm = require('./mt_format');

const CENTER_WIDGETS = ['map', 'tpms', 'trip', 'media'];
const MAP_WAIT_MS = 2000;
const MAP_SETTLE_MS = 700;     // the map's producer needs a moment to draw a newly hosted map

const num = (v) => typeof v === 'number' && isFinite(v);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const KM = 1.609344, PSI = 14.5038;
const toF = (c) => (num(c) ? c * 9 / 5 + 32 : null);
const DASH = '–';
/** Under this many percent the electric power has no direction worth a word. */
const STILL = 2;

/** The badge under the gear: the driving mode the car reports (mt_decode.modeName) - its words, colour, ground and icon. Nothing heard: a dash. */
const MODES = {
    sport: ['SPORT', '#ff9a2e', [64, 26, 2, 0.74], 'flag'], sportind: ['SPORT INDIVIDUAL', '#ff9a2e', [64, 26, 2, 0.74], 'flag'], sportplus: ['SPORT+', '#ff9a2e', [64, 26, 2, 0.74], 'flag'],
    hybrid: ['HYBRID', '#2fe3f2', [4, 52, 66, 0.74], 'plug'], electric: ['ELECTRIC', '#4fb0ff', [4, 34, 78, 0.78], 'epower'], battery: ['BATTERY CONTROL', '#4fb0ff', [4, 34, 78, 0.78], 'batt'],
    comfort: ['COMFORT', '#dfe8f6', [30, 38, 54, 0.74], null], ecopro: ['ECO PRO', '#35e27a', [3, 52, 26, 0.76], 'leaf'], adaptive: ['ADAPTIVE', '#c79bff', [38, 18, 74, 0.76], 'adapt'],
};
const NO_MODE = ['–', '#aeb7c6', [24, 28, 38, 0.74], null];
function resolveBadge(mode) { const m = Object.prototype.hasOwnProperty.call(MODES, mode) ? MODES[mode] : NO_MODE; return { label: m[0], tone: m[1], back: m[2], icon: m[3] }; }

/** 'P', 'R', 'N', 'D', or the drive program and gear: 'D3', 'S3', 'M3'. Not known: a dash. */
function formatGear(t) {
    if (t.stage === 'P' || t.stage === 'R' || t.stage === 'N') return t.stage;
    if (t.stage !== 'D') return DASH;
    const p = t.program === 'S' || t.program === 'M' ? t.program : 'D';
    return num(t.gear) && t.gear >= 1 && t.gear <= 8 ? p + t.gear : p;
}

/** The page to show: a map asked for but not there gives the tires, or the trip on a car that sends none. */
function resolveCenterSlot(want, signals) {
    if (want === 'map' && !signals.mapActive) return signals.tpms ? 'tpms' : 'trip';
    return want;
}

/** A tire, both in bar: 0 fine or not known, 1 under the car's own target, 2 under 30 psi as it is shown. The same in every design. */
function tireLevel(bar, target) {
    if (!num(bar)) return 0;
    return Math.round(bar * PSI) < C.GAUGE.tire.lowPsi ? 2 : num(target) && bar < target - C.GAUGE.tire.underBar ? 1 : 0;
}

function signalsOf(t, o) {
    const tank = num(o.tankLitres) && o.tankLitres > 0 ? o.tankLitres : 46;
    const P = t.tyreP || null, T = t.tyreT || {}, W = t.tyreTarget || {};
    const corner = (k) => ({ psi: P && num(P[k]) ? P[k] * PSI : null, temp: toF(T[k]), level: P ? tireLevel(P[k], W[k]) : 0 });
    return {
        speedMph: num(t.speed) ? t.speed / KM : null, rpm: num(o.rpm) ? o.rpm : null, gear: formatGear(t),
        fuelPct: num(t.fuelL) ? clamp(t.fuelL / tank * 100, 0, 100) : null, fuelRangeMi: num(t.rangeKm) ? t.rangeKm / KM : null,
        boostBar: num(t.boost) ? t.boost : null, battSocPct: num(t.soc) ? t.soc : null, evRangeMi: num(t.evRangeKm) ? t.evRangeKm / KM : null,
        ePowerPct: num(t.evPower) ? t.evPower : null, oilTempF: toF(t.oil), coolantTempF: toF(t.coolant), ambientF: toF(t.outside),
        tripMpg: Fm.mpg(t.consumption), tripMi: num(t.tripKm) ? t.tripKm / KM : null,
        tripAvgMph: num(t.avgSpeed) ? t.avgSpeed / KM : null, tripTime: num(t.tripMin) ? Fm.duration(t.tripMin) + ' h' : null,
        tpms: P ? { fl: corner('FL'), fr: corner('FR'), rl: corner('RL'), rr: corner('RR') } : null,
        mode: t.modeName || null, media: o.media || null, turn: o.turn || null, mapActive: !!o.mapActive,
    };
}

/** The turn's direction in words, from the icon names of mer_turns.js. */
const WAY = { straight: 'Straight', follow: '', turnL: 'Left', turnR: 'Right', slightL: 'Bear left', slightR: 'Bear right', sharpL: 'Sharp left', sharpR: 'Sharp right',
    uturnL: 'U-turn', uturnR: 'U-turn', forkL: 'Keep left', forkR: 'Keep right', arrive: 'Arriving', arriveL: 'Arriving, on the left', arriveR: 'Arriving, on the right' };
/** '0.4 mi · Right on Harbor Ave' */
function turnText(t) {
    if (!t) return '';
    const way = WAY[t.icon] || '', road = t.road ? (way && !/^Arriving/.test(way) ? way + ' on ' + t.road : way || t.road) : way;
    return [t.dist, road].filter(Boolean).join(' · ');
}
class Pages {
    /** list: the pages the button steps through; last: the one for a car that sends no tires, while there is no map. */
    constructor(list, last) { this.list = list || CENTER_WIDGETS; this.last = last || 'trip'; this.want = null; this.liveAt = null; this.shown = 'map'; this.stay = null; }
    /** Back to the page chosen in the settings. */
    reset() { this.want = null; this.liveAt = null; this.stay = null; }
    /**
     * The BC button: the page after the one that was asked for, so that every page has its turn also when one of them could not come (a map
     * that is not there shows the tires, and the step after it is still the one after the map). A page that would look like the one there
     * now is passed over; the map comes only while a phone sends one, and never `without`. first: the page the design opens on.
     */
    press(playing, without, first) {
        const L = this.list, n = L.length, asked = this.stay ? 'map' : this.want || first, from = L.indexOf(asked) >= 0 ? asked : this.shown;
        let next = this.shown;
        for (let i = 1; i <= n; i++) { const p = L[(L.indexOf(from) + i) % n]; if (p !== without && (p !== 'map' || playing) && p !== this.shown) { next = p; break; } }
        this.want = next;
        this.stay = next === 'map' ? { page: this.shown, at: null } : null;
        if (!this.stay) this.shown = next;
        return next;
    }
    wanted(first) { return this.want || first; }
    wantsMap(first, playing) { return this.wanted(first) === 'map' && !!playing; }
    /** The page now. The map counts once it is really drawn (live) and has had a moment. */
    update(now, first, playing, live, hasTires) {
        // the map is drawn under the center the whole time (mt_engine.js), on the other pages covered: so its page is there at once, and never a hole
        // with BMW's gauges in it
        if (playing && live) { if (this.liveAt === null || now < this.liveAt) this.liveAt = now; } else this.liveAt = null;
        const map = this.wantsMap(first, playing) && this.liveAt !== null && now - this.liveAt >= MAP_SETTLE_MS;
        // the button asked for the map: the page before stays until it is really there, a moment at most
        if (this.stay && this.stay.at === null) this.stay.at = now;
        if (this.stay && (map || !this.wantsMap(first, playing) || now - this.stay.at > MAP_WAIT_MS || now < this.stay.at)) this.stay = null;
        if (this.stay) return this.stay.page;
        // no map: the song where a design says so (iD8 Focus, iD8 Drive), else the tires or the trip
        const page = this.last === 'media' && this.wanted(first) === 'map' && !map ? 'media' : resolveCenterSlot(this.wanted(first), { mapActive: map, tpms: hasTires });
        this.shown = this.list.indexOf(page) >= 0 ? page : this.last;
        return this.shown;
    }
}

module.exports = { MAP_SETTLE_MS, DASH, tireLevel, resolveBadge, MODES, STILL, formatGear, turnText, resolveCenterSlot, signalsOf, Pages };
