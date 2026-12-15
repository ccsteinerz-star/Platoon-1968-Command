// The career stat model (data: career_stats.json). Pure functions over a plain object of stat values; no DOM.
// Gains pass through diminishing returns; losses do not. Stats decay toward a base each week unless an upkeep action was done.
const cache = new WeakMap();
export function defs(pack) {
  let m = cache.get(pack);
  if (!m) { m = {}; for (const s of pack.career_stats.stats) m[s.id] = s; cache.set(pack, m); }
  return m;
}
export const hasStat = (pack, id) => !!defs(pack)[id];
export const clampStat = (s, v) => Math.max(s.min, Math.min(s.max, v));

export function newStats(pack) {
  const o = {};
  for (const s of pack.career_stats.stats) o[s.id] = s.start;
  return o;
}

// add `delta` to a stat. A gain is reduced near the top: gain * (1 - x^k), x = how far up the range the stat is. Returns the actual change.
export function addStat(pack, st, id, delta, mult = 1) {
  const s = defs(pack)[id]; if (!s) return 0;
  let dl = delta * mult;
  if (dl > 0 && !s.nodim) { const x = Math.max(0, (st[id] - s.min) / (s.max - s.min)); dl *= 1 - Math.pow(x, pack.career_config.diminishK); }
  const before = st[id], after = clampStat(s, before + dl);
  st[id] = s.integer ? Math.round(after) : after;
  return st[id] - before;
}

// the word for a stat (hidden stats and states only show as words)
export function wordOf(pack, st, id) {
  const s = defs(pack)[id], v = st[id];
  const bands = id === 'stress' ? pack.career_config.stressBands : s && s.words;
  if (!bands) return String(Math.round(v));
  let w = bands[0][1]; for (const [min, word] of bands) if (v >= min) w = word;
  return w;
}
export const stressWord = (pack, st) => wordOf(pack, st, 'stress');

// weekly decay: toward base, unless an upkeep action was done this week. `where` is the current location.
export function decayWeek(pack, st, done, where) {
  for (const s of pack.career_stats.stats) {
    if (!s.decay) continue;
    if (s.decayWhere && s.decayWhere !== where) continue;
    if (s.upkeep && s.upkeep.length && s.upkeep.some((a) => done[a])) continue;
    const v = st[s.id];
    if (v > s.base) st[s.id] = Math.max(s.base, v - s.decay - (s.decayPct || 0) * (v - s.base));
    else if (v < s.base && s.heals) st[s.id] = Math.min(s.base, v + s.decay);
  }
}

// a value built from data terms: base + sum(per * (stat - center)), clamped (used by the combat modifiers, mission quality and morale)
export function formula(spec, st) {
  let v = spec.base || 0;
  for (const t of spec.terms) v += t.per * ((st[t.stat] ?? 0) - t.center);
  if (spec.min !== undefined) v = Math.max(spec.min, v);
  if (spec.max !== undefined) v = Math.min(spec.max, v);
  return v;
}
