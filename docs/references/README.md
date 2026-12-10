# Reference manuals

Source documents Dylan supplied. The sim's tactics are drawn from these. The numbers in `doctrine.json` (`formations`, `tactics`) are tuned for the game and are NOT quoted from the manuals; see the ROADMAP list of unverified items.

| File | What it is | Used for |
|---|---|---|
| `us_army_vietnam_rifle_squad_fire_tactics_1963.pdf` | FM 23-12, Technique of Fire of the Rifle Squad (1963, change 1965) | Squad fire control: team leaders, automatic riflemen, grenadiers, distribution of fire, base of fire |
| `marine_manual_1240_blackvault.pdf` | FMFRP 12-40, Professional Knowledge Gained from Operational Experience in Vietnam 1965-66 | VC tactics ("four quicks and one slow", L-shaped ambush, snipers, baiting, withdrawal), immediate action, re-ambush 200 m on, stand-to, ambush size 5 to 8 men |
| `fmfrp_12-43_mines_and_booby_traps.pdf` | FMFRP 12-43, Mines and Booby Traps | Where traps go (bends, low spots), spacing and dispersion against them |
| `vc_tactics_khanh_hoa.pdf` | NIC report 088/68, "New VC Tactics in Khanh Hoa Province" (scan) | "Sticking to the target": VC platoons fight inside villages to deter air and artillery; leave when support is called |
| `cia_rdp79b01737a000200060034.pdf` | DIA report on a captured VC activity plan, Jan 1968 (scan) | Tet-period VC aims: besiege posts, seize hamlets, arm the people; background for later missions |
| `fm_21-50.pdf` | FM 21-50, Ranger Training and Ranger Operations (1962, scan) | Ranger training and operations: antiguerrilla chapter (encirclement, counter-pursuit ambush diagrams), extended-patrol logistics. No ambush or roadblock layouts as I first thought |

## What is in the game from them
- **US squad leaders act on their own** after contact (`src/sim/tactics.js`): hit a near ambush hard, fire and maneuver against a far one (base of fire plus a flank), break contact by bounds when hurt, answer unseen fire with volume of fire. They shout it in the radio log. The player can switch this off per squad or just give an order.
- **VC**: a rear guard holds while the rest withdraw, artillery or air makes them break off, some men work round to a flank (the stem of the L), snipers shoot and move.
- **Mines** go on trail bends.
- **Not done yet**: baiting (two VC show themselves to draw a patrol in), VC platoons fighting from a village among civilians, mines laid in front of ambush positions, re-ambush after we spring one, stand-to at dusk and dawn, FM 21-50 ambush and roadblock layouts.
