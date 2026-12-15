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

## Phase 2: balance fixes (before and after)

All numbers come from the new measuring tools: `node tools/ambush_card.mjs 12 perfect|good|poor`, `node tools/night_card.mjs 12`, `node tools/campaign_card.mjs 6 60 4` (plays 18 whole 60-day campaigns on four cores), and `node tools/review.mjs 4 60 --ambush` (the Judge section). You can try any single number without editing data: `PACK_TWEAK='{"doctrine.wounds.ltFactor":0.5}' node tools/campaign_card.mjs 6 60 4`.

### 1. Ambush yield (your decision: most die, some always escape; perfect 60 to 80 percent of the kill zone, poor 20 to 40)
- **Before:** a perfect setup killed 100 percent of the men in its kill zone (12 of 24 overall) and a poor one about 3 men.
- **What changed:** when the ambush opens, a fraction of the column (25 percent when we spring it, 55 percent when they spot us first) are men who were never really in the kill zone: behind a bend, a deadfall, or a man who took the burst. The rounds pass them, they are not pinned, and they go to ground and crawl off into the jungle at right angles to the trail until they are out of sight. Everyone else behaves as before. Settings are in `missions.json`, under `enemy.ambush.column` (`slip`, `disperse`, `dive`).
- **After (12 runs each):** perfect setup 71 percent of the kill zone (9.6 of 24 down, 14.4 escaped), poor setup 31 percent, real-orders "good" setup 35 percent. Our losses fell slightly.
- Machine guns still fire only about 370 rounds in the ambush, not your target of about 1,000: the fight is over in about ten seconds. Getting to 1,000 needs sustained covering fire, which is part of Batch 4 (fire distribution by doctrine).

### 2. Rifle squads firing 0 to 10 rounds
- **Cause:** squads set to "wait for the signal" only fired at enemies they could see themselves. In jungle at that range they usually could not, so they never shot at all.
- **Fix:** once the machine guns open, men on signal now also fire at the places where enemy fire and movement are known, the way men in a real ambush fire into the kill zone.
- **Before and after:** rifle squads in the perfect ambush went from 90 to about 1,500 rounds.

### 3. Night attack too deadly
- **Cause:** on a bare hill only 15 percent of the men were dug in. Every man scrapes himself a hole at a night position, whether or not the firebase has been built.
- **Changes:** a baseline of 50 percent of men dug in (`slice.json`, `nights.baseCover`), and the first night attack now comes at least three days after the mortaring (was one), so the hill has some digging in.
- **Before and after (passive platoon, free fire, 12 runs):** bare hill 0.8 killed + 1.5 down became about 0.2 killed + 1.1 down; hill with some pits 0.3 + 1.3 became about 0.0 + 0.7; fully built hill about 0.2 + 0.3 (unchanged: it was already fine).
- **Still true:** night attacks are about a quarter of all losses in a campaign (about 5 attacks in 60 days). See the open question below on the overall budget.

### 4. Mines
- **Before:** mines caused about 3 percent of serious casualties. Only the mine mission and the cache and road tasks had any.
- **Changes:** every walking patrol now has mines on the trail (patrol, sniper, bunkers approach, escort, cordon, plus road and cache as before). The man on a mine used to die in 28 percent of blasts; now 14 percent (28 of 200 in the test), the rest are wounded, most badly enough to need evacuation. The point man's skill now counts: a veteran finds mines about twice as often as a seasoned man and a green man about half as often (test: 59 against 49 mines found of 60). The Lieutenant follows in the footsteps of the men ahead of him more reliably.
- **Ways the player reduces risk:** the point man, spacing between men (the blast falls off over a few metres), going off the trail (mines are only on the trail), engineers, and probing or blowing a mine in place.
- **After:** mines are 19 to 23 percent of killed-or-down casualties in whole-campaign runs (target: about a third overall, less in heavy fighting).

### 5. Lieutenant casualties
- **Your definition:** the LT is downed at least once in the 60-day campaign, tuned to about 65 percent.
- **Result with no change needed:** with "downed" meaning down or killed (not a light wound), the LT is downed in about 50 to 67 percent of campaigns (8 of 12 in one set, 9 of 18 in another), about 1 mission in 20 to 25. Any wound at all happens in about 90 percent of campaigns.
- **Reported separately now:** wounded and fighting on, down (needs evacuation), and killed. Killed alone is about 17 to 33 percent of campaigns.
- **Question for you:** does "downed (wounded or killed)" mean any wound, or only a wound serious enough to take him out of the fight? If any wound counts, we are at about 90 percent and the LT's damage would need to come down. I left it as "down or killed".

### 6. Bunker fights in single missions
- I could not find a bunker fight showing up in any other mission: bunkers exist only in the bunker complex. What I did find: as a single mission the bunker complex is always fully occupied, and a plain assault bot loses about 7 men for about 3 enemy. In the campaign about half the bunker tasks are empty. **Question for you:** should the single-mission bunker complex sometimes be empty too (like the campaign)? I did not change it.

### Open balance question (needs your decision)
Whole-campaign runs of a careful player lose about 17 to 24 men killed or seriously wounded in 60 days; your target is 10 to 15. Reckless and neglectful play loses 25 to 35, which is right. About 30 percent of the careful total is night attacks, 15 percent is mines on the road task, and about 20 percent is the hot-LZ and medevac missions. A further cut means making enemy forces smaller or fights rarer across the board, which moves balance a lot, so I stopped here. My recommendation: cut the strength of hot LZ and medevac fights by a quarter and reduce night attacks to two per firebase. Say yes and I will do it and re-measure.

## New-player pass (N1 to N10, N12, N13, N8)
Done after your audit decisions. All tests pass (full suite with fuzz, new tests: intent, sergeant, orderreview, orient, and browser tests for the new-player flow and the orientation patrol).

**Small fixes.** Auto-pause on the first contact of a mission (a setting, remembered). Orders now say how long until they reach the squad, with a countdown ring on the map. Repeated "taking fire" lines are merged. Squads stop shouting in the first 40 seconds of a contact. Hover explanations for the jargon. Character creation shows what is still needed and has "Surprise me". Menus on a plain background. The map edge is drawn. The two Captain Hollises are now Whitlock and Hollis; the firebase is Firebase Cutlass.

**Bigger changes.** Contact markers on the map are estimates with an error that grows at night, in jungle and with age. Intent orders (fix, flank, break contact, hold) and multi-select. The platoon sergeant proposes a plan once per contact; a veteran is right about 88 percent of the time, a green daydreamer about 21 percent. The result screen has "What your orders did". Shorter briefing and first-mission coaching.

**Balance (you approved this).** Suppression is now graded (suppressed men fire less, in shorter bursts, and wider) and there is an "exposed" state (surprised, flanked or rushing blind): they hold fire longer, shoot wider and are easier to hit, most at close range. 100-seed patrol results: no orders 4.05 lost; fix plus flank 3.33; every squad charging with no covering fire 6.42. Doing nothing is unchanged from before.

**Orientation patrol.** A quiet walk around the wire offered at the orderly room on day 3 at the rear. Undone errands cost something on the way. "Advance to the next thing that needs you" skips idle days only when nothing is pending.

**Open.** Standing-orders panel (N11), slow-motion brief (B5), your three Phase 2 balance questions, Phase 3.

## Rework batch: the men, the rear, and the architecture
All tests pass (full suite with fuzz; new tests: architecture, courage, checks, inner, memories).

**Easier to change.** The parts of the game now talk through an event bus: the fight announces "a man went down", "first contact", "the patrol is over", and anything that cares (log lines, the men reacting, the inner voice, memories) listens in one file, `systems.js`. A broken listener cannot stop the fight. A new test (`architecture.mjs`) fails if someone makes the code tangled again.

**Men act like men.** Each man is bold, steady, wary or scared depending on his personality and what is happening to him. Scared men lag and fire slowly; bold men go first. Squad leaders steady the men near them and drag back the ones who run, so you rarely have to order one man. New traits: brave and timid. Balance cost is small: with no orders you lose about 4.5 men on the standard patrol (was 4.05); with good orders 3.8 (was 3.3). Good orders still pay and charging blindly still costs most.

**The rear is a game now.** Errands (cot, bunks, gear, records, mess) and all eleven favors from the people at the base are rolls: a twenty-sided die plus a skill that comes from the Lieutenant you built, against a difficulty. You see the odds before you choose how to ask (charm, rank, trade). A great roll gets more than you asked, a miss gets nothing, a botch costs you standing. Spend a favor and you roll twice. Special favors (an early helicopter, a mark on your map) only work on a clean success.

**You feel it.** The Lieutenant has an inner voice: a short italic line at the start, at first contact, when a man goes down or dies, when you are hit, and when the platoon comes home, different for a calm, nervous or hot-tempered man. Men now have memories: froze at the ridge, went first, was talked back to his feet by Sgt Hale, dragged a friend out under fire. They show in the unit panel and on the casualty board ("He ... ."). Bold men now go for a wounded friend even while shots are coming in.

**Open.** More rear scenes (club fight, Article 15 hearing, haggling), letters home that quote memories, a look at how often bold rescues happen in a real patrol (they are rare so far), and your earlier balance questions.

## Career layer, Batch A: foundation (branch `career-layer`, tag `beta-career-A`)
The game's direction changed to a menu-driven career (docs/CAREER_LAYER_DESIGN.md). Batch A builds the engine underneath it, with no screens yet.

**What was built.** A week loop: three actions a week, End Week, and a weekly resolution in a fixed order (decay, pay, requisitions, mail, war news, mission offers, OER and promotion board, the clock, random events). 20 stats in groups A to F as data: the Lieutenant (fitness, marksmanship, tactics, three kinds of respect, stress, health), the service record (reports, marks, awards), the platoon (morale, trust, experience, illness), supplies and base (supplies, weapons, defenses), the war (enemy activity, intel). 22 actions with soft hints, 16 events with choices that carry hinted odds, a feed with four severities where routine lines collapse into one weekly line, money (spend, save with interest, send home, two investments), saves with a version and migration (an old day-based save is refused cleanly), and the combat modifiers the stats will give in a fight (computed and tested, wired in Batch E).

**Anti-grind, proved with bots.** Seven scripted players over 200 seeds: a grinder, a balanced player, an all-rounder who never takes a patrol and rests as little as possible, three focus players (combat, paperwork, men) and a random player. Nobody ends a tour with every core stat at 85 or more (the all-rounder's best weakest stat is 68). The grinder maxes two stats and ends worn out and unpromoted. Each focus reaches 80 to 94 in its own area and ends weak elsewhere. Promotion odds differ by focus. Numbers (final, average): balanced 59 everywhere; combat 80 in fitness, shooting and tactics; paperwork 90 with superiors; men 94 with the men.

**The purpose lint** (tests/career_lint.mjs, 78 checks) fails if any stat is read by nothing real, changed by nothing, or not shown on a screen; if any action has an outcome with no effect or fewer than three text variants; if any event choice has no effect or an unknown stat; if a screen shows nothing or lets you do nothing; if character creation changes a single stat; or if a historical beat is not marked "verify". It caught one real gap (experience was not shown anywhere).

**Tests.** The full suite and fuzz pass on this branch (see the commit); new files: career.mjs (28 checks plus a 120-tour fuzz), career_lint.mjs, career_bots.mjs.

**Architecture check.** The career is a new self-contained layer (`src/sim/career/*`, six data files). It reuses `Campaign` for the roster and `rear.js`/`meters.js` for men's stress and morale, and nothing else; it does not touch the combat sim. Nothing got messier. The old 22-button hub, dialogue creation and d20 rear checks are untouched and still run in the old tests; Batch B retires them from the UI.

**Known problems.** All real-world numbers (pay, promotion timing, savings interest, Tet and Khe Sanh dates) are assumptions marked "verify". Event outcome text has 2 variants each. Mission results in the career are abstract until the real mission flow is wired (Batch B). About 25 events per tour is probably a bit many.

**Cut or deferred.** Fragging events, a stock market (cut by design), separate voice and radio queues, schools and courses as unlockables (stat exists as awards only for now).

**Questions for Dylan.** Is it right that a patrol takes two of your three actions? Is about 25 events a tour too many? Which events from the proposed list come first?


## Career layer, Batch B: the career hub (branch `career-layer`, tag `beta-career-B`)
The career is now the game you see. Start the page and the menu says **New career** (or **Continue career**); the old campaign menu is behind `?legacy=1`.

**What was built.**
- **Creation, one screen.** Name, hometown, commissioning route (ROTC, OCS, West Point), background, education, family, a "Surprise me" button, then a character card and "Report for duty". It is flavor only (the lint proves two different characters get identical stats). You arrive at the rear base in week 1.
- **One-screen hub in a paper-and-stamp style.** Status panel on the left (every stat in groups, as bars and words; hidden ones as words), the actions in the center with three red pips for "actions left", the feed bottom right with a "routine" toggle, and a header with week, weeks to DEROS, rank and money. A last-result card says what your click did and which stats moved.
- **Seven views (tabs):** Actions, Platoon (roster with experience), Service record (rank, awards, reports, marks), Requisitions (tracker), War situation, Letters and diary, Money (spend, save, send home, two investments). An event pops up as an overlay with choices that carry soft hint words, and the tour ends with a summary ("DEROS" stamp).
- **22 actions** with soft hints (never exact odds); the ones you cannot do say why.
- **Three minigames, each under a minute, feeding real stats.** Rifle qualification (click targets; your marksmanship makes them bigger and longer-lived), Physical fitness test (tap on the beat; fitness widens the window and slows the fatigue), Requisition paperwork (copy memo lines into stock codes and quantities; respect from superiors and tactics give you more time; a bad form is sent back and costs stress). A good score means a great outcome, a poor one a poor outcome, same as any other action.
- **Real patrols from the hub.** Take a mission offer (it costs two actions) and the existing tactical game starts: briefing, the map, your orders. When it ends the result is folded into the career (stress, morale, experience, respect, awards, being hit) and you go back to the hub ("Back to the base"). The old rear errands no longer leak into the first (orientation) patrol.
- **Saving:** only on "Save and quit" and when the tab closes, one life; a finished or dead career clears its save.
- **Retired from the UI** (code kept, marked DEPRECATED, reachable with `?legacy=1`): the old 22-button base hub, the dialogue creation, and the old campaign menu.

**Tests and bots.** Full suite with fuzz: see the result line at the end of this report. New: `tests/career_minigames.mjs` (the three minigames' scoring and how stats change the difficulty) and `tests/browser_career.cjs` (a real browser plays: creates a character, does an action, plays the rifle test by clicking targets, quits and continues on the same week, plays the whole 52 weeks to the tour summary, no page errors). The legacy browser tests were pointed at `?legacy=1` and still pass. Career bots and the purpose lint unchanged and passing.

**Architecture check.** UI is in `src/ui/career/` (`app.js` hub, `creation.js`, `minigames.js`); minigame logic is in `src/sim/career/minigames.js` (no DOM, seeded, tested). `main.js` only wires: it owns the career save, starts a patrol and feeds the result back, and `tests/architecture.mjs` still passes. One small tidy-up came out of it: `window` was a field name in the PT game and tripped the no-DOM-in-sim check, renamed.

**Known problems.** The patrol's map and briefing are still the old look (WEGO and the restyle come later). Which patrol you get is still the old company tasking, not a pick of yours. Minigame art is plain (boxes and rings). The "Save and quit" button is low contrast. Events per tour (about 25) still a bit many. The tour-end screen is brief (no per-chapter recap yet).

**Cut or deferred.** Pause on minigames, a mini tutorial, sound for the minigames, a "letters" compose screen (you read letters; you write one with the Letter action).

**Questions for Dylan.** (1) Play it and tell me what feels like a chore: which action would you never click? (2) Should a patrol take 2 actions or the whole week? (3) Are the three minigames the right three, and are they too long or too short? (4) Does the paper style read well on your screen?
