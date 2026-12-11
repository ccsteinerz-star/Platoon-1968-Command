// The platoon sergeant's advice at first contact (data: doctrine.json `sergeant`). He proposes one plan; the Lieutenant may take it or not.
// His judgment depends on his experience and traits, so sometimes the plan is wrong for the situation. Pure functions; no DOM.
import { intentPlan } from './intent.js';
import { isActive } from './units.js';

// the plan the situation really calls for (what a perfect judge would advise)
export function idealIntent(w) {
  const els = w.elements.filter((e) => e.act), free = els.filter((e) => e.id.startsWith('sq') && w.time - e.contactT >= 20 && e.act >= 3);
  const down = w.usUnits.filter((u) => !u.isLt && !isActive(u) && u.status !== 'gone').length;
  if (down >= 4) return 'break';
  return free.length ? 'flank' : 'fix';
}

export function sergeantOf(w) { return w.usUnits.find((u) => u.role === 'plt_sgt' || u.roleId === 'plt_sgt') || null; }

export function judgment(w, sgt) {
  const S = w.pack.doctrine.sergeant, P = w.pack.personality;
  let j = S.base[sgt.exp] ?? 0.65;
  for (const t of sgt.traits || []) j += S.traitMods[t] || 0;
  return Math.max(0.2, Math.min(0.95, j));
}

// called once per mission, a few seconds after first contact
export function adviseSergeant(w) {
  const S = w.pack.doctrine.sergeant; if (!S) return null;
  const sgt = sergeantOf(w); if (!sgt || !isActive(sgt)) return null;
  const ideal = idealIntent(w), j = judgment(w, sgt), right = w.rng.next() < j;
  let kind = ideal;
  if (!right) {
    const bold = (sgt.traits || []).some((t) => S.bold.includes(t)), careful = (sgt.traits || []).some((t) => S.careful.includes(t));
    const pool = ['fix', 'flank', 'break', 'hold'].filter((k) => k !== ideal);
    const wt = (k) => (bold && (k === 'flank' || k === 'fix') ? 3 : 1) * (careful && (k === 'break' || k === 'hold') ? 3 : 1);
    let r = w.rng.next() * pool.reduce((a, k) => a + wt(k), 0); kind = pool[pool.length - 1];
    for (const k of pool) { r -= wt(k); if (r <= 0) { kind = k; break; } }
  }
  const plan = intentPlan(w, kind), pick = (a) => a[Math.floor(w.rng.next() * a.length)];
  const unsure = j < 0.5, line = pick(unsure ? S.unsure : S.lines[plan.flanker || kind !== 'flank' ? kind : 'fix']).replace('{plan}', plan.text);
  const adv = { kind, ideal, right, t: w.time, ttl: S.ttl, text: line, plan: plan.text, done: false };
  w.sgtAdvice = adv;
  w.say(`${sgt.rank} ${sgt.name}: "${line}"`, 'radio');
  return adv;
}
