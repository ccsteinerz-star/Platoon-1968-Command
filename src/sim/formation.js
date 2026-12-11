// Formations, movement techniques, spacing, security sectors and human factors for friendly squads and the platoon.
// Data: doctrine.json `formations`. Pure sim (no DOM). Orders still go through command delay (world.order).
import { isActive } from './units.js';
import { pointBehind } from './movement.js';

export const FORMS = ['file', 'stagger', 'wedge', 'line', 'vee'];
export const TECHS = ['traveling', 'overwatch', 'bounding'];
const cfg = (w) => w.pack.doctrine.formations;
export const hasFormations = (w) => !!(w.pack.doctrine && w.pack.doctrine.formations);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// What the ground ahead of a unit looks like: foliage density ahead, whether it is open, a trail, or has a stream (a danger area).
export function readGround(w, p, heading) {
  const g = w.map.grid, T = w.pack.terrain.types, D = cfg(w).technique.dangerLook;
  const kind = (x, y) => { const cx = g.cx(x), cy = g.cy(y); return g.inb(cx, cy) ? T[g.terrain[g.idx(cx, cy)]].id : 'jungle_medium'; };
  const fx = Math.cos(heading), fy = Math.sin(heading);
  let dens = 0, n = 0, danger = false;
  for (const d of [0, 8, 16]) { dens += g.densityAt(p.x + fx * d, p.y + fy * d); n++; }
  for (const d of [8, 16, D]) { const k = kind(p.x + fx * d, p.y + fy * d); if (k === 'clearing' || k === 'stream') danger = true; }
  const here = kind(p.x, p.y);
  let side = 0; for (const s of [-4, 4]) side += g.densityAt(p.x - fy * s, p.y + fx * s); side /= 2;
  return { dens: dens / n, side, open: here === 'clearing' || dens / n < 0.01, trail: here === 'trail', danger, here };
}

// Chance (0..1) that contact is about to happen: recent contact, a danger area ahead, a known threat, how hot the area is, mines.
export function contactRisk(w, el, L) {
  const W = cfg(w).technique.weights, G = readGround(w, L, L.heading);
  let r = 0;
  if (el.contactT > w.time - 90 || w.platContactT > w.time - 90) r += W.recentContact;
  if (G.danger) r += W.dangerArea;
  if (w.threat && w.time - w.threat.t < 120) r += W.threatKnown;
  r += W.intensity * (w.mission && w.mission.intensity ? w.mission.intensity : 0.4);
  if (w.mission && w.mission.hazards && w.mission.hazards.mines) r += W.mines;
  return clamp(r, 0, 1);
}
export function autoTechnique(w, el, L) {
  const T = cfg(w).technique, r = contactRisk(w, el, L);
  return r < T.contactBelowTraveling ? 'traveling' : r < T.contactBelowOverwatch ? 'overwatch' : 'bounding';
}
export function autoFormation(w, el, L, o) {
  if (o && (o.type === 'assault' || o.type === 'withdraw')) return 'line';
  const G = readGround(w, L, L.heading), risk = contactRisk(w, el, L);
  if (G.dens >= 0.08) return 'file';
  if (G.trail || o && o.route === 'trail') return G.side >= 0.05 ? 'file' : 'stagger';
  if (G.open || risk >= 0.5) return 'wedge';
  return G.dens >= 0.04 ? 'stagger' : 'wedge';
}
export const settingsOf = (el) => el.settings || {};
// which formation and technique is a squad using now (manual setting overrides, 'auto' picks)
export function resolve(w, el, L, o) {
  const s = settingsOf(el), soft = !!(o && o.formSoft && el.contactT > w.time - 40), want = soft ? 'auto' : (o && o.formation) || s.formation || el.formation || 'auto'; // a formation set by a platoon order holds until the squad leader is under fire, then he uses his judgement
  el.autoForm = want === 'auto' || !FORMS.includes(want);
  const fmt = el.autoForm ? (el.fmtT !== undefined && w.time - el.fmtT < 4 && el.fmtNow ? el.fmtNow : autoFormation(w, el, L, o)) : want;
  if (el.autoForm && (el.fmtT === undefined || w.time - el.fmtT >= 4)) { if (fmt !== el.fmtNow && el.fmtNow) el.fmtChanged = w.time; el.fmtNow = fmt; el.fmtT = w.time; }
  const tw = (o && o.technique) || s.technique || 'auto';
  el.autoTech = !TECHS.includes(tw);
  const tech = el.autoTech ? (el.techT !== undefined && w.time - el.techT < 4 && el.techNow ? el.techNow : autoTechnique(w, el, L)) : tw;
  if (el.autoTech && (el.techT === undefined || w.time - el.techT >= 4)) { el.techNow = tech; el.techT = w.time; }
  el.fmtShown = fmt; el.techShown = tech;
  return { fmt, tech };
}

// Spacing in metres: set by formation, ground, visibility (foliage), mines and expected contact; men who are green or shaken bunch.
export function spacingFor(w, el, fmt, L) {
  const C = cfg(w), M = C.spacingMult, G = readGround(w, L, L.heading);
  let sp = C.types[fmt].spacing;
  sp *= G.dens >= 0.08 ? M.dense : G.dens >= 0.04 ? M.medium : G.open ? M.open : 1;
  if (w.mission && w.mission.hazards && w.mission.hazards.mines) sp *= M.mines;
  if (w.mission && w.mission.night) sp *= M.night;
  if (el.techShown === 'bounding') sp *= M.expectContact;
  return clamp(sp, M.min, M.max);
}
// how disorderly one man is (0 tidy .. 0.9 a mob): green, stressed, shaken, after contact, at night
export function disorderOf(w, el, u) {
  const H = cfg(w).human;
  let d = H.base + (H.exp[u.exp] ?? 0.1) + H.supp * clamp(u.supp / 60, 0, 1) + H.nerve * Math.max(0, 1 - u.nerve) * 0.8;
  if (el.contactT > w.time - 60) d += H.contact;
  if (w.mission && w.mission.night) d += H.night;
  return clamp(d, 0, 0.9);
}
// ideal slot (no human error) of man i behind leader L. `act` = active men in order, act[0] is the leader.
export function idealSlot(w, el, act, i, L, fmt, sp, extraBack = 0) {
  const T = cfg(w).types[fmt], h = L.heading, fx = Math.cos(h), fy = Math.sin(h);
  if (fmt === 'file') return pointBehind(act[i - 1], sp + (i === 1 ? extraBack : 0));
  if (fmt === 'stagger') {
    const side = i % 2 ? 1 : -1, p = pointBehind(L, i * sp * 0.5 + extraBack), lat = Math.max(1.8, sp * (T.lateral || 0.4));
    return { x: p.x - fy * lat * side, y: p.y + fx * lat * side };
  }
  const k = Math.ceil(i / 2), sgn = i % 2 ? 1 : -1;
  const lat = k * sp * sgn, back = (fmt === 'wedge' ? k * sp * 0.8 : fmt === 'vee' ? -k * sp * 0.8 : 0) + extraBack;
  return { x: L.x - fx * back - fy * lat, y: L.y - fy * back + fx * lat };
}
// final slot: ideal plus the man's own drift (human factors) and a bunching pull toward the man in front
export function slotFor(w, el, act, i, L, fmt, sp, extraBack = 0) {
  const u = act[i], dis = disorderOf(w, el, u), H = cfg(w).human;
  u.disorder = dis;
  const tidy = w.time - (u.corrected || -99) < 8 ? 0.25 : 1; // just told off: spaced out again for a few seconds
  const s = idealSlot(w, el, act, i, L, fmt, Math.max(2, sp * (1 - H.bunch * dis * tidy)), extraBack);
  if (!u.drift || w.time - u.drift.t > H.driftSec) { const mag = dis * sp * 0.9; u.drift = { t: w.time, x: (w.rng.next() - 0.5) * 2 * mag, y: (w.rng.next() - 0.5) * 2 * mag }; }
  const prev = act[i - 1] || L, pull = H.bunch * dis;
  return { x: s.x + u.drift.x * (1 - 0.2) + (prev.x - s.x) * pull * 0.5, y: s.y + u.drift.y + (prev.y - s.y) * pull * 0.5 };
}
// sector of responsibility for man i: point forward, others to the flanks, last man to the rear; all-around at a halt
export function sectorFor(w, fmt, i, n, L, halted) {
  const S = cfg(w).security, h = L.heading, fl = S.flankDeg * Math.PI / 180;
  if (halted) return { dir: h + (i / Math.max(1, n)) * Math.PI * 2, kind: 'all-around' };
  if (i === 0) return { dir: h, kind: 'front' };
  if (i === n - 1 && n > 2) return { dir: h + Math.PI, kind: 'rear' };
  if (fmt === 'line') return { dir: h, kind: 'front' };
  if (i === 1 && n > 3) return { dir: h, kind: 'front' };
  return { dir: h + (i % 2 ? fl : -fl), kind: i % 2 ? 'right' : 'left' };
}
// the squad leader keeps order: a visible correction every few seconds when men have bunched or drifted
export function keepOrder(w, el, act, L) {
  const H = cfg(w).human;
  if (el.corrT !== undefined && w.time - el.corrT < H.correctEvery) return;
  const mean = act.slice(1).reduce((a, u) => a + (u.disorder || 0), 0) / Math.max(1, act.length - 1);
  el.disorderNow = mean;
  if (mean < H.correctAbove) return;
  el.corrT = w.time;
  const pw = H.correctPower[L.exp] ?? 0.5;
  for (const u of act.slice(1)) if (u.drift) { u.drift.x *= 1 - pw; u.drift.y *= 1 - pw; u.corrected = w.time; }
  el.corrections = (el.corrections || 0) + 1;
  // the correction always happens; it is only said out loud now and then, or the log fills with it (one voice per squad, and not all at once)
  if (w.time - (el.shoutT ?? -999) >= H.shoutEvery && w.time - (w.nagT ?? -999) >= H.shoutAnyEvery && w.time - (el.contactT ?? -999) > 40) { el.shoutT = w.time; w.nagT = w.time; w.say(`${w.label(L)}: "${H.shouts[el.corrections % H.shouts.length]}"`, 'info'); }
}
// average spacing between neighbours (metres), for control and tests
export function meanSpacing(act) { if (act.length < 2) return 0; let s = 0; for (let i = 1; i < act.length; i++) s += Math.hypot(act[i].x - act[i - 1].x, act[i].y - act[i - 1].y); return s / (act.length - 1); }

// ---- platoon formations: where each element goes relative to the lead squad's leader (guide)
export function platoonOffsets(w, kind) { const P = cfg(w).platoon[kind]; return P ? P.offsets : null; }
export function offsetPoint(G, back, lat) { const fx = Math.cos(G.heading), fy = Math.sin(G.heading); return { x: G.x - fx * back - fy * lat, y: G.y - fy * back + fx * lat }; }
