// The meters: the men's trust in the Lieutenant, battalion's standing for him (both 0-100, kept apart on purpose),
// and each man's hidden combat stress. No DOM. Data: base.json (words, ranges) and lt.json (what the Lieutenant's traits do).
import { mul, ltTraits } from './lt.js';

export const hasBase = (pack) => !!pack.base;
const clamp = (x) => Math.max(0, Math.min(100, x));
export const wordFor = (table, v) => (table.find(([max]) => v < max) || table[table.length - 1])[1];

// meters live on campaign.d.meters = { trust, standing }; d.lt holds the creation choices
export function addTrust(pack, d, delta) { const g = delta > 0 && d.lt ? mul(pack, d.lt, 'trustGain') : 1; d.meters.trust = clamp(d.meters.trust + delta * g); return d.meters.trust; }
export function addStanding(pack, d, delta) { const g = delta > 0 && d.lt ? mul(pack, d.lt, 'standingGain') : 1; d.meters.standing = clamp(d.meters.standing + delta * g); return d.meters.standing; }

// How one man sees the Lieutenant: the platoon's trust, plus a nudge when the Lieutenant's traits suit or annoy his kind.
export function trustOf(pack, d, person) {
  if (!d.meters) return 50;
  let t = d.meters.trust;
  if (d.lt && person) {
    const tags = [...(person.traits || []), person.exp === 'veteran' ? 'veteran' : person.exp === 'green' ? 'green' : ''];
    const prior = pack.lt && pack.lt.priors.find((x) => x.id === d.lt.prior);
    for (const tr of [...ltTraits(pack, d.lt), ...(prior ? [prior] : [])]) {
      for (const k of tr.likes || []) if (tags.includes(k)) t += 4;
      for (const k of tr.dislikes || []) if (tags.includes(k)) t -= 4;
    }
  }
  return clamp(t);
}
export const trustNerve = (pack, trust) => { const [a, b] = pack.base.meters.trustNerve; return a + (b - a) * trust / 100; };
export const ltNerve = (pack, lt) => (lt ? mul(pack, lt, 'nerve') : 1);

// ---- stress
export const stressOf = (pack, p) => (p.stress === undefined ? pack.base.stress.start : p.stress);
export function addStress(pack, p, delta) { p.stress = clamp(stressOf(pack, p) + delta); }
export function symptomOf(pack, p) { const s = stressOf(pack, p); let best = null; for (const x of pack.base.stress.symptoms) if (s >= x.min) best = x; return best; }
// after a mission: who was where, and what it cost
export function stressAfterMission(pack, people, summary) {
  const S = pack.base.stress.mission, gone = summary.usKIA || 0, down = summary.usDown || 0;
  const add = summary.contact || gone > 0 || down > 0 ? (summary.contact ? S.contact : 0) + gone * S.perKIA + down * S.perDown : S.quiet;
  for (const m of summary.men || []) { const p = people[m.slot]; if (!p || p.status === 'kia') continue; addStress(pack, p, add + (m.wounds ? m.wounds.length * S.perWound : 0)); }
}
// a day without fighting: everyone recovers a little (more on a rest day)
export function stressRecover(pack, people, days, rest) {
  const S = pack.base.stress, r = (S.dayRecover + (rest ? S.restBonus : 0)) * days;
  for (const p of Object.values(people)) if (p.status === 'active' || p.status === 'recovering') addStress(pack, p, -r);
}
