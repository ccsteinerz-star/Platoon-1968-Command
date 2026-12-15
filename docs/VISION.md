# Vision (from the project owner, Dylan), updated December 2026

Which doc covers what:
- `docs/VISION.md` (this file): what the game is and why. The intent. Decide in favor of this when a choice is unclear; ask Dylan if it does not cover the case.
- `docs/CAREER_LAYER_DESIGN.md`: the beta shape (menu-driven career, week loop, stats, events, feed, WEGO combat, roadmap A to F). **Wins over every older doc where they conflict.**
- `docs/VISION_V2.md`: detail from the 81-question interview (pillars, the Slice, base life, men, logistics, tone). Still valid where the career design is silent.
- `docs/CAREER_LAYER_PLAN.md`: the concrete build plan for Batches A and B, and every conflict between docs and how it was settled.
- `docs/MASTER_PLAN.md`: the live checklist. `docs/BATCH_REPORTS.md`: what each batch did. `docs/HANDOFF.md` and `docs/CHAT_HANDOFF.md`: pick-up notes for a new coding session and a new design chat.
- `docs/BETA_DESIGN.md`, `docs/ROADMAP.md`, `docs/STATUS.md`: older, partly superseded (marked at the top of each).

Legend for this rewrite: **[KEPT]** unchanged intent. **[CHANGED]** the direction moved. **[DROPPED]** no longer a goal for beta. **[NEW]** added from the career design.

## What the game is
[KEPT] A platoon-command war game. The player is the platoon Lieutenant with a real order of battle and commands through his NCOs; he does not micro-manage individual men. Tone gritty but sober: immersion and realism over graphic fidelity. More than fights: logistics, downtime and the random personalities of the soldiers are central, and the combat grows out of them.

[CHANGED] The beta is a **career game first**. The main loop is a menu-driven week: pick up to three actions, end the week, read a short feed of what mattered, handle events. About 52 weeks make a tour; the beta ends when the tour does, with a summary of who you were, who you lost and what was written about you. [NEW] Every click gives a result, results are partly random, progress is visible, a week can be skipped, and events interrupt.

[CHANGED] Combat is still the existing simulation (formations, suppression, wounds, command delay), but it is meant to be wrapped in **simultaneous turn-based rounds of 15 seconds** (WEGO) so the player has time to think and does not pause and micromanage. Until WEGO is validated the old real-time combat stays available. [DROPPED for beta] the real-time command map with moving camps and civilians (Alpha).

## Setting
[KEPT] Vietnam, 1968. A fictional company of the 1st Cavalry Division (Airmobile), real area near Camp Evans, Jan 1968 (Operation Jeb Stuart), I Corps. Intensity varies. Era content lives in data packs; other periods must be addable later.

## Combat
[KEPT] Realistic gunfights at distance, jungle as barrier and concealment, squads react on their own, medical system with wounds, medics, buddy aid, dragging, evacuation. [NEW] Stats from the career layer must really change combat: fitness, marksmanship, tactics, respect, stress. [KEPT] Men are bold, steady or scared by personality, and squad leaders handle individuals.

## Radio and air
[KEPT] Mortars, artillery, gunships, air strikes, medevac, resupply; assets are data (`support.json`).

## Beyond the patrol
[KEPT, now delivered through the week loop] Firebases, a company commander tasking the platoon, rear-area downtime, leave and R&R, tour length and rotation, item-level supply and requisition with visible status, personalities that matter. [CHANGED] The rear is not a walkable base with a long list of places; it is the action list and the event engine. [DROPPED for beta] walkable or isometric base and art for each base.

## Working style
[KEPT] Web first; the `.exe` wrapper comes much later; Godot is not planned. PC only. Small modules, data separate from code, docs current, headless tests passing. [NEW] The **purpose rule** is enforced in code (a lint test): every stat, action and screen must change something a player can see, and must matter, be thought out, be clear and have depth.
[NEW] Copy mechanics and structure only from other games. No names, art, text or assets.

## Claude's proposed additions
(Dylan: this section is mine.)
- Status notes live in `docs/BATCH_REPORTS.md` and `docs/HANDOFF.md`, so this file stays purely intent.
