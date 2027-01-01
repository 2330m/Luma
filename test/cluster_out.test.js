'use strict';
const assert = require('assert');
const EventEmitter = require('events');
const A = '../apps/luma/';
const { ClusterOut } = require(A + 'mt_cluster');
const V = require(A + 'mt_ring');
const St = require(A + 'mt_ring_state');

/** A stand-in for the cluster-render client: records what is sent, emits what the test says. */
class MockClient extends EventEmitter {
    constructor() { super(); this.sent = []; this.n = 1; MockClient.last = this; }
    connect() {} close() { this.closed = true; }
    _ref(kind, o) { const r = this.n++; this.sent.push([kind, r, o]); return r; }
    asset(o) { return this._ref('asset', o); } effect(o) { return this._ref('effect', o); } text(o) { return this._ref('text', o); }
    font(a, o) { return this._ref('font', o); } value(o) { return this._ref('value', o); }
    pixels(r, rects, px) { this.sent.push(['pixels', r, px.length]); return true; }
    uniform(r, name, v) { this.sent.push(['uniform', r, name, v]); } bind() {} link() {}
    set(r, o) { this.sent.push(['set', r, o]); } setText(r, t) { this.sent.push(['setText', r, t]); return true; }
    textStyle(r, o) { this.sent.push(['textStyle', r, o]); return true; }
    animate(r, o) { this.sent.push(['animate', r, o]); return 7; } stop(r, a) { this.sent.push(['stop', r, a]); }
}
const DARK = { green: 0, red: 0, halo: 0, haloGreen: 0, wedge: 0 };
const ringView = (t, set) => V.build({ t, rpm: t.rpm, glow: DARK, panel: { page: 'off', slide: 0, trip: 1, map: 0 }, badge: St.badge(t), lap: '0:00:00.00',
    lapRunning: false, demo: false, night: false, get: (k) => (set || {})[k] });
const quiet = { info() {}, warn() {}, error() {} };

module.exports = {
    'words the service had no room for, while another theme or app holds its layers, are made again until they stand'() {
        const S = require(A + 'mt_slant'), Vs = require(A + 'mt_vista_state'), Gs = require(A + 'mt_shared'); let now = 1e6, dropped = []; class C extends MockClient { drop(r) { dropped.push(r); } }
        const out = new ClusterOut({ log: quiet, now: () => now, Client: C, theme: S }); out.start(); const c = MockClient.last; c.texts = true; c.values = true; c.emit('ready'); out.setShown(true);
        const view = () => S.build({ signals: Vs.signalsOf({ speed: 0, stage: 'P', modeName: 'comfort' }, { rpm: 0 }), page: 'setup', clock: { h: 12, m: 2 }, get: () => undefined }), names = ['n0', 'n1', 'n2', 'n3'], first = names.map((n) => out.refs[n]), v = view();
        first.forEach((r) => c.emit('refused', 'layer', r, 'too many layers')); assert.strictEqual(out.layerError, '', 'the theme stays'); out.apply(v); assert.deepStrictEqual(dropped, []);
        const said = (n) => { const r = out.refs[n], q = c.sent.filter((m) => m[1] === r); return [q.some((m) => m[0] === 'setText' && m[2] === v.texts[n].text), q.some((m) => m[0] === 'set' && m[2].visible === true), q.some((m) => m[0] === 'set' && m[2].x === v.texts[n].x)]; };
        now += 450; out.apply(v); assert.deepStrictEqual(dropped, first); names.forEach((n, i) => { assert.notStrictEqual(out.refs[n], first[i]); assert.deepStrictEqual(said(n), [true, true, true], n); });
        // still no room: again, later each time; once they stand, never again; what was sent for the others is not sent twice
        const second = names.map((n) => out.refs[n]); second.forEach((r) => c.emit('refused', 'layer', r, 'too many layers')); now += 450; out.apply(v); assert.strictEqual(dropped.length, 4); now += 450; const at = c.sent.length; out.apply(v); assert.strictEqual(dropped.length, 8); const gear = out.refs.gear; assert.ok(!c.sent.slice(at).some((m) => m[1] === gear && m[0] === 'setText')); now += 60000; out.apply(v); assert.strictEqual(dropped.length, 8); assert.ok(Gs);
    },
    'builds every layer hidden, then shows them all in one go'() {
        let t = 0;
        const out = new ClusterOut({ log: quiet, now: () => t, Client: MockClient });
        out.start();
        const c = MockClient.last;
        const effects = c.sent.filter((x) => x[0] === 'effect'), texts = c.sent.filter((x) => x[0] === 'text');
        assert.strictEqual(effects.length, V.EFFECTS.length);
        assert.strictEqual(texts.length, V.TEXTS.length);
        effects.concat(texts).forEach((x) => assert.strictEqual(x[2].visible, false, 'made hidden'));
        effects.forEach((x) => assert.ok(/gl_FragColor/.test(x[2].fs) && x[2].z >= 0));
        c.emit('ready');
        c.sent = [];
        out.setShown(true);
        const sets = c.sent.filter((x) => x[0] === 'set' && x[2].visible === true);
        assert.strictEqual(sets.length, V.EFFECTS.length + V.TEXTS.length);
        c.sent = [];
        out.setShown(false);
        assert.strictEqual(c.sent.filter((x) => x[0] === 'set' && x[2].visible === false).length, V.EFFECTS.length + V.TEXTS.length);
    },
    'sends only what changed'() {
        const out = new ClusterOut({ log: quiet, now: () => 0, Client: MockClient });
        out.start();
        const c = MockClient.last;
        c.texts = true; c.emit('ready');
        const view = (rpm) => ringView({ speed: 50, rpm, oil: 90, coolant: 90, stage: 'D', gear: 3 });
        const n1 = out.apply(view(2000));
        assert.ok(n1 > 50, 'the first view sends everything (' + n1 + ')');
        assert.strictEqual(out.apply(view(2000)), 0, 'the same view sends nothing');
        const n3 = out.apply(view(2100));
        assert.strictEqual(n3, 1, 'a new rpm is one uniform: the needle (' + n3 + ')');
    },
    'a number that runs is written ten times a second at most, and its last value always; a warning\'s colour and another place at once'() {
        const B = require(A + 'mt_vista'), Vs = require(A + 'mt_vista_state'); let t = 0;
        const out = new ClusterOut({ log: quiet, now: () => t, Client: MockClient, theme: B }); out.start(); const c = MockClient.last; c.texts = true; c.emit('ready');
        const view = (rpm, speed) => B.build({ signals: Vs.signalsOf({ speed: speed || 80, stage: 'D', gear: 4 }, { rpm }), page: 'track', get: () => undefined }), ref = out.refs.rpm, wrote = () => c.sent.filter((x) => (x[0] === 'setText' || x[0] === 'text') && x[1] === ref).length;
        out.apply(view(2000)); c.sent = []; let v; for (let i = 1; i <= 30; i++) { t += 33; v = view(2000 + i * 50); out.apply(v); } const n = wrote(); assert.ok(n >= 7 && n <= 10, String(n));
        for (let i = 0; i < 4; i++) { t += 33; out.apply(v); } assert.strictEqual(out.sent.rpm.text, '3,500', 'the same view again still brings the last value');
        out.apply(view(6100)); assert.strictEqual(out.sent.rpm.text, '6,100', 'red from 6,000: at once');
    },
    'the phone\'s map: every picture while a page shows it, few while none does; its window can be asked for anew'() {
        const out = new ClusterOut({ log: quiet, now: () => 0, Client: MockClient }); out.start(); const c = MockClient.last; c.hostLayers = c.hostHide = true; const hosts = []; c.host = (t, o) => hosts.push(o.shown === false ? 'hidden' : 'shown'); c.unhost = () => hosts.push('none'); c.texts = true; c.emit('ready');
        assert.ok(c.sent.filter((x) => x[0] === 'effect').every((x) => x[2].others_fps === 15)); c.sent = []; const fps = () => c.sent.filter((x) => x[0] === 'set' && x[2].others_fps !== undefined);
        out.mapRate(15); assert.strictEqual(fps().length, 0); out.mapRate(30); out.mapRate(30); assert.strictEqual(fps().length, V.EFFECTS.length); assert.ok(fps().every((x) => x[2].others_fps === 30));
        const slot = { x: 0, y: 0, w: 100, h: 100, whole: true }; out.hostMap(slot, true); out.hostAgain(); assert.deepStrictEqual(hosts, ['shown', 'none', 'shown']); assert.strictEqual(out.hosted, slot);
    },
    'the map comes back though the service says nothing: it speaks only when something changes'() {
        let t = 1000; const out = new ClusterOut({ log: quiet, now: () => t, Client: MockClient }); out.start(); const c = MockClient.last; c.hostLayers = c.hostHide = true; let asked = 0; c.host = () => asked++; c.unhost = () => {};
        const slot = { x: 0, y: 0, w: 100, h: 100, whole: true }, tick = (ms, seen) => { t += ms; out.hostMap(slot, seen); };
        tick(0, true); tick(5000, true); assert.strictEqual(out.mapLive, false, 'never live: not guessed'); c.emit('hosting', 'map', { state: 'live' }); assert.strictEqual(out.mapLive, true);
        tick(5000, false); assert.strictEqual(out.mapLive, false); tick(9000, true); assert.strictEqual(out.mapLive, false, 'a moment for its word'); tick(800, true); assert.strictEqual(out.mapLive, true, 'none came: as before');
        out.hostAgain(); assert.strictEqual(out.mapLive, false); tick(800, true); assert.strictEqual(out.mapLive, true, 'asked for anew');
        out.hostAgain(); c.emit('hosting', 'map', { state: 'waiting', reason: 'hosted by another' }); tick(5000, true); assert.strictEqual(out.mapLive, false); assert.ok(/another/.test(out.hostInfo()));
        t += 100; out.hostMap(null); t += 5000; tick(0, true); tick(5000, true); assert.strictEqual(out.mapLive, false, 'a new one starts from nothing');
        c.emit('refused', 'host', 0, 'no'); const n = asked; tick(1000, true); assert.strictEqual(asked, n); assert.ok(/refused/.test(out.hostInfo())); tick(10000, true); assert.strictEqual(asked, n + 1, 'and again after a while');
    },
    'a changed widget: its art comes a piece at a time while the design shows, all at once before; one ground stays until the next is drawn'() {
        let t = 0; const slow = () => { const s = Date.now(); while (Date.now() - s < 30) { /* a slow head unit */ } }, drawn = [], T = Object.assign(Object.create(V), { id: 'slow', EFFECTS: V.EFFECTS.filter((e) => e.z), PICTURES: null, artKey: (g) => 'k' + g('x'), artKeys: null, art: {} });
        T.EFFECTS = [{ name: 'g1', shader: V.EFFECTS[0].shader, rect: { x: 0, y: 0, w: 8, h: 8 }, z: 0, sheet: 'a' }, { name: 'g2', shader: V.EFFECTS[0].shader, rect: { x: 0, y: 0, w: 8, h: 8 }, z: 0, sheet: 'b' }]; T.sheetSize = () => ({ w: 8, h: 8 }); T.TEXTS = [];
        ['a', 'b'].forEach((k) => { T.art[k] = () => { slow(); drawn.push(k); return { data: Buffer.alloc(64) }; }; });
        const out = new ClusterOut({ log: quiet, now: () => t, Client: MockClient, theme: T }); out.start(); const c = MockClient.last, x = { v: 1 }, g = () => x.v; c.texts = true; c.emit('ready');
        assert.strictEqual(out.stale(g), true); out.sheets(g); assert.deepStrictEqual(drawn, ['a', 'b'], 'nothing shows yet: all'); assert.strictEqual(out.stale(g), false);
        out.apply({ uniforms: {}, texts: {}, hide: ['g2'] }); out.setShown(true); x.v = 2; out.sheets(g); assert.strictEqual(drawn.length, 3); assert.strictEqual(out.stale(g), true); out.sheets(g); assert.strictEqual(drawn.length, 4); assert.strictEqual(out.stale(g), false);
        const seen = {}, look = () => { c.sent.forEach((m) => { if (m[0] === 'set' && m[2].visible !== undefined) seen[out.names[m[1]]] = m[2].visible; }); return [seen.g1, seen.g2]; }, v = { uniforms: {}, texts: {}, hide: ['g1'] };
        assert.deepStrictEqual(look(), [true, false]); out.apply(v); assert.deepStrictEqual(look(), [true, true], 'both, until the new one is there'); t = 100; out.apply(v); assert.deepStrictEqual(look(), [true, true]); c.emit('layer', out.refs.g2, 'shown'); t = 133; out.apply(v); assert.deepStrictEqual(look(), [false, true]);
        out.apply({ uniforms: {}, texts: {}, hide: ['g2'] }); out.layerStates = {}; const w = { uniforms: {}, texts: {}, hide: ['g2'] }; out.apply(w); assert.deepStrictEqual(look(), [true, true]); t += 600; out.apply(w); assert.deepStrictEqual(look(), [true, false], 'no word of it: not for ever');
    },
    'no service for 10 s: reported down; a service without text layers: unsupported'() {
        let t = 1000;
        const out = new ClusterOut({ log: quiet, now: () => t, Client: MockClient });
        out.start();
        assert.strictEqual(out.state().link, 'connecting');
        t += 11000;
        assert.strictEqual(out.state().link, 'down');
        const out2 = new ClusterOut({ log: quiet, now: () => t, Client: MockClient });
        out2.start();
        const c = MockClient.last;
        c.texts = false; c.values = true;
        c.emit('ready');
        assert.strictEqual(out2.state().link, 'unsupported');
    },
    'the watchdog arms one animation of the shared value, and stops it when hidden'() {
        const out = new ClusterOut({ log: quiet, now: () => 0, Client: MockClient });
        out.start();
        const c = MockClient.last;
        c.texts = true; c.values = true; c.emit('ready');
        out.setShown(true);
        c.sent = [];
        out.watchdog(true); out.watchdog(true);
        const anims = c.sent.filter((x) => x[0] === 'animate');
        assert.strictEqual(anims.length, 2);
        assert.strictEqual(anims[1][2].anim, 7, 'the second arm replaces the first');
        assert.ok(/^0:1 \d+:1 \d+:0$/.test(anims[0][2].keys), anims[0][2].keys);
        out.setShown(false);
        assert.ok(c.sent.some((x) => x[0] === 'stop'), 'stopped when hidden: the value is its own 1 again');
    },
    'lettering that gets another colour: its fade is ended, the colour sent, and a new fade with that colour comes soon after'() {
        let t = 5000;
        const out = new ClusterOut({ log: quiet, now: () => t, Client: MockClient });
        out.start();
        const c = MockClient.last;
        c.texts = true; c.values = true; c.emit('ready');
        out.apply(ringView({ speed: 50, rpm: 2000, oil: 90, coolant: 90, stage: 'D', gear: 3, clock: { h: 7, m: 5 } }));
        out.setShown(true); out.watchdog(true);
        const v = ringView({ speed: 50, rpm: 2000, oil: 90, coolant: 90, stage: 'D', gear: 3, clock: { h: 7, m: 5 } }); const name = V.TEXTS.filter((q) => out.sent[q.name] && out.sent[q.name].text)[0].name; v.texts[name].color = [1, 0.2, 0.1, 1];
        const ref = out.refs[name], mine = (op) => c.sent.filter((x) => x[0] === op && x[1] === ref);
        c.sent = []; t += 100; out.apply(v);
        assert.strictEqual(mine('stop').length, 1); assert.deepStrictEqual(mine('textStyle').map((x) => x[2].color), [[1, 0.2, 0.1, 1]]); assert.strictEqual(mine('animate').length, 0);
        const order = c.sent.filter((x) => x[1] === ref).map((x) => x[0]); assert.ok(order.indexOf('stop') < order.indexOf('textStyle'), order.join());
        c.sent = []; t += 300; out.watchdog(true); assert.strictEqual(mine('animate').length, 0);
        t += 300; out.watchdog(true); const a = mine('animate'); assert.strictEqual(a.length, 1); assert.ok(/^0:1,0\.2,0\.1,1 /.test(a[0][2].keys), a[0][2].keys);
        c.sent = []; t += 300; out.watchdog(true); assert.strictEqual(mine('animate').length, 0, 'once');
    },
    'the watchdog fades text layers too: armed with their colours, re-armed every 1.5 s, stopped when hidden'() {
        let t = 5000;
        const out = new ClusterOut({ log: quiet, now: () => t, Client: MockClient });
        out.start();
        const c = MockClient.last;
        c.texts = true; c.values = true; c.emit('ready');
        out.apply(ringView({ speed: 50, rpm: 2000, oil: 90, coolant: 90, stage: 'D', gear: 3, clock: { h: 7, m: 5 } }));
        out.setShown(true);
        c.sent = [];
        out.watchdog(true);
        const textAnims = c.sent.filter((x) => x[0] === 'animate' && x[2].property === 'uniform' && x[2].name === 'u_color');
        const says = V.TEXTS.filter((x) => c.sent.length && out.sent[x.name] && out.sent[x.name].text);
        assert.strictEqual(textAnims.length, says.length, 'every text layer with something in it'); assert.ok(says.length > 5 && says.length < V.TEXTS.length - 10);
        // the text shader's u_color is premultiplied: the keys are, and the end is all zeros (alpha 0 alone would add)
        textAnims.forEach((a) => assert.ok(/^0:([\d.]+,[\d.]+,[\d.]+,[\d.]+) (2500:\1 2540|9000:\1 9040):0,0,0,0$/.test(a[2].keys), a[2].keys));
        const dim = textAnims.map((a) => a[2].keys.split(' ')[0].slice(2).split(',').map(Number)).filter((c) => c[3] < 1);
        dim.forEach((c) => assert.ok(c[0] <= c[3] + 1e-9 && c[1] <= c[3] + 1e-9 && c[2] <= c[3] + 1e-9, 'premultiplied ' + c));
        c.sent = [];
        t += 150; out.watchdog(true);
        assert.strictEqual(c.sent.filter((x) => x[0] === 'animate').length, 1, 'in between: only the shared value');
        t += 1500; c.sent = []; out.watchdog(true);
        const live = says.filter((x) => ['speed', 'gear', 'rpm'].indexOf(x.name) >= 0).length;
        assert.strictEqual(c.sent.filter((x) => x[0] === 'animate').length, 1 + live, '1.5 s later: only speed, gear and rpm again');
        t += 7000; c.sent = []; out.watchdog(true);
        assert.strictEqual(c.sent.filter((x) => x[0] === 'animate').length, 1 + says.length, 'and the rest after 7 s');
        // a string that appears between two arms gets its fade with it, one that goes gives it up
        const view = (oil) => ringView({ speed: 50, rpm: 2000, oil, coolant: 90, stage: 'D', gear: 3, clock: { h: 7, m: 5 } });
        const badge = out.refs.badge;
        c.sent = []; out.apply(view(142));
        const come = c.sent.filter((x) => x[1] === badge).map((x) => x[0]);
        assert.ok(come.indexOf('text') >= 0 || come.indexOf('setText') >= 0, come.join()); assert.strictEqual(come[come.length - 1], 'animate', 'armed at once, with its string');
        c.sent = []; out.apply(view(90));
        assert.ok(c.sent.some((x) => x[0] === 'stop' && x[1] === badge), 'gone: its fade too');
        const same = view(90); out.apply(same); c.sent = []; assert.strictEqual(out.apply(same), 0); assert.strictEqual(c.sent.length, 0, 'the same view again: nothing');
        c.sent = [];
        out.setShown(false);
        assert.strictEqual(c.sent.filter((x) => x[0] === 'stop').length, 1 + says.length, 'hidden: every fade stopped');
    },
    'a stopped output started again sends its sheets again (a new connection\'s sheets are empty)'() {
        const out = new ClusterOut({ log: quiet, now: () => 0, Client: MockClient });
        out.start(); out.sheets();
        out.stop(); out.start();
        const c = MockClient.last;
        out.sheets(); out.sheets();
        assert.strictEqual(c.sent.filter((x) => x[0] === 'pixels').length, 1 + 3, 'the font atlas, the dial and both wings, once');
    },
    'the test pattern: an error of its own does not stop the theme; its boxes follow the windows'() {
        const out = new ClusterOut({ log: quiet, now: () => 0, Client: MockClient });
        out.start();
        const c = MockClient.last;
        c.texts = true; c.values = true; c.emit('ready');
        const view = ringView({ speed: 0, rpm: 800, stage: 'P', gear: 0 }, { gearWindowX: 1400 });
        out.apply(view);
        out.testPattern(true);
        const ref = out.refs.test;
        const win = c.sent.filter((x) => x[0] === 'uniform' && x[1] === ref && x[2] === 'u_gearWin').pop();
        assert.deepStrictEqual(win[3], view.uniforms.bg.u_gearWin);
        assert.strictEqual(win[3][0] + 190, 1400);
        c.emit('layer', ref, 'error', 'effect did not compile');
        assert.strictEqual(out.state().layerError, '');
    },
    'the font passes cluster-render\'s own font parser (whole numbers: the first car test refused them)'() {
        const { parseFont } = require('../emulator/fake_cluster_render');
        const F = require(A + 'mt_fonts');
        [F.ring].forEach((f) => {
            const glyphs = F.glyphTable(f), kerning = F.kerningTable(f);
            assert.ok(/^(\d+:-?\d+(,-?\d+){6})( \d+:-?\d+(,-?\d+){6})*$/.test(glyphs), f.name + ': glyphs are code:x,y,w,h,left,top,advance in integers');
            assert.ok(kerning === '' || /^(\d+,\d+:-?\d+)( \d+,\d+:-?\d+)*$/.test(kerning), f.name + ': kerning is first,second:amount in integers');
            const r = parseFont({ line: f.line, sdf: f.sdf, glyphs, kerning }, { w: f.w, h: f.h });
            assert.ok(!r.error, f.name + ': ' + r.error);
            assert.strictEqual(Object.keys(r.glyphs).length, Object.keys(f.glyphs).length);
            // Luma's own layout measures with the same whole-pixel advances the service uses
            Object.keys(f.glyphs).forEach((c) => assert.ok(Number.isInteger(f.glyphs[c][6]), f.name + ' ' + c + ' advance'));
        });
        // what the car refused, refused here too
        assert.strictEqual(parseFont({ line: 83, sdf: 7, glyphs: '32:0,0,0,0,0,0,11.03' }, { w: 1024, h: 248 }).error, "a font's glyphs are code:x,y,w,h,left,top,advance");
    },
    'a layer error on an effect layer is critical, on a text layer it is not'() {
        const out = new ClusterOut({ log: quiet, now: () => 0, Client: MockClient });
        out.start();
        const c = MockClient.last;
        c.texts = true; c.emit('ready');
        c.emit('layer', out.refs.mph, 'error', 'the renderer refused 3 glyphs');
        assert.strictEqual(out.state().layerError, '');
        // every text layer, whatever its name
        V.TEXTS.forEach((t) => c.emit('layer', out.refs[t.name], 'error', 'the renderer refused 2 glyphs'));
        assert.strictEqual(out.state().layerError, '', 'a text layer in error is never critical');
        c.emit('refused', 'layer', out.refs.lap, 'too many layers');
        assert.strictEqual(out.state().layerError, '', 'a refused text layer is a missing label');
        c.emit('layer', out.refs.ring, 'error', 'effect did not compile');
        assert.ok(/^ring: effect did not compile$/.test(out.state().layerError), out.state().layerError);
        c.emit('layer', out.refs.ring, 'shown');
        assert.strictEqual(out.state().layerError, '', 'cleared when the layer recovers');
        c.emit('refused', 'bind', out.refs.bg, 'the shader has no sampler u_sheet');
        assert.ok(/^bg: the shader has no sampler/.test(out.state().layerError));
        c.emit('disconnected');
        assert.strictEqual(out.state().layerError, '', 'judged afresh after the client reconnects');
    },
    'ahead: the other designs of the driving modes are made ready while the car stands, a step at a time, and then come without drawing again'() {
        const { Engine } = require('../apps/luma/mt_engine'), { prepare } = require('../apps/luma/mt_cluster'), Apex = require('../apps/luma/mt_apex'), C2 = require('../apps/luma/mt_config').TIMING;
        const v = { modeSport: 'apex', modeComfort: 'mtrack', modeSportInd: 'mtrack', modeSportPlus: 'mtrack', modeAdaptive: 'factory', modeEcoPro: 'factory' }; let t = 1e6;
        const eng = new Engine({ log: { info() {}, warn() {}, error() {}, debug() {} }, settings: { get: (k) => v[k], set() {}, onChange() {} }, signals: null, dataDir: require('os').tmpdir(), now: () => t, mapSocket: '/nonexistent/x' });
        eng.started = t; const tick = (kmh, n) => { for (let i = 0; i < n; i++) { t += 500; eng.tele.set('speed', kmh); eng._prepare(t); } };
        tick(0, 5); assert.strictEqual(eng.steps, undefined, 'not in the first seconds'); tick(60, 40); assert.strictEqual(eng.steps, undefined, 'not while driving');
        tick(0, 14); const left = eng.steps ? eng.steps.length : 0; tick(60, 5); assert.strictEqual(eng.steps ? eng.steps.length : 0, left); tick(0, 30); assert.ok(eng.ready === true && C2.prepareStepMs >= 500);
        let drew = 0; const k = Object.keys(Apex.art)[0], art = Apex.art[k]; Apex.art[k] = (g) => { drew++; return art(g); }; prepare(Apex, eng.apexGet).forEach((f) => f()); Apex.art[k] = art; assert.strictEqual(drew, 0, 'drawn once');
        eng._setting('modeSport'); assert.strictEqual(eng.ready, false); eng.map.stop();
    },
};
