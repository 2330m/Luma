'use strict';
/**
 * mt_page.js - Luma's centre-screen app, in five sections: Home (what shows, on and off, the theme of this driving mode), Themes (a picture of each; a tap
 * opens its settings), Driving modes (a table: a tap chooses), Settings, System. Drawn on the MGU App Kit's canvas screen (1600 x 520 logical px). With the
 * kit's GPU renderer every element registered with cv.target() takes a tap on the touchscreen and the iDrive controller's turn and press, in drawing order
 * (the rail first, then the page). Without it the same picture goes to the HMI as an image and the kit's own settings list (the bar's "All settings") does
 * the rest. Node 8. Every handler runs inside the page's error guard.
 */
const Power = require('./mt_power');
const G = require('./kit/gauges');
const themes = require('./kit/themes');
const M = require('./mt_modes');
const Gd = require('./mt_guard');
const Pv = require('./mt_preview');
const Probe = require('./mt_probe');
const Ax = require('./mt_apex_state');
const Bm = require('./mt_boomerang_state');

const W = 1600, H = 520;
const COL = {
    bg: '#050608', top: '#0c0e12', text: '#f1f3f6', dim: '#a2a8b3', faint: '#6d747f', line: '#ffffff12',
    card: '#12151a', cardHi: '#1a1e25', edge: '#262b34', accent: '#f0a024', accentHi: '#ffc873', accentBg: '#2c2110', red: '#f04a43', green: '#4cc38a', track: '#2b3039',
};
const RAIL = { x: 16, y: 56, w: 196, h: 60, gap: 8 };
/** The page: its left and right edge, and where its rows begin. */
const CX = 240, CR = 1584, CW = CR - CX, TOP = 116;
/** A row's height, and how far apart they stand. */
const ROW = { h: 50, pitch: 60 };
const SECTIONS = [['home', 'Home'], ['themes', 'Themes'], ['modes', 'Driving modes'], ['hud', 'HUD'], ['settings', 'Settings'], ['system', 'System']];
/** The themes' own pages, by the design's name in the engine. */
const PAGE_OF = { mtrack: 'ring', apex: 'apex', vista: 'vista', boomerang: 'boomerang', mwing: 'mwing', slant: 'slant', gallery: 'gallery', id8drive: 'id8drive', msport: 'msport', meridian: 'meridian' }, DESIGN_OF = {};
Object.keys(PAGE_OF).forEach((k) => { DESIGN_OF[PAGE_OF[k]] = k; });
const SAY = { mtrack: 'White dial, lap timer', apex: 'Shift lights, seven rows', vista: 'Everything over the full width', boomerang: 'M style, a widget each side', mwing: 'Blue speed, red revs', slant: 'Four bars, a large gear', gallery: 'Warm glass, the song', id8drive: 'Open wings, speed outside', msport: 'White arcs, red needles', meridian: 'The phone\'s map' };
/** Every page there is (tests, goTab). */
const TABS = ['home', 'themes', 'ring', 'apex', 'vista', 'boomerang', 'mwing', 'slant', 'gallery', 'id8drive', 'msport', 'meridian', 'modes', 'hud', 'settings', 'system'];

/** What stands on the pages with parts: [the part's name, its settings]. 'widgets', 'status', ...: drawn by a method of its own. */
const PARTS = {
    ring: [['Gauges', ['ringLT', 'ringRT', 'ringLB', 'ringRB', 'ringWell', 'ringElectric']], ['Look', ['ringDial', 'ringNeedle', 'ringBezel', 'ringOutside', 'ringClock']]],
    apex: [['Rows', Ax.ROW_KEYS], ['Look', ['apexCenter', 'apexColor', 'apexMode', 'apexCover', 'apexSport', 'apexFlipG']]],
    vista: [['Pages', ['vistaCenter', 'vistaTurn', 'vistaLeft', 'vistaRight', 'vistaPill', 'vistaLimit']], ['Look', ['vistaColor', 'vistaSport', 'vistaCover', 'vistaInset']], ['Phone map', ['vistaMap', 'vistaSharp']]],
    boomerang: [['Widgets', 'widgets'], ['Gauges', ['bmrL1', 'bmrR1', 'bmrL2', 'bmrR2', 'bmrCornerL', 'bmrCornerR', 'bmrCount', 'bmrNumbers', 'bmrGRange', 'bmrFlipG']], ['Colors', ['bmrPure', 'bmrFill', 'bmrWing', 'bmrNeedle', 'bmrFloor', 'bmrShade', 'bmrTails', 'bmrFoot']], ['Layout', ['bmrStrip', 'bmrArc', 'bmrBig', 'bmrGear', 'bmrShift', 'bmrBars', 'bmrTop', 'bmrLimit', 'bmrMessages', 'bmrWait', 'bmrRail']]],
    mwing: [['Shows', ['mwingCenter', 'mwingTurn', 'mwingSecond', 'mwingLimit', 'mwingRow']], ['Widgets', ['mwingOnMap', 'mwingOnEngine', 'mwingOnSport', 'mwingOnG', 'mwingOnTires', 'mwingOnSetup', 'mwingOnMedia']]],
    slant: [['Shows', ['slantLeft', 'slantTurn', 'slantLimit', 'slantRow']], ['Widgets', ['slantOnMap', 'slantOnG', 'slantOnTires', 'slantOnSetup', 'slantOnMedia']]],
    gallery: [['Shows', ['galleryCenter', 'galleryColor', 'galleryRight', 'galleryTires', 'galleryUnits', 'galleryTurn', 'galleryRow']], ['Widgets', ['galleryOnMap', 'galleryOnEngine', 'galleryOnSport', 'galleryOnTrip', 'galleryOnG', 'galleryOnTires', 'galleryOnSetup']]],
    msport: [['Shows', ['msportCenter', 'msportRight', 'msportOnMap', 'msportUnits', 'msportTurn', 'msportPure', 'msportBadge', 'msportBoth', 'msportLimit', 'msportRow', 'msportStreet']], ['Widgets', ['msportOnMedia', 'msportOnTrip', 'msportOnEngine', 'msportOnSport', 'msportOnG', 'msportOnTires', 'msportOnSetup', 'msportOnClean']]],
    id8drive: [['Shows', ['id8driveCenter', 'id8driveColor', 'id8driveRight', 'id8driveTires', 'id8driveUnits', 'id8driveTurn', 'id8driveLimit', 'id8driveRow']], ['Widgets', ['id8driveOnMap', 'id8driveOnEngine', 'id8driveOnSport', 'id8driveOnTrip', 'id8driveOnG', 'id8driveOnTires', 'id8driveOnSetup', 'id8driveOnSpeed']]],
    meridian: [['Shows', ['merLimit', 'merSong', 'merRange', 'merUse', 'merTemps', 'merOutside', 'merMileage', 'merElectric']], ['Phone map', ['merMap', 'merMapSize', 'merTurns']], ['Look', ['merAccent', 'merWelcome', 'merSum', 'merCold', 'merMessages']]],
    hud: [['Parts', ['hudOn', 'hudStyle', 'hudWhen', 'hudRevs', 'hudLights', 'hudGear', 'hudColor', 'hudMap']], ['Right side', ['hudA', 'hudB', 'hudWarn']], ['Size and place', ['hudZoom', 'hudSide', 'hudRise']]],
    settings: [['Screen', ['brightness', 'nightDim', 'nightLevel', 'blackLevel', 'mapRate', 'ringGreen', 'gearWindowX', 'carHold']], ['Car', ['powertrain', 'redline', 'tankLitres', 'speedCal', 'dmeBoost']], ['BC button', ['bcMode', 'bcPeekSec']],
        ['Units and clock', ['clock24', 'merSpeedKind', 'merSpeedUnit', 'merDistUnit', 'merTempUnit', 'merFuelUnit']]],
    system: [['Status', 'status'], ['Signals', 'signals'], ['Safety', ['autoStart', 'watchdog', 'preload', 'ccGuard', 'speedTimeout']], ['About', 'about']],
};
/** One sentence for what a label alone does not say: in the picker, and under a row that has room. */
const HELP = {
    dmeBoost: 'For a car that sends no boost. It only reads. Off while a scan tool or a coding app is connected.',
    hudStyle: 'Compass shows where the car points, if the car sends it; a dash if not. Angle: eDrive power at the right; with the engine off, the battery at the left. iD8 Road and iD8 Sport go round BMW\'s own speed.', hudMap: 'Only in iD8 Road, and while the cluster does not show the map. Not yet tried in a car: look at it parked first.', hudWhen: 'It goes with every theme, and with BMW\'s own cluster.', hudLights: 'They light one after another over the last 2,000 rpm before your redline.', hudGear: 'The same way the cluster shows it.',
    hudA: 'Over BMW\'s speed, at the right.', hudB: 'Under the first one.', hudZoom: 'How large all of it is. iD8 Road and iD8 Sport keep theirs: they go round BMW\'s speed.', hudSide: 'Below zero is to the left.', hudRise: 'Below zero is up.',
    bmrMessages: 'BMW\'s messages, such as \u201cRefueling possible.\u201d, stand at the foot and the theme stays. Red warnings still get the whole cluster.', bmrWait: 'Also when the phone\'s map drops out. After two minutes without it another widget takes the place.',
    bmrCount: 'The third one is a value that nothing else shows.',
    bmrGear: 'Small puts the number in front of the letter, as BMW M cars do.', bmrGRange: '0.6 g suits normal driving. 1.2 g is for hard cornering.',
    bmrPure: 'Only the gauges on true black. Wing color and glass shadows are off then.', bmrStrip: 'What stays of BMW\'s text at the bottom. Warning lights always show.',
    bmrShift: 'They light from both ends as the revs climb, red at your redline.',
    bcMode: 'What the BC button on the stalk does while Luma shows. In iD7 Track it keeps to one side, and passes over what the other one shows.', bcPeekSec: 'How long BMW\'s own page stays, if the button shows it.', powertrain: 'Automatic finds it out from the car\'s signals.',
    redline: 'The red zone starts here in every theme. A yellow band comes 500 rpm before it.', mapRate: 'Smooth is best. Choose less if the gauges lag while a map shows.', speedCal: 'Adds a little, to match the speed BMW shows.',
    gearWindowX: 'Move this until BMW\'s gear letter at the bottom is whole.', blackLevel: 'Zero is true black.', preload: 'Themes change faster. Uses a little more memory.', watchdog: 'Takes the theme away if Luma ever hangs.',
    ccGuard: 'When Luma gives the cluster back to BMW for a warning.', speedTimeout: 'Missing for this long, the speed is a dash; 4 seconds later Luma leaves.', oneTheme: 'The same theme in every driving mode.', merMapSize: 'Full width sends twice as much to the cluster and can lag.',
    bmrFill: 'The boomerang itself, as far as it is filled. Its shadow takes the same color; the corner gauges stay gray.', bmrFloor: 'The light on the floor under the foot.',
    bmrArc: 'eDrive: blue climbs as the electric motor drives, and drops below 0 as braking charges.',
    galleryOnTrip: 'The average, the distance and the average speed of the car\'s own trip computer.', id8driveOnTrip: 'The average, the distance and the average speed of the car\'s own trip computer.', id8driveOnSpeed: 'The speed in the middle, large, and nothing else there. It then is not outside.',
    galleryColor: 'The light in the glass, the scales, the widgets and the floor. Warnings and the redline stay amber and red. Alpina shines green in the Sport modes.', id8driveColor: 'The light in the wings, the widgets and the floor. Warnings and the redline stay amber and red. Alpina shines green in the Sport modes.',
    msportCenter: 'What stands inside the right arc. The BC button steps through all of them.', msportOnMap: 'Between the arcs, whenever a phone sends one, whatever stands at the right.', msportTurn: 'Arrow, distance, street and lanes, when the phone tells the car. Apple Maps does; Waze shows its turns only in its own map.', msportRow: 'Range, clock and outside temperature stand where BMW has its own row. Off shows BMW\'s. Warning lights always show.', msportLimit: 'The limit the car reads; no sign while it reads none. The speed turns amber when you are well over it.', msportBadge: 'Over the middle. It makes room for a turn.', msportBoth: 'The speed in the other unit too, small, under the line.',
    msportPure: 'Only the gauges on true black, without the two dark blades beside the map.',
    msportStreet: 'The street and the driving mode at the foot are BMW\'s own, seen through an opening: no street if BMW shows none. The gear\'s letter always shows.', msportUnits: 'One switch for everything on this theme: speed, range, temperatures, tire pressure and boost. Or each as it is under Settings > Units and clock; the pressures then go with the speed.', msportRight: 'For a plug-in hybrid. ePower is the electric motor\'s power in percent, and under its zero how hard the battery is charged. By itself: ePower while the engine stands, the revs while it runs.', msportOnTrip: 'The average, the distance and the average speed of the car\'s own trip computer.', msportOnClean: 'Nothing inside the right arc.',
    id8driveCenter: 'What stands between the wings. Without a phone map the song stands there. The BC button steps through all of them.', id8driveTurn: 'Arrow, distance, street and lanes, when the phone tells the car. Apple Maps does; Waze shows its turns only in its own map.', id8driveRow: 'Battery, clock, outside temperature and range stand where BMW has its own row. Off shows BMW\'s. Warning lights always show.', id8driveLimit: 'The limit the car reads; no sign while it reads none. The speed turns amber when you are well over it.',
    id8driveUnits: 'One switch for everything on this theme: speed, range, temperatures, tire pressure and boost. Or each as it is under Settings > Units and clock; the pressures then go with the speed.', id8driveRight: 'For a plug-in hybrid. ePower is the electric motor\'s power in percent, and under its zero how hard the battery is charged. By itself: ePower while the engine stands, the revs while it runs.', id8driveTires: 'BMW\'s look has the pressures alone, in psi or bar. The car from above has the temperatures too.',
    galleryUnits: 'One switch for everything on this theme: speed, range, mileage, temperatures, tire pressure and boost. Or each as it is under Settings > Units and clock; the pressures then go with the speed.',
    galleryRight: 'For a plug-in hybrid. eDrive is the electric motor\'s power in percent, and under its zero how hard the battery is charged. By itself: eDrive while the engine stands, the revs while it runs.', galleryTires: 'BMW\'s look has the pressures alone, in psi or bar. The car from above has the temperatures too.',
    galleryCenter: 'What stands between the wings. Without a phone map the song stands there. The BC button steps through all of them.', galleryTurn: 'Arrow, distance, street and lanes, when the phone tells the car. Apple Maps does; Waze shows its turns only in its own map.', galleryRow: 'Fuel, range, clock, mileage, outside temperature and battery stand where BMW has its own row. Off shows BMW\'s. Warning lights always show.',
    slantTurn: 'Arrow, distance, street and lanes, when the phone tells the car. Apple Maps does; Waze shows its turns only in its own map.', mwingTurn: 'Arrow, distance, street and lanes, when the phone tells the car. Apple Maps does; Waze shows its turns only in its own map.',
    slantLeft: 'What stands at the left. Four bars: boost, coolant, electric power and battery; in a petrol car oil and average use in place of the last two. The BC button steps through all of them.', slantRow: 'They stand where BMW has its own. Off shows BMW\'s, with the electric range. Warning lights always show.', slantLimit: 'The limit the car reads. The speed turns amber when you are well over it.',
    mwingCenter: 'Only the center changes, the gauges and everything round it stay as they are. Without a phone map the sign stands there. The BC button steps through all of them.', mwingOnSport: 'Electric power and boost. The car sends no torque or horsepower.', mwingOnG: 'With the largest pull each way since Luma started.', mwingRow: 'They stand where BMW has its own. Off shows BMW\'s, with the electric range. Warning lights always show.', mwingLimit: 'The limit the car reads. The speed turns red when you are well over it.',
    bmrNumbers: 'The exact value beside each scale.', bmrTop: 'What stands over the gear. Blank leaves the place empty.', bmrRail: 'BMW\'s own strip shows range and clock already.', vistaSharp: 'Asks the phone for a larger picture. It can lag.', tankLitres: 'For the fuel gauge.',
};
const WIDGET_NAME = { scales: 'Scales', tires: 'Tires', g: 'G meter', trip: 'Trip computer', setup: 'Vehicle setup', cell: 'Battery bar', values: 'Four values', media: 'Song', map: 'Phone map' };

// the kit's own chrome (header tabs, the settings list) in Luma's amber
Object.assign(themes.THEMES.m_tricolour, { sel: COL.accent, selText: '#ffffff', accent2: COL.accentHi, bg: COL.bg });

class Page {
    constructor(ctx, eng) {
        this.ctx = ctx; this.eng = eng;
        this.tab = 'home';
        this.part = {};            // the part open on each page that has parts
        this.models = {};          // the gallery's pictures, each made at most once in a while
        this.picker = null;
        this.overlay = null;       // { title, lines, foot }: a list over the page (System > Signals)
        this.note = '';
        this.noteAt = 0;
        // a guard of its own: a fault on the centre screen is logged and never takes the design off the cluster (the engine's guard does)
        this.guard = Gd.createErrorGuard({ log: ctx.log || { error() {} } });
        this.g = this.guard.guard;
    }
    start() {
        const ctx = this.ctx;
        this.loop = ctx.loop('MAIN', 5, this.g('page draw', () => this.render()));
        if (this.eng) this.eng.on('status', () => this.kick());
        if (ctx.settings.onChange) ctx.settings.onChange(() => { this.models = {}; this.kick(); });
        if (ctx.onLayout) ctx.onLayout(() => this.kick());
    }
    /** Draws a part; if it throws, the rest of the page is still there. */
    safe(name, draw, instead) {
        try { draw(); } catch (e) { this.guard.record(name, e); try { instead(); } catch (x) { /* nothing instead */ } }
    }
    /** A theme's picture. slow: how many ms an older one still does (the gallery has nine of them, and none is worth a needle that waits). */
    preview(cv, x, y, k, design, slow) {
        if (!this.eng) return;
        this.safe('preview ' + design, () => {
            const old = this.models[design], now = Date.now();
            const m = slow && old && now - old.at < slow && now >= old.at ? old : (this.models[design] = { at: now, model: this.eng.previewModel(design) });
            Pv.draw(cv, x, y, k, m.model);
        }, () => cv.text('No picture', x + 960 * k, y + 360 * k, 16, COL.dim, { align: 'center', literal: true }));
    }
    kick() { if (this.loop && this.loop.kick) this.loop.kick(); }
    goTab(id) { if (TABS.indexOf(id) >= 0) { this.tab = id; this.picker = null; this.overlay = null; this.kick(); } }
    get(k) { return this.ctx.settings.get(k); }
    set(k, v) { this.ctx.settings.set(k, v); this.models = {}; this.kick(); }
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
        cv.gradientRect(0, 0, W, bottom + 8, [[0, COL.top], [1, COL.bg]]);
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
            const body = this[(DESIGN_OF[this.tab] ? 'theme' : this.tab) + 'Tab'];
            if (body) this.safe('page ' + this.tab, () => body.call(this, cv, bottom, st), () => cv.text('This page could not be drawn. The app log says why.', CX, 110, 17, COL.red, { literal: true }));
        } finally {
            if (own) cv.target = target; else delete cv.target;
        }
        if (this.picker) this.drawPicker(cv, bottom);
        else if (this.overlay) this.drawOverlay(cv, bottom);
        const age = Date.now() - this.noteAt;
        if (this.note && age >= 0 && age < 3500) {
            const w = cv.textWidth(this.note, 18, { literal: true }) + 56;
            cv.roundRect((W - w) / 2, bottom - 58, w, 44, 22, COL.accentBg); cv.strokeRoundRect((W - w) / 2, bottom - 58, w, 44, 22, 1, '#f0a02466');
            cv.text(this.note, W / 2, bottom - 29, 18, COL.accentHi, { align: 'center', literal: true });
        }
        return ctx.ui.image('MAIN_GFX', cv);
    }

    rail(cv, bottom, st) {
        cv.fillRect(RAIL.x + RAIL.w + 13, 56, 1, bottom - 64, COL.line);
        const here = DESIGN_OF[this.tab] ? 'themes' : this.tab;
        SECTIONS.forEach((tb, i) => {
            const x = RAIL.x, y = RAIL.y + i * (RAIL.h + RAIL.gap), w = RAIL.w, h = RAIL.h, sel = tb[0] === here, c = sel ? COL.accentHi : COL.dim;
            if (sel) { cv.roundRect(x, y, w, h, 12, COL.cardHi); cv.roundRect(x, y + 16, 4, h - 32, 2, COL.accent); }
            this.icon(cv, tb[0], x + 32, y + h / 2, c);
            cv.text(tb[1], x + 60, y + h / 2 + 7, 19, sel ? '#ffffff' : COL.dim, { font: sel ? 'bold' : 'label', literal: true });
            if (tb[0] === 'system' && st && (st.errors || st.tripped)) cv.circle(x + w - 18, y + h / 2, 5, COL.red);
            cv.target(x, y, w, h, () => this.goTab(tb[0]), 'tab:' + tb[0], 12);
        });
    }
    /** The rail's signs, in lines: a gauge, four tiles, a selector, sliders, a pulse. */
    icon(cv, id, x, y, c) {
        const l = (a, b, d, e) => cv.line(x + a, y + b, x + d, y + e, 2, c);
        if (id === 'home') { cv.polyline([[x - 10, y + 6], [x - 11, y - 1], [x - 7, y - 8], [x, y - 11], [x + 7, y - 8], [x + 11, y - 1], [x + 10, y + 6]], 2, c); l(0, 2, 5, -5); cv.circle(x, y + 2, 2.5, c); }
        else if (id === 'themes') [[-10, -10], [2, -10], [-10, 2], [2, 2]].forEach((p) => cv.strokeRoundRect(x + p[0], y + p[1], 8, 8, 2, 2, c));
        else if (id === 'modes') { l(0, -10, 0, 10); l(-9, -10, -9, 0); l(9, -10, 9, 0); l(-9, 0, 9, 0); cv.circle(x, y + 10, 2.5, c); }
        else if (id === 'hud') { cv.polyline([[x - 11, y - 7], [x + 11, y - 7], [x + 8, y + 5], [x - 8, y + 5], [x - 11, y - 7]], 2, c); l(-5, -1, 5, -1); l(-6, 10, 6, 10); }
        else if (id === 'settings') [[-7, 4], [0, -4], [7, 5]].forEach((p) => { l(-10, p[0], 10, p[0]); cv.circle(x + p[1], y + p[0], 3.5, c); });
        else cv.polyline([[x - 11, y + 1], [x - 5, y + 1], [x - 2, y - 8], [x + 3, y + 8], [x + 6, y + 1], [x + 11, y + 1]], 2, c);
    }

    panel(cv, x, y, w, h) { cv.roundRect(x, y, w, h, 14, COL.card); cv.strokeRoundRect(x, y, w, h, 14, 1, COL.edge); }
    title(cv, x, y, s) { cv.text(s, x, y, 26, '#ffffff', { font: 'bold', literal: true }); }
    chevron(cv, x, y, c, back) { const d = back ? -1 : 1; cv.polyline([[x - 3 * d, y - 6], [x + 3 * d, y], [x - 3 * d, y + 6]], 2, c || COL.faint); }
    /** Words cut to a width. */
    cut(cv, t, size, room, font) { let q = String(t); const o = { literal: true, font }; if (cv.textWidth(q, size, o) <= room) return q; while (q.length > 3 && cv.textWidth(q + '\u2026', size, o) > room) q = q.slice(0, -1); return q.trim() + '\u2026'; }

    button(cv, x, y, w, h, text, run, key, kind) {
        const prim = kind === 'primary', warn = kind === 'warn';
        cv.roundRect(x, y, w, h, 12, prim ? COL.accent : warn ? '#3a1a18' : COL.cardHi);
        if (!prim) cv.strokeRoundRect(x, y, w, h, 12, 1, warn ? '#f04a4366' : COL.edge);
        cv.text(text, x + w / 2, y + h / 2 + 6, 18, prim ? '#191205' : warn ? '#ff9a94' : COL.text, { align: 'center', font: 'bold', literal: true });
        cv.target(x, y, w, h, this.g('button ' + key, () => { const r = run(); if (typeof r === 'string' && r) this.flash(r); this.kick(); }), 'btn:' + key, 12);
    }
    toggle(cv, x, y, on) { cv.roundRect(x, y, 54, 28, 14, on ? COL.accent : COL.track); cv.circle(on ? x + 40 : x + 14, y + 14, 10, on ? '#191205' : '#a9afb9'); }

    /** The parts of a page, side by side; a tap opens one. Returns the open one. */
    parts(cv, id, x) {
        const P = PARTS[id], at = Math.min(this.part[id] || 0, P.length - 1); let px = x;
        P.forEach((p, i) => {
            const w = Math.round(cv.textWidth(p[0], 18, { literal: true, font: 'bold' })) + 40, sel = i === at;
            cv.roundRect(px, 54, w, 42, 21, sel ? COL.accentBg : COL.card); cv.strokeRoundRect(px, 54, w, 42, 21, 1, sel ? '#f0a02488' : COL.edge);
            cv.text(p[0], px + w / 2, 81, 18, sel ? COL.accentHi : COL.dim, { align: 'center', font: sel ? 'bold' : 'label', literal: true });
            cv.target(px, 54, w, 42, () => { this.part[id] = i; this.kick(); }, 'part:' + id + ':' + i, 21);
            px += w + 10;
        });
        return P[at];
    }

    /** One setting: its label, and a switch (bool), minus and plus round the value (number), or its value (choice, opens the picker). */
    row(cv, x, y, w, key, strip) {
        const it = this.item(key), h = ROW.h; if (!it) return;
        cv.roundRect(x, y, w, h, 12, COL.card);
        let label = strip && it.label.indexOf(strip) === 0 ? it.label.slice(strip.length) : it.label; label = label.charAt(0).toUpperCase() + label.slice(1);
        const base = y + h / 2 + 7, say = (room) => cv.text(this.cut(cv, label, 18, room), x + 18, base, 18, COL.text, { literal: true });
        if (it.type === 'bool') {
            const on = this.get(key) === true; say(w - 110); this.toggle(cv, x + w - 72, y + (h - 28) / 2, on);
            cv.target(x, y, w, h, this.g('toggle ' + key, () => this.set(key, !on)), 'set:' + key, 12); return;
        }
        if (it.type === 'number' && it.steps) {
            const S = it.steps, cur = this.get(key); let at = S.indexOf(cur); if (at < 0) { at = 0; S.forEach((s, i) => { if (Math.abs(s - cur) < Math.abs(S[at] - cur)) at = i; }); }
            const bx = x + w - 196, to = (d) => this.g('step ' + key, () => { const i = Math.max(0, Math.min(S.length - 1, at + d)); if (S[i] !== this.get(key)) this.set(key, S[i]); });
            say(w - 230);
            [[bx, -1, at > 0], [bx + 146, 1, at < S.length - 1]].forEach((b) => {
                cv.roundRect(b[0], y + 7, 42, h - 14, 10, COL.cardHi); const c = b[2] ? COL.text : COL.faint, mx = b[0] + 21, my = y + h / 2;
                cv.line(mx - 7, my, mx + 7, my, 2.5, c); if (b[1] > 0) cv.line(mx, my - 7, mx, my + 7, 2.5, c);
                cv.target(b[0], y + 7, 42, h - 14, to(b[1]), (b[1] < 0 ? 'less:' : 'more:') + key, 10);
            });
            cv.text(this.cut(cv, this.display(key), 17, 100), bx + 94, base, 17, COL.accentHi, { align: 'center', font: 'bold', literal: true });
            cv.target(bx + 44, y, 100, h, this.g('pick ' + key, () => { this.picker = { key }; this.kick(); }), 'set:' + key, 12); return;
        }
        const need = cv.textWidth(label, 18, { literal: true }), v = this.cut(cv, this.display(key), 17, Math.max(110, w - 74 - need));
        say(w - 74 - cv.textWidth(v, 17, { literal: true }));
        cv.text(v, x + w - 38, base, 17, COL.accentHi, { align: 'right', literal: true }); this.chevron(cv, x + w - 20, y + h / 2);
        cv.target(x, y, w, h, this.g('pick ' + key, () => { this.picker = { key }; this.kick(); }), 'set:' + key, 12);
    }
    /** Set to petrol: what only a hybrid has is not offered. Found out by itself it still is: a hybrid may not have said so yet. */
    petrol() { return this.get('powertrain') === 'petrol'; }
    /** Settings in two columns, read from left to right, all on the same places. */
    rows(cv, keys, x, w, strip) { const c = (w - 12) / 2; keys.filter((k) => !this.petrol() || Power.offers(k)).forEach((k, i) => this.row(cv, x + (i % 2) * (c + 12), TOP + (i >> 1) * ROW.pitch, c, k, strip)); }

    drawPicker(cv, bottom) {
        const key = this.picker.key, it = this.item(key);
        if (!it) { this.picker = null; return; }
        let opts = it.type === 'choice' ? it.options.filter((o) => !this.petrol() || Power.offers(key, o[0])).map((o) => [o[0], o[1]])
            : (it.steps || []).map((s) => [s, (it.labels && it.labels[String(s)] !== undefined) ? it.labels[String(s)] : s + (it.unit ? ' ' + it.unit : '')]);
        // what is switched on in the kit's own list too stays a choice; here only what can be seen
        cv.fillRect(0, 36, W, bottom - 28, '#000000c0');
        const cols = opts.length > 10 ? 3 : opts.length > 5 ? 2 : 1, per = Math.ceil(opts.length / cols), cw = cols === 1 ? 460 : 350;
        const rowH = 54, help = HELP[key], w = Math.max(cols * cw + (cols - 1) * 12 + 48, 520), top = help ? 96 : 68, h = per * rowH + top + 14, x = (W - w) / 2, y = Math.max(44, 40 + (bottom - 40 - h) / 2);
        this.panel(cv, x, y, w, h);
        cv.text(it.label, x + 26, y + 42, 22, '#ffffff', { font: 'bold', literal: true });
        if (help) cv.text(help, x + 26, y + 70, 16, COL.dim, { literal: true });
        const cur = this.get(key), full = cols === 1 ? w - 48 : cw;
        opts.forEach((o, i) => {
            const ox = x + 24 + Math.floor(i / per) * (cw + 12), oy = y + top + (i % per) * rowH, sel = o[0] === cur;
            cv.roundRect(ox, oy, full, rowH - 8, 10, sel ? COL.accentBg : COL.cardHi); if (sel) cv.strokeRoundRect(ox, oy, full, rowH - 8, 10, 1, '#f0a02488');
            cv.text(this.cut(cv, o[1], 18, full - 60), ox + 18, oy + 29, 18, sel ? COL.accentHi : COL.text, { literal: true });
            if (sel) cv.polyline([[ox + full - 32, oy + 23], [ox + full - 26, oy + 29], [ox + full - 15, oy + 17]], 2.5, COL.accent);
            cv.target(ox, oy, full, rowH - 8, this.g('choose', () => { this.picker = null; this.set(key, o[0]); }), 'opt:' + i, 10);
        });
        // the panel itself does nothing, the backdrop closes the picker: registered after the options (a tap goes to the first target under it)
        cv.target(0, 36, W, bottom, () => { this.picker = null; this.kick(); }, 'pick:close');
    }

    /** A list over the page; a tap or a press anywhere closes it. */
    drawOverlay(cv, bottom) {
        const o = this.overlay, x = 60, y = 46, w = W - 120, h = bottom - 56;
        cv.fillRect(0, 36, W, bottom - 36 + 8, '#000000c8');
        this.panel(cv, x, y, w, h);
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
     * System > Speed limit signals, Drive signals: the names in this head unit's own interface list that may carry the recognized
     * speed limit or the limiter's state (mt_probe.js: one file read, nothing subscribed). For a photo.
     */
    carSignals(what) {
        const res = Probe.find(undefined, what), lines = Probe.lines(res);
        const log = this.ctx.log;
        if (!res.ok) { this.overlay = { title: 'Car signals', lines: [res.error, Probe.CATALOG], foot: 'Tap to close.' }; if (log) log.warn('car signals: ' + res.error); return; }
        if (log) { log.info('car signals: ' + res.hits.length + ' of ' + res.interfaces + ' interfaces'); lines.forEach((l) => log.info('car signal ' + l)); }
        this.overlay = { title: (what === 'drive' ? 'Car signals of the drive\'s settings, torque and power (' : 'Car signals that may carry the speed limit or the limiter (') + res.hits.length + ' in ' + res.interfaces + ' interfaces)',
            lines: lines.length ? lines : ['None of this car\'s interface names look related.'], foot: 'Photograph this list. Tap to close.' };
    }

    /** What the centre screen can do here: the kit's GPU renderer (touch on these pages) and the controller gate (the knob). */
    screenInfo() {
        const d = this.ctx.display, g = d && d.gpu;
        if (!g || !g.ready) return 'software picture: use the bar\'s All settings (no GPU renderer)';
        const touch = !!g.touch, knob = !!(g.info && g.info.controller);
        return 'GPU renderer \u00b7 touch ' + (touch ? 'on' : 'off') + ' \u00b7 iDrive knob on these pages: ' + (knob ? 'yes' : 'no (install the Controller gate, or use All settings)');
    }

    /* ---------------- pages ---------------- */
    homeTab(cv, bottom, st) {
        const eng = this.eng, on = !!(st && st.showing), enabled = this.get('enabled') !== false, k = 0.40, pw = 1920 * k, ph = 720 * k, id = (st && st.design) || 'mtrack';
        this.preview(cv, CX, 60, k, id);
        cv.target(CX, 60, pw, ph, () => this.goTab(PAGE_OF[id]), 'home:preview', 10);
        const x = CX + pw + 28, w = CR - x;
        cv.circle(x + 8, 82, 7, on ? COL.green : enabled ? COL.accent : COL.faint);
        cv.text(on ? M.THEME_LABEL[st.design] : enabled ? 'BMW cluster' : 'Luma is off', x + 28, 92, 30, '#ffffff', { font: 'bold', literal: true });
        cv.text(this.cut(cv, st ? (st.reasonDetail ? st.reasonDetail : st.reasonText) : 'The engine did not start: see System', 17, w), x, 126, 17, on ? COL.dim : COL.accentHi, { literal: true });
        const y = 148; cv.roundRect(x, y, w, 56, 12, COL.card); cv.text('Luma', x + 20, y + 35, 19, COL.text, { font: 'bold', literal: true }); this.toggle(cv, x + w - 74, y + 14, enabled);
        cv.target(x, y, w, 56, this.g('button enabled', () => this.set('enabled', !enabled)), 'btn:enabled', 12);
        if (st && st.restore) this.button(cv, x, y + 68, w, 56, 'Resume Luma', () => eng.resume(), 'resume', 'primary');
        else this.button(cv, x, y + 68, w, 56, 'BMW display now', () => eng && eng.restore(), 'restore', '');
        if (st && st.demo) this.button(cv, x, y + 136, w, 56, 'Stop demo', () => eng.stopDemo('stopped'), 'demo', 'warn');
        else this.button(cv, x, y + 136, w, 56, 'Play demo', () => eng && eng.startDemo(st && st.theme), 'demo', '');
        // the theme of this driving mode, a tap away
        const one = this.get('oneTheme'), all = one && one !== 'off', key = all ? 'oneTheme' : st && st.mode ? M.KEY[st.mode] : 'modeFallback', now = st ? st.theme : '';
        cv.text(all ? 'Theme for every driving mode' : st && st.mode ? 'Theme for ' + M.LABEL[st.mode] : 'Theme while the car sends no driving mode', CX, 386, 18, COL.dim, { literal: true });
        const L = M.DESIGNS.concat('factory'), cw = (CW - (L.length - 1) * 12) / L.length;
        L.forEach((d, i) => {
            const cx = CX + i * (cw + 12), sel = d === now; cv.roundRect(cx, 402, cw, 58, 12, sel ? COL.accentBg : COL.card); cv.strokeRoundRect(cx, 402, cw, 58, 12, 1, sel ? '#f0a02499' : COL.edge);
            cv.text(M.THEME_LABEL[d], cx + cw / 2, 438, 19, sel ? COL.accentHi : COL.text, { align: 'center', font: sel ? 'bold' : 'label', literal: true });
            cv.target(cx, 402, cw, 58, this.g('theme now', () => { this.set(key, d); }), 'now:' + d, 12);
        });
        cv.text(st && st.demo ? 'Demo: simulated values, marked DEMO on the cluster.' : st && !st.parked ? 'The demo plays only while parked.' : 'Tap the picture to change what this theme shows.', CX, 492, 16, COL.faint, { literal: true });
    }
    themesTab(cv, bottom, st) {
        const gap = 14, w = (CW - 4 * gap) / 5, k = (w - 20) / 1920, h = 172;
        M.DESIGNS.forEach((d, i) => {
            const x = CX + (i % 5) * (w + gap), y = 62 + Math.floor(i / 5) * (h + 18), on = st && st.showing && st.design === d;
            this.panel(cv, x, y, w, h); if (on) cv.strokeRoundRect(x, y, w, h, 14, 2, COL.accent);
            this.preview(cv, x + 10, y + 10, k, d, 1500);
            cv.text(M.THEME_LABEL[d], x + 16, y + h - 42, 20, '#ffffff', { font: 'bold', literal: true });
            cv.text(on ? 'On the cluster' : SAY[d], x + 16, y + h - 17, 16, on ? COL.accentHi : COL.dim, { literal: true }); this.chevron(cv, x + w - 20, y + h - 46);
            cv.target(x, y, w, h, () => this.goTab(PAGE_OF[d]), 'theme:' + d, 14);
        });
        cv.text('Tap a theme to change what it shows. Driving modes, at the left, says when each one is used.', CX, 62 + 2 * (h + 18) + 14, 16, COL.faint, { literal: true });
    }
    /** A theme's own page: back, its parts, their settings, its picture and what can be tried. */
    themeTab(cv, bottom, st) {
        const id = DESIGN_OF[this.tab], name = M.THEME_LABEL[id], eng = this.eng;
        cv.roundRect(CX, 54, 42, 42, 21, COL.card); cv.strokeRoundRect(CX, 54, 42, 42, 21, 1, COL.edge); this.chevron(cv, CX + 20, 75, COL.text, true); cv.target(CX, 54, 42, 42, () => this.goTab('themes'), 'back', 21);
        this.title(cv, CX + 58, 84, name);
        const part = this.parts(cv, this.tab, CX + 58 + 170), k = 0.25, px = CR - 1920 * k, lw = px - 24 - CX;
        if (part[1] === 'widgets') this.widgets(cv, CX, lw); else this.rows(cv, part[1], CX, lw, name + ': ');
        this.preview(cv, px, 60, k, id);
        const by = 60 + 720 * k + 22, bw = (1920 * k - 12) / 2, list = [];
        if (id !== 'meridian') list.push(st && st.demo ? ['Stop demo', () => eng.stopDemo('stopped'), 'pdemo', 'warn'] : ['Play demo', () => eng.startDemo(id), 'pdemo', 'primary'], [id === 'boomerang' ? 'Next widget' : id === 'mtrack' ? 'Slide panel' : 'Next page', () => eng.nextPage(), 'pnext', '']);
        if (id === 'mtrack') { const run = st && st.ring && st.ring.lapRunning; list.push([run ? 'Stop lap' : 'Start lap', () => { eng.lapToggle(); }, 'plap', run ? 'warn' : ''], ['Reset lap', () => { eng.lapReset(); }, 'plapreset', '']); }
        if (id === 'apex') { const rows = (R) => { Ax.ROW_KEYS.forEach((key, i) => { if (this.get(key) !== R[i]) this.set(key, R[i]); }); }; list.push(['Default rows', () => rows(Ax.DEFAULT_ROWS), 'arows', ''], ['Sport rows', () => rows(eng.sportRows()), 'asport', '']); }
        if (eng) list.forEach((b, i) => this.button(cv, px + (i % 2) * (bw + 12), by + (i >> 1) * 62, bw, 50, b[0], b[1], b[2], b[3]));
        if (id === 'meridian') ((st && st.meridian) || [['Now', 'no driving mode uses it', 1]]).forEach((r, i) => {
            cv.text(r[0], px, by + 8 + i * 24, 15, COL.faint, { font: 'bold', literal: true }); cv.text(this.cut(cv, r[1], 15, 1920 * k - 118), px + 118, by + 8 + i * 24, 15, [COL.green, COL.text, COL.accentHi][r[2]], { literal: true });
        });
        const foot = { slant: 'The BC button steps through the widgets at the left.', gallery: 'The BC button steps through the pages in the center. mph or km/h: Units.', id8drive: 'The BC button steps through the pages in the center. mph or km/h: Units.', msport: 'The BC button steps through the widgets in the right arc. mph or km/h: Units.', mtrack: 'The BC button opens the side panel: the phone\'s map, or tires and trip.', meridian: 'Based on Meridian by Drake1804 (GPL-3.0). Units are under Settings.' }[id] || (id === 'boomerang' ? 'The BC button ' + ({ left: 'changes the left widget', both: 'changes the right widget', theme: 'changes the theme', peek: 'shows BMW\'s own page', off: 'does nothing here' }[this.get('bcMode')] || 'changes the right widget') + '. Choose under Settings > BC button.' : 'The BC button steps through the pages in the center.');
        cv.text(foot, CX, bottom - 12, 16, COL.faint, { literal: true });
    }
    /** iD7 Track's widgets in one table: a switch for each, and which side it stands at. */
    widgets(cv, x0, w0) {
        const c = (w0 - 12) / 2, L = this.get('bmrL'), R = this.get('bmrR'), use = Bm.enabled((k) => this.get(k)), cfg = Bm.configOf((k) => this.get(k));
        Object.keys(Bm.SWITCH).forEach((id, i) => {
            const x = x0 + (i % 2) * (c + 12), y = TOP + (i >> 1) * 72, h = 62, on = use.indexOf(id) >= 0, key = Bm.SWITCH[id];
            cv.roundRect(x, y, c, h, 12, COL.card);
            this.toggle(cv, x + 14, y + 17, on); cv.target(x, y, c - 178, h, this.g('widget ' + id, () => { this.set(key, !on); }), 'set:' + key, 12);
            cv.text(this.cut(cv, WIDGET_NAME[id], 18, c - 270), x + 82, y + 38, 18, on ? COL.text : COL.faint, { literal: true });
            [['Left', 'bmrL', L, cfg.left], ['Right', 'bmrR', R, cfg.right]].forEach((s, j) => {
                const bx = x + c - 172 + j * 82, sel = on && s[3] === id;
                cv.roundRect(bx, y + 11, 74, 40, 10, sel ? COL.accentBg : COL.cardHi); if (sel) cv.strokeRoundRect(bx, y + 11, 74, 40, 10, 1, '#f0a02499');
                cv.text(s[0], bx + 37, y + 37, 16, sel ? COL.accentHi : on ? COL.dim : COL.faint, { align: 'center', font: sel ? 'bold' : 'label', literal: true });
                // chosen again: nothing at that side
                cv.target(bx, y + 11, 74, 40, this.g('side', () => { this.set(s[1], sel ? 'none' : id); }), s[1] + ':' + id, 10);
            });
        });
// beside the last one, or under them all
        const n = Object.keys(Bm.SWITCH).length, odd = n % 2 === 1, tx = x0 + (odd ? c + 26 : 0), ty = TOP + (odd ? (n >> 1) : n / 2) * 72 + (odd ? 27 : 22);
        ['Left and Right put a widget at that side.', 'Tap again for nothing there.'].forEach((q, k) => cv.text(q, tx, ty + k * 24, 16, COL.dim, { literal: true }));
    }
    modesTab(cv, bottom, st) {
        this.title(cv, CX, 84, 'Which theme in which driving mode');
        const L = M.DESIGNS.concat('factory'), x1 = CX + 300, cw = (CR - x1) / L.length, one = this.get('oneTheme'), all = !!one && one !== 'off';
        L.forEach((d, i) => cv.text(d === 'factory' ? 'BMW' : M.THEME_LABEL[d], x1 + (i + 0.5) * cw, 116, 17, COL.dim, { align: 'center', font: 'bold', literal: true }));
        const list = [['oneTheme', 'Every mode the same']].concat(M.SLOTS.map((s) => [M.KEY[s], M.LABEL[s], s]), [['modeFallback', 'No mode from the car', null]]), h = 42;
        list.forEach((r, n) => {
            const y = 128 + n * (h + 5), first = n === 0, now = !all && !!st && (st.mode || null) === (r[2] === undefined ? 0 : r[2]), dead = all && !first, cur = this.get(r[0]);
            cv.roundRect(CX, y, CW, h, 10, now ? COL.cardHi : COL.card); if (now) cv.roundRect(CX, y + 10, 4, h - 20, 2, COL.accent);
            cv.text(r[1], CX + 18, y + 27, 18, dead ? COL.faint : now ? '#ffffff' : COL.text, { font: now || first ? 'bold' : 'label', literal: true }); if (now) cv.text('now', x1 - 16, y + 27, 15, COL.accentHi, { align: 'right', literal: true });
            L.forEach((d, i) => {
                const x = x1 + i * cw, sel = cur === d, mx = x + cw / 2, my = y + h / 2;
                if (sel) { cv.circle(mx, my, 11, dead ? COL.track : COL.accent); cv.polyline([[mx - 5, my], [mx - 1, my + 4], [mx + 6, my - 4]], 2.5, dead ? COL.faint : '#191205'); } else { cv.circle(mx, my, 10, COL.track); cv.circle(mx, my, 8, now ? COL.cardHi : COL.card); }
                // the same for every mode: chosen again, each mode has its own again
                cv.target(x, y, cw, h, this.g('mode ' + r[0], () => { if (dead) this.set('oneTheme', 'off'); this.set(r[0], first && sel ? 'off' : d); }), 'set:' + r[0] + (i ? ':' + d : ''), 10);
            });
        });
    }
    /** The head-up display: its parts, each by itself, and how they look together. */
    hudTab(cv, bottom, st) {
        this.title(cv, CX, 84, 'HUD');
        const part = this.parts(cv, 'hud', CX + 90), px = CR - 480, lw = px - 24 - CX, on = this.get('hudOn') === true, h = st && st.hud;
        this.rows(cv, part[1], CX, lw, 'HUD: '); this.preview(cv, px, 60, 0.25, 'hud');
        const y = 60 + 288 + 30; cv.circle(px + 8, y - 6, 6, h && h.why === 'Showing' ? COL.green : on ? COL.accent : COL.faint); cv.text(this.cut(cv, on ? (h ? h.why : '') : 'Off', 17, 440), px + 24, y, 17, on ? COL.text : COL.dim, { literal: true });
        const say = { 'Parts': ['BMW\'s speed and speed limit stay. Everything else can be mixed as you like.', 'Yellow and red follow the redline under Settings > Car.', 'Only one app can use the HUD: switch another one off there first.'],
            'Right side': ['Two places beside the gear. The next turn shows while a route runs.', 'A warning takes the first place, and goes when all is well.'], 'Size and place': ['Set it from the driver\'s seat, parked, with the engine on.', 'The seat\'s height and BMW\'s own HUD height move the picture too.'] }[part[0]];
        const sy = TOP + Math.ceil(part[1].length / 2) * ROW.pitch + 24; say.forEach((t, i) => cv.text(t, CX, sy + i * 26, 16, COL.dim, { literal: true }));
    }
    settingsTab(cv, bottom, st) {
        this.title(cv, CX, 84, 'Settings');
        const part = this.parts(cv, 'settings', CX + 170); this.rows(cv, part[1], CX, CW);
        const y = TOP + Math.ceil(part[1].length / 2) * ROW.pitch + 24, bc = st && st.bc; let say = [];
        if (part[0] === 'BC button' && bc) say = [bc.available ? 'The car sends the button. Presses so far: ' + bc.clicks + (bc.lastAt ? ', the last ' + Math.max(0, Math.round((Date.now() - bc.lastAt) / 1000)) + ' s ago.' : '.') : 'No signal from the button yet. Press it once on the stalk.', 'Which widgets it steps through in iD7 Track: Themes > iD7 Track > Widgets.'];
        else if (part[0] === 'Car' && st) say = ['Shown as a ' + (st.petrol ? 'petrol car' : 'plug-in hybrid') + (this.get('powertrain') === 'auto' ? ', found out from its signals.' : '.'), HELP.redline];
        else if (part[0] === 'Units and clock') say = ['The units are Horizon\'s. The other themes show mph, \u00b0F and psi.'];
        else if (part[0] === 'Screen') say = ['Brightness, night and black level are not for Horizon.', HELP.gearWindowX.replace('this', 'the gear letter position')];
        say.forEach((t, i) => cv.text(t, CX, y + i * 26, 16, COL.dim, { literal: true }));
    }
    systemTab(cv, bottom, st) {
        this.title(cv, CX, 84, 'System');
        const part = this.parts(cv, 'system', CX + 170);
        if (part[1] === 'about') { this.about(cv); return; }
        if (!st) { cv.text('The engine did not start. See the app log.', CX, TOP + 20, 18, COL.red, { literal: true }); return; }
        if (Array.isArray(part[1])) { this.rows(cv, part[1], CX, CW); [HELP.ccGuard, HELP.watchdog, HELP.preload].forEach((t, i) => cv.text(t, CX, TOP + 3 * ROW.pitch + 24 + i * 26, 16, COL.dim, { literal: true })); return; }
        this[part[1]](cv, bottom, st);
    }
    /** Why BMW's cluster came back, newest first: what, how long ago, for how long. */
    tookOver(L) {
        const short = { cc: 'Check Control', held: 'BMW needed the screen', locked: 'BMW warning', nospeed: 'no speed from the car', norpm: 'no revs from the car', starting: 'renderer connection lost', renderer: 'renderer gone', layerError: 'renderer refused a part', error: 'error in Luma', mode: 'driving mode', fallback: 'no driving mode', bcpeek: 'BC button', restore: 'you chose it', off: 'switched off' };
        return !L || !L.length ? 'not since the start' : L.slice(-3).reverse().map((x) => (short[x.why] || x.why) + ' ' + (x.ago < 60000 ? Math.round(x.ago / 1000) + ' s' : Math.round(x.ago / 60000) + ' min') + ' ago, ' + (x.ms < 60000 ? (x.ms / 1000).toFixed(1) + ' s' : Math.round(x.ms / 60000) + ' min')).join(' \u00b7 ');
    }
    /** What the car says of its boost, as it comes: 255 is its word for none. */
    boostInfo(b) { if (b && b.engine) return (b.raw === 255 || !b.n ? 'the car has none \u00b7 ' : '') + b.engine; return !b || !b.n ? 'the car has sent nothing' : (b.raw === 255 ? 'the car says it has no value (255)' : 'now ' + b.raw) + ' \u00b7 highest ' + (b.most === null ? '-' : b.most) + ' \u00b7 came ' + b.n + ' times \u00b7 unit ' + (b.unit || 'not known'); }
    /** For a photo: everything that says why Luma shows or does not, and how it keeps up. */
    status(cv, bottom, st) {
        const eng = this.eng, r = st.renderer || {}, p = st.pace;
        const lines = [
            ['Decision', (st.showing ? 'showing' : 'not showing') + ' - ' + st.reasonText],
            ['Renderer', (r.link || 'off') + ' \u00b7 panel ' + (r.target || '-') + (r.holder ? ' (' + r.holder + ')' : '') + ' \u00b7 ' + Object.keys(r.layers || {}).map((k) => r.layers[k] + ' ' + k).join(', ')],
            ['Features', r.features ? Object.keys(r.features).filter((k) => r.features[k] === true).join(', ') : '-'],
            ['Speed', p ? (p.drive ? 'driving: ' : '') + 'Luma ' + p.ticks + '/s, longest gap ' + p.gap + ' ms, work ' + p.mean + ' / ' + p.most + ' ms \u00b7 car: rpm ' + p.rpm + '/s, speed ' + p.speed + '/s' : 'measuring'],
            ['Link', st.msgRate + ' messages/s \u00b7 ' + (st.budget ? st.budget.cap + ' of ' + st.budget.max + ' KB/s' + (st.budget.reason ? ' (' + st.budget.reason + ')' : '') : 'no limit reported')],
            ['HUD', st.hud ? st.hud.why + (st.hud.map ? ' \u00b7 map: ' + st.hud.map : '') + (st.hud.errors.length ? ' \u00b7 ' + st.hud.errors[0].what + ': ' + st.hud.errors[0].reason : '') : '-'],
            ['Phone map', st.phoneMap || '-'],
            ['BMW took over', this.tookOver(st.gaveBack)],
            ['Boost', this.boostInfo(st.boost)],
            ['Errors', st.errors + (st.tripped ? ' (stopped: switch Luma off and on)' : '') + (r.layerError ? ' \u00b7 ' + r.layerError : '')],
            ['Kill file', (st.killed ? 'FOUND' : 'absent') + ' \u00b7 ' + (st.killPath || '')],
            ['This screen', this.screenInfo()],
        ].concat((r.errors || []).slice(-1).map((e) => ['Last error', e.what + ': ' + e.reason]));
        const high = lines.length > 12 ? 24 : 26; this.panel(cv, CX, TOP - 6, CW, lines.length * high + 14);
        lines.forEach((l, i) => { const y = TOP + 18 + i * high; cv.text(l[0], CX + 20, y, 16, COL.faint, { font: 'bold', literal: true }); cv.text(this.cut(cv, l[1], 16, CW - 180), CX + 150, y, 16, l[0] === 'Last error' ? COL.red : COL.text, { literal: true }); });
        const by = bottom - 64, bw = (CW - 36) / 4;
        [st.test ? ['Test pattern off', () => { eng.testPattern(false); }, 'dtest', 'warn'] : ['Test pattern', () => eng.testPattern(true), 'dtest', ''], ['Watchdog test', () => eng.watchdogTest(), 'dwd', ''], ['Speed limit signals', () => this.carSignals(), 'dsig', ''], ['Drive signals', () => this.carSignals('drive'), 'ddrive', '']]
            .forEach((b, i) => this.button(cv, CX + i * (bw + 12), by, bw, 50, b[0], b[1], b[2], b[3]));
    }
    /** Every value Luma listens for: green while it comes, grey when the car has never sent it. */
    signals(cv, bottom, st) {
        const fmt = (x) => {
            if (x === null || x === undefined) return '';
            if (typeof x === 'number') return String(Math.round(x * 10) / 10);
            if (typeof x === 'object' && 'FL' in x) return ['FL', 'FR', 'RL', 'RR'].map((c) => (typeof x[c] === 'number' ? String(Math.round(x[c] * 10) / 10) : '-')).join(' ');
            if (typeof x === 'object' && typeof x.h === 'number' && typeof x.m === 'number') return x.h + ':' + (x.m < 10 ? '0' : '') + x.m;
            return typeof x === 'object' ? JSON.stringify(x) : String(x);
        };
        const rows = st.telemetry || [], cols = 3, per = Math.max(1, Math.ceil(rows.length / cols)), cw = (CW - 24) / cols, pitch = Math.min(30, (bottom - TOP - 12) / per);
        for (let c = 0; c < cols; c++) this.panel(cv, CX + c * (cw + 12), TOP - 6, cw, per * pitch + 14);
        rows.forEach((row, i) => {
            const x = CX + Math.floor(i / per) * (cw + 12) + 16, y = TOP + 18 + (i % per) * pitch, ok = row[1] === 'present';
            cv.circle(x + 5, y - 5, 4, ok ? COL.green : row[1] === 'missing' ? COL.track : COL.accent);
            cv.text(row[0], x + 20, y, 15, ok ? COL.text : COL.dim, { literal: true }); cv.text(ok ? this.cut(cv, fmt(row[2]), 15, cw - 190) : row[1], x + cw - 32, y, 15, ok ? COL.accentHi : COL.faint, { align: 'right', literal: true });
        });
    }
    about(cv) {
        cv.text('Luma ' + this.version(), CX, TOP + 30, 32, '#ffffff', { font: 'bold', literal: true });
        [
            'A cluster theme for BMW iDrive 7 (MGU, KOMBI4) with ten designs, Ring, Apex, Vista, iD7 Track, iD8 Road View, iD8 Sport, iD8 Focus, iD8 Drive, iD7 M-Sport and Horizon, drawn through cluster-render.',
            'Read-only: Luma never writes to the car, codes nothing and changes no firmware. One setting, off as delivered, reads boost from the engine\'s unit.',
            'BMW\'s warning lights stay above the theme. Luma steps aside for Check Control messages, warnings, missing speed or rpm, and renderer errors.',
            'Unofficial. Not made, approved or supported by BMW. Use at your own risk; set it up parked.',
            '',
            'Horizon is based on Meridian, Copyright (C) 2026 Drake1804, GPL-3.0-or-later. Luma with it: GPL-3.0-or-later, no warranty.',
            'Source: github.com/2330m/Luma. Built on M Track (MIT, markwwd), MGU App Kit (MIT, cauliflowermossgrape/idrive7-apps),',
            'the cluster-render client (MPL-2.0, robertnisipeanu/idrive-apps), and the typefaces Inter, Saira and Barlow (SIL OFL 1.1).',
            'To remove it: switch Luma off (BMW\'s cluster at once), or remove the app in the MGU Store.',
        ].forEach((l, i) => cv.text(l, CX, TOP + 72 + i * 30, 17, i === 3 ? COL.accentHi : i > 4 ? COL.dim : COL.text, { literal: true }));
    }
}
module.exports = { Page, TABS, PARTS, DESIGN_OF };
