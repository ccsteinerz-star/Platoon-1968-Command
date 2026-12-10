// The Slice sequence at a new firebase: a mortar attack within about two days of setting up, then night attacks (data: slice.json).
// Everything is resolved from the campaign seed and day; nothing here touches the DOM.
import { makeRng } from '../../core/rng.js';
import { hasFb, defenseOf, progress } from './fbuild.js';
import { returnDays } from './personnel.js';
import { addStress } from './meters.js';
import { addMorale } from '../rear.js';

export const hasSlice = (pack) => !!pack.slice && hasFb(pack);

// called at the end of each firebase day (calendar already moved). Returns note lines.
export function sliceDay(pack, d) {
  const notes = []; if (!hasSlice(pack) || !d.fb || d.loc === 'rear') return notes;
  const S = pack.slice, f = d.fb, sl = (f.slice = f.slice || { mortar: false, nights: 0, last: -99 }), age = d.cal - f.since;
  const rng = makeRng(((d.seed * 73 + d.cal * 29 + (f.since || 0) * 5) >>> 0) || 1);
  if (!sl.mortar) {
    if (age >= S.mortar.day[0] && (age >= S.mortar.day[1] || rng.chance(S.mortar.chance))) { sl.mortar = true; sl.last = d.cal; notes.push(...mortarAttack(pack, d, rng)); }
    return notes;
  }
  if (sl.nights < S.nights.count && d.cal - sl.last >= S.nights.gap[0] && !(d.task && d.task.night) && (d.cal - sl.last >= S.nights.gap[1] || rng.chance(S.nights.chance))) {
    sl.nights++; sl.last = d.cal; nightTask(pack, d); notes.push(`Intelligence: the hill is being watched. Expect the enemy tonight. (night attack ${sl.nights} of ${S.nights.count})`);
  }
  return notes;
}

function nightTask(pack, d) {
  const S = pack.slice.nights, base = pack.company.tasks.find((t) => t.id === S.task) || pack.company.tasks[0], C = pack.company.commander;
  const fill = (t) => t.replace('{callsign}', C.platoonCallsign).replace('{co}', `${C.rank} ${C.name}`);
  d.task = { ...base, quiet: false, night: true, title: S.title, order: fill(S.order), override: { title: S.title, brief: S.brief, goal: S.goal, night: true }, fullPlatoon: true, day: d.day };
  d.pending = true; d.lastTaskCal = d.cal;
}

function mortarAttack(pack, d, rng) {
  const S = pack.slice.mortar, f = d.fb, notes = [], rounds = rng.int(S.rounds[0], S.rounds[1]), def = defenseOf(pack, f);
  const men = Object.entries(d.people).filter(([, p]) => p.status === 'active' && !p.lt);
  const dead = [], hurt = [], cover = 1 - S.cover * def;
  for (const [, p] of men) {
    if (!rng.chance(S.hitPerMan * cover * (rounds / 10))) continue;
    if (rng.chance(S.killShare)) { p.status = 'kia'; p.diedCal = d.cal; p.diedWhere = S.tag; dead.push(p); }
    else { p.status = 'recovering'; p.returnCal = d.cal + returnDays(pack, rng, [{ sev: rng.chance(0.4) ? 'serious' : 'light' }]); hurt.push(p); }
  }
  const nm = (p) => `${p.rank ? p.rank + ' ' : ''}${p.name}`;
  notes.push((dead.length || hurt.length ? S.text : S.quiet).replace('{rounds}', rounds));
  for (const p of dead) notes.push(S.dead.replace('{name}', nm(p)));
  for (const p of hurt) notes.push(S.hurt.replace('{name}', nm(p)));
  // what it did to the hill: a built structure loses part of its progress
  const built = pack.fbuild.structures.filter((s) => progress(pack, f, s.id) > 0);
  if (built.length && rng.chance(0.6)) { const s = rng.pick(built); f.built[s.id] = Math.max(0, (f.built[s.id] || 0) - s.labor * S.structHit * rng.range(0.6, 1.4)); notes.push(S.damage.replace('{struct}', s.name.toLowerCase())); }
  for (const [, p] of men) if (p.status === 'active') { addStress(pack, p, S.stress); addMorale(pack, p, -(dead.length * (pack.rear.morale.killLoss + 2) + hurt.length * 2)); } // the men who saw it lose heart
  notes.push(`[the men's stress +${S.stress}${dead.length ? `; ${dead.length} killed` : ''}${hurt.length ? `; ${hurt.length} hurt` : ''}]`);
  return notes;
}
