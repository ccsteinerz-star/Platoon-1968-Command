// Who reads each stat. The purpose lint asks every reader kind whether it really uses a given stat, so a stat cannot claim to matter and not.
// Each kind is implemented elsewhere in the career code; here we only answer "does it read this stat?" from the same data the code reads.
import { formula } from './stats.js';

const termStats = (spec) => (spec ? spec.terms.map((t) => t.stat) : []);
export const READERS = {
  odds: (pack, id) => pack.career_actions.actions.some((a) => a.skill.includes(id)),
  oer: (pack, id) => !!pack.career_config.oer.weights[id] || id === 'discipline' || id === 'awards',
  promotion: (pack, id) => ({ oer: 'perOer', respectSup: 'perRespectSup', awards: 'perAward', discipline: 'perMark' }[id] !== undefined),
  event: (pack, id) => pack.career_events.events.some((e) => (e.when || []).some((c) => c.stat === id) || e.choices.some((c) => c.wStat && c.wStat.stat === id)),
  offer: (pack, id) => termStats(pack.career_config.mission.quality).includes(id) || termStats(pack.career_config.mission.danger).includes(id),
  hint: (pack, id) => pack.career_config.hintStats.includes(id),
  morale: (pack, id) => termStats(pack.career_config.morale).includes(id) || id === 'stress',
  gate: (pack, id) => (pack.career_config.gates || []).some((g) => g.stat === id),
  combat: (pack, id, r) => !!(r && pack.career_config.combat[r.key] && termStats(pack.career_config.combat[r.key]).includes(id)),
};
export const readerKinds = Object.keys(READERS);

// everything that CHANGES a stat: some action or event outcome writes it, or the weekly engine does
const ENGINE_WRITES = new Set(['morale', 'enemy', 'oer', 'stress', 'supplies', 'awards', 'experience', 'intel', 'discipline', 'health']);
export function writers(pack, id) {
  const w = [];
  for (const a of pack.career_actions.actions) for (const g of Object.keys(a.outcomes)) if (id in a.outcomes[g].fx) { w.push('action:' + a.id); break; }
  for (const e of pack.career_events.events) for (const c of e.choices) if (c.outcomes.some((o) => id in (o.fx || {}))) { w.push('event:' + e.id); break; }
  if (ENGINE_WRITES.has(id)) w.push('engine');
  return w;
}

// what the stats do in a fight (wired into the sim in Batch E)
export function combatMods(pack, st) {
  const out = {};
  for (const [k, spec] of Object.entries(pack.career_config.combat)) if (k !== '_note') out[k] = formula(spec, st);
  out.orders = Math.round(out.orders);
  return out;
}
