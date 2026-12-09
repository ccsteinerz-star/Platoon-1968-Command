// Procedural highland-jungle patrol map: terrain mix, a winding trail, a stream ford,
// solid trunks/rocks/logs (block movement and bullets) and foliage density (concealment only).
import { makeNoise } from '../core/noise.js';
import { Grid } from './grid.js';
import { SpatialHash } from './spatial.js';

export function generateMap({ terrain, mission, rng }) {
  const cell = mission.map.cell, size = mission.map.size, W = Math.floor(size / cell);
  const grid = new Grid(W, W, cell);
  const types = terrain.types;
  const tIdx = Object.fromEntries(types.map((t, i) => [t.id, i]));
  const n1 = makeNoise(rng, terrain.mix.noiseScale, 3);
  const n2 = makeNoise(rng, terrain.mix.grassScale, 2);
  const nd = makeNoise(rng, 18, 2);

  // 1. base terrain mix
  for (let cy = 0; cy < W; cy++) for (let cx = 0; cx < W; cx++) {
    const x = (cx + 0.5) * cell, y = (cy + 0.5) * cell;
    const v = n1(x, y);
    let id = terrain.mix.thresholds[terrain.mix.thresholds.length - 1][0];
    for (const [tid, th] of terrain.mix.thresholds) if (v < th) { id = tid; break; }
    if (n2(x, y) < terrain.mix.grassBelow) id = 'elephant_grass';
    grid.terrain[grid.idx(cx, cy)] = tIdx[id];
  }

  // 2. trail from SW to NE with wobble (Catmull-Rom through jittered control points)
  const wob = mission.trail.wobble;
  const ctrl = [];
  const nC = 9;
  const a = { x: 28, y: size - 28 }, b = { x: size - 28, y: 28 };
  const dx = b.x - a.x, dy = b.y - a.y, dl = Math.hypot(dx, dy);
  const nx = -dy / dl, ny = dx / dl;
  for (let i = 0; i < nC; i++) {
    const t = i / (nC - 1);
    const off = (i === 0 || i === nC - 1) ? 0 : rng.range(-wob, wob);
    ctrl.push({ x: a.x + dx * t + nx * off, y: a.y + dy * t + ny * off });
  }
  const trail = [];
  const P = (i) => ctrl[Math.max(0, Math.min(nC - 1, i))];
  for (let i = 0; i < nC - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const seg = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const steps = Math.max(4, Math.ceil(seg / 3));
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      const f = (c0, c1, c2, c3) => 0.5 * ((2 * c1) + (-c0 + c2) * t + (2 * c0 - 5 * c1 + 4 * c2 - c3) * t2 + (-c0 + 3 * c1 - 3 * c2 + c3) * t3);
      trail.push({ x: Math.max(8, Math.min(size - 8, f(p0.x, p1.x, p2.x, p3.x))), y: Math.max(8, Math.min(size - 8, f(p0.y, p1.y, p2.y, p3.y))) });
    }
  }
  trail.push({ x: b.x, y: b.y });
  const cum = [0];
  for (let i = 1; i < trail.length; i++) cum.push(cum[i - 1] + Math.hypot(trail[i].x - trail[i - 1].x, trail[i].y - trail[i - 1].y));
  const trailLen = cum[cum.length - 1];
  const at = (s) => {
    s = Math.max(0, Math.min(trailLen, s));
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const t = (s - cum[i - 1]) / Math.max(0.001, cum[i] - cum[i - 1]);
    const p = { x: trail[i - 1].x + (trail[i].x - trail[i - 1].x) * t, y: trail[i - 1].y + (trail[i].y - trail[i - 1].y) * t };
    const h = Math.atan2(trail[i].y - trail[i - 1].y, trail[i].x - trail[i - 1].x);
    return { x: p.x, y: p.y, heading: h };
  };

  const paint = (x, y, r, id) => {
    const c0 = Math.floor((x - r) / cell), c1 = Math.floor((x + r) / cell);
    const r0 = Math.floor((y - r) / cell), r1 = Math.floor((y + r) / cell);
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
      if (!grid.inb(cx, cy)) continue;
      if (Math.hypot((cx + 0.5) * cell - x, (cy + 0.5) * cell - y) <= r) grid.terrain[grid.idx(cx, cy)] = tIdx[id];
    }
  };
  // clearings beside the trail
  for (let k = 0; k < 3; k++) {
    const p = at(trailLen * rng.range(0.1, 0.9));
    const side = rng.chance(0.5) ? 1 : -1;
    paint(p.x - Math.sin(p.heading) * side * 14, p.y + Math.cos(p.heading) * side * 14, rng.range(8, 15), 'clearing');
  }
  // stream crossing the trail past the kill zone
  const sp = at(trailLen * 0.74);
  const sdx = -Math.sin(sp.heading), sdy = Math.cos(sp.heading);
  const stream = [];
  for (let s = -size; s <= size; s += 3) {
    const x = sp.x + sdx * s + Math.cos(s * 0.05) * 6, y = sp.y + sdy * s + Math.sin(s * 0.04) * 6;
    if (x > 0 && y > 0 && x < size && y < size) stream.push({ x, y });
  }
  for (const p of stream) paint(p.x, p.y, 2.2, 'stream');
  // trail on top (except fords: keep stream cells as stream)
  for (const p of trail) {
    const r = mission.trail.width / 2 + 0.6;
    const c0 = Math.floor((p.x - r) / cell), c1 = Math.floor((p.x + r) / cell);
    const r0 = Math.floor((p.y - r) / cell), r1 = Math.floor((p.y + r) / cell);
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
      if (!grid.inb(cx, cy)) continue;
      const i = grid.idx(cx, cy);
      if (grid.terrain[i] !== tIdx.stream && Math.hypot((cx + 0.5) * cell - p.x, (cy + 0.5) * cell - p.y) <= r) grid.terrain[i] = tIdx.trail;
    }
  }

  // landing zone for air-assault missions: a big clearing beside the trail
  let lz = null;
  if (mission.map.lz) {
    const p = at(trailLen * 0.3), side = rng.chance(0.5) ? 1 : -1;
    lz = { x: Math.max(40, Math.min(size - 40, p.x - Math.sin(p.heading) * side * 62)), y: Math.max(40, Math.min(size - 40, p.y + Math.cos(p.heading) * side * 62)), r: 20 };
    paint(lz.x, lz.y, lz.r, 'clearing');
  }

  // 3. per-cell properties + solids
  const solids = new SpatialHash(8);
  const trees = [];
  const addSolid = (x, y, r, kind) => {
    const o = { x, y, r, kind };
    solids.insert(o); trees.push(o);
    const cx = grid.cx(x), cy = grid.cy(y);
    if (grid.inb(cx, cy)) grid.load[grid.idx(cx, cy)] += 2 * r;
  };
  for (let cy = 0; cy < W; cy++) for (let cx = 0; cx < W; cx++) {
    const i = grid.idx(cx, cy);
    const T = types[grid.terrain[i]];
    const x0 = cx * cell, y0 = cy * cell;
    grid.density[i] = T.density * (0.75 + 0.5 * nd(x0, y0));
    grid.speed[i] = T.speed;
    if (T.trees > 0) {
      const n = rng.poisson(T.trees * cell * cell);
      for (let k = 0; k < n; k++) {
        const r = T.treeR[0] + (T.treeR[1] - T.treeR[0]) * Math.pow(rng.next(), 2);
        addSolid(x0 + rng.next() * cell, y0 + rng.next() * cell, r, 'tree');
      }
    }
  }
  const ex = terrain.extras, area = size * size;
  const okSpot = (x, y) => { const t = types[grid.terrain[grid.idx(grid.cx(x), grid.cy(y))]]; return t && t.id !== 'trail' && t.id !== 'stream'; };
  for (let k = 0, n = Math.round(ex.rocks * area); k < n; k++) {
    const x = rng.range(10, size - 10), y = rng.range(10, size - 10);
    if (okSpot(x, y)) addSolid(x, y, rng.range(ex.rockR[0], ex.rockR[1]), 'rock');
  }
  for (let k = 0, n = Math.round(ex.logs * area); k < n; k++) {
    const x = rng.range(10, size - 10), y = rng.range(10, size - 10);
    if (!okSpot(x, y)) continue;
    const ang = rng.range(0, Math.PI), len = rng.range(ex.logLen[0], ex.logLen[1]);
    for (let s = 0; s < len; s += ex.logR * 1.4) addSolid(x + Math.cos(ang) * s, y + Math.sin(ang) * s, ex.logR, 'log');
  }
  for (let i = 0; i < grid.block.length; i++) if (grid.load[i] >= 1.4) grid.block[i] = 1;
  // keep trail corridor and start/end clear for pathing
  for (const p of trail) {
    const cx = grid.cx(p.x), cy = grid.cy(p.y);
    if (grid.inb(cx, cy)) grid.block[grid.idx(cx, cy)] = 0;
  }

  grid.trailId = tIdx.trail;
  return { grid, solids, trees, trail, trailLen, trailAt: at, stream, size, cell, terrainTypes: types, lz };
}
