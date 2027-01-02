'use strict';
/* Changing to another theme: what was drawn once is read back, the theme that shows goes on meanwhile, and both fit side by side. Node 8 compatible. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const EventEmitter = require('events');
require('./kit_path');
const A = '../apps/luma/';
const Store = require(A + 'mt_artstore');
const { ClusterOut, prepare, forget, bytesOf } = require(A + 'mt_cluster');
const { Engine } = require(A + 'mt_engine');
const Hud = require(A + 'mt_hud');
const F = require(A + 'mt_fonts');
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps', 'luma', 'app.json'), 'utf8'));
const B = require(A + 'mt_boomerang'), NEW = ['mwing', 'slant', 'gallery', 'id8drive', 'msport'].map((k) => require(A + 'mt_' + k));
const settings = (o) => { const v = {}; app.settings.forEach((s) => { v[s.key] = s.default; }); return Object.assign(v, o || {}); };
const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'luma-art-')), wait = async () => { for (let i = 0; i < 2000 && !Store.idle(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(Store.idle()); };
const quiet = { info() {}, warn(m) { throw new Error(m); }, error(m) { throw new Error(m); }, debug() {} };

/** What sheets() sends of a theme to the renderer: { sheet: pixels }. */
function sent(D, get) { const o = new ClusterOut({ log: quiet, theme: D }), got = {}; o.cr = { pixels: (ref, r, data) => { got[ref] = Buffer.from(data); } }; o.refs = new Proxy({}, { get: (t, k) => k }); o.sheets(get); return got; }

module.exports = {
    async 'kept on disk: the same to the last pixel, and nothing is drawn for it again; another version of the app starts afresh'() {
        const d = folder(), v = settings(), get = (k) => v[k];
        try {
            for (const D of [B, NEW[0], NEW[4]]) {
                forget(); assert.ok(Store.open(d, 'aaaaaaaaaaaa1')); const first = sent(D, get); await wait(); forget(); assert.ok(Object.keys(first).length > 4);
                const art = Object.assign({}, D.art), painted = D.painted, steps = D.paintSteps; let second;
                try { Object.keys(art).forEach((k) => { D.art[k] = () => { throw new Error('drawn again: ' + k); }; }); D.painted = D.paintSteps = () => { throw new Error('painted again'); }; prepare(D, get).forEach((s) => s()); forget(); second = sent(D, get); } finally { Object.assign(D.art, art); D.painted = painted; D.paintSteps = steps; }
                assert.deepStrictEqual(Object.keys(second).sort(), Object.keys(first).sort()); Object.keys(first).forEach((k) => assert.ok(first[k].equals(second[k]), D.id + ' ' + k));
            }
            const files = fs.readdirSync(path.join(d, 'art')); assert.ok(files.length > 10 && files.every((f) => /\.z$/.test(f)));
            Store.open(d, 'bbbbbbbbbbbb1'); assert.strictEqual(fs.readdirSync(path.join(d, 'art')).length, 0, 'the old ones are gone');
        } finally { Store.close(); forget(); }
    },
    async 'a file that is cut short is drawn again, a folder that cannot be written does no harm'() {
        const d = folder(); Store.open(d, 'cccccccccccc1'); Store.put('x', Buffer.alloc(5000, 7)); await wait(); assert.ok(Store.get('x').equals(Buffer.alloc(5000, 7)));
        const f = path.join(d, 'art', fs.readdirSync(path.join(d, 'art'))[0]); fs.writeFileSync(f, fs.readFileSync(f).slice(0, 9)); assert.strictEqual(Store.get('x'), null); assert.strictEqual(Store.has('x'), false);
        const file = path.join(d, 'file'); fs.writeFileSync(file, 'x'); assert.strictEqual(Store.open(file, 'dddddddddddd1'), false); Store.put('y', Buffer.alloc(9)); assert.strictEqual(Store.get('y'), null); Store.close();
        assert.ok(Store.stampOf(path.join(__dirname, A)).length === 32);
    },
    'from each newer theme to iD7 Track and back both have room, also with the head-up display on; if need be the old one goes on without its lights'() {
        const hud = Hud.make(Hud.placeOf(() => undefined)), v = settings(), get = (k) => v[k], sig = { speedMph: 20, rpm: 1500, ePowerPct: 10, fuelPct: 50, oilTempF: 200, coolantTempF: 190, boostPsi: 1, battSocPct: 50, gear: 'D3', ambientF: 50, fuelRangeMi: 200, media: null, turn: null, limit: { value: 45, us: true } };
        NEW.map((D) => [D, B]).concat(NEW.map((D) => [B, D])).forEach((pair) => [null, hud].forEach((beside) => {
            const D = pair[0], next = pair[1];
            const view = D === B ? { hide: ['shadeL', 'shadeR', 'stripMid', 'stripEnd', 'note', 'shift', 'sign'], texts: { speed: { text: '20' }, gear: { text: 'D' }, gearNo: { text: '3' }, mph: { text: 'mph' }, Lb0: { text: '30' }, Lb1: { text: '31' }, Rb0: { text: '30' }, Rb1: { text: '31' } } } : D.build({ signals: sig, page: get(D.id + 'Center') || 'bars', title: null, clock: { h: 5, m: 5 }, demo: false, night: false, fresh: false, get }), o = new ClusterOut({ log: quiet, theme: D }), gone = [];
            o.cr = { drop: (r) => gone.push(r) }; o.link = 'ready'; o.target = 'shown'; o.shown = true; o.hidden = view.hide; D.EFFECTS.concat(D.TEXTS).forEach((l) => { o.refs[l.name] = l.name; }); D.EFFECTS.forEach((e) => { if (e.sheet) o.refs['sheet:' + e.sheet] = 'sheet:' + e.sheet; }); Object.keys(D.FACES).forEach((k) => { o.refs['atlas:' + D.FACES[k].name] = 'atlas'; o.refs['font:' + D.FACES[k].name] = 'font'; }); D.TEXTS.forEach((t) => { o.sent[t.name] = { text: view.texts[t.name] ? view.texts[t.name].text : '' }; });
            assert.strictEqual(o.retire(next, beside), true, D.id + ' to ' + next.id + (beside ? ' with' : ' without'));
            const left = D.EFFECTS.filter((e) => o.refs[e.name]), texts = D.TEXTS.filter((t) => o.refs[t.name]); ['speed', 'gear'].forEach((n) => assert.ok(o.refs[n], D.id + ' ' + n)); D.EFFECTS.filter((e) => !e.z && view.hide.indexOf(e.name) < 0).forEach((e) => assert.ok(o.refs[e.name], 'the ground ' + e.name)); left.forEach((e) => { if (e.sheet) assert.ok(o.refs['sheet:' + e.sheet], e.name); });
            assert.ok(left.length + texts.length + next.EFFECTS.length + next.TEXTS.length + (beside ? beside.EFFECTS.length + beside.TEXTS.length : 0) <= 96, D.id); assert.ok((bytesOf(D, left, texts) + bytesOf(next) + (beside ? bytesOf(beside) : 0)) * 2 <= 16 * 1048576, D.id);
            // a layer goes before what it draws from, or the renderer refuses
            const last = gone.map((g, i) => (/^(sheet|picture|font|atlas)/.test(g) ? -1 : i)).reduce((a, b) => Math.max(a, b), -1), firstAsset = gone.findIndex((g) => /^(sheet|picture|font|atlas)/.test(g)); assert.ok(firstAsset < 0 || firstAsset > last);
        }));
    },
    'iD7 Track\'s light letters: every figure and unit it writes is among them'() {
        const few = B.FACES.r; '0123456789% charging% electricmpg mi mph -- – °F psi 1:24 km/h PM AM'.split('').forEach((c) => assert.ok(F.covers(few, c), c)); assert.ok(few.w * few.h < F.narrowlight.w * F.narrowlight.h / 2);
    },
    'while the next theme is drawn the one that shows goes on; then the next one takes over'() {
        class Out extends EventEmitter { constructor(o) { super(); this.theme = o.theme; this.shown = false; this.n = 0; } start() {} stop() {} sheets() {} setPreload() {} testPattern() {} watchdog() {} setShown(on) { this.shown = !!on; } state() { return { link: 'ready', target: this.shown ? 'shown' : 'idle', layerError: '', quarantine: '' }; } apply(x) { if (x !== this.last) this.n++; this.last = x; return 0; } }
        const v = settings({ modeSport: 'mwing' }), P = 'de.bmw.infotainment.'; let t = 1e9; const eng = new Engine({ log: quiet, settings: { get: (k) => v[k], set() {}, onChange() {} }, signals: null, dataDir: os.tmpdir(), Out, now: () => t }); eng.started = t; let kmh = 30;
        const run = (n) => { for (let i = 0; i < n; i++) { kmh += 0.3; eng._signal(P + 'vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: Math.round(kmh / 0.015625) }); eng._signal(P + 'vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 7200 }); t += 50; eng._tick(); } };
        eng._signal(P + 'drivingexcitement.FES', 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: 1 }); eng._signal(P + 'checkcontrol.CheckControlMaster', 'basicList', []); run(60); assert.ok(eng.out.shown);
        const was = B.paintSteps, slow = () => { const a = Date.now(); while (Date.now() - a < 30); }; forget(); B.paintSteps = () => [slow, slow, slow, slow, slow];
        try { v.modeSport = 'boomerang'; const old = eng.out, n = old.n; run(1); assert.strictEqual(eng.design, 'mwing'); run(4); assert.strictEqual(eng.design, 'mwing'); assert.ok(eng.out === old && old.shown && old.n >= n + 4, 'its needles run'); run(60); assert.strictEqual(eng.design, 'boomerang'); assert.ok(eng.out.shown); v.modeSport = 'mwing'; run(3); assert.strictEqual(eng.design, 'mwing', 'drawn already: at once'); } finally { B.paintSteps = was; eng.map.stop(); }
    },
};
