# Master plan (live checklist)

> **Direction change (Dec 2026):** the beta is the career layer (`docs/CAREER_LAYER_DESIGN.md`, wins on conflict). The checklist below is the new batch list; everything older in this file is history from the real-time-hub era and stays for reference.

## Career batches (current)
- [x] Batch 1: fix-first items, measurement tools, audit fixes (rework batch done on `fix-playtest-1`; open items carried: slow-motion brief B5 (replaced by WEGO), view cones, three balance questions for Dylan)
- [ ] **Batch A: Foundation** (week loop, stat model, event engine, feed, saves, purpose lint, bots)
- [ ] **Batch B: Career hub** (creation, one-screen layout, views, ~14 actions, 3 minigames, money, requisitions, tour summary)
- [ ] Batch C: Events (~30), war timeline, mission delivery, promotion, awards, OER, discipline
- [ ] Batch D: WEGO combat prototype (15 s rounds, order queue, interrupts, let it ride)
- [ ] Batch E: Career-combat wiring (stats change combat, results feed back)
- [ ] Batch F: Balance, polish, health (100+ seeds, grinder-bot checks, friend playtest, slice acceptance)
- [ ] Alpha (deferred): real-time command map, camps, persistent map and villages, civilians, other roles, enlisted start, second tour, art
- [ ] Later: Steam prep, art pass, audio pass

---


Plain English. Each item has a tag: **[Beta]** for the 60-day beta, **[Alpha]** for the persistent-map Alpha, **[Later]**. Size: S (hours), M (a day or two), L (several days), XL (weeks). "ASK" means it changes game balance a lot and I will ask Dylan first. Dylan picks batches from this list.

## 0. Already built and working (so nothing below repeats it)
- Tactical sim: squads with NCOs and command delay, formations, movement techniques, squad-leader initiative, fire and morale, wounds, medic, mines, fog of war, night, flares.
- Radio and air: mortars, artillery, gunship, airstrike, medevac, resupply, smoke, danger-close warning (now always allowed once confirmed).
- Campaign: rear base, firebase, company tasking, tour calendar, personnel and replacements, supply and requisitions, paperwork (morning report, casualty report, awards, after-action report), event cards, cast of named people and favors, firebase building and work details, mortar and night attacks on the firebase, leave and R and R, epilogue skeleton.
- Missions: patrol contact, ambush (own and enemy), bunker complex, hot LZ, sniper, mine trail, cache, road, bridge, cordon (retelling), LZ hold, recon, dustoff PZ.
- Tools: full test suite plus fuzz, autonomous playtest harness, new content review tool.

## 0b. NEW-PLAYER TOP FIXES (do these first; full reasoning in docs/NEW_PLAYER_AUDIT.md)
From the first-15-minutes audit (about 25 clicks and 6 to 7 idle in-game days before the first shot; 12 clicks to react to one contact; the same patrol loses 2.9 men with no orders and 2.8 with sensible orders, so skill is invisible). Order is by impact. Items marked ASK change balance, so ask Dylan first. Dylan's answers: C1 = the first mission is a short orientation patrol around day 2 to 3, keep the longer rear stay but make it meaningful, skip idle days only when nothing is pending; A4 = first re-measure with at least 100 seeds and a smarter scripted player, then make good orders pay and bad orders cost without weakening default behaviour; A3 = the sergeant's plan quality depends on his traits and experience and he is sometimes wrong; A5 = auto-pause only at the first contact of a mission, as a setting; B5 slow-motion brief and optional; B2 marker is an estimate whose error depends on conditions. Order of work: small fixes, then B2/A1/A2/A3/B3/C2, then C1 and A4.
- [x] N1. Auto-pause on the first contact of a mission (setting, default on), camera snaps to the contact, any key resumes; Begin starts paused or at 1x, not 2x. [S]
- [x] N2. Contact marker: when a squad takes fire, a pulsing ring on the map at the estimated enemy position (size = uncertainty) for about 30 s; click it to suppress. Block Assault with no known target ("No target known"). [M]
- [x] N3. Platoon intent orders, one click each: Fix them, Flank, Break contact, Hold what you have (the platoon sergeant and squad leaders do the detail, with normal command delay). [M]
- [x] N4. Multi-select squads (shift-click, drag, number keys 1 to 5, select all rifle squads); one order goes to all selected. [S to M]
- [x] N5. Orders show on the map at once (dashed until they arrive, solid after) and a countdown on the card; stop banners drawing over the log; merge repeated "Taking fire" lines into one updating line; casualty lines always kept. [S]
- [x] N6. The platoon sergeant proposes one plan at contact with a single Do it button (Enter), using the N3 orders. [M]
- [x] N7. Result screen: "What your orders did" lines; say "driven off" when most of the enemy escaped instead of "won". [M]
- [x] N8. First mission on day 1 or 2; merge the four arrival scenes into one; no end-of-day confirmation when nothing is pending; "Advance to next tasking" skips idle days. [M]
- [x] N9. ASK: make good orders pay and bad ones cost (fix plus flank on a known position should clearly beat doing nothing; assaulting an unseen position should cost men). [M, balance] DONE: graded suppression plus an "exposed/caught out" state (doctrine.json suppression block); 100-seed patrol card: none 4.05 lost, smart 3.33, charge 6.42.
- [x] N10. First-mission guidance (three short prompts) and a shorter briefing with a Controls button. [M]
- [x] N11. Standing orders panel (when we make contact: return fire and hold, fix and flank, break contact; fire discipline; spacing) with a one-word summary on each squad card; route, pace, formation, technique under "More". [M]
- [x] N12. Explain the numbers: tooltips for battalion standing, trust, stress, intelligence rating, map letters (I, Z, V, DOC), the yellow dashed line; replace the word "blocks" with periods of the day. [S]
- [x] N13. Small fixes: two people named Captain Hollis; "assigned to Company" has no company letter; "Firebase Ripcord Two" is a 1970 name; hide the debug mission id outside ?dev=1; menus on a plain background; the black strip on the left of the map; the "Take command" button shows what is missing and a Surprise me button; the rear-base hub shows only places with something pending and pins End the day. [S each]

## 1. Fix first: things broken or wrong now
1. **Ambush yield [Beta, M, ASK]:** a prepared ambush kills about 2 of 24. Dylan wants the machine gun near 1,000 rounds and most of the column dead. The Marine manual says part of the enemy always escapes a jungle ambush because of limited fields of fire. Needs agreement on the target (see question Q1).
2. **Weapons squad and rifle squads engaging [Beta, M]:** rifle squads fired 0 to 10 rounds in test ambushes because enemies were beyond their sight. Fix sight and engagement at kill-zone range, then retest.
3. **Test bot for ambushes [S]:** the scripted player springs it on the first man; make it wait for the column.
4. **Men with backs turned [Beta, S]:** idle facing rule so nobody stands facing away from the threat.
5. **Bunker fights in single missions [Beta, M]:** friend said they "do not make sense". Need a concrete example; meanwhile run the review tool on them. A passive bot loses about 6 of 34 and kills little.
6. **Night attack too deadly [Beta, M, ASK]:** about 6 of 34 lost for a passive platoon.
7. **Mines [Beta, M, ASK]:** manuals say mines and traps caused 38 to 75 percent of casualties; the game's share is far lower. Decide the target, then tune.
8. **Repeated daily lines [S]:** unsigned gear, "slept on the floor" and similar need many variants each.
9. **Placeholder favors [M]:** Kessler's lift, the S-3 and S-2 intel favors and others give only a number. Give them real effects (an earlier lift, an intel marker on the map).
10. **Dead data cleanup [S]:** doctrine `haltAllAround`, `rearDeg`; locations `defendable`, `perSquadCover` are unused.
11. **One unexplained fuzz failure seen once [S]:** keep watching.
12. **View cones [S]:** partly fixed; verify with Dylan.
13. **Ambush sprung label bug [S]:** result says "sprung 256" even when the enemy spotted us first; make the cause explicit.

## 2. Beta polish (the 60-day game, before the big map)
### Combat and control
14. **Fire distribution by doctrine [M]:** designated targets (column target split front/rear between fire teams, automatic riflemen in 3 to 5 round bursts at the centre, grenadiers on the centre first), first rounds at maximum rate then sustained rate.
15. **Fire teams [M]:** every squad splits into two fire teams (Alfa and Bravo) that can be ordered apart and rejoin; selecting one man does not remove him from his squad.
16. **Individual selection [L]:** click one man or a team, drag-select, orders to individuals, with command delay kept.
17. **Facing and arcs [M]:** show where each man will stand and face when an order is given, let the player set facing and a sector of fire per team or gun; men default to sensible stances.
18. **Weapon symbols [S]:** M60, M79, M16, medic, RTO, radio, shotgun, sniper on the map.
19. **Two-man positions, overlapping sectors, listening posts [M]:** straight from FM 23-12, used in the firebase perimeter and the night layout.
20. **Re-ambush loop [M]:** after springing an ambush, a team moves about 200 m along the enemy's withdrawal and sets a second ambush; the VC come back for bodies and weapons.
21. **VC withdrawal doctrine [M]:** they take wounded and dead first, leave a rear guard, scatter into small groups, hide weapons and melt into villages, leave booby traps behind them.
22. **VC fighting from villages [Later, needs civilians]:** from the Khanh Hoa report; they quit when air or artillery is called.
23. **Baiting, mines in front of ambush positions, grenades hung in trees (L ambush stem) [M].**
24. **Friendly fire events [S]:** rare, with consequences (a man hit by his own side; an investigation card).
25. **Refusing orders and cowardice [M]** (DONE in first form: courage.js, hang/bold/steady/rally): low morale plus poor leadership can make a man or a squad freeze, run or refuse an order; visible in the log.

### Casualties and medical
26. **Any man drags the wounded [M]**, not only medics; a man dragging is slow and exposed. (DONE: buddy aid existed; bold men now go even under fire.)
27. **Medic orders [M]:** treat anyone, in or out of the fight; priorities.
28. **Walking wounded board the medevac [M]** when serious enough.
29. **Medevac rework [L]:** 9-line request, pickup zone, loading time, hot LZ risk, dustoff competing with other units.
30. **LT picks up a downed RTO's radio [S].**
31. **Disease [M]:** malaria, dengue, dysentery, immersion foot (ties to the kit metric), leeches, infections; battalion surgeon and sick call; random medical conditions for the LT.
32. **Full medical chain [L]:** aid station, battalion aid, evacuation hospital, home, with paperwork following the man (records and gear), delays and consequences.
33. **Dead and body recovery [L]:** carry out, helicopter lift, graves registration, consequences for leaving men; need a source for what actually happened.
34. **Medbay and roster view [M]:** a roster page per man with stats, kills, wounds, awards, notable acts; a medbay list with each man's wounds and return date.

### Story engine and the Lieutenant (Dylan's biggest theme)
35. **LT as numbers [M]:** show only meters (stress, trust, standing, plus new ones); no authored LT text the player did not write.
36. **Dynamic traits [L]:** traits are gained and lost from events (wounds, deaths under command, medals, drinking, smoking, drugs, failed missions, promotion, letters, bad command, fear). Pre-existing traits scale how hard each hit lands. The epilogue shows exactly what each choice added.
37. **Processing questionnaire [M]:** about 20 questions I draft, Dylan picks; answers set starting traits, how men and commander see the LT; choose name, hometown, look.
38. **Epilogue [M]:** lists of who came home and who did not, how the LT is on return, and what each of his choices added, RimWorld-style personality types carried forward.
39. **Memory of the men [M]:** each event has a memory length (hot meal: a few days; leaving a body or a fatal poor order: very long), decaying, and shaping trust and obedience.
40. **Relationships [L]:** friendships, grudges, rivalries, a platoon sergeant who dislikes you and does not follow orders as given, letters to and from home, rumours, nicknames.
41. **Personality in the men [M]:** `personality.json` drives how each man talks, reacts, refuses, warns.
42. **Dark content events [L, ASK on tone]:** fragging, drugs, racial tension, slurs, atrocities and ROE violations, cowardice, suicide, a man refusing an order, a gay LT being outed, lovers. Other people react; the game does not judge.
43. **Awards [M]:** easier approval for what actually happened, bendable, with a risk of being caught; roster shows who deserves a medal.
44. **Voice line variants [L]:** every spoken line gets several variants, later personality-based (standing rule).

### Base, camp and interface
45. **Sergeants propose work details [M]**, the LT approves or overrides; first the sergeants build graves, wire and tents, then the LT orders the rest.
46. **Interactions with meaning [M]:** audit every rear and camp choice for sense and stakes; remove "menus that do nothing".
47. **Camp view, CK3 style [L]:** top-down clickable base where buildings are places you enter; the firebase visibly grows; patrol camps later. Stand-in art.
48. **Everything a Vietnam base had [M]:** research and add (mess, motor pool, TOC, aid station, chapel, club, PX, showers, wire, bunkers, mortar pits, helipad, ammo point, generator).
49. **Daily comforts [M]:** mail, cigarettes, alcohol, drugs, hot food, sleep; lack matters a lot; some can be abused.
50. **Weather and seasons [M]:** monsoon, heat, fog, mud affect mood, sight and gear readiness.
51. **Gear readiness [M]:** weapons cleanliness, boots, socks, radios and batteries wear out.
52. **Security of the firebase [M]:** random patrol patterns, shifting positions after dark, mortar and recoilless defense, wire team security (Marine manual).

### Missions
53. **Convoy escort [L]**, needs vehicles. 54. **Cordon and search with civilians and ROE [L]**, needs civilians. 55. **9-line medevac mission [M].** 56. **Attached platoons and relief [L, Alpha].**
57. **Intel rewards [M]:** prisoners and documents give renown with command, a cache location, or a unit marked in the area.
58. **Historical events [M]:** Tet 1968 and similar, mixed with emergent ones.

## 3. Alpha: persistent world (big update)
59. **Region and terrain [XL, ASK region]:** a whole province, one continuous map; real heights from SRTM 1 arc-second elevation (about 30 m), roads and settlements from historical maps and OpenStreetMap; heights matter for fighting from hills and valleys. Generated once at build time into chunks.
60. **Chunk system with memory [XL]:** the world remembers fires, abandoned camps and firebases, bodies, destroyed trees, craters.
61. **Missions on the map [L]:** assigned by command or acted on from intel; the platoon walks there; send a squad or two for a day or a multiday patrol.
62. **Field camps and multiday patrols [L]:** night in the same world, watch rotation, digging in.
63. **Day length [M]:** 15 to 30 real minutes; every day has a night.
64. **Enemy reacts to footprints [L]:** repeated routes, fires, noise, smoke, resupply flights.
65. **Group-size detection [M]:** big groups are seen, heard and smelt from farther, both ways.
66. **Enemy presence model [L]:** per area strength, alert level and travel time to an LZ; response not scaled to your force (Dylan's rule).
67. **VC/NVA organization [XL]:** units with commanders, bases, caches, tunnels they expand and we clear, their own logistics, off-screen campaign.
68. **Civilians and the VC infrastructure [XL]:** hamlets, taxes, informants, ROE decisions.
69. **Company and battalion [XL]:** a full company simulated with a fixed Captain, other platoons fighting on the same map with the same casualty rules, relief and support requests.
70. **Logistics chain [XL]:** down to company now; later trucks, convoys and helicopters actually arriving; fuel, breakdowns, maintenance, black market, theft, trading.
71. **Vehicles [XL]:** recognizable US and Vietnamese vehicles (jeep, deuce and a half, M113, M48, Huey, Chinook, Cobra); the player commands only what an infantryman would drive.
72. **LT commanding from base [L, design]:** radio, map and the company net with fog of war and delay; must not become a way to dodge risk.
73. **Supply realism [L]:** food, water, cigarettes, ammunition, boots, socks scale with men and what they did.

## 4. Tools, testing and process
74. **Self-test more [ongoing]:** extend `tools/review.mjs` to flag boring missions, repeated text, dead menus, impossible errands, unreachable choices; run it every batch.
75. **Ambush and firefight scorecards [S]:** per-weapon rounds, hits, kills against the manual targets.
76. **OCR the scanned manuals [S]:** FM 21-50 and the CIA scans need text; I need a tool or a cleaned copy.
77. **Read the rest of the Marine manual [M]:** the 60 percent I only skimmed (tunnels, aviation, communications, logistics, civic action, terrain).
78. **Source the enemy [M]:** download and read the DTIC studies (Cooley thesis, Ap Bac study) and find captured-document sources.
79. **Packaging [later]:** browser now; Windows exe wrapper later (docs/PACKAGING.md). Godot is not planned.
80. **Reports in plain English, longer, ask first when a change moves balance a lot** (Dylan's rules).

## 5. Decisions already made (answers to the five balance questions, Dylan 2026-12-11)
- **Q1 Ambush yield: DECIDED.** Most die, some always escape. A perfect setup kills 60 to 80 percent of the kill-zone casualties; a poor setup 20 to 40 percent. Anyone outside the kill zone can escape. (Phase 2 tunes to this; scorecards track it.)
- **Q2 Mines: DECIDED.** Use the real share of casualties: about a third overall, up to 37.7 percent for Marines in I Corps in 1968, lower in heavy fighting. Mines mostly wound and rarely kill. The player can reduce risk through point man skill, spacing, route choice and engineers.
- **Q3 LT casualties: DECIDED.** The 65 percent target means "the LT is downed (wounded or killed) at least once in the 60-day campaign". Count missions per campaign and tune the per-patrol rate (about 1 in 12 if 12 patrols, 1 in 20 if 20). Wounded and killed are separated in the stats.
- **Q4 Region: DECIDED.** Quang Tri and Thua Thien, I Corps.
- **Q5 Body recovery: DECIDED.** No source exists, so model a plausible policy (always try, sometimes impossible, a real decision with morale effects) and flag it as an ASSUMPTION in docs/ROADMAP.md.

## 6. Progress log (live checklist; update after each item)
- [x] Phase 0 audit: done (commits 2a9316c, 8adb57c). Dead exports removed, read-exclusion settings, four skills, CLAUDE.md trimmed. Kept: dist/game.js, browser tests, loadpack test (Dylan's answers).
- [x] Phase 1 measurement: ambush scorecard tool `tools/ambush_card.mjs` (bots: perfect, good, poor, early, late, loud, lazy; baselines in `tests/baseline/`), self-review tool now has a Judge section against the targets (`node tools/review.mjs 2 60 --ambush`), ambush test bot fixed.
- [x] Phase 2 balance fixes: done (commits 090392b, 5540a82; report in docs/BATCH_REPORTS.md). Ambush yield 71%/31% (perfect/poor), rifle squads fire 1,500 rounds not 90, night attack lower (dug-in baseline 50%, first attack 3+ days after mortars), mines 19-23% of serious casualties and mostly wound, LT down-or-killed about 50-67% of campaigns. OPEN for Dylan: overall losses for a careful player are 17-24 per campaign vs target 10-15; bunker single-mission empty chance; LT 'any wound' vs 'down or killed'.
- [x] New-player audit written (docs/NEW_PLAYER_AUDIT.md); top fixes N1 to N13 added as section 0b at the front of this plan. None built yet.
- [ ] Phase 3 remaining fix-first items: IN PROGRESS. Done: #13 (result screen says how the fight began), #8 (rear errand lines have 4 variants each), #4 (measured: only the designated rear-security men face back, nothing to fix), #11 (fuzz clean over 40 seeds three times). Done too: #9 DONE (S-2 and S-3 put a mark on the next patrol map, Kessler halves the lift wait, the S-1 brings replacements within 3 days, the first sergeant names a man to watch), #10 dead data (kept, Dylan said not to delete), #12 view cones (Dylan to check).
- Working rules from Dylan's safeguards: build thin first, commit after every item, after every batch run all tests + git tag (e.g. beta-batch-2) + short report in docs/BATCH_REPORTS.md; stop and write down what broke if tests fail after a few attempts; never leave the game unplayable between commits; do not delete anything outside the Phase 0 audit commit; do not edit docs/VISION.md; after a clear or compaction re-read this file, CLAUDE.md and docs/VISION_V2.md.

- [x] Rework batch (Dylan: "keep going, make it feel real"): event bus + systems.js + architecture test; courage and personalities in combat; rear skill checks (errands and cast favors); Lieutenant inner voice; per-man memories; bold rescues. Next ideas: more rear scenes (club fight, Article 15, haggling), squad leader autonomy so the LT rarely orders single men, letters home that quote memories.
