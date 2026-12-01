[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/yuumu2/best-arcade-game-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/yuumu2/best-arcade-game-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**Competition:** [make.fun/bounty/best-arcade-game-20261201-2000](https://make.fun/bounty/best-arcade-game-20261201-2000)

# STARFALL ARENA

An original fixed-screen arena shooter built for the make.fun best arcade game bounty.

## Play

Run `node serve.ts` and open `http://127.0.0.1:8080` in a desktop browser. The game uses only the static files under `game/`.

- Move with the arrow keys or WASD. Hold Z or Space to fire.
- Keep kills less than two seconds apart to build your multiplier. Drifting cores extend the chain, and narrowly passing enemy shots pays a graze bonus.
- Press R to restart. After clearing Wave 10, R starts the next loop at higher speed.

## Capture and package

Run `CHROME_BIN=/path/to/chromium node capture.mjs` to capture the four sequences in `shots.json`. The command feeds Chromium the local static files through its debugging pipe. Where Chromium cannot run, `node tools/capture-cairo.mjs` renders the same sequences with the same game drawing calls using Cairo, Python 3 and Pillow. Both commands accept an optional output directory for comparing reruns. Compare runs from the same backend.

Run `node main.ts` to package the contest entry into `/output`. For local comparison, pass a fresh output directory as the first argument.

## Submission title

STARFALL ARENA - 10 waves in the Wasp: 4 drone types with readable attack tells, combo chains and graze bonuses that pay for risk, shield pickups, and the Dreadnought boss on waves 5 and 10
