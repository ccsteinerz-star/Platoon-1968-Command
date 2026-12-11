---
name: stage-report
description: Write the short plain-English report Dylan wants after each phase or batch.
---
# Stage report
Dylan is not a programmer. No code, no file paths unless he needs to open one. Plain English, a bit long, with detail.
Use exactly these headings:
1. **What changed**: bullets, each one a thing the player would notice. Give before and after numbers when balance moved.
2. **What to test first**: three to six concrete things to do in the game, with the mission name and what to look for.
3. **Needs your decision**: only real choices, each with my recommendation. Say "nothing" if none.
4. **Not done / uncertain**: anything skipped, failing, or assumed. Never hide a failure.
Also: test result (suite and fuzz passed or not), the commit hash, and the branch (`fix-playtest-1`).
Update `docs/MASTER_PLAN.md` ticks for what finished. Stop after the phase named in the brief and wait.
