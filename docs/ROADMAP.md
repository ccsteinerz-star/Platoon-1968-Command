> **SUPERSEDED IN PART (Dec 2026).** The live checklist is `docs/MASTER_PLAN.md` (batches A to F, Alpha, Later). This file is kept as history of the tactical slice.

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
Base art, more scenarios and period packs, The game stays in the browser; an `.exe` may come much later (see `docs/PACKAGING.md`). Godot is not planned.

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
- Not done: VC baiting, fighting from villages among civilians, mines in front of ambush positions, re-ambush, stand-to. Correction: FM 21-50 is a Ranger training manual (antiguerrilla chapter, encirclement and counter-pursuit ambush diagrams, resupply tables); I read the pages I could find and it has no ambush or roadblock layouts to build from. Baiting and re-ambush need a different source (the VC tactics paper in references/).
- Stress states (calm, shaken, rattled, panicked, shut down) and the "Man down!" shout are built (`src/sim/mind.js`, doctrine `mind`). Unverified: every threshold, the freeze chance and times, the shout range.

## Future: field camps (multiday patrols), recorded 2026-12-09, NOT BUILT
**Why:** platoons spent much of their time on multiday jungle patrols, so the game needs places to stop. Do not build until these exist: the larger persistent map, food, water and rest systems, and fog of war that follows what men see. (VISION_V2 section 6 lists it under Defer.)

**One camp system, three tiers.** They share the same parts and differ in size, time and how much gets built:
| Tier | Stay | Typical use | Built from the shared parts |
|---|---|---|---|
| Night position (night defensive position) | one night | stop on a multiday patrol, or a company night laager | site, perimeter, security, positions, fire plan; almost nothing built |
| Patrol base | one to several days | platoon halts to rest, plan, send out reconnaissance, wait for resupply | all of the above plus rest rotation, water and food, resupply, a plan to break camp |
| Firebase | weeks to months | the platoon's home (what `fbuild.json` and `src/sim/base/fbuild.js` do now) | all of the above, plus the long build list (bunkers, wire, tents, aid post, mortar pit, LZ) |
**The firebase work already built is the largest tier, not a separate thing.** When this is built, `fbuild` becomes the build-out layer of the camp system (tier 3): its structures, labor, defense share, comfort, details and readiness become the shared model, and the two smaller tiers use the same state with fewer structures. Until then, do not add firebase-only concepts that the smaller tiers could not reuse. Keep the existing names generic where possible (a `camp` with `tier`, `site`, `built`, `details`, `ready`).

**Shared parts**
1. **Site selection** (player chooses): ground (high and dry, defensible, not in a draw), water, concealment, distance from trails, fields of fire, enough room to disperse, a way out. A bad site costs something visible (a night in a wash, no water).
2. **Perimeter and positions**: sectors per squad, gun positions, fighting positions (scrapes then holes then bunkers by tier and time), claymores and trip flares, a rally point.
3. **Security**: listening posts and observation posts out, watches in the perimeter, the **alert percentage** (stand-to at dusk and dawn, then a fraction awake), a clear priority list ("priorities of work": security first).
4. **Fire support planning**: mortar and artillery defensive targets registered around the camp, illumination plan, how to call it in the dark.
5. **Noise and light discipline**: no fires or lights, quiet digging, hand signals, no talking; discipline fails in green or tired men.
6. **Rest and sleep rotation**: who sleeps when; fatigue builds if the plan is bad; interacts with stress.
7. **Water and food**: carried, found or resupplied; shortage slows and weakens men.
8. **Resupply**: by air drop or lift to a cleared spot (reveals the position), or carried in.
9. **Breaking camp**: a plan, a clean-up (leave nothing: the VC reuse and booby-trap old sites), a route out, a rally point if hit while leaving.
**Control split:** the player chooses sites and sets security and priorities. The men do the work. The NCOs do what NCOs should: post the watches, check the positions, wake the relief, correct noise discipline, report. The player should not have to place every man.

**Objective rally points (ORP)** belong to the same system as a very small, short-stay point: the last covered position before an objective, where the leader checks and the packs may be left.

**Real doctrine to follow (research notes, with what is unverified)**
- Verified in material I could read (FMFRP 12-40, in `docs/references/`): Marines in Vietnam kept ambushes 500 to 1000 m from night positions; used "stand to" half an hour before and after dawn and dusk with everyone in position and weapons manned (sniping and harassing fire came at dusk and dawn); a night patrol should check for noisy gear; the VC searched abandoned positions for materiel, so a daylight ambush may be left in a position that was occupied at night.
- From summaries of the current manuals (FM 3-21.8 and its successors) via web search, not from the Vietnam-era text: a patrol base is a security perimeter set up when a patrol halts for an extended time; the plan covers an alert plan and a withdrawal plan with routes and a rally point; reconnaissance and security teams check the site before the unit moves in; a listening post or observation post is left at a 90 degree turn on the approach; priorities of work are a task, a time and a standard, security first. **One note cites at least 33 percent security at all times; this came from a student note and is unverified.**
- **FM 7-10 and FM 21-75 are not in `docs/references/`** (only the seven manuals listed in its README). I could not get the Vietnam-era FM 7-10 (1960s editions), FM 7-11 perimeter defense, or FM 21-75 text. The 50 percent alert, stand-to, claymore and listening-post layouts are therefore unconfirmed for the era. Next step: Dylan adds those PDFs, or ask me to find the 1960s editions on DTIC or archive.org.
- Not yet checked: how long platoons really stayed in one patrol base, how often they moved, how often air resupply was used for a platoon patrol, whether Marine and Army practice differed (FMFRP 12-40 is Marine).

## Force choice, supply realism and the Lieutenant's place (Dylan's direction, 2026-12-10)
**Already built:** you do not have to send the whole platoon. Before a mission you pick which squads go (the platoon HQ with the Lieutenant always goes). The squads left behind hold the firebase, and at least 6 men must stay (`locations.json` `garrison.minMen`); the off-screen garrison check runs for every day the patrol is out (`garrison.js`), and walking the wire first helps it. The one exception is the firebase attack, which is always the full platoon (`fullPlatoon`). Code: `campaign.setSquads`, `squadsOut`, `World` option `squads`.
**Dylan's decisions, to build later (Alpha unless noted):**
1. **Enemy response is not scaled to your force.** It comes from enemy presence in the area, how alerted they are, and how fast they can reach the landing zone to fire on it. This needs an enemy-presence model per area (strength, alert level, distance and travel time to each site). Until then the generated missions stay as they are.
2. **Squad sergeants warn you.** If the force looks too small for the job a squad sergeant says so in his own words ("Sir, with one squad we will not cover both flanks of that hamlet"). **Every voice line gets several variations**, and later the wording and willingness to speak up depend on the man's personality (`personality.json`). This is a standing rule for all text written from now on (see `docs/WRITING.md`).
3. **Supply scales with the men and what they did**, and is realistic: food (rations), water, cigarettes, ammunition, boots, socks and the rest. Fatigue by force size stays as it is. Needs a consumption model per man per day and per action in `supply.json`.
4. **Detection scales with group size, both ways.** A bigger unit is easier to see, hear and smell. We also spot, hear and smell enemy, friendly and civilian groups when they are large enough. Recon and quiet taskings therefore favor small teams. Builds on `visibility.js` and `perception.js`.
5. **The Lieutenant does not always have to go out.** Eventually he can command from the base (radio, map, the company net) and the game must make that interesting, engaging and realistic, not a way to dodge risk. Open design question; to be worked out in the Alpha design pass (ideas: he runs the fire support and medevac net, sees only what the patrol reports, the radio delay and fog of war apply, the platoon sergeant leads in the field and his decisions reflect his own personality; the Lieutenant's presence matters for morale, trust and the Captain's view).

## Added by Dylan after Playtest 2 (2026-12-10)
- **Recover the dead.** Bodies have to be carried out and lifted by helicopter. Leave men behind and there is trouble (morale, the Captain, the family letter); to be checked against what historically happened. Needs: a carry order for the dead, a body count in the mission result, an extraction point, consequences in the campaign.

## Playtest 3 (Dylan's friend, 2026-12-10): what was done and what is planned

Done in this pass (branch fix-playtest-1):
- **Danger close always possible.** The pop-up warning was already there, but the gunship still refused a confirmed danger-close run inside 44 m. A confirmed call now always goes ("Danger close acknowledged"). Mortar and artillery minimum range from the LT still apply (a shell cannot be fired at a target 20 m away; that is physics, not a rule).
- **Friendly fire was 40% of casualties** (found while chasing the sniper-mission kill count). Bullets passed through friends in the line of fire at full chance. Now only 15% of such rounds reach a friend (`doctrine.friendlyFire`), and friendly hits are no longer credited as kills (this was the "2 of 2 slipped away but a man has a kill" bug). Side effect: the enemy column no longer kills itself in ambushes, so ambush yield dropped (see below).
- **"Return fire only" units now fire** when the platoon is in a fight or an enemy is within 25 m (a weapons squad next to a squad under fire stayed silent).
- **Favors cannot be spammed.** Each favor has a cooldown (6 to 8 days), costs standing, and morale gifts are capped per man (6 in 4 days) and worth 30% after a death in the last 3 days. Dry socks and ponchos now raise a real metric, the platoon's **kit** (0-100): it falls 4 a day in the field and 10 per patrol, recovers 8 a day in the rear, and below 35 the men lose morale every day. Shown on the Yourself screen.
- Hot meal no longer says "before they go forward"; the "green as grass" card only appears when a tasking is open and now actually trains the men (drill +2) at a standing cost.
- Quiet bunker complex: old positions appear when the platoon closes in, and the mission ends only when three men are inside the complex (it used to end 30 m away, "halfway down the trail").

Planned (not done yet), grouped:
- **Ambush yield** (Dylan's 7 killed, 17 escaped, weapons squad fired 200 rounds): the sim currently kills about 2 of 24 in a prepared ambush. Weapons squad fire rate and rifle squads engaging at kill-zone range need tuning against the manuals, and the column should be caught in the zone, not shot at the head. Test bot geometry in `tests/ambush.mjs` is also poor (it springs on the first man).
- **Individual men:** select and order single men and fire teams; weapon-type symbols on the map (M60, M79, M16, medic, RTO); orders show where each man will stand and face, and let the player set facing; some men have their backs turned (facing rule when idle).
- **Casualties:** any man drags a wounded man (not just medics); the medic can be told to treat men in or out of the fight; seriously wounded men who are still fighting board the medevac; medevac needs a proper rework (9-line request, landing zone, loading time). Pick up the RTO radio as LT when the RTO goes down.
- **Processing questionnaire at the start:** more questions whose answers set traits, how men and commander see the LT. **Dynamic traits** that change with what happens (green West Pointer to chainsmoking drinker with medals and scars).
- **Camp and firebase as a place you walk around (CK3 adventurer-camp style):** clickable buildings you enter and use, firebase visibly built up over time, patrol camps too. Today's menus stay as the fallback.
- **Interactions that make sense:** check every rear and camp choice for timing sense (nothing "before going forward" unless a tasking is near); replace placeholder choices with ones that have real stakes; more things to do with the men.
- Squad work details feel forced: rethink as requests from the NCOs the LT approves or overrides.
- Bunker fights in single missions "do not make sense": need a concrete repro from Dylan's friend; until then, bunker fights are being watched by `tools/review.mjs`.


## Dylan's notes, 2026-12-11 (direction, not yet scheduled)
- **Emergent story, not a set story.** Traits, scars, medals, rivalries and anything else that could become a story must be dynamic: by the end of a tour there is no authored plot, only the emergent story of a platoon lieutenant deep in Vietnam, built from what actually happened. Design every system (traits, events, relationships, awards) so it can both react to and generate story.
- **Field camps (multiday patrols) need a larger, possibly persistent map.** That is Dylan's vision for the Alpha. Until then field camps stay deferred.
- **Missing from the plan:** the VC/NVA as an organization (their own logistics, strength, alertness and plans), and the rest of the company and battalion having their own logistical situation, including vehicles.
- Before choosing a direction, the open questions are collected in `docs/QUESTIONS.md` for Dylan to fill in.

## ASSUMPTION: body recovery policy (decided 2026-12-11, no source found)
No manual in docs/references covers recovering dead. The game will model a plausible policy: the platoon always tries to bring its dead out; sometimes it is impossible (under fire, no time, no lift); and the Lieutenant's choice (carry, wait for a helicopter, leave and mark) has real morale and trust effects. This is flagged as an assumption until a source (memoir, manual) is found.
