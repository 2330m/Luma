'use strict';
/**
 * Scenario run and screenshots: starts the emulator (cluster only), plays each scenario, checks what Luma
 * decided, and saves the panel at its native 1920 x 720 to screenshots/ with a report (screenshots/REPORT.md).
 * Exits 1 if a scenario's decision is not the expected one: it doubles as the end-to-end test.
 *
 *   node emulator/shots.js                  every scenario
 *   node emulator/shots.js ring check        only scenarios whose names contain one of the words
 *   node emulator/shots.js --node /path/to/node-v8.16.2/bin/node     the app on the car's Node 8
 *
 * Needs Playwright with Chromium (WebGL through SwiftShader).
 */
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
let chromium;
try { chromium = require('playwright').chromium; } catch (e) { console.error('needs playwright (npm i -g playwright)'); process.exit(2); }

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'screenshots');
const args = process.argv.slice(2);
const nodeArg = args.indexOf('--node') >= 0 ? args[args.indexOf('--node') + 1] : null;
const words = args.filter((a, i) => a[0] !== '-' && args[i - 1] !== '--node');
const PORT = 8190 + Math.floor(Math.random() * 500);

const app = (d) => ({ action: 'app', value: d });
const wait = (ms) => ({ wait: ms });
const set = (key, value) => app({ do: 'set', key, value });
const reset = [{ action: 'fault', value: 'stock', on: false }, { action: 'fault', value: 'lock', on: false }, { action: 'fault', value: 'quarantine', on: false },
    { action: 'lose', value: 'speed', on: false }, { action: 'lose', value: 'rpm', on: false }, { action: 'lose', value: 'mode', on: false }, { action: 'lose', value: 'kombi', on: false },
    { action: 'kill', on: false }, { action: 'night', value: false }, { action: 'cold', value: false }, { action: 'tyreLow', value: false }, { action: 'open', value: [] }, { action: 'noSign', value: false },
    { action: 'map', value: false }, { action: 'mapFault', value: '' }, { action: 'hybrid', value: { soc: 72, range: 19, power: 0 } }, app({ do: 'stopDemo' }), app({ do: 'untest' }), app({ do: 'resume' }), app({ do: 'lapReset' }),
    set('enabled', true), set('bcMode', 'mtrack'), set('ringGreen', true), set('modeComfort', 'meridian'), set('modeSport', 'meridian'), set('merMapSize', 'large'), { action: 'boost', value: null }, { action: 'song', value: null }, { action: 'g', value: null }, app({ do: 'turn', value: null }), app({ do: 'limit', value: null }), set('powertrain', 'auto'),
    set('vistaCenter', 'map'), set('vistaLeft', 'range'), set('vistaRight', 'temps'), set('vistaPill', 'range'), set('vistaColor', 'bronze'), set('vistaMap', 'native'), set('vistaTurn', 'pages'), set('vistaInset', 0), set('vistaSport', true), set('vistaLimit', true), set('vistaCover', true),
    set('redline', 6000),
    set('bmrL', 'tires'), set('bmrL1', 'battery'), set('bmrL2', 'power'), set('bmrR', 'scales'), set('bmrR1', 'coolant'), set('bmrR2', 'boost'), set('bmrCornerL', 'fuel'), set('bmrCornerR', 'oil'), set('bmrArc', 'revs'), set('bmrBig', 'gear'), set('bmrFill', 'white'), set('bmrNeedle', 'red'), set('bmrFoot', true), set('bmrNumbers', false), set('bmrLimit', true), set('bmrExtras', 'mode'), set('bmrFlipG', false),
    set('brkCenter', 'vehicle'), set('brkShape', 'forged'), set('brkColor', 'blue'), set('brkBar1', 'coolant'), set('brkBar2', 'boost'), set('brkCornerL', 'fuel'), set('brkCornerR', 'oil'), set('brkLowL', 'range'), set('brkLowR', 'trip'), set('brkDial', 'g'), set('brkTrackL', 'bars'), set('brkTrackR', 'tires'), set('brkGlow', true),
    set('apexCenter', 'map'), set('apexColor', 'amber'), set('apexSport', false), set('apexMode', true)].concat(['oil', 'batt', 'evrange', 'epower', 'trip', 'odo', 'tires'].map((v, i) => set('apexR' + (i + 1), v)), [
    set('glassCenter', 'map'), set('glassLT', 'fuel'), set('glassLB', 'boost'), set('glassRT', 'batt'), set('glassRB', 'epower'), set('glassSub', 'oil'), set('glassColorL', 'sapphire'), set('glassColorR', 'crimson'), set('ringDial', 'white'), set('ringNeedle', 'blue'), set('ringBezel', 'silver'), set('ringLT', 'coolant'), set('ringLB', 'fuel'), set('ringRT', 'oil'), set('ringRB', 'batt'), set('ringWell', 'lap'), set('merAccent', 'copper'), set('merMileage', true), set('glassCover', true), set('glassBadge', true),
    // through COMFORT (Horizon), so that the Ring starts closed; then SPORT+, which has the Ring
    { action: 'mode', value: 4 }, wait(1500), { action: 'mode', value: 2 }, { action: 'scenario', value: 'drive' }, { action: 'at', value: 20 }]);

/** The Ring (SPORT+) with set values. */
const ring = (car, hv, more) => [{ action: 'hybrid', value: Object.assign({ soc: 72, range: 19, power: 0 }, hv) },
    { action: 'manual', value: Object.assign({ rpm: 0, speed: 0, gear: 0, stage: 'D', oil: 95, coolant: 92, fuelL: 33, range: 480 }, car) }, { action: 'scenario', value: 'manual' }, wait(1600)].concat(more || []);
const R = (page) => ({ showing: true, design: 'mtrack', page: page || 'off' });
/** The Glass Wing, chosen for SPORT. */
const glass = (car, hv, more) => [set('modeSport', 'glass'), { action: 'mode', value: 1 }].concat(ring(car, hv, [wait(1600)].concat(more || [])));
const G = (page) => ({ showing: true, design: 'glass', page });
/** Apex, chosen for SPORT. */
const apex = (car, hv, more) => [set('modeSport', 'apex'), { action: 'mode', value: 1 }].concat(ring(car, hv, [wait(1600)].concat(more || [])));
const A = (page) => ({ showing: true, design: 'apex', page });
/** Vista, chosen for COMFORT (its own color) or SPORT (blue). */
const vista = (car, hv, more, sport) => [set(sport ? 'modeSport' : 'modeComfort', 'vista'), { action: 'mode', value: sport ? 1 : 17 }].concat(ring(car, hv, [app({ do: 'limit', value: { value: 65, us: true } }), wait(2600)].concat(more || [])));
const V = (page) => ({ showing: true, design: 'vista', page });
/** Brackets, chosen for COMFORT (its own color) or SPORT (amber). */
const brackets = (car, hv, more, sport) => [set(sport ? 'modeSport' : 'modeComfort', 'brackets'), { action: 'mode', value: sport ? 1 : 17 }, { action: 'boost', value: 0.58 }].concat(ring(car, hv, [app({ do: 'limit', value: { value: 65, us: true } }), wait(2600)].concat(more || [])));
/** Boomerang, chosen for SPORT. */
const boom = (car, hv, more) => [set('modeSport', 'boomerang'), { action: 'mode', value: 1 }, set('clock24', false), { action: 'boost', value: 1.06 }].concat(ring(car, hv, [app({ do: 'limit', value: { value: 65, us: true } }), wait(2600)].concat(more || [])));
const W = (page) => ({ showing: true, design: 'boomerang', page });
const K = (page) => ({ showing: true, design: 'brackets', page });
const LANES = app({ do: 'turn', value: { icon: 'turnR', dist: '400 ft', road: 'Harbor Ave', left: '12 min · 8.2 mi', at: '2:52', lanes: [{ way: 'straight', on: false }, { way: 'straight', on: false }, { way: 'turnR', on: true }] } });
const TURN = app({ do: 'turn', value: { icon: 'turnR', dist: '0.4 mi', road: 'Harbor Ave', left: '14 min · 6.2 mi', at: '11:16' } });
const SONG = { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run' } };
/** The same with its cover: one of bench/covers. */
const COVERED = (n) => ({ action: 'song', value: { title: 'Take Me Somewhere', artist: 'Night Arcade', cover: n } });
const cruise = { rpm: 2100, speed: 68, gear: 5 };

/* name, steps, expect ({ showing, reason, design, page }), file, note */
const SCENARIOS = [
    ['ring-ev', ring({ oil: 71, coolant: 74 }), R(), '01-ring-ev-idle.png', 'Ring, in D at a standstill with the engine off (a valid 0 rpm): the EV badge, battery and electric range'],
    ['ring-regen', ring({ speed: 58 }, { soc: 64, range: 17, power: -38 }), R(), '02-ring-regen.png', 'Driving on the battery, regenerating (the power bar left of its center)'],
    ['ring-cruise', ring(cruise), R(), '03-ring-cruise.png', 'Cruising in 5th'],
    ['ring-green', ring({ rpm: 5800, speed: 109, gear: 3 }, { power: 80 }), R(), '04-ring-shift-green.png', '5,800 rpm: the green shift glow (5,600 to 5,999)'],
    ['ring-red', ring({ rpm: 6200, speed: 116, gear: 3 }, { power: 80 }), R(), '05-ring-red-zone.png', '6,200 rpm: the dial stays white, only the red wedge pulses'],
    ['ring-cut', ring({ rpm: 6500, speed: 122, gear: 3 }, { power: 100 }), R(), '06-ring-fuel-cut.png', 'The 6,500 rpm fuel cut: the whole ring red, pulsing twice a second'],
    ['ring-oil', ring({ rpm: 3200, speed: 100, gear: 5, oil: 134 }), R(), '07-ring-oil-hot.png', 'Oil at 134 degC (273 degF), over the 130 degC limit: amber arc, icon and badge'],
    ['ring-coolant', ring({ rpm: 3200, speed: 100, gear: 5, coolant: 114 }, {}, [set('ringLT', 'boost'), wait(1000)]), R(), '19-ring-coolant-hot.png', 'Hot coolant while no gauge shows it: the badge says so; boost in psi'],
    ['ring-trip', ring(cruise, {}, [{ action: 'bc' }, wait(1500)]), R('trip'), '08-ring-trip.png', 'BC button with no phone map: Tires / This Trip beside the ring'],
    ['ring-tire-low', ring(cruise, {}, [{ action: 'tyreLow', value: true }, { action: 'bc' }, wait(11000)]), R('trip'), '09-ring-tire-low.png', 'Front right tire under the car\'s own target pressure: amber within the 10 s tire read'],
    ['ring-map', ring(cruise, {}, [{ action: 'map', value: true }, wait(500), { action: 'bc' }, wait(2200)]), R('map'), '10-ring-map.png', 'BC button while a phone sends a map: the live map in its slot (a stand-in here)'],
    ['ring-map-gone', ring(cruise, {}, [{ action: 'map', value: true }, wait(500), { action: 'bc' }, wait(2200), { action: 'map', value: false }, wait(900)]), R('trip'), null, 'The phone\'s map ends while shown: back to Tires / This Trip'],
    ['ring-night', ring(cruise, {}, [{ action: 'night', value: true }, wait(900)]), R(), '11-ring-night.png', 'Night: dimmed to 55 %'],
    ['ring-black', ring(cruise, { power: 30 }, [set('ringDial', 'black'), set('ringNeedle', 'red'), set('ringBezel', 'black'), set('ringWell', 'range'), wait(1500)]), R(), '17-ring-black.png', 'A black dial and bezel, a red needle, the fuel range under the gear'],
    ['ring-gauges', ring(cruise, {}, [{ action: 'boost', value: 1.1 }, set('ringLT', 'boost'), set('ringLB', 'oil'), set('ringRT', 'fuel'), set('ringRB', 'coolant'), set('ringBezel', 'gold'), set('ringNeedle', 'green'), set('ringWell', 'trip'), wait(1500)]), R(), '18-ring-gauges.png', 'Other gauges on the wings, a gold bezel, a green needle, this trip under the gear'],
    ['ring-no-hybrid', ring(cruise, {}, [{ action: 'hybrid', value: null }, wait(1500)]), R(), null, 'A car that sends no battery values: an empty battery arc, no range'],
    ['glass-idle', glass({ oil: 98, coolant: 92 }), G('tpms'), '20-glass-idle.png', 'Glass Wing, stopped in D, no phone map: the tires in the center'],
    ['glass-map', glass(cruise, { power: 22 }, [{ action: 'boost', value: 0.42 }, { action: 'map', value: true }, wait(2500)]), G('map'), '21-glass-map.png', 'The phone\'s live map under the wings (a stand-in here)'],
    ['glass-green', glass({ rpm: 5800, speed: 109, gear: 3 }, { power: 80 }, [{ action: 'boost', value: 1.1 }, { action: 'map', value: true }, wait(2500)]), G('map'), '22-glass-shift-green.png', '5,800 rpm: the right wing glows green'],
    ['glass-cut', glass({ rpm: 6500, speed: 122, gear: 3, oil: 141 }, { power: 100 }, [{ action: 'boost', value: 1.3 }, { action: 'map', value: true }, wait(2500)]), G('map'), '23-glass-fuel-cut.png', 'The 6,500 rpm fuel cut: red, pulsing twice a second; oil over 140 degC in red'],
    ['glass-trip', glass(cruise, { power: -38 }, [{ action: 'bc' }, wait(1200)]), G('trip'), '24-glass-trip.png', 'BC button: the trip; regenerating'],
    ['glass-song', glass(cruise, {}, [SONG, { action: 'bc' }, wait(1200), { action: 'bc' }, wait(2500)]), G('media'), '25-glass-song.png', 'BC button twice: the song'],
    ['glass-cover', glass(cruise, {}, [{ action: 'bc' }, wait(1200), { action: 'bc' }, wait(800), COVERED(3), wait(3500)]), G('media'), '27-glass-cover.png', 'A song with its cover: the center takes the cover\'s colors, the wings keep their own'],
    ['glass-hybrid', [set('modeComfort', 'glass'), { action: 'mode', value: 17 }].concat(ring({ speed: 58 }, { soc: 64, range: 17, power: -38 }, [wait(1600)])), G('tpms'), '28-glass-hybrid.png', 'The car in HYBRID (it follows the setting of COMFORT): the badge says so; on the battery, regenerating'],
    ['glass-cards', glass(cruise, {}, [SONG, set('glassLT', 'tpms'), set('glassLB', 'media'), set('glassRT', 'oil'), set('glassRB', 'trip'), set('glassSub', 'coolant'), { action: 'tyreLow', value: true }, wait(11000)]), G('tpms'), '26-glass-cards.png', 'Other cards: tires (one low), song, oil, trip; coolant under the speed'],
    ['glass-tires', glass(cruise, {}, [set('glassLT', 'tpms'), set('glassLB', 'tpms'), set('glassRT', 'tpms'), set('glassRB', 'tpms'), { action: 'tyreLow', value: true }, wait(11000)]), G('tpms'), '29-glass-tires.png', 'The tires on all four cards: the same grid on both wings'],
    ['glass-colors', glass({ rpm: 6300, speed: 116, gear: 3 }, { power: 60 }, [{ action: 'boost', value: 1.1 }, set('glassColorL', 'emerald'), set('glassColorR', 'violet'), wait(1500)]), G('tpms'), '30-glass-emerald-violet.png', 'Wing colors: emerald and violet; the red zone of the revs stays red'],
    ['glass-ice', glass(cruise, { power: 22 }, [{ action: 'boost', value: 0.42 }, { action: 'map', value: true }, set('glassColorL', 'ice'), set('glassColorR', 'graphite'), wait(2500)]), G('map'), '31-glass-ice-graphite.png', 'Wing colors: ice and graphite'],
    ['glass-amber', glass(cruise, {}, [set('glassColorL', 'amber'), set('glassColorR', 'amber'), set('glassLB', 'none'), set('glassBadge', false), wait(1500)]), G('tpms'), '32-glass-amber.png', 'Both wings amber, one card left empty, no badge'],
    ['glass-hidden-oil', glass({ rpm: 3200, speed: 100, gear: 5, oil: 134 }, {}, [set('glassSub', 'none'), wait(1500)]), G('tpms'), '33-glass-oil-hot.png', 'Hot oil that the driver has taken off: it comes back under the speed'],
    ['glass-map-gone', glass(cruise, {}, [{ action: 'map', value: true }, wait(2500), { action: 'map', value: false }, wait(900)]), G('tpms'), null, 'The phone\'s map ends: the tires'],
    ['glass-no-hybrid', glass(cruise, {}, [{ action: 'hybrid', value: null }, wait(1500)]), G('tpms'), null, 'A car that sends no battery values: dashes'],
    ['glass-check-control', glass(cruise, {}, [{ action: 'cc' }, wait(1200)]), { showing: false, reason: 'cc' }, null, 'A new Check Control message gives the cluster back to BMW at once'],
    ['glass-to-ring', glass(cruise, {}, [{ action: 'mode', value: 2 }, wait(3000)]), R(), null, 'SPORT to SPORT+: the Glass Wing goes, the Ring comes'],
    ['apex-map', apex(cruise, { power: 22 }, [{ action: 'boost', value: 0.42 }, { action: 'map', value: true }, TURN, wait(2500)]), A('map'), '40-apex-map.png', 'Apex: the phone\'s live map (a stand-in here), the next turn over it'],
    ['apex-ramp', apex({ rpm: 1000, speed: 24, gear: 2 }, { power: -18 }), A('tpms'), '41-apex-tires.png', 'No phone map: the tires; the blade square to the climb'],
    ['apex-speed', apex({ rpm: 5200, speed: 112, gear: 5 }, { power: 80 }, [set('apexCenter', 'speed'), { action: 'boost', value: 1.1 }, wait(1500)]), A('speed'), '42-apex-speed.png', 'The speed in the center, the average use in its old place'],
    ['apex-cut', apex({ rpm: 6500, speed: 122, gear: 3, oil: 141 }, { power: 100 }, [set('apexCenter', 'gear'), { action: 'boost', value: 1.3 }, wait(1500)]), A('gear'), '43-apex-fuel-cut.png', 'The 6,500 rpm fuel cut with the gear in the center; oil over 140 degC in red'],
    ['apex-power', apex({ speed: 58, gear: 4 }, { soc: 64, range: 17, power: 42 }, [set('apexCenter', 'power'), wait(1500)]), A('power'), '44-apex-power.png', 'The power flow: on the battery'],
    ['apex-regen', [set('modeComfort', 'apex'), { action: 'mode', value: 17 }].concat(ring({ speed: 42, gear: 4 }, { soc: 64, range: 17, power: -41 }, [set('apexCenter', 'power'), set('apexColor', 'ice'), wait(3000)])), A('power'), '45-apex-regen.png', 'The car in HYBRID, regenerating; in ice'],
    ['apex-song', apex(cruise, {}, [set('apexCenter', 'media'), COVERED(3), wait(4500)]), A('media'), '46-apex-song.png', 'The song, in its cover\'s colors'],
    ['apex-sport', apex({ rpm: 4700, speed: 74, gear: 3 }, { power: 60 }, [{ action: 'g', value: [0.42, 0.28] }, set('apexSport', true), wait(2500)]), A('tpms'), '47-apex-sport.png', 'Sport rows by themselves in SPORT: G-Force first'],
    ['apex-sport-off', [set('modeComfort', 'apex'), set('apexSport', true), { action: 'mode', value: 4 }].concat(ring(cruise, {}, [wait(1600)])), A('tpms'), null, 'The same setting in COMFORT: the driver\'s own rows'],
    ['apex-rows', apex(cruise, { power: 30 }, [{ action: 'g', value: [-0.3, -0.86] }, TURN, set('apexR1', 'turn'), set('apexR2', 'gforce'), set('apexR3', 'coolant'), set('apexR4', 'boost'), set('apexR5', 'mpg'), set('apexR6', 'outside'), set('apexColor', 'violet'), { action: 'tyreLow', value: true }, wait(11500)]), A('tpms'), '48-apex-rows.png', 'Other rows, one tire low, braking hard; in violet'],
    ['apex-hidden-oil', apex({ rpm: 3200, speed: 100, gear: 5, oil: 134 }, {}, [set('apexR1', 'mpg'), wait(1500)]), A('tpms'), null, 'Hot oil that no row shows: it takes the first one'],
    ['apex-pages', apex(cruise, {}, [{ action: 'bc' }, wait(500), { action: 'bc' }, wait(500), { action: 'bc' }, wait(1200)]), A('tpms'), null, 'BC button, three quick presses: gear, speed, tires (no phone map: it is left out)'],
    ['apex-no-hybrid', apex(cruise, {}, [{ action: 'hybrid', value: null }, set('apexCenter', 'power'), wait(1500)]), A('power'), '49-apex-no-hybrid.png', 'A car that sends no battery values: dashes'],
    ['apex-night', apex(cruise, {}, [{ action: 'night', value: true }, wait(900)]), A('tpms'), null, 'Night: dimmed'],
    ['apex-check-control', apex(cruise, {}, [{ action: 'cc' }, wait(1200)]), { showing: false, reason: 'cc' }, null, 'A new Check Control message gives the cluster back to BMW at once'],
    ['apex-to-ring', apex(cruise, {}, [{ action: 'mode', value: 2 }, wait(3000)]), R(), null, 'SPORT to SPORT+: Apex goes, the Ring comes'],
    ['brackets-car', brackets({ rpm: 1400, speed: 68, gear: 5, coolant: 95, oil: 101 }, { power: 18 }, [COVERED(3), { action: 'g', value: [0.06, 0.12] }, wait(3500)]), K('vehicle'), '70-brackets-car.png', 'Brackets: the car and what no gauge shows'],
    ['brackets-map', brackets({ rpm: 1400, speed: 68, gear: 5 }, { power: 18 }, [set('brkCenter', 'map'), { action: 'map', value: true }, COVERED(3), wait(4500)]), K('map'), '71-brackets-map.png', 'The phone\'s live map between the brackets, the song beside them'],
    ['brackets-song', brackets(cruise, { power: 18 }, [set('brkCenter', 'media'), COVERED(3), wait(4500)]), K('media'), '72-brackets-song.png', 'The song in its cover\'s light'],
    ['brackets-tires', brackets(cruise, { power: 18 }, [set('brkCenter', 'tpms'), { action: 'tyreLow', value: true }, { action: 'g', value: [-0.22, 0.31] }, wait(11500)]), K('tpms'), '73-brackets-tires.png', 'Tires, with one low'],
    ['brackets-sport', brackets({ rpm: 6200, speed: 112, gear: 3, oil: 118 }, { power: 100 }, [{ action: 'boost', value: 1.2 }, { action: 'g', value: [-0.22, 0.31] }, wait(1500)], true), K('vehicle'), '74-brackets-sport.png', 'SPORT, over 6,000 revs'],
    ['brackets-power', brackets({ rpm: 0, speed: 41, gear: 4 }, { power: -45 }, [set('brkCenter', 'tpms'), set('brkDial', 'power'), set('brkBar1', 'power'), set('brkCornerL', 'battery'), set('brkColor', 'violet'), set('brkLowL', 'trip'), set('brkLowR', 'temps'), set('brkGlow', false), wait(1500)]), K('tpms'), '75-brackets-power.png', 'Electric gauges, braking puts power back'],
    ['brackets-petrol', brackets({ rpm: 3200, speed: 72, gear: 6, fuelL: 6, range: 66 }, {}, [set('powertrain', 'petrol'), set('brkColor', 'red'), { action: 'g', value: [-0.22, 0.31] }, wait(1500)]), K('vehicle'), '76-brackets-petrol.png', 'The petrol variant, low on fuel'],
    ['brackets-round', brackets({ rpm: 3400, speed: 74, gear: 6 }, { power: 40 }, [set('brkShape', 'arc'), COVERED(3), { action: 'g', value: [0.06, 0.12] }, wait(2500)]), K('vehicle'), '77-brackets-round.png', 'The round shape, with teeth'],
    ['brackets-boomerang', brackets({ rpm: 3400, speed: 74, gear: 6 }, { power: 40 }, [set('brkShape', 'boom'), COVERED(3), { action: 'g', value: [0.06, 0.12] }, wait(2500)]), K('vehicle'), '78-brackets-boomerang.png', 'The boomerang shape'],
    ['brackets-plain', brackets({ rpm: 3400, speed: 74, gear: 6 }, { power: 40 }, [set('brkShape', 'plain'), COVERED(3), { action: 'g', value: [0.4, 0.0] }, wait(2500)]), K('vehicle'), '79-brackets-plain.png', 'The curve without marks'],
    ['brackets-door', brackets({ rpm: 0, speed: 0, gear: 0, stage: 'P' }, { power: 0 }, [{ action: 'open', value: ['FL', 'RR', 'trunk'] }, COVERED(3), wait(2500)]), K('vehicle'), '69-brackets-door.png', 'Two doors and the trunk stand open'],
    ['brackets-chevrons', brackets({ rpm: 3400, speed: 74, gear: 6 }, { power: 40 }, [set('brkShape', 'curve'), COVERED(3), wait(2500)]), K('vehicle'), '68-brackets-chevrons.png', 'The curve with chevrons'],
    ['brackets-track', brackets({ rpm: 5200, speed: 112, gear: 4, oil: 112 }, { power: 80 }, [set('brkCenter', 'track'), { action: 'boost', value: 1.1 }, { action: 'g', value: [-0.35, 0.42] }, wait(2500)], true), K('track'), '66-brackets-track.png', 'The track page: gear, speed and revs in the middle'],
    ['brackets-wings', brackets({ rpm: 2600, speed: 88, gear: 6, oil: 108 }, { power: -30 }, [set('brkCenter', 'track'), set('brkTrackL', 'hybrid'), set('brkTrackR', 'values'), COVERED(3), wait(2500)]), K('track'), '64-brackets-wings.png', 'The track page with other wings'],
    ['brackets-track-g', brackets({ rpm: 3200, speed: 116, gear: 6, oil: 104 }, { power: 40 }, [set('brkCenter', 'track'), set('brkTrackL', 'eco'), set('brkTrackR', 'g'), { action: 'g', value: [0.35, 0.22] }, COVERED(3), wait(2500)]), K('track'), '82-brackets-track-g.png', 'The track page with the G meter, trip and average'],
    ['brackets-shift', brackets({ rpm: 6300, speed: 168, gear: 5, oil: 116 }, { power: 100 }, [set('brkCenter', 'track'), { action: 'boost', value: 1.3 }, wait(2500)], true), K('track'), '65-brackets-shift.png', 'The track page at 6,300 revs'],
    ['brackets-wing-left', brackets({ rpm: 5200, speed: 112, gear: 4, oil: 112 }, { power: 80 }, [set('brkCenter', 'track'), set('brkTrackL', 'map'), { action: 'map', value: true }, app({ do: 'turn', value: { icon: 'turnL', dist: '0.2 mi', road: 'Birch St', left: '14 min · 6.2 mi', at: '11:16' } }), { action: 'boost', value: 1.1 }, wait(4500)], true), K('track'), '80-brackets-map-left.png', 'The track page with the phone\'s map in the left wing'],
    ['brackets-wing-right', brackets({ rpm: 3200, speed: 116, gear: 6, oil: 104 }, { power: 40 }, [set('brkCenter', 'track'), set('brkTrackR', 'map'), { action: 'map', value: true }, TURN, COVERED(3), wait(4500)]), K('track'), '81-brackets-map-right.png', 'The same in the right wing'],
    // the phone's map stands still, or its layer is gone, while its connection stays: never BMW's map in the window, in any design; and back when it moves
    ['boom', boom({ rpm: 5200, speed: 116, gear: 4, coolant: 95, oil: 101, fuelL: 24 }, { power: 60 }, [{ action: 'tyreLow', value: true }, wait(11000)]), W('scales'), '83-boomerang.png', 'Boomerang: two scales, the tires, a gauge in each corner'],
    ['boom-g', boom({ rpm: 1900, speed: 105, gear: 7, oil: 104 }, { power: 24 }, [set('bmrL', 'trip'), set('bmrR', 'g'), { action: 'g', value: [0.35, 0.22] }, wait(2500)]), W('g'), '84-boomerang-g.png', 'This trip, and the G meter'],
    ['boom-song', boom({ rpm: 1900, speed: 105, gear: 7, oil: 104 }, { power: 24 }, [set('bmrL', 'media'), set('bmrR', 'values'), COVERED(3), wait(4500)]), W('values'), '85-boomerang-song.png', 'The song, and four values that nothing else shows'],
    ['boom-setup', boom({ rpm: 1900, speed: 105, gear: 7, oil: 104 }, { power: 24 }, [set('bmrL', 'scales'), set('bmrR', 'setup'), wait(2500)]), W('setup'), '97-boomerang-setup.png', 'The drive as a list, and two scales'],
    ['boom-map', boom({ rpm: 1900, speed: 105, gear: 7, oil: 104 }, { power: 24 }, [set('bmrR', 'map'), { action: 'map', value: true }, TURN, wait(4500)]), W('map'), '86-boomerang-map.png', 'The phone\'s live map in the right wing, with the next turn'],
    ['boom-map-left', boom({ rpm: 1900, speed: 105, gear: 7, oil: 104 }, { power: 24 }, [set('bmrL', 'map'), { action: 'map', value: true }, TURN, wait(4500)]), W('scales'), '87-boomerang-map-left.png', 'The same at the left'],
    ['boom-own', boom({ rpm: 6300, speed: 112, gear: 3, oil: 118 }, { power: -45 }, [set('bmrArc', 'speed'), set('bmrBig', 'speed'), set('bmrFill', 'blue'), set('bmrNeedle', 'white'), set('bmrL', 'scales'), set('bmrNumbers', true), set('bmrCornerL', 'battery'), set('bmrExtras', 'both'), set('bmrFoot', false), wait(2500)]), W('scales'), '88-boomerang-own.png', 'Made one\'s own: the speed on the left bracket, blue, with figures'],
    ['boom-button', boom({ rpm: 1900, speed: 105, gear: 7, oil: 104 }, {}, [{ action: 'bc' }, wait(700), { action: 'bc' }, wait(700), { action: 'bc' }, wait(1500)]), W('trip'), null, 'BC button, three quick presses from the scales: tires, G meter, trip'],
    ['boom-map-stuck', boom({ rpm: 1900, speed: 105, gear: 7, oil: 104 }, {}, [set('bmrR', 'map'), { action: 'map', value: true }, wait(3000), { action: 'mapFault', value: 'stuck' }, wait(12500)]), W('scales'), '89-boomerang-map-stuck.png', 'The map stands still while the car moves: the scales in its place'],
    ['redline-ring', ring({ rpm: 4800, speed: 96, gear: 3 }, {}, [set('redline', 5250), wait(1500)]), R('off'), '90-redline-ring.png', 'The redline at 5,250: the yellow line before it, and the red, in every design'],
    ['redline-glass', glass({ rpm: 4800, speed: 96, gear: 3 }, {}, [set('redline', 5250), wait(2500)]), { showing: true, design: 'glass' }, '91-redline-glass.png', 'The same'],
    ['redline-apex', apex({ rpm: 4800, speed: 96, gear: 3 }, {}, [set('redline', 5250), wait(2500)]), { showing: true, design: 'apex' }, '92-redline-apex.png', 'The same'],
    ['redline-vista', vista({ rpm: 4800, speed: 96, gear: 3 }, {}, [set('redline', 5250), wait(2500)]), { showing: true, design: 'vista' }, '93-redline-vista.png', 'The same'],
    ['redline-brackets', brackets({ rpm: 4800, speed: 96, gear: 3 }, {}, [set('redline', 5250), set('brkShape', 'curve'), wait(2500)]), { showing: true, design: 'brackets' }, '94-redline-brackets.png', 'The same'],
    ['redline-boom', boom({ rpm: 4800, speed: 96, gear: 3 }, {}, [set('redline', 5250), wait(2500)]), W('scales'), '95-redline-boomerang.png', 'The same'],
    ['redline-horizon', [{ action: 'at', value: null }, set('modeSport', 'meridian'), { action: 'mode', value: 1 }, set('redline', 5250), wait(9000)], { showing: true, design: 'meridian' }, '96-redline-horizon.png', 'The same'],
    ['ring-map-stuck', ring(cruise, {}, [{ action: 'map', value: true }, wait(500), { action: 'bc' }, wait(2500), { action: 'mapFault', value: 'stuck' }, wait(12500)]), R('trip'), null, 'Ring: the map stands still while the car moves: This Trip'],
    ['glass-map-stuck', glass(cruise, {}, [{ action: 'map', value: true }, wait(3000), { action: 'mapFault', value: 'stuck' }, wait(12500)]), G('tpms'), null, 'Glass Wing: the same: the tires'],
    ['apex-map-stuck', apex(cruise, {}, [{ action: 'map', value: true }, wait(3000), { action: 'mapFault', value: 'stuck' }, wait(12500)]), A('tpms'), null, 'Apex: the same'],
    ['vista-map-stuck', vista(cruise, {}, [{ action: 'map', value: true }, wait(3000), { action: 'mapFault', value: 'stuck' }, wait(12500)]), V('tpms'), null, 'Vista: the same'],
    ['brackets-map-stuck', brackets(cruise, {}, [set('brkCenter', 'map'), { action: 'map', value: true }, wait(3000), { action: 'mapFault', value: 'stuck' }, wait(12500)]), K('tpms'), null, 'Brackets: the same'],
    ['brackets-map-gone', brackets(cruise, {}, [set('brkCenter', 'map'), { action: 'map', value: true }, wait(3000), { action: 'mapFault', value: 'gone' }, wait(6500)]), K('tpms'), null, 'Its layer is taken off: the tires at once, not BMW\'s map'],
    ['brackets-map-back', brackets(cruise, {}, [set('brkCenter', 'map'), { action: 'map', value: true }, wait(3000), { action: 'mapFault', value: 'stuck' }, wait(12500), { action: 'mapFault', value: '' }, wait(5000)]), K('map'), null, 'It moves again: the map is back'],
    ['brackets-carbon', brackets({ rpm: 3400, speed: 74, gear: 6 }, { power: 40 }, [set('brkShape', 'carbon'), COVERED(3), wait(2500)]), K('vehicle'), '67-brackets-carbon.png', 'Carbon'],
    ['brackets-check-control', brackets(cruise, {}, [{ action: 'cc' }, wait(1200)]), { showing: false, reason: 'cc' }, null, 'A new Check Control message gives the cluster back to BMW at once'],
    ['vista-map', vista({ rpm: 1400, speed: 68, gear: 5 }, { power: 62 }, [{ action: 'map', value: true }, COVERED(3), wait(4500)]), V('map'), '50-vista-map.png', 'Vista: the phone\'s live map (a stand-in here) between the wings, electric power and revs on one arch'],
    ['vista-song', vista(cruise, { power: -30 }, [set('vistaCenter', 'media'), COVERED(3), wait(4500)]), V('media'), '51-vista-song.png', 'The song, in its cover\'s light; braking puts power back'],
    ['vista-turn', vista(cruise, { power: 20 }, [set('vistaCenter', 'media'), set('vistaColor', 'emerald'), COVERED(2), LANES, wait(4500)]), V('media'), '52-vista-turn.png', 'The next turn with its lanes over the song (Apple Maps; on the map page the phone draws its own), emerald'],
    ['vista-tires', vista(cruise, { power: 62 }, [set('vistaCenter', 'tpms'), { action: 'tyreLow', value: true }, wait(11500)]), V('tpms'), '53-vista-tires.png', 'Tires, with one low'],
    ['vista-trip', vista({ rpm: 6300, speed: 88, gear: 3, oil: 118 }, { power: 100 }, [set('vistaCenter', 'trip'), set('vistaRight', 'boost'), { action: 'boost', value: 1.2 }, wait(1500)], true), V('trip'), '54-vista-trip-sport.png', 'This trip over the dusk; blue in SPORT, 6,300 rpm'],
    ['vista-clean', vista({ speed: 34, gear: 3 }, { power: 38 }, [set('vistaCenter', 'clean'), set('vistaLeft', 'tires'), set('vistaRight', 'trip'), set('vistaColor', 'violet'), wait(1500)]), V('clean'), '55-vista-clean.png', 'The clean view, violet'],
    ['vista-petrol', vista({ rpm: 3200, speed: 72, gear: 6, fuelL: 6, range: 66 }, {}, [set('powertrain', 'petrol'), set('vistaCenter', 'tpms'), COVERED(3), wait(4500)]), V('tpms'), '56-vista-petrol.png', 'The petrol variant: the revs have the whole arch, one wide fuel bar (low here)'],
    ['vista-fit', vista(cruise, { power: 10 }, [set('vistaMap', 'fit'), { action: 'map', value: true }, wait(2500)]), V('map'), '59-vista-map-large.png', 'The map larger, the whole picture'],
    ['vista-fill', vista(cruise, { power: 10 }, [set('vistaMap', 'fill'), set('vistaColor', 'ice'), set('vistaPill', 'mode'), { action: 'map', value: true }, wait(2500)]), V('map'), '57-vista-map-full.png', 'The map over the full width, ice, the driving mode in the pill'],
    ['vista-inside', vista(cruise, { power: 10 }, [set('vistaMap', 'inside'), set('vistaTurn', 'always'), set('vistaInset', 40), LANES, { action: 'map', value: true }, wait(2500)]), V('map'), '58-vista-map-small.png', 'The small map between the wings, with the next turn over it'],
    ['vista-hidden-oil', vista({ rpm: 3200, speed: 100, gear: 5, oil: 134 }, {}, [set('vistaRight', 'trip'), wait(1500)]), V('tpms'), null, 'Hot oil that no wing shows: the temperatures come back'],
    ['vista-no-values', vista(cruise, {}, [{ action: 'hybrid', value: null }, { action: 'tyres', value: null }, wait(1500)]), V('tpms'), null, 'A hybrid whose battery values stop: dashes, not another layout'],
    ['vista-pages', vista(cruise, {}, [{ action: 'bc' }, wait(500), { action: 'bc' }, wait(500), { action: 'bc' }, wait(1200)]), V('trip'), null, 'BC button, three quick presses: song, tires, trip'],
    ['vista-night', vista(cruise, {}, [{ action: 'night', value: true }, wait(900)]), V('tpms'), null, 'Night: dimmed'],
    ['vista-check-control', vista(cruise, {}, [{ action: 'cc' }, wait(1200)]), { showing: false, reason: 'cc' }, null, 'A new Check Control message gives the cluster back to BMW at once'],
    ['horizon-hybrid', [{ action: 'at', value: null }, set('powertrain', 'hybrid'), { action: 'mode', value: 4 }, wait(9000)], { showing: true, design: 'meridian' }, '63-horizon-hybrid.png', 'Horizon for a plug-in hybrid: battery and electric range where the mileage was'],
    ['petrol-ring', ring(cruise, {}, [set('powertrain', 'petrol'), wait(1200)]), R(), '60-petrol-ring.png', 'The Ring for a petrol car: boost instead of the battery, no electric range'],
    ['petrol-glass', glass(cruise, {}, [set('powertrain', 'petrol'), wait(1200)]), G('tpms'), '61-petrol-glass.png', 'The Glass Wing for a petrol car: trip and coolant instead of the battery and E-Power'],
    ['petrol-apex', apex(cruise, {}, [set('powertrain', 'petrol'), wait(1200)]), A('tpms'), '62-petrol-apex.png', 'Apex for a petrol car: average use, outside and the next turn instead of the electric rows'],
    ['horizon-sport', [{ action: 'at', value: null }, { action: 'mode', value: 1 }, wait(5000)], { showing: true, design: 'meridian' }, null, 'SPORT (default): Horizon, here with no phone, so no map and no song (screenshots/horizon-states.png has them)'],
    ['horizon-accent', [{ action: 'at', value: null }, COVERED(2), { action: 'mode', value: 1 }, set('merAccent', 'sapphire'), set('merMileage', false), wait(9000)], { showing: true, design: 'meridian' }, '12-horizon-sapphire.png', 'Horizon in sapphire, without the mileage'],
    ['horizon-map', [{ action: 'at', value: null }, { action: 'mode', value: 1 }, { action: 'map', value: true }, wait(11000)], { showing: true, design: 'meridian' }, '98-horizon-map.png', 'Horizon with the phone map in its middle'],
    ['horizon-map-full', [{ action: 'at', value: null }, set('merMapSize', 'full'), { action: 'mode', value: 1 }, { action: 'map', value: true }, wait(11000)], { showing: true, design: 'meridian' }, '99-horizon-map-full.png', 'The same in full width'],
    ['horizon-comfort', [{ action: 'at', value: null }, { action: 'mode', value: 4 }, wait(5000)], { showing: true, design: 'meridian' }, null, 'COMFORT (default): Horizon'],
    ['horizon-to-ring', [{ action: 'at', value: null }, { action: 'mode', value: 1 }, wait(4000), { action: 'mode', value: 2 }, wait(3000)], R(), null, 'SPORT to SPORT+: Horizon goes, the Ring comes'],
    ['ring-in-sport', [set('modeSport', 'mtrack'), { action: 'mode', value: 1 }, wait(3000)], R(), null, 'SPORT set to Ring under Driving modes'],
    ['comfort-factory', [set('modeComfort', 'factory'), { action: 'mode', value: 4 }, wait(4200)], { showing: false, reason: 'mode' }, '13-bmw-cluster.png', 'COMFORT set to the BMW cluster: Luma off the panel'],
    ['ecopro-factory', [{ action: 'mode', value: 7 }, wait(1500)], { showing: false, reason: 'mode' }, null, 'ECO PRO: BMW\'s cluster'],
    ['bc-peek', [set('bcMode', 'peek'), wait(1500), { action: 'bc' }, wait(4200)], { showing: false, reason: 'bcpeek' }, null, 'BC button set to "peek": a press releases the panel so BMW\'s own BC card shows'],
    ['speed-lost', [{ action: 'lose', value: 'speed', on: true }, wait(2500)], { showing: false, reason: 'nospeed' }, null, 'Vehicle speed lost: released within the 1 s timeout, BMW\'s speedometer shows'],
    ['rpm-lost', [{ action: 'lose', value: 'rpm', on: true }, wait(2500)], { showing: false, reason: 'norpm' }, null, 'Engine speed lost: released'],
    ['mode-lost', [{ action: 'lose', value: 'mode', on: true }, wait(1500)], { showing: true }, null, 'Drive-mode signal lost: the last value is kept'],
    ['bmw-holds-panel', [{ action: 'fault', value: 'stock', on: true }, wait(2500)], { showing: false, reason: 'held' }, null, 'BMW takes slot 0x203 (pop-up, speech dialog): Luma backs off 10 s'],
    ['warning-lock', [{ action: 'fault', value: 'lock', on: true }, wait(2000)], { showing: false, reason: 'held' }, null, 'A KOMBI warning lock takes the panel off: Luma waits'],
    ['text-glyphs', [{ action: 'fault', value: 'glyphs', on: true }, wait(1800)], { showing: true }, null, 'The renderer refuses every text layer\'s glyphs once (each in error until its string changes): missing labels, never a reason to give up the theme'],
    ['renderer-restart', [{ action: 'fault', value: 'restart' }, wait(6500)], { showing: true }, null, 'cluster-render restarts: the client reconnects, rebuilds every layer and shows again'],
    ['quarantine', [{ action: 'fault', value: 'quarantine', on: true }, wait(3000)], { showing: false, reason: 'quarantine' }, null, 'Loss-guard quarantine: nothing shown until the next ignition cycle'],
    ['kill-file', [{ action: 'kill', on: true }, wait(2500)], { showing: false, reason: 'kill' }, null, 'DISABLE file in the data folder: connection closed, every layer dropped'],
    ['switched-off', [app({ do: 'set', key: 'enabled', value: false }), wait(1500)], { showing: false, reason: 'off' }, null, 'Luma switched off: BMW cluster at once'],
    ['restore', [app({ do: 'restore' }), wait(1200)], { showing: false, reason: 'restore' }, null, '"BMW display now" on the centre screen'],
    ['demo', [{ action: 'scenario', value: 'parked' }, wait(1500), app({ do: 'demo' }), { action: 'mode', value: 4 }, wait(9000)], { showing: true }, '14-ring-demo.png', 'Parked demo (simulated drive, marked DEMO), shown even in COMFORT'],
    ['test-pattern', [{ action: 'scenario', value: 'parked' }, wait(1500), app({ do: 'test' }), wait(2500)], { showing: true }, '15-test-pattern.png', 'Parked test pattern: grid, hood line (X3 measurement), BMW strip, gear window, seat-belt light'],
    ['watchdog-fade', [{ action: 'scenario', value: 'parked' }, wait(2500), app({ do: 'watchdog' }), wait(3700)], { showing: true }, null, 'Diagnostics > Watchdog test, parked: re-arming paused, so a KOMBI that plays renderer animations fades the theme out (the app still decides to show)'],
    ['check-control', [{ action: 'cc' }, wait(1200)], { showing: false, reason: 'cc' }, '16-check-control.png', 'A new Check Control message: Luma hides at once, the KOMBI\'s pop-up (drawn under the panel) shows'],
];

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

let srv = null, browser = null;
async function main() {
    fs.mkdirSync(OUT, { recursive: true });
    const sargs = [path.join(__dirname, 'server.js'), '--no-centre', '--port', String(PORT), '--quiet'];
    if (nodeArg) sargs.push('--node', nodeArg);
    srv = spawn(process.execPath, sargs, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let srvLog = '';
    srv.stdout.on('data', (d) => { srvLog += d; });
    srv.stderr.on('data', (d) => { srvLog += d; });
    browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const page = await browser.newPage({ viewport: { width: 1920, height: 720 }, deviceScaleFactor: 1 });
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));
    for (let i = 0; i < 40; i++) { try { await page.goto('http://localhost:' + PORT + '/?only=1&car=0'); break; } catch (e) { await sleep(500); } }
    await page.waitForFunction(() => window.__emu && window.__emu.app && window.__emu.app.showing, null, { timeout: 30000 });
    const post = (m) => page.evaluate((x) => window.__emu.post(x), m);
    const report = [], fails = [];
    const list = SCENARIOS.filter((s) => !words.length || words.some((w) => s[0].indexOf(w) >= 0));
    for (const sc of list) {
        for (const r of reset) { if (r.wait) await sleep(r.wait); else await post(r); }
        // every scenario starts from the theme shown (the one before may have left a back-off or a reconnect)
        await sleep(600);
        const back = await page.waitForFunction(() => window.__emu.app && window.__emu.app.showing && window.__emu.app.design === 'mtrack', null, { timeout: 20000 }).then(() => true, () => false);
        if (!back) fails.push(sc[0] + ': Luma did not show again after the reset');
        await sleep(400);
        for (const st of sc[1]) { if (st.wait) await sleep(st.wait); else await post(st); }
        const app = await page.evaluate(() => window.__emu.app);
        const scene = await page.evaluate(() => window.__emu.scene && window.__emu.scene.panel);
        const exp = sc[2];
        let ok = !!app && app.showing === exp.showing && (!exp.reason || app.reason === exp.reason) && (!exp.design || app.design === exp.design) && (!exp.page || (app.design === 'glass' ? app.glass : app.design === 'vista' ? app.vista : app.design === 'brackets' ? app.brackets : app.design === 'boomerang' ? app.boomerang : app.design === 'apex' ? app.apex : app.ring).page === exp.page);
        if (!ok) fails.push(sc[0] + ': expected ' + JSON.stringify(exp) + ', app says ' + JSON.stringify(app && { showing: app.showing, reason: app.reason, text: app.text, design: app.design, ring: app.ring, glass: app.glass, apex: app.apex, boomerang: app.boomerang, renderer: app.renderer }));
        if (sc[3]) await page.screenshot({ path: path.join(OUT, sc[3]) });
        report.push({ name: sc[0], ok, file: sc[3], note: sc[4], app: app ? app.text : '-', reason: app ? app.reason : '-', panel: scene ? scene.state : '-' });
        console.log((ok ? 'ok   ' : 'FAIL ') + sc[0] + ' - ' + (app ? app.text : 'no status') + ' (panel ' + (scene ? scene.state : '-') + ')');
    }
    // the car view of the hero shot
    if (!words.length || words.indexOf('carview') >= 0) {
        for (const r of reset) { if (r.wait) await sleep(r.wait); else await post(r); }
        await post({ action: 'at', value: 20 });
        await sleep(3000);
        await page.goto('http://localhost:' + PORT + '/?only=1&car=1');
        await sleep(2500);
        await page.screenshot({ path: path.join(OUT, '00-car-view.png') });
        report.unshift({ name: 'car-view', ok: true, file: '00-car-view.png', note: 'What the driver sees: the binnacle hood hides the top corners (X3 G01 measurement)', app: '', reason: '', panel: '' });
    }
    const md = ['# Emulator scenarios', '', 'Generated by `node emulator/shots.js` (cluster only, the app built with the kit and run in its stub head unit, ' +
        (nodeArg ? 'on ' + path.basename(path.dirname(path.dirname(nodeArg))) : 'on Node ' + process.version) + '). Panel at its native 1920 x 720.', '',
        '| Scenario | Result | What Luma said | Notes |', '|---|---|---|---|']
        .concat(report.map((r) => '| ' + (r.file ? '[' + r.name + '](' + r.file + ')' : r.name) + ' | ' + (r.ok ? 'pass' : '**FAIL**') + ' | ' + r.app + (r.reason ? ' (`' + r.reason + '`)' : '') + ' | ' + r.note + ' |'));
    if (!words.length) fs.writeFileSync(path.join(OUT, 'REPORT.md'), md.join('\n') + '\n');
    if (pageErrors.length) { console.log('page errors:\n' + pageErrors.join('\n')); fails.push('page errors'); }
    if (fails.length) { console.log('\nFAILED:\n' + fails.join('\n') + '\n\n' + srvLog.split('\n').slice(-30).join('\n')); process.exitCode = 1; return; }
    console.log('\nall ' + report.length + ' scenarios passed');
}
main().then(() => 0, (e) => { console.error(e); return 1; }).then(async (code) => {
    // never leave the emulator running, whatever happened
    if (browser) { try { await browser.close(); } catch (e) { /* closing */ } }
    if (srv) srv.kill();
    process.exitCode = code || process.exitCode;
});
