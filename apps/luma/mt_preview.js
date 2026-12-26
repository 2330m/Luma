'use strict';
/**
 * mt_preview.js - a live miniature of the Ring for the centre screen, drawn with the MGU App Kit's 2D canvas (the centre
 * screen cannot run the cluster's shaders): the same geometry (mt_ring_geom.js) and texts, flat colours, no glows. Node 8.
 *
 *   draw(cv, x, y, scale, m)   m: engine.previewModel() ({ view, t, rpm, page, get })
 */
const C = require('./mt_config');
const R = require('./mt_ring_geom');
const Rg = require('./mt_ring');
const Sr = require('./mt_ring_sheets');

const hex2 = (v) => { const n = Math.max(0, Math.min(255, Math.round(v * 255))); return (n < 16 ? '0' : '') + n.toString(16); };
const hex = (c) => '#' + hex2(c[0]) + hex2(c[1]) + hex2(c[2]);
const num = (v) => typeof v === 'number' && isFinite(v);

function draw(cv, x0, y0, k, m) {
    const P = (x, y) => [x0 + x * k, y0 + y * k], W = C.PANEL.w, H = C.PANEL.h;
    cv.roundRect(x0 - 6, y0 - 6, W * k + 12, H * k + 12, 14, '#0a0b0e');
    cv.roundRect(x0, y0, W * k, H * k, 10, '#05070a');
    const U = m.view.uniforms, dx = U.ring.u_dx[0];
    const arcPts = (r, a, b, cx) => { const o = [], n = Math.max(2, Math.ceil(Math.abs(b - a) / 4)); for (let i = 0; i <= n; i++) { const q = R.polar(r, a + (b - a) * i / n); o.push(P(q[0] - R.CX + cx, q[1])); } return o; };
    const text = (s, x, y, size, col, align) => { const p = P(x, y); cv.text(s, p[0], p[1], Math.max(8, size * k), col, { align, font: 'bold', literal: true }); };
    const house = (side) => {
        const at = (x, y) => P(side > 0 ? W - x : x, y);
        cv.quad([at(380, 86), at(740, 86), at(740, 634), at(380, 634)], '#0d1218');
        cv.quad([at(250, 250), at(380, 86), at(380, 634), at(250, 470)], '#0d1218');
    };
    const gauge = (side, lo, v, state) => {
        const a = side < 0 ? lo : 360 - lo, dir = side < 0 ? 1 : -1;
        cv.polyline(arcPts(R.ARC.r, a, a + 21 * dir, R.CX), Math.max(2, 16 * k), '#1e252e');
        if (v > 0) cv.polyline(arcPts(R.ARC.r, a, a + 21 * v * dir, R.CX), Math.max(2, 14 * k), ['#dce7f2', '#f59e0b', '#ff2e2e'][state]);
    };
    const L = U.wingL.u_val, Q = U.wingR.u_val;
    house(-1); gauge(-1, 276, L[0], L[2]); gauge(-1, 243, L[1], L[3]);
    if (m.page === 'off') { house(1); gauge(1, 276, Q[0], Q[2]); gauge(1, 243, Q[1], Q[3]); }
    if (m.page === 'map') {
        const M = R.MAP, a = P(M.x, M.y);
        cv.roundRect(a[0], a[1], M.w * k, M.h * k, M.r * k, '#101823');
        text('Live phone map', M.x + M.w / 2, M.y + M.h / 2, 26, '#7dd3fc', 'center');
    }
    // the ring
    const c = P(R.CX + dx, R.CY);
    [[R.OUTER, '#7c858f'], [313, '#11151b'], [302, '#8b949e'], [294, '#06080b'], [290, '#eef3f8']].forEach((r) => cv.circle(c[0], c[1], r[0] * k, r[1]));
    cv.polyline(arcPts(243, R.WEDGE.from, R.WEDGE.to, R.CX + dx), 94 * k, '#d91212');
    cv.circle(c[0], c[1], 196 * k, '#020305');
    const ray = (deg, r0, r1, w, col) => { const a = R.polar(r0, deg), b = R.polar(r1, deg), p = P(a[0] + dx, a[1]), q = P(b[0] + dx, b[1]); cv.line(p[0], p[1], q[0], q[1], w, col); };
    for (let n = 0; n <= 8; n++) {
        const rpm = n * 1000, d = R.degOf(rpm), p = R.polar(232, d - (rpm === R.RED ? 6 : 0));
        ray(d, 264, 288, Math.max(1, 5 * k), rpm >= R.RED ? '#6e0808' : '#181e26');
        text(String(n), p[0] + dx, p[1] + 13, 40, rpm > R.RED ? '#ffffff' : '#171c24', 'center');
    }
    ray(R.degOf(R.CUT), 198, 288, Math.max(1, 4.5 * k), '#ffffff');
    if (num(m.rpm)) ray(R.degOf(m.rpm), 188, 288, Math.max(2, 9 * k), '#1a78ff');
    const l0 = P(858 + dx, 334); cv.fillRect(l0[0], l0[1], 204 * k, 1, '#ffffffa0');
    const bd = U.well.u_badge;
    if (bd[3] > 0) { const a = P(960 + dx - bd[3], 431); cv.roundRect(a[0], a[1], bd[3] * 2 * k, 27 * k, 2, hex(bd)); }
    const kph = m.t && num(m.t.speed) ? String(Math.round(m.t.speed / 1.609344)) : '--';
    text(kph, 960 + dx, 286, 94, '#f4f7fb', 'center');
    text(Rg.gearText(m.t || {}), 996 + dx, 416, 84, '#ffffff', 'center');
    Rg.TEXTS.forEach((spec) => {
        const s = m.view.texts[spec.name];
        if (!s || !s.text || s.color[3] < 0.3) return;
        text(s.text.replace(/[\u25b2\u25bc\u25a0]\s*/g, ''), s.x, spec.baseline, spec.cap / Sr.cap(1), hex(s.color), spec.align);
    });
}

module.exports = { draw };
