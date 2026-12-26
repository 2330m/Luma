'use strict';
/**
 * mt_glass_cover.js - the song page takes its colours from the album cover: the strongest one, and a second one well apart from it.
 * Grey, black and white do not count; without a cover, or with one that has no colour, it is the cluster's own blue. Pure, Node 8.
 *
 *   colorsOf(img)        img = { width, height, data RGBA } or null -> { a, b }, each { h, s }
 *   uniformsOf(colors)   { u_ca, u_cb }: the colour at half lightness, and how much darker it is as a large area
 *   rgb(c, l)            one of them as '#rrggbb', l: its lightness 0..1
 */
const { scaleCrop } = require('./mer_jpeg');

const PLAIN = { a: { h: 213, s: 0.95 }, b: { h: 232, s: 0.85 } };
const N = 48;

function colorsOf(img) {
    if (!img) return PLAIN;
    const d = scaleCrop(img, N, N), bin = new Array(36).fill(0), sat = new Array(36).fill(0);
    let all = 0;
    for (let k = 0; k < d.length; k += 4) {
        const R = d[k] / 255, G = d[k + 1] / 255, B = d[k + 2] / 255, hi = Math.max(R, G, B), v = hi - Math.min(R, G, B);
        if (v < 0.12) continue;
        const h = (hi === R ? ((G - B) / v + 6) % 6 : hi === G ? (B - R) / v + 2 : (R - G) / v + 4) * 60, w = v * v * (0.4 + hi), b = Math.floor(h / 10) % 36;
        bin[b] += w; sat[b] += w * v / hi; all += w;
    }
    if (all < N * N * 0.006) return PLAIN;
    const near = bin.map((x, k) => bin[(k + 35) % 36] * 0.6 + x + bin[(k + 1) % 36] * 0.6), top = near.indexOf(Math.max.apply(null, near));
    const apart = near.map((v, k) => { const e = Math.abs(k - top); return Math.min(e, 36 - e) >= 4 ? v : 0; }), two = apart.indexOf(Math.max.apply(null, apart));
    const tone = (k) => ({ h: k * 10 + 5, s: Math.max(0.72, Math.min(1, bin[k] ? sat[k] / bin[k] : 0.8)) }), a = tone(top);
    return { a, b: apart[two] > near[top] * 0.12 ? tone(two) : { h: (a.h + (a.h > 25 && a.h < 100 ? 338 : 28)) % 360, s: a.s } };
}

function vec(c, l) {
    const q = l < 0.5 ? l * (1 + c.s) : l + c.s - l * c.s, p = 2 * l - q;
    return [c.h + 120, c.h, c.h - 120].map((h) => {
        const t = ((h % 360) + 360) % 360;
        return Math.round((t < 60 ? p + (q - p) * t / 60 : t < 180 ? q : t < 240 ? p + (q - p) * (240 - t) / 60 : p) * 1000) / 1000;
    });
}
const rgb = (c, l) => '#' + vec(c, l).map((v) => { const s = Math.round(v * 255).toString(16); return s.length < 2 ? '0' + s : s; }).join('');
/** The eye sees yellow and green much brighter than blue: large areas in those colours are drawn darker, for the night. */
const wide = (c) => Math.round((1 - 0.42 * Math.max(0, Math.cos((c.h - 88) * Math.PI / 180))) * 1000) / 1000;
const uniformsOf = (o) => ({ u_ca: vec(o.a, 0.5).concat(wide(o.a)), u_cb: vec(o.b, 0.5).concat(wide(o.b)) });

module.exports = { PLAIN, colorsOf, uniformsOf, rgb, vec };
