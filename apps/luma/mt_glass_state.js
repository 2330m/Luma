'use strict';
/**
 * mt_glass_state.js - what the Glass Wing design shows, apart from how it looks (mt_glass.js): the chosen widgets, the
 * center page, the oil limits, and each widget's text and bar. Pure, Node 8. A value the car does not send is a dash,
 * never a number: no rpm is not 0, no gear is not P.
 *
 *   resolveConfig(raw)                 the chosen widgets, each one checked
 *   configOf(get)                      the same from Luma's settings
 *   signalsOf(t, extra)                the telemetry snapshot as this design's signals (miles, mph, degF, psi)
 *   buildGlassState(cfg, signals)      { activeCenter, speedMph, rpm, gear, badge, oilSeverity, sideCards, subReadout }
 *   Pages                              the center page: the BC button steps it, the map only while a phone sends one
 *
 * The glows are the Ring's (mt_ring_state.js Glow): green 5,600 to 5,999, red at the 6,500 cut, never over 2 flashes a second.
 */
const C = require('./mt_config');
const Fm = require('./mt_format');
const { swap } = require('./mt_power');

const CENTER_WIDGETS = ['map', 'tpms', 'trip', 'media'];
const SIDE_WIDGETS = ['fuel', 'boost', 'batt', 'epower', 'oil', 'coolant', 'trip', 'ambient', 'tpms', 'media', 'none'];
const SUB_READOUTS = ['oil', 'coolant', 'none'];
const DEFAULT_CONFIG = Object.freeze({ center: 'map', leftTop: 'fuel', leftBottom: 'boost', rightTop: 'batt', rightBottom: 'epower', subReadout: 'oil' });
const THRESHOLDS = Object.freeze({ OIL_WARN_F: C.GAUGE.oil.hot * 9 / 5 + 32, OIL_CRIT_F: C.GAUGE.oil.crit * 9 / 5 + 32, COOLANT_WARN_F: C.GAUGE.coolant.hot * 9 / 5 + 32, COOLANT_CRIT_F: C.GAUGE.coolant.crit * 9 / 5 + 32, MAX_SPEED_MPH: 180, MAX_RPM: 8000 });
const MAP_WAIT_MS = 2000;
const MAP_SETTLE_MS = 700;     // the map's producer needs a moment to draw a newly hosted map

const num = (v) => typeof v === 'number' && isFinite(v);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const KM = 1.609344, PSI = 14.5038;
const toF = (c) => (num(c) ? c * 9 / 5 + 32 : null);
const DASH = '–', BLUE = '#2f8cff', GREEN = '#18d45c', AMBER = '#ff9f0a', RED = '#ff3b30';
/** Under this many percent the electric power has no direction worth a word. */
const STILL = 2;

function resolveConfig(raw) {
    const r = raw || {}, D = DEFAULT_CONFIG;
    const pick = (list, v, d) => (list.indexOf(v) >= 0 ? v : d);
    return {
        center: pick(CENTER_WIDGETS, r.center, D.center),
        leftTop: pick(SIDE_WIDGETS, r.leftTop, D.leftTop), leftBottom: pick(SIDE_WIDGETS, r.leftBottom, D.leftBottom),
        rightTop: pick(SIDE_WIDGETS, r.rightTop, D.rightTop), rightBottom: pick(SIDE_WIDGETS, r.rightBottom, D.rightBottom),
        subReadout: pick(SUB_READOUTS, r.subReadout, D.subReadout),
    };
}
const CARDS = ['leftTop', 'leftBottom', 'rightTop', 'rightBottom'];
/** The driver's cards; in a petrol car the electric ones give their places to others. */
function configOf(get) {
    const c = resolveConfig({ center: get('glassCenter'), leftTop: get('glassLT'), leftBottom: get('glassLB'), rightTop: get('glassRT'), rightBottom: get('glassRB'), subReadout: get('glassSub') });
    if (get('_petrol') === true) swap(CARDS.map((k) => c[k]), ['batt', 'epower'], ['trip', 'coolant', 'ambient', 'oil', 'boost', 'fuel', 'tpms'], [c.subReadout]).forEach((id, i) => { c[CARDS[i]] = id; });
    return c;
}

const severity = (f, hot, crit) => (!num(f) ? 'none' : f >= crit ? 'critical' : f >= hot ? 'warning' : 'normal');
const resolveOilSeverity = (f) => severity(f, THRESHOLDS.OIL_WARN_F, THRESHOLDS.OIL_CRIT_F);
const resolveCoolantSeverity = (f) => severity(f, THRESHOLDS.COOLANT_WARN_F, THRESHOLDS.COOLANT_CRIT_F);
const bad = (s) => s === 'warning' || s === 'critical';
const SEVERITY_COLOR = { critical: '#ff4a40', warning: '#ffa51e', normal: '#58aaff', none: '#58aaff' };
const SEVERITY_BAR = { critical: RED, warning: AMBER, normal: BLUE, none: BLUE };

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

function truncateText(text, maxChars) {
    const s = Array.from(String(text === undefined || text === null ? '' : text).trim()), n = maxChars || 18;
    return s.length > n ? s.slice(0, n - 1).join('').trim() + '…' : s.join('');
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
/** Values joined; one dash when the car sends none of them. */
const join = (list) => (list.some((x) => num(x[0])) ? list.map((x) => show(x[0], x[2]) + x[1]).join(' · ') : DASH);
const show = (v, digits) => (num(v) ? v.toFixed(digits || 0) : DASH);
const bar = (label, value, ratio, accent) => ({ kind: 'bar', label, value, ratio: num(ratio) ? clamp(ratio, 0, 1) : 0, accent });

function buildSideCardData(id, s) {
    switch (id) {
        case 'fuel': return bar('FUEL', join([[s.fuelPct, '%'], [s.fuelRangeMi, ' mi']]), num(s.fuelPct) ? s.fuelPct / 100 : null, num(s.fuelPct) && s.fuelPct < C.GAUGE.fuel.low * 100 ? AMBER : BLUE);
        case 'boost': return bar('BOOST', join([[num(s.boostBar) ? s.boostBar * PSI : null, ' psi', 1]]), num(s.boostBar) ? s.boostBar * PSI / C.GAUGE.boost.maxPsi : null, BLUE);
        case 'batt': return bar('BATT', join([[s.battSocPct, '%'], [s.evRangeMi, ' mi']]), num(s.battSocPct) ? s.battSocPct / 100 : null, GREEN);
        // the car sends the electric power as a share of its full scale, not in kW
        case 'epower': {
            // the number is always the car's own; at 0 and 1 % it only says no direction, which would flicker between the two words
            const p = s.ePowerPct, r = num(p) ? Math.round(p) : 0, still = Math.abs(r) < STILL;
            return { kind: 'bi_bar', label: 'E-POWER', value: !num(p) ? DASH : Math.abs(r) + '%' + (still ? '' : r < 0 ? ' · REGEN' : ' · E-DRIVE'),
                ratio: num(p) ? clamp(p / 100, -1, 1) : 0, accent: GREEN };
        }
        case 'oil': return bar('OIL', join([[s.oilTempF, ' °F']]), num(s.oilTempF) ? (s.oilTempF - 100) / 210 : null, SEVERITY_BAR[resolveOilSeverity(s.oilTempF)]);
        case 'coolant': return bar('COOLANT', join([[s.coolantTempF, ' °F']]), num(s.coolantTempF) ? (s.coolantTempF - 100) / 160 : null, SEVERITY_BAR[resolveCoolantSeverity(s.coolantTempF)]);
        case 'trip': return { kind: 'text', label: 'TRIP', value: join([[s.tripMpg, ' mpg', 1], [s.tripMi, ' mi', num(s.tripMi) && s.tripMi < 100 ? 1 : 0]]), accent: BLUE };
        case 'ambient': return { kind: 'text', label: 'OUTSIDE', value: join([[s.ambientF, ' °F']]), accent: BLUE };
        case 'tpms': {
            const t = s.tpms || {}, c = (k, w) => ({ id: k, psi: show(w && w.psi), level: w ? w.level : 0 });
            return { kind: 'tpms_grid', label: '', accent: BLUE, corners: [c('FL', t.fl), c('FR', t.fr), c('RL', t.rl), c('RR', t.rr)] };
        }
        case 'media': {
            const m = s.media, idle = !m || !m.title;
            return { kind: 'media_compact', label: '', accent: BLUE, idle, title: idle ? 'No media' : truncateText(m.title, 40), artist: idle ? '' : truncateText(m.artist, 48),
                progress: !idle && num(m.progress) ? clamp(m.progress, 0, 1) : 0 };
        }
        case 'none': return { kind: 'none', label: '', value: '', accent: BLUE };
        default: return { kind: 'text', label: '', value: DASH, accent: '#64748b' };
    }
}

/** page: the center page (Pages), else the chosen one. */
function buildGlassState(cfg, s, page) {
    const config = resolveConfig(cfg), sev = resolveOilSeverity(s.oilTempF);
    // a temperature that is too high comes under the speed when nothing else on the cluster shows it
    const cards = [config.leftTop, config.leftBottom, config.rightTop, config.rightBottom], water = resolveCoolantSeverity(s.coolantTempF);
    let under = config.subReadout;
    const hidden = (id, sv) => bad(sv) && config.subReadout !== id && cards.indexOf(id) < 0;
    if (hidden('coolant', water) && !(under === 'oil' && bad(sev))) under = 'coolant';
    if (hidden('oil', sev) && !(under === 'coolant' && water === 'critical' && sev !== 'critical')) under = 'oil';
    const sub = under === 'none' ? null
        : under === 'coolant' ? { label: 'COOLANT', value: join([[s.coolantTempF, ' °F']]), severity: water } : { label: 'OIL', value: join([[s.oilTempF, ' °F']]), severity: sev };
    return {
        config, activeCenter: resolveCenterSlot(page || config.center, s), speedMph: num(s.speedMph) ? Math.max(0, s.speedMph) : null, rpm: num(s.rpm) ? Math.max(0, s.rpm) : null,
        gear: s.gear || DASH, badge: resolveBadge(s.mode), oilSeverity: sev, subReadout: sub,
        sideCards: [config.leftTop, config.leftBottom, config.rightTop, config.rightBottom].map((id) => buildSideCardData(id, s)),
    };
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
        const page = resolveCenterSlot(this.wanted(first), { mapActive: map, tpms: hasTires });
        this.shown = this.list.indexOf(page) >= 0 ? page : this.last;
        return this.shown;
    }
}

module.exports = { PLAIN: BLUE, PLAIN_TEXT: SEVERITY_COLOR.normal, CENTER_WIDGETS, SIDE_WIDGETS, SUB_READOUTS, DEFAULT_CONFIG, THRESHOLDS, SEVERITY_COLOR, MAP_SETTLE_MS, DASH,
    resolveConfig, configOf, tireLevel, resolveOilSeverity, resolveCoolantSeverity, resolveBadge, MODES, STILL, formatGear, truncateText, turnText, resolveCenterSlot, signalsOf, buildSideCardData, buildGlassState, Pages };
