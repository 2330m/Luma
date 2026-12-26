<p align="center"><img src="apps/luma/icon.png" width="96" alt="Luma icon"></p>

<h1 align="center">Luma</h1>

<p align="center"><b>A digital instrument cluster for BMW iDrive 7 in the layout of the M cluster. Based on <a href="https://github.com/markwwd/BMW-Apps">M Track</a> by markwwd.</b><br>
An MGU Store app for the KOMBI4 live-cockpit cluster (1920 × 720), built for a G21 320d.</p>

> **On a G30 5 Series** (or any car other than the G21 it was built on): untested. Try it parked first, with the parked test in [docs/VERIFICATION.md](docs/VERIFICATION.md).

<p align="center"><img src="screenshots/01-sport-pull.png" width="100%" alt="Luma in SPORT during a pull in 3rd gear"></p>

> **Development build for bench testing.** The TRACK revision has been rendered on Mesa with simulated values. It still needs verification on a parked car. Read [docs/VERIFICATION.md](docs/VERIFICATION.md) and [docs/SAFETY.md](docs/SAFETY.md) before installation.

## Two designs

Each driving mode picks one of them, or BMW's own cluster (*Driving modes* on the center screen). ECO PRO keeps BMW's by default, as the way back at a button:

- **Luma**, the M layout, described below. Default in SPORT, SPORT INDIVIDUAL and SPORT+.
- **Horizon**, the phone's map across the screen. Default in
  COMFORT and ADAPTIVE, and so in a plug-in hybrid's HYBRID, ELECTRIC and BATTERY CONTROL.

![Horizon inside Luma: route, no route, before the phone connects, over the limit with cruise control, a call, a cold engine](screenshots/horizon-states.png)

*From the test bench, with an invented map and invented songs.*

Horizon shows the phone's map, speed with the limit and the next one, cruise control, revs with a limit while the oil is
cold, range, fuel use, temperatures, the next turn with its lanes, the song with its cover, calls, tires and doors, the
volume, and a welcome and goodbye light. Its switches and units (US by default) are under *Horizon* on the center screen.
The map needs [Maps on cluster](https://github.com/robertnisipeanu/idrive-apps), which the Store installs with Luma.

**Before you drive with Horizon:** set *Fuel tank size* to your car's. Its red zone is fixed at 6,500 rpm. It has run in one
car so far, an X5 xDrive40i, and inside Luma in none. Luma's own rules stand over it: moving without a current speed or
engine speed, BMW's gauges come back.

`npm run bench` drives Horizon on a computer with a pretend car and phone, at http://localhost:8078.

Horizon is based on [Meridian](https://github.com/Drake1804/meridian-cluster) by Drake1804 (GPL-3.0-or-later).

## What it shows

Luma follows the layout of BMW's own M cluster, the "large bracket" view of the G80 M3 and G82 M4, traced
from photos of the real cluster ([docs/DESIGN.md](docs/DESIGN.md)) and redrawn by Luma's own shaders:

- **Two rev brackets**, mirror images either side of the centre: a dark glass band with a bright outer contour
  that bends outward at mid-scale, ticks running in from the outer edge, the numerals on the centre's side
  (0 to 6 on the diesel scale, 0 2 4 6 8 on a petrol one), the amber and red zones glowing along the outer edge,
  and **the red pointer bar** riding the rpm with a metallic sweep below and red grid above. **OFF** beside the right bracket when the
  engine is off.
- **The gear** in large white figures, its shifter letter beside it, and **three setup bars** to its right (BMW
  shows its shift setting there; Luma shows how sporty the driving mode is). A rule with brighter ends under it.
- **The speed in km/h**, with an optional smaller **mph** line. Set Second speed line to Off for the single-speed layout.
- **Tyre pressures and temperatures** (bar, °C) at the upper left; a tyre well under the car's own target
  pressure turns amber. Or two readouts of your choice instead.
- **Drive overview** shows drive mode, transmission, oil temperature and fuel on the G21. Press BC to see the trip average. Disable the overview in BC widgets to start on trip average.
- **The odometer** over a hairline, then the **Luma BC panel** (a two-line title and two values), paged with the
  car's own BC button.
- The **fuel gauge** (lower left) and **engine oil temperature gauge** (lower right) have thin silver scales,
  flat lower ends, red pointers and a silver fill. The oil scale runs from 50 to 150 °C. The fuel pump turns
  amber in reserve. A missing reading hides the corresponding pointer.
- **Range, clock and outside temperature** along the bottom, BMW's gear letter left uncovered there.
- **Shift lights** across the top, dark until they light: amber to red from the outside in, all red at the shift
  point (flashing), the gear turns red.
- **The driving mode** in the Luma bottom strip, and **DEMO** whenever simulated values are shown.
- **The car's own badge** above the gear: Luma draws no badge; it leaves a window open where the car draws its own
  (on a G21 with the M Sport cluster, its M mark), as it does for BMW's gear letter. Position and on/off in Appearance.
- **BMW's AUTO H and parking brake** at the top right, through a second window: the car's own indicators.

### Engine off, in P

![Ignition on, engine off](screenshots/19-engine-off.png)

The state of the M3 reference photo: both pointers at 0, OFF beside the right bracket. The [offline fixture](test/track_reference.js)
for the 2021 M3 Competition photo (individual engine, damper, steering and brake settings) is used by the tests only;
the G21 uses its own RPM profile, selector, drive mode and telemetry. The grey "CAR BADGE" box is the emulator's
stand-in for the car's own badge, seen through Luma's window.

### G21 BC page

![G21 with a BC page](screenshots/06-bc-page-range.png)

These frames are the app itself drawing through the emulated cluster-render at 1920 × 720, with simulated inputs; every scenario is in [screenshots/REPORT.md](screenshots/REPORT.md).

## Diesel and petrol

The engine type comes from the car (`Vehicle2.statusVehiclePartType`), or you set it.

| | Diesel (default) | Petrol |
|---|---|---|
| Scale | 0-6,000 rpm | 0-8,000 rpm |
| Amber / red from | 4,200 / 5,000 | 5,500 / 6,500 |
| Shift lights | 3,000 to 4,400 | 4,200 to 6,100 |
| Cold engine | 3,000 rpm limit under 30 °C oil, rising to the redline at 80 °C | 4,000 under 30 °C, redline at 90 °C |

Every value is adjustable on the RPM and Shift lights pages. The diesel numbers are typical B47 values: match them
to your own tachometer. The cold-engine indication appears only with a valid oil temperature.

## The BC menu

The KOMBI itself hides BMW's BC card (slot 0x200) whenever an app draws over the whole cluster, so it cannot show
next to a full theme. Luma offers its **own BC panel**, paged by the BC button (default), or a **BC peek** that
steps aside for a few seconds after a press so BMW's own card shows. Either way, the button keeps doing what it
always does: Luma only reads it. The investigation and its limits are in [docs/BC-MENU.md](docs/BC-MENU.md).

## Driving modes

Each mode chooses Luma, Horizon or BMW's cluster. By default ECO PRO shows BMW's cluster, COMFORT and ADAPTIVE show Horizon; SPORT,
SPORT INDIVIDUAL and SPORT+ show Luma. **BMW display now** on the centre screen restores BMW's cluster at once,
until you resume or change mode.

## Safety in one paragraph

BMW's warning lights stay above the theme, and the KOMBI takes the theme off for its own warnings. Luma gives
way at once to each new Check Control message, to a missing speed (1 s) or rpm (1.5 s), to renderer errors or a
quarantine, to its own errors, and to a `DISABLE` file in its data folder. It shows `--` for anything the car does
not send and never invents values. It is read-only: no coding, no diagnostics, no firmware changes. Details:
[docs/SAFETY.md](docs/SAFETY.md).

## The centre-screen app

<p align="center"><img src="screenshots/centre/home.png" width="100%" alt="Luma Home on the centre screen"></p>

Home, Theme preview (a live miniature), Appearance, RPM, Shift lights, BC widgets, Driving modes, Diagnostics
(the decision and its reason, renderer state, every signal, a test pattern and a watchdog test for the car),
and About. Use touch, or the iDrive knob (with the optional Controller gate; every setting is also in the kit's
All settings list). Parked only: **Play demo** (a simulated diesel drive, marked DEMO) and the **test pattern**.

| RPM | BC widgets | Driving modes |
|---|---|---|
| ![RPM](screenshots/centre/rpm.png) | ![BC](screenshots/centre/bc.png) | ![Modes](screenshots/centre/modes.png) |

## Install

In the MGU Store, add the source `robertnisipeanu/idrive-apps` and install **cluster-render** (0.10.0 or newer).
Then add the source `2330m/Luma` on its branch **`main`** (where every update goes) and install **Luma**. Open it once, parked, and follow the parked test.
Update, remove and recovery are covered in [docs/INSTALL.md](docs/INSTALL.md).

## For developers

```sh
npm install && npx playwright install chromium   # Playwright, for screenshots only
npm test                                         # 99 unit and integration tests (also on Node 8.16.2)
npm run emu                                      # cluster http://localhost:8090, centre screen http://localhost:8077
npm run shots                                    # 36 scenarios with expected decisions, screenshots/
npm run build                                    # the Store's build, locally (inspection only: a placeholder SDK)
```

| Path | |
|---|---|
| [`apps/luma`](apps/luma) | the app: `app.json`, `main.js`, modules `mt_*.js` ([docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)) |
| [`emulator`](emulator) | stand-in cluster-render, simulated signals, the WebGL cluster page, scenario runner ([docs/EMULATOR.md](docs/EMULATOR.md)) |
| [`test`](test) | dependency-free tests, Node 8 and current Node |
| [`kit`](kit) | the MGU App Kit (MIT), vendored; `kit/tools/build.py` also packs `cluster-map-layouts.json` and names the app's license ([kit/NOTICE.md](kit/NOTICE.md)) |
| [`tools`](tools) | `bake_font.py` (glyph atlases), `luma_icon.py` (the icon), font sources |
| [`docs`](docs) | research, BC menu, safety, verification, install, emulator, architecture |
| `mgu-repo.json` | how the Store builds the app (repo tree, the kit's `build.py`) |

The head unit builds the app with its own BMW SDK. No BMW code is in this repository, and nothing deploys to a
car automatically.

## Licence and credits

Luma as a whole is **GPL-3.0-or-later** ([LICENSES/GPL-3.0.txt](LICENSES/GPL-3.0.txt)), because it contains Meridian, Copyright (C) 2026 Drake1804.
Its other own code, a renamed copy of M Track by markwwd, stays available under MIT (`LICENSE`). It also includes the MGU App Kit (MIT), the cluster-render Node client (MPL-2.0) and glyph
atlases rendered from Saira and Saira Semi Condensed (SIL OFL 1.1). It is built on the work of robertnisipeanu
(cluster-render, MGU Store), cauliflowermossgrape (MGU App Kit), bimmer-lab, pinguinooo and Hyperionism:
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Luma is unofficial and has no affiliation with BMW AG. BMW, iDrive, M and M3 are BMW trademarks. Luma draws no badge: the one above the gear is the car's own, seen through a window. Always follow the car's own warnings and set up the app while parked.
