# Batch and phase reports (plain English)

## Phase 1: measurement and test tools

**Why the old ambush test lied.** The test "player" sprang the ambush the moment any enemy was near any of our men, which is almost always the far end of our line meeting the lead man. So it fired on the first man, and the ambush looked weak. It also laid the platoon out as a clump spread across the trail, with some men standing three or four metres from the path, so the point man walked right into them.

**What was found while fixing it (real game problems, not only test problems):**
- Men told to hold fire or wait for the signal still wandered off toward cover the moment the enemy came into view. That broke every ambush line. Fixed: men on hold/signal lie still until somebody fires or is hit (`src/sim/ai.js`).
- The game gives the player no way to lay a squad in a line *alongside* the trail. A squad moving "in file" ends up following its leader's footsteps onto the trail. A hand-placed perfect line gets about 12 of 24 enemy killed; a line made with real orders gets under 5. This goes into Batch 4 (facing, arcs, ambush line tool).
- The enemy column is long (about 150 m) and the kill zone is 50 m, so at the moment of spring only a third of it is in reach unless the platoon is laid out along the whole column.
- The "sprung by" label is occasionally wrong (one in twelve perfect runs says "spotted" when we fired first). Phase 3.

**New tools.**
- `node tools/ambush_card.mjs 12 perfect` (or `good`, `poor`, `loud`, `lazy`, `early`, `late`): per-run and summary scorecard: time to spring, who sprang it and whether the label is right, enemy in the kill zone, how many of those fell, escapes, our losses, rounds by machine guns and by rifle squads. `--save file.json` stores it, `--base file.json` compares to a saved one. Baselines are in `tests/baseline/`.
- `node tools/review.mjs 2 60 --ambush`: now ends with a **Judge** section that measures the self-play campaigns and the ambush against your targets and prints OK/OFF lines (LT downed in a campaign, rifle squad rounds, patrol deaths, ambush yield for a perfect and a poor setup).
- `tests/ambush_card.mjs` checks the tool itself.

**Baseline numbers (12 runs each, 24 enemy):**
| setup | men in kill zone at spring | enemy down | escaped | our dead / down / wounded | rifle rounds | MG rounds |
|---|---|---|---|---|---|---|
| perfect (hand-placed line) | 11.3 | 12.1 | 11.9 | 0.7 / 0.9 / 2.2 | 90 | 223 |
| good (real orders) | 3.3 | 4.6 | 19.4 | 1.6 / 1.8 / 4.8 | 36 | 404 |
| poor (close to trail) | 1.0 | 2.5 | 21.5 | 0.8 / 1.6 / 2.8 | 25 | 356 |
| loud (fires at first sight) | 0 | 1.5 | 22.5 | 0.1 / 0.4 / 2.5 | 10 | 456 |

Against your decision (perfect 60 to 80 percent of kill-zone casualties, poor 20 to 40): perfect is 100 percent and poor is 100 percent of one man, so the yield needs work in Phase 2, mostly "some always escape" and the rifle squads barely firing.

**Test first:** open the ambush mission (`index.html?mission=ambush_set`), put the squads in a line beside the trail, hold fire, and watch whether the point man walks into your men.
