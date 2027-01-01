'use strict';
const assert = require('assert');
const A = '../apps/luma/';
const D = require(A + 'mt_decode');
const M = require(A + 'mt_modes');
const F = require(A + 'mt_format');
const { Spring } = require(A + 'mt_smooth');
const { DriveSim } = require(A + 'mt_sim');

const settings = (o) => (k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);

module.exports = {
    'rpm and speed scale, invalid is null'() {
        assert.strictEqual(D.rpm({ actualValueRPMEngineCrankshaft: 3200 }), 800);
        assert.strictEqual(D.rpm({ actualValueRPMEngineCrankshaft: 0 }), 0);           // engine off: valid 0
        assert.strictEqual(D.rpm({ actualValueRPMEngineCrankshaft: 65535 }), null);
        assert.strictEqual(D.rpm({}), null);
        assert.strictEqual(D.rpm(null), null);
        assert.strictEqual(D.speed({ speedVehicleCentreOfGravity: 6400 }), 100);
        assert.strictEqual(D.speed({ speedVehicleCentreOfGravity: 65535 }), null);
        assert.strictEqual(D.speed({ speedVehicleCentreOfGravity: -1 }), null);
    },
    'temperatures: x1 - 48, 255 invalid'() {
        assert.deepStrictEqual(D.engineTemps({ temperatureEngineDrive: 138, temperatureEngineOilDrive: 255 }), { coolant: 90, oil: null });
        assert.deepStrictEqual(D.engineTemps(undefined), { coolant: null, oil: null });
        assert.strictEqual(D.ambient({ temperatureExterior: 89 }), 4.5);
        assert.strictEqual(D.ambient({ temperatureExterior: 255 }), null);
    },
    'gearbox: names and numbers'() {
        assert.deepStrictEqual(D.gearbox({ statusActualGearDrive: 'G4', statusActualStageDrive: 'D' }), { stage: 'D', gear: 4 });
        assert.deepStrictEqual(D.gearbox({ statusActualGearDrive: 6, statusActualStageDrive: 4 }), { stage: 'D', gear: 4 });
        assert.deepStrictEqual(D.gearbox({ statusActualGearDrive: 'R', statusActualStageDrive: 'R' }), { stage: 'R', gear: -1 });
        assert.deepStrictEqual(D.gearbox({ statusActualGearDrive: 'N_OR_P', statusActualStageDrive: 1 }), { stage: 'P', gear: 0 });
        assert.deepStrictEqual(D.gearbox({ statusActualGearDrive: 'SIGNAL_UNGUELTIG' }), { stage: null, gear: null });
        assert.deepStrictEqual(D.gearSelection({ statusGearSelectionDrive: 7 }), { stage: 'D', gear: 3 });
        assert.strictEqual(D.gearSelection({ statusGearSelectionDrive: 0 }), null);
        assert.deepStrictEqual(D.gearSelection({ statusGearSelectionDrive: '_4' }), { stage: 'D', gear: 4 });   // D4 by name
        assert.deepStrictEqual(D.gearSelection({ statusGearSelectionDrive: 'P' }), { stage: 'P', gear: 0 });
    },
    'drive modes to slots'() {
        const m = (v) => D.driveMode({ actualValueModeDrivingExperience: v });
        assert.strictEqual(m(1), 'sport');
        assert.strictEqual(m(2), 'sportplus');
        assert.strictEqual(m(3), 'sportind');
        assert.strictEqual(m(4), 'comfort');
        assert.strictEqual(m(5), 'comfort');
        assert.strictEqual(m(7), 'ecopro');
        assert.strictEqual(m(9), 'ecopro');
        assert.strictEqual(m(10), 'adaptive');
        assert.strictEqual(m('SPORT_EXPERT'), 'sportplus');
        assert.strictEqual(m('ECO_PRO_EFFICIENT'), 'ecopro');
        assert.strictEqual(m('PHEV_SPORT_PLUS'), 'sportplus');
        assert.strictEqual(m('8'), 'ecopro');
        assert.strictEqual(m(0), null);
        assert.strictEqual(m(63), null);
        assert.strictEqual(m(undefined), null);
    },
    'engine type, tank, BC'() {
        assert.strictEqual(D.engineType({ typeEngine: 'DIESEL_B47' }), 'diesel');
        assert.strictEqual(D.engineType({ typeEngine: 6 }), 'diesel');
        assert.strictEqual(D.engineType({ typeEngine: 4 }), 'petrol');
        assert.strictEqual(D.engineType({ typeEngine: 'OTTO_B48' }), 'petrol');
        assert.strictEqual(D.engineType({ typeEngine: 'HYBRIDMOTOR' }), 'petrol');
        assert.strictEqual(D.engineType({ typeEngine: 2 }), null);     // not a known type: the profile stays
        assert.strictEqual(D.engineType({ typeEngine: 15 }), null);    // invalid
        assert.strictEqual(D.engineType({ typeEngine: 0 }), null);     // no information
        assert.strictEqual(D.engineType({}), null);
        assert.deepStrictEqual(D.tank({ fluidLevelFuelTank: 38, range: 4095 }), { fuelL: 38, rangeKm: null, odoKm: null });
        assert.strictEqual(D.tank({ fluidLevelFuelTank: 38, range: 600, mileageKilometre: 58577 }).odoKm, 58577);
        assert.strictEqual(D.tank({ mileageKilometre: 16777215 }).odoKm, null);
        // TPMS: x0.1 in the car's unit (an inflated tyre says which: bar, psi or kPa), temperatures + 40, invalid -> null
        const tp = D.tyrePressures({ actualValuePressureTyreFLH: 26, actualValuePressureTyreFRH: 12, actualValuePressureTyreRLH: 65535, actualValuePressureTyreRRH: 2500 }, 'actualValuePressureTyre');
        assert.deepStrictEqual([tp.FL, tp.FR, tp.RL, tp.RR, tp.psi, tp.unit], [2.6, 1.2, null, null, false, 'bar']);
        const ps = D.tyrePressures({ actualValuePressureTyreFLH: 330 }, 'actualValuePressureTyre');
        assert.ok(ps.psi && ps.unit === 'psi' && Math.abs(ps.FL - 2.275) < 0.01 && ps.FR === null);
        const kp = D.tyrePressures({ actualValuePressureTyreFLH: 2500, actualValuePressureTyreFRH: 500 }, 'actualValuePressureTyre');
        assert.deepStrictEqual([kp.FL, kp.FR, kp.unit], [2.5, 0.5, 'kpa']);      // a low tyre reads once the unit is known
        // a low value alone does not say its unit: nothing until one does, then the unit holds (a flat tyre reads as one)
        assert.strictEqual(D.tyrePressures({ actualValuePressureTyreFLH: 8 }, 'actualValuePressureTyre').FL, null);
        assert.strictEqual(D.tyrePressures({ actualValuePressureTyreFLH: 8 }, 'actualValuePressureTyre', 'bar').FL, 0.8);
        assert.ok(Math.abs(D.tyrePressures({ actualValuePressureTyreFLH: 80 }, 'actualValuePressureTyre', 'psi').FL - 0.552) < 0.01);
        assert.deepStrictEqual(D.tyreTemps({ actualValueTemperatureTyreFLH: 67, actualValueTemperatureTyreFRH: 65535 }, false), { FL: 27, FR: null, RL: null, RR: null });
        assert.ok(Math.abs(D.tyreTemps({ actualValueTemperatureTyreFLH: 120 }, true).FL - 26.67) < 0.01);   // 80 F
        assert.strictEqual(D.anyCorner(D.tyreTemps({}, false)), false);
        const bc = D.bcAverage({ consumptionAverage1BC1: 59, statusUnitOfMeasurementConsumptionBC: 1, speedAverage1BC1: 470 });
        assert.ok(Math.abs(bc.consumption - 5.9) < 1e-9 && Math.abs(bc.avgSpeed - 47) < 1e-9);
        assert.strictEqual(D.bcAverage({ consumptionAverage1BC1: 59, statusUnitOfMeasurementConsumptionBC: 7 }).consumption, null);
        assert.ok(Math.abs(D.toL100(40, 3) - 5.88) < 0.01);                                  // 40 mpg US
        assert.ok(Math.abs(D.bcAverage({ speedAverage1BC1: 300, statusUnitOfMeasurementSpeedBC: 2 }).avgSpeed - 48.28) < 0.01);       // mph by number
        assert.ok(Math.abs(D.bcAverage({ speedAverage1BC1: 300, statusUnitOfMeasurementSpeedBC: 'MPH__MLS' }).avgSpeed - 48.28) < 0.01);
        assert.deepStrictEqual(D.bcTravel({ wayPassed: 23, rideDurationHours: 1, rideDurationMinutes: 5 }), { tripKm: 23, tripMin: 65 });
        assert.deepStrictEqual(D.clock({ displayHour: 7, displayMinute: 5 }), { h: 7, m: 5, s: 0 });
        assert.deepStrictEqual(D.clock({ displayHour: 7, displayMinute: 5, displaySecond: 30, statusDisplayClockTimeDate: 1 }), { h: 7, m: 5, s: 30 });
        assert.strictEqual(D.clock({ displayHour: 7, displayMinute: 5, statusDisplayClockTimeDate: 2 }), null);   // the cluster shows --:--
        assert.strictEqual(D.clock({ displayHour: 7, displayMinute: 5, statusDisplayClockTimeDate: 15 }), null);
        assert.strictEqual(D.clock({ displayHour: 25, displayMinute: 5 }), null);
    },
    'Check Control list counts, day / night'() {
        assert.strictEqual(D.ccCount([]), 0);
        assert.strictEqual(D.ccCount([{ id: 1 }, { id: 2 }]), 2);
        assert.strictEqual(D.ccCount({ list: [{ id: 3 }] }), 1);
        assert.strictEqual(D.ccCount('x'), null);
        // entries as BMW's apps read them: { ccmId, activeState }, wherever they sit
        assert.deepStrictEqual(D.ccEntries([{ ccmId: 7, activeState: 'AKTIV' }, { ccmId: 9, activeState: 'INAKTIV' }]), [{ id: '7', active: true }, { id: '9', active: false }]);
        assert.deepStrictEqual(D.ccEntries({ list: [{ ccmId: 3, activeState: 0 }] }), [{ id: '3', active: true }]);
        assert.deepStrictEqual(D.ccEntries([]), []);
        assert.deepStrictEqual(D.ccEntries({ list: [] }), []);
        assert.strictEqual(D.ccEntries([{ id: 1 }]), null);           // another shape: counted by ccCount
        assert.strictEqual(D.dayNight({ dayNightChangeOver: 'NACHT' }), 'night');
        assert.strictEqual(D.dayNight({ dayNightChangeOver: 'TAG' }), 'day');
        assert.strictEqual(D.dayNight({ dayNightChangeOver: 2 }), 'night');
        assert.strictEqual(D.dayNight({ dayNightChangeOver: 1 }), 'day');
        assert.strictEqual(D.dayNight({ dayNightChangeOver: 'KEINE_AENDERUNG' }), null);   // no change: kept by the engine
        assert.strictEqual(D.dayNight({}), null);
    },
    'the car-signal finder: speed-limit and limiter names from the unit\'s interface list, nothing else'() {
        const P = require(A + 'mt_probe'), fs = require('fs'), os = require('os'), path = require('path');
        const f = path.join(os.tmpdir(), 'mt-cat-' + process.pid + '.json');
        fs.writeFileSync(f, JSON.stringify({ interfaces: {
            'de.bmw.infotainment.vehicle.Vehicle2': { fields: { statusCarSpeed2: { getter: 1, notifier: 1 }, statusSpeedLimitInfo: { getter: 1, notifier: 1 }, statusSLIDisplay: { notifier: 1 }, statusSlip: { getter: 1 } } },
            'de.bmw.infotainment.driverassistance.SpeedLimitAssist': { fields: { statusActive: { notifier: 1 } }, methods: [{ name: 'setSomething' }] },
            'de.bmw.x.Other': { fields: { statusSignalQuality: { getter: 1 }, statusCruiseControl: { getter: 1, notifier: 1 }, statusDesignTheme: { getter: 1 }, statusTrafficSigns: { getter: 1 }, statusACCState: { notifier: 1 }, statusAccess: { getter: 1 } } },
        }, instanceIDs: {} }));
        const r = P.find(f);
        fs.unlinkSync(f);
        assert.strictEqual(r.ok, true);
        assert.strictEqual(r.interfaces, 3);
        const names = r.hits.map((h) => h.name);
        assert.deepStrictEqual(names.slice().sort(), ['setSomething', 'statusACCState', 'statusActive', 'statusCruiseControl', 'statusSLIDisplay', 'statusSpeedLimitInfo', 'statusTrafficSigns']);
        assert.ok(r.hits.slice(0, 5).every((h) => h.strong) && !r.hits[5].strong, 'the outright names first');
        assert.strictEqual(r.hits.filter((h) => h.name === 'statusSpeedLimitInfo')[0].access, 'rs');
        assert.ok(P.lines(r)[0].indexOf('SpeedLimitAssist') > 0);
        // no list (a PC, or a unit that keeps it elsewhere): said so, nothing thrown
        const none = P.find(path.join(os.tmpdir(), 'no-such-list.json'));
        assert.strictEqual(none.ok, false);
        assert.ok(/cannot be read/.test(none.error) && none.hits.length === 0);
    },
    'modes: defaults as specified, follow off, fallback'() {
        const g = settings({});
        assert.strictEqual(M.themeFor('ecopro', g).theme, 'factory');
        assert.strictEqual(M.themeFor('comfort', g).theme, 'meridian');
        assert.strictEqual(M.themeFor('sport', g).theme, 'meridian');
        assert.strictEqual(M.themeFor('sportplus', g).theme, 'mtrack');
        assert.strictEqual(M.themeFor('sportind', g).theme, 'mtrack');
        assert.strictEqual(M.themeFor(null, g).theme, 'factory');
        assert.strictEqual(M.themeFor(null, g).why, 'fallback');
        assert.strictEqual(M.themeFor('comfort', settings({ modeComfort: 'mtrack' })).theme, 'mtrack');
        assert.strictEqual(M.themeFor('comfort', settings({ followMode: false, fixedTheme: 'mtrack' })).theme, 'mtrack');
        assert.strictEqual(M.themeFor('sport', settings({ modeSport: 'nonsense' })).theme, 'meridian');
        assert.strictEqual(M.usesMeridian(g), true);
        assert.strictEqual(M.usesMeridian(settings({ followMode: false, fixedTheme: 'mtrack' })), false);
        // one theme for every mode, also while the car says no mode; and a choice saved before there was that setting
        M.SLOTS.concat(null).forEach((m) => assert.deepStrictEqual(M.themeFor(m, settings({ oneTheme: 'vista', modeComfort: 'apex' })), { theme: 'vista', why: 'fixed' })); assert.strictEqual(M.themeFor('comfort', settings({ oneTheme: 'off', modeComfort: 'apex' })).theme, 'apex');
        assert.strictEqual(M.uses(settings({ oneTheme: 'vista' }), ['meridian']), false);
        const v = { followMode: false, fixedTheme: 'apex', oneTheme: 'off' }, st = { get: (k) => v[k], set: (k, x) => { v[k] = x; } }; M.moveOn(st); M.moveOn(st); assert.deepStrictEqual([v.oneTheme, v.followMode], ['apex', true]);
        const gone = { modeSport: 'brackets', modeComfort: 'glass', modeSportPlus: 'vista', oneTheme: 'glass', modeFallback: 'brackets' }, g2 = { get: (k) => gone[k], set: (k, x) => { gone[k] = x; } }; M.moveOn(g2);
        assert.deepStrictEqual(gone, { modeSport: 'meridian', modeComfort: 'meridian', modeSportPlus: 'vista', oneTheme: 'off', modeFallback: 'factory' }, 'a design that is gone: what the mode has by default');
    },
    'format: dashes for missing values'() {
        assert.strictEqual(F.speed(null), '--');
        assert.strictEqual(F.speed(99.6), '100');
        assert.strictEqual(F.speed(100, 3), '103');
        assert.strictEqual(F.clock({ h: 7, m: 5 }), '07:05');
        assert.strictEqual(F.clock(null), '--:--');
        assert.strictEqual(F.duration(65), '1:05');
        assert.strictEqual(F.dec1(5.94), '5.9');
    },
    'spring settles without overshoot'() {
        const s = new Spring(28);
        s.step(0, 0.033);
        let max = 0, x = 0;
        for (let i = 0; i < 60; i++) { x = s.step(4000, 0.033); max = Math.max(max, x); }
        assert.strictEqual(x, 4000);
        assert.ok(max <= 4000.5, max);
        // an even pull, a new value every 100 ms: close behind, and never past what the car said
        const p = new Spring(30); let far = 0;
        for (let t = 0; t < 2000; t += 33) { const car = 1000 + 3 * Math.floor(t / 100) * 100; x = p.step(car, 0.033); assert.ok(x <= car + 0.5, x + ' > ' + car); if (t > 500) far = Math.max(far, 1000 + 3 * t - x); }
        assert.ok(far < 420, 'under 0.14 s behind at the most: ' + far);
    },
    'a needle between two values: even on a steady pull, also where they come unevenly; never past one; no value, no place'() {
        const { Glide } = require('../apps/luma/mt_smooth'), g = new Glide(); assert.strictEqual(g.step(null, 0), null); assert.strictEqual(g.step(50, 10), 50, 'the first one: there at once');
        let t = 1000, car = 50, next = 1000, was = 50; const d = [], gaps = [66, 99, 132, 99, 66, 132]; for (let i = 0; i < 120; i++, t += 33) { if (t >= next) { const k = gaps[i % 6]; next = t + k; car = 50 + (t - 1000) * 0.02 + 2; } const x = g.step(car, t); assert.ok(x >= was && x <= car); if (i > 10) d.push(x - was); was = x; }
        assert.ok(d.filter((x) => x < 0.05).length <= d.length * 0.06, 'it hardly ever stands still: ' + d.map((x) => x.toFixed(2)).join(' '));
        for (let i = 0; i < 10; i++, t += 33) was = g.step(car, t); assert.strictEqual(was, car, 'it gets there'); assert.strictEqual(g.step(NaN, t), null); assert.strictEqual(g.step(7, t + 33), 7); assert.strictEqual(g.step(9, t - 5000), 7); assert.strictEqual(new Glide().step(3, 5), 3);
    },
    'simulator: a pull to the red zone, deterministic, loops'() {
        const s = new DriveSim();
        assert.deepStrictEqual(s.at(27.5), s.at(27.5));
        let max = 0;
        for (let t = 0; t < 60; t += 0.05) max = Math.max(max, s.at(t).rpm);
        assert.ok(max > 6200 && max < 6500, max);
        assert.strictEqual(s.at(50).rpm, 0);               // the engine off: electric
        assert.strictEqual(Math.round(s.at(66).rpm), Math.round(s.at(12).rpm));   // looped
        const raw = s.raw(27);
        assert.strictEqual(D.rpm(raw['de.bmw.infotainment.vehicle.CDS.statusEngineSpeed2']), Math.round(s.at(27).rpm / 0.25) * 0.25);
        assert.ok(D.speed(raw['de.bmw.infotainment.vehicle.Vehicle2.statusCarSpeed2']) > 80);
    },
};
