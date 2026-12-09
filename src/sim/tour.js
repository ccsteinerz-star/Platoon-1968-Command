// The tour clock: calendar days, each man's DEROS (rotation date), short-timers, holdovers. No DOM.
// Data: tour.json. Calendar time (`cal`, days since the start) runs faster than campaign steps.
import { makeRng } from '../core/rng.js';

export const hasTour = (pack) => !!pack.tour;
const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

// Give a new roster entry its DEROS. kind: 'initial' (already part way through), 'arrival' (just in country), 'lt' (the player).
export function assignDeros(pack, seed, slot, person, cal, kind) {
  const T = pack.tour;
  if (kind === 'lt') person.dep = T.tourDays;
  else if (kind === 'arrival') person.dep = cal + (T.arrivalDays ?? T.tourDays);
  else { const r = makeRng(((seed * 13 + hash(slot)) >>> 0) || 1); person.dep = cal + r.int(T.initialRemaining[0], T.initialRemaining[1]); }
}
export const daysLeft = (person, cal) => (person.dep === undefined ? null : person.dep - cal);

// Move the calendar on by `days`. state = { seed, cal, people, intensity, lastHold }. Mutates people; returns { notes, state changes }.
export function advance(pack, state, days) {
  const T = pack.tour, notes = [];
  state.cal += days;
  for (const p of Object.values(state.people)) {
    if (p.dep === undefined || p.lt || p.status === 'kia' || p.status === 'rotated' || p.status === 'invalided') continue;
    const left = p.dep - state.cal, who = `${p.rank ? p.rank + ' ' : ''}${p.name}`;
    if (left <= 0) { p.status = 'rotated'; notes.push(`${who}'s tour is up. He flies home.`); }
    else if (left <= T.outprocessDays && p.status === 'active') { p.status = 'outprocessing'; notes.push(`${who} is out-processing: ${left} days to DEROS, he is off the line.`); }
  }
  // holdover: battalion keeps short-timers longer than promised (more likely when the area is hot)
  const H = T.hold, rng = makeRng(((state.seed * 17 + Math.floor(state.cal) * 7919) >>> 0) || 1);
  if ((state.intensity ?? 0) >= H.minIntensity && state.cal - (state.lastHold ?? -999) >= H.cooldown && rng.chance(H.chance)) {
    let n = 0;
    for (const p of Object.values(state.people)) if (p.dep !== undefined && p.status !== 'kia' && p.status !== 'rotated' && p.dep - state.cal <= H.window) { p.dep += H.extra; p.held = (p.held || 0) + 1; p.morale = Math.max(0, (p.morale ?? pack.rear?.morale.start ?? 70) + H.morale); if (p.status === 'outprocessing') p.status = 'active'; n++; }
    state.lastHold = state.cal;
    notes.push(H.text.replace('{window}', H.window).replace('{extra}', H.extra) + ` (${n} men held.)`);
  }
  return notes;
}
