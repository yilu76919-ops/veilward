# Veilward — a survey of the Veil Nebula

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/yilu76919-ops/veilward/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/yilu76919-ops/veilward/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An original space exploration game for the desktop browser, built for the
make.fun bounty "Make the best space exploration game". You fly the survey
ship **Longlight** across one sector of the Veil Nebula: read its worlds,
follow the signals some of them carry, and bank **300 data** before your
fuel and your Sol run out.

- **Route decisions** — far worlds pay more data; every burn is fuel you
  cannot spend twice.
- **Fuel with a way back** — skim a gas giant's rim to scoop fuel, or strip
  a derelict station's sealed tanks.
- **Discoveries that move you** — three worlds carry a signal; scanning one
  reveals a hidden anomaly worth a fortune in data.
- **A log that remembers** — every survey writes its finding into the
  ship's log, and the expedition is judged against its charter at the end.

## Play it

The game is plain static files under `game/` — no build step, no network.
Serve the folder any way you like, for example with the included server:

```
node serve.ts            # then open http://localhost:8080
```

Controls: **W/A/S/D or arrows** to fly (or hold the pointer to steer and
burn), **E / Space** held beside a world to scan it, **C** for the survey
chart, **M** to mute. All sound is synthesised live with WebAudio; all art
is drawn in code on a canvas.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with the vendored library.
- `game/index.html` — the page; `game/src/` — the game, one job per file:
  `world.js` builds the sector, `ship.js` flies, `scan.js` surveys,
  `render.js` draws space, `hud.js` draws the console, `screens.js` the
  title, chart and homecoming, `audio.js` the synthesised sound,
  `input.js` the controls, `shots.js` the screenshot stagings.
- `screenshots/` — four real renders of the game in a browser.
- `vendor/makefun-game.ts` — the make.fun dossier library, as issued.

## License

MIT — see `LICENSE`.
