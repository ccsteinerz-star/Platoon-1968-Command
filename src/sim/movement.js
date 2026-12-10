// Steering: direct walking when the line is clear, A* when it is not, trunk slide-around, stuck recovery.
import { findPath } from './nav.js';

function lineClear(grid, x0, y0, x1, y1, maxLen) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const L = Math.min(len, maxLen);
  const n = Math.max(1, Math.ceil(L / 1.0));
  for (let i = 1; i <= n; i++) {
    const t = (L * i / n) / (len || 1);
    if (grid.blockedAt(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
  }
  return true;
}

export function paceSpeed(w, u, paceName) {
  const D = w.pack.doctrine;
  let v = D.pace[paceName] ?? D.pace.normal;
  if (u.posture === 'prone') v = Math.min(v, D.pace.crawl);
  else if (u.posture === 'crouch') v = Math.min(v, D.pace.cautious * 1.15);
  if (u.status === 'wounded') v *= 0.7;
  if (u.moveMult) v *= u.moveMult; // carried load and thirst (supply)
  return v * w.map.grid.speedAt(u.x, u.y);
}

// Move u toward (gx,gy). Returns true when it has arrived (within `tol`).
export function goTo(w, u, gx, gy, speed, dt, tol = 0.6, route = 'direct') {
  const g = w.map.grid;
  const dx = gx - u.x, dy = gy - u.y, d = Math.hypot(dx, dy);
  if (d <= tol) { u.speedNow = 0; u.path = null; return true; }
  let tx = gx, ty = gy;
  const planned = route !== 'direct' && d > 12;
  if (planned || !lineClear(g, u.x, u.y, gx, gy, 14)) {
    const gChanged = !u.pathGoal || Math.hypot(u.pathGoal.x - gx, u.pathGoal.y - gy) > 4;
    let stale = !u.path || gChanged || w.time - u.pathT > (planned ? 25 : 5);
    if (!stale && u.pathI < u.path.length && w.time - u.pathT > 0.8) { // drifted off the planned line (sidestep, trunk): replan
      const wp = u.path[u.pathI];
      if (!lineClear(g, u.x, u.y, wp.x, wp.y, Math.hypot(wp.x - u.x, wp.y - u.y))) stale = true;
    }
    if (stale) {
      u.path = findPath(g, u.x, u.y, gx, gy, planned ? 40000 : 12000, route === 'trail' ? 3.2 : 1); u.pathI = 0; u.pathGoal = { x: gx, y: gy }; u.pathT = w.time;
    }
    if (u.path && u.pathI < u.path.length) {
      while (u.pathI < u.path.length - 1 && Math.hypot(u.path[u.pathI].x - u.x, u.path[u.pathI].y - u.y) < 1.6) u.pathI++;
      tx = u.path[u.pathI].x; ty = u.path[u.pathI].y;
    }
  } else if (u.path) u.path = null;

  let sx = tx - u.x, sy = ty - u.y;
  const sl = Math.hypot(sx, sy) || 1;
  sx /= sl; sy /= sl;
  if (u.sidestep > 0) { // stuck recovery: step sideways for a moment
    u.sidestep -= dt;
    const k = u.sidestepDir || 1;
    const px = -sy * k, py = sx * k;
    sx = sx * 0.3 + px * 0.9; sy = sy * 0.3 + py * 0.9;
    const m = Math.hypot(sx, sy) || 1; sx /= m; sy /= m;
  }
  const step = Math.min(speed * dt, d);
  const ox = u.x, oy = u.y;
  let nx = u.x + sx * step, ny = u.y + sy * step;
  // do not walk into blocked cells (unless squeezing free of a snag)
  if (u.ghost > 0) u.ghost -= dt;
  else if (g.blockedAt(nx, ny) && !g.blockedAt(u.x, u.y)) {
    if (!g.blockedAt(nx, u.y)) ny = u.y; else if (!g.blockedAt(u.x, ny)) nx = u.x; else { nx = u.x; ny = u.y; }
  }
  u.x = nx; u.y = ny;
  if (!(u.ghost > 0)) slideTrunks(w, u, sx, sy);
  u.speedNow = Math.hypot(u.x - ox, u.y - oy) / dt;
  if (u.speedNow > 0.35) u.heading = Math.atan2(u.y - oy, u.x - ox); // a shuffle or a snag push does not turn him
  // long-term snag: still near the same spot after many seconds of trying to move -> squeeze through for a moment
  if (!u.anchor || Math.hypot(u.anchor.x - u.x, u.anchor.y - u.y) > 3) u.anchor = { x: u.x, y: u.y, t: w.time };
  else if (speed > 0.3 && d > tol + 3 && w.time - u.anchor.t > 6) { u.ghost = 3.5; u.sidestep = 0; u.path = null; u.pathGoal = null; u.anchor = { x: u.x, y: u.y, t: w.time }; }
  // stuck detection
  if (w.time - u.lastChk > 1.2) {
    const moved = Math.hypot(u.x - u.lastX, u.y - u.lastY);
    if (speed > 0.3 && moved < 0.2 * speed * 1.2 && d > tol + 0.5) {
      u.stuckT++;
      u.sidestep = 0.9 + 0.5 * Math.min(u.stuckT, 4);
      u.sidestepDir = (u.sidestepDir || 1) * (u.stuckT % 2 ? -1 : 1);
      u.path = null; u.pathGoal = null;
    } else if (moved > 0.5) u.stuckT = 0;
    u.lastX = u.x; u.lastY = u.y; u.lastChk = w.time;
  }
  return false;
}

export function slideTrunks(w, u, gx, gy) {
  const rad = 0.35;
  w.map.solids.query(u.x, u.y, 2.2, (o) => {
    const dx = u.x - o.x, dy = u.y - o.y, d = Math.hypot(dx, dy);
    const min = o.r + rad;
    if (d >= min) return;
    const nx = d > 1e-4 ? dx / d : 1, ny = d > 1e-4 ? dy / d : 0;
    const pen = min - d;
    u.x += nx * pen; u.y += ny * pen;
    // tangent nudge toward the goal side so head-on contact slides around the trunk
    const tg = nx * gy - ny * gx; // cross(n, goalDir)
    const side = tg === 0 ? (u.id % 2 ? 1 : -1) : Math.sign(tg);
    u.x += -ny * side * pen * 0.9; u.y += nx * side * pen * 0.9;
  });
  const g = w.map.grid;
  u.x = Math.max(1, Math.min(g.widthM - 1, u.x));
  u.y = Math.max(1, Math.min(g.heightM - 1, u.y));
}

// soft separation so a column does not stack on one point
export function separate(w, units) {
  for (let i = 0; i < units.length; i++) {
    const a = units[i];
    for (let j = i + 1; j < units.length; j++) {
      const b = units[j];
      const dx = a.x - b.x, dy = a.y - b.y;
      if (Math.abs(dx) > 0.9 || Math.abs(dy) > 0.9) continue;
      const d = Math.hypot(dx, dy);
      if (d >= 0.9) continue;
      const push = (0.9 - d) * 0.25, nx = d > 1e-3 ? dx / d : 1, ny = d > 1e-3 ? dy / d : 0;
      a.x += nx * push; a.y += ny * push; b.x -= nx * push; b.y -= ny * push;
    }
  }
}

// record a breadcrumb every 1.5 m so followers can walk where the leader walked
export function dropCrumb(u) {
  const c = u.crumbs, n = c.length;
  if (!n || Math.hypot(c[n - 1][0] - u.x, c[n - 1][1] - u.y) >= 1.5) {
    c.push([u.x, u.y]);
    if (c.length > 180) c.shift();
  }
}

// point `gap` metres of trail behind unit t
export function pointBehind(t, gap) {
  const c = t.crumbs;
  let px = t.x, py = t.y, acc = 0;
  for (let i = c.length - 1; i >= 0; i--) {
    const seg = Math.hypot(c[i][0] - px, c[i][1] - py);
    if (acc + seg >= gap) {
      const f = (gap - acc) / (seg || 1);
      return { x: px + (c[i][0] - px) * f, y: py + (c[i][1] - py) * f };
    }
    acc += seg; px = c[i][0]; py = c[i][1];
  }
  return { x: px, y: py };
}
