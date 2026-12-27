// The Little Mite: Mitey's sloop.
import * as THREE from 'three';
import { Kit } from '../world/kit.js';
import { sloop } from '../world/sites/ship.js';
import { flag } from '../world/sites/common.js';
import { meshFrom } from './mitey.js';
import { waveHeight } from '../world/water.js';
import { BOAT_MOORINGS } from '../world/layout.js';
import { clamp, damp } from '../core/noise.js';
const v = new THREE.Vector3();
export class Boat {
  constructor(world, phys, mat, saved) {
    this.w = world; this.ph = phys; this.pos = new THREE.Vector3(); this.yaw = 0; this.speed = 0; this.turn = 0; this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.root.add(this.tilt); world.scene.add(this.root);
    const mk = fn => { const k = new Kit({ seed: 4, solid: false }); fn(k); return meshFrom(k.done(false), mat); }; this.tilt.add(mk(sloop));
    this.boom = new THREE.Group(); this.boom.position.set(0, 0, .8); this.main = mk(k => { k.mat('bark', 0x9a7048).tube([[0, 1.9, -.1], [0, 1.95, -3.9]], .065, 7).tube([[0, 6.2, -.05], [0, 7.6, -2.3]], .05, 6); k.mat('cloth', 0xf8eed6); const P = (u, w) => { const y = 2.05 + w * (4.15 + u * 1.2), z = -.12 - u * (3.7 - w * 1.55); return [Math.sin(u * 3.0) * Math.sin(w * 2.7 + .3) * .5, y, z]; }; k.grid(P, 10, 10, { double: true, uvw: 3, uvh: 4, sway: .03 }); for (const w of [.12, .55]) k.color(0xb4243a).grid((u, q) => { const p = P(u, w + q * .13); return [p[0] * 1.02 + .012, p[1], p[2]]; }, 10, 2, {}).grid((u, q) => { const p = P(1 - u, w + q * .13); return [p[0] * 1.0 - .012, p[1], p[2]]; }, 10, 2, {}); for (const s of [1, -1]) { k.push(.44 + s * .03, 4.05, -1.55, s * Math.PI / 2); k.mat('paint', 0x26242c).sphere(0, .08, 0, .34, { s: [1, .92, .12], seg: 14, vary: 0 }).box(0, -.42, 0, .36, .26, .07, { vary: 0 }); k.color(0xf8eed6); for (const e of [-.13, .13]) k.sphere(e, .06, .035, .09, { s: [1, 1.1, .2], seg: 8, vary: 0 }); k.pop(); } });
    this.jib = mk(k => k.mat('cloth', 0xf8eed6).grid((u, w) => { const a = [0, 7.1 - w * 5, .95 + w * 4.4], q = u * (1 - w * .25); return [Math.sin(u * 3.1) * Math.sin(w * 3) * .4, a[1] * (1 - q * .55) + 1.7 * q * .55, a[2] - q * 1.55 * w - q * .35]; }, 5, 9, { double: true, sway: .04 })); this.boom.add(this.main); this.tilt.add(this.boom, this.jib); this.tilt.add(mk(k => flag(k, 0, 8.3, .8, 1.1, .65, 0x26242c, Math.PI / 2)));
    const m = BOAT_MOORINGS[0]; if (saved) { this.pos.set(saved[0], 0, saved[1]); this.yaw = saved[2]; } else { this.pos.set(m[0], 0, m[1]); this.yaw = m[2]; } this.wake = 0;
  }
  moor(p, force) { let b = null, bd = 1e9; for (const m of BOAT_MOORINGS) { const d = Math.hypot(m[0] - p.x, m[1] - p.z); if (d < bd) { bd = d; b = m; } } const mine = Math.hypot(this.pos.x - p.x, this.pos.z - p.z); if ((force && bd < 260) || (bd < 95 && mine > 260)) { this.pos.set(b[0], 0, b[1]); this.yaw = b[2]; this.speed = 0; } }
  helm(out) { return out.set(-.05, .44, -2.55).applyMatrix4(this.tilt.matrixWorld); }
  update(dt, t, drive, steer, boost) {
    const f = Math.max(0, drive), max = boost ? 21 : 14; this.speed = damp(this.speed, f * max - Math.max(0, -drive) * 3, f ? .55 : .8, dt); const auth = clamp(Math.abs(this.speed) / 5, .22, 1); this.turn = damp(this.turn, steer, 3, dt); this.yaw -= this.turn * auth * .85 * dt * (this.speed < -.3 ? -1 : 1);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.pos.x += s * this.speed * dt; this.pos.z += c * this.speed * dt; const lim = 1450; this.pos.x = clamp(this.pos.x, -lim, lim); this.pos.z = clamp(this.pos.z, -lim, lim);
    let bump = 0; for (const [a, b] of [[0, 4.2], [0, -4.1], [1.4, .5], [-1.4, .5], [1, 2.6], [-1, 2.6]]) { const x = this.pos.x + c * a + s * b, z = this.pos.z - s * a + c * b, h = this.w.height(x, z); if (h > -1.05) { const g = this.w.data.normal(x, z, v, 2), l = Math.hypot(g.x, g.z) || 1, k = Math.min(.35, (h + 1.05) * .5); this.pos.x += g.x / l * k; this.pos.z += g.z / l * k; bump = 1; }
      v.set(x, .55, z); for (const col of this.w.colliders.values()) { const B = col.box; if (x < B.min.x - 2 || x > B.max.x + 2 || z < B.min.z - 2 || z > B.max.z + 2 || B.max.y < .2) continue; const L = v.clone().sub(col.o), q = col.bvh.closestPointToPoint(L, {}, 0, 1.1); if (q && q.distance < 1.1) { const px = L.x - q.point.x, pz = L.z - q.point.z, m = Math.hypot(px, pz) || 1; this.pos.x += px / m * (1.1 - q.distance); this.pos.z += pz / m * (1.1 - q.distance); bump = 1; } } }
    if (bump) this.speed *= Math.exp(-dt * 5); this.settle(t, dt);
  }
  settle(t, dt = .016) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), H = (a, b) => { const x = this.pos.x + c * a + s * b, z = this.pos.z - s * a + c * b; return waveHeight(x, z, t, -this.w.height(x, z)); }, f = H(0, 3.5), b = H(0, -3.5), l = H(-1.4, 0), r = H(1.4, 0); this.pos.y = (f + b + l + r) / 4 - .05; this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; const sp = this.speed / 14; this.tilt.rotation.x = -Math.atan2(f - b, 7) - sp * .05; this.tilt.rotation.z = Math.atan2(r - l, 2.8) * .8 + this.turn * sp * .2 + Math.sin(t * .9) * .015; this.boom.rotation.y = damp(this.boom.rotation.y, -this.turn * .5 + .16, 2, dt); const full = .82 + clamp(sp) * .3; this.main.scale.x = this.jib.scale.x = damp(this.main.scale.x, full * (this.turn > .1 ? -1 : 1), 3, dt); this.root.updateMatrixWorld(true); }
  exit(phys) { // best place to step off: dock or beach around the hull
    let best = null, bd = 1e9; for (let r = 2.4; r < 11; r += 1.1) for (let a = 0; a < 18; a++) { const x = this.pos.x + Math.sin(a * .349) * r, z = this.pos.z + Math.cos(a * .349) * r, y = phys.floor(x, 3.4, z); if (y > -.35 && y < 3.2 && r + Math.abs(y - 1) * .2 < bd) { bd = r + Math.abs(y - 1) * .2; best = new THREE.Vector3(x, y + .1, z); } } return best;
  }
}
