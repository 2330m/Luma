'use strict';
/*
 * The emulator page: draws what the stand-in cluster-render holds for the `panel` target, the way the service
 * draws it, in WebGL 1 (GLSL ES 1.00, as the KOMBI):
 *   - effect layers: the app's own fragment shaders over a quad at the layer's rect, v_uv 0,0 at its top-left,
 *     uniforms (arrays too), samplers bound to the app's assets, uniforms linked to shared values
 *   - text layers: laid out from the font's glyph table (advances, kerning, spacing, alignment, whole pixels),
 *     each glyph a quad sampling the distance-field atlas
 *   - order: class (ambient, content, overlay, alert), then z, then the newer on top; only while the panel is
 *     shown or lingering
 * Under it, a stand-in for BMW's own cluster (not BMW's artwork): gauges, the car's badge (a grey box), the right-hand BC card in slot 0x200
 * (the KOMBI takes it off screen while the panel shows), the bottom strip with the gear letter. Over it, the
 * telltales (the panel is under them on the car) and the hood line (the car view).
 * ?only=1 shows just the 1920 x 720 stage (screenshots); ?car=0 starts without the car view.
 */
(function () {
    const Q = new URLSearchParams(location.search);
    if (Q.get('only') === '1') document.body.classList.add('only');
    if (Q.get('car') === '0') document.getElementById('carview').checked = false;
    if (Q.get('backdrop') === '0') document.getElementById('showBackdrop').checked = false;
    if (Q.get('tell') === '0') document.getElementById('telltales').checked = false;

    const HUD = Q.get('hud') === '1';      // the head-up display in place of the cluster: its 800 x 480 at the top left
    const W = 1920, H = 720;
    const HOOD = [[0, 273], [100, 138], [200, 85], [300, 57], [400, 36], [500, 21], [600, 18], [700, 12], [800, 3], [900, 2],
        [1000, 1], [1100, 2], [1200, 5], [1300, 10], [1400, 19], [1500, 37], [1600, 67], [1700, 84], [1800, 128], [1900, 196], [1920, 240]];
    const glc = document.getElementById('gl');
    const gl = glc.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
    const deriv = gl.getExtension('OES_standard_derivatives');
    const bctx = document.getElementById('backdrop').getContext('2d');
    const octx = document.getElementById('over').getContext('2d');
    let scene = null, car = null, app = null;
    window.__emu = { frames: 0, errors: [], ready: false };

    /* ---------------- GL helpers ---------------- */
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
    const VS = 'attribute vec2 a_position; uniform vec4 e_rect; varying vec2 v_uv;\n' +
        'void main() { v_uv = a_position; vec2 p = e_rect.xy + a_position * e_rect.zw; gl_Position = vec4(p.x / 960.0 - 1.0, 1.0 - p.y / 360.0, 0.0, 1.0); }';
    function compile(type, src) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const e = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(e); }
        return s;
    }
    function program(vs, fs) {
        const p = gl.createProgram();
        gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
        gl.bindAttribLocation(p, 0, 'a_position');
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        const info = {};
        const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < n; i++) {
            const u = gl.getActiveUniform(p, i);
            const name = u.name.replace(/\[0\]$/, '');
            info[name] = { loc: gl.getUniformLocation(p, u.name), type: u.type, size: u.size };
        }
        return { p, u: info };
    }
    const TEXT_FS = (deriv ? '#extension GL_OES_standard_derivatives : enable\n' : '') +
        'precision mediump float; varying vec2 v_t; uniform sampler2D u_atlas; uniform vec4 u_color; uniform float u_sdf; uniform float u_aa;\n' +
        'void main() { float v = texture2D(u_atlas, v_t).r; float a;\n' +
        ' if (u_sdf > 0.0) { float w = ' + (deriv ? 'max(fwidth(v) * 0.75, 0.002)' : 'u_aa') + '; a = smoothstep(0.5 - w, 0.5 + w, v); } else a = v;\n' +
        ' gl_FragColor = u_color * a; }';   // u_color premultiplied, as the service's text shader takes it
    const TEXT_VS = 'attribute vec2 a_position; attribute vec2 a_t; varying vec2 v_t; void main() { v_t = a_t; gl_Position = vec4(a_position.x / 960.0 - 1.0, 1.0 - a_position.y / 360.0, 0.0, 1.0); }';
    let textProg = null;
    function textProgram() {
        if (textProg) return textProg;
        const p = gl.createProgram();
        gl.attachShader(p, compile(gl.VERTEX_SHADER, TEXT_VS)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, TEXT_FS));
        gl.bindAttribLocation(p, 0, 'a_position'); gl.bindAttribLocation(p, 1, 'a_t');
        gl.linkProgram(p);
        textProg = { p, atlas: gl.getUniformLocation(p, 'u_atlas'), color: gl.getUniformLocation(p, 'u_color'), sdf: gl.getUniformLocation(p, 'u_sdf'), aa: gl.getUniformLocation(p, 'u_aa'), buf: gl.createBuffer() };
        return textProg;
    }

    const programs = {};     // client:ref:hash -> program | { error }
    const textures = {};     // client:ref -> { tex, version, loading }
    function texture(cid, a) {
        const key = cid + ':' + a.ref;
        let t = textures[key];
        if (!t) { t = textures[key] = { tex: gl.createTexture(), version: -1, loading: false, ready: false }; }
        if (t.version !== a.version && !t.loading && a.have) {
            t.loading = true;
            const want = a.version;
            fetch('/asset?c=' + cid + '&r=' + a.ref).then((r) => r.arrayBuffer()).then((buf) => {
                const px = new Uint8Array(buf);
                gl.bindTexture(gl.TEXTURE_2D, t.tex);
                gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
                const fmt = a.format === 'r8' ? gl.LUMINANCE : gl.RGBA;
                gl.texImage2D(gl.TEXTURE_2D, 0, fmt, a.w, a.h, 0, fmt, gl.UNSIGNED_BYTE, px);
                const f = a.sampling === 'bilinear' ? gl.LINEAR : gl.NEAREST;
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                t.version = want; t.loading = false; t.ready = true;
            }).catch(() => { t.loading = false; });
        }
        return t.ready ? t.tex : null;
    }
    function effectProgram(cid, l) {
        const key = cid + ':' + l.ref + ':' + l.fsHash;
        if (programs[key]) return programs[key];
        programs[key] = { pending: true };
        fetch('/shader?c=' + cid + '&r=' + l.ref).then((r) => r.text()).then((fs) => {
            try { programs[key] = program(VS, fs); } catch (e) {
                programs[key] = { error: String(e.message || e) };
                window.__emu.errors.push('layer ' + l.ref + ': ' + e.message);
                fetch('/shader-error', { method: 'POST', body: JSON.stringify({ c: cid, r: l.ref, reason: String(e.message || e) }) });
            }
        }).catch((e) => { programs[key] = { error: 'the shader could not be fetched: ' + e }; });
        return programs[key];
    }
    /** As the service refuses them: a bind to a sampler the shader lacks, a link to a uniform it lacks (once a layer). */
    const checked = {};
    function checkNames(cid, l, pr) {
        const key = cid + ':' + l.ref + ':' + l.fsHash + ':' + Object.keys(l.binds).join(',') + ':' + Object.keys(l.links).join(',');
        if (checked[key]) return;
        checked[key] = true;
        const refuse = (op, reason) => {
            window.__emu.errors.push('layer ' + l.ref + ': ' + reason);
            fetch('/refusal', { method: 'POST', body: JSON.stringify({ c: cid, r: l.ref, op, reason }) });
        };
        Object.keys(l.binds).forEach((s) => { if (!pr.u[s] || pr.u[s].type !== gl.SAMPLER_2D) refuse('bind', 'the shader has no sampler ' + s); });
        Object.keys(l.links).forEach((n) => { if (!pr.u[n]) refuse('link', 'the shader has no uniform ' + n); });
    }
    function setUniform(u, v) {
        const T = gl;
        switch (u.type) {
            case T.FLOAT: gl.uniform1fv(u.loc, v); break;
            case T.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break;
            case T.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break;
            case T.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break;
            case T.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, v); break;
            default: break;
        }
    }
    const width = { 5126: 1, 35664: 2, 35665: 3, 35666: 4, 35676: 16 };

    function drawEffect(cid, client, l) {
        const pr = effectProgram(cid, l);
        if (!pr || !pr.p) return;
        checkNames(cid, l, pr);
        gl.useProgram(pr.p);
        gl.bindBuffer(gl.ARRAY_BUFFER, quad);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.uniform4f(gl.getUniformLocation(pr.p, 'e_rect'), l.x, l.y, l.w, l.h);
        Object.keys(pr.u).forEach((name) => {
            const u = pr.u[name];
            if (u.type === gl.SAMPLER_2D) return;
            let v = l.uniforms[name] ? l.uniforms[name].v : null;
            if (l.links[name] !== undefined) v = l.links[name];
            if (!v) return;
            const need = (width[u.type] || 1) * u.size;
            const arr = new Float32Array(need);
            for (let i = 0; i < need && i < v.length; i++) arr[i] = v[i];
            setUniform(u, arr);
        });
        let unit = 0, ok = true;
        Object.keys(l.binds).forEach((sampler) => {
            const a = client.assets.find((x) => x.ref === l.binds[sampler]);
            const tex = a && texture(cid, a);
            if (!tex) { ok = false; return; }
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, tex);
            if (pr.u[sampler]) gl.uniform1i(pr.u[sampler].loc, unit);
            unit++;
        });
        if (!ok) return;
        gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    function codes(s) { const out = []; for (const ch of String(s)) out.push(ch.codePointAt(0)); return out; }
    function drawText(cid, client, l) {
        const f = client.fonts.find((x) => x.ref === l.font);
        if (!f || !l.text) return;
        const a = client.assets.find((x) => x.ref === f.asset);
        const tex = a && texture(cid, a);
        if (!tex) return;
        const size = l.size || l.h, k = size / f.line, cs = codes(l.text), space = f.glyphs['32'];
        // the service's layout: advances, kerning and spacing between characters, whole-pixel glyph corners
        const items = [];
        let pen = 0, n = 0;
        for (let i = 0; i < cs.length && n < l.max; i++) {
            const g = f.glyphs[String(cs[i])];
            if (g && g[2] && g[3]) { items.push({ g, x: pen }); n++; }
            pen += (g ? g[6] : space ? space[6] : 0) * k;
            if (i + 1 < cs.length) pen += (f.kerning[cs[i] + ',' + cs[i + 1]] || 0) * k + (l.spacing || 0);
        }
        const wText = pen;
        const x0 = l.align === 'center' ? Math.round(l.x + (l.w - wText) / 2) : l.align === 'right' ? Math.round(l.x + l.w - wText) : l.x;
        const v = [];
        items.forEach((it) => {
            const g = it.g;
            const gx = Math.round(x0 + it.x + g[4] * k), gy = Math.round(l.y + g[5] * k), gw = g[2] * k, gh = g[3] * k;
            // cut at the rect
            const cx0 = Math.max(gx, l.x), cy0 = Math.max(gy, l.y), cx1 = Math.min(gx + gw, l.x + l.w), cy1 = Math.min(gy + gh, l.y + l.h);
            if (cx1 <= cx0 || cy1 <= cy0) return;
            const u0 = (g[0] + (cx0 - gx) / k) / a.w, v0 = (g[1] + (cy0 - gy) / k) / a.h, u1 = (g[0] + (cx1 - gx) / k) / a.w, v1 = (g[1] + (cy1 - gy) / k) / a.h;
            v.push(cx0, cy0, u0, v0, cx1, cy0, u1, v0, cx0, cy1, u0, v1, cx0, cy1, u0, v1, cx1, cy0, u1, v0, cx1, cy1, u1, v1);
        });
        if (!v.length) return;
        const tp = textProgram();
        gl.useProgram(tp.p);
        gl.bindBuffer(gl.ARRAY_BUFFER, tp.buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STREAM_DRAW);
        gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
        gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(tp.atlas, 0);
        const c = l.color || [1, 1, 1, 1];
        gl.uniform4f(tp.color, c[0], c[1], c[2], c[3]);
        gl.uniform1f(tp.sdf, f.sdf || 0);
        gl.uniform1f(tp.aa, Math.min(0.25, 0.5 / ((f.sdf || 1) * 2 * k)));
        gl.drawArrays(gl.TRIANGLES, 0, v.length / 4);
        gl.disableVertexAttribArray(1);
    }

    const CLASS = { ambient: 0, content: 1, overlay: 2, alert: 3 };
    function drawPanel() {
        gl.viewport(0, 0, W, H);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        if (!scene) return;
        const st = (HUD ? scene.hud : scene.panel).state;
        if (st !== 'shown' && st !== 'lingering') return;
        gl.enable(gl.BLEND);
        const all = [];
        // a layer in error is not drawn (a refused shader, a text whose glyphs the renderer refused)
        scene.clients.forEach((c) => c.layers.forEach((l) => { if (l.target === (HUD ? 'hud' : 'panel') && l.visible && !l.error && l.state !== 'error') all.push({ c, l }); }));
        all.sort((a, b) => (CLASS[a.l.klass] - CLASS[b.l.klass]) || (a.l.z - b.l.z) || (a.c.id - b.c.id) || (a.l.order - b.l.order));
        // the hosted map lies over its host's ambient layers and under the others. The stand-in is on the canvas below, so a hole is made for it
        const host = car && car.map && (scene.clients.find((c) => c.host && c.host.state === 'live' && (c.host.into === 'hud') === HUD) || {}).host;
        let cut = !host;
        all.forEach((it) => {
            if (!cut && (CLASS[it.l.klass] > 0)) {
                cut = true; gl.enable(gl.SCISSOR_TEST); gl.scissor(host.x, H - host.y - host.h, host.w, host.h); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST);
            }
            if (it.l.kind === 'effect') {
                gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
                drawEffect(it.c.id, it.c, it.l);
            } else {
                gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
                drawText(it.c.id, it.c, it.l);
            }
        });
    }

    /**
     * How long each effect layer takes to draw (emulator/perf.js): every visible one on its own, n times, in ms a draw. A software
     * GPU, so only good for comparing one shader with another: the KOMBI's numbers are its own.
     */
    window.__emu.shaderCost = function (n) {
        const px = new Uint8Array(4), done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px), out = [];
        gl.viewport(0, 0, W, H); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        scene.clients.forEach((c) => c.layers.forEach((l) => {
            if (l.target !== 'panel' || !l.visible || l.error || l.kind !== 'effect') return;
            drawEffect(c.id, c, l); done();
            const t = performance.now();
            for (let i = 0; i < n; i++) drawEffect(c.id, c, l);
            done(); out.push({ ref: l.ref, z: l.z, w: l.w, h: l.h, x: l.x, y: l.y, ms: (performance.now() - t) / n });
        }));
        return out;
    };

    /* ---------------- BMW's cluster, a stand-in (not BMW's artwork) ---------------- */
    function arcGauge(x, y, r, v, max, label, unit, ticks) {
        const ctx = bctx, a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
        ctx.lineWidth = 3; ctx.strokeStyle = '#3a3f4a';
        ctx.beginPath(); ctx.arc(x, y, r, a0, a1); ctx.stroke();
        ctx.lineWidth = 2;
        for (let i = 0; i <= ticks; i++) {
            const a = a0 + (a1 - a0) * i / ticks;
            ctx.strokeStyle = '#6d7480';
            ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r - 14), y + Math.sin(a) * (r - 14)); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.stroke();
            ctx.fillStyle = '#8b929d'; ctx.font = '22px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText(String(Math.round(max * i / ticks / (label === 'rpm' ? 1000 : 1))), x + Math.cos(a) * (r - 40), y + Math.sin(a) * (r - 40) + 8);
        }
        const a = a0 + (a1 - a0) * Math.min(1, Math.max(0, v / max));
        ctx.strokeStyle = '#ff6a3a'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r * 0.25), y + Math.sin(a) * (r * 0.25)); ctx.lineTo(x + Math.cos(a) * (r - 6), y + Math.sin(a) * (r - 6)); ctx.stroke();
        ctx.fillStyle = '#e8eaee'; ctx.font = '600 54px sans-serif';
        ctx.fillText(label === 'rpm' ? '' : String(Math.round(v)), x, y + 18);
        ctx.fillStyle = '#7c838f'; ctx.font = '20px sans-serif'; ctx.fillText(unit, x, y + 48);
    }
    function phoneMap(ctx, on) {
        const h = scene && on && car && car.map && (scene.clients.find((c) => c.host && c.host.state === 'live' && (c.host.into === 'hud') === HUD) || {}).host;
        if (h) {
            const day = car.mapDay, K = (n, d) => (day ? d : n);      // a phone in daylight sends a light map
            ctx.save();
            ctx.beginPath(); ctx.rect(h.x, h.y, h.w, h.h); ctx.clip();
            ctx.fillStyle = K('#16202c', '#e9e6de'); ctx.fillRect(h.x, h.y, h.w, h.h);
            // made-up roads, parks and water round the car, which is where a phone puts it: in the middle, a little low
            const X = (v) => h.x + h.w / 2 + v, Y = (v) => h.y + h.h * 0.62 + v, way = (w, col, L) => L.forEach((q) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(X(q[0]), Y(q[1])); for (let n = 2; n + 3 < q.length; n += 4) ctx.quadraticCurveTo(X(q[n]), Y(q[n + 1]), X(q[n + 2]), Y(q[n + 3])); ctx.stroke(); });
            ctx.lineCap = ctx.lineJoin = 'round'; ctx.fillStyle = K('#17302f', '#cfe3bd'); [[-330, -170, 120, 60, -0.4], [330, -230, 100, 50, 0.3], [-430, 90, 90, 50, 0.2]].forEach((e) => { ctx.beginPath(); ctx.ellipse(X(e[0]), Y(e[1]), e[2], e[3], e[4], 0, Math.PI * 2); ctx.fill(); }); ctx.fillStyle = K('#1b3f63', '#a9cdec'); ctx.beginPath(); ctx.ellipse(X(250), Y(70), 46, 17, 0.3, 0, Math.PI * 2); ctx.fill();
            way(3, K('#3c4c5f', '#ffffff'), [[-800, -240, -500, -200, -330, -290, -250, -330, -230, -420], [-780, -60, -560, -90, -420, -30, -330, 10, -210, -50], [-600, 260, -560, 120, -470, 60, -380, 0, -400, -130, -410, -230, -300, -240], [-250, 260, -260, 140, -180, 110, -90, 80, 10, 90], [-210, -50, -190, -170, -90, -190, 20, -210, 60, -330], [120, -420, 140, -260, 260, -210, 400, -150, 430, -20, 450, 80, 380, 130], [180, -170, 300, -110, 320, 0, 330, 60, 260, 130, 200, 180, 210, 280], [260, -210, 420, -260, 560, -210, 680, -170, 800, -190], [430, -20, 560, -40, 640, 40, 700, 100, 800, 90], [320, 0, 380, -10, 430, -20], [90, 120, 200, 160, 380, 130, 520, 110, 560, 260]]);
            way(13, K('#58697e', '#f6d77c'), [[-820, 40, -420, 10, -120, 50, 180, 90, 420, 190, 560, 250, 700, 330], [-60, -420, -70, -280, -40, -190, 0, -80, 0, 60, 0, 200, 10, 320]]); way(5, K('#1d2836', '#fbeab4'), [[-820, 40, -420, 10, -120, 50, 180, 90, 420, 190, 560, 250, 700, 330], [-60, -420, -70, -280, -40, -190, 0, -80, 0, 60, 0, 200, 10, 320]]);
            way(8, K('#4aa3ff', '#2f7cf0'), [[0, 0, -4, -100, -40, -190, -70, -280, -60, -420]]); ctx.fillStyle = '#ff5a2c'; ctx.beginPath(); ctx.moveTo(X(0), Y(-26)); ctx.lineTo(X(24), Y(20)); ctx.lineTo(X(0), Y(9)); ctx.lineTo(X(-24), Y(20)); ctx.closePath(); ctx.fill(); ctx.lineCap = 'butt';
            ctx.restore();
        }
    }
    function drawBackdrop() {
        const ctx = bctx;
        ctx.clearRect(0, 0, W, H);
        if (HUD) {      // a grey road, and what BMW shows itself at the foot (measured on photos of a 530e)
            ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); const g = ctx.createLinearGradient(0, 0, 0, 480); g.addColorStop(0, '#2b2f35'); g.addColorStop(1, '#17191c'); ctx.fillStyle = g; ctx.fillRect(0, 0, 800, 480);
            ctx.fillStyle = '#e8eaee'; ctx.fillRect(160, 324, 55, 64); ctx.fillStyle = '#111'; ctx.font = '700 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('SPEED', 187, 340); ctx.fillText('LIMIT', 187, 353); ctx.font = '700 28px sans-serif'; ctx.fillText('65', 187, 380);
            ctx.fillStyle = '#e8eaee'; ctx.font = '600 52px sans-serif'; ctx.fillText(String(Math.round((car ? car.sim.speed : 0) / 1.609)), 280, 380); ctx.font = '600 19px sans-serif'; ctx.textAlign = 'left'; ctx.fillText('mph', 314, 354);  ctx.strokeStyle = '#ffffff50'; ctx.setLineDash([6, 6]); ctx.strokeRect(118, 99, 561, 295); ctx.setLineDash([]); phoneMap(ctx, true); return;
        }
        if (!document.getElementById('showBackdrop').checked) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); return; }
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#0d1424'); g.addColorStop(1, '#05070c');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        const d = car ? car.sim : { speed: 0, rpm: 0, gear: 0, stage: 'P' };
        arcGauge(330, 360, 250, d.speed, 260, 'km/h', 'km/h', 13);
        arcGauge(1590, 360, 250, d.rpm, 6000, 'rpm', '1/min x1000', 6);
        // the car's own badge (a G21 with the M Sport cluster draws its M mark here): a neutral stand-in, not BMW's art
        // (at the place measured on the G21: x 912-1005, y 85-119)
        ctx.fillStyle = '#000'; ctx.fillRect(840, 50, 250, 110);      // black around it, as on the car
        ctx.fillStyle = '#3a3f48'; ctx.fillRect(912, 85, 93, 34);
        ctx.fillStyle = '#d6dae0'; ctx.font = '600 15px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('CAR BADGE', 958, 108);
        // BMW's Auto Hold indicator (green AUTO H over a (P)) at the top right, on black, as on the G21
        // (at the places measured on the G21: AUTO H x 1777-1874, y 175-202; the (P) x 1840-1906, y 214-258; between
        // them BMW's rev-counter rim, x 1764-1819, y 205-269, which the windows must keep covered)
        ctx.fillStyle = '#000'; ctx.fillRect(1740, 130, 180, 160);
        ctx.fillStyle = '#3ddc4a'; ctx.font = '700 30px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('AUTO H', 1825, 202);
        ctx.strokeStyle = '#3ddc4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(1873, 236, 20, 0, Math.PI * 2); ctx.stroke();
        ctx.font = '700 26px sans-serif'; ctx.fillText('P', 1873, 246);
        ctx.strokeStyle = '#d8dce4'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(1768, 207); ctx.lineTo(1815, 268); ctx.stroke();
        // BMW's speedometer face with its LIM ASSIST symbol (x 307-361, y 365-412 on the G21), its bottom line (y about
        // 645, to a hook at x 751) and the recognized speed-limit sign over that line (ring x 489-582, y 575-665)
        ctx.fillStyle = '#35302f'; ctx.fillRect(230, 300, 230, 170);
        ctx.fillStyle = '#c9ccd2'; ctx.font = '700 17px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('LIM', 343, 386); ctx.fillText('ASSIST', 334, 408);
        ctx.strokeStyle = '#c9ccd2'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(322, 378, 11, Math.PI * 0.75, Math.PI * 1.9); ctx.stroke();
        // the map area (slot 0x100), drawn by BMW
        ctx.fillStyle = '#0c1a2c'; ctx.fillRect(700, 170, 520, 360);
        ctx.fillStyle = '#284a6e'; ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('BMW map / assist view', 960, 360);
        // the HMI's right-hand widget, slot 0x200: off screen while the panel shows (cluster-render README)
        const panelOn = scene && (scene.panel.state === 'shown' || scene.panel.state === 'lingering');
        if (!panelOn) {
            ctx.fillStyle = 'rgba(20,32,52,0.95)'; ctx.fillRect(1260, 420, 330, 150);
            ctx.strokeStyle = '#2f4b72'; ctx.strokeRect(1260, 420, 330, 150);
            ctx.fillStyle = '#8fb4ff'; ctx.font = '600 18px sans-serif'; ctx.textAlign = 'left'; ctx.fillText('BC (slot 0x200)', 1280, 450);
            ctx.fillStyle = '#e8eaee'; ctx.font = '30px sans-serif'; ctx.fillText('5.9 l/100 km', 1280, 500);
            ctx.fillStyle = '#9aa1ac'; ctx.font = '22px sans-serif'; ctx.fillText('47 km/h avg', 1280, 540);
        }
        // the bottom strip as a 2020 530e has it (measured on a photo, December 2026): letters from y 666 to 697; the driving mode and the gear at
        // x 1221-1403, over them a line of BMW's cluster from y 648 to 653, which no theme may leave a piece of
        ctx.fillStyle = '#05070b'; ctx.fillRect(0, 642, W, 78);
        ctx.fillStyle = '#f2f3f5'; ctx.font = '500 40px sans-serif'; ctx.textAlign = 'left';
        ctx.fillText('126 mi', 190, 697); ctx.fillText('5:26 pm', 384, 697); if (!car || !car.ccShown) ctx.fillText('Harbor Ave', 870, 697); ctx.fillText('+51 °F', 1550, 695); ctx.fillText('--- mi', 1730, 695);
        ctx.fillStyle = '#c9ced6'; if (car && car.edrive) { ctx.font = '700 27px sans-serif'; ctx.fillText('COMFORT', 1212, 677); ctx.fillText(car.edrive, 1212, 703); } else { ctx.font = '700 30px sans-serif'; ctx.fillText('COMFORT', 1212, 699); }      // with an eDRIVE button two lines: a photo of a 530e, January 2027
        ctx.textAlign = 'center'; ctx.font = '700 40px sans-serif';
        ctx.fillStyle = '#fff'; ctx.fillText(d.stage === 'P' ? 'P' : d.stage === 'D' && d.gear ? 'D' + d.gear : d.stage || 'P', 1410, 695);
        ctx.fillStyle = '#f4f4f4'; ctx.fillRect(1170, 648, 520, 5);
        // BMW's bottom line and, over it and the strip's top, the recognized speed-limit sign
        ctx.strokeStyle = '#e6e8ec'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(245, 645); ctx.lineTo(725, 645); ctx.lineTo(751, 617); ctx.stroke();
        if (!car || car.sign !== false) {
            ctx.fillStyle = '#e0242a'; ctx.beginPath(); ctx.arc(536, 620, 45, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#f4f4f4'; ctx.beginPath(); ctx.arc(536, 620, 34, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#16181c'; ctx.font = '500 34px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('90', 536, 632);
        }
        // the phone's map in the slot a theme hosts it in: a plain stand-in (the real one is the phone's video), at the
        // slot's place under the theme's layers
        phoneMap(ctx, panelOn);
        // a Check Control pop-up: drawn by the KOMBI UNDER the panel (cluster-render 0.8.19 notes)
        if (scene && car && car.ccShown) {
            ctx.fillStyle = 'rgba(40,40,46,0.97)'; ctx.fillRect(660, 230, 600, 200);
            ctx.strokeStyle = '#ffb547'; ctx.lineWidth = 3; ctx.strokeRect(660, 230, 600, 200);
            ctx.fillStyle = '#ffb547'; ctx.font = '700 34px sans-serif'; ctx.fillText('Check Control', 960, 300);
            ctx.fillStyle = '#e8eaee'; ctx.font = '26px sans-serif'; ctx.fillText('Emulated message (under the panel)', 960, 360);
            ctx.font = '600 32px sans-serif'; ctx.fillText('i', 750, 663); ctx.fillText('Refueling possible.', 968, 663);      // at the strip, as a 530e has it
        }
    }
    function hoodY(x) { for (let i = 1; i < HOOD.length; i++) if (x <= HOOD[i][0]) { const a = HOOD[i - 1], b = HOOD[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return 240; }
    function drawOver() {
        const ctx = octx;
        ctx.clearRect(0, 0, W, H);
        if (document.getElementById('telltales').checked) {
            // telltales are drawn by the KOMBI OVER the panel (cluster-render.conf, verified on the car)
            ctx.fillStyle = '#e0242a';
            ctx.beginPath(); ctx.arc(606, 672, 7, 0, Math.PI * 2); ctx.fill();
            ctx.fillRect(600, 680, 12, 16);
            ctx.strokeStyle = '#e0242a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(594, 684); ctx.lineTo(620, 696); ctx.stroke();
        }
        if (document.getElementById('carview').checked) {
            ctx.fillStyle = 'rgba(0,0,0,0.88)';
            ctx.beginPath(); ctx.moveTo(0, 0);
            for (let x = 0; x <= W; x += 10) ctx.lineTo(x, hoodY(x));
            ctx.lineTo(W, 0); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = 'rgba(255,170,60,0.35)'; ctx.lineWidth = 1.5;
            ctx.beginPath(); for (let x = 0; x <= W; x += 10) ctx[x ? 'lineTo' : 'moveTo'](x, hoodY(x)); ctx.stroke();
        }
    }

    /* ---------------- the stream, the chips, the controls ---------------- */
    function chips() {
        const el = document.getElementById('chips');
        if (!scene) { el.innerHTML = '<span class="chip bad">no data</span>'; return; }
        const st = scene.panel.state, ours = scene.clients.find((c) => c.app === 'luma');
        const layers = ours ? ours.layers : [];
        const shown = layers.filter((l) => l.state === 'shown').length, err = layers.filter((l) => l.state === 'error').length;
        const items = [
            ['panel ' + st + (scene.panel.holder ? ' (' + scene.panel.holder + ')' : ''), st === 'shown' ? 'ok' : st === 'lingering' ? 'warn' : ''],
            [(ours ? layers.length : 0) + ' layers, ' + shown + ' shown' + (err ? ', ' + err + ' error' : ''), err ? 'bad' : ''],
            [scene.pixelKB + ' KB pixel memory', ''],
            [Math.round(scene.bytesPerSec / 1024 * 10) / 10 + ' KB/s', ''],
            [app ? 'app: ' + app.text : 'app: not connected', app && app.showing ? 'ok' : 'warn'],
        ];
        el.innerHTML = items.map((i) => '<span class="chip ' + i[1] + '">' + i[0] + '</span>').join('');
        const why = document.getElementById('why');
        why.textContent = app ? 'Luma: ' + app.text + (app.bc ? '  |  BC: ' + (app.bc.mode || '') + ' (' + app.bc.clicks + ' clicks)' : '') +
            (app.renderer && app.renderer.layerError ? '  |  ' + app.renderer.layerError : '') : '';
    }
    let logText = '';
    const es = new EventSource('/events');
    es.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.t !== 'scene') return;
        scene = m.scene; car = m.car; app = m.app;
        if (m.logs) { const t = m.logs.join('\n'); if (t !== logText) { logText = t; const el = document.getElementById('log'); el.textContent = t; el.scrollTop = 1e9; } }
        if (m.centre && !document.querySelector('#centre iframe') && Q.get('only') !== '1') {
            document.getElementById('centre').innerHTML = '<a href="' + m.centre + '" target="_blank">Centre screen (MGU App Kit emulator)</a><iframe src="' + m.centre + '"></iframe>';
        }
        document.querySelectorAll('[data-f]').forEach((b) => b.classList.toggle('on', !!scene.faults[b.dataset.f]));
        document.querySelectorAll('[data-l]').forEach((b) => b.classList.toggle('on', !!(car.lost && car.lost[b.dataset.l])));
        // the toggles follow the emulator's state (a reload or a scripted run changes it too)
        const state = { night: car.dayNight === 'NACHT', cold: !!car.cold, map: !!car.map, tyreLow: !!car.tyreLow, kill: !!car.kill, noSign: car.sign === false };
        document.querySelectorAll('[data-t]').forEach((b) => { toggles[b.dataset.t] = !!state[b.dataset.t]; b.classList.toggle('on', toggles[b.dataset.t]); });
        if (car.anims !== undefined) document.getElementById('anims').checked = !!car.anims;
        window.__emu.scene = scene; window.__emu.app = app; window.__emu.ready = true;
    };
    function frame() {
        drawBackdrop();
        drawPanel();
        if (!HUD) drawOver(); else octx.clearRect(0, 0, W, H);
        chips();
        window.__emu.frames++;
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    const post = (m) => fetch('/control', { method: 'POST', body: JSON.stringify(m) });
    window.__emu.post = post;
    document.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => post(JSON.parse(b.dataset.c))));
    const toggles = {};
    document.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.t; toggles[k] = !toggles[k]; b.classList.toggle('on', toggles[k]);
        post({ action: k, value: toggles[k], on: toggles[k] });
    }));
    document.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => post({ action: 'fault', value: b.dataset.f, on: !(scene && scene.faults[b.dataset.f]) })));
    document.querySelectorAll('[data-l]').forEach((b) => b.addEventListener('click', () => post({ action: 'lose', value: b.dataset.l, on: !(car && car.lost && car.lost[b.dataset.l]) })));
    document.getElementById('anims').addEventListener('change', (e) => post({ action: 'anims', on: e.target.checked }));
    document.querySelectorAll('.manual input').forEach((inp) => {
        const out = inp.parentElement.querySelector('output');
        const upd = () => {
            out.textContent = inp.value;
            const m = {};
            document.querySelectorAll('.manual input').forEach((i) => { m[i.id.slice(2)] = Number(i.value); });
            m.stage = m.gear > 0 ? 'D' : 'P';
            m.coolant = 90; m.range = Math.round(m.fuelL * 100 / 5.9);
            post({ action: 'manual', value: m });
        };
        inp.addEventListener('input', upd);
        out.textContent = inp.value;
    });
})();
