/* scene.js - what the car's drawing service (cluster-render) holds for one app: layers, assets, fonts, values,
 * cut-outs, hosted map. The bench server runs every message through it and refuses what the car would refuse; the
 * page keeps the same state from the same messages and draws it.
 *
 * Written from cluster-render's PROTOCOL.md (0.11.0); its limits and the wording of its refusals. Not covered, and
 * refused here so that nobody relies on it: canvases, meshes, scene files, videos of our own. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.Scene = make();
})(this, function () {
  'use strict';
/* From Meridian by Drake1804 (GPL-3.0-or-later), changed for Luma on 2026-12-25. */

  const CLASS = { ambient: 0, content: 1, overlay: 2, alert: 3 };
  const TARGETS = { map: [1088, 480], panel: [1920, 720], hud: [800, 480] };
  const BLEND = ['alpha', 'add', 'none', 'premultiplied', 'max', 'min', 'subtract'];
  const INTERP = ['linear', 'step', 'ease_in', 'ease_out', 'ease_in_out', 'smooth'];
  const WIDTH = { float: 1, vec2: 2, vec3: 3, vec4: 4 };
  const RESERVED = ['u_mvp', 'u_mv', 'u_m', 'u_v', 'u_p', 'u_normal'];
  const LIMIT = { layers: 64, assets: 16, fonts: 8, values: 32, cutouts: 8, anims: 16, keys: 256, links: 32, uniforms: 32,
    shader: 65536, memory: 16 * 1024 * 1024, map: 1632 * 656 * 1.5 * 4 };      // map: what the map's own picture takes of the memory

  const LAYER_KEYS = { class: 's', z: 'n', x: 'n', y: 'n', w: 'n', h: 'n', visible: 'n', exclusive: 'n', prewarm: 'n', preload: 'n', contend: 'n',
    guide_hold: 'n', yield: 'n', remember: 'n', others_fps: 'n', hosted: 's', opacity: 'n', rotate: 'n', sx: 'n', sy: 'n', px: 'n', py: 'n' };

  const nums = (s) => String(s).trim().split(/\s+/).map(Number);
  const ok = (a) => a.every((v) => typeof v === 'number' && isFinite(v));

  /* text on a font's glyph table: "code:x,y,w,h,left,top,advance ..." */
  function glyphTable(f, aw, ah) {
    const G = new Map();
    for (const part of String(f.glyphs).trim().split(/\s+/)) {
      const i = part.indexOf(':'), code = Number(part.slice(0, i)), v = part.slice(i + 1).split(',').map(Number);
      if (!(code > 0 && code <= 0x10ffff) || (code >= 0xd800 && code < 0xe000) || v.length !== 7 || !v.every(Number.isInteger)) return 'glyph ' + part.slice(0, i) + ': not code:x,y,w,h,left,top,advance';
      const [x, y, w, h, left, top, adv] = v;
      if (x < 0 || y < 0 || w < 0 || h < 0 || x + w > aw || y + h > ah) return 'glyph ' + code + ': its box is outside the atlas';
      if (Math.abs(left) > 2048 || Math.abs(top) > 2048 || adv < 0 || adv > 2048) return 'glyph ' + code + ': an offset or advance is out of range';
      if (G.has(code)) return 'glyph ' + code + ' comes twice';
      G.set(code, { x, y, w, h, left, top, adv });
    }
    if (G.size > 1024) return 'a font has at most 1024 glyphs';
    return G;
  }
  function kerningTable(s, G) {
    const K = new Map();
    if (!s) return K;
    for (const part of String(s).trim().split(/\s+/)) {
      const m = /^(\d+),(\d+):(-?\d+)$/.exec(part);
      if (!m) return 'kerning ' + part + ': not first,second:amount';
      if (!G.has(+m[1]) || !G.has(+m[2])) return 'kerning ' + m[1] + ',' + m[2] + ': a glyph the font lacks';
      K.set(m[1] + ',' + m[2], +m[3]);
    }
    if (K.size > 4096) return 'a font has at most 4096 kerning pairs';
    return K;
  }

  function Scene() {
    this.items = new Map(); this.cutouts = {}; this.hosts = {}; this.seq = 1; this.warnings = [];
  }
  Scene.prototype.count = function (type) { let n = 0; this.items.forEach((i) => { if (i.type === type) n++; }); return n; };
  Scene.prototype.memory = function () {
    let b = 0;
    this.items.forEach((i) => { if (i.type === 'asset') b += i.bytes * (/^etc2/.test(i.format) ? 1 : 2); else if (i.type === 'layer' && i.kind === 'image') b += i.iw * i.ih * 8; });
    return b;
  };
  Scene.prototype.warn = function (s) { this.warnings.push(s); };

  Scene.prototype.fields = function (l, m) {
    for (const k in LAYER_KEYS) {
      if (m[k] === undefined) continue;
      if (LAYER_KEYS[k] === 'n' && !(typeof m[k] === 'number' && isFinite(m[k]))) return k + ' is not a number';
      if (k === 'class' && CLASS[m[k]] === undefined) return 'no such class ' + m[k];
      if (k === 'z' && Math.abs(m[k]) > 1000) return 'z is -1000 to 1000';
      l[k] = m[k];
    }
    if (m.blend !== undefined) { if (BLEND.indexOf(m.blend) < 0) return 'no such blend ' + m.blend; l.blend = m.blend; }
    for (const k in m) if (/^(blend_|color_mask|depth|stencil|cull)/.test(k)) return 'the bench does not know ' + k;
    return null;
  };
  Scene.prototype.style = function (l, m) {
    if (m.align !== undefined) { if (['left', 'center', 'right'].indexOf(m.align) < 0) return 'align is left, center or right'; l.align = m.align; }
    if (m.spacing !== undefined) { if (!(Math.abs(m.spacing) <= 1024)) return 'spacing is -1024 to 1024'; l.spacing = m.spacing; }
    if (m.size !== undefined) { if (!(m.size >= 0 && m.size <= 2048)) return 'size is 0 to 2048'; l.size = m.size; }
    if (m.color !== undefined) { const c = nums(m.color); if (c.length !== 4 || !ok(c)) return 'color is r g b a'; l.color = c; }
    if (m.text !== undefined) { if (unescape(encodeURIComponent(m.text)).length > 1024) return 'text is at most 1024 bytes of UTF-8'; l.text = String(m.text); }
    return null;
  };

  const OPS = {
    layer(m) {
      if (!(m.ref > 0)) return 'ref must be a positive number';
      if (this.items.has(m.ref)) return 'ref in use';
      const T = TARGETS[m.target]; if (!T) return 'no such target';
      if (this.count('layer') >= LIMIT.layers) return 'too many layers';
      const l = { type: 'layer', ref: m.ref, seq: this.seq++, target: m.target, kind: m.kind, class: 'content', z: 0, x: 0, y: 0, w: T[0], h: T[1], visible: 1, exclusive: 0,
        opacity: 1, rotate: 0, sx: 1, sy: 1, blend: 'alpha', uniforms: {}, binds: {}, links: {}, anims: {} };
      const e = this.fields(l, m); if (e) return e;
      if (m.kind === 'effect') {
        if (typeof m.fs !== 'string' || !m.fs) return 'an effect needs a fragment shader (fs)';
        if (m.fs.length > LIMIT.shader) return 'a shader is at most 65536 bytes';
        l.fs = m.fs; l.vs = m.vs || null; l.time = m.time ? 1 : 0;
      } else if (m.kind === 'text') {
        const f = this.items.get(m.font);
        if (!f || f.type !== 'font') return 'no such font';
        if (f.target !== m.target) return "the font's asset is on another target";
        l.font = m.font; l.max = m.max === undefined ? 64 : m.max; l.align = 'left'; l.spacing = 0; l.size = 0; l.color = [1, 1, 1, 1]; l.text = ''; l.blend = 'premultiplied';
        if (!(l.max >= 1 && l.max <= 256)) return 'max is 1 to 256';
        const s = this.style(l, m); if (s) return s;
      } else if (m.kind === 'image') { l.iw = m.iw; l.ih = m.ih; l.sampling = m.sampling || 'nearest'; } else return 'the bench draws effect, text and image layers only';
      this.items.set(m.ref, l);
      return null;
    },
    set(m) {
      const l = this.items.get(m.ref);
      if (!l || l.type !== 'layer') return 'no such layer';
      return this.fields(l, m);
    },
    asset(m) {
      if (!(m.ref > 0)) return 'ref must be a positive number';
      if (this.items.has(m.ref)) return 'ref in use';
      if (!TARGETS[m.target]) return 'no such target';
      if (this.count('asset') >= LIMIT.assets) return 'too many assets';
      if (!(m.w >= 1 && m.w <= 2048 && m.h >= 1 && m.h <= 2048)) return 'an asset is 1 to 2048 pixels wide and high';
      const per = { rgba8: 4, r8: 1, etc2rgba: 1, etc2rgb: 0.5 }[m.format || 'rgba8'];
      if (!per) return 'no such format';
      const a = { type: 'asset', ref: m.ref, target: m.target, format: m.format || 'rgba8', w: m.w, h: m.h, bytes: m.w * m.h * per, sampling: m.sampling || 'nearest', wrap: m.wrap || 'clamp', version: 0 };
      this.items.set(m.ref, a);
      if (this.memory() + LIMIT.map > LIMIT.memory) { this.items.delete(m.ref); return "the service's pixel memory is full"; }
      return null;
    },
    font(m) {
      if (this.items.has(m.ref)) return 'ref in use';
      const a = this.items.get(m.asset);
      if (!a || a.type !== 'asset' || a.format !== 'r8') return "a font's atlas is an r8 asset";
      if (this.count('font') >= LIMIT.fonts) return 'too many fonts';
      if (!(Number.isInteger(m.line) && m.line >= 1 && m.line <= 2048)) return 'line is 1 to 2048';
      const f = { type: 'font', ref: m.ref, target: a.target, asset: m.asset, line: m.line, glyphs: m.glyphs, kerning: m.kerning || '', sdf: m.sdf || 0 };
      const e = this.tables(f); if (e) return e;
      this.items.set(m.ref, f);
      return null;
    },
    text(m) {
      const l = this.items.get(m.ref);
      if (!l || l.kind !== 'text') return 'no such text layer';
      return this.style(l, m);
    },
    uniform(m) {
      const l = this.items.get(m.ref);
      if (!l || l.kind !== 'effect') return 'no such effect layer';
      if (RESERVED.indexOf(m.name) >= 0) return m.name + " is the renderer's";
      const v = nums(m.v), w = m.type ? WIDTH[m.type] : 0;
      if (!ok(v) || (!m.type && v.length > 4) || (m.type && (!w || v.length % w))) return 'v is not a value of its type';
      if (!(m.name in l.uniforms) && Object.keys(l.uniforms).length >= LIMIT.uniforms) return 'a quad holds at most 32 uniforms';
      l.uniforms[m.name] = { v, type: m.type || null };
      return null;
    },
    bind(m) {
      const l = this.items.get(m.ref), a = this.items.get(m.asset);
      if (!l || l.kind !== 'effect') return 'no such effect layer';
      if (!a || a.type !== 'asset') return 'no such asset';
      l.binds[m.sampler] = m.asset;
      return null;
    },
    value(m) {
      const have = this.items.get(m.ref), v = nums(m.v === undefined ? 0 : m.v);
      if (have) {
        if (have.type !== 'value') return 'ref in use';
        if (v.length !== WIDTH[have.vtype] || !ok(v)) return 'v is not a ' + have.vtype;
        have.v = v; return null;
      }
      const vtype = m.type || 'float';
      if (!WIDTH[vtype]) return 'type is float, vec2, vec3 or vec4';
      if (v.length !== WIDTH[vtype] || !ok(v)) return 'v is not a ' + vtype;
      if (this.count('value') >= LIMIT.values) return 'too many values';
      this.items.set(m.ref, { type: 'value', ref: m.ref, target: m.target, vtype, v, anims: {} });
      return null;
    },
    link(m) {
      const l = this.items.get(m.ref);
      if (!l || l.kind !== 'effect') return 'no such effect layer';
      if (!m.value) { delete l.links[m.name]; return null; }
      const v = this.items.get(m.value);
      if (!v || v.type !== 'value') return 'no such value';
      if (v.target !== l.target) return 'the value is on another target';
      for (const k in l.anims) if (l.anims[k].name === m.name) return 'an animation plays the uniform: stop it first';
      if (!(m.name in l.links) && Object.keys(l.links).length >= LIMIT.links) return 'a layer has at most 32 links';
      l.links[m.name] = m.value;
      return null;
    },
    animate(m, now) {
      const l = this.items.get(m.ref);
      if (!l || (l.type !== 'layer' && l.type !== 'value')) return 'no such layer';
      const keys = String(m.keys).trim().split(/\s+/).map((k) => { const i = k.indexOf(':'); return [Number(k.slice(0, i))].concat(k.slice(i + 1).split(',').map(Number)); });
      if (!keys.length || keys.length > LIMIT.keys) return 'an animation has 1 to 256 keys';
      const n = keys[0].length - 1;
      for (let i = 0; i < keys.length; i++) {
        if (keys[i].length - 1 !== n || !ok(keys[i])) return 'every key has the same number of values';
        if (i && !(keys[i][0] > keys[i - 1][0])) return 'the keys’ times are not ascending';
      }
      if (INTERP.indexOf(m.interp || 'linear') < 0) return 'no such interp ' + m.interp;
      if (l.type === 'value') {
        if (l.vtype === 'vec2') return 'a vec2 value is set, not animated';
        if (n !== WIDTH[l.vtype]) return 'the keys do not fit the value';
        if (m.property && m.property !== 'value') return 'a value has no property ' + m.property;
      } else {
        const want = { rotate: [1], translate: [3], scale: [3], uniform: [1, 3, 4] }[m.property];
        if (!want) return 'no such property ' + m.property;
        if (want.indexOf(n) < 0) return 'a ' + m.property + ' key has ' + want.join(' or ') + ' values';
        if (m.property === 'uniform') {
          if (!m.name) return 'which uniform?';
          if (l.links[m.name]) return 'the uniform follows a value';
        }
      }
      if (!l.anims[m.anim] && Object.keys(l.anims).length >= LIMIT.anims) return 'a layer plays at most 16 animations';
      l.anims[m.anim] = { property: m.property || 'value', name: m.name || null, keys, loop: m.loop ? 1 : 0, interp: m.interp || 'linear', at: now };
      return null;
    },
    stop(m) {
      const l = this.items.get(m.ref);
      if (!l || !l.anims) return 'no such layer';
      delete l.anims[m.anim];
      return null;
    },
    host(m) {
      if (!m.into || !TARGETS[m.into] || !TARGETS[m.target] || m.into === m.target) return 'no such target';
      if (!(m.w >= 64 && m.h >= 32)) return 'a host is at least 64x32';
      if (m.layout && !/^[a-z0-9][a-z0-9._-]{0,63}\/[a-z0-9][a-z0-9_-]{0,31}$/.test(m.layout)) return 'layout must be <owner>/<name>: ' + m.layout;
      this.hosts[m.target] = { into: m.into, target: m.target, x: m.x, y: m.y, w: m.w, h: m.h, shown: m.shown === undefined ? 1 : m.shown, hide: m.hide || 0, layout: m.layout || '' };
      return null;
    },
    unhost(m) { delete this.hosts[m.target]; return null; },
    cutout(m) {
      if (!TARGETS[m.target]) return 'no such target';
      const key = m.target + ' ' + (m.id || 0);
      if (!(m.w > 0 && m.h > 0)) { delete this.cutouts[key]; return null; }
      if (!this.cutouts[key] && Object.keys(this.cutouts).length >= LIMIT.cutouts) return 'a target has at most 8 cut-outs';
      this.cutouts[key] = { target: m.target, x: m.x, y: m.y, w: m.w, h: m.h };
      return null;
    },
    drop(m) {
      const i = this.items.get(m.ref);
      if (!i) return 'no such ref';
      let used = null;
      this.items.forEach((o) => {
        if (i.type === 'asset' && o.type === 'layer') for (const s in o.binds) if (o.binds[s] === m.ref) used = 'asset in use';
        if (i.type === 'asset' && o.type === 'font' && o.asset === m.ref) used = 'asset in use: a font draws from it';
        if (i.type === 'font' && o.type === 'layer' && o.font === m.ref) used = 'font in use';
      });
      if (used) return used;
      if (i.type === 'value') this.items.forEach((o) => { if (o.links) for (const n in o.links) if (o.links[n] === m.ref) delete o.links[n]; });
      this.items.delete(m.ref);
      return null;
    }
  };

  /* takes one message; what comes back is the refusal's reason, or null */
  Scene.prototype.apply = function (m, now) {
    const f = Object.prototype.hasOwnProperty.call(OPS, m.op) ? OPS[m.op] : null;
    return f ? f.call(this, m, now) : 'unknown op ' + m.op;
  };
  Scene.prototype.tables = function (f) {
    const a = this.items.get(f.asset);
    const G = glyphTable(f, a.w, a.h); if (typeof G === 'string') return G;
    const K = kerningTable(f.kerning, G); if (typeof K === 'string') return K;
    Object.defineProperty(f, 'G', { value: G, enumerable: false }); Object.defineProperty(f, 'K', { value: K, enumerable: false });
    return null;
  };
  Scene.prototype.frame = function (ref, rects, bytes) {
    const a = this.items.get(ref);
    if (!a || !(a.type === 'asset' || a.kind === 'image')) return 'no such asset';
    const w = a.type === 'asset' ? a.w : a.iw, h = a.type === 'asset' ? a.h : a.ih, per = a.type === 'asset' ? a.bytes / (w * h) : 4;
    let need = rects.length ? 0 : w * h * per;
    for (const r of rects) { if (r.w < 1 || r.h < 1 || r.x + r.w > w || r.y + r.h > h) return 'a rect is outside the image'; need += r.w * r.h * per; }
    if (need !== bytes) return 'a whole asset is ' + need + ' bytes, not ' + bytes;
    if (/^etc2/.test(a.format || '') && (rects.length || a.version)) return 'an ' + a.format + ' asset is sent once';
    a.version = (a.version || 0) + 1;
    return null;
  };

  /* bottom to top: the visible layers of a target from its topmost exclusive layer on */
  Scene.prototype.stack = function (target) {
    let L = [];
    this.items.forEach((i) => { if (i.type === 'layer' && i.target === target && i.visible) L.push(i); });
    L.sort((a, b) => CLASS[a.class] - CLASS[b.class] || a.z - b.z || a.seq - b.seq);
    for (let i = L.length - 1; i >= 0; i--) if (L[i].exclusive) { L = L.slice(i); break; }
    return L;
  };
  /* where the hosted map goes: { after: true/false, anchor } in the stack, or why it is nowhere */
  Scene.prototype.hosting = function (target) {
    const h = this.hosts[target];
    if (!h) return null;
    if (!h.shown) return { state: 'waiting', reason: 'it shows the target nowhere (shown 0)' };
    for (const l of this.stack(h.into)) {
      if (l.x < h.x + h.w && l.x + l.w > h.x && l.y < h.y + h.h && l.y + l.h > h.y && !(l.kind === 'image' && !l.opacity)) return { state: 'live', reason: '', anchor: l.ref, over: !!l.exclusive };
    }
    return { state: 'waiting', reason: 'no layer of the client is drawn over its rect on ' + h.into };
  };

  Scene.prototype.toJSON = function () { return { items: Array.from(this.items.values()), cutouts: this.cutouts, hosts: this.hosts, seq: this.seq }; };
  Scene.from = function (j) {
    const s = new Scene();
    j.items.forEach((i) => s.items.set(i.ref, i)); s.cutouts = j.cutouts; s.hosts = j.hosts; s.seq = j.seq;
    s.items.forEach((i) => { if (i.type === 'font') s.tables(i); });
    return s;
  };

  /* ---------- playing animations and laying out text, as the service does ---------- */
  const curve = { ease_in: (u) => u * u * u, ease_out: (u) => 1 - Math.pow(1 - u, 3), ease_in_out: (u) => (u < 0.5 ? 4 * u * u * u : 1 - 4 * Math.pow(1 - u, 3)) };
  Scene.play = function (a, now) {
    const K = a.keys, last = K[K.length - 1];
    let t = now - a.at;
    if (a.loop && last[0] > 0) t %= last[0];
    if (t <= K[0][0]) return K[0].slice(1);
    if (t >= last[0]) return last.slice(1);
    let i = 0; while (t >= K[i + 1][0]) i++;
    const p = K[i], q = K[i + 1], dt = q[0] - p[0];
    if (a.interp === 'step') return p.slice(1);
    const at = (u) => p.slice(1).map((v, n) => {
      const w = q[n + 1];
      if (a.interp === 'linear') return v + (w - v) * u;
      if (a.interp !== 'smooth') return v + (w - v) * curve[a.interp](u);
      const m1 = i > 0 ? (w - K[i - 1][n + 1]) / (q[0] - K[i - 1][0]) * dt : w - v, m2 = i + 2 < K.length ? (K[i + 2][n + 1] - v) / (K[i + 2][0] - p[0]) * dt : w - v;
      return (2 * u * u * u - 3 * u * u + 1) * v + (u * u * u - 2 * u * u + u) * m1 + (3 * u * u - 2 * u * u * u) * w + (u * u * u - u * u) * m2;
    });
    const u = (t - p[0]) / dt;
    if (a.interp === 'linear') return at(u);
    const s = Math.min(16, dt), j = Math.min(s - 1, Math.floor(u * s)), A = at(j / s), B = j + 1 === s ? q.slice(1) : at((j + 1) / s), f = u * s - j;      // the service plays an eased curve as 16 straight pieces
    return A.map((v, n) => v + (B[n] - v) * f);
  };

  /* quads of a text layer in the layer's own pixels: [x, y, w, h, atlas x, y, w, h] */
  Scene.layout = function (l, f) {
    const s = (l.size || l.h) / f.line, out = [], space = f.G.get(32);
    let pen = 0, prev = null, n = 0;
    for (const ch of l.text) {
      const c = ch.codePointAt(0), g = f.G.get(c);
      if (prev !== null) pen += (f.K.get(prev + ',' + c) || 0) * s + l.spacing;
      prev = c;
      if (!g) { pen += space ? space.adv * s : 0; continue; }
      if (g.w && g.h && n < l.max) { out.push([Math.floor(pen + g.left * s + 0.5), Math.floor(g.top * s + 0.5), g.w * s, g.h * s, g.x, g.y, g.w, g.h]); n++; }
      pen += g.adv * s;
    }
    const room = l.w - pen, dx = l.align === 'right' ? Math.floor(room + 0.5) : l.align === 'center' ? Math.floor(room / 2 + 0.5) : 0, cut = [];
    for (const q of out) {                                    // cut at the layer's edges, the atlas box with them
      const x0 = Math.max(0, q[0] + dx), y0 = Math.max(0, q[1]), x1 = Math.min(l.w, q[0] + dx + q[2]), y1 = Math.min(l.h, q[1] + q[3]);
      if (x1 <= x0 || y1 <= y0) continue;
      const kx = q[6] / q[2], ky = q[7] / q[3];
      cut.push([x0, y0, x1 - x0, y1 - y0, q[4] + (x0 - q[0] - dx) * kx, q[5] + (y0 - q[1]) * ky, (x1 - x0) * kx, (y1 - y0) * ky]);
    }
    cut.width = pen; cut.lost = out.reduce((m, q) => Math.max(m, -(q[0] + dx), q[0] + dx + q[2] - l.w, -q[1], q[1] + q[3] - l.h), 0);      // how much of a character does not fit into the layer
    return cut;
  };

  Scene.TARGETS = TARGETS; Scene.LIMIT = LIMIT;
  return Scene;
});
