/* panel.js - draws a scene (scene.js) with WebGL 1, the same shading language as the car's OpenGL ES 2: layers bottom to
 * top, effects with their uniforms, values and animations, text from the app's own atlas, the hosted map under the
 * lowest layer over its place, cut-outs last. Everything the car would complain about lands in panel.errors. */
(function () {
  'use strict';
/* From Meridian by Drake1804 (GPL-3.0-or-later), changed for Luma on 2026-12-25. */
  const VS = '#version 100\nattribute vec2 a_p; attribute vec2 a_uv; varying vec2 v_uv; void main() { v_uv = a_uv; gl_Position = vec4(a_p, 0.0, 1.0); }';
  const TEXT = '#version 100\nprecision mediump float; varying vec2 v_uv; uniform sampler2D u_atlas; uniform vec4 u_color; void main() { gl_FragColor = u_color * texture2D(u_atlas, v_uv).r; }';
  const COPY = '#version 100\nprecision mediump float; varying vec2 v_uv; uniform sampler2D u_tex; void main() { gl_FragColor = texture2D(u_tex, v_uv); }';

  function Panel(cv, w, h) {
    this.cv = cv; this.W = w; this.H = h; this.errors = []; this.seenErrors = {};
    const gl = this.gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
    this.high = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision;
    this.buf = gl.createBuffer(); this.progs = new Map(); this.tex = new Map(); this.byShader = new Map();
    this.textProg = this.program(TEXT, 'text'); this.copyProg = this.program(COPY, 'copy');
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    this.draws = 0;
  }
  Panel.prototype.fail = function (key, s) { if (this.seenErrors[key]) return; this.seenErrors[key] = 1; this.errors.push(s); console.error(s); };

  Panel.prototype.program = function (fs, name) {
    const have = this.byShader.get(fs); if (have) return have;
    const gl = this.gl, sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) this.fail(name + src.length, name + ': ' + gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'a_p'); gl.bindAttribLocation(p, 1, 'a_uv'); gl.linkProgram(p);
    const o = { p, u: {}, ok: gl.getProgramParameter(p, gl.LINK_STATUS) };
    if (!o.ok) this.fail(name + 'link', name + ' link: ' + gl.getProgramInfoLog(p));
    else for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace(/\[0\]$/, ''); o.u[nm] = { type: a.type, size: a.size, loc: gl.getUniformLocation(p, nm) }; }
    this.byShader.set(fs, o);
    return o;
  };
  Panel.prototype.texture = function (ref, a, px) {
    const gl = this.gl; let t = this.tex.get(ref); if (!t) this.tex.set(ref, t = { t: gl.createTexture() });
    gl.bindTexture(gl.TEXTURE_2D, t.t);
    const f = a.format === 'r8' ? gl.LUMINANCE : gl.RGBA, s = /bilinear/.test(a.sampling) ? gl.LINEAR : gl.NEAREST;
    gl.texImage2D(gl.TEXTURE_2D, 0, f, a.w, a.h, 0, f, gl.UNSIGNED_BYTE, px);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, s); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, s);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    t.version = a.version;
  };
  Panel.prototype.mapTexture = function (canvas) {
    const gl = this.gl; if (!this.mapTex) this.mapTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.mapTex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((p) => gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR)); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((p) => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
  };

  const BLENDS = {
    alpha: (g) => g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE_MINUS_SRC_ALPHA), premultiplied: (g) => g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA),
    add: (g) => g.blendFunc(g.SRC_ALPHA, g.ONE), none: (g) => g.blendFunc(g.ONE, g.ZERO)
  };

  /* quads: [x, y, w, h, u0, v0, u1, v1] in the layer's pixels; X: the layer's transform */
  Panel.prototype.quads = function (q, X) {
    const gl = this.gl, d = new Float32Array(q.length * 24), W = this.W, H = this.H; let n = 0;
    const put = (x, y, u, v) => { const p = X(x, y); d[n++] = p[0] / W * 2 - 1; d[n++] = 1 - p[1] / H * 2; d[n++] = u; d[n++] = v; };
    for (const [x, y, w, h, a, b, c, e] of q) { put(x, y, a, b); put(x + w, y, c, b); put(x, y + h, a, e); put(x + w, y, c, b); put(x + w, y + h, c, e); put(x, y + h, a, e); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    gl.drawArrays(gl.TRIANGLES, 0, q.length * 6); this.draws++;
  };
  const valueNow = (v, now) => { for (const k in v.anims) return Scene.play(v.anims[k], now); return v.v; };
  function transform(l, now) {
    let r = l.rotate || 0, tx = 0, ty = 0, sx = l.sx, sy = l.sy;
    for (const k in l.anims) { const a = l.anims[k]; if (a.property === 'uniform') continue; const v = Scene.play(a, now); if (a.property === 'rotate') r = v[0]; else if (a.property === 'translate') { tx += v[0]; ty += v[1]; } else { sx = v[0]; sy = v[1]; } }
    const px = l.px === undefined ? l.w / 2 : l.px, py = l.py === undefined ? l.h / 2 : l.py, c = Math.cos(r * Math.PI / 180), s = Math.sin(r * Math.PI / 180);
    return (x, y) => { const a = (x - px) * sx, b = (y - py) * sy; return [l.x + px + a * c - b * s + tx, l.y + py + a * s + b * c + ty]; };
  }

  Panel.prototype.setUniform = function (P, name, v, l) {
    const gl = this.gl, u = P.u[name];
    if (!u) return this.fail(l.ref + name, 'layer ' + l.ref + ' (' + this.nameOf(l) + '): the shader has no uniform ' + name);
    const n = { [gl.FLOAT]: 1, [gl.FLOAT_VEC2]: 2, [gl.FLOAT_VEC3]: 3, [gl.FLOAT_VEC4]: 4 }[u.type];
    if (!n || v.length % n || v.length > n * u.size) return this.fail(l.ref + name + 'n', 'layer ' + l.ref + ' (' + this.nameOf(l) + '): ' + name + ' got ' + v.length + ' numbers');
    if (!v.every(Number.isFinite)) return this.fail(l.ref + name + 'x', 'layer ' + l.ref + ': ' + name + ' is not a number');
    gl['uniform' + n + 'fv'](u.loc, new Float32Array(v)); u.set = true;
  };
  Panel.prototype.nameOf = function (l) { const m = /^\s*#version 100\s*\/\/ ?(\w[\w -]*)/.exec(l.fs || ''); return m ? m[1] : l.kind; };

  Panel.prototype.layer = function (scene, l, now) {
    const gl = this.gl, X = transform(l, now);
    if (l.kind === 'text') {
      const f = scene.items.get(l.font), a = scene.items.get(f.asset), t = this.tex.get(f.asset); if (!t) return;
      const q = Scene.layout(l, f); if (!q.length) return;
      let c = [l.color[0] * l.color[3], l.color[1] * l.color[3], l.color[2] * l.color[3], l.color[3]];
      for (const k in l.anims) if (l.anims[k].property === 'uniform' && l.anims[k].name === 'u_color') c = Scene.play(l.anims[k], now);
      if (c[3] <= 0) return;
      if (c[0] > c[3] + 0.01 || c[1] > c[3] + 0.01 || c[2] > c[3] + 0.01) this.fail(l.ref + 'pm', 'text ' + l.ref + ': animated colour is not premultiplied: ' + c.map((v) => v.toFixed(2)));
      BLENDS.premultiplied(gl); gl.useProgram(this.textProg.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.t);
      gl.uniform1i(this.textProg.u.u_atlas.loc, 0); gl.uniform4fv(this.textProg.u.u_color.loc, c);
      return this.quads(q.map((g) => [g[0], g[1], g[2], g[3], g[4] / a.w, g[5] / a.h, (g[4] + g[6]) / a.w, (g[5] + g[7]) / a.h]), X);
    }
    if (l.kind !== 'effect') return;
    const P = this.program(l.fs, this.nameOf(l)); if (!P.ok) return;
    gl.useProgram(P.p); (BLENDS[l.blend] || BLENDS.alpha)(gl);
    for (const n in P.u) P.u[n].set = /^gl_/.test(n);
    for (const n in l.uniforms) if (!l.links[n]) this.setUniform(P, n, l.uniforms[n].v, l);
    for (const n in l.links) { const v = scene.items.get(l.links[n]); if (v) this.setUniform(P, n, valueNow(v, now), l); }
    for (const k in l.anims) if (l.anims[k].property === 'uniform') this.setUniform(P, l.anims[k].name, Scene.play(l.anims[k], now), l);
    if (l.time && P.u.u_time) this.setUniform(P, 'u_time', [now / 1000 % 3600], l);
    let unit = 0, ready = true;
    for (const s in l.binds) { const t = this.tex.get(l.binds[s]); if (!P.u[s]) { this.fail(l.ref + s, 'layer ' + l.ref + ': the shader has no sampler ' + s); continue; } if (!t) { ready = false; continue; } gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.uniform1i(P.u[s].loc, unit++); P.u[s].set = true; }
    if (!ready) return;                                     // the asset is still on its way
    for (const n in P.u) if (!P.u[n].set) this.fail(l.ref + n + 'unset', 'layer ' + l.ref + ' (' + this.nameOf(l) + '): ' + n + ' is never set (0)');
    this.quads([[0, 0, l.w, l.h, 0, 0, 1, 1]], X);
  };

  Panel.prototype.draw = function (scene, now, mapReady) {
    const gl = this.gl; gl.viewport(0, 0, this.cv.width, this.cv.height); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.draws = 0;
    const S = scene.stack('panel'), h = scene.hosting('map'), H = scene.hosts.map;
    const map = () => { if (!mapReady || !this.mapTex) return; BLENDS.premultiplied(gl); gl.useProgram(this.copyProg.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.mapTex); gl.uniform1i(this.copyProg.u.u_tex.loc, 0); this.quads([[H.x, H.y, H.w, H.h, 0, 0, 1, 1]], (x, y) => [x, y]); };
    for (const l of S) {
      const here = h && h.state === 'live' && h.anchor === l.ref;
      if (here && !h.over) map();
      this.layer(scene, l, now);
      if (here && h.over) map();
    }
    for (const k in scene.cutouts) { const c = scene.cutouts[k]; if (c.target !== 'panel') continue; const s = this.cv.width / this.W; gl.enable(gl.SCISSOR_TEST); gl.scissor(c.x * s, (this.H - c.y - c.h) * s, c.w * s, c.h * s); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST); }
    return S.length;
  };
  window.Panel = Panel;
})();
