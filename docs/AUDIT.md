# Purpose audit (VISION_V2 section 3: every button, screen and decision must change something the player can see)

Written 2026-12-09 against branch `fix-playtest-1`. "Visible" means the player can see the change without reading a number that is hidden. Verdicts: **keep**, **fixed** (already fixed in this pass), **PROPOSE** (needs Dylan's yes before it is cut or reworked, because it is large).

## A. Fixes already made in this pass (small, no big cuts)
1. **Place choices changed hidden numbers and only showed flavor text.** Every choice at a base place now ends with the plain change in brackets, for example `[the men's trust +1.5; battalion standing -0.5; morale of 9 men +4]`. (`day.js` `visitPlace`, test in `tests/base.mjs`.)
2. **"Ask the S-2" and "Ask the S-3" only gave +1 standing.** They now also tell you how the area is (quiet, uneasy, active, hot) and when the last contact was.

## B. In a mission (HUD)
| Control | What it changes | Visible? | Verdict |
|---|---|---|---|
| Pause, 1x, 2x, 4x, Space | game speed | yes | keep |
| Centre/follow (crosshair), Menu (≡) | camera, back to menu | yes | keep |
| Radio (R) | opens the support panel | yes | keep |
| Return to base | ends the patrol with a standing cost | yes (modal, result) | keep |
| Sound, Fog | audio on or off; fog of war on or off | yes | keep (Fog is also a dev aid) |
| Move, Halt, Hold, Assault, Suppress, Withdraw, Casevac, Overwatch, Flank L, Flank R | the selected squad's order | yes (men move, fire, captions) | keep |
| Queue off/on | whether orders add to a plan | yes (order list) | keep |
| Route (quick, trail, direct) | how a move is routed | yes (path) | keep |
| Pace (cautious, normal, fast) | speed and noise | yes (movement, detection) | keep |
| Formation (file, wedge, line) | how a squad spreads | yes | keep |
| Fire discipline (weapons free, return fire, hold fire, on signal) | when men shoot | yes (fire) | keep |
| Point man off/on | who leads, mine spotting | yes (mine "Something here" stops) | keep |
| Squad chips and roster table | selection; opens a man's card | yes | keep |
| Man's card, X, Esc, click outside | closes the card | yes | keep |
| Support: mortars, artillery, gunship, medevac, resupply, flares | rounds land, wounded lifted, ammunition arrives | yes | keep |
| Mine decision (go around, probe, blow, engineers) | mine state and risk | yes | keep |

## C. Base screens and choices
| Screen / choice | What it changes | Visible? | Verdict |
|---|---|---|---|
| Strip, In-tray, Roster, Yourself, Requisitions | shows state, clears "unread" | yes (that is their job) | keep |
| Work details and building; squad details at the rear | morale, readiness, drill, labor, defense; idle cost | yes (bars, strip, roster) | keep |
| Decisions waiting (event cards) | trust, standing, morale, stress, supplies, a man; ignoring costs | yes (result text and strip) | keep |
| Company CP: read tasking, Go out, Put in for R&R | starts a patrol or detail; sends you on R&R | yes | keep |
| Who goes? (squad picker) | which squads go, the garrison | yes | keep |
| Aid station: ask the medic | lists worried men | yes | keep |
| Aid station: sit with the men; keep the worst-off in | morale, stress | yes (now with the delta line) | keep |
| Platoon tents: sleep, write home | your stress | yes (delta line) | keep |
| Tents or EM club: sit with a squad; buy a round | morale, trust | yes | keep |
| PX, Chaplain visit, Finance | morale, trust | yes | keep |
| Chaplain: talk | your stress | yes | keep |
| Orderly room: casualty board, mail | information only | yes (it is the information) | keep; mail is flavor only: **PROPOSE** tie each mail line to a man or event |
| Battalion HQ: S-2; Officers' club: S-3 | standing, now plus area information | yes | fixed |
| Officers' club: drink | standing, stress, trust | yes (delta line) | keep |
| Bunkers and perimeter: walk the wire | +0.5 standing only | barely | **PROPOSE** make it show the perimeter state and the garrison's readiness, or cut |
| Bunkers and perimeter: leave guard to the sergeant | sets a flag read only by the off-screen garrison | no | **PROPOSE** replace with the new guard detail (already exists) and cut this choice |
| Mortar pit: check the crew | +0.5 trust, +0.5 standing | barely | **PROPOSE** cut, or make it test the mortar's response time for the fire missions |
| Supply point screen | loadout, requisition and tracker | yes | keep |
| End the day (and the ignored-tasking warning) | calendar, standing, notes | yes | keep |
| Arrival scenes (reception, supply, first sergeant...) | trust, standing, stress, gear | partly: the effects are not shown | fix next pass: show the delta line; the whole sequence stays skippable |
| Epilogue, tour end, staff offer | ends the run | yes | keep |

## D. Old screens that overlap the new design
| Screen | Problem | Verdict |
|---|---|---|
| Stand-down at base camp (`showRear`, rear.json): leave picks, drill, day events | Predates the rear base. It is a second, separate "rear" with its own days, not tied to the rear base hub. It is reached after a number of missions | **PROPOSE** fold it into the rear base hub (the stand-down becomes a stay at the rear with its places) and delete the old screens |
| "Single mission" menu | A dev tool, not a player feature | keep as part of the dev menu |
| "Reset the campaign" / "Continue" / "New campaign" menu | Needed | keep |
| Staff-job offer | Appears once, can end the tour early | keep |

## E. Cut now: nothing large
The only things removed in this pass are none. Items marked PROPOSE above need Dylan's yes: (1) fold the old stand-down into the rear hub, (2) cut the "leave guard to the sergeant" choice and the mortar check, (3) rework "walk the wire", (4) tie mail lines to men.


## F. Dylan's answers (2026-12-10) and what was done
1. Fold the old stand-down into the rear hub: **done.** A stand-down is now a stay at the rear base (same places, details and event cards as the arrival), `rear.json` days long, then the platoon is lifted back to the firebase it left (what it built is still there). Passes are handed out at the personnel office; men on leave come back at the end with a Saigon result. Joker and grumbler morale effects now run daily at the rear. The old stand-down screens and day events are deleted.
2. "Leave the guard to the sergeant": **cut.**
3. Mortar pit "check the crew": **cut** (the place is gone; the mortar pit remains a structure to build).
4. "Walk the wire": **reworked.** It now reports the real perimeter: what is built, how strong that makes the hill (percent), and how ready the squads on the line are.
5. Mail: **tied to men.** Most days two lines name real men in the platoon and their hometowns.
