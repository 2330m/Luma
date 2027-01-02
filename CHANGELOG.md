# Changelog

## Luma 2.36.0, test bench (2027-01-02)

- **New widget for the BC button in iD8 Focus and iD8 Drive, "Range prediction":** a white sedan on a road that climbs away from it, after its owner's photos of BMW's own. Over the gate across the road stands the range the car itself sends; nothing is added to it. Nearer: a hybrid's electric range with its charge, otherwise how far it goes until the tank's reserve. Farther: a full tank at the same consumption, reckoned with the tank size from the settings. Miles or km as the units are set; a quiet dash where the car sends nothing; amber under 15 % of fuel.
- **The sedan is a 3D model of our own** (`tools/model_forecast_car.py`), seen from the same place as BMW's car, without any make's sign.
- **Drawn ahead, once:** car, road and gate are pictures, made in short pieces at a quiet moment and kept on disk; only the numbers change. The mesh is off while this widget stands there, as with the compass.
- **A switch for each of the two themes;** the other themes are untouched.
- **Not yet seen in a car.**

## Luma 2.35.3, test bench (2027-01-02)

- **The compass in iD8 Focus and iD8 Drive, after its owner's own drawing:** an arrow of metal with four faces and a shadow, panes of lit glass beside it, a road that comes softly out of the dark; its lines fade only in the distance and have a light shadow at the near end.
- **The mesh is off while the compass stands there,** and back with the next widget.
- **Drawn ahead, once:** the road, the panes and the arrow are a picture, made in short pieces at a quiet moment and kept on disk. Only the letters and the marks are drawn while the car turns.
- **Not yet seen in a car.**

## Luma 2.35.2, test bench (2027-01-02)

- **The compass in iD8 Focus and iD8 Drive, after a close photo of BMW's:** a level tape in two panels that leave the arrow's place open, a line of light along their foot, a mark every 9 degrees and long ones at the points, letters all alike, a soft light on the road, a slimmer arrow.
- **It stands on the floor of the gauges:** the road's lines end at the gauges' feet in iD8 Drive and at the wings' lower corners in iD8 Focus, where it is also larger.
- **Not yet seen in a car.**

## Luma 2.35.1, test bench (2027-01-02)

- **The compass in iD8 Focus and iD8 Drive, drawn again after it was seen in the car:** wider and lower, as large as BMW's beside the gauges; larger letters, all nearly as bright; a solid dark road, so that no mesh stands behind them; a mark every 5 degrees; a darker silver arrow.
- The car sends its heading: seen on the road with 2.35.0. **The new drawing: not yet seen in a car.**

## Luma 2.35.0, test bench (2027-01-01)

- **A new style for the head-up display: iD8 Wing HUD.** Two wings that fill toward red tips with the revs, or with ePower while the engine is off; between them the speed in Luma's unit, over it the driving mode. *HUD: wings show* keeps one of the two. BMW's own speed and sign stay beside it.
- **A compass in iD8 Focus and iD8 Drive,** in the turn-signal button's round: a road, a tape with the eight points and the car as an arrow. It turns the short way past north; without a heading from the car a dash.
- **iD8 Road View and iD8 Sport, seen in the car:** a low tire's red figure has a dark plate, as it was not to be read on the red stripe; MAX G stands clear of the lower figure; the G meter's red bracket is white.
- **The head-up display and the compass: not yet seen in a car.**

## Luma 2.34.1, test bench (2027-01-01)

- **iD8 Road View: the phone's map goes into the dark in one slope,** dark at the gauges, where the figures stand, and clear in the middle. Before, a round shade stood behind the speed and the gear, like stains on the map.
- **It reaches from one gauge to the other;** it ended before them in a straight cut. For that it is about a fifth larger, and a little more of its top and its foot is cut.
- **Not yet seen in a car.**

## Luma 2.34.0, test bench (2027-01-01)

- **The trip page in iD8 Focus and Drive shows the owner's own car from behind,** cut out of their photo, without its badge, lettering and plate (`tools/trip/car.png`, `tools/bake_trip_car.js`).
- **Another car from above on the tire page of the four iD8 themes:** flat faces and sharp edges, drawn here.
- iD8 Focus and Drive show that page with the car unasked; the outline with a bar at each wheel is still there as *BMW's look*.
- **Not yet seen in a car.**

## Luma 2.33.1, test bench (2027-01-01)

- *Settings > Alerts* says how the refueling card is set up in a 530e: with the car's fuel button, not the flap. Only the text is another.

## Luma 2.33.0, test bench (2027-01-01)

- **A card "Ready to refuel" in iD8 Road View, Sport, Focus and Drive,** as long as BMW says "Refueling possible." (at most 2 minutes). BMW's own line at the foot stays as it was.
- The car gives an app only the number of BMW's messages, not their text, so Luma has to be shown that one once: press the car's fuel button, and when BMW says it press the button in *Settings > Alerts* within 5 minutes. The same button forgets it. The switch for low fuel is this card's too.
- **Fuel tank size goes liter by liter,** from 30 to 90.
- **Not yet seen in a car.**

## Luma 2.32.1, test bench (2027-01-01)

- **iD7 Track comes up sooner, and so does every other theme.** What a theme draws once is kept in the app's data folder (`art`, at most 48 MB) and read back at the next start: on a computer 5 ms in place of 400 for iD7 Track. An update of the app draws it anew, once.
- **The theme that shows goes on, needles and all, while the next one is drawn** (at most 12 seconds). Before, a head unit drew everything after the change and stood still meanwhile.
- **No moment with BMW's gauges between iD7 Track and another theme while the head-up display is on:** the two did not fit into the renderer's memory side by side. The old one now gives back what it no longer needs, and if need be its lights and small gauges. In the emulator from iD8 Sport to iD7 Track: 373 ms without a theme before, none now.
- Standing, the old theme may stay up to 4 seconds until the new one is there; driving, 1 second as before, for its speed stands still then.
- iD7 Track: the artist and the street of a turn are written in the slightly bolder letters of the song's title, which takes a third of its lettering's memory away.
- **Not yet timed in a car.**

## Luma 2.32.0, test bench (2027-01-01)

- **A start-up animation in iD8 Road View, Sport, Focus and Drive and iD7 M-Sport:** the badge, the panels, the lines and the gauges light up out of the dark, the needles run to the top and back, then comes the rest. 2.5 seconds.
- Once per start of the car, with the first theme that shows, and only while the car stands: when it moves, the true picture is there at once. The speed and the gear are the car's own all along; only the needles run. BMW's warnings come first as ever.
- *Settings > Screen* has its switch, and a button that plays it again in a parked car.
- **Not yet seen in a car.**

## Luma 2.31.1, test bench (2027-01-01)

- **The theme is back as soon as BMW is done with the panel.** After a press of the eDRIVE button a 530e stood without it for 2.9 seconds, 2.5 of them a wait of Luma's own. Now the theme stays ready behind BMW's screen, for up to a minute. BMW's own pop-up still shows, and its warnings come first as before. Every theme but Horizon, which keeps its timing.
- **iD7 M-Sport: BMW's driving mode at the foot has room for two lines** (COMFORT above BATTERY C.); the upper one was cut at the top.
- **Not yet seen in a car.**

## Luma 2.31.0, test bench (2027-01-01)

- **Alerts of Luma's own in iD8 Road View, Sport, Focus and Drive,** in the place of the turn card: a tire low on air, hot coolant or oil, little fuel, a road that may be icy. Amber for 8 seconds, once; an engine or oil that is too hot stays in red as long as it is. They wait for a turn, except for those. Only from values the car sends, and beside BMW's own warnings, never in their place.
- **Another driving mode** (HYBRID, ELECTRIC, BATTERY CONTROL, SPORT ...) shows its name on a blue card there. AUTO eDRIVE, MAX eDRIVE and BATTERY CONTROL on a car with an eDRIVE button of its own are in no signal known so far: *Settings > Status > Drive signals* now looks for them too.
- **BMW's messages have a place at the foot of five more themes,** as in iD7 Track: iD8 Road View, Sport, Focus and Drive and iD7 M-Sport stay, and no longer give way for 7 seconds. A message BMW marks red still gets the whole cluster.
- *Settings > Alerts* has a switch for each, and a test alert for a parked car.
- **Not yet seen in a car:** whether BMW's message stands whole in its place in each of the five.

## Luma 2.30.1, test bench (2027-01-01)

- **Warnings of the redline no longer wait for the needle.** The needles run evenly and so are up to a tenth of a second behind the car. iD7 Track's shift lights and their flash, and the gear that turns red in iD8 Road View, Sport, Focus and Drive and iD7 M-Sport, now go by the revs as the car last sent them. In a fast pull on a computer the shift lights came about 70 ms after the car's value before, and with it now.
- **Not yet seen in a car.**

## Luma 2.30.0, test bench (2027-01-01)

- **The app on the center screen is new,** in the colors of BMW's M cars, with four sections in place of six: *Home* (what shows, and every driving mode with its theme), *Themes* (one large picture at a time, its color beside it; *Use this theme* puts it in one mode, several or all), *HUD* (its seven styles as pictures) and *Settings* (with *Status* and *Signals*, before under *System*). No setting is gone: what is seldom needed stands under *More*.
- **Its pictures are blueprints** of every theme, each of its colors and every HUD style, made from the emulator's pictures (`tools/bake_blueprints.py`). They are unpacked off the main thread, so that the gauges never wait for them.
- **Vista and iD7 Track move as evenly as the newer themes:** 30 times a second instead of about 19, from one value of the car to the next. Like those they are now up to a tenth of a second behind it. In Vista only the arc is sent for it, no longer the whole picture.
- **Less work in iD8 Road View, Sport, Focus and Drive and iD7 M-Sport:** the car's values are checked once a picture, not three to five times. On a computer iD7 M-Sport takes a quarter of the processor time it took, iD8 Focus and iD8 Drive about a quarter to a third less.
- **Fixed: iD7 Track's shift lights** could come late or stay on: the picture was not made anew when only the revs had changed.
- **Fixed in the kit:** a picture on an app's page stayed blank after any slanted shape (`kit/runtime/renderd.js`).
- `test/fuzz.js` runs every theme and the app under random values, settings and presses, and looks for faults and for pictures that are out of date. `emulator/app_shots.js` draws the app's pages without a browser.
- **Not yet seen in a car.**

## Luma 2.29.1, test bench (2027-01-01)

- **Setup in iD8 Road View, Sport, Focus and Drive:** every step shows; the one it stands at has the color (red in Road View and Sport, the chosen color in Focus and Drive), those below it are white, those above it faint. The tires' row stays white.
- SPORT stands at the second step and SPORT PLUS at the third; both filled all three before.
- **Not yet seen in a car.**

## Luma 2.29.0, test bench (2027-01-01)

- **A fifth color, Royal blue: Alpina,** for iD8 Focus and iD8 Drive (Color on either's page), after its owner's own color table: royal blue glass, a cyan-blue glow, a navy floor. In the Sport modes its light turns emerald green. The other four colors are as they were.
- **iD8 Road View, Setup:** the steps lean and the last one is red, as BMW draws them; faint until the row is full. The tires' row stays white, where red would read as a warning. BMW's separate settings for engine, dampers, steering and brakes are still in no signal known.
- **Not yet seen in a car.**

## Luma 2.28.0, test bench (2027-01-01)

- **A tenth design, iD7 M-Sport** (Themes > iD7 M-Sport; no driving mode has it by default), after its owner's own drawing of BMW's M display: two thin white arcs on black with red needles, the speed in both units, the gear, fuel and oil outside. In a plug-in hybrid the right arc shows the electric power while the engine stands.
- **Its phone map** lies between two dark blades and fades into black at the top, into the trim and behind words; the shadow is drawn once. *Pure black* takes the blades away. **Inside the right arc** the BC button steps through the gear, media, trip data, engine, sport, G meter, tires, setup and nothing.
- The street and the driving mode at its foot are BMW's own, seen through an opening. Torque and kilowatts are in no signal known so far: electric power and boost stand there.
- **A record in a cover's place, in every design that shows a song:** it turns while the music plays, in the design's own color. A phone that never says it is paused may leave it turning.
- **Boost from the engine computer now works in every design.** iD8 Road View, iD8 Sport, iD8 Focus and iD8 Drive never asked for it, and Apex only with boost among its rows.
- **iD8 Sport: setup without its words** (seen in a 530e). Most likely the display had no room for the last text layers while one design took over from another, and they stayed away for good. They are made again now, in every design.
- **iD8 Sport:** the figures stand over their bars, the units in one column. **iD8 Road View:** the stripe behind the M is blue and red and ends at the blue line.
- **In a petrol car** the electric widgets are gone from the BC button, and with *Petrol* chosen from the settings too.
- On a computer without a graphics card a picture of iD7 M-Sport takes about 44 ms, of iD8 Focus about the same. **Not yet seen in a car** (docs/VERIFICATION.md).

## Luma 2.27.0, test bench (2027-01-01)

- **Head-up display: a seventh style, iD8 Sport** (HUD > Style), after its owner's own drawing. Eight slanted blocks light up in yellow over the last 2,000 rpm before the redline; at it all are red and flash. Under them the revs on a red bar with a white edge, 0 to 8, the nearest figure white, the scale red from the redline that is set. At the foot iD8 Road's strip round BMW's own speed limit sign and speed, with the gear large: number and letter, in manual the number alone.
- The two places of your choice stand over the blocks, in small letters. The phone's map has no room in it: that is iD8 Road's.
- The other six styles are as they were. **Not yet seen in a car** (docs/VERIFICATION.md).

## Luma 2.26.0, test bench (2027-01-01)

- **Head-up display: a sixth style, iD8 Road** (HUD > Style), after its owner's own drawing: a blue line over a strip with slanted cuts. BMW's own speed limit sign and speed stand in its first part and stay BMW's, so sign and unit are the car's; the gear stands large in the second. Near the redline the line turns yellow, at it red, and it flashes; without *Rpm line* it stays blue. The two places of your choice stand over the line. Its size is given by BMW's figures; its place can be moved.
- **The phone's map over the line** (*Phone map in iD8 Road*, off as delivered), while the cluster does not show it: there is one map, and the cluster has it first. Whether the car's renderer puts it there is not known; if it refuses, the place stays free, and *System > Status > HUD* says so.
- The other five styles are as they were. **iD8 Road has not yet been seen in a car** (docs/VERIFICATION.md).

## Luma 2.25.0, test bench (2027-01-01)

- **A ninth design, iD8 Drive** (Themes > iD8 Drive; no driving mode has it by default), after its owner's own picture: two open wings, the speed large outside of the left one and the gear outside of the right one. In a plug-in hybrid the right scale shows the electric motor's power in percent while the engine stands, with the charging under its zero, and the revs with the redline while it runs; *Right scale* fixes it to one of them. At the foot: battery, clock, the speed limit the car reads, outside temperature and range. Between the wings is what iD8 Focus has.
- **Four colors for iD8 Focus and iD8 Drive** (*Color*): bronze, red, blue and teal, named Personal, Sport, Efficient and Relax. Warnings, the redline and the tires' green are the same in each. The color is a setting; it does not follow the driving mode. iD8 Focus's bronze is a little different from before.
- **A G meter of their own for these two,** after photos of BMW's: four brackets, a glowing mesh, the largest pull each way. The other designs keep theirs.
- **Trip data, a new page for both:** average consumption, distance and average speed of the car's own trip computer.
- **No widget, a page of iD8 Drive:** the speed in the middle, and then not outside.
- **The page's name** stands at the foot for 3 seconds after the BC button in these two.
- **The settings' texts are stored once each.** A head unit takes 1,024 of them, and with a ninth design there were more; now there are about 700. This changes how the app is built (kit/NOTICE.md), so look through the settings after the first install.
- On a computer without a graphics card a picture of iD8 Drive takes about 34 ms, of iD8 Focus about 41 as before. **Not yet seen in a car** (docs/VERIFICATION.md).

## Luma 2.24.0, test bench (2027-01-01)

- **An eighth design, iD8 Focus** (Themes > iD8 Focus; no driving mode has it by default), after its owner's own drawing: two wings of dark glass with a warm bronze light, the speed large on the left one and the gear on the right one, each with its scale along the outside. Between them the song with its cover, the phone's map, or iD8 Road View's engine, sport, G meter, tires and setup, in bronze and silver. The BC button steps through them.
- **eDrive in a plug-in hybrid:** while the engine stands the right scale shows the electric motor's power in percent, with READY at a stop and the charging under its zero; while it runs, the revs with the redline. *Right scale* fixes it to one of them.
- **The tires as BMW shows them,** a bar at each wheel in its warning's color; *Tires* has the car from above with the temperatures instead.
- **One switch for its units:** mph, °F and psi, or km/h, °C and bar, also for mileage, range and boost. Or each as it is under *Settings > Units and clock*.
- At the foot: fuel, range, clock, mileage, outside temperature, and the battery's charge (in a petrol car the coolant's temperature). It does not show the speed limit or the driving mode.
- On a computer without a graphics card a picture takes about 41 ms, about as long as iD8 Road View's. Its art is made only if a driving mode uses it. **Not yet seen in a car:** check the phone's map between the wings, which way the G meter's dot goes, and that AUTO H and the (P) show whole (docs/VERIFICATION.md).
- The entries below say Boomerang again where 2.23.0 had written iD7 Track by mistake.

## Luma 2.23.0, test bench (2027-01-01)

- **Boomerang is now called iD7 Track.** Settings already made stay.
- **A seventh design, iD8 Sport** (Themes > iD8 Sport; no driving mode has it by default), after its owner's own drawing. Everything leans. The gear stands very large over the speed, the revs on a red bar at the right, 0 to 8, with oil temperature and fuel on a small bar each. In the red the gear turns red, and the speed turns amber well over the limit the car reads.
- **Its left pane** has four bars: boost, coolant, electric power (green while it charges) and the battery; in a petrol car oil and average mpg in place of the last two. The BC button steps through them, the phone's map in the shape of the pane, and iD8 Road View's G meter, tires, setup and media. Each but the bars can be switched off.
- **A turn card for iD8 Sport and iD8 Road View:** arrow, distance, street and up to four lanes. It comes over a widget about a third of a mile before a street and a mile before an exit, and goes after the turn. *Turn card* has it over the phone's map too, for the whole route, or never. Apple Maps tells the car its turns; Waze does not, it shows them in its own map. Where the car does not say which way, there is a dot and not a guessed arrow.
- On a computer without a graphics card iD8 Sport takes 23 to 27 ms a picture, iD8 Road View about 36. Its art is made only if a driving mode uses it, and only the bars and the revs are drawn 30 times a second.
- The car does not say whether two or four wheels drive, so the plate says Hybrid, Electric, Engine or Charging. **Not yet seen in a car.**

## Luma 2.22.0, test bench (2027-01-01)

- **M-Wing is now called iD8 Road View**, and is drawn anew after photos of BMW's own look: scale, shapes, shading, blue glass at both sides, a driver's M in place of Luma's sign. Settings already made stay.
- **Six widgets for its center:** Engine (boost, coolant), Sport (electric power, boost), G meter (with the largest pull each way since Luma started), Tires, Setup (driving mode, gearbox, engine, tires) and Media. The BC button steps through them, the phone's map and the M; each can be switched off. Only the center changes, nothing round it. Torque, horsepower and BMW's separate drive settings are in no signal known so far, so they are not shown.
- **Needles that move evenly:** between two values of the car the speed, the revs and the G meter's dot run on 30 times a second, never past what the car said.
- **Less work for the cluster:** the glass is worked out once, and each place is drawn once. On the same computer a picture takes 37 to 43 ms instead of 67. Its art is made only if a driving mode uses it.
- BMW's strip at the foot is covered but for the gear letter, with the clock, range and outside temperature in the design's own figures (can be switched off). **Not yet seen in a car.** Check the G meter's direction first; *Boomerang: G meter mirrored* turns it round here too.

## Luma 2.21.0, test bench (2026-12-31)

- **A sixth design, M-Wing** (Themes > M-Wing; no driving mode has it by default). The speed on a blue gauge at the left, the revs on a red one at the right, both bent like the edge of a wing. Speed and gear stand large between them, the speed in km/h too, fuel and oil temperature on a small bar each. In the middle is Luma's sign or the phone's live map, and the BC button changes between them.
- **The redline setting counts for it:** a yellow and a red line along the scale, red numbers, a white mark at the fuel cut, and the gear turns red. The speed turns red well over the limit the car reads.
- The plate at the foot says the driving mode and, in a plug-in hybrid, what drives. The car does not say whether two or four wheels do, so neither does Luma.
- Its top is lower than in the drawing it was made from, and the rev scale ends before BMW's AUTO H: the dash's edge would have hidden 200, 8 and the units. **Not yet seen in a car.**
- **Themes** shows six pictures; the way to *Driving modes* is at the left.

## Luma 2.20.17, test bench (2026-12-31)

- **Head-up display: a fifth style, Angle** (HUD > Style). Two gauges with cut corners face each other: the revs left in amber, eDrive right in blue, green while it charges, and the gear between them. With the engine off the left one shows the battery's charge, and the revs again as soon as it starts. It is kept as clean as BMW's own: no figures along the scales, one small one in each gauge. The two places of your choice stand side by side under it. It is made for hybrids: a car that sends no electric power gets a dash at the right.
- **Blades redrawn.** On a windshield its soft light and clear glass were only haze, and its pale colors looked alike. Now everything is whole with hard edges and no glow, no line is thinner than two pixels, and the colors are far from each other: bright blue as far as the revs go, dark blue beyond, yellow, red. At the redline all of it turns red. The shift blocks are taller, outlines until they light. The figures along the scale are gone; the revs stand between the blades.
- **Angle and Blades have the detail of a machined part:** marks cut into the bands, a bright edge and a darker face, a slim second line, and light that grows towards the needle. The gear has a frame of its own: yellow from 500 before the redline, whole and red at it.
- **Compass** is drawn by the same rules. All three have the cleaner lettering, and the gear reads D5.

## Luma 2.20.16, test bench (2026-12-31)

- **Compass moves on every picture the head-up display draws.** Until now Luma sent each place of the compass, and the drawing service passes on 30 a second at most. Now it sends a short movement and the renderer plays it by itself, as Horizon's needles do. A car whose display plays no animations goes on as before.
- **Steadier movement everywhere.** The time a tick took was added to the pause after it, so there were fewer than 30 a second, unevenly. It is now part of the pause.

## Luma 2.20.15, test bench (2026-12-31)

- **Compass turns smoothly and at once.** The car says where it points only about once a second, in steps of 1.4 degrees, and the compass jumped after it. Now it moves with how fast the car turns (`CDS2.statusYawVelocityVehicle`, read-only, many times a second), and the heading only puts it right on a straight. It is drawn 30 times a second instead of 20, in steps of a tenth of a degree.
- Luma uses the turning only once the first corner of a drive has shown which way round the car counts it. Until then, and in a car that does not send it, the compass glides from heading to heading.

## Luma 2.20.14, test bench (2026-12-31)

- **Head-up display: two more styles, Blades and Compass** (HUD > Style; Line stays the default). In Blades the revs fill two blades from their tips to the middle, with the shift blocks in a bar under them. In Compass they run along a tray, and over it the points of the compass turn past an arrow that stands for the car. Both are drawn as light in glass: clear at the far edge, bright at the near one, with a glow. With the color White, Blades is icy blue-white, and Compass has warm white letters, a coral line and teal marks. All other HUD settings go for both, as for the Arc.
- **One more signal is read, for Compass alone:** the car's heading (`GPSData.GPSPositionExtendedCAN`). There is no position in it, and Luma asks for none. A car that lacks it, or sends none for 5 s on the road, gets a dash and no points. **Not yet checked in a car:** compare it with a real compass first (docs/VERIFICATION.md).

## Luma 2.20.13, test bench (2026-12-31)

- **Boomerang's carbon weave can be seen again**, at the same overall shade.

## Luma 2.20.12, test bench (2026-12-31)

- **Boomerang's brackets are darker again**: the filled part under the needle, the glow along the edges and the tails, beside BMW's own on photos by day and by night.
- **The fill color is the boomerangs' alone**: the fuel and oil gauges in the corners stay grey, and still turn amber or red when something is wrong.

## Luma 2.20.11, test bench (2026-12-31)

- **Head-up display: a second style, Arc** (HUD > Style; Line stays the default). The revs run along a bow with eight shift blocks over it and the gear in the middle under it. With the color White the band is ice blue, then slate, amber and red. All other HUD settings go for both styles; BMW's own speed and speed limit stay where they are.

## Luma 2.20.10, test bench (2026-12-31)

- **Ring, slid aside: no black box in it any more.** It is BMW's own, drawn over every theme at x 1420 to 1612 on some of its pages, so it cannot be painted over: the ring now ends before it. The left gauges move over with it, so the map and Tires / This Trip are as large as before.
- **Boomerang's brackets are darker where they are not filled**, as BMW has them; the light along their edges stays.

## Luma 2.20.9, test bench (2026-12-31)

- **The phone's map at the right fills the whole wing too.** Its corner then lies over BMW's AUTO H, which is covered while the map is there; the parking brake's sign stays open. With the map at the left both show.
- **Boomerang's grey wings are much darker**, their pattern is hardly there and the line round them fainter: on photos of the car's screen they were too light and too busy, and the picture looked washed out.

## Luma 2.20.8, test bench (2026-12-31)

- **BMW's messages in Boomerang**, such as "Refueling possible.", stand at the foot under a line, and the theme stays; before, BMW's whole cluster came back for 7 seconds. **Red warnings still get all of it.**
  Boomerang > Layout > *BMW's messages at the foot* switches it off.

## Luma 2.20.7, test bench (2026-12-31)

- **The map at the left fills the whole wing**, as wide as the right one. At the right it still ends before BMW's own signs.
- **The pattern in the wings' glass** is soft dots near the edge, as BMW's, no longer a net of lines.

## Luma 2.20.6, test bench (2026-12-31)

- **Boomerang's layout is BMW's**, measured on two photos laid over each other: the brackets stand 35 px further apart at each side, the widgets moved outward with them, and the speed limit sign sits on the wing's lower line.
- **The scale's marks are as far apart along the curve** as BMW's; the needle, the yellow and the red line follow. The eDrive gauge keeps its even scale.
- **The brackets** have whiter edges, a lighter, smoother grey with only a little carbon in it, and a taller red glow with a fine net.

## Luma 2.20.5, test bench (2026-12-31)

- **BMW's cluster no longer comes back at every hiccup.** Speed or revs missing for longer than their limit are a dash for up to 4 seconds (never an old number), and only then does Luma leave; an engine that is off says so
  once, and that is no reason to leave any more. The fade that runs out if Luma stands still holds 2.5 s instead of 0.9 s. One error alone hides nothing, three do. A Check Control message that BMW has just shown does not
  take the cluster again within 10 minutes. **New ones still do**, and so does BMW when it needs the screen.
- **System > Status > BMW took over** says why and when BMW's cluster last came back.
- **Boomerang's widgets no longer swap by themselves.** A map that drops out keeps its wing ("waiting") for up to 2 minutes, and must be back for 3 s before it is drawn again; stray page changes in BMW's cluster no longer add up to a press of the BC button.
- **Boomerang's wings** are drawn after photos of BMW's own, within a pixel or two: the outline, the shade of the glass, its fine square grid, the thin line round it and the wide shadow beside the bracket. Drawn ahead, as before.

## Luma 2.20.4, test bench (2026-12-30)

- **Boost from the engine computer** (new, Settings > Car, off as delivered): for a car that sends none, as a 530e, which answers "no value" every time. It reads the pressure from the engine's unit, only while a gauge
  shows boost, and can do nothing but read. Not seen in a car yet; *System > Status > Boost* says what the unit answers. This is the first diagnostic request in Luma: docs/SAFETY.md.
- **The next turn on Boomerang's map** is a slimmer card at its very top. **No speed limit sign on the map** when it is at the left.

## Luma 2.20.3, test bench (2026-12-30)

- **The head-up display is no longer cut off** at its left and at the blocks' tops: measured on a photo of 2.20.2 on the glass, it stands 47 px further right, a little lower, and is 5 % smaller.
- **The next turn on Boomerang's map is at its foot,** behind the car, where it hides neither the route nor the street's name; the speed limit makes room beside it.

## Luma 2.20.2, test bench (2026-12-30)

- **The phone's map no longer hangs on "waiting for the phone".** It did whenever another widget had been in the map's place first: the renderer says that a map is live only when that changes, and Luma waited to be
  told again. The simulator told it again each time, which hid this; it now keeps to the renderer's rule. A map that was refused once is asked for again after ten seconds. *System > Status* has a line **Phone map**.
- **Boomerang beside photos of BMW's own cluster at night:** neutral grays in place of bluish ones, wider and lighter letters in the widgets, white kept for the gear, the speed and the scales' numbers, a red light
  over the needle as strong as BMW's, the tires a sixth smaller with a darker car, and a G meter with BMW's broad light arcs, a larger ring and a larger dot.
- **The head-up display is 43 % larger and its middle 34 px further right:** measured on two photos of a 530e's windscreen with BMW's speed limit sign as the ruler. Another size keeps the middle and the gear's
  place over BMW's speed. The gear's number is larger beside its letter, and brighter. The next turn at its right is about twice as large as before, with a
  larger arrow. The settings for size and place start again at 100 %, 0 and 0, as they are counted from the new place.

## Luma 2.20.1, test bench (2026-12-30)

- **Boost:** Luma now asks the car for it when no good value has come (it only asked again after a first one, so a car that sends none by itself showed a dash for ever). The same for the oil, the coolant and the fuel.
- **Boost in a car set to psi** was read as bar and shown about 45 % too high: the car's own unit is heard now.
- *System > Status* has a line **Boost**: what the car sends, as it comes.

## Luma 2.20.0, test bench (2026-12-30)

- **Luma on the head-up display** (new, off as delivered; *HUD* on the center screen): an rpm line that climbs and runs level, eight blocks over it that fill over the last 2,000 rpm before your
  redline, and the gear. BMW's speed and speed limit stay where they are. It goes with every design and with BMW's own cluster.
- **Mix it as you like:** the line, the blocks and the gear each by itself, a color, two places at the right (next turn, battery, electric power, oil, coolant, boost, fuel, range, lowest tire), a
  warning of a low tire or hot oil, when it shows, its size and its place.
- **It never costs the cluster anything:** a connection of its own; BMW's lists there go first; where the renderer has no room for both, or after three faults, the head-up display is what goes.
- **Boomerang's widgets are larger and nearer to the brackets,** measured on a photo of BMW's look beside one of Luma: 12 % larger, icons, figures and lines alike.
- **Boomerang calmer where BMW's is:** measured against BMW's own strip in both photos, Luma's lines, gray fill, scale bars and corner gauges were up to two thirds brighter. They are darker now, the
  frame full only at its bend; the numbers were right and stay.
- **The song's cover is half as large again,** with the title, the artist and the time under it.
- The head-up display has only been seen in the simulator. What a 530e's windscreen shows of it is still to be measured, hence the settings for size and place.

## Luma 2.19.2, test bench (2026-12-30)

- **Darker glass and a darker empty boomerang:** measured on two photos of the same night in the same 530e, one of Luma and one of BMW's look; 2.19.1's even glass would have looked grayer than BMW's.

## Luma 2.19.1, test bench (2026-12-30)

- **Boomerang's wings follow BMW's line more closely,** measured on a sharper photo: fuller at the outer side, tighter corners. The glass is one even dark gray up to its edge, a little darker at the
  foot, and falls softly into the bracket's shadow; the outline is equally faint all the way round. The phone's map has the same shape.

## Luma 2.19.0, test bench (2026-12-30)

- **The BC button keeps to one side of Boomerang:** the right one, or the left one if that is chosen. What the other side shows is passed over, so nothing changes there and nothing flickers.
- **Luma is back sooner after BMW had the cluster:** after a new message 7 seconds instead of 15 (*Safety > Check Control messages* has the longer one), and once the message has gone again, but never
  before 4; after a menu of BMW's 2.5 seconds instead of 10, unless it takes the panel again at once. Then the design comes in 0.4 seconds instead of 1.
- **The next turn over the phone's map** stands inside the wing, larger: the distance over the street, a larger arrow.
- **Battery and electric power have a blue icon** in the scales and the battery bar. *Over the gear* has *Blank* for its empty choice (it was called *Nothing*).
- **A number that turns red or amber does so in the car too:** in a 530e a low tire's figure stayed gray and *TIRE LOW* white, because lettering that already stood there kept its first color. Its fade
  is now ended before a new color is sent, in every design. The simulator never showed the fault, so the car has to confirm it.
- **Boomerang's wings have BMW's outline,** measured on a photo: steeper sides, the lower corners further out, a thin faint line all the way round.
- **Lighter lettering in Boomerang:** the wide figures, and all widgets' numbers and words, have thinner strokes; tires, trip and drive setup are a little smaller.

## Luma 2.18.0, test bench (2026-12-30)

- **The phone's map that is not there yet:** its wing says *Phone map, waiting for the phone* over bands of light in the boomerang's color, for two minutes; then another widget takes the place until
  a phone sends one (*Layout > Until the phone's map is there*). A phone that has gone gives its place away at once, as before.
- **BMW's message at the start stays whole:** a cleaner strip covers its middle only 25 seconds after the start, as BMW says there that a service is due.
- **Boomerang less bright and gray, after photos of it beside BMW's look in the same 530e:** the wings are nearly black glass, lit only by the bracket, and their edge fades out instead of framing
  them, the boomerang's shadow on them is long and soft; the album cover behind a song is darker and keeps its colors; the silver bracket is slimmer with a clear highlight, the light under it softer; the face is smooth and cool while it is empty,
  the carbon comes out where it fills. The foot of the scale is one short red bar.
- **New wide figures:** the scales, the gear and the speed stand in lettering drawn for Luma (`tools/luma_wide.py`), broad with square openings. The widgets' numbers, units and icons are smaller.
- **Manual gear as BMW shows it:** the number alone, large (*4*, not *4M*), unless *Gear* is set to one size.
- The line between the gear and the speed has slanted ends. All of it is drawn beforehand, like the rest.
- Seen in the simulator only so far, not in a car.

## Luma 2.17.1, test bench (2026-12-30)

- **The cleanest strip hides all of BMW's electric range:** a piece of its blue plug stood beside the outside temperature (measured on a photo of a 530e).

## Luma 2.17.0, test bench (2026-12-30)

- **Every widget of Boomerang but the map as BMW draws it,** after photos of BMW's own: thin bars with a deeper lit part that hangs from them, the G meter's four arcs and broad inner ones, the
  wheel, the turbocharger, the drive setup with only the chosen step lit. The lettering is Archivo now, narrow, which is near to BMW's (BMW's own is not free to use).
- **A battery bar,** BMW's single line: the electric power now, the average use as a mark on the bar, a thin part that fills blue while braking charges the battery, its charge and its range. A
  petrol car does not have it.
- **The gear as BMW writes it: 6D,** the number small before the letter; or the number only in S and M; or D6 as before (*Layout > Gear number*).
- **The G meter up to 1.2 g** (*Gauges > G meter up to*), or 0.6 g as before. **Two bars at the right instead of three** (*Gauges > Bars at the right*).
- The line at the foot of Boomerang's page says what the BC button changes now, and where to choose it.
- **Less work while driving:** a sensor's last digits no longer make a new picture that looks like the one before. In a simulated drive with jittering sensors Boomerang makes 40 to 75 % fewer of
  them, and the app needs 9 to 40 % less time a tick, depending on the widgets.
- Fixed: a test of the map feed that failed on a busy computer.
- Not in a car yet.

## Luma 2.16.1, test bench (2026-12-30)

- **No white mark on Boomerang's redline wire any more** (it stood at the 6,500 rpm fuel cut): on the wire it looked like a fault. The shift lights flash just before it.

## Luma 2.16.0, test bench (2026-12-30)

- **The redline on Boomerang is a wire,** after a photo of BMW's: round and glossy, yellow, then red, in the place of the thin silver line, with a dark gap to the rail. The eDrive gauge's blue and
  grey are the same wire.
- **More of it is drawn ahead:** the wire's shape is in the bracket's picture as well, so the shader no longer works out any of the bracket's curves. A test keeps it so: new looks belong into the
  pictures, not into what is drawn in every frame.
  In the simulator, four rounds in turn: 2.12.2 draws a frame in 20.7 ms, this version in 15.6 ms, with the shift lights lit in 16.0.
- Not in a car yet.

## Luma 2.15.1, test bench (2026-12-30)

- **Boomerang's silver rail is one unbroken bar.** It was made of plates that stepped outward at each tick, which looked like it jumped. The ticks now grow out of it with a rounded root.
- Measured in the simulator, five rounds each in turn: 2.12.2 draws a frame in 20.1 ms, 2.15.0 in 15.1 ms, with the shift lights lit in 15.9, in pure black in 13.9.

## Luma 2.15.0, test bench (2026-12-30)

- **Boomerang in pure black** (*Colors > Pure black, no glass wings*): only the gauges, on true black. Off by default. The phone's map keeps its wing.
- **A cleaner strip at the foot** (*Layout > BMW's bottom strip*): everything, as before; no street name and no driving mode; or only fuel range, clock, gear and outside temperature. The gear
  letter stays open, as BMW draws a black box over a theme that covers it; telltales are drawn over the panel and always show.
- Not in a car yet.

## Luma 2.14.0, test bench (2026-12-29)

- **Boomerang's ribbon folds into its tails** in one piece, after a close photo of BMW's: over the 8 the rail runs out into a thin blade; at the foot it goes round the heel, along under the 0
  and up again behind it, with the ribbon turned over a sharp fold.
- **Carbon that fills up:** the weave is a real twill, in the empty part and in the fill's color, and shows in the needle's light as well.
- **The needle is a round bar** with a lit crest and a shadow on the face.
- **Shift lights over the gear:** seven yellow slats from each end, from 1,400 rpm under the redline that is set, a red middle from the redline on; they flash near the fuel cut. They take the
  place over the gear only while they are lit (*Layout > Shift lights over the gear*).
- Not in a car yet.

## Luma 2.13.0, test bench (2026-12-29)

- **Boomerang draws faster:** what stands still (the brackets' carbon, folds, ticks and edges, the wings' glass, the corner gauges' lines and words) is worked out once in the app and sent as
  pictures; the cluster's graphics only add the fill, the needles and the shift marks. In the simulator a bracket takes about half the time it did, a wing about a fifth less. A new color or
  redline draws nothing again. The pictures are some 3 MB more to send when the design first opens. The ticks and the needle also stand up to half a pixel truer: the old shader rounded the scale.
- **The brackets have depth, after a close photo of BMW's:** the silver rail is metal, made of plates that step outward at each tick with a dark cut between them; the ticks are blades that grow
  out of it; at the foot it turns one clean corner and closes flat under the 0. The boomerang's face is a channel lit along both its sides, its folds are edges with light on one side, and three
  slots lie near the 8. The bracket's shadow on the wing follows its shape, and the glass beside it is lit, so that it is seen (*Colors > Shadows on the glass* turns it off).
- Not in a car yet.

## Luma 2.12.2, test bench (2026-12-29)

- **Boomerang closer to BMW's own, after a photo:** the tails are drawn anew (a blade of glass that the white edge runs out into at the top, another behind the 0), a pool of light with two
  mirrored legs lies on the floor under each foot, the brackets throw a shadow on the wings' glass and the numbers on what lies under them, and three bars stand beside the gear. They show how
  sharp the driving mode sets the car: one in ECO PRO, two in COMFORT and ADAPTIVE, three in the SPORT modes; none while the car sends no mode.
- **The driving mode's name over the gear is gone:** BMW's strip has it already. The place is yours (*Layout > Over the gear*): a small emblem of Luma's own in the boomerang's color, LUMA,
  electric or engine, the fuel range, the clock, the driving mode as before, or nothing. *Range and clock at the foot* has a switch of its own.
- **Colors of your own** (*Themes > Boomerang > Colors*): the wings in seven colors or the boomerang's own; the light on the floor in the boomerang's color, white or off; the shadows, the tails
  and the bars each with a switch.
- Not in a car yet.

## Luma 2.12.1, test bench (2026-12-29)

- **Boomerang for a plug-in hybrid** (*Themes > Boomerang > Look > Left bracket > eDrive power*): the left bracket works as BMW's own eDrive gauge. From 0, a quarter of the way up, blue climbs
  with the electric motor's power and goes down while braking charges the battery, 0 to 100 % each way; the right bracket keeps the engine's revs. The values are the car's own for its eDrive
  gauge. A petrol car keeps the revs at both sides.
- Not in a car yet.

## Luma 2.12.0, test bench (2026-12-29)

- **The app on the center screen is new.** Five sections instead of ten: Home with the theme of the driving mode you are in a tap away, Themes with a picture of each, Driving modes as one table,
  Settings and System. Larger rows, a minus and a plus for numbers, a sentence where a name alone does not say enough.
- **Boomerang's widgets can be switched off,** each by itself (*Themes > Boomerang > Widgets*), and put at a side with one tap. One that is off shows nowhere, and the BC button passes it over.
- **Boomerang is quicker.** One message moves both brackets, in the same frame, where it took two; when only the revs change nothing else is made or compared; the widgets' art is drawn ahead
  while the car stands and kept, so that the BC button only has to send it; and the ground is in parts, plain black where there is nothing else.
- **Glass Wing and Brackets are gone,** with their settings, pages and pictures. Five designs are left: Ring, Apex, Vista, Boomerang and Horizon. A driving mode that had one of the two gets what
  it has by default (COMFORT, SPORT and ADAPTIVE Horizon, SPORT INDIVIDUAL and SPORT+ Ring, ECO PRO BMW's cluster), and *One theme for every mode* goes back to off. The other designs look and
  work as before.
- Not in a car yet.

## Luma 2.11.2, test bench (2026-12-29)

- **Boomerang is drawn again on the scale of BMW's own M view,** after photos of the car: larger brackets and corner gauges, a small gear and speed between them, wide figures and narrow lettering
  as BMW's own look (Saira and Barlow Semi Condensed, both under the Open Font License).
- **The brackets are solid now:** a white edge, a dark groove behind it with the yellow and red shift marks, and a broad face of carbon with a sheen, folds where it bends and a bright inner
  edge. It fills with a satin grey up to a full red needle. The arms are as wide as BMW's (they were 10 to 13 % slimmer), the numbers larger and closer.
- **Quieter, like a factory cluster:** a fine weave instead of a coarse one, blunt ticks instead of spikes, one flat red, see-through satin fills with fine seams in the corner gauges, and a
  proper car between the tires.
- **Its widgets** look like BMW's: slanted scales with a red pointer (three on the right), tires with their temperatures, the G meter, the trip computer, and a new one, *Vehicle setup* (driving
  mode, gear stage, engine and tires; only what the car says). The song's cover lies on the whole wing like a shadow. The phone's map covers the whole wing.
- **The BC button** reaches every page and every widget in every design, and *Display > BC button controls* chooses what it works on: the center page or right widget, the left widget, both in
  turn, the theme, a look at BMW's cluster, or nothing.
- **What you choose is what shows,** in every design. Where two places may not show the same, the other one takes what this one had, instead of the choice being quietly replaced.
- **Horizon's map is lighter.** It asked the phone for a picture of 1632 x 656, twice the pixels of the phone's own 1088 x 480, and more than the cluster gets smoothly. It now takes the phone's
  own and draws it larger, at up to 30 pictures a second instead of 20. *Horizon: phone map size* has the sharpest and the full-width picture too.
- *Diagnostics > Drive signals* lists which signals for damper, steering, brake, torque and power the car offers. Nothing is shown from them yet.
- Not in a car yet.

## Luma 2.11.1, test bench (2026-12-29)

- **Boomerang's corner gauges are drawn anew, after two photos of BMW's own:** a double line with notches, a bar at each end and in the middle (red where the tank is nearly empty or the oil too
  hot, blue where it is cold), the fill set in from the line and brightest under the needle, a needle that glows at its outer end, larger numbers and icons. The fill's and the needle's color are
  still yours to choose.
- Not in a car yet.

## Luma 2.11.0, test bench (2026-12-29)

On the branch `test-bench` only.

- **The phone's map no longer freezes and then turns into BMW's map,** in every design. When the phone's pictures stop while its connection stands, Maps on cluster keeps the last
  picture for up to a minute, then takes it off, and still says that there is a map: Luma's window stayed open, onto BMW's own. Luma now asks the cluster renderer what it really draws. A map
  that stands still for 6 s while the car moves, or that is no longer drawn, closes its window: another page shows, the map is asked for anew, and it comes back once it moves.
- **A smoother phone map.** Luma held it to 15 pictures a second; a phone sends 15 to 21, so some were dropped unevenly. While a page shows it, it now gets up to 30 (Horizon's large picture 20).
  *Display > Phone map: how smooth* goes back to 20 or 15 if the gauges lag.
- **Boomerang, a seventh, simple design:** two carbon brackets that fill with the revs, the gear over the speed between them, one widget at each side and a gauge in each lower corner. It has
  its own page of settings: at each side two scales of your choice, the tires, the G meter, this trip, four more values, the song, the phone's map with the next turn, or nothing, never the same
  at both; the two corners; revs or speed on the left bracket; gear or speed large; the fill's and the needle's color; figures beside the scales; the red foot, the speed limit, and what stands
  at the top and the foot. The BC button changes the right widget. 8 layers and few, short shaders: the lightest of the designs drawn by Luma itself.
- **A redline of your own** (*Display > Redline*, 4,500 to 6,750 rpm, 6,000 as before): the red, the shift lights, the figures' colors, Ring's glows and the flash all move with it, in every
  design, and **a yellow line stands in the 500 rpm before it** in every design. The white line at 6,500 stays where the engine cuts its fuel, as long as it lies over the red.
- **BMW's strip at the bottom:** a piece of a bright line of BMW's cluster stood over the driving mode and the gear (seen on a photo of a 530e); Luma's window there now begins under it, in
  every design. The black over the strip ends 2 px higher, where BMW's letters begin.
- **One theme for every mode** (*Driving modes*, the first row).
- **A changed theme is always taken:** a part that the cluster refuses is made anew on a new connection, not only after a restart; a driving mode that is missing for a moment changes nothing.
- **No BMW cluster between two widgets:** changed art is drawn a piece at a time while the safety fade is held off, and one ground stays until the next is there.
- **The BC button gives every page its turn,** also when one of them (a map nobody sends) could not come.
- **Less sent to the cluster:** running digits are written ten times a second at most, needles, speed and gear at once as before; the safety fade is renewed every 0.3 s instead of 0.2 s.
- **Values that stop coming** (oil, coolant, boost, tires, fuel) are asked for, and become a dash if a car that answers such questions stays silent.
- **Brackets, the track page with the forged shape:** a grey fill with a white line and a red needle, a little brighter from 4,500 to 6,000 revs, and the same on the two corner gauges; slim slanted
  scales; the tires round a small car; a finer G meter with its two figures; the phone's map in the left or the right wing with the next turn, never in both.
- **Every value is held to the range it can have;** what is no number is a dash.
- Not in a car yet.

## Luma 2.10.1 (2026-12-29)

- **The track page with the forged brackets:** both brackets show the revs, with their numbers along the inner edge; the limit's sign stands under the bars, and in the g meter's place are the
  four tires with their pressures and temperatures. The other shapes keep their own scale of revs in the middle.
- **The track page's two sides are yours to choose** (*Track page, left* and *right*): the two bars, battery and E-Power, or trip and average; the tires, the g meter, four more values, or
  E-Power. The song's box is on that page now, too.
- **Shift marks on the forged brackets,** in the groove beside the spine: two yellow dashes from 5,500 revs, red from 6,000. They light up as they are reached; on the track page they flash
  from 6,400, just below the cut.
- **Deeper blacks:** darker wings, boxes and plate.
- Not in a car yet.

## Luma 2.10.0 (2026-12-29)

- **Brackets, forged: the new default shape.** A silver spine with spikes on a carbon body, in the groove beside it the light for speed and revs, red at the foot; a wing of dark glass
  with a silver edge behind each side's gauges, and a double silver line with ticks round the two corner gauges. The spikes are a scale: every 20 mph and every 1,000 revs. The speed and
  the revs stand nearer to the middle. The other five shapes are still under *Brackets: shape*.
- **A track page** (every shape; the BC button, or *Brackets: center*): the gear and the speed large in the middle, the revs at both sides with a tick every 100, red from 6,000.
- Not in a car yet.

## Luma 2.9.5 (2026-12-29)

- **Brackets in carbon, the new default:** a woven body with silver notches, a strip of light for speed and revs along the inner side, a fine scale with a pointer inside of it, blue light
  on the left and red on the right, and a plate behind the page's name. The other four shapes are still under *Brackets: shape*.
- **More to read, in every shape:** the two bars have marks and a white pointer; the ranges' box shows how full the battery and the tank are; the song's box how far the song is; the four
  tire pressures stand as the wheels do.
- **SPORT keeps your color** and names the mode in red. *Brackets: amber in Sport modes* brings the amber back.
- Not in a car yet.

## Luma 2.9.4 (2026-12-29)

- **Brackets shows what stands open:** a door, the trunk or the hood is named in red at the top on every page, and shown in red on the car (the car's and the tires' page). It is the
  signal Horizon already reads; if the car does not send it, nothing shows. BMW's own message for an open door still comes first.
- **The chevrons are chevrons now:** they stand along the inner edge of the curve and light up as they are passed.
- Not in a car yet.

## Luma 2.9.3 (2026-12-29)

- **Brackets: the G meter says what its rings are,** 0.4 and 0.8 g. The scale no longer changes in a harder corner: the dot stops at the edge, the figure under it goes on.
- **A fourth shape, *Curved, plain*:** the curve without the marks. The one with chevrons stays the default.
- Not in a car yet.

## Luma 2.9.2 (2026-12-29)

- **Brackets has a third shape, curved with chevrons:** one smooth thick curve at each side, a slanted mark every 10 mph and 500 revs, no numerals. It is the default now; the boomerang and
  the round one with teeth are still under *Brackets: shape*.
- Not in a car yet.

## Luma 2.9.1 (2026-12-29)

- **Brackets has a second shape, the boomerang:** two slim angled arms with the scales outside of them, instead of round brackets with teeth. It is the default now; *Brackets: shape* on its
  page changes back. More of the phone's map shows between them. The bars, the gear, the dial and the song's box moved a little to make room.
- Not in a car yet.

## Luma 2.9.0 (2026-12-28)

- **A sixth design, Brackets:** speed and revs on two heavy chrome brackets with teeth that light up as they are passed, between them the car, the phone's map (at its own size), the song or
  the tires on the BC button. Four gauges, two boxes, the dial at the right and the color are yours to choose; amber in SPORT modes. For any driving mode; none has it by default.
- Its g meter's values are asked for only while the meter shows, because the car sends them many times a second.
- Nothing else changed. Not in a car yet.

## Luma 2.8.3 (2026-12-27)

- **The phone's map no longer slows the gauges.** The map is a video, and it shares one link to the cluster with the gauges. Since 2.8.1 it was sent all the time in Glass Wing, Apex and
  Vista, also on pages that do not show it. Now it is hidden 12 s after its page is left (about one picture a second instead of up to 30), and while it shows it
  takes at most 15 pictures a second, in the Ring too. Horizon is as before.
- **Fewer animations sent:** only speed, gear and rpm have their safety fade renewed every 1.5 s, the other texts every 7 s.
- **Diagnostics has *Speed* and *Link*:** how often Luma really draws in the car, its longest gap, how often the car sends rpm and speed, and what the link to the cluster carries.
- Not in a car yet.

## Luma 2.8.2 (2026-12-26)

- **The two dark boxes at the upper right** (the room for BMW's AUTO H and PARK) are gone in every design: the ground round them is pure black.
- **Vista's map, sharper and lighter:** by default it is now drawn at the phone's own size, pixel for pixel, and melts into black round it. The larger ones are still there
  under *Vista: phone map*.
- **BMW's signs:** *Full width* laid the phone's map over AUTO H and PARK: it ends before them now. Horizon covered both signs: it leaves them open, like the other designs.
  The Ring now leaves BMW's driving mode at the bottom whole too, while it stands in the middle.
- **Faster, all designs:** the backgrounds take less work to draw, and a standing cluster sends about 40 % fewer messages.
- **The needle keeps up when you accelerate:** it now moves with the engine instead of trailing behind it (about 40 % less delay), and never passes what the car sent.
  If the cluster falls behind, old pictures are skipped, so a delay cannot build up.
- **Fewer handovers to BMW's cluster:** one bad speed or rpm value, or an rpm of 0 that is not repeated while driving on electricity, no longer takes Luma away; after a real gap it is back in
  0.4 s instead of 1 s. From one design to another the old one stays until the new one is there (not to or from Horizon, nor between Glass Wing and Vista: the
  cluster has no room for both). Warnings and Check Control messages still bring BMW's cluster at once, and a speed signal that stops does after 1 s.
- **No flash of BMW's own cluster** when the head unit is busy for a moment: the safety fade waits 0.9 s instead of 0.45 s. It still works if Luma hangs, and speed is still taken away
  when the car stops sending it.
- Not in a car yet.

## Luma 2.8.1 (2026-12-26)

- **Fixed after the first photos from a car** (2.7.0 and 2.8.0 in a 530e, parked):
  - **Opening the Glass Wing's or Vista's page stopped Luma, and with one of them chosen for a driving mode the center screen stayed empty after the next start** until the
    app was removed and installed again. The small picture there asked the car's canvas for something it does not have. The picture is drawn another way, and a fault on
    the center screen can no longer take a design off the cluster or leave the page empty.
  - Apex's numerals and lines stood slanted, so did the ones on Vista's arch, and the Ring's right wing was blurred: art whose width is no multiple of four arrives shifted on this cluster.
  - BMW's driving mode at the bottom ("COMFORT / BATTERY C.") was cut in the Glass Wing, Apex and Horizon.
  - **Deeper black:** the grounds of the Ring, Glass Wing, Apex and Vista are black instead of dark gray, and *Black level* is 0 (set once, also where 4 was saved).
  - **Vista's right wing** went back to temperatures and tires whenever a tire was under 30 psi, whatever you had chosen. Only oil or coolant that is too hot does that now.
  - An empty battery shows its charge alone, no dash for the range that the car then does not send.
- **Vista is quicker, and BMW's cluster no longer flashes up:** the phone's map stays there behind the other pages (also in the Glass Wing and Apex) and is there at once
  when you come back. It asked the phone for a larger picture each time: now only with *Sharper phone map* on. On the map's page nothing is drawn over the map any more except its
  edges, the painted sky is read instead of worked out, and a song's cover is sent with the song, not when its page opens.
- **Center screen:** all five designs have the same page: settings in two columns, a live picture and buttons in the same places. Horizon has a picture too; its
  units are under *Display*.
- 2.8.1 has not been in a car yet.

## Luma 2.8.0 (2026-12-26)

- **Vista**, a fifth design, chosen per driving mode: the phone's map, the song, the tires, this trip or a quiet view of the dusk over the whole width, with
  the speed on one wing of dark glass and, on the other, one arch for electric power and revs. You choose the center, what stands on both wings, the pill on the
  right, six colors, how the phone's map fills the view, where the next turn may stand, and more. No driving mode has it by default.
- **Plug-in hybrid or petrol, for every design:** *Hybrid or petrol* on each design's page and under *Display*. *Automatic* finds out from the car. In a petrol
  car the electric gauges, cards and rows give their places to others; your own choices stay saved. Horizon had nothing electric at all: in a hybrid it now
  shows the battery's charge and the electric range where the mileage was (*Battery instead of mileage* switches that off).
- **Quicker to another design:** what the other designs of your driving modes need is drawn ahead while the car stands, and is kept. The first change to the
  Glass Wing or the Ring no longer waits for it, nor does coming back.
- **Fixed:** a petrol car's Ring had an empty battery gauge.
- Seen parked in a 530e.

## Luma 2.7.0 (2026-12-26)

- **Changing the driving mode is quicker:** from one design to another BMW's cluster used to show for well over a second. Now it is about half a second (to Horizon a second or two). The
  full one second wait stays at the start and after every warning, lost signal or error.
- **Warnings that were missing:** the Glass Wing never said that the coolant was too hot. Oil or coolant that is too hot while the driver has taken it off the
  cluster now shows anyway: in the Glass Wing under the speed, in Apex (oil) in the first row, in the Ring (coolant) as a badge.
- **The four designs agree:** a tire under 30 psi is red in all of them, boost is in psi, and Horizon's red zone starts at 6,000 rpm instead of 6,500.
- **Fixed:** the Ring's panel, opened for the phone's map, showed the tires for a moment first. The Ring's trip distance has its decimal under 100 miles.
- **Less work and less delay:** the Glass Wing draws in about a fifth less time (software renderer), Horizon's needle follows about 13 % more closely.
- Not tested in a car.

## Luma 2.6.0 (2026-12-26)

- **Apex**, a fourth design, chosen per driving mode: a tachometer that climbs and then runs across the whole cluster, eleven shift lights, a center with
  six pages (the phone's map, gear, speed, tires, power flow, song) and seven rows of your choice, in six colors. *Default rows* and *Sport rows* set all
  seven at once; *Sport rows in Sport modes* (off by default) shows the Sport layout by itself. No driving mode has Apex by default.
- **Faster to respond** (Ring, Glass Wing, Apex): a new rpm or speed is drawn at once instead of with the next frame, and the needle follows more
  closely. In simulation it is about 30 % less behind the engine (at 20 values a second: 63 ms, before 88).
- **Less work:** the Glass Wing takes about a quarter less processor time while driving, and coming back to it no longer unpacks its pictures again.
- **Fixed:** stepping to the phone's map with the BC button showed another page for half a second first. Now the page before stays until the map is there.
  Quick presses of the BC button are all counted: a second one within 0.8 s used to be lost.
- New read-only car signals, heard only while an Apex row shows G-Force: `CDS2.statusLongitudinalAccelerationMassCenter`, `statusLateralAccelerationMassCenter`.
- Not tested in a car.

## Luma 2.5.0 (2026-12-26)

- **Ring: your gauges and colors.** Each of the four wing gauges can be coolant, fuel, oil, battery, boost or nothing. Under the gear: the lap
  timer, this trip, the fuel range or nothing. A white or black dial; six needles; a silver, black, gold or blue bezel. The outside temperature, the
  clock and the electric range can be left out.
- **Horizon: your color and parts.** The accent in copper, sapphire, emerald, violet, ice or silver. The speed limit, song, range, fuel use,
  temperatures, mileage, drive summary and the welcome light can each be left out. Hidden temperatures still come when one is too high.
- **Center screen:** one page a design, with a live picture for the Ring and the Glass Wing; what they share is under *Display*.
- **Fixed:** the Ring's coolant gauge had a red part but never warned: now amber from 112 °C (234 °F) and red from 118 °C (244 °F), as in Horizon. Horizon's oil
  turned amber at 122 °C: now 130 and 140 °C (266 and 284 °F), as in the other designs. Fuel use just after a trip reset no longer shows
  thousands of mpg on the Ring and the Glass Wing.
- Not tested in a car.

## Luma 2.4.0 (2026-12-26)

- **Glass Wing: your colors.** Each wing in sapphire, crimson, emerald, violet, ice, amber or graphite (*Glass Wing* on the center screen). The
  center panel and plain values follow the left wing. The red zone, the shift lights and warnings keep their own colors in every one.
- **Glass Wing: more choices.** A card can stay empty; the driving mode badge and the colors from the album cover can be switched off.
- All of its settings are on one page, with a live picture in the chosen colors.
- **Fixed:** the tires on a small card ran over its slanted edge on the right wing, and long song titles a little on both. Another center page chosen
  in the settings had no effect once the BC button had been used. *Next page* and *Slide panel* on the center screen did nothing with the BC
  button set to *peek* or *off*. *Play demo* on Home always played the Ring, also in a mode that has the Glass Wing.
- Not tested in a car.

## Luma 2.3.0 (2026-12-26)

- **Glass Wing**, a third design, chosen per driving mode: speed and gear on two smoked-glass wings, four cards of your choice, and the
  phone's map with the next turn, the tires, the trip or the song between them. The badge under the gear is the driving mode the car
  reports; the song page takes its colors from the album cover. No driving mode has it by default.
- **Less work for the car, same look:** the Ring's dial and background and Horizon's glass and blurred cover draw faster, the Ring sends
  about a third fewer messages while driving. `node emulator/perf.js` measures it.
- **Horizon at a perfectly steady speed** (cruise control): it used to leave after 2.5 s without a new number from the car. Now it asks the
  car, and leaves 5 s after the car's last word of its own, or at once when the car says that it has no speed.
- New read-only car signal: `FES.statusSwitchDriveDynamicSport2` (boost pressure).
- Accented letters in song titles. The brightness, night, clock and fuel tank settings count for the Ring and the Glass Wing.
- Not tested in a car.

## Luma 2.2.0 (2026-12-25)

Two designs: **Ring** (new) and **Horizon**. The M cluster is gone.

- **Ring**, for a 530e: a white 0 to 8 dial in mph, °F and psi, hybrid battery charge, electric range and power, an EV badge, oil
  temperature warnings, a green shift glow, a lap timer, and a slide-out panel with the phone's live map or Tires / This Trip on
  the BC button.
- **Removed:** the M cluster and what only it used: its rev brackets, shift lights, RPM scale and cold-engine settings, BC pages,
  side-block readouts, color palettes, badge and speed-limit sign windows, and its settings and pages.
- **Defaults:** Horizon in COMFORT, SPORT and ADAPTIVE; Ring in SPORT INDIVIDUAL and SPORT+; BMW's cluster in ECO PRO. A mode that
  was saved as *Luma* (the M cluster) shows the Ring. Fuel tank 46 l (a 530e's).
- New read-only car signals for the Ring: `Vehicle2.highVoltageStorageInfoToExternal`, `KombiIF.displayRangeElectricVehicle`,
  `Efficiencytainment2.statusChargeOfBatteryHybrid` and `statusPowerRelativHybrid` (optional: they read -- when absent).
- Not tested in a car.

## Luma 2.1.0 (2026-12-25)

A second design in the same app: **Horizon**, based on **Meridian 0.1.15** by Drake1804 (https://github.com/Drake1804/meridian-cluster).

- *Driving modes* offers Luma, Horizon or the BMW cluster for each mode. **New defaults: Horizon in COMFORT and ADAPTIVE**,
  which had BMW's cluster. ECO PRO keeps it, as the way back at a button. A car with saved settings keeps them: choose Horizon there yourself.
- A *Horizon* page on the center screen: its switches, its units, and what it gets from the car and the phone.
- One supervisor for both designs: the off switch, the DISABLE file, BMW display now, and the limits for speed (1 s) and
  engine speed (1.5 s) while moving. Horizon makes room for BMW's messages by itself; with that switched off, or *Check
  Control* set to any active message, BMW's cluster comes instead.
- When the head unit holds the app up for a moment, the values waiting are read before they count as lost.
- Needs cluster-render 0.10.0 and Maps on cluster 0.18.0.
- Smaller fuel tanks in the settings (from 40 l).
- **License:** Meridian is GPL-3.0-or-later, so Luma as a whole now is too. The parts under MIT stay under MIT.
- Not tested in a car.

## Luma 2.0.0 (2026-12-20)

Luma is now M Track 0.3.1 by markwwd (https://github.com/markwwd/BMW-Apps), renamed: the five themes from
KurdBimmer Themes (Luma 1.x) are gone. The new Luma reads the BC button and pages its own BC panel with it.

- App id stays `luma`, so the Store offers this as an update of Luma 1.x; title Luma, the Luma icon, vendor 2330m,
  logging id LUMA.
- Every "M Track" the driver sees (centre-screen pages, settings, status lines) reads "Luma". The cluster itself
  never showed the name. No change to what is drawn or how it decides.
- Tests: 99 of 99 pass (Node 22); all 36 emulator scenarios pass, BC paging and BC peek included.


## M Track 0.3.1 (2026-12-20)

From photos of 0.3.0 on the G21.

- **The side dials' lines.** As on BMW's M dials, the fill now has a crisp white edge line, with an even dark channel
  (14 to 16 px) between it and the scale, and faint separators across the fill at the quarters. The needle's path moved
  a few pixels inward at the top for the even channel.
- **SPORT INDIVIDUAL inside the wing.** The overview's top line ran past the right wing's contour (the wing bows
  inward at that height). A line too long for its room is now drawn just enough smaller (SPORT INDIVIDUAL: 82 %), on
  the same baseline, 12 px inside the contour. A test checks every mode and gear name.
- **BMW's speed-limit sign shows.** The KOMBI draws the recognized sign under the panel, at the foot of its own
  speedometer (measured on two photos of the G21's display: the ring x 489-582, y 575-665). M Track leaves a round
  window there, just left of the left rev bracket's foot. *Appearance → BMW's speed limit sign* closes it. With no sign
  recognized, a short stroke of BMW's bottom line shows in the window.
- **LIM ASSIST, as an option.** BMW draws it in the middle of what is M Track's tyre block (x 307-361, y 365-412), on
  its grey dial face. *Appearance → BMW's LIM ASSIST* (off by default) opens a window there; the tyre block's car and
  cross then make room and its columns stand 16 px further apart.
- **Not yet: the sign and LIMIT where the M cluster has them** (at the foot of the left wing). The car draws them
  itself, at its own places, and they cannot be moved; to draw them there M Track must read the limit from the car, and
  no signal for it is known. **Diagnostics → Car signals** lists the names in this head unit's own interface list that
  may carry it (one file read, nothing subscribed): a photo of that list is what the next version needs.
- The test pattern outlines the sign's and LIM ASSIST's windows too.

## M Track 0.3.0 (2026-12-20)

- **A new app id: `luma`.** The car's Store sees this version as a new app. **Remove the earlier M Track
  first** (Store → M Track → Remove), then install this one: two copies would both try to draw on the cluster. Settings
  start from their defaults (they belong to the app id).
- Every file and module carries the M Track name (`mt_*.js`, the emulator's `MTRACK_*` variables, the setting value
  `mtrack` for "M Track" in the driving-mode and BC settings); logging id `OAMT`.
- **Fixed:** after a signal's provider came back, M Track could hand the cluster back to BMW for a second. Its getter
  had failed while the provider was gone and kept backing off for 2 s, longer than the speed and rpm timeouts, so a value
  that then held still (speed while stopped) went stale. A value that arrives by itself now ends the back-off.

## M Track 0.2.1 (2026-12-20)

A review of all the code. What it fixed, most important first:

- **Safety: a hung app's text now fades.** The watchdog's text fade ended on the colour with alpha 0, but
  cluster-render's text colour is premultiplied, so a KOMBI playing it would have drawn every label added on top at
  full strength instead of hiding it. It now ends on 0,0,0,0, and every text layer is armed (an empty or hidden one
  too, so a string that appears later is never left on an ended fade). The emulator now draws text as the service
  does, so it would show this.
- **Safety: one error no longer stops the supervisor.** A tick that threw ended the loop for good: the theme stayed
  up with frozen values and no guard ran again. The loop always goes on now, and any error hides the theme at once.
- **Safety: the test pattern gives way like the theme.** It ignored Check Control, *BMW display now* and the other
  release reasons and covered the panel (where the KOMBI draws Check Control pop-ups). It now follows the same decision.
- **Safety: speed or rpm marked invalid release at once**, not after the 1 s / 1.5 s timeout.
- **Safety: the parking-brake light's window is always open.** *BMW's AUTO H* (setting) now closes only AUTO H's.
- **The badge window was not where 0.2.0 said.** The settings' defaults were still 900 / 90, and they win: the window
  sat at x 900-1044, y 90-160, so the top of the M mark was cut. Defaults 886 / 64 now, reset once on update.
- **Check Control** read as BMW's own apps read it: `basicList` entries `{ ccmId, activeState }`, active from AKTIV
  until INAKTIV (an inactive entry no longer blocks *While any is active*; a replaced or re-activated message counts
  as new); the same `newCCMessage` read again when its provider comes back is no longer a new message; at start M
  Track waits for the list until it comes (at most 10 s) rather than 3 s.
- **Kill file:** a data folder that cannot be checked counts as the file found, as SAFETY.md always said (it read as
  absent).
- **Engine type:** an invalid or unknown `typeEngine` (15, 0, 1-3 ...) no longer selects the petrol scale on the
  diesel; the kit's table is used.
- **Tyres:** the pressure unit is taken from an inflated tyre and then held, so a flat tyre reads as one (it read
  `--`, or in kPa cars as a high value), and one stray value no longer turns every temperature to Fahrenheit.
- **Night dimming** keeps night through the car's "no change" value, and takes the numeric values too.
- **Watchdog switched off while shown** stops the fade already armed (the theme faded away on KOMBIs that play it).
- **Clock:** the cluster's --:-- is kept, and the time runs on from the cluster's last value (it froze when the car
  did not send every minute).
- **The oil dial** shows its zones: blue fill while cold (under 70 °C), amber from 130 °C, red from 140 °C.
- **Smaller:** an invalid gearbox stage hands over to `DataPowerTrain2` (no old letter stays); the demo and the test
  pattern need P or N (no gear known is not parked); D1-D9 by name (`_4`); mph by number in the BC average speed;
  *BMW display now* survives a mode missing for a moment; a backward clock step no longer stretches a BC peek, the
  watchdog test or the shift-light look-ahead's history; the scale on the pages is the current one while M Track is
  off; the cluster output can restart cleanly and an error of the test pattern no longer stops the theme.
- **Centre screen:** tapping a picker option now chooses it (the backdrop took every tap); a page whose tab throws
  keeps its touch targets; Appearance's last row and Diagnostics' *Start with the car* fit on screens without
  room below the page; the engine line says "(set)" when the engine is chosen by hand; the preview and the Shift
  lights strip follow *Shift lights* off and the mono colour; the version comes from app.json.
- **Test pattern** outlines all four windows where the theme has them (it now also shows the (P) and follows the
  badge-position settings).
- **Emulator** closer to the real cluster-render: a quarantined client is ignored until the next ignition cycle, an
  unwanted parked or waiting panel is released, refs, field ranges, frames and the limits are checked as the service
  checks them, a glyph refusal hides the text, binds and links to names the shader lacks are refused, speed and rpm
  are sent only when they change and the tyres only through the getter (as the car), `basicList` in the car's shape.
  Scenario runs wait for M Track to show before each scenario and never leave the emulator running.
- **Docs** brought in line with the code (layer counts, sizes, the zoom points, the badge window, the German Store
  text, the old name in a few places).

## M Track 0.2.0 (2026-12-20)

From this version every update goes to the repository's `main` branch.

- **Fixed: N in D.** At a standstill in D (Auto Hold holding) the centre showed N. The selector letter is
  `statusGearboxDrive`'s stage; `DataPowerTrain2` (the engaged gear, N while the gearbox idles at a stop) overwrote it.
  It now only fills in what `statusGearboxDrive` does not send. Both readings show in Diagnostics (`gearBox`,
  `gearSel`); an emulator scenario and two integration tests keep it so.
- **Bigger:** the whole layout is drawn 10 % larger (`ZOOM`): every layer placed larger about the centre while its
  shader keeps its design coordinates, so nothing moves against anything else; the side blocks grow about (720, 620)
  and its mirror, the range's pump stays in the background's bottom row; the bottom row keeps BMW's strip with larger text (27 px figures); the shift lights and the windows onto
  BMW's drawing keep their places.
- **AUTO H without BMW's rim:** two windows now, one for AUTO H and one for the (P), measured on the G21 (AUTO H x
  1777-1874, y 175-202; the (P) x 1840-1906, y 214-258); BMW's rev-counter rim between them stays covered.
- **The whole badge:** its window is x 886-1030, y 64-134 (the G21's M mark spans about x 912-1005, y 85-119), and
  BMW's map frame under it stays covered.
- **Icon:** in the manner of iDrive 7's own icons: the two rev brackets in chrome and graphite with red pointers and
  the centre rule, on transparent (no BMW logo or M stripes).

## M Track 0.1.4 (2026-12-20)

First drive with the theme on the car (0.1.3 works on the G21: the car's own M badge shows through its window).

- **AUTO H visible:** the background leaves a second window at the top right where the KOMBI draws BMW's Auto Hold
  indicator (green AUTO H over a (P)) and the parking brake light, so they show through M Track as the badge does.
  Placed from Cockpit+'s measurement (G30) and checked on the G21's photos (the red (P) at x 1834-1895, y 220-260);
  its left edge stays clear of BMW's rev-counter rim. *Appearance → BMW's AUTO H and parking brake* closes it;
  outlined in cyan on the test pattern.

## M Track 0.1.3 (2026-12-20)

Second car test (0.1.2): still BMW's cluster. Diagnostics named the cause: `font:lbl: a font's glyphs are
code:x,y,w,h,left,top,advance`, then `text clock: no such layer`.

- **Fixed:** cluster-render takes a font's glyph table and kerning in whole numbers only. M Track sent the baked
  advances and kerning to two decimals (`37.12`, `-2.6`), so the service refused both fonts, made none of the 44 text
  layers, and M Track (rightly) gave way. The metrics are now rounded once when the fonts load, so the service and
  M Track's own layout measure the same (under half an atlas pixel a glyph).
- **Emulator:** its stand-in service now parses fonts with cluster-render's own rules and words (ported from
  `text_layer.cpp`); the integration tests fail with 0.1.2's fonts exactly as the car did. A test runs both fonts
  through that parser.

## M Track 0.1.2 (2026-12-19)

- **No drawn M3 badge:** the background leaves a window where the car's own badge shows through (the G21's M mark,
  measured from a photo of its own display), as BMW's gear letter does; settings for its position and to close it;
  outlined in cyan on the test pattern.
- **Design fixes** (checked against the 2021 M3 TRACK photo): the drive overview's level bars ran past the right
  wing's curved edge: the block sits 10 px further in and both wings are 10 px wider, so every bar is at least 10 px
  inside; the dials' lower end was a stepped line with a detached blur: it is now BMW's foot, a thin coloured line
  into the end face of a crisp bar with a bright top edge that fades out, the outer hairline staying white; a stray
  pixel after the last row's bars is gone.

## M Track 0.1.1 (2026-12-19)

First car test (G21, cluster-render 0.10.0): the centre screen worked, but the cluster stayed BMW's with "The cluster
refused part of the theme".

- **Fixed:** a text layer in error (the KOMBI refusing its glyphs, which the service clears at the next string or
  style) was treated as a refused theme. The list that tells text layers from effect layers predated the M layout's
  new labels (mph, OFF, tyres, odometer, setup rows, the bottom row's units), and the error was never cleared. Now a
  text layer's error is a missing label, never a reason to give up the theme; an effect layer's error releases the
  theme only while the layer is in error, and everything is judged afresh after a reconnect.
- **Home** shows which layer the cluster refused and the service's own words under the reason, and Diagnostics keeps
  every error.
- **Emulator:** a fault that makes every text layer refuse its glyphs once, and a scenario that checks M Track keeps
  showing through it (it failed with 0.1.0 exactly as the car did).

## M Track 0.1.0 (2026-12-19), first version, for parked testing

Not yet run on a car. See [docs/VERIFICATION.md](docs/VERIFICATION.md) for what the emulator proved and the
parked test plan.

- **Cluster theme** on cluster-render's 1920 × 720 panel, in the layout of BMW's M cluster ("large bracket" view,
  traced from photos: [docs/DESIGN.md](docs/DESIGN.md)): black; two mirrored rev brackets (dark glass band,
  bright outer contour bending out at mid-scale, ticks from the outer edge, numerals on the centre's side, amber
  and red zones along the outer edge, a red pointer bar with a fading trail, OFF with the engine off); the gear
  with its shifter letter and three setup bars (the driving mode's sportiness), a rule with bright ends, the speed
  in km/h and a switchable mph line; tyre pressures and temperatures (TPMS, read-only, amber well under the car's
  target) or two readouts; the odometer and the M Track BC panel; BMW-style fuel and oil dials (silver arc, red
  pointer toward a focus, grey sweep, cold and hot zones); range, clock and outside temperature along the bottom
  with BMW's gear letter uncovered; shift lights across the top, dark until lit (amber to red, all red at the shift
  point, flashing at 4 Hz, switched by the app).
- **Diesel and petrol:** engine type from the car (or set); diesel scale 0-6,000 (red from 5,000), petrol
  0-8,000 (red from 6,500); maximum, redline, amber band, first light, shift point and light-up lead adjustable;
  a cold-engine limit from the oil temperature that hatches the brackets and lowers the shift point (only with a
  valid oil temperature).
- **BC:** M Track BC panel paged by the car's BC button (read-only stalk bit 0x40 and BC-page signal), or BMW's BC
  card on demand (peek), or off. Investigation and limits: [docs/BC-MENU.md](docs/BC-MENU.md).
- **Driving modes:** a display per mode (defaults: ECO PRO and COMFORT BMW cluster, SPORT, SPORT INDIVIDUAL and
  SPORT+ M Track, ADAPTIVE BMW), a fallback for no signal, BMW display now / Resume.
- **Safety:** releases at once for Check Control messages, KOMBI warnings and locks, missing speed or rpm,
  renderer errors, quarantine, errors, the kill file; renderer watchdog; read-only; [docs/SAFETY.md](docs/SAFETY.md).
- **Centre screen:** Home, Theme preview (live miniature), Appearance, RPM, Shift lights, BC widgets, Driving
  modes, Diagnostics (decision, renderer, signals, test pattern, watchdog test), About. Touch and kit controller
  targets; the kit's All settings list as the fallback.
- **Parked demo** (simulated diesel drive, marked DEMO) and a **parked test pattern** for measuring the visible
  area on the car.
- **Emulator** with a stand-in cluster-render, WebGL drawing of the real shaders, simulated diesel telemetry,
  fault injection, the kit's centre-screen emulator, and a 31-scenario run with screenshots.
- **Tests:** 62 unit and integration tests, on Node 8.16.2 and current Node.
