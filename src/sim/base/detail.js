// Non-combat details: a tasking that is not a map fight. The player picks the squads, then a decision; the outcome is rolled here.
// Pure functions over the campaign state; no DOM. Data: details.json.
import { makeRng } from '../../core/rng.js';
import { addTrust, addStanding, addStress } from './meters.js';
import { addMorale } from '../rear.js';
import { returnDays } from './personnel.js';
import { fb, queueLabor } from './fbuild.js';

export const hasDetails = (pack) => !!pack.details;
export const isDetail = (task) => !!(task && task.kind === 'detail');
export const detailDef = (pack, id) => pack.details.details[id];

// Resolve one detail. squads: the squads that went (null = all). Returns { text, notes } and changes d.
export function resolveDetail(pack, d, taskId, choiceId, squads) {
  const D = detailDef(pack, taskId), ch = D.choices.find((c) => c.id === choiceId) || D.choices[0], E = ch.effects || {}, notes = [];
  const rng = makeRng(((d.seed * 83 + d.cal * 29 + taskId.length * 7 + (d.done || 0)) >>> 0) || 1);
  const sqOf = (slot) => slot.split(':')[0], going = squads && squads.length ? squads : ['sq1', 'sq2', 'sq3', 'wpn'];
  const men = Object.entries(d.people).filter(([slot, p]) => p.status === 'active' && !p.lt && (sqOf(slot) === 'hq' || going.includes(sqOf(slot))));
  if (E.trust) addTrust(pack, d, E.trust);
  if (E.standing) addStanding(pack, d, E.standing);
  for (const [, p] of men) { if (E.stress) addStress(pack, p, E.stress); if (E.morale) addMorale(pack, p, E.morale); if (E.drill) p.drill = Math.min(pack.rear.drill.max, (p.drill || 0) + E.drill * (p.exp === 'green' || p.replacement ? 1.5 : 0.5)); }
  if (E.labor && fb(pack, d)) { const lab = E.labor * (men.length / 10); notes.push(...queueLabor(pack, d, lab)); }
  const R = ch.risk;
  let incident = '';
  if (R && R.chance > 0 && rng.chance(R.chance) && men.length) {
    incident = R.text;
    for (let k = 0; k < (R.hurt || 0) + (R.kia || 0) && men.length; k++) {
      const [slot, p] = men.splice(rng.int(0, men.length - 1), 1)[0], dead = k >= (R.hurt || 0);
      const who = `${p.rank ? p.rank + ' ' : ''}${p.name}`;
      if (dead) { p.status = 'kia'; p.diedCal = d.cal; p.diedWhere = D.title || taskId; notes.push(pack.details.outcome.dead.replace('{who}', who)); }
      else { p.status = 'recovering'; p.returnCal = d.cal + returnDays(pack, rng, [{ sev: rng.chance(0.3) ? 'serious' : 'light' }]); notes.push(pack.details.outcome.hurt.replace('{who}', who)); }
    }
  }
  return { text: ch.text + (incident ? ' ' + incident : ' ' + pack.details.outcome.quiet), notes, incident: !!incident };
}
