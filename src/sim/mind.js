// How a man is holding up under fire, as a state you can see: calm, shaken, rattled, panicked, shut down.
// Derived from what the sim already tracks (suppression against his nerve, a recent casualty beside him, a panic run,
// a freeze). The numbers live in doctrine.json `mind`; they are assumptions, see ROADMAP.
import { isActive } from './units.js';

export function mindOf(w, u) {
  const M = w.pack.doctrine.mind;
  if (!isActive(u)) return null;
  if (u.freezeT > 0) return 'shutdown';
  if (u.brokenT > 0) return 'panicked';
  const r = u.supp / (w.pack.doctrine.suppression.panicBase * u.nerve);
  if (r >= M.rattled) return 'rattled';
  if (r >= M.shaken || w.time < (u.shakenUntil || 0)) return 'shaken';
  return 'calm';
}

export const mindLabel = (w, id) => (id && w.pack.doctrine.mind.states[id]) || null;

// A man goes down or is killed: the nearest friend shouts, the men around him are shaken, and a green or jumpy one may freeze.
export function manDown(w, u) {
  if (u.side !== 'us') return;
  const M = w.pack.doctrine.mind;
  let near = null, nd = 1e9;
  for (const v of w.units) {
    if (v === u || v.side !== 'us' || !isActive(v)) continue;
    const d = Math.hypot(v.x - u.x, v.y - u.y);
    if (d < M.radius) {
      v.shakenUntil = w.time + M.shakenSeconds;
      const green = v.exp === 'green' ? M.greenFreeze : 0;
      if (d < M.freezeRadius && !v.medic && !v.isLt && v.supp > M.freezeSupp && v.nerve < M.freezeNerve && w.rng.chance(M.freezeChance + green)) {
        v.freezeT = w.rng.range(M.freezeTime[0], M.freezeTime[1]);
        w.say(`${w.label(v)} has locked up and is staring at ${w.label(u)}.`, 'info');
      }
    }
    if (d < nd && d < M.shoutRange) { nd = d; near = v; }
  }
  if (near) w.say(`${w.label(near)}: "${M.shout.replace('{who}', w.label(u))}"`, 'shout');
}
