# Safety

Luma draws over BMW's speedometer and tachometer. It is designed so that BMW's own display comes back whenever
it should, and never shows numbers it does not have.

## What stays BMW's, always

- **Warning lights (telltales)** are drawn by the KOMBI *above* the panel Luma draws on (cluster-render.conf:
  "over the gauges and under the telltales (VERIFIED on the car)").
- **Warnings and open doors:** the KOMBI locks the panel's slot and takes Luma off screen by itself
  (cluster-render README, Arbitration).
- **BMW's gear letter** in the bottom row is left uncovered (a window in Luma's background), so the gear BMW
  shows is always visible.
- **BMW's parking-brake light** (the red (P) at the top right) is always left uncovered, in a window of its own. AUTO H
  beside it has a window too (*Ring → BMW's AUTO H* can close that one, never the (P)'s). Under
  iD7 Track the phone's map in the right wing covers AUTO H while it is there; the (P) stays open.
- **BMW's recognized speed-limit sign and LIM ASSIST do not show under the Ring, Apex, Vista, iD7 Track or iD8 Focus** (it covers their places and says nothing in
  their stead). Horizon, iD8 Road View and iD8 Sport show the limit they read from the car (the last two: *Speed limit*, can be switched off).
- **System → Speed limit signals, Drive signals** only reads a file on the head unit (its list of interfaces). It subscribes to nothing.
- **Nothing is written to the car.** Every signal is a read-only subscription or getter. There is no coding, and no
  change to firmware or to other apps' configuration.
- **No diagnostic request as delivered. One setting makes an exception:** *Settings → Car → Boost from the engine computer* (off). Some cars send no boost
  (a 530e answers 255, "none", every time); with it on, Luma reads the pressure from the engine's unit as an OBD scanner does (UDS service 22 and OBD
  service 01, seven identifiers, `mt_dme.js`). The kit's `readonly-diag.js` throws on anything but a read before it leaves the head unit: no session, no
  write, no routine, no clearing of faults. It asks only while a gauge shows boost, the car sends none, and speed and revs are alive; one request
  at a time, a round every 0.4 s, and without an answer after 2, 5, 30 and then 300 s. No answer is a dash. Keep it off while a scan tool or a coding app
  is connected: they share one link.

## When Luma releases the cluster

It checks every 33 ms while showing (4 times a second otherwise). The first condition below that fails hides
every layer in the same tick: cluster-render flushes a target's changes together, so the theme goes whole. After
the conditions all hold again, it waits 1 s before showing.

| Reason (as shown on Home / System) | Condition | Can it be switched off? |
|---|---|---|
| Luma is switched off | Home → Luma OFF. The renderer connection closes and cluster-render drops every layer at once | it is the switch |
| Off: the DISABLE file is in the app's data folder | a file named `DISABLE` exists (checked every second; a failed check counts as found) | no |
| Stopped after repeated errors | 5 errors in 10 s. Closed until Luma is switched off and on | no |
| The cluster renderer has paused Luma | cluster-render's loss guard quarantined the app (its layers made the KOMBI restart) | no |
| cluster-render is not available | no service, or one without text layers (cluster-render < 0.9.0; Horizon needs 0.10.0) | no |
| The cluster refused part of the theme | an effect layer or asset in `error` (a shader the KOMBI did not compile, memory full) | no |
| BMW display restored | Home → BMW display now, until Resume or the next driving-mode change | it is the switch |
| A Check Control message | each new message (`newCCMessage`, or an entry of `basicList` that becomes active: `activeState` AKTIV) gives way for 7 s (15 s if chosen), or until it has gone again but at least 4 s; the same message once more within 10 minutes does not (BMW has just shown it); in iD7 Track, iD7 M-Sport and iD8 Road View, Sport, Focus and Drive the message has a place at the foot instead (a hole over the strip, for up to 15 s) and the theme stays, unless BMW marks it red or that is switched off (*Settings > Alerts*; iD7 Track has its own switch); setting *While any is active* gives way as long as any entry is active (until the car reports it INAKTIV) | strict option only |
| Waiting for the Check Control signal | at start, until the Check Control list has come (at most 10 s, or 1.5 s after its interface subscribed) | no |
| The cluster is showing a warning / BMW is using the cluster panel | the panel is locked, or parked behind BMW's content. The theme stays ready behind it, unseen, and cluster-render shows it again the moment BMW is done; after 60 s Luma lets go, and waits 10 s before asking again. Horizon lets go at once, and waits 2.5 s, or 10 s if BMW took the panel twice within 20 s | no |
| The start-up animation plays (2.5 s, once per start) | only while the car stands (up to 3 km/h): the needles run up and back, the speed and gear figures stay the car's own; the moment it moves, the true picture shows | yes |
| No current vehicle speed | no valid `statusCarSpeed2` for 1 s (0.5 to 3 s; no saved value can go outside these bounds), or once the car marks it invalid for 0.5 s: a dash stands in its place, never the old number, and 4 s later Luma leaves (Horizon: at once) | the time only |
| No current engine speed | no valid `statusEngineSpeed2` for 1.5 s, or once the car marks it invalid for 0.5 s: a dash, and 4 s later Luma leaves. An rpm of 0 (the engine off) may be 10 s old while speed comes, then it is a dash too, but no reason to leave | no |
| An error | three errors within 10 s hide the theme at once and keep it hidden for 2 s (one alone is logged); the supervisor's loop always goes on | no |
| BMW's BC card (BC peek) | BC button setting "Show BMW's BC" after a press | setting |
| BMW display in this driving mode | the mode is set to BMW cluster | settings |

Speed and rpm are notified by the car only when they change. When no notification has come for 200 ms, Luma
asks the car (the getter, one request at a time, backing off after failures). A speed that stops completely is
therefore released, not frozen on screen. System → Status says what BMW's cluster last came back for.

**The Ring, Apex, Vista, iD7 Track, iD8 Road View, iD8 Sport, iD8 Focus, iD8 Drive, iD7 M-Sport and Horizon** follow the same table; Horizon adds reasons of its own (docs/VERIFICATION.md). When the speed falls silent on the road, Horizon asks the car, but believes an unchanged answer for 5 s at most after the last number the car sent by itself: a sensor that stopped must not leave an old speed standing. The Ring's map slot is asked for only while the theme shows, so the phone's map goes back
to its own place when BMW's cluster returns. Slid aside, the ring stays clear of BMW's gear letter, and nothing in it flashes
more than twice a second.

## If the app itself stops (the Ring; Horizon's layers go when its connection closes)

- **Crash or exit:** the socket to cluster-render closes and the service drops every layer at once.
- **Hang (the Node process alive but stuck):** every effect layer's alpha (the ring, its needle, the gauges, gear and
  speed) follows a shared value whose own value is 1. While showing, Luma restarts an animation every
  200 ms that holds it at 1 for 2.5 s and then fades it to 0. Text layers cannot follow a shared value, so each
  one's colour gets a fade of its own, re-armed every 1.5 s, holding for 2.5 s (speed, gear and rpm; the other texts every 7 s, holding for 9 s). If the app hangs, a KOMBI that
  plays renderer animations fades everything out within about 2.5 s (the lettering that seldom changes within
  9 s), and BMW's cluster shows. (A text layer's colour is premultiplied in the service, so its fade ends at
  0,0,0,0: transparent, not a colour drawn added on top.) A G01's
  KOMBI was seen not to play renderer animations (adam_shiftlights, adam_mtrack). On such a car the own value 1
  keeps the theme drawn, so it never goes blank by mistake, and only a crash or exit removes it. Whether this
  car's KOMBI plays them is a car check (VERIFICATION.md). Setting: System → Safety → Renderer watchdog.
- **cluster-render dies:** the KOMBI drops its content within about 10 s (its per-client watchdog), and the
  service restarts. Luma reconnects, rebuilds and checks every guard again before showing.

## Values

- Every readout comes from a car signal. With no valid value (none sent yet, or one the car marks invalid, speed and rpm for 0.5 s) it reads
  `--` (dashes), the gauges are empty and the needle is gone (no rpm is not shown as 0, and not as EV). Nothing is
  estimated or invented. The car sends most values only when they change, so between messages the last valid one
  stays; speed and rpm are asked for when none came for 200 ms (above), and the clock runs on from the cluster's
  last time (the cluster's own --:-- is kept).
- The tyre pressures and temperatures are BMW's own TPMS values, read (never written) every 10 s; BMW's TPMS
  telltale and its tyre page stay the authority. The pressure unit (bar, psi or kPa) is taken from the first value
  that says it for sure (an inflated tyre) and then holds, so a flat tyre reads as one. Luma only colours a tyre amber when it is 0.3 bar under the
  car's own target pressure, and shows nothing it does not receive.
- The speed is the car's `statusCarSpeed2` (the vehicle speed). BMW's speedometer usually reads a little high by
  design. **Speed calibration** (0 to +6 %, default 0) lets the number match BMW's; it never reads below the
  vehicle speed.
- The demo plays simulated values only while the car is parked (speed ≤ 3 km/h, in P or N, speed signal fresh; no
  gear known is not parked), marked **DEMO** on the cluster, and stops the moment the car moves. The test pattern has
  the same rule, and gives way for every reason the theme does (a Check Control message, BMW display now, ...).

## Before driving with it

Run the parked checks in [VERIFICATION.md](VERIFICATION.md) first. Do not change settings while driving.

## The head-up display

Luma's part of it (off as delivered) has a connection of its own and hides on: Luma switched off, the DISABLE file, repeated errors, *BMW display now*, and speed or rpm that are missing, with the same times as the
cluster. The watchdog fade is armed there too. BMW's own lists and pop-ups on the head-up display come first: cluster-render gives way to them by itself. A Check Control message takes Luma off the cluster, not off the
head-up display, where BMW's own pop-up takes the place by itself. The Compass style reads the car's heading and how fast it turns (read-only; no position). Between two headings it moves by the car's own turning, once a corner has shown which way round that counts. With none, one the car marks invalid, or none for 5 s
while driving, it shows a dash and no points of the compass; the rest stays. A fault there is logged and never counts against the cluster; after three it stays off until it is switched off and on.
