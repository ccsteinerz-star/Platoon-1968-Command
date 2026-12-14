# Architecture

## Rules that keep this project easy to work on
1. **Sim has no DOM.** `src/sim/*` and `src/core/*` run in plain Node; tests drive them directly. Rendering and UI only read world state and call `world.order()`.
2. **Era-specific content is data.** Weapons, terrain mix, OOB, enemy forces, comms delays, mission parameters, names live in `data/packs/<id>/*.json`. The engine never names a weapon or unit type. A new period is a new pack folder (plus mission code if it needs new scenario logic).
3. **One build output.** `tools/build.mjs` bundles `src/` (ES modules, only named imports and `export function/const/class`) and all packs into `dist/game.js`, a classic script. Packs are exposed as `globalThis.__PACKS__[id]`; `src/main.js` picks one.
4. **Deterministic.** All randomness goes through `world.rng` (seeded mulberry32). Same seed gives the same map and ambush layout.
5. **Fixed step.** `DT = 0.05` (20 Hz). The UI accumulates real time x speed and calls `world.step(DT)`.

## Module map
| File | Role |
|---|---|
| `core/rng.js, math.js, noise.js, pack.js` | seeded RNG, geometry, value noise, pack assembly |
| `sim/grid.js` | terrain grid (2 m cells): terrain id, foliage density, blocked flag, speed |
| `sim/spatial.js` | spatial hash for solid circles (trunks, rocks, log segments) |
| `sim/mapgen.js` | procedural highland-jungle map: terrain mix, trail, clearings, stream, solids |
| `sim/nav.js` | A* on the grid + cost-aware string pulling |
| `sim/movement.js` | steering, stuck recovery, trunk slide-around, breadcrumb following |
| `sim/perception.js` | LOS vs trunks, foliage optical depth, detection chance, sound contacts |
| `sim/combat.js` | hitscan with gaussian dispersion, near-miss suppression, grenades, wounds |
| `sim/units.js, oob.js` | unit model; platoon and enemy builders from the pack |
| `sim/ai.js` | per-unit tick (scan, target, fire, morale, medic) and element drivers (orders to intents) |
| `sim/world.js` | World: setup, order queue with command delay, reports, ambush controller, end check |
| `sim/support.js` | radio net: fire support, air and medevac assets (handler registry `KINDS`, data in `support.json`); see `docs/SUPPORT.md` |
| `sim/company.js` | the company commander: `pickTask` (seeded per campaign seed + day, steered by area intensity, light tasks when understrength), `nextIntensity`, `debrief`, `dateOf`; data in `company.json` |
| `sim/rear.js` | morale helpers, leave passes (`leaveReturn`), joker/grumbler squad morale (`squadMoraleDay`); the stand-down itself is a stay at the rear hub (`campaign.moveToRear`, `returnToFirebase`); data in `rear.json` |
| `sim/tour.js` | tour clock: calendar days, each man's DEROS, out-processing, rotation, holdovers; data in `tour.json` |
| `sim/personality.js` | traits as a pure function of (seed, name, slot); `mult`/`sum`/`has` helpers over a man's traits |
| `sim/supply.js` | item-level supply: stock, needs, loadouts (`makeIssue`), consumption, routine resupply, requisitions with fill rates, late and lost convoys; data in `supply.json` |
| `sim/base/fbuild.js` | the firebase as built ground: structures, work details, priority queue, defense and readiness, relocation (data `fbuild.json`); also squad details at the rear |
| `sim/base/detail.js` | non-combat details resolved off screen with a decision (data `details.json`) |
| `sim/base/events.js` | event cards: draw, conditions, effects, answer, expire (data `cards.json`; guide `docs/WRITING.md`) |
| `ui/base/fbui.js` | status strip, roster, "Yourself", requisition tracker, in-tray, work details, decision cards |
| `sim/base/personnel.js` | per-slot vacancies, replacement trickle, recovery return days, invalided |
| `sim/base/gen.js` | mission generation from the situation (data: `gen.json`) |
| `sim/base/garrison.js` | the firebase perimeter garrison and off-screen probe resolution |
| `sim/base/day.js` | blocks, places by location (`locations.json`), radio tasking |
| `World` return leg | `phase` 'out' then 'return': `complete()` starts `beginReturn()` (walk or extract), `checkReturn()` ends it; a late ambush squad is added with `addEnemySquad` (oob.js). Data: `doctrine.json` `returnLeg` |
| `World` mines | `updateMines`: armed, spotted, marked/working, blown/cleared. `mineBlast` in combat.js grades wounds. `autoMine` true in tests, false in the game |
| `core/bus.js` | the event bus: `w.bus.on/emit`. The world announces what happened (casualty, wounded, killed, died, behavior, start, contact, end); a handler that throws is caught and kept in `bus.errors`, so one broken listener never stops the fight |
| `sim/systems.js` | the one place that wires listeners to the bus: log lines, men reacting to a casualty, bark lines, the inner voice, memories. To add a reaction, subscribe here instead of calling from another system |
| `sim/courage.js, voice.js` | bold, steady, wary, scared men by personality and the moment; leaders steady and rally; bark lines from data (`doctrine.json` `courage`) |
| `sim/inner.js` | the Lieutenant's own thoughts at a few moments, keyed to his traits (`inner.json`); has its own dice so it never moves the fight |
| `sim/memory.js, base/memories.js` | deeds in a fight (froze, went first, was steadied, rescued) become lines on a man's record (`memories.json`), shown in the unit panel and the casualty board |
| `sim/base/checks.js` | rear skill checks, d20 plus skill against a DC (`checks.json`); errands and cast favors use it; results are deterministic from seed, day and a counter |
| `sim/campaign.js` | persistent platoon between missions (roster by slot, KIA replaced, evacuees sit out, promotion) |
| `render/draw.js, camera.js` | canvas drawing, camera, fog of war |
| `ui/audio.js` | synthesized sound (Web Audio) driven by `world.sfx` events |
| `ui/ui.js` | HUD, input (mouse/touch/keys), roster, briefing, after-action |
| `main.js` | boot, game loop |

## Key mechanics (all numbers in the pack)
- **Cover vs concealment.** Trunks/rocks/logs are solid: they block movement, bullets and sight. Foliage density only attenuates detection range (`exp(-k * depth)`); bullets pass through it.
- **Fire.** Each round has angular error (weapon sigma x experience x posture x movement x suppression x wounds). First solid or unit on the ray is hit; friendly fire is possible. Near misses add suppression.
- **Suppression/morale.** Pinned units go prone and stop; very high suppression with low nerve makes a man run for a few seconds.
- **Wounds.** ok, wounded (slower, worse aim), down (bleeds out unless the medic stabilizes), dead.
- **Command.** Orders go to elements (squads). They arrive after a delay: voice if the leader is within range of the LT, radio if the RTO is with the LT, slow otherwise. Orders given before contact make a moving element halt on contact; orders given in contact do not.
- **Queued orders.** `world.order(id, spec, queued)`: a queued order waits in `el.queue` while the squad is on a finite order (move/assault/withdraw/suppress) and starts when it completes (`world.advanceQueue`). Contact drops the queue. Orders to one squad arrive in the order given. Each squad remembers its last pace/route/formation (`el.settings`).
- **Aid.** The medic treats casualties within 45 m. Any rifleman with nothing to shoot at can give slower buddy aid (2x treat time) within 10 m. Stabilizing stops bleed-out; evacuation comes with the radio/medevac phase.
- **Records.** Each unit logs wounds (severity, type, location), kills, shots, hits. `world.summary().men` feeds the after-action report.
- **Orders.** move, follow, halt, hold (seek cover), assault and withdraw (fire-and-maneuver bounds between two groups), suppress (area fire), casevac (carry casualties to a point), overwatch (prone, return fire only, watches a sector), flankL/flankR (wide move then assault, built from the queue), firemode (free / return / hold per squad). Squad settings: pace, route, formation, point man (a rifleman leads a moving squad and finds mines better).
- **Casualties.** Casualties in the open are dragged to nearby cover before treatment (`u.drag`, `coverSpot`); riflemen who run dry get magazines from neighbours (`shareAmmo`).
- **Scenarios.** `missions.json` entries share the engine; data selects behaviour: `enemy.placement` (`killzone` default, `bunker` for a dug-in complex, `ring` for a hot LZ), `start.type: lz` plus `map.lz`, `hazards.mines`, enemy forces with scoped snipers. Dug-in enemies take 0.45x damage and are harder to see.
- **Firebase loop and tasking (v0.7).** In campaign mode each day the company commander (`company.json`) hands the platoon a task: a mission id plus its own title, brief, goal and optional checkpoint label and arrival text (`World({ task })` merges these over the mission). The firebase screen (`ui.showFirebase`) shows the date, the platoon's state, the last debrief and the CO's radio order. The campaign stores `seed`, `day`, `intensity`, `lastTask` and today's `task`, so a reloaded save shows the same tasking. Area intensity (0 quiet .. 1 hot) rises after contact and bloody fights and falls on quiet days; each task has a preferred intensity. Packs without `company.json` fall back to `campaign.json`'s plain sequence. `firebase_attack` is a mission whose enemy ring advances (`ambush.advance`) on the perimeter.
- **Rear-area downtime (v0.8, folded into the rear hub 2026-12-10).** After `rear.everyMissions` field days (or when the platoon is below `orWhenStrengthBelow` fit) the company pulls the platoon back: `campaign.moveToRear` sets `loc` to `rear` for `rear.days` days. It is the same hub as the arrival (places, squad details, event cards, waiting list, paperwork). Passes go to men picked at the personnel office; `returnToFirebase` resolves their Saigon results and lifts the platoon back to the firebase it left. Morale carries into the field as nerve.
- **Tour clock (v0.9).** `campaign.d.cal` is calendar days since the start; a mission advances it `daysPerMission` (5), a stand-down day 1. Every roster man has `dep` (his DEROS day): the starting platoon is part way through its tours (`initialRemaining`), new arrivals serve `tourDays` (365), the LT's DEROS is day 365. A week out (`outprocessDays`) a man is `outprocessing` and sits missions out; at DEROS he is `rotated` and the next mission fills his slot with a green replacement (same mechanism as KIA, different words). Holdovers (`tour.hold`): when the area is warm, battalion sometimes extends everyone within 30 days of DEROS by 30 days, costing morale. At day 180 the LT is offered a staff job (ends the campaign); at his DEROS the tour ends (`campaign.d.over`, `ui.showTourEnd`). Packs without `tour.json` skip all this.
- **The Lieutenant, meters and stress (v1.3).** `lt.json`/`sim/base/lt.js` (creation: `validate`, `makeLt`; trait keys read through `fx`/`mul`), `base.json`/`sim/base/meters.js` (trust and standing on `campaign.d.meters`, hidden per-man `stress`, symptoms, per-man `trustOf`). `campaign.setLt` puts the Lieutenant in slot `hq:plt_ldr:1`; `rosterView` passes `meters` and `lt` to the world, `oob.js` applies trust, stress symptoms and the Lieutenant's own nerve. `campaign.apply` moves the meters and stress after a mission and ends the campaign (`d.over = lt_killed`) when he dies. UI in `src/ui/base/`.
- **The base day (v1.4).** `base.json` `days` (blocks, mission cost, tasking chance, `maxGap`, standing penalty) and `places` (each choice: `cost` 0 or 1, `effects` {trust, standing, morale, stress, `to`: platoon|lt|squad|recovering|worst}, `flag`, or `info` for free text). `sim/base/day.js` holds the pure rules (`ensureDay`, `visitPlace`, `infoLines`, `spendMission`); `Campaign` wraps them (`day`, `visit`, `info`, `endDay`, `dayOn`). `d.dayState` = {cal, used, did, flags}; `d.pending` is the open tasking; `d.lastTaskCal`. With the beta profile `daysPerMission` is 0: the calendar only moves in `endDay` and `restDay`. `src/ui/base/hub.js` draws the hub and place menus; packs without `base.days` keep the old `showFirebase` screen.
- **Helicopter resupply (v1.2).** `KINDS.resupply` in `support.js` shares `liftUpdate` (approach, wave-off, land, leave) with `medevac`; the landing callback differs (`medevacLoad` vs `resupplyDrop`). `u.magsStart` and `u.dressStart` record each man's issued load; `world.liftsDone` feeds `supplyUse()` so the campaign debits the pallet.
- **Personalities (v1.1).** `personality.json` + `sim/personality.js`. A man's traits come from `profileFor(pack, campaignSeed, name, slot)`, a pure hash-seeded function, so no `world.rng` draws are used and single missions are bit-identical. `campaign.apply` stores traits/age/town/nick on the roster person; `oob.js` applies stat multipliers (nerve, aim, detect, treat) when `roster.seed` is set; `ai.js fireControl` lets `eager` men ignore hold fire against visible enemies within 50 m; `rear.js` applies squad morale and leave-trouble multipliers; `campaign.supplyStep` adds scrounger stock.
- **Supply and requisition (v1.0).** `supply.json` lists items (M16 magazines, M60 belts, M79 rounds, field dressings, water, C-ration meals, radio batteries) with stock, cap, routine daily resupply, fill rate and order pack size. The campaign owns `d.stock`, `d.loadout` (ammo light/normal/heavy, quarts of water, meals) and `d.orders`. Before a mission `campaign.issue()` turns stock and loadout into an `issue` handed to `World({ issue })`: `oob.js` scales each man's magazines by the loadout and by how much of the need stock can cover; dressings (medic 12, others 1) are consumed per treatment (none left: a torn shirt that holds only 60% of the time); load and thirst scale movement (`u.moveMult`) and nerve; no spare battery means `world.radioDead` (no fire support, slow orders). After the mission `summary.supplyUse` (rounds fired become magazines, dressings applied, water, meals, battery) comes out of stock; routine resupply and due requisitions arrive as the calendar moves (`campaign.supplyStep`). Requisitions take `delayDays`, are filled per item (`fill`), and convoys can be late or lost. Without an issue (single missions, tests) men carry the full oob load, exactly as before. UI: `ui.showSupply`.
- **Campaign.** `campaign.json` gives the mission sequence and promotion rules. `World({ roster })` reuses saved men by slot (`el:role:n`); the UI saves JSON to localStorage.
- **Information.** The player only sees reported contacts (`world.contacts`), delayed by `comms.reportDelay`. Sound-only contacts have positional uncertainty.
- **Your own ambush (`ambush_set`).** `start.type: 'ambush'` leaves the platoon halted on the trail at the site (no checkpoint); `enemy.placement: 'column'` builds a marching column (`world.setupColumn`): a point man `pointGap` ahead, then each squad in file, `squadGap` between squads. It waits `column.delay` seconds, then recon radios the lead man's bearing and `ai.driveColumn` walks it down the trail. The column does not react to proximity. It reacts when it *spots* one of our men (`marchDetect` lowers its alertness while marching, so prone men in cover are hard to see) or is *hit or shot at* (`ambushed`, with a `shock` delay before it fires back). Then men farther than `breakDist` from our nearest man break contact back the way they came (`u.breaks`); the rest take cover and fight until casualties, time or being pressed make them withdraw. If nobody ever finds the platoon, the column walks out of the map and the result is `missed`. The suggested kill zone is drawn on the map (`world.kzMark`).
- **Fire discipline.** Per squad: `free`, `return`, `hold`, and `signal` (hold until anybody in the platoon opens fire or the squad is shot at, then join in at once). `signal` is how an ambush is initiated: machine guns on `free`/`hold`-then-free, everyone else on `signal`.
- **Enemy ambush.** Hidden until sprung (friendly inside trigger range, compromised, or fired on), engaged for 40-80 s, withdraws on casualties, timeout, or being pressed.

## Adding things
- New weapon: add to `weapons.json`, reference it from `oob.json` or `enemy.json`.
- New mission: add an entry in `missions.json` (copy one, change `enemy`, `start`, `hazards`, `support`, `title`, `brief`, `goal`) and list it in `campaign.json`. Placement logic lives in `world.js: setupPatrol`; split into `src/scenes/` if it grows.
- New support asset: add it to `support.json` and to a mission's `support` list. A new kind of asset needs one handler in `support.js: KINDS` (commands, check, start, update, status, optional targets/aircraft).
- New order: add a branch in `ai.js: driveElement`, a label in `world.applyOrder`, a button in `ui.js` (`CMDS`).
- New period: copy a pack folder, change data, add the id to `main.js` (later a pack picker).

| `src/sim/base/cast.js` | Rear cast (`cast.json`), place choices for people, paperwork forms (`paperwork.json`), lie audit |
| `src/sim/harness.js`, `tools/playtest.mjs` | Autonomous simulated players and invariant checks |
| `src/ui/dev.js` | Dev menu (F9 or `?dev=1`) |
| `src/sim/formation.js` | Formations, spacing, techniques, sectors, human factors, platoon offsets |
| `src/sim/tactics.js` | NCO initiative, VC rear guard/flank/sniper moves, mine placement on bends |
| `docs/references/` | Manuals the tactics come from |

**Planned:** `fbuild` (firebase construction) is to become the build layer of a general camp system with three tiers (night position, patrol base, firebase). See ROADMAP, "Future: field camps". Not built yet.
| `src/sim/mind.js` | How a man is holding up (calm, shaken, rattled, panicked, shut down) and the "Man down!" moment; data: doctrine `mind` |
| `src/sim/visibility.js` | What a man can see (a ring of distances; trunks stop it, foliage and smoke thin it). Drives the fog of war; no DOM |

## Keeping it easy to change
- `tests/architecture.mjs` enforces the layers: core imports only core, sim imports only sim and core, render never imports ui, no DOM in sim or core, and combat and mind stay leaves. Run it after any move of code.
- Systems talk through `w.bus`, not by importing each other. Data (JSON in the pack) carries every wording and number.
