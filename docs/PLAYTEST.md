# Play-test checklist

Open the game: `npm start` (or `npm run ambush`), or open `index.html` in a browser. Jump to any mission with `index.html?mission=<id>` (ids: patrol_contact, sniper_patrol, ambush_set, mine_trail, bunker_complex, hot_lz). Press **F8** any time to copy debug info for a bug report (see `docs/BUGS.md`).

Headless browser screenshot checks are listed per feature below. Anything marked "not screenshot-checked" has only been tested by the headless simulation, so look at it first.

## Basics (every mission)
- Click a squad, pick an order (Move, Hold, Assault...), click the map. Watch the order arrive after a delay.
- Press Space to pause; give orders while paused.
- Open the radio (R) and call a mortar on a spot, then smoke.
- Click a wounded man to inspect him.

## Patrol into contact
- Walk the column along the trail. When contact comes, hold the lead squad, send the weapons squad to suppress, flank with another squad.

## Sniper, mined trail, bunker complex, hot LZ
- Sniper: find where the shots come from; try Overwatch plus a flank.
- Mined trail: turn on Point man for the lead squad; see if he spots mines.
- Bunker complex: call mortars or the gunship on it before assaulting.
- Hot LZ: get men off the open ground, then call the medevac.

## Ambush (new in v0.6)
- Select each squad and Move it to the side of the orange KILL ZONE, about 10 m off the trail. Keep the Lieutenant and radio operator behind the line.
- Set the machine gun squad (weapons) to "Hold fire" and the rifle squads to "On signal".
- Wait. About 3 to 4 minutes in a radio message gives the column's bearing.
- When the main body is in the zone, set the weapons squad to "Weapons free". The others should join in at once.
- Also try: standing on the trail (should get spotted), moving far away (the column should walk past: "Column slipped past").

## Firebase and tasking (new in v0.7)
- Menu > New campaign. You should see the firebase screen: date, platoon state, the Captain's radio order and a tasking title. Press "Accept the tasking".
- Play or quickly finish the mission, then "Back to the firebase". The next day should show a debrief line, a new date and (usually) a different task. Casualties should show as men in the aid station or replacements.
- Try several days: you should see the cache check (checkpoint says CACHE), ambush, sniper, bunker, LZ and "Firebase under attack" tasks come up, and quieter days after quiet missions.
- Firebase under attack: a small enemy force advances on your bunched men from all sides. Get men to cover and call mortars. Its balance is untested by hand (hard in simulation: about 8 KIA with a passive bot).
- Screenshot-checked: the firebase screen and the briefing after it. Not screenshot-checked: the later days.

## Stand-down and leave (new in v0.8)
- Play (or skip through) four campaign days. After the fourth mission a message says the platoon is pulled back to Camp Evans. The firebase screen is replaced by the stand-down screen.
- Day 1: tick up to three men for leave (the checkboxes lock once three are ticked). The Lieutenant is not in the list. Press "Send them on leave".
- Pick Rest, Drill or the detail each day. Read the event line (mail, a hot meal, an inspection, a false alarm, or a shelling that may wound someone). On day 3 the men on leave come back: look for the Saigon results (some are trouble, some miss the next mission).
- After the stand-down the firebase tasking returns. In the next mission, men with high morale should hold better under fire than a sour platoon. Hard to feel by eye; see the roster ("≡") for morale if you want it shown (not yet displayed there).
- Screenshot-checked: leave pick list, day screen, day report. Not screenshot-checked: leaving the stand-down back to the firebase.

## Tour clock (new in v0.9)
- On the firebase screen the date jumps about 5 days per mission, and the header shows days left to your DEROS. Short-timers (30 days or less) are listed.
- Over a long campaign: men go home when their tour is up and green replacements arrive; a man in his last week sits out missions. Sometimes battalion holds short-timers 30 days longer (their morale drops).
- About six months in (day 180) you are offered a staff job: take it (campaign ends) or stay. At day 365 your own tour ends with a summary screen.
- To see it quickly without playing 60 missions: ask Claude for a save near the end of a tour (a debug save generator is in `tests/tour.mjs`).
- Screenshot-checked: the firebase header and short-timer line. Not screenshot-checked: staff offer and tour-end screens loaded by hand (they render without errors).

## Supply and requisition (new in v1.0)
- Campaign firebase screen: press "Supply and loadout". See stock, what the platoon needs for one mission, and +/- buttons to requisition more. Try Heavy ammunition (more magazines, slower men) and 2 quarts of water (a little slower, less nerve).
- Send a requisition. Two days later (a few missions) a message in the debrief says what arrived, often a little short, sometimes late or lost on the road.
- Drain the stock (do not requisition and fight a lot) and look at the briefing: it lists shortages. With no battery the radio is dead: R then any call fails with "The radio is dead".
- In a fight, a medic with no dressings improvises with a torn shirt and the bleeding may not stop.
- Screenshot-checked: the supply screen and the briefing after it.

## Your Lieutenant (new in v1.3.0)
- Menu > New campaign: the creation screen. Try leaving it empty (it should say what is missing), then fill it in. The firebase screen then shows two sentences about trust and standing.
- Pick Enlisted first plus a trait like Listens to his NCOs, and a West Point Ambitious one in another campaign. Compare the two sentences.
- Fight a few missions. Losing men should cost trust; clean results and quiet days raise it a little. Click a man after a bad fight: a symptom line ("His hands shake...") can appear. A stand-down day lowers stress.
- Get the Lieutenant killed (stand him in the open): the campaign ends with the "Killed in action" screen listing the men you led. If he is only down, the debrief says you were evacuated but came back, or the campaign ends. Not screenshot-checked: the symptom line on a man's card.

## Playtest-1 fixes and the base restructure (new in v1.5, branch fix-playtest-1)
Test in this order. Build with `node tools/build.mjs`, open `index.html`.
1. **New campaign start:** you should arrive at the rear base. The arrival scenes are skippable. After assignment you wait at the rear until the company moves forward; then you are at the firebase.
2. **Squad picker:** when you go out you choose squads. Try sending only one; the rest hold the wire. Try sending too many (the platoon must keep a minimum garrison).
3. **Sound:** the first mission should have sound from the first shot. Hover the Sound button for the counters.
4. **Mines:** walk the mined trail mission. A man should stop and say "Something here" and the game should pause with four choices. Choose each once. Walk the trail with the "go" option and see if the blast wounds or kills (graded). A man with a permanent injury leaves the platoon.
5. **Return leg:** when you reach the objective the message changes to "Mission done. Head back". Walk back to the wire; the end only comes when most of the platoon is back. On air-assault missions a helicopter lifts you out after a wait. Sometimes there is an ambush on the way home.
6. **Return to base button:** press it at any time; it asks first.
7. **Manpower:** after a costly mission check that the platoon is short, and that replacements arrive a few at a time over several days, green. Wounded come back only after their recovery days.
8. **Generated missions:** two campaigns should not get the same sequence of taskings. Tasking text should change if the CO is forward or hearing from battalion.
9. **R&R and radio tasking:** the CP offers R&R; while forward a radio tasking can come in after a mission.
10. **Soldier card:** click a man, the X closes it; click empty ground to deselect.
**Addendum tests (v1.5.0)**
11. **Strip and screens:** every base screen has a strip at the top. Open "The platoon (roster)", "Yourself", "Requisitions", "In-tray". Put in a requisition at the supply point, end a day, and watch its status change in the tracker.
12. **Firebase building:** after the company moves forward open "Work details and building". Everything starts bare. Give squads work party and end days; watch the bars fill. Leave one squad on "Nothing assigned" for three days and see the first sergeant's note and the standing cost.
13. **The rear:** during the days at the rear open "Squad details" and try club, sports, inspection. A club night sometimes ends in a fight.
14. **New taskings:** play several days; you should see road security, bridge security, escort, cordon and search, and non-combat details (resupply run, train the new men, finish the wire, medical civic action) as well as the old ones.
15. **Event cards:** end days and watch for "Decisions waiting" on the hub. Answer some, leave one until the deadline and read what it costs.
- Not checked by eye: the squad-details screen at the rear and the cards were only screenshot-checked in part; the road, bridge, escort and cordon maps reuse existing maps and have not been played by hand; the balance of the new details is a guess.
- Not checked by eye (earlier): the arrival scenes beyond the first, the garrison probe text, the return ambush look and sound, the extraction lift, the engineer arrival. Tests cover the logic only. The firebase attack and hot LZ balance are unverified by hand. Return-leg chances (18 percent and 12 percent) and the extraction wait (2 to 3 minutes) are my guesses, not researched.

## The base day (new in v1.4)
Start a campaign and you land in a menu of places instead of the old single screen.
- **Blocks:** Morning, Afternoon, Evening are shown at the top; used ones are struck out. A mission takes two blocks. Try going out in the morning and then using the evening at the EM club.
- **Free vs paid:** reading the tasking at the TOC, asking the medic and the casualty board cost nothing. Most other things cost one block, and the button says so.
- **No tasking some days:** try ending the day with no tasking: the calendar moves one day. Try ending the day with a tasking open: you should be asked, and standing drops.
- **Places to try:** EM club (sit with a squad, it asks which), aid station (the medic's worry list; keep the worst-off man in), hooch (sleep or write home, this helps the Lieutenant's own stress), perimeter (walk the wire).
- Not checked: the hub was screenshot-checked with a brand-new campaign only; the squad picker, the medic's list and the casualty board with a played roster were checked by test but not by eye. Whether three blocks feels right, and whether the effects are big enough to be worth a block, is for you to judge.

## Stage 0 clean-up (new in v1.2.1)
- Hot LZ (`?mission=hot_lz`): within seconds the treeline fires. Get squads off the open ground and call the medevac. It is hard; tell me if it is unfair.
- Cache check: campaign tasking "Check the air-recon cache". The map shows only a circle labelled "CACHE (search area)". Walk in, spread out; when a man is close the cache is marked and you walk to it. Mines on the trail, a small guard.
- Quiet days: play a campaign for 15 or more days; many patrols, caches, ambush sites and bunkers should come up empty ("Nothing came down the trail", "The bunkers are empty"). Tell me if it feels too empty or too busy.
- Tour is 60 days in the beta; the firebase header says "day N of 60". Staff offer on day 40.
- Screenshot-checked this version: firebase screen (day 7), stand-down leave list (scrolls, buttons visible), staff offer, tour-end, radio net with the resupply ship. Not screenshot-checked: the cache search circle on the map.

## Helicopter resupply (new in v1.2)
- Open the radio (R), choose Resupply ship "Slick", pick a clearing (green marker). It takes a minute or two to arrive. Pop smoke if you like.
- When it lands, the men within 40 m are topped up (the log says how many magazines and dressings). Two loads per mission, then "No more loads today".
- Try it with a dead radio (campaign with no spare battery: the pallet brings one, but you need the radio to call it, so plan ahead).
- A hot LZ makes it wave off and try again; it can abort. Each lift uses firebase stock; check the debrief and Supply screen afterwards.

## Personalities (new in v1.1)
- Campaign only. Click any of your men: the card shows nickname, age, hometown, and his traits with a one-line description. Short-timers (under 30 days left) are marked.
- Leave screen: each man's traits and hometown are listed. Send a Drinker or Hothead and a Straight arrow and compare how often they come back in trouble over a few stand-downs.
- A Trigger-happy man should open fire under Hold fire when an enemy is close (50 m), even though the rest hold. Watch for it in an ambush.
- A Natural leader (his squad slightly steadier), a Joker or Grumbler (squad morale drifts up or down during a stand-down), a Scrounger (stock creeps up faster).
- Single missions have no personalities; they play exactly as before.

## Bug reports and campaign (new in v0.6.1)
- Press F8 in a mission: a message says the info was copied; paste it somewhere to check. The mission and seed show next to the clock.
- Campaign: start a New campaign, finish a mission, close the tab, reopen and Continue. You should be on the next mission, not a repeat.


## Rear base, paperwork and the stand-down (new, branch fix-playtest-1)
- A new campaign starts at the rear base (Camp Evans). Visit the places; the personnel office, hospital, supply and the first sergeant have named people you can talk to (the People button lists them).
- "Still to sort out" on the hub: quarters, bunks, gear, records, mess. Leave them and you pay for it after a few days.
- Paperwork: the orderly room offers a morning report and, after a patrol, an after-action report, a casualty report and an award recommendation. Fill in each line truthfully or pad it. Padded lines can be caught a few days later.
- After four patrols (or when the platoon is badly hurt) the company pulls you back to the rear for three days. Hand out passes at the personnel office, use the club and the details, then the platoon is lifted back to the firebase. Men on leave come back with a result (some in trouble).
- Walk the wire at the firebase's bunkers: the log tells you how complete the perimeter is and how ready the squads are. Mail at the orderly room names men from your platoon.
- Not checked by eye: the passes screen with a full roster, the arrival effect lines.

## Formations, tactics, stress and fog (new)
- Squads move in staggered column on trails; open the card of a man to see his formation. The buttons set formation, technique and platoon moves. Squad leaders act on their own after contact (suppress, flank, assault, break contact); the "Leader initiative" button turns it off.
- Click a man: "Nerve: ... now Calm / Shaken / Rattled / Panicked / Shut down". Panicked and shut-down men get a coloured ring. When a man goes down, the nearest man shouts "Man down!" in yellow; a green or jumpy man beside it may lock up for a few seconds.
- Fog of war (G): the dim ground now follows what your men really see. Clearings are clear, thick jungle is dim, trunks block a line. Enemies are still only known from reports.
- Sectors: each man watches a sector (drawn as faint wedges at high zoom); he notices enemies there a little farther off than enemies behind him.
- The NCO "close it up" shouts are now rare (about 6 in 10 minutes instead of 58).
