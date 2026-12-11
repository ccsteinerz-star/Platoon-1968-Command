# Platoon Command: notes for Claude Code

Vietnam platoon-command sim. The player is the Lieutenant; squads take orders through NCOs with command delay. Real time with pause. Web now (single self-contained `dist/game.js`). No Godot plan. Owner Dylan is not a programmer: plain-English reports.

## Read in this order
`docs/VISION_V2.md` (what he wants; supersedes conflicts), `docs/MASTER_PLAN.md` (what is done and next), `docs/ANSWERS.md` (his decisions), `docs/ARCHITECTURE.md`, `docs/SUPPORT.md`, `docs/ROADMAP.md`, `docs/references/NOTES.md` (manual findings). Never edit `docs/VISION.md`.

## Rules
- `src/sim` and `src/core` must not touch the DOM; they run in Node.
- Era content is data in `data/packs/<id>/`. Do not hardcode weapon, unit or mission details in the engine.
- All randomness goes through `world.rng`.
- Only named imports and `export function/class/const/let` in `src/` (the bundler is a regex rewrite, see `tools/build.mjs`; no aliases, no mid-line `//` in one-line blocks).
- PC only. No phone layouts.
- Purpose rule: every feature, button and number must change something the player can see.
- Several variants for every voice line. Ask Dylan first when a change shifts balance a lot.
- Work on branch `fix-playtest-1`; small commits; no merge to main or PR unless asked.

## Commands (see the run-tests skill)
- `node tools/build.mjs` rebuilds `dist/game.js`. `node tests/all.mjs` is the full suite with fuzz.
- `node tests/smoke.mjs`, `node tests/batch.mjs 12 assault [mission]`, `node tests/ambush.mjs 8 good`, `node tests/fuzz.mjs 40`.
- `node tools/review.mjs 2 40` self-play content review. `node tools/playtest.mjs 2 60` invariants.

## Balance targets
Patrol (assault bot): about 4 to 5 KIA, 3 down, 5 wounded of 34. LT downed at least once in a 60-day campaign about 65%.

## Token savers
`dist/` and the PDFs in `docs/references/` are denied for reading in `.claude/settings.json`; use the notes files. Skills in `.claude/skills/`: run-tests, stage-report, add-content, research-notes.
