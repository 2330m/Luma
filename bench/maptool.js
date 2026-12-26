'use strict';
/* From Meridian by Drake1804 (GPL-3.0-or-later), changed for Luma on 2026-12-25. */
/* maptool.js - a stand-in for Maps on cluster, the app that brings the phone's map to the cluster: its two files, in its own
 * words (src/main.cpp and src/layout_state.cpp there), and how large the picture is that the phone sends. As the real one
 * it looks once a second and writes a file only when something in it has changed. The phone's map stands still here, so a
 * minute can pass without a word: the hardest case for the app that reads it.
 *
 *   const t = new MapTool(folder, layoutsFile, host);     host(): { layout } of the window that is live on the cluster, or null
 *   t.set({ picture: true })       tool      it is installed and runs
 *                                  dead      it broke down for good: its files stay, its picture is gone
 *                                  picture   the phone sends a map
 *                                  moves     the map moves: both files change every second
 *                                  sizes     'all', 'one' (CarPlay was started without the patch), 'off' (the phone refused
 *                                            them), 'old' (a Maps on cluster from before)
 *                                  takes     ms until the phone sends the size it was asked for; null: never
 *                                  plan      what CarPlay's next start will offer: 'all', 'one', '' (nobody may read it)
 *                                  bmwRoute, blocked */
const fs = require('fs');
const path = require('path');

const FRESH = { tool: true, dead: false, picture: false, moves: false, sizes: 'all', takes: 700, plan: 'all', bmwRoute: false, blocked: '' };
const SMALL = [1088, 480], OFF = 'the phone refused the built-in layouts: carplay\'s one area';

class MapTool {
  constructor(dir, layoutsFile, host) {
    this.dir = dir; this.layoutsFile = layoutsFile; this.host = host; this.state = Object.assign({}, FRESH);
    this.wants = ''; this.since = 0; this.wrote = {}; this.at = 0; this.beat = 0; fs.mkdirSync(dir, { recursive: true }); this.write();
  }
  set(o) {
    const s = this.state, was = Object.assign({}, s); Object.assign(s, o);
    if (s.picture !== was.picture || s.sizes !== was.sizes || s.takes !== was.takes) this.since = Date.now();      // a new session: it begins small
    if (was.dead && !s.dead) this.wrote = {};                                                    // started again: it writes in any case
    this.write();
  }
  /* what there is of the layout the theme asks for: the real one reads the same file in the installed app */
  layout(id) { try { return JSON.parse(fs.readFileSync(this.layoutsFile, 'utf8')).layouts.filter((l) => 'luma/' + l.name === id)[0] || null; } catch (e) { return null; } }
  made() {
    const h = this.host(), wants = (h && h.layout) || ''; if (wants !== this.wants) { this.wants = wants; this.since = Date.now(); }
    const s = this.state, l = s.sizes === 'all' && wants ? this.layout(wants) : null;
    return l && s.takes !== null && Date.now() - this.since >= s.takes ? [l.w, l.h] : SMALL;
  }
  draws() { const s = this.state; return s.tool && !s.dead && s.picture && !s.bmwRoute; }
  shows() { return this.draws() && !!this.host(); }

  put(name, text) {
    const f = path.join(this.dir, name); if (this.wrote[name] === text) return; this.wrote[name] = text; this.at = Date.now();
    if (text === null) { try { fs.unlinkSync(f); } catch (e) { /* none */ } return; }
    fs.writeFileSync(f + '.tmp', text); fs.renameSync(f + '.tmp', f);
  }
  /* once a second */
  write() {
    const s = this.state; if (s.tool && s.dead) return;
    this.put('inmem-carplay.plan', s.plan ? 'wocplan 5\ncp-view /run/waze-on-cluster/view.sock\n' + (s.plan === 'all' ? 'cp-layouts /var/opt/waze-on-cluster/layouts /run/waze-on-cluster/layouts 440 1e0\n' : '') + 'end 2\n' : null);
    if (!s.tool) { this.put('status.json', null); this.put('probe.txt', null); return; }
    const on = this.shows(), n = s.moves ? ++this.beat : 0, made = this.made(), full = made !== SMALL, id = full ? this.wants : 'woc/map', l = this.layout(this.wants);
    this.put('status.json', JSON.stringify(Object.assign({ ev: 'status', state: !s.picture || s.bmwRoute ? 'idle' : on ? 'showing' : 'starting', target: on ? 'panel' : '', page: on ? 'map — ' + (s.moves ? 28 + n % 3 : 0) + ' frames/s (bench)' : 'bench',
      reason: s.picture ? '' : 'waiting for the map', cluster: 1, hud: 0, hud_state: 'off' }, s.bmwRoute ? { bmw_route: 1 } : {}, s.blocked ? { turn_card_blocked: s.blocked } : {}, on ? { hosted: 1 } : {})) + '\n');
    const session = 'session 1 1920x720 [0 1088x480+0+0 woc/map, 1 1920x720+0+0 woc/panel' + (l ? ', 2 ' + l.w + 'x' + l.h + '+0+0 ' + this.wants : '') + ']; wanted ' + (l ? this.wants + ' (asked for area 2)' : 'woc/map') +
      '; active ' + id + ': ' + made.join('x') + '+0+0 made at ' + made.join('x') + (full ? '; last notice ' + made.join('x') + '+0+0 at 700 ms' : '; no notice');
    this.put('probe.txt', 'udp: the phone\'s stream (bench)\ndecoder: up (' + n + ' frames decoded), output in display order\nsps: udp: High (profile_idc 100) level 4.0, ' + (s.sizes === 'all' ? '1920x720' : '1088x480') + ', pic_order_cnt_type 2, bitstream_restriction none\nstream: whole\n' +
      (s.sizes === 'old' ? '' : 'layouts: ' + (s.sizes === 'all' ? session : s.sizes === 'off' ? 'session off (' + OFF + ')' : 'no session') + '\naa layouts: no session\n'));
  }
}

module.exports = { MapTool, FRESH, SMALL };
