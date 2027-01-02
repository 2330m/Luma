'use strict';
/**
 * mt_id8drive_state.js - what can stand between iD8 Drive's wings, and its choices. What a choice means is iD8 Focus's (mt_gallery_state.js): asFocus() hands it this design's
 * settings under the names it knows. Pure, Node 8.
 */
const Power = require('./mt_power');
const Fs = require('./mt_gallery_state');
/** 'speed': no widget, the speed itself in the middle and none outside. */
const PAGES = Fs.PAGES.concat('speed'), SWITCH = { range: 'id8driveOnRange', compass: 'id8driveOnCompass', map: 'id8driveOnMap', engine: 'id8driveOnEngine', sport: 'id8driveOnSport', g: 'id8driveOnG', tires: 'id8driveOnTires', setup: 'id8driveOnSetup', trip: 'id8driveOnTrip', speed: 'id8driveOnSpeed' };
const OWN = { galleryCenter: 'id8driveCenter', galleryRight: 'id8driveRight', galleryTires: 'id8driveTires', galleryUnits: 'id8driveUnits', galleryTurn: 'id8driveTurn', galleryRow: 'id8driveRow', galleryColor: 'id8driveColor' };
const asFocus = (get) => (k) => (get ? get(OWN[k] || k) : undefined);
const enabled = (get) => Power.without(PAGES.filter((c) => c === 'media' || c === get('id8driveCenter') || get(SWITCH[c]) !== false), get);
const unitsOf = (get) => Fs.unitsOf(asFocus(get)), powerOf = (s, get) => Fs.powerOf(s, asFocus(get)), oem = (get) => Fs.oem(asFocus(get));
module.exports = { PAGES, SWITCH, OWN, asFocus, enabled, unitsOf, powerOf, oem, SCALES: Fs.SCALES, TIRES: Fs.TIRES, UNITS: Fs.UNITS };
