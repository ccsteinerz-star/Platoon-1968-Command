# Platoon Command

Career-sim of a Vietnam platoon Lieutenant, 1968: a week-by-week career (3 actions a week, stats, events, a filtered feed, about 52 weeks to DEROS) with tactical platoon combat (real time with pause now; 15-second WEGO rounds planned). You are the Lieutenant; you command through your NCOs.
First scenario: Vietnam, a fictional company of the 1st Cavalry Division (Airmobile), Quang Tri / Thua Thien foothills near Camp Evans, Jan 1968 (Operation Jeb Stuart).

Status: v1.5.0 (branch fix-playtest-1, not merged). Create your own Lieutenant; trust and battalion standing; combat stress. Helicopter resupply. Soldier personalities (traits, hometowns, nicknames). Item-level supply and requisition. A 365-day tour clock with rotation and holdovers. Stand-downs at base camp with leave and morale. Campaign days at a firebase with company commander tasking. Seven missions (patrol into contact, sniper, your own ambush, mined trail, bunker complex, hot LZ, firebase attack), a persistent-platoon campaign, radio with mortars/artillery/gunship/air strike/medevac, tactical orders, fog of war and synthesized sound. See `docs/ROADMAP.md`.

## Run
- Easiest: `npm start` (or `node tools/play.mjs`) rebuilds, starts a tiny local server and opens the game. `npm run ambush` (or `node tools/play.mjs ambush_set`) jumps straight to the ambush briefing.
- Without Node tools: open `index.html?mission=ambush_set` in a browser to skip the menu (any mission id from `data/packs/vietnam-1968/missions.json`; add `&seed=7` for a repeatable map).
- Play: open `index.html` (it loads `dist/game.js`). Serve the folder (`python3 -m http.server`) or publish it as is.
- Rebuild after editing `src/` or `data/`: `node tools/build.mjs`
- Headless tests: `node tests/smoke.mjs [seed]`, balance runs: `node tests/batch.mjs 16 assault|passive [mission_id]`, the player's ambush: `node tests/ambush.mjs 8 good|lazy|loud`, fuzz: `node tests/fuzz.mjs 40`
- Browser check: `python3 tests/shot.py /tmp/shots` (needs Playwright + Chrome)

## Where things are
- `docs/VISION.md`: what the game is meant to become, in the owner's terms.
- `docs/ARCHITECTURE.md`: read this first. Module map, data flow, conventions.
- `data/packs/<id>/`: everything era-specific (weapons, terrain, OOB, enemy, doctrine, missions, names, support, campaign).
- `src/sim/`: the simulation, no DOM. `src/render/`, `src/ui/`: drawing and HUD. `src/core/`: small utilities.
