// Finds surfaces that flicker: overlapping faces that lie in (almost) the same plane, face the
// same way and can be seen. Usage: node tools/zcheck.mjs [site type]
import fs from 'node:fs';
import { unzlibSync } from 'fflate';
import { BufferGeometry, BufferAttribute, Ray, Vector3, DoubleSide } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { TerrainData } from '../src/world/terrainData.js';
import { SITES } from '../src/world/layout.js';
import { buildSite } from '../src/world/sites/index.js';
import { TEX } from '../src/world/kit.js';
const T = TerrainData.decode(unzlibSync(new Uint8Array(fs.readFileSync(new URL('../public/world/island.bin', import.meta.url)))).buffer);
const GAP = .0015, MIN = .03, only = process.argv[2]; let total = 0;
const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };
const clip = (s, c) => { if (area(c) < 0) c = c.slice().reverse(); for (let i = 0; i < 3 && s.length; i++) { const a = c[i], b = c[(i + 1) % 3], f = p => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), o = []; for (let j = 0; j < s.length; j++) { const p = s[j], q = s[(j + 1) % s.length], u = f(p), v = f(q); if (u >= 0) o.push(p); if ((u >= 0) !== (v >= 0)) { const t = u / (u - v); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } s = o; } return s; };
const seen = new Set();
for (const s of SITES) {
  if (only && s.type !== only) continue; const id = s.type + (s.small || '') + (s.style || '') + (s.tunnel ? '_' + s.tunnel : ''); if (seen.has(id) && s.type !== 'tunnel') continue; seen.add(id);
  for (const lod of [0, 1]) {
    const { out } = buildSite(s, lod, T), P = out.position, I = out.index, C = out.color, X = out.misc, n = I.length / 3, tri = [], grid = new Map();
    const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(P, 3)); geo.setIndex(new BufferAttribute(I.slice(), 1)); const bvh = new MeshBVH(geo, { indirect: true });
    for (let t = 0; t < n; t++) {
      const [a, b, c] = [0, 1, 2].map(q => I[t * 3 + q] * 3), u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], w = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...N); if (l < MIN * 2) continue;
      N[0] /= l; N[1] /= l; N[2] /= l; const d = N[0] * P[a] + N[1] * P[a + 1] + N[2] * P[a + 2], ax = Math.abs(N[0]) > Math.abs(N[1]) ? Math.abs(N[0]) > Math.abs(N[2]) ? 0 : 2 : Math.abs(N[1]) > Math.abs(N[2]) ? 1 : 2, e = [0, 1, 2].filter(q => q !== ax), v = [a, b, c].map(q => [P[q + e[0]], P[q + e[1]]]);
      const i4 = I[t * 3] * 4, o = { t, N, d, ax, e, v, k: Math.abs(N[ax]), m: X[i4] + ',' + C[i4] + ',' + C[i4 + 1] + ',' + C[i4 + 2], lay: X[i4], box: [Math.min(...v.map(p => p[0])), Math.min(...v.map(p => p[1])), Math.max(...v.map(p => p[0])), Math.max(...v.map(p => p[1]))] }; tri.push(o);
      for (const q of [0, 1]) { const key = N.map(x => Math.round(x * 40)).join() + '|' + (Math.floor(d / .1) + q); let g = grid.get(key); if (!g) grid.set(key, g = []); g.push(o); }
    }
    const hits = new Map(), done = new Set(), r = new Ray();
    for (const g of grid.values()) { g.sort((a, b) => a.box[0] - b.box[0]); for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length && g[j].box[0] < g[i].box[2]; j++) {
      const a = g[i], b = g[j]; if (a.m === b.m || a.ax !== b.ax || Math.abs(a.d - b.d) > GAP || b.box[1] > a.box[3] || b.box[3] < a.box[1] || a.N[0] * b.N[0] + a.N[1] * b.N[1] + a.N[2] * b.N[2] < .9995) continue; const key = a.t + ':' + b.t; if (done.has(key)) continue; done.add(key);
      const p = clip(a.v, b.v); if (p.length < 3) continue; const A = Math.abs(area(p)) / a.k; if (A < MIN) continue;
      const c = [0, 0, 0]; for (const q of p) { c[a.e[0]] += q[0] / p.length; c[a.e[1]] += q[1] / p.length; } c[a.ax] = (Math.max(a.d, b.d) - a.N[a.e[0]] * c[a.e[0]] - a.N[a.e[1]] * c[a.e[1]]) / a.N[a.ax];
      r.origin.set(c[0] + a.N[0] * .02, c[1] + a.N[1] * .02, c[2] + a.N[2] * .02); r.direction.set(...a.N); let inside = 0; for (const h of bvh.raycast(r, DoubleSide)) inside += h.face.normal.dot(r.direction) > 0 ? 1 : -1; if (inside > 0) continue; // buried inside something solid
      if (!s.sea && c[1] < T.height(s.x + c[0], s.z + c[2]) - (s.type === 'tunnel' ? 99 : buildY(s)) - .05) continue;
      const id2 = [TEX[a.lay], TEX[b.lay]].sort().join('+') + ' n' + a.N.map(x => Math.round(x)).join(''), z = hits.get(id2) || { n: 0, A: 0, at: c.map(q => +q.toFixed(2)) }; z.n++; z.A += A; hits.set(id2, z);
    } }
    if (hits.size) for (const [k, z] of [...hits].sort((a, b) => b[1].A - a[1].A)) { total += z.n; console.log(`${id} lod${lod}`.padEnd(24), k.padEnd(30), `x${z.n}`.padEnd(6), z.A.toFixed(2) + ' m2', 'e.g.', z.at.join(' ')); }
  }
}
function buildY(s) { return s.type === 'grotto' ? 0 : s.h ?? s.y ?? T.height(s.x, s.z); }
void Vector3; console.log('overlapping pairs:', total); process.exit(total ? 1 : 0);
