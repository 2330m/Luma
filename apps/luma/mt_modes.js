'use strict';
/**
 * mt_modes.js - which display each driving mode gets. Pure, Node 8.
 *
 * Slots (mt_decode.driveMode): ecopro, comfort, sport, sportind, sportplus, adaptive. Each has a setting whose
 * value is 'mtrack' (the Ring design, mt_ring.js), 'apex' (Apex, mt_apex.js), 'vista' (Vista, mt_vista.js), 'boomerang' (iD7 Track, mt_boomerang.js), 'mwing' (iD8 Road View, mt_mwing.js), 'slant' (iD8 Sport, mt_slant.js), 'gallery' (iD8 Focus, mt_gallery.js), 'id8drive' (iD8 Drive, mt_id8drive.js), 'msport' (iD7 M-Sport, mt_msport.js), 'meridian' (Horizon, the map design, mt_meridian.js) or 'factory' (BMW's own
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

const theme = (v, d) => (v === 'mtrack' || v === 'apex' || v === 'vista' || v === 'boomerang' || v === 'mwing' || v === 'slant' || v === 'gallery' || v === 'id8drive' || v === 'msport' || v === 'meridian' || v === 'factory' ? v : d);

/**
 * The display for slot under the settings (get(key)): { theme: 'mtrack' | 'apex' | 'vista' | 'boomerang' | 'mwing' | 'slant' | 'gallery' | 'id8drive' | 'msport' | 'meridian' | 'factory', why }.
 * oneTheme: that one for every mode ('off': each mode its own). followMode and fixedTheme said the same before 2.11 (carried over by moveOn()).
 */
function themeFor(slot, get) {
    const one = theme(get('oneTheme'), null); if (one) return { theme: one, why: 'fixed' };
    if (get('followMode') === false) return { theme: theme(get('fixedTheme'), 'mtrack'), why: 'fixed' };
    if (!slot || !KEY[slot]) return { theme: theme(get('modeFallback'), 'factory'), why: 'fallback' };
    return { theme: theme(get(KEY[slot]), DEFAULT[slot]), why: 'mode' };
}

/** Every design, in the order the BC button steps through them. */
const DESIGNS = ['mtrack', 'apex', 'vista', 'boomerang', 'mwing', 'slant', 'gallery', 'id8drive', 'msport', 'meridian'];
/** What a display is called on the centre screen. */
const THEME_LABEL = { mtrack: 'Ring', apex: 'Apex', vista: 'Vista', boomerang: 'iD7 Track', mwing: 'iD8 Road View', slant: 'iD8 Sport', gallery: 'iD8 Focus', id8drive: 'iD8 Drive', msport: 'iD7 M-Sport', meridian: 'Horizon', factory: 'BMW cluster' };
/** Does any driving mode (or the fixed display) use one of these designs? */
function uses(get, list) {
    if (theme(get('oneTheme'), null) || get('followMode') === false) return list.indexOf(themeFor(null, get).theme) >= 0;
    return SLOTS.concat([null]).some((s) => list.indexOf(themeFor(s, get).theme) >= 0);
}
const usesMeridian = (get) => uses(get, ['meridian']);

/**
 * Choices saved before: one that names a design Luma no longer has (Glass Wing and Brackets went with 2.12) becomes what its mode has by default;
 * and followMode and fixedTheme, before there was oneTheme.
 */
const GONE = ['glass', 'brackets'], FALL = { oneTheme: 'off', modeFallback: 'factory', fixedTheme: 'mtrack' };
function moveOn(settings) {
    Object.keys(DEFAULT).forEach((s) => { if (GONE.indexOf(settings.get(KEY[s])) >= 0) settings.set(KEY[s], DEFAULT[s]); });
    Object.keys(FALL).forEach((k) => { if (GONE.indexOf(settings.get(k)) >= 0) settings.set(k, FALL[k]); });
    if (settings.get('followMode') !== false) return; if (!theme(settings.get('oneTheme'), null)) settings.set('oneTheme', theme(settings.get('fixedTheme'), 'mtrack')); settings.set('followMode', true);
}

module.exports = { moveOn, DESIGNS, THEME_LABEL, uses, usesMeridian, SLOTS, KEY, DEFAULT, LABEL, themeFor };
