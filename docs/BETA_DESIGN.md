> **SUPERSEDED IN PART (Dec 2026).** The beta is now the career layer: see `docs/CAREER_LAYER_DESIGN.md`, which wins on any conflict (base days with blocks and walkable places are replaced by the week loop; combat is moving to WEGO rounds). Where this file is silent in conflict, it still stands.

# Beta design: Platoon Command

Owner: Dylan. This document records the owner's answers to a long design interview. It is the plan for taking the game from a tactical slice with a thin campaign layer to a workable **beta**. Read `docs/VISION.md` first (the owner's intent, in his words), then this file, then `docs/ARCHITECTURE.md`.

## 0. How to use this document (for Claude Code)

1. Before building, compare this plan with the actual code (the current version is about v1.2.0). Where the code already does something described here, say so and extend it instead of rebuilding it. Where this document and the code disagree, tell the owner in plain words.
2. Build in the **stage order** in section 5. Do one stage at a time. After each stage: rebuild, run every test in `tests/` (including `node tests/fuzz.mjs 40`), add tests for new systems, update the docs, commit and push to `main`, then report.
3. Rules from `CLAUDE.md` still apply: the sim has no DOM, all randomness goes through `world.rng`, era content lives in data packs, one bundled `dist/game.js`, PC only.
4. Content lives in data. Event cards, forms, traits, medals, tasks, locations and weather tables go in `data/packs/<id>/*.json` so the owner (or Claude) can add many without touching the engine. Define JSON schemas and validate them in a test.
5. Do not edit `docs/VISION.md`. Put proposed additions in a "Claude's proposed additions" section at the bottom of it, or in this file.
6. Where this document says "assumption", it is Claude's guess. List what you assumed in `docs/ROADMAP.md` so the owner can confirm.
7. Historical details (forms, medals, weather, units, events) must be researched with web search, not invented. If you cannot verify a detail, use a generic name and flag it in `docs/ROADMAP.md`.

## 1. What the beta is

- **Player:** one person (the owner), maybe friends shown in person. No tutorial yet beyond the briefing text.
- **Campaign length:** a **60-day tour** (the full 365 days comes later; keep the tour length in data).
- **Session length:** 1 to 3 hours of play.
- **Visuals:** placeholders only. Menus, not graphics, for the base. **No music** (ambient and radio sound only; the owner will decide on music later).
- **Success:** the owner can play a 60-day campaign start to finish in a few sessions; the base is full of decisions and paperwork; the field feels like real, fallible men rather than perfect units; nothing crashes; every screen was checked.

## 2. Tone and content rules

- Gritty and sober realism. Immersion over spectacle. The war is shown as it was, including civilian deaths, bad orders, fear, boredom, drink, drugs, racial tension, combat stress and a fragging risk. The owner set **no off-limits topics**.
- Treat hard subjects with weight, not for shock: no gore for its own sake, no jokes at the expense of the dead, no real people depicted.
- Do not reproduce film or book dialogue or text. The owner's tone references are *All Quiet on the Western Front*, serious Arma-style milsims (everything considered), *Full Metal Jacket* (especially the Saigon scenes where men get to hang out) and a little *Jarhead*. These are references for feel only.
- Period detail should be correct (ranks, slang, equipment, forms, medals, places). Research it.

## 3. The owner's decisions (settled)

**Base** (revised after playtest 1: two kinds of location, not one)
- The base is **menus for now**, one menu per place. A clickable, persistent map comes later; the data model (locations, buildings, defendable areas in `data/packs/<id>/locations.json`) is built so that map can sit on top of it.
- **Rear base** (battalion base camp, a Camp Evans type): battalion HQ, in-processing and assignment to company and platoon, the company orderly room, **EM club and officers' club**, PX, chaplain, finance, R&R processing, the large supply room, mail. The EM club and the company's office belong here, not at the firebase.
- **Firebase:** platoon tents, the company CP (only when the company is forward), the aid station, the mortar pit, bunkers and perimeter, the supply point. No clubs, no PX.
- The player starts at the **rear base** (arrival and in-processing, skippable), is assigned to a company and platoon, and waits there until the company is tasked to a region and moves to man a firebase. He returns to the rear only for realistic reasons: stand-down, R&R, being ordered back, rotation.
- Missions are **generated from the current situation** (area intensity, recent contacts, intel sources of varying reliability) and delivered at the company CP; when the company is forward, extra tasking can also arrive over the radio. If the captain is not forward, orders come through battalion.
- The player **picks which squads go** on a mission. A firebase held only by his platoon must keep a garrison on the perimeter, and can be probed or attacked while patrols are out.
- Every patrol ends with a **return** (back through the wire, or a helicopter extraction depending on the mission); an ambush on the way back is possible.
- Replacements: the platoon is usually understrength; new men trickle in over days, green; wounded men come back only after weeks. A full-strength platoon is rare.
- Mines and booby traps: a point man or an experienced man can spot one. He stops and reports; the player chooses (go around, mark it, probe, call engineers).
- Each day has **3 time blocks** (morning, afternoon, evening). Visits cost a block, but **some smaller, quicker visits are free**.
- Planning and loadouts are allowed before patrols and planned missions. **On day 2 or later of a continuing operation, loadout and similar changes are locked** (supply comes only by helicopter or convoy).
- Event cards: short cards. Events that involve the LT or need his judgement offer **choices with consequences**. Others are flavor with small effects.
- **Paperwork** is both a chore with consequences and a source of choices: morning report, after-action report, casualty paperwork, requisitions, awards and promotions, leave and R&R requests. Also letters to the families of the dead, Article 15 discipline, equipment loss reports.
- **Fudging reports is allowed** (inflating enemy counts, hiding losses) with a chance of being caught and real consequences. There is **pressure from above** (body-count targets).
- **Medals:** the LT can recommend men for medals ("any that make sense"), for example after a confirmed kill or an act that stands out in battle. The LT can also earn medals. Medals are **flavor only**, shown in the epilogue, with no mechanical effect beyond that.
- **Meters:** men's trust in the LT and battalion's opinion of the LT are separate scores (they can pull against each other). Plus per-man morale and combat stress.
- **Company commander:** has a personality and a relationship with the LT. Other platoon leaders appear as characters. Higher sometimes gives bad or unrealistic orders; refusing has consequences.
- **Character creation:** the player **creates the LT from scratch every time** (nothing is generated for him). Traits chosen at creation make the LT get along better or worse with different men and commanders.
- **Replacements** vary: with luck and good stats a replacement is someone who has seen combat or did very highly in training.
- **Epilogue:** the campaign ends if the LT dies, with an epilogue.
- **Music:** none yet.

**Field**
- **Less micromanagement.** Men should behave like real, fallible men. See section 4.10.
- **Autopause:** opening a radio request or any other detailed form during combat pauses the game, or drops the speed to 1x if it was faster.
- **Maps:** missions start on **1 to 2 km** maps, later a **persistent campaign map around the firebase and other bases** the platoon may be assigned to, possibly larger once there are multiple maps. Larger maps may hold villages and even towns. Zoom must span from a NATO-symbol overview to individual men behind cover. This comes **after** the base overhaul.
- **Atmosphere:** time of day and weather (visual now, mechanical later), men smoking (a smoker trait) whenever a sprite is visible.
- **Radio log replay:** after-action replay is a log of the platoon's radio transmissions only (no ground chatter).
- **Content volume:** 80 to 150 event cards for the beta.
- **Settings:** volume, UI scale, key rebinding, hotkey cheat-sheet.

**Priority order given by the owner**
1. Base UI overhaul and more base decisions.
2. Field combat polish (larger zoomable maps, men's behavior).
3. Mission variety.
4. Balance.
5. Art and audio.

## 4. Systems design

### 4.1 Day structure
- A campaign day has three blocks. The player spends blocks on places and on missions. A mission takes one or more blocks (and longer operations take several days).
- Free actions: short visits such as checking the casualty board or reading the radio log.
- Operations can run **continuously** across days (the owner's dream). If a continuous operation proves too hard to build in one step, build it as a **chain of missions with carried-over state** (men, ammo, wounds, positions, time of day), then upgrade it to one continuous map later. Record which you chose.
- Rule: once an operation is under way after day 1, loadout changes are locked; resupply arrives only by a helicopter or convoy request that the weather and the enemy can delay.

### 4.2 Base menus
Which places exist depends on where the platoon is (`locations.json`).
**Rear base:** battalion HQ (in-processing, assignment, orders), company orderly room and **Office** (all paperwork, mail, the casualty board), **EM club** and **officers' club** (talk to men or to officers; morale, trust, standing), PX, chaplain, finance, R&R processing, the large supply room (stock, requisitions, loadouts).
**Firebase:** **company CP / TOC** (the captain's tasking and any bad orders; briefing and planning; radio net; when the captain is not forward the tasking comes by radio from battalion), **aid station** (wounded, who returns, the medic's report), **platoon tents** (talk to the squads, rest, letters, the diary), **mortar pit**, **bunkers and perimeter** (garrison, sectors, wire, claymores, guard rotation), **supply point** (small stock, requisitions that arrive from the rear).
Shelling and false alarms stop being text only and affect the perimeter.

### 4.3 Paperwork (menus, period-correct)
Each form is a short menu with a few real decisions, and a consequence on trust, standing, supply or a man's fate:
- **Morning report:** accurate or not; shows who is present, sick, absent, in the hospital.
- **After-action report (AAR):** what you report to battalion. Honest, softened or inflated.
- **Casualty paperwork and letters to families:** for each KIA, choose the tone of the letter. Heavy and respectful.
- **Requisitions:** existing system, in form style.
- **Awards and promotions:** recommend men (needs a confirmed kill or a notable act logged by the sim, or a long record), choose the medal, write a citation line. Battalion may downgrade or reject it. Promotions pick who becomes squad leader (picking badly has consequences).
- **Leave and R&R requests.**
- **Article 15 and misconduct:** discipline for trouble.
- **Equipment loss reports.**
Late, wrong or dishonest forms have consequences (supply delays, a lower standing, an inspection).

### 4.4 Meters and people
- **Men's trust** and **battalion standing** are separate. Honest reports, careful tactics and rest raise trust; filling the Captain's requests raises standing; they often conflict.
- **Per-man morale** and **combat stress.** Stress grows with prolonged combat and with sitting in a forward position without rotation (the owner's reference is the bridge sequence in *Apocalypse Now*, an endless, hopeless forward post). Symptoms appear in the field (shaking, wild fire, freezing, refusing orders, wandering off). **Assumption:** the number is hidden, visible symptoms and NCO or medic reports tell the player; ask the owner to confirm.
- **Traits** (existing) plus new ones: smoker, others as needed. Traits interact with the LT's own traits.
- **Buddy bonds:** losing a close friend hurts morale and nerve.
- **Dark events** the owner wants in: drinking, drugs, racial tension, combat breakdown, fragging (rare, only when men's trust is very low), Dear John letters. Keep them rare, serious and consequential.
- **FNG replacements:** arrive green, old hands are wary, nicknames are earned from events.

### 4.5 Event cards (data-driven)
- A card has: id, title, text (short), tags, conditions (day range, place, traits present, meter thresholds, recent events), weight, cooldown, and optional choices. Each choice has a label, effects (meters, morale, supply, a man's status, flags that unlock later cards) and a short outcome text.
- Flavor-only cards have no choices and a small effect.
- Aim for 80 to 150 cards by the end of the beta. Start with about 30. Cards must be easy to add (the owner writes some).
- Write a short style guide (`docs/WRITING.md`): sober, concrete, period voice, no melodrama.

### 4.6 Character creation
The player makes the LT from scratch: name, hometown, how he was commissioned (OCS, ROTC, West Point), prior service, a short personal statement, and a small number of chosen traits (strengths and flaws). Traits shape relationships with specific kinds of men and commanders and feed the epilogue. No randomly generated LT is offered.

### 4.7 Replacements, promotions, medals
- New men arrive with varied backgrounds. A lucky draw gives someone with combat experience or a high training score.
- The sim records notable acts (confirmed kills, rescues under fire, holding a position) so the player can recommend men for medals.
- The LT can earn medals for his own actions. Medals appear in the hooch and the epilogue and do nothing else.

### 4.8 Radio, reports, replay
- **9-line medevac request:** a short form (location, patients, urgency, pickup-site security). A clear, accurate request gets a faster response. A quick-call option exists. Opening it **pauses the game or sets it to 1x**.
- **Spot reports** in clock-and-compass form ("contact, 10 o'clock, 150 meters"), delayed by the radio chain.
- Other units appear on the net (other platoons, battalion, fire direction).
- **After-action replay:** the platoon's radio transmissions only, in time order, as a log.

### 4.9 Mission planning (TOC)
Before patrols and planned missions: draw the route and checkpoints on the map, pick two pre-registered fire targets, choose the lead squad, set the loadout, review intel. Planning is limited by the day's time blocks and, on day 2 or later of an operation, by what is already locked.

### 4.10 Field behaviour: men as men
The aim is to reduce micromanagement and make squads feel human.
- **Standing orders (battle drills):** set before contact, for example "near ambush: assault through; far ambush: take cover and return fire". Drilling (stand-down) improves how well men carry them out. Experience and traits affect execution.
- **Natural behaviours:** dive for cover, drop prone when ambushed, take cover mid-move, bound under covering fire, machine guns and others lay down suppressive fire while men reposition.
- **Fallible men:** they can move badly through terrain, arrive at the wrong spot, lose their squad leader, and men go missing (MIA) and need to be found.
- **Calling out:** a lost man may shout for friendlies. That also reaches the enemy (it is a sound event the enemy can hear).
- **Smoking** (a trait): visible whenever a sprite is on screen and men are idle.
Where the current sim already does some of this, extend it. Keep the headless tests and balance targets in `CLAUDE.md` passing.

### 4.11 Operations, camps, night, weather, civilians
- **Night positions and camps:** a patrol or operation can stop and set up a small camp: trenches, tents, a cook station, sectors of fire, claymores, listening posts, a watch rotation (50% alert), radio checks, rest areas. Men rest, eat, and recover, even during a longer operation.
- **Weather and time of day** (see 4.14): low cloud can ground gunships, strikes and medevac. Research the real January to March climate for the region.
- **Civilians and rules of engagement:** larger maps contain villages and possibly towns. The player sets a **rule of engagement** for his men. Strict or loose ROE changes outcomes: civilians (and friendly units from other platoons) can be killed. Consequences land on battalion standing, men's morale and the epilogue. Also hearts-and-minds operations, searching for hidden caches and sympathisers. This is heavy; treat it soberly.
- **Pressure from above:** body-count targets and an officer who wants numbers. Pairs with report fudging.
- **A forward outpost scenario:** a task the Captain can give: send men (possibly the whole platoon) to a forward outpost and get trapped there for several days of attacks, with stress as the main antagonist.

### 4.12 Intel and navigation
- **S2 briefings** with a source-reliability rating, captured documents, enemy sign (campfires, footprints, tunnels), some false tips. A cache found changes later tasking.
- **Imperfect maps:** grid coordinates and a planning map that is only roughly accurate; men can get lost or end up off-route (ties to 4.10).

### 4.13 Maps and zoom (comes after the base overhaul)
- Mission maps grow from 420 m to **1 to 2 km**. The renderer and the sim must handle this: draw and simulate in detail only near the camera and active men; summarize far units.
- Zoom spans an overview (**NATO unit symbols**) down to individual men behind cover. Add level-of-detail rendering.
- Later: a **persistent campaign map** around the firebase and the other bases the platoon may be assigned to; bigger maps once several exist; villages and towns on them.
- Check performance with the fuzz test and a timing test before and after.

### 4.14 Atmosphere
- **Time of day** (dawn, day, dusk, night) and **weather** (monsoon drizzle, fog, heat): visual first, mechanical later (sight ranges, noise, air availability, morale, illness).
- **Smoker trait:** see 4.10. A lit cigarette giving away a night position is a later, mechanical step.
- No music. Ambient jungle and base sound, radio chatter and period-correct effects only.

### 4.15 Epilogue
When the campaign ends (LT death, tour end, staff job) show an epilogue: what became of each man you led (names, fates), your medals, your own fate, civilians and decisions that mattered, the letters you wrote. Writing is short, sober and specific.

### 4.16 Settings and tools
- Settings menu: volume, UI scale, key rebinding. A hotkey cheat-sheet screen.
- Save: autosave plus one manual save. Version the save format and migrate old saves.
- Playtest support from `docs/PLAYTEST.md` and `docs/BUGS.md` stays current (the F8 debug copy, the seed shown on screen).
- Browser smoke test and a hidden dev menu are **recommended** to add when the owner agrees (the owner has not asked for them yet).

### 4.17 Missions come from the war (added after playtest 1)
- Tasks are templates in `company.json`; `src/sim/base/gen.js` (data `gen.json`) turns one into today's mission: enemy strength scaled by the area's heat, trail length and twistiness, mines, direction, an intel line (source, reliability A to F, information rating 1 to 6, grid), and a follow-up line after a recent contact. Seeded by campaign seed and day, so a campaign is repeatable.
- Delivered at the company CP when the company is forward; otherwise relayed from battalion. Extra tasking can arrive over the radio when forward.
- Missions do not take the whole platoon (4.18).

### 4.18 Squads, garrison and the return (added after playtest 1)
- The player picks which squads go. Headquarters always goes. At least one rifle squad (or a minimum headcount, `garrison.minMen` in data) stays on the perimeter. While the patrol is out the garrison can be probed or attacked; this is resolved off screen from the garrison's size, the area's heat and the bunkers, and reported in the debrief. (A playable defence while the Lieutenant is home is the existing firebase-attack mission.)
- Every patrol ends with a return: walk back to the wire, or a helicopter extraction from a landing zone, set per mission type in data. A return ambush can happen.

### 4.19 People: vacancies, replacements, recovery (added after playtest 1)
- A dead, rotated or invalided man leaves his slot empty. Replacements report in over days (a chance each day, now and then two or three at once), green, with an occasional lucky seasoned man. Squad leaders, the gunner, the medic and the RTO are filled in the field by a man who steps up (assumption, because the sim cannot yet run a leaderless squad).
- Wounded men return after weeks by their worst wound (light, serious, critical). A lasting wound (lost limb, blinded) ends his tour.
- A full-strength platoon is rare.

### 4.20 Mines and booby traps (added after playtest 1)
- A mine goes off when a man steps on it (tested every tick along his path). The blast is graded by distance: light, serious, critical, killed; some serious and critical wounds are lasting.
- A point man or an experienced man may spot one. He halts the group and reports "something here". The game pauses and the player decides: mark it and go around, probe it (a man works it out with a bayonet and a probe, with a risk), blow it in place, or call for engineers (a sweep that takes time).

### 4.21 The rear base is a stage, and the firebase is built (added after playtest 1, addendum)
Purpose: the rear base is where the player sees what a real military operation is. Moving forward then feels like the platoon setting up a firebase and turning bare ground into a home and a defensible position, not like switching to another menu.
- **Firebase construction (built in v1.5.0).** A new firebase is bare ground. Structures: fields of fire, perimeter wire, fighting positions, sandbagged bunkers, mortar pit, command bunker, aid post, tents, latrines, cook area, LZ. Each has a labor cost in man-days, prerequisites, and what it gives (defense, comfort, faster recovery). Each day every squad at the firebase has a **detail**: work party, guard, training, rest, weapons cleaning, or nothing. Work parties put labor into a **priority queue** the player orders. A squad out on a patrol does no detail that day. Things take weeks, not days: a full platoon cannot finish everything before the company moves. When the company moves (after a stay of 30 to 48 days, unknown to the player), the new firebase is bare again.
- **A half-built firebase is more vulnerable.** The off-screen garrison fights (probes and attacks while patrols are out) use the perimeter strength: a bare perimeter takes far more casualties than a finished one, and squads with low readiness do worse still.
- **Visibility.** Nothing important happens unseen. A status strip is on every base screen (date, block, platoon fit/hurt/short, morale, firebase built %, tasking open, requisitions on the way and late, decisions waiting, unread). The roster shows every man's condition, morale, stress symptom, role, experience, and a warning flag, grouped by squad with what the squad is doing. A "Yourself" screen shows trust, standing, stress, and pending orders. The requisition tracker lists every order (submitted, in transit, delayed, filled, partly filled, lost, denied) with the date and when to expect it, and the in-tray collects messages.
- **Consequences for ignoring things.** An unassigned squad sinks in morale and after three days battalion notices (standing cost). A tasking left open when the day ends costs standing. A decision card left open past its deadline applies a cost and says so. A requisition can be denied when standing is low.
- **A living base.** At both places each squad has a detail with a one-line description of what it is doing. At the rear: rest, mail and sports, club (a fight sometimes follows), inspection and drill, guard, training, weapons cleaning. These change morale, stress, drill (which sharpens aim in the field) and readiness (which matters to the garrison). Morale and drill carry into the next patrol (existing sim hooks).
- **Event cards (Stage 1c).** About 30 cards at first, data in `cards.json`, written to `docs/WRITING.md`. Flavor cards happen at once; decision cards wait in the in-tray with a deadline.

**Research notes (web search, flagged).** Sources: Army and Marine histories and reports found by search (the CMH "Turning Point" volume, Marine Corps "The Defining Year 1968", DTIC reports on fire support base construction, Australian Army engineer notes on temporary bases, veteran memoirs). What was found: firebases were built from hand tools, demolition charges and, where available, bulldozers; wire, bunkers, gun pits and earthen berms came first; bunkers used sandbags, timber and ammunition boxes; prefabricated bunkers for the TOC and aid station were sometimes lifted in by helicopter; engineers held part of the perimeter at some bases; guard duty was commonly every third night or three hours a night with more on alert; resupply and mail came mostly by helicopter. **Not verified:** the labor sizes, the build order priorities and the stay lengths (invented for play); the exact wire and bunker layouts; how often companies relocated; stand-to routine and mail call schedules (the search did not cover them); the allotment of work between infantry and engineers. These are assumptions in ROADMAP.md.

### 4.22 Taskings beyond "go clear this patch" (added after playtest 1, addendum)
The company hands out many kinds of work, each with its own text, risk and outcome:
- **On the map** (existing fights, new wording and tuning): reconnaissance patrol, check the air-recon cache, ambush patrol, clear a sniper, bunker complex, LZ security (air assault), firebase defense, **road security and mine sweep**, **bridge security**, **convoy and engineer escort**, **cordon and search**.
- **Non-combat details** (no map fight, a decision with a roll): **resupply run to an outpost** (carry party), **train the new men** (offered only when green men are present), **finish the wire** (offered only while the perimeter is thin), **security for a medical civic action visit**. Each has three choices with different trade-offs between standing, trust, morale, stress, drill and risk of an incident, and uses the same two blocks of the day a patrol does. The picked squads are away, so the garrison rule applies.
- Later: more detail types (guard the LZ for a lift, escort a VIP, building a perimeter for another unit), and Stage 3 will make some of these run across several days.

## 5. Stages

Each stage ends with: tests pass, docs and `docs/PLAYTEST.md` updated, committed and pushed to `main`, a plain-English report to the owner with what to test first.

### Stage 0: clean-up (small)
- Fix the **hot LZ**: the enemy ring should open fire at the start of the mission (the briefing says the treeline opens up), not wait to see someone.
- Give the **cache check** tasking its own objective (find and reach a cache) instead of reusing the mined trail.
- Run a **full simulated 60-day tour** and report the average KIA and total turnover. Tune so the numbers feel believable for a platoon over two months (many missions are quiet).
- Set the beta tour to 60 days (data), keeping 365 available.
- Check and screenshot every screen added since v0.5 (later campaign days, the staff offer, the tour-end screen, the leave list, the radio entry for resupply). Fix what is broken.

### Stage 1: the base (menus), paperwork, events, people
This is the owner's top priority. (Progress: 1a, 1b, the playtest-1 restructure, firebase construction, the visibility screens, varied taskings and the first 31 event cards (1c) are in v1.5.0. 1d to 1g remain.) (Revised after playtest 1: the base is two locations, rear base and firebase; see section 3. Playtest 1 also added: generated missions, a squad picker with a firebase garrison, a return leg, a mine decision, and replacements that trickle in.)
1. Rebuild the base screen as a hub with the places in 4.2, each a proper menu with a consistent style (a paper-and-clipboard look made with CSS is fine; no graphics).
2. The 3-block day, free quick visits, and day-2 locking.
3. Character creation (4.6).
4. The paperwork in 4.3, with consequences, the casualty board and letters.
5. The event card engine (4.5), the writing guide, and the first batch of about 30 cards.
6. The meters in 4.4 (men's trust, battalion standing, morale, stress shown through symptoms and reports).
7. Awards and promotions (4.7).
8. The Captain's personality and bad orders (accept, push back, consequences).
9. The 9-line medevac request with autopause (4.8).
10. Settings and the hotkey sheet (4.16).
Acceptance: a 60-day campaign is playable through the menus without a crash; every place has at least a few real decisions; forms and events have visible consequences; tests cover the engines.

### Stage 2: men in the field and the larger zoomable map
1. Standing orders (battle drills) and fallible behaviours (4.10), including getting lost, MIA squad leaders, shouting that the enemy hears, suppressive fire while others move.
2. Mission maps of 1 to 2 km with level-of-detail rendering and NATO symbol overview (4.13).
3. Time of day, weather (visual), and the smoker trait (4.14).
4. Radio-only after-action replay (4.8).
Acceptance: fuzz and balance tests pass; zoom works smoothly across scales; performance is checked and recorded.

### Stage 3: operations that run across days
1. Continuous or chained multi-day operations (4.1), with locked loadouts and helicopter or convoy resupply.
2. Night positions and camps (4.11), claymores, listening posts, watch rotation.
3. Weather affecting air support; the stress system for long actions.
4. The forward outpost scenario.

### Stage 4: information, civilians and moral weight
1. S2 intel, reliability, enemy sign, false tips, imperfect maps and navigation (4.12).
2. Spot reports with clock-and-compass calls.
3. Villages on the larger maps, civilians, rules of engagement, hearts and minds, cache searches (4.11).
4. Pressure from above and the consequences for fudged reports.

### Stage 5: campaign map, history, epilogue
1. The persistent campaign map around the firebase and other bases (4.13).
2. Other platoons on the net, attached platoons, friendly-fire risks between units.
3. Historical events (the Tet Offensive begins about a week after the start date; research and verify real events for the region and period).
4. The full epilogue (4.15), richer FNG and replacement variety, more event cards (toward 80 to 150).

## 6. Assumptions (owner to confirm)
- Stress is hidden as a number; symptoms and reports are visible.
- Continuous operations may be built first as a chain of missions with carried-over state.
- "Quick, free visits" are things like reading the board, not any full visit.
- Medal recommendations need a logged notable act or a long record.
- The base uses a paper-and-clipboard menu look in CSS, no graphics.
- The beta tour is 60 days; the full tour length stays in data.

## 7. Out of scope for the beta
Music, real art and sprites, the Godot port, multiplayer, other eras, a persistent campaign map before Stage 5, graphical base panels.

## 8. Technical rules
- Keep sim and rendering separate. New base, paperwork and event code goes in new modules (for example `src/sim/base/`, `src/ui/base/`), with data in the pack.
- Validate every data file with a schema test.
- Version saves and write a migration for old ones.
- Keep `node tests/fuzz.mjs 40`, the order and support tests and the balance targets passing at every commit.
- Record performance before and after the larger map work.
- Update `docs/ROADMAP.md`, `docs/PLAYTEST.md`, `docs/CHANGELOG.md` at every stage.

## 9. VISION_V2 alignment (added 2026-12-09)
`docs/VISION_V2.md` is Dylan's and wins where it conflicts with this file. Changes it makes here: stress is shown as visible states, not a number (stage 1/2 work); paperwork is fill-in-the-blank with truth versus lies and consequences (section 4.3, first forms done: morning report, family letter); rear places in priority order supply, personnel, battalion HQ, mess hall, club, PX, motor pool, airfield, hospital, chaplain (done); about ten recurring named people (done: `cast.json`); mission priority cordon and search, LZ security, medevac, base defense, night defense, ambush, patrol, recon, convoy; beta tour 60 days; the Slice (arrive, meet people, supply and sleeping, bare firebase, mortared within 2 days, night attacks, Man down, a letter) is the acceptance test. Every button must change something visible (purpose rule; `docs/AUDIT.md`).

### 9.1 Field camps (added 2026-12-09, future, not built)
Multiday patrols need patrol bases, night defensive positions and objective rally points. Design them as one camp system with three tiers (night position, patrol base, firebase). The firebase-building design in 4.21 is the largest tier of that system, so keep its data and code generic enough to be reused. Details and doctrine notes are in `docs/ROADMAP.md`, "Future: field camps". Not started: it depends on the larger map, food, water, rest and fog of war.
