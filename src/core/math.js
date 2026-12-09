export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
export const normAngle = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
// distance along a ray (origin x0,y0, unit direction ux,uy) to the first hit on a circle, or -1
export function rayCircle(x0, y0, ux, uy, cx, cy, r) {
  const px = cx - x0, py = cy - y0;
  const b = px * ux + py * uy;
  const c = px * px + py * py - r * r;
  if (c < 0) return 0;
  const disc = b * b - c;
  if (b < 0 || disc < 0) return -1;
  return b - Math.sqrt(disc);
}
// distance from point to a ray segment of given length; also returns along-ray distance via out param
export function pointRayDist(x0, y0, ux, uy, len, px, py, out) {
  const t = clamp((px - x0) * ux + (py - y0) * uy, 0, len);
  const qx = x0 + ux * t, qy = y0 + uy * t;
  if (out) out.t = t;
  return Math.hypot(px - qx, py - qy);
}
