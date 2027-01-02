'use strict';
/**
 * mt_config.js - every tunable of Luma in one place. Plain Node 8 (the car's 8.16.2): no optional chaining,
 * no ??, no optional catch binding.
 *
 * Safety bounds here are not settings: no saved value can widen them.
 */

/** The cluster panel (cluster-render target "panel", KOMBI slot 0x203). */
const PANEL = { target: 'panel', w: 1920, h: 720, cx: 960 };

/**
 * What the car shows over or under the panel (bimmer-lab/apps shared/visible.js, measured on an X3 G01 in
 * Nov 2026; to be confirmed on a G21 with Diagnostics > Test pattern).
 */
const CAR = {
    /** first visible y along x: the binnacle hood hides the top corners */
    hood: [[0, 273], [100, 138], [200, 85], [300, 57], [400, 36], [500, 21], [600, 18], [700, 12], [800, 3], [900, 2],
        [1000, 1], [1100, 2], [1200, 5], [1300, 10], [1400, 19], [1500, 37], [1600, 67], [1700, 84], [1800, 128],
        [1900, 196], [1920, 240]],
    /** BMW's bottom strip (clock, outside temperature, range, gear letter) */
    stripY: 660,
    /** BMW's gear letter in the strip: left uncovered so BMW draws no black box over the theme */
    gearWindow: { x: 1380, y: 660, w: 80, h: 60 },
    /**
     * BMW's Auto Hold (green AUTO H) and parking brake / hold (P) indicators, drawn by the KOMBI at the top right: left
     * open so they show through, as two windows, because BMW's rev-counter rim runs under AUTO H and left of the (P)
     * (G21 photos fitted to Luma's own elements, December 2026: AUTO H x 1777-1874, y 175-202; the (P) x 1840-1906,
     * y 214-258; the rim x 1764-1819, y 205-269). The edges fade over 3 px only: AUTO H ends 3 px above the rim.
     * After Cockpit+'s measurement on a G30 (shared/visible.js AUTO_HOLD_PARK).
     */
    holdWindow: { x: 1768, y: 166, w: 116, h: 39, fade: 3 },
    parkWindow: { x: 1833, y: 207, w: 80, h: 58, fade: 3 },
    /** On some of BMW's pages an empty black box of its own, drawn over the panel (a 530e: a photo of the test pattern and one of the Ring slid aside, December 2026) */
    box: { x: 1420, y: 318, w: 192, h: 118 },
    /** BMW's seat-belt telltale, drawn over the panel */
    belt: [587, 663, 626, 700],
};

/** Where a gauge turns to a warning: engine oil in degC, fuel as a share of the tank or by the range left. */
const GAUGE = {
    oil: { hot: 130, crit: 140 },
    coolant: { hot: 112, crit: 118 },      // where Horizon's coolant scale turns amber and red
    fuel: { low: 0.15, reserveKm: 50 },
    tire: { lowPsi: 30, underBar: 0.3 },   // red under so many psi; amber so far under the car's own target
    boost: { maxPsi: 24 },
};

/** Where BMW writes its messages at the foot, over its own strip (seen in a 530e with iD7 Track): a design that keeps the cluster meanwhile has a hole there. */
const NOTE = { x: 740, y: 629, w: 426, h: 37 };

/** Timings (ms) and the guards' fixed bounds. */
const TIMING = {
    tickMs: 33,              // the render loop while shown: cluster-render flushes at most 30 times a second
    soonMs: 14,              // a new rpm or speed is drawn at once when the last frame is at least this old
    idleMs: 250,             // the supervisor while hidden
    showHoldMs: 1000,        // every condition holds this long before Luma shows
    swapHoldMs: 300, swapWithinMs: 3000,      // from one design to another while nothing else changes (mt_guard.js Supervisor.swap)
    speedStaleMs: 1000,      // no valid speed for this long: released (bounds below)
    speedStaleMinMs: 500, speedStaleMaxMs: 3000,
    rpmStaleMs: 1500,
    blinkMs: 500,            // speed or rpm marked invalid for less than this: the last one stays, instead of a flash of BMW's display
    dashMs: 4000,            // speed or rpm missing for longer than its limit: a dash in its place this long, never an old number; only then BMW's display
    engineOffMs: 10000,      // rpm 0 (driving on electricity) is not sent again and again: it may be this old while speed comes
    comingMs: 12000,         // ... and before that at most this long, live, while the new one is drawn
    leaveParkedMs: 4000,     // (standing, where its speed is right all the same: longer)
    leaveMs: 1000,           // at a change of design the old one stays at most this long, until the new one is there
    quickHoldMs: 400, quickWithinMs: 2500,   // back this soon after such a gap: a shorter wait
    pollAfterMs: 200,         // ask the car for speed / rpm when no notification came for this long
    tyrePollMs: 10000,        // and for the tyres this often
    pollBackoffMs: 600,
    refuelMs: 120000, teachMs: 300000,     // the card for refueling stays at most this long; the message before it is shown to Luma at most this long after it came
    ccHoldMs: 7000, ccLongMs: 15000,       // a new Check Control message: Luma gives way this long (the longer one if it is chosen)
    ccLeastMs: 4000, ccGoneMs: 500,        // ... or until it has gone again, but at least this long
    ccAgainMs: 600000,       // the same message once more within this: BMW has just shown it, no reason to give way again
    noteMs: 15000, noteLeastMs: 4000,      // ... or, where BMW's messages have a place in the theme: how long that stays open, and at least
    ccWaitMs: 10000,         // at start, wait at most this long for the Check Control list
    ccReadMs: 1500,          // ... or this long after its interface subscribed (an empty list may never come)
    takenMs: 60000,          // BMW took the panel: so long the theme stays ready behind it, to be back at once
    heldShortMs: 2500, heldBackoffMs: 10000, heldAgainMs: 20000,    // BMW took the panel: ask again after this; after the longer time if it took it twice within so long
    artStepMs: 25, artHoldMs: 2500,        // still art drawn while the design shows: one piece a tick, and the fade is held off this long meanwhile
    stripMs: 25000,          // after the start: BMW's own messages in the strip ("Service due in ...") before a cleaner one covers its middle
    groundMs: 500,           // one ground waits at most this long for the next one
    lateMs: 400,             // Luma itself was held up this long: what the car said meanwhile is still on its way
    refusedMs: 1500,         // a layer refused: a new connection after this long, then three times as long, a minute at most
    rpmTextMs: 100, valueTextMs: 250,      // a number that runs is written again at most this often (speed and gear at once; bars and needles as they come): every write goes before the map's pictures
    watchdogArmMs: 300, watchdogHoldMs: 2500, watchdogFadeMs: 40,
    textArmMs: 1500, textHoldMs: 2500, restArmMs: 7000, restHoldMs: 9000, bareMs: 400,     // bareMs: lettering with a new colour goes this long without a fade
    mapKeepMs: 12000,        // the phone's map goes on being drawn this long after its page was left: back at once   // text layers (their u_color) fade too, re-armed less often
    prepareMs: 8000, prepareStepMs: 500, prepareMostMs: 150,     // the other designs' still art, drawn ahead while the car stands
    killPollMs: 1000,
    errorWindowMs: 10000, errorLimit: 5, errorHoldMs: 2000, errorHide: 3,
    bcPressMaxMs: 1200,      // a longer press is BMW's trip reset: not a BC click
    bcBounceMs: 120,         // two releases of the stalk's button closer than this are one press
    bcDebounceMs: 800,       // the stalk and the BC page id report the same click: once within this
    demoMaxMs: 90000,
    startWaitMs: 1500, newStartMs: 60000,      // the start-up animation: waits at most this long for the panel; without a speed for the longer time, the next is a new start
    parkedKmh: 3,
};

/** Filenames in the app's data folder. */
const FILES = { kill: 'DISABLE' };

/** cluster-render: the socket (overridable only for the emulator) and the version this app needs. */
const RENDERER = {
    socket: process.env.MTRACK_CR_SOCKET || '/dev/shm/cluster-render/render.sock',
    app: 'luma',
};

/**
 * What Apex, Vista and iD7 Track leave open at the bottom: BMW's gear letter and, left of it, the driving mode in up to two lines ("COMFORT /
 * BATTERY C."). Its upper line begins at y 657 (530e photos, December 2026), above the strip itself; and over that, from y 648 to 653, runs a
 * bright line of BMW's cluster, which must stay covered: a piece of it stood over the driving mode.
 */
const STRIP_TOP = 655;
/** Where the designs' ground ends: BMW's letters in the strip begin at y 665.7. */
const GROUND = 666;
function stripWindow(get) {
    const x = get('gearWindowX'), g = CAR.gearWindow, at = typeof x === 'number' && isFinite(x) && x > 0 ? x : g.x;
    return [at - 190, STRIP_TOP, 190 + g.w, 720 - STRIP_TOP];
}

/** The phone's map, pictures a second at most. While a page of Luma shows it: the setting mapRate. A phone sends 15 to 21 of them, so a limit of 15
 *  drops one here and there, and the map stutters. While none does (it may be on the head-up display): the least the service takes. */
const MAP_FPS = 15, MAP_RATES = [30, 20, 15], MAP_WIDE_FPS = 20;      // MAP_WIDE_FPS: at most, for Horizon's picture, twice as large

/**
 * What a cleaner strip covers of BMW's (530e photos, December 2026): the street name and the driving mode (letters to x 1354) up to the gap before the gear
 * letter (from x 1390); and the electric range at the right (its plug from x 1692 on, to 1820; the outside
 * temperature before it ends at 1662, some 20 px later with three figures). The gear letter always stays open: over it BMW would draw a black box. The seat
 * belt and all other telltales are drawn by the KOMBI over the panel, so nothing here can hide one.
 */
const STRIP_MID = { x: 640, y: STRIP_TOP, w: 726, h: 720 - STRIP_TOP, gap: 14 }, STRIP_END = { x: 1687, y: STRIP_TOP, w: 233, h: 720 - STRIP_TOP };
module.exports = { NOTE, STRIP_MID, STRIP_END, MAP_FPS, MAP_RATES, MAP_WIDE_FPS, STRIP_TOP, GROUND, stripWindow, PANEL, CAR, GAUGE, TIMING, FILES, RENDERER };
