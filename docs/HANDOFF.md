# HANDOFF: for a fresh Claude Code session

Read this, then `CLAUDE.md`. That is enough to continue.

## Where we are
- Branch: `career-layer` (pre-career game lives on `fix-playtest-1`). Latest tag: see "Tags" below.
- Direction (Dylan, Dec 2026): the beta is a **menu-driven career sim** (week loop, 3 actions a week, stats, events, filtered feed, ~52-week tour), with the existing tactical combat later wrapped in WEGO rounds. `docs/CAREER_LAYER_DESIGN.md` is the source of truth and wins on every conflict. `docs/CAREER_LAYER_PLAN.md` lists the build plan and every doc conflict and how it was settled.
- **Batch A (foundation): done.** The career sim runs headless: week loop, stat model, actions, events, feed, money, saves, purpose lint, bots.
- **Batch B (career hub UI): done.** New career menu, one-screen creation, one-screen hub, seven views, 22 actions, three minigames, real patrols from the hub, save on quit. Old hub and creation reachable only with `?legacy=1`.

## How to run
- Build: `node tools/build.mjs`, open `index.html` (or `npm start`). Headless career: `node tests/career.mjs`, `node tests/career_lint.mjs`, `node tests/career_bots.mjs 60`.
- Full suite with fuzz: `node tests/all.mjs` (15+ minutes; run in the background and do not edit source while it runs).
- Combat tests as before (`tests/smoke.mjs`, `batch.mjs`, `ambush.mjs`, `fuzz.mjs`).

## Where each system lives
| System | Files |
|---|---|
| Week loop, state, saves, missions, OER, promotion | `src/sim/career/career.js` |
| Stat model (caps, diminishing returns, decay, words) | `src/sim/career/stats.js`, data `career_stats.json` |
| Actions (odds, hints, running one) | `src/sim/career/actions.js`, data `career_actions.json` |
| Events (draw, choices with hinted odds, validation) | `src/sim/career/events.js`, data `career_events.json` |
| Feed with severity and weekly collapse | `src/sim/career/feed.js` |
| Effects applied to stats, money, men | `src/sim/career/effects.js` |
| Who reads each stat, combat modifiers | `src/sim/career/readers.js` (combat mods are computed and tested; wired into the sim in Batch E) |
| Bot players | `src/sim/career/bots.js` |
| Settings, tour, money, timeline, formulas | `data/packs/vietnam-1968/career_config.json` |
| Screens (for the lint) | `career_screens.json` |
| Roster, real missions, wounds | the old `src/sim/campaign.js` (reused, not changed) |
| Combat (unchanged) | `src/sim/world.js`, `ai.js`, `combat.js`, bus in `src/core/bus.js`, systems in `src/sim/systems.js` |

## Decisions made and why
- Career creation is cosmetic only (Dylan, decision 8): the lint proves two different backgrounds give identical stats.
- Roster comes from the old `Campaign` so named men with traits already exist; the career never imports the combat World except via an optional `opts.World` when creating the roster.
- Randomness: every roll comes from `makeRng(seed, week, counter)`, so saves never reroll.
- Anti-grind: 3 actions, diminishing returns `(1 - x^2)`, a repeat penalty within a week, decay unless an upkeep action was done, stress that cuts the odds, and a patrol that eats two actions. Tuned with bots (`tests/career_bots.mjs`): the all-rounder tops out near 70, a focus bot reaches 80 to 94 in its focus and ends weak elsewhere.
- Money has a weekly cost (officers paid for their own mess) so it competes with care packages, R&R and savings.
- Hidden stats show as words (trust, OER on delivery); enemy activity is hidden and read through events.

## Open conflicts and flagged assumptions
- All real-world numbers in `career_config.json` marked ASSUMPTION or `verify` (pay, promotion timing, savings interest, Tet and Khe Sanh dates) need a source check.
- Event text has 2 variants per outcome (3 for the event text itself); more variants in Batch C.
- The old d20 rear checks, the 22-button base hub and dialogue creation still exist in code (retired from the UI in Batch B); `tests/all.mjs` still runs them.
- Unused data settings from the old audit (`haltAllAround`, `rearDeg`, `defendable`, `perSquadCover`) still await Dylan's answer.

## UI map
| Piece | Files |
|---|---|
| Hub, tabs, event and tour-end overlays | `src/ui/career/app.js` |
| Creation | `src/ui/career/creation.js` |
| Minigame screens / logic | `src/ui/career/minigames.js` / `src/sim/career/minigames.js` |
| Wiring (career save, start a patrol, apply the result) | `src/main.js` (`startMission`, `openHub`, `cstore`) |
| Browser test | `tests/browser_career.cjs` (run in the background, it plays 52 weeks) |

## Next (from `docs/MASTER_PLAN.md`)
Batch C (events, war timeline, mission delivery, promotion, awards), D (WEGO), E (career to combat wiring), F (balance and playtest).

## Tags
`beta-career-A` after Batch A; `beta-career-B` after Batch B. Tag pushes have failed in this environment before; check `git tag` locally.
