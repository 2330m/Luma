'use strict';
/* Luma on the head-up display: its picture, what it shows of the car's values, and that nothing about it touches the cluster. Node 8 compatible. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const EventEmitter = require('events');
const A = '../apps/luma/';
const Hud = require(A + 'mt_hud');
const C = require(A + 'mt_config');
const { Engine } = require(A + 'mt_engine');
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps', 'luma', 'app.json'), 'utf8'));
const V2 = 'de.bmw.infotainment.vehicle.Vehicle2', CDS = 'de.bmw.infotainment.vehicle.CDS', FES = 'de.bmw.infotainment.drivingexcitement.FES', CCM = 'de.bmw.infotainment.checkcontrol.CheckControlMaster';
const quiet = { info() {}, warn() {}, error() {}, debug() {} };
const getter = (over) => { const v = {}; app.settings.forEach((s) => { v[s.key] = s.default; }); Object.assign(v, { hudOn: true }, over || {}); return (k) => v[k]; };
const SIG = { gear: 'D6', oilTempF: 219, coolantTempF: 199, battSocPct: 64, ePowerPct: 24, boostPsi: 9, fuelRangeMi: 298, tirePsi: [36, 36, 37, 37] };
const build = (over, more) => Hud.build(Object.assign({ signals: SIG, rpm: 2300, get: getter(over) }, more || {}));

let bad = {};
class Out extends EventEmitter {
    constructor(o) { super(); this.theme = o.theme; this.shown = false; this.views = []; this.wd = 0; Out.all.push(this); }
    start() {} stop() { this.stopped = true; } sheets() {} setPreload() {} testPattern() {} setShown(on) { this.shown = !!on; } watchdog(on) { if (on) this.wd++; }
    state() { return Object.assign({ link: 'ready', target: this.shown ? 'shown' : 'idle', layerError: '', quarantine: '', features: { targets: 'panel:1920x720,hud:800x480' } }, this.theme && this.theme.target ? bad.hud : bad.panel); }
    apply(v) { if (this.theme && this.theme.target && bad.throws) throw new Error('hud fault'); this.lastBase = v.base || v; this.views.push(v); return 1; }
}
Out.all = [];
function rig(over) {
    Out.all = []; bad = {}; const v = {}, fns = []; app.settings.forEach((s) => { v[s.key] = s.default; }); Object.assign(v, { modeSport: 'mtrack', modeComfort: 'factory' }, over || {});
    const st = { get: (k) => v[k], set: (k, x) => { v[k] = x; fns.forEach((f) => f(k)); }, onChange: (f) => fns.push(f) }; let t = 1e9;
    const e = new Engine({ log: quiet, settings: st, signals: null, dataDir: os.tmpdir(), Out, now: () => t }); e.started = t; st.onChange((k) => e._setting(k));
    const r = { e, st, hud: () => Out.all.filter((o) => o.theme && o.theme.target === 'hud' && !o.stopped)[0], panel: () => e.out,
        mode: (m) => e._signal(FES, 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: m }),
        run(ms, lost) { for (let i = 0; i < ms; i += 50) { if (!lost) { e._signal(V2, 'statusCarSpeed2', { speedVehicleCentreOfGravity: 3200 }); e._signal(CDS, 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: (r.rpm || 1800) * 4 }); } t += 50; e._tick(); } } };
    r.mode(1); e._signal(CCM, 'basicList', []); return r;
}

module.exports = {
    'off as delivered: no connection, and nothing in the way of the cluster'() {
        const r = rig(); r.run(3000); assert.strictEqual(r.hud(), undefined); assert.strictEqual(r.panel().shown, true); assert.strictEqual(app.settings.filter((s) => s.key === 'hudOn')[0].default, false);
    },
    'on: beside every theme and beside BMW\'s cluster; its revs run, the watchdog is armed'() {
        const r = rig({ hudOn: true }); r.run(3000); assert.strictEqual(r.hud().shown, true); assert(r.hud().wd > 3); assert.strictEqual(r.panel().shown, true);
        r.rpm = 5400; r.run(1500); const v = r.hud().views[r.hud().views.length - 1]; assert(Math.abs(v.uniforms.rev.u_revs[0] * 8000 - 5400) < 60); assert.strictEqual(v.uniforms.rev.u_lit[0], Hud.litOf(5400, 6000));
        r.mode(4); r.run(2000); assert.strictEqual(r.panel().shown, false); assert.strictEqual(r.hud().shown, true, 'BMW\'s cluster, Luma\'s head-up display');
        r.st.set('hudWhen', 'sport'); r.run(500); assert.strictEqual(r.hud().shown, false); r.mode(1); r.run(500); assert.strictEqual(r.hud().shown, true);
        r.st.set('hudOn', false); r.run(200); assert.strictEqual(r.hud(), undefined);
    },
    'the car says nothing, Luma is off, or BMW\'s display was asked for: it goes'() {
        const r = rig({ hudOn: true }); r.run(3000); r.run(2500, true); assert.strictEqual(r.hud().shown, true, 'a gap'); r.run(4000, true); assert.strictEqual(r.hud().shown, false); r.run(1500); assert.strictEqual(r.hud().shown, true);
        r.st.set('enabled', false); r.run(300); assert.strictEqual(r.hud(), undefined); r.st.set('enabled', true); r.run(3000); assert.strictEqual(r.hud().shown, true);
    },
    'another size or place is made anew; a display of another size is left alone'() {
        const r = rig({ hudOn: true }); r.run(1000); const a = r.hud(); r.st.set('hudZoom', 80); r.run(200); assert(a.stopped); assert.strictEqual(r.hud().theme.place.k, 1.088);
        bad.hud = { features: { targets: 'panel:1920x720,hud:480x240' } }; r.run(500); assert.strictEqual(r.hud().shown, false);
    },
    'a fault of its own never reaches the cluster: after three it stays off until switched off and on'() {
        const r = rig({ hudOn: true }); r.run(3000); bad.throws = true; r.run(3000); assert.strictEqual(r.hud(), undefined); assert.strictEqual(r.panel().shown, true); assert.strictEqual(r.e.guard.count ? r.e.guard.tripped() : false, false);
        bad.throws = false; r.run(1000); assert.strictEqual(r.hud(), undefined); r.st.set('hudOn', false); r.run(100); r.st.set('hudOn', true); r.run(1000); assert.strictEqual(r.hud().shown, true);
    },
    'no room in the renderer: the cluster\'s design comes first, and the display tries again later'() {
        const r = rig({ hudOn: true }); r.run(3000); bad.panel = { layerError: 'asset: the service\'s pixel memory is full' }; r.run(300); assert.strictEqual(r.hud(), undefined); bad.panel = null; r.run(4000); assert.strictEqual(r.hud(), undefined); r.run(8000); assert.strictEqual(r.hud().shown, true);
        bad.hud = { layerError: 'asset pic: full' }; r.run(200); assert.strictEqual(r.hud(), undefined); bad.hud = null; r.run(12000); assert.strictEqual(r.hud().shown, true); assert.strictEqual(r.panel().shown, true);
    },
    'the blocks climb to the redline that is set; yellow comes 500 before it'() {
        [4500, 6000, 7000].forEach((red) => { assert.strictEqual(Hud.litOf(red - 2001, red), 0); assert.strictEqual(Hud.litOf(red - 2000, red), 1); assert.strictEqual(Hud.litOf(red - 1, red), 7); assert.strictEqual(Hud.litOf(red, red), 8); });
        assert.deepStrictEqual(build({ redline: 6000 }).uniforms.rev.u_zone, [0.6875, 0.75]); assert.strictEqual(Hud.litOf(null, 6000), 0);
    },
    'every part by itself: each choice shows, and only it'() {
        const v = build(); assert.strictEqual(v.texts.gear.text + v.texts.gearNo.text, 'D6'); ['a', 'b'].forEach((s) => assert.strictEqual(v.texts[s + 'Big'].text, ''));
        assert.strictEqual(build({ hudGear: 'letter' }).texts.gearNo.text, ''); assert.strictEqual(build({ hudGear: 'off' }).texts.gear.text, ''); assert(build({ hudRevs: false, hudLights: 'off' }).hide.indexOf('rev') >= 0);
        assert.strictEqual(build({}, { signals: Object.assign({}, SIG, { gear: 'M4' }) }).texts.gear.text, '4');
        assert.strictEqual(build({ hudLights: 'climb' }).uniforms.rev.u_look[1], 0); assert.strictEqual(build({ hudLights: 'climb' }, { rpm: 5000 }).uniforms.rev.u_look[1], 1);
        const seen = {}; Hud.SIDES.filter((x) => x !== 'none' && x !== 'turn').forEach((x) => { const w = build({ hudA: x }).texts; assert(w.aBig.text && w.aLow.text, x); assert(!seen[w.aLow.text], x); seen[w.aLow.text] = 1; });
        const t = build({ hudB: 'turn' }, { signals: Object.assign({}, SIG, { turn: { icon: 'turnR', dist: '0.4 mi', road: 'Harbor Ave' } }) }); assert.strictEqual(t.texts.bBigarrow.text, '0.4 mi'); assert(t.hide.indexOf('bWay') < 0); assert(t.hide.indexOf('aWay') >= 0);
        assert.strictEqual(build({ hudB: 'turn' }).texts.bBigarrow.text, '', 'no route: nothing');
    },
    'no value is a dash, and nothing is made up'() {
        Hud.SIDES.filter((x) => x !== 'none' && x !== 'turn').forEach((x) => { const v = build({ hudA: x }, { signals: {}, rpm: null }); assert(!/\d/.test(v.texts.aBig.text), x + ': ' + v.texts.aBig.text); assert.strictEqual(v.texts.gear.text, ''); assert.strictEqual(v.uniforms.rev.u_revs[0], -1); });
    },
    'a warning takes the first place only while something is wrong, and leaves the turn there'() {
        const hot = Object.assign({}, SIG, { oilTempF: 290 }), on = { hudWarn: true, hudA: 'battery' }; assert.strictEqual(build(on).texts.aLow.text, 'Battery'); assert(/^Oil/.test(build(on, { signals: hot }).texts.aLow.text)); assert.strictEqual(build({ hudA: 'battery' }, { signals: hot }).texts.aLow.text, 'Battery');
        const w = build({ hudWarn: true, hudA: 'turn' }, { signals: Object.assign({}, hot, { turn: { icon: 'turnR', dist: '0.4 mi', road: 'Harbor Ave' } }) }); assert.strictEqual(w.texts.aBigarrow.text, '0.4 mi'); assert(/^Oil/.test(w.texts.bLow.text));
    },
    'all of it stays on the display at every size and place, and the picture and the layers are small enough'() {
        Hud.SIZES.forEach((s) => Hud.STEPX.forEach((x) => Hud.STEPY.forEach((y) => { const p = Hud.placeOf(getter({ hudZoom: s, hudSide: x, hudRise: y })); assert(p.x >= 0 && p.y >= 0 && p.x + Hud.W * p.k <= 800 && p.y + Hud.H * p.k <= 480, [s, x, y].join()); })));
        Hud.SIZES.forEach((s) => { const t = Hud.make(Hud.placeOf(getter({ hudZoom: s }))), pic = t.painted().pic; assert.strictEqual(pic.length, t.PICTURES.pic.w * t.PICTURES.pic.h * 4); assert(t.EFFECTS.length + t.TEXTS.length <= 16); let n = 0; for (let i = 0; i < pic.length; i += 4) if (pic[i] > 200) n++; assert(n > 500, 'the line is there at ' + s); });
        const t = Hud.make(Hud.placeOf(getter())), S = t.shaders(); Object.keys(S).forEach((k) => { assert(S[k].length < 9000); assert(!/\b(for|while)\b/.test(S[k])); });
        assert.strictEqual(C.PANEL.target, 'panel');
    },
    'at 100 % nothing is cut off by the glass, and nothing lies on BMW\'s sign or speed'() {
        const t = Hud.make(Hud.placeOf(getter())), p = t.place, cover = t.painted().pic, w = t.PICTURES.pic.w; let x0 = 1e9, x1 = 0, y0 = 1e9; for (let i = 0; i < cover.length; i += 4) if (Math.max(cover[i], cover[i + 1], cover[i + 3]) > 8) { const x = (i / 4) % w, y = Math.floor(i / 4 / w); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); }
        assert(p.x + x0 >= 119 && p.x + x1 <= 670 && p.y + y0 >= 102, [p.x + x0, p.x + x1, p.y + y0].join()); assert(p.y + Hud.shapeFor(p).GEAR.y * p.k <= 320); assert(p.x + Hud.shapeFor(p).SIDE.x * p.k >= 360);
    },
    'only the revs change: only their layer is looked at'() {
        const base = Object.assign(build(), { cfg: Hud.configOf(getter()) }), v = Hud.withRevs(base, 5000, 6000, false); assert.deepStrictEqual(v.only, ['rev']); assert.strictEqual(v.base, base); assert.strictEqual(v.texts, base.texts); assert.strictEqual(v.uniforms.rev.u_revs[0], 0.625);
    },
    'the Arc style: even marks, the gear in the middle, inside the glass; the Line stays as it was, and is what one gets'() {
        assert.strictEqual(Hud.configOf(getter()).style, 'line'); assert.strictEqual(Hud.configOf(getter({ hudStyle: 'odd' })).style, 'line');
        const S = Hud.SHAPES.arc, step = S.MARK.map((m, i) => (i ? m - S.MARK[i - 1] : null)).slice(1); step.forEach((d) => assert(Math.abs(d - step[0]) < 0.3)); assert.strictEqual(S.BLOCKS.length, 8); assert.strictEqual(S.GEAR.x, Hud.W / 2);
        const t = Hud.make(Hud.placeOf(getter({ hudStyle: 'arc' }))), p = t.place, pic = t.painted().pic, w = t.PICTURES.pic.w; assert.notStrictEqual(t, Hud.make(Hud.placeOf(getter()))); assert.strictEqual(t.EFFECTS.length, 3);
        for (let i = 0; i < pic.length; i += 4) if (Math.max(pic[i], pic[i + 1], pic[i + 3]) > 8) { const x = p.x + (i / 4) % w, y = p.y + Math.floor(i / 4 / w); assert(x >= 119 && x <= 670 && y >= 100, x + ' ' + y); }
        assert(p.y + S.GEAR.y * p.k <= 320, 'over BMW\'s speed'); assert(p.x + S.SIDE.x * p.k >= 360); const c = t.shaders().rev; assert(!/\b(for|while)\b/.test(c) && c.length < 9000);
        const a = build({ hudStyle: 'arc' }).uniforms.rev, l = build().uniforms.rev; assert.deepStrictEqual([a.u_revs, a.u_lit, a.u_zone, a.u_line, a.u_look], [l.u_revs, l.u_lit, l.u_zone, l.u_line, l.u_look], 'the same values'); assert.ok(a.u_band[2] > a.u_band[0] && a.u_rest[0] < a.u_band[0] * 0.6, 'ice, then slate');
        const g = build({ hudStyle: 'arc', hudColor: 'green' }).uniforms.rev; assert.deepStrictEqual(g.u_band, g.u_line, 'a chosen colour goes for the band too');
    },
    'Blades and Compass: built as the Arc is, inside the glass, clear of BMW\'s sign and speed, at every size'() {
        assert.deepStrictEqual(app.settings.filter((s) => s.key === 'hudStyle')[0].options, Object.keys(Hud.STYLES).map((k) => [k, Hud.STYLES[k]]));
        ['blades', 'compass'].forEach((style) => {
            const g = getter({ hudStyle: style }), t = Hud.make(Hud.placeOf(g)), p = t.place, pic = t.painted().pic, w = t.PICTURES.pic.w, S = Hud.shapeFor(p); assert.strictEqual(S.style, style); assert.strictEqual(S.BLOCKS.length, 8); assert.strictEqual(S.GEAR.x, Hud.W / 2);
            for (let i = 0; i < pic.length; i += 4) if (Math.max(pic[i], pic[i + 1], pic[i + 3]) > 8) { const x = p.x + (i / 4) % w, y = p.y + Math.floor(i / 4 / w); assert(x >= 119 && x <= 670 && y >= 100 && y < 262, style + ' ' + x + ' ' + y); }
            t.EFFECTS.forEach((e) => assert(e.rect.x >= 119 && e.rect.y >= 100 && e.rect.x + e.rect.w <= 670, style + ' ' + e.name)); assert(p.y + S.GEAR.y * p.k <= 320); assert(p.x + S.SIDE.x * p.k >= 360);
            const c = t.shaders(); t.EFFECTS.forEach((e) => { assert(c[e.shader], e.shader); assert(!/\b(for|while)\b/.test(c[e.shader]) && c[e.shader].length < 9000); });
            Hud.SIZES.forEach((z) => { const q = Hud.make(Hud.placeOf(getter({ hudStyle: style, hudZoom: z }))), P = q.painted(); assert.deepStrictEqual(Object.keys(P).sort(), Object.keys(q.PICTURES).sort()); Object.keys(P).forEach((k) => { assert.strictEqual(P[k].length, q.PICTURES[k].w * q.PICTURES[k].h * 4); assert(q.PICTURES[k].w <= 2048); }); assert(q.EFFECTS.length + q.TEXTS.length <= 16); });
            const a = build({ hudStyle: style }).uniforms.rev, l = build({ hudStyle: 'arc' }).uniforms.rev; assert.deepStrictEqual([a.u_revs, a.u_lit, a.u_zone, a.u_look], [l.u_revs, l.u_lit, l.u_zone, l.u_look], 'the same values as the Arc');
            const c2 = build({ hudStyle: style, hudColor: 'green' }).uniforms.rev; assert.deepStrictEqual([c2.u_band, c2.u_line], [build({ hudStyle: 'arc', hudColor: 'green' }).uniforms.rev.u_band, build({ hudColor: 'green' }).uniforms.rev.u_line], 'a chosen colour goes for all of it');
        });
    },
    'Blades: both sides are the same, and the marks are even'() {
        const t = Hud.make(Hud.placeOf(getter({ hudStyle: 'blades' }))), pic = t.painted().pic, w = t.PICTURES.pic.w, h = t.PICTURES.pic.h; let off = 0, n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w / 2; x++) { const a = pic[(y * w + x) * 4 + 3], b = pic[(y * w + w - 1 - x) * 4 + 3]; n++; if (Math.abs(a - b) > 100) off++; }
        assert(off / n < 0.002, String(off)); const M = Hud.SHAPES.blades.AT, step = M[1] - M[0]; for (let i = 1; i < 9; i++) assert(Math.abs(M[i] - M[i - 1] - step) < 0.01);
    },
    'the heading as the car sends it: one byte that counts turning left, 255 none'() {
        const D = require(A + 'mt_decode'), h = (v) => D.heading({ statusHeadingGPSCAN: v }); assert.deepStrictEqual([0, 64, 128, 192].map(h), [0, 270, 180, 90]); [255, 256, -1, '64', undefined, NaN].forEach((v) => assert.strictEqual(h(v), null)); assert.strictEqual(D.heading(null), null); assert.strictEqual(D.heading(64), null);
        assert.deepStrictEqual([359.9, 0, 180.2, -90, null, undefined].map(Hud.headingOf), [359.9, 0, 180.2, 270, null, null]);
    },
    'Compass: no heading is a dash and no points; it shows by itself when every other part is off'() {
        const v = build({ hudStyle: 'compass' }), w = build({ hudStyle: 'compass' }, { heading: 180 }); assert.strictEqual(v.uniforms.tape.u_head[0], -1); assert(v.texts.head.text && !/\d/.test(v.texts.head.text)); assert.strictEqual(w.uniforms.tape.u_head[0], 180); assert.strictEqual(w.texts.head.text, '');
        assert.strictEqual(build({ hudStyle: 'arc' }).uniforms.tape, undefined); const off = { hudRevs: false, hudLights: 'off', hudGear: 'off' }, on = (style) => Hud.wanted(Hud.configOf(getter(Object.assign({ hudStyle: style }, off))), 'comfort', false); assert.deepStrictEqual([on('compass'), on('blades')], [true, false]);
    },
    'the engine: the compass turns the short way round, and lets go of a heading that has gone quiet on the road'() {
        const GPS = 'de.bmw.infotainment.GPSData', r = rig({ hudOn: true, hudStyle: 'compass' }), asked = []; r.e.sig = { want: (k) => asked.push(k), poll() {}, stop() {}, status: () => ({}) }; const say = (v) => r.e._signal(GPS, 'GPSPositionExtendedCAN', { statusHeadingGPSCAN: v }), head = () => r.hud().views[r.hud().views.length - 1].uniforms.tape.u_head[0];
        r.run(1500); assert(asked.indexOf('heading') >= 0); assert.strictEqual(head(), -1);
        say(4); r.run(500); assert(Math.abs(head() - 354.4) < 0.6); say(252); const seen = []; for (let i = 0; i < 20; i++) { r.run(100); seen.push(head()); } seen.forEach((x) => assert(x > 350 || x < 10, 'through north, not south: ' + x)); assert(Math.abs(head() - 5.6) < 0.6);
        r.run(6000); assert.strictEqual(head(), -1, 'quiet for over 5 s at 50 km/h'); say(128); r.run(300); assert(Math.abs(head() - 180) < 0.6); say(255); r.run(300); assert.strictEqual(head(), -1, 'the car says none'); assert.strictEqual(r.hud().shown, true, 'the rest stays');
        assert.strictEqual(r.e._snap(1e9).heading, null, 'the cluster\'s designs are not made again for it');
        const o = rig({ hudOn: true, hudStyle: 'blades' }), other = []; o.e.sig = { want: (k) => other.push(k), poll() {}, stop() {}, status: () => ({}) }; o.run(1000); assert.strictEqual(other.indexOf('heading'), -1, 'nobody else asks for it');
    },
    'the compass on a drive: it turns with the car, without steps, whichever way round the car counts, and not before a corner has shown that'() {
        const { Heading } = require(A + 'mt_smooth'), D = require(A + 'mt_decode'), short = (a, b) => ((a - b) % 360 + 540) % 360 - 180; assert.strictEqual(D.yaw({ yawVelocityVehicle: 32768 }), 0); assert(Math.abs(D.yaw({ yawVelocityVehicle: 34768 }) - 10) < 1e-9); [65535, -1, 65000, null].forEach((v) => assert.strictEqual(D.yaw({ yawVelocityVehicle: v }), null));
        // right 90 degrees, straight, left 90, straight, right again; the fix once a second, 0.6 s late, in the car's steps; the turning 20 times a second, a little off
        const rate = (s) => (s < 5 ? 0 : s < 9.5 ? 20 : s < 20 ? 0 : s < 24.5 ? -20 : s < 35 ? 0 : s < 39.5 ? 20 : 0);
        const drive = (sign, withYaw) => {
            const H = new Heading(), truth = []; let x = 80, late = 0, step = 0, fix = null, at = null, yaw = null, was = null, jerk = 0, before = 0;
            for (let i = 0; i < 1500; i++) { const s = i / 30; x += rate(s) / 30; truth.push(x); if (i % 30 === 0) { const y = truth[Math.max(0, i - 18)]; fix = D.heading({ statusHeadingGPSCAN: Math.round((((360 - y) % 360) + 360) % 360 / 1.40625) % 256 % 255 }); at = s * 1000; } if (withYaw && i % 2 === 0) yaw = D.yaw({ yawVelocityVehicle: Math.round((163.84 - sign * rate(s) + 0.1) / 0.005) });
                const h = H.step(s * 1000, 1 / 30, { fix, at, yaw, speed: 50 }), d = was === null ? 0 : short(h, was); if (s < 5) assert.strictEqual(H.way, 0); if (s > 15) { late = Math.max(late, Math.abs(short(h, x))); step = Math.max(step, Math.abs(d)); jerk = Math.max(jerk, Math.abs(d - before)); } before = d; was = h; }
            return { late, step, jerk, way: H.way };
        };
        const left = drive(1, true), right = drive(-1, true), none = drive(1, false); assert.deepStrictEqual([left.way, right.way, none.way], [1, -1, 0]);
        [left, right].forEach((q) => { assert(q.late < 3.5, 'off by ' + q.late); assert(q.step < 1, 'a step of ' + q.step); }); assert(none.step < 2 && none.late < 45, JSON.stringify(none)); if (process.env.SHOW) console.log(left, right, none);
    },
    'Compass: the heading goes with the revs, at every tick, and nothing else is looked at'() {
        const g = getter({ hudStyle: 'compass' }), base = Object.assign(Hud.build({ signals: SIG, rpm: 2300, heading: 10, get: g }), { cfg: Hud.configOf(g) }), v = Hud.withRevs(base, 5000, 6000, false, 12.34); assert.deepStrictEqual(v.only, ['rev', 'tape']); assert.deepStrictEqual(v.uniforms.tape.u_head, [12.3]); assert.deepStrictEqual(base.uniforms.tape.u_head, [10]); assert.strictEqual(v.texts, base.texts); assert.deepStrictEqual(Hud.withRevs(base, 5000, 6000, false, null).uniforms.tape.u_head, [-1]);
    },
    'the compass as the renderer plays it: every picture of 60 a second moves on, evenly, through north, and at rest nothing is sent'() {
        const { Play } = require(A + 'mt_smooth'), short = (a, b) => ((a - b) % 360 + 540) % 360 - 180;
        // the app's ticks come 33 to 55 ms apart; 20 degrees a second left, through north, then right, then straight
        const rate = (s) => (s < 4 ? -20 : s < 8 ? 20 : 0), where = (s) => 30 + (s < 4 ? -20 * s : s < 8 ? -80 + 20 * (s - 4) : 0);
        const P = new Play(); let next = 0, n = 0, sent = 0, rest = 0, still = 0, most = 0, off = 0, was = null, x = 0; const send = (k) => { sent++; if (x > 9.5) rest++; assert(k.every((q) => q[1] > 0 && q[1] < 800)); for (let i = 1; i < k.length; i++) assert(k[i][0] > k[i - 1][0]); return true; };
        for (let i = 0; i < 720; i++) { const ms = i * 1000 / 60; while (next <= ms) { x = next / 1000; P.step(1e6 + next, (where(x) + 360) % 360, rate(x), send); next += 33 + (n++ * 7) % 23; }
            const h = P.at(1e6 + ms), s = ms / 1000; if (was !== null && s > 0.3) { const d = Math.abs(short(h, was)); most = Math.max(most, d); if ((s > 0.5 && s < 3.9) || (s > 4.4 && s < 7.9)) { if (d < 0.15) still++; } off = Math.max(off, Math.abs(short(h, where(s)))); } was = h; }
        assert.strictEqual(still, 0, 'no picture is shown twice'); assert(most < 0.8, 'a step of ' + most); assert(off < 3, 'off by ' + off); assert(sent / 12 < 9, 'lists a second: ' + sent / 12); assert.strictEqual(rest, 0);
        const Q = new Play(); assert.strictEqual(Q.step(0, 10, 0, () => false), false); assert.strictEqual(Q.at(0), null, 'what did not go is not taken for played');
    },
    'the engine hands the compass to the renderer, and only while it shows with a heading; another style never'() {
        const GPS = 'de.bmw.infotainment.GPSData', go = (style, heading) => { const r = rig({ hudOn: true, hudStyle: style }), got = []; r.run(300); r.hud().glide = (l, n, k) => { got.push([l, n, k]); return true; }; r.run(1200); const none = got.length; if (heading) r.e._signal(GPS, 'GPSPositionExtendedCAN', { statusHeadingGPSCAN: 64 }); r.run(1000); return { none, got, r }; };
        const a = go('compass', true); assert.strictEqual(a.none, 0); assert(a.got.length >= 1 && a.got.length < 4, 'at rest it is sent once'); assert.deepStrictEqual(a.got[0].slice(0, 2), ['tape', 'u_glide']); assert.strictEqual(a.got[0][2][0][1], 630); assert.strictEqual(go('compass', false).got.length, 0); assert.strictEqual(go('arc', true).got.length, 0);
        assert.deepStrictEqual(build({ hudStyle: 'compass' }, { heading: 5 }).uniforms.tape.u_glide, [-1], 'a car that plays none shows u_head');
    },
    'Angle: two gauges alike, inside the glass and clear of BMW\'s speed, at every size'() {
        const t = Hud.make(Hud.placeOf(getter({ hudStyle: 'angle' }))), p = t.place, pic = t.painted().pic, w = t.PICTURES.pic.w, h = t.PICTURES.pic.h, S = Hud.shapeFor(p), L = Hud.ANGLE; let off = 0, n = 0;
        for (let i = 0; i < pic.length; i += 4) if (Math.max(pic[i], pic[i + 1], pic[i + 3]) > 8) { const x = p.x + (i / 4) % w, y = p.y + Math.floor(i / 4 / w); assert(x >= 119 && x <= 670 && y >= 100 && y < 262, x + ' ' + y); }
        for (let y = 0; y < h; y++) for (let x = 0; x < w / 2; x++) { n++; if (Math.abs(pic[(y * w + x) * 4 + 3] - pic[(y * w + w - 1 - x) * 4 + 3]) > 100) off++; } assert(off / n < 0.004, String(off / n));
        t.TEXTS.forEach((q) => assert(q.rect.y + q.rect.h <= 332, q.name + ' ' + (q.rect.y + q.rect.h))); assert.strictEqual(S.BLOCKS.length, 8); L.legs.forEach((g) => assert(g.n[0] * (100 - g.a[0]) + g.n[1] * (60 - g.a[1]) > 0, 'into the gauge'));
        Hud.SIZES.forEach((z) => { const q = Hud.make(Hud.placeOf(getter({ hudStyle: 'angle', hudZoom: z }))); assert(q.EFFECTS.length + q.TEXTS.length <= 16); assert.strictEqual(q.painted().pic.length, q.PICTURES.pic.w * q.PICTURES.pic.h * 4); });
        const c = t.shaders().rev; assert(!/\b(for|while)\b/.test(c) && c.length < 9000, String(c.length)); assert.strictEqual(t.shaders().tape, undefined);
    },
    'Angle: the revs left, the electric power right; charging is said; what the car does not send is a dash, never a zero'() {
        const on = (p, rpm, more) => build(Object.assign({ hudStyle: 'angle' }, more), { rpm, signals: Object.assign({}, SIG, { ePowerPct: p }) }), a = on(36, 3940); assert.deepStrictEqual([a.texts.revNo.text, a.texts.powNo.text, a.texts.gear.text, a.texts.gearNo.text], ['3.9', 'eDrive', 'D6', '']); assert.deepStrictEqual(a.uniforms.rev.u_power, [0.36, 0]);
        assert.deepStrictEqual(on(-38, 0).uniforms.rev.u_power, [0.38, 1]); assert.deepStrictEqual([on(-38, 0).texts.powNo.text, on(-38, 0).texts.revNo.text], ['eDrive', '64%']);
        // the engine off: the battery at the left, no blocks; no battery known: Off; no revs known: a dash, and the battery does not step in
        const L = (rpm, soc, more) => build(Object.assign({ hudStyle: 'angle' }, more), { rpm, signals: Object.assign({}, SIG, { battSocPct: soc }) }), at = (v) => [v.uniforms.rev.u_left, v.texts.revNo.text, v.uniforms.rev.u_look[1]];
        assert.deepStrictEqual(at(L(0, 64)), [[0.64, 1], '64%', 0]); assert.deepStrictEqual(at(L(0, null)), [[-1, 0], 'Off', 1]); assert.deepStrictEqual(at(L(800, 64)), [[-1, 0], '0.8', 1]); assert.deepStrictEqual(L(null, 64).uniforms.rev.u_left, [-1, 0]); assert.deepStrictEqual(L(0, 64, { hudRevs: false }).uniforms.rev.u_left, [-1, 0]);
        const b0 = Object.assign(L(0, 64), { cfg: Hud.configOf(getter({ hudStyle: 'angle' })) }); assert.deepStrictEqual(Hud.withRevs(b0, 0, 6000, false, null, 40).uniforms.rev.u_left, [0.64, 1]); assert.deepStrictEqual(Hud.withRevs(b0, 1200, 6000, false, null, 40).uniforms.rev.u_left, [-1, 0], 'the engine starts: the revs at once'); const none = on(null, null); assert.strictEqual(none.uniforms.rev.u_power[0], -1); assert(!/\d/.test(none.texts.powNo.text + none.texts.revNo.text) && none.texts.powNo.text);
        assert.strictEqual(on(36, 3000, { hudRevs: false }).texts.revNo.text, ''); const g = getter({ hudStyle: 'angle' }), base = Object.assign(build({ hudStyle: 'angle' }), { cfg: Hud.configOf(g) }), v = Hud.withRevs(base, 5000, 6000, false, null, -20); assert.deepStrictEqual(v.uniforms.rev.u_power, [0.2, 1]); assert.deepStrictEqual(v.only, ['rev']);
        const r = rig({ hudOn: true, hudStyle: 'angle' }); for (let i = 0; i < 20; i++) { r.e._signal('de.bmw.infotainment.drivingexcitement.Efficiencytainment2', 'statusPowerRelativHybrid', { displayActualValuePowerRelativeDrivingElectric: 50, displayActualValuePowerRelativeRecuperation: 0 }); r.run(50); } const q = r.hud().views[r.hud().views.length - 1]; assert(Math.abs(q.uniforms.rev.u_power[0] - 0.5) < 0.02);
    },
    'the styles for glass: nothing soft, and colours far from each other'() {
        const far = (a, b) => Math.sqrt(a.reduce((n, x, i) => n + Math.pow(x - b[i], 2), 0)), yellow = [1, 0.706, 0], red = [1, 0.165, 0.102];
        ['blades', 'compass', 'angle'].forEach((style) => { const u = build({ hudStyle: style }).uniforms.rev; assert(far(u.u_band, u.u_rest) > 0.6, style + ': past and not'); assert(far(u.u_band, red) > 0.4, style + ': revs and redline');
            const t = Hud.make(Hud.placeOf(getter({ hudStyle: style }))), pic = t.painted().pic; let part = 0, full = 0; for (let i = 3; i < pic.length; i += 4) { if (pic[i] > 250) full++; else if (pic[i] > 5) part++; if (style === 'compass') assert.strictEqual(pic[i - 1], 0, 'no glow'); } assert(full > part * 1.2, style + ': hard edges ' + part + ' of ' + full); });
        const u = build({ hudStyle: 'blades' }).uniforms.rev; assert(far(u.u_band, yellow) > 0.9);
    },
    'the gear\'s frame in Angle and Blades: there, yellow before the redline, red at it, flashing; gone with the gear'() {
        ['angle', 'blades'].forEach((style) => {
            const at = (rpm, more, x) => build(Object.assign({ hudStyle: style }, more), Object.assign({ rpm }, x)).uniforms.rev.u_bay[0]; assert.deepStrictEqual([at(3000), at(5600), at(6000), at(null)], [1, 2, 3, 1]); assert.strictEqual(at(6100, {}, { flash: true }), 2); assert.strictEqual(at(3000, { hudGear: 'off' }), 0); assert.strictEqual(at(3000, {}, { signals: Object.assign({}, SIG, { gear: null }) }), 0);
            const g = getter({ hudStyle: style }), base = Object.assign(build({ hudStyle: style }), { cfg: Hud.configOf(g) }); assert.deepStrictEqual([5600, 6000].map((n) => Hud.withRevs(base, n, 6000, false).uniforms.rev.u_bay[0]), [2, 3]);
            const t = Hud.make(Hud.placeOf(g)), B = Hud.shapeFor(t.place).BAY, c = t.shaders().rev; assert(t.place.y + (B.c[1] + B.h) * t.place.k <= 322 && t.place.x + (B.c[0] - B.w) * t.place.k >= 119); assert(c.length < 9000, String(c.length));
            assert(build({ hudStyle: style, hudRevs: false, hudLights: 'off' }).hide.indexOf('rev') < 0, 'the frame stays with the gear'); assert(build({ hudStyle: style, hudRevs: false, hudLights: 'off', hudGear: 'off' }).hide.indexOf('rev') >= 0);
        });
        assert.strictEqual(build({ hudStyle: 'blades' }, { rpm: 4730 }).texts.revNo.text, '4.7');
    },
    'iD8 Road: after its owner\'s drawing, round BMW\'s own sign and speed; the gear clear of them, all of it on the display wherever it is moved'() {
        const B = Hud.Br, g = getter({ hudStyle: 'bar' }), t = Hud.make(Hud.placeOf(g)); assert.strictEqual(t.id.indexOf('hud bar'), 0); assert.deepStrictEqual(t.EFFECTS.map((e) => e.name), ['rev', 'aWay', 'bWay']);
        // the sign x 160-217, y 322-388, the speed to x 352: inside of the first cell
        assert(B.BAR.x < 160 && B.BAR.y[0] < 322 && B.BAR.y[1] > 388); const cut = (y) => B.BAR.cuts[0][0] + (B.BAR.cuts[0][1] - B.BAR.cuts[0][0]) * (y - B.BAR.y[0]) / (B.BAR.y[1] - B.BAR.y[0]) - B.BAR.gap; assert(cut(388) > 352, String(cut(388)));
        const at = (n) => t.TEXTS.filter((x) => x.name === n)[0].rect; assert(at('gearNo').x > 352); ['aBig', 'bBig', 'aLow', 'bLow', 'aBigarrow', 'bLowarrow'].forEach((n) => assert(at(n).y >= 99 && at(n).y + at(n).h <= B.BAR.line[0] + 2, n));
        Hud.STEPX.forEach((x) => Hud.STEPY.forEach((y) => { const q = Hud.make(Hud.placeOf(getter({ hudStyle: 'bar', hudMap: true, hudSide: x, hudRise: y }))); q.EFFECTS.concat(q.TEXTS, [{ name: 'map', rect: q.mapSlot }]).forEach((e) => { const r = e.rect; assert(r.x >= 0 && r.y >= 0 && r.x + r.w <= 800 && r.y + r.h <= 480, [e.name, x, y, JSON.stringify(r)].join()); }); }));
        assert.strictEqual(Hud.placeOf(getter({ hudStyle: 'bar', hudZoom: 60 })).k, 1, 'its size is BMW\'s'); const c = Hud.make(Hud.placeOf(getter({ hudStyle: 'bar', hudMap: true }))).shaders(); assert.deepStrictEqual(Object.keys(c).sort(), ['arrow', 'rev', 'veil']); Object.keys(c).forEach((k) => assert(!/\b(for|while)\b/.test(c[k]) && c[k].length < 9000));
    },
    'iD8 Road: the strip is thin enough that BMW\'s figures stay, whoever is drawn last; alone it is the drawing\'s navy'() {
        const u = build({ hudStyle: 'bar' }).uniforms.rev, navy = u.u_band.map((v) => v * Hud.Br.THIN * 255); assert(Hud.Br.THIN <= 0.25); [24, 40, 60].forEach((v, i) => assert(Math.abs(navy[i] - v) < 4, String(navy)));
        assert.deepStrictEqual(build({ hudStyle: 'bar', hudColor: 'green' }).uniforms.rev.u_band, build({ hudColor: 'green' }).uniforms.rev.u_line);
    },
    'iD8 Road: the gear as drawn, the number grey before the white letter; every choice of the HUD counts'() {
        const at = (o, x) => build(Object.assign({ hudStyle: 'bar' }, o), x), v = at(), T = v.texts; assert.deepStrictEqual([T.gearNo.text, T.gear.text], ['6', 'D']); assert(T.gear.color[0] === 1 && T.gearNo.color[0] < 0.6);
        assert.strictEqual(at({}, { signals: Object.assign({}, SIG, { gear: 'M4' }) }).texts.gear.text, '4'); assert.strictEqual(at({ hudGear: 'off' }).texts.gear.text, ''); assert.strictEqual(at({ hudGear: 'letter' }).texts.gearNo.text, ''); assert.strictEqual(at({}, { signals: {} }).texts.gear.text, '');
        const off = { hudStyle: 'bar', hudRevs: false, hudLights: 'off', hudGear: 'off' }; assert(build(off).hide.indexOf('rev') < 0, 'the strip stays'); assert.strictEqual(Hud.wanted(Hud.configOf(getter(off)), 'comfort', false), true); assert.strictEqual(build(off, { rpm: 6500 }).uniforms.rev.u_revs[0], -1, 'without revs no redline');
        const src = Hud.Br.SHADERS.rev(), used = (src.match(/uniform \w+ (u_\w+)/g) || []).map((q) => q.split(' ')[2]).filter((n) => n in v.uniforms.rev); assert.deepStrictEqual(used.sort(), Object.keys(v.uniforms.rev).sort(), 'the values are the ones its shader has');
        const g = getter({ hudStyle: 'bar' }), w = Hud.withRevs(Object.assign(v, { cfg: Hud.configOf(g) }), 6100, 6000, false); assert.deepStrictEqual([w.uniforms.rev.u_lit, w.uniforms.rev.u_band], [[8], v.uniforms.rev.u_band]);
    },
    'iD8 Road: the map is off as delivered, takes the window alone, and leaves a warning its place'() {
        assert.strictEqual(app.settings.filter((s) => s.key === 'hudMap')[0].default, false); assert.strictEqual(Hud.make(Hud.placeOf(getter({ hudStyle: 'bar' }))).mapSlot, null); assert.strictEqual(Hud.configOf(getter({ hudStyle: 'arc', hudMap: true })).map, false, 'only iD8 Road has a window');
        const o = { hudStyle: 'bar', hudMap: true, hudA: 'battery', hudB: 'range', hudWarn: true }, no = build(o), yes = build(o, { mapLive: true }); assert(no.texts.aBig.text && no.texts.bBig.text); assert.deepStrictEqual([yes.texts.aBig.text, yes.texts.bBig.text, yes.uniforms.veil.u_map[0], no.uniforms.veil.u_map[0]], ['', '', 1, 0]);
        assert(/^Oil/.test(build(o, { mapLive: true, signals: Object.assign({}, SIG, { oilTempF: 290 }) }).texts.aLow.text)); const s = Hud.make(Hud.placeOf(getter(o))).mapSlot; assert(Math.abs(s.w / s.h - s.src.w / s.src.h) < 0.01 && s.src.x + s.src.w <= 1088 && s.src.y + s.src.h <= 480);
    },
    'iD8 Road: there is one phone map, and the cluster has it first'() {
        const r = rig({ hudOn: true, hudStyle: 'bar', hudMap: true }), asked = []; r.run(1000); r.e.map.playing = true; r.hud().hostMap = (s) => asked.push(s); const last = () => asked[asked.length - 1];
        r.run(300); assert(last() && last().src, 'the cluster does not show it: here'); r.panel().hosted = {}; r.panel().mapSeen = true; r.run(100); assert.strictEqual(last(), null, 'it does'); r.panel().mapSeen = false; r.run(100); assert(last(), 'kept hidden there: here again');
        r.e.map.playing = false; r.run(100); assert.strictEqual(last(), null); r.e.map.playing = true; r.run(100); assert(last()); r.st.set('enabled', false); r.run(300); assert.strictEqual(r.hud(), undefined);
    },
    'iD8 Sport: blocks, revs and figures over iD8 Road\'s strip; inside the glass, clear of BMW\'s sign and speed, on the display wherever it is moved'() {
        const B = Hud.Br, S = B.SPORT, t = Hud.make(Hud.placeOf(getter({ hudStyle: 'sport' }))); assert.strictEqual(t.id.indexOf('hud sport'), 0); assert.deepStrictEqual(t.EFFECTS.map((e) => e.name), ['rev', 'aWay', 'bWay']); assert(t.EFFECTS.length + t.TEXTS.length <= 16);
        assert(S.blocks.x + 7 * S.blocks.step + S.blocks.w + (S.blocks.y[1] - S.blocks.y[0]) * S.lean <= 679 && S.revs.x[1] + (S.revs.y[1] - S.revs.y[0]) * S.lean <= 679); assert(S.words.base < S.line[0] && S.line[1] < 322, 'over BMW\'s sign');
        const at = (n) => t.TEXTS.filter((x) => x.name === n)[0].rect; assert(at('gearNo').x > 352); ['aBig', 'bBig', 'aLow', 'bLow', 'aBigarrow', 'bLowarrow'].forEach((n) => assert(at(n).y >= 95 && at(n).y + at(n).h <= S.blocks.y[0] + 3, n + ' ' + JSON.stringify(at(n))));
        Hud.STEPX.forEach((x) => Hud.STEPY.forEach((y) => { const q = Hud.make(Hud.placeOf(getter({ hudStyle: 'sport', hudSide: x, hudRise: y }))); q.EFFECTS.concat(q.TEXTS).forEach((e) => { const r = e.rect; assert(r.x >= 0 && r.y >= 0 && r.x + r.w <= 800 && r.y + r.h <= 480, [e.name, x, y].join()); }); }));
        const P = t.painted().pic; assert.strictEqual(P.length, t.PICTURES.pic.w * t.PICTURES.pic.h * 4); let n = 0; for (let k = 0; k < P.length; k += 4) if (P[k] > 200) n++; assert(n > 200, 'the figures'); const c = t.shaders(); Object.keys(c).forEach((k) => assert(!/\b(for|while)\b/.test(c[k]) && c[k].length < 9000, k + c[k].length));
        assert.strictEqual(Hud.make(Hud.placeOf(getter({ hudStyle: 'sport', hudMap: true }))).mapSlot, null, 'no room there is for a map');
    },
    'iD8 Sport: its values are the other styles\'; the gear as drawn: number and letter, in manual the number alone'() {
        const at = (o, x) => build(Object.assign({ hudStyle: 'sport' }, o), x), v = at({}, { rpm: 5600 }), l = build({}, { rpm: 5600 }).uniforms.rev; ['u_revs', 'u_lit', 'u_zone', 'u_look'].forEach((k) => assert.deepStrictEqual(v.uniforms.rev[k], l[k], k));
        const say = (gear) => { const T = at({}, { signals: Object.assign({}, SIG, { gear }) }).texts; return [T.gearNo.text, T.gear.text]; }; assert.deepStrictEqual([say('D3'), say('S3'), say('M3'), say('P')], [['3', 'D'], ['3', 'S'], ['', '3'], ['', 'P']]);
        const src = Hud.Br.SHADERS.sport(), used = (src.match(/uniform \w+ (u_\w+)/g) || []).map((q) => q.split(' ')[2]).filter((n) => n in v.uniforms.rev); assert.deepStrictEqual(used.sort(), Object.keys(v.uniforms.rev).sort());
        assert(at({ hudRevs: false, hudLights: 'off', hudGear: 'off' }).hide.indexOf('rev') < 0, 'the strip stays'); assert.strictEqual(at({ hudRevs: false }).uniforms.rev.u_look[0], 0); assert.strictEqual(at({}, { rpm: null }).uniforms.rev.u_revs[0], -1);
    },
    'iD8 Wing HUD: the revs fill both wings from their tips inward, the red block begins at the redline; engine off the electric power, green while the brakes charge; or held to one'() {
        const W = Hud.Wi, o = { hudStyle: W.KEY }, on = (rpm, p, more, q) => build(Object.assign({}, o, more), Object.assign({ rpm, mode: 'sport', signals: Object.assign({}, SIG, { ePowerPct: p, speedMph: 65 }) }, q)), at = (v) => v.uniforms.rev.u_revs[0];
        const A = [0, 1000, 3000, 5990].map((r) => at(on(r, null))); assert(A[0] === 0 && A[1] < A[2] && A[2] < A[3] && A[3] < W.RED_AT); assert(Math.abs(at(on(6000, 20)) - W.RED_AT) < 0.001); assert.strictEqual(at(on(8000, 20)), 1); [5000, 6500].forEach((r) => assert(Math.abs(at(on(r, 20, { redline: r })) - W.RED_AT) < 0.001, 'whatever the redline is'));
        const V = (v) => JSON.stringify(v.uniforms.rev.u_band), e = on(0, 42), c = on(0, -38); assert.deepStrictEqual([at(e), at(c)], [0.42, 0.38]); assert.strictEqual(new Set([V(on(3000, 42)), V(e), V(c)]).size, 3); assert.deepStrictEqual(e.uniforms.rev.u_lit, [0]);
        assert.strictEqual(at(on(3000, 42, { hudWing: 'edrive' })), 0.42); assert.strictEqual(at(on(0, 42, { hudWing: 'revs' })), 0); assert.strictEqual(at(on(3000, 42, { hudWing: 'edrive', _petrol: true })), at(on(3000, 42)), 'a petrol car has the revs');
        const g = getter(o), base = Object.assign(on(3000, 20), { cfg: Hud.configOf(g) }); [[4200, 20], [0, 55], [0, -20], [6100, 20]].forEach((q) => assert.deepStrictEqual(Hud.withRevs(base, q[0], 6000, false, null, q[1]).uniforms.rev, on(q[0], q[1]).uniforms.rev, 'the same on the way')); assert.deepStrictEqual(Hud.withRevs(base, 4200, 6000, false, null, 20).only, ['rev']);
    },
    'iD8 Wing HUD: the speed in Luma\'s unit, the mode\'s name at the top; what is not known is a quiet dash'() {
        const W = Hud.Wi, on = (more, sig, q) => build(Object.assign({ hudStyle: W.KEY }, more), Object.assign({ mode: 'sport', signals: Object.assign({}, SIG, { speedMph: 65 }, sig) }, q)).texts, t = on({}); assert.deepStrictEqual([t.speed.text, t.unit.text, t.title.text, t.none.text], ['65', 'mph', 'Sport view', '']);
        const m = on({ merSpeedUnit: 'metric' }); assert.deepStrictEqual([m.speed.text, m.unit.text], ['105', 'km/h']); assert(m.unit.x > t.unit.x); ['comfort', 'sportplus', 'ecopro', 'battery'].forEach((k) => assert(/^[A-Z][A-Za-z ]+ view$/.test(on({}, {}, { mode: k }).title.text)));
        const no = on({}, { speedMph: null, ePowerPct: null }, { mode: null, rpm: null }); assert.deepStrictEqual([no.speed.text, no.title.text, no.none.text], ['–', '–', '–']); ['speed', 'title', 'none'].forEach((k) => assert(Math.max.apply(null, no[k].color.slice(0, 3)) < 0.5, k + ' is quiet'));
    },
    'iD8 Wing HUD: inside of the glass, clear of BMW\'s own sign and speed; drawn when it is chosen and not before, half of it and only once; one small layer moves'() {
        const W = Hud.Wi, src = fs.readFileSync(path.join(__dirname, A, 'mt_hudwing.js'), 'utf8'); assert(/^let drawn = null;$/m.test(src)); const t = Hud.make(Hud.placeOf(getter({ hudStyle: W.KEY }))), n = W.steps().length, p = t.painted().pic; assert(n === 0 || n > 8); assert.strictEqual(W.steps().length, 0); assert(p === t.painted().pic && p.length === t.PICTURES.pic.w * t.PICTURES.pic.h * 4);
        const a = (x, y) => p[((y - W.BOX.y) * W.HALF + x - W.BOX.x) * 4 + 3]; for (let y = 318; y < 389; y++) for (let x = 160; x < 340; x++) assert(a(x, y) < 60, 'BMW has it: ' + x + ',' + y); for (let y = W.BOX.y; y < W.BOX.y + W.BOX.h; y++) assert(a(118, y) < 60, 'the glass ends at 118');
        assert(a(390, 200) === 0 && a(300, 200) === 0 && a(160, 200) === 0, 'clear glass between'); const r = t.EFFECTS.filter((e) => e.name === 'rev')[0].rect; assert(r.w * r.h < 16000); t.TEXTS.forEach((q) => { if (/^(speed|unit)$/.test(q.name)) assert(q.rect.x >= 352 && q.rect.x + q.rect.w <= 560, q.name); }); assert(t.EFFECTS.length + t.TEXTS.length <= 20);
        Hud.STEPX.forEach((x) => Hud.STEPY.forEach((y) => { const q = Hud.make(Hud.placeOf(getter({ hudStyle: W.KEY, hudSide: x, hudRise: y }))); q.EFFECTS.concat(q.TEXTS).forEach((l) => assert(l.rect.x >= 0 && l.rect.y >= 0 && l.rect.x + l.rect.w <= 800 && l.rect.y + l.rect.h <= 480, l.name + x + ',' + y)); }));
        Object.keys(t.shaders()).forEach((k) => assert(t.shaders()[k].length < 16384 && !/for\s*\(/.test(t.shaders()[k])));
    },
};
