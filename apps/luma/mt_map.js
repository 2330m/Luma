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

module.exports = { MapFeed, SOCK };
