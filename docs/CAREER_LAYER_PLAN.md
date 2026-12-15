# Career layer: build plan for Batches A and B

Source of truth: `docs/CAREER_LAYER_DESIGN.md` (wins on conflict). This file is the concrete plan and the list of conflicts settled. Branch `career-layer`. Combat is **not** changed in these batches.

## 1. Shape of the code

The career is a new, self-contained sim layer. It owns the week loop and the stats; it **reuses** the existing `Campaign` for the platoon roster (names, traits, wounds, replacements) and for launching and applying real missions. Nothing in the career imports the DOM or the combat `World`.

```
src/sim/career/
  career.js     Career class: state `d`, newGame, doAction, resolveEvent, endWeek, offers, toJSON/from (+ migrate)
  stats.js      the stat model: get/set/add with caps, diminishing returns, decay, words for hidden stats, derived values
  actions.js    action availability, outcome roll, soft hints, effect application
  events.js     event engine: eligibility, weighted draw, choices with hinted odds, validation
  feed.js       feed with severity (routine, notable, important, critical); weekly collapse
  money.js      pay, spend, savings, investments
  readers.js    the registry of everything that reads a stat (odds, promotion, events, offers, combat mods)
  minigames.js  rifle qual, PT qual, requisition form: pure scoring over player input (no DOM)
  bots.js       bot policies used by tests/career_bots.mjs and tools
src/ui/career/
  hub.js        the one-screen layout; creation.js one-screen character creation; minigames.js (DOM for the three games);
  views.js      roster, service record, requisitions, war situation, letters
data/packs/vietnam-1968/
  career_config.json   tour length, pay, ranks, promotion, OER, decay, hint words, money options, mail, war timeline
  career_stats.json    the stat model (A to F) with caps, start, decay, hidden flag, readers
  career_actions.json  about 14 starter actions + deployment actions
  career_events.json   event packs (choices with hinted odds and effects)
  career_screens.json  every screen, what it shows and what it lets you do (for the purpose lint)
tests/ career.mjs  career_lint.mjs  career_bots.mjs  career_events.mjs  career_save.mjs  browser_career.cjs
```
All files are listed in `pack.json` `files`. Bundler rules (named imports, no aliases) apply.

## 2. Data formats

**Stat** (`career_stats.json`): `{ id, group A..F, name, min, max, start, base, decay (per week toward base), upkeep (action ids that count as upkeep), hidden (never shown as a number), words [[min, "word"]...], readers: [{ kind, ... }] }`. A `reader` says what the number does: `odds` (adds to the roll of named actions), `promotion`, `oer`, `event` (event conditions read it), `offer` (quality of missions offered), `combat` (a key in `combatMods`, wired in Batch E), `morale`, `hint`. The purpose lint fails a stat with no reader that the code implements.

**Action**: `{ id, name, where [rear, firebase, any], cost (actions, default 1), money, blurb, skill: [stat ids that raise the odds], outcomes: { great, good, poor, bad: { w (weight), text [variants], fx {stat: [min,max]}, flag } }, minigame (id), requires { rank, week, flag }, upkeep: [stat ids] }`. Outcome weights are shifted by the skill stats and by stress. **Hints** are soft words derived from the weights (never numbers) and the stat families affected; hint accuracy improves with experience and drops with stress.

**Event**: `{ id, title, text [variants], where, weeks [min,max], weight, once, cooldown, when [{stat,min,max}|{flag}], choices: [{ id, text, hint, outcomes: [{ w, text [variants], fx, flag, sev }] }] }`. Every outcome has at least one effect; every effect names a real stat or a defined special (`man`, `flag`, `money`).

**Effect (`fx`)**: `{ statId: delta }` or `{ statId: [min,max] }`, plus `money`, `flag`, `man: {pick: random|worst|best, morale, stress, status}`. Gains pass through diminishing returns: `gain * (1 - ((v-min)/(max-min))^k)`. Losses do not.

**Feed item**: `{ week, sev, text, why }`. Routine items collapse into one weekly summary line. Every line says what changed and why.

## 3. Week loop
Start of week: pending events first (they interrupt). Three actions (rest is an action). End Week resolves in this fixed order: decay, pay and savings, mail, war news and timeline, mission offers, random events, OER and promotion board, tour clock. Week 52 ends the tour (or death). Missions are offered, accepted from the hub, take two action slots, and run through the existing real-time combat; the result is folded in by `Career.applyMission` (wounds and losses via `Campaign.apply`, plus stats, feed and awards).

## 4. Saves
`Career.toJSON()` with `v: 2`; `Career.from` migrates. Old campaign saves (v1, the day-based hub) cannot continue and are offered a fresh career with a one-line explanation. Saved only on quit (`pagehide` and a Quit button), one slot, deleted on death or tour end.

## 5. Retired from the UI (kept in code for the old tests, marked deprecated)
The 22-button base hub and walkable places (`ui/base/hub.js`, `sim/base/day.js` blocks), dialogue-style creation (strengths and flaws; `ui/base/creation.js`), the d20 rear checks (`sim/base/checks.js`; the career uses plain buttons plus three minigames), the old firebase screen. Nothing was deleted (Dylan's no-delete rule); `tests/all.mjs` still runs their tests until Batch F decides.

## 6. Conflicts found between docs, and how each was settled (CAREER_LAYER_DESIGN wins)
| # | Conflict | Settled as |
|---|---|---|
| 1 | VISION_V2/BETA_DESIGN: day split into blocks, choose actions block by block | Week loop, 3 actions per week |
| 2 | VISION.md: "real time with pause" combat | Real time stays until WEGO (Batch D) is validated; WEGO is the target |
| 3 | Dialogue creation with strengths and flaws that change play (lt.json) | One-screen cosmetic creation; career stats start equal, background only flavors text (tests prove no stat effect) |
| 4 | Old meters trust and standing | Renamed and absorbed: `respectMen`, `respectSup`; trust per man stays in the roster and shows as a word |
| 5 | Tour: 60-day beta profile vs 365 days vs 52 weeks | Career uses 52 weeks (`career_config.tourWeeks`); the old tour clock is unused by the career. Roster `cal` is set to week x 7 so old roster code still works |
| 6 | Rear skill checks (d20, my own system) vs "only three minigames, everything else a plain button" | Plain buttons with soft hints; minigames only for rifle qual, PT qual, requisition form. d20 checks retired from the UI |
| 7 | Cast favors (11 people) and event cards (`cards.json`) vs the event engine | Kept as content to migrate in Batch C; not shown in the career until then |
| 8 | VISION_V2 "base places, ten named people in first days" vs "no walkable base" | Named people appear as event and action contexts (talk to NCOs, brief the CO); the cast is reused in Batch C |
| 9 | First mission "around day 2-3" vs week loop | First mission offer in week 2 or 3 (orientation patrol, existing mission) |
| 10 | "Hidden stats" vs purpose rule "must be visible" | Hidden numbers are shown as words or revealed by events (OER on delivery, trust as a word); each hidden stat still has a visible effect |
| 11 | LT "downed 65% per tour" tuned on 60 days | Per-mission rate is kept; mission count per 52 weeks is tuned in Batch F |
| 12 | Saves on quit vs the existing autosave after each mission | Career saves on quit only; `store.save` after missions is not used in career mode |

## 7. Sweep: places that contradicted the new direction (all fixed or marked)
`CLAUDE.md` (rewritten, 29 lines), `README.md` line 3, `docs/VISION.md` (replaced), `docs/VISION_V2.md`, `docs/BETA_DESIGN.md`, `docs/ROADMAP.md`, `docs/STATUS.md` (headers added), skills `add-content`, `run-tests`, `stage-report`; UI text in the menu and briefing that says "campaign" (renamed "career" when the hub is replaced in Batch B), the page title; code comments in `main.js` and `ui.js` that describe the day hub (marked deprecated in Batch B).

## 8. Batch lists
**A:** week loop, stat model, events engine and validation, feed, money core, saves and migration, purpose lint, bots (grinder, balanced, focus x2) and tuning, `combatMods` (declared and tested, wired in E).
**B:** one-screen creation, the single-screen hub, five views, about 14 actions with hints, three minigames, money screens, requisition tracker, mission launch and result, tour-end summary, retire old UI.
**C to F, Alpha, Later:** as in `docs/MASTER_PLAN.md`.
