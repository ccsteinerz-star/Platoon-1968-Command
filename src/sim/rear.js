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
  const M = pack.rear.morale, kia = summary.usKIA || 0, down = summary.usDown || 0, engaged = !!summary.contact || kia > 0 || down > 0; // a mine or a booby trap is not "contact" but it still costs the men
  const total = Math.max(1, summary.men.length), lost = (kia + down) / total, bySquad = {};
  for (const m of summary.men) if (m.status === 'dead') { const sq = String(m.slot).split(':')[0]; bySquad[sq] = (bySquad[sq] || 0) + 1; }
  for (const m of summary.men) {
    const p = people[m.slot]; if (!p) continue;
    let d = engaged ? (summary.contact ? -M.contactLoss : 0) - Math.min(M.killLossMax, kia * M.killLoss) - lost * (M.lossFrac || 0) - (bySquad[String(m.slot).split(':')[0]] || 0) * (M.squadKill || 0) : M.quietGain; // losses hit everyone, the dead man's own squad hardest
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

// Once a day at the rear: jokers lift their squad, grumblers drag it down (personality traits, `squadMorale`).
export function squadMoraleDay(pack, people) {
  if (!hasPersonality(pack)) return;
  const here = Object.entries(people).filter(([, p]) => p.status === 'active'), bySq = {};
  for (const [slot, p] of here) { const d = sum(pack, p.traits, 'squadMorale'); if (d) (bySq[slot.split(':')[0]] = bySq[slot.split(':')[0]] || []).push([slot, d]); }
  for (const [slot, p] of here) for (const [s2, d] of bySq[slot.split(':')[0]] || []) if (s2 !== slot) addMorale(pack, p, d);
}

// The men on leave come back from Saigon: some are fine, some are in trouble (sour men find more). Returns report lines.
export function leaveReturn(pack, d) {
  const R = pack.rear, lines = [], L = d.leave; if (!L || !L.slots.length) return lines;
  const rng = rngFor(d.seed, d.cal, 1), people = d.people;
  for (const slot of L.slots) {
    const p = people[slot]; if (!p || p.status !== 'active') continue;
    const m = moraleOf(pack, p);
    const w = R.leave.outcomes.map((o) => o.weight * (o.trouble ? (0.6 + (100 - m) / 100) * (1 + 0.25 * (p.trouble || 0)) * (hasPersonality(pack) ? mult(pack, p.traits, 'trouble') : 1) : 1)); // sour men find more trouble
    const o = R.leave.outcomes[rng.weighted(w)];
    addMorale(pack, p, o.morale || 0);
    if (o.missNext) p.status = 'recovering';
    p.leaveTrips = (p.leaveTrips || 0) + 1; if (o.trouble) { p.trouble = (p.trouble || 0) + 1; if (o.missNext || o.trouble) p.a15 = true; }
    lines.push(fill(o.text, p));
  }
  return lines;
}
