export class Camera {
  constructor() { this.x = 200; this.y = 200; this.zoom = 3; this.w = 800; this.h = 600; }
  resize(w, h) { this.w = w; this.h = h; }
  sx(x) { return (x - this.x) * this.zoom + this.w / 2; }
  sy(y) { return (y - this.y) * this.zoom + this.h / 2; }
  wx(sx) { return (sx - this.w / 2) / this.zoom + this.x; }
  wy(sy) { return (sy - this.h / 2) / this.zoom + this.y; }
  zoomAt(sx, sy, f, min = 1, max = 14) {
    const bx = this.wx(sx), by = this.wy(sy);
    this.zoom = Math.max(min, Math.min(max, this.zoom * f));
    this.x = bx - (sx - this.w / 2) / this.zoom; this.y = by - (sy - this.h / 2) / this.zoom;
  }
  pan(dsx, dsy) { this.x -= dsx / this.zoom; this.y -= dsy / this.zoom; }
}
