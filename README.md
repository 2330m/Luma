<p align="center"><img src="apps/luma/icon.png" width="120" alt="icon"></p>

<h1 align="center">Luma</h1>

<p align="center">Five full-screen instrument cluster themes for BMW iDrive 7 (MGU), trimmed from <a href="https://github.com/FDX100/KB">KurdBimmer Themes</a> by FDX100.</p>

> Install at your own risk, as with any non-BMW app on a head unit. The original author tested these themes on a BMW G20 with iDrive 7.

This is its own app (id `luma`), so it installs next to KurdBimmer Themes rather than replacing it. Run only one cluster app at a time.

## Themes

| | |
|---|---|
| <img src="docs/themes/alpina.png" width="440" alt="Alpina"> | **Alpina**<br>Chevron scales with light blue hatched bands, blue glass panels, the ALPINA wordmark. |
| <img src="docs/themes/concept.png" width="440" alt="Concept"> | **Concept**<br>Curved glossy gauges with an amber swoosh; Waze oval in the middle. |
| <img src="docs/themes/live.png" width="440" alt="Live Cockpit"> | **Live Cockpit**<br>Blue speed chevron, red rev chevron, fuel and oil bars. |
| <img src="docs/themes/starlight.png" width="440" alt="Starlight"> | **Starlight**<br>A night sky of stars, a glowing ring with a tall thin speed, and the revs as two fans of numbers. |
| <img src="docs/themes/dewdrop.png" width="440" alt="Dewdrop"> | **Dewdrop**<br>Rings of water drops round a thin speed, a slanted glass panel, a power arc and the music playing. |

Default theme: **Starlight**. Alpina, Concept and Live Cockpit are locked for the very first start after a fresh install (they are the heaviest for the cluster's GPU) and unlock at the next app or car start.

## Install

You need a BMW iDrive 7 head unit with the [MGU Store](https://github.com/robertnisipeanu/mgu-store) and the **cluster-render** app (from [robertnisipeanu/idrive-apps](https://github.com/robertnisipeanu/idrive-apps)). Every theme draws through cluster-render, so install it first.

### From GitHub (online)

1. In the MGU Store open **Settings → Add source** and type **`<your-github-user>/<this-repo>`** (or the link `https://github.com/<your-github-user>/<this-repo>`). When it asks what to follow, pick the **main** branch.
2. Install **cluster-render** first if it is not on the car yet (from [robertnisipeanu/idrive-apps](https://github.com/robertnisipeanu/idrive-apps)).
3. Install **Luma**. The Store builds it on the car from this repository (`mgu-repo.json`), and updates it when the version in `app.json` goes up.
4. Open **Luma** from the apps menu on the center screen and pick a theme on the Themes tab.

### From a USB stick (offline)

On a computer with Node 18 or newer, using the Store's installer:

```sh
git clone https://github.com/robertnisipeanu/mgu-store
git clone https://github.com/<your-github-user>/<this-repo>
cd mgu-store
node deploy/mgu-install.js usb-repo <stick> ../KB
# optional: put cluster-render on the same stick
node deploy/mgu-install.js usb-repo <stick> github:robertnisipeanu/idrive-apps
```

`<stick>` is the stick's mount point (`E:\` on Windows, `/run/media/<you>/USB` on Linux). In the car open **MGU Store, USB** and install cluster-render, then Luma. Copying files onto the stick by hand does not work; the stick must be written by `usb-repo`.

## Using it

- **Look:** choose the theme, and optionally one per drive mode (Comfort, Sport, Eco Pro).
- **Hybrid and electric cars:** with "Change with the drive mode" on, the Themes tab also has **Hybrid** (engine running) and **Electric** (engine off) cells: pick a theme for each, or leave "Same" to follow the drive mode. The state comes from the engine speed, has to hold for 6 seconds, and the theme changes at most every 20 seconds, so a hybrid starting and stopping its engine in traffic does not keep redrawing the cluster. On a car without a hybrid system, leave both on Same.
- **Map:** turn on "Show Waze map inside the theme" and use Waze on Cluster (robertnisipeanu). Themes with a map window open it; the others ignore it.
- **Settings:** units, clock, fuel tank size, redline and shift point, shift lights, night colours, warnings.
- **Charging view** (Luxe): when the car is parked and the battery charge is rising, the middle shows CHARGING with the estimated kW, the battery bar and the time to full. It is worked out from the battery charge (the charger unit isn't read), so it appears a few minutes after you plug in, and the kW needs the right **Battery size** on the Settings tab.
- **ABS lamp (Arc Digital):** dim until the car brakes hard (0.65 g or more), then it lights.
- **Badges and logos:** every theme shows your model badge, as text or as your own logo PNG (see Badges and logos below).
- **Clean RAM** (Settings tab): once after the install, frees what the app itself holds (loaded fonts, decoded logos, its readings history), draws the theme again and collects the JavaScript heap, then shows how many MB it freed. It cannot free the head unit's other memory (that takes root), and it can be used one time only.
- **Restart cluster** (Settings tab): drops the theme, resets the cluster's control unit the way BimmerCode does (UDS ECUReset to the KOMBI, address 0x60) and draws the theme again. Only while the car stands still; the cluster is dark for about 20 seconds.
- **About:** credits and the **Language** switch (English / Kurdish Sorani).

## Badges and logos

The **Badge** tab picks your model (1 Series to XM, i, Z4, ALPINA ...). Every theme has a place for the badge, in a spot that is free in that theme.

- **Text:** with nothing else set, the badge is the model's name in the theme's own font ("BMW" lettering optional).
- **Logo:** the app ships **no BMW, M, i or ALPINA artwork** (those are trademarks, and this repository is public), so the logos are your own PNG files. Put them in the app's data folder, `logos/`, and the badge shows the logo instead of the text, in every theme. The Badge tab shows which file it found.

File names, the first one that exists wins:

| File | Used for |
| --- | --- |
| `m340i.png`, `x3-m40i.png`, `i4-edrive40.png`, `b3.png` ... | that model (lower case, dashes) |
| `alpina.png` | ALPINA models |
| `i.png` | i4, i5, i7, iX and their M versions |
| `m.png` | M models and M Performance (M135i, M340i, X3 M40i, XM ...) |
| `bmw.png` | every other model |

Transparent PNG, any size up to 4096 px, 8 or 16 bit, not interlaced; it is scaled to fit the theme's spot. Put the files on the car over SSH:

```sh
./scripts/logos.sh root@<car-ip> bmw.png m.png i.png alpina.png
```

The app looks at the folder every few seconds, so no restart is needed. **Badge style** picks *Logo beside the text* (the default), *Logo only* or *Text only*; where a theme's spot is too narrow for both, the logo shows alone. `tools/logo_png.sh Mlogo.eps logos/m.png` turns an EPS (or PDF, SVG) you have into the PNG. On the bench, put the files in `bench/.data/luma/logos/`. The `logos/` folders are git-ignored, so the pictures are never committed. A theme made with `tools/gen_*.py` gets its badge from `tools/badge_spot.py` (one line in each generator): add a spot there for a new theme.

## If something goes wrong

- **Safe first start:** Alpina, Live Cockpit and Concept, the heaviest themes for the cluster's GPU, are locked (greyed out with a padlock) for the first start after a fresh install, so the first thing you see is a light theme. They unlock the next time the app starts, or the next time the car starts. An install that already has saved settings is not locked.
- **Black cluster, or nothing shows, the first time:** tap **Cluster black? Restart it** at the top of the Themes tab (parked; the same button is on the Settings tab). Then pick a theme on the Themes tab. A fresh install now shows the theme in every drive mode; with "Change with the drive mode" on, a drive mode you left on *BMW's own* shows BMW's cluster.
- **Slow or steppy needles:** Settings tab, **Cluster update rate**: Smooth is 20 a second, Balanced 12, Light 8. If a heavy theme lags, try Starlight or Dewdrop.
- **The cluster dips or restarts while driving:** note the theme, the app version and the Settings tab's last line (it now says when the app redrew many times, or lost its connection to cluster-render), and open an issue with the cluster-render log (`/var/opt/cluster-render/log/cluster-render.log`).

## Try it without a car

```sh
node bench/server.js luma     # then open http://localhost:8078
```

The bench draws the cluster and the center-screen page with simulated car data. Pick a theme on the Themes tab. Saving a layout or `shared/` file rebuilds and reloads it. See `bench/README.md`.

## Make your own theme

1. Write `tools/gen_<name>.py` (copy `tools/gen_apex.py`) that writes `apps/luma/hud/layouts/<name>.json`. The widget types are listed at the top of `shared/hud.js`.
2. Add a palette to `shared/hud_themes.js` (copy the `apex` entry).
3. Add `["<name>", "<Title>"]` to the four theme lists in `apps/luma/app.json` (`hudLayout`, `inComfort`, `inSport`, `inEco`), and a caption to `tags` in `apps/luma/main.js`.
4. Check it in the bench. The cluster draws at most 8 layers per connection; give widgets `"conn": 2` or `3` when a layout needs more.
5. Make its picture: `python3 tools/previews_kb.py luma 8078`.

More in `docs/DEVELOPING.md`.

## Kurdish (Sorani)

- `shared/ckb.js` shapes Arabic-script letters into their joined forms, puts a line in right-to-left order (Latin words and numbers keep their direction) and turns digits into Arabic-Indic ones.
- The letter forms come from Noto Sans Arabic (SIL OFL): `python3 tools/ckb/bake_arabic.py` bakes them into `kit/runtime/fonts/arabic*.json` and `shared/ckb_table.js`.
- Translations live in `tools/ckb/catalog.json` (English string to Sorani, `{n}` for a number). `python3 tools/ckb/make_catalog.py` writes `shared/ckb_catalog.js` and lists strings with no entry; those stay English.
- **The translation has not been reviewed by a native speaker.** Corrections to `catalog.json` are welcome.

## Build

```sh
python3 kit/tools/build.py luma     # writes dist/luma@<version>.mgu and .tgz
```

The build needs the BMW `oap-sdk`, which the Store makes on the car. In this repository `oap-sdk/` is a stub for the bench, so those files are for testing only; do not copy them to a car.

## Credits and licence

- Made by **FDX100**, https://github.com/FDX100.
- Built on [bimmer-lab/apps](https://github.com/bimmer-lab/apps) (Cluster Themes, MIT) and cauliflowermossgrape's [MGU App Kit](https://github.com/cauliflowermossgrape/idrive7-apps) (MIT). Every original bimmer-lab theme has been removed; only the themes made here remain.
- Cluster drawing by [cluster-render](https://github.com/robertnisipeanu/idrive-apps) and the [MGU Store](https://github.com/robertnisipeanu/mgu-store) by robertnisipeanu.
- Fonts: Barlow, Orbitron, Outfit and Noto Sans Arabic, all SIL OFL. See `apps/luma/NOTICE`.
- Some themes were drawn after photos of real clusters. They are original drawings, not BMW or Alpina artwork. BMW, M and Alpina are trademarks of their owners; this project is not affiliated with them.
- MIT licence, see `LICENSE`.
