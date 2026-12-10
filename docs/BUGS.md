# Bug reports

How to report a bug (takes a minute):
1. In the game press **F8**. It copies the mission id, seed, time and the last 30 log lines to your clipboard (if the browser blocks the clipboard it prints them in the browser console, F12). The mission and seed also show next to the clock at the top.
2. Paste that into the template below, and fill in the rest in plain words. Send it to Claude.
3. Claude can replay the exact same map and enemy layout from the mission id and seed (`index.html?mission=<id>&seed=<number>` opens it directly).

## Template (copy this)
```
### Short title
What I did:
What I expected:
What happened instead:
Mission and seed: (paste from F8)
How bad: crash / wrong result / looks wrong / small annoyance
Debug info: (paste from F8)
```

## Open bugs
(none reported yet)

## Fixed bugs
Playtest 1 (branch fix-playtest-1):
- **Sound silent in the first missions of a campaign.** Cause: every mission is a new World whose sound events are numbered from 1, but the audio player remembered the highest number from the previous mission and skipped everything below it. Fix: the player resets when the world changes. The Sound button's tooltip and F8 now show the audio state (running, suspended, muted, how many sounds played). Test: `tests/audio.mjs`.
- **Mines almost never hurt men.** Cause: mines were checked every half second against a 0.9 m circle and only for men above a minimum speed, so men crossing at pace stepped over them. Fix: a swept test every tick along the man's path; blasts are graded (light, serious, critical, killed) by distance, from data, and some are lasting (the man is invalided for the tour). Test: `tests/mines.mjs`.
- **Could not get back to the firebase.** I could not reproduce a hard lock in 140 scripted menu steps through a whole 60-day campaign, so the cause is not proven. What can trap a player: a mission that does not end (the 20 minute game-time limit at 1x is a long wait) and no way out. Fix: a "Return to base" button in every campaign mission (breaks off the tasking, costs a little standing). Test: `tests/loop.mjs`. If it happens again press F8 and paste it.
- **Platoon fully remanned after every mission.** Replacements were created at once for every dead man. Now slots stay empty and men arrive over days (see CHANGELOG). Test: `tests/personnel.mjs`.
- **Missions were not random.** Fixed by a generator (`gen.json`, `tests/gen.mjs`).
- **The X on a man's card did not close it.** Cause: the card was redrawn every tenth of a second, so the button was replaced between mouse press and release. Fix: redraw only when the text changes, and close on press. Clicking empty ground now also deselects the squad and closes the card. Browser check: `tests/browser_card.cjs`.
Playtest 1 addendum (same branch):
- **"After creating the Lieutenant the game starts on a firebase."** On this branch it does not: a brand-new campaign opens at the rear base reception (Camp Evans), and a test now checks that (`tests/locations.mjs`, `tests/browser_card_campaign.cjs`). The build on `main` (v1.4.0) still has no rear base and does start on a firebase, so if you were playing `main`, or a campaign saved before this branch, that is what you saw. An old save keeps its old place; start a new campaign. Honest limit: I could not reproduce any other way into the firebase at the start.
- **The X on a man's card closes it only in the first mission.** Root cause: the card was rebuilt every few ticks while the game ran, so the button under the mouse was replaced between press and release and the click was lost. In the first mission the game starts paused, which hid it. The earlier fix (redraw only when the text changes, close on press) is kept; this addendum adds Esc and click-outside, plus a UI test (`tests/browser_card_campaign.cjs`) that opens and closes the card four ways in each of several missions, including a slow click while the game runs at 4x. All pass. I could not find a second cause (overlapping element, stale listener); the test would catch a z-index or overlap fault because Playwright refuses to click a covered button.
## Playtest 2 bug list (Dylan, 2026-12-10). Status: items 1-12 fixed on branch fix-playtest-1 (awaiting his retest), 13 and 14 still open
1. **Squad leaders change the formation on their own** when the platoon was ordered into a column. They should hold the ordered formation and only change it by their own judgement when under fire.
2. **The lead squad arrives and everyone behind stops, bunches up and mills around.** In a platoon formation the followers should keep moving to their own slots behind or beside the leader.
3. **The point man arrives first and the whole squad stops** instead of following him. Squads that are not under fire should stay with the point man and squad leader.
4. **View cones do not always match where the men look.** (Partly fixed: facing no longer flips on tiny shuffles; the sim never had a separate cone. Retest and tell me if it still looks wrong.)
5. **Squads do not follow the leading squad about half the time** (platoon movement overall).
6. **The company debrief says "nothing lost" after a man was killed by a mine.**
7. **A death gave no stress and morale stayed high**, also after the platoon was nearly wiped out (down to 12). Casualties must hit morale and stress whether or not there was a "contact" (mines, booby traps, the night attack).
8. **After-action report forms list things that did not happen** (support used, enemy losses counted, "squads were too bunched up"). Options must be built from what the mission actually did; lies stay as lies.
9. **Work details all take the same time and do not scale with squads.** Three squads on tents showed only "just begun". Durations must vary by job and by squads and men working, show progress, and the first things built should be tents, basic fighting positions and wire. The first tasking should not arrive before the basics have a chance to go up.
10. **Night attack in the open: the platoon sits in a bare clearing with nothing around and is wiped out.** The night attacks must start from the firebase's real positions (built or not), with at least scrape-and-sandbag cover for the first nights.
11. **The Lieutenant cannot see his own wounds** after being hit (Yourself screen shows nothing).
12. **Morale and steadiness stay high after heavy losses.**
13. **(BUILT: `node tools/review.mjs`, first run found that every return-leg mission reported "no contact" after a fight; fixed.)** **Self-play and review tool for Claude** (the game plays itself and I look for boring content, broken rules and wrong text). Build, then use it to find more bugs.
14. **Future, add to the roadmap:** recovering bodies and getting them out by helicopter, with trouble if you leave them.

Playtest 2 (branch fix-playtest-1):
- **Supply room (battalion) at the rear showed nothing useful, and the two arrival errands could not be done.** Cause: the place is marked `special: supply`, and the place screen jumped straight to the stock screen for any such place, so its errands ("Draw a cot, net and a place in the officers' tent", "Sign for your weapon, web gear and a map case") and the supply sergeant's conversation were never shown. The errands then went overdue and cost stress and standing. Fix: a supply place with errands or people now opens the normal place screen with an extra button "Stock, loadout and requisitions"; the stock screen names the right location. Test: `tests/browser_rear.cjs` (needs Playwright).


Found by the review tool (open): the night attack kills about 6 of 34 for a passive bot (heavy, tune after Dylan's retest); "slept on the floor of the orderly room again" and the unsigned-gear lines repeat daily until the errands are done (by design, but add variants); perimeter attacks can come on consecutive days.
