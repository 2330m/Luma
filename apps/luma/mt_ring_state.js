'use strict';
/**
 * mt_ring_state.js - what the Ring theme remembers and decides, apart from how it looks (mt_ring.js). Pure, Node 8;
 * every time is passed in.
 *
 *   Slide    the slide-out panel: closed, the live phone map, or Tires / This Trip. The BC button steps it. The map is
 *            offered only while a phone sends one, and shown only once it is really drawn: until then, and whenever it
 *            goes, the panel is Tires / This Trip.
 *   Glow     the dial's glows from the displayed rpm: green before the red zone, the wedge's gentle pulse, the whole
 *            ring in red at the fuel cut. Nothing here flashes more than twice a second.
 *   Lap      the lap timer.
 *   badge(t) the well's badge: an oil or coolant temperature warning (the worse one), else EV, else none.
 */
const C = require('./mt_config');

const num = (v) => typeof v === 'number' && isFinite(v);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const SLIDE_MS = 420, SWAP_MS = 220;
/** The producer needs a moment to draw a newly hosted map: the window onto it opens after this. */
const MAP_SETTLE_MS = 400, MAP_WAIT_MS = 2000;

/** A value that eases to its target in a fixed time (ease-out, as the design's cubic-bezier(.22, 1, .36, 1)). */
class Ease {
    constructor(ms) { this.ms = ms; this.from = 0; this.to = 0; this.at = -1e12; }
    /** There without a movement. */
    jump(to) { this.from = this.to = to; this.at = -1e12; }
    set(to, now) { if (to !== this.to) { this.from = this.value(now); this.to = to; this.at = now; } }
    value(now) {
        const t = now < this.at ? 1 : clamp((now - this.at) / this.ms, 0, 1);
        return t >= 1 ? this.to : this.from + (this.to - this.from) * (1 - Math.pow(1 - t, 5));
    }
}

class Slide {
    constructor() {
        this.open = false;
        this.want = 'trip';            // the page picked: 'map' or 'trip'
        this.liveAt = null;            // since when the hosted map is live
        this.slide = new Ease(SLIDE_MS);
        this.trip = new Ease(SWAP_MS);
        this.trip.from = this.trip.to = 1;
        this.shown = 'off';
        this.waitAt = null;            // since when the opening panel waits for the map
    }
    /** The BC button: closed -> map (when a phone sends one) -> Tires / This Trip -> closed. */
    press(mapPlaying) {
        this.waitAt = null;
        if (!this.open) { this.open = true; this.want = mapPlaying ? 'map' : 'trip'; if (mapPlaying) { this.waitAt = -1; this.trip.jump(0); } }
        else if (this.want === 'map' && mapPlaying) this.want = 'trip';
        else this.open = false;
        return this.open ? this.want : 'off';
    }
    /** Whether cluster-render should be asked to draw the map in the slot now. */
    wantsMap(mapPlaying) { return this.open && this.want === 'map' && !!mapPlaying; }
    /** mapPlaying: a phone sends a map; live: cluster-render draws it in the slot. -> { page, slide, trip } */
    update(now, mapPlaying, live) {
        if (this.wantsMap(mapPlaying) && live) { if (this.liveAt === null || now < this.liveAt) this.liveAt = now; } else this.liveAt = null;
        const map = this.liveAt !== null && now - this.liveAt >= MAP_SETTLE_MS;
        // it opens for the map: Tires / This Trip does not flash up in the moment the map takes, only if none comes
        if (this.waitAt === -1) this.waitAt = now;
        if (this.waitAt !== null && (map || !this.wantsMap(mapPlaying) || now - this.waitAt > MAP_WAIT_MS || now < this.waitAt)) this.waitAt = null;
        this.shown = !this.open ? 'off' : map ? 'map' : 'trip';
        this.slide.set(this.open ? 1 : 0, now);
        this.trip.set(map || this.waitAt !== null ? 0 : 1, now);
        return { page: this.shown, slide: this.slide.value(now), trip: this.trip.value(now), map: map ? 1 : 0 };
    }
}

/**
 * The glows. Rates: the pulse is 0.0125 rad/ms, 1.99 a second. The limiter makes the rpm bounce, so the red ring holds
 * for a moment after each hit, and the green has a margin at both ends: a bouncing rpm never makes either strobe. The
 * pulse starts at its brightest, so the glow coming on and the pulse's first rise are not two flashes.
 */
const GLOW = { green: 5600, red: 6000, cut: 6500, cutOn: 6450, holdMs: 500, margin: 100, pulse: 0.0125 };
/** The same for another redline (mt_redline.js of()): the green begins 400 under it, the whole ring where the marks flash. */
const glowAt = (z) => (!z || z.red === GLOW.red ? GLOW : Object.assign({}, GLOW, { green: z.red - 400, red: z.red, cutOn: Math.min(z.flash + 50, Math.max(z.red, GLOW.cutOn)) }));
class Glow {
    constructor() { this.cutAt = -1e12; this.pulseAt = -1e12; this.greenOn = false; }
    /** -> { green, red, halo, haloGreen, wedge } opacities 0..1. */
    update(rpm, now, greenEnabled, redline) {
        const GLOW = glowAt(redline);
        const out = { green: 0, red: 0, halo: 0, haloGreen: 0, wedge: 0 };
        if (!num(rpm)) { this.greenOn = false; return out; }
        if (rpm >= GLOW.cutOn) {
            if (now - this.cutAt >= GLOW.holdMs || now < this.cutAt) this.pulseAt = now;
            this.cutAt = now;
        }
        const p = 0.5 + 0.5 * Math.cos((now - this.pulseAt) * GLOW.pulse);
        // green: from 5,600 up to the red zone; once on it goes only 100 rpm under, once past 6,000 it returns only 100 under
        this.greenOn = this.greenOn ? rpm >= GLOW.green - GLOW.margin && rpm < GLOW.red
            : rpm >= GLOW.green && rpm < (this.wasRed ? GLOW.red - GLOW.margin : GLOW.red);
        this.wasRed = rpm >= GLOW.red || (!!this.wasRed && rpm >= GLOW.red - GLOW.margin);
        const since = now - this.cutAt;
        if (this.wasRed && since >= 0 && since < GLOW.holdMs) {
            out.red = 0.65 + 0.25 * p; out.halo = 0.48 + 0.32 * p; out.wedge = 0.18 + 0.16 * p;
        } else if (this.wasRed) {
            out.wedge = 0.10 + 0.08 * p;
        } else if (this.greenOn && greenEnabled !== false) {
            const k = clamp((rpm - GLOW.green) / (GLOW.red - GLOW.green), 0, 1);
            out.green = 0.55 + 0.45 * k; out.haloGreen = 0.40 + 0.45 * k;
        }
        return out;
    }
}

class Lap {
    constructor() { this.running = false; this.base = 0; this.at = 0; }
    toggle(now) {
        if (this.running) { this.base = this.ms(now); this.running = false; } else { this.at = now; this.running = true; }
        return this.running;
    }
    reset() { this.running = false; this.base = 0; }
    ms(now) { return this.base + (this.running ? Math.max(0, now - this.at) : 0); }
    text(now) {
        const ms = this.ms(now), two = (v) => (v < 10 ? '0' : '') + v;
        return Math.floor(ms / 3600000) + ':' + two(Math.floor(ms / 60000) % 60) + ':' + two(Math.floor(ms / 1000) % 60) + '.' + two(Math.floor(ms / 10) % 100);
    }
}

/** The oil temperature's state on Luma's own limits (C.GAUGE.oil: 130 and 140 degC): 0 fine or unknown, 1 hot, 2 critical. */
function oilLevel(c) {
    if (!num(c)) return 0;
    return c >= C.GAUGE.oil.crit ? 2 : c >= C.GAUGE.oil.hot ? 1 : 0;
}
/**
 * The engine is off with the car ready to drive on its battery: a valid 0 rpm, a hybrid (the car reports a battery
 * charge), and out of Park. No rpm from the car is not 0 rpm.
 */
function isEv(t) { return num(t.rpm) && t.rpm < 1 && num(t.soc) && (t.stage === 'D' || t.stage === 'R' || t.stage === 'N'); }
/** -> { kind: 'crit' | 'hot' | 'ev' | '', text } */
function badge(t) {
    const oil = oilLevel(t.oil), W = C.GAUGE.coolant, water = !num(t.coolant) ? 0 : t.coolant >= W.crit ? 2 : t.coolant >= W.hot ? 1 : 0;
    if (water > oil) return { kind: water === 2 ? 'crit' : 'hot', text: 'COOLANT HOT' };
    if (oil) return { kind: oil === 2 ? 'crit' : 'hot', text: 'OIL TEMP HIGH' };
    return isEv(t) ? { kind: 'ev', text: 'EV' } : { kind: '', text: '' };
}

class RingState {
    constructor() { this.panel = new Slide(); this.glow = new Glow(); this.lap = new Lap(); }
}

module.exports = { RingState, Slide, Glow, Lap, Ease, badge, isEv, oilLevel, GLOW, MAP_SETTLE_MS, SLIDE_MS };
