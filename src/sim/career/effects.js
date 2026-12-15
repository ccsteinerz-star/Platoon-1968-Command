// Applying an effect map: { statId: delta | [lo, hi], money, flag, man }. Every change is reported so the feed can say what changed.
import { addStat, defs } from './stats.js';

const roll = (rng, v) => (Array.isArray(v) ? rng.range(v[0], v[1]) : v);
const BAD_WHEN_UP = (pack, id) => { const s = defs(pack)[id]; return !!(s && s.nodim); };

// ctx: { money(delta), flag(map), man(spec) }. mult scales gains only (repeats of one action in a week are weaker).
export function applyFx(pack, d, fx, rng, ctx, mult = 1) {
  const changes = [];
  for (const [k, raw] of Object.entries(fx || {})) {
    if (k === 'money') { const v = roll(rng, raw); d.money = Math.round(d.money + v); changes.push({ id: 'money', delta: v }); continue; }
    if (k === 'flag') continue;
    if (k === 'man') { const r = ctx && ctx.man ? ctx.man(raw) : null; if (r) changes.push({ id: 'man', delta: 0, note: r }); continue; }
    const v = roll(rng, raw), m = v > 0 && !BAD_WHEN_UP(pack, k) ? mult : 1;
    const got = addStat(pack, d.stats, k, v, m);
    changes.push({ id: k, delta: got });
  }
  return changes;
}

// the feed-worthy part of a change list, in words: "fitness +2, stress +3"
export function describe(pack, changes, threshold) {
  const T = threshold || pack.career_config.feedThreshold, out = [];
  for (const c of changes) {
    if (c.id === 'man') { out.push(c.note); continue; }
    const lim = c.id === 'stress' ? T.stress : c.id === 'money' ? T.money : T.stat;
    if (Math.abs(c.delta) < lim * 0.4) continue;
    const name = c.id === 'money' ? 'money' : (defs(pack)[c.id] || { name: c.id }).name.toLowerCase();
    const n = Math.round(c.delta * 10) / 10;
    out.push(c.id === 'money' ? `${n > 0 ? '+' : '-'}$${Math.abs(Math.round(n))}` : `${name} ${n > 0 ? '+' : ''}${n}`);
  }
  return out;
}
