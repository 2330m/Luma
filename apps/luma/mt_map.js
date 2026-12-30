'use strict';
/**
 * mt_map.js - whether a phone map is playing. Node 8, read-only.
 *
 * The app "Maps on cluster" (robertnisipeanu/idrive-apps) draws CarPlay's or Android Auto's map on the cluster and says
 * on a local socket whether there is one: {"ev":"map","shown":0|1} (its README, "The map's pictures"). Only that line
 * is used; the pictures themselves are not read. cluster-render moves the map into a theme's slot by itself
 * (PROTOCOL.md, "Hosting from layers"), but does not say whether a phone sends one, and an open window with no map
 * behind it would show BMW's gauges.
 *
 *   const m = new MapFeed({ log, onChange }); m.start(); m.playing; m.stop()
 *
 * Without the app installed the socket is not there: tried again every 5 s, and playing stays false.
 */
const net = require('net');

const SOCK = process.env.MTRACK_MAP_SOCKET || '/run/waze-on-cluster/pictures.sock';
const RETRY_MS = 5000, MAX_LINE = 65536;

class MapFeed {
    constructor(o) {
        this.path = (o && o.path) || SOCK;
        this.log = o && o.log;
        this.onChange = (o && o.onChange) || (() => {});
        this.retryMs = (o && o.retryMs) || RETRY_MS;
        this.playing = false;
        this.sock = null; this.timer = null; this.on = false;
    }
    start() { if (!this.on) { this.on = true; this._connect(); } }
    stop() {
        this.on = false;
        if (this.timer) clearTimeout(this.timer);
        this.timer = null;
        if (this.sock) this.sock.destroy();
        this.sock = null;
        this._set(false);
    }
    _set(v) {
        if (v === this.playing) return;
        this.playing = v;
        if (this.log) this.log.info('phone map ' + (v ? 'playing' : 'gone'));
        this.onChange(v);
    }
    _connect() {
        this.timer = null;
        const s = this.sock = net.connect(this.path);
        let buf = '';
        s.setEncoding('utf8');
        s.on('error', () => {});      // its close follows
        s.on('close', () => {
            if (this.sock !== s) return;
            this.sock = null;
            this._set(false);
            if (this.on) this.timer = setTimeout(() => this._connect(), this.retryMs);
        });
        s.on('data', (d) => {
            if (this.sock !== s) return;
            const lines = (buf + d).split('\n');
            buf = lines.pop();
            if (buf.length > MAX_LINE) { s.destroy(); return; }
            lines.forEach((l) => {
                let ev;
                try { ev = JSON.parse(l); } catch (e) { return; }
                if (ev && ev.ev === 'map') this._set(ev.shown === 1);
            });
        });
    }
}

/**
 * Whether the map in our window is really there, and moves. Maps on cluster says "shown" as long as the phone's connection stands, and
 * cluster-render's `hosting` says only that the window is ours. When the phone's stream stops, the last picture stands still for up to a
 * minute; then its layer is taken off, both still say yes, and an open window shows BMW's map. What the picture does stands only in
 * cluster-render's own account of its layers (the `status` text):
 *
 *   layer 7 video of waze-on-cluster on panel, content z 0: shown
 *     1234 sent, 56 unchanged, ...                                      sent: pictures written to the cluster
 *
 *   w.report(text, now)               such an account
 *   w.update(now, { live, kmh })      true: the window may be open. live: it is ours, and seen
 *   w.askMs()                         how soon to ask again
 *   w.again(now)                      once each AGAIN_MS while it is gone or stuck: ask for the map anew
 *
 * gone: twice in a row its layer is not drawn. stuck: the car moves, and for STUCK_MS no picture was written. Standing still a map may
 * well be still. It is good again with its next pictures. A service whose account has no such line is believed as before.
 */
const STUCK_MS = 6000, AGAIN_MS = 20000, MOVING_KMH = 15;
const LAYER = /^layer \d+ video of waze-on-cluster\S* on panel\b[^\n]*: (\w+)[^\n]*(?:\n +(?:[^\n;]*; )?(\d+) sent)?/m, LAYERS = /^layer \d+ /m;
class MapWatch {
    constructor(o) { this.log = o && o.log; this.known = false; this.reset(); }
    reset() { this.since = null; this.movingAt = null; this.sent = null; this.sentAt = null; this.misses = 0; this.reports = 0; this.why = ''; this.badSent = null; this.moved = 0; this.askedAt = null; }
    report(text, now) {
        if (this.since === null) return;
        const m = LAYER.exec(String(text)), drawn = !!m && (m[1] === 'shown' || m[1] === 'suspended' || m[1] === 'waiting');
        if (!m && !(this.known && LAYERS.test(String(text)))) return;        // an account of another kind
        if (m) this.known = true;
        this.reports++;
        this.misses = drawn ? 0 : this.misses + 1;
        const sent = m && m[2] !== undefined ? Number(m[2]) : null;
        if (sent !== null && sent !== this.sent) { this.sent = sent; this.sentAt = now; }
        // the window asked for anew brings the old picture once more: a map that stood still has to move twice
        if (this.why && drawn && sent !== this.badSent) { this.badSent = sent; if (++this.moved >= (this.why === 'stuck' ? 2 : 1)) this._say('', now); }
    }
    update(now, s) {
        if (!s.live) {
            // its page was left: after a while a map that was gone or stuck may be tried again
            if (this.liveAt === undefined || now < this.liveAt) this.liveAt = now;
            if (this.since !== null && (!this.why || now - this.liveAt > AGAIN_MS)) this.reset();
            return !this.why;
        }
        this.liveAt = now;
        if (this.since === null || now < this.since) { this.reset(); this.since = this.sentAt = now; }
        const moves = typeof s.kmh === 'number' && s.kmh >= MOVING_KMH;
        if (!moves) this.movingAt = null; else if (this.movingAt === null) this.movingAt = now;
        if (!this.why) {
            if (this.misses >= 2) this._say('gone', now);
            else if (moves && this.known && this.sent !== null && this.reports >= 3 && now - Math.max(this.sentAt, this.movingAt) >= STUCK_MS) this._say('stuck', now);
        }
        return !this.why;
    }
    _say(why, now) {
        if (why === this.why) return;
        if (this.log) this.log.info('phone map ' + (why === 'stuck' ? 'stands still while the car moves: its window closes' : why === 'gone' ? 'no longer drawn: its window closes' : 'moves again'));
        this.why = why; this.moved = 0; this.badSent = this.sent; this.askedAt = why ? now : null; if (!why) { this.misses = 0; this.sentAt = now; }
        this.count = (this.count || 0) + (why ? 1 : 0);
    }
    /** 1 s while something is wrong or may be, else 2 s. */
    askMs() { return this.why || this.misses ? 1000 : 2000; }
    again(now) { if (!this.why || this.askedAt === null || now - this.askedAt < 1500) return false; this.askedAt = now + AGAIN_MS; return true; }
}

module.exports = { MapFeed, MapWatch, SOCK, STUCK_MS, AGAIN_MS };
