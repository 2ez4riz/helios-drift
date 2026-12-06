# HELIOS DRIFT: Frontier Atlas

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/2ez4riz/helios-drift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/2ez4riz/helios-drift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A complete, original top-down space exploration game in HTML5 Canvas 2D —
offline, keyboard + mouse, no assets, no network requests. Built for the
make.fun bounty **"Make the best space exploration game"** ($175, 50 places).

## The game

You fly one ship out of **Helios Anchor** into a 4000×4000 sector. Map all
**8 frontier sites** with the Pulse Scan (hold Space / left click for 3 s
inside the scan ring, slow enough to hold the lock), collect **ORE** and
**DATA**, dodge 85 drifting asteroids and 6 radiation clouds, and come home
to refuel, repair, and fit 4 ship upgrades. When the **ATLAS reads 8/8**,
fly to the **Aether Gate** and press E for the Warp Jump. One good run takes
about 6 minutes — and the tank will not make it without two refuels.

- **Fuel & hull:** idle drain, thrust drain, scan cost, asteroid hits
  (12/20 HULL), radiation (6 HULL/s). Run dry near the outpost and the
  Emergency Tow still saves you; run dry anywhere else and you drift.
- **Outpost:** dock (E), Refuel +25 (5 ORE), Fill Tank (1 ORE = +5 FUEL),
  Repair, and 4 upgrades — Ion Thrusters, Cryo-Fuel Cell, Deep-Field
  Scanner, Titanium Hull + Rad Shield. Broke and under 35 fuel? Emergency
  Fuel is free, so a run can never soft-lock.
- **HUD:** fuel/hull/ore/data/atlas bar, waypoint pill with live distance,
  edge-of-screen chevron, Discovery Log with real field notes, sector radar
  minimap that always matches the ATLAS count, and a side drawer for the
  outpost that never covers the ship.
- **Sound:** fully procedural WebAudio (thruster hum, scan ping, mapping
  chime, collision, warp sweep). `M` mutes.

## Controls

| Input | Action |
|---|---|
| `W` / `↑` | Main thruster |
| `S` / `↓` | Retro-brake / reverse |
| `A` / `D` or `←` / `→` | Steer (mouse aim takes over when the mouse moves) |
| `Space` (hold) / left click (hold) | Pulse Scan |
| `E` | Dock / undock / engage warp jump |
| `1`–`4` (docked) | Buy upgrade 1–4 |
| `R` / `F` (docked) | Refuel +25 / Repair +25 |
| `P` / `Esc` | Pause (Esc also undocks) |
| `M` | Mute |

## Play it

```bash
node serve.ts            # http://localhost:8080
```

No build step, no install. Node 22+ for the hand-in program:

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

## Files

```
main.ts                 hand-in entrypoint (Node 22 stdlib only)
serve.ts                local static server (dev convenience)
vendor/makefun-game.ts  make.fun kit library, copied unchanged
game/
  index.html            1280x720 canvas + status line
  src/
    config.js           all tuning, palette, sites, upgrades, HUD layout
    random.js           mulberry32 deterministic RNG
    world.js            sector build + spatial queries
    physics.js          ship motion, collisions, fuel, scan
    ai.js               autopilot (verify + staging + hands-off demo)
    input.js            keyboard/mouse -> drive + action bit-flags
    render.js           sector, HUD, minimap, screens
    sound.js            procedural WebAudio
    shots.js            deterministic staging for the 4 screenshots
    main.js             boot + fixed-step loop + state machine + __helios hook
screenshots/            4 real renders of the game's own code
```

Staging hooks for verification: `window.__helios` (`game`,
`setAutopilot(bool)`, `snapshot()`) and `?shot=navigation|scan|outpost|
warpgate&seed=7`, which plays the real game forward to the staged frame
and then sets `window.__shotReady`.

## License

MIT — see `LICENSE`.
