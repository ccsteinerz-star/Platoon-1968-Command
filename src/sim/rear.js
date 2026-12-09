// Rear-area downtime: the stand-down at base camp, day events, leave. No DOM. Seeded from the campaign seed and day.
// Data: rear.json. Morale (0-100) lives on each roster person and becomes nerve in the next mission (see oob.js).
import { makeRng } from '../core/rng.js';
import { hasPersonality, mult, sum } from './personality.js';

export const hasRear = (pack) => !!pack.rear;
export const moraleOf = (pack, p) => (p.morale === undefined ? pack.rear.morale.start : p.morale);
const clamp = (v) => Math.max(0, Math.min(100, v));
export function addMorale(pack, p, delta) { p.morale = clamp(moraleOf(pack, p) + delta); }
const rngFor = (seed, day, salt) => makeRng(((seed * 31 + day * 977 + salt) >>> 0) || 1);
const fill = (t, p) => t.replace(/\{name\}/g, `${p.rank ? p.rank + ' ' : ''}${p.name}`);

// After a field mission: morale moves with what happened.
export function afterMission(pack, people, summary) {
  const M = pack.rear.morale, kia = summary.usKIA || 0;
  for (const m of summary.men) {
    const p = people[m.slot]; if (!p) continue;
    let d = summary.contact ? -M.contactLoss - Math.min(M.killLossMax, kia * M.killLoss) : M.quietGain;
    if (m.status === 'wounded' || m.status === 'down') d -= M.woundedLoss;
    addMorale(pack, p, d);
  }
}

// Is a stand-down due? fieldDays = field missions since the last one.
export function standDownDue(pack, fieldDays, strengthFrac) {
  const R = pack.rear;
  return fieldDays >= R.everyMissions || strengthFrac < R.orWhenStrengthBelow;
}

// Who may be sent on leave: active men, not the Lieutenant.
export function leaveCandidates(people) { return Object.entries(people).filter(([, p]) => p.status === 'active' && !p.lt).map(([slot, p]) => ({ slot, ...p })); }

// Resolve the day. state = { seed, day, people, rear:{ day, of, leave:[slot] } }; choice = id from rear.choices. Mutates people. Returns report lines.
export function restDay(pack, state, choiceId) {
  const R = pack.rear, lines = [], rng = rngFor(state.seed, state.day, 1), people = state.people;
  const choice = R.choices.find((c) => c.id === choiceId) || R.choices[0];
  const away = new Set(state.rear.leave);
  const here = Object.entries(people).filter(([slot, p]) => p.status === 'active' && !away.has(slot));
  lines.push(choice.text);
  for (const [, p] of here) { addMorale(pack, p, choice.morale || 0); if (choice.drill) p.drill = Math.min(R.drill.max, (p.drill || 0) + choice.drill); }
  const ev = R.events[rng.weighted(R.events.map((e) => e.weight))];
  lines.push(ev.text);
  for (const [, p] of here) addMorale(pack, p, ev.morale || 0);
  if (hasPersonality(pack)) { // jokers lift his squad, grumblers drag it down (applied once a day)
    const bySq = {};
    for (const [slot, p] of here) { const d = sum(pack, p.traits, 'squadMorale'); if (d) (bySq[slot.split(':')[0]] = bySq[slot.split(':')[0]] || []).push([slot, d]); }
    for (const [slot, p] of here) for (const [s2, d] of bySq[slot.split(':')[0]] || []) if (s2 !== slot) addMorale(pack, p, d);
  }
  if (ev.casualtyChance && here.length && rng.chance(ev.casualtyChance)) {
    const [, p] = here[rng.int(0, here.length - 1)];
    const dead = rng.chance(ev.killChance);
    p.status = dead ? 'kia' : 'recovering';
    lines.push(fill(dead ? ev.killText : ev.woundText, p));
  }
  state.rear.day++;
  // the last day: the men on leave come back
  if (state.rear.day >= state.rear.of) {
    for (const slot of state.rear.leave) {
      const p = people[slot]; if (!p || p.status !== 'active') continue;
      const m = moraleOf(pack, p);
      const w = R.leave.outcomes.map((o) => o.weight * (o.trouble ? (0.6 + (100 - m) / 100) * (hasPersonality(pack) ? mult(pack, p.traits, 'trouble') : 1) : 1)); // sour men find more trouble
      const o = R.leave.outcomes[rng.weighted(w)];
      addMorale(pack, p, o.morale || 0);
      if (o.missNext) p.status = 'recovering';
      p.leaveTrips = (p.leaveTrips || 0) + 1; if (o.trouble) p.trouble = (p.trouble || 0) + 1;
      lines.push(fill(o.text, p));
    }
    lines.push(`The stand-down at ${R.base.name} is over. The platoon goes back out.`);
  }
  if (choice.standing) state.standing = (state.standing || 0) + choice.standing;
  return lines;
}
