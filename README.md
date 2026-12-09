# Platoon Command

Real-time-with-pause platoon command sim. You are the Lieutenant; you command through your NCOs.
First scenario: Vietnam, a fictional company of the 1st Cavalry Division (Airmobile), Quang Tri / Thua Thien foothills near Camp Evans, Jan 1968 (Operation Jeb Stuart).

Status: v0.6. Six missions (patrol into contact, sniper, your own ambush, mined trail, bunker complex, hot LZ), a persistent-platoon campaign, radio with mortars/artillery/gunship/air strike/medevac, tactical orders, fog of war and synthesized sound. See `docs/ROADMAP.md`.

## Run
- Play: open `index.html` (it loads `dist/game.js`). Serve the folder (`python3 -m http.server`) or publish it as is.
- Rebuild after editing `src/` or `data/`: `node tools/build.mjs`
- Headless tests: `node tests/smoke.mjs [seed]`, balance runs: `node tests/batch.mjs 16 assault|passive [mission_id]`, the player's ambush: `node tests/ambush.mjs 8 good|lazy|loud`, fuzz: `node tests/fuzz.mjs 40`
- Browser check: `python3 tests/shot.py /tmp/shots` (needs Playwright + Chrome)

## Where things are
- `docs/VISION.md`: what the game is meant to become, in the owner's terms.
- `docs/ARCHITECTURE.md`: read this first. Module map, data flow, conventions.
- `data/packs/<id>/`: everything era-specific (weapons, terrain, OOB, enemy, doctrine, missions, names, support, campaign).
- `src/sim/`: the simulation, no DOM. `src/render/`, `src/ui/`: drawing and HUD. `src/core/`: small utilities.
