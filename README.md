<p align="center"><img src="apps/luma/icon.png" width="96" alt="Luma icon"></p>

<h1 align="center">Luma</h1>

<p align="center"><b>A digital instrument cluster for BMW iDrive 7 with ten designs, Ring, Apex, Vista, iD7 Track, iD8 Road View, iD8 Sport, iD8 Focus, iD8 Drive, iD7 M-Sport and Horizon, chosen per driving mode.</b><br>
An MGU Store app for the KOMBI4 live-cockpit cluster (1920 × 720), set up for a US 530e. Built on <a href="https://github.com/markwwd/BMW-Apps">M Track</a> by markwwd and <a href="https://github.com/Drake1804/meridian-cluster">Meridian</a> by Drake1804.</p>

<p align="center"><img src="screenshots/04-ring-shift-green.png" width="100%" alt="The Ring at 5,800 rpm"></p>

> **Barely tested in a car.** Versions 2.7.0 and 2.8.0 have been seen parked in one 530e; 2.11.0 in none. The pictures here were drawn on a computer with simulated values. Read [docs/SAFETY.md](docs/SAFETY.md) and do the parked test in [docs/VERIFICATION.md](docs/VERIFICATION.md) before you drive with it.

## Ten designs

Each driving mode picks one of them, or BMW's own cluster (a tap on its card on *Home*, on the center screen). ECO PRO keeps BMW's by default, as the way back at a button:

- **Ring**, a white rev counter with the speed and gear inside. Default in SPORT INDIVIDUAL and SPORT+.
- **Apex**, a tachometer that climbs and then runs across the whole cluster, with seven rows of your choice. For any mode; by default none.
- **Vista**, the phone's map, the song, the tires or the dusk over the whole width, between two wings of glass. For any mode; by default none.
- **iD7 Track**, the simple one: two brackets that fill with the revs, gear and speed between them, a widget of your choice at each side. For any mode; by default none.
- **iD8 Road View**, blue speed at the left, red revs at the right, a widget of your choice or the phone's map between them. For any mode; by default none.
- **iD8 Sport**, a very large gear, the revs on a leaning red bar, four bars, a widget or the phone's map at the left. For any mode; by default none.
- **iD8 Focus**, speed and gear on two wings of dark glass with a warm light, the song, the phone's map or a widget between them. For any mode; by default none.
- **iD8 Drive**, two open wings, speed and gear outside of them, what iD8 Focus has in between. For any mode; by default none.
- **iD7 M-Sport**, two thin white arcs with red needles, the phone's map between them, a widget in the right one. For any mode; by default none.
- **Horizon**, the phone's map across the screen. Default in COMFORT, SPORT and ADAPTIVE, and so in a plug-in hybrid's HYBRID, ELECTRIC and BATTERY CONTROL.

## Ring

One white 0 to 8 dial round a dark center, in mph, °F and psi, for a petrol plug-in hybrid with a 6,500 rpm fuel cut (B48).

- **The dial:** the red zone from 6,000 rpm, a white line at the 6,500 cut. From 5,600 to 5,999 it glows green (*Ring: green
  shift glow*); from 6,000 the red wedge pulses gently; at the cut the whole ring is red and pulses twice a second, never faster.
- **The center:** speed, gear, a lap timer (started from *Themes > Ring*), and a badge: **EV** at a valid 0 rpm out
  of Park, **OIL TEMP HIGH** amber from 130 °C (266 °F) and red from 140 °C (284 °F), **COOLANT HOT** from 112 and 118 °C (234 and 244 °F).
- **The wings:** coolant and fuel; oil temperature, the **hybrid battery's charge**, electric range and electric power.
- **The BC button** slides the ring aside: the phone's live map when *Maps on cluster* has one, then Tires / This Trip, then
  closed. Without a map it is always Tires / This Trip. Or set it to step aside for BMW's own BC card ([docs/BC-MENU.md](docs/BC-MENU.md)).

| Electric, at a stop | The fuel cut |
|---|---|
| ![EV](screenshots/01-ring-ev-idle.png) | ![Fuel cut](screenshots/06-ring-fuel-cut.png) |
| **Tires / This Trip** | **The phone's map (a stand-in here)** |
| ![Trip](screenshots/08-ring-trip.png) | ![Map](screenshots/10-ring-map.png) |

| **Black, with a red needle** | **Other gauges, gold bezel** |
| ![Black](screenshots/17-ring-black.png) | ![Gauges](screenshots/18-ring-gauges.png) |

**Yours to choose** (*Themes > Ring* on the center screen): what each of the four gauges shows (coolant, fuel, oil, battery, boost, nothing), what stands under
the gear (lap timer, this trip, fuel range, nothing), the dial, the needle, the bezel, and whether the outside temperature, the clock and the
electric range are there.

Every emulator scenario is in [screenshots/REPORT.md](screenshots/REPORT.md).

## Apex

![Apex with the phone's map (a stand-in here)](screenshots/40-apex-map.png)

- **The revs:** the band fills up to a blade that stands square to it. Red from 6,000 rpm, a white line at the 6,500 cut, the figure in a box that
  turns red with it. Eleven shift lights: the first at 4,500, one more every 200, the last at the cut. Nothing flashes.
- **The center** has six pages, stepped by the BC button: the phone's live map with the next turn and the arrival, gear, speed (the average mpg takes
  its old place), tires, power flow and song. The gear stays in the same corner on all of them.
- **Power flow** shows what drives, from rpm, speed and electric power: E-Drive, Hybrid Boost, Engine Drive, Regenerating, Charging. The car sends no
  more than that, so with the engine running, braking and charging by the engine both read *Charging*.
- **Seven rows**, each of them oil, coolant, boost, battery, electric range, electric power, trip, odometer, average mpg, outside temperature, tires,
  next turn, G-Force or nothing. *Default rows* and *Sport rows* set all seven; *Sport rows in Sport modes* (off by default) shows the Sport layout in
  SPORT, SPORT INDIVIDUAL and SPORT+ and your own again after. A tire is red under 30 psi, amber under the car's own target.
- **G-Force** needs a signal that not every car sends; without it the row is a dash and the Sport layout has boost there. If the dot leans the wrong way in
  a curve, *G dot, swap left and right*.
- **Colors:** amber, sapphire, emerald, violet, ice or silver. The red zone, the shift lights and warnings stay as they are.

| The fuel cut, gear in the center | Speed in the center |
|---|---|
| ![Fuel cut](screenshots/43-apex-fuel-cut.png) | ![Speed](screenshots/42-apex-speed.png) |
| **Power flow, regenerating, in ice** | **The song, in its cover's colors** |
| ![Regenerating](screenshots/45-apex-regen.png) | ![Song](screenshots/46-apex-song.png) |
| **Sport rows** | **Other rows, a low tire, in violet** |
| ![Sport](screenshots/47-apex-sport.png) | ![Rows](screenshots/48-apex-rows.png) |

## Vista

![Vista with the phone's map (a stand-in here)](screenshots/50-vista-map.png)

Everything is in the middle, over the whole width; the speed and one gauge stand on two wings of dark glass at the sides.

- **The center** has five pages, stepped by the BC button: the phone's live map, the song with a large cover, the tires, this trip, and a quiet view with
  nothing but the dusk. The map is only on its own page; every other page has the whole view.
- **The phone's map** shows at the phone's own size, not stretched and so at its sharpest (the default), or larger, over the full width (top and bottom cut) or small between the wings. It is whatever map the phone
  sends: Waze, Apple Maps or Google Maps. Where the phone can draw it larger, Vista takes the larger picture.
- **The next turn** with its lanes stands over the other pages when the phone tells the car (Apple Maps does, Waze over CarPlay does not: it
  shows its turns in its own map). It can also stand over the map, or never.
- **One arch** for a plug-in hybrid: electric power to the left (E-Drive from the end inward, Regen from the zero back), revs to the right, amber from
  5,000, red from 6,000 rpm, a white line at the 6,500 cut. A petrol car has the revs over the whole arch.
- **The wings:** speed and the speed limit; under them the ranges and charge, this trip or the tires on the left, and temperatures and tires, this trip, or
  boost, oil and outside on the right. Oil or coolant that is too hot, or a flat tire, comes back even if you have taken it off.
- **Two pills:** the song, and the range with the arrival time, the driving mode or nothing. Both can move up to 40 px inward.
- **Colors:** bronze, sapphire, emerald, violet, ice or silver; blue in SPORT modes unless you switch that off.

| The song, in its cover's light | The next turn over the song, emerald |
|---|---|
| ![Song](screenshots/51-vista-song.png) | ![Turn](screenshots/52-vista-turn.png) |
| **A low tire** | **This trip in SPORT, 6,300 rpm** |
| ![Tires](screenshots/53-vista-tires.png) | ![Trip](screenshots/54-vista-trip-sport.png) |
| **The clean view, violet** | **For a petrol car** |
| ![Clean](screenshots/55-vista-clean.png) | ![Petrol](screenshots/56-vista-petrol.png) |

## iD7 Track

![iD7 Track: two scales, the tires, a gauge in each corner](screenshots/83-boomerang.png)

Two brackets filled with the revs, the gear over the speed, one widget at each side, a gauge in each lower corner, and nothing else. The BC button changes the right widget, or what *Settings > BC button* says. Its page has all
of it to choose: the widgets, the scales, the corners, the colors, revs or speed on the left bracket, gear or speed large. What BMW's own strip shows already (range, clock, outside
temperature) is off, and comes with *Range and clock at the foot*. Its widgets: scales, tires, G meter, trip computer, vehicle setup, battery bar, four values, song, and the phone's map. Each has a switch: one that is off shows nowhere, and the BC button passes it over.

*Colors* has the fill, the wings, the needle, the light on the floor, the shadows and the tails.

![Shift lights](screenshots/67-boomerang-shift.png)

Near the redline, shift lights come up over the gear: from both ends to the middle, yellow, then red, and they flash before the fuel cut. *Layout > Shift lights over the gear* turns them off.

![Pure black](screenshots/68-boomerang-pure.png)

*Colors > Pure black* takes the glass wings away. *Layout > BMW's bottom strip* leaves out the street name and the driving mode, or the electric range too. The gear letter stays (BMW draws a black box over a theme that covers it), and so do all warning lights.

![In red](screenshots/66-boomerang-red.png)

For a plug-in hybrid the left bracket can be BMW's eDrive gauge (*Layout > Left bracket*): blue climbs with the electric motor's power and goes down while braking charges the battery.

![The eDrive gauge](screenshots/64-boomerang-edrive.png)

![The song on the whole wing](screenshots/85-boomerang-song.png)

![The phone's map on the whole wing](screenshots/86-boomerang-map.png)

## iD8 Road View

![iD8 Road View](screenshots/140-mwing.png)

The speed on a blue gauge, the revs on a red one, both bent like the edge of a wing; speed and gear large between them, fuel and oil temperature on a small bar each. The plate at the foot says the driving mode and, in a
plug-in hybrid, what drives: engine, electric, hybrid or charging. In the red the gear turns red, and the speed when you are well over the limit the car reads.

The center is a place for one widget at a time, and nothing round it changes with it. The BC button steps through them; *Themes > iD8 Road View* chooses the first one, and switches off the ones you do not want.

| Engine: boost and coolant | Sport: electric power and boost |
|---|---|
| ![Engine](screenshots/145-mwing-engine.png) | ![Sport](screenshots/146-mwing-sport.png) |
| **G meter, with the largest pull each way** | **Tires** |
| ![G meter](screenshots/147-mwing-g.png) | ![Tires](screenshots/148-mwing-tires.png) |
| **Setup: mode, gearbox, engine, tires** | **Media** |
| ![Setup](screenshots/149-mwing-setup.png) | ![Media](screenshots/150-mwing-media.png) |
| **The phone's map (a stand-in here)** | **In the red, over the limit** |
| ![Map](screenshots/141-mwing-map.png) | ![Red](screenshots/142-mwing-red.png) |

Torque and horsepower, and BMW's separate settings for engine, dampers, steering and brakes, are in no signal known so far: Sport and Setup show what the car does say. The same page switches off the km/h, the speed limit, or
the clock, range and outside temperature, which BMW's own strip shows too.

*Turn card*: the next turn with its street and lanes comes over the widget when it is near, if the phone tells the car (Apple Maps does; Waze shows its turns only in its own map). It can also stand over the phone's map for the whole route, or never.

| Near a turn | Over the map (a choice) |
|---|---|
| ![Turn](screenshots/151-mwing-turn.png) | ![Turn over the map](screenshots/152-mwing-map-turn.png) |

## iD8 Sport

![iD8 Sport](screenshots/155-slant.png)

Everything leans. The gear stands very large over the speed, the revs on a bar from 0 to 8 at the right, oil temperature and fuel on a small bar each. In the red the gear turns red; the speed turns amber when you are well over the limit the car reads.

The left pane has four bars: boost, coolant, electric power (green while it charges) and the battery. In a petrol car oil and average mpg take the places of the last two. The BC button steps from them to the phone's map and to four of iD8 Road
View's widgets; *Themes > iD8 Sport* chooses the first one, and switches off the ones you do not want. A value the car does not send is a dash.

| The phone's map (a stand-in here) | Near a turn |
|---|---|
| ![Map](screenshots/159-slant-map.png) | ![Turn](screenshots/164-slant-turn.png) |
| **G meter** | **Tires** |
| ![G meter](screenshots/160-slant-g.png) | ![Tires](screenshots/161-slant-tires.png) |
| **Setup** | **Media** |
| ![Setup](screenshots/162-slant-setup.png) | ![Media](screenshots/163-slant-media.png) |
| **In the red, over the limit** | **For a petrol car, with BMW's own strip** |
| ![Red](screenshots/156-slant-red.png) | ![Petrol](screenshots/158-slant-petrol.png) |

Its turn card, speed limit and row at the foot can be chosen as in iD8 Road View.

## iD8 Focus

![iD8 Focus](screenshots/170-gallery.png)

Two wings of dark glass with a warm light in them: the speed on the left one, the gear on the right one, each with its scale along the outside. In the red the gear turns red. At the foot are fuel, range, clock, mileage, outside temperature and the battery. It does not show the speed limit or the driving mode.

Between the wings is the song, the phone's map or a widget, all in bronze and silver; the BC button steps through them. *Themes > iD8 Focus* chooses the first one, and switches off the ones you do not want. *Color* makes the light bronze, red, blue or teal, or the glass royal blue (*Alpina*, whose light is green in the Sport modes); warnings stay amber and red.

In a plug-in hybrid the right scale is **eDrive** while the engine stands, the electric motor's power in percent with the charging under its zero, and the revs while it runs. *Right scale* fixes it to one of them. *Units* turns everything on this theme to US or metric units at once.

| eDrive | Braking charges the battery |
|---|---|
| ![eDrive](screenshots/180-gallery-edrive.png) | ![Charging](screenshots/181-gallery-charge.png) |
| **The phone's map (a stand-in here)** | **Near a turn** |
| ![Map](screenshots/174-gallery-map.png) | ![Turn](screenshots/179-gallery-turn.png) |
| **The tires, BMW's look** | **The tires, the car from above** |
| ![Tires](screenshots/176-gallery-tires.png) | ![Tires, car](screenshots/182-gallery-tires-car.png) |
| **G meter** | **Setup** |
| ![G meter](screenshots/175-gallery-g.png) | ![Setup](screenshots/177-gallery-setup.png) |
| **Metric units** | **For a petrol car** |
| ![Metric](screenshots/171-gallery-metric.png) | ![Petrol](screenshots/173-gallery-petrol.png) |
| **Royal blue: Alpina** | **Alpina in a Sport mode** |
| ![Alpina](screenshots/290-alpina-gallery.png) | ![Alpina, Sport](screenshots/291-alpina-gallery-sport.png) |

## iD8 Drive

![iD8 Drive](screenshots/190-id8drive.png)

Two open wings: the speed stands outside of the left one, the gear outside of the right one. Between them are the song, the phone's map and iD8 Focus's widgets; the BC button steps through them. **No widget** puts the speed in the middle instead. At the foot are the battery, the clock, the speed limit the car reads (nothing while it reads none), outside temperature and range.

In a plug-in hybrid the right scale is **ePower** while the engine stands, with the charging under its zero, and the revs while it runs. *Right scale* fixes it to one of them, *Units* turns everything to US or metric units, and *Color* has the same five colors as iD8 Focus.

| Braking charges the battery | The redline |
|---|---|
| ![Charging](screenshots/198-id8drive-charge.png) | ![Redline](screenshots/192-id8drive-red.png) |
| **G meter** | **Trip data** |
| ![G meter](screenshots/195-id8drive-g.png) | ![Trip data](screenshots/221-id8drive-trip.png) |
| **No widget** | **The phone's map (a stand-in here)** |
| ![No widget](screenshots/222-id8drive-speed.png) | ![Map](screenshots/194-id8drive-map.png) |
| **Red** | **Blue** |
| ![Red](screenshots/215-id8drive-color-sport.png) | ![Blue](screenshots/216-id8drive-color-efficient.png) |
| **Teal** | **Metric units** |
| ![Teal](screenshots/217-id8drive-color-relax.png) | ![Metric](screenshots/191-id8drive-metric.png) |
| **Royal blue: Alpina** | **Alpina in a Sport mode** |
| ![Alpina](screenshots/292-alpina-id8drive.png) | ![Alpina, Sport](screenshots/293-alpina-id8drive-sport.png) |

## iD7 M-Sport

![iD7 M-Sport](screenshots/254-msport-trip.png)

Two thin white arcs on black, speed at the left, revs at the right, with fuel and oil temperature outside. Whenever a phone sends its map it lies between them, wide and low, fading into black. The BC button steps through what stands inside the right arc.
The street and the driving mode at the foot are BMW's own, seen through an opening. The badge, the scale at the right, the units, the second speed and the speed limit are yours to choose; *Pure black* takes the two dark blades away.

| The gear | Media |
|---|---|
| ![Gear](screenshots/250-msport.png) | ![Media](screenshots/253-msport-media.png) |
| **Coolant and boost** | **Electric power and boost** |
| ![Engine](screenshots/255-msport-engine.png) | ![Sport](screenshots/256-msport-sport.png) |
| **G meter** | **Tires** |
| ![G meter](screenshots/257-msport-g.png) | ![Tires](screenshots/258-msport-tires.png) |
| **Setup** | **Driving on electricity** |
| ![Setup](screenshots/259-msport-setup.png) | ![ePower](screenshots/260-msport-edrive.png) |
| **The next turn** | **Pure black** |
| ![Turn](screenshots/262-msport-turn.png) | ![Pure black](screenshots/265-msport-pure.png) |

## A song without a cover

![The record](screenshots/277-vinyl-msport.png)

Every design that shows a song has a record where the phone sends no cover. It turns while the music plays and has the design's own color.

## Head-up display

![Luma on the head-up display](screenshots/112-hud-climb.png)

Off as delivered; *HUD* on the center screen. An rpm line, blocks that fill towards your redline and the gear, over BMW's own speed and speed limit, which stay. Every part can be switched off by itself, and two
places at the right take the next turn, the battery, the electric power, oil, coolant, boost, fuel, range or the lowest tire. It goes with every design and with BMW's cluster.

*HUD > Style* has seven: Line (above), Arc, Blades, Compass, Angle, iD8 Road and iD8 Sport.

![The iD8 Sport style](screenshots/240-hud-sport.png)

iD8 Sport has shift blocks and the revs on a red bar, over the same strip round BMW's own sign and speed as iD8 Road.

![The iD8 Road style](screenshots/230-hud-bar.png)

iD8 Road goes round BMW's own sign and speed, with the gear large beside them. Over its line is room for the next turn and another value, or for the phone's map (off as delivered, and not yet tried in a car: look at it parked first).

![The Angle style](screenshots/128-hud-angle.png)

![The Blades style](screenshots/123-hud-blades.png)

![The Compass style](screenshots/125-hud-compass.png)

It needs a car with BMW's large head-up display (800 × 480), and only one app can use it at a time. Its size and place come from photos of one 530e: adjust them from the driver's seat, parked.

## The redline

*Settings > Car > Redline* moves the red in every design, with the shift lights and the warnings, and a yellow line in the 500 rpm before it. 6,000 is the default (a 530e's B48 cuts its fuel at 6,500).

## Horizon

![Horizon inside Luma: route, no route, before the phone connects, over the limit with cruise control, a call, a cold engine](screenshots/horizon-states.png)

*From the test bench, with an invented map and invented songs.*

Horizon shows the phone's map, speed with the limit and the next one, cruise control, revs with a limit while the oil is
cold, range, fuel use, temperatures, the next turn with its lanes, the song with its cover, calls, tires and doors, the
volume, and a welcome and goodbye light. Its accent color, what it leaves out, are under *Themes > Horizon* on the center screen, its units (US by default) under *Settings > Units and clock*.
The map needs [Maps on cluster](https://github.com/robertnisipeanu/idrive-apps), which the Store installs with Luma.

*Horizon: phone map size* is *Large, smooth*: the phone's own picture, drawn larger. *Full width* asks for one with twice the pixels, which can lag.

**Before you drive with Horizon:** set *Fuel tank size* to your car's. It has run in one
car so far, an X5 xDrive40i, and inside Luma in none. Luma's own rules stand over it: moving without a current speed or
engine speed, BMW's gauges come back.

`npm run bench` drives Horizon on a computer with a pretend car and phone, at http://localhost:8078.

Horizon is based on [Meridian](https://github.com/Drake1804/meridian-cluster) by Drake1804 (GPL-3.0-or-later).

## Plug-in hybrid or petrol

*Hybrid or petrol* (*Settings > Car*) counts for all ten designs. **Automatic** shows the petrol variant until the car sends a
battery charge, an electric range or electric power that is not zero, and the hybrid one from then on, also after the next start. Or choose one yourself.

| | Plug-in hybrid | Petrol |
|---|---|---|
| Ring | battery gauge, electric range and power, EV badge | another gauge (boost), nothing electric |
| Apex | battery, electric range and power rows, the power flow page | average mpg, outside, next turn; no power flow |
| Vista | power and revs on one arch, two range bars | revs over the whole arch, one wide fuel bar |
| iD8 Road View | what drives, beside the driving mode | the driving mode alone |
| iD8 Sport | bars for electric power and battery; what drives | bars for oil and average mpg |
| iD8 Focus | eDrive scale while the engine stands; battery at the foot | revs alone; coolant at the foot |
| iD8 Drive | ePower scale while the engine stands; battery at the foot | revs alone; the tank in percent at the foot |
| iD7 M-Sport | ePower scale while the engine stands; the sport widget | revs alone |
| Horizon | battery and electric range in place of the mileage | the mileage |

With *Petrol* chosen the electric widgets and their settings are hidden. The gauges, cards and rows you chose stay saved: switch back and they are there again.

| Ring, petrol | Horizon, plug-in hybrid |
|---|---|
| ![Ring, petrol](screenshots/60-petrol-ring.png) | ![Horizon, hybrid](screenshots/63-horizon-hybrid.png) |

## Alerts

In iD8 Road View, Sport, Focus and Drive a card says when a tire is low, the engine or the oil is hot, fuel is low or the road may be icy, and when the driving mode changes. *Settings > Alerts* has a switch for each. They come from the values the car sends and never take the place of BMW's own warnings: its lamps always show.

| A tire low on air | The engine too hot |
|---|---|
| ![Tire](screenshots/305-alert-tire.png) | ![Too hot](screenshots/308-alert-hot.png) |
| **Another driving mode** | **A message of BMW's: the theme stays** |
| ![Mode](screenshots/309-alert-mode.png) | ![Message](screenshots/304-mwing-message.png) |

## Driving modes

Each mode chooses Ring, Apex, Vista, iD7 Track, iD8 Road View, iD8 Sport, iD8 Focus, iD8 Drive, iD7 M-Sport, Horizon or BMW's cluster:

| ECO PRO | COMFORT | SPORT | SPORT INDIVIDUAL | SPORT+ | ADAPTIVE |
|---|---|---|---|---|---|
| BMW | Horizon | Horizon | Ring | Ring | Horizon |

Those are the defaults. A car with saved settings keeps its own; change them on *Home*: a tap on a driving mode, then on its theme. **BMW display now** on the centre screen restores BMW's cluster at once,
until you resume or change mode.

## Safety in one paragraph

BMW's warning lights stay above the theme, and the KOMBI takes the theme off for its own warnings. Luma gives
way at once to each new Check Control message (in iD7 Track, iD7 M-Sport and the iD8 themes only to one BMW marks red: the others show at the theme's foot), to a missing speed (1 s) or rpm (1.5 s), to renderer errors or a
quarantine, to its own errors, and to a `DISABLE` file in its data folder. It shows `--` for anything the car does
not send and never invents values. It is read-only: no coding, no firmware changes, and no diagnostic
request as delivered. One setting, *Boost from the engine computer* (Settings > Car, off), reads the boost pressure from the engine's unit in a car that
sends none; it can only read. Details:
[docs/SAFETY.md](docs/SAFETY.md).

## The centre-screen app

<p align="center"><img src="screenshots/centre/home.png" width="100%" alt="Luma Home on the center screen"></p>

**Home**: what the cluster shows now, and every driving mode with its theme; a tap on a mode changes it. **Themes**: one at a time, large, as a blueprint; *Use this theme* puts it in the driving modes you tap or in every mode, *Customize* opens its settings beside its live picture. **HUD**: its styles as pictures, and its parts. **Settings**: screen, car, BC button, units, safety, and under *Status* and *Signals* what Luma says of itself. Use touch, or the iDrive knob (with the optional Controller gate; every setting is also in the kit's All settings list). Parked only: **Play demo** (a simulated drive in any theme but Horizon, marked DEMO) and, under *Status*, the **test pattern**.

| Themes | Use this theme |
|---|---|
| ![Themes](screenshots/centre/themes.png) | ![Use this theme](screenshots/centre/use.png) |
| **Customize** | **iD7 Track's widgets** |
| ![Customize](screenshots/centre/gallery.png) | ![iD7 Track](screenshots/centre/boomerang.png) |
| **HUD** | **Settings** |
| ![HUD](screenshots/centre/hud.png) | ![Settings](screenshots/centre/settings.png) |

## Install

In the MGU Store, add the source `robertnisipeanu/idrive-apps` and install **cluster-render** (0.10.0 or newer) and **Maps on cluster** (0.18.0 or newer).
Then add the source `2330m/Luma` on its branch **`main`** (where every update goes) and install **Luma**. Open it once, parked, and follow the parked test.
Update, remove and recovery are covered in [docs/INSTALL.md](docs/INSTALL.md).

## For developers

```sh
npm install && npx playwright install chromium   # Playwright, for screenshots only
npm test                                         # 146 unit and integration tests (also on Node 8.16.2)
npm run emu                                      # cluster http://localhost:8090, centre screen http://localhost:8077
npm run shots                                    # 74 scenarios with expected decisions, screenshots/
npm run build                                    # the Store's build, locally (inspection only: a placeholder SDK)
```

| Path | |
|---|---|
| [`apps/luma`](apps/luma) | the app: `app.json`, `main.js`, modules `mt_*.js` ([docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)) |
| [`emulator`](emulator) | stand-in cluster-render, simulated signals, the WebGL cluster page, scenario runner ([docs/EMULATOR.md](docs/EMULATOR.md)) |
| [`test`](test) | dependency-free tests, Node 8 and current Node |
| [`kit`](kit) | the MGU App Kit (MIT), vendored; `kit/tools/build.py` also packs `cluster-map-layouts.json` and names the app's license ([kit/NOTICE.md](kit/NOTICE.md)) |
| [`tools`](tools) | `bake_font.py` (glyph atlases), `bake_vista.js` (Vista's car), `luma_icon.py` (the icon), font sources |
| [`docs`](docs) | research, BC menu, safety, verification, install, emulator, architecture |
| `mgu-repo.json` | how the Store builds the app (repo tree, the kit's `build.py`) |

The head unit builds the app with its own BMW SDK. No BMW code is in this repository, and nothing deploys to a
car automatically.

## Licence and credits

Luma as a whole is **GPL-3.0-or-later** ([LICENSES/GPL-3.0.txt](LICENSES/GPL-3.0.txt)), because it contains Meridian, Copyright (C) 2026 Drake1804.
Its other own code, a renamed copy of M Track by markwwd, stays available under MIT (`LICENSE`). It also includes the MGU App Kit (MIT), the cluster-render Node client (MPL-2.0) and glyph
atlases rendered from Inter, Saira and Barlow (SIL OFL 1.1). It is built on the work of robertnisipeanu
(cluster-render, MGU Store), cauliflowermossgrape (MGU App Kit), bimmer-lab, pinguinooo and Hyperionism:
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Luma is unofficial and has no affiliation with BMW AG. BMW, iDrive and M are BMW trademarks. Always follow the car's own warnings and set up the app while parked.
