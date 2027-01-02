'use strict';
/* The centre-screen app, drawn with the car's own canvas (the kit's Recorder), not the software one the emulator has: a call that only the software
 * one knows (convex) once stopped Luma in a car, on the Glass Wing's page and, with it chosen for a mode, on every start. Node 8 compatible. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const EventEmitter = require('events');
const Module = require('module');
const ROOT = path.join(__dirname, '..'), A = path.join(ROOT, 'apps', 'luma');
const app = JSON.parse(fs.readFileSync(path.join(A, 'app.json'), 'utf8'));

/** In the built app the kit stands beside the code (./kit/...); here it is in kit/runtime. */
function load() {
    const real = Module._resolveFilename;
    Module._resolveFilename = function (r, a, b, c) { return real.call(this, r.indexOf('./kit/') === 0 ? path.join(ROOT, 'kit', 'runtime', r.slice(6)) : r, a, b, c); };
    try { const P = require(path.join(A, 'mt_page')); return { Page: P.Page, TABS: P.TABS, PARTS: P.PARTS, Engine: require(path.join(A, 'mt_engine')).Engine, Pv: require(path.join(A, 'mt_preview')), Recorder: require(path.join(ROOT, 'kit', 'runtime', 'record')).Recorder, themes: require(path.join(ROOT, 'kit', 'runtime', 'themes')) }; } finally { Module._resolveFilename = real; }
}
const { Page, TABS, PARTS, Engine, Pv, Recorder, themes } = load(), THEMES = ['ring', 'apex', 'vista', 'boomerang', 'mwing', 'slant', 'gallery', 'id8drive', 'msport', 'meridian'], IF = 'de.bmw.infotainment.';

function rig(over, values) {
    const v = {}, errors = []; app.settings.forEach((s) => { v[s.key] = s.default; }); Object.assign(v, over);
    const log = { info() {}, debug() {}, warn() {}, error: (m) => errors.push(String(m)) }, item = (k) => app.settings.filter((s) => s.key === k)[0];
    const fns = [], settings = { get: (k) => v[k], set: (k, x) => { v[k] = x; fns.forEach((f) => f(k, x)); }, onChange: (f) => { fns.push(f); }, item, display: (k) => String(v[k]) };
    class Out extends EventEmitter { start() {} stop() {} sheets() {} setPreload() {} testPattern() {} watchdog() {} hostMap() {} apply() { return 0; } setShown() {} state() { return { link: 'ready', target: 'shown', features: {}, layers: {}, errors: [] }; } }
    let t = 1e6; const eng = new Engine({ log, settings, signals: null, dataDir: os.tmpdir(), now: () => t, Out, MeridianOut: Out, mapSocket: '/nonexistent/x' });
    eng.started = t; if (values !== false) eng._signal(IF + 'checkcontrol.CheckControlMaster', 'basicList', []);
    const run = (n) => { for (let i = 0; i < n; i++) { t += 100; if (values !== false) { eng._signal(IF + 'vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: 0 }); eng._signal(IF + 'vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 0 }); eng._signal(IF + 'drivingexcitement.FES', 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: 1 }); } eng._tick(); } };
    run(15);
    let shown = 0; const spots = {}, ctx = { settings, spec: app, log, canvas: (w, h) => { const c = new Recorder(w, h); const real = c.target; c.target = function (x, y, cw, ch, fn, id) { spots[id] = [x, y, cw, ch, fn]; return real ? real.apply(this, arguments) : this; }; return c; }, theme: () => themes.THEMES.m_tricolour, ui: { image: () => { shown++; } }, loop: () => ({ kick() {} }) };
    const page = new Page(ctx, eng); page.start();
    return { v, eng, page, errors, spots, run, draw: (tab, part) => { page.tab = tab; if (part !== undefined) page.part[tab] = part; const n = shown; Object.keys(spots).forEach((k) => { delete spots[k]; }); page.g('page draw', () => page.render())(); assert.strictEqual(shown, n + 1, tab + ' reached the screen'); }, end: () => eng.map.stop() };
}

module.exports = {
    'every page draws on the car\'s canvas, whatever design the driving mode has, with values and with none'() {
        ['mtrack', 'apex', 'vista', 'boomerang', 'mwing', 'slant', 'gallery', 'id8drive', 'msport', 'meridian', 'factory'].forEach((d) => [true, false].forEach((values) => ['auto', 'hybrid', 'petrol'].forEach((powertrain) => {
            const r = rig({ modeSport: d, modeFallback: d, powertrain }, values);
            TABS.forEach((tab) => (PARTS[tab] || [0]).forEach((p, n) => r.draw(tab, n))); assert.deepStrictEqual(r.errors, [], d); assert.strictEqual(r.eng.guard.count(), 0); r.end();
        })));
        const o = {}; app.settings.forEach((s) => { o[s.key] = s; });
        ['apexCenter', 'vistaCenter', 'vistaLeft', 'vistaRight', 'vistaPill', 'bmrL', 'bmrR', 'bmrArc', 'bmrCornerR', 'bmrL1', 'mwingCenter', 'slantLeft', 'galleryCenter', 'id8driveCenter', 'msportCenter', 'ringDial', 'merAccent'].forEach((k) => o[k].options.forEach((x) => { const r = rig({ [k]: x[0] }); THEMES.forEach((tab) => r.draw(tab)); assert.deepStrictEqual(r.errors, [], k + ' ' + x[0]); r.end(); }));
    },
    'a fault on the centre screen never takes the design off the cluster: the rest of the page is there, and Luma goes on'() {
        const r = rig({ modeSport: 'apex' }); r.run(10); assert.strictEqual(r.eng.decision.show, true); const draw = Pv.draw; Pv.draw = () => { throw new Error('cv.nothing is not a function'); };
        try { for (let i = 0; i < 30; i++) { r.draw('apex'); r.draw('home'); } } finally { Pv.draw = draw; }
        assert.ok(r.spots['tab:themes'] && r.spots['btn:enabled'], 'its buttons still work'); assert.strictEqual(r.eng.guard.count(), 0); assert.strictEqual(r.eng.guard.tripped(), false); r.run(10); assert.strictEqual(r.eng.decision.show, true); assert.ok(r.errors.length >= 1 && r.errors.length < 5, 'logged, not sixty times'); r.end();
    },
    'every page and every part: nothing over the edge or over something else, and every place is large enough for a finger'() {
        const r = rig({ modeSport: 'boomerang' });
        TABS.forEach((tab) => (PARTS[tab] || [0]).forEach((p, n) => {
            r.draw(tab, n); const all = Object.keys(r.spots).map((k) => [k].concat(r.spots[k].slice(0, 4)));
            all.forEach((a) => { assert.ok(a[1] >= 0 && a[2] >= 36 && a[1] + a[3] <= 1600 && a[2] + a[4] <= 512, tab + ' ' + a.join()); assert.ok(a[3] >= 42 && a[4] >= 36, 'small: ' + tab + ' ' + a.join()); });
            all.forEach((a, i) => all.forEach((b, j) => { if (i < j) assert.ok(a[1] + a[3] <= b[1] + 0.01 || b[1] + b[3] <= a[1] + 0.01 || a[2] + a[4] <= b[2] + 0.01 || b[2] + b[4] <= a[2] + 0.01, tab + ' ' + n + ': ' + a.join() + ' over ' + b.join()); }));
        }));
        assert.deepStrictEqual(r.errors, []); r.end();
    },
    'every place on every page can be pressed: no fault, and the page is still there'() {
        TABS.forEach((tab) => (PARTS[tab] || [0]).forEach((p, n) => {
            const r0 = rig({ modeSport: 'boomerang' }); r0.draw(tab, n); const keys = Object.keys(r0.spots); r0.end();
            keys.forEach((k) => { const r = rig({ modeSport: 'boomerang' }); r.draw(tab, n); r.spots[k][4](); r.run(2); r.page.g('page draw', () => r.page.render())(); if (r.page.picker) { assert.ok(r.spots['opt:0'], k); r.spots['opt:0'][4](); r.run(1); assert.strictEqual(r.page.picker, null); } assert.deepStrictEqual(r.errors, [], tab + ' ' + k); assert.strictEqual(r.eng.guard.count(), 0, k); r.eng.stop(); });
        }));
    },
    'iD7 Track\'s widgets: a switch and two sides each; one that is off stands nowhere, one that is put somewhere comes on, a second tap clears the side'() {
        const r = rig({ modeSport: 'boomerang' }), tap = (k) => { r.draw('boomerang', 0); r.spots[k][4](); r.run(1); }, Bm = require(path.join(A, 'mt_boomerang_state')), now = () => { const c = Bm.shownOf(r.eng.get); return [c.left, c.right]; };
        r.eng.start = () => {}; r.eng.settings.onChange((k) => r.eng._setting(k)); assert.deepStrictEqual(now(), ['tires', 'scales']);
        tap('set:bmrOnTires'); assert.strictEqual(r.v.bmrOnTires, false); assert.deepStrictEqual(now(), ['trip', 'scales']); tap('bmrL:tires'); assert.strictEqual(r.v.bmrOnTires, true); assert.deepStrictEqual(now(), ['tires', 'scales']);
        tap('bmrR:tires'); assert.deepStrictEqual(now(), ['scales', 'tires'], 'they change places'); tap('bmrR:tires'); assert.deepStrictEqual(now(), ['scales', 'none']); r.end();
    },
    'a theme and the driving modes: a tap puts it there, a second takes it out; the same for every mode, and back to each its own'() {
        const r = rig({ modeSport: 'vista', modeComfort: 'apex', modeEcoPro: 'factory' }), tap = (tab, k) => { r.draw(tab); assert.ok(r.spots[k], tab + ' ' + k); r.spots[k][4](); r.run(1); };
        r.page.pick = 'gallery'; tap('use', 'set:modeSport'); assert.strictEqual(r.v.modeSport, 'gallery'); tap('use', 'set:modeSport'); assert.strictEqual(r.v.modeSport, 'vista', 'what it had before');
        tap('use', 'btn:oneTheme'); assert.strictEqual(r.v.oneTheme, 'gallery'); tap('use', 'btn:oneTheme'); assert.deepStrictEqual([r.v.oneTheme, r.v.modeComfort], ['off', 'apex'], 'each has its own again');
        // from one theme for all: a mode gets its own, the others stay as they were seen
        tap('use', 'btn:oneTheme'); r.page.pick = 'slant'; tap('use', 'set:modeComfort'); assert.deepStrictEqual([r.v.oneTheme, r.v.modeComfort, r.v.modeSport, r.v.modeEcoPro], ['off', 'slant', 'gallery', 'gallery']);
        // from Home: a mode's card, then the theme for it
        tap('home', 'mode:modeEcoPro'); assert.deepStrictEqual([r.page.tab, r.page.mode, r.page.pick], ['themes', 'modeEcoPro', 'gallery']); tap('themes', 'theme:factory'); tap('themes', 'btn:use'); assert.strictEqual(r.v.modeEcoPro, 'factory');
        // round the end and back, and the names older versions opened
        tap('themes', 'theme:on'); assert.strictEqual(r.page.pick, 'mtrack'); tap('themes', 'theme:back'); assert.strictEqual(r.page.pick, 'factory'); r.page.goTab('system'); assert.deepStrictEqual([r.page.tab, PARTS.settings[r.page.part.settings][0]], ['settings', 'Status']); r.page.goTab('modes'); assert.strictEqual(r.page.tab, 'use'); assert.deepStrictEqual(r.errors, []); r.end();
    },
    'the blueprints: one for every theme, each of its colors and every style of the HUD; unpacked off the main thread, the last whole ones kept'() {
        const { Pictures, paint, WHOLE } = require(path.join(A, 'mt_pictures')), P = require(path.join(A, 'mt_blueprints')), M = require(path.join(A, 'mt_modes')), o = (k) => app.settings.filter((s) => s.key === k)[0].options.map((x) => x[0]);
        const need = M.DESIGNS.concat(o('galleryColor').slice(1).map((c) => 'gallery:' + c), o('id8driveColor').slice(1).map((c) => 'id8drive:' + c), o('hudStyle').map((h) => 'hud:' + h)); assert.deepStrictEqual(Object.keys(P).sort(), need.sort());
        need.forEach((n) => { const p = P[n], b = require('zlib').inflateRawSync(Buffer.from(p.z, 'base64')); assert.strictEqual(b.length, p.w * p.h, n); assert.ok(b.every((c) => c * 3 < p.pal.length), n); [1, 2, 4].forEach((k) => { const im = paint(p, b, k); assert.strictEqual(im.data.length, im.w * im.h * 4); assert.strictEqual(im.w, Math.floor(p.w / k)); for (let i = 3; i < im.data.length; i += 4) if (im.data[i] !== 255) throw new Error(n + ': not opaque'); }); });
        assert.ok(fs.statSync(path.join(A, 'mt_blueprints.js')).size < 600000);
        const ids = {}, q = new Pictures({ setImage: (id, w, h) => { ids[id] = w; } }); assert.strictEqual(q.id('nothing', 1), 0); const all = M.DESIGNS.slice(0, WHOLE + 2);
        return all.reduce((p, n) => p.then(() => { assert.strictEqual(q.id(n, 1), 0, 'on its way'); return new Promise((ok) => { q.o.onReady = ok; }); }), Promise.resolve()).then(() => { assert.strictEqual(Object.keys(ids).length, WHOLE, 'no more than these'); assert.ok(q.id(all[all.length - 1], 1) > 0); assert.strictEqual(q.id(all[0], 1), 0, 'made again when it is asked for'); });
    },
    'Vista and iD7 Track move thirty times a second, evenly, and only what moves is looked at; the shift lights come with the revs alone'() {
        [['vista', 'arc', 'u_rev'], ['boomerang', 'brkR', 'u_val']].forEach((d) => {
            const r = rig({ modeSport: d[0] }); let t = r.eng.now(); r.eng.now = r.eng.tele.now = () => t; const say = (k, v) => r.eng._signal(IF + (k === 'rpm' ? 'vehicle.CDS' : 'vehicle.Vehicle2'), k === 'rpm' ? 'statusEngineSpeed2' : 'statusCarSpeed2', k === 'rpm' ? { actualValueRPMEngineCrankshaft: v * 4 } : { speedVehicleCentreOfGravity: v * 64 });
            const at = [], bases = new Set(); for (let i = 0; i < 90; i++) { t += 33; if (i % 3 === 0) { say('rpm', 2000 + i * 20); say('speed', 50); } const v = r.eng._view(t, 0.033); if (i >= 30) { at.push(v.uniforms[d[1]][d[2]][0]); bases.add(v.base); assert.ok(v.only.length <= 3); } }
            const by = at.slice(1).map((x, i) => x - at[i]); assert.ok(by.every((x) => x > -1e-9) && by.filter((x) => x <= 0).length <= 2, d[0] + ' moves on every picture: ' + at.join()); assert.ok(Math.max.apply(null, by) < 1.6 * Math.min.apply(null, by), d[0] + ' evenly: ' + by.slice(0, 9).join()); assert.ok(bases.size <= (d[0] === 'vista' ? 22 : 2), d[0] + ': drawn whole ' + bases.size + ' times');
            if (d[0] === 'boomerang') { const lit = () => r.eng._view(t, 0.033).hide.indexOf('shift') < 0; for (let i = 0; i < 30; i++) { t += 33; say('rpm', 2000); say('speed', 50); r.eng._view(t, 0.033); } assert.strictEqual(lit(), false); for (let i = 0; i < 30; i++) { t += 33; say('rpm', 5900); say('speed', 50); r.eng._view(t, 0.033); } assert.strictEqual(lit(), true, 'at the same speed, with nothing else new');
                for (let i = 0; i < 30; i++) { t += 33; say('rpm', 4000); say('speed', 50); r.eng._view(t, 0.033); } t += 33; say('rpm', 6300); const v = r.eng._view(t, 0.033); assert.ok(v.uniforms.shift.u_val[0] > 0.78 && v.hide.indexOf('shift') < 0, 'the lights at once'); assert.ok(v.uniforms.brkR.u_val[0] < 0.6, 'the needle on its way'); }
            r.end();
        });
    },
    'a picture after any other kind of drawing reaches the car\'s renderer in its own layout: a slanted field once ended the walk, and all after it stayed blank'() {
        const { nativeOps } = require(path.join(ROOT, 'kit', 'runtime', 'renderd')), rec = require(path.join(ROOT, 'kit', 'runtime', 'record')), id = 90; rec.setImage(id, 2, 2, new Uint8Array(16)); const c = new Recorder(1600, 520);
        const draw = [() => c.clear('#000000'), () => c.fillRect(0, 0, 9, 9, '#ffffff'), () => c.gradientRect(0, 0, 9, 9, [[0, '#000000'], [1, '#ffffff']]), () => c.card(0, 0, 9, 9, 2, [[0, '#000000'], [1, '#ffffff']]), () => c.roundRect(0, 0, 9, 9, 2, '#ffffff'), () => c.strokeRoundRect(0, 0, 9, 9, 2, 1, '#ffffff'), () => c.rampRect(0, 0, 9, 9, 2, [[0, '#000000'], [1, '#ffffff']]), () => c.circle(5, 5, 3, '#ffffff'), () => c.line(0, 0, 5, 5, 1, '#ffffff'), () => c.quad([[0, 0], [9, 0], [9, 9], [0, 9]], '#ffffff'), () => c.fillUnder([[0, 0], [5, 5], [9, 0]], 9, '#ffffff'), () => c.text('Ab 1', 5, 20, 18, '#ffffff'), () => c.clip(0, 0, 9, 9), () => c.noclip(), () => c.alpha(1), () => c.xf(1, 0, 0)];
        draw.forEach((d, i) => { d(); c.image(id, 100 + i, 20, 30, 40); }); const u = c.words(), o = nativeOps(u), f = new Float32Array(o.buffer, o.byteOffset, o.length); let n = 0; for (let i = 0; i + 6 < o.length; i++) if (o[i] === rec.OP.IMAGE && f[i + 1] === 100 + n && f[i + 2] === 20 && f[i + 3] === 30 && f[i + 4] === 40 && o[i + 6] === id) n++; assert.strictEqual(n, draw.length, 'each of them');
    },
    'the gear turns red with the car\'s newest revs, not when the needle gets there'() {
        [['mwing', 'right', 'u_val'], ['slant', 'tach', 'u_val'], ['gallery', 'right', 'u_val'], ['id8drive', 'right', 'u_val'], ['msport', 'right', 'u_ang']].forEach((d) => {
            const r = rig({ modeSport: d[0] }); let t = r.eng.now(); r.eng.now = r.eng.tele.now = () => t; const go = (rpm) => { t += 33; r.eng._signal(IF + 'vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: rpm * 4 }); r.eng._signal(IF + 'vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: 3200 }); r.eng._signal(IF + 'VehicleInformation', 'statusGearboxDrive', {}); return r.eng._view(t, 0.033); };
            r.eng.tele.v.gear = 3; r.eng.tele.v.stage = 'D'; r.eng.tele.at.gear = r.eng.tele.at.stage = t; let v; for (let i = 0; i < 30; i++) v = go(4000); const calm = v.texts.gear.color.join(), at = v.uniforms[d[1]][d[2]][0];
            v = go(6300); const c = v.texts.gear.color; assert.notStrictEqual(c.join(), calm, d[0] + ': red at once'); assert.ok(c[0] > 0.8 && c[1] < 0.4, d[0] + ' ' + c); const mid = v.uniforms[d[1]][d[2]][0]; for (let i = 0; i < 12; i++) v = go(6300); const end = v.uniforms[d[1]][d[2]][0]; assert.ok(Math.abs(mid - at) < 0.6 * Math.abs(end - at) && Math.abs(end - at) > 0, d[0] + ': the needle on its way'); assert.strictEqual(go(5900).texts.gear.color.join(), calm, d[0] + ': and back at once'); r.end();
        });
    },
    'every setting has a place on one of the pages'() {
        const r = rig(), seen = {}; TABS.forEach((tab) => (PARTS[tab] || [0]).forEach((p, n) => { r.draw(tab, n); Object.keys(r.spots).forEach((k) => { seen[k.split(':')[1]] = seen[k.split(':')[0]] = 1; }); })); seen.followMode = seen.fixedTheme = 1;      // only read from what an older version saved
        app.settings.forEach((s) => assert.ok(seen[s.key], s.key)); r.end();
    },
    'art sheets are a multiple of four pixels wide: any other width arrives slanted on the car\'s cluster'() {
        ['ring', 'apex', 'vista', 'boomerang', 'mwing', 'slant', 'gallery', 'id8drive', 'msport'].forEach((n) => { const T = require(path.join(A, 'mt_' + n)); T.EFFECTS.filter((e) => e.sheet).forEach((e) => assert.strictEqual(T.sheetSize(e).w % 4, 0, n + ' ' + e.sheet)); Object.keys(T.FACES).forEach((k) => assert.strictEqual(T.FACES[k].w % 4, 0)); });
    },
    'BMW\'s driving mode and gear letter at the bottom stay whole: nothing of ours from 648 down between x 1190 and 1460'() {
        const C = require(path.join(A, 'mt_config')); assert.deepStrictEqual(C.stripWindow(() => undefined), [1190, 655, 270, 65]); assert.deepStrictEqual(C.stripWindow(() => 1400), [1210, 655, 270, 65]);
        ['apex', 'vista', 'boomerang', 'mwing', 'slant', 'gallery', 'id8drive', 'msport'].forEach((n) => require(path.join(A, 'mt_' + n)).EFFECTS.forEach((e) => { if (e.z && !/^strip/.test(e.name)) assert.ok(e.rect.y + e.rect.h <= (n === 'msport' && e.name === 'right' ? 652 : 648) || e.rect.x >= 1460 || e.rect.x + e.rect.w <= 1190, n + ' ' + e.name); }));
        assert.strictEqual(app.settings.filter((s) => s.key === 'blackLevel')[0].default, 0, 'black is black');
    },
};
