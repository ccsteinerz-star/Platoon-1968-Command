// Line of sight, foliage attenuation, detection chance, sound contacts.
import { isActive } from './units.js';

// Does a straight line from (x0,y0) to (x1,y1) clear all solids (trunks, rocks, logs)?
// Foliage never blocks here: it only attenuates (see opticalDepth).
export function losClear(w, x0, y0, x1, y1, ignore) {
  const cand = w.map.solids.rayCandidates(x0, y0, x1, y1, 1.2, w._cand || (w._cand = []));
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
  if (len < 0.01) return true;
  const ux = dx / len, uy = dy / len;
  for (let i = 0; i < cand.length; i++) {
    const o = cand[i];
    const px = o.x - x0, py = o.y - y0;
    const t = px * ux + py * uy;
    if (t < 0.4 || t > len - 0.4) continue;
    const d = Math.abs(px * uy - py * ux);
    if (d < o.r) return false;
  }
  return true;
}

// A target is visible if any of 3 parallel rays (centre, +/-0.25m) clears the trunks.
export function visibleLine(w, o, t) {
  const dx = t.x - o.x, dy = t.y - o.y, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len * 0.25, ny = dx / len * 0.25;
  return losClear(w, o.x, o.y, t.x, t.y) || losClear(w, o.x + nx, o.y + ny, t.x + nx, t.y + ny) || losClear(w, o.x - nx, o.y - ny, t.x - nx, t.y - ny);
}

export function opticalDepth(w, x0, y0, x1, y1) {
  const g = w.map.grid, len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(1, Math.ceil(len / 2));
  let T = 0;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
    T += (g.densityAt(px, py) + (w.smokes.length ? w.smokeAt(px, py) : 0)) * (len / n);
  }
  return T;
}

export function detectRange(w, o, t, T) {
  const S = w.pack.doctrine.sight, P = w.pack.doctrine.posture[t.posture];
  let R = S.base * o.detect * P.detect;
  if (t.dugIn) R *= 0.6;
  if (t.speedNow > 0.3) R *= S.movingMult;
  if (w.time - t.firedT < S.recentFire) R *= S.firingMult;
  if (o.status === 'wounded') R *= 0.8;
  if (o.supp > 40) R *= 0.8;
  R = Math.min(R, S.max * (o.seeThru < 1 ? 2.2 : 1));
  if (w.night && S.nightMult && !w.litAt(t.x, t.y)) R *= S.nightMult; // dark: you see what is close, what shoots, and what a flare lights
  return R * Math.exp(-S.attenuation * T * (o.seeThru || 1));
}

// Periodic scan for one observer. Updates o.known; returns newly noticed enemy ids.
export function scan(w, o, foes) {
  const S = w.pack.doctrine.sight;
  const fresh = [];
  for (const t of foes) {
    if (!isActive(t) && t.status !== 'down') continue;
    if (t.status === 'down' || t.status === 'gone') continue;
    const d = Math.hypot(t.x - o.x, t.y - o.y);
    if (d > S.max) continue;
    if (!visibleLine(w, o, t)) continue;
    const T = opticalDepth(w, o.x, o.y, t.x, t.y);
    let p = 0;
    if (d < S.nearAlways) p = 1;
    else {
      let R = detectRange(w, o, t, T);
      if (o.sector && S.sector && o.sector.kind !== 'all-around') { let da = Math.abs(Math.atan2(t.y - o.y, t.x - o.x) - o.sector.dir); da = Math.min(da, Math.PI * 2 - da) % (Math.PI * 2); if (da > Math.PI) da = Math.PI * 2 - da; R *= da <= S.sector.half ? S.sector.inMult : S.sector.outMult; } // a man watches his sector first
      if (d < R) p = Math.min(1, 1.6 * (1 - d / R) + 0.15);
    }
    if (p > 0 && w.rng.next() < p) {
      const k = o.known.get(t.id);
      if (!k || w.time - k.seenT > 4) fresh.push(t);
      o.known.set(t.id, { x: t.x, y: t.y, t: w.time, seenT: w.time, vis: true, unc: 0, unit: t });
    }
  }
  return fresh;
}

// Called when a unit fires: enemies in earshot get a rough sound contact.
export function emitSound(w, shooter) {
  if (w.time - shooter.soundT < 1.2) return;
  shooter.soundT = w.time;
  const foes = shooter.side === 'us' ? w.enemyUnits : w.usUnits;
  const R = shooter.wdef.noise * 0.4;
  for (const h of foes) {
    if (!isActive(h)) continue;
    const d = Math.hypot(h.x - shooter.x, h.y - shooter.y);
    if (d > R) continue;
    const k = h.known.get(shooter.id);
    if (k && w.time - k.seenT < 1.5) continue;
    // how well our men can place a shot they only hear: worse at night, through thick growth, for green men and under fire
    let unc = 0.1 * d;
    if (h.side === 'us') {
      const cond = (w.night ? 1.5 : 1) * (1 + Math.min(1, opticalDepth(w, h.x, h.y, shooter.x, shooter.y) / 40) * 0.8) * ({ green: 1.3, veteran: 0.75 }[h.exp] || 1) * (w.time - (h.hitT ?? -99) < 4 ? 1.25 : 1);
      unc *= cond;
    }
    h.known.set(shooter.id, { x: shooter.x + w.rng.gauss() * unc, y: shooter.y + w.rng.gauss() * unc, t: w.time, seenT: k ? k.seenT : -99, vis: false, unc, unit: shooter });
  }
}
