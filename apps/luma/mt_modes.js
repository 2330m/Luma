'use strict';
/**
 * mt_modes.js - which display each driving mode gets. Pure, Node 8.
 *
 * Slots (mt_decode.driveMode): ecopro, comfort, sport, sportind, sportplus, adaptive. Each has a setting whose
 * value is 'mtrack' (the Ring design, mt_ring.js), 'glass' (Glass Wing, mt_glass.js), 'apex' (Apex, mt_apex.js), 'vista' (Vista, mt_vista.js), 'brackets' (Brackets, mt_brackets.js), 'meridian' (Horizon, the map design, mt_meridian.js) or 'factory' (BMW's own
 * cluster). 'mtrack' was the M cluster that Ring replaced: the value kept its name so that a car's saved choice goes on working.
 * Defaults (app.json): Eco Pro BMW's, the way back at a button; Comfort, Sport and Adaptive Horizon; Sport Individual and
 * Sport+ Ring. With no drive mode from the car, modeFallback.
 */

const SLOTS = ['ecopro', 'comfort', 'sport', 'sportind', 'sportplus', 'adaptive'];
const KEY = {
    ecopro: 'modeEcoPro', comfort: 'modeComfort', sport: 'modeSport', sportind: 'modeSportInd',
    sportplus: 'modeSportPlus', adaptive: 'modeAdaptive',
};
const DEFAULT = { ecopro: 'factory', comfort: 'meridian', sport: 'meridian', sportind: 'mtrack', sportplus: 'mtrack', adaptive: 'meridian' };
const LABEL = { ecopro: 'ECO PRO', comfort: 'COMFORT', sport: 'SPORT', sportind: 'SPORT INDIVIDUAL', sportplus: 'SPORT+', adaptive: 'ADAPTIVE' };

const theme = (v, d) => (v === 'mtrack' || v === 'glass' || v === 'apex' || v === 'vista' || v === 'brackets' || v === 'meridian' || v === 'factory' ? v : d);

/**
 * The display for slot under the settings (get(key)): { theme: 'mtrack' | 'glass' | 'apex' | 'vista' | 'brackets' | 'meridian' | 'factory', why }.
 * followMode off: fixedTheme for every mode.
 */
function themeFor(slot, get) {
    if (get('followMode') === false) return { theme: theme(get('fixedTheme'), 'mtrack'), why: 'fixed' };
    if (!slot || !KEY[slot]) return { theme: theme(get('modeFallback'), 'factory'), why: 'fallback' };
    return { theme: theme(get(KEY[slot]), DEFAULT[slot]), why: 'mode' };
}

/** What a display is called on the centre screen. */
const THEME_LABEL = { mtrack: 'Ring', glass: 'Glass Wing', apex: 'Apex', vista: 'Vista', brackets: 'Brackets', meridian: 'Horizon', factory: 'BMW cluster' };
/** Does any driving mode (or the fixed display) use one of these designs? */
function uses(get, list) {
    if (get('followMode') === false) return list.indexOf(themeFor(null, get).theme) >= 0;
    return SLOTS.concat([null]).some((s) => list.indexOf(themeFor(s, get).theme) >= 0);
}
const usesMeridian = (get) => uses(get, ['meridian']);

module.exports = { THEME_LABEL, uses, usesMeridian, SLOTS, KEY, DEFAULT, LABEL, themeFor };
