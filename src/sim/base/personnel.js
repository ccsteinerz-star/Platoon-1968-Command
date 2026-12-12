// Who is in the platoon: vacancies, replacements trickling in, wounded men returning after weeks. No DOM. Data: base.json `personnel`.
// Without `personnel` in the pack the old rules apply (a man who sat one mission out is back; the dead are replaced at the next mission).
import { recoverBonus } from './fbuild.js';
import { makeRng } from '../../core/rng.js';
import { assignDeros, hasTour } from '../tour.js';

export const hasPersonnel = (pack) => !!(pack.base && pack.base.personnel);
const GONE = ['kia', 'rotated', 'invalided'];
// roles the sim can leave empty (the same list oob.js uses); everyone else is filled in the field by whoever steps up
export const ABSENTABLE = ['rifleman', 'grenadier', 'mg_bearer', 'mg_asst'];
export const roleOf = (slot) => slot.split(':')[1];
// empty slots: the dead, the rotated and the invalided, plus slots that never had a man (d.vacant, set after the first mission)
export const vacancies = (people, vacant = {}) => [
  ...Object.entries(people).filter(([slot, p]) => GONE.includes(p.status) && ABSENTABLE.includes(roleOf(slot))).map(([slot, p]) => [slot, p, p.diedCal ?? p.dep ?? 0]),
  ...Object.entries(vacant).filter(([slot]) => !people[slot]).map(([slot, v]) => [slot, null, v.since]),
].sort((a, b) => a[2] - b[2]);
// every slot the platoon has, in the order oob.js hands them out (element id : role id : nth of that role in the element)
export function allSlots(pack) {
  const out = [];
  for (const ed of pack.oob.platoon.elements) {
    const nth = {}, add = (r) => out.push(`${ed.id}:${r}:${(nth[r] = (nth[r] || 0) + 1)}`);
    if (ed.kind === 'hq' || ed.kind === 'squad') add(ed.leader);
    for (const td of ed.teams) for (const r of td.members) add(r);
  }
  return out;
}
// after the first mission: slots nobody filled stay empty until a replacement reports in
export function initVacancies(pack, d) {
  if (d.vacant) return; d.vacant = {};
  for (const slot of allSlots(pack)) if (!d.people[slot] && ABSENTABLE.includes(roleOf(slot))) d.vacant[slot] = { since: -5 };
}

// A man is evacuated: how long until he is back (by his worst wound).
export function returnDays(pack, rng, wounds) {
  const R = pack.base.personnel.recoveryDays, rank = { light: 0, serious: 1, critical: 2 };
  let worst = 'light'; for (const w of wounds || []) if ((rank[w.sev] ?? 0) > rank[worst]) worst = w.sev;
  const [a, b] = R[worst]; return rng.int(a, b);
}

// Called each time the calendar has moved. Returns note lines.
export function dayStep(pack, d) {
  const P = pack.base.personnel, notes = [];
  for (const p of Object.values(d.people)) if (p.status === 'recovering' && p.returnCal !== undefined && d.cal >= p.returnCal - recoverBonus(pack, d)) { p.status = 'active'; delete p.returnCal; notes.push(P.backNote.replace('{who}', `${p.rank ? p.rank + ' ' : ''}${p.name}`)); }
  const rng = makeRng(((d.seed * 53 + d.cal * 1009) >>> 0) || 1);
  let n = (d.replPush !== undefined && d.cal <= d.replPush && vacancies(d.people, d.vacant).length) || rng.chance(P.arrivalChance) ? 1 : 0; if (n && rng.chance(P.batchChance)) n += rng.int(P.batchExtra[0], P.batchExtra[1]);
  const used = new Set(Object.values(d.people).filter((p) => !GONE.includes(p.status)).map((p) => p.name));
  for (let k = 0; k < n; k++) {
    const v = vacancies(d.people, d.vacant).find((x) => d.cal - x[2] >= (P.minWait || 0)); if (!v) break;
    const [slot] = v; if (d.vacant) delete d.vacant[slot];
    const r = pack.oob.roles[roleOf(slot)], names = pack.names.last; let name = rng.pick(names);
    for (let t = 0; t < 40 && used.has(name); t++) name = rng.pick(names); used.add(name);
    const lucky = rng.chance(P.luckyChance), p = { name, rank: r.rank, role: r.name, exp: lucky ? 'seasoned' : 'green', kills: 0, contact: 0, wounds: 0, missions: 0, status: 'active', replacement: true, arrivedCal: d.cal };
    d.people[slot] = p; if (hasTour(pack)) assignDeros(pack, d.seed, slot, p, d.cal, 'arrival');
    notes.push((lucky ? P.luckyNote : P.arrivalNote).replace('{who}', `${r.rank} ${name}`));
  }
  return notes;
}
