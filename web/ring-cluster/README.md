# Ring cluster

A 1920 × 720 instrument cluster in one HTML file ([index.html](index.html)): Canvas 2D, no dependencies, fonts
embedded, works offline.

## Try it

Open `index.html` in a browser. It starts a simulated drive; any driving control takes over.

| Key | | Key | |
|---|---|---|---|
| `1` `2` `3` | Normal, Eco, Sport (the ring slides) | `B` `G` | hold: electric boost, regeneration |
| `↑` `↓` | hold: throttle, brake | `R` | rev sweep through the redline |
| `←` `→` | hold: corner left, right | `Z` `X` | turn signals |
| `Q` `E` | gear down, up (M1 to M8) | `N` | BC button: opens the BC view, then steps through it |
| `O` | demo drive | `C` | lose the signal (readouts go to `--`) |
| `U` | mph or km/h | `W` | outline BMW's own windows and the hood |
| `H` | hide the controls | `F` | full screen |

Choosing a drive mode returns the gearbox to automatic.

## Where it can run

It needs a screen driven by a browser: Chromium on embedded Linux, in kiosk mode for example. **The factory KOMBI
cannot run it.** That cluster has no browser: it draws only what `cluster-render` sends it as GLSL layers, which is how
`apps/luma` works. Showing this design there means redrawing it with `mt_cluster.js` and `mt_shaders.js`.

It has not been tested in a car. It has no warning lights, so it must not replace the factory cluster on the road.

## Connect the car

Open `index.html?live=1`. The simulator is then never created, and readouts stay at `--` until data comes.

```js
LumaRing.updateTelemetry({
  rpm: 3120, maxRpm: 8000, speedMph: 47.2, gear: 'M3', driveMode: 'SPORT',
  coolantTemp: 92, oilTemp: 101,        // Celsius in; shown in °F, or °C with ?unit=C; ?speed=kmh for metric
  batteryPct: 63, eDriveKw: -18.5,      // + assist, - regeneration
  fuelRange: 287,                       // miles
  gForceX: 0.12, gForceY: -0.30,        // + right, + accelerating
  turnSignalLeft: false, turnSignalRight: true,
  // optional: redlineRpm, fuelPct, outsideTemp, clock, tripMpg, tripMiles, tripMph, odoMiles, tires (shapes: FIELDS in index.html)
});
```

Call `LumaRing.pressBc()` for the BC button. `gear` takes `P R N`, `D` or `S` with or without a number, and `M1` to `M8`.
The G-force fields are accepted but not drawn at present.

Or open `index.html?live=1&ws=ws://127.0.0.1:8099` and send the same object as JSON, one per message.

- Messages may be partial. Resend rpm and speed even when unchanged: without them for 1.5 s and 1 s they read `--`.
- Send `null` for a value the car marks invalid.
- Turn signals are `true` for as long as the indicator is on. The cluster does the blinking.
- The first live message switches the simulator off.
- `maxRpm` sets the scale (rounded up to 1,000). The redline is 81 % of it (6,500 of 8,000) unless `redlineRpm` is sent.
- `CONFIG` at the top of the file holds the power bar's ends (83 and 40 kW), the timings and the flash rate. Check
  these and `redlineRpm` against your own car.

### Signals this repo already knows

| Field | Source in this repo |
|---|---|
| `rpm`, `coolantTemp`, `oilTemp` | `CDS.statusEngineSpeed2`, `CDS.statusEngineTemperature` (`mt_decode.js`) |
| `speedMph` | `Vehicle2.statusCarSpeed2`, km/h × 0.621371 |
| `gear` | `VehicleInformation.statusGearboxDrive` or `DataPowerTrain2`, with `MDrive.dataDisplayGearbox` for S and M |
| `driveMode` | `FES.statusFESVehicleDynamicSwitchHMI`: sport modes to `SPORT`, hybrid and eco to `ECO_HYBRID`, else `COMFORT` |
| `fuelRange` | `KombiIF.statusRangeTankStatus`, km × 0.621371 |
| `gForceX`, `gForceY` | `CDS2` lateral and longitudinal acceleration (`kit/runtime/car.js`); check the signs on the car |
| `tires` | `TPMS.statusTyrePressure`, `statusTyreTemperature` |
| `batteryPct` | `drivingexcitement.Efficiencytainment2.statusChargeOfBatteryHybrid.displayChargingConditionHighVoltageStorage` (other iDrive 7 apps read it as %; one reports a US plug-in hybrid that sends none). Not subscribed in Luma yet |
| `eDriveKw` | no kW signal known. `Efficiencytainment2.statusPowerRelativHybrid` gives electric drive and recuperation **in percent of the most**; other apps get kW only through diagnostic requests, which Luma does not make |
| turn signals | not needed on the KOMBI (BMW's own telltales show); no source confirmed here |

## Drawing

The page has one 1920 × 720 canvas. Each part (ring, pointer, gauges, readouts, shift lights) is painted into an offscreen
picture only when one of its values changes, then composed on black. The gauges are placed from the ring's centre, so
they move with it.
The ring's size and height keep clear of BMW's badge, gear letter, AUTO H and (P) (`W` shows them). There is no CSS blur or `shadowBlur`.
Digits are drawn in equal cells, so numbers cannot jitter. `?fps=30` limits the frame rate.

`node test/run.js ring` tests the adapter, BC view and simulator.
