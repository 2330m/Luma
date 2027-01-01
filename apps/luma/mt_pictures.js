'use strict';
/**
 * mt_pictures.js - the app's pictures of the themes and head-up displays: blueprints (mt_blueprints.js, made by tools/bake_blueprints.py), unpacked when a
 * page first shows one. The unpacking is zlib's own, off the main thread, one picture at a time: the cluster's gauges share this process and never wait for it.
 *   new Pictures({ setImage, onReady, log })
 *   id(name, size)     the image's id for cv.image(), or 0 while it is not there yet (it is then on its way, and onReady() is called). size: 1, 2 or 4, by how
 *                      much smaller. Of the whole ones only the last few are kept.
 *   has(name); SIZE(name)
 */
const zlib = require('zlib');
/** The ids of the kit's pixel images are numbers; nothing else in Luma uses any. */
const FIRST = 100, WHOLE = 4;
let all = null;
const pack = () => all || (all = require('./mt_blueprints'));

/** One byte a pixel and its colors -> RGBA, n times smaller, each pixel the mean of those it stands for. */
function paint(p, bytes, n) {
    const w = Math.floor(p.w / n), h = Math.floor(p.h / n), out = new Uint8Array(w * h * 4);
    if (n === 1) {
        const lut = new Uint32Array(256), at = new Uint8Array(lut.buffer), to = new Uint32Array(out.buffer);
        for (let i = 0; i < 256; i++) { at[i * 4] = p.pal[i * 3] || 0; at[i * 4 + 1] = p.pal[i * 3 + 1] || 0; at[i * 4 + 2] = p.pal[i * 3 + 2] || 0; at[i * 4 + 3] = 255; }
        for (let i = 0; i < to.length; i++) to[i] = lut[bytes[i]];
        return { w, h, data: out };
    }
    const d = n * n;
    for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) {
        let r = 0, g = 0, b = 0;
        for (let j = 0; j < n; j++) for (let i = 0, q = (y * n + j) * p.w + x * n; i < n; i++, q++) { const c = bytes[q] * 3; r += p.pal[c]; g += p.pal[c + 1]; b += p.pal[c + 2]; }
        out[o] = r / d; out[o + 1] = g / d; out[o + 2] = b / d; out[o + 3] = 255;
    }
    return { w, h, data: out };
}

class Pictures {
    constructor(o) { this.o = o; this.made = {}; this.queue = []; this.busy = false; this.next = FIRST; this.free = []; this.used = 0; }
    has(name) { return Object.prototype.hasOwnProperty.call(pack(), name); }
    id(name, size) {
        const n = size || 1, key = name + '/' + n, m = this.made[key];
        if (m) { m.at = ++this.used; return m.id; }
        if (this.has(name)) { this.made[key] = { id: 0, at: ++this.used, n }; this.queue.push([key, name, n]); this._work(); }
        return 0;
    }
    _work() {
        if (this.busy || !this.queue.length) return;
        // what was asked for last is what the page shows now
        const job = this.queue.pop(), key = job[0], p = pack()[job[1]], n = job[2]; this.busy = true;
        zlib.inflateRaw(Buffer.from(p.z, 'base64'), (e, bytes) => {
            this.busy = false;
            try {
                if (e || bytes.length !== p.w * p.h) throw e || new Error('its size is wrong');
                const im = paint(p, bytes, n), id = this._place(n); this.o.setImage(id, im.w, im.h, im.data); this.made[key] = { id, at: ++this.used, n };
                if (this.o.onReady) this.o.onReady();
            } catch (x) { if (this.o.log) this.o.log.error('picture ' + job[1] + ': ' + (x && x.message)); }      // it stays away: the page draws its frame alone
            this._work();
        });
    }
    /** An id: a new one, or for a whole picture that of the one not shown for longest. */
    _place(n) {
        if (n === 1) { const L = Object.keys(this.made).filter((k) => this.made[k].n === 1 && this.made[k].id).sort((a, b) => this.made[a].at - this.made[b].at); if (L.length >= WHOLE) { const id = this.made[L[0]].id; delete this.made[L[0]]; return id; } }
        return this.next++;
    }
}
module.exports = { Pictures, paint, WHOLE };
