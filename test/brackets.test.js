'use strict';
/* The Brackets design: its pages and gauges, that nothing is made up or shown twice, that it fits the panel, the renderer and BMW's own drawing, and how
 * the engine shows it. Node 8 compatible. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const EventEmitter = require('events');
const A = '../apps/luma/';
const C = require(A + 'mt_config');
const F = require(A + 'mt_fonts');
const G = require(A + 'mt_brackets_geom');
const B = require(A + 'mt_brackets');
const S = require(A + 'mt_brackets_state');
const Vs = require(A + 'mt_vista_state');
const Gs = require(A + 'mt_glass_state');
const M = require(A + 'mt_modes');
const { ClusterOut } = require(A + 'mt_cluster');
const { Engine } = require(A + 'mt_engine');
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps', 'luma', 'app.json'), 'utf8'));

const quiet = { info() {}, warn() {}, error(m) { throw new Error(m); }, debug() {} }, near = (a, b, e) => Math.abs(a - b) <= (e || 0.01);
const T0 = { speed: 109.4, stage: 'D', gear: 5, program: null, coolant: 95, oil: 101, fuelL: 29.4, rangeKm: 502, boost: 0.58, soc: 72, evRangeKm: 30.6, evPower: 18, outside: 22.2, odoKm: 67357, modeName: 'hybrid', mode: 'hybrid',
    consumption: 5.68, avgSpeed: 66, tripKm: 13.2, tripMin: 12, gLat: 0.1, gLon: 0.2, tyreP: { FL: 2.5, FR: 2.5, RL: 2.62, RR: 2.62 }, tyreTarget: { FL: 2.5, FR: 2.5, RL: 2.6, RR: 2.6 } };
const signals = (over, o) => Vs.signalsOf(Object.assign({}, T0, over), Object.assign({ rpm: 1400, tankLitres: 46 }, o));
const SONG = { title: 'Paper Lanterns', artist: 'Mira Holt', progress: 0.58, pos: 134, len: 231 }, FLAT = { tyreP: { FL: 2.5, FR: 1.93, RL: 2.62, RR: 2.62 } };
const build = (over, o, page, set) => B.build({ signals: signals(over, o), page: page || 'vehicle', demo: false, night: false, get: (k) => (set || {})[k] });
const words = (v) => Object.keys(v.texts).map((k) => v.texts[k].text).filter(Boolean);
const settings = () => { const o = {}; app.settings.forEach((x) => { o[x.key] = x; }); return o; };

module.exports = {
    'settings: they offer exactly what there is; anything unknown is the default; no driving mode has it unasked'() {
        const o = settings(), ids = (k) => o[k].options.map((x) => x[0]).sort();
        [['brkCenter', S.CENTERS], ['brkBar1', S.GAUGES], ['brkBar2', S.GAUGES], ['brkCornerL', S.CORNERS], ['brkCornerR', S.CORNERS], ['brkLowL', S.LOWS], ['brkLowR', S.LOWS], ['brkDial', S.DIALS], ['brkShape', S.SHAPES], ['brkTrackL', S.WINGS_L], ['brkTrackR', S.WINGS_R], ['brkColor', Object.keys(S.COLORS)]].forEach((x) => assert.deepStrictEqual(ids(x[0]), x[1].slice().sort(), x[0]));
        const d = S.configOf((k) => o[k] && o[k].default); assert.deepStrictEqual(d, S.configOf(() => undefined)); assert.deepStrictEqual(S.configOf(() => 'constructor'), d);
        assert.deepStrictEqual([M.themeFor('sport', (k) => (k === 'modeSport' ? 'brackets' : undefined)).theme, M.THEME_LABEL.brackets], ['brackets', 'Brackets']);
        M.SLOTS.forEach((m) => assert.notStrictEqual(M.DEFAULT[m], 'brackets'));
    },
    'the values as the design writes them'() {
        const w = words(build({}, { media: SONG, limit: { value: 65, us: true } }));
        ['68', '65', '5', 'HYBRID', '1,400', 'RPM', 'VEHICLE', '203', '8.4', '64', '214', '0.22', '72', '18', 'BATTERY', 'E-POWER', 'Paper Lanterns', '· Mira Holt', 'TIRES OK'].forEach((x) => assert.ok(w.indexOf(x) >= 0, x + ' in ' + w.join('|')));
        const t = words(build(FLAT, {}, 'tpms')); assert.ok(t.indexOf('28') >= 0 && t.indexOf('FRONT RIGHT') >= 0); assert.deepStrictEqual(build(FLAT, {}, 'tpms').uniforms.mid.u_warn, [0, 2, 0, 0]);
    },
    'nothing made up: a car that sends nothing gives dashes on every page, no light and no bar'() {
        S.CENTERS.forEach((page) => [false, true].forEach((petrol) => S.LOWS.forEach((low) => S.DIALS.forEach((dial) => {
            const v = B.build({ signals: Vs.signalsOf({}, { rpm: null }), page, get: (k) => ({ _petrol: petrol, brkLowL: low, brkLowR: low, brkDial: dial })[k] });
            words(v).forEach((w) => assert.ok(!/\d/.test(w) || (page === 'track' && /^([0246]|RPM × 1000|psi · °F)$/.test(w)), page + ': ' + w)); assert.strictEqual(v.uniforms.mid.u_rev[0], page === 'track' ? -2 : -1); assert.ok(v.texts.speed.text === '–' && v.texts.rpm.text === '–' && v.texts.gear.text === '–');
            assert.deepStrictEqual([v.uniforms.speedo.u_val[0], v.uniforms.revs.u_val[0], v.uniforms.left.u_ring[0], v.uniforms.right.u_ring[0], v.uniforms.left.u_bars[1], page === 'track' ? v.uniforms.right.u_mark[2] - 3 : v.uniforms.right.u_mark[2], v.uniforms.sign.u_kind[0], v.uniforms.pills.u_song[0]], [-1, -1, -1, -1, -1, 0, 0, 0]);
            Object.keys(v.uniforms).forEach((l) => Object.keys(v.uniforms[l]).forEach((u) => v.uniforms[l][u].forEach((x) => assert.ok(typeof x === 'number' && isFinite(x), l + '.' + u))));
        }))));
    },
    'the brackets: a tooth is 10 mph or 500 revs; the red begins at 6,000, the line is at 6,500'() {
        assert.deepStrictEqual([G.SPEED.max / G.SPEED.teeth, G.REV.max / G.REV.teeth, G.REV.red, G.REV.cut], [10, 500, 6000, 6500]);
        const u = (over, rpm) => { const v = build(over, { rpm }).uniforms; return [v.speedo.u_val[0], v.revs.u_val[0]]; };
        assert.deepStrictEqual(u({ speed: 0 }, 0), [0, 0]); assert.ok(near(u({ speed: 80 * 1.609344 }, 3500)[0], 0.5, 1e-3) && near(u({}, 3500)[1], 0.5, 1e-3)); assert.deepStrictEqual(u({ speed: 400 }, 9000), [1, 1]);
        const t = (rpm) => build({}, { rpm }).texts.rpm.color.join(); assert.strictEqual(t(6000), t(6500)); assert.notStrictEqual(t(5990), t(6000));
        assert.ok(near(G.FOOT[0], G.TOP[0]) && near(G.FOOT[1], 552, 0.1) && near(G.TOP[1], 62, 0.1)); assert.ok(near(G.point(0.5)[0], 507.5, 0.1));
    },
    'the boomerang: straight arms and a round bend, one even length; its numbers stand clear of what is beside them'() {
        const B = G.BOOM, P = (u, o) => G.point(u, o, true), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
        assert.ok(d(P(0), B.a) < 0.01 && d(P(1), B.b) < 0.01); let n = 0; for (let i = 0; i < 1000; i++) { const s = d(P(i / 1000), P((i + 1) / 1000)); n += s; assert.ok(near(s, B.len / 1000, 0.01), 'even at ' + i); } assert.ok(near(n, B.len, 0.1));
        const pl = G.PLACES.boom, right = (v) => { const q = P(v / 7, 50); return [G.W - q[0] + 8, q[1]]; };
        for (let v = 0; v <= 160; v += 20) { const q = P(v / 160, 50); assert.ok(q[0] - 20 > pl.barX + pl.bar || q[1] < 200 || q[1] > 360, 'bars ' + v); assert.ok(q[0] - 21 > G.SIGN.x + G.SIGN.w || q[1] - 9 > G.SIGN.y + G.SIGN.h, 'sign ' + v); }
        for (let v = 0; v <= 7; v++) { const q = right(v); assert.ok(q[1] < 190 || q[1] > 395 || q[0] < pl.card[0] && q[0] < pl.dial - G.DIAL.r, 'dial ' + v); assert.ok(q[1] > 190 || q[0] < pl.gear - 34, 'gear ' + v); }
    },
    'the shapes: teeth only on the round one, chevrons only on the curved one, which has no numerals'() {
        const look = (k) => build({}, {}, 'vehicle', { brkShape: k }).uniforms.revs, ink = (k) => { const h = B.art.speedo((q) => ({ brkShape: k })[q]); return (h.data || h.px || h.buf || h).reduce((a, x) => a + x, 0); };
        assert.deepStrictEqual(S.SHAPES.map((k) => look(k).u_look.concat(look(k).u_boom)), [[1, 3, 0], [1, 2, 0], [1, 1, 0], [1, 0, 0], [1, 0, 1], [0, 0, 0]]);
        assert.strictEqual(ink('forged') + ink('carbon') + ink('curve') + ink('plain'), 0); assert.ok(ink('boom') > 0 && ink('arc') > 0);
    },
    'an open door, trunk or hood: named in red on every page, shown on the car, and never without the car saying so'() {
        const v = (doors, page) => build({ doors }, {}, page || 'vehicle'), title = (d, p) => v(d, p).texts.title.text;
        assert.deepStrictEqual([title(null), title([]), title(['FL']), title(['FL', 'RR', 'trunk']), title(['trunk']), title(['hood'])], ['VEHICLE', 'VEHICLE', 'DOOR OPEN', 'DOORS OPEN', 'TRUNK OPEN', 'HOOD OPEN']);
        S.CENTERS.forEach((p) => assert.strictEqual(title(['FR'], p), 'DOOR OPEN')); assert.deepStrictEqual(v(['FL', 'RR', 'trunk']).uniforms.mid.u_doors.concat(v(['FL', 'RR', 'trunk']).uniforms.mid.u_lids), [1, 0, 0, 1, 0, 1]);
        assert.deepStrictEqual(v(null).uniforms.mid.u_doors, [0, 0, 0, 0]);
        const read = require(A + 'mer_feed').read.doors; assert.deepStrictEqual([read({ statusDoorSwitchDRD: 1, statusDoorSwitchPSD: 0, statusDoorSwitchPSDR: 3 }), read(null)], [['FL'], null]);
    },
    'the bars in the boxes: the battery, the tank and the song as far as they are; none without a value; a Sport mode is named in red'() {
        const p = (over, o, set) => build(over, o, 'vehicle', set).uniforms.pills; assert.deepStrictEqual(p({}, { media: SONG }).u_range, [-1, 0.72, 0.639, 0]); assert.ok(near(p({}, { media: SONG }).u_prog[0], 0.58, 0.005));
        assert.deepStrictEqual(p({ soc: null, fuelL: null }, {}).u_range, [-1, -1, -1, 0]); assert.strictEqual(p({}, {}).u_prog[0], -1); assert.deepStrictEqual(p({ fuelL: 4 }, {}, { _petrol: true, brkLowL: 'trip', brkLowR: 'range' }).u_range, [1, -1, 0.087, 1]); assert.strictEqual(p({}, {}, { brkLowL: 'trip', brkLowR: 'temps' }).u_range[0], 0);
        const m = (mode) => build({ mode, modeName: mode }).texts.mode.color; assert.ok(m('sport')[0] > 0.9 && m('sport')[1] < 0.4); assert.ok(m('comfort')[2] > 0.9);
    },
    'the forged brackets: nine spikes for 0 to 160 mph, an edge on both sides of the spine all the way, clear of what is beside them'() {
        const F0 = G.FORGED, x = (k, y) => G.forgedX(F0[k], y), pl = G.PLACES.forged; assert.strictEqual(G.SPEED.max / G.SPEED.step + 1, 9);
        for (let y = F0.top; y <= 480; y += 6) { assert.ok(x('outer', y) + 4 < x('spine', y) && x('spine', y) + 30 < x('inner', y), 'at ' + y); if (y > 222 && y < 372) assert.ok(pl.barX + pl.bar + 30 < x('outer', y), 'bars at ' + y); if (y > 84 && y < 162) assert.ok(G.SIGN.x + pl.sign[0] + G.SIGN.w + 6 < x('outer', y), 'sign at ' + y); }
        assert.ok(pl.card[0] > G.W - x('outer', 200) + 20 && pl.gear - 34 > G.W - x('outer', 168));
    },
    'the track page: the gear and the speed in the middle and nowhere else, the revs at both sides of them'() {
        const v = build({}, { rpm: 3500 }, 'track', { brkShape: 'carbon' }), t = v.texts; assert.ok(near(v.uniforms.mid.u_rev[0], 0.5, 1e-3)); assert.ok(t.speed.x > 800 && t.speed.x < 1000 && t.gear.x > 850 && t.gear.x < 1000); assert.deepStrictEqual([v.uniforms.left.u_look[1], v.uniforms.right.u_look[1]], [1, 1]);
        assert.strictEqual(words(v).filter((w) => w === '68').length, 1);
        // the forged ones carry the scale themselves: both show the revs, with shift marks; the tires with their temperatures; the sign under the bars
        const F1 = (over, o, more) => B.build(Object.assign({ signals: signals(over, o), page: 'track', demo: false, night: false, get: () => undefined }, more)), e = F1({ tyreT: { FL: 28, FR: 28, RL: 25, RR: null } }, { rpm: 3500, limit: { value: 65, us: true } }), u = e.uniforms;
        assert.deepStrictEqual([u.speedo.u_val[0], u.revs.u_val[0], u.speedo.u_track[0], u.mid.u_rev[0], u.right.u_kind[0]], [0.5, 0.5, 1, -2, 5]); ['36', '38', '82°', '77°', '–', 'psi · °F'].forEach((x) => assert.ok(words(e).indexOf(x) >= 0, x + ' in ' + words(e).join('|')));
        assert.ok(e.hide.indexOf('sign') >= 0 && e.hide.indexOf('signLow') < 0 && build({}, {}).hide.indexOf('signLow') >= 0); assert.ok(near(e.texts.limit.x + 10, 362, 12) && e.texts.limit.y > 400);
        S.SHAPES.forEach((k) => S.WINGS_L.forEach((l) => S.WINGS_R.forEach((r) => S.LOWS.forEach((x) => S.LOWS.forEach((y) => build({}, { media: SONG }, 'track', { brkShape: k, brkTrackL: l, brkTrackR: r, brkLowL: x, brkLowR: y })))))); assert.strictEqual(B.missed(), 0);
        // what the driver puts in the wings: real values, none twice
        const T1 = (l, r, over) => build(over || {}, {}, 'track', { brkTrackL: l, brkTrackR: r }), n = (v1, t) => words(v1).filter((w) => w === t).length;
        let h = T1('hybrid', 'values'); assert.deepStrictEqual([h.uniforms.left.u_look[1], h.uniforms.left.u_bars[1], h.uniforms.right.u_kind[0]], [2, 0.72, 6]); assert.ok(n(h, '72 %') === 1 && n(h, '18 %') === 1 && n(h, 'BATTERY') === 1);
        h = T1('eco', 'g'); assert.ok(n(h, 'AVERAGE') === 1 && n(h, '8 mi') + n(h, '8.2 mi') === 1 && !words(h).some((w) => w === 'TRIP ')); assert.strictEqual(h.uniforms.right.u_kind[0], 1);
        assert.strictEqual(S.configOf((k) => ({ _petrol: true, brkTrackL: 'hybrid', brkTrackR: 'power' })[k]).trackL, 'eco');
        assert.deepStrictEqual([F1({}, { rpm: 6500 }, { flash: true }).uniforms.revs.u_track, F1({}, { rpm: 6500 }).uniforms.revs.u_track], [[1, 0.25], [1, 1]]);
    },
    'every value stays inside of its range, and NaN or Infinity is not known: a dash, never a number'() {
        const f = (c) => c * 9 / 5 + 32, P = 14.5038, L = S.LIMITS;
        assert.deepStrictEqual([L.speedMph, L.rpm, L.battSocPct, L.fuelPct, L.gLat, L.gLon, L.fuelRangeMi, L.tripMpg, L.tripMi], [[0, 200], [0, 8000], [0, 100], [0, 100], [-1.5, 1.5], [-1.5, 1.5], [0, 999], [0, 999], [0, 9999]]);
        assert.deepStrictEqual([L.coolantTempF, L.oilTempF, L.boostPsi, S.TIRE.psi, S.TIRE.temp], [[f(-40), f(150)], [f(-40), f(180)], [-P, 3 * P], [0, 6 * P], [f(-40), f(150)]]);
        Object.keys(L).forEach((k) => { const b = (v) => S.bounded({ [k]: v })[k]; assert.deepStrictEqual([b(L[k][0] - 1e6), b(1e6), b((L[k][0] + L[k][1]) / 2)], [L[k][0], L[k][1], (L[k][0] + L[k][1]) / 2], k); [NaN, Infinity, -Infinity, '7', null, undefined].forEach((v) => assert.strictEqual(b(v), null, k + ' ' + v)); });
        const t = S.bounded({ tpms: { fl: { psi: NaN, temp: 900, level: 0 }, fr: null }, limit: { value: NaN, us: true }, media: { title: 'x', progress: Infinity } }); assert.deepStrictEqual([t.tpms.fl.psi, t.tpms.fl.temp, t.tpms.fr, t.limit, t.media.progress], [null, f(150), null, null, null]);
        // the same through the whole drawing: nothing but numbers reaches the cluster, and no text says NaN
        [NaN, Infinity, -Infinity].forEach((bad) => S.CENTERS.forEach((page) => S.WINGS_L.forEach((l) => S.WINGS_R.forEach((r) => {
            const s = signals(); Object.keys(L).forEach((k) => { s[k] = bad; }); s.tpms = { fl: { psi: bad, temp: bad, level: 0 }, fr: null, rl: null, rr: null };
            const v = B.build({ signals: s, page, wingMap: true, get: (k) => ({ brkTrackL: l, brkTrackR: r })[k] }); words(v).forEach((w) => assert.ok(!/NaN|Infinity|undefined/.test(w), w));
            Object.keys(v.uniforms).forEach((e) => Object.keys(v.uniforms[e]).forEach((u) => v.uniforms[e][u].forEach((x) => assert.ok(typeof x === 'number' && isFinite(x), e + '.' + u)))); assert.deepStrictEqual([v.texts.speed.text, v.uniforms.revs.u_val[0]], ['–', -1]);
        }))));
    },
    'the phone\'s map in a wing of the track page: on one side only, with the turn as the phone gives it, and only while it is really there'() {
        const cfg = (l, r, k) => S.configOf((q) => ({ brkTrackL: l, brkTrackR: r, brkShape: k })[q]), two = (l, r) => { const c = cfg(l, r); return [c.trackL, c.trackR]; };
        assert.deepStrictEqual([two('map', 'map'), two('map', 'g'), two('eco', 'map'), two('hybrid', 'power')], [['map', 'tires'], ['map', 'g'], ['eco', 'map'], ['hybrid', 'tires']]); assert.deepStrictEqual([S.mapWing(cfg('map')), S.mapWing(cfg('bars', 'map')), S.mapWing(cfg('bars', 'g')), S.mapWing(cfg('map', 'g', 'arc'))], ['left', 'right', null, null]);
        const T = (icon) => ({ icon, dist: '0.2 mi', road: 'Harbor Ave' }), at = (l, r, turn, live, page) => { const v = B.build({ signals: signals({}, { turn }), page: page || 'track', wingMap: live !== false, get: (k) => ({ brkTrackL: l, brkTrackR: r })[k] }), u = v.uniforms; return { map: u.bg.u_map[0], left: u.left.u_look[1], right: u.right.u_kind[0], l: u.left.u_bars, r: u.right.u_mark, w: words(v), v }; };
        let a = at('map', 'tires', T('turnL')); assert.deepStrictEqual([a.map, a.left, a.right, a.l], [2, 3, 5, [1, 0, -1, 0]]); assert.ok(a.w.indexOf('0.2 mi') >= 0 && a.w.indexOf('Harbor Ave') >= 0 && a.w.indexOf('COOLANT') < 0);
        a = at('bars', 'map', T('turnR')); assert.deepStrictEqual([a.map, a.left, a.right, a.r, a.v.texts.rpm.text], [3, 1, 7, [1, 0, 1, 0], '']); a = at('bars', 'map', null); assert.deepStrictEqual(a.r, [0, 0, 0, 0]);
        // no live map: what the wing has by itself, and no hole in the ground; nor on another page
        a = at('map', 'tires', T('turnL'), false); assert.deepStrictEqual([a.map, a.left], [0, 1]); a = at('bars', 'map', T('turnL'), false); assert.deepStrictEqual([a.map, a.right], [0, 5]); assert.strictEqual(at('map', 'g', null, true, 'vehicle').map, 0);
        // it never lies under BMW's own signs, and each wing has its picture's own pixels
        ['left', 'right'].forEach((k) => { const m = G.WING_MAP[k]; assert.ok(m.x + m.w <= C.CAR.holdWindow.x && m.y + m.h < 541 && m.w === m.src.w && m.h === m.src.h && m.src.x + m.src.w / 2 === 544); });
    },
    'nothing stands on the cluster twice: the car\'s callouts and the list have only what no gauge and no box shows'() {
        S.CENTERS.forEach((page) => [false, true].forEach((petrol) => S.GAUGES.forEach((a) => S.LOWS.forEach((l) => S.LOWS.forEach((r) => {
            const cfg = S.configOf((k) => ({ brkBar2: a, brkLowL: l, brkLowR: r, _petrol: petrol })[k]), low = S.lowerOf(cfg, page), shown = cfg.gauges.map((g) => S.gauge(g, signals()).label);
            assert.ok(low[0] !== low[1] && low[0] && low[1]); if (page === 'media' || page === 'tpms') assert.ok(low.indexOf('tires') < 0);
            const spare = S.spare(cfg, signals(), 4, page); assert.strictEqual(spare.length, 4); spare.forEach((g) => assert.ok(shown.indexOf(g.label) < 0, page + ' ' + g.label)); assert.strictEqual(new Set(spare.map((g) => g.label)).size, 4);
            if (petrol) { assert.ok(cfg.gauges.indexOf('battery') < 0 && cfg.gauges.indexOf('power') < 0); spare.forEach((g) => assert.ok(!/BATT|E-P/.test(g.label))); }
        })))));
    },
    'warnings keep their colors: hot oil and coolant, a low tank, a flat tire'() {
        const u = (over, set) => build(over, {}, 'vehicle', set).uniforms; assert.deepStrictEqual(u({ coolant: 112 }).left.u_level, [1, 0, 0]); assert.deepStrictEqual(u({ coolant: 119, fuelL: 4 }).left.u_level, [2, 0, 1]); assert.deepStrictEqual([u({ oil: 129 }).right.u_level[0], u({ oil: 130 }).right.u_level[0], u({ oil: 141 }).right.u_level[0]], [0, 1, 2]);
        assert.ok(words(build(FLAT)).indexOf('TIRE LOW') >= 0); assert.ok(words(build(FLAT, {}, 'map', { brkLowR: 'tires' })).indexOf('TIRE LOW   ') >= 0); assert.strictEqual(u({ evPower: -45 }, { brkBar1: 'power' }).left.u_level[0], -1); assert.deepStrictEqual(u({ evPower: -50 }, { brkBar1: 'power' }).left.u_bars.slice(0, 2), [0.25, 0.5]);
    },
    'amber only in Sport modes, and only if that is on; the red foot can go'() {
        const c = (mode, set) => build({ mode, modeName: mode }, {}, 'vehicle', Object.assign({ brkSport: true }, set)).uniforms.revs, hex = (h) => [1, 3, 5].map((i) => Math.round(parseInt(h.substr(i, 2), 16) / 255 * 1000) / 1000);
        assert.deepStrictEqual(c('sport').u_light, hex(S.COLORS.amber[1])); assert.deepStrictEqual(c('comfort').u_light, hex(S.COLORS.blue[1])); assert.deepStrictEqual(c('sport', { brkSport: false, brkColor: 'green' }).u_light, hex(S.COLORS.green[1])); assert.deepStrictEqual([c('sport').u_hot[0], c('sport', { brkGlow: false }).u_hot[0]], [1, 0]);
    },
    'the g meter: speeding up moves the dot up, a hard corner stays on the dial, the mirror turns it'() {
        const g = (gLat, gLon, set) => build({ gLat, gLon }, {}, 'vehicle', set).uniforms.right.u_mark; assert.ok(g(0, 0.4)[1] < -30 && g(0, -0.4)[1] > 30); assert.deepStrictEqual([g(0.4, 0)[0], g(0.8, 0)[0], g(1.2, 0)[0]], [39, 78, 78], 'the rings are 0.4 and 0.8 g'); assert.ok(Math.hypot(g(1.1, 0.6)[0], g(1.1, 0.6)[1]) <= G.DIAL.r + 0.5); assert.strictEqual(g(0.3, 0)[0], -g(0.3, 0, { brkFlipG: true })[0]); assert.strictEqual(g(null, null)[2], 0);
    },
    'view: every uniform is in its shader and the other way round; every text fits; within the renderer\'s limits'() {
        const src = B.shaders(), own = ['u_rect', 'u_alive', 'u_bright'], long = { title: 'W'.repeat(60), artist: 'M'.repeat(60), progress: 1, pos: 5999, len: 6000 }; let most = [0, 0];
        Object.keys(src).forEach((k) => { assert.ok(Buffer.byteLength(src[k]) < 16384, k); assert.ok((src[k].match(/^uniform (?!sampler)/gm) || []).length <= 22, k); assert.ok(!/\bfor\b|\bwhile\b/.test(src[k]), k + ': no loops'); });
        assert.ok(B.EFFECTS.length + B.TEXTS.length + 1 <= 64); assert.strictEqual(B.id, 'brackets');
        S.CENTERS.forEach((page) => Object.keys(Gs.MODES).concat(null).forEach((modeName, i) => S.LOWS.forEach((low, j) => [long, SONG, null].forEach((media) => {
            const set = { _petrol: (i + j) % 2 === 1, brkLowL: low, brkLowR: S.LOWS[(j + 1) % 4], brkBar1: S.GAUGES[i % 6], brkBar2: S.GAUGES[(i + 1) % 6], brkCornerL: S.CORNERS[(i + 2) % 5], brkCornerR: S.CORNERS[(i + 3) % 5], brkDial: S.DIALS[j % 2], brkTrackL: S.WINGS_L[(i + j) % 4], brkTrackR: S.WINGS_R[(i + 2 * j + (media ? 1 : 0)) % 5], brkShape: S.SHAPES[(i + (media ? 0 : 1)) % 6] };
            const v = build({ speed: 270, fuelL: 46, rangeKm: 1600, soc: 100, evPower: -100, evRangeKm: 90, boost: 2.5, oil: 160, coolant: 125, consumption: 0.5, tripKm: 15000, tripMin: 5999, outside: -40, odoKm: 1500000, modeName, gLat: 1, gLon: 1, tyreP: { FL: 1.2, FR: 1.2, RL: 3.6, RR: 3.6 } }, { rpm: 7990, media, limit: { value: 130, us: j > 1 } }, page, set);
            B.EFFECTS.forEach((e) => { const names = (src[e.shader].match(/^uniform (?!sampler)\w+ (\w+)/gm) || []).map((u) => u.split(' ')[2]).filter((u) => own.indexOf(u) < 0); Object.keys(v.uniforms[e.name]).forEach((u) => assert.ok(own.indexOf(u) >= 0 || names.indexOf(u) >= 0, e.name + ': ' + u)); names.forEach((u) => assert.ok(v.uniforms[e.name][u], e.name + ' lacks ' + u)); });
            most = [0, 1].map((n) => Math.max(most[n], Object.keys(v.texts).filter((k) => new RegExp('^' + 'br'[n] + '\\d').test(k) && v.texts[k].text).length));
            B.TEXTS.forEach((l) => {
                const x = v.texts[l.name], s = x.text, f = B.FACES[l.face]; if (!s) return; const w = F.width(f, s, f.capHeight * x.size / f.line, l.spacing);
                assert.ok(F.covers(f, s), l.name + ': ' + s); assert.ok(Array.from(s).length <= l.max, l.name + ' length: ' + s); assert.ok(w <= l.w && x.size <= l.rect.h + 1, l.name + ' width ' + Math.round(w) + ': ' + s); assert.ok(x.x >= 60 && x.x + w <= 1880, l.name + ' at ' + x.x + ': ' + s); assert.ok(x.y + x.size * f.ascent / f.line <= 615 && x.y >= 0, l.name + ' too low');
                [C.CAR.holdWindow, C.CAR.parkWindow].forEach((q) => assert.ok(x.x + w <= q.x || x.x >= q.x + q.w || x.y + x.size * f.ascent / f.line <= q.y || x.y + x.size * (f.ascent - f.capHeight) / f.line >= q.y + q.h, l.name + ' over BMW\'s sign: ' + s));
            });
        }))));
        assert.ok(most[0] <= 25 && most[1] <= 17 && B.missed() === 0, 'a text without a layer: ' + most + ', ' + B.missed());
    },
    'layout: clear of BMW\'s bottom row; the map is drawn at the phone\'s own size between the brackets and not under BMW\'s signs'() {
        B.EFFECTS.forEach((e) => { if (e.shader !== 'ground') assert.ok(e.rect.y + e.rect.h <= 615, e.name); if (e.sheet) assert.strictEqual(e.rect.w % 4, 0, e.name); });
        assert.deepStrictEqual([G.MAP.w, G.MAP.h], [1088, 480]); assert.ok(G.MAP.x + G.MAP.w <= C.CAR.holdWindow.x); S.SHAPES.forEach((k) => { const p = G.PLACES[k]; assert.ok(p.card[0] + p.card[1] < C.CAR.holdWindow.x && p.dial + G.DIAL.r + 12 < C.CAR.holdWindow.x && p.badge < C.CAR.holdWindow.x, k); });
        const g = build({}).uniforms.bg; assert.deepStrictEqual([g.u_gearWin, g.u_holdWin[0], g.u_parkWin[0]], [[1190, 648, 270, 72], 1768, 1833]); assert.deepStrictEqual(build({}, {}, 'map').hide, ['bg', 'mid', 'signLow', 'sign']);
        const area = G.EDGES.reduce((a, e) => a + e.w * e.h, 0); assert.strictEqual(area + 640 * 320, 1920 * G.GROUND, 'the strips leave the middle free and do not overlap');
    },
    'pictures and sheets stay inside the service\'s memory; a changed gauge draws one sheet again'() {
        class Client extends EventEmitter { constructor() { super(); this.n = 0; this.px = 0; ['asset', 'effect', 'text', 'font', 'value'].forEach((k) => { this[k] = () => ++this.n; }); ['uniform', 'bind', 'link', 'set', 'setText', 'textStyle', 'connect', 'close'].forEach((k) => { this[k] = () => {}; }); Client.last = this; } pixels() { this.px++; } host() {} unhost() {} }
        const out = new ClusterOut({ log: quiet, now: () => 0, Client, theme: B }), get = (o) => (k) => (o || {})[k]; out.start(); const c = Client.last, n0 = c.px;
        out.sheets(get()); out.sheets(get()); assert.strictEqual(c.px - n0, 6 + 3); out.sheets(get({ brkBar1: 'battery' })); assert.strictEqual(c.px - n0, 10); out.sheets(get({ brkBar1: 'battery', brkCornerR: 'boost' })); assert.ok(c.px - n0 <= 12);
        const px = Object.keys(B.PICTURES).reduce((a, k) => a + B.PICTURES[k].w * B.PICTURES[k].h * 4, 0) + B.EFFECTS.filter((e) => e.sheet).reduce((a, e) => a + e.rect.w * e.rect.h, 0) + Object.keys(B.FACES).reduce((a, k) => a + B.FACES[k].w * B.FACES[k].h, 0); assert.ok(px * 2 < 7 * 1048576, String(px * 2 / 1048576));
    },
    'in the engine: the page follows the button, the map waits for a phone, the g meter\'s values are asked for only where it shows'() {
        const v = {}; app.settings.forEach((s) => { v[s.key] = s.default; }); v.modeSport = 'brackets'; let t = 1e6, out = null; const want = [], IF = 'de.bmw.infotainment.';
        class Out extends EventEmitter { constructor() { super(); this.mapLive = false; out = this; } start() {} stop() {} sheets() {} setPreload() {} testPattern() {} watchdog() {} hostMap(s, seen) { this.slot = s; this.seen = seen; this.mapLive = !!s && seen; } apply(x) { this.view = x; return 1; } setShown(on) { this.shown = on; } state() { return { link: 'ready', target: 'shown', features: { hostMap: true }, errors: [] }; } }
        const eng = new Engine({ log: quiet, settings: { get: (k) => v[k], set() {}, onChange() {} }, signals: null, dataDir: os.tmpdir(), now: () => t, Out, MeridianOut: Out, mapSocket: '/nonexistent/x' }); eng._lent = () => null; eng.electric = true;
        eng.sig = { want: (k) => want.push(k), poll() {}, stop() {}, status: () => ({}) }; eng.started = t; eng._signal(IF + 'checkcontrol.CheckControlMaster', 'basicList', []);
        const run = (n) => { for (let i = 0; i < n; i++) { t += 100; Object.keys(T0).forEach((k) => eng.tele.set(k, T0[k])); eng.tele.set('mode', 'sport'); eng.tele.set('modeName', 'sport'); eng.tele.set('rpm', 2000); eng._tick(); } }, page = () => eng.status().brackets.page;
        run(25); assert.ok(eng.decision.show && eng.design === 'brackets' && out.shown); assert.strictEqual(page(), 'vehicle'); assert.ok(want.indexOf('g') >= 0); assert.strictEqual(out.view.uniforms.right.u_mark[2], 1);
        eng.nextPage(); run(3); assert.strictEqual(page(), 'media', 'no phone, no map'); want.length = 0; run(5); assert.ok(want.indexOf('g') < 0 && want.indexOf('doors') >= 0); eng.nextPage(); run(3); assert.strictEqual(page(), 'tpms');
        eng.map.playing = true; run(3); assert.ok(out.slot === G.MAP && out.seen === false, 'kept hidden on other pages'); eng.nextPage(); run(3); assert.strictEqual(page(), 'track'); want.length = 0; run(3); assert.ok(want.indexOf('g') < 0, 'the track page has the tires in its place'); v.brkTrackR = 'g'; run(3); assert.ok(want.indexOf('g') >= 0); v.brkTrackR = 'tires'; eng.nextPage(); run(3); eng.nextPage(); run(20); assert.strictEqual(page(), 'map'); assert.strictEqual(out.seen, true); assert.deepStrictEqual(out.view.hide.slice(0, 2), ['bg', 'mid']);
        // in a wing: the hole opens once the map has had its moment there, and closes in the tick in which the page, the choice or the phone goes
        const hole = () => out.view.uniforms.bg.u_map[0]; v.brkTrackL = 'map'; for (let i = 0; i < 9 && page() !== 'track'; i++) { eng.nextPage(); run(1); } assert.strictEqual(page(), 'track'); run(2); assert.ok(out.slot === G.WING_MAP.left && out.seen === true); assert.strictEqual(hole(), 0); run(12); assert.strictEqual(hole(), 2);
        eng.map.playing = false; run(2); assert.strictEqual(hole(), 0); eng.map.playing = true; run(14); assert.strictEqual(hole(), 2); v.brkTrackL = 'bars'; v.brkTrackR = 'map'; run(1); assert.strictEqual(hole(), 0); run(12); assert.ok(hole() === 3 && out.slot === G.WING_MAP.right);
        eng.nextPage(); run(1); assert.strictEqual(hole(), 0); eng.brackets.want = 'map'; for (let i = 0; i < 30; i++) { run(1); if (page() === 'map') assert.ok(out.slot === G.MAP, 'the page opens only onto its own place'); } assert.strictEqual(page(), 'map'); eng.map.stop();
    },
};
