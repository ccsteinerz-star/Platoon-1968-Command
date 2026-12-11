# New-player experience audit (2026-12-11)

Plain English. Written for Dylan.

## What I did, and the limits

I played the game in a real (headless) browser as someone who had read nothing: main menu, make a Lieutenant, arrival at Camp Evans, the rear-base screens, the move to a firebase, the company tasking, the briefing, and then the first fight of a mission. I counted every click, every forced pause, every message and every number that came with no explanation. I took screenshots at each step.

Honest limits:
- I am a script driving the game, not a person. I can count clicks and read the screen, but I cannot judge how it *feels*, how the sound lands, or how long a real person stares at a screen before understanding it. Treat "feel" items as informed guesses.
- Fights run faster in the test browser than a person would watch them, so for the fight itself I stepped the simulation forward and paused at the same moments a player would.
- The campaign is random, so the exact days and names differ from run to run. The patterns below showed up in every run.
- To check whether a player's orders matter, I also ran the first mission (patrol into contact) 12 times with **no orders at all** and 12 times with a scripted sensible set of orders. Numbers are in finding A4.

What a first-time player gets, in order, and how long it took (in clicks):

| Step | Clicks | What happens |
|---|---|---|
| Menu → make the Lieutenant | 8 | Name, town, one of 3, one of 3, two strengths, one flaw (all on one long scrolling page) |
| Arrival at Camp Evans | 8 | 4 little scenes, each with two choices and a skip |
| Rear-base errands | about 9 | Pick a building, pick an errand, press Continue/Back, repeat. Three errands use up the whole first day |
| Days 2 to 6 | 2 per day | "End the day" then "End the day?" confirmation; the company moves forward on its own about day 4; the first tasking arrives on day 6 or 7 |
| Tasking → who goes → briefing → Begin | 4 | |
| **Total before the first shot** | **about 25 clicks and 6 to 7 in-game days** | roughly 4 to 6 real minutes, with no fighting in it |

The first contact comes about 96 seconds of game time after Begin (nothing to do until then except watch the column walk).

---

## Findings, ordered by impact

Each item: what happened, why it hurts, the fix. Tags: **[S]** hours, **[M]** a day or two, **[L]** several days. Items marked **TOP** went to the front of `docs/MASTER_PLAN.md`.

### A. Combat: too much clicking, too little agency

**A1. TOP. Reacting to one contact cost 12 clicks, one pause and three orders, for no better result.**
First contact (T+1:36): I paused (Space), clicked the 2nd Squad card, clicked Assault, clicked the map; clicked the 3rd Squad card, clicked Suppress, clicked the map; clicked the 1st Squad card, clicked Hold, clicked the map. That is 9 clicks for 3 squads, plus pause, plus unpause. And every squad needs its own three clicks. A real fight needs several rounds of this.
Fix: **intent orders at platoon level, one click each.**
- *Fix them*: the squad in contact and the weapons squad suppress the known position, the others hold and face it.
- *Flank*: the nearest uncommitted rifle squad picks the shorter side and goes (the squad leader and platoon sergeant already know how to do this; the player only says "do it").
- *Break contact*: everyone falls back along the way they came, carrying the wounded, to the last safe halt.
- *Hold what you have*: everyone stops, faces the threat, stays low.
Buttons live in the bottom bar when nobody is selected (that bar is empty-looking today). Keys 1 to 4. The platoon sergeant carries them out with normal command delay. [M]

**A2. TOP. Squads cannot be given the same order together.**
No multi-select. "Everyone hold" is five separate selections.
Fix: shift-click and drag-box on squad cards, number keys 1 to 5 to select (1 = 1st Squad ...), "select all rifle squads" on one key. One order then goes to all selected squads. [S to M]

**A3. TOP. The platoon sergeant never speaks up with a plan.**
At contact the log shows men shouting and "(squad leader's initiative)" lines, but nobody tells the *Lieutenant* what the sergeant would do. A new player has no idea what a good response is.
Fix: at first contact in each fight, the platoon sergeant proposes one plan in one line ("Sir, I'd fix them with 1st and Weapons and send 3rd left. Say the word.") with a single **Do it** button (key Enter). Ignoring it is fine. The plan uses the same intent orders as A1. This also teaches the game without a tutorial. [M]

**A4. TOP. In the first fight, orders barely change the outcome, so skill is invisible.**
Same mission, 12 seeds each (the usual patrol into contact):

| | US killed | US down | US wounded | Enemy dead or down |
|---|---|---|---|---|
| No orders at all | 2.9 | 1.9 | 3.0 | 2.8 |
| Scripted orders (hold, suppress, one assault) | 2.8 | 1.1 | 3.3 | 3.8 |

A platoon that is simply left alone does nearly as well. That is good news for micromanagement (the defaults are sound) but bad news for satisfaction: the player never sees that *their* decision mattered. In my single watched run, the orders I gave (assaulting at a spot where **no enemy was visible**) were followed by more men hit, two men "falling back, panicked", and no extra kills.
Fix:
1. Make good orders pay: a squad that suppresses while another flanks onto a *known* position should clearly out-kill and out-save the default; assaulting an *unseen* position should cost something. This is a balance change: **ASK first**.
2. Say what the player's order did. See B3 (the result screen).
3. Block the pointless order: if a squad is told to Assault with no known enemy position, the hint says "No target known. Suppress the area or send the point man first." [S]

**A5. TOP. Pause-to-think is required to get anything done, and unpausing is easy to forget.**
Contact happens in seconds; the game runs at 2× when the briefing is dismissed, so by the time a new player reads the first alert (and the log scrolls) 10 to 20 seconds have passed.
Fix: **auto-pause on the first contact of a mission** (a setting, on by default, with a short "Contact. Paused." banner and the camera snapped to the contact bearing; any key resumes). **Begin should start paused or at 1×**, not 2×. [S]

**A6. Orders needing repeats.**
The platoon sergeant and squad leaders keep shouting "Spread out! Keep your interval!" and "Close it up!" (four times in the first six minutes) because the default formation is "auto" and nothing the player can do stops it. A new player reads that as "I must fix something" and tries formations.
Fix: the shouts should only come when spacing is really wrong *and* the player has not chosen the formation; limit to once per movement leg. A one-line hint the first time: "Auto formation lets the sergeants arrange the men." [S]

**A7. Standing orders exist but are hidden.**
"Leader initiative: on", "Weapons free", "Point man: off", route, pace, formation and technique are 25 always-visible small buttons, whether or not anything is selected. The player cannot tell which are *standing orders* (set once) and which are *commands* (give now).
Fix: split the bar. Left: commands (Move, Hold, Assault ...). Right: one **Standing orders** button that opens a small panel per squad, or for the whole platoon, with plain labels: *When we make contact: return fire and hold / fix and flank / break contact*, *Fire: free / on my signal*, *Spacing*. Show a one-word summary on each squad card ("Hold fire", "Flank on contact"). Hide route, pace, formation, technique under "More". [M]

**A8. Log spam hides what matters.**
In 5 minutes: "1st Squad: Taking fire! Source roughly 0xx°, ..." **19 times** (bearing swinging from 359° to 90°), "contact, halting" five times in the same second for five units, and similar. The one line that matters ("SSG Nolan has died of wounds") sits between them.
Fix: merge repeats into one updating line ("1st Squad under fire from the N to NE, 110 to 240 m, x19"). Casualty lines are always kept, in a different colour, and stay longer. [S]

### B. Consequences the player cannot see

**B1. TOP. Orders give no clear confirmation.**
After I placed Assault the hint line just returned to "2nd Squad selected. Choose an order." The only confirmation was a log line, "Order to 2nd Squad: Assault. (reaches them in ~2s)", which at that moment was drawn **underneath** the pop-up banner "1st Squad: contact, halting." so it was half unreadable. The squad card shows "⋯" while the order is on its way, which a new player will not understand.
Fix: draw the order on the map immediately (an arrow or marker in the squad's colour, dashed until the order arrives and solid after), and a small countdown on the card ("order arriving 2s"). Never draw banners over the log. [S]

**B2. TOP. The enemy stays invisible even after he has hurt us.**
"Source roughly 024°, 119 m" is the only clue. At the pause there were **0 enemies known**. The player is told to attack something nobody can see.
Fix: when a squad takes fire, put a pulsing **"contact" marker** on the map at the estimated spot (a ring whose size shows the uncertainty), and keep it for about 30 seconds. The brief and A1 orders aim at it. Right-click or click the marker = Suppress it. [M]

**B3. TOP. The result screen does not connect decisions to outcomes.**
"Fight won", "Enemy dead or down 4 of 16", **"Enemy slipped away 12"**. The player did not know there were 16 enemies, and "won" next to 12 escaping feels wrong. Nothing says what the player's orders did.
Fix: add "What happened" in four plain lines built from the log: when contact began and which squad took it, what each order you gave did ("2nd Squad assault: reached the treeline at 1:42, 2 men hit on the way"), how long it took the platoon to react, and the one thing that would have saved most men. Say "driven off" instead of "won" when most of the enemy escaped. [M]

**B4. Numbers appear with no meaning.**
Examples, all seen in the first 15 minutes: "[battalion standing +1.5]", "[the men's trust +2]", "[your stress -3]", "Intelligence: a detainee (D, information 3)", "3 of 3 left" and "(1 block)", "Morale steady", map labels "I 1st", "Z HQ", "V 2nd", "DOC", the yellow dashed line on the map, "You: fit".
Fix: a one-time hover/tooltip for each, written in plain words ("Battalion standing: how much battalion trusts you. Higher means better supply and fewer hard tasks."). Replace "blocks" with "periods of the day" (morning, afternoon, evening) everywhere. Spell out the intelligence rating on the tasking ("detainee report, fairly reliable"). Explain the map letters in a legend that can be toggled with a key. [S]

**B5. Death and wounds make little noise.**
SSG Nolan, a squad leader, dies at T+1:38. The log line is yellow; I saw no marker on the map. The squad card changes from "8/8" to "7/8 1↓". Nothing I could see says that a *leader* died and someone else now leads the squad.
Fix: a short sting and a 3-second slow-motion/zoom on the fallen man, a persistent cross on the map where he fell until the body is dealt with, and a log line naming the new leader ("SGT Frost takes the squad"). Keeps the weight Dylan wants without clicking. [M]

**B6. "Nothing to do" moments with no signal.**
The first 90 seconds of the mission: a column walks. No sign of whether the Lieutenant should do something. Same for the "Taking fire" half-minute at the end when the fight is already over.
Fix: a small status line near the clock that says what the platoon is doing and what is needed: "Moving. Nothing needed." / "In contact. Orders needed." / "Quiet. Wounded being treated." [S]

### C. The first ten minutes

**C1. TOP. 25 clicks and a week of idle days before the first shot.**
The arrival has four scenes plus five errands plus days 2 to 6 where nothing can be done except End the day (two clicks each). The first errand day ends before the player can do all three one-block errands. A new player does not yet know whether these choices matter.
Fix:
1. Put the first mission on **day 1 or 2** (a short patrol straight after arrival) so the first ten minutes include a fight.
2. Merge the four arrival scenes into one screen with three choices, keep "Skip the arrival" as the default highlighted button.
3. Cut the end-of-day confirmation when nothing is pending.
4. Auto-skip idle days when the tasking is the only thing left ("Advance to the next tasking"). [M]

**C2. TOP. No guidance at all in the first mission.**
The briefing is ten lines of text (keys M H X A S W C O Q E, formation, delay, radio) shown once, then gone. The bar still says "Select a squad below, then give it an order." while 1st Squad already says "Move" and the platoon is already walking.
Fix: a three-step prompt overlay for the first mission only: 1) "Your platoon is moving on its own. You can pause with Space." 2) at the first contact, the A3 plan from the platoon sergeant, 3) at the end, the B3 summary. All dismissible with a key. Also shorten the briefing to the objective, the one-line threat and a "Controls" button for the rest. [M]

**C3. Creation is one long scroll.**
Every choice, every description and an error list on one page; the "Take command" button is under the fold, and the errors list ("Give the Lieutenant a name ..., Choose exactly 2 strengths") appears only after pressing it.
Fix: disable "Take command" and show what is still missing next to it; add a "Surprise me" button that fills everything. [S]

**C4. The rear-base hub is a wall of 22 buttons.**
Many of them (EM club, PX, Motor pool, Airfield, Hospital, Chaplain, Finance, Officers' club, R&R) are places I had no reason to open in the first days, and nothing on the screen said which ones mattered. "End the day" is at the very bottom of a scrolling box (at 800 px height the box already needs scrolling).
Fix: show only places that have something pending or new, with the rest under "Elsewhere on the base". Pin "End the day" / "Advance" in a fixed footer. [M]

**C5. The game world behind the menus is a stale mission.**
Behind the menus is the map of the demo mission with a clock and "patrol_contact #872979253" in the corner. A player thinks they are already in a mission.
Fix: a plain dark background during menus and the rear base; hide the debug id unless `?dev=1`. [S]

**C6. The map's left edge is black.**
In the first mission a wide black strip sits on the left of the map: it looks like a rendering bug.
Fix: either fill with terrain or show a clear "edge of the area" line. [S]

### D. Small bugs and oddities found on the way (cheap fixes)

- **Two people named Captain Hollis**: the company commander ("assigned to Company, 2nd Platoon ... Captain Hollis") and the S-1 ("Meet Captain Hollis (S-1, battalion personnel officer)"). One name must change. [S]
- The arrival text says "You are assigned to **Company**, 2nd Platoon" with the company letter missing. [S]
- The first mission can already show "**1 killed so far**" before the first patrol (a firebase event killed a man). Fine as a story, but nothing tells the player how. [S]
- The firebase is named "Firebase Ripcord Two" in the hub header while the tour is January 1968; Ripcord was a 1970 firebase. Rename. [S]
- The hub strip mixes "Platoon 32 fit, 4 short" with "2nd Platoon: 32 fit for duty, 4 slots empty" two lines below. [S]
- The first fight's result says "Enemy slipped away 12" while the log says "The ambush is over and the platoon holds the ground". Two different stories. [S]

---

## What is already good (keep it)

- The first fight handles itself. With no input a squad leader takes initiative, the medic and men drag and bandage the wounded, and the platoon holds. That is the right default and it means the player can be given *intent* orders instead of micromanagement.
- "Skip the arrival" exists on every scene.
- The order hint ("tap the map to place it. Shift-tap queues it, Esc cancels") is clear once seen.
- The result screen already lists killed, wounded and kills by name. It needs the "what your orders did" part, not a rebuild.

## What I would do first (also at the front of MASTER_PLAN.md)

1. A5 auto-pause on first contact, Begin starts paused (S)
2. B2 contact marker at the estimated enemy position (M)
3. A1 platoon intent orders: fix them, flank, break contact, hold (M)
4. A2 multi-select squads and number keys (S to M)
5. B1 order markers drawn at once; stop banner and log overlapping (S)
6. A3 the platoon sergeant proposes a plan with a **Do it** button (M)
7. B3 result screen: what your orders did (M)
8. C1 first mission on day 1 or 2; fewer arrival clicks; skip idle days (M)
9. A4 make good orders pay and bad ones cost (ASK Dylan: balance)
10. C2 first-mission guidance overlay and a shorter briefing (M)

Everything above keeps the purpose rule: each item changes something the player can see.
