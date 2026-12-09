// A* over the terrain grid (8-neighbour), then string-pulled into a short waypoint list.
let _buf = null;
function buffers(n) {
  if (!_buf || _buf.n !== n) {
    _buf = { n, g: new Float32Array(n), came: new Int32Array(n), state: new Uint8Array(n), heapI: new Int32Array(n * 4 + 16), heapF: new Float32Array(n * 4 + 16) };
  }
  return _buf;
}

function walkable(grid, x0, y0, x1, y1) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(1, Math.ceil(len / (grid.cell * 0.5)));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (grid.blockedAt(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
  }
  return true;
}

function nearestFree(grid, cx, cy) {
  cx = Math.max(0, Math.min(grid.w - 1, cx)); cy = Math.max(0, Math.min(grid.h - 1, cy));
  if (!grid.block[grid.idx(cx, cy)]) return [cx, cy];
  for (let r = 1; r < 8; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = cx + dx, y = cy + dy;
      if (grid.inb(x, y) && !grid.block[grid.idx(x, y)]) return [x, y];
    }
  }
  return [cx, cy];
}

export function findPath(grid, sx, sy, tx, ty, maxNodes = 30000, trailBias = 1) {
  const W = grid.w, H = grid.h, N = W * H;
  const [scx, scy] = nearestFree(grid, grid.cx(sx), grid.cy(sy));
  const [tcx, tcy] = nearestFree(grid, grid.cx(tx), grid.cy(ty));
  const start = scy * W + scx, goal = tcy * W + tcx;
  if (start === goal) return [{ x: tx, y: ty }];
  const B = buffers(N);
  B.g.fill(Infinity); B.came.fill(-1); B.state.fill(0);
  let hs = 0;
  const push = (i, f) => {
    let k = hs++;
    B.heapI[k] = i; B.heapF[k] = f;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (B.heapF[p] <= B.heapF[k]) break;
      [B.heapF[p], B.heapF[k]] = [B.heapF[k], B.heapF[p]]; [B.heapI[p], B.heapI[k]] = [B.heapI[k], B.heapI[p]];
      k = p;
    }
  };
  const pop = () => {
    const top = B.heapI[0];
    hs--;
    if (hs > 0) {
      B.heapI[0] = B.heapI[hs]; B.heapF[0] = B.heapF[hs];
      let k = 0;
      for (;;) {
        const l = 2 * k + 1, r = l + 1;
        let m = k;
        if (l < hs && B.heapF[l] < B.heapF[m]) m = l;
        if (r < hs && B.heapF[r] < B.heapF[m]) m = r;
        if (m === k) break;
        [B.heapF[m], B.heapF[k]] = [B.heapF[k], B.heapF[m]]; [B.heapI[m], B.heapI[k]] = [B.heapI[k], B.heapI[m]];
        k = m;
      }
    }
    return top;
  };
  const onTrail = (i) => grid.terrain[i] === grid.trailId;
  const cost = (i) => (1 / Math.max(0.25, grid.speed[i] * (1 - Math.min(0.5, grid.load[i] * 0.12)))) * (trailBias > 1 && !onTrail(i) ? trailBias : 1);
  const heur = (i) => {
    const dx = Math.abs((i % W) - tcx), dy = Math.abs(((i / W) | 0) - tcy);
    return (Math.max(dx, dy) + 0.414 * Math.min(dx, dy)) * 0.8;
  };
  B.g[start] = 0; push(start, heur(start));
  let found = false, nodes = 0;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  while (hs > 0 && nodes++ < maxNodes) {
    const cur = pop();
    if (B.state[cur] === 2) continue;
    B.state[cur] = 2;
    if (cur === goal) { found = true; break; }
    const cx = cur % W, cy = (cur / W) | 0;
    for (const [dx, dy] of dirs) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx;
      if (grid.block[ni] || B.state[ni] === 2) continue;
      if (dx !== 0 && dy !== 0 && (grid.block[cy * W + nx] || grid.block[ny * W + cx])) continue;
      const step = (dx !== 0 && dy !== 0 ? 1.414 : 1) * 0.5 * (cost(cur) + cost(ni));
      const ng = B.g[cur] + step;
      if (ng < B.g[ni]) { B.g[ni] = ng; B.came[ni] = cur; push(ni, ng + heur(ni)); }
    }
  }
  if (!found) return null;
  const cells = [];
  for (let i = goal; i !== -1; i = B.came[i]) cells.push(i);
  cells.reverse();
  const pts = cells.map((i) => ({ x: ((i % W) + 0.5) * grid.cell, y: (((i / W) | 0) + 0.5) * grid.cell }));
  // string-pull, but only where the shortcut is not costlier than the route found (keeps units on trails)
  const segCost = (x0, y0, x1, y1) => {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / (grid.cell * 0.5)));
    let c = 0;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      const ci = grid.idx(Math.max(0, Math.min(W - 1, grid.cx(x))), Math.max(0, Math.min(H - 1, grid.cy(y))));
      c += cost(ci) * (len / n / grid.cell);
    }
    return c;
  };
  const out = [];
  let ax = sx, ay = sy, k = 0, prevG = 0;
  while (k < pts.length) {
    let far = k;
    for (let j = pts.length - 1; j > k; j--) {
      if (!walkable(grid, ax, ay, pts[j].x, pts[j].y)) continue;
      const pathCost = B.g[cells[j]] - prevG;
      if (segCost(ax, ay, pts[j].x, pts[j].y) <= pathCost * (trailBias > 1 ? 1.1 : 1.02) + 0.3) { far = j; break; }
    }
    out.push(pts[far]);
    ax = pts[far].x; ay = pts[far].y; prevG = B.g[cells[far]]; k = far + 1;
  }
  if (!grid.blockedAt(tx, ty)) out[out.length - 1] = { x: tx, y: ty };
  return out;
}
