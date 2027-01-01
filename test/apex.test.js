'use strict';
/* The Apex design: what its rows, pages and warnings say, that nothing is made up, that it fits the panel, the renderer and BMW's own
 * drawing, and how the engine shows it. Node 8 compatible. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const EventEmitter = require('events');
const A = '../apps/luma/';
const C = require(A + 'mt_config');
const D = require(A + 'mt_decode');
const F = require(A + 'mt_fonts');
const G = require(A + 'mt_apex_geom');
const Ap = require(A + 'mt_apex');
const S = require(A + 'mt_apex_state');
const Gs = require(A + 'mt_shared');
const M = require(A + 'mt_modes');
const Sg = require(A + 'mt_signals');
const { ClusterOut } = require(A + 'mt_cluster');
const { Engine } = require(A + 'mt_engine');
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps', 'luma', 'app.json'), 'utf8'));

const quiet = { info() {}, warn() {}, error() {}, debug() {} }, near = (a, b, e) => Math.abs(a - b) <= (e || 0.01);
const T0 = { speed: 109.4, stage: 'D', gear: 5, program: null, coolant: 92, oil: 100, fuelL: 33.12, rangeKm: 426.5, boost: 1.1, soc: 72, evRangeKm: 30.6, evPower: 22, outside: 7.2, odoKm: 67357,
    consumption: 5.74, avgSpeed: 66, tripKm: 78.4, tripMin: 54, gLat: 0.42, gLon: 0.28, tyreP: { FL: 2.5, FR: 2.5, RL: 2.62, RR: 2.62 }, tyreT: { FL: 20, FR: 20, RL: 19, RR: 19 }, tyreTarget: { FL: 2.5, FR: 2.5, RL: 2.6, RR: 2.6 } };
const signals = (over, o) => S.signalsOf(Object.assign({}, T0, over), Object.assign({ rpm: 2100, tankLitres: 46 }, o));
const build = (over, o, page, rows, set) => Ap.build({ signals: signals(over, o), page: page || 'tpms', rows: rows || S.DEFAULT_ROWS, demo: false, night: false, get: (k) => (set || {})[k] });
const says = (id, over, o) => S.row(id, signals(over, o)).parts.map((p) => p[0]).join(' ');
const words = (v) => Object.keys(v.texts).map((k) => v.texts[k].text).filter(Boolean);
const settings = () => { const o = {}; app.settings.forEach((x) => { o[x.key] = x; }); return o; };

module.exports = {
    'settings: they offer exactly the pages, rows and colours there are; anything unknown is the default'() {
        const o = settings(), ids = (k) => o[k].options.map((x) => x[0]);
        assert.deepStrictEqual(ids('apexCenter'), S.CENTERS); assert.deepStrictEqual(ids('apexColor'), Object.keys(S.COLORS));
        S.ROW_KEYS.forEach((k, i) => { assert.deepStrictEqual(ids(k), S.ROW_IDS); assert.strictEqual(o[k].default, S.DEFAULT_ROWS[i]); });
        assert.deepStrictEqual(S.rowsOf((k) => o[k] && o[k].default), S.DEFAULT_ROWS); assert.deepStrictEqual(S.rowsOf(() => 'constructor'), S.DEFAULT_ROWS); assert.strictEqual(S.colorOf(() => 'toString'), S.COLORS.amber);
        assert.strictEqual(o.apexSport.default, false, 'the Sport rows never come unasked');
        assert.deepStrictEqual([M.themeFor('sport', (k) => (k === 'modeSport' ? 'apex' : undefined)).theme, M.THEME_LABEL.apex], ['apex', 'Apex']);
    },
    'rows: the values as the design writes them'() {
        const want = { oil: '212 °F', batt: '72 %', evrange: '19 mi', epower: '+22 %', trip: '48.7 mi', odo: '41,854 mi', tires: '36 36 38 38 psi', coolant: '198 °F', boost: '16.0 psi', mpg: '41.0 mpg', outside: '45 °F', gforce: '0.50 G', turn: 'No route', none: '' };
        S.ROW_IDS.forEach((id) => assert.strictEqual(says(id), want[id], id));
        assert.deepStrictEqual([says('epower', { evPower: -38 }), says('epower', { evPower: 0 }), says('epower', { evPower: 100 })], ['–38 %', '0 %', '+100 %']);
        assert.strictEqual(says('turn', {}, { turn: { icon: 'turnR', dist: '0.4 mi', road: 'Harbor Ave' } }), '0.4 mi · Harbor Ave'); assert.strictEqual(says('odo', { odoKm: 250000 * 1.609344 }), '250,000 mi');
    },
    'nothing made up: a car that sends nothing gives dashes on every page, no light and no bar'() {
        S.CENTERS.forEach((page) => [S.DEFAULT_ROWS, S.ROW_IDS.slice(7)].forEach((rows) => {
            const v = Ap.build({ signals: S.signalsOf({}, { rpm: null }), page, rows, get: () => undefined });
            words(v).forEach((w) => assert.ok(!/\d/.test(w), page + ': ' + w));
            assert.strictEqual(v.uniforms.tach.u_len[1], 0); assert.strictEqual(v.uniforms.leds.u_lit[0], 0); assert.strictEqual(v.uniforms.left.u_fuel[0], -1); assert.strictEqual(v.uniforms.rows.u_g[3], 0); assert.strictEqual(v.uniforms.mid.u_song[0], -1);
            assert.deepStrictEqual(v.uniforms.mid.u_warn, [3, 3, 3, 3]); assert.strictEqual(v.flowing, false);
            Object.keys(v.uniforms).forEach((l) => Object.keys(v.uniforms[l]).forEach((u) => v.uniforms[l][u].forEach((x) => assert.ok(typeof x === 'number' && isFinite(x), l + '.' + u))));
        }));
    },
    'warnings: oil 266 and 284 degF, coolant as Horizon has it, a tire under 30 psi or its own target; only that tire'() {
        const lv = (id, over) => S.row(id, signals(over)).level;
        assert.deepStrictEqual([129.9, 130, 139.9, 140].map((c) => lv('oil', { oil: c })), [0, 1, 1, 2]); assert.deepStrictEqual([111.9, 112, 118].map((c) => lv('coolant', { coolant: c })), [0, 1, 2]);
        const P = (fr, rr) => ({ tyreP: { FL: 2.5, FR: fr, RL: 2.62, RR: rr } }), tone = (over) => S.row('tires', signals(over)).parts.slice(0, 4).map((p) => p[1]);
        assert.deepStrictEqual(tone(P(2.15, 2.62)), [S.OK, S.AMBER, S.OK, S.OK]); assert.deepStrictEqual(tone(P(2.5, 2.0)), [S.OK, S.OK, S.OK, S.RED]); assert.strictEqual(lv('tires', P(2.5, 2.62)), 0);
        assert.deepStrictEqual(build(P(2.0, 2.62)).uniforms.mid.u_warn, [0, 2, 0, 0]);
        assert.deepStrictEqual(build({ tyreT: { FL: 71.2, FR: 71, RL: 20, RR: 20 } }).uniforms.mid.u_warn, [1, 0, 0, 0], '160 degF is warm, summer on a freeway is not');
        const v = build({ oil: 141 }, {}, 'tpms', ['trip', 'oil', 'odo', 'odo', 'odo', 'odo', 'coolant']); assert.deepStrictEqual(v.uniforms.rows.u_wa, [0, 2, 0, 0]);
    },
    'revs: eleven lights from 4,500, the last at the 6,500 cut; red from 6,000; the blade stands square to the curve'() {
        const lit = (rpm) => build({}, { rpm }).uniforms.leds.u_lit[0], hot = (rpm) => build({}, { rpm }).uniforms.box.u_hot[0];
        assert.deepStrictEqual([0, 4499, 4500, 5300, 5900, 6499, 6500, 7900].map(lit), [0, 0, 1, 5, 8, 10, 11, 11]); assert.deepStrictEqual([5990, 6000].map(hot), [0, 1]);
        for (let r = 0; r <= 8000; r += 50) {
            const n = G.tachNormal(r / 8000); assert.ok(near(n.c * n.c + n.s * n.s, 1, 1e-6)); assert.ok(near(n.ey, G.upper(n.ex) + G.TACH.bar, 0.6), r + ': its lower end is on the lower edge'); assert.ok(n.len > 40 && n.len <= G.TACH.bar + 0.01);
        }
        assert.deepStrictEqual([build({}, { rpm: 6500 }).texts.rpm.text, build({}, { rpm: 0 }).texts.rpm.text], ['6,500', '0']);
    },
    'the selector and the gear: M and S by the drive program; not known is a dash and no letter lit'() {
        const s = (o) => S.selector(signals(o)), g = (o) => S.gearText(signals(o));
        assert.deepStrictEqual([s({ stage: 'P' }).at, s({ stage: 'R' }).at, s({ stage: 'N' }).at, s({}).at, s({ program: 'M' }).at, s({ stage: null }).at], [0, 1, 2, 3, 4, -1]);
        assert.strictEqual(s({ program: 'S' }).letters[3], 'S'); assert.deepStrictEqual([g({}), g({ gear: null }), g({ stage: 'R' }), g({ stage: null })], ['5', 'D', 'R', '–']);
    },
    'power flow: which way it goes, and what it is called'() {
        const p = (rpm, speed, evPower) => { const x = S.power(signals({ speed, evPower }, { rpm })); return [x.text, x.engineFlow ? 1 : 0, x.drive ? 1 : x.charge ? -1 : 0]; };
        assert.deepStrictEqual(p(5200, 100, 60), ['HYBRID BOOST', 1, 1]); assert.deepStrictEqual(p(0, 50, 22), ['E-DRIVE', 0, 1]); assert.deepStrictEqual(p(0, 50, -40), ['REGENERATING', 0, -1]);
        assert.deepStrictEqual(p(1900, 50, -18), ['CHARGING', 1, -1]); assert.deepStrictEqual(p(800, 0, 0), ['ENGINE IDLE', 0, 0]); assert.deepStrictEqual(p(2000, 50, 1), ['ENGINE DRIVE', 1, 0]); assert.deepStrictEqual(p(0, 50, 0), ['COASTING', 0, 0]); assert.deepStrictEqual(p(0, 0, 0), ['READY', 0, 0]);
        assert.deepStrictEqual(build({ evPower: 40 }, { rpm: 0 }, 'power').uniforms.mid.u_flow.slice(0, 3), [0, 0, 1]); assert.strictEqual(build({}, {}, 'tpms').flowing, false);
    },
    'G-Force: right is right, up is accelerating, over 1.2 g the dot stays on the rim; it can be swapped'() {
        const d = (lat, lon, set) => build({ gLat: lat, gLon: lon }, {}, 'tpms', ['gforce', 'oil', 'oil', 'oil', 'oil', 'oil', 'oil'], set).uniforms.rows.u_g;
        assert.deepStrictEqual(d(0.6, 0.6).slice(1), [0.5, -0.5, 1]); assert.deepStrictEqual(d(0.6, 0, { apexFlipG: true }).slice(1), [-0.5, 0, 1]); const far = d(1.5, 1.5); assert.ok(near(Math.hypot(far[1], far[2]), 1)); assert.strictEqual(says('gforce', { gLat: 1.5, gLon: 1.5 }), '2.12 G');
        const raw = (g) => ({ lateralAccelerationCentreOfGravity: Math.round((g * 9.80665 + 65) / 0.002) }); assert.ok(near(D.accel(raw(0.5), 'lateral'), 0.5)); assert.ok(near(D.accel(raw(-1), 'lateral'), -1));
        assert.deepStrictEqual([D.accel({ lateralAccelerationCentreOfGravity: 65535 }, 'lateral'), D.accel({}, 'lateral'), D.accel(raw(3.4), 'lateral')], [null, null, null]);
    },
    'Sport rows: what the car has never sent gives its place to another row'() {
        const all = { gLat: true, gLon: true, evRangeKm: true, evPower: true, soc: true };
        assert.deepStrictEqual(S.sportRows(all), ['gforce', 'evrange', 'oil', 'outside', 'epower', 'batt', 'tires']); assert.deepStrictEqual(S.sportRows({}), ['boost', 'mpg', 'oil', 'outside', 'coolant', 'trip', 'tires']);
        S.SPORT_ROWS.forEach((l) => l.forEach((id) => assert.ok(S.ROW_IDS.indexOf(id) >= 0, id)));
    },
    'view: every uniform is in its shader and the other way round; every text fits; within the renderer\'s limits'() {
        const src = Ap.shaders(), long = { title: 'W'.repeat(60), artist: 'M'.repeat(60), progress: 1 }, own = ['u_rect', 'u_alive', 'u_bright', 'u_spin'];
        const turn = { icon: 'arriveR', dist: '0.4 mi', road: 'W'.repeat(60), left: '14 min · 6.2 mi', at: '11:16' };
        const some = [S.DEFAULT_ROWS, S.ROW_IDS.slice(0, 7), S.ROW_IDS.slice(7), Array(7).fill('tires'), Array(7).fill('turn'), Array(7).fill('gforce')];
        S.CENTERS.forEach((page) => some.forEach((rows) => Object.keys(Gs.MODES).concat(null).forEach((modeName) => [turn, Object.assign({}, turn, { icon: 'uturnL' })].forEach((n) => {
            const v = build({ speed: 270, fuelL: 46, rangeKm: 2600, soc: 100, evPower: -100, boost: 2.5, odoKm: 1600000, oil: 160, consumption: 0.5, tripKm: 5000, modeName }, { rpm: 7990, media: long, turn: n, mapActive: true }, page, rows);
            Ap.EFFECTS.forEach((e) => { const names = (src[e.shader].match(/^uniform (?!sampler)\w+ (\w+)/gm) || []).map((u) => u.split(' ')[2]).filter((u) => own.indexOf(u) < 0); Object.keys(v.uniforms[e.name]).forEach((u) => assert.ok(own.indexOf(u) >= 0 || names.indexOf(u) >= 0, e.name + ': ' + u)); names.forEach((u) => assert.ok(v.uniforms[e.name][u], e.name + ' never gets ' + u)); });
            Ap.TEXTS.forEach((l) => {
                const x = v.texts[l.name], s = x.text, f = Ap.FACES[l.face]; if (!s) return;
                const w = F.width(f, s, f.capHeight * x.size / f.line, 0);
                assert.ok(F.covers(f, s), l.name + ': ' + s); assert.ok(Array.from(s).length <= l.max, l.name + ' length: ' + s); assert.ok(w <= l.w && x.size <= l.rect.h + 1, l.name + ' width ' + Math.round(w) + ': ' + s);
                assert.ok(x.x >= 150 && x.x + w <= G.ROWS.x1 + 3 && x.y >= 0, l.name + ' at ' + x.x + ': ' + s); assert.ok(x.y + x.size * f.ascent / f.line <= G.SAFE, l.name + ' too low');
            });
        }))));
        assert.ok(Ap.EFFECTS.length + Ap.TEXTS.length + 1 <= 64);
        Ap.EFFECTS.forEach((l) => assert.ok(l.rect.x >= 0 && l.rect.y >= 0 && l.rect.x + l.rect.w <= 1920 && l.rect.y + l.rect.h <= 720, l.name));
        Object.keys(src).forEach((k) => { assert.ok(Buffer.byteLength(src[k]) < 16384, k); assert.ok((src[k].match(/^uniform (?!sampler)/gm) || []).length <= 22, k); assert.ok(!/\bfor\b|\bwhile\b/.test(src[k]), k + ': no loops'); });
    },
    'layout: clear of AUTO H, the (P), the gear letter, the dash\'s edge and BMW\'s bottom row; the map keeps its shape'() {
        const H = C.CAR.holdWindow, P = C.CAR.parkWindow, hood = (x) => { const h = C.CAR.hood; for (let i = 1; i < h.length; i++) if (x <= h[i][0]) return h[i - 1][1] + (h[i][1] - h[i - 1][1]) * (x - h[i - 1][0]) / (h[i][0] - h[i - 1][0]); return 0; };
        assert.ok(G.BOX.x + G.BOX.w < H.x && G.ROWS.x1 < P.x); assert.ok(G.BOX.y > hood(G.BOX.x + G.BOX.w), 'the rpm box under the dash\'s edge'); assert.ok(G.LEDS.y - G.LEDS.r > hood(G.LEDS.x + 10 * G.LEDS.step));
        [H, P].forEach((w) => Ap.EFFECTS.slice(1).forEach((e) => { const r = e.rect; assert.ok(r.x + r.w <= w.x || r.y + r.h <= w.y || r.x >= w.x + w.w || r.y >= w.y + w.h, e.name + ' over BMW\'s sign'); }));
        const s = G.MAP.src; assert.ok(Math.abs(s.w / s.h - G.MAP.w / G.MAP.h) < 0.01 && s.x + s.w <= 1088 && s.h <= 480); assert.deepStrictEqual(build({}).uniforms.bg.u_gearWin, [1190, 655, 270, 65]);
    },
    'speed page: the average use takes the speed\'s old place, the gear stays in its corner; the gear page has it once'() {
        const a = build({}, {}, 'speed').texts, b = build({}, {}, 'map').texts, c = build({}, {}, 'gear').texts;
        assert.deepStrictEqual([a.speed.text, a.unit.text, a.big.text], ['41', 'AVG MPG', '68']); assert.deepStrictEqual([b.speed.text, b.unit.text, b.big.text], ['68', 'MPH', '']); assert.deepStrictEqual([c.gear.text, c.big.text], ['', '5']);
        assert.deepStrictEqual([a.gear.x, a.gear.y, a.gear.size], [b.gear.x, b.gear.y, b.gear.size]);
    },
    'choices: the colour changes the scale, never the red; no mode box; the cover\'s colours stay in the center'() {
        const one = (set, page, o) => build({ modeName: 'sport' }, Object.assign({ rpm: 6200 }, o), page, null, set);
        Object.keys(S.COLORS).forEach((id) => { const u = one({ apexColor: id }).uniforms; assert.deepStrictEqual(u.tach.u_glow, [1, 0.231, 0.212]); assert.strictEqual(u.box.u_hot[0], 1); });
        assert.notDeepStrictEqual(one({ apexColor: 'ice' }).uniforms.tach.u_s0, one({}).uniforms.tach.u_s0); assert.strictEqual(one({}).texts.mode0.text, 'SPORT'); assert.strictEqual(one({ apexMode: false }).texts.mode0.text, ''); assert.strictEqual(one({ apexMode: false }).uniforms.mode.u_half[0], 0);
        const image = { width: 2, height: 2, data: Buffer.alloc(16, 200) }, song = { title: 'A', artist: 'B', progress: 0.5, cover: { id: 3, image, colors: { a: { h: 10, s: 1 }, b: { h: 60, s: 1 } } } }, on = one({}, 'media', { media: song }), off = one({ apexCover: false }, 'media', { media: song });
        assert.ok(on.uniforms.mid.u_ca[3] > 0 && off.uniforms.mid.u_ca[3] === 0 && off.uniforms.mid.u_song[1] === 1); ['tach', 'rows', 'left', 'mode', 'box'].forEach((l) => assert.deepStrictEqual(on.uniforms[l], off.uniforms[l])); assert.strictEqual(on.pictures.cover.make().length, G.COVER.size * G.COVER.size * 4);
    },
    'names and numbers: words are cut with an ellipsis, a number never is'() {
        const v = build({}, { media: { title: 'An Extraordinarily Long Title That Goes On And On And On (Remastered)', artist: 'x' }, turn: { icon: 'turnL', dist: '1.2 mi', road: 'A Very Long Boulevard Name That Runs On' } }, 'media', ['turn', 'odo', 'oil', 'oil', 'oil', 'oil', 'oil']).texts;
        assert.ok(/…$/.test(v.b0.text) && /…$/.test(v.row0.text) && /^1\.2 mi/.test(v.row0.text)); assert.strictEqual(v.row1.text, '41,854 mi');
    },
    'sheets: another row draws the labels again and nothing else; it fits the renderer\'s memory'() {
        class Client extends EventEmitter { constructor() { super(); this.n = 0; this.px = 0; ['asset', 'effect', 'text', 'font', 'value'].forEach((k) => { this[k] = () => ++this.n; }); ['uniform', 'bind', 'link', 'set', 'setText', 'textStyle', 'connect', 'close'].forEach((k) => { this[k] = () => {}; }); Client.last = this; } pixels() { this.px++; } }
        const out = new ClusterOut({ log: quiet, now: () => 0, Client, theme: Ap }), get = (o) => (k) => (o || {})[k]; out.start(); const c = Client.last;
        assert.strictEqual(c.px, 2, 'the fonts'); out.sheets(get()); out.sheets(get()); assert.strictEqual(c.px, 2 + 1 + 3, 'an empty cover, three sheets'); out.sheets(get({ apexR1: 'mpg' })); assert.strictEqual(c.px, 7, 'only the labels');
        const n = G.COVER.size * G.COVER.size * 4 + Ap.EFFECTS.filter((e) => e.sheet).reduce((a, e) => a + e.rect.w * e.rect.h, 0) + Object.keys(Ap.FACES).reduce((a, k) => a + Ap.FACES[k].w * Ap.FACES[k].h, 0); assert.ok(n * 2 < 13 * 1048576);
    },
    'signals: the acceleration is asked for only when a row shows it, once, and after the others'() {
        const asked = [], source = { watch: (i) => { asked.push(i); return Promise.resolve({ available: true }); } }, CDS2 = Sg.LATER.g[0];
        const a = new Sg.Signals({ source, log: quiet, onSignal() {} }); a.want('g'); a.want('g');
        return a.start().then(() => { assert.deepStrictEqual(asked, Sg.SUBSCRIPTIONS.map((s) => s[0]).concat(CDS2)); a.want('g'); assert.strictEqual(asked.length, Sg.SUBSCRIPTIONS.length + 1);
            asked.length = 0; const b = new Sg.Signals({ source, log: quiet, onSignal() {} }); return b.start().then(() => { assert.strictEqual(asked.indexOf(CDS2), -1); b.want('g'); assert.strictEqual(asked[asked.length - 1], CDS2); }); });
    },
    'engine: shows where it is chosen, the button steps its pages, Sport rows come and go with the mode, Check Control takes it away'() {
        const v = {}; app.settings.forEach((s) => { v[s.key] = s.default; }); v.modeSport = v.modeComfort = 'apex'; v.apexCenter = 'gear';
        const outs = [];
        class Out extends EventEmitter { constructor(o) { super(); this.o = o; this.slot = null; this.mapLive = false; outs.push(this); } start() {} stop() { this.stopped = true; } sheets(get) { this.rows = get.rows; } setPreload() {} testPattern() {} watchdog() {}
            state() { return { link: 'ready', target: 'shown', features: { hostMap: true } }; } apply(w) { this.view = w; return 0; } setShown(on) { this.shown = on; } hostMap(s) { this.slot = s; this.mapLive = !!s; } }
        let t = 1e9; const IF = 'de.bmw.infotainment.';
        const eng = new Engine({ log: quiet, settings: { get: (k) => v[k], set() {}, onChange() {} }, signals: null, dataDir: os.tmpdir(), Out, now: () => t, mapSocket: '/nonexistent/x' }), feed = (i, f, x) => eng._signal(i, f, x);
        eng.started = t; feed(IF + 'checkcontrol.CheckControlMaster', 'basicList', []);
        const run = (ms, mode, g) => { for (let i = 0; i < ms; i += 100) { t += 100;
            if (g) { feed(IF + 'vehicle.CDS2', 'statusLateralAccelerationMassCenter', { lateralAccelerationCentreOfGravity: 34500 + i % 3 }); feed(IF + 'vehicle.CDS2', 'statusLongitudinalAccelerationMassCenter', { longitudinalAccelerationCentreOfGravity: 32500 }); }
            feed(IF + 'vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: 6000 }); feed(IF + 'vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 8000 }); feed(IF + 'drivingexcitement.FES', 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: mode }); eng._tick(); } };
        run(1500, 1); const o = outs[outs.length - 1], page = () => eng.status().apex.page;
        assert.deepStrictEqual([eng.design, o.o.theme.id, o.shown, page(), o.view.texts.speed.text], ['apex', 'apex', true, 'gear', '58']); assert.deepStrictEqual(o.rows, ['oil', 'mpg', 'outside', 'turn', 'trip', 'odo', 'tires'], 'nothing electric heard: the petrol rows');
        // no hybrid, no phone map: neither page comes; then both
        const press = () => { eng.simulateBc(); run(100, 1); return page(); };
        assert.deepStrictEqual([press(), press(), press(), press()], ['speed', 'tpms', 'media', 'gear']);
        feed(IF + 'drivingexcitement.Efficiencytainment2', 'statusPowerRelativHybrid', { list: [{ displayActualValuePowerRelativeDrivingElectric: 30, displayActualValuePowerRelativeRecuperation: 0 }] });
        eng.map.playing = true; assert.deepStrictEqual([press(), press(), press()], ['speed', 'tpms', 'power']); assert.deepStrictEqual(o.rows, S.DEFAULT_ROWS);
        const one = o.view; run(100, 1); assert.notStrictEqual(o.view, one); assert.notStrictEqual(o.view.uniforms.mid.u_flow[3], one.uniforms.mid.u_flow[3], 'the dashes move'); assert.strictEqual(o.view.texts, one.texts, 'and nothing else is made again');
        assert.deepStrictEqual([press(), press()], ['media', 'media'], 'the song stays until the map is there'); assert.strictEqual(o.slot, G.MAP); run(800, 1); assert.strictEqual(page(), 'map'); assert.strictEqual(o.view.uniforms.bg.u_map[0], 1);
        assert.strictEqual(press(), 'gear'); assert.strictEqual(o.slot, G.MAP, 'covered, but still there: coming back takes no time'); assert.strictEqual(o.view.uniforms.bg.u_map[0], 0);
        // the page chosen in the settings counts at once; the centre screen's button works with the BC button off
        v.apexCenter = 'media'; eng._setting('apexCenter'); run(100, 1); assert.strictEqual(page(), 'media'); v.bcMode = 'off'; press(); assert.strictEqual(page(), 'media'); assert.strictEqual(eng.nextPage(), ''); run(800, 1); assert.strictEqual(page(), 'map');
        eng.nextPage(); eng.nextPage(); eng.nextPage(); eng.nextPage(); eng.nextPage(); assert.strictEqual(page(), 'media'); eng.nextPage(); run(100, 1); eng.nextPage(); run(100, 1); assert.strictEqual(page(), 'gear', 'pressed twice: past the map that was not there yet');
        eng.map.playing = false; eng.nextPage();
        // the Sport layout: only if switched on, only in a sporty mode; the G row needs a car that sends it, and falls silent with it
        run(300, 1, true); assert.deepStrictEqual(o.rows, S.DEFAULT_ROWS); assert.strictEqual(eng._snap(t).gLat, null, 'nobody shows it');
        v.apexSport = true; run(300, 1, true); assert.deepStrictEqual(o.rows.slice(0, 3), ['gforce', 'mpg', 'oil']); assert.ok(/ G$/.test(o.view.texts.row0.text)); assert.strictEqual(eng.apexGet('apexR1'), 'oil', 'the driver\'s own rows are not touched');
        run(3300, 1); assert.strictEqual(o.view.texts.row0.text, '–', 'an old G value does not stay'); run(200, 4); assert.deepStrictEqual(o.rows, S.DEFAULT_ROWS);
        // hot oil while no row shows it: it takes the first one, and gives it back only when it is well under the limit
        const oil = (c) => { feed(IF + 'vehicle.CDS', 'statusEngineTemperature', { temperatureEngineDrive: 140, temperatureEngineOilDrive: c + 48 }); run(100, 4); return o.rows[0]; };
        v.apexR1 = 'mpg'; assert.deepStrictEqual([oil(129), oil(130), oil(128), oil(126)], ['mpg', 'oil', 'oil', 'mpg']); v.apexR3 = 'oil'; assert.strictEqual(oil(135), 'mpg', 'a row shows it already');
        feed(IF + 'checkcontrol.CheckControlMaster', 'basicList', [{ ccId: 5, ccID: 5, id: 5 }]); run(100, 4); assert.strictEqual(o.shown, false); assert.strictEqual(eng.decision.reason, 'cc');
        eng.map.stop();
    },
    'response: a new rpm is drawn at once, not with the next frame; not twice in a moment, and never while hidden'() {
        const eng = new Engine({ log: quiet, settings: { get: () => undefined, set() {}, onChange() {} }, signals: null, dataDir: os.tmpdir(), now: () => t, mapSocket: '/nonexistent/x' }); let t = 1000, n = 0;
        eng._schedule = (ms) => { assert.strictEqual(ms, 0); n++; }; const rpm = () => eng._signal('de.bmw.infotainment.vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 8000 });
        eng.timer = 1; eng.lastTick = 980; rpm(); assert.strictEqual(n, 0, 'hidden'); eng.decision = { show: true }; rpm(); assert.strictEqual(n, 1); eng.lastTick = 990; rpm(); assert.strictEqual(n, 1); eng.design = 'meridian'; eng.lastTick = 0; rpm(); assert.strictEqual(n, 1);
        eng.timer = null; eng.map.stop();
    },
};
