# What is verified, and the parked car test

**Neither design has run in a car as part of Luma.** What they stand on has: M Track 0.3.0's engine, guards and cluster-render
transport showed on a G21 (December 20), and Meridian ran in an X5. Everything marked *emulator* was tested on a computer with the
app built as the Store builds it, against a stand-in for cluster-render and simulated signals.

## Horizon

On its bench (`npm run bench:test`, Node 8.16.2) its checks pass inside Luma. Parked, before the first drive:

- The Store builds and installs Luma with the extra signals. A signal service the car lacks is left out.
- BMW's warning lamps show over Horizon, and BMW's gear letter and drive mode show through its opening (x 1190-1450, y 660-720).
- *Horizon* on the center screen: which kinds of values the car sends, and the phone's map.
- **Plug-in hybrid:** with the engine off, in ELECTRIC, the design stays and says READY. If it leaves as soon as the car rolls, with
  "No current engine speed", the car sends no engine speed then: report it.
- Switch between a Horizon mode and a Ring mode: BMW's gauges show for a moment in between.

## Matrix

| Area | Emulator / tests | Needs the car |
|---|---|---|
| Package build (kit `build.py`, RHMI screens, manifest, signals) | built and parsed; flags match those other installed apps use | the Store's build on the head unit with its own oap-sdk; installation; the tile |
| Node 8 compatibility | every app file compiled and the whole app run on Node 8.16.2; 123 automated tests on 8.16.2 and 22 | — |
| cluster-render messages (assets, fonts, effect and text layers, uniforms, values, links, animations) | exact message stream checked against the protocol, layer and asset limits, field ranges, refs and frames as the real service checks them, pixel memory (Ring 44 layers of 64, Apex, Vista and iD7 Track fewer) | the real service accepting every message (0.9.0+) |
| Shaders (GLSL ES 1.00) | compiled and drawn in WebGL 1; budgets inside the KOMBI marks (≤ 2 texture reads, ≤ 22 uniform vectors, small fixed loops, under 4,000 tokens) | the KOMBI's GPU compiling them, frame rate, no restarts (cluster-render's loss guard would quarantine) |
| Text layers (distance-field fonts) | laid out as the service does, drawn in WebGL | the service's own SDF text shader on the KOMBI |
| Geometry: 1920 × 720, hood line, BMW gear window, seat-belt light | every layer checked against the X3 measurements; test pattern | **this car's real visible area** (photograph the test pattern) and where BMW's gear letter really sits |
| Telltales above the theme | stand-in drawing only | that BMW's warning lights show over Luma |
| Check Control pop-ups | Luma hides at once on a new message (7 s; 15 s if chosen); `basicList` entries `{ ccmId, activeState }` as BMW's own apps read them | the signal (`CheckControlMaster.basicList`, `KombiInterface_2.newCCMessage`) on this car |
| KOMBI warning lock, BMW taking the panel | Luma hides and backs off | the target states the real service reports |
| Speed / rpm loss | a dash after 1 s / 1.5 s (0.5 s when marked invalid), released 4 s later; getters polled (the emulator sends them only on change) | the car's notification rate and getters |
| Driving modes (FES) | ECO PRO, COMFORT, SPORT, SPORT INDIVIDUAL, SPORT+, ADAPTIVE mapped; defaults as specified | the values this car sends for each mode |
| BC button (stalk bit 0x40, BC page signal) | press, release, long press, other bits, deduplication | that this car sends them (Cockpit+ verified them on its car) |
| BC peek | releases, comes back after its time | the delay until BMW's BC card shows (about 3 s expected) |
| Tyre pressures and temperatures (TPMS, read every 10 s) | decoded (the unit from an inflated tyre, then held; + 40 °C), amber 0.3 bar under the car's target, red under 30 psi, dashes when missing; the emulator answers only the getters | that a G21 answers the getters; the values against BMW's tyre page; how fresh they are while driving |
| Head-up display (target `hud`, 800 × 480) | drawn at its size; hidden for each reason in SAFETY.md; gives its memory back when the cluster needs it; ten scenes | what of it the windscreen shows, BMW's speed and lists over it, the size and place that fit |
| Head-up display, iD8 Road | round BMW's sign and speed as measured on photos; the map asked for (`host` into `hud`), and a refusal of it | BMW's sign and speed inside of the first part, and readable; nothing of BMW's where the gear is (cruise control); the strip's right end; how the thin blue looks by day; whether the renderer takes the map, parked first |
| Head-up display, iD8 Sport | the same strip; blocks, revs and figures inside of what is known of the glass | the last block's upper corner (x 668) and the 8 whole at the right; the small words over the blocks readable |
| Head-up display, Compass: the heading | decoded, turned the short way round, a dash when missing or quiet for 5 s | that the car sends it; **drive east, then west: E and W must not be swapped**; what it does while standing; that it turns with the car after the first corner, and does not drift on a long straight; that it moves smoothly (then this display plays the renderer's animations) |
| Renderer restart, quarantine, kill file, switch-off | all release / recover as designed | — |
| Watchdog (hang fade) | value animation sent; the emulator can play it or not | whether this car's KOMBI plays renderer animations |
| Night dimming | follows `statusDayNightChangeOver` | the signal on this car |
| Centre screen (all 9 pages, touch targets) | drawn by the kit's centre-screen emulator with its GPU renderer | the real HMI; the iDrive knob on the pages needs the Controller gate |
| Startup with the car, settings persistence | kit `autostart` and `data/settings.json` | the platform starting it |

## The parked test (do this first, parked, parking brake on)

You need cluster-render 0.10.0 and Maps on cluster 0.18.0 or newer. Photograph the cluster at each step.

1. **First start.** Open Luma. Home says *Horizon is showing* in COMFORT and SPORT, *Ring is showing* in SPORT+, *BMW display in this
   driving mode* in ECO PRO. If not, System says why.
2. **Signals.** System → Signals: speed, rpm, oil, coolant, mode, stage `P` present. Note what is `missing`.
3. **Test pattern.** *System → Test pattern*. BMW's gear letter must sit in the red box at the bottom right; if not, set
   *Ring → BMW gear letter position*. Check the top corners against the amber hood line.
4. **Changing designs (another drive mode while driving):** the old design stays until the new one is there (BMW's cluster for a moment only to or from
   Horizon, and between Apex and Vista). **Ring (SPORT+).** Gear letter whole, no black box round it, with the ring centered and slid aside; AUTO H and the (P) whole.
5. **In D on the battery** (engine off, foot on the brake): **EV** must show. If BMW's cluster comes back instead, the car sends an
   invalid rpm with the engine off: photograph System → Status. Luma treats an invalid rpm as a lost signal.
6. **Battery %, electric range, power, tires:** compare with BMW's own displays. Dashes: the car does not send that signal.
7. **BC button:** Tires / This Trip. With a CarPlay or Android Auto map: the live map, inside its frame, clear of the ring. End the
   map: Tires / This Trip within a second.
8. **Horizon (SPORT):** the checks above. Switch SPORT ↔ SPORT+ a few times.
   **Apex** (choose it for a mode): the rpm box clear of AUTO H and whole under the dash's edge, the eleven lights whole, the lowest row and the
   letters P R N D M above BMW's bottom row, the odometer against BMW's. *Sport rows*: does G-Force show a number? On a short drive in an
   empty place, with a passenger: braking moves the dot down, a right turn moves it right. If a right turn moves it left, *G dot, swap left and right*.
   **Vista** (choose it for a mode): the right wing's gear and revs clear of the (P), the wings and pills above BMW's bottom row, no line where the
   picture ends. With a map from the phone, photograph all three of *Vista: phone map*: are the phone's own direction cards clear of the wings and
   the pills? If not, *Small* or *Pills moved inward*. With Apple Maps: the next turn over the song page, and none over the map.
   **iD8 Focus** (choose it for a mode): AUTO H and the (P) whole beside the right wing, BMW's gear letter in its gap. With a map from the phone: the car's marker above
   the fade at the foot, nothing that matters under the wings. In a 530e at a stop: READY, which goes as the car moves. Light and hard braking: the needle runs through the zero
   without a jump. A right turn moves the G meter's dot right; if not, *iD7 Track: G meter mirrored*.
   **iD8 Drive** (choose it for a mode): the same, and the speed limit sign as BMW reads it, gone where there is no limit. Trip data beside BMW's own trip page. **First install of 2.25.0:** every
   **iD7 M-Sport** (choose it for a mode): AUTO H, (P) and the gear letter whole; the street and the driving mode clean in their opening; your place on the phone's map not behind the speed or a widget; fuel and oil not cut off by the dash; the ePower needle even through zero; which way the G meter's dot goes. **All designs:** boost with *Boost from the engine computer* on and the engine running; iD8 Sport's setup with its words after a change from iD8 Road View; the record turns evenly and stands when the music is paused.
   setting has its right text and choices; equal texts are stored once since then.
   **Hybrid or petrol** on Automatic: *Settings > Car* must say *Shown as a plug-in hybrid* a few seconds after the start in a 530e.
9. **BMW's messages.** In iD8 Road View, Sport, Focus and Drive and iD7 M-Sport, have BMW show one (opening the fuel flap brings "Refueling possible."): it must stand whole at the foot.
   **Warnings.** In every design: open a door (BMW's warning must show), unbuckle the belt (the telltale must show).
10. **Ways back.** ECO PRO, *BMW display now*, *Luma OFF*: BMW's cluster each time.
11. **Watchdog test** (System): a fade and return after 4 s means this KOMBI would also fade out a hung app.

Only after all of this works parked, try a short drive on an empty road, with a passenger watching the cluster. Never change
settings while driving.

## What to send back

The photos, System → Status, and the app log `data/luma.log` (the MGU Store's log tools or the
community Car Logs app collect it). They decide the next version's geometry and defaults.
