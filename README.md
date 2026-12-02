# makefun-best-racing-game-01

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/yzrzlrizal-blip/makefun-best-racing-game-01/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/yzrzlrizal-blip/makefun-best-racing-game-01/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Dusk Drift GP** — an original top-down racing game on the Ember Coast Circuit: pick one of three cars that play differently (balanced Comet GT, top-speed Falcon S, grippy Bolt R), race 3 laps against 3 rivals, brake early for the hairpin, drift the S-curves with SPACE, and mind the grass — it eats your speed. Lap counter, speed readout, position, race timer, best lap and a live minimap are always on screen.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — Arrow keys / WASD to drive, SPACE to drift, P to pause, M to mute, R to restart. No build step, no network requests: the game is static files under `game/`, all art drawn in canvas code and all sound synthesised with WebAudio.

## How it works

- `game/src/track.js` — the circuit as a closed Catmull-Rom spline, resampled to a dense centreline with curvature and nearest-point lookup.
- `game/src/physics.js` — arcade car handling with drift, grass slowdown, bumps and lap counting.
- `game/src/ai.js` — rival drivers that brake for corners by curvature and rubber-band to keep the field close.
- `game/src/render.js` — the prerendered track layer, car silhouettes, HUD and minimap.
- `game/src/game.js` — title, countdown lights, racing, results.
- `game/src/shots.js` — staged screenshot states (`?shot=title|race|duel|finish`).
- `main.ts` — copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=wdbz3sg5&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
