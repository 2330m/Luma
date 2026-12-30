# Architecture

```
 car (SOME/IP, read-only)            Luma (Node 8 OAP app)                                cluster-render (root service)
 ─────────────────────────           ───────────────────────────────────────────            ─────────────────────────────
 CDS, Vehicle2, FES, KombiIF,  ──▶  mt_signals ─▶ mt_decode ─▶ mt_telemetry                    panel = KOMBI slot 0x203
 Light, CheckControl, ...                                  │                                1920 x 720, over the gauges,
                                                           ▼                                under the telltales
                                     mt_engine ── mt_guard (supervisor) ── show / hide ──▶  layers flushed together,
                                        │   ├─ mt_ring_state (panel, glows, badge, lap)     30 a second
                                        │   ├─ mt_bc (BC button, peek)
                                        │   ├─ mt_modes (design per driving mode)
                                        │   ├─ mt_smooth (spring)
                                        │   └─ mt_meridian + mer_* (Horizon: its own reader and renderer connection)
                                        ▼
                                     mt_ring (pure: uniforms + strings per layer) ──▶ mt_cluster ──▶ cluster_render_client.js ──▶ socket
                                        ▲                                                (diffs)        (MPL-2.0, unmodified)
                                     mt_page + mt_preview (centre screen, MGU App Kit canvas)
```

## Modules (apps/luma)

| File | Role |
|---|---|
| `main.js` | the kit entry: `background()` starts the engine with the car, `start()` adds the centre-screen pages |
| `mt_config.js` | the panel, BMW's windows, warning limits, timings, safety bounds |
| `mt_signals.js` | subscriptions (must match `app.json` signals) and getter polling for speed, rpm and the tyres |
| `mt_decode.js` | raw fields to values (null for invalid) |
| `mt_telemetry.js` | last valid value per signal, with freshness |
| `mt_guard.js` | `blocker()` (priority-ordered release reasons), `Supervisor` (1 s show hold), error guard |
| `mt_modes.js`, `mt_bc.js` | the design each driving mode gets; BC button detection, peek |
| `mt_cluster.js` | the Ring's cluster-render transport: build, diff, show/hide, preload, watchdog, test pattern, events |
| `mt_raster.js` | draws static art into R8 coverage sheets |
| `mt_fonts.js`, `mt_font_*.js` | the distance-field faces of the Ring and the Glass Wing (baked by `tools/bake_font.py`) |
| `mt_engine.js` | ties it together; demo, restore, test pattern, watchdog test, status |
| `mt_page.js`, `mt_preview.js` | the centre-screen app and the Ring's live miniature |
| `mt_ring.js` | the Ring as data: its layers and texts, one frame from the values |
| `mt_ring_state.js` | what the Ring decides: slide-out panel, glows and their flash limit, badge, lap timer |
| `mt_ring_geom.js`, `mt_ring_looks.js`, `mt_ring_shaders.js`, `mt_ring_sheets.js` | the Ring's measures, what of it the driver chooses, effect shaders and static art |
| `mt_meridian.js`, `mer_*.js`, `mer_art/` | Horizon: Meridian's own code, its settings and supervisor side |
| `mt_glass.js`, `mt_glass_state.js`, `mt_glass_geom.js`, `mt_glass_shaders.js`, `mt_glass_cover.js`, `mt_glass_colors.js`, `mt_glass_art.js` | Glass Wing: its layers and art, what its cards and pages say, its measures and shaders, the colors of a cover and of the wings, and the painted parts that never change (baked by `tools/bake_glass.js`: the car reads a picture instead of working out blurs). The song and the next turn come from Horizon's reader (`mt_meridian.js` `lend()`) |
| `mt_apex.js`, `mt_apex_state.js`, `mt_apex_geom.js`, `mt_apex_shaders.js` | Apex: its layers and sheets, what its rows and pages say, its measures and shaders. It borrows the Glass Wing's signals, pages (`Pages`), badge and cover colors |
| `mt_vista.js`, `mt_vista_state.js`, `mt_vista_geom.js`, `mt_vista_shaders.js`, `mt_vista_art.js` | Vista: its layers, sheets and the painted dusk; its choices, pages and warnings; its measures and the map's places; its shaders; the car from above (baked by `tools/bake_vista.js` from `tools/vista/car.svg`). It borrows Apex's signals and the Glass Wing's pages, badge and cover colors |
| `mt_brackets.js`, `mt_brackets_state.js`, `mt_brackets_geom.js`, `mt_brackets_shaders.js` | Brackets: its layers and sheets; its choices, gauges and what goes where so that nothing shows twice; its measures; its shaders. It borrows Vista's signals and car |
| `mt_boomerang.js`, `mt_boomerang_state.js`, `mt_boomerang_geom.js`, `mt_boomerang_shaders.js` | Boomerang: its layers and sheets; its choices, the BC button's steps; its measures; its shaders |
| `mt_redline.js` | the redline setting: where the yellow line, the red and the fuel cut's mark are, for every design |
| `mt_power.js` | plug-in hybrid or petrol: the choice, and which gauge takes an electric one's place |
| `mt_map.js` | whether the app Maps on cluster has a phone map (its local socket, read-only) |
| `mt_smooth.js` | the needle's spring |
| `mt_format.js` | how each readout is written (speed, clock, dashes) |
| `mt_sim.js` | the deterministic drive model (demo and emulator) |
| `mt_probe.js` | Diagnostics → Car signals: reads the head unit's own interface list for names that may carry the speed limit (read-only) |
| `mt_emufeed.js` | emulator only, loaded only when `MTRACK_EMU_FEED` is set |
| `cluster_render_client.js` | cluster-render's own Node client (vendored, unmodified, MPL-2.0) |

## The Ring on the cluster (target `panel`)

| Layer | Kind | What |
|---|---|---|
| bg | effect, whole panel | black level, wing housings, the slide-out panel's lines and car; windows over BMW's gear letter, AUTO H, the (P) light and, on the map page, the hosted map |
| wingL, wingR | effect + R8 sheet | two arc gauges each, their labels and icons, the hybrid's power bar |
| ring | effect + R8 sheet | glow, bezel with 8 notches, dial, red wedge, fuel-cut line, ticks and numerals, needle |
| well | effect + font atlas | speed and gear as distance-field glyph cells, the rule, the badge's plate |
| 39 text layers | text (SDF font) | everything else that is written |

44 layers (of 64 per client; 45 with the parked test pattern), 4 assets (the font atlas and 3 sheets), 4 shaders. An rpm change
costs one uniform message. The phone's map is hosted from these layers (`host` into `panel`), at 1088 × 480, cropped to the slot.

**Glass Wing** has 54 layers: a ground, the center panel, the two wings (one shader, the right folded onto the left; translucent, so
the hosted map shows through their tips) and 50 text layers. Its sheets are drawn again when the cards change.

**Apex** has 55 layers: a ground, the tachometer (one shader, one sheet for numerals and ticks), the center (one shader for its six pages), five small
ones, and 47 text layers. Of its sheets only the rows' labels change with the settings (`artKeys`), so another row draws and sends 126 kB, not everything.
The power flow's moving dashes are one uniform (`Engine._flow`): the rest of the view is not made again. The acceleration (`mt_signals.LATER`) is
subscribed only once a row shows it, because the car sends it many times a second.

**Vista** has 56 layers: a ground (the sky, the painted dusk, the cover's light, the map's window), the center, two wings (one shader, the right one folded
onto the left), the arch, the speed limit's sign, the next turn with the pager, the pills, and 48 text layers. It asks for the phone's map in the size
`luma/wide` (Horizon's), so it uses the newer client; `MeridianCore.lend().wide` says when the large picture is there, and the map moves to the place made
for it. The right wing can show another row than the chosen one (a warning), so its view is made before its sheet is drawn.

**Brackets** has 63 layers: a ground (on the map's page four strips round the map instead, so that nothing is drawn over it), the center, the two brackets (one shader,
mirrored), a group of gauges at each side, the speed limit's sign (two places), the pager, the boxes, and 49 text layers. Rpm and speed are one uniform each. The six shapes
are in the one shader (`u_boom`, `u_look`; the forged one's three edges are curves over y, `FORGED`); what stands beside them has its place in `PLACES`.

**Hybrid or petrol:** a design asks its settings reader for `_petrol` (`Engine.petrol()`), and the engine leaves the electric values out of a petrol car's
snapshot. `_electric` is the app's own note that the car has sent an electric value; like `_merCruise` it has no row.

**Ready ahead:** while the car stands, `Engine._prepare` draws what the other designs of the driving modes need (fonts, pictures, sheets), one step twice a
second. Sheets are kept for the next connection (`mt_cluster.js`, `drawn`). A head unit that takes over 250 ms for a step does no more of them.

Only one design is connected at a time: when a driving mode asks for the other, the first one's connection closes (its layers go
at once) and the other's opens. Horizon's layers and shaders are Meridian's own (`mer_theme.js`, `mer_shaders.js`). It
uses all 64 layers a client may have, so a hybrid's range and charge are written on the mileage's layer; the bolt and the percent sign its lettering
lacked are drawn into `mer_art/atlas.json` by `tools/bake_horizon_battery.py`.

## Safety flow

Every tick (33 ms while showing, 250 ms otherwise) the engine builds the supervisor state (settings, kill file,
error guard, renderer link and target, Check Control, signal freshness, demo/parked, BC peek, driving-mode theme)
and `mt_guard.blocker()` returns the first reason to stay off. Hiding is immediate and atomic; showing waits for
1 s of all-clear. Off, kill file and error trip close the connection (the service drops everything at once).

## Rendering budget

The KOMBI renders the scene itself; Luma sends uniforms when values change, at most at cluster-render's tick
(30 a second). Motion is smoothed in the app (a critically damped spring at 30 updates a second), because the
G01's KOMBI was seen not to play renderer animations. Shaders stay far under the marks seen on cars (bimmer-lab's
shader budget: 32 texture reads, ~8k inlined tokens, ~22 uniform vectors with long loops on a G21).
