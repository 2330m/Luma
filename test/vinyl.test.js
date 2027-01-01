'use strict';
/* The record in a cover's place, in every design that shows a song, and its turning. Node 8 compatible. */
const assert = require('assert');
const os = require('os');
const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');
const A = '../apps/luma/';
const Vn = require(A + 'mt_vinyl'), { Engine } = require(A + 'mt_engine'), { ClusterOut } = require(A + 'mt_cluster');
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps', 'luma', 'app.json'), 'utf8')), ALL = ['apex', 'vista', 'boomerang', 'mwing', 'slant', 'gallery', 'id8drive', 'msport'], FIRST = { apex: 'apexCenter', vista: 'vistaCenter', boomerang: 'bmrR', mwing: 'mwingCenter', slant: 'slantLeft', gallery: 'galleryCenter', id8drive: 'id8driveCenter', msport: 'msportCenter' };
const quiet = { info() {}, warn() {}, error() {}, debug() {} };

module.exports = {
    'one record for all: every design\'s cover layers draw it, and nothing else of them does; it turns 33 1/3 times a minute'() {
        ALL.forEach((id) => { const T = require(A + 'mt_' + id), src = T.shaders(), has = T.EFFECTS.filter((e) => src[e.shader].indexOf('vinyl_(vec2') >= 0).map((e) => e.name); assert.deepStrictEqual(has.sort(), T.SPIN.slice().sort(), id); T.SPIN.forEach((n) => { const s = src[T.EFFECTS.filter((e) => e.name === n)[0].shader]; assert.ok((s.match(/vinyl_\(/g) || []).length === 2 && Buffer.byteLength(s) < 16384 && !/\bfor\b|\bwhile\b/.test(s), id + ' ' + n); }); });
        assert.ok(require(A + 'mer_shaders').COVER.indexOf('vinyl_(p') > 0); let a = 0; for (let i = 0; i < 55; i++) a += Vn.turned(0, 33); assert.ok(Math.abs(a - 55 * 33 / 1800 * Vn.TURN) < 1e-9); assert.ok(Vn.turned(6.2, 200) < Vn.TURN && Vn.turned(1, -5) === 1 && Vn.turned(0, 9999) === Vn.turned(0, 200));
    },
    'it turns while the music plays and only where it is to be seen: not paused, not under a cover, not on another page'() {
        ALL.forEach((id) => {
            const v = {}, IF = 'de.bmw.infotainment.', d = { t: 1e9, spun: [] }; app.settings.forEach((x) => { v[x.key] = x.default; }); v.modeSport = id; v[FIRST[id]] = 'media';
            class Out extends EventEmitter { constructor() { super(); d.out = this; } start() {} stop() {} sheets() {} setPreload() {} testPattern() {} watchdog() {} hostMap() {} setShown(on) { this.shown = on; } state() { return { link: 'ready', target: 'shown', features: {} }; } apply(w) { this.view = w; return 0; } spin(a) { d.spun.push(a); return 1; } }
            const eng = new Engine({ log: quiet, settings: { get: (k) => v[k], set() {}, onChange() {} }, signals: null, dataDir: os.tmpdir(), Out, now: () => d.t, mapSocket: '/nonexistent/x' }), feed = (i, f, x) => eng._signal(IF + i, f, x); eng.started = d.t - 1e6; feed('checkcontrol.CheckControlMaster', 'basicList', []);
            const song = { title: 'X', artist: 'Y', pos: 3, len: 200, progress: 0.1, cover: null, playing: true }; eng.mer = { lend: () => ({ media: song, turn: null, limit: null }), stop() {}, start() {}, report() {}, carOff() {} }; eng._merOn = () => {};
            const go = (n) => { d.spun = []; for (let i = 0; i < n; i++) { d.t += 33; if (i % 3 === 0) { feed('vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: 3000 }); feed('vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 7000 }); feed('drivingexcitement.FES', 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: 1 }); } eng._tick(); } return d.spun.length; };
            go(60); assert.strictEqual(eng.design, id); assert.ok(go(30) >= 28, id + ' turns'); assert.ok(d.spun.every((a, i) => !i || Math.abs((a - d.spun[i - 1] + Vn.TURN) % Vn.TURN - 33 * Vn.PER_MS) < 1e-6), id + ' evenly');
            song.playing = false; go(3); assert.strictEqual(go(20), 0, id + ' paused'); song.playing = true; song.cover = { id: 1, image: { width: 2, height: 2, data: Buffer.alloc(16, 200) }, colors: { a: { h: 20, s: 1 }, b: { h: 200, s: 1 } } }; go(3); assert.strictEqual(go(20), 0, id + ' under a cover'); song.cover = null;
            if (id !== 'vista') { eng.simulateBc(); go(60); assert.strictEqual(go(20), 0, id + ' on another page'); } eng.map.stop(); eng.mer = null;
        });
    },
    'out.spin(): one message a layer that is to be seen, none while hidden'() {
        class Client extends EventEmitter { constructor() { super(); this.n = 0; this.got = []; Client.last = this; ['asset', 'text', 'font', 'value', 'effect'].forEach((k) => { this[k] = () => ++this.n; }); ['bind', 'link', 'set', 'setText', 'textStyle', 'connect', 'close', 'pixels'].forEach((k) => { this[k] = () => {}; }); } uniform(r, n, v) { if (n === 'u_spin') this.got.push(v[0]); } }
        const out = new ClusterOut({ log: quiet, now: () => 0, Client, theme: require(A + 'mt_msport') }); out.start(); assert.strictEqual(out.spin(1), 0); out.shown = true; assert.strictEqual(out.spin(1.23456), 1); out.hidden = ['song']; assert.strictEqual(out.spin(2), 0); assert.deepStrictEqual(Client.last.got, [1.235]);
    },
};
