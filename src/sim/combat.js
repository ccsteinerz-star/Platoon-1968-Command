// Hitscan fire with gaussian dispersion, trunk occlusion, near-miss suppression, wounds, grenades.
import { rayCircle, pointRayDist } from '../core/math.js';
import { isActive, isLive } from './units.js';
import { emitSound } from './perception.js';
import { manDown } from './mind.js';

const OUT = { t: 0 };

export function damage(w, u, amount, from, kind, wound) {
  if (!isLive(u) || u.status === 'dead') return;
  if (u.side === 'us' && !u.hurtKind) { u.hurtKind = kind; u.hurtT = w.time; w.hurtBy[kind] = (w.hurtBy[kind] || 0) + 1; } // what first hurt each of our men: the share of casualties by cause
  if (u.shieldUntil > w.time) return; // the rounds pass him (see ambush.column.slip)
  const wd = w.pack.doctrine.wounds;
  if (u.isLt) amount *= (wd.ltFactor || 1) * (wd.ltEarly && w.time < wd.ltEarly.seconds ? wd.ltEarly.factor : 1); // the first minute: the men around him take the fire first
  if (u.dugIn) amount *= kind === 'grenade' ? 0.8 : 0.45;
  u.hp -= amount;
  if (from && from.side !== u.side && w.pack.doctrine.suppression.exposed) catchOut(w, u, from);
  u.hitT = w.time;
  u.supp = Math.min(100, u.supp + 25);
  if (from) from.hits++;
  if (wound) u.wounds.push(wound);
  else if (amount >= 3) {
    const locs = kind === 'grenade' ? ['multiple fragment wounds'] : ['head', 'chest', 'abdomen', 'left arm', 'right arm', 'left leg', 'right leg', 'shoulder', 'hip'];
    const wts = [0.05, 0.18, 0.1, 0.1, 0.1, 0.17, 0.17, 0.08, 0.05];
    const loc = kind === 'grenade' ? locs[0] : locs[w.rng.weighted(wts)];
    u.wounds.push({ t: Math.round(w.time), dmg: Math.round(amount), sev: amount < 25 ? 'light' : amount < 55 ? 'serious' : 'critical', what: kind === 'grenade' ? 'grenade fragments' : 'gunshot', loc });
  }
  if (u.hp <= wd.killBelow) { kill(w, u, from); return; }
  if (u.hp <= wd.downBelow) {
    if (u.status !== 'down') {
      u.status = 'down'; u.posture = 'prone'; u.state = 'down';
      u.bleed = w.rng.range(wd.bleedOut[0], wd.bleedOut[1]);
      u.burstLeft = 0; u.path = null;
      if (from && from !== u) { if (from.side !== u.side) from.kills++; else from.friendlyHits = (from.friendlyHits || 0) + 1; u.creditedDown = true; }
      w.event('casualty', u, from); manDown(w, u);
    }
    return;
  }
  if (u.hp < wd.woundedBelow && u.status === 'ok') { u.status = 'wounded'; w.event('wounded', u, from); }
}

export function kill(w, u, from) {
  if (u.status === 'dead') return;
  const was = u.status;
  u.status = 'dead'; u.state = 'dead'; u.posture = 'prone'; u.hp = Math.min(u.hp, -50); u.burstLeft = 0;
  if (from && from !== u && !u.creditedDown) { if (from.side !== u.side) from.kills++; else from.friendlyHits = (from.friendlyHits || 0) + 1; }
  if (was === 'down') u.diedOfWounds = true;
  w.event(was === 'down' ? 'died' : 'killed', u, from); if (was !== 'down') manDown(w, u);
  // nearby friends feel it
  const wd = w.pack.doctrine.morale;
  for (const v of w.units) {
    if (v.side !== u.side || !isActive(v)) continue;
    if (Math.hypot(v.x - u.x, v.y - u.y) < wd.radius) v.supp = Math.min(100, v.supp + wd.friendKilled / Math.max(0.6, v.nerve));
  }
}

// How caught-out a man is right now, 0 (not) to 1 (just surprised). Fades over the exposure time.
export function exposure(w, u) {
  if (!(u.exposedT > w.time)) return 0;
  return Math.min(1, (u.exposedT - w.time) / (u.exposedDur || 1));
}

// Shot at after a calm spell, or hit from the side: the man is caught out for a few seconds (see doctrine.suppression.exposed).
export function catchOut(w, v, shooter) {
  const X = w.pack.doctrine.suppression.exposed;
  if (!X || v.status === 'dead' || v.status === 'down') return;
  const calm = w.time - (v.underFireT ?? -99);
  v.underFireT = w.time;
  let sec = 0;
  if (calm >= X.calm) {
    sec = X.sec * (v.posture === 'prone' ? X.proneMult : v.speedNow > 0.4 || v.posture === 'stand' ? X.moving : 1);
  } else if (shooter && w.time - (v.flankedT ?? -99) >= X.flankCooldown && v.target && v.target.vis) {
    let da = Math.atan2(shooter.y - v.y, shooter.x - v.x) - v.heading;
    da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da)));
    if (da > X.flankAngle) { sec = X.flankSec; v.flankedT = w.time; }
  }
  if (sec > 0 && w.time + sec > (v.exposedT || 0)) { v.exposedT = w.time + sec; v.exposedDur = sec; if (v.side === 'enemy') w.exposedFoes = (w.exposedFoes || 0) + 1; else w.exposedUs = (w.exposedUs || 0) + 1; }
}

function sigmaFor(w, u, tgtDist, mult) {
  const P = w.pack.doctrine.posture[u.posture];
  let s = u.wdef.sigma * u.aim * P.aim;
  if (u.speedNow > 0.4) s *= 1.8;
  if (u.status === 'wounded') s *= 1.5;
  const S = w.pack.doctrine.suppression;
  s *= 1 + u.supp * (S.accSupp ?? 0.015);
  if (S.exposed) s *= 1 + S.exposed.aim * exposure(w, u);
  return s * mult;
}

// Fire one round from u toward aim point (ax, ay). `mult` widens spread (area/blind fire).
export function fireRound(w, u, ax, ay, mult = 1) {
  const wd = u.wdef;
  u.mag--; u.shots++; u.firedT = w.time; if (u.side === 'us') w.usFiredT = w.time;
  emitSound(w, u);
  w.sound('shot', u.x, u.y, { w: u.wkey });
  const dx = ax - u.x, dy = ay - u.y, d = Math.hypot(dx, dy) || 1;
  let ang = Math.atan2(dy, dx);
  const s = sigmaFor(w, u, d, mult);
  const err = w.rng.gauss() * s;
  ang += err;
  const vert = w.rng.gauss() * s * d; // vertical miss distance at target range
  const ux = Math.cos(ang), uy = Math.sin(ang);
  const range = wd.maxRange;
  const x1 = u.x + ux * range, y1 = u.y + uy * range;
  // first thing along the ray: trunk/rock/log or a unit
  let best = range, hitUnit = null, hitSolid = false;
  const cand = w.map.solids.rayCandidates(u.x, u.y, x1, y1, 1.2, w._cand2 || (w._cand2 = []));
  for (let i = 0; i < cand.length; i++) {
    const o = cand[i];
    const t = rayCircle(u.x, u.y, ux, uy, o.x, o.y, o.r);
    if (t >= 0.6 && t < best) { best = t; hitSolid = true; }
  }
  for (const v of w.units) {
    if (v === u || !isLive(v) || v.status === 'dead' || v.status === 'gone') continue;
    const vd = Math.hypot(v.x - u.x, v.y - u.y);
    if (vd > range || vd < 1.0) continue;
    const dd = pointRayDist(u.x, u.y, ux, uy, Math.min(range, best), v.x, v.y, OUT);
    if (dd > 6) continue;
    const P = w.pack.doctrine.posture[v.posture];
    // near miss suppression (not for the shooter's own side unless very close)
    if (dd < w.pack.doctrine.suppression.nearMissRadius && OUT.t < best + 0.1) {
      const f = 1 - dd / w.pack.doctrine.suppression.nearMissRadius;
      v.supp = Math.min(100, v.supp + wd.suppress * f / Math.max(0.6, v.nerve * 0.8 + 0.2));
      if (v.side !== u.side) { v.lastThreat = { x: u.x, y: u.y, t: w.time }; if (w.pack.doctrine.suppression.exposed) catchOut(w, v, u); }
    }
    if (v.shieldUntil > w.time) continue;
    const X = w.pack.doctrine.suppression.exposed;
    const rad = X ? P.radius * (1 + X.hitBonus * exposure(w, v) * Math.max(0, Math.min(1, (X.hitFar - vd) / (X.hitFar - X.hitNear)))) : P.radius;
    if (dd < rad && OUT.t < best && (v.side !== u.side || w.rng.chance(w.pack.doctrine.friendlyFire || 1))) { // men do not fire through their own people: only a fraction of such rounds ever reach a friend
      // vertical check: standing ~1.7m tall, crouch ~1.1, prone ~0.4
      const hh = v.posture === 'stand' ? 0.85 : v.posture === 'crouch' ? 0.55 : 0.2;
      const eff = Math.abs(vert) < hh + 0.35 * (1 - v.supp * 0.002);
      if (eff && OUT.t < best) { best = OUT.t; hitUnit = v; hitSolid = false; }
    }
  }
  if (w.tracers.length < 400) w.tracers.push({ x0: u.x, y0: u.y, x1: u.x + ux * Math.min(best, range), y1: u.y + uy * Math.min(best, range), t: w.time, side: u.side, hit: !!hitUnit });
  if (hitUnit) {
    const amt = w.rng.range(wd.dmg[0], wd.dmg[1]);
    damage(w, hitUnit, amt, u, 'bullet');
  }
}

// M79: lobbed round, ignores trunks, lands near aim point with error growing with range.
export function fireGrenade(w, u, ax, ay) {
  const wd = u.wdef, ex = wd.explosive;
  u.mag--; u.shots++; u.firedT = w.time; if (u.side === 'us') w.usFiredT = w.time;
  emitSound(w, u);
  w.sound('shot', u.x, u.y, { w: u.wkey });
  const dx = ax - u.x, dy = ay - u.y, d = Math.hypot(dx, dy) || 1;
  const err = ex.posError * d * u.aim * (u.supp > 30 ? 1.5 : 1);
  const lx = ax + w.rng.gauss() * err, ly = ay + w.rng.gauss() * err;
  w.booms.push({ x: lx, y: ly, t: w.time, r: ex.radius });
  for (const v of w.units) {
    if (!isLive(v) || v.status === 'dead' || v.status === 'gone') continue;
    const dd = Math.hypot(v.x - lx, v.y - ly);
    if (dd > ex.radius) continue;
    const k = (1 - dd / ex.radius) * (v.posture === 'prone' ? 0.45 : 1);
    if (w.rng.next() < 0.3 + 0.7 * k) damage(w, v, w.rng.range(ex.dmg[0], ex.dmg[1]) * k, u, 'grenade');
    else v.supp = Math.min(100, v.supp + 20);
  }
}

// Area blast. Ignores trunks (lobbed or dropped). `src` is credited with kills; null = support asset.
export function explode(w, x, y, r, dmgRange, src, o = {}) {
  w.booms.push({ x, y, t: w.time, r: Math.max(r, 2), big: !!o.big });
  if (!o.tiny) w.craters.push({ x, y, r: Math.max(1.2, r * 0.3) });
  w.sound(o.tiny ? 'pop' : 'boom', x, y, { big: !!o.big });
  for (const v of w.units) {
    if (!isLive(v) || v.status === 'dead' || v.status === 'gone') continue;
    const dd = Math.hypot(v.x - x, v.y - y);
    if (dd > r * 3.2) continue;
    if (dd > r) { v.supp = Math.min(100, v.supp + 30 * (1 - dd / (r * 3.2))); continue; }
    const k = (1 - dd / r) * (v.posture === 'prone' ? 0.5 : v.posture === 'crouch' ? 0.75 : 1);
    if (w.rng.next() < 0.25 + 0.75 * k) damage(w, v, w.rng.range(dmgRange[0], dmgRange[1]) * k, src, 'grenade');
    else v.supp = Math.min(100, v.supp + 30);
  }
}

// A mine or booby trap goes off at (x, y). Wounds are graded (light, serious, critical, killed) by how close each man is,
// from data (doctrine.json wounds.blast). Some serious and critical wounds are lasting (perm): the man is out for the tour.
const GRADES = ['none', 'light', 'serious', 'critical', 'killed'];
export function mineBlast(w, x, y) {
  const B = w.pack.doctrine.wounds.blast, rng = w.rng, hit = [];
  w.booms.push({ x, y, t: w.time, r: 4.5, big: true }); w.craters.push({ x, y, r: 1.6 }); w.sound('boom', x, y, { big: true });
  for (const v of w.units) {
    if (!isLive(v) || v.status === 'dead' || v.status === 'gone') continue;
    const dd = Math.hypot(v.x - x, v.y - y), band = B.bands.find((b) => dd <= b.to);
    if (!band) { if (dd < 14) v.supp = Math.min(100, v.supp + 30); continue; }
    const keys = Object.keys(band.w); let g = keys[rng.weighted(keys.map((k) => band.w[k]))], gi = GRADES.indexOf(g);
    if (gi > 1 && (v.posture === 'prone' || v.dugIn) && rng.chance(B.dropGrade)) gi--;
    g = GRADES[gi];
    v.supp = Math.min(100, v.supp + 40);
    if (g === 'none') continue;
    const [a, b] = B.hp[g], amt = rng.range(a, b), stepper = dd <= B.triggerRadius;
    const wound = { t: Math.round(w.time), dmg: Math.round(amt), sev: g === 'killed' ? 'critical' : g, what: 'mine fragments', loc: stepper ? 'feet, legs and lower body' : 'multiple fragment wounds' };
    const pm = B.perm[g];
    if (pm && g !== 'killed' && rng.chance(pm.chance)) wound.perm = rng.pick(pm.kinds);
    hit.push({ u: v, g, wound });
    if (g === 'killed') { v.hp = Math.min(v.hp, 0); }
    damage(w, v, amt, null, 'blast', wound);
    if (g === 'light' && v.status === 'ok') { v.hp = Math.min(v.hp, 54); v.status = 'wounded'; w.event('wounded', v, null); }
  }
  return hit;
}
