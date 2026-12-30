'use strict';
/**
 * mt_redline.js - where the revs turn yellow and red: one setting for all seven designs. Pure, Node 8.
 *
 *   of(get) -> { warn, red, cut, flash }   rpm: the yellow line from warn, WARN under the red; the red from red on; cut: the line where the engine cuts
 *                                          its fuel (6,500 in a 530e), null where the red begins there or after it; flash: from here on the marks flash
 *   zone(get, max) -> [warn, red, cut]     the same as parts of a scale up to max, for a shader; no cut: 2
 */
const STEPS = [], DEFAULT = 6000, WARN = 500, CUT = 6500;
for (let r = 4500; r <= 6750; r += 250) STEPS.push(r);

function of(get) {
    const v = Number(get('redline')), red = STEPS.indexOf(v) >= 0 ? v : DEFAULT;
    return { warn: red - WARN, red, cut: red <= CUT - 250 ? CUT : null, flash: Math.max(red, Math.min(red + 400, CUT - 100)) };
}
function zone(get, max) { const z = of(get), r = (x) => Math.round(x / max * 100000) / 100000; return [r(z.warn), r(z.red), z.cut === null ? 2 : r(z.cut)]; }

module.exports = { STEPS, DEFAULT, WARN, CUT, of, zone };
