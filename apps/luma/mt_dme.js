'use strict';
/**
 * mt_dme.js - boost from the engine's control unit, for a car whose sport display has no value for it (a 530e says 255, "none", all the time). Node 8.
 *
 * The one place where Luma asks a control unit something. Off as delivered (setting dmeBoost). It reads, as an OBD scanner does, and nothing else:
 *   - every request goes through the kit's ReadOnlyDiag, which throws on anything but a read (service 22, OBD 01) before it leaves the head unit;
 *   - only the identifiers in BOOST and AIR below, only from the engine's unit;
 *   - only while a gauge shows boost, the car sends none itself, and speed and revs are alive (never to a car that is going to sleep);
 *   - one at a time, EVERY_MS apart; without an answer less and less often (RETRY_MS).
 * No answer, or one that makes no sense, is no value: the gauge shows its dash.
 *
 *   const b = new EngineBoost({ source, log, now });
 *   b.tick(wanted, now)     every tick; asks when it is time
 *   b.value(now)            bar over the air outside (0 at least), or null
 *   b.info()                one line for the status page
 *   b.stop()
 *
 * The identifiers are the standard OBD ones for pressure; the list and its order are those of bimmer-lab/apps and cauliflowermossgrape/idrive7-apps
 * (both MIT), which use them the same way. Not known yet whether a 530e's unit answers them.
 */
const ECU = 0x12, EVERY_MS = 400, AIR_MS = 60000, STANDS_MS = 2500, ANSWER_MS = 1200;
const RETRY_MS = [2000, 5000, 30000, 300000];      // after so many rounds without a value
const BOOST = [      // absolute pressure, kPa
    { did: 'F470', bytes: 2, at: 3, factor: 0.03125, min: 20, max: 600 },      // boost pressure sensor A
    { did: 'F487', bytes: 2, at: 1, factor: 0.03125, min: 20, max: 600 },      // intake manifold pressure sensor A
    { did: 'F40B', bytes: 1, at: 0, factor: 1, min: 20, max: 255 },            // intake manifold pressure
    { obd: '0B', bytes: 1, at: 0, factor: 1, min: 20, max: 255 },              // the same over OBD service 01
].map((c) => Object.freeze(Object.assign({ timeoutMs: ANSWER_MS }, c)));
const AIR = [{ did: 'F433', bytes: 1, at: 0, factor: 1, min: 50, max: 115 }, { obd: '33', bytes: 1, at: 0, factor: 1, min: 50, max: 115 }].map((c) => Object.freeze(Object.assign({ timeoutMs: ANSWER_MS }, c)));

class EngineBoost {
    constructor(o) {
        this.source = o.source; this.log = o.log; this.now = o.now || Date.now; this.make = o.link || null;
        this.link = null; this.reader = null; this.failed = '';
        this.busy = false; this.next = 0; this.miss = 0; this.air = 101.3; this.airAt = null;
        this.last = null; this.at = null; this.most = null; this.stopped = false; this.on = false;
    }
    _open() {
        try {
            const { DidReader } = require('./kit/dids'), { ReadOnlyDiag } = require('./kit/readonly-diag');
            this.link = this.make ? this.make() : new ReadOnlyDiag(this.source, this.log, { silentAfter: Infinity });      // how often to try again is decided here
            this.reader = new DidReader(this.link, { ecu: ECU });
            this.busy = true; Promise.resolve(this.link.init()).then(() => { this.busy = false; this.failed = this.link.error || ''; }, (e) => { this.busy = false; this.failed = String(e && e.message || e); });
        } catch (e) { this.failed = String(e && e.message || e); this.log.warn('engine boost: ' + this.failed); }
    }
    tick(wanted, now) {
        if (this.stopped) return;
        if (!wanted) { if (this.on) { this.on = false; if (this.link) this.link.cancel(); } return; }
        if (!this.on) { this.on = true; this.miss = 0; this.next = now; }
        if (!this.link && !this.failed) this._open();
        if (this.busy || this.failed || !this.reader || (now < this.next && this.next - now <= RETRY_MS[RETRY_MS.length - 1])) return;
        this.busy = true;
        this._round(now).catch((e) => { this.log.info('engine boost: ' + (e && e.message || e)); return null; }).then((v) => {
            const t = this.now(); this.busy = false;
            if (v !== null && v !== undefined) { this.miss = 0; this.last = v; this.at = t; this.most = Math.max(this.most === null ? v : this.most, v); this.next = t + EVERY_MS; return; }
            this.next = t + RETRY_MS[Math.min(this.miss, RETRY_MS.length - 1)]; this.miss++;
            if (this.miss === 3) this.log.info('engine boost: no value (' + this._why() + ')');
        });
    }
    async _round(now) {
        if (this.airAt === null || now - this.airAt > AIR_MS || now < this.airAt) { this.airAt = now; const a = await this.reader.value('air', AIR); if (a !== null) this.air = a; if (!this.on) return null; }
        const p = await this.reader.value('boost', BOOST); return p === null ? null : Math.max(0, (p - this.air) / 100);
    }
    value(now) { return this.on && this.at !== null && now >= this.at && now - this.at <= STANDS_MS ? this.last : null; }
    _why() { const r = this.reader ? this.reader.raws : {}; return BOOST.map((c) => { const q = r[this.reader ? this.reader.key(c) : '']; return (c.did || 'OBD ' + c.obd) + ' ' + (q ? (q.ok ? 'ok' : q.why) : '-'); }).join(', '); }
    info() {
        if (this.failed) return 'engine unit: no link (' + this.failed + ')';
        if (!this.on) return 'engine unit: not asked now' + (this.most === null ? '' : ', highest ' + this.most.toFixed(2) + ' bar');
        return this.at !== null && this.miss === 0 ? 'engine unit: ' + this.last.toFixed(2) + ' bar, highest ' + this.most.toFixed(2) : this.miss ? 'engine unit: ' + this._why() : 'engine unit: asking';
    }
    stop() { this.stopped = true; this.on = false; if (this.link) this.link.cancel(); }
}
module.exports = { EngineBoost, BOOST, AIR, ECU, EVERY_MS, RETRY_MS };
