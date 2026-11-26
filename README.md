# SKYWARD POST

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/to-rubot/skyward-post/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/to-rubot/skyward-post/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

An original chase-view flight game for the desktop browser, built for
make.fun's **best-flight-game-20261126-0057** ("Make the best flight game").
No build step, no dependencies, no network: serve `game/` with any static
file server and fly.

## The game

You are the valley's mail pilot. Three sorties stand between you and the
evening off, each asking something different of the aeroplane:

- **Mission 1 · Ring Run** — eight rings down the valley. Bank for the line,
  watch the altitude, and remember every ring is also a fuel cache.
- **Mission 2 · Canyon Targets** — five rings, then strafe four fuel dumps.
  Their flak reaches 200 m, so a firing pass is a decision, not a reflex.
- **Mission 3 · Storm Delivery** — gusts over the ridge road, four rings,
  and then the point of the whole day: land on the runway at the valley's
  end. Slow, low and lined up, or bounce off and go around.

The flight model rewards discipline: climbing trades speed away, a steep
bank bleeds it too, the throttle lever stays where you leave it and the
tank burns faster at full power, and below stall speed the nose drops by
itself. Fuel and hull carry across the day; the tank is refilled each
morning and the ground crew patches what they can.

- **Bank** — A/D or arrow keys, or lean the mouse
- **Pitch** — W/S or arrow keys, or move the mouse up and down
- **Throttle** — Shift up, Ctrl down (or E/Q)
- **Fire** — Space or hold the mouse button
- **Pause** — P · **Mute** — M · **Restart** — R

The cockpit panel is live: airspeed, altitude, attitude and heading gauges,
a throttle quadrant, and fuel and hull bars. The HUD strip repeats altitude,
speed and heading in numbers, with the mission and the distance to the next
ring. All sound is synthesised live with WebAudio — a two-oscillator engine
that follows the throttle, wind that grows with speed, and the guns, rings,
flak and arrivals. The best score is kept in `localStorage`.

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
deterministically through the game's own screenshot scenes, flown by its
autopilot:

- `game/?shot=start&seed=1` — the title over a live valley
- `game/?shot=play&seed=1` — a piloted run at the rings
- `game/?shot=end&seed=1` — the crash screen after a careless dive

## Layout

- `game/index.html` — the page (canvas + status line)
- `game/src/config.js` — all tuning: plane, fuel, guns, runway, palette
- `game/src/terrain.js` — the generated valley: fields, river, village, ridge
- `game/src/missions.js` — the three sorties as data: rings, targets, weather
- `game/src/world.js` — the simulation (flight model, rings, guns, flak, landing)
- `game/src/render.js` — every drawing: sky, terrain, aircraft, HUD, gauges, screens
- `game/src/input.js` — keyboard and mouse controls
- `game/src/audio.js` — WebAudio-synthesised engine, wind and effects
- `game/src/random.js` — the seeded random source
- `game/src/shots.js` — the deterministic screenshot scenes and their pilot
- `game/src/main.js` — screen flow and the fixed-step game loop

MIT licensed — see `LICENSE`.
