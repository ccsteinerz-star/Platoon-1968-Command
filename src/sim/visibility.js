// What a man can actually see, as a ring of distances (one per compass ray): trunks and rocks stop the ray,
// foliage thins it (the same optical depth the detection roll uses), smoke too. Drives the fog of war on screen.
// No DOM. Cached per man for half a second.
export const RAYS = 40;

export function visionRanges(w, u) {
  const c = u._vis;
  if (c && w.time - c.t < 0.5 && Math.hypot(c.x - u.x, c.y - u.y) < 1.5) return c.r;
  const S = w.pack.doctrine.sight, g = w.map.grid, base = S.base * (u.detect || 1) * (w.night && S.nightMult && !w.litAt(u.x, u.y) ? S.nightMult : 1), out = new Array(RAYS), cand = [];
  for (let k = 0; k < RAYS; k++) {
    const a = (k / RAYS) * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a);
    // the first trunk or rock on this ray
    let block = S.max;
    const cc = w.map.solids.rayCandidates(u.x, u.y, u.x + ux * S.max, u.y + uy * S.max, 1.2, cand);
    for (let i = 0; i < cc.length; i++) {
      const o = cc[i], px = o.x - u.x, py = o.y - u.y, t = px * ux + py * uy;
      if (t < 0.4 || t > block) continue;
      if (Math.abs(px * uy - py * ux) < o.r) block = t;
    }
    // how far foliage and smoke let him see
    let T = 0, d = 0;
    while (d < block) {
      const step = 2, x = u.x + ux * (d + 1), y = u.y + uy * (d + 1);
      T += (g.densityAt(x, y) + (w.smokes.length ? w.smokeAt(x, y) : 0)) * step;
      d += step;
      if (base * Math.exp(-S.attenuation * T) < d * 0.6) break;
    }
    out[k] = Math.max(6, Math.min(d, block));
  }
  u._vis = { t: w.time, x: u.x, y: u.y, r: out };
  return out;
}
