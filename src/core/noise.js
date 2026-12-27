// Small deterministic noise + RNG helpers shared by the baker, the worker and the game.
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise2(x, y) { // value noise, 0..1
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, o = 4) { // roughly -1..1
  let s = 0, a = 1, n = 0;
  for (let i = 0; i < o; i++) { s += (noise2(x, y) * 2 - 1) * a; n += a; a *= 0.5; const t = x * 1.62 + y * 1.18 + 17.3; y = y * 1.62 - x * 1.18 + 5.1; x = t; }
  return s / n;
}
export function ridged(x, y, o = 5) { // 0..1
  let s = 0, a = 1, n = 0, w = 1;
  for (let i = 0; i < o; i++) { let r = 1 - Math.abs(noise2(x, y) * 2 - 1); r *= r * w; w = clamp(r * 1.6); s += r * a; n += a; a *= 0.5; const t = x * 1.62 + y * 1.18 + 9.7; y = y * 1.62 - x * 1.18 + 3.3; x = t; }
  return s / n;
}
export function rng(seed) { // mulberry32
  let a = seed | 0;
  const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.pick = a => a[Math.floor(f() * a.length)];
  return f;
}
export function segDist(x, z, ax, az, bx, bz) { // [distance, t]
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  const t = l ? clamp(((x - ax) * dx + (z - az) * dz) / l) : 0;
  return [Math.hypot(x - ax - dx * t, z - az - dz * t), t];
}
export function catmull(pts, step = 6) { // smooth polyline through points of any dimension
  const out = [], n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    const k = Math.max(1, Math.ceil(Math.hypot(...p1.map((v, j) => p2[j] - v || 0)) / step));
    for (let s = 0; s < k; s++) {
      const t = s / k, t2 = t * t, t3 = t2 * t;
      out.push(p1.map((_, j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(pts[n - 1].slice());
  return out;
}
