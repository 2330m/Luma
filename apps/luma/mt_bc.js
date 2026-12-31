'use strict';
/**
 * mt_bc.js - the BC (on-board computer) button. Pure, Node 8, read-only by design: Luma only
 * watches what the car reports about the button; the factory button keeps doing what it does.
 *
 * Two independent sources, either one is enough:
 *   - body.Light.IndicatorSteeringColumn.operationColumnStalks, bit 0x40 (car-verified by Cockpit+ on a
 *     KOMBI4): a press then a release within 1.2 s is a click; a longer hold is BMW's trip reset, not a click.
 *     The stalk's other bits (indicators, high beam, flash) never count.
 *   - KombiIF.statusKombiSelection.statusActivationInstrumentPackBC: changes when the cluster's BC page
 *     changes, i.e. after a click.
 * A click seen on both within the debounce counts once. Two presses of the stalk are two clicks however fast they come.
 *
 *   const bc = new BcButton();  bc.feedStalk(raw, now) / bc.feedSelection(id, now) -> true on a new click
 *   const peek = new Peek(); peek.press(now, ms); peek.active(now)
 */
const C = require('./mt_config');
const D = require('./mt_decode');

const LONE_MS = 8000;

class BcButton {
    constructor(opts) {
        this.maxPress = (opts && opts.maxPressMs) || C.TIMING.bcPressMaxMs;
        this.debounce = (opts && opts.debounceMs) || C.TIMING.bcDebounceMs;
        this.down = null;          // when the BC bit went down (stalk)
        this.stalkSeen = false;    // the stalk source has reported at least once
        this.selBase = null;       // the last BC page id
        this.selSeen = false;
        this.lastClick = -1e12;
        this.clicks = 0;
        this.lastSource = null;
        this.stalkWorks = false;   // it has reported a click
        this.lone = 0; this.loneAt = 0;
    }
    _click(now, source) {
        const since = now - this.lastClick;
        // the stalk itself saw both presses: only its own bounce is none. Anything else this soon is the same click again
        if (since < (source === 'stalk' && this.lastSource === 'stalk' ? C.TIMING.bcBounceMs : this.debounce)) return false;
        this.lastClick = now;
        if (source === 'stalk') { this.stalkWorks = true; this.lone = 0; }
        this.clicks++;
        this.lastSource = source;
        return true;
    }
    /** raw: operationColumnStalks (0..254) or null. */
    feedStalk(raw, now) {
        if (typeof raw !== 'number') return false;
        const pressed = (raw & D.STALK_BC) !== 0;
        if (!this.stalkSeen) { this.stalkSeen = true; this.down = pressed ? now : null; return false; }
        if (pressed) { if (this.down === null) this.down = now; return false; }
        if (this.down === null) return false;
        const held = now - this.down;
        this.down = null;
        return held >= 0 && held <= this.maxPress ? this._click(now, 'stalk') : false;
    }
    /** id: statusActivationInstrumentPackBC or null. The first value is the baseline, not a click. */
    feedSelection(id, now) {
        if (typeof id !== 'number') return false;
        if (!this.selSeen) { this.selSeen = true; this.selBase = id; return false; }
        if (id === this.selBase) return false;
        this.selBase = id;
        // a stalk that works says every press by itself: the cluster's own page may change late, and would count the same press twice
        // (three changes within LONE_MS of each other without a word from the stalk: it has gone quiet, and the page counts again. Further apart they are the cluster's own)
        if (this.stalkWorks) { if (now - this.lastClick < 2500) return false; if (now - this.loneAt > LONE_MS || now < this.loneAt) this.lone = 0; this.loneAt = now; if (++this.lone < 3) return false; this.stalkWorks = false; }
        return this._click(now, 'selection');
    }
    available() { return this.stalkSeen || this.selSeen; }
}

/** Native BC peek: Luma steps aside for a while after each click, so BMW's own BC card shows. */
class Peek {
    constructor() { this.until = 0; }
    press(now, ms) { this.until = now + ms; this.from = now; }
    /** A clock that went back before the press ends the peek (it never lasts longer than asked). */
    active(now) { return now < this.until && now >= (this.from || 0); }
    cancel() { this.until = 0; }
    left(now) { return this.active(now) ? this.until - now : 0; }
}

module.exports = { BcButton, Peek };
