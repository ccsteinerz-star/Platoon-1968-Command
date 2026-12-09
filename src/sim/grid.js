// Terrain grid. Cell size in metres (default 2). Per cell: terrain type index, foliage density
// (opacity per metre, concealment only), blocked flag (pathfinding), move cost multiplier.
export class Grid {
  constructor(w, h, cell) {
    this.w = w; this.h = h; this.cell = cell;
    this.terrain = new Uint8Array(w * h);
    this.density = new Float32Array(w * h);
    this.block = new Uint8Array(w * h);
    this.speed = new Float32Array(w * h).fill(1);
    this.load = new Float32Array(w * h); // sum of trunk diameters in cell (m), slows movement
  }
  get widthM() { return this.w * this.cell; }
  get heightM() { return this.h * this.cell; }
  idx(cx, cy) { return cy * this.w + cx; }
  cx(x) { return Math.floor(x / this.cell); }
  cy(y) { return Math.floor(y / this.cell); }
  inb(cx, cy) { return cx >= 0 && cy >= 0 && cx < this.w && cy < this.h; }
  densityAt(x, y) {
    const cx = Math.floor(x / this.cell), cy = Math.floor(y / this.cell);
    return this.inb(cx, cy) ? this.density[cy * this.w + cx] : 0;
  }
  speedAt(x, y) {
    const cx = Math.floor(x / this.cell), cy = Math.floor(y / this.cell);
    return this.inb(cx, cy) ? this.speed[cy * this.w + cx] * (1 - Math.min(0.5, this.load[cy * this.w + cx] * 0.12)) : 0.5;
  }
  blockedAt(x, y) {
    const cx = Math.floor(x / this.cell), cy = Math.floor(y / this.cell);
    return !this.inb(cx, cy) || this.block[cy * this.w + cx] === 1;
  }
}
