# GRAVITY WORKS — Build, Break & Launch

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Siksuk72/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Siksuk72/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A physics sandbox game for make.fun's **best-physics-sandbox-game-20261129-0300** bounty.

Build structures and vehicles from beams, blocks, wheels, balls, ropes, springs, thrusters and balloons on a sunset valley with a river gap — then press Space and let gravity, wind and breakable joints do their work. Joints snap when stretched too far; bridges sag, towers topple, rovers fly.

## Three challenges + free build

- **BRIDGE THE GAP** — bridge the river so the red ★ crate rolls onto the far bank and rests there. Budget: 80 bolts.
- **SKY TOWER** — stack parts above the gold line and hold them for 3 seconds. Budget: 90 bolts.
- **ROVER RUN** — build a rover, hold D to motor the wheels, cross the gap and reach the flag. Budget: 90 bolts.
- **FREE BUILD** — no budget, no goal. Breaking joints scores style points.

## Controls

| Input | Action |
| --- | --- |
| Mouse / keys 1–0 | Pick a part from the rail, click to place it |
| Q / E | Rotate the part you are placing |
| Space | Test your build / back to build |
| D (hold) | Motor the wheels |
| F | Toggle thrusters |
| Grab tool | Drag parts (in build: move them; in test: drag them live) |
| Erase tool | Remove a part (refunds half its bolts) |
| R | Rebuild · C clear all · P pause · H help · M mute |

Gravity and wind are adjustable from the top bar. Parts pin together where their ends meet — triangulate long spans or they will snap.

## Tech

- Static files under `game/`, no build step, no network requests.
- Physics: [matter-js 0.20.0](https://brm.io/matter-js/) (MIT), vendored as `game/vendor/matter.min.js`.
- All art drawn in code; all sounds synthesized with WebAudio.
- Screenshots in `screenshots/` are real renders of the game's own code, staged by `game/src/shots.js` (`?shot=cover|flight|build|win`).

## Play

```sh
node serve.ts   # serves game/ at http://localhost:8080
```

## License

MIT — see `LICENSE`. matter-js is MIT, (c) Liam Brummitt.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
