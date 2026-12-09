# Roadmap

## Phase 1: tactical slice (done in v0.1)
Patrol into contact on a generated highland-jungle map. Real OOB, command delay, fire and maneuver, suppression, cover vs concealment, wounds and medic, ambush AI, after-action.

## Phase 1.x: tune from play (v0.2 to v0.5 done)
Done: auto cover, route options, queued orders, inspector, AAR, dragging wounded, radio and fire support, medevac, tactical orders, persistent platoon, four extra scenarios, fog of war, synthesized sound.
Still to do:
- (done v0.6) Scenario: the player's own ambush, with a marching enemy column AI and an `On signal` fire discipline. To do later: claymores/trip signals, an outpost or listening post order, enemy column that deploys to flank instead of breaking away.
- Squad AI feel (enemy flanking, bounding speed). Stuck rate is about 0.3% in tests; keep watching.
- Better contact reports (clock/compass calls), real LOS-based fog (currently a visual mask).
- Mines are only found by proximity; add a probe/engineer order and booby-trap variety.

## Phase 2: campaign layer
v0.7 done: firebase screen, company commander tasking (7 task types, intensity-steered), firebase attack mission, day counter and calendar. v1.0 done: item-level supply and requisition (7 items). To do: more items (hand grenades, claymores, smoke, mortar and artillery rounds tied to fire support availability, foot care, insect repellent, mail), supply by helicopter (see below), weight and fatigue over a long patrol, pilferage and sharing between squads.
v0.9 done: tour clock (365 days, DEROS per man, rotation, holdovers, staff job offer, tour end screen). To do: show days-to-DEROS on the roster, short-timer behaviour in the field (more cautious), mail and 'Dear John' events tied to personalities.
v0.8 done: stand-down at base camp with day choices, events, leave to Saigon and morale into the field. Still to do in this phase: make shelling and false alarms playable (take cover on a base map), men's trouble tied to personalities (Phase 4), a drawn firebase map you can walk around, bunker/perimeter building, the CO tasking other attached platoons (see below).
 (next: firebase loop and company commander tasking)
Firebase loop: orders from the company commander, patrol/ambush/recon-by-assignment, rest and menial details, shelling and false alarms, leave. Tour clock (12 months, rotation, extensions). Dynamic area intensity.

## Phase 3: radio and air
Radio net with unguaranteed answers: artillery/mortars, gunships, medevac, helo lift, resupply at helipads.

## Phase 4: deep systems
Item-level supplies and requisition, medical system (wound types, evac chain), personalities and traits, promotions and replacements.

## Phase 5: art and periods
Base art, more scenarios and period packs, port to Godot if warranted. Move to Claude Code + git when multi-file work gets heavy.

## Added from play-testing notes (Dylan)
- **Helicopter resupply and helipads.** (v1.2 done: the resupply ship `Slick` and the field LZ. Still to do: a permanent firebase helipad, mail and men on the lift, lift availability tied to weather and intensity.) A support asset in `support.json` (a new `KINDS` handler, per `docs/SUPPORT.md`) plus a supply mechanic: a helipad at the firebase and a landing point in the field, loads of ammunition, water, rations, medical stores, mail, and men. Depends on item-level supply (Phase 4).
- **Attached platoons under a company commander.** The company commander tasks several platoons, not just the player's. Other platoons are attached and report in, can be asked for support or relief, and have their own fights on the radio net.

## Work order for the autonomous batch (v0.6.1 onward)
1. Firebase loop and company commander tasking
2. Rear-area downtime and leave (done v0.8)
3. Tour clock and rotation
4. Item-level supply and requisition
5. Soldier personalities (done v1.1; to do later: personality-driven rear events, barracks fights, traits that grow from combat)
6. Helicopter resupply and helipads (then attached platoons)

## Beta Stage 1 progress
- 1a done (v1.3.0): character creation, trust and standing meters, hidden stress with symptoms, Lieutenant death and epilogue (basic).
- 1b done (v1.4.0): three-block day, base hub with places, tasking not offered every day, free quick visits. Not yet: the Office has only the casualty board (paperwork arrives in 1d); the TOC has no radio net or intel yet; the perimeter posture is only recorded (`dayState.flags.perimeter`) for event cards in 1c; the mission cost of 2 blocks, 5-day gap and effect sizes are my guesses (assumptions: change them in `base.json` `days`/`places`). Loadout locking (day 2 of an operation) waits for Stage 3.
- Next: 1c the event card engine and about 30 cards; 1d paperwork forms (morning report, AAR, letters to families, requisitions, awards and promotions, leave and R&R, Article 15, equipment loss); 1e the Captain's personality and bad orders; 1f the 9-line medevac with autopause; 1g settings and the hotkey sheet.
- Gaps in 1a to revisit: the Lieutenant's traits do not yet change relations with the Captain (no Captain personality yet); `navigation` on `mapreader` is stored and unused until Stage 2; the epilogue has no medals or letters yet (those come with 1d); stress has no visible effect in the NCO or medic reports yet (needs the aid station menu).

## Playtest-1 design corrections (branch fix-playtest-1, v1.5.0)
Dylan's playtest changed BETA_DESIGN sections 3, 4.2 and 4.17 to 4.20. Built: A two location kinds with a data model (`locations.json`), B arrival and in-processing, C generated missions and radio taskings, D squad choice and a firebase garrison, E return leg and extraction, F trickling green replacements, G mine and booby-trap spotting and decisions. Still open: a clickable map (later), folding the stand-down into the rear hub, hand-testing the garrison probe and the firebase attack.
**Assumptions to confirm (nothing here is researched):** the rear and firebase building lists; how long a company stays at a firebase before moving; replacement and recovery day counts; the intel rating scale A to F and 1 to 6 (from memory); grid references are generic; leaders, gunner, medic and RTO are filled instantly in the field; return-ambush chances and lift wait times; the mine spotting multipliers by experience; engineer arrival time. A web check of firebase rotation, in-processing and replacement practice is still to do.
**Balance warning:** the crude tour-sim bot now loses its LT often and averages around 76 percent strength. Mines are far deadlier on unswept trails (a passive column hits about two on the cache mission). A human who marks and avoids should do much better, but this needs a real playtest.

## Playtest-1 addendum (v1.5.0, same branch)
Done: start-at-rear confirmed and tested; the card X works in every mission and Esc and click-outside close it (see BUGS.md); firebase construction with work details and a priority queue (4.21); a status strip, roster, "Yourself" view, requisition tracker and in-tray; squad details at the rear (club, sports, inspection...) that move morale, readiness and drill; four new map taskings and four non-combat details (4.22); the Stage 1c event-card engine with 31 cards and `docs/WRITING.md`.
**More assumptions to confirm (invented, not researched):** structure labor sizes and build order; stay length at a firebase (30 to 48 days); detail effects on morale, stress and readiness; how fast the idle penalty bites (3 days); the 25 percent denial chance when standing is low; the cards (all invented, period voice from general knowledge); the detail risk numbers.
**Not done:** engineers as a separate source of labor and building supplies (everything is man-days now; no sandbags or wire stock is used); readiness only affects the off-screen garrison, not the tactical sim; a time budget for the player's own day beyond blocks; paperwork (1d); the Captain's personality (1e); the 9-line (1f); settings and hotkeys (1g); a map of the base; the arrival scenes are still skippable (a single button).

## Beta plan (docs/BETA_DESIGN.md): what the code already does, and where it disagrees
The owner's beta plan is `docs/BETA_DESIGN.md`. This is Claude's comparison of that plan with the v1.2 code. Stage numbers are the plan's.

**Already in the code (extend, do not rebuild)**
- Stage 1: a firebase screen with the Captain's tasking (`company.json`, `sim/company.js`), a stand-down with leave and a daily event (`rear.js`), supply and requisition screens (`supply.js`), personalities with traits, hometowns and nicknames (`personality.js`), a medevac and a resupply ship (`support.js`), morale per man, a tour clock with DEROS and a staff job offer (`tour.js`), campaign autosave, the F8 debug copy. These become the seeds of the Office, TOC, Supply, EM club and Hooch menus.
- Stage 2: fog of war, auto-cover, bounding and suppressive fire in `ai.js`, `On signal` fire discipline, the point man. Squad leaders and men are not yet fallible (no getting lost, no MIA).
- Stage 3: loadout and a locked-supply idea exist only as a firebase-screen purchase, not as a multi-day operation.

**Where the plan and the code disagree (the owner should know)**
1. **The Lieutenant does not die in the campaign.** `campaign.apply` sets the LT back to `active` after every mission (`m.isLt` carries on). A mission ends with `lt_down`, but the campaign goes on. The plan says the campaign ends if the LT dies, with an epilogue. Stage 1 must change this (and add an epilogue stub).
2. **No character creation.** The LT is a roster slot with a generated name. The plan requires creating him from scratch every time.
3. **Calendar versus the plan's day.** Today one campaign step is one mission and the calendar jumps `daysPerMission` days. The plan wants a day of three time blocks. Stage 1 replaces the step.
4. **No event cards, paperwork, trust or battalion-standing meters.** There is a single `standing` number (the first sergeant's detail raises it) and morale per man. Nothing else of section 4.3 to 4.5 exists.
5. **Missions are 420 m maps**, one fixed timeout of 1200 s. The plan's 1 to 2 km maps are Stage 2 work (rendering and sim performance not yet measured).
6. **The hot LZ and cache tasks:** fixed in Stage 0 (see CHANGELOG v1.2.1). Stage 0 is otherwise done; the hot LZ balance is unconfirmed by hand.

**Assumptions Claude is making (owner to confirm)**
- The beta calendar runs 2 days per mission (`daysPerMission` 2 in the `beta` profile of `tour.json`) so that 60 days is roughly 25 to 30 missions plus stand-downs. Replacements arrive with a full 365-day tour (`arrivalDays`), the LT and the campaign end on day 60.
- The staff-job offer is moved to day 40 in the beta profile; its text no longer says "six months".
- Stage 0's 60-day simulation uses a crude scripted platoon leader, so its casualty numbers are a floor, not a forecast for a skilled or careless player.
- Per the plan's section 0.7, every historical detail (forms, medals, weather, events) will be researched before it is written. Until then forms and medals use generic names.

## Addendum: VISION_V2 alignment (2026-12-09)
Order of work follows VISION_V2 section 8: bug fixes (done), purpose audit (`docs/AUDIT.md`, small fixes done, big cuts wait for Dylan's yes), autonomous harness and dev menu (done), reshaped rear base (in progress).
- Done: rear places supply, personnel office, battalion HQ, mess hall, club, PX, motor pool, airfield, hospital, chaplain; 11 named recurring people; morning report and family letter as fill-in-the-blank paperwork with truth versus lies.
- Next in the rear: sleeping and quarters, supply tasks while waiting for assignment, awards, leave and Article 15 forms, AAR and casualty report forms, arrival scenes that show their effect numbers, folding the old stand-down screen into the hub.
- After the rear: stress as visible states (calm, shaken, rattled, panicked, shut down); "Man down!" caption; fog of war that follows what men see; bare firebase with a mortar attack within about 2 days then night attacks; mission variety (cordon and search, LZ security, medevac, base defense).
- **Assumptions to confirm:** the cast's names, ranks and favors are invented; standing thresholds for favors (35 to 65) and the audit chance (12 percent plus 5 percent per lie) are guesses; letter effects are guesses; whether the S-1 would really check a morning report against the aid station book is unverified.

## Addendum: formations, movement techniques and autonomous tactics (2026-12-09)
Done: squad formations (file, staggered column, wedge, line, vee) with spacing set by ground, foliage, mines and expected contact; techniques (traveling, traveling overwatch, bounding overwatch) chosen by contact risk, with a manual override; platoon column, wedge and vee moves (lead squad, HQ behind it, MGs up, others flanking); security sectors and all-around halts; human factors (green or shaken men bunch and drift, NCOs correct them in the log); formation icon on the unit card and drawn on the map; spread-out squads hear orders later. Squad leaders take initiative after contact; VC rear guard, support-triggered break, flank, sniper shoot-and-move; mines on bends. Sources: `docs/references/` (see its README).
**Unverified, flagged:**
- Spacing numbers (file 5 m, staggered 7 m, wedge 8 m, line 7 m, vee 8 m) and the terrain, mine and night multipliers are tuned for the sim. Sources gave "about 10 m in a wedge" and "at least 10 m for platoon formations" in the current manual FM 3-21.8 only as typical values; I found no Vietnam-era figure. A 5 m staggered interval is not confirmed.
- Whether the vee is used by a squad in Vietnam-era doctrine, I could not confirm. It is in the game for platoon use and available to squads.
- The FM 7-8 text itself was not available to me; I used FM 3-21.8 summaries (which supersede it) and the 1963 FM 23-12. The 1968-era FM 7-8 may differ.
- Staggered column as the default on roads and trails is Dylan's instruction; the sources I found list column, wedge, file and line.
- Reaction times, hesitation chances, cooldowns, break thresholds and the VC flank, rear guard and sniper numbers are invented.
- Night spacing needs a night flag on missions, which no mission has yet (the hook is in place).
- The sector of fire is shown and held but does not yet change detection (perception is all-round).
- Not done: VC baiting, fighting from villages among civilians, mines in front of ambush positions, re-ambush, stand-to, FM 21-50 layouts.
