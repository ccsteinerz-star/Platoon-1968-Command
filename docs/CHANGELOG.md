# Changelog

Newest first. Each entry: date, version, what changed, what Dylan should test.

## v1.10.0 - 2026-12-10 - Playtest 2 fixes (branch `fix-playtest-1`)
- **Platoon movement:** squad leaders hold the ordered formation unless in contact for 40 s; followers keep walking to their own slot after the lead squad halts; a point man reaching the spot no longer stops the squad.
- **Casualties:** a death now hits morale and stress even with no contact; the debrief never says "nothing lost" after a death; morale falls with the share of the platoon lost.
- **After-action forms** only offer options for things that happened (support, enemy losses, bunching).
- **Work details:** each job has a daily cap, the base queue puts fighting positions and tents first, the screen shows percent and days left, and no tasking arrives for the first two days.
- **Night attack:** the platoon now stands to on a perimeter ring, dug in according to what the base built (fighting positions, bunkers); pits are drawn on the map. Bare base lost about 8 men in a test, a built one 2.
- **LT wounds:** a "You: fit/wounded/DOWN" chip beside the clock (click for your wound card), and the Yourself screen lists your wounds.
**Dylan should test:** a night attack before and after building fighting positions; the You chip after you get hit.

## v1.9.0 - 2026-12-10 - Mission variety, first two real new missions (branch `fix-playtest-1`)
- **Honest note:** cordon, escort, bridge and the air-assault relief were already in the tasking list, but they run on the same maps and rules as the patrol, ambush and hot LZ. They are retellings, not new mechanics. This version adds two missions with new rules.
- **Landing zone security** (`lz_hold`, tasking `lzhold`): the platoon lands first and holds the clearing for 6 minutes while the company lifts in behind it. Three enemy waves come out of the treeline on a clock (a 4-man probe, a 6-man group, another probe). A one-minute warning is given. The mission ends on the clock with 'held'. Data: `missions.json` `end.holdFor`, new enemy forces `vc_probe` and `nva_half`.
- **Recon: watch the trail** (`recon_post`, tasking `recon`): the platoon watches an enemy column pass and counts it without being seen. Outcomes: 'observed' (standing up, scaled by how many men you counted) or 'compromised' (seen; standing down a little). Too close and the point man sees you; too far back and you count nobody. Data: `end.observe`, `base.json` `standingObserved`/`standingCompromised`.
- **Dustoff: secure the pickup zone** (`medevac_pz`, tasking `medevac`): a booby trap hits the lead squad (at least two men go down), the bleeding starts, you call the medevac and hold the clearing against two enemy groups until every wounded man is loaded. The existing medevac support asset does the lifting (it waves off a hot zone). Ends 'held' when the last man is on the bird; 'timeout' if the wounded are not out in 10 minutes or nobody is left to lift. Not yet there: the 9-line request and the carry order are the ordinary ones.
- Tests: `tests/lzhold.mjs`, `tests/recon.mjs`, `tests/medevac.mjs`.
- **Not done yet from the mission list:** cordon and search with civilians and ROE (needs civilians in the sim), convoy escort (needs vehicles), and the 9-line medevac request.
**Dylan should test:** take a landing zone security tasking and see if six minutes under three waves feels right (a passive platoon holds about 7 times in 10); take a recon, try putting the platoon about 30 metres off the trail and see whether you can count the column.

## v1.8.0 - 2026-12-10 - Rear hub, night, the Slice sequence, LT survival (branch `fix-playtest-1`)
- Stand-down is now a stay at the rear base (3 days); leave and Article 15 forms; the perimeter walk shows the real wire state; mail names real men; mortar-check and guard-to-sergeant choices cut.
- NCO nagging throttled (about 7 shouts per 10 minutes instead of 58). Fog of war now follows what the men can actually see; sectors of fire give a small detection bonus inside and a penalty outside.
- Night: view distance shrinks, flares from mortar and artillery light the ground (`world.flares`, `support.json` `illum`).
- Slice sequence (`slice.json`, `src/sim/base/slice.js`): bare firebase, a mortar attack within about 2 days, then up to 3 night attacks.
- Stress: men can freeze or panic when a buddy goes down (`mind.js`).
- LT survival: the Lieutenant takes 30% damage for his first 90 seconds (`wounds.ltEarly`), walks in the point man's footsteps over mines (`mineHandling.ltAvoid` 0.75), and a downed Lieutenant dies less often (`ltDownDeath` 0.25 unstabilized, 0.04 stabilized). Harness campaigns: 5 of 8 reach day 60 (was 1 of 8).
**Dylan should test:** play the first two weeks at a new firebase and see whether the mortar attack and the first night attack feel fair, and whether you die too often or too rarely.

## v1.7.0 - 2026-12-09 - Formations, techniques, autonomous tactics (branch `fix-playtest-1`)
- New `src/sim/formation.js`, `src/sim/tactics.js`; data in `doctrine.json` `formations` and `tactics`.
- Formations: file, staggered column, wedge, line, vee; Auto picks from ground and threat, or click one to override. Techniques: traveling, overwatch, bounding. Buttons added to the bottom bar; "Platoon column/wedge/vee" moves the whole platoon. Formation icon on the unit card and map.
- Spacing responds to terrain, mines and contact; a mine hurts about twice as many men in a bunched column as in a staggered one (`tests/formation.mjs`).
- Squad leaders act on their own after contact (toggle: Leader initiative). VC rear guard, support makes them break, flank, snipers move. Mines go on bends (`tests/tactics.mjs`).
- Balance check, patrol_contact assault bot: KIA 4.0, LT down 0 in 12 (was 4.8 and 2 in 12). Not tuned further.
- `docs/references/` holds the manuals Dylan supplied, with a README.
**Dylan should test:** play a patrol with Formation Auto, watch it change between file in thick jungle and wedge in the open; try Bounding; click Platoon wedge and a map point; leave a squad alone in a fight and read the radio log.
## v1.6.0 - 2026-12-09 - Harness, dev menu, and the rear base cast (branch `fix-playtest-1`)
- **Autonomous play-test harness** (`src/sim/harness.js`, `tools/playtest.mjs`, `tests/harness.mjs`): simulated players (careful, reckless, neglect) play whole campaigns and the harness checks invariants (NaN, men lost, stuck days, open cards). Run `node tools/playtest.mjs 12 60`.
- **Dev menu**: F9 or `index.html?dev=1`. Autoplay report, skip a day, check invariants (`tests/browser_dev.cjs`).
- **Rear base cast** (`cast.json`): 11 named recurring people at supply, personnel office, battalion HQ, mess hall, club/PX, motor pool, airfield, hospital, chaplain and the orderly room. Meet them, they greet you by your standing, and each offers one favor that needs enough standing. A People screen lists who you have met.
- **Paperwork** (`paperwork.json`): morning report as a fill-in-the-blank form (truth or a lie; lies are checked on later days and cost standing and trust if caught) and a letter to a dead man's family (a personal letter lifts morale and trust, a form letter does not). `tests/cast.mjs`, `tests/browser_rear.cjs`.
**Dylan should test:** start a campaign, press People at the base, meet the S-1 and the supply sergeant, file a padded morning report and watch later days for the audit, then write a letter after a death.

## v1.5.0 - 2026-12-09 - Playtest 1 fixes and the base restructure (branch `fix-playtest-1`, not merged to main)
**Bug fixes (each has a test)**
- Audio was silent until mid-mission 3: the sound player kept the last event id of the previous mission, so a new mission's sounds were skipped until ids caught up. It now resets for every new world. The Sound button tooltip and the debug line say how many sounds played or were skipped. `tests/audio.mjs`.
- Mines almost never hurt: blasts are now graded by distance (light, serious, critical, killed) from `doctrine.json` `wounds.blast`, and the worst can leave a permanent injury that invalids the man home (new status `invalided`). `tests/mines.mjs`.
- Could not get back to the firebase: I could not reproduce a lock. Every mission end now returns to a base screen, and a **Return to base** button is always on the mission screen as an escape. See BUGS.md.
- Platoon fully remanned after every mission: replacements are now individual men arriving over days (`base.json` `personnel`), green, and the platoon is usually understrength. Wounded come back only after their recovery days. `tests/personnel.mjs`.
- Missions are generated from the situation (area heat, recent contact, who the CO is hearing from) instead of picked from a list: `data/.../gen.json`, `src/sim/base/gen.js`. `tests/gen.mjs`.
- Soldier card X now closes it; clicking empty ground deselects the squad. `tests/browser_card.cjs`.
**Design corrections (BETA_DESIGN sections 3, 4.2 and 4.17 to 4.20)**
- Two kinds of place: the rear base (battalion HQ, in-processing, clubs, PX, chaplain, finance, R&R) and the firebase (platoon tents, company CP, aid station, mortar pit, bunkers, perimeter, supply point). Data in `locations.json`; buildings and defendable areas are positioned so a clickable map can use them later.
- New campaign opens with a skippable arrival and in-processing at the rear, ending with assignment. Time passes at the rear until the company is tasked and moves forward. Trips back only for stand-down, R&R, being ordered back or rotation.
- Missions are delivered at the company CP; extra radio taskings arrive when the company is forward.
- You pick which squads go out. The rest hold the firebase perimeter and can be probed while you are away; the platoon must leave a minimum garrison (`garrison.minMen`). Off-screen probes are resolved by the garrison rules.
- **Return leg (E):** reaching the objective starts the trip home: walk back down the trail to the wire, or helicopter extraction (lift missions). An ambush on the way is possible (18 percent walking, 12 percent at a pickup; data in `doctrine.json` `returnLeg`). `tests/return.mjs`.
- **Mines and booby traps (G):** the point man and experienced men may spot a mine. The squad stops, the game pauses, "Something here". You choose: mark it and go around, probe, blow it, or call engineers. Green men spot fewer.
- R&R is offered from the company CP.
**Addendum (same version)**
- Firebase construction (fbuild.json): bare ground, structures, work details, build queue, defense that changes how the off-screen garrison fights, relocation after a stay. Squad details at the rear (club, sports and mail, inspection, guard, training, cleaning) with effects on morale, stress, drill and readiness.
- Status strip on every base screen; roster, "Yourself", requisition tracker (submitted, in transit, delayed, filled, partly filled, lost, denied) and in-tray screens. The platoon's men now exist from day one, not after the first patrol.
- New taskings: road security and mine sweep, bridge security, convoy and engineer escort, cordon and search (map fights), and non-combat details with decisions: resupply run, train the new men, finish the wire, medical civic action security.
- Stage 1c: event cards (engine `src/sim/base/events.js`, 31 cards in `cards.json`), decisions with deadlines, costs for ignoring them, flag chains, `docs/WRITING.md`.
- Esc and click-outside close the man's card. New tests: `fbuild`, `details`, `cards`, `browser_card_campaign.cjs`.
**Not done in this version:** a clickable map for the bases; wounded-return timing tuned from real data; the stand-down screen is still the old one and is not folded into the rear base hub.

## v1.4.0 - 2026-12-09 - Stage 1b: the three-block day and the base hub
- The base is now a menu of places (TOC, aid station, supply room, perimeter, your hooch, EM club, company office) instead of one screen. Data: `base.json` `places` and `days`.
- A day has three blocks (morning, afternoon, evening). A mission takes two. Quick looks (read the tasking, ask the medic, the casualty board) are free and use no block.
- Company does not hand out a tasking every day: it is offered on some days (more likely when the area is hot, always after 5 quiet days) and stays open until you go out. Ending a day with a tasking still open costs standing.
- Time now moves by the day, not by the mission: the calendar advances only when you end a day (or on a stand-down day). The beta profile has `daysPerMission: 0`.
- Place choices change trust, standing, morale and stress: sit with a squad, buy a round, visit the aid station, keep the worst-off man in the aid station for a night, walk the wire, sleep or write home (this one is for the Lieutenant's own stress).
- New: `src/sim/base/day.js`, `src/ui/base/hub.js`, `tests/base.mjs`; `tools/tour-sim.mjs` plays days.

## v1.3.0 - 2026-12-09 - Stage 1a: your own Lieutenant, trust and standing, stress, death ends the tour
- **Character creation** (New campaign): name, hometown, commission (OCS, ROTC, West Point), prior service (none, enlisted first, Guard or Reserve), two strengths, one flaw, and a line you tell yourself. All data in `lt.json`. Enlisted-first makes him seasoned. Nothing is generated for him.
- **Two separate meters**, `trust` (what the men think of you) and `standing` (what battalion thinks), 0 to 100, shown in words on the firebase screen. Your traits set where they start, how fast they rise, and which kinds of men like you (a veteran, a joker, a straight arrow...). Missions move them: losses cost trust, a held fight or a quiet day earns a little, enemy killed and clean results raise standing. Trust moves each man's nerve a few percent; standing moves how fast requisitions arrive.
- **Combat stress** per man (hidden number, 0 to 100): up after fights and with wounds, down with every day and more with a rest day. The player sees only symptoms (the inspector card shows one: "His hands shake when it gets loud"), and stressed men have lower nerve and worse aim.
- **The Lieutenant can die.** A mission that ends with him killed ends the campaign; one that ends with him down rolls his survival from the campaign seed (40% he dies if untreated, 7% if the medic got to him). The epilogue screen lists his fate, a line about him, and what became of every man he led (killed with the date, home, still serving).
- New modules `src/sim/base/lt.js`, `src/sim/base/meters.js`, `src/ui/base/creation.js`, `src/ui/base/epilogue.js`; new data `lt.json`, `base.json`. Old saves load (default meters).
- Tests: `tests/lt.mjs`. Test: PLAYTEST.md "Your Lieutenant".

## v1.2.1 - 2026-12-09 - Stage 0 clean-up (beta plan)
- **Hot LZ:** the treeline now really opens fire at the start (the ring used to be "engaged" but never saw anyone, so it stayed silent). The gunner, the leader and about a third of the others know roughly where the platoon stands, so the first fire is wild; everyone starts prone; the ring is 85 to 125 m out. It is a much harder mission now. Assault bot: about 10 killed, 5 of 12 runs combat-ineffective. Unconfirmed by hand.
- **Cache check** is its own mission (`cache_check`): only a rough search area is on the map (the circle, labelled "search area"); the cache shows when a man gets within 22 m, then you must reach it. 5 mines, a smaller guard.
- **Quiet days:** patrol, cache, sniper, ambush and bunker tasks may turn into days when nobody is out there (chance in `company.json`, falls as the area heats up). Area intensity now drifts back toward its usual level, so a bad fight no longer makes the area hot forever. Air assault and perimeter attack are never quiet.
- **Beta tour:** `tour.json` has profiles. `beta` (60 days, 3 days per mission, staff job offer on day 40) is active; `full` (365 days) is kept. Replacements serve a full 365 days.
- **60-day simulation** (`node tools/tour-sim.mjs 4 assault`, crude bot, about 2 minutes per campaign): about 18 missions, about 5 with contact, platoon KIA about 16, evacuated about 16, replacements about 13, LT knocked out in 2 of 72 missions. Before quiet days it was about 110 to 160 KIA, which was not believable.
- Leave list scrolls inside the card so its buttons are always on screen. Every campaign screen was screenshot-checked (see PLAYTEST).
- Tests: `tests/stage0.mjs`, `tests/cache.mjs`. Tool: `tools/tour-sim.mjs`.

## v1.2.0 - 2026-12-09 - helicopter resupply
- New asset `resupply` ("Slick", `support.json`, kind `resupply` in `sim/support.js`): call it to a clearing like a medevac. It lands, unloads a pallet to men within 40 m: magazines back to their starting load, dressings, water (cures thirst slowdown), and a spare radio battery brings a dead radio back. Two loads per mission. Wave-offs on a hot LZ like medevac.
- Each lift draws its pallet from the firebase stock (counted in the mission's supply use). In the single missions it is simply available.
- The lift/landing code was split into a shared `liftUpdate` used by both medevac and resupply. A small crate is drawn on the helicopter.
- Tests: `tests/resupply.mjs`. Test: PLAYTEST.md "Helicopter resupply".
- Not done yet: a permanent firebase helipad, mail and men on the lift, attached platoons (still in ROADMAP).

## v1.1.0 - 2026-12-09 - soldier personalities
- New `personality.json`, `sim/personality.js`. In campaign mode every man gets 0 to 2 traits (steady, jumpy, sharpshooter, poor shot, keen-eyed, daydreamer, trigger-happy, medic's hands, natural leader, joker, grumbler, drinker, straight arrow, hothead, scrounger), plus age, hometown and sometimes a nickname. All fixed by campaign seed + name + slot, so no random numbers are used and single missions are unchanged.
- Effects: nerve, aim, spotting, treatment speed; trigger-happy men open fire under hold fire when an enemy is within 50 m; natural leaders steady their squad; jokers and grumblers move squad morale in the rear; drinkers and hotheads find more trouble on leave (straight arrows far less); scroungers add supplies. Men inside 30 days of DEROS ("short-timers") are more cautious.
- Inspector card shows nickname, age, hometown, traits; the leave list shows traits and hometown.
- Tests: `tests/people.mjs`. Test: PLAYTEST.md "Personalities".

## v1.0.0 - 2026-12-09 - item-level supply and requisition
- New `supply.json`, `sim/supply.js`. Seven items; loadouts; shortages thin the men's loads; dressings, water, rations and radio batteries have real effects; requisitions with delay, partial fill, late and lost convoys; routine resupply.
- Campaign firebase screen has a Supply and loadout screen. Single missions and tests are unchanged.
- Tests: `tests/supply.mjs`. Test: PLAYTEST.md "Supply and requisition".

## v0.9.0 - 2026-12-09 - tour clock and rotation
- New `tour.json`, `sim/tour.js`. 365-day tour; calendar runs 5 days per mission, 1 per stand-down day. Every man has a DEROS; rotation, out-processing, green replacements; holdovers ("held on station longer than promised"); staff job offer at six months; tour-end screen.
- Tests: `tests/tour.mjs`. Test: PLAYTEST.md "Tour clock".

## v0.8.0 - 2026-12-09 - rear-area downtime and leave
- New data file `rear.json`; new `sim/rear.js`. Stand-down of 3 days at Camp Evans after 4 field days or when the platoon is badly understrength.
- Day choices (rest, drill, detail), seven random events including mortar shelling that can wound or kill, leave to Saigon for up to 3 men with six outcomes (some bring trouble, a few keep a man out of the next mission).
- Morale per man (moves with missions and rest) becomes nerve in the field; drill points sharpen aim. The LT is flagged on his roster entry.
- Tests: `tests/rear.mjs`. Test: PLAYTEST.md "Stand-down and leave".

## v0.7.0 - 2026-12-09 - firebase loop and company commander tasking
- New data file `company.json`: the firebase, Captain Hollis (Blackjack Six), seven task types (patrol, cache check, ambush, sniper, bunkers, air assault, perimeter defence), area intensity rules and debrief lines.
- Campaign mode now starts each day at the firebase screen with the CO's tasking; tasks come from a seeded draw steered by area intensity, never the same twice running, light tasks only when the platoon is understrength. Day counter and real calendar dates (starts 24 Jan 1968).
- New mission `firebase_attack` (enemy force closes on the perimeter). `ambush.advance` makes any enemy ring advance.
- Cache check uses its own checkpoint label and arrival text. Tests: `tests/firebase.mjs`.
- Test: play 3 or 4 campaign days; see PLAYTEST.md "Firebase and tasking".

## v0.6.1 - 2026-12-09 - housekeeping, launchers, bug-report tools
- `main` now holds everything (branch merged, work goes straight to `main` from here).
- Saved campaigns now store the next mission by id, so adding or reordering missions never sends a save to the wrong mission. Old saves are converted once. (`tests/campaign.mjs`)
- Bug-report tools: mission id and seed shown by the clock, **F8** copies debug info, `docs/BUGS.md`. Same mission + seed rebuilds the same map and ambush (`tests/repro.mjs`).
- Ambush: the enemy point man spots your line less often (about 3 runs in 10 instead of about 5 in 10).
- `tests/all.mjs` runs every test (`npm test` runs it in quick mode).
- Test: see `docs/PLAYTEST.md` (launching, F8, the ambush).

## v0.6.0 - 2026-12-09 - your own ambush, easier launch
- New mission "Ambush" with a marching enemy column, `On signal` fire discipline, kill-zone marker.
- `npm start`, `npm run ambush`, `index.html?mission=<id>` launchers.
- Test: the ambush (see PLAYTEST.md).

## Rear base: waiting list and paperwork
- "Still to sort out" list at the rear (quarters, bunks, gear, records, mess); leaving them undone costs morale and standing.
- Arrival scenes show their effect numbers.
- After a patrol the AAR, casualty report and award recommendation come due; you fill them in with true or padded answers. Padded answers can be caught once, a few days later. An unwritten AAR is penalised after 3 days.
- Unverified: due-trigger rules, award/AAR numbers, waiting-task grace and penalties.

## Stress as visible states, "Man down!"
- Each man shows a state on his card and the map: calm, shaken, rattled, panicked, shut down (`src/sim/mind.js`, doctrine `mind`). Panicked and shut-down men get a coloured ring on the map.
- When a man goes down or is killed, the nearest man shouts "Man down! ... Medic!" and the men around him are shaken for 20 s. A jumpy or green man already under fire right beside it may lock up for 4 to 9 s (no firing, no moving). Never the LT or medics.
- Unverified: all thresholds, freeze chance and times, shout range. First pass at freezing was too harsh (hot LZ lost every run), so it is rare.

## Audit and fixes (2026-12-10)
- The stand-down is now a stay at the rear base hub; the old stand-down screens and day events are gone. Passes are handed out at the personnel office.
- Cut: "leave the guard to the platoon sergeant" and the mortar pit "check the crew" (and the mortar pit place). "Walk the wire" reports the real perimeter state. Mail names men in the platoon.
- NCO spacing shouts: correction still happens every 30 s but is only said out loud about every 5 minutes per squad and 90 s overall.
- Fog of war follows what the men can see (`sim/visibility.js`). Sectors of fire now affect detection (in-sector 10 percent farther, out-of-sector 12 percent nearer; all-around halts are exempt). Unverified numbers.
