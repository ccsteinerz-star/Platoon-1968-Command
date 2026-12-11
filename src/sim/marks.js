// Where the platoon thinks the enemy is, for the map: the raw contacts (each a noisy estimate) merged into a few markers.
// A marker is a ring: x, y, r (metres of doubt), vis (a man was actually seen), n (reports merged), age (seconds since the latest report).
export function contactMarks(w) {
  const out = [];
  for (const c of w.contacts.values()) {
    const age = w.time - c.t; if (age > 20) continue;
    const r = c.vis ? 4 : Math.max(7, 1.3 * (c.unc || 6) + 0.4 * age);
    let m = out.find((q) => Math.hypot(q.x - c.x, q.y - c.y) < 26);
    if (!m) { out.push({ x: c.x, y: c.y, r, vis: !!c.vis, n: 1, age, sx: c.x, sy: c.y }); continue; }
    m.n++; m.sx += c.x; m.sy += c.y; m.x = m.sx / m.n; m.y = m.sy / m.n;
    m.vis = m.vis || !!c.vis; m.age = Math.min(m.age, age);
    m.r = Math.max(7, m.vis ? 12 : 0, Math.min(m.r, r) + 6);
  }
  return out;
}
