'use strict';
/**
 * mt_fonts.js - the distance-field faces of the designs (tools/bake_font.py): measuring, layout, and the glyph table
 * in cluster-render's font format. Node 8.
 *
 *   const F = require('./mt_fonts');
 *   F.ring                       Inter SemiBold, tabular figures: { name, size, line, ascent, capHeight, sdf, w, h, glyphs, kerning, pixels() }
 *   F.bold, F.regular            Apex's and Vista's: Inter Bold and Regular
 *   F.wide, F.narrow, F.narrowlight   iD7 Track's: Luma's own wide figures; Archivo, narrow, bold and regular
 *   F.width(face, str, capPx, spacing)        the string's width in px when its capitals are capPx tall
 *   F.textBox(face, capPx, baseline)          { size, top }: a text layer's size (line height) and rect top
 *   F.subset(face, chars)     the same face with only these characters
 *   F.glyphTable(face) / F.kerningTable(face) the strings for cluster-render's `font` op
 */

const zlib = require('zlib');

function prepare(f) {
    let px = null;
    f.pixels = () => {
        if (px) return px;
        px = zlib.inflateSync(Buffer.from(f.z, 'base64'));
        return px;
    };
    // cluster-render takes whole atlas pixels only (`code:x,y,w,h,left,top,advance`, `first,second:amount`, all
    // integers: anything else refuses the font, and with it every text layer). Round the baked metrics once, here, so
    // the service and Luma's own layout (widths, glyph cells, sheets) measure the same: under half an atlas pixel a
    // glyph, a fraction of a screen pixel at the sizes the theme draws.
    Object.keys(f.glyphs).forEach((c) => { f.glyphs[c] = f.glyphs[c].map((v) => Math.round(v)); });
    f.kern = Object.create(null);
    Object.keys(f.kerning || {}).forEach((k) => { const v = Math.round(f.kerning[k]); if (v) f.kern[k] = v; });
    return f;
}
const ring = prepare(require('./mt_font_ring'));
/** Read only when first used: Inter Bold and Regular. */
const later = {};
const face = (name, load) => () => later[name] || (later[name] = prepare(load()));

/** Code points of a string (Node 8 has for..of over strings). */
function codes(str) {
    const out = [];
    for (const ch of String(str)) out.push(ch.codePointAt(0));
    return out;
}

/** Width in atlas px at the face's own size (advances, kerning, spacing in atlas px between characters). */
function rawWidth(face, str, spacingAtlas) {
    return spacingAtlas ? measure(face, str, spacingAtlas) : known(face, str).width;
}
/**
 * What was measured before: the same few words and numbers come back many times a second. { width, covers }. At KEEP strings it
 * starts afresh, so it never grows.
 */
const KEEP = 600;
function known(face, str) {
    let m = face.known;
    if (!m || m.size >= KEEP) m = face.known = new Map();
    let k = m.get(str);
    if (!k) m.set(str, k = { width: measure(face, str, 0), covers: codes(str).every((c) => !!face.glyphs[c]) });
    return k;
}
function measure(face, str, spacingAtlas) {
    const cs = codes(str);
    let w = 0;
    for (let i = 0; i < cs.length; i++) {
        const g = face.glyphs[cs[i]] || face.glyphs[32];
        w += g ? g[6] : 0;
        if (i + 1 < cs.length) {
            w += face.kern[cs[i] + ',' + cs[i + 1]] || 0;
            w += spacingAtlas || 0;
        }
    }
    return w;
}

/** Width in screen px with capitals capPx tall, spacing px between characters. */
function width(face, str, capPx, spacing) {
    const k = capPx / face.capHeight;
    return rawWidth(face, str, 0) * k + (spacing ? spacing * Math.max(0, codes(str).length - 1) : 0);
}

/** A text layer for capitals capPx tall on baseline: its size (line height in px) and its rect's top. */
function textBox(face, capPx, baseline) {
    const k = capPx / face.capHeight;
    return { size: face.line * k, top: baseline - face.ascent * k, scale: k };
}

/** The glyph table in cluster-render's format: `code:x,y,w,h,left,top,advance`, whole numbers, space-separated. */
function glyphTable(face) {
    return Object.keys(face.glyphs).map((c) => c + ':' + face.glyphs[c].slice(0, 7).map((v) => Math.round(v)).join(',')).join(' ');
}
/** The kerning table: `first,second:amount`, whole numbers. */
function kerningTable(face) {
    return Object.keys(face.kern).map((k) => k + ':' + Math.round(face.kern[k])).join(' ');
}
/** str in the face's own letters: accents it lacks are left off, anything else it lacks is a question mark. */
function fit(face, str) {
    return Array.from(String(str)).map((ch) => (face.glyphs[ch.codePointAt(0)] ? ch
        : Array.from(ch.normalize('NFD')).filter((c) => !/[\u0300-\u036f]/.test(c)).map((c) => (face.glyphs[c.codePointAt(0)] ? c : '?')).join(''))).join('');
}
/** Whether every character of str is in the face (a text layer advances past a missing one). */
function covers(face, str) { return known(face, str).covers; }

/** A face with only some of its characters, for a design that writes a few words with it: a sixth of the renderer's memory. Measures and looks the same. */
function subset(f, chars) {
    const list = codes(chars).filter((c, i, a) => a.indexOf(c) === i && f.glyphs[c]), W = 512, at = {}; let x = 1, y = 1, row = 0;
    list.sort((a, b) => f.glyphs[b][3] - f.glyphs[a][3]).forEach((c) => { const g = f.glyphs[c]; if (x + g[2] + 1 > W) { x = 1; y += row + 1; row = 0; } at[c] = [x, y].concat(g.slice(2)); x += g[2] + 1; row = Math.max(row, g[3]); });
    const o = Object.assign({}, f, { w: W, h: Math.ceil((y + row + 1) / 4) * 4, glyphs: at, kern: Object.create(null), known: null }); let px = null;
    Object.keys(f.kern).forEach((k) => { const q = k.split(','); if (at[q[0]] && at[q[1]]) o.kern[k] = f.kern[k]; });
    o.pixels = () => { if (px) return px; const from = f.pixels(), to = Buffer.alloc(W * o.h); list.forEach((c) => { const a = f.glyphs[c], b = at[c]; for (let j = 0; j < a[3]; j++) for (let i = 0; i < a[2]; i++) to[(b[1] + j) * W + b[0] + i] = from[(a[1] + j) * f.w + a[0] + i]; }); return (px = to); };
    return o;
}

const exp = module.exports = { ring, subset, codes, rawWidth, width, textBox, glyphTable, kerningTable, covers, fit };
Object.defineProperty(exp, 'bold', { enumerable: true, get: face('bold', () => require('./mt_font_bold')) });
Object.defineProperty(exp, 'regular', { enumerable: true, get: face('regular', () => require('./mt_font_regular')) });
Object.defineProperty(exp, 'wide', { enumerable: true, get: face('wide', () => require('./mt_font_wide')) });
Object.defineProperty(exp, 'narrow', { enumerable: true, get: face('narrow', () => require('./mt_font_narrow')) });
Object.defineProperty(exp, 'narrowlight', { enumerable: true, get: face('narrowlight', () => require('./mt_font_narrowlight')) });
