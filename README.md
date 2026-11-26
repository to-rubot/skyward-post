# SKYWARD POST

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/to-rubot/skyward-post/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/to-rubot/skyward-post/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

An original pseudo-3D flight game for the desktop browser, built for make.fun's
**best-flight-game-20261126-0057** ("Make the best flight game"). No build step,
no dependencies, no network: serve `game/` with any static file server and play.

## The game

You are the valley mail pilot in a little orange aeroplane, seen from a chase
camera over patchwork fields, a winding river, roads, a village, trees and high
ground to the west. The HUD shows altitude, speed and heading; the cockpit panel
along the bottom has lit round gauges — airspeed, altitude, an artificial
horizon and a compass — plus throttle, fuel and hull readouts.

- **Mission 1 · Ring Run** — fly through 8 rings over the valley. Each ring pays
  +100 points and a little fuel.
- **Mission 2 · Canyon Targets** — thread 5 rings and shoot 4 fuel dumps with
  Space or the mouse button. Fly low near a live dump and its flak eats your hull.
- **Mission 3 · Storm Delivery** — gusts shove you sideways through 4 rings, then
  land on the runway: come in **slow, low and lined up**, or you bounce and must
  go around; slam it or stall onto it and you crash. A safe touchdown pays +500.

Fuel burns faster at full throttle, so speed is a decision. Too slow and the
plane stalls — nose down and add throttle. The best score is kept in
`localStorage`.

## Controls

- **Bank / turn** — A / D or arrow keys, or move the mouse
- **Climb / dive** — W / S or arrow keys, or move the mouse
- **Throttle** — Shift up, Ctrl down (E / Q also work)
- **Fire** — Space or hold the mouse button
- **Pause** — P · **Mute** — M · **Restart** — R · **Start** — Enter or click

All sound is synthesised live with WebAudio — propeller engine, wind, gun,
ring chimes and the crash — and all art is drawn in code on a canvas.

## Run it locally

```sh
node serve.ts            # http://localhost:8080
```

## Hand it in (make.fun)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` using the kit's `vendor/makefun-game.ts` (unchanged).

## Screenshots

The three shots in `screenshots/` are real renders of this code, staged
deterministically through the game's own screenshot scenes with an autopilot:

- `game/?shot=start&seed=1` — title screen over a live flight
- `game/?shot=play&seed=1` — a piloted ring run in progress
- `game/?shot=end&seed=1` — the crash screen after a careless dive

## Layout

- `game/index.html` — the page (canvas + status line)
- `game/src/config.js` — all tuning: plane, fuel, gun, rings, runway, landing, palette
- `game/src/terrain.js` — the valley: field cells, river, roads, village, elevation
- `game/src/missions.js` — the three sorties: rings, targets, the storm landing
- `game/src/world.js` — the simulation (flight physics, stall, wind, flak, landing judgement)
- `game/src/render.js` — the chase view, terrain, aircraft, HUD and cockpit gauges
- `game/src/input.js` — keyboard and mouse controls
- `game/src/audio.js` — WebAudio-synthesised engine, wind and effects
- `game/src/random.js` — the seeded random source
- `game/src/shots.js` — the deterministic screenshot scenes and their autopilot
- `game/src/main.js` — screen flow and the fixed-step game loop

MIT licensed — see `LICENSE`.
