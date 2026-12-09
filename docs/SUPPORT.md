# Radio and fire support

Everything here is data plus a handler per kind. Data: `data/packs/<id>/support.json`. Code: `src/sim/support.js`.

## How a call works
`world.support.request(assetId, commandId, point, { confirm })` returns `{ ok, msg, warn }`.
1. Needs the RTO within `net.radioRange` (30 m) of the LT, unless the asset has `needRadio: false`.
2. Each kind's `check` validates (minimum range, ammo, LZ quality, already busy).
3. If friendlies are inside the asset's `dangerClose` radius the call returns `warn: 'danger_close'`; the UI asks, then calls again with `confirm: true`.
4. Availability roll: `available` is the chance the asset is free; otherwise "committed elsewhere" for 30 s.
5. The call and answer appear in the log; the effect starts after `response` seconds.

## Kinds
| kind | assets | notes |
|---|---|---|
| `indirect` | 81mm mortar, 105mm artillery | fire mission HE or smoke, salvo, time of flight, circular error, min range, cease fire |
| `gunship` | Cobra | inbound, orbits on station, rocket and minigun passes on the marked point or nearest contact, shift fire, release |
| `airstrike` | Misty | bombs or napalm on a run line; aborts if friendlies are inside half the danger radius unless danger close was confirmed |
| `medevac` | Dustoff | needs a clearing for the LZ (`lzScore`), waves off a hot LZ and retries, loads casualties within 26 m, they leave the map as `evac` |
| `resupply` | Slick: lands on a clearing like medevac, unloads a pallet (`pallet` in data) to men within `dropRadius`; refills magazines, dressings, water, battery; `lifts` per mission; costs firebase stock |
| `marker` | M79 smoke | thrown by a grenadier in range; smoke blocks sight (`world.smokeAt`) and marks targets and LZs |

## Add or remove an asset
- Remove: delete its id from the mission's `support` list in `missions.json`.
- Add a variant: copy an entry in `support.json` (for example a second gunship with a different callsign) and list it.
- New kind (resupply helicopter, flare ship, FAC): add an entry to `KINDS` in `support.js` with `commands(def)`, `init`, `check`, `start`, `update`, `status`, and optionally `targets` (map markers) and `aircraft` (drawn and heard). The radio panel, map drawing and audio pick it up automatically.

## Hazards the support code creates
`world.smokes`, `world.fires` (napalm burns men inside the radius), `world.craters`, and `world.sound(kind, x, y)` events for audio.
