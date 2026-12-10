# Platoon Command: notes for Claude Code

Vietnam platoon-command sim. The player is the Lieutenant; squads take orders through NCOs with command delay. Real time with pause. Web now (single self-contained `dist/game.js`), Godot later.

Read `docs/VISION.md` first (what Dylan wants the game to become), then `docs/ARCHITECTURE.md`, then `docs/SUPPORT.md` for the radio/air system, `docs/ROADMAP.md` for what is next.

## Rules
- `src/sim` and `src/core` must not touch the DOM; they run in Node.
- Era content is data in `data/packs/<id>/`. Do not hardcode weapon, unit or mission details in the engine.
- All randomness goes through `world.rng`.
- Only named imports and `export function/class/const/let` in `src/` (the bundler is a regex rewrite, see `tools/build.mjs`).
- PC (mouse and keyboard) is the target platform. Do not spend effort on phone layouts.

## Commands
- `node tools/build.mjs` rebuilds `dist/game.js` (open `index.html`, or serve the folder).
- `node tests/smoke.mjs` quick run. `node tests/batch.mjs 12 assault [mission]` balance runs.
- `node tests/orders.mjs`, `node tests/support.mjs`, `node tests/ambush.mjs 8 good` feature checks. `node tests/fuzz.mjs 40` random orders and support calls over all missions (looks for exceptions, NaN, out of bounds).
- `node tools/review.mjs 2 40` self-play content review: plays whole campaigns and flags boring missions, repeated lines, broken text, contradictions (`--md file` saves it). `node tools/playtest.mjs 2 60` checks invariants.
- `python3 tests/shot.py` browser screenshots through Playwright and Chrome (needs them installed).

## Current balance targets (patrol_contact, assault bot)
About 4 to 5 KIA, 3 down, 5 wounded of 34; LT down in roughly 1 run in 8.
