# Vision (from the project owner, Dylan)

This is the intent behind the code. When a design choice is unclear, decide in favor of this document, and ask Dylan if it does not cover the case.

## What the game is
A platoon-command war game. The player is the platoon Lieutenant with a real order of battle. He assigns whole squads to positions and tasks and commands through his NCOs; he does not micro-manage individual men. Combat is real time with pause, top-down, in the spirit of Men of War. The tone is gritty but sober: immersion and realism over graphic fidelity.

The game is meant to be about more than fights. Logistics, downtime and the random personalities of the soldiers are central, and the combat grows out of them.

## Setting
- Vietnam, 1968. A fictional company within the 1st Cavalry Division (Airmobile), in a real area. Current location: Quang Tri / Thua Thien foothills near Camp Evans, Jan 1968 (Operation Jeb Stuart). Dylan left the exact location to Claude's judgment and the Central Highlands was his first idea, so either is acceptable.
- The intensity of the area varies dynamically.
- Other periods and scenarios must be addable later. Keep all era-specific content in data packs, separate from the engine.

## Combat
- Realistic gunfights: formations, laying down fire, fights that last seconds to minutes and happen at distance.
- Jungle maps: trees are barriers, foliage is concealment without being cover.
- Squads should react on their own (take cover, spread out), choose between trails, roads and the quickest route, and move faster on trails than through jungle.
- A medical system that feels immersive: wounds with types and locations, medics, buddy aid, dragging casualties to cover, then evacuation. Dylan wants it deeper over time.

## Radio and air
A radio system covering medevac, transport and air support (mortars, artillery, gunships, air strikes), with helicopter resupply and helipads. It should be easy to add and remove assets such as planes and gunships (this is how `support.json` is built).

## Beyond the patrol: the campaign Dylan wants
- Holding firebases.
- A company commander with attached platoons giving the player tasks. Patrols should be assigned dynamically, for example checking an air-recon cache.
- Rear-area downtime: being pulled back to the main base, menial details, shelling and false alarms, leave to Saigon where men get into trouble.
- Realistic tour length, rotation and leave, including being held on station longer than promised.
- Realistic supply and requisition. Ration packs as an abstraction are too thin; Dylan wants real item-level logistics.
- Random soldier personalities that matter.
- Eventually, art for the assigned bases.

## Working style
- Web first, possibly Godot later. Dylan plays on a PC (mouse and keyboard); do not spend effort on mobile.
- Keep the project easy for Claude to parse: small modules, data separate from code, docs kept current.
- Dylan plays builds and gives feedback; tune from play, and keep the headless tests (`tests/`) passing.

## What exists today (v0.5)
Five missions, a persistent-platoon campaign layer, radio with fire support and medevac, tactical orders, fog of war and sound. See `README.md` and `docs/ROADMAP.md`. The firebase loop, tour clock, requisition and personalities from the lists above are not built yet.

## Claude's proposed additions
(Dylan: this section is mine. Nothing above this heading has been changed.)
- Status notes such as what exists today live in `docs/ROADMAP.md` and `docs/CHANGELOG.md`, so this file can stay purely your intent.
