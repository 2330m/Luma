'use strict';
/* From Meridian by Drake1804 (GPL-3.0-or-later), changed for Luma on 2026-12-25. */
/* eyes.js - what a driver would read on the cluster right now, taken from the layers the app has made in the drawing
 * service: every line of text with its color, which pictures are there, where the dials stand. Only what can be seen.
 *
 *   const see = eyes(sceneJson, now);   see.speed === '30', see.color.speed === 'ink', see.on['big.cover'], see.dial.lim
 *   see.wide.mileage                    where a line of text ends, in pixels of the cluster
 *   see.tank                            the line under the range, 0 to 100
 *   see.on.back, see.behind, see.backs  the cover behind the music, the asset it is in, a number that grows with every one sent
 *   see.light(x, y)                     what the map's soft sides leave of it at a point: 0 is black, 1 all of it */
const path = require('path');
const Scene = require('./scene');
const A = path.join(__dirname, '..', 'apps', 'luma');
const { Theme } = require(path.join(A, 'mer_theme.js'));
const atlas = require(path.join(A, 'mer_art', 'atlas.json'));

/* the app makes its layers in a fixed order: the same theme, made here without a connection, gives the names */
const T = new Theme({ app: 'eyes', socket: '/none', atlas, log: { info() {}, warn() {}, error() {} } });
const LINES = { speed: T.number, unit: T.unit, cruise: T.cruise, average: T.fuel, oil: T.oil.num, water: T.water.num, flake: T.flake, ready: T.G.ready.layers[0], outside: T.outside, mileage: T.mileage, date: T.date, time: T.time, hint: T.hint,
  'big.title': T.quiet.title, 'big.sub': T.quiet.sub, 'foot.title': T.foot.title, 'foot.sub': T.foot.sub, 'card.title': T.card.title, 'card.sub': T.card.sub, exit: T.next.exit, road: T.next.road, left: T.next.left, sign: T.note.num };
/* layers that hold several things: a name for each of them, from the pieces between two moves of the pen */
const SEVERAL = [
  [T.limit, (p) => ({ limit: p[0], next: p[1] })], [T.range, (p) => ({ range: p[0] })], [T.trip, (p) => ({ trip: p[1], driving: p[3] })], [T.next.arrow, (p) => ({ arrow: p[0], dist: p[1] })], [T.next.at, (p) => ({ flag: p[0], arrive: p[1] })],
  [T.quiet.times, (p) => (p.length > 1 ? { 'big.at': p[0], 'big.left': p[1] } : { 'big.volume': p[0] })], [T.notice.hot, (p) => ({ low: p[0], gap: p[1] })], [T.notice.calm, (p) => ({ calm: p.join(' ') })], [T.sum, (p) => ({ sum: p.filter((x) => x[0] !== '<').join(', ') })],
  [T.lanes.ways, (p) => { const i = p.indexOf('then'), L = i < 0 ? p : p.slice(0, i); return { lanes: L.length ? L.join(' ').replace(/ ?<lanes> ?/g, ' | ').replace(/<lane(\w+?)(dim)?>/g, (x, w, d) => (d ? w : w.toUpperCase())) : undefined, then: i < 0 ? undefined : p[i + 1].replace(/^<then(\w+)>$/, '$1') }; }]
];
const THINGS = { light: T.lamp, ground: T.ground, veil: T.G.veil.layers[0], sign: T.sign, back: T.scene, 'big.cover': T.quiet.cover, 'big.phone': T.quiet.phone, 'big.bar': T.quiet.bar, 'foot.cover': T.foot.cover, 'foot.phone': T.foot.phone, 'foot.bar': T.foot.bar, card: T.card.glass, 'card.cover': T.card.cover, 'card.phone': T.card.phone, 'card.bar': T.card.bar, plate: T.next.plate, note: T.note.car, notice: T.notice.car, lanes: T.lanes.glass, sum: T.dusk };
const TONES = { ink: '#f4f7fa', soft: '#c6cfd9', dim: '#93a0b0', ice: '#9ad4ff', amber: '#ffb020', red: '#ff5648', green: '#3ddc84', white: '#ffffff', print: '#15191e', frost: '#eaf6ff' };
const NAMES = {}; Object.keys(atlas.units).forEach((k) => { NAMES[atlas.units[k]] = k; }); Object.keys(atlas.icons).forEach((k) => { NAMES[atlas.icons[k]] = '<' + k + '>'; });

/* a line in words: pictures as <name>, lines not at all. Moves of the pen cut it in pieces */
const cut = {}; function pieces(set, s) {
  const f = atlas.sets[set].font, sets = cut[f] || (cut[f] = Object.keys(atlas.sets).filter((n) => atlas.sets[n].font === f).map((n) => atlas.sets[n].shift).sort((a, b) => b - a)), out = ['']; let moved = false;
  for (const c of s) {
    const k = c.codePointAt(0), n = NAMES[k]; if (n === '<back>' || /^<skip/.test(n)) { moved = true; continue; } if (/^<(rule|set)/.test(n)) continue;
    if (moved && out[out.length - 1]) out.push(''); moved = false; let t = n && n[0] !== '<' ? (/°/.test(n) ? '' : ' ') + n.slice(3) : n || String.fromCodePoint(k - sets.filter((x) => x <= k)[0]);
    if (/^<fill/.test(t)) { const w = 1 << Number(t.slice(5, -1)); t = ''; out.tank = (out.tank || 0) + w; } if (/^<(pump|outside|icy)>/.test(t)) t = ''; if (t === '<then>') t = 'then'; if (t === '<should>') t = 'Should be '; if (/^<open/.test(t)) t = { door: 'Door open', trunk: 'Tailgate open', hood: 'Hood open' }[t.slice(5, -1)]; if (/^<speaker/.test(t)) t = '<speaker' + t.slice(-2);
    out[out.length - 1] += t;
  }
  return out;
}
const plain = (set, s) => pieces(set, s).join('');
function tone(c) {
  let best = '?', d = 0.02;
  Object.keys(TONES).forEach((n) => { const v = [1, 3, 5].map((i) => parseInt(TONES[n].slice(i, i + 2), 16) / 255), e = Math.max(...v.map((x, i) => Math.abs(x - c[i]))); if (e < d) { d = e; best = n; } });
  return best;
}

module.exports = function eyes(json, now) {
  const s = Scene.from(json), see = { color: {}, on: {}, dial: {}, alpha: {}, wide: {} };
  const last = (l, f) => { const k = Object.keys(l.anims).filter((n) => f(l.anims[n])); return k.length ? l.anims[k[k.length - 1]] : null; };
  const value = (ref) => { const v = s.items.get(ref); if (!v) return [0]; const a = last(v, () => true); return a ? Scene.play(a, now) : v.v; };
  see.layers = 0; s.items.forEach((i) => { if (i.type === 'layer' && i.visible) see.layers++; });
  if (!see.layers) return Object.assign(see, { theme: false, map: false, holes: Object.keys(json.cutouts).length ? 'some' : '' });
  const read = (layer, names) => {
    const l = s.items.get(layer.ref); if (!l || !l.visible || !l.text) return;
    const a = last(l, (x) => x.property === 'uniform' && x.name === 'u_color'), c = a ? Scene.play(a, now) : l.color, k = a ? Math.max(1e-4, c[3]) : 1; if (c[3] < 0.3) return;
    const p = pieces(layer.set, l.text), is = names(p), f = s.items.get(l.font), q = Scene.layout(l, f), color = tone([c[0] / k, c[1] / k, c[2] / k]);
    Object.keys(is).forEach((n) => { if (!is[n]) return; see[n] = is[n]; see.color[n] = color; see.alpha[n] = c[3]; see.wide[n] = l.x + q.width; });
    if (layer === T.range) see.tank = Math.round((p.tank || 0) / 1.66);
    if (q.width > l.w + 0.5 || q.lost > 1 || Array.from(l.text).length > l.max) see.cut = (see.cut || []).concat(Object.keys(is).join() + ' "' + p.join(' ') + '" ' + q.width + ' in ' + l.w + ', lost ' + q.lost + ', ' + Array.from(l.text).length + ' of ' + l.max);
  };
  Object.keys(LINES).forEach((n) => read(LINES[n], (p) => ({ [n]: p.join('') }))); SEVERAL.forEach((x) => read(x[0], x[1]));
  // the service draws a layer only when all its pictures have come
  Object.keys(THINGS).forEach((n) => { const l = s.items.get(THINGS[n].ref); if (l && l.visible && l.links.u_a && value(l.links.u_a)[0] > 0.3 && Object.keys(l.binds).every((k) => (s.items.get(l.binds[k]) || {}).version > 0)) see.on[n] = true; });
  Object.keys(T.D).forEach((n) => { const v = value(T.D[n].ref); see.dial[n] = v.length === 1 ? Math.round(v[0] * 1000) / 1000 : v; });
  if (see.dial.next < 0.5) delete see.next;                   // its plate has gone, or has not come
  const h = s.hosting('map'); see.theme = true; see.hosted = !!h; see.map = !!(h && h.state === 'live') && !see.on.veil; const H = json.hosts.map; if (see.map) see.window = [H.x, H.y, H.w, H.h].join(); see.holes = Object.keys(json.cutouts).map((k) => json.cutouts[k]).map((c) => [c.x, c.y, c.w, c.h].join()).sort().join(' + ');
  const soft = T.shade.map((l) => s.items.get(l.ref)).filter((l) => l && l.visible);
  see.light = (x, y) => soft.reduce((k, l) => {                            // the same sum as the shader's
    const p = (x - l.x) / l.w, q = (y - l.y) / l.h, a = l.uniforms.u_ax.v, e = Math.abs(p * 2 - 1); if (p < 0 || p > 1 || q < 0 || q > 1) return k;
    const t = Math.min(1, Math.max(0, p * a[0] + q * a[1] + a[2] - a[3] * e * e * e)); return k * t * t * (3 - 2 * t);
  }, 1);
  see.backs = T.backs.reduce((n, ref) => n + (s.items.get(ref) || { version: 0 }).version, 0); see.behind = T.backs[Math.round(see.dial.mix)];
  see.moves = 0; s.items.forEach((i) => { if (i.anims) see.moves += Object.keys(i.anims).length; });
  return see;
};
/* what the cluster has of the light: { uniform: { at, end, keys, interp } } */
module.exports.lamp = (json) => { const l = json.items.filter((i) => i.ref === T.lamp.ref)[0], see = {}; if (l) Object.keys(l.anims).forEach((n) => { const a = l.anims[n]; if (a.property === 'uniform') see[a.name] = { at: a.at, end: a.keys[a.keys.length - 1][0], keys: a.keys.length, interp: a.interp }; }); return see; };
