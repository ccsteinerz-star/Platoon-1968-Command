# Platoon Command: notes for Claude Code

Vietnam platoon-command sim. Beta shape (Dec 2026): a **menu-driven career game** (week loop, 3 actions a week, stats, events, filtered feed, about 52-week tour) with the existing tactical combat, later wrapped in WEGO rounds of 15 seconds. The player is the Lieutenant. Web now (single self-contained `dist/game.js`); `.exe` wrapper much later; Godot is NOT planned. Owner Dylan is not a programmer: plain-English reports.

## Read in this order
`docs/HANDOFF.md` (where we are), `docs/VISION.md` (intent and which doc covers what), `docs/CAREER_LAYER_DESIGN.md` (**wins on conflict**), `docs/CAREER_LAYER_PLAN.md`, `docs/MASTER_PLAN.md` (live checklist), `docs/ARCHITECTURE.md`, then as needed `docs/VISION_V2.md`, `docs/ANSWERS.md`, `docs/SUPPORT.md`, `docs/references/NOTES.md`. Older docs carry a "superseded" note at the top.

## Rules
- `src/sim` and `src/core` must not touch the DOM; they run in Node. Systems talk through `w.bus` (combat) and the career feed, not by importing each other (`tests/architecture.mjs` enforces layers).
- Era content is data in `data/packs/<id>/` (new data file: add it to `pack.json` `files`). No hardcoded weapon, unit, stat, action, event or mission details in the engine.
- All randomness through a seeded rng (`world.rng`, or the career rng from `makeRng`).
- Only named imports and `export function/class/const/let` in `src/` (the bundler is a regex rewrite, see `tools/build.mjs`; no aliases, no mid-line `//` in one-line blocks).
- PC only. No phone layouts.
- **Purpose rule (enforced by `tests/career_lint.mjs`):** every stat, action and screen must matter, be thought out, be clear and have depth; each must change something the player can see.
- Gains are small, returns diminish, stats decay without upkeep, goals pull in different directions: no strategy may max everything (`tests/career_bots.mjs`).
- Several variants for every voice line and event text. Ask Dylan first when a change shifts balance a lot.
- Copy mechanics from other games, never names, art, text or assets.
- Branch `career-layer` for the career work (old `fix-playtest-1` holds the pre-career game); small commits; no merge to main or PR unless asked. Do not edit `docs/CAREER_LAYER_DESIGN.md` (Dylan's); `docs/VISION.md` was replaced once on purpose and is otherwise Dylan's.

## Commands (see the run-tests skill)
- `node tools/build.mjs` rebuilds `dist/game.js`. `node tests/all.mjs` is the full suite with fuzz (15+ minutes, run in the background).
- Career: `node tests/career.mjs`, `node tests/career_lint.mjs`, `node tests/career_bots.mjs 40`.
- Combat: `node tests/smoke.mjs`, `node tests/batch.mjs 12 assault [mission]`, `node tests/ambush.mjs 8 good`, `node tests/fuzz.mjs 40`.

## Combat balance targets
Patrol (assault bot): about 4 to 5 KIA, 3 down, 5 wounded of 34. LT downed at least once in a tour about 65%. Do not change combat in the career batches.

## Token savers
`dist/` and the PDFs in `docs/references/` are denied for reading in `.claude/settings.json`; use the notes files. Skills in `.claude/skills/`: run-tests, stage-report, add-content, research-notes.
