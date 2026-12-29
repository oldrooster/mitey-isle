// Every treasure chest on the isle: shut until Mitey opens it, then the coins fly to her and it stays empty.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { meshFrom } from '../player/mitey.js';
import { C, TAU } from './sites/common.js';
import { CHESTS, TREASURES } from './treasures.js';
import { damp } from '../core/noise.js';
const CAP = 40, COINS = 26, WIDE = 1.95, M = new THREE.Matrix4(), T = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), EYE = new THREE.Vector3(), HINGE = new THREE.Matrix4().makeTranslation(0, .56, -.4);
const PART = {
  body(k) { // hollow, so an empty chest looks empty
    k.mat('planks', 0x8a5730).box(0, 0, 0, 1.3, .1, .8); for (const s of [-1, 1]) k.box(0, .02, s * .36, 1.3, .54, .08).box(s * .61, .02, 0, .08, .54, .7); k.color(0x4a2d1a).box(0, .1, 0, 1.14, .012, .64, { bev: 0 });
    k.mat('paint', C.gold); for (const a of [-.55, 0, .55]) for (const s of [-1, 1]) k.box(a, -.01, s * .405, .1, .57, .03, { gloss: 1, bev: .008 }); for (const s of [-1, 1]) k.box(s * .655, .2, 0, .03, .08, .3, { gloss: 1, bev: .008 }); k.box(0, .3, .425, .24, .24, .05, { gloss: 1, bev: .01 }); k.color(0x3a2c20).box(0, .36, .452, .05, .11, .012, { bev: 0 });
  },
  lid(k) { // hinge along the back edge
    k.mat('planks', 0x8a5730).lathe(0, 0, .4, [[.4, -.65], [.4, .65]], 12, { rz: Math.PI / 2, arc: Math.PI, a0: 0 }); for (const s of [-1, 1]) k.lathe(s * .65, 0, .4, [[.001, 0], [.4, 0]], 12, { rz: Math.PI / 2, arc: Math.PI, a0: 0, double: true }); k.box(0, -.015, .4, 1.27, .03, .78, { bev: 0, color: 0x5e3a20 });
    k.mat('paint', C.gold); for (const a of [-.55, 0, .55]) k.lathe(a, 0, .4, [[.4, -.05], [.42, -.05], [.42, .05], [.4, .05]], 12, { rz: Math.PI / 2, arc: Math.PI, a0: 0, gloss: 1 }); k.box(0, -.05, .81, .14, .16, .05, { gloss: 1, bev: .01 });
  },
  gold(k) {
    k.mat('paint', C.gold).sphere(0, .12, 0, .55, { s: [1, .78, .56], y0: 0, seg: 14, lump: .14, gloss: 1, glow: .16 }); for (let i = 0; i < 18; i++) { const a = k.r() * TAU, r = k.r() * .42; k.cyl(Math.cos(a) * r, .53 - r * .35, Math.sin(a) * r * .55, .075, .075, .025, 9, { rx: k.r() - .5, gloss: 1, glow: .16 }); }
    k.color(0xe0405a).lathe(.2, .5, .08, [[.01, 0], [.09, .08], [.05, .13]], 6, { flat: true, gloss: 1, glow: .2 }); k.color(0x3fbf8a).lathe(-.22, .5, -.04, [[.01, 0], [.08, .08], [.05, .12]], 6, { flat: true, gloss: 1, glow: .2 });
  }
};
export class Chests {
  constructor(world, phys, scene, mat, fx, ev, opened) {
    this.w = world; this.ph = phys; this.fx = fx; this.ev = ev; this.list = []; this.m = []; this.fly = null; this.t = 0; this.glint = 0; this.got = new Set(opened.filter(c => TREASURES[c]));
    for (const dim of [0, 1]) for (const p in PART) { const k = new Kit({ seed: 9, solid: false }); k.dim = dim * .85; PART[p](k); const im = new THREE.InstancedMesh(meshFrom(k.done(false), mat).geometry, mat, CAP); this.add(scene, im); im.userData.p = p; this.m.push(im); }
    { const k = new Kit({ seed: 3, solid: false }); k.mat('paint', C.gold).cyl(0, -.015, 0, .09, .09, .03, 10, { bottom: true, gloss: 1, glow: .3 }); this.coin = new THREE.InstancedMesh(meshFrom(k.done(false), mat).geometry, mat, COINS); this.add(scene, this.coin); }
  }
  add(scene, im) { im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.count = 0; im.visible = false; scene.add(im); }
  get count() { return this.got.size; } get total() { return CHESTS.length; }
  areas() { const o = {}; for (const c of CHESTS) { const [a, t] = TREASURES[c], q = o[a] ||= { n: 0, got: [] }; q.n++; if (this.got.has(c)) q.got.push(t); } return o; }
  sync() { // sites stream in and out
    if (this.ver === this.w.markVer) return; this.ver = this.w.markVer; this.dirty = true; const old = new Map(this.list.map(c => [c.key, c])), all = [];
    for (const e of this.w.sites) (e.marks || []).filter(m => m.type === 'chest').forEach((m, i) => { const key = e.s.id + '#' + i; if (!TREASURES[key]) return; const was = old.get(key), open = this.got.has(key); all.push(was || { key, chest: true, label: 'open the chest', x: m.x, y: m.y, z: m.z, site: e.s.id, dim: m.dim ? 3 : 0, m: new THREE.Matrix4().fromArray(m.m).setPosition(m.x, m.y, m.z), open, a: open ? WIDE : 0, full: open ? 0 : 1 }); });
    this.list = all;
  }
  // the closest shut chest within reach, never one on the far side of a wall or a closed door
  near(p, wet) {
    const up = wet ? .8 : 0, l = []; for (const c of this.list) { if (c.open || Math.abs(p.y + up - c.y) > (wet ? 2.8 : 1.5)) continue; const d = Math.hypot(p.x - c.x, p.z - c.z); if (d < (wet ? 3 : 2.4)) l.push([d, c]); } l.sort((a, b) => a[0] - b[0]);
    for (const [d, c] of l) { EYE.set(p.x, p.y + 1.15, p.z); V.set(0, 1.02, 0).applyMatrix4(c.m).sub(EYE); const far = V.length(); if (far > .6 && this.ph.ray(EYE, V.divideScalar(far), far) < far - .5) continue; this.nd = d; return c; } return null;
  }
  open(c) { if (c.open) return; c.open = true; this.got.add(c.key); this.dirty = true; this.fly = { c, t: 0, s: Array.from({ length: COINS }, (_, i) => ({ d: .5 + i * .03, x: Math.random() - .5, z: Math.random() - .5, h: 1 + Math.random() * .9, r: Math.random() * 6 })), n: 0 }; this.ev(c, TREASURES[c.key][1], TREASURES[c.key][0]); }
  update(dt, p, far) {
    this.sync(); this.t += dt; let go = this.dirty || Math.hypot(p.x - (this.lx ?? 1e9), p.z - this.lz) > 4 || this.only !== this.w.only;
    for (const c of this.list) { const t = c.open ? WIDE : 0; if (Math.abs(t - c.a) > .004) { c.a = damp(c.a, t, 5, dt); go = true; } if (c.open && c.full > 0 && c.a > .9) { c.full = Math.max(0, c.full - dt * 1.1); go = true; } }
    if (go) { this.dirty = false; this.lx = p.x; this.lz = p.z; this.only = this.w.only; const n = [0, 0, 0, 0, 0, 0];
      for (const c of this.list) { if (Math.hypot(p.x - c.x, p.z - c.z) > far || this.only && c.site !== this.only) continue; for (let i = c.dim; i < c.dim + 3; i++) { if (n[i] >= CAP || i % 3 === 2 && (!c.full || !c.open)) continue; M.copy(c.m); if (i % 3 === 1) M.multiply(HINGE).multiply(T.makeRotationX(-c.a)); if (i % 3 === 2) M.multiply(T.makeScale(1, Math.max(.02, c.full), 1)); this.m[i].setMatrixAt(n[i]++, M); } }
      this.m.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = true; }); }
    // a wink of gold from a chest nobody has opened yet
    if ((this.glint -= dt) < 0) { this.glint = .55; for (const c of this.list) if (!c.open && Math.hypot(p.x - c.x, p.z - c.z) < 22 && Math.abs(p.y - c.y) < 12) this.fx.puff(V.set((Math.random() - .5) * 1.2, .75 + Math.random() * .3, (Math.random() - .5) * .7).applyMatrix4(c.m), { c: 0xffe27a, n: 1, up: .35, g: 0, s: .12, l: 1, a: .95, spread: .1 }); }
    const f = this.fly, co = this.coin; if (!f) return; f.t += dt; let n = 0; // the coins, on their way into Mitey's pockets
    f.s.forEach((s, i) => { const t = (f.t - s.d) / .85; if (t < 0) return; if (t >= 1) { if (!s.in) { s.in = 1; if (i % 4 === 0) this.ev(null, i / 4); } return; } V.set(s.x * .9, .5, s.z * .5).applyMatrix4(f.c.m); const e = t * t * (3 - 2 * t); V.x += (p.x - V.x) * e; V.z += (p.z - V.z) * e; V.y += (p.y + .9 - V.y) * e + Math.sin(t * Math.PI) * s.h; M.compose(V, Q.setFromEuler(E.set(s.r + f.t * 9, s.r, f.t * 7)), S.setScalar(t > .8 ? (1 - t) * 5 : 1)); co.setMatrixAt(n++, M); });
    co.count = n; co.visible = n > 0; co.instanceMatrix.needsUpdate = true; if (f.t > .5 + COINS * .03 + .95) { this.fly = null; co.visible = false; }
  }
}
