> **Status (Dec 2026):** still valid as detail. `docs/CAREER_LAYER_DESIGN.md` wins on conflicts: the base-day block system (section 5, "Base days") becomes the week loop, and combat "real time with pause" becomes WEGO rounds with real time kept as an option. `docs/VISION.md` has now been updated to include this document.

# Platoon Command: Vision v2

Source: Dylan's answers to an 81-question design questionnaire (9 Dec 2026).
Status: supersedes any conflicting part of docs/BETA_DESIGN.md. It does NOT replace docs/VISION.md. Dylan decides later whether to merge it in. Claude Code must not edit docs/VISION.md.

## 1. The game in one paragraph

You are a Platoon Lieutenant in Vietnam, living the real day-to-day of the job. In the rear base you get your men, your gear and your orders. On a firebase you build up from bare ground and learn to defend it. In the field you make hard calls through your NCOs. The war emerges from the situation and your decisions, not from a script. One run is one tour. One life. There is no win screen: you either go home (or get promoted) with your men alive and all your limbs, or you die, or you are relieved when your platoon is wrecked.

Feel: dread, pride, relief. Tone: somber and politically neutral. Dark humor comes only from the troops and from things the LT says. Language is fully authentic.
Touchstones: All Quiet on the Western Front, Apocalypse Now, HOI4 Black ICE (for logistical detail), Full Metal Jacket's Saigon scenes, serious milsims.

## 2. Pillars, in priority order

1. Base life: the job between patrols.
2. Strategy and logistics: real supply, nothing abstracted.
3. The men as people: you know most of them; losing one hurts.
4. The moral weight of the war: civilians, ROE, consequences, letters.
5. Combat: engaging and fun. Keep roughly the current feel, but the men act more on their own.

Dylan's diagnosis of other games: the men are soulless, supplies are abstracted, combat is dull. Fix all three.

## 3. Rules that govern every decision

- **Purpose rule:** every button, screen and decision must change something the player can see (a number, a man, a relationship, a risk, a supply). If it doesn't, fix it or cut it.
- **Visible feedback:** requisitions show status. Men's condition is readable at a glance. The LT's own standing is readable. Nothing important happens silently.
- **Fun beats realism** when they conflict, but deep simulation is the point.
- **Realistic mode first.** Easier modes and difficulty settings come later.
- **Replay value is extremely important.** The history is fixed; the area of operation is a partial sandbox; every run plays differently.
- The player builds the LT from scratch each run. One life. Saving only happens on quitting.
- **UI style:** stylized Vietnam-era, Cold War paper-and-stamp. Icons, a paper in-tray and dashboards. Not generic UI.

## 4. The Slice (first target, and the beta acceptance test)

Arrive at the rear base. Meet about 10 named people. Get the roster and learn the men. Sort out supply and sleeping. Do the real LT tasks while waiting for assignment. The company is assigned a region and the platoon deploys to a bare firebase and builds it up. Within days it is mortared, then there are night attacks. A man goes down and someone shouts "Man down!" A letter has to be written.

A playtester should come away saying "I felt upset when I lost (name)", or "we got mortared within 2 days of setting up, then they started night attacks." Everything not needed for this slice waits.

## 5. Decisions by area

**Run and time**
- One run is the whole tour. Beta tour is 60 game days (see assumptions); 1 to 3 hours real time.
- A day is 3 blocks, with 3 to 10 meaningful choices depending on events. Players can skip to the end of a day, and quiet days can be skipped.
- Time passes and things happen without the player. Waiting or ignoring things is punished. A visible calendar shows battalion and company events.
- Run ends: tour finished, LT killed (game over), or relieved when the platoon is wrecked. The LT can also be court-martialed or sent home.
- Fixed history, partial sandbox in the area of operation.

**Rear base**
- The game starts here. A short skippable arrival ends with assignment to company and platoon. The stay is days to 1 or 2 weeks depending on what the company is doing.
- First hour: arrive, meet the men, get the roster, work out supply and sleeping, receive tasks, wait for assignment.
- Places, in priority order: supply, personnel office, battalion HQ, mess hall, club, PX, motor pool, airfield, hospital, chaplain.
- About 10 recurring named people. Superiors react to the LT's record.
- Danger is much lower than at a firebase but real. Vice and problems (alcohol, drugs, fights, theft, racial tension, fragging) are serious but grounded.
- The LT decides passes, details and punishments. Returns to the rear happen only when realistic.

**Firebase**
- Starts bare. The platoon builds it into a defensible home (wire, bunkers, tents, latrines, cook area, aid post, mortar pit, LZ).
- Helicopters serve it only if the area is a priority. Otherwise convoys bring supply, and men may have to travel to a landing point.
- Eventually: persistent map with clickable buildings and defensible areas. For now, menus.

**The men**
- The player knows most of them: name, rank, role, traits, background, letters. Friendships and rivalries exist. Tensions (draftee versus volunteer, race, region) are handled seriously.
- Men can refuse orders, ask for transfer, desert or turn on the LT.
- Trust is earned by caring for the wounded, not wasting lives, sharing hardship, fairness and standing up to the Captain.
- Death causes a morale hit and a letter to write. The LT can recommend men for awards and promotion.
- NCOs have distinct personalities.
- Stress is very punishing: men flee, refuse to fight, hide, aim wildly.

**Combat**
- Orders go to squads, to individual men, or by intent. Less micromanagement: men use cover, go prone when ambushed, lose their squad leader, get lost, shout for friendlies (which alerts the enemy). MGs suppress while others move. Indirect suppressive fire is the norm.
- Missions last 10 to 20 minutes (up to 30 on a larger map later). A realistic mix of quiet and intense, but fun. A careless squad can be wiped out.
- Mission types, priority order: cordon and search, LZ security and air assault landings, medevac, base defense, night defense, ambush, patrol, recon, convoy.
- Enemy: unseen until contact, fights like the real VC (mines, snipers, mortars, bunkers), VC or NVA depending on the situation.
- Time of day matters a lot, including view distance.
- Failure: too many casualties or failing the objective, depending on the mission.
- Captions appear over men in combat. A radio log runs in a corner and stays readable at base.
- Click a man to see identity, wounds, stress, posture, activity, ammo and inventory.
- **Fog of war:** currently a fixed radius around squads that ignores trees and brush. Fix: visibility follows what the men can actually see, and foliage thickens the fog. An LT-eye-view mode (reports only) is archived for later.

**Paperwork and base interface**
- Morning report, AAR, casualty reports, requisitions, awards, leave and Article 15 are fill-in-the-blank: the truth versus lies, with real consequences if caught.
- At base the player can always inspect men and gear and change loadouts per squad or whole platoon.
- Reading is fine, but never a novel. A journal and letters home are included.

**The moral weight**
- Civilians appear more often in settled areas. The player may order or allow atrocities. If caught: court-martial or relief. There are ways to get away with it, but it is hard.
- Casualties are shown with a mix of text and icons. Visible wounds come later.

**Tech and scope**
- A personal project; Steam only if the game proves itself.
- Dylan will do only a little testing. Claude must be able to test and fix autonomously.
- Map graphics: NATO symbols and sprites depending on zoom. No 3D.
- Audio: ambient only, plus radio murmuring. No music or voice for now.
- "Platoon Command" is a placeholder name.

## 6. Cut or defer

**Cut now:**
- Useless buttons and decisions.
- Reusing one map for every mission.
- Boring graphics (placeholders fine for now, but they must improve).

**Defer:**
- Persistent large map with villages and zoom.
- Difficulty settings and easier modes.
- Co-op: playing another LT or a squad sergeant.
- LT-eye-view fog toggle.
- Music, voice lines, visible wounds, full 365-day tour.
- **Multiday patrols and field camps** (recorded at Dylan's request, not to be built yet): one camp system with three tiers (night position, patrol base, firebase). It depends on the larger map, food, water and rest systems, and fog of war. Design in `docs/ROADMAP.md`, section "Future: field camps".

## 7. Assumptions (Dylan didn't answer or they conflict)

1. The beta tour is 60 game days in 1 to 3 hours. A full 365 days is a later decision.
2. Base days: choose actions block by block, then time advances with an event feed. Combat is real time with pause. (Dylan said "pick what works".)
3. Stress is shown as visible states (calm, shaken, rattled, panicked, shut down) rather than a number. Dylan wants to see stress in combat, which replaces the earlier hidden-number idea.
4. Features Dylan would never cut were not given. The base-life, logistics and men trio plus the "man down" moment stand in for them.
5. "Platoon wrecked" threshold for relief is to be decided in play-testing.
6. The autonomous test harness and dev menu, deferred earlier, are now wanted and are no longer deferred.

## 8. Priority order for Claude Code

1. Playtest bugs (audio, mines, return loop, replacements, card close button, start location).
2. **Purpose audit:** list every button, screen and decision, what it changes, and cut or fix anything that changes nothing.
3. Autonomous test harness and dev menu, so Claude can playtest and fix without Dylan.
4. Rear base as a living stage (the reshaped Stage 1): arrival, roster, supply and sleeping, ~10 named people, tasks, requisition tracker, fill-in-the-blank paperwork.
5. Combat feel: men's autonomy, captions, "man down" moment, stress states, fog-of-war fix, suppressive fire.
6. Firebase build-up plus the mortar and night-attack sequence (the Slice).
7. Mission variety, helicopters, convoys.
8. Larger persistent map and the rest, later.
