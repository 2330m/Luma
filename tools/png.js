'use strict';
/** A PNG writer for the bake tools: 8-bit gray (1 channel) or RGBA (4), each row with the filter that packs best. */
const zlib = require('zlib');
const CRC = new Int32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? -306674912 ^ (n >>> 1) : n >>> 1; return n; });
const crc = (b) => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'ascii'); data.copy(b, 8); b.writeUInt32BE(crc(b.slice(4, 8 + data.length)), 8 + data.length); return b; }
function png(w, h, ch, px) {
    const stride = w * ch, out = Buffer.alloc((stride + 1) * h), at = (y, x) => (x < 0 || y < 0 ? 0 : px[y * stride + x]);
    const F = [() => 0, (y, x) => at(y, x - ch), (y, x) => at(y - 1, x), (y, x) => (at(y, x - ch) + at(y - 1, x)) >> 1,
        (y, x) => { const a = at(y, x - ch), b = at(y - 1, x), c = x < ch ? 0 : at(y - 1, x - ch), p = a + b - c, A = Math.abs(p - a), B = Math.abs(p - b), D = Math.abs(p - c); return A <= B && A <= D ? a : B <= D ? b : c; }];
    for (let y = 0; y < h; y++) {
        let best = 0, low = Infinity;
        F.forEach((f, k) => { let s = 0; for (let x = 0; x < stride; x++) { const v = (px[y * stride + x] - f(y, x)) & 255; s += v < 128 ? v : 256 - v; } if (s < low) { low = s; best = k; } });
        out[y * (stride + 1)] = best; for (let x = 0; x < stride; x++) out[y * (stride + 1) + 1 + x] = (px[y * stride + x] - F[best](y, x)) & 255;
    }
    const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = ch === 4 ? 6 : 0;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(out, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
module.exports = { png };
