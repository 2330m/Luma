'use strict';
/**
 * mt_gallery_state.js - what can stand between iD8 Focus's wings: the song, the phone's map, or one of iD8 Road View's widgets. Pure, Node 8.
 *
 *   PAGES, SWITCH, enabled(get)    what there is; the switch of each; the ones that are switched on, in the BC button's order
 *   unitsOf(get)                   { speed, dist, temp, press }: true for mph, miles, Fahrenheit, psi. One choice for all of them (galleryUnits), or each as under Settings > Units and
 *                                  clock, which Horizon goes by too; the pressure goes with the speed there
 */
const Power = require('./mt_power');
const PAGES = ['media', 'map', 'engine', 'sport', 'trip', 'g', 'tires', 'setup', 'compass', 'range'], SWITCH = { range: 'galleryOnRange', compass: 'galleryOnCompass', map: 'galleryOnMap', engine: 'galleryOnEngine', sport: 'galleryOnSport', trip: 'galleryOnTrip', g: 'galleryOnG', tires: 'galleryOnTires', setup: 'galleryOnSetup' };
const enabled = (get) => Power.without(PAGES.filter((c) => c === 'media' || c === get('galleryCenter') || get(SWITCH[c]) !== false), get);
const UNITS = ['set', 'us', 'metric'];
function unitsOf(get) { const all = get('galleryUnits'), us = (k) => (all === 'us' || all === 'metric' ? all === 'us' : get(k) !== 'metric'), speed = us('merSpeedUnit'); return { speed, dist: us('merDistUnit'), temp: us('merTempUnit'), press: speed }; }
/**
 * What the right wing's scale shows: true for the electric motor's power, false for the revs. A petrol car has the revs. A plug-in hybrid: as chosen, or by itself
 * (auto) the power while the engine stands and the revs while it runs. s.engine: whether it runs, from mt_engine.js, which waits a moment after it stops.
 */
const SCALES = ['auto', 'edrive', 'revs'];
function powerOf(s, get) { const c = get('galleryRight'), run = s.engine === undefined ? typeof s.rpm === 'number' && s.rpm > 0 : s.engine; return get('_petrol') !== true && c !== 'revs' && typeof s.ePowerPct === 'number' && (c === 'edrive' || !run); }
const TIRES = ['car', 'oem'], oem = (get) => get('galleryTires') === 'oem';
module.exports = { UNITS, SCALES, powerOf, TIRES, oem, PAGES, SWITCH, enabled, unitsOf };
