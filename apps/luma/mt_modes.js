'use strict';
/**
 * mt_modes.js - which display each driving mode gets. Pure, Node 8.
 *
 * Slots (mt_decode.driveMode): ecopro, comfort, sport, sportind, sportplus, adaptive. Each has a setting whose
 * value is 'mtrack' (Luma's own design), 'meridian' (shown as Horizon: the map design, mt_meridian.js) or 'factory' (BMW's own
 * cluster). Defaults (app.json): Eco Pro BMW's, the way back at a button; Comfort and Adaptive Meridian, Sport, Sport Individual and Sport+ Luma. With no drive mode from the car, modeFallback.
 */

const SLOTS = ['ecopro', 'comfort', 'sport', 'sportind', 'sportplus', 'adaptive'];
const KEY = {
    ecopro: 'modeEcoPro', comfort: 'modeComfort', sport: 'modeSport', sportind: 'modeSportInd',
    sportplus: 'modeSportPlus', adaptive: 'modeAdaptive',
};
const DEFAULT = { ecopro: 'factory', comfort: 'meridian', sport: 'mtrack', sportind: 'mtrack', sportplus: 'mtrack', adaptive: 'meridian' };
const LABEL = { ecopro: 'ECO PRO', comfort: 'COMFORT', sport: 'SPORT', sportind: 'SPORT INDIVIDUAL', sportplus: 'SPORT+', adaptive: 'ADAPTIVE' };

const theme = (v, d) => (v === 'mtrack' || v === 'meridian' || v === 'factory' ? v : d);

/**
 * The display for slot under the settings (get(key)): { theme: 'mtrack' | 'meridian' | 'factory', why }.
 * followMode off: fixedTheme for every mode.
 */
function themeFor(slot, get) {
    if (get('followMode') === false) return { theme: theme(get('fixedTheme'), 'mtrack'), why: 'fixed' };
    if (!slot || !KEY[slot]) return { theme: theme(get('modeFallback'), 'factory'), why: 'fallback' };
    return { theme: theme(get(KEY[slot]), DEFAULT[slot]), why: 'mode' };
}

/** What a display is called on the centre screen. */
const THEME_LABEL = { mtrack: 'Luma', meridian: 'Horizon', factory: 'BMW cluster' };
/** Does any driving mode (or the fixed display) use Meridian? */
function usesMeridian(get) {
    if (get('followMode') === false) return themeFor(null, get).theme === 'meridian';
    return SLOTS.concat([null]).some((s) => themeFor(s, get).theme === 'meridian');
}

module.exports = { THEME_LABEL, usesMeridian, SLOTS, KEY, DEFAULT, LABEL, themeFor };
