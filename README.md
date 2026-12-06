[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/sugeng-22/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/sugeng-22/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Starward Survey

An original space exploration game for the desktop browser. You captain the
survey ship **Kestrel**, charting the procedurally generated **Veiled Reach**:
nine star systems, each with its own star and two to four orbiting planets,
generated from a single seed so every voyage is reproducible.

## The voyage

- **Fly** inside a system with thrust-and-drift physics: the ship keeps its
  momentum, the star bends your course, and planets are solid.
- **Scan** planets from orbit to learn what they hide — ancient ruins,
  skywhale pods, iridium veins, phantom signals, derelict wrecks, biolume
  groves, fuel caches — then **land** to catalogue the find.
- **Discoveries pay credits** and fill the cargo hold; the survey log on the
  right of the screen records everything you find.
- **Jumps burn fuel by distance**, so the route across the sector chart is a
  real decision. Run dry and drift, and the tow-service will haul you home
  for half your credits.
- **Port Meridian**, your home port, is the depot: refuel, deposit cargo,
  and fit upgrades — an extended fuel tank, cargo racks, an ion lattice
  engine (cheaper jumps) and a long-range scanner.
- **Win** by cataloguing **12 discoveries** and then jumping to the
  **Aurelian Core**, the Sector Heart, whose archive opens only to a
  completed survey.

## Controls

| Key | Action |
| --- | --- |
| W / ↑ | Thrust |
| A D / ← → | Steer |
| S / ↓ | Brake |
| E | Scan a planet in range / land on a scanned planet |
| M | Sector chart (star map) |
| Click, then ENTER (or double-click) | Select a system and jump to it |
| B | Depot (at Port Meridian) |
| R, 1–4 | Refuel / buy upgrades at the depot |
| X | Call the tow-service when adrift |
| ENTER | Launch / start a new sector |

## Running it

The game is static files under `game/` with no build step and no network
requests — serve the folder with any static HTTP server, or use the bundled
one:

```
node serve.ts        # then open http://localhost:8080
```

`?seed=N` chooses the sector; `?shot=start|play|map|end&seed=1` renders the
deterministic scenes used for the screenshots in `screenshots/`.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `game/src/config.js` — tuning numbers, prices and palette.
- `game/src/random.js` — the seeded generator everything is built from.
- `game/src/sector.js` — sector, system, planet and discovery generation.
- `game/src/state.js` — game state and rules: jumps, scans, landings, depot.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — synthesized sound (no audio files).
- `game/src/render.js` — all canvas drawing: starfields, planets, ship,
  chart, HUD and the survey log.
- `game/src/shots.js` — the deterministic `?shot=` scenes.
- `game/src/main.js` — boot and the fixed-step game loop.

Licensed under the MIT License (see `LICENSE`).
