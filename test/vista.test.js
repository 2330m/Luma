'use strict';
/* The Vista design: its pages, wings and pills, that nothing is made up, that it fits the panel, the renderer and BMW's own drawing, the
 * hybrid and the petrol variant of every design, and how the engine shows it. Node 8 compatible. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const EventEmitter = require('events');
const A = '../apps/luma/';
const C = require(A + 'mt_config');
const F = require(A + 'mt_fonts');
const G = require(A + 'mt_vista_geom');
const Vi = require(A + 'mt_vista');
const S = require(A + 'mt_vista_state');
const Gs = require(A + 'mt_glass_state');
const Ax = require(A + 'mt_apex_state');
const Lk = require(A + 'mt_ring_looks');
const M = require(A + 'mt_modes');
const P = require(A + 'mt_power');
const { ClusterOut } = require(A + 'mt_cluster');
const { Engine } = require(A + 'mt_engine');
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps', 'luma', 'app.json'), 'utf8'));

const quiet = { info() {}, warn() {}, error() {}, debug() {} }, near = (a, b, e) => Math.abs(a - b) <= (e || 0.01);
const T0 = { speed: 109.4, stage: 'D', gear: 5, program: null, coolant: 92, oil: 100, fuelL: 33.12, rangeKm: 502, boost: 1.1, soc: 72, evRangeKm: 30.6, evPower: 62, outside: 7.2, odoKm: 67357, modeName: 'hybrid', mode: 'comfort',
    consumption: 5.68, avgSpeed: 66, tripKm: 13.2, tripMin: 12, tyreP: { FL: 2.5, FR: 2.5, RL: 2.62, RR: 2.62 }, tyreTarget: { FL: 2.5, FR: 2.5, RL: 2.6, RR: 2.6 } };
const signals = (over, o) => S.signalsOf(Object.assign({}, T0, over), Object.assign({ rpm: 1400, tankLitres: 46 }, o));
const SONG = { title: 'Paper Lanterns', artist: 'Mira Holt', progress: 131 / 212, pos: 131.4, len: 212 }, TURN = { icon: 'turnR', dist: '400 ft', road: 'Harbor Ave', left: '12 min · 8.2 mi', at: '2:52', lanes: [{ way: 'straight', on: false }, { way: 'straight', on: false }, { way: 'turnR', on: true }] };
const build = (over, o, page, set) => Vi.build({ signals: signals(over, o), page: page || 'tpms', demo: false, night: false, get: (k) => (set || {})[k] });
const words = (v) => Object.keys(v.texts).map((k) => v.texts[k].text).filter(Boolean);
const settings = () => { const o = {}; app.settings.forEach((x) => { o[x.key] = x; }); return o; };
const CASES = [];
S.LEFTS.forEach((l) => S.RIGHTS.forEach((r) => S.CENTERS.forEach((c) => CASES.push([c, { vistaLeft: l, vistaRight: r }]))));

module.exports = {
    'settings: they offer exactly the pages, rows, pills and colors there are; anything unknown is the default'() {
        const o = settings(), ids = (k) => o[k].options.map((x) => x[0]);
        [['vistaCenter', S.CENTERS], ['vistaLeft', S.LEFTS], ['vistaRight', S.RIGHTS], ['vistaPill', S.PILLS], ['vistaMap', S.FITS], ['vistaTurn', S.BANNERS], ['vistaColor', Object.keys(S.COLORS)], ['powertrain', P.CHOICES]].forEach((x) => { assert.deepStrictEqual(ids(x[0]), x[1], x[0]); assert.strictEqual(o[x[0]].default, x[1][0]); });
        assert.deepStrictEqual(o.vistaInset.steps, S.INSETS);
        const d = S.configOf((k) => o[k] && o[k].default); assert.deepStrictEqual(d, S.configOf(() => undefined)); assert.deepStrictEqual(S.configOf(() => 'constructor'), Object.assign({}, d));
        assert.deepStrictEqual([M.themeFor('sport', (k) => (k === 'modeSport' ? 'vista' : undefined)).theme, M.THEME_LABEL.vista], ['vista', 'Vista']);
        M.SLOTS.forEach((m) => assert.notStrictEqual(M.DEFAULT[m], 'vista', 'no driving mode has it unasked'));
    },
    'an empty battery: its charge alone, no dash for a range that is none; a page without a shape of its own takes that layer off'() {
        const w = words(build({ evRangeKm: null, soc: 10 })); assert.ok(w.indexOf('10%') >= 0 && w.indexOf('–') < 0, w.join('|'));
        assert.deepStrictEqual(S.CENTERS.map((p) => build({}, { media: SONG }, p).hide.join()), ['bg,mid,sign'].concat(['sign', 'sign', 'sign', 'mid,sign,pills'].map((x) => 'edgeL,edgeR,edgeF,edgeT,' + x)));
        assert.ok(build({}, {}, 'map', { vistaMap: 'inside' }).hide.indexOf('bg') < 0);
        assert.ok(words(build({}, { media: Object.assign({}, SONG, { title: 'Paper Lanterns (feat. Somebody Else)' }) }, 'media')).indexOf('Paper Lanterns') >= 0);
    },
    'the values as the design writes them'() {
        const w = words(build({}, { media: SONG, limit: { value: 65, us: true } }, 'tpms'));
        ['68', '65', '5', 'HYBRID', '1,400', 'RPM', '62%', '19', ' mi (72%)', '312', '212', '198', 'OK', '36', '38', 'Paper Lanterns', ' — Mira Holt', '19 mi'].forEach((x) => assert.ok(w.indexOf(x) >= 0, x + ' in ' + w.join('|')));
        const t = build({}, {}, 'trip').texts; assert.strictEqual(t.big.text, '8.2'); assert.strictEqual(build({ tripKm: 200 }, {}, 'trip').texts.big.text, '124', 'over 100 miles without a decimal');
        assert.deepStrictEqual([0, 12.9, 59, 60, 72, 605].map((m) => S.drive(m).join('')), ['0 min', '12 min', '59 min', '1:00 h', '1:12 h', '10:05 h']); assert.strictEqual(S.drive(null)[0], '–');
        assert.deepStrictEqual([S.mmss(131.4), S.mmss(0), S.mmss(3725), S.mmss(null)], ['2:11', '0:00', '1:02:05', '–']);
    },
    'nothing made up: a car that sends nothing gives dashes on every page, no light and no bar'() {
        CASES.forEach((c) => [false, true].forEach((petrol) => {
            const v = Vi.build({ signals: S.signalsOf({}, { rpm: null }), page: c[0], get: (k) => (k === '_petrol' ? petrol : c[1][k]) });
            words(v).forEach((w) => assert.ok(!/\d/.test(w), c[0] + ': ' + w)); assert.ok(v.texts.speed.text === '–' && v.texts.rpm.text === '–' && v.texts.gear.text === '–');
            assert.strictEqual(v.uniforms.arc.u_rev[1], 0); assert.deepStrictEqual(v.uniforms.arc.u_ev.slice(0, 3), [0, 0, 0]); assert.ok(v.uniforms.left.u_bars[0] < 0 && v.uniforms.left.u_bars[1] < 0); assert.strictEqual(v.uniforms.sign.u_kind[0], 0); assert.strictEqual(v.uniforms.pills.u_left[1], 0);
            assert.deepStrictEqual(v.uniforms.mid.u_warn, [3, 3, 3, 3]); assert.strictEqual(v.uniforms.top.u_turn[0], 0);
            Object.keys(v.uniforms).forEach((l) => Object.keys(v.uniforms[l]).forEach((u) => v.uniforms[l][u].forEach((x) => assert.ok(typeof x === 'number' && isFinite(x), l + '.' + u))));
        }));
    },
    'the arch: revs to the right of its zero, electric power to the left; red from 6,000, the cut at 6,500'() {
        const a = (rpm, p) => build({ evPower: p }, { rpm }).uniforms.arc, z = G.arcZero(false);
        assert.ok(near(a(0, 0).u_rev[0], z, 1e-3) && a(0, 0).u_rev[1] === 0 && near(a(7000, 0).u_rev[0], 1, 1e-3) && near(a(9000, 0).u_rev[0], 1, 1e-3)); assert.ok(near(a(3500, 0).u_rev[0], z + (1 - z) / 2, 1e-3));
        assert.deepStrictEqual(a(0, 100).u_ev.map((x) => Math.round(x * 100) / 100), [0, 0.4, 1, 1]); assert.deepStrictEqual(a(0, -100).u_ev.map((x) => Math.round(x * 100) / 100), [0, 0.4, -1, 1]); assert.ok(near(a(0, -50).u_ev[0], z / 2, 1e-3)); assert.deepStrictEqual(a(0, 0).u_ev, [0, 0, 0, 1]);
        const t = (rpm) => build({}, { rpm }).texts.rpm.color.slice(0, 3); assert.deepStrictEqual(t(6000), t(6500)); assert.notDeepStrictEqual(t(5990), t(6000)); assert.notDeepStrictEqual(t(4990), t(5000));
        assert.ok(near(G.arcPoint(z)[0], G.ARC.zero, 0.5)); assert.deepStrictEqual([build({ evPower: null }).texts.power.text, build({ evPower: -38 }).texts.power.text], ['–', '38%']);
    },
    'warnings: what no wing shows comes back: hot oil, hot coolant, a flat tire; only the low tire has a color'() {
        const right = (over, set, page) => S.shownOf(S.configOf((k) => (set || {})[k]), signals(over), page || 'media').right, trip = { vistaRight: 'trip' }, flat = { tyreP: { FL: 2.5, FR: 1.9, RL: 2.62, RR: 2.62 } };
        assert.deepStrictEqual([right({}, trip), right({ oil: 129 }, trip), right({ oil: 130 }, trip), right({ coolant: 112 }, trip), right(flat, trip)], ['trip', 'trip', 'temps', 'temps', 'trip'], 'a low tire does not undo the driver\'s choice');
        assert.deepStrictEqual([right({ oil: 141 }, { vistaRight: 'boost' }), right({ coolant: 119 }, { vistaRight: 'boost' })], ['boost', 'temps'], 'shown already');
        assert.deepStrictEqual(build(flat).uniforms.mid.u_warn, [0, 2, 0, 0]); assert.ok(words(build(flat)).indexOf('LOW') >= 0 && words(build(flat)).indexOf('Front right · low') >= 0); assert.deepStrictEqual(build({ tyreP: { FL: 2.15, FR: 2.5, RL: 2.62, RR: 2.62 } }).uniforms.mid.u_warn, [1, 0, 0, 0]);
    },
    'the speed limit: a sign only for one that is known; over it by more than 5 mph the speed is amber'() {
        const L = (value, us) => ({ limit: value === null ? null : { value, us } }), tone = (mph, l) => build({ speed: mph * 1.609344 }, l).texts.speed.color.join();
        assert.deepStrictEqual([build({}, L(65, true)), build({}, L(100, false)), build({}, L(null)), build({}, L(65, true), null, { vistaLimit: false })].map((v) => [v.uniforms.sign.u_kind[0], v.texts.limit.text]), [[1, '65'], [2, '100'], [0, ''], [0, '']]);
        assert.strictEqual(tone(70, L(65, true)), tone(50, L(65, true))); assert.notStrictEqual(tone(71, L(65, true)), tone(70, L(65, true)));
        assert.ok(S.tooFast({ speedMph: 68, limit: { value: 100, us: false } })); assert.ok(!S.tooFast({ speedMph: 66, limit: { value: 100, us: false } }));
    },
    'the next turn: over every page but the map (the phone draws its own there) and the clean view; the lanes to take are among those shown'() {
        const on = (page, set) => build({}, { turn: TURN, media: SONG }, page, set).uniforms.top.u_turn[0];
        assert.deepStrictEqual(S.CENTERS.map((p) => on(p)), [0, 1, 1, 1, 0]); assert.deepStrictEqual(S.CENTERS.map((p) => on(p, { vistaTurn: 'always' })), [1, 1, 1, 1, 0]); assert.deepStrictEqual(S.CENTERS.map((p) => on(p, { vistaTurn: 'off' })), [0, 0, 0, 0, 0]);
        const u = build({}, { turn: TURN }).uniforms; assert.deepStrictEqual(u.top.u_turn, [1, 0, 1, 3]); assert.deepStrictEqual(u.top.u_lane, [200, 200, 1290, 0]); assert.strictEqual(u.mid.u_page[1], 0, 'the page makes room'); assert.strictEqual(build({}).uniforms.mid.u_page[1], 1);
        const many = { lanes: [0, 0, 0, 0, 0, 1, 1].map((x) => ({ way: 'straight', on: !!x })) }, l = S.lanesOf(many, 4); assert.strictEqual(l.length, 4); assert.strictEqual(l.filter((x) => x.on).length, 2); assert.deepStrictEqual(S.lanesOf({ lanes: null }, 4), []); assert.deepStrictEqual(S.lanesOf({ lanes: [{ way: 'turnL', on: true }] }, 4), []);
        const arrive = build({}, { turn: { icon: 'arriveR', dist: '', road: '', left: '', at: '' } }); assert.deepStrictEqual(arrive.uniforms.top.u_turn.slice(1, 3), [0, 0]); assert.ok(words(arrive).indexOf('Arriving, on the right') >= 0);
    },
    'pills: hidden ones leave no text; they move inward; what the pill on the right says'() {
        const pills = (page, set, o) => { const v = build({}, Object.assign({ media: SONG }, o), page, set); return [v.uniforms.pills.u_left[1] > 0, v.uniforms.pills.u_right[1] > 0, words(v)]; };
        assert.deepStrictEqual(S.CENTERS.map((p) => pills(p).slice(0, 2)), [[true, true], [false, true], [true, true], [true, true], [false, false]]);
        assert.ok(pills('clean')[2].indexOf('Paper Lanterns') < 0 && pills('clean')[2].indexOf('19 mi') < 0); assert.strictEqual(pills('media')[2].filter((w) => w === 'Paper Lanterns').length, 1); assert.deepStrictEqual(pills('tpms', { vistaPill: 'none' }).slice(0, 2), [true, false]);
        const a = build({}, { media: SONG }).uniforms.pills, b = build({}, { media: SONG }, 'tpms', { vistaInset: 40 }).uniforms.pills; assert.strictEqual(b.u_left[0] - a.u_left[0], 40); assert.strictEqual(a.u_right[0] + a.u_right[1] - b.u_right[0] - b.u_right[1], 40);
        assert.ok(pills('tpms', {}, { turn: TURN })[2].indexOf(' · 2:52') >= 0); assert.ok(pills('tpms', { vistaPill: 'mode' })[2].filter((w) => w === 'HYBRID').length === 2);
    },
    'view: every uniform is in its shader and the other way round; every text fits; within the renderer\'s limits'() {
        const src = Vi.shaders(), own = ['u_rect', 'u_alive', 'u_bright'], long = { title: 'W'.repeat(60), artist: 'M'.repeat(60), progress: 1, pos: 5999, len: 6000 };
        const turns = [Object.assign({}, TURN, { road: 'W'.repeat(60), left: '10 h 14 min · 1206 mi', at: '11:16', lanes: Array(7).fill({ way: 'uturnL', on: true }) }), Object.assign({}, TURN, { icon: 'arriveR', road: 'W'.repeat(40) }), { icon: 'uturnL', dist: 'now', road: '', left: '', at: '' }];
        Object.keys(src).forEach((k) => { assert.ok(Buffer.byteLength(src[k]) < 16384, k); assert.ok((src[k].match(/^uniform (?!sampler)/gm) || []).length <= 22, k); assert.ok(!/\bfor\b|\bwhile\b/.test(src[k]), k + ': no loops'); });
        assert.ok(Vi.EFFECTS.length + Vi.TEXTS.length + 1 <= 64); let most = 0;
        CASES.forEach((c) => Object.keys(Gs.MODES).concat(null).forEach((modeName, i) => turns.concat(null).forEach((turn, j) => {
            const petrol = (i + j) % 2 === 1, set = Object.assign({ vistaTurn: 'always', vistaPill: i % 2 ? 'mode' : 'range', vistaInset: j * 10, _petrol: petrol }, c[1]);
            const v = build({ speed: 270, fuelL: 46, rangeKm: 1600, soc: 100, evPower: -100, evRangeKm: 90, boost: 2.5, oil: 160, coolant: 125, consumption: 0.5, tripKm: 15000, tripMin: 5999, outside: -40, modeName, tyreP: { FL: 1.2, FR: 1.2, RL: 3.6, RR: 3.6 } }, { rpm: 7990, media: long, turn, limit: { value: 130, us: j > 1 }, mapActive: true }, c[0], set);
            Vi.EFFECTS.forEach((e) => { const names = (src[e.shader].match(/^uniform (?!sampler)\w+ (\w+)/gm) || []).map((u) => u.split(' ')[2]).filter((u) => own.indexOf(u) < 0); Object.keys(v.uniforms[e.name]).forEach((u) => assert.ok(own.indexOf(u) >= 0 || names.indexOf(u) >= 0, e.name + ': ' + u)); names.forEach((u) => assert.ok(v.uniforms[e.name][u], e.name + ' never gets ' + u)); });
            most = Math.max(most, words(v).length);
            Vi.TEXTS.forEach((l) => {
                const x = v.texts[l.name], s = x.text, f = Vi.FACES[l.face]; if (!s) return;
                const w = F.width(f, s, f.capHeight * x.size / f.line, l.spacing);
                assert.ok(F.covers(f, s), l.name + ': ' + s); assert.ok(Array.from(s).length <= l.max, l.name + ' length: ' + s); assert.ok(w <= l.w && x.size <= l.rect.h + 1, l.name + ' width ' + Math.round(w) + ': ' + s);
                assert.ok(x.x >= 60 && x.x + w <= 1852, l.name + ' at ' + x.x + ': ' + s); assert.ok(x.y + x.size * f.ascent / f.line <= G.SAFE && x.y >= 0, l.name + ' too low');
            });
            const L = v.uniforms.pills.u_left, R = v.uniforms.pills.u_right; if (L[1] && R[1]) assert.ok(L[0] + L[1] < R[0], 'the pills meet: ' + (L[0] + L[1]) + ' ' + R[0]); if (L[1]) assert.ok(L[0] + L[1] < 1030);
        })));
        assert.ok(most < Vi.TEXTS.length);
        Vi.EFFECTS.forEach((l) => assert.ok(l.rect.x >= 0 && l.rect.y >= 0 && l.rect.x + l.rect.w <= 1920 && l.rect.y + l.rect.h <= 720, l.name));
    },
    'layout: clear of AUTO H, the (P), the gear letter and BMW\'s bottom row; nothing under 615 but the ground'() {
        const H = C.CAR.holdWindow, W = C.CAR.parkWindow;
        [H, W].forEach((w) => Vi.EFFECTS.filter((e) => e.shader !== 'ground').forEach((e) => { const r = e.rect; assert.ok(r.x + r.w <= w.x || r.y + r.h <= w.y || r.x >= w.x + w.w || r.y >= w.y + w.h, e.name + ' over BMW\'s sign'); }));
        Vi.EFFECTS.filter((e) => e.shader !== 'ground').forEach((e) => assert.ok(e.rect.y + e.rect.h <= G.SAFE, e.name)); assert.ok(G.HEAD.y - 60 > W.y + W.h, 'gear and revs under the (P)'); assert.ok(G.TURN.x > 600 && G.TURN.x + G.TURN.w < 1300 && G.DOTS.y - 8 > 5, 'under the dash\'s edge');
        assert.deepStrictEqual(build({}).uniforms.bg.u_gearWin, [1190, 655, 270, 65]);
        // Horizon leaves both of BMW's signs open as well, wherever the car has them
        const back = require(path.join(__dirname, A, 'mer_shaders')).BACK; [H, W].forEach((w) => assert.ok(back.fs ? back.fs.indexOf(w.x.toFixed(1)) > 0 : String(back).indexOf(w.x.toFixed(1)) > 0, 'Horizon, ' + w.x));
    },
    'the phone\'s map: in every place it keeps its shape and stays on the panel; the large picture has places of its own'() {
        Object.keys(G.MAPS).forEach((k) => Object.keys(G.MAPS[k]).forEach((s) => {
            const m = G.MAPS[k][s], full = s === 'full', w = full ? 1632 : m.src.w, h = full ? 656 : m.src.h;
            assert.ok(near(m.w / m.h, w / h, 0.02), m.id + ' ' + m.w / m.h + ' ' + w / h); assert.ok(m.x >= 0 && m.y >= 0 && m.x + m.w <= 1920 && m.y + m.h <= G.SAFE && m.src.x + m.src.w <= 1088 && m.src.y + m.src.h <= 480, m.id); assert.ok(m.x + m.w <= C.CAR.holdWindow.x, m.id + ': a map under BMW\'s signs would cover them');
        }));
        assert.strictEqual(G.mapSlot('fit', true), G.MAPS.fit.small, 'the phone is asked for its usual picture'); assert.strictEqual(G.mapSlot('fit', true, true), G.SHARP.fit.full); assert.strictEqual(G.mapSlot('fit', false, true), G.SHARP.fit.small); assert.strictEqual(G.mapSlot('fill', true), G.MAPS.fill.small); assert.strictEqual(G.mapSlot('nope', false), G.MAPS.native.small);
        const layouts = JSON.parse(fs.readFileSync(path.join(__dirname, A, 'cluster-map-layouts.json'), 'utf8')).layouts.map((l) => 'luma/' + l.name); assert.ok(layouts.indexOf(G.SHARP.fit.small.layout) >= 0); assert.strictEqual(G.SHARP.fill.small.layout, undefined); assert.strictEqual(G.MAPS.fit.small.layout, undefined);
        assert.deepStrictEqual(build({}, {}, 'map', { vistaMap: 'inside' }).uniforms.bg.u_map, [552, 92, 816, 360]); assert.deepStrictEqual(S.FITS.map((f) => build({}, {}, 'map', { vistaMap: f }).uniforms.bg.u_edge[0]), [3, 1, 0, 2]); assert.deepStrictEqual([G.MAPS.native.small.w, G.MAPS.native.small.h], [1088, 480], 'not stretched');
    },
    'colors: blue in a sporty mode unless that is off; warnings and the red zone stay; the cover\'s light only behind the song'() {
        const edge = (over, set) => build(over, {}, 'tpms', set).uniforms.left.u_edge.join(), sport = { mode: 'sport', modeName: 'sport' };
        assert.notStrictEqual(edge(sport), edge({})); assert.strictEqual(edge(sport, { vistaSport: false }), edge({})); assert.strictEqual(new Set(Object.keys(S.COLORS).map((c) => edge({}, { vistaColor: c }))).size, 6);
        Object.keys(S.COLORS).forEach((c) => assert.deepStrictEqual(build({}, { rpm: 6200 }, 'tpms', { vistaColor: c }).uniforms.arc.u_tip, [1, 0.353, 0.314]));
        const cover = { id: 3, image: { width: 2, height: 2, data: Buffer.alloc(16, 200) }, colors: { a: { h: 10, s: 1 }, b: { h: 60, s: 1 } } }, media = Object.assign({ cover }, SONG), on = build({}, { media }, 'media'), off = build({}, { media }, 'media', { vistaCover: false }), other = build({}, { media });
        assert.deepStrictEqual([on, off, other].map((v) => v.uniforms.bg.u_scene[0]), [3, 2, 2]); ['left', 'right', 'arc', 'pills'].forEach((l) => assert.deepStrictEqual(on.uniforms[l].u_edge, off.uniforms[l].u_edge));
        assert.deepStrictEqual([on.pictures.cover.key, on.pictures.thumb.key, other.pictures.cover.key, other.pictures.thumb.key], [3, 3, 3, 3], 'both come with the song: the page then has them at once'); assert.strictEqual(on.pictures.cover.make().length, G.COVER.px * G.COVER.px * 4); assert.strictEqual(other.pictures.thumb.make().length, 42 * 42 * 4);
    },
    'sheets: another row draws only its own wing; the map moves without a new connection; it fits the renderer\'s memory'() {
        class Client extends EventEmitter { constructor() { super(); this.n = 0; this.px = 0; this.hosts = []; this.hostLayers = this.hostLayout = true; ['asset', 'effect', 'text', 'font', 'value'].forEach((k) => { this[k] = () => ++this.n; }); ['uniform', 'bind', 'link', 'set', 'setText', 'textStyle', 'connect', 'close'].forEach((k) => { this[k] = () => {}; }); Client.last = this; } pixels() { this.px++; } host(t, o) { this.hosts.push(o); } unhost() { this.hosts.push(null); } }
        const out = new ClusterOut({ log: quiet, now: () => 0, Client, theme: Vi }), get = (o) => (k) => (o || {})[k]; out.start(); const c = Client.last;
        const n0 = c.px; out.sheets(get()); out.sheets(get()); assert.strictEqual(c.px - n0, 5 + 5, 'five pictures, five sheets'); out.sheets(get({ vistaLeft: 'trip' })); assert.strictEqual(c.px - n0, 11); out.sheets(get({ vistaLeft: 'trip', vistaRight: 'boost' })); assert.strictEqual(c.px - n0, 12); out.sheets(get({ _petrol: true, vistaLeft: 'trip', vistaRight: 'boost' })); assert.strictEqual(c.px - n0, 14, 'the arch, and the left wing');
        out.hostMap(G.MAPS.fit.small); out.hostMap(G.MAPS.fit.small); out.mapLive = true; out.hostMap(G.SHARP.fit.full); assert.strictEqual(out.mapLive, true, 'it goes on being drawn'); out.hostMap(G.MAPS.fill.small); out.hostMap(null); assert.strictEqual(out.mapLive, false);
        assert.deepStrictEqual(c.hosts.map((h) => h && [h.x, h.layout, h.src_w]), [[263, undefined, undefined], [195, 'luma/wide', undefined], [160, undefined, 1088], null]);
        // a page without the map: it is kept, but hidden, so that its video does not take the link; back again: the page waits until it is drawn
        c.hostHide = true; c.hosts = []; out.hostMap(G.MAPS.native.small, true); c.emit('hosting', 'map', { state: 'live' }); assert.strictEqual(out.mapLive, true);
        out.hostMap(G.MAPS.native.small, false); out.hostMap(G.MAPS.native.small, false); c.emit('hosting', 'map', { state: 'live' }); assert.deepStrictEqual([out.mapLive, out.mapHeld, c.hosts.length, c.hosts[1].shown, c.hosts[1].hide], [false, true, 2, false, true]);
        out.hostMap(G.MAPS.native.small, true); assert.strictEqual(out.mapLive, false); c.emit('hosting', 'map', { state: 'live' }); assert.deepStrictEqual([out.mapLive, c.hosts.length, c.hosts[2].hide], [true, 3, undefined]);
        const px = Object.keys(Vi.PICTURES).reduce((a, k) => a + Vi.PICTURES[k].w * Vi.PICTURES[k].h * 4, 0) + Vi.EFFECTS.filter((e) => e.sheet).reduce((a, e) => a + Vi.sheetSize(e).w * Vi.sheetSize(e).h, 0) + Object.keys(Vi.FACES).reduce((a, k) => a + Vi.FACES[k].w * Vi.FACES[k].h, 0); assert.ok(px * 2 < 13 * 1048576, String(px));
        const pics = Vi.painted(); assert.strictEqual(pics.dusk.length, G.DUSK.w * G.DUSK.h * 4); assert.strictEqual(pics.car.length, G.CAR.w * G.CAR.h * 4);
    },
    'hybrid or petrol: automatic is petrol until the car sends something electric; the driver\'s own choices are kept'() {
        assert.deepStrictEqual([P.petrol('auto', false), P.petrol('auto', true), P.petrol('hybrid', false), P.petrol('petrol', true), P.petrol(undefined, false)], [true, false, false, true, true]);
        assert.deepStrictEqual(P.swap(['a', 'b', 'e', 'f'], ['e', 'f'], ['a', 'c', 'd']), ['a', 'b', 'c', 'd']); assert.deepStrictEqual(P.swap(['e', 'e'], ['e'], ['c']), ['c', 'none']);
        const g = (o) => (k) => (k === '_petrol' ? true : (o || {})[k]);
        assert.deepStrictEqual(Lk.configOf(g()).gauges, ['coolant', 'fuel', 'oil', 'boost']); assert.strictEqual(Lk.configOf(g()).electric, false);
        const c = Gs.configOf(g()); assert.deepStrictEqual([c.leftTop, c.leftBottom, c.rightTop, c.rightBottom], ['fuel', 'boost', 'trip', 'coolant']); assert.deepStrictEqual(Gs.configOf((k) => undefined).rightTop, 'batt');
        assert.deepStrictEqual(Ax.rowsOf(g()), ['oil', 'mpg', 'outside', 'turn', 'trip', 'odo', 'tires']);
        // none of the three ever shows an electric one, whatever was chosen, and none twice that the driver did not choose twice
        const E = ['batt', 'evrange', 'epower']; Gs.SIDE_WIDGETS.forEach((a) => Gs.SIDE_WIDGETS.forEach((b) => { const x = Gs.configOf(g({ glassLT: a, glassLB: b })), l = [x.leftTop, x.leftBottom, x.rightTop, x.rightBottom]; assert.ok(l.every((id) => E.indexOf(id) < 0)); if (a !== b) assert.strictEqual(new Set(l.filter((id) => id !== 'none')).size, l.filter((id) => id !== 'none').length, l.join()); }));
        const v = build({}, {}, 'tpms', { _petrol: true }), w = words(v); assert.deepStrictEqual(v.uniforms.arc.u_zero, [0]); assert.strictEqual(v.uniforms.arc.u_ev[3], 0); assert.strictEqual(v.uniforms.pills.u_right[2], 1); assert.ok(w.indexOf('62%') < 0 && w.indexOf('19 mi') < 0 && w.indexOf('312 mi') >= 0);
        assert.ok(near(build({}, { rpm: 3500 }, 'tpms', { _petrol: true }).uniforms.arc.u_rev[0], 0.5, 1e-3));
    },
    'engine: shows where it is chosen, steps its pages, moves the map, learns that the car is a hybrid'() {
        const v = {}; app.settings.forEach((s) => { v[s.key] = s.default; }); v.modeComfort = 'vista'; const outs = [];
        class Out extends EventEmitter { constructor(o) { super(); this.o = o; this.slot = null; this.mapLive = false; outs.push(this); } start() {} stop() { this.stopped = true; } sheets(get) { this.right = get.right; this.petrol = get('_petrol'); } setPreload() {} testPattern() {} watchdog() {}
            hostMap(s) { this.slot = s || null; this.mapLive = !!s; } apply(x) { this.view = x; return 1; } setShown(on) { this.shown = on; } state() { return { link: 'ready', target: 'shown', features: { hostMap: true }, errors: [] }; } }
        let t = 1e6; const eng = new Engine({ log: quiet, settings: { get: (k) => v[k], set: (k, x) => { v[k] = x; }, onChange() {} }, signals: null, dataDir: os.tmpdir(), now: () => t, Out, mapSocket: '/nonexistent/x' }), IF = 'de.bmw.infotainment.', feed = (i, f, x) => eng._signal(i, f, x);
        eng.started = t; feed(IF + 'checkcontrol.CheckControlMaster', 'basicList', []);
        const run = (ms) => { for (let i = 0; i < ms; i += 100) { t += 100; feed(IF + 'vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: 6000 }); feed(IF + 'vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 8000 }); feed(IF + 'drivingexcitement.FES', 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: 4 }); eng._tick(); } };
        run(1500); const o = outs[outs.length - 1], page = () => eng.status().vista.page, press = () => { eng.simulateBc(); run(100); return page(); };
        assert.deepStrictEqual([eng.design, o.o.theme.id, o.shown, page(), eng.status().petrol, o.petrol], ['vista', 'vista', true, 'trip', true, true], 'no phone map and no tires: the trip; nothing electric: petrol');
        assert.deepStrictEqual([press(), press(), press(), press(), press(), press()], ['media', 'tpms', 'trip', 'clean', 'media', 'tpms'], 'every page has its turn');
        const eff = (d, r) => feed(IF + 'drivingexcitement.Efficiencytainment2', 'statusPowerRelativHybrid', { list: [{ displayActualValuePowerRelativeDrivingElectric: d, displayActualValuePowerRelativeRecuperation: r }] });
        eff(0, 0); run(100); assert.strictEqual(eng.petrol(), true, 'a plain zero proves nothing'); eff(30, 0); run(100); assert.deepStrictEqual([eng.petrol(), v._electric, o.petrol, o.view.texts.power.text], [false, true, false, '30%']);
        v.powertrain = 'petrol'; run(100); assert.strictEqual(o.view.texts.power.text, ''); assert.strictEqual(o.view.uniforms.arc.u_zero[0], 0); v.powertrain = 'auto';
        eng.map.playing = true; assert.deepStrictEqual([press(), press(), press()], ['trip', 'clean', 'clean'], 'the map is on its way'); run(800); assert.strictEqual(page(), 'map'); assert.strictEqual(o.slot, G.MAPS.native.small); assert.strictEqual(o.view.uniforms.bg.u_scene[0], 0);
        v.vistaMap = 'fill'; run(100); assert.strictEqual(o.slot, G.MAPS.fill.small); assert.strictEqual(page(), 'map');
        v.vistaRight = 'trip'; run(100); assert.strictEqual(o.right, 'trip'); feed(IF + 'vehicle.CDS', 'statusEngineTemperature', { temperatureEngineDrive: 140, temperatureEngineOilDrive: 183 }); run(100); assert.strictEqual(o.right, 'temps', 'its words are drawn with the very view that needs them');
        // the clock, which it does not show, makes no new view; one rpm more neither
        const one = o.view; feed(IF + 'KombiIF', 'statusShowTimeDate', { x: 1 }); run(100); assert.strictEqual(o.view, one);
        eng.map.stop();
    },
    'a car that was seen to be a hybrid starts as one'() {
        const eng = new Engine({ log: quiet, settings: { get: (k) => (k === '_electric' ? true : k === 'powertrain' ? 'auto' : undefined), set() {}, onChange() {} }, signals: null, dataDir: os.tmpdir(), now: () => 1, mapSocket: '/nonexistent/x' });
        assert.strictEqual(eng.petrol(), false); eng.map.stop();
    },
};
