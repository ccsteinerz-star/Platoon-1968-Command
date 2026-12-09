// Mission generator: turns a task template (company.json) into one concrete mission for today, from the area's
// intensity, the campaign seed and day, and recent events. Deterministic. No DOM. Data: gen.json.
import { makeRng } from '../../core/rng.js';

export const hasGen = (pack) => !!pack.gen;
const lerp = (a, b, t) => a + (b - a) * t;
const rollRange = (rng, [a, b]) => rng.range(a, b);

// task: what pickTask returned. state: { seed, day, cal, intensity, lastContact }. Returns the task with a varied override and an intel line.
export function generate(pack, state, task) {
  const G = pack.gen; if (!G || !G.vary[task.id] || task.kind === 'detail') return task; // details have no enemy and no intelligence line
  const rng = makeRng(((state.seed * 2654435761 + state.day * 40503 + 17) >>> 0) || 1), base = pack.missions[task.mission], V = G.vary[task.id];
  const heat = 1 + (state.intensity - G.scale.pivot) * G.scale.perHeat, jit = rollRange(rng, G.scale.jitter);
  const ov = { ...task.override };
  const roll = (k) => (V[k] ? rollRange(rng, V[k]) : null);
  if (V.strength) { const s = roll('strength'); ov.enemy = { ...base.enemy, strength: +(base.enemy.strength * heat * jit * (s / ((V.strength[0] + V.strength[1]) / 2))).toFixed(2) }; }
  if (V.distToKillZone) ov.start = { ...base.start, distToKillZone: Math.round(roll('distToKillZone')) };
  if (V.wobble) ov.trail = { ...base.trail, wobble: Math.round(roll('wobble')) };
  if (V.mines && base.hazards) ov.hazards = { ...base.hazards, mines: Math.round(roll('mines')) };
  ov.friendly = { ...base.friendly, fill: G.fieldFill };
  // the words: direction, source, grid
  const dir = rng.pick(G.dirs), time = rng.pick(G.times);
  const srcs = G.sources.filter((s) => s.tasks.includes('*') || s.tasks.includes(task.id)), src = rng.pick(srcs);
  const rel = rng.pick(src.rel), info = rng.int(2, 4);
  const grid = `${String(rng.int(1000, 9999))} ${String(rng.int(1000, 9999))}`;
  const intel = G.intelLine.replace('{source}', src.text).replace('{rel}', rel).replace('{info}', info).replace('{grid}', grid).replace('{time}', time);
  const sub = (t) => t.replace(/\{dir\}/g, dir);
  const follow = state.lastContact && state.cal - state.lastContact.cal <= 3 && ['patrol', 'sniper', 'bunkers', 'cache'].includes(task.id) ? ' ' + G.followUp : '';
  ov.brief = sub(ov.brief) + follow + ' ' + intel;
  return { ...task, order: sub(task.order) + follow, override: ov, intel: { source: src.text, rel, info, grid, time, dir }, generated: true };
}
