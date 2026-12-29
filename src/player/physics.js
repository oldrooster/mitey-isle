// Capsule collision against terrain, site BVHs, trunks and boulders.
import * as THREE from 'three';
import { X0, Z0, SITES, tunnelAt } from '../world/layout.js';
const seg = new THREE.Line3(), box = new THREE.Box3(), tp = new THREE.Vector3(), cp = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), ray = new THREE.Ray();
export class Physics {
  constructor(world) { this.w = world; this.puzzles = []; this.c = { ground: false, gn: new THREE.Vector3(0, 1, 0), wall: false, wn: new THREE.Vector3(), noclimb: false, ceil: false, site: false, rock: false }; }
  inTunnel(p) { const t = tunnelAt(p.x, p.z, 1.6); return t && p.y > t.y - 1.6 && p.y < t.y + t.h + 1.5 ? t : null; }
  // a way that runs down through a building takes no notice of the building, and a shut one is not there at all
  skip(i, t) { const s = SITES[i]; return !!t?.t.through && s.type === t.t.through || !!s.way?.shut; }
  resolve(p, r = .32, h = 1.55) { // p = feet; pushes p out of everything
    const c = this.c, w = this.w; c.ground = c.wall = c.noclimb = c.ceil = c.site = c.rock = false; c.gn.set(0, 1, 0); let wallBest = 1; c.tunnel = this.inTunnel(p);
    const wall = (nx, ny, nz, tag) => { if (ny < wallBest || !c.wall) { wallBest = ny; c.wn.set(nx, ny, nz); c.noclimb = !!tag; } c.wall = true; };
    for (const [i, col] of w.colliders) {
      if (this.skip(i, c.tunnel)) continue; const b = col.box; if (p.x < b.min.x - 1 || p.x > b.max.x + 1 || p.z < b.min.z - 1 || p.z > b.max.z + 1 || p.y > b.max.y + 1 || p.y + h < b.min.y - 1) continue; const o = col.o;
      seg.start.set(p.x - o.x, p.y + r - o.y, p.z - o.z); seg.end.set(p.x - o.x, p.y + h - r - o.y, p.z - o.z); box.makeEmpty(); box.expandByPoint(seg.start); box.expandByPoint(seg.end); box.min.addScalar(-r); box.max.addScalar(r);
      col.bvh.shapecast({ intersectsBounds: b => b.intersectsBox(box), intersectsTriangle: (t, i) => {
        const dist = t.closestPointToSegment(seg, tp, cp); if (dist >= r) return; if (dist < 1e-5) { t.getNormal(d); if (d.y < 0 && d.y > -.3) d.negate(); } else d.subVectors(cp, tp).divideScalar(dist); const dep = r - dist, tag = col.tag[col.index[i * 3]];
        if (d.y > .62) { const up = Math.min(dep / d.y, .5); seg.start.y += up; seg.end.y += up; c.ground = c.site = true; c.gn.copy(d); } else if (d.y > .05 && tp.y - (seg.start.y - r) < .34 && tag === 0) { seg.start.y += dep; seg.end.y += dep; c.ground = c.site = true; } // little steps
        else { seg.start.addScaledVector(d, dep); seg.end.addScaledVector(d, dep); if (d.y < -.6) c.ceil = true; else wall(d.x, d.y, d.z, tag); }
      } });
      p.set(seg.start.x + o.x, seg.start.y - r + o.y, seg.start.z + o.z);
    }
    const ci = Math.floor((p.x - X0) / 64), cj = Math.floor((p.z - Z0) / 64), fx = (p.x - X0) / 64 - ci, fz = (p.z - Z0) / 64 - cj;
    for (const m of [w.trees, w.cells]) for (let j = fz < .06 ? -1 : 0; j <= (fz > .94 ? 1 : 0); j++) for (let i = fx < .06 ? -1 : 0; i <= (fx > .94 ? 1 : 0); i++) { const q = m.get((cj + j) * 100 + ci + i)?.cols; if (!q) continue;
      for (let k = 0; k < q.length; k += 6) { const dx = p.x - q[k], dz = p.z - q[k + 1], R = q[k + 3] + r, l = dx * dx + dz * dz; if (l > R * R || p.y > q[k + 2] + q[k + 4] || p.y + h < q[k + 2] - 1) continue;
        if (q[k + 5]) { const cy = q[k + 2], rr = q[k + 3], top = cy + Math.sqrt(Math.max(0, 1 - l / (R * R))) * rr * 1.0; if (p.y < top) { if (top - p.y < .45 || l < R * R * .3) { p.y = top; c.ground = c.rock = true; } else { const e = Math.sqrt(l) || .01; p.x = q[k] + dx / e * R; p.z = q[k + 1] + dz / e * R; } } } else { const e = Math.sqrt(l) || .01; p.x = q[k] + dx / e * R; p.z = q[k + 1] + dz / e * R; } } }
    this.doors?.solve(p, r, h, wall); for (const q of this.puzzles) q.solve(p, r, h, wall);
    if (!c.tunnel) { const y = w.height(p.x, p.z); if (p.y < y + .9) { w.data.normal(p.x, p.z, n); if (n.y > .6) { if (p.y <= y + .001) { p.y = y; if (!c.site) c.gn.copy(n); c.ground = true; } } else { const dist = (p.y + r - y) * n.y; if (dist < r) { p.addScaledVector(n, Math.min(r - dist, 1.2)); wall(n.x, n.y, n.z, 0); } } } }
    return c;
  }
  ray(o, dir, max) { // nearest hit distance against sites and terrain
    let best = max; const T = this.inTunnel(o); for (const [i, col] of this.w.colliders) { if (this.skip(i, T)) continue; ray.origin.copy(o); ray.direction.copy(dir); const b = col.box; if (!b.containsPoint(o)) { const q = ray.intersectBox(b, tp); if (!q || q.distanceTo(o) > best) continue; } ray.origin.sub(col.o); const h = col.bvh.raycastFirst(ray, THREE.DoubleSide); if (h && h.distance < best) best = h.distance; }
    if (!this.inTunnel(o)) { const st = .7; for (let s = st; s < best; s += st) { const x = o.x + dir.x * s, z = o.z + dir.z * s; if (o.y + dir.y * s < this.w.height(x, z) + .12) { best = Math.max(.3, s - st * .8); break; } } } if (this.doors) best = this.doors.ray(o, dir, best); for (const q of this.puzzles) best = q.ray(o, dir, best); return best;
  }
  floor(x, y, z) { d.set(0, -1, 0); const o = new THREE.Vector3(x, y, z), t = this.inTunnel(o); const h = this.w.height(x, z); let best = t || h > y + .5 ? -1e3 : h; for (const [i, col] of this.w.colliders) { if (this.skip(i, t)) continue; const b = col.box; if (x < b.min.x || x > b.max.x || z < b.min.z || z > b.max.z || y < b.min.y) continue; ray.origin.copy(o).sub(col.o); ray.direction.copy(d); const q = col.bvh.raycastFirst(ray, THREE.DoubleSide); if (q && y - q.distance > best) best = y - q.distance; } for (const g of this.puzzles) if (g.floor) best = Math.max(best, g.floor(x, y, z)); return best < -900 ? h : best; }
}
