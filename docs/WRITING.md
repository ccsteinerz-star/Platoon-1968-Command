# Writing guide for event cards and base text

Short rules so that Dylan, or Claude, can add cards to `data/packs/vietnam-1968/cards.json` and have them sound like the same game.

## Voice
- **Sober and concrete.** Say what is in front of the man: the red dirt, the warm beer, the sandbag. No melodrama, no speeches, no moral at the end.
- **Period voice, lightly.** The period is 1968. Use the words soldiers and the Army used: first sergeant, the wire, the hooch, the rear, in-country, short, FNG only when a man would say it, never as narration. Do not use slang you are not sure of. Do not put modern phrases ("process", "trauma", "closure") in anybody's mouth.
- **Understate.** "He does not look reassured" beats "he is terrified".
- **No heroics and no villains.** Nobody is a cartoon. The first sergeant is neither a monster nor a saint.
- **Respect.** Soldiers on both sides, and civilians, are people. No jokes at the expense of the dead, the wounded, or the Vietnamese.

## Length
- A card's text is **at most 60 words** (the test fails over that). Most are 25 to 45.
- A choice label is a short imperative or a plain statement: "Sit with him a while".
- A choice's result is one or two sentences: what happened, not what the player should feel.

## Structure
- `where`: `rear`, `firebase`, or both.
- `who`: name a man with `{man}` (surname) or `{full}` (rank and surname). A card that names a man MUST have `who`. Options: `any`, `green`, `veteran`, `stressed`, `shorttimer`, `replacement`, `trait:<id>`.
- `when`: conditions (see the `_note` at the top of `cards.json`). Keep them few.
- **Flavor** card: no `choices`, small `effects`. **Decision** card: 2 or 3 `choices`, each with effects, and an `ignore` block and `ignoreText` saying what happens if the player leaves it. Make leaving it a real choice with a cost, not a free skip.
- Effects are small. Trust and standing move 1 to 3 points. Morale moves 1 to 5. Stress 1 to 4. Nothing should win or lose the game by itself.
- A choice should trade one good for another (trust against standing, morale against readiness, now against later). Avoid a "right answer".
- Chains: a choice can set a `flag` for some days; another card can read it with `when.flag`. The test checks that something sets every flag that is read.

## Checking
Run `node tests/cards.mjs`. It checks the schema, the 60-word limit, unknown effect and condition names, names without a `who`, flags nobody sets, and that cards can be drawn, answered and ignored.

## What not to invent
Real units, real named people, real dates of real events, real medals' wording and real regulations' numbers. Where a detail needs a fact (a regulation, a form, a ration), look it up or leave it general, and say in ROADMAP.md that it is unverified.

## Voice lines need variety (Dylan, 2026-12-10)
Any line a man says, shouts or radios (text for now) must have several variations so the same line does not repeat, and it should eventually depend on who is speaking (his personality in `personality.json`, rank and role). When you add a new line, write at least three versions. Existing single-version lines (NCO shouts, "Man down!", radio calls, the squad sergeant warnings) are to be widened during the Alpha text pass.
