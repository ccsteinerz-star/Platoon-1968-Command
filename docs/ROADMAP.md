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

## Phase 2: campaign layer (next: firebase loop and company commander tasking)
Firebase loop: orders from the company commander, patrol/ambush/recon-by-assignment, rest and menial details, shelling and false alarms, leave. Tour clock (12 months, rotation, extensions). Dynamic area intensity.

## Phase 3: radio and air
Radio net with unguaranteed answers: artillery/mortars, gunships, medevac, helo lift, resupply at helipads.

## Phase 4: deep systems
Item-level supplies and requisition, medical system (wound types, evac chain), personalities and traits, promotions and replacements.

## Phase 5: art and periods
Base art, more scenarios and period packs, port to Godot if warranted. Move to Claude Code + git when multi-file work gets heavy.
