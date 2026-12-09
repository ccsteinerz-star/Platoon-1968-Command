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
