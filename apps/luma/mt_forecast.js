'use strict';
/**
 * mt_forecast.js - the widget `range` (range prediction) of iD8 Focus and iD8 Drive, after its owner's picture of BMW's own (2 January 2027): a white sedan (tools/model_forecast_car.py) on a road of light that runs away, a
 * gate across it with how far the car goes over that, a nearer and a farther distance along it. Pure, Node 8.
 *
 *   said(s, get, miles)     { total, near, nearIs, far, low, line }: what is written, in miles or km. Only what the car says, or follows from it:
 *       total    the range the car itself sends with the tank, as at the foot; nothing is added to it: whether a hybrid's electric miles are in it is not known
 *       near     a hybrid that sends one: its electric range, and the charge; otherwise how far it goes until the tank's reserve (GAUGE.fuel.low), at the same consumption
 *       far      with a full tank at the same consumption (the tank's size is the owner's setting); from FEW of the tank on, as less is too little to reckon from
 *   fill(c)                 c: { s, get, put, U, B1, on, miles, name }: writes it; U.road, U.track, U.car, U.mark
 *   sheet(name), size(name) one RGBA picture for both of these two themes' still widgets, as a client may have 16: the compass's road (mt_compass.js), beside it the car
 *                           (mt_forecast_car.js) with the road under it, and the sign. 'DRIVE', 'FOCUS': each drawn once at its own size
 *   beside(gsheet, name), low    the light before the car, in one channel (ramp() says which colour a value is), under what the G meter has in its sheet; low: that sheet's size
 *   steps(name)             all of it in short pieces; part(name, which): u_part, where 'road', 'car', 'mark' or 'track' lies in its sheet; still(): the shader of all four
 */
const C = require('./mt_config');
const Cp = require('./mt_compass');
const png = require('./mer_png');
const { Sheet } = require('./mt_raster');
const Ce = require('./mt_center');
const { HEAD, f } = require('./mt_ring_shaders'), v3 = (c) => 'vec3(' + c.map(f).join(', ') + ')';
const { DASH } = require('./mt_shared'), KM = 1.609344;
const num = (v) => typeof v === 'number' && isFinite(v), clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), mix = (a, b, t) => a + (b - a) * t, soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, col = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255), blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

// the drawing's own px, as large as in iD8 Drive; iD8 Focus has it smaller, between its wings. The road comes from the lower left corner, which is further out there
const RECT = { DRIVE: { x: 662, y: 284, w: 666, h: 288 }, FOCUS: { x: 604, y: 284, w: 724, h: 316 } }, K = 516 / 696, CX = 960, TOP = 240, MARK = { x: 996, y: 250, w: 48, h: 38 }, CAR = { x: 688, y: 416 };
const at = { DRIVE: (x, y) => [x + 4, y + 20], FOCUS: (x, y) => [CX + 16 + (x - CX) * K, 281 + (y - TOP) * K] }, size1 = { DRIVE: 1, FOCUS: K };
const placed = (r, n) => { const p = at[n](r.x, r.y), k = r === MARK ? 1 : size1[n]; return { x: Math.round(p[0]), y: Math.round(p[1]), w: Math.round(r.w * k), h: Math.round(r.h * k) }; };
const WHOLE = { DRIVE: placed(RECT.DRIVE, 'DRIVE'), FOCUS: placed(RECT.FOCUS, 'FOCUS') }, SIGN = { DRIVE: placed(MARK, 'DRIVE'), FOCUS: placed(MARK, 'FOCUS') }, ROAD = { DRIVE: Cp.DRIVE, FOCUS: Cp.FOCUS };
// half of that is empty: the car and the light before it are two layers
const CUT = { x: 900, top: 107, low: 244 }, LIT = { x: CUT.x, y: 284, w: 428, h: CUT.low }, cut = (n) => { const R = WHOLE[n], k = size1[n], x = Math.round((CUT.x - RECT[n].x) * k), t = Math.round(CUT.top * k); return { track: { x: R.x + x, y: R.y, w: R.w - x, h: Math.round(CUT.low * k) }, car: { x: R.x, y: R.y + t, w: x, h: R.h - t } }; };
const PLACE = { DRIVE: cut('DRIVE'), FOCUS: cut('FOCUS') }, METER = Ce.METER, low = { w: METER.w, h: METER.h + CUT.low };
const size = (n) => ({ w: Math.ceil((ROAD[n].w + PLACE[n].car.w) / 4) * 4, h: ROAD[n].h });
const spot = (n, which) => { const a = ROAD[n], t = PLACE[n].track, c = PLACE[n].car; return which === 'road' ? [0, 0, a.w, a.h] : which === 'track' ? [0, METER.h, t.w, t.h] : which === 'car' ? [a.w, 0, c.w, c.h] : [a.w, c.h, MARK.w, MARK.h]; };
const part = (n, which) => { const S = which === 'track' ? low : size(n), q = spot(n, which); return [q[0] / S.w, q[1] / S.h, q[2] / S.w, q[3] / S.h]; };

/* ---------------- the road of light and its gate ---------------- */
/** Its edges rise as on BMW's own, measured on a photo (0.29 and 0.34 there). */
const FAR = (x) => 439 - 0.267 * (x - 857), NEAR = (x) => 556 - 0.335 * (x - 700), GATE = { a: [1068, FAR(1068)], b: [1156, NEAR(1156)], top: 290 };
/** The light in one number, 0 to 1, and its colour: clear, blue, pale blue, white. The same in the shader. */
const TONE = [col('#3f5f8c'), col('#7ea2d6'), [1, 1, 1]], TURN = 0.6, DARK = col('#0b1119'), ramp = (v) => { const u = clamp(v / TURN), w = clamp((v - TURN) / (1 - TURN)); return [blend(blend(TONE[0], TONE[1], u), TONE[2], w), u * mix(0.92, 1, w)]; };
/** from: where the road comes up out of the dark. */
function light(x, y, from) {
    let v = 0; const lay = (t, a) => { if (a > 0) v += (t - v) * Math.min(a, 1); }, f = (y - FAR(x)) * 0.955, n = (NEAR(x) - y) * 0.935, in_ = clamp(Math.min(f, n) + 0.5);      // f, n: how far inside of either edge
    const A = GATE.a, B = GATE.b, t = (x - A[0]) / (B[0] - A[0]), foot = mix(A[1], B[1], t), past = clamp(((x - A[0]) * (B[1] - A[1]) - (y - A[1]) * (B[0] - A[0])) / 92 + 0.5), lit = soft(880, 960, x) * (1 - soft(1120, 1300, x)), edge = Math.abs(Math.min(f, n));
    // it comes up softly, lies pale under the car and goes on ever brighter as far as the gate; paler behind that, and softly gone
    lay(TURN, in_ * soft(from, from + 120, x) * mix(0.74, 1, soft(800, 1060, x)) * mix(1, 0.62, past) * (1 - soft(1150, 1324, x))); lay(0.9, lit * clamp(1.35 - edge)); lay(0.9, 0.16 * lit * Math.exp(-edge * 0.45));
    // the gate: a bright bar across, two posts of one height, and between them a curtain of light that fades upward
    if (x > A[0] - 14 && x < B[0] + 14) {
        const h = foot - y; if (t > 0 && t < 1 && h > 0 && y > GATE.top) { const u = 1 - h / (foot - GATE.top); lay(1, 0.54 * Math.pow(u, 1.2) + 0.22 * Math.exp(-h / 9)); }
        [A, B].forEach((p) => { const u = p[1] - y; if (u > -2 && y > GATE.top) { const e = Math.pow(1 - Math.max(u, 0) / (p[1] - GATE.top), 0.6), w = Math.abs(x - p[0]); lay(1, 0.95 * e * clamp(1.6 - w)); lay(0.9, 0.18 * e * Math.exp(-w * 0.5)); } });
        const q = clamp(t), w = Math.hypot(x - mix(A[0], B[0], q), y - mix(A[1], B[1], q)); lay(1, clamp(2.4 - w)); lay(0.95, 0.42 * Math.exp(-w * 0.22));
    }
    return v;
}
/** It is a slab: its side is seen under the near edge, thick here and thin far off, so that the road seems to climb; under it a shadow on the floor. In the other piece the shader draws it. */
const THICK = (x) => 13 - 0.0165 * (x - 690), FACE = [col('#1b2c49'), col('#04070d')];
/** As far as the car the road is darker. */
function dot(x, y, d, from) {
    const over = (c, a) => { if (!(a > 0)) return; const q = 1 - a; d[0] = c[0] * a + d[0] * q; d[1] = c[1] * a + d[1] * q; d[2] = c[2] * a + d[2] * q; d[3] = a + d[3] * q; }, n = (NEAR(x) - y) * 0.935, in_ = clamp(Math.min((y - FAR(x)) * 0.955, n) + 0.5), l = ramp(light(x, y, from));
    d[0] = d[1] = d[2] = d[3] = 0; const h = y - NEAR(x), th = THICK(x), up = soft(from, from + 120, x);
    if (h > -1) { over([0, 0, 0], 0.55 * up * Math.exp(-Math.max(h - th, 0) * 0.16)); over(blend(FACE[0], FACE[1], clamp(h / th)), up * clamp(h + 0.5) * clamp(th - h + 0.5)); }
    over(DARK, in_ * 0.60 * soft(from, from + 120, x) * (1 - soft(790, 892, x))); over(l[0], l[1]);
}
const PIECE = 12, jobs = {}, grain = (i, j) => { const q = 0.06711 * i + 0.00584 * j, g = 52.9829 * (q - Math.floor(q)); return g - Math.floor(g); };
/** { car, beam }: both pieces; rows: so many more of them, none given: all that are left. The car last, over its road. */
function track(name, rows) {
    const W = WHOLE[name], T = PLACE[name].track, P = PLACE[name].car, J = jobs[name] || (jobs[name] = { row: 0, car: Buffer.alloc(P.w * P.h * 4), beam: Buffer.alloc(T.w * T.h) }), end = Math.min(W.h, rows ? J.row + rows : W.h), Q = RECT[name], from = Q.x + 6, kx = Q.w / W.w, ky = Q.h / W.h, d = [0, 0, 0, 0], X = (i) => Q.x + (i + 0.5) * kx, Y = (j) => Q.y + (j + 0.5) * ky; if (J.row >= W.h) return J;
    for (let j = J.row; j < end; j++) {
        const k = j - (P.y - W.y); if (k >= 0) for (let i = 0; i < P.w; i++) { dot(X(i), Y(j), d, from); if (d[3] < 0.002) continue; const o = (k * P.w + i) * 4; for (let n = 0; n < 3; n++) J.car[o + n] = Math.round(255 * Math.min(1, d[n] / d[3])); J.car[o + 3] = Math.min(255, Math.floor(d[3] * 255 + grain(i, j))); }
        if (j < T.h) for (let i = 0; i < T.w; i++) { const v = light(X(P.w + i), Y(j), from); if (v > 0.002) J.beam[j * T.w + i] = Math.min(255, Math.floor(v * 255 + grain(i, j))); }
    }
    J.row = end; if (end < W.h) return J;
    const pic = png.decode(Buffer.from(require('./mt_forecast_car')[name], 'base64')), o = at[name](CAR.x, CAR.y), x0 = Math.round(o[0]) - P.x, y0 = Math.round(o[1]) - P.y;
    for (let j = 0; j < pic.height; j++) for (let i = 0; i < pic.width; i++) {
        const s = (j * pic.width + i) * 4, a = pic.data[s + 3] / 255, x = x0 + i, y = y0 + j; if (!a || x < 0 || y < 0 || x >= P.w || y >= P.h) continue; const t = (y * P.w + x) * 4, b = J.car[t + 3] / 255 * (1 - a), c = a + b;
        for (let n = 0; n < 3; n++) J.car[t + n] = Math.round((pic.data[s + n] * a + J.car[t + n] * b) / c); J.car[t + 3] = Math.round(c * 255);
    }
    return J;
}
/** Where a hybrid's electric range ends, a chequered line lies across the road, as BMW's electric cars have it where they will charge. */
const LINE = { a: [902, FAR(902)], b: [1000, NEAR(1000)], on: 0.30 };      // on: how the road rises there
/** An arrow on a pump: how far it goes. */
function mark() {
    const s = new Sheet(MARK.w, MARK.h, 0, 0), x = 30, y = 19; s.line(3, y + 3, 13, y + 3, 3.2); s.fill([[11, y - 5], [20, y + 3], [11, y + 11]]); s.fill([[x - 6, y - 1], [x + 6, y - 1], [x + 6, y + 14], [x - 6, y + 14]]); s.poly([[x - 5, y], [x - 5, y - 13], [x + 5, y - 13], [x + 5, y]], 2.4); s.line(x - 9, y + 15, x + 9, y + 15, 2.4);
    s.poly([[x + 7, y + 2], [x + 10, y + 3], [x + 11, y + 10], [x + 13, y + 12], [x + 15, y + 10], [x + 15, y - 4], [x + 11, y - 9]], 2); return s;
}
function sheet(name) {
    const S = size(name), D = Buffer.alloc(S.w * S.h * 4), lay = (data, which) => { const q = spot(name, which); for (let j = 0; j < q[3]; j++) data.copy(D, ((q[1] + j) * S.w + q[0]) * 4, j * q[2] * 4, (j + 1) * q[2] * 4); };
    lay(Cp.road(name).data, 'road'); lay(track(name).car, 'car'); const m = mark(), q = spot(name, 'mark'); for (let j = 0; j < q[3]; j++) for (let i = 0; i < q[2]; i++) { const v = m.data[j * m.w + i], t = ((q[1] + j) * S.w + q[0] + i) * 4; if (v) { D[t] = 0xa9; D[t + 1] = 0xb3; D[t + 2] = 0xbd; D[t + 3] = v; } }
    return { w: S.w, h: S.h, data: D };
}
function beside(g, name) { const D = Buffer.alloc(low.w * low.h), q = spot(name, 'track'), b = track(name).beam; Buffer.from(g.data.buffer, g.data.byteOffset, g.data.length).copy(D); for (let j = 0; j < q[3]; j++) b.copy(D, (q[1] + j) * low.w, j * q[2], (j + 1) * q[2]); return { w: low.w, h: low.h, data: D }; }
const steps = (name) => Cp.steps(name).concat(Array.from({ length: Math.ceil(WHOLE[name].h / PIECE) }, () => () => track(name, PIECE)));
const still = () => HEAD + `
uniform vec4 u_part;     // where in the sheet
uniform float u_ramp;    // 0: a picture; 1: one channel, the light; 2: with the chequered line across it
uniform sampler2D u_sheet;
void main() {
    vec4 t = texture2D(u_sheet, u_part.xy + v_uv * u_part.zw); float u = clamp(t.r * ${f(1 / TURN)}, 0.0, 1.0), w = clamp((t.r - ${f(TURN)}) * ${f(1 / (1 - TURN))}, 0.0, 1.0);
    if (u_ramp > 0.5) t = vec4(mix(mix(${v3(TONE[0])}, ${v3(TONE[1])}, u), vec3(1.0), w), u * mix(0.92, 1.0, w));
    if (u_ramp > 0.5) {      // the slab's side
        vec2 p = vec2(${f(LIT.x)}, ${f(LIT.y)}) + v_uv * vec2(${f(LIT.w)}, ${f(LIT.h)}); float h = p.y - ${f(NEAR(0))} + p.x * ${f(NEAR(0) - NEAR(1))}, th = ${f(THICK(0))} - p.x * ${f(THICK(0) - THICK(1))}, far_ = 1.0 - smoothstep(1180.0, 1316.0, p.x);
        float a = far_ * clamp(h + 0.5, 0.0, 1.0) * clamp(th - h + 0.5, 0.0, 1.0), b = far_ * 0.55 * step(-1.0, h) * exp(-max(h - th, 0.0) * 0.16); vec3 c = mix(${v3(FACE[0])}, ${v3(FACE[1])}, clamp(h / th, 0.0, 1.0)) * a; float q = a + b * (1.0 - a);
        t.a *= 1.0 - clamp(h - 0.5, 0.0, 1.0); vec3 m = t.rgb * t.a + c * (1.0 - t.a); q = t.a + q * (1.0 - t.a); t = vec4(m / max(q, 0.001), q);      // the light over it
    }
    if (u_ramp > 1.5) {      // painted on the road: along goes across it, s on with it; two rows of white, each tile as far on as the road runs
        vec2 p = vec2(${f(LIT.x)}, ${f(LIT.y)}) + v_uv * vec2(${f(LIT.w)}, ${f(LIT.h)}) - vec2(${f(LINE.a[0])}, ${f(LINE.a[1])}); float along = (p.x * ${f(LINE.on)} + p.y) * ${f(1 / ((LINE.b[0] - LINE.a[0]) * LINE.on + LINE.b[1] - LINE.a[1]))}, s = (p.x * ${f(LINE.b[1] - LINE.a[1])} - p.y * ${f(LINE.b[0] - LINE.a[0])}) * ${f(1 / ((LINE.b[0] - LINE.a[0]) * LINE.on + LINE.b[1] - LINE.a[1]))};
        float k = mod(floor(along * 8.0) + floor(s * ${f(1 / 7.5)}), 2.0), c = fract(along * 8.0) * ${f((LINE.b[0] - LINE.a[0]) / 8)}, r = mod(s, 7.5) * ${f(LINE.on * 1.6)}, soft_ = clamp(min(c, ${f((LINE.b[0] - LINE.a[0]) / 8)} - c) + 0.6, 0.0, 1.0) * clamp(min(r, ${f(7.5 * LINE.on * 1.6)} - r) + 0.75, 0.0, 1.0);
        t = mix(t, vec4(1.0), step(0.01, along) * step(along, 0.99) * step(0.0, s) * step(s, 15.0) * k * soft_ * 0.96);
    }
    gl_FragColor = vec4(t.rgb * u_bright, t.a * u_alive);
}
`;

/* ---------------- what it says ---------------- */
const FEW = 8, LOW = C.GAUGE.fuel.low * 100;
function said(s, get, miles) {
    const k = miles ? 1 : KM, range = num(s.fuelRangeMi) && s.fuelRangeMi >= 0 ? s.fuelRangeMi * k : null, pct = num(s.fuelPct) ? s.fuelPct : null, ev = get('_petrol') !== true && num(s.evRangeMi) && s.evRangeMi >= 0 ? s.evRangeMi * k : null, show = (v) => (v === null ? DASH : String(Math.round(v))), about = (v) => (v === null ? DASH : String(Math.min(Math.round(v / 5) * 5, 1995)));
    const rest = range !== null && pct !== null && pct > 0 ? range * Math.max(0, pct - LOW) / pct : null, full = range !== null && pct !== null && pct >= FEW ? range * 100 / pct : null;
    return { total: show(range), near: ev !== null ? show(ev) : about(rest), nearIs: ev === null ? 'To reserve' : num(s.battSocPct) ? 'Electric ' + Math.round(s.battSocPct) + ' %' : 'Electric', line: ev !== null, far: about(full), low: pct !== null && pct < LOW };
}
const QUIET = '#7d828c', WHITE = '#f8fafc', GREY = '#a2a6af', AMBER = '#ffb02e';
function fill(c) {
    ['road', 'track', 'car', 'mark'].forEach((k) => { c.U[k] = { u_bright: c.B1, u_part: part(c.name, k), u_ramp: [k === 'track' ? 1 : 0] }; }); if (!c.on) return;
    const q = said(c.s, c.get, c.miles); if (q.line) c.U.track.u_ramp = [2]; const unit = c.miles ? 'mi' : 'km', small = c.name === 'FOCUS', big = small ? 42 : 48, px = small ? 30 : 32, P = (x, y) => at[c.name](x, y), tone = (t, full) => (t === DASH ? QUIET : full);
    const a = [SIGN[c.name].x + MARK.w + 10, SIGN[c.name].y + 32], w = c.put('e3', q.total, a[0], a[1], 'left', big, tone(q.total, q.low ? AMBER : WHITE)); c.put('n2', unit, a[0] + w + 8, a[1], 'left', px, GREY);
    [['n0', 'e0', 'e2', q.near, q.nearIs, P(950, 510)], ['n1', 'e1', 'n3', q.far, 'Full tank', P(1110, 454)]].forEach((e) => { const x = e[5][0], y = e[5][1], v = c.put(e[0], e[3], x, y, 'left', px, tone(e[3], WHITE)); c.put(e[1], unit, x + v + 7, y, 'left', small ? 24 : 27, GREY); c.put(e[2], e[4], x, y + (small ? 23 : 26), 'left', small ? 21 : 23, GREY); });
}
module.exports = { RECT, WHOLE, at, PLACE, SIGN, K, GATE, FAR, NEAR, THICK, LINE, FEW, LOW, TURN, ramp, light, said, fill, size, low, part, spot, track, sheet, beside, steps, still };
