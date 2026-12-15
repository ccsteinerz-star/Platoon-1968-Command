# CHAT HANDOFF: for a fresh design-partner chat (not a coding session)

**Project in one paragraph.** Platoon Command is a PC web game (browser first, a Windows .exe wrapper much later; not Godot) about being a Lieutenant in Vietnam in 1968 (a fictional company of the 1st Cavalry Division, near Camp Evans, Jan 1968). It started as a real-time tactical platoon sim. Dylan played a Roblox career sim for hours and loved the feel, so the beta is now a **menu-driven career game** (a week loop with three actions, stats, events, a filtered feed, about 52 weeks to DEROS), with the existing tactical combat kept and later wrapped in 15-second simultaneous turn-based rounds (WEGO). Claude Code builds it; Dylan designs and tests. Mechanics only are copied from other games, never names, art or text.

**Dylan's goals and preferences.** Not a programmer: wants plain-English reports, a bit long, with detail. Wants the game to be fun, to feel real, and for the men to matter ("I should feel something when one dies"). Hates pause-and-micromanage. Every button, number and screen must change something he can see. Many variants for every voice line. Ask him before anything that shifts balance a lot. Do not delete things casually. Permadeath, one save slot, saved only on quit. Stand-in graphics are fine.

**Design pillars (CAREER_LAYER_DESIGN.md wins on conflict).** Four filters on every stat, button and screen: it matters, it is thought out, it is clear, it has depth. Feedback, consequence and visible progress on every click. Anti-grind: three actions, small and diminishing gains, decay without upkeep, competing costs, goals that pull apart (promotion, awards, keeping men alive, staying sane). Hints are soft words, never exact odds. Hidden stats are allowed. Stats must really change combat (wired later).

**State of every batch.**
- Batch 1 (fix-first, audit fixes, men with courage and memories, event bus): done on the old branch.
- Batch A (career foundation: week loop, 20 stats in groups A to F, 22 actions, 16 events, feed with severity, money, saves, purpose lint, bots): done. Bots show no strategy maxes every stat.
- Batch B (career hub UI, one-screen creation, seven views, three minigames, requisitions, tour summary, real patrols started from the hub): done. Playable in the browser: New career, then act, end the week, answer events, take a patrol, and reach DEROS.
- C (about 30 events, war timeline, mission delivery, promotion and awards): not started. D (WEGO combat): not started. E (stats change combat): not started. F (balance, 100+ seeds, friend playtest): not started. Alpha (real-time command map, camps, civilians, other roles, second tour, art): deferred.

**Settled.** Officer start; week is the unit; three actions; creation is cosmetic; money is spend, save, invest; combat turn is 15 s with queue order deciding delay; LT only; feed shows only impactful things.

**Still open.** Event picks (Dylan chooses from the proposed list); the order-per-round count and delay curve; whether real-time combat is retired after WEGO playtests; the real numbers behind pay, promotion timing, savings interest and the Tet and Khe Sanh dates (all flagged "verify"); old balance questions (hot-LZ and medevac enemy strength, what "LT downed" means, empty single-mission bunker complex); whether to delete unused data settings.

**Pending questions for Dylan.** (0) Play Batch B: which action would you never click, are the minigames the right three and the right length, does the paper style read well? (1) Is 2 patrol-eating action slots right, or should a patrol take the whole week? (2) How many events per tour feels right (now about 25)? (3) Should rank matter more (a 1LT gets better offers)? (4) Which of the 30 proposed events should be first?

**Next prompt to write.** A prompt for Batch C: author the chosen events (about 30) with several text variants each, a verified war timeline, mission delivery through the company CP and radio, the promotion, award, OER and disciplinary flow, and the first orientation patrol in week 2 to 3; plus a source check on every "verify" number.
