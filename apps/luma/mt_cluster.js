'use strict';
/**
 * mt_cluster.js - the Ring, Apex, Vista, iD7 Track and iD8 Road View designs on the cluster through cluster-render (target `panel`, 1920 x 720). Node 8.
 *
 *   const out = new ClusterOut({ log, now, theme });   theme: mt_ring.js (the default), mt_apex.js, mt_vista.js, mt_boomerang.js or mt_mwing.js
 *   out.start()                 connect; assets, fonts and every layer are made hidden at once (the client
 *                               sends them when the socket opens, text once the service says it takes text)
 *   out.apply(view)             send what changed since the last view (uniforms, strings, colours, places)
 *   out.setShown(on)            every layer visible or hidden in one go (cluster-render flushes a target's
 *                               changes together, so the theme appears and goes whole)
 *   out.setPreload(on)          keep the scene loaded while hidden (instant return; iDrive 7)
 *   out.sheets(get)             draw the static art, once a connection
 *   out.watchdog(on)            re-arm the fade the KOMBI plays if the app stops (no effect if it plays none)
 *   out.testPattern(on)         the calibration pattern alone
 *   out.hostMap(slot)           the live phone map drawn under the theme in slot { x, y, w, h, src or whole, layout } (null: not);
 *                               out.mapLive says when cluster-render does
 *   out.stop()                  close: the service drops every layer and asset at once
 *   out.state()                 { link, target, holder, quarantine, layerError, errors, features, budget, layers }
 *
 * Events: 'change' whenever the state above changes.
 */
const EventEmitter = require('events');
const C = require('./mt_config');
const Store = require('./mt_artstore');
const F = require('./mt_fonts');
const SH = require('./mt_ring_shaders');
const Ring = require('./mt_ring');

/**
 * What is drawn comes from a theme, mt_ring.js, mt_apex.js, mt_vista.js, mt_boomerang.js or mt_mwing.js: its layers (EFFECTS, TEXTS), FACES (name -> face), shaders(), the size of an
 * effect's sheet (R8, or RGBA with `rgba`), and `art` (sheet name -> a function drawing it). Vista also has PICTURES (RGBA, `painted()` once a
 * connection, others with a view) and text layers that get their place and size with their string.
 */
let ClusterRender = null;
try { ClusterRender = require('./cluster_render_client').ClusterRender; } catch (e) { /* tested without it */ }
/** A design that asks for the phone's map in the large size (theme.wide) needs the newer client, the one Horizon has. */
const wideClient = () => { try { return require('./mer_client').ClusterRender; } catch (e) { return ClusterRender; } };

const EPS = 1e-4;
const sameNums = (a, b) => {
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > EPS) return false;
    return true;
};
/**
 * Layers whose errors do not stop the theme: the text layers (a refused glyph write hides one label until its
 * string changes) and the parked test pattern (it is not the theme).
 */
const minorOf = (theme) => { const m = { test: true }; theme.TEXTS.forEach((t) => { m[t.name] = true; }); return m; };

/** Uniform type for an array uniform (u_dst, u_src, u_lines: vec4 arrays). */
const ARRAY_TYPE = { u_dst: 'vec4', u_src: 'vec4', u_lines: 'vec4' };
/** The background's windows onto BMW's drawing: the test pattern outlines them where they are. */
const WINDOWS = ['u_gearWin', 'u_holdWin', 'u_parkWin'];

/** The still art as last drawn, of each sheet of each design (theme.KEEP of them, or one): coming back to a design or a widget draws nothing again. Never written to after. */
const drawn = {};
function sheetData(theme, name, key, get) {
    const id = (theme.id || 'ring') + ' ' + name;
    const L = drawn[id] || (drawn[id] = []), was = L.filter((d) => d.key === key)[0]; if (was) return was.data;
    const keep = id + ' ' + key, had = Store.get(keep), data = had || theme.art[name](get).data; if (!had) Store.put(keep, data);
    L.unshift({ key, data }); L.length = Math.min(L.length, theme.KEEP || 1);
    return L[0].data;
}
/** A design's pictures (theme.painted), as they were last drawn: { name: pixels }. */
const pictured = {};
function paintedData(theme, key, get) {
    const id = theme.id || 'ring', was = pictured[id]; if (was && was.key === key) return was.data;
    const keep = id + ' pictures ' + key, list = keep + ' names', names = Store.get(list); let data = null;
    if (names) { data = {}; names.toString().split(',').filter((n) => n).forEach((n) => { const b = data && Store.get(keep + ' ' + n); if (b) data[n] = b; else data = null; }); }
    if (!data) { const P = theme.painted(get); data = {}; Object.keys(P).forEach((n) => { if (P[n]) data[n] = P[n]; }); const all = Object.keys(data); all.forEach((n) => Store.put(keep + ' ' + n, data[n])); if (all.every((n) => data[n] instanceof Uint8Array)) Store.put(list, Buffer.from(all.join() || ',')); }
    pictured[id] = { key, data }; return data;
}
/** The pieces its art is drawn from: none, where all of it has been drawn before. */
function pieces(theme, get) {
    if (!theme.paintSteps) return [];
    const id = theme.id || 'ring', own = theme.artKeys || {}, whole = theme.artKey ? theme.artKey(get) : 'drawn', paint = theme.PICTURES && theme.painted ? theme.paintKey(get) : null;
    const there = Object.keys(theme.art).every((k) => { const key = own[k] ? own[k](get) : whole, n = id + ' ' + k; return (drawn[n] || []).some((d) => d.key === key) || Store.has(n + ' ' + key); });
    return there && (paint === null || (pictured[id] && pictured[id].key === paint) || Store.has(id + ' pictures ' + paint + ' names')) ? [] : theme.paintSteps(get);
}
/** What a design needs before its first picture, in steps that can wait for a quiet moment: fonts, pictures, sheets. */
function prepare(theme, get) {
    const steps = Object.keys(theme.FACES).map((k) => () => theme.FACES[k].pixels()), own = theme.artKeys || {};
    return steps.concat(pieces(theme, get), theme.PICTURES && theme.painted ? [() => paintedData(theme, theme.paintKey(get), get)] : [],
        Object.keys(theme.art).map((k) => () => sheetData(theme, k, own[k] ? own[k](get) : theme.artKey ? theme.artKey(get) : 'drawn', get)));
}
/** The art of the widgets the BC button can bring next, in steps too: then a press only has to send it. */
function ahead(theme, get) {
    return (theme.next ? theme.next(get) : []).map((n) => () => sheetData(theme, n[0], theme.artKeys[n[0]](n[1]), n[1]));
}
/** The texts that must not stand still on the cluster if Luma hangs. */
const LIVE_TEXTS = ['speed', 'gear', 'gearNo', 'rpm'];

const NUMBER = /^[-–+]?\s?\d[\d.,]*(\s?[a-zA-Z%°]{1,4})?$/;      // '2,150', '8.4 psi', '–18 %'

/** Every sheet of a design, once, as the first layer that has it says; `also`: further sheets of a layer, { uniform: sheet }. */
function sheetsOf(t) { const seen = {}, out = []; t.EFFECTS.forEach((e) => [e.sheet].concat(Object.keys(e.also || {}).map((u) => e.also[u])).forEach((k) => { if (k && !seen[k]) { seen[k] = 1; out.push(k === e.sheet ? e : Object.assign({}, e, { sheet: k })); } })); return out; }
/** What these of its layers draw from: { sheets, pictures, faces }. */
function needs(t, effects, texts) {
    const o = { sheets: {}, pictures: {}, faces: {} };
    effects.forEach((e) => { [e.sheet].concat(Object.keys(e.also || {}).map((u) => e.also[u])).forEach((k) => { if (k) o.sheets[k] = 1; }); Object.keys(e.pictures || {}).forEach((u) => { o.pictures[e.pictures[u]] = 1; }); if (e.atlas) o.faces[e.atlas] = 1; });
    texts.forEach((l) => { o.faces[l.face] = 1; }); return o;
}
/** What a design's pictures take in the service's memory, once; effects, texts: with only these layers left. */
function bytesOf(t, effects, texts) {
    let n = 0; const o = effects ? needs(t, effects, texts) : null;
    sheetsOf(t).forEach((e) => { if (o && !o.sheets[e.sheet]) return; const s = t.sheetSize(e); n += s.w * s.h * (e.rgba ? 4 : 1); });
    Object.keys(t.PICTURES || {}).forEach((k) => { if (!o || o.pictures[k]) n += t.PICTURES[k].w * t.PICTURES[k].h * 4; });
    Object.keys(t.FACES).forEach((k) => { if (!o || o.faces[k]) n += t.FACES[k].w * t.FACES[k].h; });
    return n;
}


const T_TEXT = 400, T_SETTLE = 700, T_AGAIN = 10000;      // a map placed again: how long a word from the service may take; one refused: when it is asked for again

class ClusterOut extends EventEmitter {
    constructor(o) {
        super();
        this.log = o.log;
        this.now = o.now || Date.now;
        this.socket = o.socket || C.RENDERER.socket;
        this.theme = o.theme || Ring;
        this.place = this.theme.target || C.PANEL.target;      // the cluster, or the head-up display (mt_hud.js)
        this.Client = o.Client || (this.theme.wide ? wideClient() : ClusterRender);
        this.minor = minorOf(this.theme);
        this.cr = null;
        this.reset();
    }
    reset() {
        this.link = 'off';
        this.target = 'idle'; this.holder = ''; this.targetReason = '';
        this.quarantine = '';
        this.layerError = '';
        this.effectErrors = {};  // effect layer name -> the service's reason, while it is in error
        this.refusal = '';       // an op the service refused for an effect layer, an asset or a font (until reconnect)
        this.turnedDown = {};    // text layers the service had no room for: name -> { at, wait }
        this.errors = [];
        this.features = {};
        this.budget = null;
        this.layerStates = {};
        this.refs = {};          // name -> ref
        this.names = {};         // ref -> name
        this.sent = {};          // name -> { uniform: numbers } / { text, color, x }
        this.shown = false;
        this.preload = false;
        this.test = false;
        this.aliveAnim = 0; this.glides = {};
        this.connectAt = 0;
        this.paintKey = null; this.pictureKeys = {};      // the pictures this connection has
        this.sheetKeys = {};
        this.sheetKey = '';      // the art this connection's sheets hold (a new one's are empty)
        this.textAnims = {};
        this.bare = {};          // lettering whose fade was ended for a new colour: since when
        this.textArmAt = this.restArmAt = 0;
        this.retired = false;
        this.hidden = [];        // layers with nothing to draw in this view: they cost nothing then
        this.lastView = null;    // the view last sent
        this.lastBase = null;    // and the one it is a variation of (view.base)
        this.follow = {};        // the theme's shared values: name -> { ref, v, on: { layer: true } }
        this.staying = null;     // a ground that waits for the next one: _stay()
        this.paintJob = null;
        this.held = false;       // a number of it still waits to be written
        this.hosted = null;      // the map slot asked for
        this.mapLive = false;    // cluster-render draws the map there now
        this.mapHeld = false;    // it is ours, drawn or kept hidden
        this.mapSeen = true;
        this.hostRefused = null;    // when it was refused: asked for again after a while
        this.hostSaid = '';         // what the service last said of it: 'live', or why not
        this.hostAt = null; this.unhostAt = null;
        this.fps = C.MAP_FPS;       // the map's pictures a second now
    }

    start() {
        if (this.cr) return;
        if (!this.Client) { this.link = 'unsupported'; this.emit('change'); return; }
        this.reset();
        const cr = this.cr = new this.Client(C.RENDERER.app, this.socket);
        this.link = 'connecting';
        this.connectAt = this.now();
        cr.on('ready', () => {
            this.link = 'ready';
            this.downLogged = false;
            this.features = { text: !!cr.texts, values: !!cr.values, preload: !!cr.preload, hostMap: !!cr.hostLayers, cutout: !!cr.cuts, backend: cr.backend, targets: cr.targets };
            if (!cr.texts) {
                // without text layers the panels and labels would be missing: never show half a theme
                this._err('hello', 'this cluster-render has no text layers: update cluster-render to 0.9.0 or newer');
                this.link = 'unsupported';
            }
            this.log.info('cluster-render ready: ' + JSON.stringify(this.features));
            this.emit('change');
        });
        cr.on('disconnected', () => {
            this.link = 'connecting'; this.target = 'idle'; this.connectAt = this.now();
            // the client makes every layer again: their errors and refusals are judged afresh
            this.effectErrors = {}; this.refusal = ''; this._layerError();
            this.mapLive = this.mapHeld = false; this.hostRefused = null; this.hostSaid = ''; this.hostAt = this.unhostAt = null;
            this.log.warn('cluster-render connection lost: reconnecting');
            this.emit('change');
        });
        cr.on('layer', (ref, state, reason) => {
            const name = this.names[ref] || String(ref);
            const was = this.layerStates[name];
            this.layerStates[name] = { state, reason: reason || '' };
            if (state === 'error') {
                if (!was || was.state !== 'error' || was.reason !== (reason || '')) this._err('layer ' + name, reason || 'refused by the renderer');
                // a text layer in error is hidden by the service until its string or style changes (a refused glyph
                // write): a missing label, never a reason to give up the theme. An effect layer in error is.
                if (!this.minor[name]) this.effectErrors[name] = reason || 'error';
            } else if (this.effectErrors[name]) {
                delete this.effectErrors[name];
                this.log.info('cluster-render: layer ' + name + ' recovered (' + state + ')');
            }
            this._layerError();
            this.emit('change');
        });
        cr.on('target', (name, state, holder, reason) => {
            if (name !== this.place) return;
            this.target = state; this.holder = holder || ''; this.targetReason = reason || '';
            this.emit('change');
        });
        cr.on('hosting', (target, ev) => {
            if (target !== 'map') return;
            this.hostSaid = ev && ev.state === 'live' ? 'live' : (ev && ev.reason) || 'waiting';
            this.mapHeld = !!this.hosted && this.hostSaid === 'live';
            const live = this.mapHeld && this.mapSeen;
            if (live !== this.mapLive) { this.mapLive = live; this.log.info('map slot ' + (live ? 'live' : 'waiting' + (ev && ev.reason ? ': ' + ev.reason : ''))); this.emit('change'); }
        });
        cr.on('status', (text) => this.emit('account', text));
        cr.on('quarantine', (reason) => { this.quarantine = reason || ''; this.emit('change'); });
        cr.on('budget', (cap, max, reason) => { this.budget = { cap, max, reason }; });
        cr.on('refused', (op, ref, reason) => {
            const name = this.names[ref] || '';
            if (op === 'host') { this.hosted = null; this.mapLive = this.mapHeld = false; this.hostRefused = this.now(); this.hostSaid = 'refused: ' + (reason || ''); }   // no slot: Tires / This Trip stays
            this._err(op + (name ? ' ' + name : ''), reason);
            if (op === 'layer' && this.theme.TEXTS.some((t) => t.name === name) && this.refs[name] === ref) { const q = this.turnedDown[name] || (this.turnedDown[name] = { wait: T_TEXT }); q.at = this.now(); }
            if (/not supported on this car/.test(reason || '')) this.link = 'unsupported';
            // an effect layer, its sheet or a font the service would not make: the theme would be incomplete
            if ((op === 'layer' || op === 'bind' || op === 'asset' || op === 'uniform' || op === 'font') && name && !this.minor[name]) {
                this.refusal = name + ': ' + (reason || op + ' refused');
                this._layerError();
            }
            this.emit('change');
        });
        this._build();
        cr.connect();
    }

    stop() {
        if (this.cr) { try { this.cr.close(); } catch (e) { /* closing anyway */ } }
        this.cr = null;
        const errs = this.errors;
        this.reset();
        this.errors = errs;
        this.emit('change');
    }

    /**
     * Another design takes over: this one stands still and keeps only what is to be seen, if the service has room for both
     * (96 layers, 32 assets, 16 MiB of pixels, which count twice; docs/RESEARCH.md). false: no room, or nothing shows.
     */
    retire(next, beside) {
        const t = this.theme, seen = (l) => this.hidden.indexOf(l.name) < 0;
        if (!this.cr || !this.shown || this.link !== 'ready' || this.target !== 'shown' || t.EFFECTS.length === 0) return false;
        const full = t.TEXTS.filter((l) => seen(l) && this.sent[l.name] && this.sent[l.name].text); let effects = t.EFFECTS.filter(seen);
        // what only hidden layers draw from goes with them: counted without it
        const taken = (beside ? beside.EFFECTS.length + beside.TEXTS.length : 0) + next.TEXTS.length + next.EFFECTS.length, room = () => 95 - taken - effects.length, tight = () => (bytesOf(t, effects, full) + bytesOf(next) + (beside ? bytesOf(beside) : 0)) * 2 > 15.8 * 1048576;
        // no room: for this moment without its lights and small gauges, rather than with BMW's cluster in between. Then the last ones named of its texts, rows and labels
        if (room() < Math.min(full.length, 8) || tight()) effects = effects.filter((e) => !(e.z > 0 && e.z <= 8));
        if (room() < Math.min(full.length, 5) || tight()) return false;
        full.length = Math.min(full.length, room());
        this.retired = true;
        t.TEXTS.concat(t.EFFECTS).forEach((l) => { if (full.indexOf(l) < 0 && effects.indexOf(l) < 0 && this.refs[l.name]) { this.cr.drop(this.refs[l.name]); delete this.refs[l.name]; delete this.textAnims[l.name]; if (this.sent[l.name]) this.sent[l.name].text = ''; } });
        const left = needs(t, effects, full), gone = (k) => { if (this.refs[k]) { this.cr.drop(this.refs[k]); delete this.refs[k]; } };
        Object.keys(t.FACES).forEach((k) => { if (!left.faces[k]) { const f = t.FACES[k].name; gone('font:' + f); gone('atlas:' + f); } }); sheetsOf(t).forEach((e) => { if (!left.sheets[e.sheet]) gone('sheet:' + e.sheet); }); Object.keys(t.PICTURES || {}).forEach((k) => { if (!left.pictures[k]) gone('picture:' + k); });
        return true;
    }

    /** The first effect layer in error, or a refusal: the guard's layerError (cleared when the layer recovers). */
    _layerError() {
        const k = Object.keys(this.effectErrors);
        this.layerError = this.refusal || (k.length ? k[0] + ': ' + this.effectErrors[k[0]] : '');
    }

    _err(what, reason) {
        const e = { at: this.now(), what, reason: String(reason || '') };
        this.errors.push(e);
        if (this.errors.length > 20) this.errors.shift();
        this.log.warn('cluster-render: ' + what + ': ' + e.reason);
    }

    /** Assets, fonts, the watchdog value and every layer, all hidden. */
    _build() {
        const cr = this.cr, target = this.place;
        const add = (name, ref) => { this.refs[name] = ref; this.names[ref] = name; return ref; };
        // fonts: the distance-field atlas (bilinear: a field must be filtered)
        const atlas = (face) => {
            const a = add('atlas:' + face.name, cr.asset({ target, format: 'r8', w: face.w, h: face.h, sampling: 'bilinear' }));
            cr.pixels(a, null, face.pixels());
            const f = add('font:' + face.name, cr.font(a, { line: face.line, glyphs: F.glyphTable(face), kerning: F.kerningTable(face), sdf: face.sdf }));
            return { asset: a, font: f };
        };
        const theme = this.theme, faces = {};
        this.fontRef = {};
        Object.keys(theme.FACES).forEach((k) => { faces[k] = atlas(theme.FACES[k]); this.fontRef[k] = faces[k].font; });
        // sheets (filled by sheets())
        sheetsOf(theme).forEach((e) => {
            const size = theme.sheetSize(e);
            add('sheet:' + e.sheet, cr.asset({ target, format: e.rgba ? 'rgba8' : 'r8', w: size.w, h: size.h, sampling: e.rgba || e.exact ? 'nearest' : 'bilinear' }));
        });
        Object.keys(theme.PICTURES || {}).forEach((k) => {
            const p = theme.PICTURES[k];
            add('picture:' + k, cr.asset({ target, format: 'rgba8', w: p.w, h: p.h, sampling: p.exact ? 'nearest' : 'bilinear' }));
        });
        // the watchdog: one shared value every layer's u_alive follows; its own value 1
        this.alive = add('value:alive', cr.value({ target, type: 'float', v: 1 }));
        Object.keys(theme.SHARED || {}).forEach((k) => { this.follow[k] = { ref: add('value:' + k, cr.value({ target, type: 'float', v: theme.SHARED[k] })), v: null, on: {} }; });
        const shaders = theme.shaders();
        theme.EFFECTS.forEach((e) => {
            const r = e.rect;
            const ref = add(e.name, cr.effect({ target, klass: 'content', z: e.z, x: r.x, y: r.y + (e.dy || 0), w: r.w, h: r.h, visible: false, fs: shaders[e.shader],
                // while the theme shows, the map's video leaves the gauges room on the link to the cluster (an older service ignores it)
                others_fps: this.theme.target ? undefined : C.MAP_FPS }));
            cr.uniform(ref, 'u_rect', [r.x, r.y, r.w, r.h].map((v) => Math.round(v * 100) / 100));
            cr.uniform(ref, 'u_alive', [1]);
            cr.uniform(ref, 'u_bright', [1]);
            if (e.sheet) cr.bind(ref, 'u_sheet', this.refs['sheet:' + e.sheet]);
            Object.keys(e.also || {}).forEach((u) => cr.bind(ref, u, this.refs['sheet:' + e.also[u]]));
            if (e.atlas) cr.bind(ref, 'u_atlas', faces[e.atlas].asset);
            Object.keys(e.pictures || {}).forEach((u) => cr.bind(ref, u, this.refs['picture:' + e.pictures[u]]));
            if (this.alive) cr.link(ref, 'u_alive', this.alive);
        });
        theme.TEXTS.forEach((t) => this._text(t));
    }

    _text(t) {
        const r = t.rect, ref = this.cr.text({ target: this.place, klass: 'content', z: t.z || 30, x: r.x, y: r.y, w: r.w, h: r.h, visible: false,
            font: this.fontRef[t.face], max: t.max, align: t.align, spacing: t.spacing, size: Math.round(t.psize * 100) / 100, color: [1, 1, 1, 1], text: '' });
        this.refs[t.name] = ref; this.names[ref] = t.name;
        if (!ref) this._err('text ' + t.name, 'the client refused the text layer');
    }
    /**
     * A text layer the service had no room for is made again a moment later. While one design takes over from another both have layers, and other apps have theirs (96 in all): the last
     * ones named were refused, and their words stayed away for good (iD8 Sport's setup in a 530e, January 2027).
     */
    _again(now) {
        const names = Object.keys(this.turnedDown); if (!names.length || this.retired) return;
        const T = this.theme.TEXTS.filter((t) => { const q = this.turnedDown[t.name]; return q && q.at !== null && (now - q.at >= q.wait || now < q.at); }); if (!T.length) return;
        T.forEach((t) => {
            const q = this.turnedDown[t.name]; q.at = null; q.wait = Math.min(q.wait * 2, 8000); this.cr.drop(this.refs[t.name]);
            delete this.names[this.refs[t.name]]; delete this.sent[t.name]; delete this.sent['vis:' + t.name]; delete this.textAnims[t.name]; delete this.bare[t.name]; this._text(t);
        });
        this.held = true; this._visibility();
    }

    /** Whether sheets() has something to draw. */
    stale(get) {
        const g = get || (() => undefined), t = this.theme;
        return !!this.cr && ((!!t.PICTURES && this.paintKey !== t.paintKey(g)) || this.sheetKey !== (t.artKey ? t.artKey(g) : 'drawn'));
    }
    /**
     * Draws and sends the static art, once a connection, and again when the chosen gauges or cards change. get: the settings. While the
     * theme shows, one piece a call once a piece took more than artStepMs: a head unit is ten times slower than a computer, and all of them
     * at once would hold up the needles, the speed and the watchdog, so that BMW's cluster flashed up at every change of a widget.
     */
    sheets(get) {
        const g = get || (() => undefined), key = this.theme.artKey ? this.theme.artKey(g) : 'drawn';
        if (!this.cr) return;
        const from = Date.now(), enough = () => this.shown && Date.now() - from >= C.TIMING.artStepMs;
        const paint = this.theme.PICTURES ? this.theme.paintKey(g) : null;
        if (paint !== null && this.paintKey !== paint) {
            // each part by itself first (a design keeps what it has drawn): then they are there to be sent together
            if (this.shown && this.theme.paintSteps) {
                if (!this.paintJob || this.paintJob.key !== paint) this.paintJob = { key: paint, steps: pieces(this.theme, g) };
                while (this.paintJob.steps.length) { this.paintJob.steps.shift()(); if (enough()) return; }
            }
            const P = this.theme.PICTURES, done = paintedData(this.theme, paint, g);
            // a layer waits until all its pictures are there: one that comes later starts black
            Object.keys(P).forEach((k) => { if (done[k] || this.paintKey === null) this.cr.pixels(this.refs['picture:' + k], null, done[k] || Buffer.alloc(P[k].w * P[k].h * 4)); });
            this.paintKey = paint; this.paintJob = null;
            if (enough()) return;
        }
        if (this.sheetKey === key) return;
        // a theme that says which of its sheets a choice changes (artKeys) has only those drawn and sent again
        const own = this.theme.artKeys || {}, todo = Object.keys(this.theme.art).filter((k) => this.sheetKeys[k] !== (own[k] ? own[k](g) : key));
        for (let i = 0; i < todo.length; i++) {
            const k = todo[i], now = own[k] ? own[k](g) : key;
            this.cr.pixels(this.refs['sheet:' + k], null, sheetData(this.theme, k, now, get));
            this.sheetKeys[k] = now;
            if (i + 1 < todo.length && enough()) return;
        }
        this.sheetKey = key;     // only once sent: a draw that throws is tried again next time
    }

    /** Sends what changed in view (mt_ring.build(); never changed after it is handed over). Returns the number of messages sent. */
    apply(view) {
        if (this.cr) this._again(this.now());
        if (!this.cr || this.retired || (view === this.lastView && !this.held)) return 0;
        // the renderer has not taken what was sent before: this picture waits, and the next one that goes is the newest, not the oldest
        if (this.shown && this.cr.sock && this.cr.sock.bufferSize > 32768) return 0;
        if (!this.cr) return 0;      // the engine hands out the same view while nothing changes
        // a view that says what it changes of one that was sent whole: only that is looked at
        const part = !!view.base && view.base === this.lastBase && !this.held && !this.staying;
        this.lastView = view; this.lastBase = view.base || view;
        let n = this._follow(view.shared);
        const U = view.uniforms;
        (part ? view.only : Object.keys(U)).forEach((layer) => {
            const ref = this.refs[layer];
            if (!ref) return;
            const sent = this.sent[layer] || (this.sent[layer] = {});
            const u = U[layer];
            Object.keys(u).forEach((name) => {
                if (sent[name] === u[name] || sameNums(sent[name], u[name]) || this._follows(view.shared, layer, name)) return;
                sent[name] = u[name];
                const type = ARRAY_TYPE[name];
                this.cr.uniform(ref, name, u[name], type ? { type } : undefined);
                n++;
            });
        });
        if (part) return n;
        const hide = (view.hide || []).join(); if (hide !== this.hidden.toString()) { this._stay(view.hide || []); this.hidden = view.hide || []; this._visibility(); n++; }
        if (this.staying) { if (this._there()) { this.staying = null; this._visibility(); n++; } }
        // a picture that came with the view (the song's cover); 0: none, the one there is not drawn
        Object.keys(view.pictures || {}).forEach((k) => {
            const p = view.pictures[k];
            if (this.paintKey === null || !p.key || this.pictureKeys[k] === p.key) return;
            this.pictureKeys[k] = p.key;
            this.cr.pixels(this.refs['picture:' + k], null, p.make()); n++;
        });
        // the test pattern's boxes follow the windows
        if (this.refs.test && U.bg) n += this._testWindows(U.bg);
        // effect layers that move (the ring and the right wing)
        Object.keys(view.move || {}).forEach((layer) => {
            const key = 'x:' + layer;
            if (this.sent[key] === view.move[layer] || !this.refs[layer]) return;
            this.sent[key] = view.move[layer];
            this.cr.set(this.refs[layer], { x: view.move[layer] });
            n++;
        });
        const T = view.texts, FACES = this.theme.FACES, now = this.now(); this.held = !!this.staying;
        this.theme.TEXTS.forEach((spec) => {
            const want = T[spec.name];
            const ref = this.refs[spec.name];
            if (!want || !ref) return;
            const sent = this.sent[spec.name] || (this.sent[spec.name] = {});
            const text = F.covers(FACES[spec.face], want.text) ? want.text : F.fit(FACES[spec.face], want.text);
            const came = !!text && !sent.text;
            if (sent.text !== text && this._waits(spec.name, sent, want, text, now)) { this.held = true; return; }
            if (sent.text !== text) sent.at = now;
            if (sent.text !== text) { this.cr.setText(ref, text); sent.text = text; n++; }
            if (!sameNums(sent.color, want.color)) {
                // a 530e went on showing the colour of a fade that was only replaced (a low tire's figure stayed gray): the fade is ended first, and a new one comes with the next arm
                if (this.textAnims[spec.name]) { this.cr.stop(ref, this.textAnims[spec.name]); this.textAnims[spec.name] = 0; this.bare[spec.name] = now; n++; }
                this.cr.textStyle(ref, { color: want.color.map((c) => Math.round(c * 1000) / 1000) });
                sent.color = want.color.slice(); n++;
            }
            if (typeof want.x === 'number' && sent.x !== want.x) {
                const w = spec.rect.w, x = spec.align === 'right' ? want.x - w : spec.align === 'center' ? want.x - w / 2 : want.x;
                this.cr.set(ref, { x: Math.round(x) });
                sent.x = want.x; n++;
            }
            if (typeof want.y === 'number' && sent.y !== want.y) { this.cr.set(ref, { y: want.y }); sent.y = want.y; n++; }
            if (typeof want.size === 'number' && sent.size !== want.size) { this.cr.textStyle(ref, { size: want.size }); sent.size = want.size; n++; }
            // only lettering that is there has a fade: one that comes gets its own at once, one that goes gives it up
            if (came && this.aliveAnim && !this.textAnims[spec.name]) { this._armText(spec.name); n++; }
            else if (!text && this.textAnims[spec.name]) { this.cr.stop(ref, this.textAnims[spec.name]); this.textAnims[spec.name] = 0; n++; }
        });
        return n;
    }

    /**
     * Shared values: uniforms of several layers that are always the same number follow one value of the service, so that one message moves them all, in the
     * same frame. shared: { name: { v: [x], to: [layers], name: the uniform } }. A service without values gets each uniform by itself.
     */
    _follow(shared) {
        let n = 0; if (!shared || !this.features.values) return n;
        Object.keys(shared).forEach((k) => {
            const f = this.follow[k], w = shared[k]; if (!f || !f.ref) return;
            if (f.v !== w.v[0]) { f.v = w.v[0]; this.cr.setValue(f.ref, w.v); n++; }
        });
        // a layer that changes from one value to another: first let go, then taken on
        [false, true].forEach((on) => Object.keys(shared).forEach((k) => {
            const f = this.follow[k], w = shared[k]; if (!f || !f.ref) return;
            this.theme.EFFECTS.forEach((e) => {
                if ((w.to.indexOf(e.name) >= 0) !== on || on === !!f.on[e.name] || !this.refs[e.name]) return;
                f.on[e.name] = on; this.cr.link(this.refs[e.name], w.name, on ? f.ref : 0); n++;
                if (!on && this.sent[e.name]) delete this.sent[e.name][w.name];      // its own number again
            });
        }));
        return n;
    }
    _follows(shared, layer, name) { return !!shared && Object.keys(this.follow).some((k) => shared[k] && shared[k].name === name && !!this.follow[k].on[layer]); }

    /** Whether a number that runs waits a moment before it is written again: the same place, size and colour, only other digits. */
    _waits(name, sent, want, text, now) {
        if (name === 'speed' || name === 'gear' || name === 'gearNo' || !sent.text || !NUMBER.test(text) || !NUMBER.test(sent.text) || !sameNums(sent.color, want.color)) return false;
        if ((typeof want.y === 'number' && want.y !== sent.y) || (typeof want.size === 'number' && Math.abs(want.size - sent.size) > 0.01)) return false;
        const gone = now - sent.at; return gone >= 0 && gone < (/^rpm/.test(name) ? C.TIMING.rpmTextMs : C.TIMING.valueTextMs);
    }

    /**
     * One ground takes over from another (the map's page has strips in the ground's place): the old one stays until the renderer draws the new
     * one, or groundMs. For a moment without either, BMW's cluster would be seen.
     */
    _stay(next) {
        const G = this.theme.EFFECTS.filter((e) => !e.z).map((e) => e.name), was = this.staying ? this.staying.old : G.filter((n) => this.hidden.indexOf(n) < 0), old = was.filter((n) => next.indexOf(n) >= 0), fresh = G.filter((n) => next.indexOf(n) < 0 && (this.hidden.indexOf(n) >= 0 || (this.staying && this.staying.fresh.indexOf(n) >= 0)));
        this.staying = this.shown && old.length && fresh.length ? { old, fresh, at: this.now() } : null;
    }
    _there() {
        const S = this.staying, age = this.now() - S.at;
        return age < 0 || age >= C.TIMING.groundMs || (age >= 60 && S.fresh.every((n) => this.layerStates[n] && this.layerStates[n].state === 'shown'));
    }
    _visibility() {
        if (!this.cr) return;
        this.theme.EFFECTS.concat(this.theme.TEXTS).forEach((l) => {
            const ref = this.refs[l.name];
            if (!ref) return;
            const vis = this.shown && !this.test && (this.hidden.indexOf(l.name) < 0 || (!!this.staying && this.staying.old.indexOf(l.name) >= 0));
            const key = 'vis:' + l.name;
            if (this.sent[key] === vis) return;
            this.sent[key] = vis;
            this.cr.set(ref, { visible: vis });
        });
        if (this.refs.test) {
            const vis = this.test;
            if (this.sent['vis:test'] !== vis) { this.sent['vis:test'] = vis; this.cr.set(this.refs.test, { visible: vis }); }
        }
    }

    setShown(on) {
        if (!this.cr || this.shown === !!on) return;
        this.shown = !!on;
        this._visibility();
        if (!on) this.watchdog(false);
        this.log.info(on ? 'theme shown' : 'theme hidden');
    }

    /** A movement of one uniform that the renderer plays by itself (keys: [[ms, value], ...]); one that plays is replaced where it is. False: not sent now. */
    glide(layer, name, keys) {
        const ref = this.refs[layer], key = layer + ':' + name; if (!this.cr || this.retired || !ref || !this.shown || (this.cr.sock && this.cr.sock.bufferSize > 32768)) return false;
        const anim = this.cr.animate(ref, { property: 'uniform', name, anim: this.glides[key] || undefined, keys }); if (anim) this.glides[key] = anim; return !!anim;
    }

    /** The record in a cover's place (mt_vinyl.js): its angle, on those of the theme's layers that are to be seen. */
    spin(angle) {
        if (!this.cr || this.retired || !this.shown || !this.theme.SPIN || (this.cr.sock && this.cr.sock.bufferSize > 32768)) return 0;
        const L = this.theme.SPIN.filter((n) => this.refs[n] && this.hidden.indexOf(n) < 0), a = Math.round(angle * 1000) / 1000; L.forEach((n) => this.cr.uniform(this.refs[n], 'u_spin', [a])); return L.length;
    }

    setPreload(on) {
        if (!this.cr || this.preload === !!on || !this.refs.bg) return;
        this.preload = !!on;
        this.cr.set(this.refs.bg, { preload: this.preload });
    }

    /**
     * The watchdog: while shown, every TIMING.watchdogArmMs the app restarts an animation of the shared value
     * that holds 1 for watchdogHoldMs and then fades to 0. If the app hangs, a KOMBI that plays renderer
     * animations fades the theme out and BMW's cluster shows. A KOMBI that plays none keeps the own value 1
     * (seen on a G01): then only the connection closing (crash, exit) removes the theme, at once.
     */
    watchdog(arm, soon, holdMs) {
        if (!this.cr || !this.alive || !this.features.values) return;
        const T = C.TIMING;
        if (arm) {
            this.aliveAnim = this.cr.animate(this.alive, { property: 'value', anim: this.aliveAnim || undefined,
                keys: '0:1 ' + (holdMs || T.watchdogHoldMs) + ':1 ' + ((holdMs || T.watchdogHoldMs) + T.watchdogFadeMs) + ':0' });
            // text layers cannot follow the shared value: each one's colour gets a fade of its own, re-armed every second
            // (speed, gear and rpm often, the rest seldom: an iDrive 7 keeps every animation replaced, and once they are many makes all of them anew)
            const now = this.now(), all = soon || holdMs || !this.restArmAt || now - this.restArmAt >= T.restArmMs || now < this.restArmAt;
            Object.keys(this.bare).forEach((name) => { if (all || now - this.bare[name] >= T.bareMs || now < this.bare[name]) { delete this.bare[name]; if (!all && this.sent[name] && this.sent[name].text) this._armText(name); } });
            if (all || now - (this.textArmAt || 0) >= T.textArmMs) {
                this.textArmAt = now; if (all) this.restArmAt = soon ? 0 : now;      // a short fade is renewed with the next arm, or the lettering that seldom changes went dark for seconds
                this.theme.TEXTS.forEach((t) => { if ((all || LIVE_TEXTS.indexOf(t.name) >= 0) && this.sent[t.name] && this.sent[t.name].text) this._armText(t.name, soon); });
            }
        } else {
            if (this.aliveAnim) { this.cr.stop(this.alive, this.aliveAnim); this.aliveAnim = 0; }
            Object.keys(this.textAnims).forEach((name) => { if (this.textAnims[name]) this.cr.stop(this.refs[name], this.textAnims[name]); });
            this.textAnims = {}; this.bare = {};
            this.textArmAt = this.restArmAt = 0;
        }
    }
    /**
     * One text layer's fade: its colour held for textHoldMs, then to transparent (the KOMBI plays it, if it plays
     * any). The keys go into the text shader's u_color as they are, and that colour is premultiplied (the service
     * premultiplies only a text message's colour): so the keys are premultiplied, and transparent is 0,0,0,0 (a
     * colour with alpha 0 alone would be drawn added on top, at full strength). Only a layer with
     * a string is armed (an empty one draws nothing, and 20 or more a second would be sent for them); apply() arms one whose string
     * appears in the same go, so it is never left without a fade or on an ended one.
     */
    _armText(name, soon) {
        const ref = this.refs[name], sent = this.sent[name];
        if (!ref || !sent || !sent.color) return;
        const T = C.TIMING, a = sent.color[3], hold = soon || LIVE_TEXTS.indexOf(name) >= 0 ? T.textHoldMs : T.restHoldMs;
        const on = [sent.color[0] * a, sent.color[1] * a, sent.color[2] * a, a].map((x) => Math.round(x * 1000) / 1000).join(',');
        const off = '0,0,0,0';
        this.textAnims[name] = this.cr.animate(ref, { property: 'uniform', name: 'u_color', anim: this.textAnims[name] || undefined,
            keys: '0:' + on + ' ' + hold + ':' + on + ' ' + (hold + T.watchdogFadeMs) + ':' + off });
    }

    /**
     * The live phone map (cluster-render's target `map`, drawn by the app Maps on cluster) under this theme's layers in
     * slot, the part slot.src of it (slot.whole: all of it, however large it is; slot.layout: the size the phone is asked for,
     * cluster-map-layouts.json); null: back on its own place. seen false: no page shows it now. The service cannot know that the theme
     * covers it and would go on sending its video to the cluster, on the link the gauges need: it is kept, but hidden (one picture a second). Another slot: the map moves there. A service that cannot (before 0.9) is never asked.
     */
    hostMap(slot, seen) {
        if (!this.cr || !this.cr.hostLayers || typeof this.cr.host !== 'function' || (slot && this.hostRefused !== null && this.now() - this.hostRefused < T_AGAIN && this.now() >= this.hostRefused)) return;
        this._hostSettle();
        const see = seen !== false || !this.cr.hostHide;
        if ((slot || null) === this.hosted && (!slot || see === this.mapSeen)) return;
        if (slot && see !== this.mapSeen) this.mapLive = false;      // hidden, or to be drawn again: the page waits for it
        this.mapSeen = see; const t = this.now();
        if (!slot) this.unhostAt = t; else { this.hostAt = t; if (!this.hosted && (this.unhostAt === null || t - this.unhostAt > T_SETTLE)) this.hostSaid = ''; }
        // from one place to another it goes on being drawn: only a map that comes or goes is waited for
        if (!slot || !this.hosted) this.mapLive = this.mapHeld = false;
        this.hosted = slot || null;
        if (slot) {
            this.cr.host(this.place, Object.assign({ target: 'map', x: slot.x, y: slot.y, w: slot.w, h: slot.h }, see ? {} : { shown: false, hide: true }, slot.layout && this.cr.hostLayout ? { layout: slot.layout } : {},
                slot.whole ? {} : { src_x: slot.src.x, src_y: slot.src.y, src_w: slot.src.w, src_h: slot.src.h }));
        } else this.cr.unhost('map');
    }

    /**
     * The service says `live` when that changes, not again when a host that was live goes on: hidden and then shown (another widget had the map's place for
     * a while), or ended and sent anew at once, it says nothing. So with no other word for a moment, what it said last holds.
     */
    _hostSettle() {
        if (!this.hosted || !this.mapSeen || this.mapLive || this.hostSaid !== 'live' || this.hostAt === null || (this.now() - this.hostAt < T_SETTLE && this.now() >= this.hostAt)) return;
        this.mapLive = this.mapHeld = true; this.log.info('map slot live, as before'); this.emit('change');
    }
    /** What stands between the map and its window, for the status page. */
    hostInfo() { return !this.cr || !this.cr.hostLayers ? 'the renderer cannot place it' : !this.hosted ? (this.hostSaid.indexOf('refused') === 0 ? this.hostSaid : 'not asked for') : (this.mapSeen ? '' : 'kept hidden, ') + (this.hostSaid || 'no answer yet'); }

    /** How many of the phone map's pictures a second the gauges leave it. */
    mapRate(n) {
        if (!this.cr || this.fps === n) return;
        this.fps = n; this.theme.EFFECTS.forEach((e) => { if (this.refs[e.name]) this.cr.set(this.refs[e.name], { others_fps: n }); });
    }
    /** Asks the service for its account of all layers: the event `account` follows. */
    ask() { if (this.cr && this.link === 'ready' && typeof this.cr.status === 'function') this.cr.status(); }
    /** The same slot asked for anew: Maps on cluster then makes its layer again, from its newest picture. */
    hostAgain() { const slot = this.hosted, seen = this.mapSeen; if (!slot) return; this.hostMap(null); this.hostMap(slot, seen); }

    /** The calibration pattern on its own, over the whole panel (made on first use). */
    testPattern(on) {
        if (!this.cr) return;
        if (on && !this.refs.test) {
            const ref = this.cr.effect({ target: C.PANEL.target, klass: 'content', z: 900, x: 0, y: 0, w: C.PANEL.w, h: C.PANEL.h, visible: false, fs: SH.testPattern() });
            this.refs.test = ref; this.names[ref] = 'test';
            this.cr.uniform(ref, 'u_rect', [0, 0, C.PANEL.w, C.PANEL.h]);
            this.cr.uniform(ref, 'u_alive', [1]);
            this.cr.uniform(ref, 'u_bright', [1]);
            WINDOWS.forEach((w) => this.cr.uniform(ref, w, [0, 0, 0, 0]));
            this.sent.test = {};
            if (this.sent.bg) this._testWindows(this.sent.bg);
        }
        this.test = !!on;
        this._visibility();
    }
    /** The background's windows (as sent to it) onto the test pattern. */
    _testWindows(bg) {
        const ref = this.refs.test, sent = this.sent.test || (this.sent.test = {});
        let n = 0;
        WINDOWS.forEach((w) => {
            if (!bg[w] || sameNums(sent[w], bg[w])) return;
            sent[w] = bg[w].slice();
            this.cr.uniform(ref, w, bg[w]);
            n++;
        });
        return n;
    }

    state() {
        // no service after 10 s (cluster-render not installed, or not starting): say so rather than "connecting"
        if (this.link === 'connecting' && this.now() - this.connectAt > 10000) {
            if (!this.downLogged) { this.downLogged = true; this.log.warn('cluster-render does not answer on ' + this.socket + ': is it installed?'); }
            return Object.assign(this._state(), { link: 'down' });
        }
        return this._state();
    }
    _state() {
        const counts = {};
        Object.keys(this.layerStates).forEach((k) => { const s = this.layerStates[k].state; counts[s] = (counts[s] || 0) + 1; });
        return {
            link: this.link, target: this.target, holder: this.holder, targetReason: this.targetReason,
            quarantine: this.quarantine, layerError: this.layerError, errors: this.errors.slice(-6),
            features: this.features, budget: this.budget, layers: counts, shown: this.shown, preload: this.preload,
            refs: Object.keys(this.refs).length,
        };
    }
}

/** As after a new start: nothing drawn yet in this process (the tests). */
const forget = () => [drawn, pictured].forEach((o) => Object.keys(o).forEach((k) => { delete o[k]; }));
module.exports = { ClusterOut, prepare, ahead, forget, bytesOf };
