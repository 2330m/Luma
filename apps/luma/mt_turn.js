'use strict';
/**
 * mt_turn.js - the next turn's card, for iD8 Road View and iD8 Sport: a leaning strip with the turn's arrow on bright blue, how far it is, the street, and the lanes when
 * there is something to say about them. What the phone tells the car (Apple Maps does; Waze draws its turns in its own map and tells nothing). Pure, Node 8.
 *
 *   WHEN, shown(turn, when, page)   the choices of its setting; the turn if it is to be seen on this page, or null
 * One of Luma's own alerts (mt_alerts.js) takes the card's place and its layers: a dark strip, its sign on amber or red, one line.
 *   card(c)                         what its layer and its two texts say; shader(); units(sheet): the units, among the small things
 */
const F = require('./mt_fonts');
const Ax = require('./mt_apex_state');
const Gs = require('./mt_shared');
const { lanesOf } = require('./mt_vista_state');
const Al = require('./mt_alerts');
const { HEAD, OUT, f, rgb } = require('./mt_ring_shaders');

const r1 = (v) => Math.round(v * 10) / 10, r3 = (v) => Math.round(v * 1000) / 1000, r4 = (v) => Math.round(v * 1e4) / 1e4;
/** lean: how far its foot is to the left of its top; base: how broad it is without lanes, lane: what each adds; way: the arrow's part. */
const W = 580, H = 64, LEAN = 0.577, FOOT = 37, BASE = 360, LANE = 34, LANES = 4, WAY = 76;
const WHEN = ['near', 'map', 'off'];
/** Over the phone's own map only if that is asked for, and then the whole way; over everything else when the turn is near (mer_model.js next(): soon). */
const shown = (turn, when, page) => (!turn || when === 'off' || !(turn.dist || turn.road) || (page === 'map' ? when !== 'map' : !turn.soon) ? null : turn);

/* the units in the sheet of small things: one cell each */
const UNITS = ['mi', 'ft', 'km', 'm', 'yd'], CELL = { x: 66, y: 105, w: 42, h: 36, line: 27, px: 24 };
const cellOf = (i) => [CELL.x + (i % 3) * CELL.w, CELL.y + (i > 2 ? CELL.h : 0)];
const units = (s) => UNITS.forEach((u, i) => { const c = cellOf(i); s.text(F.regular, u, c[0] + 2, c[1] + CELL.line, F.regular.capHeight * CELL.px / F.regular.size, { align: 'left' }); });

/** 0 an arrow (its angle), 1 a flag, 2 a dot: the way goes on and the car does not say how, 3 a roundabout (the angle one leaves it at; side 1: clockwise) */
function wayOf(icon) {
    const a = Ax.arrowOf(icon), q = /^round([LR])([0-7])$/.exec(icon || ''); if (a !== null) return { kind: 0, a };
    return q ? { kind: 3, a: Number(q[2]) * 45, left: q[1] === 'L' } : { kind: /^arrive/.test(icon || '') ? 1 : 2, a: 0 };
}
/** In so much room: smaller down to three quarters, then cut. */
function fitted(road, px, room) {
    const wide = (t) => F.width(F.narrow, t, F.narrow.capHeight * px / F.narrow.size, 0) * 0.75; let t = F.fit(F.narrow, road); if (wide(t) <= room) return t;
    while (t.length > 3 && wide(t + '...') > room) t = t.slice(0, -1); return t.trim() + '...';
}
/**
 * c: { turn, x (its top's left end; null: its middle at `cx`), y, put, U, B1, sheet: [w, h] of the small things, hide }. Returns where its layer goes, or undefined when there is none.
 * Its words stand on the layers `far` (the figure) and `demo` (the street: the demo has no turns).
 */
function card(c) {
    const t = c.turn; c.U.turn = { u_bright: c.B1, u_turn: [0, 0, 0, 0], u_size: [BASE, 0], u_unit: [0, 0, 0, 0], u_lane: [0, 0, 0, 0], u_alert: [0, 0] }; if (c.alert) return alert(c); if (!t) { c.hide.push('turn'); return undefined; }
    const U = c.U.turn, w = wayOf(t.icon), lanes = lanesOf(t, LANES), wide = BASE + (lanes.length ? lanes.length * LANE + 8 : 0), x = c.x === null || c.x === undefined ? Math.round(c.cx - (wide - FOOT) / 2) : c.x, a = w.a * Math.PI / 180;
    U.u_turn = [w.kind, r3(Math.cos(a)), w.a === -180 || (w.kind === 3 && w.left && w.a === 0) ? -0.001 : r3(Math.sin(a)), lanes.length]; lanes.forEach((l, i) => { U.u_lane[i] = l.a + 200 + (l.on ? 1000 : 0); });
    const cut = /^(\S+) (\S+)$/.exec(t.dist || ''), unit = cut ? UNITS.indexOf(cut[2]) : -1, far = unit >= 0 && F.covers(F.wide, cut[1]), room = BASE - WAY - 48;
    const road = (w.kind === 0 ? t.road : t.road || Gs.turnText({ icon: t.icon })) || Gs.turnText({ icon: t.icon }), low = far ? road : [t.dist, road].filter(Boolean).join(' · ');
    U.u_size = [wide, 0];
    if (far) { const at = x + 84, n = c.put('far', cut[1], at, c.y + 31, 'left', 21.5 * F.wide.size / F.wide.capHeight, '#f8fafc'), q = cellOf(unit); U.u_size[1] = r1(at + n + 5 - (x - FOOT)); U.u_unit = [q[0] / c.sheet[0], q[1] / c.sheet[1], CELL.w / c.sheet[0], CELL.h / c.sheet[1]].map(r4); }
    if (low) c.put('demo', fitted(low, 26, room), x + (far ? 68 : 74), c.y + (far ? 54 : 42), 'left', 26, '#e6ecfa', room);
    return x - FOOT;
}

/** An alert: as broad as its line needs. */
function alert(c) {
    const a = c.alert, t = F.fit(F.narrow, Al.words(a, c.units || { temp: true, press: true, dist: true })), px = 29, most = W - FOOT - WAY - 56, w = Math.min(most, F.width(F.narrow, t, F.narrow.capHeight * px / F.narrow.size, 0)), wide = Math.round(Math.max(300, WAY + w + 52)), x = c.x === null || c.x === undefined ? Math.round(c.cx - (wide - FOOT) / 2) : c.x;
    c.U.turn.u_alert = [a.level, Al.ICON[a.kind]]; c.U.turn.u_size = [wide, 0]; c.put('demo', t, x + 72, c.y + 41, 'left', px, '#ffffff', most); return x - FOOT;
}

const SEG = 'float seg2(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, q = p - a; return length(q - e * clamp(dot(q, e) / max(dot(e, e), 0.001), 0.0, 1.0)); }\n';
/** Where it stands is the layer's own place, so one shader does for both designs. */
const shader = () => HEAD + SEG + `
uniform vec4 u_turn;     // what it is (wayOf); the way it goes: cosine, sine; how many lanes
uniform vec2 u_size;     // how broad it is; where the unit begins (0: none)
uniform vec4 u_unit;     // the unit's place in the sheet
uniform vec4 u_lane;     // each lane's way in degrees plus 200, plus 1000 when it is one to take
uniform vec2 u_alert;    // 1 amber, 2 red, 3 blue (0: a turn); its sign: 1 tire, 2 coolant, 3 oil, 4 fuel, 5 ice, 6 a flash
uniform sampler2D u_sheet;
float head(vec2 q, vec2 d) { float a = -dot(q, d), b = abs(dot(q, vec2(-d.y, d.x))); return max((b - a * 0.80) * 0.78, a - 19.0); }
void main() {
    vec2 p = v_uv * u_rect.zw; float x = p.x + p.y * ${f(LEAN)} - ${f(FOOT)}, c = ${f(1 / Math.sqrt(1 + LEAN * LEAN))};
    vec4 acc = vec4(0.0); vec3 white = vec3(0.973, 0.98, 0.988);
    float all_ = cov(max(-x, x - u_size.x) * c);
    if (u_alert.x > 0.5) {
        vec3 tone = u_alert.x > 2.5 ? vec3(0.17, 0.46, 0.90) : u_alert.x > 1.5 ? vec3(0.93, 0.13, 0.12) : vec3(0.984, 0.69, 0.14), ink = u_alert.x > 1.5 ? vec3(1.0) : vec3(0.07, 0.05, 0.02);
        acc = over(acc, vec3(0.030, 0.036, 0.050), 0.97 * all_); acc = over(acc, tone, all_ * max(cov((x - ${f(WAY)}) * c), cov(${f(H - 3)} - p.y)));
        if (x < ${f(WAY)}) {
            vec2 q = (p - vec2(${f(FOOT + WAY / 2 - H / 2 * LEAN)}, ${f(H / 2 - 1.5)})) * 1.45, m = vec2(abs(q.x), q.y); float k;
            if (u_alert.y < 1.5) { float r = length(q - vec2(0.0, -2.0)); k = max(abs(r - 21.0) - 2.4, -q.y - 13.0); k = min(k, seg2(m, vec2(0.0, 23.0), vec2(20.0, 23.0)) - 2.4); k = min(k, min(seg2(q, vec2(0.0, -14.0), vec2(0.0, 2.0)) - 2.6, length(q - vec2(0.0, 10.0)) - 3.2)); }
            else if (u_alert.y < 2.5) { k = min(seg2(q, vec2(0.0, -24.0), vec2(0.0, 6.0)) - 3.0, length(q - vec2(0.0, 10.0)) - 7.5); k = min(k, min(seg2(q, vec2(0.0, -20.0), vec2(11.0, -20.0)), seg2(q, vec2(0.0, -10.0), vec2(9.0, -10.0))) - 2.0); k = min(k, max(abs(q.y - 22.0 - 2.5 * sin(q.x * 0.42)) - 2.0, abs(q.x) - 26.0)); k = min(k, max(abs(q.y - 11.0 - 2.5 * sin(q.x * 0.42)) - 2.0, max(12.0 - abs(q.x), abs(q.x) - 26.0))); }
            else if (u_alert.y < 3.5) { k = min(min(seg2(q, vec2(-14.0, -4.0), vec2(8.0, -4.0)), seg2(q, vec2(8.0, -4.0), vec2(24.0, -12.0))), min(seg2(q, vec2(24.0, -12.0), vec2(10.0, 13.0)), seg2(q, vec2(10.0, 13.0), vec2(-14.0, 13.0)))); k = min(k, min(seg2(q, vec2(-14.0, 13.0), vec2(-14.0, -4.0)), min(seg2(q, vec2(-14.0, 4.0), vec2(-25.0, -6.0)), min(seg2(q, vec2(-3.0, -4.0), vec2(-3.0, -12.0)), seg2(q, vec2(-9.0, -12.0), vec2(3.0, -12.0)))))) - 2.2; k = min(k, length(q - vec2(25.0, 4.0)) - 3.2); }
            else if (u_alert.y < 4.5) { vec2 b = abs(q - vec2(-6.0, 0.0)) - vec2(12.0, 21.0), g = abs(q - vec2(-6.0, -10.0)) - vec2(7.0, 6.0); k = max(max(b.x, b.y), -max(g.x, g.y)); k = min(k, seg2(q, vec2(-22.0, 23.0), vec2(10.0, 23.0)) - 2.2); k = min(k, min(min(seg2(q, vec2(7.0, 2.0), vec2(13.0, 2.0)), seg2(q, vec2(13.0, 2.0), vec2(13.0, 15.0))), min(seg2(q, vec2(13.0, 15.0), vec2(20.0, 15.0)), min(seg2(q, vec2(20.0, 15.0), vec2(20.0, -9.0)), seg2(q, vec2(20.0, -9.0), vec2(12.0, -18.0))))) - 2.2); }
            else if (u_alert.y > 5.5) k = min(min(seg2(q, vec2(7.0, -25.0), vec2(-9.0, 3.0)), seg2(q, vec2(-9.0, 3.0), vec2(8.0, -2.0))), seg2(q, vec2(8.0, -2.0), vec2(-7.0, 25.0))) - 3.4;
            else { k = seg2(m, vec2(0.0), vec2(20.8, 12.0)); k = min(k, seg2(m, vec2(0.0, 0.0), vec2(20.8, -12.0))); k = min(k, seg2(q, vec2(0.0, -24.0), vec2(0.0, 24.0))); vec2 v = vec2(m.x, abs(q.y)); k = min(k, seg2(v, vec2(0.0, 15.0), vec2(6.0, 21.0))); k = min(k, min(seg2(v, vec2(13.0, 7.5), vec2(21.0, 5.0)), seg2(v, vec2(13.0, 7.5), vec2(14.5, 16.0)))) - 2.1; }
            acc = over(acc, ink, cov(k * 0.69));
        }
        ${OUT}
        return;
    }
    acc = over(acc, mix(${rgb('#0d2158')}, ${rgb('#0a1a47')}, p.y / ${f(H)}), 0.95 * all_);
    acc = over(acc, mix(${rgb('#3c74fb')}, ${rgb('#2a5eea')}, p.y / ${f(H)}), all_ * cov((x - ${f(WAY)}) * c));
    acc = over(acc, ${rgb('#4fc0fa')}, all_ * cov(${f(H - 3)} - p.y));
    if (x < ${f(WAY)}) {
        vec2 q = (p - ${'vec2(' + f(FOOT + WAY / 2 - H / 2 * LEAN) + ', ' + f(H / 2 - 1.5) + ')'}) * 1.55, t = u_turn.yz; float k;      // drawn in a field 76 high
        if (u_turn.x < 0.5) {
            float back = step(t.x, -0.99), side = t.y < 0.0 ? -1.0 : 1.0, bent = step(0.05, abs(t.y) + back);
            vec2 w = back > 0.5 ? vec2(0.0, 1.0) : vec2(t.y, -t.x), foot = vec2(-10.0 * side * bent, 32.0), bend = vec2(foot.x, -6.0 * bent), from = back > 0.5 ? vec2(-foot.x, bend.y) : bend, tip = from + w * 34.0;
            k = min(seg2(q, foot, bend), seg2(q, from, tip - w * 15.0)) - 4.6;
            if (back > 0.5) k = min(k, seg2(q, bend, from) - 4.6);
            k = min(k, head(q - tip, w));
        } else if (u_turn.x < 1.5) k = min(seg2(q, vec2(-14.0, 30.0), vec2(-14.0, -28.0)) - 3.5, max(max(-14.0 - q.x, q.x - 22.0), abs(q.y + 14.0) - 14.0));
        else if (u_turn.x < 2.5) k = length(q) - 10.0;
        else {
            vec2 w = vec2(t.y, -t.x);
            k = min(abs(length(q) - 13.0) - 3.6, seg2(q, vec2(0.0, 13.0), vec2(0.0, 32.0)) - 4.0);
            k = min(k, min(seg2(q, w * 14.0, w * 20.0) - 4.0, head(q - w * 35.0, w)));
        }
        acc = over(acc, white, cov(k * 0.645));
    }
    vec2 u = (p - vec2(u_size.y, ${f(31 - CELL.line)})) / vec2(${f(CELL.w)}, ${f(CELL.h)}), at = clamp(u, 0.0, 1.0);
    acc = over(acc, ${rgb('#c8d0e0')}, texture2D(u_sheet, u_unit.xy + at * u_unit.zw).r * step(1.0, u_size.y) * step(abs(u.x - at.x) + abs(u.y - at.y), 0.0));
    float n = u_turn.w, s = p.x - ${f(FOOT + BASE - 6 - H / 2 * LEAN)}, i = floor(s / ${f(LANE)});
    if (n > 0.5 && i >= 0.0 && i < n) {
        float v = dot(1.0 - step(0.5, abs(vec4(i) - vec4(0.0, 1.0, 2.0, 3.0))), u_lane), on = step(700.0, v), a = radians(v - 200.0 - on * 1000.0);
        vec2 l = vec2(s - (i + 0.5) * ${f(LANE)}, p.y - 31.0), w = vec2(sin(a), -cos(a)), tip = w * 13.0;
        float k = min(seg2(l, vec2(0.0, 14.0), vec2(0.0)), seg2(l, vec2(0.0), tip));
        k = min(k, min(seg2(l, tip, tip - w * 7.0 + vec2(-w.y, w.x) * 6.5), seg2(l, tip, tip - w * 7.0 - vec2(-w.y, w.x) * 6.5)));
        acc = over(acc, mix(${rgb('#7f8fb8')}, vec3(1.0), on), cov(k - mix(1.5, 2.4, on)));
    }
    ${OUT}
}
`;
/** For the live preview on the centre screen: its two grounds, as corners. */
const grounds = (x0, y, wide) => { const q = (a, b) => [[x0 + FOOT + a, y], [x0 + FOOT + b, y], [x0 + b, y + H], [x0 + a, y + H]]; return [q(0, wide), q(0, WAY)]; };
module.exports = { W, H, FOOT, BASE, WHEN, UNITS, shown, card, shader, units, wayOf, fitted, grounds };
