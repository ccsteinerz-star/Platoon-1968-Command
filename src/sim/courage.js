// What a man does when it gets bad, beyond what his orders say (doctrine.json `courage`). Pure functions over the world; no DOM.
// courage 0..1 comes from his nerve (experience, trust, stress, traits) plus what is happening to him right now.
// A man is bold, steady, wary or scared; wary and scared men hang back when told to advance under fire, bold men go first,
// and a squad or team leader steadies the men around him. Behaviours announce themselves on the bus ('behavior') so the
// words live in systems.js and the numbers live in data.
import { isActive } from './units.js';
import { sum } from './personality.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const LEADER_ROLES = ['sqd_ldr', 'team_ldr'];

export function courageOf(w, u) {
  const C = w.pack.doctrine.courage; if (!C) return 0.5;
  let c = (u.nerve - C.floor) / C.span;
  if (u.traits && w.pack.personality) c += sum(w.pack, u.traits, 'courage');
  if (LEADER_ROLES.includes(u.role)) c += C.ncoBonus || 0; // sergeants and team leaders were picked for it
  const L = C.live, pin = w.pinOf(u);
  c -= L.supp * clamp(u.supp / pin, 0, 1.5);
  if (w.time < (u.shakenUntil || 0)) c -= L.shaken;
  if (u.status === 'wounded') c -= L.wounded;
  if (!LEADER_ROLES.includes(u.role)) { // his leader close by steadies him; so do his mates
    let mates = 0;
    for (const v of w.usUnits) {
      if (v === u || !isActive(v) || v.elId !== u.elId) continue;
      const d = Math.hypot(v.x - u.x, v.y - u.y);
      if (LEADER_ROLES.includes(v.role) && d < L.leaderRange) c += L.leader;
      else if (d < L.matesRange) mates++;
    }
    if (mates >= L.matesMin) c += L.mates;
  }
  return clamp(c);
}

export function stanceOf(w, u) {
  const S = w.pack.doctrine.courage.stance, c = u.courageNow ?? courageOf(w, u);
  return c >= S.bold ? 'bold' : c <= S.scared ? 'scared' : c <= S.wary ? 'wary' : 'steady';
}

// Tell the bus a man did something worth a line; each man and each kind has a cooldown so the log stays readable.
export function bark(w, kind, u, other, force) {
  const C = w.pack.doctrine.courage, key = 'bk_' + kind;
  if (!force && (w.time - (u[key] ?? -99) < C.barkCooldown * 2 || w.time - (w.lastBarkT ?? -99) < 2.5)) return;
  u[key] = w.time; w.lastBarkT = w.time;
  w.bus.emit('behavior', { kind, u, other: other || null });
}

// Once or twice a second per man: refresh his courage and let the behaviours fire. Returns the stance.
export function courageTick(w, u, el) {
  if (u.side !== 'us' || !w.pack.doctrine.courage) return 'steady';
  if (w.time - (u.courageT ?? -99) >= 0.5) { u.courageT = w.time; u.courageNow = courageOf(w, u); u.stance = stanceOf(w, u); }
  const C = w.pack.doctrine.courage;
  // a leader steadies the nearest man who is shaken or rattled, and turns a panicked one around
  if (LEADER_ROLES.includes(u.role) && el && w.time - (u.steadyT ?? -99) >= C.steady.cooldown) {
    let best = null, bd = 1e9;
    for (const v of el.units) {
      if (v === u || !isActive(v)) continue;
      const d = Math.hypot(v.x - u.x, v.y - u.y);
      const broke = v.brokenT > 0, shaky = v.supp > w.pinOf(v) * 0.5 || w.time < (v.shakenUntil || 0) || v.freezeT > 0;
      if (!(broke || shaky)) continue;
      if (d < (broke ? C.rally.range : C.steady.range) && d < bd) { bd = d; best = v; }
    }
    if (best) {
      u.steadyT = w.time; const lead = (u.courageNow ?? 0.5) + (u.exp === 'veteran' ? 0.15 : u.exp === 'green' ? -0.1 : 0);
      if (best.brokenT > 0) { best.brokenT = Math.max(0, best.brokenT - C.rally.cut); bark(w, 'rally', best, u); }
      else { best.supp = Math.max(0, best.supp - C.steady.amount * clamp(lead + 0.3, 0.3, 1.2)); best.shakenUntil = 0; if (best.freezeT > 0) best.freezeT = Math.min(best.freezeT, 2); bark(w, 'steady', best, u); }
    }
  }
  return u.stance || 'steady';
}

// speed factor for a man told to advance under fire: scared and wary men lag, bold men push on
export function advanceFactor(w, u, underFire) {
  const C = w.pack.doctrine.courage; if (!C || u.side !== 'us' || !underFire) return 1;
  const st = u.stance || 'steady';
  if (st === 'bold') { bark(w, 'bold', u); return C.boldPush; }
  if ((st === 'scared' || st === 'wary') && u.supp > w.pinOf(u) * C.hang.suppFrac) { bark(w, 'hang', u); return C.hang[st]; }
  return 1;
}
