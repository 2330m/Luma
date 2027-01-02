'use strict';
/* The start-up animation: once, only while the car stands, the figures the car's own, and nothing left of it afterwards. Node 8 compatible. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const EventEmitter = require('events');
require('./kit_path');
const A = '../apps/luma/';
const { Engine } = require(A + 'mt_engine');
const C = require(A + 'mt_config');
const St = require(A + 'mt_start');
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps', 'luma', 'app.json'), 'utf8'));
const quiet = { info() {}, warn(m) { if (/animation/.test(m)) throw new Error(m); }, error(m) { throw new Error(m); }, debug() {} };
const V2 = 'de.bmw.infotainment.vehicle.Vehicle2', CDS = 'de.bmw.infotainment.vehicle.CDS', FES = 'de.bmw.infotainment.drivingexcitement.FES', VI = 'de.bmw.infrastructure.VehicleInformation', CCM = 'de.bmw.infotainment.checkcontrol.CheckControlMaster';
const FIVE = ['mwing', 'slant', 'gallery', 'id8drive', 'msport'];
class Out extends EventEmitter {
    constructor(o) { super(); this.theme = o.theme; this.shown = false; this.test = false; this.views = []; }
    start() {} stop() {} sheets() {} setPreload() {} testPattern() {} watchdog() {} setShown(on) { this.shown = !!on; }
    state() { return { link: 'ready', target: this.shown ? 'shown' : 'idle', layerError: '', quarantine: '' }; }
    apply(v) { this.view = v; return 0; }
}
function rig(design, over) {
    const v = {}; app.settings.forEach((s) => { v[s.key] = s.default; }); Object.assign(v, { modeSport: design }, over || {}); let t = 1e9;
    const eng = new Engine({ log: quiet, settings: { get: (k) => v[k], set: (k, x) => { v[k] = x; }, onChange() {} }, signals: null, dataDir: os.tmpdir(), Out, now: () => t }); eng.started = t;
    const r = { eng, v, now: () => t, run(ms, kmh, each) {
        for (let i = 0; i < ms; i += 50) {
            if (kmh !== null) { eng._signal(V2, 'statusCarSpeed2', { speedVehicleCentreOfGravity: Math.round(kmh / 0.015625) }); eng._signal(CDS, 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 800 * 4 }); eng._signal(VI, 'statusGearboxDrive', { statusActualStageDrive: 'P', statusActualGearDrive: 'N_OR_P' }); }
            t += 50; eng._tick(); if (each && eng.out) each(eng.out.view, eng.out.shown);
        }
    } };
    eng._signal(FES, 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: 1 }); eng._signal(CCM, 'basicList', []); return r;
}
const needle = (d, v) => { const u = v.uniforms[d === 'slant' ? 'tach' : 'right']; return JSON.stringify(u.u_ndl || u.u_val); }, plain = (v) => JSON.stringify([v.uniforms, v.texts, v.hide]);

module.exports = {
    'each of the five: out of the dark, the needles up and back, then exactly the picture without it; the speed and the gear are the car\'s all along'() {
        FIVE.forEach((d) => {
            const r = rig(d), off = rig(d, { startShow: false }), seen = []; let dark = 0;
            r.run(5000, 0, (v, shown) => { if (!v) return; if (!shown) { assert.strictEqual(v.uniforms.bg.u_bright[0], 0, d + ': dark until the panel is there'); dark++; } else { seen.push(needle(d, v)); assert.strictEqual(v.texts.speed.text, '0', d); assert.strictEqual(v.texts.gear.text, 'P', d); } });
            off.run(5000, 0, (v, shown) => { if (v && shown) assert.ok(v.uniforms.bg.u_bright[0] > 0, d + ': switched off'); });
            assert.ok(dark > 0 && new Set(seen).size > 12, d + ': ' + new Set(seen).size); assert.strictEqual(seen[seen.length - 1], seen[0], d); assert.strictEqual(r.eng.intro, null); assert.strictEqual(plain(r.eng.out.view), plain(off.eng.out.view), d);
        });
    },
    'the car moves: the true picture at once; it is not played on the move, nor again later in the drive, nor in iD7 Track'() {
        FIVE.forEach((d) => {
            const r = rig(d); let n = 0; while (!(r.eng.intro && r.eng.intro.at !== null) && n++ < 100) r.run(50, 0); r.run(1200, 0); assert.ok(r.eng.intro, d); r.run(50, 8); assert.strictEqual(r.eng.intro, null, d); assert.ok(r.eng.out.view.uniforms.bg.u_bright[0] > 0);
            r.run(3000, 30); r.run(3000, 0, (v) => assert.ok(v.uniforms.bg.u_bright[0] > 0)); const m = rig(d); m.run(3000, 40, (v, shown) => { if (shown) assert.ok(v.uniforms.bg.u_bright[0] > 0, d); });
        });
        const b = rig('boomerang'); b.run(3000, 0); assert.strictEqual(b.eng.intro, null); assert.strictEqual(b.eng.playStart().slice(0, 4), 'Show');
    },
    'a car that was off for a while starts anew; a speed lost for a moment does not; the button in the app plays it again'() {
        const r = rig('mwing'); r.run(5000, 0); r.run(12000, null); r.run(600, 0); assert.strictEqual(r.eng.intro, null); r.run(C.TIMING.newStartMs + 12000, null); r.run(1000, 0); assert.ok(r.eng.intro); r.run(5000, 0); assert.strictEqual(r.eng.intro, null);
        r.v.startShow = false; assert.strictEqual(r.eng.playStart(), ''); assert.ok(r.eng.intro); r.run(4000, 0); assert.strictEqual(r.eng.intro, null); r.run(500, 20); assert.ok(r.eng.playStart());
    },
    'pieces that do not light up yet are not there as black shapes, the grounds always are; the sign, the turn card and DEMO are left alone'() {
        FIVE.forEach((d) => {
            const r = rig(d, { startShow: false }); r.run(3000, 0); const T = r.eng.out.theme, v = r.eng.out.view, f = St.frame(T, v, 0, () => { throw new Error('no sweep yet'); });
            T.EFFECTS.forEach((e) => { if (!e.z) assert.ok((v.hide || []).indexOf(e.name) >= 0 || f.hide.indexOf(e.name) < 0, d + ' ' + e.name); else if (['turn', 'sign'].indexOf(e.name) < 0) assert.ok(f.hide.indexOf(e.name) >= 0, d + ' ' + e.name); }); assert.strictEqual(f.uniforms.turn.u_bright[0], v.uniforms.turn.u_bright[0]); assert.strictEqual(St.comes('demo') + St.comes('speed') + St.comes('gear') + St.comes('limit'), 0);
        });
        assert.deepStrictEqual([St.upAt(0), St.upAt(1600), St.upAt(2400)], [0, 1, 0]);
    },
};
