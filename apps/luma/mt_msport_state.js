'use strict';
/**
 * mt_msport_state.js - what can stand inside iD7 M-Sport's right arc (between the arcs is the phone's map, whenever a phone sends one), and its choices. What a choice means is iD8 Focus's (mt_gallery_state.js): asFocus() hands it this design's
 * settings under the names it knows. Pure, Node 8.
 */
const Power = require('./mt_power');
const Fs = require('./mt_gallery_state');
/** 'gear': the gear, large; 'clean': nothing. */
const PAGES = ['gear', 'media', 'trip', 'engine', 'sport', 'g', 'tires', 'setup', 'clean'], SWITCH = { media: 'msportOnMedia', engine: 'msportOnEngine', sport: 'msportOnSport', g: 'msportOnG', tires: 'msportOnTires', setup: 'msportOnSetup', trip: 'msportOnTrip', clean: 'msportOnClean' };
const OWN = { galleryRight: 'msportRight', galleryUnits: 'msportUnits', galleryTurn: 'msportTurn', galleryRow: 'msportRow' }, BADGES = ['m', 'name', 'none'];
const asFocus = (get) => (k) => (k === 'galleryColor' ? 'sport' : get ? get(OWN[k] || k) : undefined);
const enabled = (get) => Power.without(PAGES.filter((c) => c === 'gear' || c === get('msportCenter') || get(SWITCH[c]) !== false), get);
const mapOn = (get) => get('msportOnMap') !== false;
const unitsOf = (get) => Fs.unitsOf(asFocus(get)), powerOf = (s, get) => Fs.powerOf(s, asFocus(get)), badgeOf = (get) => (BADGES.indexOf(get('msportBadge')) >= 0 ? get('msportBadge') : 'm');
module.exports = { PAGES, SWITCH, OWN, BADGES, badgeOf, asFocus, enabled, unitsOf, powerOf, mapOn, SCALES: Fs.SCALES, UNITS: Fs.UNITS };
