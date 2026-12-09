// Smooth value noise, fractal. Returns a function (x,y) -> 0..1
export function makeNoise(rng, scale = 60, octaves = 3) {
  const N = 256;
  const grid = new Float32Array(N * N);
  for (let i = 0; i < grid.length; i++) grid[i] = rng.next();
  const at = (ix, iy) => grid[((iy & 255) * N) + (ix & 255)];
  const smooth = (t) => t * t * (3 - 2 * t);
  const sample = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = smooth(x - ix), fy = smooth(y - iy);
    const a = at(ix, iy), b = at(ix + 1, iy), c = at(ix, iy + 1), d = at(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  return (x, y) => {
    let amp = 1, sum = 0, tot = 0, f = 1 / scale;
    for (let o = 0; o < octaves; o++) {
      sum += sample(x * f, y * f) * amp;
      tot += amp; amp *= 0.5; f *= 2;
    }
    return sum / tot;
  };
}
