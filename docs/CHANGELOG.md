# Changelog

Newest first. Each entry: date, version, what changed, what Dylan should test.

## v0.6.1 - 2026-12-09 - housekeeping, launchers, bug-report tools
- `main` now holds everything (branch merged, work goes straight to `main` from here).
- Saved campaigns now store the next mission by id, so adding or reordering missions never sends a save to the wrong mission. Old saves are converted once. (`tests/campaign.mjs`)
- Bug-report tools: mission id and seed shown by the clock, **F8** copies debug info, `docs/BUGS.md`. Same mission + seed rebuilds the same map and ambush (`tests/repro.mjs`).
- Ambush: the enemy point man spots your line less often (about 3 runs in 10 instead of about 5 in 10).
- `tests/all.mjs` runs every test (`npm test` runs it in quick mode).
- Test: see `docs/PLAYTEST.md` (launching, F8, the ambush).

## v0.6.0 - 2026-12-09 - your own ambush, easier launch
- New mission "Ambush" with a marching enemy column, `On signal` fire discipline, kill-zone marker.
- `npm start`, `npm run ambush`, `index.html?mission=<id>` launchers.
- Test: the ambush (see PLAYTEST.md).
