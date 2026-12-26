'use strict';
/**
 * mt_format.js - how values read on the cluster. Pure, Node 8.
 * A missing value always reads as dashes, never as a number.
 */

const num = (v) => typeof v === 'number' && isFinite(v);
const DASH = '--';

function speed(kmh, calPct) {
    if (!num(kmh)) return DASH;
    const v = kmh * (1 + (num(calPct) ? calPct : 0) / 100);
    return String(Math.max(0, Math.round(v)));
}
function int(v) { return num(v) ? String(Math.round(v)) : DASH; }
function dec1(v) { return num(v) ? (Math.round(v * 10) / 10).toFixed(1) : DASH; }
function clock(c, h24) {
    if (!c || !num(c.h) || !num(c.m)) return '--:--';
    const mm = (c.m < 10 ? '0' : '') + c.m;
    if (h24 !== false) return (c.h < 10 ? '0' : '') + c.h + ':' + mm;
    const h = c.h % 12 === 0 ? 12 : c.h % 12;
    return h + ':' + mm;
}
function duration(min) {
    if (!num(min) || min < 0) return '-:--';
    const h = Math.floor(min / 60), m = Math.round(min % 60);
    return h + ':' + (m < 10 ? '0' : '') + m;
}

/** Miles per gallon from l/100 km. Just after a reset it can be absurd: then it stops at what there is room for. null: not known. */
function mpg(l) { return num(l) && l > 0 ? Math.min(199.9, 235.214583 / l) : null; }

module.exports = { mpg, DASH, speed, int, dec1, clock, duration };
