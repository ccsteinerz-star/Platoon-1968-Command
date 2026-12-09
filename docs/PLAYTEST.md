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

## Bug reports and campaign (new in v0.6.1)
- Press F8 in a mission: a message says the info was copied; paste it somewhere to check. The mission and seed show next to the clock.
- Campaign: start a New campaign, finish a mission, close the tab, reopen and Continue. You should be on the next mission, not a repeat.
