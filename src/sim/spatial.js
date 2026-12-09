// Spatial hash for circles/points (trees, rocks, units). Objects need numeric x,y.
export class SpatialHash {
  constructor(cell = 8) { this.cell = cell; this.map = new Map(); this.stamp = 0; }
  _k(ix, iy) { return (ix + 1024) * 4096 + (iy + 1024); }
  insert(o) {
    const k = this._k(Math.floor(o.x / this.cell), Math.floor(o.y / this.cell));
    let a = this.map.get(k);
    if (!a) { a = []; this.map.set(k, a); }
    a.push(o);
  }
  // call fn(o) for every object in cells overlapping the square around (x,y) with half-size r
  query(x, y, r, fn) {
    const c = this.cell;
    const x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c);
    const y0 = Math.floor((y - r) / c), y1 = Math.floor((y + r) / c);
    for (let ix = x0; ix <= x1; ix++) for (let iy = y0; iy <= y1; iy++) {
      const a = this.map.get(this._k(ix, iy));
      if (a) for (let i = 0; i < a.length; i++) fn(a[i]);
    }
  }
  // unique objects near a ray segment (pad = how far off the ray to look)
  rayCandidates(x0, y0, x1, y1, pad, out = []) {
    out.length = 0;
    this.stamp++;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const step = this.cell * 0.7;
    const n = Math.max(1, Math.ceil(len / step));
    const stamp = this.stamp;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      this.query(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, pad + step * 0.5, (o) => {
        if (o._s !== stamp) { o._s = stamp; out.push(o); }
      });
    }
    return out;
  }
}
