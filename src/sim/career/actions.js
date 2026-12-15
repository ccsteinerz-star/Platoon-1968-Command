// Career actions (data: career_actions.json). Availability, outcome odds shifted by skill and stress, soft hints, and running one.
import { makeRng } from '../../core/rng.js';
import { defs } from './stats.js';
import { applyFx, describe } from './effects.js';

export const GRADES = ['great', 'good', 'poor', 'bad'];
export const actionList = (pack) => pack.career_actions.actions;
export const actionById = (pack, id) => pack.career_actions.actions.find((a) => a.id === id) || null;

// the most an action can cost in money, from its worst outcome
export function price(a) {
  let p = 0;
  for (const g of GRADES) { const m = a.outcomes[g].fx.money; if (m) p = Math.max(p, -(Array.isArray(m) ? m[0] : m)); }
  return Math.round(p);
}

// can the player do it now? Returns { ok, why }
export function availability(pack, d, a) {
  if (d.over) return { ok: false, why: 'The tour is over.' };
  if (d.pending.length) return { ok: false, why: 'Deal with the event first.' };
  if (!a.where.includes('any') && !a.where.includes(d.loc)) return { ok: false, why: a.where.includes('rear') ? 'Only at the rear base.' : 'Only on the firebase.' };
  if (d.actionsLeft < a.cost) return { ok: false, why: a.cost > 1 ? `Needs ${a.cost} actions.` : 'No actions left this week.' };
  if (a.requiresFlag && !d.flags[a.requiresFlag]) return { ok: false, why: 'You do not have the pass for it.' };
  if (a.cooldown && d.last[a.id] !== undefined && d.week - d.last[a.id] < a.cooldown) return { ok: false, why: `Again in ${a.cooldown - (d.week - d.last[a.id])} week${a.cooldown - (d.week - d.last[a.id]) === 1 ? '' : 's'}.` };
  const p = price(a); if (p > d.money) return { ok: false, why: `Costs about $${p}.` };
  for (const g of pack.career_config.gates || []) if (g.actions.includes(a.id) && d.stats[g.stat] < g.min) return { ok: false, why: g.why };
  return { ok: true, why: '' };
}

// the four outcome weights for this action right now: skill lifts the good ends, stress drags them down
export function weightsFor(pack, d, a) {
  const O = pack.career_config.outcomeShift, st = d.stats;
  const skillVals = a.skill.map((id) => (id === 'stress' ? 100 - st.stress : st[id]));
  const avg = skillVals.length ? skillVals.reduce((x, y) => x + y, 0) / skillVals.length : 50;
  const s = ((avg - 50) / 50) * O.skill - (st.stress / 100) * O.stress + (a.cooldown ? 0 : 0);
  const w = { ...a.w };
  w.great += s * 0.5 * O.spread * 2; w.good += s * 0.2; w.poor -= s * 0.35; w.bad -= s * 0.4 * (s > 0 ? 1 : 1.4);
  let tot = 0; for (const g of GRADES) { w[g] = Math.max(0.01, w[g]); tot += w[g]; }
  for (const g of GRADES) w[g] /= tot;
  return w;
}

// a soft label, never numbers. Stress and weak NCO and intel ties blur it (deterministic by week and action).
export function hintFor(pack, d, a) {
  const H = pack.career_config.hint, st = d.stats, w = weightsFor(pack, d, a);
  const acc = Math.max(0.02, 0.2 - 0.0012 * (st.respectNco + st.intel)) * (1 + st.stress / 100);
  const r = makeRng((((d.seed * 31 + d.week * 977 + a.id.length * 131 + a.id.charCodeAt(0)) >>> 0) || 1));
  const good = w.great + w.good + r.gauss() * acc, bad = w.bad + r.gauss() * acc * 0.5;
  const word = bad >= 0.2 ? H.labels.risky : good >= H.likely ? H.labels.likely : good >= H.uncertain ? H.labels.uncertain : good < 0.3 ? H.labels.long : H.labels.risky;
  const fam = []; for (const g of GRADES) for (const k of Object.keys(a.outcomes[g].fx)) { const n = k === 'money' ? 'Money' : (defs(pack)[k] || { name: k }).name; if (!fam.includes(n)) fam.push(n); }
  return { word, affects: fam.slice(0, 4), blurred: st.stress >= H.blurStress };
}

export function pickGrade(pack, d, a, rng, score) {
  if (score !== undefined && a.minigame) { const C = pack.career_config.miniCuts; return score >= C.great ? 'great' : score >= C.good ? 'good' : score >= C.poor ? 'poor' : 'bad'; }
  const w = weightsFor(pack, d, a); let x = rng.next(), g = 'bad';
  for (const k of GRADES) { if (x < w[k]) { g = k; break; } x -= w[k]; }
  return g;
}

// Do it. Returns { grade, text, changes, line } and spends the action(s). The caller handles feed and specials.
export function runAction(pack, d, a, rng, ctx, score) {
  const grade = pickGrade(pack, d, a, rng, score), out = a.outcomes[grade];
  const count = d.weekCount[a.id] || 0, mult = 1 / (1 + pack.career_config.repeatPenalty * count);
  d.actionsLeft -= a.cost; d.weekCount[a.id] = count + 1; d.weekDone[a.id] = 1; d.last[a.id] = d.week;
  const changes = applyFx(pack, d, out.fx, rng, ctx, mult);
  const text = out.text[rng.int(0, out.text.length - 1)];
  return { grade, text, changes, line: describe(pack, changes).join(', '), repeat: count };
}
