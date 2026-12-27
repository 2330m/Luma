'use strict';
/**
 * mt_page.js - Luma's centre-screen app: Home, Driving modes, Ring, Glass Wing, Apex, Vista, Horizon, Display,
 * Diagnostics, About. Drawn on the MGU App Kit's canvas screen (1600 x 520 logical px). With the kit's
 * GPU renderer every element registered with cv.target() takes a tap on the touchscreen and the iDrive
 * controller's turn and press, in drawing order (the rail first, then the page). Without it the same picture
 * goes to the HMI as an image and the kit's own settings list (the bar's "All settings") does the rest.
 * Node 8. Every handler runs inside the engine's error guard.
 */
const G = require('./kit/gauges');
const themes = require('./kit/themes');
const C = require('./mt_config');
const M = require('./mt_modes');
const Gd = require('./mt_guard');
const Pv = require('./mt_preview');
const Probe = require('./mt_probe');
const Ax = require('./mt_apex_state');

const W = 1600, H = 520;
const COL = {
    bg: '#050507', top: '#0e0c0a', text: '#eef0f4', dim: '#8d929c', faint: '#5c616b', line: '#ffffff14',
    card0: '#14161b', card1: '#0c0d11', edge: '#23262e', accent: '#f0a024', accentHi: '#ffc56b', red: '#ff3b30', green: '#4cd38a',
    pill: '#1d2027', pillOn: '#3a2a10',
};
const RAIL = { x: 16, y: 50, w: 244, h: 37, gap: 3 };
const CX = 284, CR = 1584;
const TABS = [
    ['home', 'Home'], ['modes', 'Driving modes'], ['ring', 'Ring'], ['glass', 'Glass Wing'], ['apex', 'Apex'], ['vista', 'Vista'], ['meridian', 'Horizon'], ['display', 'Display'],
    ['diag', 'Diagnostics'], ['about', 'About'],
];
/** The designs whose tab, demo and miniature go by their own name. */
const PAGED = ['glass', 'apex', 'vista'];
const RING_KEYS = ['ringLT', 'ringLB', 'ringRT', 'ringRB', 'ringWell', 'ringOutside', 'ringDial', 'ringNeedle', 'ringBezel', 'ringClock', 'ringElectric', 'powertrain'];
/** What the Ring, the Glass Wing, Apex and Vista share. */
const DISPLAY_KEYS = ['powertrain', 'ringGreen', 'bcMode', 'bcPeekSec', 'tankLitres', 'speedCal', 'clock24', 'brightness', 'nightDim', 'nightLevel', 'blackLevel', 'gearWindowX', 'carHold'];
const GLASS_KEYS = ['glassCenter', 'glassLT', 'glassLB', 'glassRT', 'glassRB', 'glassSub', 'glassColorL', 'glassColorR', 'glassCover', 'glassBadge', 'powertrain'];
const APEX_KEYS = ['apexR1', 'apexR2', 'apexR3', 'apexR4', 'apexR5', 'apexR6', 'apexR7', 'apexCenter', 'apexColor', 'apexSport', 'apexMode', 'apexCover', 'apexFlipG', 'powertrain'];
const VISTA_KEYS = ['vistaCenter', 'vistaLeft', 'vistaRight', 'vistaPill', 'vistaColor', 'vistaMap', 'vistaTurn', 'vistaInset', 'vistaSport', 'vistaLimit', 'vistaCover', 'powertrain'];
const MODE_KEYS = ['followMode', 'modeEcoPro', 'modeComfort', 'modeSport', 'modeSportInd', 'modeSportPlus', 'modeAdaptive', 'modeFallback', 'fixedTheme'];
const MERIDIAN_KEYS = ['merAccent', 'merMap', 'merTurns', 'merLimit', 'merSong', 'merRange', 'merUse', 'merTemps', 'merOutside', 'merMileage', 'merElectric', 'powertrain',
    'merCold', 'merSum', 'merWelcome', 'merMessages', 'merSpeedKind', 'merSpeedUnit', 'merDistUnit', 'merTempUnit', 'merFuelUnit'];
const SAFETY_KEYS = ['enabled', 'autoStart', 'ccGuard', 'speedTimeout', 'watchdog', 'preload'];

// the kit's own chrome (header tabs, the settings list) in Luma's amber
Object.assign(themes.THEMES.m_tricolour, { sel: COL.accent, selText: '#ffffff', accent2: COL.accentHi, bg: COL.bg });

class Page {
    constructor(ctx, eng) {
        this.ctx = ctx; this.eng = eng;
        this.tab = 'home';
        this.picker = null;
        this.overlay = null;       // { title, lines, foot }: a list over the page (Diagnostics > Car signals)
        this.note = '';
        this.noteAt = 0;
        const g = eng && eng.guard ? eng.guard.guard : (n, fn) => fn;
        this.g = g;
    }
    start() {
        const ctx = this.ctx;
        this.loop = ctx.loop('MAIN', 8, this.g('page draw', () => this.render()));
        if (this.eng) this.eng.on('status', () => this.kick());
        if (ctx.settings.onChange) ctx.settings.onChange(() => this.kick());
        if (ctx.onLayout) ctx.onLayout(() => this.kick());
    }
    kick() { if (this.loop && this.loop.kick) this.loop.kick(); }
    goTab(id) { if (TABS.some((t) => t[0] === id)) { this.tab = id; this.picker = null; this.overlay = null; this.kick(); } }
    get(k) { return this.ctx.settings.get(k); }
    set(k, v) { this.ctx.settings.set(k, v); this.kick(); }
    flash(msg) { this.note = msg; this.noteAt = Date.now(); this.kick(); }
    item(k) { return this.ctx.settings.item ? this.ctx.settings.item(k) : null; }
    display(k) { return this.ctx.settings.display ? this.ctx.settings.display(k) : String(this.get(k)); }
    /** The version in app.json (the kit hands the manifest over as ctx.spec). */
    version() { return (this.ctx.spec && this.ctx.spec.version) || ''; }

    /* ---------------- drawing ---------------- */
    render() {
        const ctx = this.ctx, cv = ctx.canvas(W, H);
        const bottom = G.pageBottom(cv);
        cv.clear(COL.bg);
        cv.gradientRect(0, 0, W, bottom + 8, [[0, COL.top], [0.5, '#070708'], [1, COL.bg]]);
        const st = this.eng ? this.eng.status() : null;
        const badges = [];
        if (st && st.demo) badges.push({ text: 'DEMO', color: COL.accent });
        badges.push(st && st.showing ? { text: 'LUMA ON THE CLUSTER', color: COL.green } : { text: 'BMW CLUSTER', color: COL.dim });
        G.frame(cv, ctx.theme(), [], -1, badges);
        // under an open picker the page takes no taps: its targets are not registered (restored even if a tab throws)
        const target = cv.target, own = Object.prototype.hasOwnProperty.call(cv, 'target');
        if (this.picker || this.overlay) cv.target = function () { return this; };
        try {
            this.rail(cv, bottom, st);
            const body = this[this.tab + 'Tab'];
            if (body) body.call(this, cv, bottom, st);
        } finally {
            if (own) cv.target = target; else delete cv.target;
        }
        if (this.picker) this.drawPicker(cv, bottom);
        else if (this.overlay) this.drawOverlay(cv, bottom);
        if (this.note && Date.now() - this.noteAt < 3500) {
            const w = cv.textWidth(this.note, 17, { literal: true }) + 48;
            cv.roundRect((W - w) / 2, bottom - 54, w, 40, 20, '#2a2418');
            cv.text(this.note, W / 2, bottom - 27, 17, COL.accentHi, { align: 'center', literal: true });
        }
        return ctx.ui.image('MAIN_GFX', cv);
    }

    rail(cv, bottom, st) {
        cv.fillRect(RAIL.x + RAIL.w + 11, 52, 1, bottom - 58, COL.line);
        TABS.forEach((tb, i) => {
            const x = RAIL.x, y = RAIL.y + i * (RAIL.h + RAIL.gap), w = RAIL.w, h = RAIL.h, sel = tb[0] === this.tab;
            if (sel) {
                cv.card(x, y, w, h, 10, [[0, '#2a1f0e'], [1, '#15110b']]);
                cv.strokeRoundRect(x, y, w, h, 10, 1, '#f0a02455');
                cv.roundRect(x, y + 9, 4, h - 18, 2, COL.accent);
            }
            cv.text(tb[1], x + 20, y + 25, 18, sel ? '#ffffff' : COL.text, { font: sel ? 'bold' : 'label', literal: true });
            const v = this.railValue(tb[0], st);
            if (v) cv.text(v, x + w - 14, y + 24, 14, sel ? COL.accentHi : COL.faint, { align: 'right', literal: true });
            cv.target(x, y, w, h, () => { this.tab = tb[0]; this.picker = null; this.overlay = null; this.kick(); }, 'tab:' + tb[0], 10);
        });
    }
    railValue(id, st) {
        if (!st) return '';
        if (id === 'home') return this.get('enabled') === false ? 'Off' : st.showing ? 'On' : 'Ready';
        if (id === 'ring') return st.design === 'mtrack' && st.showing ? 'On' : '';
        if (id === 'modes') return st.mode ? M.LABEL[st.mode] : 'no signal';
        if (id === 'glass') return st.design === 'glass' && st.showing ? 'On' : '';
        if (id === 'apex') return st.design === 'apex' && st.showing ? 'On' : '';
        if (id === 'vista') return st.design === 'vista' && st.showing ? 'On' : '';
        if (id === 'meridian') return st.design === 'meridian' && st.showing ? 'On' : '';
        if (id === 'diag') return st.errors ? st.errors + ' err' : (st.renderer && st.renderer.link === 'ready' ? 'OK' : '');
        if (id === 'about') return this.version();
        return '';
    }

    card(cv, x, y, w, h) {
        cv.card(x, y, w, h, 12, [[0, COL.card0], [1, COL.card1]]);
        cv.strokeRoundRect(x, y, w, h, 12, 1, COL.edge);
    }
    title(cv, x, y, s) { cv.text(s.toUpperCase(), x, y, 14, COL.faint, { font: 'bold', spacing: 2, literal: true }); }

    button(cv, x, y, w, h, text, run, key, kind) {
        const prim = kind === 'primary', warn = kind === 'warn';
        cv.roundRect(x, y, w, h, h / 2, prim ? COL.accent : warn ? '#3a1714' : COL.pill);
        if (!prim) cv.strokeRoundRect(x, y, w, h, h / 2, 1, warn ? '#ff3b3055' : COL.edge);
        cv.text(text, x + w / 2, y + h / 2 + 6, 17, prim ? '#1a1206' : warn ? '#ff8a80' : COL.text, { align: 'center', font: 'bold', literal: true });
        cv.target(x, y, w, h, this.g('button ' + key, () => { run(); this.kick(); }), 'btn:' + key, h / 2);
    }

    /** One setting (h px tall): its label, and a toggle (bool) or its value with a chevron (opens the picker). */
    row(cv, x, y, w, key, h, strip) {
        const it = this.item(key);
        if (!it) return;
        h = h || 48;
        const base = y + Math.round(h / 2) + 6;
        cv.roundRect(x, y, w, h, 10, '#ffffff06');
        // a long value never runs into its label
        const fits = (t, size, room) => { let q = String(t); while (q.length > 4 && cv.textWidth(q, size, { literal: true }) > room) q = q.slice(0, -2).trim() + '…'; return q; };
        const label = strip && it.label.indexOf(strip) === 0 ? it.label.charAt(strip.length).toUpperCase() + it.label.slice(strip.length + 1) : it.label;
        cv.text(label, x + 18, base, 17, COL.text, { literal: true });
        if (it.type === 'bool') {
            const on = this.get(key) === true;
            const sx = x + w - 70, sy = y + Math.round((h - 24) / 2);
            cv.roundRect(sx, sy, 52, 24, 12, on ? COL.accent : '#2a2d35');
            cv.circle(on ? sx + 40 : sx + 12, sy + 12, 9, on ? '#1a1206' : '#9aa0aa');
            cv.target(x, y, w, h, this.g('toggle ' + key, () => this.set(key, !on)), 'set:' + key, 10);
        } else {
            const v = fits(this.display(key), 16, w - 70 - cv.textWidth(label, 17, { literal: true }));
            cv.text(v, x + w - 40, base, 16, COL.accentHi, { align: 'right', literal: true });
            cv.text('>', x + w - 22, base, 18, COL.dim, { align: 'center', literal: true });
            cv.target(x, y, w, h, this.g('pick ' + key, () => { this.picker = { key }; this.kick(); }), 'set:' + key, 10);
        }
    }
    /** Settings in columns; the rows close up (to 32 px) where the screen has no room below the page. */
    rows(cv, keys, x, y, colW, cols, bottom, strip) {
        const per = Math.ceil(keys.length / cols);
        const pitch = Math.max(36, Math.min(52, Math.floor((bottom - y + 4) / per))), h = pitch - 4;
        keys.forEach((k, i) => {
            const c = Math.floor(i / per), r = i % per;
            const yy = y + r * pitch;
            if (yy + h <= bottom) this.row(cv, x + c * (colW + 16), yy, colW, k, h, strip);
        });
    }

    drawPicker(cv, bottom) {
        const it = this.item(this.picker.key);
        if (!it) { this.picker = null; return; }
        const opts = it.type === 'choice' ? it.options.map((o) => [o[0], o[1]])
            : (it.steps || []).map((s) => [s, (it.labels && it.labels[String(s)] !== undefined) ? it.labels[String(s)] : s + (it.unit ? ' ' + it.unit : '')]);
        cv.fillRect(0, 36, W, bottom - 36 + 8, '#000000b0');
        const cols = opts.length > 7 ? 2 : 1, per = Math.ceil(opts.length / cols);
        const rowH = 42, w = cols * 360 + (cols - 1) * 12 + 40, h = per * rowH + 92;
        const x = (W - w) / 2, y = Math.max(44, (bottom - h) / 2 + 10);
        this.card(cv, x, y, w, h);
        cv.text(it.label, x + 22, y + 36, 19, '#ffffff', { font: 'bold', literal: true });
        const cur = this.get(this.picker.key);
        opts.forEach((o, i) => {
            const c = Math.floor(i / per), r = i % per;
            const ox = x + 20 + c * 372, oy = y + 56 + r * rowH, sel = o[0] === cur;
            cv.roundRect(ox, oy, 360, rowH - 6, 8, sel ? '#3a2a10' : '#ffffff08');
            cv.text(String(o[1]), ox + 16, oy + 25, 16, sel ? COL.accentHi : COL.text, { literal: true });
            if (sel) cv.circle(ox + 340, oy + 18, 6, COL.accent);
            cv.target(ox, oy, 360, rowH - 6, this.g('choose', () => { this.set(this.picker.key, o[0]); this.picker = null; this.kick(); }), 'opt:' + i, 8);
        });
        // the backdrop closes the picker: registered after the options (a tap goes to the first target under it)
        cv.target(0, 36, W, bottom, () => { this.picker = null; this.kick(); }, 'pick:close');
    }

    /** A list over the page; a tap or a press anywhere closes it. */
    drawOverlay(cv, bottom) {
        const o = this.overlay, x = 60, y = 46, w = W - 120, h = bottom - 56;
        cv.fillRect(0, 36, W, bottom - 36 + 8, '#000000c8');
        this.card(cv, x, y, w, h);
        cv.text(o.title, x + 24, y + 34, 19, '#ffffff', { font: 'bold', literal: true });
        const per = Math.floor((h - 96) / 20), colW = (w - 48) / 2;
        o.lines.slice(0, per * 2).forEach((l, i) => {
            const c = Math.floor(i / per), r = i % per;
            cv.text(String(l).slice(0, 70), x + 24 + c * colW, y + 66 + r * 20, 15, l[0] === '>' ? COL.accentHi : COL.text, { literal: true });
        });
        const more = o.lines.length - per * 2;
        cv.text((more > 0 ? more + ' more in the app log. ' : '') + (o.foot || ''), x + 24, y + h - 16, 14, COL.faint, { literal: true });
        cv.target(0, 36, W, bottom, () => { this.overlay = null; this.kick(); }, 'overlay:close');
    }
    /**
     * Diagnostics > Car signals: the names in this head unit's own interface list that may carry the recognized
     * speed limit or the limiter's state (mt_probe.js: one file read, nothing subscribed). For a photo.
     */
    carSignals() {
        const res = Probe.find(), lines = Probe.lines(res);
        const log = this.ctx.log;
        if (!res.ok) { this.overlay = { title: 'Car signals', lines: [res.error, Probe.CATALOG], foot: 'Tap to close.' }; if (log) log.warn('car signals: ' + res.error); return; }
        if (log) { log.info('car signals: ' + res.hits.length + ' of ' + res.interfaces + ' interfaces'); lines.forEach((l) => log.info('car signal ' + l)); }
        this.overlay = { title: 'Car signals that may carry the speed limit or the limiter (' + res.hits.length + ' in ' + res.interfaces + ' interfaces)',
            lines: lines.length ? lines : ['None of this car\'s interface names look related.'], foot: 'Photograph this list. Tap to close.' };
    }

    /* ---------------- tabs ---------------- */
    homeTab(cv, bottom, st) {
        const eng = this.eng;
        this.card(cv, CX, 52, 610, 222);
        this.title(cv, CX + 24, 82, 'Instrument cluster');
        const on = st && st.showing;
        cv.text(on ? M.THEME_LABEL[st.design] + ' is showing' : this.get('enabled') === false ? 'Luma is off' : 'BMW cluster', CX + 24, 130, 34, on ? '#ffffff' : COL.text, { font: 'bold', literal: true });
        cv.text(st ? st.reasonText : 'The engine did not start: see Diagnostics', CX + 24, 166, 17, on ? COL.green : COL.dim, { literal: true });
        // which layer and the service's own words, so a photo of this page says what to fix
        if (st && st.reasonDetail) cv.text(String(st.reasonDetail).slice(0, 72), CX + 24, 186, 13, COL.accentHi, { literal: true });
        const mode = st && st.mode ? M.LABEL[st.mode] : 'No driving mode from the car';
        const th = st ? M.THEME_LABEL[st.theme] : '';
        cv.text(mode + (st && st.mode ? '  \u00b7  ' + th : ''), CX + 24, 204, 19, COL.accentHi, { font: 'bold', literal: true });
        if (st && st.restore) cv.text('BMW display restored until you resume or change the mode', CX + 24, 238, 15, COL.dim, { literal: true });
        else cv.text('Each driving mode chooses its display (Driving modes)', CX + 24, 238, 15, COL.faint, { literal: true });
        // the main actions
        const by = 296, bh = 52;
        const enabled = this.get('enabled') !== false;
        this.button(cv, CX, by, 196, bh, enabled ? 'Luma ON' : 'Luma OFF', () => this.set('enabled', !enabled), 'enabled', enabled ? 'primary' : '');
        if (st && st.restore) this.button(cv, CX + 208, by, 196, bh, 'Resume Luma', () => eng.resume(), 'resume', 'primary');
        else this.button(cv, CX + 208, by, 196, bh, 'BMW display now', () => eng && eng.restore(), 'restore', '');
        if (st && st.demo) this.button(cv, CX + 416, by, 194, bh, 'Stop demo', () => eng.stopDemo('stopped'), 'demo', 'warn');
        else this.button(cv, CX + 416, by, 194, bh, 'Play demo', () => { const r = eng && eng.startDemo(st && st.theme); if (r) this.flash(r); }, 'demo', '');
        cv.text(st && !st.parked ? 'The demo and the test pattern play only while parked' : 'Demo: about a minute of simulated driving in the ' + (st && PAGED.indexOf(st.theme) >= 0 ? M.THEME_LABEL[st.theme] : 'Ring') + ', marked DEMO', CX, by + 82, 15, COL.faint, { literal: true });
        // live preview
        const k = 0.34, px = CR - 1920 * k, py = 66;
        const mer = !!(st && st.design === 'meridian' && st.meridian);
        if (mer) this.meridianCard(cv, px, py, 1920 * k, 720 * k, st); else if (eng) Pv.draw(cv, px, py, k, eng.previewModel(st && st.design));
        if (!mer) this.title(cv, px, 58 + 720 * k + 34, 'Live preview');
        if (!mer) cv.text('Values from the car' + (st && st.demo ? ' (demo)' : ''), px + 160, 58 + 720 * k + 34, 14, COL.faint, { literal: true });
        cv.target(px, py, 1920 * k, 720 * k, () => { this.tab = mer ? 'meridian' : st && PAGED.indexOf(st.design) >= 0 ? st.design : 'ring'; this.kick(); }, 'home:preview', 10);
    }

    ringTab(cv, bottom, st) {
        const eng = this.eng;
        this.title(cv, CX, 74, 'Ring: what it shows, and its colors');
        this.rows(cv, RING_KEYS, CX, 88, 372, 2, bottom - 70, 'Ring: ');
        const x = CX + 790, k = (CR - x) / 1920, w = 166, bh = 44;
        if (eng) Pv.draw(cv, x, 88, k, eng.previewModel());
        const by = 88 + 720 * k + 22, at = (i) => [x + (i % 3) * (w + 6), by + Math.floor(i / 3) * (bh + 8)];
        if (eng) {
            const say = (r) => { if (r) this.flash(r); }, on = st && st.ring && st.ring.lapRunning;
            [st && st.demo ? ['Stop demo', () => eng.stopDemo('stopped'), 'pdemo', 'warn'] : ['Play demo', () => say(eng.startDemo()), 'pdemo', 'primary'],
                ['Slide panel', () => say(eng.nextPage()), 'pbc', ''],
                st && st.test ? ['Pattern off', () => eng.testPattern(false), 'ptest', 'warn'] : ['Test pattern', () => say(eng.testPattern(true)), 'ptest', ''],
                [on ? 'Lap stop' : 'Lap start', () => eng.lapToggle(), 'plap', on ? 'warn' : ''], ['Lap reset', () => eng.lapReset(), 'plapreset', '']]
                .forEach((b, i) => { const q = at(i); this.button(cv, q[0], q[1], w, bh, b[0], b[1], b[2], b[3]); });
        }
        cv.text('The BC button slides the ring aside: the phone\'s map if there is one, then Tires / This Trip. BMW\'s own BC keeps working.', CX, bottom - 40, 15, COL.dim, { literal: true });
        cv.text('Brightness, night, clock format, fuel tank, the BC button and the green shift glow are under Display.', CX, bottom - 14, 14, COL.faint, { literal: true });
    }
    displayTab(cv, bottom, st) {
        this.title(cv, CX, 74, 'Display: for the Ring, the Glass Wing, Apex and Vista');
        this.rows(cv, DISPLAY_KEYS, CX, 88, (CR - CX - 16) / 2, 2, bottom - 70);
        const bc = st && st.bc;
        if (!bc) return;
        const ago = bc.lastAt ? Math.round((Date.now() - bc.lastAt) / 1000) + ' s ago' : 'not yet';
        const sig = bc.available ? 'BC button signal: seen (' + (bc.source || 'waiting for a press') + ')' : 'BC button signal: none from the car yet';
        cv.text(sig + ' \u00b7 ' + bc.clicks + ' presses \u00b7 last ' + ago + ' \u00b7 phone map: ' + (st.ring && st.ring.map ? 'yes' : 'none now'), CX, bottom - 40, 15, COL.dim, { literal: true });
        cv.text('Hybrid or petrol' + (this.get('powertrain') === 'auto' ? ' (now: ' + (st.petrol ? 'petrol' : 'plug-in hybrid') + ')' : '') + ', fuel tank size and the clock format count for Horizon too.', CX, bottom - 14, 14, COL.faint, { literal: true });
    }
    glassTab(cv, bottom, st) {
        const eng = this.eng;
        this.title(cv, CX, 74, 'Glass Wing: what it shows, and its colors');
        this.rows(cv, GLASS_KEYS, CX, 88, 372, 2, bottom - 70, 'Glass Wing: ');
        const x = CX + 790, k = (CR - x) / 1920;
        if (eng) Pv.draw(cv, x, 88, k, eng.previewModel('glass'));
        const by = 88 + 720 * k + 22;
        if (st && st.demo) this.button(cv, x, by, 170, 46, 'Stop demo', () => eng.stopDemo('stopped'), 'gdemo', 'warn');
        else this.button(cv, x, by, 170, 46, 'Play demo', () => { const r = eng && eng.startDemo('glass'); if (r) this.flash(r); }, 'gdemo', 'primary');
        if (st && st.design === 'glass') this.button(cv, x + 182, by, 170, 46, 'Next page', () => { const r = eng.nextPage(); if (r) this.flash(r); }, 'gpage', '');
        cv.text('The BC button steps the center: the phone\'s map if there is one, tires, trip, song.', CX, bottom - 40, 15, COL.dim, { literal: true });
        cv.text('Brightness, night, fuel tank, speed calibration, the BC button and the green shift glow are under Display.', CX, bottom - 14, 14, COL.faint, { literal: true });
    }
    apexTab(cv, bottom, st) {
        const eng = this.eng;
        this.title(cv, CX, 74, 'Apex: its rows, its center and its color');
        this.rows(cv, APEX_KEYS, CX, 88, 372, 2, bottom - 60, 'Apex: ');
        const x = CX + 790, k = (CR - x) / 1920, w = 170, say = (r) => { if (r) this.flash(r); };
        if (eng) Pv.draw(cv, x, 88, k, eng.previewModel('apex'));
        const by = 88 + 720 * k + 22, rows = (list) => () => Ax.ROW_KEYS.forEach((key, i) => { if (this.get(key) !== list[i]) this.set(key, list[i]); });
        if (st && st.demo) this.button(cv, x, by, w, 46, 'Stop demo', () => eng.stopDemo('stopped'), 'ademo', 'warn');
        else this.button(cv, x, by, w, 46, 'Play demo', () => say(eng && eng.startDemo('apex')), 'ademo', 'primary');
        if (st && st.design === 'apex') this.button(cv, x + w + 12, by, w, 46, 'Next page', () => say(eng.nextPage()), 'apage', '');
        this.button(cv, x, by + 56, w, 46, 'Default rows', rows(Ax.DEFAULT_ROWS), 'arows', '');
        this.button(cv, x + w + 12, by + 56, w, 46, 'Sport rows', () => rows(eng ? eng.sportRows() : Ax.sportRows({}))(), 'asport', '');
        cv.text('The BC button steps the center: the phone\'s map if there is one, gear, speed, tires, power flow, song.', CX, bottom - 32, 15, COL.dim, { literal: true });
        cv.text('Brightness, night, fuel tank, speed calibration and the BC button are under Display.', CX, bottom - 10, 14, COL.faint, { literal: true });
    }
    vistaTab(cv, bottom, st) {
        const eng = this.eng;
        this.title(cv, CX, 74, 'Vista: its center, its wings and its color');
        this.rows(cv, VISTA_KEYS, CX, 88, 372, 2, bottom - 60, 'Vista: ');
        const x = CX + 790, k = (CR - x) / 1920, w = 170, say = (r) => { if (r) this.flash(r); };
        if (eng) Pv.draw(cv, x, 88, k, eng.previewModel('vista'));
        const by = 88 + 720 * k + 22;
        if (st && st.demo) this.button(cv, x, by, w, 46, 'Stop demo', () => eng.stopDemo('stopped'), 'vdemo', 'warn');
        else this.button(cv, x, by, w, 46, 'Play demo', () => say(eng && eng.startDemo('vista')), 'vdemo', 'primary');
        if (st && st.design === 'vista') this.button(cv, x + w + 12, by, w, 46, 'Next page', () => say(eng.nextPage()), 'vpage', '');
        cv.text('The BC button steps the center: the phone\'s map if there is one, song, tires, trip, clean view.', CX, bottom - 32, 15, COL.dim, { literal: true });
        cv.text('Brightness, night, fuel tank, speed calibration and the BC button are under Display.', CX, bottom - 10, 14, COL.faint, { literal: true });
    }
    modesTab(cv, bottom, st) {
        this.title(cv, CX, 74, 'Driving modes');
        this.rows(cv, MODE_KEYS, CX, 88, (CR - CX - 16) / 2, 2, bottom - 40);
        cv.text('Now: ' + (st && st.mode ? M.LABEL[st.mode] : 'no driving mode from the car') + ' \u00b7 ' + (st ? M.THEME_LABEL[st.theme] : ''), CX, bottom - 14, 16, COL.accentHi, { literal: true });
    }
    /** What Meridian says about itself: the design, the phone's map, the car's values, the song. */
    meridianCard(cv, x, y, w, h, st) {
        this.card(cv, x, y, w, h);
        this.title(cv, x + 22, y + 30, 'Horizon now');
        ((st && st.meridian) || []).forEach((r, i) => {
            const yy = y + 62 + i * 30;
            cv.text(r[0], x + 22, yy, 15, COL.faint, { font: 'bold', literal: true });
            cv.text(String(r[1]).slice(0, Math.floor((w - 170) / 8)), x + 160, yy, 15, [COL.green, COL.text, COL.accentHi][r[2]], { literal: true });
        });
    }
    meridianTab(cv, bottom, st) {
        this.title(cv, CX, 74, 'Horizon: what it shows, its color and units');
        this.rows(cv, MERIDIAN_KEYS, CX, 88, 404, 2, bottom, 'Horizon: ');
        const x = CX + 844, w = CR - x;
        if (st && st.meridian) this.meridianCard(cv, x, 88, w, 248, st);
        else cv.text('No driving mode uses Horizon now.', x, 112, 16, COL.dim, { literal: true });
        cv.text('Based on Meridian by Drake1804 (GPL-3.0).', x, bottom - 14, 14, COL.faint, { literal: true });
    }
    diagTab(cv, bottom, st) {
        const eng = this.eng;
        this.title(cv, CX, 74, 'Diagnostics');
        if (!st) { cv.text('The engine did not start. See the app log.', CX, 110, 17, COL.red, { literal: true }); return; }
        const r = st.renderer || {};
        const lines = [
            ['Decision', (st.showing ? 'showing' : 'not showing') + ' - ' + st.reasonText],
            ['Renderer', (r.link || 'off') + ' \u00b7 panel ' + (r.target || '-') + (r.holder ? ' (' + r.holder + ')' : '') + ' \u00b7 ' + Object.keys(r.layers || {}).map((k) => r.layers[k] + ' ' + k).join(', ')],
            ['Features', r.features ? Object.keys(r.features).filter((k) => r.features[k] === true).join(', ') : '-'],
            ['Messages', st.msgRate + ' per second to cluster-render'],
            ['Errors', st.errors + (st.tripped ? ' (stopped: switch Luma off and on)' : '') + (r.layerError ? ' \u00b7 ' + r.layerError : '')],
            ['Kill file', (st.killed ? 'FOUND' : 'absent') + ' \u00b7 ' + (st.killPath || '')],
            ['Centre screen', this.screenInfo()],
        ];
        lines.forEach((l, i) => {
            cv.text(l[0], CX, 108 + i * 28, 15, COL.faint, { font: 'bold', literal: true });
            cv.text(String(l[1]).slice(0, 84), CX + 120, 108 + i * 28, 15, COL.text, { literal: true });
        });
        (r.errors || []).slice(-1).forEach((e) => cv.text('\u00b7 ' + (e.what + ': ' + e.reason).slice(0, 92), CX, 312, 14, COL.red, { literal: true }));
        // signals
        const tx = CX + 840;
        this.title(cv, tx, 74, 'Signals');
        const fmt = (x) => {
            if (x === null || x === undefined) return '';
            if (typeof x === 'number') return String(Math.round(x * 10) / 10);
            if (typeof x === 'object' && 'FL' in x) return ['FL', 'FR', 'RL', 'RR'].map((c) => (typeof x[c] === 'number' ? String(Math.round(x[c] * 10) / 10) : '-')).join(' ');
            if (typeof x === 'object' && typeof x.h === 'number' && typeof x.m === 'number') return x.h + ':' + (x.m < 10 ? '0' : '') + x.m;
            return typeof x === 'object' ? JSON.stringify(x) : String(x);
        };
        const rows = st.telemetry || [], pitch = Math.min(15.5, (bottom - 104) / Math.max(1, rows.length));
        rows.forEach((row, i) => {
            const ok = row[1] === 'present', col = ok ? COL.green : row[1] === 'missing' ? COL.faint : COL.accent, y = 98 + i * pitch;
            cv.text(row[0], tx, y, 13, COL.dim, { literal: true });
            cv.text(row[1], tx + 110, y, 13, col, { literal: true });
            cv.text(fmt(row[2]).slice(0, 24), tx + 190, y, 13, COL.text, { literal: true });
        });
        // actions and safety settings
        const by = 326;
        if (st.test) this.button(cv, CX, by, 190, 44, 'Test pattern off', () => eng.testPattern(false), 'dtest', 'warn');
        else this.button(cv, CX, by, 190, 44, 'Test pattern', () => { const m = eng.testPattern(true); if (m) this.flash(m); }, 'dtest', '');
        this.button(cv, CX + 202, by, 200, 44, 'BMW display now', () => eng.restore(), 'drestore', '');
        this.button(cv, CX + 414, by, 190, 44, 'Watchdog test', () => { const m = eng.watchdogTest(); if (m) this.flash(m); }, 'dwd', '');
        this.button(cv, CX + 616, by, 170, 44, 'Car signals', () => this.carSignals(), 'dsig', '');
        this.rows(cv, SAFETY_KEYS.slice(1), CX, by + 58, 396, 2, bottom);
    }
    /** What the centre screen can do here: the kit's GPU renderer (touch on these pages) and the controller gate (the knob). */
    screenInfo() {
        const d = this.ctx.display, g = d && d.gpu;
        if (!g || !g.ready) return 'software picture: use the bar\'s All settings (no GPU renderer)';
        const touch = !!g.touch, knob = !!(g.info && g.info.controller);
        return 'GPU renderer \u00b7 touch ' + (touch ? 'on' : 'off') + ' \u00b7 iDrive knob on these pages: ' + (knob ? 'yes' : 'no (install the Controller gate, or use All settings)');
    }
    aboutTab(cv, bottom) {
        this.title(cv, CX, 74, 'About');
        cv.text('Luma', CX, 124, 40, '#ffffff', { font: 'bold', literal: true });
        cv.text('version ' + this.version(), CX + 150, 122, 18, COL.accentHi, { literal: true });
        const lines = [
            'A cluster theme for BMW iDrive 7 (MGU, KOMBI4) with five designs, Ring, Glass Wing, Apex, Vista and Horizon, drawn through cluster-render.',
            'Read-only: Luma never writes to the car, codes nothing and changes no firmware.',
            'BMW\'s warning lights stay above the theme; Luma steps aside for Check Control messages, warnings,',
            'missing speed or rpm, renderer errors, and whenever you choose the BMW display.',
            'Unofficial. Not made, approved or supported by BMW. Use at your own risk; set it up parked.',
            '',
            'Horizon is based on Meridian, Copyright (C) 2026 Drake1804, GPL-3.0-or-later. Luma with it: GPL-3.0-or-later, no warranty.',
            'Source: github.com/2330m/Luma \u00b7 Built on: M Track (MIT, markwwd) \u00b7 MGU App Kit (MIT, cauliflowermossgrape/idrive7-apps) \u00b7 cluster-render client (MPL-2.0,',
            'robertnisipeanu/idrive-apps) \u00b7 Inter typeface (SIL OFL 1.1). Research credits: README.',
            'Remove: switch Luma off (BMW cluster at once), or remove the app in the MGU Store.',
        ];
        lines.forEach((l, i) => cv.text(l, CX, 166 + i * 28, 16, i === 4 ? COL.accentHi : COL.text, { literal: true }));
    }
}

module.exports = { Page, TABS };
void Gd;
