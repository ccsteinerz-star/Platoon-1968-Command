// Skill checks for the rear (data: checks.json), like a tabletop roll: d20 + skill + situation against a DC.
// The player sees the approach, the skill it uses and the odds before choosing; the roll is deterministic from the campaign seed,
// the day and a counter, so reloading does not reroll. No DOM; no direct calls into other systems.
import { makeRng } from '../../core/rng.js';
import { stressOf } from './meters.js';

export const hasChecks = (pack) => !!(pack.checks && pack.lt);
export const sceneOf = (pack, ch) => (hasChecks(pack) && ch && ch.wait && pack.checks.scenes[ch.wait]) || null;
const find = (list, id) => (list || []).find((x) => x.id === id);

// the Lieutenant's modifier in one skill: what he was made of, a little of his standing and the men's trust, less his stress
export function skillMod(pack, d, skill) {
  const C = pack.checks, L = d.lt; let m = 0;
  if (L) {
    for (const [list, id] of [[pack.lt.commissions, L.commission], [pack.lt.priors, L.prior]]) m += ((find(list, id) || {}).skills || {})[skill] || 0;
    for (const id of L.strengths || []) m += ((find(pack.lt.strengths, id) || {}).skills || {})[skill] || 0;
    for (const id of L.flaws || []) m += ((find(pack.lt.flaws, id) || {}).skills || {})[skill] || 0;
  }
  const me = Object.values(d.people || {}).find((p) => p.lt);
  if (d.meters) { if (skill === 'rank' || skill === 'paper') m += Math.trunc((d.meters.standing - 50) * C.standingPer); if (skill === 'charm') m += Math.trunc((d.meters.trust - 50) * C.trustPer); }
  if (me) m -= Math.trunc(stressOf(pack, me) * C.stressPer);
  return m;
}

// chance (percent) of making the DC; `adv` means roll twice and take the better
export function chanceOf(pack, mod, dc, adv) {
  const n = pack.checks.die, need = dc - mod, p = Math.max(0.05, Math.min(0.95, (n + 1 - need) / n)); // a natural 20 always works, a 1 never
  return Math.round((adv ? 1 - (1 - p) * (1 - p) : p) * 100);
}

export function approachesOf(pack, d, ch) {
  const sc = sceneOf(pack, ch); if (!sc) return [];
  return sc.approaches.map((a) => { const mod = skillMod(pack, d, a.skill); return { id: a.id, label: a.label, text: a.text, skill: a.skill, skillName: pack.checks.skills[a.skill], mod, dc: a.dc, chance: chanceOf(pack, mod, a.dc, false), chanceAdv: chanceOf(pack, mod, a.dc, true) }; });
}

// roll it. Returns { grade, roll, rolls, mod, total, dc, margin, outcome, approach }
export function rollCheck(pack, d, ch, approachId, adv) {
  const sc = sceneOf(pack, ch), a = sc && sc.approaches.find((x) => x.id === approachId); if (!a) return null;
  const C = pack.checks, mod = skillMod(pack, d, a.skill);
  d.rollN = (d.rollN || 0) + 1;
  const r = makeRng(((d.seed * 2654435761 + d.cal * 40503 + d.rollN * 9973) >>> 0) || 1);
  const rolls = [r.int(1, C.die)]; if (adv) rolls.push(r.int(1, C.die));
  const roll = Math.max(...rolls), total = roll + mod, margin = total - a.dc;
  const grade = roll === 1 || margin <= -C.botchMargin ? 'botch' : roll === C.die || margin >= C.critMargin ? 'crit' : margin >= 0 ? 'success' : margin >= -C.partialMargin ? 'partial' : 'fail';
  return { grade, roll, rolls, mod, total, dc: a.dc, margin, skill: a.skill, skillName: C.skills[a.skill], outcome: a.outcomes[grade], approach: a };
}
export const worked = (grade) => grade === 'crit' || grade === 'success' || grade === 'partial'; // the errand is done
