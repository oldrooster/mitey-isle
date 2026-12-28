// Looks for see-through holes: a surface whose back is the first thing you see, because its underside was never made.
// Every plant and rock is looked at from below and from the side, at each level of detail; every site from all over the
// ground around it.   node tools/holecheck.mjs [flora|sites] [name]
import fs from 'fs';
import { unzlibSync } from 'fflate';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { FLORA, buildFlora } from '../src/world/flora.js';
import { buildSite } from '../src/world/sites/index.js';
import { SITES } from '../src/world/layout.js';
import { TerrainData } from '../src/world/terrainData.js';
import { rng } from '../src/core/noise.js';
const [what = 'flora', only] = process.argv.slice(2), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
function look(out, eye, rays, R, ground = -1e9, min = .12) { // → where the holes are, gathered into lumps
  const P = out.position, I = out.index, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I.slice(), 1)); const bvh = new MeshBVH(g), J = g.index.array, ray = new THREE.Ray(), lumps = new Map(); let hits = 0, holes = 0;
  for (let i = 0; i < rays; i++) {
    const t = Math.floor(R() * J.length / 3) * 3, u = R(), v = R() * (1 - u); a.fromArray(P, J[t] * 3); b.fromArray(P, J[t + 1] * 3); c.fromArray(P, J[t + 2] * 3); a.multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v); const o = eye(R, a); if (!o) continue; ray.origin.copy(o); ray.direction.copy(a).sub(o); if (ray.direction.length() < 1) continue; ray.direction.normalize();
    const h = bvh.raycastFirst(ray, THREE.DoubleSide); if (!h) continue; hits++; a.fromArray(P, h.face.a * 3); b.fromArray(P, h.face.b * 3).sub(a); c.fromArray(P, h.face.c * 3).sub(a); n.crossVectors(b, c).normalize(); if (n.dot(ray.direction) < .02 || h.point.y < ground) continue; // seen from the front: fine
    const f = bvh.raycastFirst(ray, THREE.FrontSide); if (f && f.distance - h.distance < min) continue; // cloth with two sides, or a hidden sliver
    const hp = h.point.clone(), fa = h.face.a; let back = 0; for (let j = 0; j < 14; j++) { const w = j * 2.4, y = -.6 + j / 13 * 1.55, m = Math.sqrt(Math.max(0, 1 - y * y)); ray.direction.set(Math.sin(w) * m, y, Math.cos(w) * m); const q = bvh.raycastFirst(ray, THREE.DoubleSide); if (!q) continue; a.fromArray(P, q.face.a * 3); b.fromArray(P, q.face.b * 3).sub(a); c.fromArray(P, q.face.c * 3).sub(a); if (n.crossVectors(b, c).dot(ray.direction) > 0) back++; } if (back > 4) continue; // the eye is inside something solid
    holes++; const p = hp, k = [p.x, p.y, p.z].map(v => Math.round(v / 1.5)).join(), e = lumps.get(k) || { n: 0, p: p.clone(), c: [...out.color.slice(fa * 4, fa * 4 + 3)], l: out.misc[fa * 4] }; e.n++; lumps.set(k, e);
  }
  return { hits, holes, lumps: [...lumps.values()].sort((x, y) => y.n - x.n) };
}
let bad = 0;
if (what === 'flora') for (const name of Object.keys(FLORA)) for (const lod of [0, 1, 2]) {
  if (only ? only !== name : /grass/i.test(name)) continue; const o = buildFlora(name, lod), r = look(o, (R, at) => { const w = R() * 6.283, d = 1.5 + R() * 12; return c.clone().set(Math.sin(w) * d, .3 + R() * 1.5, Math.cos(w) * d); }, 6000, rng(5), .06), k = r.holes / Math.max(1, r.hits); if (k > .01) { bad++; console.log(`${name} lod ${lod}: ${(k * 100).toFixed(1)}% see-through, at height ${r.lumps.slice(0, 5).map(q => q.p.y.toFixed(1)).join(' ')}`); }
} else {
  const T = TerrainData.decode(unzlibSync(new Uint8Array(fs.readFileSync(new URL('../public/world/island.bin', import.meta.url)))).buffer);
  for (const s of SITES) for (const lod of [0, 1]) {
    if (only && only !== s.type && only !== s.id) continue; const { out, y0 } = buildSite(s, lod, T); if (!out.index.length) continue; const R0 = Math.min(s.r, 60);
    const r = look(out, (R, at) => { const w = R() * 6.283, d = 2 + R() * 25, x = at.x + Math.sin(w) * d, z = at.z + Math.cos(w) * d, y = Math.max(T.height(s.x + x, s.z + z), 0) - y0 + 1.7 + R() * 2; return y > at.y + 12 || Math.hypot(x, z) > s.r + 40 ? null : c.clone().set(x, y, z); }, Math.min(60000, 8000 + out.index.length / 6), rng(5)); void R0;
    const L = r.lumps.filter(q => q.n > 2 && q.p.y + y0 > T.height(s.x + q.p.x, s.z + q.p.z) + .05); if (L.length) { bad++; console.log(`${s.id || s.type} (${s.type}) lod ${lod}: ${r.holes}/${r.hits}; ` + L.slice(0, 6).map(q => `${q.n}@${q.p.toArray().map(v => v.toFixed(1)).join()} #${q.c.map(v => v.toString(16).padStart(2, '0')).join('')}`).join(' | ')); }
  }
}
console.log(bad ? bad + ' with holes' : 'no holes'); process.exit(bad ? 1 : 0);
