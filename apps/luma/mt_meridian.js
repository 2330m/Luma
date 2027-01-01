'use strict';
/* mt_meridian.js - the Horizon design inside Luma (in the code: meridian, what it was made from).
 *
 * Adapted for Luma on 2026-12-25 from main.js of Meridian 0.1.15, Copyright (C) 2026 Drake1804
 * (https://github.com/Drake1804/meridian-cluster), GNU General Public License, version 3 or any later version, without any
 * warranty. The files mer_*.js and mer_art/ are Meridian's own. See MERIDIAN-NOTICE.
 *
 *   MeridianCore   listens to the car and the phone (gauges, song, calls, turns, map) and decides what the design shows.
 *                  One for the app, from the first time a driving mode uses the design.
 *   MeridianOut    the design on the cluster, with the same methods as mt_cluster.js's ClusterOut, so that the engine can
 *                  use either. The engine's supervisor has the last word: without setShown(true) nothing shows.
 *
 * It never writes to the car. Node 8. */
const os = require('os');
const path = require('path');
const C = require('./mt_config');
const Rl = require('./mt_redline');
const nav = require('./mer_nav');
const { Feed } = require('./mer_feed');
const { Media } = require('./mer_media');
const { PhoneMap, FULL } = require('./mer_phonemap');
const { Model } = require('./mer_model');
const { Start } = require('./mer_start');
const { Theme } = require('./mer_theme');
const { mono } = require('./mer_motion');
const glassCover = require('./mt_cover');

const COVERS = process.env.MERIDIAN_COVERS || '/var/cache/mediaramdisk/covers';
const TICK = 100;
const BORN = mono() - process.uptime() * 1000, UNIT = Math.max(0, os.uptime() - process.uptime());
const DAY = 1440;

/* Minutes east of UTC of the time the cluster shows, to a quarter of an hour, or null: the head unit's own clock runs in UTC */
function offsetOf(clock) {
    if (!clock || typeof clock.h !== 'number' || typeof clock.m !== 'number' || typeof clock.at !== 'number') return null;
    const d = new Date(clock.at), utc = d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60;
    const off = ((clock.h * 60 + clock.m + (clock.s || 0) / 60 - utc) % DAY + DAY) % DAY, q = Math.round(off / 15) * 15 % DAY;
    return q > 840 ? q - DAY : q;
}

/* Meridian's settings from Luma's */
function reader(get) {
    const onOff = (v) => (v === false ? 'off' : 'on');
    return (k) => {
        switch (k) {
            case 'unit_speed': return get('merSpeedUnit') || 'us';
            case 'unit_distance': return get('merDistUnit') || 'us';
            case 'unit_temp': return get('merTempUnit') || 'us';
            case 'unit_fuel': return get('merFuelUnit') || 'us';
            case 'speed': return get('merSpeedKind') || 'bmw';
            case 'clock': return get('clock24') === false ? '12h' : '24h';
            case 'map': return onOff(get('merMap'));
            case 'map_size': return get('merMapSize') || 'large';
            case 'turns': return onOff(get('merTurns'));
            case 'cold': return onOff(get('merCold'));
            case 'messages': return onOff(get('merMessages'));
            case 'accent': return get('merAccent') || 'copper';
            case 'show_limit': return onOff(get('merLimit'));
            case 'show_range': return onOff(get('merRange'));
            case 'show_use': return onOff(get('merUse'));
            case 'show_temps': return onOff(get('merTemps'));
            case 'show_outside': return onOff(get('merOutside'));
            case 'show_mileage': return onOff(get('merMileage'));
            case 'show_electric': return onOff(get('merElectric'));
            case 'show_song': return onOff(get('merSong'));
            case 'show_sum': return onOff(get('merSum'));
            case 'welcome': return onOff(get('merWelcome'));
            case 'tank_l': return get('tankLitres');
            case 'modes': return 'all';                      // Luma's Driving modes page decides
            default: return undefined;
        }
    };
}

class MeridianCore {
    /* o: { log, settings, signals, guard(name, fn), clock(): the cluster's time as the engine keeps it, mapLive(): another design has the phone's map up,
     *      electric(): { soc, rangeKm } of a plug-in hybrid, null for a petrol car } */
    constructor(o) {
        this.o = o; this.log = o.log; this.out = null; this.phone = null; this.turns = null; this.lent = false; this.lentAt = 0; this.stopped = false; this.offset = null;
        const set = this.set = reader((k) => o.settings.get(k));
        const cruise = { known: () => { const v = o.settings.get('_merCruise'); return v === undefined ? null : v === 'us'; }, learned: (us) => { if (cruise.known() !== us) o.settings.set('_merCruise', us ? 'us' : 'metric'); } };
        const draw = (name, f) => o.guard('meridian ' + name, (a, b) => { const t = this.out && this.out.theme; if (t) f(t, a, b); });
        this.feed = new Feed({ signals: o.signals, log: o.log, cruise, metric: () => this.model.metric(),
            onSpeed: draw('speed', (t) => { if (t.shown) t.speed(this.model.speed()); }), onRpm: draw('revs', (t) => { if (t.shown) this.out.revs(); }) });
        this.media = new Media({ signals: o.signals, log: o.log, dir: COVERS, onCover: draw('cover', (t, picture, song) => t.cover(picture, song.radio)) });
        // the large picture: only if Horizon is to have it, or Vista (its own setting)
        this.wide = () => (this.out ? set('map_size') === 'full' : o.settings.get('vistaSharp') === true);
        this.map = new PhoneMap({ log: o.log, wide: () => this.wide(), live: () => (this.out && this.out.theme ? !!this.out.theme.live && this.out.theme.moves : !!(o.mapLive && o.mapLive())), drawn: () => (this.out && this.out.theme ? this.out.theme.mapper : { at: 0, there: true }) });
        this.model = new Model({ feed: this.feed, media: this.media, set, offset: () => { const n = offsetOf(o.clock()); if (n !== null) this.offset = n; return this.offset; }, map: () => this.map.now(), electric: () => (o.electric ? o.electric() : null),
            nav: { phone: () => this.phone, next: () => (this.turns ? this.turns.view('route').show : null) } });
        this.began = new Start({ log: o.log, app: BORN, unit: UNIT });
    }
    start() {
        this.log.info('Horizon: reading the car and the phone');
        this.o.guard('meridian signals', () => this.feed.start())();
        setImmediate(this.o.guard('meridian signals', () => {
            if (this.stopped) return;
            this.turns = nav.start({ signals: this.o.signals }, this.log, { wanted: () => (this.out !== null || this.lent) && this.set('turns') !== 'off', onField: (src, name, v) => {
                if (src !== 'carplay') return;
                if (name === 'available' && !v) this.phone = null;
                if (name === 'entryButtonSetup') this.phone = Number(v) > 0;
            } });
            this.media.start();
        }));
    }
    stop() {
        this.stopped = true;
        [this.feed, this.media, this.turns].forEach((x) => { try { if (x && x.stop) x.stop(); } catch (e) { /* ending anyway */ } });
    }
    /* For Apex, Vista and iD7 Track, which show the song and the next turn too: called while it is up. -> { media, turn }, each
     * null when there is none. The song keeps its place between two reports; the turn is written as Horizon writes it.
     * limit: the speed limit { value, us }; wide: the phone's map is there in its large size */
    lend(now) {
        this.lent = true;
        if (now - this.lentAt >= TICK || now < this.lentAt) {
            this.lentAt = now; if (!this.out) { this.feed.tick(); this.media.tick(); }      // Horizon itself is up (the head-up display asks): it does that
            if (this.o.mapLive && this.o.mapLive()) this.map.read(mono());
            const song = this.media.song, p = song ? this.media.time() : null, M = this.model, us = M.us('distance');
            const far = (km) => { const x = us ? km / 1.609344 : km; return x < 99.95 ? x.toFixed(1) : String(Math.round(x)); };
            const next = this.turns && this.set('turns') !== 'off' ? M.next(this.turns.view('route').show, mono(), Date.now(), far) : null;
            // the cover, with its two colours; id: another number for another picture
            const picture = song ? this.media.shownCover || null : null;
            if (picture !== this.picture) { this.picture = picture; this.cover = picture ? { id: this.covers = (this.covers || 0) + 1, image: picture, colors: glassCover.colorsOf(picture) } : null; }
            this.loan = { media: song ? { title: song.title, artist: song.artist, progress: p && p.len > 0 ? p.at / p.len : null, pos: p && p.len > 0 ? p.at : null, len: p && p.len > 0 ? p.len : null, cover: this.cover || null, playing: this.media.playing() } : null,
                turn: next ? { icon: next.icon, dist: next.dist === null || next.dist === undefined || next.dist === '' ? '' : (next.dist + ' ' + (next.unit || '')).trim(), road: next.road || '', at: next.at || '', left: next.left || '', lanes: next.lanes ? next.lanes.map((l) => ({ way: l.take || l.ways[0] || 'straight', on: !!l.take })) : null, soon: !!next.soon } : null,
                limit: this.feed.car.limit ? { value: this.feed.car.limit.value, us: !!this.feed.car.limit.us } : null, wide: this.map.now().size === FULL };
        }
        return this.loan;
    }
    redline() { return Rl.of((k) => this.o.settings.get(k)).red; }
    /* the car says that it is switched off (also: nobody is in it) */
    carOff() { return this.feed.isOff(); }

    /* for the centre screen: [[name, text, 0 good | 1 so-so | 2 bad], ...]. out: the design if it is the one in use */
    report(out) {
        const t = out && out.theme, m = this.map.now(), r = this.feed.report(), media = this.media, next = this.turns ? this.turns.view('route').show : null;
        const picture = this.set('map') === 'off' ? ['off in the settings', 1] : !m.there ? ['Maps on cluster is not running', 2] : m.showing ? this.map.words() : m.blocked ? ['set Instrument cluster > Central display area to Map view', 2]
            : m.bmw ? ['BMW\'s own navigation is guiding', 1] : !t || out.why ? ['comes with the design', 1] : this.phone === false ? ['waiting for your phone', 1] : this.phone === null ? ['no word from CarPlay yet', 1] : ['phone connected, no map yet: start a route once', 1];
        return [['Design', !t ? 'not in this driving mode' : out.why || 'on the cluster', !t || out.why ? 1 : 0], ['Phone map', picture[0], picture[1]],
            ['From the car', r.got.length + ' of ' + (r.got.length + r.not.length) + ' kinds of values', r.got.length ? 0 : 2], ['Not seen yet', r.not.join(', ') || 'nothing is missing', r.not.length ? 1 : 0],
            ['Song, turn, call', [media.song ? 'song' : 'no song', next ? 'turn' : 'no turn', media.callState ? 'call: ' + media.callState : 'no call'].join(', '), 0], ['Last start', this.began.said || 'not seen yet', 0]];
    }
}

let atlas = null;
const lettering = () => atlas || (atlas = require('./kit/pack').open(path.join(__dirname, 'mer_art')).json('atlas.json'));
class MeridianOut {
    constructor(o) {
        this.o = o; this.log = o.log; this.core = o.core; this.meridian = true; this.theme = null; this.timer = null;
        this.allowed = false; this.shown = false; this.test = false; this.held = 'starting'; this.why = 'starting'; this.last = { rpm: null, over: false }; this.connectAt = 0;
    }
    start() {
        if (this.theme) return;
        this.theme = new Theme({ app: C.RENDERER.app, socket: this.o.socket || C.RENDERER.socket, atlas: lettering(), log: this.log, accent: this.core.model.accent(), redline: this.core.redline(), wide: () => this.core.set('map_size') === 'full', grow: () => (this.core.set('map_size') === 'large' ? 1.3 : 1) });
        this.core.out = this; this.core.media.again(); this.connectAt = mono(); this.theme.connect();
        this.timer = setInterval(this.o.guard('meridian tick', () => this.tick()), TICK);
    }
    stop() {
        clearInterval(this.timer); this.timer = null; const t = this.theme; this.theme = null; this.allowed = this.shown = false;
        if (this.core.out === this) this.core.out = null;
        if (!t) return;
        try { t.show(false); } catch (e) { /* the connection is gone */ }
        try { t.close(); } catch (e) { /* closed already */ }
    }
    /* the supervisor's word. No: every layer goes now, not with the next tick */
    setShown(on, why) {
        this.allowed = !!on; this.held = why || '';
        if (!on && this.theme && this.theme.shown) { this.why = this.held || 'held back'; this.theme.show(false); }
        this.shown = !!(this.theme && this.theme.shown);
    }
    revs() { const r = this.core.model.revs(); this.last = r; this.theme.revs(r); }

    tick() {
        const theme = this.theme, K = this.core, feed = K.feed, model = K.model, now = mono(); if (!theme) return;
        feed.tick(); K.media.tick(); K.map.read(now); theme.look(now, feed.car.kmh); theme.rate(!theme.live ? C.MAP_FPS : Math.min(K.o.mapFps ? K.o.mapFps() : C.MAP_FPS, K.map.size === FULL ? C.MAP_WIDE_FPS : 60)); theme.ask(now, theme.live || !theme.moves || K.map.quiet(now), feed.came || theme.play !== null);
        const no = theme.quarantine ? 'the cluster renderer has paused it' : !theme.ready ? 'no cluster renderer' : theme.missing ? 'the cluster renderer is too old: update it in the Store' : theme.rival ? theme.rival + ' is on the cluster: stop it in its own app'
            : theme.rival === null && now - theme.readyAt < 1500 ? 'asking who else is on the cluster' : !this.allowed ? this.held || 'held back' : model.why(theme.shown && !theme.dark, theme.lit(now), theme.shown ? '' : theme.trouble);
        if (no !== this.why) { this.why = no; this.log.info(no ? 'Horizon: hidden, ' + no : 'Horizon: shown'); }
        K.began.tick(now, feed.isOn(), no, theme.shown && theme.there > 0);
        this.draw(theme, no, now); this.shown = theme.shown;
    }
    /* the order of Meridian's own main.js: the goodbye comes with the button, the welcome when the doors are shut */
    draw(theme, no, now) {
        const feed = this.core.feed, model = this.core.model, greet = this.core.set('welcome') !== 'off';
        if (feed.bye && feed.resting()) { feed.bye = false; if (!no && greet && !feed.ajar() && !feed.messages.on()) theme.leave(now); }
        if (theme.leaving && !no && feed.isOff() && !feed.messages.on(theme.play.at)) { theme.tick(now); if (theme.leaving) return; } else if (theme.leaving) theme.stay();
        if (theme.shown && feed.fresh && feed.isOff() && (theme.cut || feed.ajar())) { theme.again(); feed.came = true; return; }
        const first = !no && !theme.shown; theme.show(!no, greet && feed.fresh && feed.standing() && !feed.ajar()); if (no) { if (theme.trouble) feed.fresh = false; return; }
        feed.came = false;
        theme.speed(model.speed());
        const r = model.revs(); if (first || r.rpm !== this.last.rpm || r.over !== this.last.over) this.revs();
        theme.apply(model.view(theme.greets ? theme.play.at || Infinity : undefined));
        if (!theme.play && feed.door.used) feed.fresh = false;
    }

    state() {
        const t = this.theme, late = !!t && !t.ready && mono() - this.connectAt > 10000, counts = {};
        if (t) { if (t.ready) this.connectAt = mono(); t.states.forEach((s) => { counts[s] = (counts[s] || 0) + 1; }); }
        // what BMW does with the panel is Meridian's own business (it stays asked for behind a warning): here always 'idle'
        return { link: !t ? 'off' : t.missing ? 'unsupported' : t.ready ? 'ready' : late ? 'down' : 'connecting', target: 'idle', holder: '', targetReason: t ? t.panel : '',
            quarantine: t ? t.quarantine : '', layerError: '', errors: [], features: { map: !!(t && t.live) }, budget: null, layers: counts, shown: this.shown, preload: false, refs: t ? t.all.length : 0 };
    }
    /* parts of ClusterOut this design has no use for: it moves by itself, and when the app dies the service drops its layers */
    sheets() {} setPreload() {} apply() { return 0; } watchdog() {} testPattern() {}
}

module.exports = { MeridianCore, MeridianOut, offsetOf, reader, lettering };
