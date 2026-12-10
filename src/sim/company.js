// The company commander: hands the platoon a task each campaign day. No DOM. Uses its own seeded rng (campaign seed + day),
// so a saved campaign always shows the same task for the same day. Tasks are data in company.json; a task is a mission id
// plus the words around it. Area intensity (0 quiet .. 1 hot) drifts with what happens and steers which tasks come up.
import { makeRng } from '../core/rng.js';

export const hasCompany = (pack) => !!(pack.company && pack.company.tasks && pack.company.tasks.length);

export function fill(text, pack) {
  const c = pack.company.commander;
  return text.replace(/\{callsign\}/g, c.platoonCallsign).replace(/\{co\}/g, c.callsign);
}

// fraction of the roster that can go out tomorrow (active, not recovering or killed)
export function strengthFrac(people) {
  const all = Object.values(people);
  if (!all.length) return 1;
  return all.filter((p) => p.status === 'active').length / all.length;
}

export function pickTask(pack, state) {
  const C = pack.company, rng = makeRng((state.seed * 7919 + state.day * 104729) >>> 0);
  const weak = strengthFrac(state.people) < C.understrengthBelow;
  let pool = C.tasks.filter((t) => (!weak || t.light) && (!t.when || ((t.when.minGreen === undefined || (state.greens || 0) >= t.when.minGreen) && (t.when.maxDefense === undefined || (state.defense ?? 0) <= t.when.maxDefense))));
  if (!pool.length) pool = C.tasks.filter((t) => !t.when);
  if (!pool.length) pool = C.tasks;
  if (pool.length > 1) pool = pool.filter((t) => t.id !== state.lastTask); // not the same job twice running
  const w = pool.map((t) => t.weight * Math.exp(-Math.pow(state.intensity - t.pref, 2) / 0.07));
  const t = pool[rng.weighted(w)];
  // a quiet day: the enemy simply is not there (only for tasks that end at a checkpoint). Hot areas have fewer of them.
  const Q = C.quiet, qc = t.quiet && Q ? Math.max(0, Math.min(0.95, t.quiet - (state.intensity - Q.pivot) * Q.slope)) : 0, quiet = qc > 0 && rng.chance(qc);
  return { quiet, kind: t.kind || 'mission', id: t.id, mission: t.mission, title: t.title, order: fill(t.order, pack), override: { title: t.title, brief: fill(t.brief, pack), goal: t.goal, ...(t.checkpointLabel ? { checkpointLabel: t.checkpointLabel } : {}), ...(t.arriveText ? { arriveText: t.arriveText } : {}) }, weak };
}

export function nextIntensity(pack, intensity, summary) {
  const I = pack.company.intensity;
  let d = I.quiet;
  if (summary.contact) d = I.contact + (summary.usKIA + summary.usDown >= 5 ? I.heavy : 0);
  const pull = (I.revert || 0) * (I.start - intensity); // the area settles back toward its usual level
  return Math.max(I.min, Math.min(I.max, intensity + d + pull));
}

export function debrief(pack, summary) {
  const D = pack.company.debrief, lost = (summary.usKIA || 0) + (summary.usDown || 0);
  const pick = (v) => (Array.isArray(v) ? v[Math.abs(Math.round((summary.time || 0) * 7) + (summary.usKIA || 0) * 13) % v.length] : v); // a few ways to say it, steady for one mission
  if (summary.usKIA > 0 && !summary.contact) return fill(pick(D.lossQuiet), pack);
  if (!summary.contact && !lost) return fill(pick(D.none), pack);
  return fill(pick(lost >= 5 ? D.bad : D.good), pack);
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function dateOf(pack, day) {
  const d = new Date(Date.parse(pack.meta.setting.startDate + 'T00:00:00Z') + day * 86400000);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
export function areaMood(intensity) { return intensity < 0.25 ? 'quiet' : intensity < 0.5 ? 'uneasy' : intensity < 0.75 ? 'active' : 'hot'; }
