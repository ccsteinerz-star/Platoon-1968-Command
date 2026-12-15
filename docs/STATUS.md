> **OUT OF DATE (Dec 2026).** Written before the career-layer direction. Read `docs/VISION.md`, `docs/CAREER_LAYER_DESIGN.md` and `docs/HANDOFF.md` instead. "Real time with pause" below is now "WEGO rounds, with real time kept as an option".

# Platoon Command: the whole picture (written for Dylan, 2026-12-10)

Plain English, no code. This is my understanding of the project, where it stands, and what is left. Your own intent lives in `docs/VISION.md` and `docs/VISION_V2.md` (I do not edit VISION.md). Where this file and those disagree, they win.

## 1. The vision as I understand it

**One sentence:** you are a Lieutenant in Vietnam in 1968, and the game is the whole job: getting your men and gear at the rear base, building a firebase from bare ground, leading patrols through your NCOs, writing the letters when someone dies, and trying to go home with your men alive. One run is one tour. One life. There is no win screen: you go home, you die, or you are relieved when your platoon is wrecked.

**The three things other games get wrong, and this one must fix:**
1. The men are soulless. Here you know most of them by name, trait and background, and losing one should hurt.
2. Supplies are abstracted. Here it is real item-level logistics with visible requisition status.
3. Combat is dull. Here it is real time with pause, you command squads, the men act on their own (cover, prone, shouting, losing a leader), and stress makes them flee, freeze or aim wildly.

**Pillars in order:** base life, strategy and logistics, the men as people, the moral weight of the war, then combat.

**Rules that decide arguments:** every button must change something the player can see (purpose rule); nothing important happens silently; fun beats realism when they clash; realistic mode first; replay value matters hugely (fixed history, partial sandbox, every run different).

**Tone and look:** sober, somber, politically neutral, authentic language, dark humor only from the troops. Cold War paper-and-stamp interface. Top-down, NATO symbols and sprites, no 3D. Ambient sound and radio murmur only.

**The Slice (first target and the beta acceptance test):** arrive at the rear, meet about 10 named people, learn the roster, sort out supply and sleeping, do real LT tasks while waiting, deploy to a bare firebase, build it, get mortared within about 2 days, then night attacks, hear "Man down!", write a letter. A tester should say "I felt upset when I lost (name)."

**Later, not now:** a large persistent map with villages, multiday patrols and field camps (one camp system with three tiers: night position, patrol base, firebase), difficulty modes, co-op, music and voice, visible wounds, full 365-day tour, a Godot port.

## 2. Where the project stands today

The game runs in a browser from one file (`dist/game.js`). About 31 automated test files plus a random-orders stress test (fuzz) all pass as of my last full run. Everything below is on branch `fix-playtest-1`, not merged to main (waiting for your word).

### Done
**Combat and tactics**
- Real-time patrol missions with command delay through NCOs, cover vs concealment, suppression, fire and maneuver, wounds (types and locations), medics, buddy aid, dragging casualties, evacuation.
- Radio and air: mortars, artillery, gunships, medevac, helicopter resupply, flares, field LZs.
- Mission types built: patrol into contact, sniper patrol, your own ambush (with a marching enemy column), mined trail, bunker complex, hot LZ, cache check, firebase under attack, plus a mission generator so maps and layouts are not repeated.
- Mines and booby traps: men spot them, halt, you choose (go around, probe, blow, call engineers); blasts are graded by distance.
- Return leg: after the objective the platoon walks home or is lifted out, and can be ambushed on the way.
- Formations (file, staggered column, wedge, line, vee), movement techniques (traveling, traveling overwatch, bounding overwatch) chosen by contact risk or by you, spacing by terrain, point man and slack man, 360-degree halts, sectors of fire, platoon-level column/wedge/vee, human factors (green or shaken men bunch up and drift, NCOs correct them).
- Autonomous US squad leaders (suppress, flank, assault, break contact) and VC tactics from the references (rear guard, flank, sniper shoot-and-move, leave when support is called, mines on bends).
- Stress as visible states: calm, shaken, rattled, panicked, shut down (card and map ring). The "Man down!" shout, nearby men shaken, jumpy green men may freeze.
- Fog of war (a visual radius around squads) and synthesized sound.

**Campaign and base**
- A persistent platoon with personalities, traits, hometowns, nicknames; morale; replacements who trickle in over days; tour clock with DEROS; staff-job offer; LT death with an epilogue; character creation; two meters, the men's trust and battalion standing.
- A three-block day, a base hub with places, a status strip, in-tray, roster, "Yourself" view, requisition tracker, 31 event cards.
- Rear base (Camp Evans): the game starts there. Places: supply, personnel office, battalion HQ, mess, club, PX, motor pool, airfield, hospital, chaplain. 11 named recurring people with favors. Arrival scenes. A "Still to sort out" list (quarters, bunks, gear, records, mess) with penalties if ignored.
- Paperwork as fill-in-the-blank with truth vs lies: morning report, family letters, after-action report, casualty report, award recommendation. Lies can be caught days later.
- Firebase: construction with work details and priority queue, squad garrison, company commander tasking, company-generated missions, squad choice.
- Item-level supply and requisition (7 items).
- Autonomous test harness and a dev menu so I can playtest without you.
- References folder with 7 manuals; field-camp design recorded (not built).

### Not done (the road ahead, in the order of VISION_V2 section 8)
| # | Item | State |
|---|---|---|
| 1 | Playtest bug fixes | Done (see section 3 for new ones I found) |
| 2 | Purpose audit | Done; big cuts wait for your yes (section 3) |
| 3 | Test harness and dev menu | Done |
| 4 | Rear base as a living stage | Done for the Slice: leave and Article 15 forms, requisition status, stand-down folded into the rear hub, mail tied to men. Still missing: a clickable map of the base |
| 5 | Combat feel | Done for the Slice: autonomy, stress states, fog follows what men see, sectors of fire, NCO nag throttled. Missing: lost squad leaders, friendly alerts |
| 6 | Firebase build-up plus the Slice sequence | Done: bare start, mortar attack in about 2 days, then night attacks (`slice.json`). Missing: supply by convoy |
| 7 | Mission variety | Partly done: landing zone security (`lz_hold`), recon (`recon_post`) and the dustoff pickup zone (`medevac_pz`) have their own rules; base defense and night defense exist. Cordon, escort and bridge are still retellings of the patrol, ambush and hot LZ. Missing: cordon and search with civilians and ROE, convoy escort (vehicles), the 9-line request |
| 7b | Force choice (send part of the platoon) | Built (squad picker, garrison minimum). Dylan's direction for the rest (enemy response from area presence and alert level, sergeant warnings with varied voice lines, realistic supply per man, group-size detection, the Lieutenant commanding from the base) is in `docs/ROADMAP.md` |
| 8 | Larger persistent map, field camps, multiday patrols | Deferred by design |
| - | VC baiting, re-ambush, mines in front of ambush positions, stand-to, fighting from villages among civilians | Not built; needs a source (FM 21-50 turned out to be a Ranger training manual with no ambush layouts) |
| - | Civilians, ROE, atrocity and court-martial system | Not built (a pillar) |
| - | Men refusing orders, transfers, desertion, fragging, friendships and rivalries | Mostly not built |
| - | Awards and promotions affecting the roster; leave and Saigon trouble tied to men | Partly (old stand-down has leave) |
| - | Settings, hotkey sheet, the Captain's personality and bad orders, 9-line medevac | Not built |
| - | Beta tour of 60 days balanced and playtested by a human | Not done |

### Things I invented and you should confirm (none of this is researched)
Cast names, ranks and favor thresholds; building lists and labor sizes; stay length at a firebase; paperwork catch chances and award numbers; all stress, freeze and formation numbers; reaction times; VC flank and rear-guard numbers; detail effects; the intel rating scale. Every one is listed in `docs/ROADMAP.md`.

## 3. Before we move on

### 3a. Audit items waiting for your yes (from `docs/AUDIT.md`)
1. **Fold the old stand-down into the rear base hub.** The old "stand-down at base camp" screen predates the rear base and is a second, separate rear with its own days. Proposal: the stand-down becomes a stay at the rear with its places, and the old screens are deleted. (Biggest item.)
2. **Cut "leave the guard to the sergeant"** at the bunkers. It only sets a flag nothing visible reads; the guard detail already does the real job.
3. **Cut or rework the mortar-pit "check the crew."** It gives a tiny number and nothing else. Rework option: it tests the mortar's response time for fire missions.
4. **Rework "walk the wire."** It only gives half a point of standing. Rework option: it shows the real perimeter state and readiness, or cut.
5. **Tie each mail line to a man or event.** Today mail is flavor only.

My recommendation: yes to all five. For 3 and 4, rework rather than cut if you want the base to feel lived-in; cut if you want it lean.

### 3b. Bugs and problems to fix first
Confirmed by me, in order of how much they hurt:
1. **NCO spacing nag spam.** Measured about 58 "Close it up / Spread out" shouts per 10 minutes of play. It buries the radio log. Fix: far longer cooldown, one shout per squad per few minutes, and only when it matters.
2. **LT dies too often in long campaigns.** My bot-run campaigns lost the LT in 7 of 12 runs; the fuzz run ends about a fifth of runs with the LT down. Single-mission balance is fine (4 KIA, 2 to 3 down, 4 to 5 wounded of 34, 12 of 12 held in assault runs). The bot is crude, so a human will do better, but this needs a human playtest and probably a tuning pass on the LT's exposure.
3. **Hot LZ is brutal.** Even after I made freezing rare, one seed in four still ends with the LT down in the first minutes. Needs tuning by hand.
4. **Fog of war ignores trees.** It is a fixed radius (VISION_V2 asks for line-of-sight fog with foliage). Not a crash, but a stated bug.
5. **Sectors of fire are drawn but do nothing.** Detection is all-round. Misleading to the player.
6. **No night.** Spacing, view distance and the night-attack part of the Slice all need a night flag that no mission has.
7. **Firebase attack and garrison are untested by hand.** Only simulated (a passive bot loses about 8 men).
8. **Arrival scenes are still a single skippable button** and do not show effect numbers on every screen.
9. **Paperwork: the AAR, casualty and award triggers** are my guesses and untested by a human.
10. **Docs lag:** `docs/PLAYTEST.md` does not yet describe the rear base, paperwork, formations, stress states or the dev menu, and `docs/ARCHITECTURE.md` needs rows for `mind.js`, `tactics.js` and `cast.js`.

### 3c. My suggested order from here
1. Your yes or no on 3a.
2. Fix 3b items 1, 4 (fog), 5 (sectors) and the docs lag (quick, safe).
3. Finish the rear base (leave and Article 15 forms, requisition status, fold the stand-down).
4. Night flag, then the Slice sequence: bare firebase, mortar attack in about 2 days, night attacks.
5. Mission variety in your priority order (cordon and search, LZ security, medevac, base defense, night defense, ambush, patrol, recon, convoy).
6. A real playtest by you of the whole slice, then balance the 60-day tour.

## Audit of the new additions for empty interactions (2026-12-10)
Checked every new feature for a real effect on the sim.
- **Found and fixed:** a stand-down at the rear gave no extra rest (the old rest bonus was lost when I folded stand-down into the rear hub). Rear days now recover more stress than firebase days (`tests/rear.mjs`).
- **Found and fixed:** `trouble` and `leaveTrips` were recorded for each man but never used. A man with earlier trouble on leave now finds more trouble.
- **Checked and real:** walk-the-wire flag (improves the garrison check), Article 15 and passes forms (morale on the man, audited lies), mail names, sectors, night view, flares, the Slice mortar and night attacks, freeze and panic (rare by design), `ltEarly`, `ltAvoid`.
- **Dead data left over from earlier work, not touched yet:** `doctrine.json` `haltAllAround`, `rearDeg`; `locations.json` `defendable`, `perSquadCover`. Nothing reads them.
