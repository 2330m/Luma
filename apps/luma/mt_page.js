'use strict';
/**
 * mt_page.js - Luma's app on the center screen, in four sections: Home (what shows, and the theme of each driving mode), Themes (one large blueprint at a time;
 * Use puts it in a driving mode, Customize opens its settings beside its live picture), HUD, Settings (the car, the units, and what Luma says of itself).
 * Drawn on the MGU App Kit's canvas screen (1600 x 520 logical px). With the kit's GPU renderer every element registered with cv.target() takes a tap on the
 * touchscreen and the iDrive controller's turn and press, in drawing order (the rail first, then the page). Without it the same picture goes to the HMI as an
 * image and the kit's own settings list (the bar's "All settings") does the rest. Node 8. Every handler runs inside the page's error guard.
 */
const Power = require('./mt_power');
const G = require('./kit/gauges');
const themes = require('./kit/themes');
const M = require('./mt_modes');
const Gd = require('./mt_guard');
const Pv = require('./mt_preview');
const { Pictures } = require('./mt_pictures');
const { setImage } = require('./kit/record');
const Probe = require('./mt_probe');
const Ax = require('./mt_apex_state');
const Bm = require('./mt_boomerang_state');

const W = 1600, H = 520;
const COL = {
    bg: '#05070c', top: '#0a101d', text: '#eef3fb', dim: '#9aa8bd', faint: '#66758c', line: '#ffffff12',
    card: '#0e1524', cardHi: '#18233a', edge: '#24334f', accent: '#2b78d8', accentHi: '#7cc4ff', accentBg: '#12315c', red: '#ff4b4b', green: '#4cc38a', track: '#2a374d',
    paper: '#071022', sky: '#5fb8ee', navy: '#2a4fae', hot: '#e5273a',
};
const RAIL = { x: 12, y: 52, w: 112, h: 106, gap: 8 };
/** The page: its left and right edge, and where its rows begin. */
const CX = 146, CR = 1584, CW = CR - CX, TOP = 116;
/** A row's height, and how far apart they stand. */
const ROW = { h: 50, pitch: 60 };
const SECTIONS = [['home', 'Home'], ['themes', 'Themes'], ['hud', 'HUD'], ['settings', 'Settings']];
/** The themes' own pages, by the design's name in the engine. */
const PAGE_OF = { mtrack: 'ring', apex: 'apex', vista: 'vista', boomerang: 'boomerang', mwing: 'mwing', slant: 'slant', gallery: 'gallery', id8drive: 'id8drive', msport: 'msport', meridian: 'meridian' }, DESIGN_OF = {};
Object.keys(PAGE_OF).forEach((k) => { DESIGN_OF[PAGE_OF[k]] = k; });
const SAY = { mtrack: 'White dial, lap timer', apex: 'Shift lights, seven rows', vista: 'Everything over the full width', boomerang: 'M style, a widget each side', mwing: 'Blue speed, red revs', slant: 'Four bars, a large gear', gallery: 'Warm glass, the song', id8drive: 'Open wings, speed outside', msport: 'White arcs, red needles', meridian: 'The phone\'s map', factory: 'Luma stays away' };
/** Every page there is (tests, goTab). */
const TABS = ['home', 'themes', 'use', 'ring', 'apex', 'vista', 'boomerang', 'mwing', 'slant', 'gallery', 'id8drive', 'msport', 'meridian', 'hud', 'settings'];
/** What older names open now. */
/** What is too long for a card on Home. */
const MODE_SHORT = { sportind: 'SPORT IND.' };
/** Its owner's own M, each half in two convex pieces: color, points round its middle (the sign of mt_mwing.js). */
const M_SIGN = [['#4fc0fa', 1], ['#ff2a36', -1]].reduce((o, h) => o.concat([[h[0], [[-48, -22], [-41.4, -34], [-32, -34], [-32, 24]]], [h[0], [[-48, -22], [-32, 24], [-37.5, 34], [-48, 34]]], ['#2f6bf2', [[-28, -34], [-15.5, -34], [0.4, -5.8], [-28, -28]]], ['#2f6bf2', [[-28, -28], [0.4, -5.8], [0.4, 20], [-1.5, 20]]]].map((q) => [q[0], q[1].map((e) => [e[0] * h[1], e[1]])])), []);
const MODE_KEYS = M.SLOTS.map((q) => M.KEY[q]).concat('modeFallback');
const WAS = { modes: ['use'], system: ['settings', 'Status'] };
/** Every theme there is to choose, BMW's own cluster last; the head-up display's styles have their names from the setting. */
const CHOICE = M.DESIGNS.concat('factory');

/** What stands on the pages with parts: [the part's name, its settings]. 'widgets', 'status', ...: drawn by a method of its own. */
const PARTS = {
    ring: [['Look', { chips: ['ringDial', 'ringNeedle', 'ringBezel'] }], ['Gauges', ['ringLT', 'ringRT', 'ringLB', 'ringRB', 'ringWell', 'ringElectric']], ['More', ['ringOutside', 'ringClock']]],
    apex: [['Look', { chips: ['apexColor', 'apexCenter'] }], ['Rows', Ax.ROW_KEYS], ['More', ['apexMode', 'apexCover', 'apexSport', 'apexFlipG']]],
    vista: [['Look', { chips: ['vistaColor', 'vistaCenter'] }], ['Pages', ['vistaTurn', 'vistaLeft', 'vistaRight', 'vistaPill', 'vistaLimit']], ['Phone map', ['vistaMap', 'vistaSharp']], ['More', ['vistaSport', 'vistaCover', 'vistaInset']]],
    boomerang: [['Widgets', 'widgets'], ['Colors', { chips: ['bmrFill', 'bmrWing', 'bmrNeedle'] }], ['Gauges', ['bmrL1', 'bmrR1', 'bmrL2', 'bmrR2', 'bmrCornerL', 'bmrCornerR', 'bmrCount', 'bmrNumbers', 'bmrGRange', 'bmrFlipG']], ['Layout', ['bmrStrip', 'bmrArc', 'bmrBig', 'bmrGear', 'bmrShift', 'bmrBars', 'bmrTop', 'bmrLimit', 'bmrMessages', 'bmrWait', 'bmrRail']], ['More', ['bmrPure', 'bmrFloor', 'bmrShade', 'bmrTails', 'bmrFoot']]],
    mwing: [['Look', { chips: ['mwingCenter', 'mwingTurn'] }], ['Widgets', ['mwingOnMap', 'mwingOnEngine', 'mwingOnSport', 'mwingOnG', 'mwingOnTires', 'mwingOnSetup', 'mwingOnMedia']], ['More', ['mwingSecond', 'mwingLimit', 'mwingRow']]],
    slant: [['Look', { chips: ['slantLeft', 'slantTurn'] }], ['Widgets', ['slantOnMap', 'slantOnG', 'slantOnTires', 'slantOnSetup', 'slantOnMedia']], ['More', ['slantLimit', 'slantRow']]],
    gallery: [['Look', { chips: ['galleryColor', 'galleryCenter', 'galleryUnits'] }], ['Widgets', ['galleryOnMap', 'galleryOnEngine', 'galleryOnSport', 'galleryOnTrip', 'galleryOnG', 'galleryOnTires', 'galleryOnSetup', 'galleryOnCompass', 'galleryOnRange']], ['More', ['galleryRight', 'galleryTires', 'galleryTurn', 'galleryRow']]],
    msport: [['Look', { chips: ['msportCenter', 'msportUnits', 'msportRight'] }], ['Widgets', ['msportOnMedia', 'msportOnTrip', 'msportOnEngine', 'msportOnSport', 'msportOnG', 'msportOnTires', 'msportOnSetup', 'msportOnClean']], ['More', ['msportOnMap', 'msportTurn', 'msportPure', 'msportBadge', 'msportBoth', 'msportLimit', 'msportRow', 'msportStreet']]],
    id8drive: [['Look', { chips: ['id8driveColor', 'id8driveCenter', 'id8driveUnits'] }], ['Widgets', ['id8driveOnMap', 'id8driveOnEngine', 'id8driveOnSport', 'id8driveOnTrip', 'id8driveOnG', 'id8driveOnTires', 'id8driveOnSetup', 'id8driveOnSpeed', 'id8driveOnCompass', 'id8driveOnRange']], ['More', ['id8driveRight', 'id8driveTires', 'id8driveTurn', 'id8driveLimit', 'id8driveRow']]],
    meridian: [['Look', { chips: ['merAccent', 'merMapSize'] }], ['Shows', ['merLimit', 'merSong', 'merRange', 'merUse', 'merTemps', 'merOutside', 'merMileage', 'merElectric']], ['More', ['merMap', 'merTurns', 'merWelcome', 'merSum', 'merCold', 'merMessages']]],
    hud: [['Parts', ['hudWhen', 'hudRevs', 'hudLights', 'hudGear', 'hudColor']], ['By style', ['hudMap', 'hudWing']], ['Right side', ['hudA', 'hudB', 'hudWarn']], ['Size and place', ['hudZoom', 'hudSide', 'hudRise']]],
    settings: [['Screen', ['brightness', 'nightDim', 'nightLevel', 'blackLevel', 'mapRate', 'ringGreen', 'gearWindowX', 'carHold', 'startShow']], ['Car', ['powertrain', 'redline', 'tankLitres', 'speedCal', 'dmeBoost']], ['BC button', ['bcMode', 'bcPeekSec']],
        ['Units and clock', ['clock24', 'merSpeedKind', 'merSpeedUnit', 'merDistUnit', 'merTempUnit', 'merFuelUnit']], ['Alerts', ['alertTire', 'alertHeat', 'alertFuel', 'alertIce', 'alertMode', 'alertBmw']], ['Safety', ['autoStart', 'watchdog', 'preload', 'ccGuard', 'speedTimeout']], ['Status', 'status'], ['Signals', 'signals'], ['About', 'about']],
};
/** One sentence for what a label alone does not say: in the picker, and under a row that has room. */
const HELP = {
    galleryOnRange: 'How far the car goes, as it says itself. Nearer: its electric range, or how far until the reserve. Farther: with a full tank at the same consumption.',
    galleryOnCompass: 'Where the car points, on a tape that turns under the arrow. A dash while the car sends no heading.',
    startShow: 'The animation: iD8 Road View, Sport, Focus and Drive and iD7 M-Sport, once when the car starts and only while it stands.',
    alertTire: 'All but the last show in iD8 Road View, Sport, Focus and Drive, for a few seconds; engine or oil too hot as long as it is.', alertBmw: 'BMW\'s messages: the theme stays, and they show at the foot. Off gives them the whole cluster. iD7 Track has its own switch.',
    dmeBoost: 'For a car that sends no boost. It only reads. Off while a scan tool or a coding app is connected.',
    hudStyle: 'Compass shows where the car points, if the car sends it; a dash if not. Angle: eDrive power at the right; with the engine off, the battery at the left. iD8 Road, iD8 Sport and iD8 Wing HUD go round BMW\'s own speed.', hudWing: 'Only in iD8 Wing HUD. By itself: the revs, and ePower while the engine is off; green while the brakes charge.', hudMap: 'Only in iD8 Road, and while the cluster does not show the map. Not yet tried in a car: look at it parked first.', hudWhen: 'It goes with every theme, and with BMW\'s own cluster.', hudLights: 'They light one after another over the last 2,000 rpm before your redline.', hudGear: 'The same way the cluster shows it.',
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
/** The colors a choice has, as it is shown: a field of the color itself, no word. */
const GEMS = { sapphire: '#3b7cf0', emerald: '#22b07a', violet: '#8a63e8', ice: '#55d0ea', silver: '#c3cad4' }, LIGHT = { personal: '#c98d62', sport: '#e0362f', efficient: '#3f8bf0', relax: '#3bb3a0', alpina: '#16309c' };
const SWATCH = { galleryColor: LIGHT, id8driveColor: LIGHT, apexColor: Object.assign({ amber: '#f0a024' }, GEMS), vistaColor: Object.assign({ bronze: '#b98a5e' }, GEMS), merAccent: Object.assign({ copper: '#c9784a' }, GEMS) };
/** What a chip says where the setting's own words are too long for one. */
const SHORT = { 'msportRight:auto': 'Automatic', set: 'As in Settings', 'bmrWing:match': 'Same', 'mwingTurn:map': 'Over the map too', 'slantTurn:map': 'Over the map too' };
const shortOf = (key, o) => SHORT[key + ':' + o[0]] || SHORT[o[0]] || String(o[1]).split(/[:(,]/)[0].trim();
const WIDGET_NAME = { scales: 'Scales', tires: 'Tires', g: 'G meter', trip: 'Trip computer', setup: 'Vehicle setup', cell: 'Battery bar', values: 'Four values', media: 'Song', map: 'Phone map' };

// the kit's own chrome (header tabs, the settings list) in Luma's blue
Object.assign(themes.THEMES.m_tricolour, { sel: COL.accent, selText: '#ffffff', accent2: COL.accentHi, bg: COL.bg });

class Page {
    constructor(ctx, eng) {
        this.ctx = ctx; this.eng = eng;
        this.tab = 'home';
        this.part = {};            // the part open on each page that has parts
        this.models = {};          // the live pictures' values, each made at most once in a while
        this.pick = null;          // the theme Themes shows large (null: the one on the cluster)
        this.mode = null;          // the driving mode a theme is being chosen for (a tap on its card on Home)
        this.was = null;           // Use: what each mode had when the page was opened
        this.pics = new Pictures({ setImage, onReady: () => this.kick(), log: ctx.log });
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
    goTab(name) { const o = WAS[name], id = o ? o[0] : name; if (o && o[1]) this.part[id] = PARTS[id].map((q) => q[0]).indexOf(o[1]); if (TABS.indexOf(id) >= 0) { if (id === 'use' && this.tab !== 'use') this.was = null; this.tab = id; this.picker = null; this.overlay = null; this.kick(); } }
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
            cv.roundRect((W - w) / 2, bottom - 58, w, 44, 22, COL.accentBg); cv.strokeRoundRect((W - w) / 2, bottom - 58, w, 44, 22, 1, COL.sky);
            cv.text(this.note, W / 2, bottom - 29, 18, COL.accentHi, { align: 'center', literal: true });
        }
        return ctx.ui.image('MAIN_GFX', cv);
    }

    rail(cv, bottom, st) {
        const here = DESIGN_OF[this.tab] || this.tab === 'use' ? 'themes' : this.tab;
        SECTIONS.forEach((tb, i) => {
            const x = RAIL.x, y = RAIL.y + i * (RAIL.h + RAIL.gap), w = RAIL.w, h = RAIL.h, sel = tb[0] === here;
            if (sel) { cv.roundRect(x, y, w, h, 6, COL.cardHi); [COL.sky, COL.navy, COL.hot].forEach((c, n) => cv.fillRect(x, y + n * h / 3, 5, h / 3, c)); }
            this.icon(cv, tb[0], x + w / 2, y + 40, sel ? '#ffffff' : COL.dim);
            cv.text(tb[1], x + w / 2, y + 82, 18, sel ? '#ffffff' : COL.dim, { align: 'center', font: sel ? 'bold' : 'label', literal: true });
            if (tb[0] === 'settings' && st && (st.errors || st.tripped)) cv.circle(x + w - 20, y + 22, 6, COL.red);
            cv.target(x, y, w, h, () => { this.mode = null; if (tb[0] === 'themes') this.pick = null; this.goTab(tb[0]); }, 'tab:' + tb[0], 6);
        });
    }
    /** The rail's signs, in lines: a house, a cluster, a windshield, sliders. */
    icon(cv, id, x, y, c) {
        const l = (a, b, d, e) => cv.line(x + a, y + b, x + d, y + e, 2.4, c), p = (q) => cv.polyline(q.map((e) => [x + e[0], y + e[1]]), 2.4, c);
        if (id === 'home') p([[-14, 0], [0, -13], [14, 0], [10, 0], [10, 13], [4, 13], [4, 4], [-4, 4], [-4, 13], [-10, 13], [-10, 0], [-14, 0]]);
        else if (id === 'themes') { p([[-6, -10], [-13, -10], [-18, 0], [-12, 10], [-6, 10]]); p([[6, -10], [13, -10], [18, 0], [12, 10], [6, 10]]); l(-4, 4, 5, -5); }
        else if (id === 'hud') { p([[-13, -11], [13, -11], [18, 11], [-18, 11], [-13, -11]]); l(-7, 4, -3, 4); l(0, 4, 8, 4); }
        else [[-9, 5], [0, -6], [9, 2]].forEach((q) => { l(-15, q[0], 15, q[0]); cv.circle(x + q[1], y + q[0], 4.5, c); });
    }

    /** Three lengths of color under a title. */
    stripe(cv, x, y, w) { const n = (w || 96) / 3; [COL.sky, COL.navy, COL.hot].forEach((c, i) => cv.fillRect(x + i * n, y, n, 4, c)); }
    /** A field that leans, as everything that can be pressed here. */
    lean(cv, x, y, w, h, c) { const d = Math.min(14, h * 0.24); cv.quad([[x + d, y], [x + w, y], [x + w - d, y + h], [x, y + h]], c); }
    leanEdge(cv, x, y, w, h, c, t) { const d = Math.min(14, h * 0.24); cv.polyline([[x + d, y], [x + w, y], [x + w - d, y + h], [x, y + h], [x + d, y]], t || 1.5, c); }
    frame(cv, x, y, w, h, on) { if (on) cv.strokeRoundRect(x - 4, y - 4, w + 8, h + 8, 6, 3, COL.sky); else cv.strokeRoundRect(x, y, w, h, 3, 1, COL.edge); }
    /** A theme's blueprint, in the color it is set to; BMW's own cluster has none of Luma's. size: 1, 2, 4 (mt_pictures.js). */
    picOf(design) { const c = design === 'gallery' ? this.get('galleryColor') : design === 'id8drive' ? this.get('id8driveColor') : '', n = design + ':' + c; return c && this.pics.has(n) ? n : design; }
    picture(cv, name, x, y, w, h, size) {
        cv.fillRect(x, y, w, h, COL.paper);
        if (name === 'factory') { const k = h / 288; cv.text('BMW', x + w / 2, y + h / 2 + 12 * k + 2, Math.max(15, 54 * k), COL.dim, { align: 'center', font: 'bold', literal: true }); if (k > 0.6) cv.text('The cluster the car came with', x + w / 2, y + h / 2 + 54, 19, COL.faint, { align: 'center', literal: true }); return; }
        const id = this.pics.id(name, size); if (id) cv.image(id, x, y, w, h);
    }
    /** What a driving mode shows now. */
    themeOf(key) { const one = this.get('oneTheme'), t = one && one !== 'off' ? one : this.get(key); return CHOICE.indexOf(t) >= 0 ? t : 'factory'; }
    /** A theme for one mode: what was the same in every mode is then each mode's own, as it was seen. */
    give(key, theme) { const one = this.get('oneTheme'); if (one && one !== 'off') { MODE_KEYS.forEach((k) => { if (k !== key) this.set(k, one); }); this.set('oneTheme', 'off'); } this.set(key, theme); }

    panel(cv, x, y, w, h) { cv.roundRect(x, y, w, h, 14, COL.card); cv.strokeRoundRect(x, y, w, h, 14, 1, COL.edge); }
    title(cv, x, y, s) { const w = cv.text(s, x, y, 30, '#ffffff', { font: 'bold', literal: true }); this.stripe(cv, x, y + 12); return w || cv.textWidth(s, 30, { font: 'bold', literal: true }); }
    chevron(cv, x, y, c, back) { const d = back ? -1 : 1; cv.polyline([[x - 3 * d, y - 6], [x + 3 * d, y], [x - 3 * d, y + 6]], 2, c || COL.faint); }
    /** Words cut to a width. */
    cut(cv, t, size, room, font) { let q = String(t); const o = { literal: true, font }; if (cv.textWidth(q, size, o) <= room) return q; while (q.length > 3 && cv.textWidth(q + '\u2026', size, o) > room) q = q.slice(0, -1); return q.trim() + '\u2026'; }

    button(cv, x, y, w, h, text, run, key, kind) {
        const prim = kind === 'primary', warn = kind === 'warn';
        this.lean(cv, x, y, w, h, prim ? COL.accent : warn ? '#5a1420' : COL.cardHi);
        cv.text(text, x + w / 2, y + h / 2 + 7, 20, prim ? '#ffffff' : warn ? '#ffb3b3' : COL.text, { align: 'center', font: 'bold', literal: true });
        cv.target(x, y, w, h, this.g('button ' + key, () => { const r = run(); if (typeof r === 'string' && r) this.flash(r); this.kick(); }), 'btn:' + key, 12);
    }
    toggle(cv, x, y, on) { cv.roundRect(x, y, 54, 28, 14, on ? COL.accent : COL.track); cv.circle(on ? x + 40 : x + 14, y + 14, 10, on ? '#ffffff' : '#9fb0c8'); }

    /** The parts of a page, side by side; a tap opens one. Returns the open one. */
    parts(cv, id, x, y) {
        const P = PARTS[id], at = Math.min(this.part[id] || 0, P.length - 1), top = y || 48; let px = x;
        P.forEach((p, i) => {
            const w = Math.round(cv.textWidth(p[0], 18, { literal: true, font: 'bold' })) + 44, sel = i === at;
            this.chip(cv, px, top, w, 46, p[0], sel); cv.target(px, top, w, 46, () => { this.part[id] = i; this.kick(); }, 'part:' + id + ':' + i, 4);
            px += w + 6;
        });
        return P[at];
    }
    chip(cv, x, y, w, h, t, sel) { this.lean(cv, x, y, w, h, sel ? '#e8f1ff' : COL.card); if (!sel) this.leanEdge(cv, x, y, w, h, COL.edge); cv.text(t, x + w / 2, y + h / 2 + 7, 18, sel ? '#0a1426' : COL.text, { align: 'center', font: sel ? 'bold' : 'label', literal: true }); }
    /** Choices side by side, each a tap away: colors as colors, the rest as words. */
    chips(cv, keys, x0, y0, w0, strip) {
        let y = y0;
        keys.forEach((key) => {
            const it = this.item(key), cur = this.get(key), sw = SWATCH[key]; if (!it) return;
            let label = it.label.indexOf(strip) === 0 ? it.label.slice(strip.length) : it.label; label = label.charAt(0).toUpperCase() + label.slice(1);
            const opts = it.options.filter((o) => !this.petrol() || Power.offers(key, o[0])), now = opts.filter((o) => o[0] === cur)[0], lw = cv.textWidth(label, 18, { literal: true });
            cv.text(label, x0, y + 16, 18, COL.dim, { literal: true }); if (sw && now) cv.text(now[1].replace(/ \(.*/, ''), x0 + lw + 14, y + 16, 18, '#ffffff', { font: 'bold', literal: true });
            let x = x0; y += 28;
            opts.forEach((o) => {
                const t = shortOf(key, o), w = sw ? 74 : Math.round(cv.textWidth(t, 18, { literal: true, font: 'bold' })) + 40, h = 46; if (x + w > x0 + w0) { x = x0; y += h + 8; }
                if (sw) { this.lean(cv, x + 4, y + 4, w - 8, h - 8, sw[o[0]] || COL.cardHi); if (o[0] === cur) this.leanEdge(cv, x, y, w, h, '#ffffff', 2.5); } else this.chip(cv, x, y, w, h, t, o[0] === cur);
                cv.target(x, y, w, h, this.g('chip ' + key, () => this.set(key, o[0])), 'set:' + key + ':' + o[0], 4); x += w + 6;
            });
            y += 46 + 20;
        });
        return y;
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
            if (S.length > 24) return;      // more than a list on this screen can hold: only step by step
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
    rows(cv, keys, x, w, strip, top) { const c = (w - 12) / 2; keys.filter((k) => !this.petrol() || Power.offers(k)).forEach((k, i) => this.row(cv, x + (i % 2) * (c + 12), (top || TOP) + (i >> 1) * ROW.pitch, c, k, strip)); }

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
            cv.roundRect(ox, oy, full, rowH - 8, 10, sel ? COL.accentBg : COL.cardHi); if (sel) cv.strokeRoundRect(ox, oy, full, rowH - 8, 10, 1, COL.sky);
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
        const eng = this.eng, on = !!(st && st.showing), enabled = this.get('enabled') !== false, pw = 768, ph = 288, y0 = 52, one = this.get('oneTheme'), all = !!one && one !== 'off', key = st && st.mode ? M.KEY[st.mode] : 'modeFallback', id = on ? st.design : this.themeOf(key);
        this.picture(cv, this.picOf(id), CX, y0, pw, ph, 1); this.frame(cv, CX, y0, pw, ph);
        cv.target(CX, y0, pw, ph, () => this.change(id, null), 'home:preview', 4);
        const x = CX + pw + 30, w = CR - x, half = (w - 10) / 2, h = 56, name = on ? M.THEME_LABEL[st.design] : enabled ? 'BMW cluster' : 'Luma is off';
        cv.circle(x + 7, 67, 7, on ? COL.green : enabled ? COL.accentHi : COL.faint);
        cv.text(this.cut(cv, on ? 'On the cluster' + (st.mode ? ', in ' + M.LABEL[st.mode] : '') : st ? (st.reasonDetail ? st.reasonDetail : st.reasonText) : 'The engine did not start: see Settings', 18, w - 90), x + 24, 73, 18, on ? COL.dim : COL.accentHi, { literal: true });
        cv.text(name, x, 116, 38, '#ffffff', { font: 'bold', literal: true }); this.stripe(cv, x, 130, 120);
        M_SIGN.forEach((q) => cv.quad(q[1].map((e) => [CR - 34 + e[0] * 0.62, 78 + e[1] * 0.62]), q[0]));
        const y = [150, 150 + h + 10, 150 + 2 * (h + 10)];
        this.button(cv, x, y[0], half, h, 'Change theme', () => this.change(id, st && st.mode ? key : null), 'change', 'primary');
        this.button(cv, x + half + 10, y[0], half, h, 'Customize', () => this.goTab(PAGE_OF[id] || 'themes'), 'custom', '');
        [['Luma', 'enabled', enabled], ['HUD', 'hudOn', this.get('hudOn') === true]].forEach((q, i) => {
            const bx = x + i * (half + 10); this.lean(cv, bx, y[1], half, h, COL.card); this.leanEdge(cv, bx, y[1], half, h, COL.edge); cv.text(q[0], bx + 30, y[1] + 35, 20, COL.text, { font: 'bold', literal: true }); this.toggle(cv, bx + half - 84, y[1] + 14, q[2]);
            cv.target(bx, y[1], half, h, this.g('button ' + q[1], () => this.set(q[1], !q[2])), 'btn:' + q[1], 4);
        });
        if (st && st.restore) this.button(cv, x, y[2], half, h, 'Resume Luma', () => eng.resume(), 'resume', 'primary');
        else this.button(cv, x, y[2], half, h, 'BMW display now', () => eng && eng.restore(), 'restore', '');
        if (st && st.demo) this.button(cv, x + half + 10, y[2], half, h, 'Stop demo', () => eng.stopDemo('stopped'), 'demo', 'warn');
        else this.button(cv, x + half + 10, y[2], half, h, st && !st.parked ? 'Demo: only parked' : 'Play demo', () => eng && eng.startDemo(st && st.theme), 'demo', '');
        // every driving mode and what it shows
        const n = M.SLOTS.length, gap = 12, cw = (CW - (n - 1) * gap) / n, cy = 372, ch = 134, pic = (cw - 12) * 0.375;
        M.SLOTS.forEach((slot, i) => {
            const k = M.KEY[slot], t = this.themeOf(k), cx = CX + i * (cw + gap), now = !!st && st.mode === slot; cv.roundRect(cx, cy, cw, ch, 4, now ? COL.cardHi : COL.card);
            this.picture(cv, this.picOf(t), cx + 6, cy + 6, cw - 12, pic, 2); if (now) this.stripe(cv, cx, cy + ch - 4, cw);
            cv.text(MODE_SHORT[slot] || M.LABEL[slot], cx + 10, cy + ch - 14, 16, '#ffffff', { font: 'bold', literal: true }); cv.text(M.THEME_LABEL[t], cx + cw - 10, cy + ch - 14, 16, all ? COL.accentHi : COL.dim, { align: 'right', literal: true });
            cv.target(cx, cy, cw, ch, () => this.change(t, k), 'mode:' + k, 4);
        });
        cv.text(all ? 'One theme for every driving mode. Tap a mode to give it its own.' : 'Tap a driving mode to change its theme.', CX, 362, 16, COL.faint, { literal: true });
    }
    /** To Themes, with this one large; key: for that driving mode alone. */
    change(theme, key) { this.pick = CHOICE.indexOf(theme) >= 0 ? theme : null; this.mode = key; this.goTab('themes'); }
    nameOf(key) { return key === 'modeFallback' ? 'No mode from the car' : M.LABEL[M.SLOTS.filter((q) => M.KEY[q] === key)[0]]; }
    themesTab(cv, bottom, st) {
        const pw = 768, ph = 288, px = CX + (CW - pw) / 2, py = 48, n = CHOICE.length, live = st && st.showing ? st.design : null, cur = CHOICE.indexOf(this.pick) >= 0 ? this.pick : live || this.themeOf('modeComfort'), at = CHOICE.indexOf(cur), id = CHOICE[at], go = (d) => () => { this.pick = CHOICE[(at + d + n) % n]; this.kick(); };
        // the ones beside it, as far as there is room, in the shade
        const side = px - CX - 14, sh = side * 0.375, sy = py + (ph - sh) / 2;
        [[-1, CX, CX + 40], [1, px + pw + 14, CR - 40]].forEach((q) => {
            const d = q[0], c = q[2], my = py + ph / 2; this.picture(cv, this.picOf(CHOICE[(at + d + n) % n]), q[1], sy, side, sh, 2); cv.fillRect(q[1], sy, side, sh, '#05070c80'); this.frame(cv, q[1], sy, side, sh);
            cv.circle(c, my, 27, COL.accent); cv.polyline([[c - 5 * d, my - 11], [c + 6 * d, my], [c - 5 * d, my + 11]], 3.5, '#ffffff'); cv.target(q[1], sy, side, sh, go(d), d < 0 ? 'theme:back' : 'theme:on', 4);
        });
        this.picture(cv, this.picOf(id), px, py, pw, ph, 1); this.frame(cv, px, py, pw, ph, id === live); if (PAGE_OF[id]) cv.target(px, py, pw, ph, () => this.goTab(PAGE_OF[id]), 'theme:open', 4);
        const y = 354, nw = cv.text(M.THEME_LABEL[id], CX, y + 26, 32, '#ffffff', { font: 'bold', literal: true }) || 200; cv.text(id === live ? 'On the cluster' : SAY[id], CX, y + 52, 17, id === live ? COL.accentHi : COL.dim, { literal: true });
        const ck = id === 'gallery' ? 'galleryColor' : id === 'id8drive' ? 'id8driveColor' : id === 'apex' ? 'apexColor' : id === 'vista' ? 'vistaColor' : id === 'meridian' ? 'merAccent' : null;
        if (ck) { const sw = SWATCH[ck], c = this.get(ck), x0 = CX + Math.max(nw, cv.textWidth(SAY[id], 17, { literal: true })) + 34; Object.keys(sw).forEach((o, i) => { const x = x0 + i * 72; this.lean(cv, x + 5, y + 9, 58, 38, sw[o]); if (o === c) this.leanEdge(cv, x, y + 4, 68, 48, '#ffffff', 2.5); cv.target(x, y + 4, 68, 48, this.g('color', () => this.set(ck, o)), 'set:' + ck + ':' + o, 4); }); }
        const k = this.mode, has = k && this.themeOf(k) === id, uw = 270;
        if (k) { this.button(cv, CR - uw, y, uw, 56, (has ? 'In ' : 'Use in ') + this.nameOf(k), () => { this.give(k, id); return this.nameOf(k) + ': ' + M.THEME_LABEL[id]; }, 'use', has ? '' : 'primary'); this.button(cv, CR - uw - 190, y, 180, 56, 'Other modes', () => this.goTab('use'), 'others', ''); }
        else { this.button(cv, CR - uw, y, uw, 56, 'Use this theme', () => this.goTab('use'), 'use', 'primary'); if (PAGE_OF[id]) this.button(cv, CR - uw - 190, y, 180, 56, 'Customize', () => this.goTab(PAGE_OF[id]), 'custom', ''); }
        const gap = 8, w = (CW - (n - 1) * gap) / n, h = w * 0.375, ty = 428;
        CHOICE.forEach((d, i) => {
            const x = CX + i * (w + gap), sel = d === id; this.picture(cv, this.picOf(d), x, ty, w, h, 4); if (sel) this.frame(cv, x, ty, w, h, true); else if (d === live) this.stripe(cv, x, ty + h + 2, w);
            cv.text(M.THEME_LABEL[d], x + w / 2, ty + h + 24, 15, sel ? '#ffffff' : COL.dim, { align: 'center', font: sel ? 'bold' : 'label', literal: true });
            cv.target(x, ty, w, h + 30, () => { this.pick = d; this.kick(); }, 'theme:' + d, 4);
        });
    }
    /** One theme and the driving modes: a tap puts it there, a second tap takes it out again. */
    useTab(cv, bottom, st) {
        const live = st && st.showing ? st.design : null, id = CHOICE.indexOf(this.pick) >= 0 ? this.pick : live || this.themeOf('modeComfort'), one = this.get('oneTheme'), all = one === id; this.pick = id;
        if (!this.was) { this.was = {}; MODE_KEYS.forEach((k) => { this.was[k] = this.themeOf(k); }); }
        this.title(cv, CX, 82, 'Use ' + M.THEME_LABEL[id] + ' in');
        this.button(cv, CR - 170, 48, 170, 54, 'Done', () => { this.mode = null; this.goTab('themes'); }, 'done', 'primary');
        this.button(cv, CR - 400, 48, 220, 54, all ? 'Each mode its own' : 'Every mode', () => { this.set('oneTheme', all ? 'off' : id); }, 'oneTheme', ''); cv.target(CR - 640, 48, 230, 54, this.g('bmw', () => { this.pick = id === 'factory' ? live || 'gallery' : 'factory'; this.kick(); }), 'use:factory', 4);
        this.lean(cv, CR - 640, 48, 230, 54, COL.card); this.leanEdge(cv, CR - 640, 48, 230, 54, COL.edge); cv.text(id === 'factory' ? 'A Luma theme' : 'BMW\'s own cluster', CR - 525, 82, 18, COL.text, { align: 'center', literal: true });
        const gap = 14, w = (CW - 3 * gap) / 4, h = 184, pic = (w - 16) * 0.375;
        MODE_KEYS.forEach((k, i) => {
            const x = CX + (i % 4) * (w + gap), y = 122 + (i >> 2) * (h + gap), t = this.themeOf(k), sel = t === id, now = !!st && (st.mode ? M.KEY[st.mode] : 'modeFallback') === k;
            cv.roundRect(x, y, w, h, 4, sel ? COL.accentBg : COL.card); this.picture(cv, this.picOf(t), x + 8, y + 8, w - 16, pic, 2); if (sel) this.frame(cv, x + 2, y + 2, w - 4, h - 4, true);
            cv.text(this.nameOf(k), x + 14, y + h - 16, 18, '#ffffff', { font: 'bold', literal: true }); cv.text(M.THEME_LABEL[t], x + w - 14, y + h - 16, 17, now ? COL.accentHi : COL.dim, { align: 'right', literal: true });
            if (sel) { cv.circle(x + w - 32, y + 32, 18, COL.accent); cv.polyline([[x + w - 40, y + 32], [x + w - 34, y + 38], [x + w - 23, y + 25]], 3, '#ffffff'); }
            cv.target(x, y, w, h, this.g('use ' + k, () => { if (!sel) this.give(k, id); else if (this.was[k] !== id) this.give(k, this.was[k]); else this.flash('To change ' + this.nameOf(k) + ', choose another theme for it.'); }), 'set:' + k, 4);
        });
        const x = CX + 3 * (w + gap); cv.text('A tap puts ' + M.THEME_LABEL[id] + ' there.', x, 122 + h + gap + 40, 17, COL.dim, { literal: true }); cv.text('A second tap takes it out again.', x, 122 + h + gap + 66, 17, COL.dim, { literal: true });
    }
    /** A theme's own page: back, its live picture and what can be tried, its parts and their settings. */
    themeTab(cv, bottom, st) {
        const id = DESIGN_OF[this.tab], name = M.THEME_LABEL[id], eng = this.eng, k = 1 / 3, pw = 1920 * k, ph = 720 * k, py = 114, x = CX + pw + 28, w = CR - x;
        cv.circle(CX + 25, 71, 25, COL.cardHi); this.chevron(cv, CX + 24, 71, '#ffffff', true); cv.target(CX, 46, 50, 50, () => { this.pick = id; this.goTab('themes'); }, 'back', 25);
        this.title(cv, CX + 66, 82, name);
        cv.fillRect(CX, py, pw, ph, '#000000'); this.preview(cv, CX, py, k, id, st && st.demo ? 0 : 400); this.frame(cv, CX, py, pw, ph);
        const part = this.parts(cv, this.tab, x);
        if (part[1] === 'widgets') this.widgets(cv, x, w); else if (part[1].chips) this.chips(cv, part[1].chips, x, TOP, w, name + ': '); else this.rows(cv, part[1], x, w, name + ': ');
        const by = py + ph + 14, bw = (pw - 10) / 2, list = [];
        if (id !== 'meridian') list.push(st && st.demo ? ['Stop demo', () => eng.stopDemo('stopped'), 'pdemo', 'warn'] : ['Play demo', () => eng.startDemo(id), 'pdemo', 'primary'], [id === 'boomerang' ? 'Next widget' : id === 'mtrack' ? 'Slide panel' : 'Next page', () => eng.nextPage(), 'pnext', '']);
        if (id === 'mtrack') { const run = st && st.ring && st.ring.lapRunning; list.push([run ? 'Stop lap' : 'Start lap', () => { eng.lapToggle(); }, 'plap', run ? 'warn' : ''], ['Reset lap', () => { eng.lapReset(); }, 'plapreset', '']); }
        if (id === 'apex') { const rows = (R) => { Ax.ROW_KEYS.forEach((key, i) => { if (this.get(key) !== R[i]) this.set(key, R[i]); }); }; list.push(['Default rows', () => rows(Ax.DEFAULT_ROWS), 'arows', ''], ['Sport rows', () => rows(eng.sportRows()), 'asport', '']); }
        if (eng) list.forEach((b, i) => this.button(cv, CX + (i % 2) * (bw + 10), by + (i >> 1) * 56, bw, 50, b[0], b[1], b[2], b[3]));
        if (id === 'meridian') ((st && st.meridian) || [['Now', 'no driving mode uses it', 1]]).slice(0, 4).forEach((r, i) => {
            cv.text(r[0], CX, by + 14 + i * 24, 15, COL.faint, { font: 'bold', literal: true }); cv.text(this.cut(cv, r[1], 15, pw - 118), CX + 118, by + 14 + i * 24, 15, [COL.green, COL.text, COL.accentHi][r[2]], { literal: true });
        });
        const foot = { mtrack: 'The BC button opens the side panel: the map, or tires and trip.', meridian: 'Based on Meridian by Drake1804 (GPL-3.0). Units are under Settings.' }[id] || (id === 'boomerang' ? 'The BC button ' + ({ left: 'changes the left widget', both: 'changes the right widget', theme: 'changes the theme', peek: 'shows BMW\'s own page', off: 'does nothing here' }[this.get('bcMode')] || 'changes the right widget') + ' (Settings > BC button).' : 'The BC button on the stalk steps through the widgets.');
        cv.text(this.cut(cv, foot, 16, pw), CX, bottom - 8, 16, COL.faint, { literal: true });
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
                cv.roundRect(bx, y + 11, 74, 40, 10, sel ? COL.accentBg : COL.cardHi); if (sel) cv.strokeRoundRect(bx, y + 11, 74, 40, 10, 1, COL.sky);
                cv.text(s[0], bx + 37, y + 37, 16, sel ? COL.accentHi : on ? COL.dim : COL.faint, { align: 'center', font: sel ? 'bold' : 'label', literal: true });
                // chosen again: nothing at that side
                cv.target(bx, y + 11, 74, 40, this.g('side', () => { this.set(s[1], sel ? 'none' : id); }), s[1] + ':' + id, 10);
            });
        });
// beside the last one, or under them all
        const n = Object.keys(Bm.SWITCH).length, odd = n % 2 === 1, tx = x0 + (odd ? c + 26 : 0), ty = TOP + (odd ? (n >> 1) : n / 2) * 72 + (odd ? 27 : 22);
        ['Left and Right put a widget at that side.', 'Tap again for nothing there.'].forEach((q, k) => cv.text(q, tx, ty + k * 24, 16, COL.dim, { literal: true }));
    }
    /** The head-up display: its styles as blueprints, the one in use live, and its parts. */
    hudTab(cv, bottom, st) {
        const on = this.get('hudOn') === true, h = st && st.hud, style = this.get('hudStyle'), it = this.item('hudStyle'), pw = 480, x = CX + pw + 28, w = CR - x, name = it ? (it.options.filter((o) => o[0] === style)[0] || ['', ''])[1] : '';
        cv.fillRect(CX, 50, pw, 288, COL.paper); this.preview(cv, CX, 50, 0.25, 'hud'); this.frame(cv, CX, 50, pw, 288);
        this.title(cv, x, 78, name); const say = on ? (h ? h.why : '') : 'Off'; cv.circle(CR - 330, 68, 6, h && h.why === 'Showing' ? COL.green : on ? COL.accentHi : COL.faint); cv.text(this.cut(cv, say, 17, 150), CR - 314, 74, 17, COL.dim, { literal: true });
        const bx = CR - 156; this.lean(cv, bx, 46, 156, 50, COL.card); this.leanEdge(cv, bx, 46, 156, 50, COL.edge); cv.text('HUD', bx + 22, 78, 19, COL.text, { font: 'bold', literal: true }); this.toggle(cv, bx + 82, 57, on); cv.target(bx, 46, 156, 50, this.g('hud on', () => this.set('hudOn', !on)), 'set:hudOn', 4);
        const part = this.parts(cv, 'hud', x, 106); this.rows(cv, part[1], x, w, 'HUD: ', 164);
        const words = { 'Right side': ['Two places beside the gear. The next turn shows while a route runs.'], 'Size and place': ['Set it from the driver\'s seat, parked, with the engine on.'] }[part[0]]; if (words) cv.text(words[0], x, 164 + Math.ceil(part[1].length / 2) * ROW.pitch + 20, 16, COL.dim, { literal: true });
        const L = it ? it.options : [], gap = 10, cw = (CW - (L.length - 1) * gap) / L.length, y = 360, ph = 110, iw = ph * 5 / 3;
        L.forEach((o, i) => {
            const cx = CX + i * (cw + gap), sel = o[0] === style; cv.fillRect(cx, y, cw, ph, COL.paper); this.picture(cv, 'hud:' + o[0], cx + (cw - iw) / 2, y, iw, ph, 1 + (this.pics.has('hud:' + o[0]) ? 1 : 0)); this.frame(cv, cx, y, cw, ph, sel);
            cv.text(o[1], cx + cw / 2, y + ph + 27, 18, sel ? '#ffffff' : COL.dim, { align: 'center', font: sel ? 'bold' : 'label', literal: true }); cv.target(cx, y, cw, ph + 36, this.g('hud style', () => this.set('hudStyle', o[0])), 'set:hudStyle:' + o[0], 4);
        });
    }
    settingsTab(cv, bottom, st) {
        const part = this.parts(cv, 'settings', CX);
        if (part[1] === 'about') { this.about(cv); return; }
        if (typeof part[1] === 'string') { if (st) this[part[1]](cv, bottom, st); else cv.text('The engine did not start. See the app log.', CX, TOP + 20, 18, COL.red, { literal: true }); return; }
        this.rows(cv, part[1], CX, CW, 'Alerts: ');
        const y = TOP + Math.ceil(part[1].length / 2) * ROW.pitch + 24, bc = st && st.bc; let say = [];
        if (part[0] === 'BC button' && bc) say = [bc.available ? 'The car sends the button. Presses so far: ' + bc.clicks + (bc.lastAt ? ', the last ' + Math.max(0, Math.round((Date.now() - bc.lastAt) / 1000)) + ' s ago.' : '.') : 'No signal from the button yet. Press it once on the stalk.', 'Which widgets it steps through in iD7 Track: Themes > iD7 Track > Widgets.'];
        else if (part[0] === 'Car' && st) say = ['Shown as a ' + (st.petrol ? 'petrol car' : 'plug-in hybrid') + (this.get('powertrain') === 'auto' ? ', found out from its signals.' : '.'), HELP.redline];
        else if (part[0] === 'Units and clock') say = ['The units are Horizon\'s. The other themes show mph, \u00b0F and psi.'];
        else if (part[0] === 'Alerts') { say = [HELP.alertTire, HELP.alertBmw, 'A message BMW marks red always gets the whole cluster, and BMW\'s warning lights always show.']; this.button(cv, CX, bottom - 62, 300, 50, 'Show a test alert', () => this.eng && this.eng.testAlert(), 'alert', ''); const R = this.eng && this.eng.refuelState ? this.eng.refuelState() : null; if (R) this.button(cv, CX + 320, bottom - 62, 560, 50, R.known ? 'Forget the refueling message' : R.last ? 'BMW just said: Refueling possible' : 'Refueling card: not set up yet', () => this.eng.teachRefuel(), 'refuel', !R.known && R.last ? 'primary' : '');
            say.push(R && R.known ? 'The card "Ready to refuel" comes with BMW\'s message number ' + R.id + '.' : 'Refueling card: press the car\'s fuel button. When BMW says "Refueling possible." press the button below, once.'); }
        else if (part[0] === 'Safety') say = [HELP.ccGuard, HELP.watchdog, HELP.preload];
        else if (part[0] === 'Screen') say = ['Brightness, night and black level are not for Horizon.', HELP.gearWindowX.replace('this', 'the gear letter position'), HELP.startShow]; if (part[0] === 'Screen') this.button(cv, CX + (CW + 12) / 2, TOP + 4 * ROW.pitch, (CW - 12) / 2, 50, 'Play the start-up animation', () => this.eng && this.eng.playStart(), 'startshow', '');
        say.forEach((t, i) => cv.text(t, CX, y + i * 26, 16, COL.dim, { literal: true }));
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
