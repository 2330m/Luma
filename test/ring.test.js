'use strict';
/*
 * The Ring theme: what it shows and when (badge, glows, slide-out panel, hybrid values), and that it fits the panel,
 * the renderer's limits and BMW's own drawing. Node 8 compatible.
 */
const assert = require('assert');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const EventEmitter = require('events');
const A = '../apps/luma/';
const C = require(A + 'mt_config');
const D = require(A + 'mt_decode');
const F = require(A + 'mt_fonts');
const G = require(A + 'mt_ring_geom');
const St = require(A + 'mt_ring_state');
const Ring = require(A + 'mt_ring');
const Lk = require(A + 'mt_ring_looks');
const Sh = require(A + 'mt_ring_sheets');
const { ClusterOut } = require(A + 'mt_cluster');
const { MapFeed } = require(A + 'mt_map');
const { Engine } = require(A + 'mt_engine');
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps', 'luma', 'app.json'), 'utf8'));

const quiet = { info() {}, warn() {}, error() {}, debug() {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = (o) => (k) => (o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
const T0 = { speed: 100, rpm: 3000, coolant: 90, oil: 100, stage: 'D', gear: 5, fuelL: 30, rangeKm: 480, outside: 4.5, consumption: 5.9, avgSpeed: 47,
    tripKm: 23, tripMin: 31, clock: { h: 7, m: 42 }, soc: 72, evRangeKm: 30.6, evPower: 40,
    tyreP: { FL: 2.6, FR: 1.9, RL: 2.5, RR: 2.5 }, tyreT: { FL: 27, FR: 26, RL: 26, RR: 26 }, tyreTarget: { FL: 2.5, FR: 2.5, RL: 2.7, RR: 2.7 } };
const CLOSED = { page: 'off', slide: 0, trip: 1, map: 0 }, OPEN = { page: 'trip', slide: 1, trip: 1, map: 0 }, MAP = { page: 'map', slide: 1, trip: 0, map: 1 };
const DARK = { green: 0, red: 0, halo: 0, haloGreen: 0, wedge: 0 };
function build(over, more, settings) {
    const t = Object.assign({}, T0, over);
    return Ring.build(Object.assign({ t, rpm: t.rpm, glow: DARK, panel: CLOSED, badge: St.badge(t), lap: '0:00:00.00', lapRunning: false, demo: false, night: false, get: get(settings) }, more));
}
const corner = (r, cx) => Math.sqrt(Math.pow(Math.max(r.x - cx, 0, cx - r.x - r.w), 2) + Math.pow(Math.max(r.y - G.CY, 0, G.CY - r.y - r.h), 2));
/** Where in a list a value has risen and falls again, its peaks: its flashes. */
function flashes(list) {
    const n = [];
    let up = false, lo = list[0], hi = list[0];
    list.forEach((v, i) => {
        if (!up) { lo = Math.min(lo, v); if (v > lo + 0.1) { up = true; hi = v; } } else { hi = Math.max(hi, v); if (v < hi - 0.1) { n.push(i); up = false; lo = v; } }
    });
    return n;
}
/** The most flashes of the red ring, its halo or the green in any second of rpm(ms). */
function worst(rpm, ms) {
    const g = new St.Glow(), out = [];
    for (let t = 0; t < ms; t += 20) out.push(g.update(rpm(t), 1e6 + t, true));
    let most = 0;
    ['red', 'halo', 'green', 'haloGreen', 'wedge'].forEach((k) => {
        const at = flashes(out.map((x) => x[k]));
        at.forEach((i) => { most = Math.max(most, at.filter((j) => j >= i && j < i + 50).length); });
    });
    return most;
}

/* ---- an engine with a stand-in output whose cluster-render can host the map ---- */
class FakeOut extends EventEmitter {
    constructor(o) { super(); this.shown = false; this.mapLive = false; this.slot = null; this.can = FakeOut.can; FakeOut.all.push(this); }
    start() {}
    stop() { this.stopped = true; }
    state() { return { link: 'ready', target: this.shown ? 'shown' : 'idle', layerError: '', quarantine: '', features: { hostMap: this.can } }; }
    sheets() {}
    setPreload() {}
    apply(v) { this.view = v; return 0; }
    testPattern() {}
    setShown(on) { this.shown = !!on; }
    watchdog() {}
    hostMap(s) { this.slot = s; this.mapLive = !!s && this.can; }
}
FakeOut.all = []; FakeOut.can = true;
const IF = { V2: 'de.bmw.infotainment.vehicle.Vehicle2', CDS: 'de.bmw.infotainment.vehicle.CDS', FES: 'de.bmw.infotainment.drivingexcitement.FES',
    VI: 'de.bmw.infrastructure.VehicleInformation', CCM: 'de.bmw.infotainment.checkcontrol.CheckControlMaster', KIF: 'de.bmw.infotainment.KombiIF', EFF2: 'de.bmw.infotainment.drivingexcitement.Efficiencytainment2' };
function rig(over) {
    const v = {}, fns = [];
    app.settings.forEach((s) => { v[s.key] = s.default; });
    Object.assign(v, { modeSport: 'mtrack' }, over);
    let t = 1e9;
    FakeOut.all = [];
    const st = { get: (k) => v[k], set: (k, x) => { v[k] = x; fns.forEach((f) => f(k, x)); }, onChange: (f) => fns.push(f) };
    const eng = new Engine({ log: quiet, settings: st, signals: null, dataDir: os.tmpdir(), Out: FakeOut, now: () => t, mapSocket: path.join(os.tmpdir(), 'mt-none-' + process.pid) });
    eng.started = t;
    st.onChange((k) => eng._setting(k));
    const r = {
        eng, st, rpm: 1800, kmh: 52, stage: 'D', oil: null,
        feed: (i, f, x) => eng._signal(i, f, x),
        run(ms) {
            for (let i = 0; i < ms; i += 100) {
                r.feed(IF.V2, 'statusCarSpeed2', { speedVehicleCentreOfGravity: Math.round(r.kmh / 0.015625) });
                r.feed(IF.CDS, 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: r.rpm === null ? 65535 : r.rpm * 4 });
                r.feed(IF.VI, 'statusGearboxDrive', { statusActualStageDrive: r.stage, statusActualGearDrive: r.stage === 'D' ? 'G3' : 'N_OR_P' });
                t += 100; eng._tick();
            }
            return eng.out && eng.out.view;
        },
    };
    r.feed(IF.FES, 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: 1 });
    r.feed(IF.CCM, 'basicList', []);
    r.run(C.TIMING.showHoldMs + 300);
    return r;
}
const done = (r) => r.eng.map.stop();

module.exports = {
    /* ---------------- the badge ---------------- */
    'badge: EV only at a valid 0 rpm, out of Park, on a car that reports a battery'() {
        const kind = (o) => St.badge(Object.assign({ rpm: 0, stage: 'D', soc: 60, oil: 80 }, o)).kind;
        ['D', 'R', 'N'].forEach((stage) => assert.strictEqual(kind({ stage }), 'ev', stage));
        assert.strictEqual(kind({ stage: 'P' }), '', 'Park');
        assert.strictEqual(kind({ stage: null }), '', 'no gear known');
        assert.strictEqual(kind({ rpm: 700 }), '', 'the engine runs');
        assert.strictEqual(kind({ rpm: null }), '', 'no rpm from the car is not 0 rpm');
        assert.strictEqual(kind({ soc: null }), '', 'auto start-stop on a car without a battery');
        assert.strictEqual(kind({ soc: 0 }), 'ev', 'an empty battery is still a hybrid\'s');
    },
    'badge: oil temperature amber from 130 degC, red from 140, and before EV'() {
        const at = (oil, o) => St.badge(Object.assign({ rpm: 3000, stage: 'D', soc: 60, oil }, o));
        assert.strictEqual(at(129.9).kind, '');
        assert.deepStrictEqual(at(130), { kind: 'hot', text: 'OIL TEMP HIGH' });
        assert.strictEqual(at(139.9).kind, 'hot');
        assert.strictEqual(at(140).kind, 'crit');
        assert.strictEqual(at(null).kind, '', 'no oil temperature: no warning made up');
        assert.strictEqual(at(131, { rpm: 0 }).kind, 'hot', 'a warning comes before EV');
        assert.strictEqual(C.GAUGE.oil.hot, 130); assert.strictEqual(C.GAUGE.oil.crit, 140);
    },
    'oil: the arc, its icon and the plate follow the same limits'() {
        const state = (oil) => { const u = build({ oil }).uniforms; return [u.wingR.u_val[2], u.well.u_badge[3] > 0]; };
        assert.deepStrictEqual(state(129), [0, false]);
        assert.deepStrictEqual(state(130), [1, true]);
        assert.deepStrictEqual(state(140), [2, true]);
        const u = build({}).uniforms.wingR;
        assert.ok(Math.abs(u.u_red[0] - (266 - 100) / 220) < 0.001, 'the red zone starts at 130 degC (266 degF)');
    },

    /* ---------------- the glows ---------------- */
    'glow: green 5,600 to 5,999, the wedge alone 6,000 to 6,449, the whole ring at the 6,500 cut'() {
        const at = (rpm, green) => new St.Glow().update(rpm, 5000, green);
        const none = (g) => Object.keys(g).every((k) => g[k] === 0);
        assert.ok(none(at(5599)) && none(at(0)) && none(at(null)));
        assert.ok(at(5600).green >= 0.5 && at(5600).haloGreen >= 0.4, 'strong enough for daylight from the start');
        assert.ok(at(5999).green > 0.99 && at(5999).red === 0);
        assert.ok(none(at(5800, false)), 'setting off');
        [6000, 6300, 6449].forEach((r) => { const g = at(r); assert.ok(g.wedge > 0 && g.red === 0 && g.halo === 0 && g.green === 0, String(r)); });
        [6500, 7000].forEach((r) => { const g = at(r); assert.ok(g.red >= 0.65 && g.halo >= 0.48 && g.green === 0, String(r)); });
    },
    'glow: never more than 2 flashes a second, at the limiter or hovering at any edge'() {
        assert.ok(St.GLOW.pulse * 1000 / (2 * Math.PI) <= 2);
        assert.ok(worst(() => 6500, 6000) <= 2, 'held at the cut');
        [3, 5, 8, 12].forEach((hz) => {
            const wave = (mid, amp) => (t) => mid + amp * Math.sin(t / 1000 * hz * 2 * Math.PI);
            assert.ok(worst(wave(6400, 100), 6000) <= 2, 'limiter bounce, ' + hz + ' Hz: ' + worst(wave(6400, 100), 6000));
            assert.ok(worst(wave(6000, 40), 6000) <= 2, 'hovering at 6,000, ' + hz + ' Hz');
            assert.ok(worst(wave(5600, 40), 6000) <= 2, 'hovering at 5,600, ' + hz + ' Hz');
        });
    },

    /* ---------------- the slide-out panel ---------------- */
    'slide: without a map the button opens Tires / This Trip, then closes'() {
        const s = new St.Slide();
        assert.strictEqual(s.update(0, false, false).page, 'off');
        assert.strictEqual(s.press(false), 'trip');
        assert.strictEqual(s.update(1000, false, false).page, 'trip');
        assert.strictEqual(s.wantsMap(false), false);
        assert.strictEqual(s.press(false), 'off');
    },
    'slide: with a map the button steps map, Tires / This Trip, closed'() {
        const s = new St.Slide();
        assert.strictEqual(s.press(true), 'map'); assert.strictEqual(s.press(true), 'trip'); assert.strictEqual(s.press(true), 'off');
    },
    'slide: Tires / This Trip until the map is really drawn, and again whenever it goes'() {
        const s = new St.Slide();
        s.press(true);
        const p = (now, playing, live) => { const u = s.update(now, playing, live); return [u.page, u.map]; };
        assert.deepStrictEqual(p(0, true, false), ['trip', 0], 'asked for, not live');
        assert.deepStrictEqual(p(1000, true, true), ['trip', 0], 'live just now');
        assert.deepStrictEqual(p(1000 + St.MAP_SETTLE_MS, true, true), ['map', 1]);
        assert.deepStrictEqual(p(2000, true, false), ['trip', 0], 'cluster-render took it away');
        p(2100, true, true); assert.deepStrictEqual(p(3000, true, true), ['map', 1], 'back');
        assert.deepStrictEqual(p(3100, false, true), ['trip', 0], 'the phone\'s map ended');
        assert.strictEqual(s.press(false), 'off', 'the next press closes it');
    },
    'slide: the view opens the map\'s window only on the map page, never under Tires / This Trip'() {
        assert.deepStrictEqual(build({}, { panel: OPEN }).uniforms.bg.u_map, [0, 0]);
        assert.deepStrictEqual(build({}, { panel: MAP }).uniforms.bg.u_map, [1, 1]);
        const trip = build({}, { panel: OPEN }), map = build({}, { panel: MAP }), closed = build({});
        assert.strictEqual(trip.texts.tiresTitle.text, 'TIRES'); assert.strictEqual(trip.texts.sDist.text, '14.3');
        assert.strictEqual(map.texts.tiresTitle.text, ''); assert.strictEqual(closed.texts.tiresTitle.text, '');
        assert.strictEqual(closed.texts.clockLeft.text, ''); assert.strictEqual(trip.texts.clockLeft.text, '07:42'); assert.strictEqual(trip.texts.clock.text, '');
        assert.strictEqual(trip.uniforms.wingR.u_fade[0], 0); assert.strictEqual(trip.move.ring - closed.move.ring, G.SLIDE);
    },
    'map feed: follows the socket\'s map lines, skips junk, false when it closes'() {
        const file = path.join(os.tmpdir(), 'mt-ringmap-' + process.pid + '.sock'), seen = [];
        let sock = null;
        const srv = net.createServer((s) => { sock = s; s.on('error', () => {}); s.write('{"ev":"hello"}\nnot json\n{"ev":"map","sho'); setTimeout(() => s.write('wn":1}\n'), 20); });
        return new Promise((r) => srv.listen(file, r)).then(() => {
            const m = new MapFeed({ path: file, onChange: (v) => seen.push(v), retryMs: 20 });
            m.start();
            // waits for what is to come, not for a time a busy computer may miss; 3 s at most
            const until = (ok, n) => (ok() || n <= 0 ? Promise.resolve() : sleep(10).then(() => until(ok, n - 1)));
            return until(() => seen.length >= 1, 300).then(() => { assert.deepStrictEqual(seen, [true]); sock.write('{"ev":"map","shown":0}\n{"ev":"map","shown":1}\n'); return until(() => seen.length >= 3, 300); })
                .then(() => { assert.deepStrictEqual(seen, [true, false, true]); sock.destroy(); return until(() => m.playing === false, 300); })
                .then(() => { assert.strictEqual(m.playing, false); return until(() => m.playing === true, 300); })
                .then(() => { assert.strictEqual(m.playing, true, 'connects again'); m.stop(); assert.strictEqual(m.playing, false); srv.close(); });
        });
    },

    'phone map: a picture that stands still while the car moves, or whose layer is gone, closes the window; it opens with the next pictures'() {
        const { MapWatch } = require(A + 'mt_map'), said = [], w = new MapWatch({ log: { info: (s) => said.push(s) } }); let t = 1000;
        const line = (state, sent) => 'cluster-render 0.11.6\nlayer 3 effect of oap_luma on panel, content z 0: shown\nlayer 7 video of waze-on-cluster on panel, content z 0: ' + state + '\n  ' + sent + ' sent, 5 unchanged, 0 within threshold\nlayer 9 video of waze-on-cluster on hud, content z 0: shown\n  99 sent\n';
        const go = (n, kmh, state, sent, live) => { let ok; for (let i = 0; i < n; i++) { t += 1000; w.report(typeof sent === 'function' ? line(state, sent(i)) : line(state, sent), t); ok = w.update(t, { live: live !== false, kmh }); } return ok; };
        assert.strictEqual(w.update(t, { live: true, kmh: 60 }), true); assert.strictEqual(go(20, 60, 'shown', (i) => 100 + i * 15), true);
        assert.strictEqual(go(60, 0, 'shown', 385), true, 'a map may stand still while the car does'); assert.strictEqual(go(5, 60, 'shown', 385), true); assert.strictEqual(go(3, 60, 'shown', 385), false); assert.strictEqual(w.why, 'stuck');
        assert.strictEqual(w.again(t), false); t += 2000; assert.strictEqual(w.again(t), true); assert.strictEqual(w.again(t + 5000), false); assert.strictEqual(w.again(t + 23000), true, 'seldom');
        assert.strictEqual(go(5, 60, 'shown', 1), false, 'the old picture sent once more is not a map that moves'); assert.strictEqual(go(2, 60, 'shown', (i) => 20 + i * 15), true);
        assert.strictEqual(go(1, 0, 'stalled - no frame', 60), true); assert.strictEqual(go(1, 0, 'stalled - no frame', 60), false); assert.strictEqual(w.why, 'gone'); assert.strictEqual(w.askMs(), 1000); assert.strictEqual(go(1, 0, 'shown', 1), true);
        assert.ok(said.length === 4);
        // an old service, or one that lists nothing of the map: believed as before; a window that is not ours says nothing
        const o = new MapWatch({}); o.update(0, { live: true, kmh: 90 }); for (let i = 1; i < 40; i++) { o.report('emulated: 51 layers', i * 1000); assert.strictEqual(o.update(i * 1000, { live: true, kmh: 90 }), true); }
        const h = new MapWatch({}); h.report(line('stalled', 1), 1); h.report(line('stalled', 1), 2); assert.strictEqual(h.update(3, { live: false, kmh: 90 }), true);
        const c = new MapWatch({}); c.update(0, { live: true }); c.report('layer 7 video of waze-on-cluster on panel, content z 0: shown\n  drawn by the target\'s composite; 42 sent, 1 unchanged\n', 1); assert.strictEqual(c.sent, 42);
    },

    /* ---------------- the hybrid's values ---------------- */
    'hybrid values: decoded, and nothing made up from invalid ones'() {
        const e = (p, m) => D.hvEnergy({ energyDischargeHighVoltageStoragePresentDynamic: p, energyDischargeHighVoltageStorageMaximalDynamic: m });
        assert.strictEqual(e(500, 1000), 50);
        [[65535, 1000], [500, 65535], [500, 0], [1200, 1000]].forEach((x) => assert.strictEqual(e(x[0], x[1]), null, x.join('/')));
        assert.strictEqual(D.hvEnergy(null), null); assert.strictEqual(D.hvEnergy({}), null);
        const c = (v) => D.hvCharge({ displayChargingConditionHighVoltageStorage: v });
        assert.strictEqual(c(64), 64); assert.strictEqual(c(255), null);
        const r = (v) => D.evRange({ displayRangeElectricVehicle: v });
        assert.strictEqual(r(19), 19); assert.strictEqual(r(4095), null);
        const p = (d, g) => D.evPower({ list: [{ displayActualValuePowerRelativeDrivingElectric: d, displayActualValuePowerRelativeRecuperation: g }] });
        assert.strictEqual(p(40, 0), 40); assert.strictEqual(p(0, 38), -38); assert.strictEqual(p(255, 255), null); assert.strictEqual(D.evPower({}), null);
    },
    'hybrid values: on the battery arc, the range and the power bar; a car without them stays plain'() {
        const v = build({});
        assert.strictEqual(v.uniforms.wingR.u_val[1], 0.72); assert.strictEqual(v.texts.evRange.text, '19 mi');
        assert.deepStrictEqual(v.uniforms.wingR.u_power, [0.4, 1]); assert.strictEqual(v.texts.power.text, 'POWER');
        assert.strictEqual(build({ evPower: -30 }).texts.power.text, 'REGEN');
        const n = build({ soc: null, evRangeKm: null, evPower: null });
        assert.strictEqual(n.uniforms.wingR.u_val[1], -1); assert.deepStrictEqual(n.uniforms.wingR.u_power, [0, 0]);
        ['evLabel', 'evRange', 'power'].forEach((k) => assert.strictEqual(n.texts[k].text, '', k));
    },
    'missing values: a car that sends nothing gives dashes, no needle and empty arcs'() {
        const v = Ring.build({ t: {}, rpm: null, glow: DARK, panel: OPEN, badge: St.badge({}), lap: '0:00:00.00', get: get() });
        assert.deepStrictEqual(v.uniforms.ring.u_needle, [0, 0]);
        assert.deepStrictEqual(v.uniforms.wingL.u_val.slice(0, 2), [-1, -1]); assert.deepStrictEqual(v.uniforms.wingR.u_val.slice(0, 2), [-1, -1]);
        ['ambient', 'pFL', 'tRR', 'sMpg', 'sDist', 'sAvg'].forEach((k) => assert.ok(!/\d/.test(v.texts[k].text), k + ': ' + v.texts[k].text));
        Object.keys(v.uniforms).forEach((l) => Object.keys(v.uniforms[l]).forEach((u) => v.uniforms[l][u].forEach((x) => assert.ok(isFinite(x), l + '.' + u))));
    },

    /* ---------------- the driver's choices ---------------- */
    'choices: the settings offer exactly what there is, and unset is the design itself'() {
        const o = {}; app.settings.forEach((x) => { o[x.key] = x; }); const ids = (k) => o[k].options.map((x) => x[0]), d = get(Lk.SETTINGS.reduce((q, k) => { q[k] = o[k].default; return q; }, {}));
        assert.deepStrictEqual(ids('ringDial'), Lk.DIALS); assert.deepStrictEqual(ids('ringNeedle'), Object.keys(Lk.NEEDLES)); assert.deepStrictEqual(ids('ringBezel'), Object.keys(Lk.BEZELS)); assert.deepStrictEqual(ids('ringWell'), Lk.WELLS);
        Lk.KEYS.forEach((k) => assert.deepStrictEqual(ids(k), Object.keys(Lk.GAUGES)));
        assert.deepStrictEqual(Lk.configOf(d), Lk.configOf(get())); assert.deepStrictEqual(Lk.configOf(get({ ringLT: 'x', ringDial: 7 })), Lk.configOf(get()));
        assert.ok(Sh.left().data.equals(Sh.left(d).data) && Sh.right().data.equals(Sh.right(d).data));
    },
    'choices: any gauge in any place, with its own scale, warning and nothing made up'() {
        const u = build({ boost: 12 / 14.5038, oil: 141, coolant: 113 }, {}, { ringLT: 'boost', ringLB: 'oil', ringRT: 'none', ringRB: 'coolant' }).uniforms;
        assert.deepStrictEqual(u.wingL.u_val, [0.5, 0.845, 0, 2]); assert.deepStrictEqual([u.wingR.u_val[0], u.wingR.u_val[3]], [-2, 1], 'no gauge, and hot coolant'); assert.ok(u.wingL.u_red[0] > 1 && u.wingL.u_red[1] < 1);
        assert.deepStrictEqual(build({ coolant: null, oil: null, soc: null, fuelL: null, boost: null, rangeKm: null }, {}, { ringLT: 'boost' }).uniforms.wingL.u_val.slice(0, 2), [-1, -1]);
        const state = (c) => build({ coolant: c }).uniforms.wingL.u_val[2]; assert.deepStrictEqual([111, 112, 117, 118].map(state), [0, 1, 1, 2], 'the coolant warns from the start of its red part');
        // every scale is drawn inside its sheet, clear of the arc and of the slide-out map
        Object.keys(Lk.GAUGES).forEach((id) => { const set = get({ ringLT: id, ringLB: id, ringRT: id, ringRB: id });
            [['left', G.WING_L], ['right', G.WING_R]].forEach((w) => { const s = Sh[w[0]](set), r = w[1]; let n = 0;
                for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (s.data[y * r.w + x] > 40) { n++; const X = r.x + x, d = Math.hypot(960 - X, 360 - r.y - y); assert.ok(d < G.ARC.r, id + ' on its arc at ' + X + ', ' + (r.y + y)); assert.ok(x > 0 && x < r.w - 1 && y > 0 && y < r.h - 1, id + ' cut at the edge'); }
                if (w[0] === 'left' && id !== 'none' && id !== 'fuel') { const y = Sh.iconY('left', id); let gap = 0; for (let x = 0; x < r.w; x++) if (s.data[(y[1] + 1 - r.y) * r.w + x] > 40 && r.x + x > 520) gap++; assert.strictEqual(gap, 0, id + ': the icon ends inside its place'); }
                assert.ok(id === 'none' ? n === 0 : n > 300, id + ' ' + n); }); });
        assert.notStrictEqual(Ring.artKey(get({ ringLT: 'boost' })), Ring.artKey(get()));
    },
    'warnings: hot coolant has the badge too, the worse of the two; a tire red under 30 psi'() {
        const B = require(A + 'mt_ring_state').badge, b = (oil, coolant) => { const x = B({ oil, coolant, rpm: 2000 }); return [x.kind, x.text]; };
        assert.deepStrictEqual([b(100, 92), b(131, 92), b(100, 112), b(131, 118), b(141, 118)], [['', ''], ['hot', 'OIL TEMP HIGH'], ['hot', 'COOLANT HOT'], ['crit', 'COOLANT HOT'], ['crit', 'OIL TEMP HIGH']]);
        const psi = (p) => build({ tyreP: { FL: p / 14.5038, FR: 2.5, RL: 2.6, RR: 2.6 }, tyreTarget: { FL: 2.5, FR: 2.5, RL: 2.6, RR: 2.6 } }, { panel: OPEN }).texts.pFL.color.slice(0, 3).map((v) => Math.round(v * 10));
        const red = psi(28), amber = psi(31), fine = psi(36); assert.ok(red[0] === 10 && red[1] < 4, String(red)); assert.ok(amber[1] > 5 && amber[2] < 2, String(amber)); assert.ok(fine[2] > 8, String(fine));
    },
    'slide: opening for the map, the tires do not flash up in the moment it takes; if none comes they do come'() {
        const { Slide } = require(A + 'mt_ring_state'), s = new Slide(); s.update(0, true, false); s.press(true);
        for (let t = 100; t <= 900; t += 100) assert.strictEqual(s.update(t, true, t > 300).trip, 0, String(t)); assert.strictEqual(s.update(1000, true, true).page, 'map');
        const n = new Slide(); n.press(true); n.update(0, true, false); assert.strictEqual(n.update(1900, true, false).trip, 0); n.update(2100, true, false); assert.strictEqual(n.update(2600, true, false).trip, 1);
        const g = new Slide(); g.press(true); g.update(0, true, false); g.update(100, false, false); assert.strictEqual(g.update(500, false, false).trip, 1, 'the phone went');
    },
    'choices: under the gear, and what can be left out'() {
        const t = (s, over) => { const x = build(over || {}, {}, s).texts; return [x.lapStart.text, x.lap.text, x.lapReset.text]; };
        assert.deepStrictEqual(t({ ringWell: 'trip' }), ['This trip', '14.3 mi', '39.9 mpg']); assert.deepStrictEqual(t({ ringWell: 'range' }), ['Fuel range', '298 mi', '']); assert.deepStrictEqual(t({ ringWell: 'none' }), ['', '', '']); assert.strictEqual(t({})[1], '0:00:00.00');
        assert.strictEqual(t({ ringWell: 'trip' }, { consumption: 0.01 })[2], '199.9 mpg', 'just after a reset'); assert.strictEqual(build({ consumption: 0.01 }, { panel: OPEN }).texts.sMpg.text, '199.9');
        assert.ok(!/\d/.test(t({ ringWell: 'trip' }, { tripKm: null, consumption: null }).join('')));
        const v = build({}, {}, { ringOutside: false, ringClock: false, ringElectric: false }); ['ambient', 'ambientUnit', 'clock', 'evLabel', 'evRange', 'power'].forEach((k) => assert.strictEqual(v.texts[k].text, '', k)); assert.deepStrictEqual(v.uniforms.wingR.u_power, [0, 0]);
        assert.strictEqual(v.uniforms.wingR.u_val[1], 0.72, 'the battery\'s arc stays'); assert.strictEqual(build({ rpm: 0 }, {}, { ringElectric: false }).texts.badge.text, 'EV');
        assert.deepStrictEqual(build({}, {}, { ringDial: 'black', ringNeedle: 'red', ringBezel: 'gold' }).uniforms.ring.u_black, [1]);
    },

    /* ---------------- the drawing ---------------- */
    'scale: 0 to 8,000 rpm, rising, the needle on its marks'() {
        assert.strictEqual(G.degOf(0), 180); assert.strictEqual(G.degOf(6500), 366); assert.strictEqual(G.degOf(9000), G.degOf(8000));
        for (let r = 100; r <= 8000; r += 100) assert.ok(G.degOf(r) > G.degOf(r - 100));
        const n = build({ rpm: 6500 }).uniforms.ring.u_needle;
        assert.ok(Math.abs(n[0] - Math.sin(6 * Math.PI / 180)) < 1e-3 && n[1] < -0.99);
    },
    'view: a uniform for every layer, each one in its shader, and within the renderer\'s limits'() {
        const src = Ring.shaders();
        [build({}), build({}, { panel: OPEN }), build({ oil: 141 }, { panel: MAP, night: true, demo: true })].forEach((v) => Ring.EFFECTS.forEach((e) => {
            const u = v.uniforms[e.name];
            assert.ok(u, e.name);
            Object.keys(u).forEach((k) => assert.ok(new RegExp('uniform\\s+\\w+\\s+' + k + '\\b').test(src[e.shader]), e.name + ': ' + k));
        }));
        assert.ok(Ring.EFFECTS.length + Ring.TEXTS.length + 1 <= 64, 'layers');
        assert.strictEqual(build({}).uniforms.well.u_dst.length, 16);
        Ring.EFFECTS.concat(Ring.TEXTS).forEach((l) => assert.ok(l.rect.x >= 0 && l.rect.y >= 0 && l.rect.x + l.rect.w <= 1920 && l.rect.y + l.rect.h <= 720, l.name));
        Ring.EFFECTS.filter((e) => e.sheet).forEach((e) => { const s = Ring.sheetSize(e), a = Ring.art[e.sheet](); assert.strictEqual(a.data.length, s.w * s.h, e.sheet); });
    },
    'view: every text fits its layer and its face has the glyphs'() {
        [build({}, { panel: OPEN }), build({ oil: 141, speed: 250, outside: -40, soc: 100, evRangeKm: 60 }, { lap: '9:59:59.99', lapRunning: true, demo: true })].forEach((v) => Ring.TEXTS.forEach((l) => {
            const s = v.texts[l.name].text;
            assert.ok(F.covers(Ring.FACES.ring, s), l.name + ': ' + s);
            assert.ok(Array.from(s).length <= l.max, l.name + ' length: ' + s);
            assert.ok(F.width(Ring.FACES.ring, s, l.cap, l.spacing) <= l.w, l.name + ' width: ' + s);
        }));
    },
    'layout: the slid ring clears BMW\'s gear letter, and the map clears the ring and the icons'() {
        const g = C.CAR.gearWindow, gear = { x: g.x, y: g.y - 4, w: g.w, h: g.h + 4 }, cx = G.CX + G.SLIDE;
        assert.ok(corner(gear, cx) >= G.OUTER - 1, 'gear letter: ' + corner(gear, cx).toFixed(1));
        assert.ok(corner(gear, G.CX) > G.OUTER);
        assert.ok(corner(G.MAP, cx) >= G.OUTER + 10, 'map to bezel: ' + (corner(G.MAP, cx) - G.OUTER).toFixed(1));
        assert.deepStrictEqual([G.MAP.y, G.MAP.w, G.MAP.h], [160, 328, 400]);
        assert.ok(corner({ x: G.TRIP.x, y: G.TRIP.y, w: G.TRIP.w, h: 380 }, cx) >= G.OUTER, 'Tires / This Trip');
        G.ICONS.L.forEach((b) => assert.ok(b[2] - G.ASIDE <= G.MAP.x, 'icon box ends at ' + b[2]));
        assert.ok(cx + G.OUTER < C.CAR.box.x, 'and the ring ends before BMW\'s black box');
        assert.ok(Math.abs(G.MAP.src.w / G.MAP.src.h - G.MAP.w / G.MAP.h) < 0.01, 'the map is not stretched');
        const u = build({}).uniforms;
        const strip = { x: 1190, y: 655, w: 270, h: 65 }; assert.ok(corner(strip, G.CX) > G.OUTER, 'in the middle: BMW\'s driving mode too');
        [u.bg, u.ring].forEach((x) => assert.deepStrictEqual(x.u_gearWin, [strip.x, strip.y, strip.w, strip.h], 'the window stays open'));
    },
    'lap timer: runs, holds, goes on, resets'() {
        const l = new St.Lap();
        l.toggle(1000); assert.strictEqual(l.text(63450), '0:01:02.45');
        l.toggle(63450); assert.strictEqual(l.ms(90000), 62450);
        l.toggle(100000); assert.strictEqual(l.ms(101000), 63450);
        l.reset(); assert.strictEqual(l.text(200000), '0:00:00.00'); assert.strictEqual(l.running, false);
    },

    /* ---------------- with the engine ---------------- */
    'engine: one design a mode, Ring or Horizon; the Ring comes back closed'() {
        const r = rig({ modeSport: 'mtrack', modeComfort: 'factory' }), first = r.eng.out;
        assert.ok(first.view.uniforms.ring); assert.strictEqual(r.eng.map.on, true);
        r.eng.simulateBc(); r.run(600); assert.strictEqual(r.eng.ring.panel.shown, 'trip');
        r.feed(IF.FES, 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: 4 }); r.run(600);
        assert.strictEqual(r.eng.out.shown, false);
        r.eng.simulateBc(); assert.strictEqual(r.eng.ring.panel.open, true, 'a press while BMW\'s cluster shows is BMW\'s');
        done(r);
    },
    'engine: hybrid signals to EV badge, miles and warnings'() {
        const r = rig();
        r.feed(IF.V2, 'highVoltageStorageInfoToExternal', { energyDischargeHighVoltageStoragePresentDynamic: 640, energyDischargeHighVoltageStorageMaximalDynamic: 1000 });
        r.feed(IF.KIF, 'displayRangeElectricVehicle', { displayRangeElectricVehicle: 17 });
        assert.ok(!/\d/.test(r.run(200).texts.evRange.text), 'no range before the car has said km or miles');
        r.feed(IF.KIF, 'statusBordcomputerAverage', { statusUnitOfMeasurementSpeedBC: 'MPH' });
        assert.strictEqual(r.run(200).texts.evRange.text, '17 mi');
        assert.strictEqual(r.eng.out.view.uniforms.wingR.u_val[1], 0.64);
        r.rpm = 0; assert.strictEqual(r.run(1500).texts.badge.text, 'EV');
        assert.strictEqual(r.eng.decision.show, true, 'a valid 0 rpm keeps Luma on');
        r.rpm = 900; assert.strictEqual(r.run(1500).texts.badge.text, '');
        done(r);
    },
    'engine: no valid rpm gives the cluster back to BMW, as with Horizon'() {
        const r = rig();
        r.rpm = null; r.run(3000); assert.strictEqual(r.eng.decision.show, true); r.run(3000);
        assert.strictEqual(r.eng.decision.show, false); assert.strictEqual(r.eng.out.shown, false);
        done(r);
    },
    'engine: a new Check Control message hides the Ring at once, and the map with it, for its 7 s'() {
        const r = rig();
        r.eng.map.playing = true; r.eng.ring.panel.press(true); r.run(1000);
        assert.strictEqual(r.eng.out.slot, G.MAP); assert.strictEqual(r.eng.ring.panel.shown, 'map');
        r.feed(IF.CCM, 'basicList', [{ ccId: 77, ccID: 77, id: 77 }]); r.run(100);
        assert.strictEqual(r.eng.decision.reason, 'cc'); assert.strictEqual(r.eng.out.shown, false); assert.strictEqual(r.eng.out.slot, null);
        r.run(6000); assert.strictEqual(r.eng.out.shown, false, 'still BMW\'s after 6 s');
        r.run(2500); assert.strictEqual(r.eng.out.shown, true);
        done(r);
    },
    'engine: the map ends, or this cluster-render cannot host one: Tires / This Trip'() {
        const r = rig();
        r.eng.map.playing = true; r.eng.ring.panel.press(r.eng._mapPlaying()); r.run(1000);
        assert.strictEqual(r.eng.ring.panel.shown, 'map');
        r.eng.map.playing = false; r.run(100);
        assert.strictEqual(r.eng.ring.panel.shown, 'trip'); assert.strictEqual(r.eng.out.slot, null);
        done(r);
        FakeOut.can = false;
        const o = rig();
        FakeOut.can = true;
        o.eng.map.playing = true; assert.strictEqual(o.eng.ring.panel.press(o.eng._mapPlaying()), 'trip'); o.run(1000);
        assert.strictEqual(o.eng.ring.panel.shown, 'trip'); assert.strictEqual(o.eng.out.slot, null);
        done(o);
    },

    /* ---------------- with the output ---------------- */
    'output: builds the Ring\'s layers, moves only what slides, hosts the map in its slot'() {
        class Client extends EventEmitter {
            constructor() { super(); this.sent = []; this.n = 0; Client.last = this; ['asset', 'effect', 'text', 'font'].forEach((k) => { this[k] = (o) => { this.sent.push([k, ++this.n, o]); return this.n; }; });
                ['set', 'bind', 'pixels', 'uniform', 'show', 'remove', 'free', 'host', 'unhost', 'preload', 'cutout', 'value', 'values', 'range', 'setText', 'textStyle'].forEach((k) => { this[k] = function () { this.sent.push([k].concat([].slice.call(arguments))); }; });
                this.texts = this.hostLayers = true; }
            start() {} stop() {} close() {} connect() {}
        }
        const out = new ClusterOut({ log: quiet, now: () => 0, Client });
        out.start();
        const c = Client.last;
        const of = (k) => c.sent.filter((x) => x[0] === k);
        assert.strictEqual(of('effect').length, Ring.EFFECTS.length); assert.strictEqual(of('text').length, Ring.TEXTS.length);
        assert.ok(of('asset').length <= 16);
        c.emit('ready');
        out.apply(build({}));
        c.sent = []; assert.strictEqual(out.apply(build({})), 0, 'the same view sends nothing');
        out.apply(build({}, { panel: OPEN }));
        assert.ok(of('set').some((x) => x[2] && x[2].x === G.RECT.x + G.SLIDE), 'the ring moved');
        c.sent = []; out.hostMap(G.MAP); out.hostMap(G.MAP);
        assert.strictEqual(of('host').length, 1); assert.deepStrictEqual([of('host')[0][2].x, of('host')[0][2].target], [G.MAP.x, 'map']);
        assert.strictEqual(out.mapLive, false); c.emit('hosting', 'map', { state: 'live' }); assert.strictEqual(out.mapLive, true);
        c.emit('refused', 'host', 0, 'no'); assert.strictEqual(out.mapLive, false, 'refused');
        c.sent = []; out.hostMap(G.MAP); assert.strictEqual(of('host').length, 0, 'not asked again at once');
        out.stop();
    },
    'files: Node 8 syntax, and small enough for the renderer'() {
        ['mt_ring', 'mt_ring_state', 'mt_ring_geom', 'mt_ring_shaders', 'mt_ring_sheets', 'mt_map'].forEach((n) => {
            const s = fs.readFileSync(path.join(__dirname, A, n + '.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
            assert.ok(!/\?\.[a-z_(]|\?\?|catch\s*\{|\.flat\(|\.flatMap\(|Object\.fromEntries|\.matchAll\(/i.test(s), n);
        });
        const src = Ring.shaders();
        Object.keys(src).forEach((k) => assert.ok(Buffer.byteLength(src[k]) < 16384, k));
    },
};
