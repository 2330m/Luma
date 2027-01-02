'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const APP = path.join(ROOT, 'apps', 'luma');
const app = JSON.parse(fs.readFileSync(path.join(APP, 'app.json'), 'utf8'));
const repo = JSON.parse(fs.readFileSync(path.join(ROOT, 'mgu-repo.json'), 'utf8'));
const MERIDIAN = require('./meridian_signals.json');
const { SUBSCRIPTIONS, LATER } = require(path.join(APP, 'mt_signals'));

/* Flags other installed apps use for these fields (a wrong 'r' makes the head unit refuse the install). */
const PROVEN = {
    statusCarSpeed2: 'rs', statusVehiclePartType: 'rs', statusEngineSpeed2: 'rs', statusEngineTemperature: 'rs', statusGearboxDrive: 's',
    DataPowerTrain2: 's', statusFESVehicleDynamicSwitchHMI: 'rs', statusSwitchDriveDynamicSport2: 'rs', basicList: 'rs', newCCMessage: 'rs', statusRangeTankStatus: 'rs',
    statusBordcomputerAverage: 'rs', statusBordcomputerTravelData: 'rs', statusShowTimeDate: 'rs', statusKombiSelection: 'rs',
    ExteriorTemperature: 's', IndicatorSteeringColumn: 's', statusDayNightChangeOver: 'rs', statusNewCurrentUnitsStatusExt: 'rs', dataDisplayGearbox: 's',
    // plug-in hybrid: as Cockpit+ declares them (built around a G30 530e)
    highVoltageStorageInfoToExternal: 's', statusChargeOfBatteryHybrid: 'rs', statusPowerRelativHybrid: 'rs', displayRangeElectricVehicle: 'rs',
    // TPMS: as cluster_themes (bimmer-lab) and Cockpit+ declare them; read through the getter (polled)
    statusTyrePressure: 'rs', statusTyreTemperature: 'rs', statusTargetTyrePressure: 'rs',
    // acceleration: as the MGU App Kit's own G-Force, M Vitals and Warm-Up declare it
    statusLongitudinalAccelerationMassCenter: 'rs', statusLateralAccelerationMassCenter: 'rs',
    // how fast the car turns: as the MGU App Kit's Live Data declares it
    statusYawVelocityVehicle: 'rs',
    // the heading: as ShakRadar and Live GPS declare it (the first was installed on a G01 with it)
    GPSPositionExtendedCAN: 's',
};

function jsFiles() { return fs.readdirSync(APP).filter((f) => /^(mt_.*|mer_.*|main)\.js$/.test(f) && !/^mt_font_/.test(f)); }

module.exports = {
    'the tank: every liter from 30 to 90'() {
        const S = app.settings.filter((s) => s.key === 'tankLitres')[0]; assert.strictEqual(S.steps.length, 61); S.steps.forEach((v, i) => assert.strictEqual(v, 30 + i)); assert.strictEqual(S.default, 46);
    },
    'the settings\' texts stay within what a head unit takes: 1,024, each text counted once, with the kit\'s own 256'() {
        const own = app.settings.filter((s) => s.type === 'bool').length, texts = new Set(); app.settings.filter((s) => s.type !== 'bool').forEach((s) => { texts.add(s.label); (s.options || s.steps || []).forEach((o) => texts.add(String(Array.isArray(o) ? o[1] : o))); }); assert.ok(256 + own + texts.size + 40 <= 1024, String(256 + own + texts.size));
        assert.ok(/ids\.get\(value\)/.test(fs.readFileSync(path.join(__dirname, '..', 'kit', 'tools', 'localize.py'), 'utf8')), 'a newer kit counts every repeat: see kit/NOTICE.md');
    },
    'identity: id, version, logging id, vendor'() {
        assert.strictEqual(app.id, 'luma');
        assert.strictEqual(app.title, 'Luma');
        assert.strictEqual(app.version, '2.33.0');
        assert.ok(/^[A-Z0-9]{4}$/.test(app.loggingId));
        assert.strictEqual(app.vendor, '2330m');
        assert.strictEqual(app.autostart, true);
    },
    'signals in app.json are exactly what mt_signals and Meridian subscribe, with proven flags'() {
        const fromCode = {};
        SUBSCRIPTIONS.concat(Object.keys(LATER).map((k) => LATER[k])).forEach((s) => { fromCode[s[0]] = s[2].slice().sort(); });
        // Meridian's own manifest, as it was installed in a car: every name and flag of it, and nothing more
        Object.keys(MERIDIAN).forEach((i) => { fromCode[i] = fromCode[i] || []; });
        Object.keys(MERIDIAN).forEach((i) => Object.keys(MERIDIAN[i]).forEach((k) => {
            if (k[0] === '_') { if (k !== '_optional') assert.deepStrictEqual(app.signals[i][k], MERIDIAN[i][k], i + ' ' + k); return; }
            if (!PROVEN[k]) { assert.strictEqual(app.signals[i][k], MERIDIAN[i][k], k); assert.ok(MERIDIAN[i][k].indexOf('w') < 0, k); }
            if (fromCode[i].indexOf(k) < 0) fromCode[i].push(k);
        }));
        Object.keys(fromCode).forEach((i) => fromCode[i].sort());
        const fromApp = {};
        // the one interface Luma sends a request through: its method and its answer, no field (mt_dme.js; test/dme.test.js)
        const TASU = 'com.harman.infotainment.systemfunctions.tasu.tasu.InternalTasu'; assert.deepStrictEqual([app.signals[TASU]._methods, app.signals[TASU]._broadcasts, typeof app.signals[TASU]._optional], [['sendTasuRequest'], ['sendTasuResponse'], 'string']); fromCode[TASU] = [];
        Object.keys(app.signals).forEach((i) => assert.ok(i === TASU || !app.signals[i]._methods || MERIDIAN[i], i));
        Object.keys(app.signals).forEach((i) => { fromApp[i] = Object.keys(app.signals[i]).filter((f) => f[0] !== '_').sort(); });
        assert.deepStrictEqual(fromApp, fromCode);
        Object.keys(app.signals).forEach((i) => Object.keys(app.signals[i]).filter((f) => f[0] !== '_').forEach((f) => {
            const theirs = MERIDIAN[i] && MERIDIAN[i][f];
            assert.ok(PROVEN[f] || theirs, 'no proven flag for ' + f);
            assert.strictEqual(app.signals[i][f], PROVEN[f] || theirs, f);
            assert.ok(app.signals[i][f].indexOf('w') < 0, 'Luma never writes: ' + f);
        }));
    },
    'settings: unique keys, defaults valid for their type'() {
        const seen = {};
        app.settings.forEach((s) => {
            assert.ok(!seen[s.key], 'duplicate ' + s.key); seen[s.key] = true;
            if (s.type === 'choice') assert.ok(s.options.some((o) => o[0] === s.default), s.key);
            else if (s.type === 'number') assert.ok(s.steps.indexOf(s.default) >= 0, s.key);
            else assert.strictEqual(typeof s.default, 'boolean', s.key);
        });
    },
    'every setting the code reads is declared'() {
        const keys = {};
        app.settings.forEach((s) => { keys[s.key] = true; });
        const used = {};
        jsFiles().forEach((f) => {
            const src = fs.readFileSync(path.join(APP, f), 'utf8');
            const re = /(.{0,6})\bget\('([a-zA-Z0-9_]+)'\)/g;
            let m;
            while ((m = re.exec(src))) if (!/(\bt|tele|live)\.$/.test(m[1]) && m[2][0] !== '_') used[m[2]] = f;      // _: kept by the app itself, no row
        });
        Object.keys(used).forEach((k) => assert.ok(keys[k], 'setting ' + k + ' (read in ' + used[k] + ') is not in app.json'));
        // and every declared one is read: none left over from a design that is gone
        const src = jsFiles().map((f) => fs.readFileSync(path.join(APP, f), 'utf8')).join('\n');
        Object.keys(keys).forEach((k) => assert.ok(src.indexOf("'" + k + "'") >= 0, k + ' is read nowhere'));
    },
    'driving-mode defaults are the specified ones'() {
        const d = {};
        app.settings.forEach((s) => { d[s.key] = s.default; });
        assert.strictEqual(d.modeEcoPro, 'factory');
        assert.strictEqual(d.modeComfort, 'meridian');
        assert.strictEqual(d.modeSport, 'meridian');
        assert.strictEqual(d.modeSportInd, 'mtrack');
        assert.strictEqual(d.modeSportPlus, 'mtrack');
        const M = require(path.join(APP, 'mt_modes'));
        M.SLOTS.forEach((m) => assert.strictEqual(M.DEFAULT[m], d[M.KEY[m]], m));
        app.settings.filter((s) => /^mode|^fixed/.test(s.key)).forEach((s) => assert.deepStrictEqual(s.options.map((o) => o[1]), ['Ring', 'Apex', 'Vista', 'iD7 Track', 'iD8 Road View', 'iD8 Sport', 'iD8 Focus', 'iD8 Drive', 'iD7 M-Sport', 'Horizon (map)', 'BMW cluster'], s.key));
        assert.strictEqual(d.enabled, true);
        assert.strictEqual(d.bcMode, 'mtrack');
    },
    'mgu-repo.json lists the app with its build and requirements'() {
        assert.strictEqual(repo.schema, 1);
        const c = repo.components.find((x) => x.id === 'luma');
        assert.ok(c, 'component listed');
        assert.strictEqual(c.kind, 'app');
        assert.strictEqual(c.path, 'apps/luma');
        assert.deepStrictEqual(c.mguHmi, ['ID7']);
        assert.ok(c.requires && c.requires['cluster-render'], 'requires cluster-render');
        assert.strictEqual(c.build.python, 'kit/tools/build.py');
        assert.strictEqual(c.build.output, 'dist/{id}@{version}.tgz');
        c.build.shared.forEach((p) => assert.ok(fs.existsSync(path.join(ROOT, p)), p));
        assert.ok(fs.existsSync(path.join(ROOT, c.path, 'icon.png')));
    },
    'the icon is a 140 x 140 PNG under 128 KiB'() {
        const b = fs.readFileSync(path.join(APP, 'icon.png'));
        assert.strictEqual(b.toString('latin1', 1, 4), 'PNG');
        assert.strictEqual(b.readUInt32BE(16), 140);
        assert.strictEqual(b.readUInt32BE(20), 140);
        assert.ok(b.length < 128 * 1024);
    },
    'app code is Node 8 syntax: every file compiles on this Node (run on 8.16.2: the car), and no ?., ?? or optional catch'() {
        const vm = require('vm');
        jsFiles().forEach((f) => {
            const raw = fs.readFileSync(path.join(APP, f), 'utf8');
            // compiled, not run: also the files the tests never load (main.js, mt_page.js, mt_preview.js, mt_emufeed.js)
            assert.doesNotThrow(() => new vm.Script('(function (exports, require, module, __filename, __dirname) {' + raw + '\n})', { filename: f }), f);
            const src = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
            assert.ok(!/\?\.[a-zA-Z_(\[]/.test(src), f + ': optional chaining');
            assert.ok(!/\?\?/.test(src), f + ': nullish coalescing');
            assert.ok(!/catch\s*\{/.test(src), f + ': optional catch binding');
        });
    },
    'the emulator feed is only loaded behind its environment variable'() {
        const main = fs.readFileSync(path.join(APP, 'main.js'), 'utf8');
        assert.ok(/if \(process\.env\.MTRACK_EMU_FEED\) return/.test(main));
        jsFiles().filter((f) => f !== 'main.js').forEach((f) => assert.ok(fs.readFileSync(path.join(APP, f), 'utf8').indexOf("require('./mt_emufeed')") < 0, f));
    },
};
