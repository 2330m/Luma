'use strict';
/**
 * mt_glass_colors.js - the colours a Glass Wing wing can have. Pure, Node 8.
 *
 * The design is painted once, in sapphire and crimson (mt_glass_art.js). Another colour is that picture with its colour swapped, light
 * and dark kept: whatever grey a pixel has stays, what is over it takes the new colour. So white figures and dark glass stay as
 * they are. Never swapped: the red zone of the revs, the shift lights, and what says that something is wrong.
 *
 *   recolor(rgb, id)              [r, g, b] of any scale
 *   paint(data, w, h, id, keep)   an RGBA picture in place; keep(x, y) -> 0..1 how much of a pixel stays as it was
 *   of(get, side)                 the chosen colour: { id, label, t, info, text, tone }
 */
const COLORS = {
    //                              the colour over the grey      a card's bar, a figure under the speed   the song page without a cover
    sapphire: { label: 'Sapphire', t: [0, 0.48, 1], info: '#2f8cff', text: '#58aaff', tone: { h: 213, s: 0.95 } },
    crimson: { label: 'Crimson', t: [1, 0, 0.10], info: '#d5deec', text: '#dbe4f2', tone: { h: 352, s: 0.85 } },
    emerald: { label: 'Emerald', t: [0, 0.80, 0.42], info: '#22d38a', text: '#4be3a4', tone: { h: 152, s: 0.85 } },
    violet: { label: 'Violet', t: [0.52, 0.08, 1], info: '#a06bff', text: '#b78cff', tone: { h: 268, s: 0.85 } },
    ice: { label: 'Ice', t: [0, 0.76, 0.92], info: '#2fd6ee', text: '#66e3f5', tone: { h: 190, s: 0.90 } },
    amber: { label: 'Amber', t: [0.95, 0.50, 0], info: '#d5deec', text: '#dbe4f2', tone: { h: 32, s: 0.95 } },
    graphite: { label: 'Graphite', t: [0.52, 0.60, 0.72], info: '#c3d0e4', text: '#d2dcec', tone: { h: 214, s: 0.72 } },
};
const NATIVE = { left: 'sapphire', right: 'crimson' };
const IDS = Object.keys(COLORS);
const idOf = (get, side) => { const v = get(side === 'left' ? 'glassColorL' : 'glassColorR'); return IDS.indexOf(v) >= 0 ? v : NATIVE[side]; };
const of = (get, side) => Object.assign({ id: idOf(get, side), side }, COLORS[idOf(get, side)]);

function recolor(c, id) {
    const low = Math.min(c[0], c[1], c[2]), over = Math.max(c[0], c[1], c[2]) - low, t = COLORS[id].t;
    return [low + over * t[0], low + over * t[1], low + over * t[2]];
}
/** A colour of the design on a side, as that side's chosen colour has it; the native one exactly as it was. */
const swap = (c, col) => (col.id === NATIVE[col.side] ? c : recolor(c, col.id));

function paint(data, w, h, id, keep) {
    const t = COLORS[id].t, a = t[0], b = t[1], c = t[2];
    for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p += 4) {
        const R = data[p], G = data[p + 1], B = data[p + 2], low = R < G ? (R < B ? R : B) : (G < B ? G : B), over = (R > G ? (R > B ? R : B) : (G > B ? G : B)) - low;
        if (!over || !data[p + 3]) continue;
        const k = keep ? 1 - keep(x, y) : 1; if (k <= 0) continue;
        data[p] = R + (low + over * a - R) * k + 0.5; data[p + 1] = G + (low + over * b - G) * k + 0.5; data[p + 2] = B + (low + over * c - B) * k + 0.5;
    }
    return data;
}

module.exports = { COLORS, IDS, NATIVE, of, recolor, swap, paint };
