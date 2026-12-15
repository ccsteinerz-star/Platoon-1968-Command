---
name: add-content
description: Add a mission, card, favor, voice line or other era content as data, not engine code.
---
# Add content
- Era content lives in `data/packs/vietnam-1968/*.json`, listed in `pack.json` `files`. Never hardcode weapons, units, missions or text in `src/`.
- Career: `career/stats.json`, `career/actions.json`, `career/events.json` (see `docs/CAREER_LAYER_PLAN.md`); every stat, action and event needs a real effect and several text variants (`tests/career_lint.mjs`).
- Cards: `cards.json`. People and favors: `cast.json`. Base text and welfare: `base.json`. Missions: `missions.json`. Doctrine numbers: `doctrine.json`.
- Every voice or report line needs several variants (Dylan's rule). Never ship one line only.
- Purpose rule: every button, number and choice must change something the player can see. If it does not, do not add it.
- Choice picks in forms are ORIGINAL option indices, not positions in the shown list.
- Randomness only through `world.rng`.
- After editing: `node tools/build.mjs`, then `node tests/cards.mjs`, `node tests/cast.mjs`, `node tests/loadpack.mjs`, and `node tools/review.mjs 1 30` to catch broken or repeated text.
- Add or extend a test for the new content.
