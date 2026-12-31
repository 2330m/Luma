'use strict';
/**
 * mt_signals.js - Luma's read-only subscriptions to the car (SOME/IP, through the MGU App Kit's signals.js).
 * Node 8.
 *
 * Nothing here writes to the car: every interface is subscribed (notifications) or read (getters). The BC
 * button is only watched; the factory button keeps working as it always does.
 *
 *   const sig = new Signals({ source, log, guard, onSignal });
 *   sig.start()        subscribes, one interface after another (the native binding wants that)
 *   sig.poll(key)      asks the car for a value now (speed, rpm: when no notification came lately; the tyres)
 *   sig.stop()
 *   sig.status()       { iface: 'available' | 'waiting' | 'error: ...' }
 *
 * source: the kit's signals module ({ watch(iface, instance, handlers, log) }), or the emulator's feed
 * (mt_emufeed.js) when MTRACK_EMU_FEED is set - never on a car.
 */

const C = require('./mt_config');

const CC_IFACE = 'de.bmw.infotainment.checkcontrol.CheckControlMaster';

/** [interface, instance, [fields]]: must match app.json "signals" (test/app_manifest.test.js checks it). */
const SUBSCRIPTIONS = [
    ['de.bmw.infotainment.vehicle.Vehicle2', '1', ['statusCarSpeed2', 'statusVehiclePartType', 'highVoltageStorageInfoToExternal']],
    ['de.bmw.infotainment.vehicle.CDS', '1', ['statusEngineSpeed2', 'statusEngineTemperature']],
    ['de.bmw.infrastructure.VehicleInformation', '1', ['statusGearboxDrive', 'DataPowerTrain2']],
    ['de.bmw.infotainment.drivingexcitement.FES', '1', ['statusFESVehicleDynamicSwitchHMI', 'statusSwitchDriveDynamicSport2']],
    [CC_IFACE, '1', ['basicList']],
    ['de.bmw.infotainment.KombiInterface_2', '1', ['newCCMessage', 'ccList']],
    ['de.bmw.infotainment.KombiIF', '1', ['statusRangeTankStatus', 'statusBordcomputerAverage', 'statusBordcomputerTravelData', 'statusShowTimeDate', 'statusKombiSelection', 'displayRangeElectricVehicle']],
    ['de.bmw.infrastructure.EnvironmentalInformation', '1', ['ExteriorTemperature']],
    ['de.bmw.body.Light', '1', ['IndicatorSteeringColumn']],
    ['de.bmw.infotainment.vehicle.Vehicle', '1', ['statusDayNightChangeOver', 'statusNewCurrentUnitsStatusExt']],
    ['de.bmw.infotainment.misc.MDrive', '1', ['dataDisplayGearbox']],
    ['de.bmw.infotainment.vehicle.TPMS', '1', ['statusTyrePressure', 'statusTyreTemperature', 'statusTargetTyrePressure']],
    ['de.bmw.infotainment.drivingexcitement.Efficiencytainment2', '1', ['statusChargeOfBatteryHybrid', 'statusPowerRelativHybrid']],
];
/** Heard only once something shows them (want()): the acceleration comes many times a second, and so does how fast the car turns. */
const LATER = { g: ['de.bmw.infotainment.vehicle.CDS2', '1', ['statusLongitudinalAccelerationMassCenter', 'statusLateralAccelerationMassCenter', 'statusYawVelocityVehicle']],
    // where the car points (the head-up display's Compass): this field has no position in it, and Luma asks for none
    heading: ['de.bmw.infotainment.GPSData', '1', ['GPSPositionExtendedCAN']] };
/**
 * Fields polled through their getter: speed and rpm when no notification came for a while; the tyres every
 * TIMING.tyrePollMs (the car is not known to notify them: BMW's own screens read them).
 */
const POLL = {
    speed: ['de.bmw.infotainment.vehicle.Vehicle2', 'statusCarSpeed2'],
    rpm: ['de.bmw.infotainment.vehicle.CDS', 'statusEngineSpeed2'],
    tyreP: ['de.bmw.infotainment.vehicle.TPMS', 'statusTyrePressure'],
    tyreT: ['de.bmw.infotainment.vehicle.TPMS', 'statusTyreTemperature'],
    tyreTarget: ['de.bmw.infotainment.vehicle.TPMS', 'statusTargetTyrePressure'],
    temps: ['de.bmw.infotainment.vehicle.CDS', 'statusEngineTemperature'],      // these three only when the car has said nothing of them for a while: FRESH
    boost: ['de.bmw.infotainment.drivingexcitement.FES', 'statusSwitchDriveDynamicSport2'],
    yaw: ['de.bmw.infotainment.vehicle.CDS2', 'statusYawVelocityVehicle'],
    tank: ['de.bmw.infotainment.KombiIF', 'statusRangeTankStatus'],
};

/**
 * How long a value may stand without a word from the car (ms), and which ones. Quiet for a third of it, it is asked for. The car tells many
 * values only when they change, so silence alone means nothing: only a car that has answered such a question before, and then says
 * nothing for the whole time, has lost the value, and a dash stands in its place. Speed and rpm have rules of their own (mt_guard.js).
 */
const FRESH = { boost: { ms: 5000, keys: ['boost'] }, temps: { ms: 30000, keys: ['coolant', 'oil'] }, tyreP: { ms: 60000, keys: ['tyreP'] }, tyreT: { ms: 60000, keys: ['tyreT'] }, tank: { ms: 120000, keys: ['fuelL', 'rangeKm'] } };

class Signals {
    constructor(o) {
        this.source = o.source;
        this.log = o.log;
        this.guard = o.guard || ((n, fn) => fn);
        this.onSignal = o.onSignal;
        this.subs = {};
        this.st = {};
        this.inFlight = {};
        this.fails = {};
        this.wanted = {}; this.ready = false;
        this.stopped = false;
    }
    async start() {
        for (let i = 0; i < SUBSCRIPTIONS.length && !this.stopped; i++) {
            await this._watch(SUBSCRIPTIONS[i]);
        }
        if (this.stopped) return;
        this.log.info('signals: ' + Object.keys(this.st).map((k) => k.split('.').pop() + ' ' + this.st[k]).join(', '));
        this.ready = true;
        Object.keys(this.wanted).forEach((k) => this.want(k));
    }
    /** Subscribes one of LATER's groups, once; before the others are done it waits for them. */
    want(name) {
        this.wanted[name] = true;
        const s = LATER[name];
        if (!this.ready || this.stopped || !s || this.st[s[0]]) return;
        this._watch(s).then(() => this.log.info('signals: ' + name + ' ' + this.st[s[0]]), (e) => this.log.error('signals: ' + e));
    }
    async _watch(s) {
        const iface = s[0], handlers = {};
        s[2].forEach((field) => {
            handlers[field] = this.guard('signal ' + field, (v) => { this._heard(iface, field); this.onSignal(iface, field, v); });
        });
        this.st[iface] = 'waiting';
        try {
            const sub = await this.source.watch(iface, s[1], handlers, this.log);
            if (this.stopped) { if (sub && sub.shutdown) sub.shutdown(); return; }
            this.subs[iface] = sub;
            this.st[iface] = sub && sub.error ? 'error: ' + sub.error : 'subscribed';
        } catch (e) {
            this.st[iface] = 'error: ' + (e && e.message || e);
        }
    }
    /**
     * A value came by itself: the provider answers again, so a back-off its getter's failures started ends now (else a
     * value that then holds still, such as speed while stopped, would go stale while the getter waits).
     */
    _heard(iface, field) {
        Object.keys(POLL).forEach((k) => { if (POLL[k][0] === iface && POLL[k][1] === field) this.fails[k] = null; });
    }
    /** Ask the car for speed or rpm through the getter; at most one request at a time, backing off on failure. */
    poll(key, now) {
        const p = POLL[key];
        const sub = p && this.subs[p[0]];
        if (!sub || !sub.proxy || typeof sub.proxy.getValue !== 'function' || this.inFlight[key]) return;
        const f = this.fails[key];
        if (f && f.n >= 3 && now - f.at < C.TIMING.pollBackoffMs && now >= f.at) return;
        this.inFlight[key] = true;
        const done = () => { this.inFlight[key] = false; };
        let pr;
        try { pr = sub.proxy.getValue(p[1], 500); } catch (e) { done(); return; }
        Promise.resolve(pr).then(this.guard('poll ' + key, (v) => {
            done();
            this.fails[key] = null;
            this.onSignal(p[0], p[1], v, true);
        }), () => {
            done();
            const g = this.fails[key] || { n: 0, at: 0 };
            this.fails[key] = { n: g.n + 1, at: now };
        });
    }
    stop() {
        this.stopped = true;
        Object.keys(this.subs).forEach((k) => { try { const s = this.subs[k]; if (s && s.shutdown) s.shutdown(); } catch (e) { /* stopping */ } });
        this.subs = {};
    }
    status() {
        const out = {};
        Object.keys(this.st).forEach((k) => {
            const sub = this.subs[k];
            out[k] = sub && sub.available ? 'available' : this.st[k];
        });
        return out;
    }
}

module.exports = { Signals, SUBSCRIPTIONS, LATER, POLL, FRESH, CC_IFACE };
