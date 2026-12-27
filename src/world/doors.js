// Every door on the isle: drawn as a few instanced meshes, opened and closed by the player.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { meshFrom } from '../player/mitey.js';
import { DOORC } from './sites/interiors.js';
import { C } from './sites/common.js';
import { damp } from '../core/noise.js';
const W0 = 1.25, H0 = 2.15, CAP = 48, M = new THREE.Matrix4(), T = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
function leaf(style, mat) { // hinge at the origin, the door reaches along +x
  const k = new Kit({ seed: 5, solid: false }), c = DOORC[style], n = 5; k.mat('planks', c);
  for (let i = 0; i < n; i++) k.box((i + .5) * W0 / n, 0, 0, W0 / n - .012, H0, .08, { vert: true, bev: .012, vary: .25, ao: .2 });
  for (const s of [-1, 1]) { const z = s * .05; for (const y of [.28, 1.72]) { k.mat('paint', style === 'secret' ? 0x6f7f5a : C.iron).box(W0 * .42, y, z, W0 * .84, .11, .025, { gloss: .5, bev: .008 }); for (const x of [.1, .5, .9]) k.sphere(x, y + .055, z + s * .015, .028, { seg: 5, gloss: .8 }); } k.mat('paint', C.gold).sphere(W0 - .15, 1.02, z + s * .05, .062, { seg: 9, gloss: 1 }).cyl(W0 - .15, .93, z - .01, .06, .06, .16, 8, { gloss: 1 });
    if (style === 'secret') { k.mat('leaves', 0x5f8a42); for (let i = 0; i < 9; i++) k.sphere(.1 + (i * .37) % 1.1, .1 + (i * .61) % 1.95, z, .13, { s: [1.2, .9, .3], seg: 6, lump: .3 }); k.mat('paint', 0x8fe8d0).sphere(W0 / 2, 1.38, z + s * .02, .15, { s: [1, .92, .3], seg: 10, glow: .7 }).box(W0 / 2, 1.14, z + s * .02, .15, .1, .05, { glow: .7 }); k.color(0x1c2420); for (const e of [-1, 1]) k.sphere(W0 / 2 + e * .055, 1.38, z + s * .06, .036, { s: [1, 1.2, .4], seg: 6 }); }
    else if (style === 'hut') { k.mat('paint', 0xb0ff8a).box(W0 / 2 - .09, 1.35, z, .18, .24, .02, { glow: 1 }); } else k.mat('paint', 0xffd98a).lathe(W0 / 2, 1.42, z - s * .005, [[.15, 0], [.15, .012]], 12, { rx: s * Math.PI / 2, glow: .8 }).color(C.iron).box(W0 / 2, 1.27, z + s * .012, .025, .3, .012).box(W0 / 2, 1.408, z + s * .012, .3, .025, .012); }
  const m = meshFrom(k.done(false), mat), im = new THREE.InstancedMesh(m.geometry, mat, CAP); im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.count = 0; im.visible = false; return im;
}
export class Doors {
  constructor(world, phys, mat, ev) { this.w = world; this.ph = phys; this.ev = ev; this.list = []; this.rooms = []; this.m = {}; for (const s in DOORC) { this.m[s] = leaf(s, mat); world.scene.add(this.m[s]); } phys.doors = this; }
  sync() { // sites stream in and out; keep doors that are already open
    if (this.ver === this.w.markVer) return; this.ver = this.w.markVer; const old = new Map(this.list.map(d => [d.key, d])), all = this.w.sites.flatMap(e => (e.marks || []).map((m, i) => ({ ...m, key: e.i + ':' + i }))); this.rooms = all.filter(m => m.type === 'room');
    this.list = all.filter(m => m.type === 'door').map(m => old.get(m.key) || { ...m, w: m.w * m.s, h: m.h * m.s, c: Math.cos(m.yaw), n: Math.sin(m.yaw), a: 0, open: 0 }); this.npc = all.filter(m => m.type === 'npc'); this.dirty = true;
  }
  local(d, p) { const x = p.x - d.x, z = p.z - d.z; return [x * d.c - z * d.n, p.y - d.y, x * d.n + z * d.c]; }
  near(p) { let b = null, bd = 2.5; for (const d of this.list) { if (Math.abs(p.y - d.y) > 1.8) continue; const q = Math.hypot(p.x - d.x, p.z - d.z); if (q < bd) { bd = q; b = d; } } this.nd = bd; return b; }
  room(p) { for (const r of this.rooms) { const x = p.x - r.x, z = p.z - r.z, c = Math.cos(r.yaw), n = Math.sin(r.yaw); if (Math.abs(x * c - z * n) < r.w * r.s / 2 && Math.abs(x * n + z * c) < r.d * r.s / 2 && p.y > r.y - .6 && p.y < r.y + r.h * r.s) return r; } return null; }
  toggle(d, p) { if (d.open) { const [x, , z] = this.local(d, p); if (Math.abs(x) < d.w / 2 + .3 && Math.abs(z) < .55) return; d.open = 0; } else d.open = this.local(d, p)[2] > 0 ? 1 : -1; this.ev(d.open ? 'door' : 'shut', d); } // always swings away from you
  solve(p, r, h, wall) { // closed doors are solid
    for (const d of this.list) { if (Math.abs(d.a) > .35 || Math.abs(p.x - d.x) > 2.5 || Math.abs(p.z - d.z) > 2.5) continue; const [x, y, z] = this.local(d, p); if (Math.abs(x) > d.w / 2 + .1 || y > d.h || y + h < 0 || Math.abs(z) > r + .07) continue; const s = z < 0 ? -1 : 1, k = r + .07 - Math.abs(z); p.x += d.n * s * k; p.z += d.c * s * k; wall(d.n * s, 0, d.c * s, 1); }
  }
  ray(o, v, max) { for (const d of this.list) { if (Math.abs(d.a) > .35 || Math.abs(o.x - d.x) > 14 || Math.abs(o.z - d.z) > 14) continue; const [x, y, z] = this.local(d, o), vz = v.x * d.n + v.z * d.c; if (Math.abs(vz) < 1e-4) continue; const t = -z / vz; if (t < 0 || t > max) continue; const X = x + (v.x * d.c - v.z * d.n) * t, yy = y + v.y * t; if (Math.abs(X) < d.w / 2 && yy > 0 && yy < d.h) max = t; } return max; }
  update(dt, p, far) {
    this.sync(); let moved = this.dirty; for (const d of this.list) { if (d.open && Math.hypot(p.x - d.x, p.z - d.z) > 24) d.open = 0; const t = d.open * 1.8; if (Math.abs(t - d.a) > .002) { d.a = damp(d.a, t, d.open ? 5 : 8, dt); moved = true; } else if (d.a !== t) { d.a = t; moved = true; } }
    if (!moved && Math.hypot(p.x - (this.lx ?? 1e9), p.z - this.lz) < 8) return; this.dirty = false; this.lx = p.x; this.lz = p.z; const n = {}; for (const s in this.m) n[s] = 0;
    for (const d of this.list) { if (Math.hypot(p.x - d.x, p.z - d.z) > far || n[d.style] >= CAP) continue; const sx = d.w / W0, sy = d.h / H0; M.compose(V.set(d.x, d.y, d.z), Q.setFromAxisAngle(Y, d.yaw), S.set(1, 1, 1)); M.multiply(T.makeTranslation(-d.w / 2, 0, 0)).multiply(T.makeRotationY(d.a)).multiply(T.makeScale(sx, sy, d.s)); this.m[d.style].setMatrixAt(n[d.style]++, M); }
    for (const s in this.m) { const m = this.m[s]; m.count = n[s]; m.visible = n[s] > 0; m.instanceMatrix.needsUpdate = true; }
  }
}
