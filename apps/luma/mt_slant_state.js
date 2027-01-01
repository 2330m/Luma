'use strict';
/**
 * mt_slant_state.js - what stands on the iD8 Sport design's left pane: its own four bars, the phone's map, or one of iD8 Road View's widgets (its engine and sport are
 * in the bars already). Pure, Node 8.
 *
 *   PAGES, SWITCH, enabled(get)    what there is; the switch of each; the ones that are switched on, in the BC button's order
 */
const PAGES = ['map', 'bars', 'g', 'tires', 'setup', 'media'], SWITCH = { map: 'slantOnMap', g: 'slantOnG', tires: 'slantOnTires', setup: 'slantOnSetup', media: 'slantOnMedia' };
const enabled = (get) => PAGES.filter((c) => c === 'bars' || c === get('slantLeft') || get(SWITCH[c]) !== false);
module.exports = { PAGES, SWITCH, enabled };
