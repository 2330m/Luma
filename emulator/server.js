'use strict';
/**
 * Luma emulator: the instrument cluster on your Mac (or any computer with Node 18+ and Python 3).
 *
 *   node emulator/server.js                    cluster at http://localhost:8090, centre screen at http://localhost:8077
 *   node emulator/server.js --no-centre        cluster only: the app runs in the kit's stub head unit (emulator/run_app.js)
 *   node emulator/server.js --node /path/to/node-v8.16.2/bin/node --no-centre     the app on the car's Node 8
 *
 * Four parts, nothing talks to a car:
 *   - a stand-in cluster-render (fake_cluster_render.js) on a Unix socket: the app's real messages, limits and states
 *   - simulated vehicle signals (the app's own drive model, mt_sim.js, or manual values) sent as the car's raw
 *     SOME/IP fields through the emulator-only feed (apps/luma/mt_emufeed.js)
 *   - the centre screen: the MGU App Kit's own emulator (kit/tools/emu.js) running the built app
 *   - the page (emulator/page): draws the panel with the app's real GLSL shaders and text layers in WebGL over a
 *     stand-in of BMW's own cluster, with the hood line, telltales and controls for every scenario
 *
 * The emulator proves the app's logic, its message stream and its shaders; only the car proves the KOMBI
 * (see docs/VERIFICATION.md).
 */
const fs = require('fs');
const os = require('os');
const net = require('net');
const http = require('http');
const path = require('path');
const { spawn, fork } = require('child_process');
const { FakeClusterRender } = require('./fake_cluster_render');

const ROOT = path.resolve(__dirname, '..');
const APP_ID = 'luma';
const APP = path.join(ROOT, 'apps', APP_ID);
const { DriveSim } = require(path.join(APP, 'mt_sim'));

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const flag = (k) => args.indexOf(k) >= 0;
const PORT = Number(opt('--port', process.env.EMU_PORT || 8090));
const CENTRE_PORT = Number(opt('--centre-port', 8077));
const NO_CENTRE = flag('--no-centre');
const NODE = opt('--node', process.execPath);
const DATA = path.join(ROOT, 'emulator', '.data', APP_ID);
const CR_SOCK = path.join(os.tmpdir(), 'mt-cr-' + process.pid + '.sock');
// the two files Maps on cluster says things in, for Horizon: whether a map shows, and how large its picture is
const MAPS = path.join(os.tmpdir(), 'mt-maps-' + process.pid);
let mapSaid = '';
setInterval(() => {
    let wide = false; cr.clients.forEach((c) => { if (c.host && /\/wide$/.test(c.host.layout)) wide = true; });
    const now = [Car.map, wide].join(); if (now === mapSaid) return; mapSaid = now;
    fs.mkdirSync(MAPS, { recursive: true });
    fs.writeFileSync(path.join(MAPS, 'probe.txt'), 'layouts: session 1 1920x720; active ' + (wide ? APP_ID + '/wide: 1632x656+144+0 made at 1632x656; ' : 'woc/map: 1088x480+416+120 made at 1088x480; '));
    fs.writeFileSync(path.join(MAPS, 'status.json'), JSON.stringify({ state: Car.map ? 'showing' : 'idle' }));
}, 400).unref();
const MAP_SOCK = path.join(os.tmpdir(), 'mt-map-' + process.pid + '.sock');
const FEED_SOCK = path.join(os.tmpdir(), 'mt-feed-' + process.pid + '.sock');

const logs = [];
function log(s, level) {
    const line = new Date().toISOString().slice(11, 23) + ' ' + (level === 'error' ? '! ' : '') + s;
    logs.push(line);
    if (logs.length > 400) logs.shift();
    if (!flag('--quiet') || level === 'error') console.log(line);
}

/* ---------------- the stand-in cluster-render ---------------- */
const cr = new FakeClusterRender(CR_SOCK, { log: (s) => log('cluster-render: ' + s) }).listen();
cr.playAnims = true;

/* ---------------- simulated vehicle ---------------- */
const IF = {
    CDS: 'de.bmw.infotainment.vehicle.CDS', V2: 'de.bmw.infotainment.vehicle.Vehicle2', VI: 'de.bmw.infrastructure.VehicleInformation',
    FES: 'de.bmw.infotainment.drivingexcitement.FES', KIF: 'de.bmw.infotainment.KombiIF', ENV: 'de.bmw.infrastructure.EnvironmentalInformation',
    LIGHT: 'de.bmw.body.Light', CCM: 'de.bmw.infotainment.checkcontrol.CheckControlMaster', KI2: 'de.bmw.infotainment.KombiInterface_2',
    VEH: 'de.bmw.infotainment.vehicle.Vehicle', MD: 'de.bmw.infotainment.misc.MDrive', TPMS: 'de.bmw.infotainment.vehicle.TPMS',
    HMI: 'de.bmw.infotainment.hmi.hmimediastate.HmiMediaState',
    CDS2: 'de.bmw.infotainment.vehicle.CDS2', BODY: 'de.bmw.body.DoorsWindowsRoofMirrors',
    EFF2: 'de.bmw.infotainment.drivingexcitement.Efficiencytainment2',
};
const Car = {
    scenario: 'drive',       // drive (the model loops) | parked | manual
    t0: Date.now(), at: null, // at: a fixed time into the drive (screenshots), else live
    sim: new DriveSim({ oilStart: 92, coolantStart: 88 }),
    manual: { rpm: 800, speed: 0, gear: 0, stage: 'P', oil: 95, coolant: 90, fuelL: 38, range: 640 },
    mode: 1,                 // FES wire value: 1 Sport, 2 Sport+, 3 Sport Individual, 4 Comfort, 7 Eco Pro, 10 Adaptive
    dayNight: 'TAG',
    ccList: [],
    bcSel: 1001,
    lost: {},                // signal name -> true: not sent (and the provider reported unavailable)
    engineType: 'OTTO_B48',
    cold: false,
    hybrid: { soc: 72, range: 19, power: 0 },   // { soc, range (as displayed), power (-100..100) }: a US 530e (mph and miles); null: not a hybrid
    boost: null,             // bar; null: the model's
    open: [],                // what stands open: FL FR RL RR trunk hood
    turn: 0,                 // degrees a second to the right: the heading goes along
    tank: null,              // { fuelL, rangeKm } in place of the scenario's; 255 and 4095: the car says none
    heading: null,           // degrees, north 0, east 90; null: this car sends none
    g: null,                 // [lateral, longitudinal] in g; null: this car sends none
    song: null,              // { title, artist }
    map: false,              // a phone sends a map (Maps on cluster)
};
function simNow() { return Car.at !== null ? Car.at : (Date.now() - Car.t0) / 1000; }

const feedClients = new Set();
let appStatus = null;
function feed(iface, field, value) {
    const line = JSON.stringify({ iface, field, value }) + '\n';
    feedClients.forEach((s) => { try { s.write(line); } catch (e) { /* gone */ } });
}
const feedServer = net.createServer((s) => {
    feedClients.add(s);
    log('emulator feed: app connected');
    s.setEncoding('utf8');
    let buf = '';
    s.on('data', (d) => {
        buf += d;
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
            const l = buf.slice(0, i); buf = buf.slice(i + 1);
            try { const m = JSON.parse(l); if (m.status) appStatus = m.status; if (m.log) log('app: ' + m.log, m.level); } catch (e) { /* ignore */ }
        }
    });
    s.on('error', () => {});
    s.on('close', () => feedClients.delete(s));
    lastFast = {};          // a new app hears speed and rpm at once
    sendSlow();
});
try { fs.unlinkSync(FEED_SOCK); } catch (e) { /* none */ }
feedServer.listen(FEED_SOCK);

function raw() {
    let d;
    if (Car.scenario === 'manual') {
        const m = Car.manual;
        d = { rpm: m.rpm, speed: m.speed, gear: m.gear, stage: m.stage, oil: m.oil, coolant: m.coolant, fuelL: m.fuelL, rangeKm: m.range };
    } else if (Car.scenario === 'parked') {
        d = Object.assign({}, Car.sim.at(3), { speed: 0, stage: 'P', gear: 0 });
        d.rpm = 790 + 12 * Math.sin(Date.now() / 300);
    } else d = Car.sim.at(simNow());
    if (Car.cold) { d.oil = Math.min(d.oil, 32); d.coolant = Math.min(d.coolant, 45); }
    return d;
}
// speed and rpm as the car sends them: only when they change (the app's getter answers in between)
let lastFast = {};
function sendFast() {
    const d = raw();
    const r = Math.round(d.rpm / 0.25), v = Math.round(d.speed / 0.015625);
    if (!Car.lost.rpm && r !== lastFast.rpm) { lastFast.rpm = r; feed(IF.CDS, 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: r }); }
    if (!Car.lost.speed && v !== lastFast.speed) { lastFast.speed = v; feed(IF.V2, 'statusCarSpeed2', { speedVehicleCentreOfGravity: v }); }
    if (Car.heading !== null && !Car.lost.yaw) { Car.heading = (Car.heading + Car.turn * 0.05 + 360) % 360; feed(IF.CDS2, 'statusYawVelocityVehicle', { yawVelocityVehicle: Math.round((163.84 - Car.turn) / 0.005) + Math.round(Math.random() * 6 - 3) }); }
    // the acceleration never quite rests: a real sensor's last digits move
    if (Car.g) {
        const G = (x) => ({ x: Math.round((x * 9.80665 + 65) / 0.002) + Math.round(Math.random() * 6 - 3) });
        feed(IF.CDS2, 'statusLateralAccelerationMassCenter', { lateralAccelerationCentreOfGravity: G(Car.g[0]).x }); feed(IF.CDS2, 'statusLongitudinalAccelerationMassCenter', { longitudinalAccelerationCentreOfGravity: G(Car.g[1]).x });
    }
}
/** A value the app reads through its getter only (no notification): the car is not known to notify TPMS. */
function setOnly(iface, field, value) {
    const line = JSON.stringify({ iface, field, value, notify: false }) + '\n';
    feedClients.forEach((s) => { try { s.write(line); } catch (e) { /* gone */ } });
}
function sendSlow() {
    const d = raw(), t = Car.sim.at(simNow());
    if (!Car.lost.temps) feed(IF.CDS, 'statusEngineTemperature', { temperatureEngineDrive: Math.round(d.coolant + 48), temperatureEngineOilDrive: Math.round(d.oil + 48) });
    if (!Car.lost.gear) feed(IF.VI, 'statusGearboxDrive', { statusActualGearDrive: d.gear > 0 ? 'G' + d.gear : 'N_OR_P', statusActualStageDrive: d.stage });
    if (!Car.lost.gear && Car.scenario === 'manual' && Car.manual.program !== undefined) feed(IF.MD, 'dataDisplayGearbox', { displayProgramGearbox: Car.manual.program });
    // DataPowerTrain2: the engaged gear, as the G21's gearbox reports it: N at a standstill in D. By name, as the
    // binding may give it (N, R, P, _1.._9: D1..D9); the decoder's numbers are covered by test/logic.test.js
    if (!Car.lost.gear) feed(IF.VI, 'DataPowerTrain2', { statusGearSelectionDrive: d.stage === 'R' ? 'R' : d.stage === 'P' ? 'P' : d.stage === 'D' && d.gear > 0 ? '_' + Math.min(9, d.gear) : 'N' });
    if (!Car.lost.mode) feed(IF.FES, 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: Car.mode });
    feed(IF.V2, 'statusVehiclePartType', { typeEngine: Car.engineType });
    if (!Car.lost.kombi) {
        feed(IF.KIF, 'statusRangeTankStatus', { fluidLevelFuelTank: Car.tank ? Car.tank.fuelL : Math.round(d.fuelL), range: Car.tank ? Car.tank.rangeKm : Math.round(d.rangeKm), mileageKilometre: 23810 });
        feed(IF.KIF, 'statusBordcomputerAverage', { consumptionAverage1BC1: Math.round(t.consumption * 10), statusUnitOfMeasurementConsumptionBC: 1, speedAverage1BC1: Math.round(t.avgSpeed * 10 / (Car.hybrid ? 1.609344 : 1)), statusUnitOfMeasurementSpeedBC: Car.hybrid ? 'MPH' : 'KMH' });
        feed(IF.KIF, 'statusBordcomputerTravelData', { wayPassed: t.tripKm, rideDurationHours: Math.floor(t.tripMin / 60), rideDurationMinutes: t.tripMin % 60 });
        const now = new Date();
        // statusDisplayClockTimeDate odd: the cluster shows the time
        feed(IF.KIF, 'statusShowTimeDate', { displayHour: now.getHours(), displayMinute: now.getMinutes(), displaySecond: now.getSeconds(), statusDisplayClockTimeDate: 1 });
        feed(IF.KIF, 'statusKombiSelection', { statusActivationInstrumentPackBC: Car.bcSel, statusActivationInstrumentPackContent: 3 });
    }
    feed(IF.FES, 'statusSwitchDriveDynamicSport2', { displayBoostPressure: Math.round(Math.max(0, Math.min(2.5, Car.boost === null ? t.boost || 0 : Car.boost)) * 100) });
    if (Car.heading !== null) feed('de.bmw.infotainment.GPSData', 'GPSPositionExtendedCAN', { statusHeadingGPSCAN: Math.round((360 - Car.heading) / 1.40625) % 256 % 255, statusHeightGPSCAN: 32800, statusQualityPositionGPSCAN: 384, speedGPSCAN: 32768 });
    if (Car.song) {
        feed(IF.HMI, 'mainMenuMetadata', { firstLineText: Car.song.title, secondLineText: Car.song.artist, thirdLineText: '' });
        feed(IF.HMI, 'playerMetadata', { firstLineText: Car.song.title, firstLineType: 3, secondLineText: Car.song.artist, secondLineType: 1, uiType: 'TWO_ROWS', trackId: 7 });
        feed(IF.HMI, 'trackProgress', { elapsedTime: 131000, totalTime: 212000, elapsed: 131000, total: 212000, trackId: 7 });
    }
    if (Car.hybrid) {
        const h = Car.hybrid;
        feed(IF.V2, 'highVoltageStorageInfoToExternal', { energyDischargeHighVoltageStoragePresentDynamic: Math.round(h.soc * 10), energyDischargeHighVoltageStorageMaximalDynamic: 1000 });
        feed(IF.EFF2, 'statusChargeOfBatteryHybrid', { displayChargingConditionHighVoltageStorage: Math.round(h.soc) });
        feed(IF.EFF2, 'statusPowerRelativHybrid', { list: [{ displayActualValuePowerRelativeDrivingElectric: Math.max(0, h.power), displayActualValuePowerRelativeRecuperation: Math.max(0, -h.power) }] });
        feed(IF.KIF, 'displayRangeElectricVehicle', { displayRangeElectricVehicle: h.range });
    } else {
        feed(IF.V2, 'highVoltageStorageInfoToExternal', {}); feed(IF.EFF2, 'statusChargeOfBatteryHybrid', { displayChargingConditionHighVoltageStorage: 255 });
        feed(IF.EFF2, 'statusPowerRelativHybrid', {}); feed(IF.KIF, 'displayRangeElectricVehicle', { displayRangeElectricVehicle: 4095 });
    }
    const op = (k) => (Car.open.indexOf(k) >= 0 ? 1 : 0);
    feed(IF.BODY, 'CentralLockingSystemAndPanelStatus', { statusDoorSwitchDRD: op('FL'), statusDoorSwitchPSD: op('FR'), statusDoorSwitchDRDR: op('RL'), statusDoorSwitchPSDR: op('RR'), statusTailgate: op('trunk'), statusBonnet: op('hood') });
    if (!Car.lost.outside) feed(IF.ENV, 'ExteriorTemperature', { temperatureExterior: Math.round((4.5 + 40) / 0.5) });
    if (!Car.lost.tyres) {
        // TPMS (x0.1 bar, temperature + 40): the tyres warm from the 4.5 degC morning over the first minutes of the drive
        const warm = Math.min(1, (Car.at !== null ? Car.at : (Date.now() - Car.t0) / 1000) / 120);
        const T = (base) => Math.round(base + 40 + warm * 14);
        // read by the app's getter every 10 s, never notified
        setOnly(IF.TPMS, 'statusTyrePressure', { actualValuePressureTyreFLH: 25 + Math.round(warm), actualValuePressureTyreFRH: Car.tyreLow ? 19 : 25 + Math.round(warm),
            actualValuePressureTyreRLH: 27 + Math.round(warm), actualValuePressureTyreRRH: 27 + Math.round(warm) });
        setOnly(IF.TPMS, 'statusTyreTemperature', { actualValueTemperatureTyreFLH: T(6), actualValueTemperatureTyreFRH: T(5), actualValueTemperatureTyreRLH: T(5), actualValueTemperatureTyreRRH: T(5) });
        setOnly(IF.TPMS, 'statusTargetTyrePressure', { targetPressureTyreFLH: 25, targetPressureTyreFRH: 25, targetPressureTyreRLH: 27, targetPressureTyreRRH: 27 });
    }
    feed(IF.VEH, 'statusDayNightChangeOver', { dayNightChangeOver: Car.dayNight });
    feed(IF.CCM, 'basicList', Car.ccList);
    feed(IF.LIGHT, 'IndicatorSteeringColumn', { operationColumnStalks: 0 });
}
setInterval(sendFast, 50);
setInterval(sendSlow, 500);

function bcPress() {
    // as the car: the stalk's BC bit goes down and up (read-only for the app), then the cluster's BC page changes
    feed(IF.LIGHT, 'IndicatorSteeringColumn', { operationColumnStalks: 0x40 });
    setTimeout(() => {
        feed(IF.LIGHT, 'IndicatorSteeringColumn', { operationColumnStalks: 0 });
        Car.bcSel++;
        if (!Car.lost.kombi) feed(IF.KIF, 'statusKombiSelection', { statusActivationInstrumentPackBC: Car.bcSel });
    }, 220);
}
/** The head unit writes a song's cover to a folder a moment after its name. n: one of bench/covers. */
const COVERS = path.join(DATA, 'covers');
let coverNo = 0;
function cover(n) {
    if (!n) { try { fs.readdirSync(COVERS).forEach((f) => fs.unlinkSync(path.join(COVERS, f))); } catch (e) { /* none yet */ } return; }      // 0: a song without one
    fs.mkdirSync(COVERS, { recursive: true });
    setTimeout(() => fs.copyFileSync(path.join(ROOT, 'bench', 'covers', n + '.jpg'), path.join(COVERS, 'cover_MGU_MediaEngineWifi_' + (++coverNo) + '.jpg')), 250);
}
let ccNext = 100;
function ccMessage() {
    Car.ccPopupUntil = Date.now() + 10000;     // the KOMBI shows its pop-up for a while (under the panel)
    // basicList's entries as the car sends them: { ccmId, activeState }, AKTIV until INAKTIV
    const id = ccNext++;
    Car.ccList = Car.ccList.concat([{ ccmId: id, activeState: 'AKTIV' }]);
    feed(IF.KI2, 'newCCMessage', { ccmId: id });
    feed(IF.CCM, 'basicList', Car.ccList);
    setTimeout(() => {
        Car.ccList = Car.ccList.filter((e) => e.ccmId !== id);
        feed(IF.CCM, 'basicList', Car.ccList.concat([{ ccmId: id, activeState: 'INAKTIV' }]));
    }, 20000);
}

/* ---------------- Maps on cluster: only what Luma reads of its socket (whether a phone sends a map) ---------------- */
const mapClients = new Set();
const mapLine = () => JSON.stringify({ ev: 'map', shown: Car.map ? 1 : 0 }) + '\n';
const mapServer = net.createServer((s) => {
    mapClients.add(s);
    s.on('error', () => {}); s.on('close', () => mapClients.delete(s));
    s.write(JSON.stringify({ ev: 'hello', version: 1, path: '', slots: 4, slot_bytes: 0, pixels_at: 64 }) + '\n' + mapLine());
});
try { fs.unlinkSync(MAP_SOCK); } catch (e) { /* none */ }
mapServer.listen(MAP_SOCK);

/* ---------------- the app ---------------- */
let child = null;
function ensureSdk() {
    const sdk = path.join(ROOT, 'oap-sdk');
    if (fs.existsSync(path.join(sdk, 'index.js'))) return;
    fs.mkdirSync(sdk, { recursive: true });
    fs.writeFileSync(path.join(sdk, 'index.js'), '// EMULATOR / LOCAL BUILD PLACEHOLDER - never shipped (the head unit supplies its own oap-sdk)\nmodule.exports = {};\n');
    fs.writeFileSync(path.join(sdk, 'package.json'), '{"name": "oap-sdk", "version": "0.0.0-placeholder", "main": "index.js"}\n');
}
function startApp() {
    ensureSdk();
    fs.mkdirSync(DATA, { recursive: true });
    // a sample of a head unit's interface list, for Diagnostics > Car signals (names made up for the emulator)
    const catalog = path.join(DATA, 'sample-interfaces.json');
    fs.writeFileSync(catalog, JSON.stringify({ interfaces: {
        'de.bmw.infotainment.vehicle.Vehicle2': { fields: { statusCarSpeed2: { getter: 1, notifier: 1 }, statusVehiclePartType: { getter: 1 } } },
        'de.example.driverassistance.SpeedLimitInfo': { fields: { statusSpeedLimit: { getter: 1, notifier: 1 }, statusSpeedLimitUnit: { getter: 1 } } },
        'de.example.driverassistance.CruiseControl': { fields: { statusLimiterActive: { notifier: 1 }, statusSetSpeed: { getter: 1, notifier: 1 }, statusDistance: { getter: 1 } } },
    }, instanceIDs: {} }));
    const env = Object.assign({}, process.env, { MTRACK_CR_SOCKET: CR_SOCK, MTRACK_EMU_FEED: FEED_SOCK, MTRACK_MAP_SOCKET: MAP_SOCK, MTRACK_SOMEIP_CATALOG: catalog, MERIDIAN_COVERS: COVERS, MERIDIAN_MAP_DIR: MAPS });
    if (NO_CENTRE) {
        const b = spawn('python3', [path.join(ROOT, 'kit', 'tools', 'build.py'), APP_ID], { cwd: ROOT });
        b.on('error', (e) => log('could not run python3 to build the app (it needs Python 3): ' + e.message, 'error'));
        let out = '';
        b.stdout.on('data', (d) => { out += d; }); b.stderr.on('data', (d) => { out += d; });
        b.on('exit', (code) => {
            if (code) { log('build failed:\n' + out, 'error'); return; }
            log('built: ' + out.trim().split('\n').pop());
            child = fork(path.join(__dirname, 'run_app.js'), [path.join(ROOT, 'dist', APP_ID), DATA], { cwd: DATA, env, execPath: NODE, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
            child.stdout.on('data', (d) => String(d).split('\n').filter(Boolean).forEach((l) => log(l)));
            child.stderr.on('data', (d) => String(d).split('\n').filter(Boolean).forEach((l) => log(l, 'error')));
            child.on('exit', (c, s) => log('app exited (' + (s || c) + ')', 'error'));
            child.on('error', (e) => log('could not start the app with ' + NODE + ': ' + e.message, 'error'));
        });
    } else {
        child = spawn(process.execPath, [path.join(ROOT, 'kit', 'tools', 'emu.js'), APP_ID, '--port', String(CENTRE_PORT)], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
        child.stdout.on('data', (d) => String(d).split('\n').filter(Boolean).forEach((l) => log('centre: ' + l)));
        child.stderr.on('data', (d) => String(d).split('\n').filter(Boolean).forEach((l) => log('centre: ' + l, 'error')));
        child.on('exit', (c, s) => log('centre-screen emulator exited (' + (s || c) + ')', 'error'));
        child.on('error', (e) => log('could not start the centre-screen emulator: ' + e.message, 'error'));
    }
}

/* ---------------- the page ---------------- */
const PAGE = path.join(__dirname, 'page');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };
function body(req) { return new Promise((resolve) => { let b = ''; req.on('data', (d) => { b += d; }); req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch (e) { resolve({}); } }); }); }

function killFile() { return path.join(NO_CENTRE ? DATA : path.join(ROOT, 'preview', 'emu', APP_ID), 'DISABLE'); }

function control(m) {
    const a = m.action;
    if (a === 'scenario') { Car.scenario = m.value; if (m.value === 'drive') Car.t0 = Date.now(); }
    else if (a === 'at') Car.at = typeof m.value === 'number' ? m.value : null;
    else if (a === 'mode') Car.mode = Number(m.value);
    else if (a === 'manual') Object.assign(Car.manual, m.value || {});
    else if (a === 'bc') bcPress();
    else if (a === 'cc') ccMessage();
    else if (a === 'night') Car.dayNight = m.value ? 'NACHT' : 'TAG';
    else if (a === 'cold') Car.cold = !!m.value;
    else if (a === 'mapDay') Car.mapDay = !!m.value;
    else if (a === 'edrive') Car.edrive = m.value || '';
    else if (a === 'tyreLow') Car.tyreLow = !!m.value;
    else if (a === 'hybrid') { Car.hybrid = m.value || null; sendSlow(); }
    else if (a === 'boost') Car.boost = m.value;
    else if (a === 'open') { Car.open = m.value || []; sendSlow(); }
    else if (a === 'tank') { Car.tank = typeof m.fuelL === 'number' ? { fuelL: m.fuelL, rangeKm: m.rangeKm } : null; sendSlow(); }
    else if (a === 'heading') { Car.heading = typeof m.value === 'number' ? m.value : null; Car.turn = m.turn || 0; if (Car.heading === null) feed('de.bmw.infotainment.GPSData', 'GPSPositionExtendedCAN', { statusHeadingGPSCAN: 255 }); sendSlow(); }
    else if (a === 'g') { Car.g = m.value; lastFast.g = undefined; }
    else if (a === 'song') { Car.song = m.value; sendSlow(); if (m.value && m.value.cover !== undefined) cover(m.value.cover); }
    else if (a === 'map') { Car.map = !!m.value; mapClients.forEach((s) => s.write(mapLine())); }
    else if (a === 'mapFault') cr.mapFault = m.value || '';      // 'stuck': the picture stands still; 'gone': its layer is taken off, while the phone's connection stands
    else if (a === 'noSign') Car.sign = !m.value;       // BMW recognizes no speed limit: no sign under the panel
    else if (a === 'lose') {
        Car.lost[m.value] = !!m.on;
        // the signal back: notified again at once (as a provider that returns), whether or not the value changed
        if (!m.on) delete lastFast[m.value];
        const lf = { rpm: [IF.CDS, 'statusEngineSpeed2'], speed: [IF.V2, 'statusCarSpeed2'], mode: [IF.FES, 'statusFESVehicleDynamicSwitchHMI'], kombi: [IF.KIF] }[m.value];
        if (lf && m.on) feedClients.forEach((s) => s.write(JSON.stringify({ iface: lf[0], field: lf[1], available: false }) + '\n'));
    }
    else if (a === 'fault') cr.fault(m.value, !!m.on);
    else if (a === 'anims') cr.playAnims = !!m.on;
    else if (a === 'kill') {
        const f = killFile();
        if (m.on) fs.writeFileSync(f, 'emulator kill switch\n'); else { try { fs.unlinkSync(f); } catch (e) { /* none */ } }
    } else if (a === 'app') {
        // the app's own actions, as its centre-screen buttons would (demo, restore, test pattern, settings)
        feedClients.forEach((s) => s.write(JSON.stringify({ ui: m.value }) + '\n'));
    }
    log('control: ' + JSON.stringify(m));
}

const streams = new Set();
let lastPush = '';
setInterval(() => {
    if (!streams.size) return;
    const snap = cr.snapshot();
    const msg = JSON.stringify({ t: 'scene', scene: snap, car: { scenario: Car.scenario, mode: Car.mode, at: Car.at, dayNight: Car.dayNight, lost: Car.lost, cold: Car.cold, hybrid: Car.hybrid, map: Car.map,
        tyreLow: !!Car.tyreLow, sign: Car.sign !== false, edrive: Car.edrive || '', mapDay: !!Car.mapDay, kill: fs.existsSync(killFile()), anims: cr.playAnims !== false, ccShown: Date.now() < (Car.ccPopupUntil || 0),
        sim: raw() }, app: appStatus, logs: logs.slice(-40), centre: NO_CENTRE ? null : 'http://localhost:' + CENTRE_PORT });
    if (msg === lastPush) return;
    lastPush = msg;
    streams.forEach((res) => { try { res.write('data: ' + msg + '\n\n'); } catch (e) { /* gone */ } });
}, 40);

const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && u.pathname === '/events') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
        streams.add(res); lastPush = '';
        req.on('close', () => streams.delete(res));
        return;
    }
    if (req.method === 'GET' && u.pathname === '/asset') {
        const px = cr.assetPixels(Number(u.searchParams.get('c')), Number(u.searchParams.get('r')));
        if (!px) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' });
        return res.end(px);
    }
    if (req.method === 'GET' && u.pathname === '/shader') {
        const fs_ = cr.shader(Number(u.searchParams.get('c')), Number(u.searchParams.get('r')));
        res.writeHead(fs_ ? 200 : 404, { 'Content-Type': 'text/plain' });
        return res.end(fs_ || '');
    }
    if (req.method === 'POST' && u.pathname === '/shader-error') {
        const m = await body(req);
        cr.shaderError(Number(m.c), Number(m.r), m.reason);
        res.writeHead(204); return res.end();
    }
    if (req.method === 'POST' && u.pathname === '/refusal') {
        const m = await body(req);
        cr.pageRefusal(Number(m.c), Number(m.r), String(m.op || 'layer'), m.reason);
        res.writeHead(204); return res.end();
    }
    if (req.method === 'POST' && u.pathname === '/control') {
        control(await body(req));
        res.writeHead(204); return res.end();
    }
    const f = u.pathname === '/' ? 'index.html' : u.pathname.slice(1);
    const p = path.join(PAGE, f);
    if (!p.startsWith(PAGE) || !fs.existsSync(p)) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(p).pipe(res);
});
server.listen(PORT, '127.0.0.1', () => {
    log('Luma emulator: cluster http://localhost:' + PORT + (NO_CENTRE ? '' : ', centre screen http://localhost:' + CENTRE_PORT));
    startApp();
});

function quit() { try { ['probe.txt', 'status.json'].forEach((f) => fs.unlinkSync(path.join(MAPS, f))); fs.rmdirSync(MAPS); } catch (e) { /* never made */ } try { cr.close(); } catch (e) { /* closing */ } [FEED_SOCK, MAP_SOCK].forEach((f) => { try { fs.unlinkSync(f); } catch (e) { /* gone */ } }); if (child) child.kill(); process.exit(0); }
process.on('SIGINT', quit);
process.on('SIGTERM', quit);
