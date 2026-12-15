---
name: run-tests
description: Run the Platoon Command test suite the right way (quick, per-feature, or full with fuzz) and read the result.
---
# Run tests
1. Rebuild first: `node tools/build.mjs` (prints "built dist/game.js").
2. Quick check while working: `node tests/smoke.mjs`, then the one test for the feature, for example `node tests/ambush.mjs 8 good`.
3. Before any commit: the full suite, which includes `node tests/fuzz.mjs 40`. It takes 10+ minutes, so run it in the background:
   `rm -f /tmp/all.log; node tests/all.mjs > /tmp/all.log 2>&1 &`
   then wait for `pgrep -f "tests/all.mjs|tests/fuzz.mjs"` to come back empty and read the tail of the log.
4. A failure: run that single file alone, read the message, fix the cause. Never loosen a test just to get green. If a threshold must change, say why in the test and in the report.
5. Career: `node tests/career.mjs`, `node tests/career_lint.mjs`, `node tests/career_bots.mjs 40` (grinder, balanced and focus bots over 52 weeks; no strategy may max every stat).
6. Balance runs: `node tests/batch.mjs 12 assault [mission]`. Content review: `node tools/review.mjs 2 40`.
6. Report any failure plainly, with the file name and the first error line.
