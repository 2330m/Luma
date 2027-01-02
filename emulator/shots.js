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
const reset = [set('hudOn', false), set('hudMap', false), set('hudWing', 'auto'), set('hudStyle', 'line'), set('hudWhen', 'always'), set('hudRevs', true), set('hudLights', 'always'), set('hudGear', 'small'), set('hudColor', 'white'), set('hudA', 'none'), set('hudB', 'none'), set('hudWarn', false), set('hudZoom', 100), set('hudSide', 0), set('hudRise', 0), { action: 'fault', value: 'hudlist', on: false },
    { action: 'fault', value: 'stock', on: false }, { action: 'fault', value: 'lock', on: false }, { action: 'fault', value: 'quarantine', on: false },
    { action: 'lose', value: 'speed', on: false }, { action: 'lose', value: 'rpm', on: false }, { action: 'lose', value: 'mode', on: false }, { action: 'lose', value: 'kombi', on: false },
    { action: 'kill', on: false }, { action: 'night', value: false }, { action: 'cold', value: false }, { action: 'tyreLow', value: false }, { action: 'edrive', value: '' }, { action: 'mapDay', value: false }, { action: 'open', value: [] }, { action: 'noSign', value: false },
    { action: 'map', value: false }, { action: 'mapFault', value: '' }, { action: 'hybrid', value: { soc: 72, range: 19, power: 0 } }, app({ do: 'stopDemo' }), app({ do: 'intro', value: null }), app({ do: 'untest' }), app({ do: 'resume' }), app({ do: 'lapReset' }),
    set('enabled', true), set('bcMode', 'mtrack'), set('ringGreen', true), set('modeComfort', 'meridian'), set('modeSport', 'meridian'), set('modeSportPlus', 'mtrack'), set('galleryColor', 'personal'), set('id8driveColor', 'personal'), set('merMapSize', 'large'), { action: 'boost', value: null }, { action: 'song', value: null }, { action: 'g', value: null }, { action: 'heading', value: null }, app({ do: 'turn', value: null }), app({ do: 'limit', value: null }), set('powertrain', 'auto'),
    set('vistaCenter', 'map'), set('vistaLeft', 'range'), set('vistaRight', 'temps'), set('vistaPill', 'range'), set('vistaColor', 'bronze'), set('vistaMap', 'native'), set('vistaTurn', 'pages'), set('vistaInset', 0), set('vistaSport', true), set('vistaLimit', true), set('vistaCover', true),
    set('redline', 6000),
    set('mwingCenter', 'clean'), set('mwingOnEngine', true), set('mwingOnSport', true), set('mwingOnG', true), set('mwingOnTires', true), set('mwingOnSetup', true), set('mwingOnMedia', true), set('mwingSecond', true), set('mwingLimit', true), set('mwingRow', true), set('mwingTurn', 'near'), set('slantTurn', 'near'), set('galleryTurn', 'near'), set('galleryRight', 'auto'), set('galleryTires', 'oem'), set('galleryUnits', 'set'), set('msportTurn', 'near'), set('msportRight', 'auto'), set('msportOnMap', true), set('msportUnits', 'set'), set('msportCenter', 'gear'), set('msportRow', true), set('msportBadge', 'm'), set('msportBoth', true), set('msportPure', false), set('msportStreet', true), set('id8driveTurn', 'near'), set('id8driveRight', 'auto'), set('id8driveTires', 'oem'), set('id8driveUnits', 'set'), set('id8driveCenter', 'media'), set('id8driveRow', true), set('galleryCenter', 'media'), set('galleryRow', true), set('merSpeedUnit', 'us'), set('merDistUnit', 'us'), set('merTempUnit', 'us'),
    set('bmrPure', false), set('bmrGear', 'small'), set('bmrCount', 'three'), set('bmrStrip', 'all'), set('bmrWing', 'grey'), set('bmrL', 'tires'), set('bmrL1', 'battery'), set('bmrL2', 'power'), set('bmrR', 'scales'), set('bmrR1', 'coolant'), set('bmrR2', 'boost'), set('bmrCornerL', 'fuel'), set('bmrCornerR', 'oil'), set('bmrArc', 'revs'), set('bmrBig', 'gear'), set('bmrFill', 'white'), set('bmrNeedle', 'red'), set('bmrFoot', true), set('bmrNumbers', false), set('bmrLimit', true), set('bmrRail', false), set('bmrTop', 'emblem'), set('bmrFlipG', false),
    
    set('apexCenter', 'map'), set('apexColor', 'amber'), set('apexSport', false), set('apexMode', true)].concat(['oil', 'batt', 'evrange', 'epower', 'trip', 'odo', 'tires'].map((v, i) => set('apexR' + (i + 1), v)), [
    set('ringDial', 'white'), set('ringNeedle', 'blue'), set('ringBezel', 'silver'), set('ringLT', 'coolant'), set('ringLB', 'fuel'), set('ringRT', 'oil'), set('ringRB', 'batt'), set('ringWell', 'lap'), set('merAccent', 'copper'), set('merMileage', true), 
    // through COMFORT (Horizon), so that the Ring starts closed; then SPORT+, which has the Ring
    { action: 'mode', value: 4 }, wait(1500), { action: 'mode', value: 2 }, { action: 'scenario', value: 'drive' }, { action: 'at', value: 20 }]);

/** The Ring (SPORT+) with set values. */
const ring = (car, hv, more) => [{ action: 'hybrid', value: Object.assign({ soc: 72, range: 19, power: 0 }, hv) },
    { action: 'manual', value: Object.assign({ rpm: 0, speed: 0, gear: 0, stage: 'D', oil: 95, coolant: 92, fuelL: 33, range: 480 }, car) }, { action: 'scenario', value: 'manual' }, wait(1600)].concat(more || []);
const R = (page) => ({ showing: true, design: 'mtrack', page: page || 'off' });
/** iD8 Sport, chosen for SPORT. */
const slant = (car, hv, more) => [set('modeSport', 'slant'), { action: 'mode', value: 1 }, set('clock24', false), set('slantRow', true), set('slantLimit', true), set('slantLeft', 'bars')].concat(ring(car, hv, [app({ do: 'limit', value: { value: 45, us: true } }), wait(1800)].concat(more || [])));
const SL = { showing: true, design: 'slant', page: 'bars' };
/** iD8 Road View, chosen for SPORT. */
const gallery = (car, hv, more) => [set('modeSport', 'gallery'), { action: 'mode', value: 1 }, set('clock24', false)].concat(ring(car, hv, [wait(1800)].concat(more || [])));
const id8drive = (car, hv, more) => [set('modeSport', 'id8drive'), { action: 'mode', value: 1 }, set('clock24', false)].concat(ring(car, hv, [app({ do: 'limit', value: { value: 45, us: true } }), wait(1800)].concat(more || [])));
const DL = (page) => ({ showing: true, design: 'id8drive', page });
const msport = (car, hv, more) => [set('modeSport', 'msport'), { action: 'mode', value: 1 }, set('clock24', false)].concat(ring(car, hv, [app({ do: 'limit', value: { value: 45, us: true } }), wait(1800)].concat(more || [])));
const ML = (page) => ({ showing: true, design: 'msport', page });
const GL = (page) => ({ showing: true, design: 'gallery', page });
const mwing = (car, hv, more) => [set('modeSport', 'mwing'), { action: 'mode', value: 1 }, set('clock24', false)].concat(ring(car, hv, [app({ do: 'limit', value: { value: 45, us: true } }), wait(1800)].concat(more || [])));
const MW = (page) => ({ showing: true, design: 'mwing', page });
/** Apex, chosen for SPORT. */
const apex = (car, hv, more) => [set('modeSport', 'apex'), { action: 'mode', value: 1 }].concat(ring(car, hv, [wait(1600)].concat(more || [])));
const A = (page) => ({ showing: true, design: 'apex', page });
/** Vista, chosen for COMFORT (its own color) or SPORT (blue). */
const vista = (car, hv, more, sport) => [set(sport ? 'modeSport' : 'modeComfort', 'vista'), { action: 'mode', value: sport ? 1 : 17 }].concat(ring(car, hv, [app({ do: 'limit', value: { value: 65, us: true } }), wait(2600)].concat(more || [])));
const V = (page) => ({ showing: true, design: 'vista', page });
/** iD7 Track, chosen for SPORT. */
const boom = (car, hv, more) => [set('modeSport', 'boomerang'), { action: 'mode', value: 1 }, set('clock24', false), { action: 'boost', value: 1.06 }].concat(ring(car, hv, [app({ do: 'limit', value: { value: 65, us: true } }), wait(2600)].concat(more || [])));
const W = (page) => ({ showing: true, design: 'boomerang', page });
const LANES = app({ do: 'turn', value: { icon: 'turnR', dist: '400 ft', road: 'Harbor Ave', left: '12 min · 8.2 mi', at: '2:52', soon: true, lanes: [{ way: 'straight', on: false }, { way: 'straight', on: false }, { way: 'turnR', on: true }] } });
const TURN = app({ do: 'turn', value: { icon: 'turnR', dist: '0.4 mi', road: 'Harbor Ave', left: '14 min · 6.2 mi', at: '11:16', soon: true } });
const SONG = { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run' } };
/** The same with its cover: one of bench/covers. */
const COVERED = (n) => ({ action: 'song', value: { title: 'Take Me Somewhere', artist: 'Night Arcade', cover: n } });
/** Luma on the head-up display, with whatever the cluster has (sc[5]: its picture is the display's, not the cluster's). */
const hud = (car, more, then) => [set('hudOn', true)].concat(more || [], boom(car, { power: 24, soc: 64, range: 17 }, then));
const H = (d) => Object.assign({ hud: 'Showing' }, d || W('scales'));
const HUDS = [
    ['hud-idle', hud({ rpm: 750, speed: 0, gear: 0, stage: 'P', oil: 87 }), H(), '110-hud-idle.png', 'Head-up display: standing'],
    ['hud-drive', hud({ rpm: 2300, speed: 105, gear: 6, oil: 104 }), H(), '111-hud-drive.png', 'Head-up display: driving'],
    ['hud-climb', hud({ rpm: 5150, speed: 74, gear: 3, oil: 104 }), H(), '112-hud-climb.png', 'Head-up display: the blocks light up'],
    ['hud-red', hud({ rpm: 6200, speed: 74, gear: 3, oil: 104 }), H(), '113-hud-red.png', 'Head-up display: at the redline', ],
    ['hud-mix', hud({ rpm: 1900, speed: 105, gear: 7, oil: 104 }, [set('hudA', 'turn'), set('hudB', 'battery'), set('hudColor', 'amber')], [TURN, wait(1500)]), H(), '114-hud-mix.png', 'Head-up display: next turn and battery, in amber'],
    ['hud-least', hud({ rpm: 1900, speed: 105, gear: 7, oil: 104 }, [set('hudRevs', false), set('hudLights', 'climb'), set('hudGear', 'letter'), set('hudB', 'range')]), H(), '115-hud-least.png', 'Head-up display: the gear and the range alone'],
    ['hud-warn', hud({ rpm: 1900, speed: 105, gear: 7, oil: 134 }, [set('hudWarn', true), set('hudA', 'power'), set('hudB', 'tires')]), H(), '116-hud-warn.png', 'Head-up display: a warning takes the first place'],
    ['hud-place', hud({ rpm: 3400, speed: 105, gear: 7, oil: 104 }, [set('hudZoom', 80), set('hudSide', 60), set('hudRise', -30)]), H(), '117-hud-place.png', 'Head-up display: smaller, moved right and up'],
    ['hud-arc', hud({ rpm: 4650, speed: 105, gear: 5, oil: 104 }, [set('hudStyle', 'arc')]), H(), '120-hud-arc.png', 'Head-up display, the Arc style'],
    ['hud-arc-red', hud({ rpm: 6200, speed: 74, gear: 3, oil: 104 }, [set('hudStyle', 'arc')]), H(), '121-hud-arc-red.png', 'Head-up display, the Arc style: at the redline'],
    ['hud-arc-mix', hud({ rpm: 1900, speed: 105, gear: 7, oil: 104 }, [set('hudStyle', 'arc'), set('hudA', 'turn'), set('hudB', 'battery')], [TURN, wait(1500)]), H(), '122-hud-arc-mix.png', 'Head-up display, the Arc style: next turn and battery'],
    ['hud-blades', hud({ rpm: 4650, speed: 105, gear: 5, oil: 104 }, [set('hudStyle', 'blades')]), H(), '123-hud-blades.png', 'Head-up display, the Blades style'],
    ['hud-blades-red', hud({ rpm: 6200, speed: 74, gear: 3, oil: 104 }, [set('hudStyle', 'blades')]), H(), '124-hud-blades-red.png', 'Head-up display, the Blades style: at the redline'],
    ['hud-angle', [set('hudOn', true), set('hudStyle', 'angle')].concat(boom({ rpm: 3900, speed: 65, gear: 5, oil: 104 }, { power: 36, soc: 64, range: 17 })), H(), '128-hud-angle.png', 'Head-up display, the Angle style: engine and electric motor'],
    ['hud-angle-red', [set('hudOn', true), set('hudStyle', 'angle')].concat(boom({ rpm: 6200, speed: 74, gear: 3, oil: 104 }, { power: 92, soc: 64, range: 17 })), H(), '129-hud-angle-red.png', 'Head-up display, the Angle style: at the redline'],
    ['hud-angle-charge', [set('hudOn', true), set('hudStyle', 'angle')].concat(boom({ rpm: 0, speed: 40, gear: 4, oil: 90 }, { power: -38, soc: 64, range: 17 })), H(), '130-hud-angle-charge.png', 'Head-up display, the Angle style: engine off, the battery at the left, charging'],
    ['hud-angle-side', [set('hudOn', true), set('hudStyle', 'angle'), set('hudA', 'range'), set('hudB', 'oil')].concat(boom({ rpm: 0, speed: 50, gear: 4, oil: 90 }, { power: 42, soc: 64, range: 17 })), H(), '132-hud-angle-side.png', 'Head-up display, the Angle style: engine off, the battery at the left, range and oil under it'],
    ['hud-angle-edrive', [set('hudOn', true), set('hudStyle', 'angle')].concat(boom({ rpm: 0, speed: 50, gear: 4, oil: 90 }, { power: 42, soc: 64, range: 17 })), H(), '131-hud-angle-edrive.png', 'Head-up display, the Angle style: engine off, the battery at the left, driving on eDrive'],
    ['hud-compass', hud({ rpm: 2300, speed: 105, gear: 6, oil: 104 }, [set('hudStyle', 'compass'), { action: 'heading', value: 180 }]), H(), '125-hud-compass.png', 'Head-up display, the Compass style: southward'],
    ['hud-compass-red', hud({ rpm: 6200, speed: 74, gear: 3, oil: 104 }, [set('hudStyle', 'compass'), { action: 'heading', value: 300 }]), H(), '126-hud-compass-red.png', 'Head-up display, the Compass style: at the redline, north-westward'],
    ['hud-compass-turn', hud({ rpm: 2300, speed: 50, gear: 4, oil: 104 }, [set('hudStyle', 'compass'), { action: 'heading', value: 80, turn: 15 }], [wait(4000)]), H(), null, 'Head-up display, the Compass style: in a bend, the car sends how fast it turns'],
    ['hud-compass-none', hud({ rpm: 2300, speed: 105, gear: 6, oil: 104 }, [set('hudStyle', 'compass')]), H(), '127-hud-compass-none.png', 'Head-up display, the Compass style: a car that sends no heading gets a dash'],
    ['hud-bar', hud({ rpm: 2300, speed: 101, gear: 4, oil: 104 }, [set('hudStyle', 'bar')]), H(), '230-hud-bar.png', 'Head-up display, the iD8 Road style: round BMW\'s own sign and speed'],
    ['hud-bar-turn', hud({ rpm: 2300, speed: 101, gear: 4, oil: 104 }, [set('hudStyle', 'bar'), set('hudA', 'turn'), set('hudB', 'battery')], [TURN, wait(1500)]), H(), '231-hud-bar-turn.png', 'Head-up display, the iD8 Road style: next turn and battery in its window'],
    ['hud-bar-map', hud({ rpm: 2300, speed: 101, gear: 4, oil: 104 }, [set('hudStyle', 'bar'), set('hudMap', true)], [{ action: 'map', value: true }, wait(2500)]), H(), '232-hud-bar-map.png', 'Head-up display, the iD8 Road style: the phone\'s map in its window (a stand-in here; not yet tried in a car)'],
    ['hud-bar-red', hud({ rpm: 6200, speed: 101, gear: 3, oil: 104 }, [set('hudStyle', 'bar')]), H(), '233-hud-bar-red.png', 'Head-up display, the iD8 Road style: at the redline'],
    ['hud-bar-nomap', hud({ rpm: 2300, speed: 101, gear: 4, oil: 104 }, [set('hudStyle', 'bar'), set('hudMap', true), { action: 'fault', value: 'hudmap', on: true }], [{ action: 'map', value: true }, wait(2500)]), H(), null, 'Head-up display, the iD8 Road style: a renderer that refuses the map leaves the window free'],
    ['hud-sport', hud({ rpm: 5570, speed: 101, gear: 3, oil: 104, program: null }, [set('hudStyle', 'sport')]), H(), '240-hud-sport.png', 'Head-up display, the iD8 Sport style'],
    ['hud-sport-s', hud({ rpm: 4300, speed: 64, gear: 3, oil: 104, program: 'S_MINUS_PROGRAMM' }, [set('hudStyle', 'sport')]), H(), '241-hud-sport-s.png', 'Head-up display, the iD8 Sport style: in S'],
    ['hud-sport-manual', hud({ rpm: 5300, speed: 64, gear: 3, oil: 104, program: 'M_MINUS_PROGRAMM' }, [set('hudStyle', 'sport')]), H(), '242-hud-sport-manual.png', 'Head-up display, the iD8 Sport style: manual, the number alone'],
    ['hud-sport-red', hud({ rpm: 6080, speed: 90, gear: 3, oil: 104, program: null }, [set('hudStyle', 'sport')]), H(), '243-hud-sport-red.png', 'Head-up display, the iD8 Sport style: at the redline'],
    ['hud-sport-turn', hud({ rpm: 2100, speed: 101, gear: 6, oil: 104, program: null }, [set('hudStyle', 'sport'), set('hudA', 'turn'), set('hudB', 'battery')], [TURN, wait(1500)]), H(), '244-hud-sport-turn.png', 'Head-up display, the iD8 Sport style: next turn and battery over it'],
    ['hud-wing', hud({ rpm: 3900, speed: 105, gear: 5, oil: 104, program: null }, [set('hudStyle', 'id8-wing-hud')]), H(), '340-hud-wing.png', 'Head-up display, the iD8 Wing HUD style'],
    ['hud-wing-idle', hud({ rpm: 800, speed: 0, gear: 0, stage: 'P', oil: 90 }, [set('hudStyle', 'id8-wing-hud')]), H(), '341-hud-wing-idle.png', 'Head-up display, the iD8 Wing HUD style: standing, as on the photo'],
    ['hud-wing-red', hud({ rpm: 6080, speed: 145, gear: 3, oil: 104, program: null }, [set('hudStyle', 'id8-wing-hud')]), H(), '342-hud-wing-red.png', 'Head-up display, the iD8 Wing HUD style: at the redline'],
    ['hud-wing-edrive', [set('hudOn', true), set('hudStyle', 'id8-wing-hud')].concat(boom({ rpm: 0, speed: 50, gear: 4, oil: 90 }, { power: 42, soc: 64, range: 17 })), H(), '343-hud-wing-edrive.png', 'Head-up display, the iD8 Wing HUD style: engine off, electric power'],
    ['hud-wing-charge', [set('hudOn', true), set('hudStyle', 'id8-wing-hud')].concat(boom({ rpm: 0, speed: 40, gear: 4, oil: 90 }, { power: -38, soc: 64, range: 17 })), H(), '344-hud-wing-charge.png', 'Head-up display, the iD8 Wing HUD style: the brakes charge'],
    ['hud-wing-turn', hud({ rpm: 2100, speed: 101, gear: 6, oil: 104, program: null }, [set('hudStyle', 'id8-wing-hud'), set('hudA', 'turn'), set('hudB', 'battery')], [TURN, wait(1500)]), H(), '345-hud-wing-turn.png', 'Head-up display, the iD8 Wing HUD style: next turn and battery'],
    ['hud-list', hud({ rpm: 2300, speed: 105, gear: 6, oil: 104 }, [], [{ action: 'fault', value: 'hudlist', on: true }, wait(800)]), H({ hud: "Waiting for BMW's display", showing: true, design: 'boomerang' }), '118-hud-list.png', 'A list of BMW\'s on the head-up display goes first; the cluster stays as it is'],
    ['hud-bmw', hud({ rpm: 2300, speed: 105, gear: 6, oil: 104 }, [], [app({ do: 'restore' }), wait(1500)]), { hud: 'BMW display chosen', showing: false }, null, '"BMW display now" takes Luma off the head-up display too'],
];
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
    // the phone's map stands still, or its layer is gone, while its connection stays: never BMW's map in the window, in any design; and back when it moves
    ['boom', boom({ rpm: 5200, speed: 116, gear: 4, coolant: 95, oil: 101, fuelL: 24 }, { power: 60 }, [{ action: 'tyreLow', value: true }, wait(11000)]), W('scales'), '83-boomerang.png', 'iD7 Track: two scales, the tires, a gauge in each corner'],
    ['boom-shift', boom({ rpm: 6200, speed: 74, gear: 3, oil: 104 }, { power: 80 }, [wait(1500)]), W('scales'), '67-boomerang-shift.png', 'The shift lights: from both ends to the middle, red from the redline on'],
    ['boom-pure', boom({ rpm: 2300, speed: 105, gear: 7, oil: 104, coolant: 95 }, { power: 24 }, [set('bmrPure', true), set('bmrStrip', 'least'), set('bmrL', 'scales'), set('bmrR', 'media'), COVERED(3), wait(4500)]), W('media'), '68-boomerang-pure.png', 'Pure black, and BMW\'s strip with the least on it'],
    ['boom-cell', boom({ rpm: 3300, speed: 92, gear: 3, oil: 101, program: 'S_MINUS_PROGRAMM' }, { power: 42, soc: 64, range: 17 }, [set('bmrL', 'cell'), set('bmrCount', 'two'), set('bmrGear', 'sport'), wait(2500)]), W('scales'), '69-boomerang-battery.png', 'The battery bar, two bars at the right, and the small gear number of sport'],
    ['boom-g', boom({ rpm: 1900, speed: 105, gear: 7, oil: 104 }, { power: 24 }, [set('bmrL', 'trip'), set('bmrR', 'g'), { action: 'g', value: [0.35, 0.22] }, wait(2500)]), W('g'), '84-boomerang-g.png', 'This trip, and the G meter'],
    ['boom-song', boom({ rpm: 1900, speed: 105, gear: 7, oil: 104 }, { power: 24 }, [set('bmrL', 'media'), set('bmrR', 'values'), COVERED(3), wait(4500)]), W('values'), '85-boomerang-song.png', 'The song, and four values that nothing else shows'],
    ['boom-setup', boom({ rpm: 1900, speed: 105, gear: 7, oil: 104 }, { power: 24 }, [set('bmrL', 'scales'), set('bmrR', 'setup'), wait(2500)]), W('setup'), '97-boomerang-setup.png', 'The drive as a list, and two scales'],
    ['boom-map', boom({ rpm: 1900, speed: 105, gear: 7, oil: 104 }, { power: 24 }, [set('bmrR', 'map'), { action: 'map', value: true }, TURN, wait(4500)]), W('map'), '86-boomerang-map.png', 'The phone\'s live map in the right wing, with the next turn'],
    ['boom-message', boom({ rpm: 0, speed: 0, gear: 0, stage: 'P', oil: 87, coolant: 81 }, { power: 0 }, [{ action: 'cc' }, wait(1500)]), { showing: true, design: 'boomerang' }, '119-boomerang-message.png', 'A message of BMW\'s at the foot: the theme stays'],
    ['boom-wait', boom({ rpm: 900, speed: 0, gear: 0, stage: 'P', oil: 87, coolant: 81 }, { power: 0 }, [set('bmrL', 'map'), wait(3500)]), W('scales'), '70-boomerang-wait.png', 'The phone sends no map yet: its place says so, for two minutes'],
    ['boom-map-back', boom({ rpm: 1900, speed: 105, gear: 7, oil: 104 }, { power: 24 }, [set('bmrR', 'map'), { action: 'map', value: true }, wait(4000), set('bmrR', 'g'), wait(6000), set('bmrR', 'map'), wait(3500)]), W('map'), null, 'Another widget for a while, then the map again: it is there, without "waiting"'],
    ['boom-map-left', boom({ rpm: 1900, speed: 105, gear: 7, oil: 104 }, { power: 24 }, [set('bmrL', 'map'), { action: 'map', value: true }, TURN, wait(4500)]), W('scales'), '87-boomerang-map-left.png', 'The same at the left'],
    ['boom-own', boom({ rpm: 6300, speed: 112, gear: 3, oil: 118 }, { power: -45 }, [set('bmrArc', 'speed'), set('bmrBig', 'speed'), set('bmrFill', 'blue'), set('bmrNeedle', 'white'), set('bmrL', 'scales'), set('bmrNumbers', true), set('bmrCornerL', 'battery'), set('bmrRail', true), set('bmrTop', 'drive'), set('bmrFoot', false), wait(2500)]), W('scales'), '88-boomerang-own.png', 'Made one\'s own: the speed on the left bracket, blue, with figures'],
    ['boom-edrive', boom({ rpm: 0, speed: 58, gear: 4, oil: 96 }, { power: 55, soc: 64, range: 17 }, [set('bmrArc', 'edrive'), wait(2500)]), W('scales'), '64-boomerang-edrive.png', 'The left bracket as BMW\'s eDrive gauge: driving on the electric motor, engine off'],
    ['boom-charge', boom({ rpm: 0, speed: 41, gear: 3, oil: 96 }, { power: -60, soc: 65, range: 17 }, [set('bmrArc', 'edrive'), wait(2500)]), W('scales'), '65-boomerang-charge.png', 'The same while braking charges the battery'],
    ['boom-colors', boom({ rpm: 4300, speed: 92, gear: 5, oil: 101 }, { power: 20 }, [set('bmrFill', 'red'), set('bmrWing', 'match'), wait(2500)]), W('scales'), '66-boomerang-red.png', 'In red: the fill, the wings and the light on the floor'],
    ['boom-button', boom({ rpm: 1900, speed: 105, gear: 7, oil: 104 }, {}, [{ action: 'bc' }, wait(700), { action: 'bc' }, wait(700), { action: 'bc' }, wait(1500)]), W('setup'), null, 'BC button, three quick presses from the scales: G meter, trip, setup (the tires stand at the left)'],
    ['boom-map-stuck', boom({ rpm: 1900, speed: 105, gear: 7, oil: 104 }, {}, [set('bmrR', 'map'), { action: 'map', value: true }, wait(3000), { action: 'mapFault', value: 'stuck' }, wait(12500)]), W('wait'), '89-boomerang-map-stuck.png', 'The map stands still while the car moves: the wing waits for it, nothing else takes its place'],
    ['redline-ring', ring({ rpm: 4800, speed: 96, gear: 3 }, {}, [set('redline', 5250), wait(1500)]), R('off'), '90-redline-ring.png', 'The redline at 5,250: the yellow line before it, and the red, in every design'],
    ['redline-apex', apex({ rpm: 4800, speed: 96, gear: 3 }, {}, [set('redline', 5250), wait(2500)]), { showing: true, design: 'apex' }, '92-redline-apex.png', 'The same'],
    ['redline-vista', vista({ rpm: 4800, speed: 96, gear: 3 }, {}, [set('redline', 5250), wait(2500)]), { showing: true, design: 'vista' }, '93-redline-vista.png', 'The same'],
    ['redline-boom', boom({ rpm: 4800, speed: 96, gear: 3 }, {}, [set('redline', 5250), wait(2500)]), W('scales'), '95-redline-boomerang.png', 'The same'],
    ['redline-horizon', [{ action: 'at', value: null }, set('modeSport', 'meridian'), { action: 'mode', value: 1 }, set('redline', 5250), wait(9000)], { showing: true, design: 'meridian' }, '96-redline-horizon.png', 'The same'],
    ['ring-map-stuck', ring(cruise, {}, [{ action: 'map', value: true }, wait(500), { action: 'bc' }, wait(2500), { action: 'mapFault', value: 'stuck' }, wait(12500)]), R('trip'), null, 'Ring: the map stands still while the car moves: This Trip'],
    ['apex-map-stuck', apex(cruise, {}, [{ action: 'map', value: true }, wait(3000), { action: 'mapFault', value: 'stuck' }, wait(12500)]), A('tpms'), null, 'Apex: the same'],
    ['vista-map-stuck', vista(cruise, {}, [{ action: 'map', value: true }, wait(3000), { action: 'mapFault', value: 'stuck' }, wait(12500)]), V('tpms'), null, 'Vista: the same'],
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
    ['slant', slant({ rpm: 3200, speed: 71, gear: 4 }, { soc: 64, range: 17, power: 22 }, [wait(20000)]), SL, '155-slant.png', 'iD8 Sport: four bars, a large gear, the revs on a leaning bar'],
    ['slant-red', slant({ rpm: 6300, speed: 122, gear: 3, oil: 141, coolant: 124, fuelL: 5 }, { soc: 64, range: 17, power: 100 }, [wait(1500)]), SL, '156-slant-red.png', 'In the red: the gear turns red; over the limit, hot oil and coolant, little fuel'],
    ['slant-regen', slant({ rpm: 0, speed: 31, gear: 2 }, { soc: 64, range: 17, power: -45 }, [wait(1500)]), SL, '157-slant-regen.png', 'Braking charges the battery: no revs, a green bar'],
    ['slant-petrol', slant({ rpm: 2100, speed: 68, gear: 5 }, {}, [set('powertrain', 'petrol'), set('slantRow', false), set('slantLimit', false), wait(1500)]), SL, '158-slant-petrol.png', 'For a petrol car: oil and average use; with BMW\'s own row'],
    ['slant-map', slant({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('slantLeft', 'map'), { action: 'map', value: true }, wait(3000)]), Object.assign({}, SL, { page: 'map' }), '159-slant-map.png', 'The phone\'s live map (a stand-in here), cut out in the shape of its pane'],
    ['slant-g', slant({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('slantLeft', 'g'), wait(1500), { action: 'g', value: [0.42, 0.05] }, wait(450), { action: 'g', value: [0.3, 0.31] }, wait(450), { action: 'g', value: [0.02, 0.36] }, wait(450), { action: 'g', value: [-0.28, 0.22] }, wait(450), { action: 'g', value: [-0.45, -0.04] }, wait(450), { action: 'g', value: [-0.3, -0.4] }, wait(450), { action: 'g', value: [0.05, -0.62] }, wait(450), { action: 'g', value: [0.26, -0.3] }, wait(450), { action: 'g', value: [0.18, 0.12] }, wait(450), wait(3000)]), Object.assign({}, SL, { page: 'g' }), '160-slant-g.png', 'The G meter'],
    ['slant-tires', slant({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('slantLeft', 'tires'), wait(3000)]), Object.assign({}, SL, { page: 'tires' }), '161-slant-tires.png', 'Tires: pressure and temperature'],
    ['slant-tire-low', slant({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('slantLeft', 'tires'), { action: 'tyreLow', value: true }, wait(3000)]), Object.assign({}, SL, { page: 'tires' }), '355-slant-tire-low.png', 'A tire low on the red stripe: on a dark plate'],
    ['slant-setup', slant({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('slantLeft', 'setup'), wait(3000)]), Object.assign({}, SL, { page: 'setup' }), '162-slant-setup.png', 'The drive\'s setup'],
    ['slant-media', slant({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('slantLeft', 'media'), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 3 } }, wait(3000)]), Object.assign({}, SL, { page: 'media' }), '163-slant-media.png', 'The song and its cover'],
    ['slant-turn', slant({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [LANES, wait(20000)]), SL, '164-slant-turn.png', 'Near a turn: its card with the lanes over the four bars'],
    ['slant-map-turn', slant({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('slantLeft', 'map'), set('slantTurn', 'map'), { action: 'map', value: true }, TURN, wait(20000)]), Object.assign({}, SL, { page: 'map' }), '165-slant-map-turn.png', 'The turn card over the phone\'s map (a choice)'],
    ['slant-cc', slant({ rpm: 2100, speed: 68, gear: 5 }, {}, [wait(26000), { action: 'cc' }, wait(1500)]), Object.assign({}, SL), '300-slant-message.png', 'A message of BMW\'s has its place at the foot: the theme stays'],
    ['slant-to-mwing', slant({ rpm: 2100, speed: 68, gear: 5 }, {}, [set('modeSport', 'mwing'), wait(3000)]), { showing: true, design: 'mwing' }, null, 'iD8 Sport goes, iD8 Road View comes'],
    ['gallery', gallery({ rpm: 2300, speed: 71, gear: 4 }, { soc: 64, range: 17, power: 22 }, [{ action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 3 } }, wait(20000)]), GL('media'), '170-gallery.png', 'iD8 Focus: two wings of warm glass, the song between them'],
    ['gallery-metric', gallery({ rpm: 1900, speed: 188, gear: 8 }, { soc: 64, range: 17, power: 22 }, [set('merSpeedUnit', 'metric'), set('merDistUnit', 'metric'), set('merTempUnit', 'metric'), set('clock24', true), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 3 } }, wait(20000)]), GL('media'), '171-gallery-metric.png', 'The same in km/h, kilometers and Celsius'],
    ['gallery-red', gallery({ rpm: 6300, speed: 122, gear: 3, fuelL: 5 }, { soc: 64, range: 17, power: 100 }, [wait(3000)]), GL('media'), '172-gallery-red.png', 'In the red: the gear turns red; nothing plays; little fuel'],
    ['gallery-petrol', gallery({ rpm: 2100, speed: 68, gear: 5 }, {}, [set('powertrain', 'petrol'), set('galleryCenter', 'engine'), wait(20000)]), GL('engine'), '173-gallery-petrol.png', 'For a petrol car: the coolant in the battery\'s place'],
    ['gallery-row', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryRow', false), wait(3000)]), GL('media'), null, 'With BMW\'s own row'],
    ['gallery-map', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'map'), { action: 'map', value: true }, wait(3000)]), GL('map'), '174-gallery-map.png', 'The phone\'s live map (a stand-in here) between the wings'],
    ['gallery-no-map', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'map'), wait(2500)]), GL('media'), null, 'The map chosen and no phone: the song'],
    ['gallery-g', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'g'), wait(1500), { action: 'g', value: [0.42, 0.05] }, wait(450), { action: 'g', value: [0.02, 0.36] }, wait(450), { action: 'g', value: [-0.45, -0.04] }, wait(450), { action: 'g', value: [0.1, -0.3] }, wait(1200)]), GL('g'), '175-gallery-g.png', 'G meter, with the largest pull each way'],
    ['gallery-tires', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'tires'), set('galleryTires', 'oem'), wait(3000)]), GL('tires'), '176-gallery-tires.png', 'The tires as BMW shows them'],
    ['gallery-edrive', gallery({ rpm: 0, speed: 50, gear: 3 }, { soc: 64, range: 17, power: 38 }, [wait(20000)]), GL('media'), '180-gallery-edrive.png', 'Driving on electricity: the eDrive scale in the place of the revs'],
    ['gallery-charge', gallery({ rpm: 0, speed: 50, gear: 3 }, { soc: 64, range: 17, power: -45 }, [wait(3000)]), GL('media'), '181-gallery-charge.png', 'Braking charges the battery: under the scale\'s zero'],
    ['gallery-tires-low', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'tires'), { action: 'tyreLow', value: true }, wait(3000)]), GL('tires'), null, 'A low tire'],
    ['gallery-tires-car', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'tires'), set('galleryTires', 'car'), wait(3000)]), GL('tires'), '182-gallery-tires-car.png', 'The other look for the tires, with their temperatures'],
    ['gallery-units', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'engine'), set('galleryUnits', 'metric'), wait(20000)]), GL('engine'), '183-gallery-units.png', 'One units switch: bar and Celsius with km/h'],
    ['gallery-setup', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'setup'), wait(3000)]), GL('setup'), '177-gallery-setup.png', 'The drive\'s setup'],
    ['gallery-sport', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'sport'), wait(3000)]), GL('sport'), '178-gallery-sport.png', 'Electric power and boost'],
    ['gallery-turn', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [{ action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 3 } }, LANES, wait(20000)]), GL('media'), '179-gallery-turn.png', 'Near a turn: its card with the lanes over the song'],
    ['gallery-step', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [{ action: 'bc' }, wait(1500), { action: 'bc' }, wait(1500)]), GL('sport'), null, 'BC button: from page to page, the map passed over while no phone sends one'],
    ['gallery-cc', gallery({ rpm: 2100, speed: 68, gear: 5 }, {}, [wait(26000), { action: 'cc' }, wait(1500)]), GL('media'), '301-gallery-message.png', 'A message of BMW\'s has its place at the foot: the theme stays'],
    ['gallery-to-mwing', gallery({ rpm: 2100, speed: 68, gear: 5 }, {}, [set('modeSport', 'mwing'), wait(3000)]), { showing: true, design: 'mwing' }, null, 'iD8 Focus goes, iD8 Road View comes'],
    ['id8drive', id8drive({ rpm: 2300, speed: 71, gear: 4 }, { soc: 64, range: 17, power: 22 }, [{ action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 3 } }, wait(20000)]), DL('media'), '190-id8drive.png', 'iD8 Drive: two open wings of bronze and silver, the song between them, speed and gear outside'],
    ['id8drive-metric', id8drive({ rpm: 1900, speed: 188, gear: 8 }, { soc: 64, range: 17, power: 22 }, [set('merSpeedUnit', 'metric'), set('merDistUnit', 'metric'), set('merTempUnit', 'metric'), set('clock24', true), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 3 } }, wait(20000)]), DL('media'), '191-id8drive-metric.png', 'The same in km/h, kilometers and Celsius'],
    ['id8drive-red', id8drive({ rpm: 6300, speed: 122, gear: 3, fuelL: 5 }, { soc: 64, range: 17, power: 100 }, [wait(3000)]), DL('media'), '192-id8drive-red.png', 'In the red: the gear turns red; nothing plays; little fuel'],
    ['id8drive-petrol', id8drive({ rpm: 2100, speed: 68, gear: 5 }, {}, [set('powertrain', 'petrol'), set('id8driveCenter', 'engine'), wait(20000)]), DL('engine'), '193-id8drive-petrol.png', 'For a petrol car: the coolant in the battery\'s place'],
    ['id8drive-row', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('id8driveRow', false), wait(3000)]), DL('media'), null, 'With BMW\'s own row'],
    ['id8drive-map', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('id8driveCenter', 'map'), { action: 'map', value: true }, wait(3000)]), DL('map'), '194-id8drive-map.png', 'The phone\'s live map (a stand-in here) between the wings'],
    ['id8drive-no-map', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('id8driveCenter', 'map'), wait(2500)]), DL('media'), null, 'The map chosen and no phone: the song'],
    ['id8drive-g', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('id8driveCenter', 'g'), wait(1500), { action: 'g', value: [0.42, 0.05] }, wait(450), { action: 'g', value: [0.02, 0.36] }, wait(450), { action: 'g', value: [-0.45, -0.04] }, wait(450), { action: 'g', value: [0.1, -0.3] }, wait(1200)]), DL('g'), '195-id8drive-g.png', 'G meter, with the largest pull each way'],
    ['id8drive-tires', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('id8driveCenter', 'tires'), set('id8driveTires', 'oem'), wait(3000)]), DL('tires'), '196-id8drive-tires.png', 'The tires as BMW shows them'],
    ['id8drive-edrive', id8drive({ rpm: 0, speed: 50, gear: 3 }, { soc: 64, range: 17, power: 38 }, [wait(20000)]), DL('media'), '197-id8drive-edrive.png', 'Driving on electricity: the ePower scale in the place of the revs'],
    ['id8drive-charge', id8drive({ rpm: 0, speed: 50, gear: 3 }, { soc: 64, range: 17, power: -45 }, [wait(3000)]), DL('media'), '198-id8drive-charge.png', 'Braking charges the battery: under the scale\'s zero'],
    ['id8drive-tires-low', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('id8driveCenter', 'tires'), { action: 'tyreLow', value: true }, wait(3000)]), DL('tires'), null, 'A low tire'],
    ['id8drive-tires-car', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('id8driveCenter', 'tires'), set('id8driveTires', 'car'), wait(3000)]), DL('tires'), '199-id8drive-tires-car.png', 'The other look for the tires, with their temperatures'],
    ['id8drive-units', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('id8driveCenter', 'engine'), set('id8driveUnits', 'metric'), wait(20000)]), DL('engine'), '200-id8drive-units.png', 'One units switch: bar and Celsius with km/h'],
    ['id8drive-setup', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('id8driveCenter', 'setup'), wait(3000)]), DL('setup'), '201-id8drive-setup.png', 'The drive\'s setup'],
    ['id8drive-setup-alpina', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('id8driveCenter', 'setup'), set('id8driveColor', 'alpina'), wait(3000)]), DL('setup'), '295-id8drive-setup-alpina.png', 'The drive\'s setup in royal blue'],
    ['id8drive-sport', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('id8driveCenter', 'sport'), wait(3000)]), DL('sport'), '202-id8drive-sport.png', 'Electric power and boost'],
    ['id8drive-turn', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [{ action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 3 } }, LANES, wait(20000)]), DL('media'), '203-id8drive-turn.png', 'Near a turn: its card with the lanes over the song'],
    ['id8drive-step', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [{ action: 'bc' }, wait(1500), { action: 'bc' }, wait(1500)]), DL('sport'), null, 'BC button: from page to page, the map passed over while no phone sends one'],
    ['id8drive-cc', id8drive({ rpm: 2100, speed: 68, gear: 5 }, {}, [wait(26000), { action: 'cc' }, wait(1500)]), DL('media'), '302-id8drive-message.png', 'A message of BMW\'s has its place at the foot: the theme stays'],
    ['id8drive-color-sport', id8drive({ rpm: 2900, speed: 44, gear: 4 }, {}, [set('id8driveColor', 'sport'), wait(3000)]), { showing: true, design: 'id8drive' }, '215-id8drive-color-sport.png', 'iD8 Drive in red'],
    ['id8drive-color-efficient', id8drive({ rpm: 2900, speed: 44, gear: 4 }, {}, [set('id8driveColor', 'efficient'), wait(3000)]), { showing: true, design: 'id8drive' }, '216-id8drive-color-efficient.png', 'iD8 Drive in blue'],
    ['id8drive-color-relax', id8drive({ rpm: 2900, speed: 44, gear: 4 }, {}, [set('id8driveColor', 'relax'), wait(3000)]), { showing: true, design: 'id8drive' }, '217-id8drive-color-relax.png', 'iD8 Drive in teal'],
    ['gallery-color-sport', gallery({ rpm: 2900, speed: 44, gear: 4 }, {}, [set('galleryColor', 'sport'), wait(3000)]), { showing: true, design: 'gallery' }, '218-gallery-color-sport.png', 'iD8 Focus in red'],
    ['gallery-color-efficient', gallery({ rpm: 2900, speed: 44, gear: 4 }, {}, [set('galleryColor', 'efficient'), wait(3000)]), { showing: true, design: 'gallery' }, '219-gallery-color-efficient.png', 'iD8 Focus in blue'],
    ['gallery-color-relax', gallery({ rpm: 2900, speed: 44, gear: 4 }, {}, [set('galleryColor', 'relax'), wait(3000)]), { showing: true, design: 'gallery' }, '220-gallery-color-relax.png', 'iD8 Focus in teal'],
    ['id8drive-trip', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('id8driveCenter', 'trip'), wait(3000)]), DL('trip'), '221-id8drive-trip.png', 'Trip data: the average, the distance, the average speed'],
    ['id8drive-speed', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('id8driveCenter', 'speed'), wait(3000)]), DL('speed'), '222-id8drive-speed.png', 'No widget: the speed in the middle'],
    ['range-id8drive', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('id8driveCenter', 'range'), wait(7000)]), DL('range'), '360-range-drive.png', 'Range prediction in iD8 Drive'],
    ['range-gallery', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'range'), wait(7000)]), GL('range'), '361-range-focus.png', 'Range prediction in iD8 Focus'],
    ['range-id8drive-low', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('id8driveCenter', 'range'), { action: 'tank', fuelL: 5, rangeKm: 62 }, wait(7000)]), DL('range'), '362-range-drive-low.png', 'Range prediction with little left in the tank'],
    ['range-gallery-none', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'range'), { action: 'tank', fuelL: 255, rangeKm: 4095 }, wait(7000)]), GL('range'), '363-range-focus-none.png', 'Range prediction while the car sends no range'],
    ['compass-gallery-n', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'compass'), { action: 'heading', value: 0 }, wait(3000)]), GL('compass'), '350-compass-focus-n.png', 'The compass in iD8 Focus: north'],
    ['compass-id8drive-ne', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('id8driveCenter', 'compass'), { action: 'heading', value: 42 }, wait(3000)]), DL('compass'), '351-compass-drive-ne.png', 'The compass in iD8 Drive: north-east'],
    ['compass-id8drive-sse', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('id8driveCenter', 'compass'), { action: 'heading', value: 155 }, wait(3000)]), DL('compass'), '357-compass-drive-between.png', 'The compass in iD8 Drive: between south-east and south'],
    ['compass-gallery-none', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'compass'), { action: 'heading', value: null }, wait(3000)]), GL('compass'), '352-compass-focus-none.png', 'The compass in iD8 Focus: the car sends no heading'],
    ['gallery-trip', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'trip'), wait(3000)]), GL('trip'), '223-gallery-trip.png', 'Trip data in iD8 Focus'],
    ['id8drive-to-mwing', id8drive({ rpm: 2100, speed: 68, gear: 5 }, {}, [set('modeSport', 'mwing'), wait(3000)]), { showing: true, design: 'mwing' }, null, 'iD8 Drive goes, iD8 Road View comes'],
    ['msport', msport({ rpm: 2050, speed: 71, gear: 4 }, { soc: 64, range: 17, power: 22 }, [{ action: 'map', value: true }, wait(6000)]), ML('gear'), '250-msport.png', 'iD7 M-Sport: two white arcs with red needles, the gear, the phone\'s map between them (a stand-in here)'],
    ['msport-metric', msport({ rpm: 1900, speed: 188, gear: 8 }, { soc: 64, range: 17, power: 22 }, [set('merSpeedUnit', 'metric'), set('merDistUnit', 'metric'), set('merTempUnit', 'metric'), set('clock24', true), set('msportCenter', 'engine'), wait(6000)]), ML('engine'), '251-msport-metric.png', 'The same in km/h, kilometers, Celsius and bar'],
    ['msport-red', msport({ rpm: 6300, speed: 122, gear: 3, fuelL: 5 }, { soc: 64, range: 17, power: 100 }, [wait(3000)]), ML('gear'), '252-msport-red.png', 'In the red: the gear turns red; little fuel; no phone map'],
    ['msport-petrol', msport({ rpm: 2100, speed: 68, gear: 5 }, {}, [set('powertrain', 'petrol'), set('msportCenter', 'engine'), wait(6000)]), ML('engine'), null, 'For a petrol car: the revs alone'],
    ['msport-row', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('msportRow', false), wait(3000)]), ML('gear'), null, 'With BMW\'s own row'],
    ['msport-media', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('msportCenter', 'media'), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 3 } }, { action: 'map', value: true }, wait(6000)]), ML('media'), '253-msport-media.png', 'Inside the right arc: the song'],
    ['msport-silent', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('msportCenter', 'media'), wait(3000)]), ML('media'), null, 'Nothing plays'],
    ['msport-trip', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('msportCenter', 'trip'), { action: 'map', value: true }, wait(3000)]), ML('trip'), '254-msport-trip.png', 'The trip computer'],
    ['msport-engine', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('msportCenter', 'engine'), { action: 'map', value: true }, wait(3000)]), ML('engine'), '255-msport-engine.png', 'Coolant and boost'],
    ['msport-sport', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('msportCenter', 'sport'), { action: 'map', value: true }, wait(3000)]), ML('sport'), '256-msport-sport.png', 'Electric power and boost'],
    ['msport-g', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('msportCenter', 'g'), { action: 'map', value: true }, wait(1500), { action: 'g', value: [0.42, 0.05] }, wait(450), { action: 'g', value: [-0.45, -0.24] }, wait(1200)]), ML('g'), '257-msport-g.png', 'G meter'],
    ['msport-tires', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('msportCenter', 'tires'), { action: 'map', value: true }, wait(3000)]), ML('tires'), '258-msport-tires.png', 'Tires: pressures and temperatures'],
    ['msport-tires-low', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('msportCenter', 'tires'), { action: 'tyreLow', value: true }, wait(3000)]), ML('tires'), null, 'A low tire'],
    ['msport-setup', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('msportCenter', 'setup'), { action: 'map', value: true }, wait(3000)]), ML('setup'), '259-msport-setup.png', 'The drive\'s setup'],
    ['msport-edrive', msport({ rpm: 0, speed: 50, gear: 3 }, { soc: 64, range: 17, power: 38 }, [{ action: 'map', value: true }, wait(6000)]), ML('gear'), '260-msport-edrive.png', 'Driving on electricity: the ePower scale in the place of the revs'],
    ['msport-charge', msport({ rpm: 0, speed: 50, gear: 3 }, { soc: 64, range: 17, power: -45 }, [set('msportCenter', 'sport'), wait(3000)]), ML('sport'), '261-msport-charge.png', 'Braking charges the battery: under the scale\'s zero'],
    ['msport-units', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('msportCenter', 'tires'), set('msportUnits', 'metric'), wait(6000)]), ML('tires'), null, 'One units switch: bar and Celsius with km/h'],
    ['msport-turn', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [{ action: 'map', value: true }, LANES, wait(6000)]), ML('gear'), '262-msport-turn.png', 'Near a turn: its card with the lanes, over the map'],
    ['msport-no-map', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('msportOnMap', false), { action: 'map', value: true }, wait(3000)]), ML('gear'), null, 'The phone map switched off'],
    ['msport-pure', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('msportCenter', 'trip'), set('msportPure', true), { action: 'map', value: true }, wait(5000)]), ML('trip'), '265-msport-pure.png', 'Pure black: without the two blades'],
    ['msport-step', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [{ action: 'bc' }, wait(1500), { action: 'bc' }, wait(1500)]), ML('trip'), null, 'BC button: from widget to widget'],
    ['msport-step-name', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [{ action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 3 } }, { action: 'map', value: true }, wait(3000), { action: 'bc' }, wait(900)]), ML('media'), '263-msport-name.png', 'For three seconds after the BC button: the widget\'s name'],
    ['msport-clean', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('msportCenter', 'clean'), wait(3000)]), ML('clean'), null, 'Nothing at the right'],
    ['msport-badge', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('msportBadge', 'name'), set('msportBoth', false), set('msportStreet', false), wait(3000)]), ML('gear'), '264-msport-badge.png', '530e over the middle, one speed, without BMW\'s street'],
    ['msport-cc', msport({ rpm: 2100, speed: 68, gear: 5 }, {}, [wait(26000), { action: 'cc' }, wait(1500)]), ML('gear'), '303-msport-message.png', 'A message of BMW\'s has its place at the foot: the theme stays'],
    ['vinyl-apex', apex({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('apexCenter', 'media'), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 0 } }, wait(5000)]), { showing: true, design: 'apex' }, '270-vinyl-apex.png', 'A song without a cover: the record, which turns while it plays'],
    ['vinyl-vista', vista({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('vistaCenter', 'media'), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 0 } }, wait(5000)]), { showing: true, design: 'vista' }, '271-vinyl-vista.png', 'A song without a cover: the record, which turns while it plays'],
    ['vinyl-boomerang', boom({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('bmrR', 'media'), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 0 } }, wait(5000)]), { showing: true, design: 'boomerang' }, '272-vinyl-boomerang.png', 'A song without a cover: the record, which turns while it plays'],
    ['vinyl-mwing', mwing({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('mwingCenter', 'media'), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 0 } }, wait(5000)]), { showing: true, design: 'mwing' }, '273-vinyl-mwing.png', 'A song without a cover: the record, which turns while it plays'],
    ['vinyl-slant', slant({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('slantLeft', 'media'), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 0 } }, wait(5000)]), { showing: true, design: 'slant' }, '274-vinyl-slant.png', 'A song without a cover: the record, which turns while it plays'],
    ['vinyl-gallery', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'media'), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 0 } }, wait(5000)]), { showing: true, design: 'gallery' }, '275-vinyl-gallery.png', 'A song without a cover: the record, which turns while it plays'],
    ['vinyl-id8drive', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [{ action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 0 } }, wait(5000)]), { showing: true, design: 'id8drive' }, '276-vinyl-id8drive.png', 'A song without a cover: the record, which turns while it plays'],
    ['vinyl-msport', msport({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('msportCenter', 'media'), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 0 } }, wait(5000)]), { showing: true, design: 'msport' }, '277-vinyl-msport.png', 'A song without a cover: the record, which turns while it plays'],
    ['alpina-gallery', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('modeComfort', 'gallery'), { action: 'mode', value: 4 }, set('galleryCenter', 'media'), set('galleryColor', 'alpina'), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 0 } }, wait(5000)]), { showing: true, design: 'gallery' }, '290-alpina-gallery.png', 'The color Alpina'],
    ['alpina-gallery-sport', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'media'), set('galleryColor', 'alpina'), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 0 } }, wait(5000)]), { showing: true, design: 'gallery' }, '291-alpina-gallery-sport.png', 'The color Alpina, in a Sport mode'],
    ['alpina-id8drive', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('modeComfort', 'id8drive'), { action: 'mode', value: 4 }, set('id8driveCenter', 'media'), set('id8driveColor', 'alpina'), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 0 } }, wait(5000)]), { showing: true, design: 'id8drive' }, '292-alpina-id8drive.png', 'The color Alpina'],
    ['alpina-id8drive-sport', id8drive({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('id8driveCenter', 'media'), set('id8driveColor', 'alpina'), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 0 } }, wait(5000)]), { showing: true, design: 'id8drive' }, '293-alpina-id8drive-sport.png', 'The color Alpina, in a Sport mode'],
    ['vinyl-red', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'media'), set('galleryColor', 'sport'), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 0 } }, wait(5000)]), { showing: true, design: 'gallery' }, '279-vinyl-red.png', 'The record goes with the theme\'s color'],
    ['vinyl-blue', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'media'), set('galleryColor', 'efficient'), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 0 } }, wait(5000)]), { showing: true, design: 'gallery' }, '280-vinyl-blue.png', 'The record goes with the theme\'s color'],
    ['vinyl-green', gallery({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('galleryCenter', 'media'), set('galleryColor', 'relax'), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 0 } }, wait(5000)]), { showing: true, design: 'gallery' }, '281-vinyl-green.png', 'The record goes with the theme\'s color'],
    ['vinyl-horizon', [{ action: 'at', value: null }, { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 0 } }, { action: 'mode', value: 1 }, wait(9000)], { showing: true, design: 'meridian' }, '278-vinyl-horizon.png', 'The same in Horizon'],
    ['msport-to-id8drive', msport({ rpm: 2100, speed: 68, gear: 5 }, {}, [set('modeSport', 'id8drive'), wait(3000)]), { showing: true, design: 'id8drive' }, null, 'iD7 M-Sport goes, iD8 Drive comes'],
    ['mwing-sign', mwing({ rpm: 4000, speed: 44, gear: 4 }, { soc: 64, range: 17, power: 22 }, [wait(20000)]), MW('clean'), '140-mwing.png', 'iD8 Road View: the speed in blue, the revs in red, Luma\'s sign between them'],
    ['mwing-map', mwing({ rpm: 4000, speed: 44, gear: 4 }, { soc: 64, range: 17, power: 22 }, [set('mwingCenter', 'map'), { action: 'map', value: true }, wait(3000)]), MW('map'), '141-mwing-map.png', 'The phone\'s live map (a stand-in here) between the gauges'],
    ['mwing-map-day', mwing({ rpm: 4000, speed: 44, gear: 4 }, { soc: 64, range: 17, power: 22 }, [set('mwingCenter', 'map'), { action: 'mapDay', value: true }, { action: 'map', value: true }, wait(3000), ]), MW('map'), '335-mwing-map-day.png', 'The same with a light map, as a phone sends it by day'],
    ['mwing-red', mwing({ rpm: 6300, speed: 122, gear: 3, oil: 141, fuelL: 5 }, { power: 100 }, [wait(1200)]), MW('clean'), '142-mwing-red.png', 'In the red: the gear turns red; over the limit, hot oil, little fuel'],
    ['mwing-edrive', mwing({ rpm: 0, speed: 31, gear: 2 }, { soc: 64, range: 17, power: 30 }, [wait(1200)]), MW('clean'), '143-mwing-edrive.png', 'Driving on electricity: no revs'],
    ['mwing-petrol', mwing({ rpm: 2100, speed: 68, gear: 5 }, {}, [set('powertrain', 'petrol'), set('mwingRow', false), set('mwingSecond', false), set('mwingLimit', false), wait(1200)]), MW('clean'), '144-mwing-petrol.png', 'For a petrol car, with everything off that can be switched off'],
    ['mwing-pages', mwing({ rpm: 2100, speed: 68, gear: 5 }, {}, ['Engine', 'Sport', 'G', 'Tires', 'Setup', 'Media'].map((k) => set('mwingOn' + k, false)).concat([{ action: 'map', value: true }, wait(2500), { action: 'bc' }, wait(3500)])), MW('map'), null, 'BC button, the widgets switched off: the sign, then the phone\'s map'],
    ['mwing-step', mwing({ rpm: 2100, speed: 68, gear: 5 }, {}, [{ action: 'bc' }, wait(1500), { action: 'bc' }, wait(1500)]), MW('sport'), null, 'BC button: from widget to widget'],
    ['mwing-engine', mwing({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('mwingCenter', 'engine'), wait(2500)]), MW('engine'), '145-mwing-engine.png', 'iD8 Road View\'s center: boost and coolant'],
    ['mwing-sport', mwing({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('mwingCenter', 'sport'), wait(2500)]), MW('sport'), '146-mwing-sport.png', 'Electric power and boost'],
    ['mwing-g', mwing({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('mwingCenter', 'g'), wait(1500), { action: 'g', value: [0.42, 0.05] }, wait(450), { action: 'g', value: [0.3, 0.31] }, wait(450), { action: 'g', value: [0.02, 0.36] }, wait(450), { action: 'g', value: [-0.28, 0.22] }, wait(450), { action: 'g', value: [-0.45, -0.04] }, wait(450), { action: 'g', value: [-0.3, -0.4] }, wait(450), { action: 'g', value: [0.05, -0.62] }, wait(450), { action: 'g', value: [0.26, -0.3] }, wait(450), { action: 'g', value: [0.18, 0.12] }, wait(450), wait(900)]), MW('g'), '147-mwing-g.png', 'The G meter, with the largest pull each way'],
    ['mwing-tires', mwing({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('mwingCenter', 'tires'), wait(2500)]), MW('tires'), '148-mwing-tires.png', 'Tires: pressure and temperature'],
    ['mwing-tire-low', mwing({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('mwingCenter', 'tires'), { action: 'tyreLow', value: true }, wait(12000)]), MW('tires'), '356-mwing-tire-low.png', 'A tire low in iD8 Road View'],
    ['mwing-setup', mwing({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('mwingCenter', 'setup'), wait(2500)]), MW('setup'), '149-mwing-setup.png', 'The drive\'s setup'],
    ['mwing-setup-plus', mwing({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('mwingCenter', 'setup'), set('modeSportPlus', 'mwing'), { action: 'mode', value: 2 }, wait(4000)]), MW('setup'), '294-mwing-setup-plus.png', 'The drive\'s setup in SPORT PLUS'],
    ['mwing-media', mwing({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('mwingCenter', 'media'), { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 3 } }, wait(2500)]), MW('media'), '150-mwing-media.png', 'The song and its cover'],
    ['mwing-turn', mwing({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('mwingCenter', 'tires'), LANES, wait(20000)]), MW('tires'), '151-mwing-turn.png', 'Near a turn: its card with the lanes over the tires'],
    ['mwing-map-turn', mwing({ rpm: 2600, speed: 68, gear: 5 }, { soc: 64, range: 17, power: 22 }, [set('mwingCenter', 'map'), set('mwingTurn', 'map'), { action: 'map', value: true }, TURN, wait(20000)]), MW('map'), '152-mwing-map-turn.png', 'The turn card over the phone\'s map (a choice)'],
    ['mwing-no-map', mwing({ rpm: 2100, speed: 68, gear: 5 }, {}, [set('mwingCenter', 'map'), wait(2500)]), MW('clean'), null, 'The map chosen and no phone: the sign'],
    ['mwing-night', mwing({ rpm: 2100, speed: 68, gear: 5 }, {}, [{ action: 'night', value: true }, wait(900)]), MW('clean'), null, 'Night: dimmed'],
    ['mwing-check-control', mwing({ rpm: 2100, speed: 68, gear: 5 }, {}, [{ action: 'cc' }, wait(1200)]), MW('clean'), '304-mwing-message.png', 'A message of BMW\'s has its place at the foot: the theme stays'],
    ['alert-mwing', mwing({ rpm: 2100, speed: 68, gear: 5 }, {}, [set('mwingCenter', 'tires'), { action: 'tyreLow', value: true }, wait(14000)]), MW('tires'), '305-alert-tire.png', 'Luma\'s own alert: a tire low on air'],
    ['alert-slant', slant({ rpm: 2100, speed: 68, gear: 5, oil: 133 }, {}, [wait(1800)]), Object.assign({}, SL), '306-alert-oil.png', 'Luma\'s own alert: hot oil'],
    ['alert-gallery', gallery({ rpm: 2100, speed: 68, gear: 5, fuelL: 5, range: 50 }, {}, [wait(1800)]), GL('media'), '307-alert-fuel.png', 'Luma\'s own alert: little fuel'],
    ['alert-id8drive', id8drive({ rpm: 2100, speed: 68, gear: 5, coolant: 121 }, {}, [wait(1800)]), DL('media'), '308-alert-hot.png', 'Luma\'s own alert: the engine too hot, as long as it is'],
    ['alert-mode', gallery({ rpm: 0, speed: 31, gear: 3 }, {}, [set('modeComfort', 'gallery'), wait(1500), { action: 'mode', value: 22 }, wait(1200)]), GL('media'), '309-alert-mode.png', 'Another driving mode: the theme stays and says its name'],
    ['edrive-msport', msport({ rpm: 0, speed: 31, gear: 3 }, {}, [{ action: 'edrive', value: 'BATTERY C.' }, wait(1500)]), ML('gear'), '310-edrive-msport.png', 'BMW writes what the eDRIVE button is set to: it shows'],
    ['start-mwing', mwing({ rpm: 0, speed: 0, gear: 0, stage: 'P' }, {}, [wait(1200), { film: 1 }, app({ do: 'intro', value: 1250 }), wait(900)]), MW('clean'), '320-start-mwing.png', 'The start-up animation, halfway up'],
    ['start-slant', slant({ rpm: 0, speed: 0, gear: 0, stage: 'P' }, {}, [wait(1200), { film: 1 }, app({ do: 'intro', value: 1250 }), wait(900)]), Object.assign({}, SL), '321-start-slant.png', 'The start-up animation, halfway up'],
    ['start-gallery', gallery({ rpm: 0, speed: 0, gear: 0, stage: 'P' }, {}, [wait(1200), { film: 1 }, app({ do: 'intro', value: 1250 }), wait(900)]), GL('media'), '322-start-gallery.png', 'The start-up animation, halfway up'],
    ['start-id8drive', id8drive({ rpm: 0, speed: 0, gear: 0, stage: 'P' }, {}, [wait(1200), { film: 1 }, app({ do: 'intro', value: 1250 }), wait(900)]), DL('media'), '323-start-id8drive.png', 'The start-up animation, halfway up'],
    ['start-msport', msport({ rpm: 0, speed: 0, gear: 0, stage: 'P' }, {}, [wait(1200), { film: 1 }, app({ do: 'intro', value: 1250 }), wait(900)]), ML('gear'), '324-start-msport.png', 'The start-up animation, halfway up'],
    ['mwing-to-apex', mwing({ rpm: 2100, speed: 68, gear: 5 }, {}, [set('modeSport', 'apex'), wait(3000)]), { showing: true, design: 'apex' }, null, 'iD8 Road View goes, Apex comes'],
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
    ['speed-lost', [{ action: 'lose', value: 'speed', on: true }, wait(6500)], { showing: false, reason: 'nospeed' }, null, 'Vehicle speed lost: a dash, then released: BMW\'s speedometer shows'],
    ['rpm-lost', [{ action: 'lose', value: 'rpm', on: true }, wait(7000)], { showing: false, reason: 'norpm' }, null, 'Engine speed lost: released'],
    ['mode-lost', [{ action: 'lose', value: 'mode', on: true }, wait(1500)], { showing: true }, null, 'Drive-mode signal lost: the last value is kept'],
    ['bmw-holds-panel', [{ action: 'fault', value: 'stock', on: true }, wait(2500)], { showing: false, reason: 'held' }, null, 'BMW takes slot 0x203 (pop-up, speech dialog): the theme waits behind it'],
    ['refuel-mwing', mwing({ rpm: 0, speed: 0, gear: 0, stage: 'P' }, {}, [{ action: 'cc' }, wait(900), app({ do: 'teachRefuel' }), wait(900)]), MW('clean'), '331-refuel-mwing.png', 'BMW says "Refueling possible.": the card comes with it, and BMW\'s own line stands at the foot'],
    ['refuel-slant', slant({ rpm: 0, speed: 0, gear: 0, stage: 'P' }, {}, [{ action: 'cc' }, wait(900), app({ do: 'teachRefuel' }), wait(900)]), Object.assign({}, SL), '332-refuel-slant.png', 'BMW says "Refueling possible.": the card comes with it, and BMW\'s own line stands at the foot'],
    ['refuel-gallery', gallery({ rpm: 0, speed: 0, gear: 0, stage: 'P' }, {}, [{ action: 'cc' }, wait(900), app({ do: 'teachRefuel' }), wait(900)]), GL('media'), '333-refuel-gallery.png', 'BMW says "Refueling possible.": the card comes with it, and BMW\'s own line stands at the foot'],
    ['refuel-id8drive', id8drive({ rpm: 0, speed: 0, gear: 0, stage: 'P' }, {}, [{ action: 'cc' }, wait(900), app({ do: 'teachRefuel' }), wait(900)]), DL('media'), '334-refuel-id8drive.png', 'BMW says "Refueling possible.": the card comes with it, and BMW\'s own line stands at the foot'],
    ['change-to-track', slant({ rpm: 1400, speed: 31, gear: 3 }, {}, [set('hudOn', true), set('hudStyle', 'sport'), wait(2500), { watch: set('modeSport', 'boomerang') }, wait(1500)]), { showing: true, design: 'boomerang' }, '330-change-to-track.png', 'iD8 Sport to iD7 Track with the head-up display on: no moment without a theme'],
    ['bmw-gives-panel-back', [{ action: 'fault', value: 'stock', on: true }, wait(2000), { action: 'fault', value: 'stock', on: false }, wait(900)], { showing: true }, null, 'BMW is done with the panel: the theme is back at once'],
    ['warning-lock', [{ action: 'fault', value: 'lock', on: true }, wait(2000)], { showing: false, reason: 'held' }, null, 'A KOMBI warning lock takes the panel off: Luma waits'],
    ['text-glyphs', [{ action: 'fault', value: 'glyphs', on: true }, wait(1800)], { showing: true }, null, 'The renderer refuses every text layer\'s glyphs once (each in error until its string changes): missing labels, never a reason to give up the theme'],
    ['renderer-restart', [{ action: 'fault', value: 'restart' }, wait(6500)], { showing: true }, null, 'cluster-render restarts: the client reconnects, rebuilds every layer and shows again'],
    ['quarantine', [{ action: 'fault', value: 'quarantine', on: true }, wait(3000)], { showing: false, reason: 'quarantine' }, null, 'Loss-guard quarantine: nothing shown until the next ignition cycle'],
    ['kill-file', [{ action: 'kill', on: true }, wait(2500)], { showing: false, reason: 'kill' }, null, 'DISABLE file in the data folder: connection closed, every layer dropped'],
    ['switched-off', [app({ do: 'set', key: 'enabled', value: false }), wait(1500)], { showing: false, reason: 'off' }, null, 'Luma switched off: BMW cluster at once'],
    ['restore', [app({ do: 'restore' }), wait(1200)], { showing: false, reason: 'restore' }, null, '"BMW display now" on the centre screen'],
    ['demo', [{ action: 'scenario', value: 'parked' }, wait(1500), app({ do: 'demo' }), { action: 'mode', value: 4 }, wait(9000)], { showing: true }, '14-ring-demo.png', 'Parked demo (simulated drive, marked DEMO), shown even in COMFORT'],
    ['test-pattern', [{ action: 'scenario', value: 'parked' }, wait(1500), app({ do: 'test' }), wait(2500)], { showing: true }, '15-test-pattern.png', 'Parked test pattern: grid, hood line (X3 measurement), BMW strip, gear window, seat-belt light'],
    ['watchdog-fade', [{ action: 'scenario', value: 'parked' }, wait(2500), app({ do: 'watchdog' }), wait(3700)], { showing: true }, null, 'System > Watchdog test, parked: re-arming paused, so a KOMBI that plays renderer animations fades the theme out (the app still decides to show)'],
    ['check-control', [{ action: 'cc' }, wait(1200)], { showing: false, reason: 'cc' }, '16-check-control.png', 'A new Check Control message: Luma hides at once, the KOMBI\'s pop-up (drawn under the panel) shows'],
];

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

/** FILM=folder: the start-up animation's pictures, one every 50 ms of it. */
async function film(page, post, name) {
    const dir = process.env.FILM; if (!dir) return; fs.mkdirSync(path.join(dir, name), { recursive: true });
    for (let ms = 0; ms <= 2500; ms += 50) { await post(app({ do: 'intro', value: ms })); await sleep(260); await page.screenshot({ path: path.join(dir, name, String(1000 + ms / 50) + '.jpg'), type: 'jpeg', quality: 92 }); }
}

/** A change of theme: how long it took, and whether the cluster was without one meanwhile. */
async function change(page, name, post) {
    const r = await page.evaluate((m) => new Promise((done) => { const t = performance.now(), was = window.__emu.app.design; let gone = 0, last = t; const id = setInterval(() => { const n = performance.now(), a = window.__emu.app, p = window.__emu.scene && window.__emu.scene.panel; if (!p || p.state !== 'shown') gone += n - last; last = n; if ((a.design !== was && a.showing) || n - t > 15000) { clearInterval(id); done([Math.round(n - t), Math.round(gone), was, a.design]); } }, 20); window.__emu.post(m); }), post);
    console.log('     ' + name + ': ' + r[2] + ' to ' + r[3] + ' in ' + r[0] + ' ms, ' + r[1] + ' of them without a theme');
}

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
    const list = SCENARIOS.concat(HUDS).filter((s) => !words.length || words.some((w) => s[0].indexOf(w) >= 0));
    for (const sc of list) {
        for (const r of reset) { if (r.wait) await sleep(r.wait); else await post(r); }
        // every scenario starts from the theme shown (the one before may have left a back-off or a reconnect)
        await sleep(600);
        const back = await page.waitForFunction(() => window.__emu.app && window.__emu.app.showing && window.__emu.app.design === 'mtrack', null, { timeout: 20000 }).then(() => true, () => false);
        if (!back) fails.push(sc[0] + ': Luma did not show again after the reset');
        await sleep(400);
        for (const st of sc[1]) { if (st.wait) await sleep(st.wait); else if (st.film) await film(page, post, sc[0]); else if (st.watch) await change(page, sc[0], st.watch); else await post(st); }
        const app = await page.evaluate(() => window.__emu.app);
        const scene = await page.evaluate(() => window.__emu.scene && window.__emu.scene.panel);
        const exp = sc[2];
        let ok = !!app && app.showing === exp.showing && (!exp.reason || app.reason === exp.reason) && (!exp.design || app.design === exp.design) && (!exp.page || (app.design === 'vista' ? app.vista : app.design === 'boomerang' ? app.boomerang : app.design === 'apex' ? app.apex : app.design === 'mwing' ? app.mwing : app.design === 'slant' ? app.slant : app.design === 'gallery' ? app.gallery : app.design === 'id8drive' ? app.id8drive : app.design === 'msport' ? app.msport : app.ring).page === exp.page);
        if (!ok) fails.push(sc[0] + ': expected ' + JSON.stringify(exp) + ', app says ' + JSON.stringify(app && { showing: app.showing, reason: app.reason, text: app.text, design: app.design, ring: app.ring, apex: app.apex, boomerang: app.boomerang, renderer: app.renderer }));
        if (exp.hud && !(app && app.hud && app.hud.why === exp.hud)) { ok = false; fails.push(sc[0] + ': the head-up display says ' + JSON.stringify(app && app.hud)); }
        if (sc[3] && exp.hud) {
            await page.goto('http://localhost:' + PORT + '/?only=1&hud=1'); await page.waitForFunction(() => window.__emu.ready, null, { timeout: 20000 }); await sleep(1800);
            await page.screenshot({ path: path.join(OUT, sc[3]), clip: { x: 0, y: 0, width: 800, height: 480 } });
            await page.goto('http://localhost:' + PORT + '/?only=1'); await page.waitForFunction(() => window.__emu.ready, null, { timeout: 20000 });
        } else if (sc[3]) await page.screenshot({ path: path.join(OUT, sc[3]) });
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
