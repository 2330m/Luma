'use strict';
/* From Meridian by Drake1804 (GPL-3.0-or-later), changed for Luma on 2026-12-25. */
/* render.js - a stand-in for the car's drawing service on a local socket. It takes the app's messages exactly as the
 * service does (same framing, same order), checks them (scene.js) and hands the accepted ones to the page, which
 * draws them. The phone's map comes from maptool.js.
 *
 *   const r = new Render(socketPath, folder, layoutsFile);     folder: where Maps on cluster's files go
 *   r.on('op', (message) => ...)       accepted, with .now
 *   r.on('reset', () => ...)           a new connection: everything the app had made is gone
 *   r.on('refused', (op, reason) => ...)
 *   r.real = '/path/of/a/socket'       the car's own service (cluster-render's test/host_service.cpp, built on this computer)
 *                                      gets every message too; r.on('real', (event) => ...) is what it answers */
const net = require('net');
const fs = require('fs');
const EventEmitter = require('events');
const Scene = require('./scene');
const { MapTool } = require('./maptool');

const HELLO = { ev: 'hello', proto: 1, backend: 'id7', targets: 'map:1088x480,panel:1920x720,hud:800x480', repeat: 1, text: 1, values: 1, curves: 1, cutout: 1, canvas: 1,
  render_state: 1, samplers: 1, host_layers: 1, host_hide: 1, host_layout: 1, host_card: 1, others_fps: 1 };

class Render extends EventEmitter {
  constructor(socket, folder, layoutsFile) {
    super();
    this.socket = socket;
    this.scene = new Scene(); this.pixels = new Map(); this.client = null; this.hello = Object.assign({}, HELLO);
    this.quarantine = false; this.told = null; this.uploads = 0; this.others = {}; this.app = '';
    this.lit = true; this.guard = null; this.mapped = null; this.fell = null; this.panel = 'idle'; this.locked = false; this.load = 250; this.late = 0; this.pixelAt = 0;
    this.tool = new MapTool(folder, layoutsFile, () => { const h = this.scene.hosting('map'); return h && h.state === 'live' ? this.scene.hosts.map : null; });
    this.stats = { messages: 0, bytes: 0, ops: {} };
    try { fs.unlinkSync(socket); } catch (e) { /* none */ }
    this.server = net.createServer((s) => this._client(s));
    this.server.listen(socket);
    this.timer = setInterval(() => this._second(), 1000); this.eye = setInterval(() => this._map(), 50);
  }

  close() { clearTimeout(this.unlock); clearInterval(this.timer); clearInterval(this.eye); this.server.close(); if (this.client) this.client.destroy(); try { fs.unlinkSync(this.socket); } catch (e) { /* gone */ } }
  /** The service goes away and comes back, as after a crash of it. */
  restart(ms) {
    if (this.client) this.client.destroy();
    this.server.close(); try { fs.unlinkSync(this.socket); } catch (e) { /* gone */ }
    setTimeout(() => { this.server = net.createServer((s) => this._client(s)); this.server.listen(this.socket); }, ms || 3000);
  }

  /** The cluster itself goes dark or comes back, as when the car is left and unlocked again. */
  screen(on) {
    const g = this.guard, now = Date.now();
    if (!on && this.lit) this.fell = this.mapped === null ? null : now - this.mapped;      // the app leaves the dark cluster at once, so this has to be kept
    if (on && !this.lit && g) {       // the service's loss guard: dark less than 10 s after the app came onto the cluster, and back within 2 minutes, is a strike
      if (this.fell !== null && this.fell < 10000) { g.strikes.push(this.fell); if (g.strikes.length > 1) { this.quarantine = true; if (this.client) this.client.destroy(); } }
      if (this.mapped !== null) this.mapped = now;      // what is still wanted is mapped again
    }
    this.lit = on; this._lit();
  }
  /** Counts losses as the service does, from none, or not at all. */
  watch(on) { this.guard = on ? { strikes: [] } : null; }
  /** What the service says about the cluster's screen: idle until a layer wants it, then the cluster loads the picture (load ms)
   * and shows it. The layers are "shown" with it, or up to "late" ms later: a shader the cluster has not had waits its turn. */
  _lit() { clearTimeout(this.loading); this.kept = false; this._panel(this.lit ? 'idle' : 'unavailable', true); if (this.lit && this.mapped !== null) this._want(); }
  _panel(state, again) { if (state === this.panel && !again) return; this.panel = state; this.send({ ev: 'target', target: 'panel', state, holder: '', reason: state === 'unavailable' ? 'display service not available' : state === 'waiting' ? 'slot locked' : '', retry_in_ms: 0, rendering: 'none', guide_disabled: 0, disabled: 0 }); }
  _want() {
    clearTimeout(this.loading); if (!this.lit) return; if (this.locked) return this._panel('waiting');
    const shown = () => { this._panel('shown'); this._layers(); if (this.late) this.loading = setTimeout(() => { this.late = 0; this._layers(); }, this.late); };
    if (this.panel === 'lingering') return shown();
    this._panel('acquiring'); this.loading = setTimeout(shown, this.load);
  }
  _rest() { clearTimeout(this.loading); this.kept = false; if (!this.lit) return; if (this.panel === 'waiting') return this._panel('idle'); this._panel('lingering'); this.loading = setTimeout(() => this._panel('idle'), 3000); }
  /** The cluster takes the screen back for one of BMW's warnings, for ms: about 2 s for a red light that flashes, often 8.2 s for
   * an open door. What was there stays loaded and is put back at once afterwards; what comes meanwhile has to wait, and
   * nobody is told about the lock who does not want to draw. No loss for the guard. */
  lock(ms) {
    clearTimeout(this.unlock); clearTimeout(this.loading); if (this.panel === 'shown') this.kept = true; this.locked = true;
    if (this.lit && this.mapped !== null) { this._panel('waiting'); this._layers(); } else if (this.lit) this._panel('idle');
    this.unlock = setTimeout(() => { this.locked = false; if (!this.lit || this.mapped === null) return; if (!this.kept) return this._want(); this.kept = false; this._panel('acquiring'); this.loading = setTimeout(() => { this._panel('shown'); this._layers(); }, 60); }, ms);
  }
  _layers() { this.scene.items.forEach((l, ref) => { if (l.type === 'layer') this._layer(ref, l); }); }
  _layer(ref, l) {
    const late = this.late > 0 && ref % 3 === 0, state = !l.visible ? 'hidden' : this.panel === 'shown' && !late ? 'shown' : 'waiting'; if (l.said === state) return;
    Object.defineProperty(l, 'said', { value: state, writable: true, configurable: true, enumerable: false }); this.send({ ev: 'layer', ref, state, reason: late ? 'a new shader waits its turn on the display' : '' });
  }

  _client(s) {
    if (this.client) this.client.destroy();
    this.client = s; this._reset(); const twin = this.real ? this._twin() : null;
    let buf = Buffer.alloc(0);
    s.on('error', () => {});
    s.on('close', () => { if (twin) twin.destroy(); if (this.client === s) { this.client = null; this._reset(); } });
    s.on('data', (d) => {
      this.stats.bytes += d.length; if (twin && !twin.destroyed) twin.write(d);
      buf = buf.length ? Buffer.concat([buf, d]) : d;
      let o = 0;
      while (buf.length - o >= 5) {
        const len = buf.readUInt32LE(o);
        if (len < 1 || len > 5529664) { this.emit('refused', 'frame', 'a message of ' + len + ' bytes: the connection is closed'); s.destroy(); return; }
        if (buf.length - o < 4 + len) break;
        this._message(buf[o + 4], buf.slice(o + 5, o + 4 + len));
        o += 4 + len;
      }
      buf = Buffer.from(buf.slice(o));
    });
  }
  _twin() {
    const t = net.connect(this.real); let buf = Buffer.alloc(0); this.twin = t;
    t.on('error', (e) => this.emit('real', { ev: 'gone', reason: String(e) }));
    t.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 5) { const n = buf.readUInt32LE(0); if (buf.length < 4 + n) break; if (buf[4] === 0x4a) { try { this.emit('real', JSON.parse(buf.slice(5, 4 + n).toString('utf8'))); } catch (e) { this.emit('real', { ev: 'unreadable', reason: String(e) }); } } buf = buf.slice(4 + n); }
    });
    return t;
  }
  /** asks the real service for its own account of what it holds; it comes as a 'real' event with ev 'status' */
  askReal() { if (!this.twin || this.twin.destroyed) return; const b = Buffer.from('{"op":"status"}'), h = Buffer.alloc(5); h.writeUInt32LE(b.length + 1, 0); h[4] = 0x4a; this.twin.write(Buffer.concat([h, b])); }
  _reset() { clearTimeout(this.loading); this.panel = 'idle'; this.mapped = null; this.scene = new Scene(); this.pixels.clear(); this.told = null; this.emit('reset'); }

  send(o) {
    if (!this.client) return;
    const b = Buffer.from(JSON.stringify(o)), h = Buffer.alloc(5);
    h.writeUInt32LE(b.length + 1, 0); h[4] = 0x4a;
    this.client.write(Buffer.concat([h, b]));
  }
  _refuse(m, reason) { this.emit('refused', m.op + (m.ref ? ' ' + m.ref : ''), reason, m); this.send({ ev: 'error', op: m.op, ref: m.ref || 0, reason, target: m.target, into: m.into }); }

  _message(type, body) {
    this.stats.messages++;
    if (type === 0x46) return this._frame(body);
    if (type !== 0x4a) return this.emit('refused', 'message', 'type ' + type + ' is not known to the bench');
    let m; try { m = JSON.parse(body.toString('utf8')); } catch (e) { return this.emit('refused', 'json', String(e)); }
    this.stats.ops[m.op] = (this.stats.ops[m.op] || 0) + 1;
    if (m.op === 'hello') {
      if (this.quarantine) return this.send({ ev: 'quarantine', reason: 'the display restarted twice right after this app drew' });
      this.emit('log', 'connected: ' + m.app); this.app = m.app;
      this.send(this.hello); return this._lit();
    }
    if (this.quarantine) return;
    if (m.op === 'status') {      // the lines of the service's own account that a theme can use, and the layers of other apps: r.others = { name: how many }
      const L = []; this.scene.items.forEach((l, ref) => { if (l.type === 'layer') L.push('layer ' + ref + ' ' + l.kind + ' of ' + this.app + ' on ' + l.target + ', ' + (l.class || 'content') + ' z ' + (l.z || 0) + ': ' + (l.visible ? 'shown' : 'hidden')); });
      Object.keys(this.others).forEach((n) => { for (let i = 0; i < this.others[n]; i++) L.push('layer ' + (900 + i) + ' effect of ' + n + ' on panel, content z ' + i + ': shown'); });
      if (this.guard && this.guard.strikes.length) L.push('loss guard: ' + this.app + ': ' + this.guard.strikes.length + ' strike of 2, the last ' + this.guard.strikes[this.guard.strikes.length - 1] + ' ms after the mapping of panel');
      if (this.tool.draws()) L.push('layer 899 video of waze-on-cluster on map, content z 0: shown');
      return this.send({ ev: 'status', text: L.join('\n') + '\n' });
    }
    if ((m.op === 'font' || m.op === 'text' || (m.op === 'layer' && m.kind === 'text')) && !this.hello.text) return this._refuse(m, 'unknown op');
    if ((m.op === 'value' || m.op === 'link') && !this.hello.values) return this._refuse(m, 'unknown op');
    const now = Date.now(), why = this.scene.apply(m, now);
    if (why) { this._refuse(m, why); if (m.op === 'host') this.scene.apply({ op: 'unhost', target: m.target }); return; }
    if (m.op === 'drop') this.pixels.delete(m.ref);
    m.now = now;
    if (m.op === 'layer' || m.op === 'set' || m.op === 'drop') { let there = false; this.scene.items.forEach((l) => { there = there || (l.type === 'layer' && l.target === 'panel' && !!l.visible); }); if (!there) { if (this.mapped !== null) this._rest(); this.mapped = null; } else if (this.mapped === null) { this.mapped = now; this._want(); } }
    this.emit('op', m);
    if (m.op === 'layer' || (m.op === 'set' && m.visible !== undefined)) this._layer(m.ref, this.scene.items.get(m.ref));
    this._hosting();
  }
  _frame(b) {
    const ref = b.readUInt32LE(0), n = b.readUInt16LE(12), rects = [];
    let o = 14;
    for (let i = 0; i < n; i++, o += 8) rects.push({ x: b.readUInt16LE(o), y: b.readUInt16LE(o + 2), w: b.readUInt16LE(o + 4), h: b.readUInt16LE(o + 6) });
    const px = b.slice(o), why = this.scene.frame(ref, rects, px.length);
    if (why) return this._refuse({ op: 'frame', ref }, why);
    this.uploads += px.length;
    const a = this.scene.items.get(ref), w = a.w || a.iw, per = a.type === 'asset' ? a.bytes / (a.w * a.h) : 4;
    if (!rects.length) this.pixels.set(ref, Buffer.from(px));
    else {
      const all = this.pixels.get(ref) || Buffer.alloc(a.bytes); let p = 0;
      for (const r of rects) for (let y = 0; y < r.h; y++, p += r.w * per) px.copy(all, ((r.y + y) * w + r.x) * per, p, p + r.w * per);
      this.pixels.set(ref, all);
    }
    this.pixelAt = Date.now(); this.emit('op', { op: 'pixels', ref, version: a.version, now: Date.now() });
  }

  /* the hosted map: told to the app when it changes */
  _hosting() {
    const h = this.scene.hosting('map'), s = h ? h.state + '|' + h.reason : '';
    if (s !== this.told) {
      this.told = s;
      if (h) this.send({ ev: 'hosting', target: 'map', into: this.scene.hosts.map.into, state: h.state, reason: h.reason, by: '' });
      const live = h && h.state === 'live', g = this.scene.hosts.map || {};
      this.send(Object.assign({ ev: 'host', target: 'map', into: live ? g.into : '' }, live ? { shown: g.shown, x: g.x, y: g.y, w: g.w, h: g.h, src_x: 0, src_y: 0, src_w: 1088, src_h: 480, layout: g.layout } : {}));
    }
  }
  /* what the page needs to draw the phone's map: what Maps on cluster does, and the size of the picture */
  get map() { return Object.assign({}, this.tool.state, { made: this.tool.made(), shows: this.tool.shows() }); }
  setMap(o) { this.tool.set(o); this._map(); }
  _map() { const m = this.map, k = JSON.stringify(m); if (k !== this.mapWas) { this.mapWas = k; this.emit('map', m); } }
  _second() {
    const s = this.stats; this.stats = { messages: 0, bytes: 0, ops: {} };
    this.tool.write();
    this.emit('stats', { connected: !!this.client, messages: s.messages, bytes: s.bytes, ops: s.ops, layers: this.scene.count('layer'), shown: this.scene.stack('panel').length, assets: this.scene.count('asset'),
      fonts: this.scene.count('font'), values: this.scene.count('value'), memory: this.scene.memory(), map: this.tool.shows() });
  }
}

module.exports = { Render, HELLO };
