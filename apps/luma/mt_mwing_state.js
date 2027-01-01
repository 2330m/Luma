'use strict';
/**
 * mt_mwing_state.js - what the M-Wing design shows, apart from how it looks (mt_mwing.js). Pure, Node 8. A value the car does not send is a dash.
 *
 *   CENTERS               the pages between the gauges: the phone's map, or Luma's sign
 *   modeOf(s)             the words on the plate: the driving mode, and what drives the car if it has an electric motor
 *   letterOf(s)           the selector's letter beside the big gear: D, S or M; nothing where the big one is a letter itself
 */
const Gs = require('./mt_shared');
const { driveOf } = require('./mt_boomerang_state');

const CENTERS = ['map', 'clean'];
/** The car does not say whether two or four wheels drive, so nothing here does either. */
function modeOf(s, petrol) {
    const mode = Gs.resolveBadge(s.mode).label, drive = petrol || typeof s.ePowerPct !== 'number' ? '' : driveOf(s).replace('ENGINE + ELECTRIC', 'HYBRID');
    return [mode === Gs.DASH ? '' : mode, drive === mode ? '' : drive].filter(Boolean);
}
const letterOf = (s) => (s.stage === 'D' && s.gearNo !== null ? (s.program === 'S' || s.program === 'M' ? s.program : 'D') : '');

module.exports = { CENTERS, modeOf, letterOf };
