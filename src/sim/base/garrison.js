// The firebase while patrols are out: the men left on the perimeter can be probed or attacked, resolved off screen. No DOM.
// Data: base.json `garrison`, locations.json `firebase.garrison`. The Lieutenant is not there (he is on the patrol or away), so the NCOs fight it.
import { makeRng } from '../../core/rng.js';
import { returnDays } from './personnel.js';
import { hasFb, defenseMult } from './fbuild.js';

export const hasGarrison = (pack) => !!(pack.base && pack.base.garrison && pack.locations);
const sqOf = (slot) => slot.split(':')[0];

// squads: ids that are out on the patrol. Returns { stay: [slots], minMen, ok } for the garrison rule.
export function garrisonRule(pack, people, out) {
  const stay = Object.entries(people).filter(([slot, p]) => p.status === 'active' && !p.lt && sqOf(slot) !== 'hq' && !out.includes(sqOf(slot))).map(([slot]) => slot);
  const min = pack.locations.firebase.garrison.minMen;
  return { stay, minMen: min, ok: stay.length >= min };
}

// Resolve `days` of the garrison being alone. Mutates people (casualties); returns report lines.
export function garrisonCheck(pack, d, men, days, tight) {
  const G = pack.base.garrison, rng = makeRng(((d.seed * 97 + d.cal * 1013 + d.done * 7) >>> 0) || 1), notes = [], heat = d.intensity ?? 0.4;
  if (!men.length) return notes;
  for (let k = 0; k < Math.max(1, Math.round(days)); k++) {
    const sqs = [...new Set(men.map(sqOf))], fm = (kind) => (hasFb(pack) ? defenseMult(pack, d, kind, sqs) : 1);
    const pa = Math.min(0.95, (G.attack + G.attackHeat * heat) * (fm('attack') > 1 ? 1 + (fm('attack') - 1) * 0.5 : fm('attack'))), pp = Math.min(0.95, (G.probe + G.probeHeat * heat) * fm('probe'));
    if (rng.chance(pa)) {
      // size of the attack against the size of the garrison: a thin garrison takes more
      const force = rng.range(G.attackForce[0], G.attackForce[1]), ratio = force / Math.max(1, men.length / G.menPerUnit);
      let hits = Math.round(Math.max(0, rng.gauss() * 0.6 + G.attackHits * Math.min(2.5, ratio)) * (tight ? G.tightFactor : 1) * (hasFb(pack) ? defenseMult(pack, d, 'attack', sqs) : 1));
      const dead = [], hurt = [];
      for (let i = 0; i < hits && men.length; i++) {
        const slot = men.splice(rng.int(0, men.length - 1), 1)[0], p = d.people[slot];
        if (rng.chance(G.killShare)) { p.status = 'kia'; p.diedCal = d.cal; p.diedWhere = 'the firebase perimeter'; dead.push(p); }
        else { p.status = 'recovering'; p.returnCal = d.cal + returnDays(pack, rng, [{ sev: rng.chance(0.4) ? 'serious' : 'light' }]); hurt.push(p); }
      }
      notes.push(G.attackText.replace('{dead}', dead.length).replace('{hurt}', hurt.length));
      for (const p of dead) notes.push(`${p.rank ? p.rank + ' ' : ''}${p.name} was killed on the perimeter.`);
      for (const p of hurt) notes.push(`${p.rank ? p.rank + ' ' : ''}${p.name} was wounded on the perimeter and is in the aid station.`);
    } else if (rng.chance(pp)) {
      notes.push(G.probeText);
      if (rng.chance(G.probeHurt) && men.length) { const slot = men.splice(rng.int(0, men.length - 1), 1)[0], p = d.people[slot]; p.status = 'recovering'; p.returnCal = d.cal + returnDays(pack, rng, [{ sev: 'light' }]); notes.push(`${p.rank ? p.rank + ' ' : ''}${p.name} caught a fragment from a grenade and is in the aid station.`); }
    }
  }
  return notes;
}
