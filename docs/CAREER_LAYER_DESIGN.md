# CAREER LAYER DESIGN (V3 addendum to VISION_V2)

Owner: Dylan. Written with the design assistant, December 2026.
Place at: `docs/CAREER_LAYER_DESIGN.md`. Do not edit `docs/VISION.md` (Dylan owns it).

**Precedence:** where this doc conflicts with `VISION_V2.md`, `BETA_DESIGN.md` or `MASTER_PLAN.md`, this doc wins. Where it is silent, the older docs stand. Status tags used below:

- **DECIDED** = Dylan said so.
- **PROPOSED** = assistant suggestion, build it thin and let Dylan confirm.
- **DEFERRED** = not in beta.

---

## 1. Why this exists

Dylan played a Roblox military career sim (*Time in Grade*) for hours and had a blast. Its base-life layer did what Platoon Command's menus did not: every click gave a result, results were partly random, progress was visible, a week skipped, and events interrupted. His friend's playtest feedback ("complex, no payoff, micromanage and pause, combat is awful, interaction isn't good") points at the same gap.

Rule: copy **mechanics and structure only**. No names, art, text, or UI assets from that game.

Core insight: the fix is not "menus vs no menus". It is **feedback + consequence + visible progression on every click**.

## 2. The game in its new shape (beta)

1. **Career layer (the main game for now):** a menu-driven week loop. No jungle backdrop, no walkable base. Pick up to 3 actions per week, end the week, read a filtered feed, handle events. About 52 weeks to DEROS.
2. **Combat:** the existing sim, wrapped in **simultaneous turn-based (WEGO) rounds of 15 seconds**. Triggered by contact or ambush. The player is the LT only.
3. **Beta ends at the end of the first tour** with a tour summary screen (alive? men? rank? awards? record?). A second tour, re-enlistment and home life are DEFERRED.
4. **Real-time command map** (moving units, civilians, setting up camps, night positions, patrol bases) is DEFERRED to Alpha.

## 3. Decisions from Dylan (DECIDED)

| # | Topic | Decision |
|---|---|---|
| 1 | Start | Start as an officer for now. Later: ROTC/OCS/West Point first, or enlisted to OCS. Starts at the rear base (battalion HQ), assigned to company and platoon. |
| 2 | Time | Week is the unit. About 52-week tour. Beta ends after the tour. Home options after the tour come later. |
| 3 | Actions | About 3 actions per week. Gains must be small or competing, so grinding everything to max is impossible. |
| 4 | Odds | Very partially hinted. |
| 5 | Minigames | Rifle qualification, PT qualification, specific paperwork. Everything else (general paperwork, normal PT, land nav, range work) is a plain button. |
| 6 | Events | Assistant proposes Vietnam-era events; Dylan picks (section 7). |
| 7 | Money | Spend it, save it, or invest it. All three. |
| 8 | Character creation | Cosmetic only for now. No dialogue. One screen. |
| 9 | Stats and combat | Stats must really change combat. 100%. |
| 10 | Combat turn | 15-second rounds with a realistic number of orders. |
| 11 | Order delay | Delay applies, based on the order in which orders were given. The player can reorder the queue before the round runs. |
| 12 | Role | LT only for beta. |
| 13 | Feed | Only impactful things. The old feed was full of filler. |
| 14 | Hidden stats | Yes, some stats are hidden until they matter. |
| 15 | Stats | Keep all of categories A-F (section 5), but each must pass the four filters below. |

**Four filters for every stat, button and screen:**
1. **Matters.** Nothing useless, empty or filler.
2. **Thought out and developed.** Half-built features are cut.
3. **Clear and engaging** for a player.
4. **Has depth.** It interacts with other systems.

Enforced in code: see "purpose lint" in section 11.

## 4. The week loop

**Flow (PROPOSED details):**
1. Week starts. Status strip shows rank, days to DEROS, money, stress state.
2. Pending events appear first and must be handled (they interrupt).
3. Player picks up to **3 actions** from the action list. Each result is random within a range, shown in the feed.
4. Player presses **End Week**. Unspent actions are allowed (rest is an action that is not wasted).
5. The week resolves: decay, pay, mail, war news, mission offers, random events.
6. Deployment weeks use the same loop with deployment-specific actions (e.g., check the perimeter, supervise digging, talk to the men, check weapons, plan patrols, sleep).

**Anti-grind rules (PROPOSED, tune with bots):**
- 3 actions per week.
- Small gains per action, with **diminishing returns** near the top of a stat.
- **Slow decay** without upkeep (fitness, marksmanship, respect).
- **Competing costs:** PT adds fatigue; paperwork builds superior respect but takes time from the men; the club costs money and fitness; rest recovers stress but builds nothing.
- **Goals need different profiles.** Promotion, awards, keeping men alive, and staying sane pull in different directions. A player cannot max them all.
- Actions can fail or backfire. Some results are losses.

**Odds are partly hinted:** action buttons show soft labels (e.g., "likely helps", "uncertain", "risky") and the stat families affected, never exact numbers. Hint quality can improve with experience (PROPOSED).

**Minigames:** rifle qual, PT qual, and one specific paperwork task (PROPOSED: requisition form or leave/award paperwork). Each is short (under about 60 seconds), skill-based, and its result feeds real stats and the service record.

**Action list (PROPOSED starter set, about 14):** PT, rifle range, land nav, study tactics, general paperwork, requisition paperwork (minigame), rifle qual (minigame), PT qual (minigame), talk to NCOs, talk to the men, visit the club (spend, respect), brief the company commander, rest, write a letter home, visit chaplain or medic. Deployment adds its own.

## 5. Stats catalog (all of A-F kept; each needs a real effect)

Format: **stat** - what it changes. Anything with no effect gets cut by the purpose lint.

### A. The LT
1. **Physical fitness** - stamina on patrol, fatigue rate, wound survival and recovery, PT qual result.
2. **Marksmanship** - the LT's own accuracy in a fight, rifle qual result, small respect effect.
3. **Tactics and leadership** - quality and clarity of options in planning, how many orders fit in a round, reduces order friction slightly.
4. **Respect from the men** - morale baseline, whether orders are followed under fire, willingness in a crisis.
5. **Respect from superiors** - quality of assignments, requisition priority, promotion and award odds.
6. **Respect from NCOs** - honesty of their advice, initiative, delay between order and action. Each NCO has his own value; this stat is the summary.
7. **Stress and fatigue** - shown as states (calm, shaken, rattled, panicked, shut down), not numbers. Affects orders per round, hint accuracy, mistakes.
8. **Health, wounds, scars** - wounds persist; scars and limps carry on; "all your extremities" is part of winning.
9. **Money** - pay, savings, spending (section 8).

### B. Service record
10. **Rank and time in grade** - gates promotion. (Verify era timing for 2LT to 1LT.)
11. **Awards and decorations** - Bronze Star, Purple Heart, etc. Affects promotion odds and later options.
12. **Efficiency reports (OER)** - issued periodically, partly hidden until delivered. Drives promotion.
13. **Disciplinary marks** - from incidents; hurt OER and respect.
14. **Schools and courses** - unlock options and boost stats.
15. **Days to DEROS** - the clock.
16. **Career path and promotion odds** - fuzzy until the board.

### C. The platoon
17. **Roster** - each man has traits, background, experience.
18. **Morale** - per man and overall.
19. **Trust in you** - per man; hidden precise value, visible as a word.
20. **Experience** - green to veteran; affects combat and mine awareness.
21. **Wounds, illness, out of action** - includes jungle rot, malaria, immersion foot.
22. **Kills and combat history** - per man.
23. **Replacements and losses** - replacements arrive green and in a trickle, never a full refill.
24. **Disciplinary problems** - per man.

### D. Supplies and base
25. **Ammo, food, water, medical stock** - tied to requisitions; shortages hit combat and morale.
26. **Requisitions with status** - visible tracker (ordered, in transit, delayed, arrived).
27. **Weapons condition** - jams and failures if neglected.
28. **Firebase defenses and construction** - built up from bare ground; affects night attacks.
29. **Mail and rumors** - morale hits and rumor events (true or false).

### E. The war around you
30. **Casualty and kill totals** (platoon, company, battalion).
31. **Enemy activity level** - regional; partly hidden, shown through intel.
32. **Mission history**.
33. **Intel gathered** - changes what the contact markers can tell you.

### F. Presentation
34. **Event feed** (bottom right) - impactful items only. Routine results collapse into a weekly summary line.
35. **After-action summary** per mission.
36. **Letters home and diary** - a filtered log, and part of the tour summary.

### Hidden until they matter (DECIDED: yes)
Exact trust values, men's hidden traits (revealed by experience or crisis), OER content until issued, exact promotion odds, enemy activity beyond what intel shows, exact outcome ranges.

## 6. Feed rules (PROPOSED)

- Severity levels: routine (collapsed into the weekly line), notable, important, critical.
- Always show: stat changes of meaningful size, wounds, deaths, awards, requisition status changes, orders arriving, event outcomes, mission offers.
- Never show: tiny noise, repeated identical lines, engine messages.
- Each line says **what changed and why** in one sentence.

## 7. Events

**PROPOSED, Dylan picks.** Each event offers 2-4 choices with real consequences, and several choices carry hints, not odds. Era anchor: January 1968, 1st Cavalry Division (Airmobile), Operation Jeb Stuart, I Corps. Tet and the Hue and Khe Sanh period fall inside this window; use real dates as pressure beats (verify all dates before use).

**Rear and garrison**
1. IG or command inspection of the platoon area.
2. Supply discrepancy: ammo or equipment count is off. Cover, report, or investigate.
3. Black-market offer from a supply clerk.
4. VIP, press or USO visit; the company wants a good show.
5. Promotion board or award board.
6. A battalion staff officer wants a favor.
7. Mortar or rocket attack on the base (short, bounded fight).
8. Sapper alert on the wire.

**The men**
9. A man gets a Red Cross message (family death or emergency leave).
10. A "Dear John" letter; a man is wrecked.
11. A short-timer gets nervous and careful; wants to skip a patrol.
12. Marijuana found in a hooch (era-appropriate; handle, ignore, or punish).
13. A fight between two men, possibly racial tension (tensions rose after April 1968; verify timing).
14. Drinking problem in a sergeant.
15. A man freezes under fire; what happens afterward.
16. A veteran asks you to nominate him for an award.
17. Green replacement arrives; assign him where.
18. Accidental weapon discharge.
19. A man refuses an order.

**War and moral weight**
20. Body-count pressure from above.
21. A captured prisoner; handling under the rules.
22. A village incident or a civilian casualty.
23. Friendly-fire near miss from artillery or gunships.
24. A downed helicopter or a lost patrol nearby; do you volunteer?
25. A rumor about a major attack (true or false).
26. Orders you disagree with.

**Personal**
27. R&R slot: take it, give it to a man, or save it.
28. Letter from home asking something difficult.
29. Illness: malaria, jungle rot, immersion foot.
30. Chaplain or medic asks you to look at a man's state.

**Late-tour tensions (era-sensitive; "fragging" was more common 1970-71, keep rare or cut for a 1968 setting).**

## 8. Money (DECIDED: spend, save, invest)

- **Income:** officer pay and allowances, plus combat zone benefits (verify specifics).
- **Spend:** PX goods, better non-issue gear, buying rounds at the club (respect), care packages for the men (morale and trust), R&R trips, favors and bribes (risky).
- **Save:** sending money home; a service savings deposit program existed for troops in Vietnam with high interest (verify the 1968 terms before using real numbers).
- **Invest (simple):** one or two safe options at first; each has risk and a return window. Keep it thin; do not build a stock market.
- Money must change something visible (men's morale, your gear, your options) or be cut.

## 9. Character creation (DECIDED)

One screen, no dialogue, no walls of text.

- Fields: name, hometown (US), background, commissioning route (ROTC, OCS, West Point), education, family.
- **Cosmetic only for now**; no stat effects yet.
- Shows the finished character card at the end, then goes to arrival at the rear base.
- DEFERRED: officer vs enlisted start, MOS and jobs (11B, logistics, custodian and similar), schools, SOG selection, pre-tour training as a playable phase.

## 10. Screen layout (PROPOSED)

- Era-stylized paper-and-stamp look (VISION_V2).
- **Left:** your status (rank, days to DEROS, money, stress state, key stats).
- **Center:** the action list, with soft hints, and "actions left this week: 3".
- **Bottom right:** the filtered event feed.
- **Tabs or drawers:** platoon roster, service record, requisitions, war situation, letters and diary.
- No jungle background. No skippable decorative screens.
- Every screen must answer "what changed because of this?" in one glance.

## 11. Combat: simultaneous turn-based (WEGO)

**Goal:** time to think, no pause-and-micromanage hell, and command delay stays real.

**Trigger:** contact or ambush starts a **planning phase** (replaces the old auto-pause). Outside combat there is no turn mode.

**Round structure (PROPOSED):**
1. **Planning phase (no time limit in beta).** Read the situation, give orders, reorder the queue, call support.
2. **Execution phase: 15 seconds of simulated time.** All elements act at once with the existing sim.
3. Back to planning, unless the fight is over.
4. **Interrupt:** a major event (LT wounded, element wiped out, ambush from a new direction) ends the round early and returns to planning.
5. **"Let it ride":** run several rounds with standing orders, auto-stopping on significant change. This removes micromanagement in calm stretches.

**Information during planning (PROPOSED):**
- **Barks** from nearby men, filtered and located by direction and distance ("Contact left!", "Medic!", "Out of ammo!").
- Wounded markers for those you know about.
- Enemy contact markers as **estimates with error**, depending on conditions and intel.
- Only what the LT would plausibly know: fog of war.

**Orders:**
- A **realistic number of orders per round** (starting guess 3-5): limited by attention, stress and fatigue, tactics skill, and communications (RTO alive, radio working, voice range).
- Orders go into a **queue in the order given**. **The player can reorder the queue** before the round runs. Delay grows with position, so priority matters (fall back before air support, not the reverse).
- Delay depends on the recipient (NCO traits, respect), the channel (voice, signal, runner, radio), and the queue position.
- Simple first: one queue. Later option: separate voice and radio queues (DEFERRED).
- Support (artillery, gunships, medevac, airstrike) also takes a queue slot and has its own response time.

**Squad AI stays and improves** (formations, staggered column, wedge, movement techniques per doctrine notes). The WEGO wrapper must not degrade it.

**Stats affect combat (DECIDED):** fitness (stamina, the LT's survival), marksmanship (the LT's accuracy), tactics (orders per round, hint quality), respect (obedience under fire, delay), stress (errors, fewer orders).

**Role:** LT only in beta. Squad leader or rifleman roles DEFERRED.

**Keep the old real-time combat available as an option** until WEGO is validated by playtests. Then decide.

## 12. Missions and world (carried forward from VISION_V2)

- Missions are generated from the war situation and delivered at the company CP or by radio; they do not need the whole platoon.
- A firebase staffed only by your platoon needs a garrison.
- Patrols return through the wire or by helicopter extraction.
- Replacements come in green and in a trickle; the platoon is usually understrength.
- **Mines:** the point man halts and reports "something here"; the player decides; engineers can be requested. Mines should cause roughly a third of casualties overall, mostly wounds.
- Two-tier base: rear base (battalion HQ, S-1, S-4, clubs, PX, chaplain, hospital, airfield, mess) and firebase (tents, company CP, aid post, mortar pit, bunkers, perimeter), built up from bare ground.
- LT casualty tuning: aim for roughly 65% chance of being downed at least once over the tour; tune per-mission rate from mission count.
- Ambush yield: most die, some escape; a perfect setup is 60-80%, a poor one 20-40%.
- One life; saves on quit only.
- Persistent map, villages and camps (night position, patrol base, firebase) are DEFERRED to Alpha.

## 13. Roadmap

Each batch ends in a playable game, a tag, a report in `docs/BATCH_REPORTS.md`, and a short architecture check (what touches what, what got messier). If a batch fails its tests repeatedly, stop and report.

**Batch 1 (in progress):** fix-first items, measurement tools, audit fixes (see MASTER_PLAN.md and NEW_PLAYER_AUDIT.md). Finish this before Batch A.

**Batch A: Foundation (size L)**
- Week loop and time system, 3 actions per week, End Week, decay.
- Stat model (A-F) as data; effects as data.
- Data-driven event engine (JSON event packs, validated).
- Feed with severity and filtering.
- Save format migration; saves still on quit only.
- **Purpose lint:** a test that fails if any stat, action or screen has no effect or reader.
- **Grinder and balanced bots:** play 52 weeks with different strategies; assert no strategy maxes everything.

**Batch B: The career hub (size L)**
- New character creation (one screen, cosmetic).
- Single-screen layout with status, actions, feed; roster, service record, requisitions, war situation, letters.
- Retire the old 22-button hub and dialogue creation.
- Action catalog (about 14) with soft hints.
- Three minigames (rifle qual, PT qual, one paperwork).
- Money: spend, save, simple invest.
- Requisition tracker with visible status.
- Tour end summary.
- Stop here for Dylan's review and a friend playtest.

**Batch C: Events, war timeline, missions (size L)**
- Author the chosen events (about 30).
- War timeline beats as scripted pressure (verify dates).
- Mission delivery through the company CP and radio; deployment weekly options.
- Promotion, awards, OER, disciplinary flow.
- First mission is a short orientation patrol around week 2-3 (decided in audit).

**Batch D: WEGO combat prototype (size L)**
- Round runner over the existing sim (15 s).
- Planning phase UI: barks, wounded, estimate markers, support calls.
- Order queue with drag reorder and delay by position.
- Interrupts and "let it ride".
- Side-by-side playtest against the old real-time mode.

**Batch E: Career-combat wiring (size M)**
- Stats change combat (section 11).
- Combat results feed back into career (wounds, kills, awards, morale, losses, replacements).
- After-action summaries; mines and the point man.

**Batch F: Balance, polish, health (size M)**
- Large-seed combat tests (100+), grinder-bot checks, new-player run, friend playtest, token and architecture audit.
- Slice acceptance check (VISION_V2 "The Slice").

**Alpha (DEFERRED):** real-time command map, camps (night position, patrol base, firebase), persistent map and villages, civilians, playing as squad leader or rifleman, enlisted start (11B and other MOS), second tour, scaling benchmark, pixel art and sprite pipeline, isometric or walkable base.

**Later:** Steam prep (AI disclosure, packaging as an .exe), art pass, audio pass.

## 14. Tests and balance requirements

- Seeded and deterministic week loop.
- Save, load and migration round trip.
- Event JSON validation (every choice has effects; every effect targets a real stat).
- **Purpose lint** (every stat has at least one effect on a decision, combat or outcome).
- **Anti-grind bots** (grinder, balanced, combat-focus, paperwork-focus over 52 weeks, many seeds).
- Combat: 100+ seeds for any balance change; smarter scripted player (suppress and flank onto known positions).
- Fuzz run and full tour run with random inputs must not crash.

## 15. Open items and assumptions

- Start date, tour length and exact calendar anchors need research and verification.
- Event picks are Dylan's call (section 7).
- Hint wording and the minigame designs are PROPOSED.
- Order-per-round count (3-5) and the delay curve need tuning in playtests.
- Whether the old real-time combat is retired depends on WEGO playtests.
- Direct-control-of-yourself combat (as in the reference game) is DEFERRED, since it changes the game's identity; revisit after WEGO.
- All "verify" items need a check against sources before real numbers go in.
