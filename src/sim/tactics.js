// Autonomous tactics drawn from docs/references (data: doctrine.json `tactics`).
// US: the squad leader acts on his own after contact (fire and maneuver on a weak flank, break contact by bounds, answer a sniper with volume of fire).
// VC: hit and quickly withdraw (a rear guard covers the others, artillery or air makes them leave), reach for a flank (L-shaped), snipers shoot and move.
import { isActive } from './units.js';
const T = (w) => w.pack.doctrine.tactics;
export const hasTactics = (w) => !!(w.pack.doctrine && w.pack.doctrine.tactics);

// ---- US squad leader initiative. Returns true if it issued an order this tick (the element's order has changed).
export function ncoInitiative(w, el, act) {
  if (!hasTactics(w) || el.kind !== 'squad' || el.side !== 'us') return false;
  const S = el.settings || {}; if (S.initiative === 'off') return false;
  const oc = S.onContact || 'auto'; if (oc === 'hold') return false; // standing order: stay put and return fire
  const o = el.order; if (o && !(o.auto || o.arrived)) return false; // only a squad that has no standing order of the player's
  if (!(el.contactT > w.time - 20)) return false;
  const L = act[0], cfg = T(w).us;
  if (el.autoT !== undefined && w.time - el.autoT < cfg.cooldown) return false;
  if (el.contactSeenT === undefined || w.time - el.contactSeenT > 40) { el.contactSeenT = Math.min(w.time, el.contactT); el.fightInit = 0; } // when this fight began, for his reaction time
  if (w.time - el.contactSeenT < (cfg.react[L.exp] ?? 7)) return false;
  if (el.decideT !== undefined && w.time - el.decideT < 3) return false; el.decideT = w.time;
  const all = el.units.length, down = el.units.filter((u) => !isActive(u)).length, strength = act.length / Math.max(1, all);
  const pinned = act.filter((u) => u.supp > w.pinOf(u)).length / act.length;
  let th = el.threat && w.time - el.threat.t < 30 ? el.threat : w.threat && w.time - w.threat.t < 40 ? w.threat : null;
  const say = (k, vars = {}) => w.say(`${w.label(L)}: "${cfg.shouts[k].replace(/\{(\w+)\}/g, (_, n) => vars[n] || '')}" (squad leader's initiative)`, 'radio');
  el.initiatives = el.initiatives || {};
  // 1. too hurt or too pinned to fight on (or told to break contact the moment we are hit): break contact by bounds
  if (oc === 'break' || down / all >= cfg.breakCasualty || pinned >= cfg.breakPinned) {
    if (!th) return false;
    const dx = L.x - th.x, dy = L.y - th.y, l = Math.hypot(dx, dy) || 1;
    const spec = { type: 'withdraw', x: L.x + dx / l * cfg.breakBack, y: L.y + dy / l * cfg.breakBack, pace: 'fast', formation: 'auto', auto: true, ignoreContact: true };
    el.autoT = w.time; el.initiatives.break = (el.initiatives.break || 0) + 1; say('break'); w.applyOrder(el, spec); el.order.auto = true; return true;
  }
  if (!th) return false;
  const vis = new Map(); for (const u of act) for (const [, k] of u.known) if (k.unit && k.unit.side === 'enemy' && k.vis && w.time - k.seenT < 3) vis.set(k.unit.id, k);
  if (vis.size) { let sx = 0, sy = 0; for (const k of vis.values()) { sx += k.x; sy += k.y; } th = { x: sx / vis.size, y: sy / vis.size, t: w.time }; } // what he can see beats what he can only hear
  const dist = Math.hypot(th.x - L.x, th.y - L.y);
  // 2. a sniper or something unseen shooting at us: put heavy fire on the likely spot, then watch for movement
  if (!vis.size && !(el.fightInit >= 1 && dist <= cfg.maneuverRange[1])) {
    el.autoT = w.time; el.fightInit++; el.initiatives.suppress = (el.initiatives.suppress || 0) + 1; say('suppress');
    w.applyOrder(el, { type: 'suppress', x: th.x, y: th.y, dur: cfg.suppressSec, auto: true, ignoreContact: true }); el.order.auto = true; return true;
  }
  if (oc === 'fix') { // standing order: pin them with fire and stay put; no assault, no flank
    if (el.fightInit >= 1) return false;
    el.autoT = w.time; el.fightInit++; el.initiatives.suppress = (el.initiatives.suppress || 0) + 1; say('suppress');
    w.applyOrder(el, { type: 'suppress', x: th.x, y: th.y, dur: cfg.suppressSec, auto: true, ignoreContact: true }); el.order.auto = true; return true;
  }
  // 2b. a near ambush (FM 21-50, FMFRP 12-40 immediate action): hit back hard and go straight through them
  if (dist < cfg.assaultRange && pinned <= cfg.maxPinned && strength >= cfg.minStrength && !w.rng.chance(cfg.hesitate[L.exp] ?? 0.15)) {
    el.autoT = w.time; el.fightInit++; el.initiatives.assault = (el.initiatives.assault || 0) + 1; say('assault');
    w.applyOrder(el, { type: 'assault', x: th.x, y: th.y, pace: 'fast', formation: 'line', auto: true, ignoreContact: true }); if (el.order) el.order.auto = true; return true;
  }
  // 3. a fight he can win: base of fire with one team, the other team goes for the flank (the weak side) and then assaults
  if (dist >= cfg.maneuverRange[0] && dist <= cfg.maneuverRange[1] && pinned <= cfg.maxPinned && strength >= cfg.minStrength && vis.size <= cfg.maxVisible) {
    if (w.rng.chance(cfg.hesitate[L.exp] ?? 0.15)) { el.autoT = w.time - cfg.cooldown + 6; return false; } // he waits and watches a little longer
    const side = w.rng.chance(0.5) ? 'L' : 'R', teams = el.teams.map((t) => t.id).filter((id) => id !== 'L');
    el.autoT = w.time; el.fightInit++; el.initiatives.flank = (el.initiatives.flank || 0) + 1;
    say('flank', { base: teams[0] ? teams[0][0].toUpperCase() + teams[0].slice(1) : 'Alpha', mover: teams[1] ? teams[1][0].toUpperCase() + teams[1].slice(1) : 'Bravo', side: side === 'L' ? 'left' : 'right' });
    w.applyOrder(el, { type: 'flank' + side, x: th.x, y: th.y, pace: 'fast', formation: 'auto', auto: true }); if (el.order) el.order.auto = true; return true;
  }
  return false;
}

// ---- VC: at the moment the ambush starts to break, mark a rear guard that holds on while the others leave
export function markRearGuard(w, en) {
  const V = T(w).vc.rearGuard;
  for (const e of en) {
    if (!isActive(e)) continue;
    const mg = e.role === 'nva_mg', extra = !mg && V.extra > 0 && w.rng.chance(0.15);
    if (mg || extra) e.rearGuard = w.time + w.rng.range(V.sec[0], V.sec[1]);
  }
}
// supporting fires make the VC leave: they cannot hold ground under artillery and air (NIC 088/68). Returns true if the break is ordered.
export function supportBreak(w, A) {
  if (!hasTactics(w) || A.supportBreakAt !== undefined) return false;
  const V = T(w).vc;
  if (w.supportCallT !== undefined && w.supportCallT > A.t0) {
    A.supportBreakAt = w.supportCallT + w.rng.range(V.supportBreakDelay[0], V.supportBreakDelay[1]);
    if (!w.rng.chance(V.supportBreakChance)) A.supportBreakAt = Infinity;
  }
  return A.supportBreakAt !== undefined && w.time >= A.supportBreakAt;
}
// VC flankers: a few men leave the line and work round to the side of the nearest American (the stem of the L)
export function vcFlank(w, el, act, A) {
  const V = T(w).vc.flank; if (!V || el.kind !== 'enemy') return;
  if (w.time - A.t0 < V.after || act.length < V.minMen) return;
  const strength = act.length / Math.max(1, el.units.length);
  if (!el.flankDecided) { el.flankDecided = true; el.flankOn = strength >= V.minStrength && w.rng.chance(V.chance); el.flankT = w.time; }
  if (!el.flankOn || w.time - el.flankT > V.maxSec) { for (const u of act) u.flank = null; return; }
  if (!el.flankers) {
    const us = w.usUnits.filter(isActive); if (!us.length) return;
    let near = null, nd = 1e9; for (const f of us) { const d = Math.hypot(f.x - act[0].x, f.y - act[0].y); if (d < nd) { nd = d; near = f; } }
    const cx = act.reduce((s, u) => s + u.x, 0) / act.length, cy = act.reduce((s, u) => s + u.y, 0) / act.length;
    const dx = near.x - cx, dy = near.y - cy, l = Math.hypot(dx, dy) || 1, side = w.rng.chance(0.5) ? 1 : -1;
    const tx = near.x - dy / l * V.offset * side, ty = near.y + dx / l * V.offset * side;
    el.flankers = act.filter((u) => u.role !== 'nva_mg' && u.role !== 'nva_ldr').slice(0, V.men).map((u) => u.id);
    for (const u of act) if (el.flankers.includes(u.id)) u.flank = { x: Math.max(5, Math.min(w.map.grid.widthM - 5, tx)), y: Math.max(5, Math.min(w.map.grid.heightM - 5, ty)) };
    el.flankSaid = true; w.say('Fire from a new direction: some of them are working round to your side.', 'alert');
  }
}
// snipers shoot and move: after a few shots from one spot, or once hit at, they slip away sideways to a new position
export function sniperMove(w, u) {
  const V = T(w).vc.sniper; if (!V || u.role !== 'nva_sniper') return null;
  u.sniperShots0 = u.sniperShots0 ?? u.shots; u.sniperT = u.sniperT ?? w.time;
  const fired = u.shots - u.sniperShots0, hit = w.time - u.hitT < 3;
  if (u.sniperMove && w.time - u.sniperMove.t < V.cool) return u.sniperMove;
  if (fired >= V.shots || hit) {
    const th = w.usUnits.filter(isActive).sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0];
    if (th) {
      const dx = th.x - u.x, dy = th.y - u.y, l = Math.hypot(dx, dy) || 1, s = w.rng.chance(0.5) ? 1 : -1;
      u.sniperMove = { x: u.x - dy / l * V.move * s - dx / l * 6, y: u.y + dx / l * V.move * s - dy / l * 6, t: w.time };
      u.sniperShots0 = u.shots; u.moves = (u.moves || 0) + 1; return u.sniperMove;
    }
  }
  return null;
}
// mines and booby traps go on bends and low spots (FMFRP 12-43; Seabee notes): nudge a chosen trail distance to the sharpest nearby bend. No random draws.
export function nudgeToBend(w, map, s) {
  if (!hasTactics(w)) return s;
  const B = T(w).mines.curveBias; let best = s, bk = -1;
  for (let d = -B; d <= B; d += 3) {
    const a = map.trailAt(Math.max(0, s + d - 8)), b = map.trailAt(s + d + 8); if (!a || !b) continue;
    let k = Math.abs(Math.atan2(Math.sin(b.heading - a.heading), Math.cos(b.heading - a.heading))); k -= Math.abs(d) * 0.002;
    if (k > bk) { bk = k; best = s + d; }
  }
  return best;
}
