'use strict';
/**
 * mt_artstore.js - the still art of the themes, kept on disk once it is drawn: a head unit draws for seconds what it reads back in a moment. Node 8.
 *
 *   open(folder, stamp)      from now on; stamp: what the art was made by (another one: the old files go). Without it nothing is kept, and get() is always null
 *   get(id) -> Buffer | null     put(id, buffer)      written later and off the main thread; a full or read-only disk only means that nothing is kept
 *   stampOf(folder)          of an app's own files: their names, sizes and times
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const md5 = (s) => crypto.createHash('md5').update(s).digest('hex'), MOST = 48 * 1048576;
let dir = null, used = 0, busy = false; const queue = [], known = {};

function stampOf(folder) { return md5(fs.readdirSync(folder).filter((f) => /^(mt|mer)_.*\.js$|^app\.json$/.test(f)).sort().map((f) => { const s = fs.statSync(path.join(folder, f)); return f + s.size + ':' + Math.round(s.mtimeMs / 1000); }).join()); }
function open(folder, stamp) {
    dir = null; used = 0; queue.length = 0; Object.keys(known).forEach((k) => { delete known[k]; });
    try {
        const d = path.join(folder, 'art'); try { fs.mkdirSync(folder); } catch (e) { /* there */ } try { fs.mkdirSync(d); } catch (e) { /* there */ }
        const own = stamp.slice(0, 12) + '-'; fs.readdirSync(d).forEach((f) => { const p = path.join(d, f); if (f.indexOf(own) !== 0 || !/\.z$/.test(f)) { try { fs.unlinkSync(p); } catch (e) { /* not ours to worry about */ } } else { used += fs.statSync(p).size; known[f] = true; } });
        dir = { d, own };
    } catch (e) { dir = null; }
    return !!dir;
}
const close = () => { dir = null; queue.length = 0; };
const nameOf = (id) => dir.own + md5(id) + '.z';
const has = (id) => !!dir && !!known[nameOf(id)];
function get(id) {
    if (!has(id)) return null; const f = nameOf(id);
    // zlib's own checksum finds a file that was cut short or has gone bad
    try { return zlib.inflateSync(fs.readFileSync(path.join(dir.d, f))); } catch (e) { delete known[f]; fs.unlink(path.join(dir.d, f), () => {}); return null; }
}
function put(id, data) { if (data instanceof Uint8Array && !Buffer.isBuffer(data)) data = Buffer.from(data.buffer, data.byteOffset, data.length); if (!dir || !Buffer.isBuffer(data) || used > MOST || has(id)) return; queue.push({ at: dir, f: nameOf(id), data }); next(); }
/** One at a time: packed by a thread of Node's own, written beside its place and then put there whole. */
function next() {
    if (busy || !queue.length) return; busy = true; const q = queue.shift(), p = path.join(q.at.d, q.f), done = () => { busy = false; next(); };
    zlib.deflate(q.data, { level: 3 }, (e, z) => { if (e || q.at !== dir) return done(); fs.writeFile(p + '.new', z, (x) => { if (x) return fs.unlink(p + '.new', done); fs.rename(p + '.new', p, (r) => { if (!r && q.at === dir) { known[q.f] = true; used += z.length; } done(); }); }); });
}
module.exports = { open, close, has, get, put, stampOf, idle: () => !busy && !queue.length };
