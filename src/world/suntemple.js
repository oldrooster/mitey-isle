// The Sun King's Mirrors, live: mirrors you can turn, light that travels, gates that rise.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { meshFrom } from '../player/mitey.js';
import { SUN } from './layout.js';
import { C } from './sites/common.js';
import { ITEMS, ROOMS, COLORS, SOURCE, DOOR, ENTRY, SUN as DISC, PEDESTAL, trace, at, next, start } from './sunmaze.js';
import { damp, angDiff } from '../core/noise.js';
import { save } from '../core/settings.js';
const BH = 1.3, TAU = Math.PI * 2, loc = (x, z) => z >= 40 ? [(x - 4) * 2, 1.2, -12.5 + (z - 40) * 2] : [(x - 4) * 2, SUN.floor, -25.5 - (26 - z) * 2];
const c = Math.cos(SUN.rot), n = Math.sin(SUN.rot), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), V = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), COL = COLORS.map(q => new THREE.Color(q));
export class SunTemple {
  constructor(scene, phys, mats, ev) {
    this.ev = ev; this.mats = mats; this.g = new THREE.Group(); this.g.position.set(SUN.x, SUN.y, SUN.z); this.g.rotation.y = SUN.rot; this.g.visible = false; scene.add(this.g); phys.puzzle = this; this.p = [0, 0, 0]; this.room = -1; this.idle = 0; this.told = 0; this.shown = {}; this.load();
  }
  load() { const s = save.sun; this.n = s?.n || 0; this.st = s?.s?.length === ITEMS.length ? s.s.slice() : start(); this.gy = ROOMS.map((r, i) => i < this.n ? 1 : 0); this.retrace(true); }
  store() { save.sun = { n: this.n, s: this.st.slice() }; }
  reset() { this.n = 0; this.st = start(); this.gy = ROOMS.map(() => 0); this.shown = {}; this.retrace(true); this.store(); }
  world(l) { return [SUN.x + l[0] * c + l[2] * n, SUN.y + l[1], SUN.z - l[0] * n + l[2] * c]; }
  local(p) { const x = p.x - SUN.x, z = p.z - SUN.z; return [x * c - z * n, p.y - SUN.y, x * n + z * c]; }
  retrace(all) {
    const old = this.t, t = this.t = trace(this.st, this.n), key = s => s.a + '|' + s.b + '|' + s.c, had = new Set(old?.segs.map(key)); let f = Infinity; for (const s of t.segs) if (!had.has(key(s))) f = Math.min(f, s.l); // the light runs on from the first thing that changed
    this.end = Math.max(...t.segs.map(s => s.l + s.len)); this.front = all ? 1e9 : Math.min(f, this.front ?? 1e9); this.pending = true;
    if (t.hit.has(0) && this.n > 0) { const y = 1.2 + BH, d = t.segs.find(s => s.b[0] === DOOR[0] && s.b[1] === DOOR[1]), l = d.l + d.len, y1 = SUN.floor + BH; this.way = [[[0, y, -12.5], [0, y, -13.9], l, 1.4], [[0, y, -13.9], [0, y1, -24.3], l + 1.4, 14], [[0, y1, -24.3], [0, y1, -25.5], l + 15.4, 1.6]]; } else this.way = [];
  }
  build() {
    const mk = (dim, f) => { const k = new Kit({ seed: 9, solid: false }); k.dim = dim; f(k); return meshFrom(k.done(false), this.mats); }, gold = (k, o) => k.mat('paint', C.gold), sh = [0, 3, 4, 22];
    const base = (k, col = 0xe6c690) => { k.mat('sandstone', col).lathe(0, 0, 0, [[.5, 0], [.5, .1], [.34, .18], [.27, .5], [.36, .62]], 14, { ao: .3 }); gold(k).cyl(0, .6, 0, .3, .3, .05, 14, { gloss: 1 }); };
    const yoke = k => { gold(k); for (const a of [-1, 1]) k.box(a * .68, .66, 0, .07, .72, .1, { gloss: 1 }); k.box(0, .62, 0, 1.43, .08, .12, { gloss: 1 }); };
    const head = { // the flat faces look along z
      mirror: k => { yoke(k); k.push(0, BH, 0); k.mat('paint', 0xdfeefa).lathe(0, 0, -.025, [[.01, 0], [.54, 0], [.54, .05], [.01, .05]], 26, { rx: Math.PI / 2, gloss: 1, glow: .22, bottom: true }); gold(k).lathe(0, 0, -.05, [[.52, 0], [.62, 0], [.62, .1], [.52, .1], [.52, 0]], 26, { rx: Math.PI / 2, gloss: 1, open: true, hard: true }); for (let i = 0; i < 10; i++) k.push(0, 0, 0, 0, 0, i / 10 * TAU).box(0, .6, 0, .12, .13, .05, { taper: .2, gloss: 1 }).pop(); k.pop(); },
      split: k => { yoke(k); k.push(0, BH, 0, 0, 0, Math.PI / 4); k.mat('paint', 0x8fe4ee).box(0, -.42, 0, .84, .84, .05, { gloss: 1, glow: .45 }); k.color(0xf4ffff).box(0, -.42, 0, .1, .84, .07, { gloss: 1, glow: .7 }).box(0, -.05, 0, .84, .1, .07, { gloss: 1, glow: .7 }); gold(k); for (const a of [-1, 1]) k.box(a * .45, -.49, 0, .09, .98, .1, { gloss: 1 }).box(0, a * .45 - .045, 0, .98, .09, .1, { gloss: 1 }); k.pop(); }
    };
    const pane = (k, s, r, glow) => k.lathe(0, 0, -.03, [[.01, 0], [r, 0], [r, .06], [.01, .06]], sh[s], { rx: Math.PI / 2, rz: 0, flat: s !== 3, gloss: 1, glow, bottom: true, color: COLORS[s] });
    this.it = ITEMS.map(e => { const o = { e, g: new THREE.Group(), h: new THREE.Group() }, dim = e.r ? .8 : 0, [x, y, z] = loc(...at(e, this.st[e.i])); o.g.position.set(x, y, z); o.g.add(o.h); this.g.add(o.g); const add = (q, m) => { m.castShadow = !e.r; q.add(m); return m; };
      if (e.t === 'crystal') { add(o.g, mk(dim, k => { base(k, 0xc9a26a); const q = COLORS[e.c]; k.mat('paint', q).lathe(0, .66, 0, [[.01, 0], [.24, .2], [.27, .75], [.01, 1.15]], 6, { flat: true, gloss: 1, glow: .3 }); if (e.c) { k.push(0, 2.15, 0); k.mat('paint', q); pane(k, e.c, .28, .75); k.pop(); gold(k).cyl(0, 1.75, 0, .03, .03, .22, 6); } })); o.glow = 0; }
      else { add(o.g, mk(dim, k => { base(k); if (e.t === 'slide') { k.mat('planks', 0x8a5a34).box(0, .04, 0, 1.05, .16, 1.05); gold(k); for (const a of [-1, 1]) for (const b of [-1, 1]) k.cyl(a * .42, .09, b * .42 - .04, .09, .09, .08, 9, { rx: Math.PI / 2, bottom: true }); } }));
        if (e.t === 'wheel') o.panes = [1, 2, 3].map(s => add(o.h, mk(dim, k => { yoke(k); k.push(0, BH, 0); k.mat('paint', COLORS[s]); pane(k, s, .5, .7); gold(k).lathe(0, 0, -.05, [[.54, 0], [.62, 0], [.62, .1], [.54, .1], [.54, 0]], 24, { rx: Math.PI / 2, gloss: 1, open: true, hard: true }); k.pop(); }))); else add(o.h, mk(dim, head[e.t === 'split' ? 'split' : 'mirror'])); o.yaw = o.h.rotation.y = this.ang(e); }
      return o; });
    // gates: slabs with a sun that wants light
    this.gates = ROOMS.map((r, i) => { const [x, y, z] = loc(...(i ? r.gate : DOOR)), side = i && r.gate[0] % 8 === 0, h = i ? 3.02 : 2.42, m = mk(i ? .8 : 0, k => { k.mat(i ? 'sandstone' : 'paint', i ? 0xd3a868 : C.gold).box(0, 0, 0, 2, h, .5, { gloss: i ? 0 : .7, bev: .05 }); for (const a of [-1, 1]) { k.push(0, 0, a * .25, a > 0 ? 0 : Math.PI); k.mat('paint', i ? 0x2f7f9f : 0xc9503a).box(0, .2, 0, 1.6, .16, .04).box(0, h - .4, 0, 1.6, .16, .04); k.mat('paint', 0xf7d774).lathe(0, BH, 0, [[.01, .09], [.34, .05], [.36, 0]], 20, { rx: Math.PI / 2, gloss: 1, glow: .3 }); for (let j = 0; j < 12; j++) k.push(0, BH, .02, 0, 0, j / 12 * TAU).box(0, .42, 0, .1, j % 2 ? .2 : .32, .05, { taper: .2, gloss: 1 }).pop(); k.pop(); } }); m.position.set(x, y, z); if (side) m.rotation.y = Math.PI / 2; m.castShadow = !i; this.g.add(m); return { m, y, h, x, z, side }; });
    // the bowl that catches the sun, and the prize
    { const [x, y, z] = loc(...SOURCE), m = mk(0, k => { base(k); gold(k).lathe(0, 1.05, 0, [[.05, 0], [.3, .05], [.55, .3], [.6, .42], [.5, .34], [.05, .12]], 20, { gloss: 1, open: true }); k.color(0xfff0b0).lathe(0, 1.02, 0, [[.01, 0], [.17, .2], [.17, .4], [.01, .62]], 6, { flat: true, gloss: 1, glow: 1 }).color(C.gold).cyl(0, .6, 0, .08, .08, .5, 8); }); m.position.set(x, y, z); m.castShadow = true; this.g.add(m); }
    { const [x, y, z] = loc(...PEDESTAL); this.prize = mk(.5, k => { k.mat('cloth', 0xf0dca8).grid((u, v) => [(u - .5) * .74 + Math.sin(v * 9) * .02, (v - .5) * .56 + Math.sin(u * 11) * .02, Math.sin(u * 5) * .04], 8, 6, { double: true }); k.mat('paint', 0xb3283a).box(.12, -.06, .035, .2, .04, .02, { rz: .8 }).box(.12, -.06, .035, .2, .04, .02, { rz: -.8 }); k.color(0x5a3f28); for (let i = 0; i < 4; i++) k.box(-.26 + i * .1, .12 - i * .03, .04, .06, .025, .02, { rz: -.3 }); }); this.prize.position.set(x, y + 1.75, z); this.py = y + 1.75; this.g.add(this.prize); }
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(.62, .035, 6, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe08a, toneMapped: false })); this.g.add(this.ring);
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, .5), im = (g, o, cap) => { const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, ...o }), cap); m.frustumCulled = false; m.setColorAt(0, COL[0]); m.count = 0; this.g.add(m); return m; };
    this.core = im(cyl, { opacity: .96 }, 80); this.halo = im(cyl, { opacity: .3, blending: THREE.AdditiveBlending }, 80); this.glows = im(new THREE.IcosahedronGeometry(1, 2), { opacity: .26, blending: THREE.AdditiveBlending }, 160); this.built = true;
  }
  ang(e) { return (e.t === 'slide' ? e.face : e.t === 'wheel' ? 0 : this.st[e.i]) * Math.PI / 4; }
  where() { const [x, y, z] = this.p; if (z > -12 && z < 3.5 && Math.abs(x) < 8.5 && y > .8) return 0; if (z > -24.5) return -1; const gx = x / 2 + 4, gz = 26 + (z + 25.5) / 2; if (gz < 9.6) return 7; for (let i = 1; i < 7; i++) { const r = ROOMS[i]; if (gx > r.x + .5 && gx < r.x + 7.5 && gz > r.z + .5 && gz < r.z + 7.5) return i; } return -1; }
  near(p, yaw = 0) { // what can be used from here
    this.nd = 9; if (!this.g.visible || !this.built) return null; const l = this.local(p); let b = null, bd = 9; const fy = yaw - SUN.rot, test = (x, y, z, o, r = 0) => { const dx = x - l[0], dz = z - l[2], m = Math.hypot(dx, dz), d = m - r, w = d - .7 * (dx * Math.sin(fy) + dz * Math.cos(fy)) / (m || 1); if (Math.abs(l[1] - y) < 1.4 && d < 2.5 && w < bd) { bd = w; b = o; } }; // the nearest thing, with a preference for the one she faces
    for (const o of this.it) if (o.e.t !== 'crystal' && o.e.r >= this.n) test(o.g.position.x, o.g.position.y, o.g.position.z, { puz: 'item', o, label: { mirror: 'turn the mirror', split: 'turn the splitter', wheel: 'change the glass', slide: 'push the mirror' }[o.e.t] });
    if (this.n === 7) { const q = loc(...PEDESTAL); if (!this.got()) test(...q, { puz: 'prize', label: 'take the map piece' }, .8); else { const g = loc(8, 7); test(...g, { puz: 'gong', label: 'ring the gong and start again' }, .3); } } this.nd = bd; return b;
  }
  got() { return save.pieces.includes('sun'); }
  use(t) {
    if (t.puz === 'item') { const e = t.o.e; this.st[e.i] = next(e, this.st[e.i]); this.told = Math.max(0, this.told); this.retrace(); this.store(); this.ev(e.t === 'slide' ? 'push' : e.t === 'wheel' ? 'glass' : 'turn'); }
    else if (t.puz === 'prize') { save.pieces.push('sun'); this.ev('piece'); } else this.ev('gong');
  }
  solve(p, r, h, wall) {
    if (!this.g.visible || !this.built) return; const l = this.local(p); let x = l[0], z = l[2], hit = false; const out = (nx, nz, k) => { x += nx * k; z += nz * k; hit = true; wall(nx * c + nz * n, 0, -nx * n + nz * c, 1); };
    for (const o of this.it) { const q = o.g.position, R = (o.e.t === 'slide' ? .55 : .5) + r; if (l[1] > q.y + 1.9 || l[1] + h < q.y) continue; const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz); if (d < R && d > 1e-4) out(dx / d, dz / d, R - d); }
    this.gates.forEach((g, i) => { if (this.gy[i] > .75 || l[1] > g.y + g.h || l[1] + h < g.y) return; const a = g.side ? z - g.z : x - g.x, b = g.side ? x - g.x : z - g.z; if (Math.abs(a) > 1.1 || Math.abs(b) > .25 + r) return; const s = b < 0 ? -1 : 1, k = .25 + r - Math.abs(b); g.side ? out(s, 0, k) : out(0, s, k); });
    if (hit) { p.x = SUN.x + x * c + z * n; p.z = SUN.z - x * n + z * c; }
  }
  ray(o, v, max) { if (!this.g.visible || !this.built) return max; const l = this.local(o), vx = v.x * c - v.z * n, vz = v.x * n + v.z * c; this.gates.forEach((g, i) => { if (this.gy[i] > .75) return; const A = g.side ? vx : vz, a = (g.side ? l[0] - g.x : l[2] - g.z); if (Math.abs(A) < 1e-4) return; const t = -(a - Math.sign(a) * .25) / A; if (t < 0 || t > max) return; const w = g.side ? l[2] + vz * t - g.z : l[0] + vx * t - g.x, y = l[1] + v.y * t - g.y; if (Math.abs(w) < 1 && y > 0 && y < g.h) max = t; }); return max; }
  update(dt, t, p, play, tgt) {
    const l = this.p = this.local(p), vis = Math.hypot(l[0] - 6, l[2] + 28) < 105; this.g.visible = vis; if (!vis) { this.room = -1; return; } if (!this.built) this.build();
    const deep = l[1] < -1; for (const o of this.it) { const e = o.e, on = e.r ? deep || this.n > 0 && l[2] < 8 : !deep; o.g.visible = on; const q = loc(...at(e, this.st[e.i])); o.g.position.x = damp(o.g.position.x, q[0], 7, dt); o.g.position.z = damp(o.g.position.z, q[2], 7, dt); if (e.t !== 'crystal') { o.h.rotation.y += angDiff(o.h.rotation.y, this.ang(e)) * (1 - Math.exp(-9 * dt)); if (o.panes) o.panes.forEach((m, i) => { m.visible = i + 1 === this.st[e.i]; }); } }
    this.front = Math.min(this.front + dt * 24, 1e9); const F = this.front;
    if (this.pending && F >= this.end) { this.pending = false; if (this.n < 7 && this.t.done(this.n)) { this.n++; this.store(); this.ev('solved', this.n); this.idle = 0; this.told = 0; const f = this.end; this.retrace(); this.front = Math.min(this.front, f); } }
    this.gates.forEach((g, i) => { this.gy[i] = damp(this.gy[i], i < this.n ? 1 : 0, 1.8, dt); g.m.position.y = g.y + this.gy[i] * (g.h + .02); g.m.visible = this.gy[i] < .985; });
    // light
    let a = 0, b = 0; const beam = (A, B, col, L, len) => { if (F <= L) return; V.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]); const full = V.length(), k = Math.min(1, (F - L) / len); if (full < .01) return; Q.setFromUnitVectors(P.set(0, 0, 1), V.divideScalar(full)); P.set(...A); const w = 1 + .12 * Math.sin(t * 9 + L); this.core.setMatrixAt(a, M.compose(P, Q, S.set(.042 * w, .042 * w, full * k))); this.core.setColorAt(a, col); this.halo.setMatrixAt(a, M.compose(P, Q, S.set(.15 * w, .15 * w, full * k))); this.halo.setColorAt(a++, col); if (k === 1) glow(B, .2, col); }, glow = (q, r, col) => { if (b < 156) for (const s of [1, .6]) { this.glows.setMatrixAt(b, M.compose(P.set(...q), Q.identity(), S.setScalar(r * s * (1 + .1 * Math.sin(t * 7 + b))))); this.glows.setColorAt(b++, col); } }, up = (x, z) => { const q = loc(x, z); q[1] += BH; return q; };
    beam([12, 21, 27.2], up(...SOURCE), COL[0], -99, 1); glow(up(...SOURCE), .55, COL[0]); for (const s of this.t.segs) beam(up(...s.a), up(...s.b), COL[s.c], s.l, s.len); for (const w of this.way) beam(w[0], w[1], COL[0], w[2], w[3]);
    for (const o of this.it) if (o.e.t === 'crystal') { const s = this.t.segs.find(s => s.b[0] === o.e.x && s.b[1] === o.e.z), on = s && F >= s.l + s.len && this.t.lit.has(o.e.i); if (on && !o.on) this.ev('lit', o.e.c); o.on = on; o.g.rotation.y = 0; if (on) glow([o.g.position.x, o.g.position.y + 1.25, o.g.position.z], .75, COL[o.e.c]); }
    if (this.t.sun && F >= this.end) { const q = up(...DISC); q[1] += 1.3; glow(q, 2.4 + .1 * Math.sin(t * 2), COL[0]); }
    // a sparkle on the piece that still needs a nudge, once Biscuit has run out of hints
    if (this.told > 2 && this.n < 7) { const e = ITEMS.find(e => e.r === this.n && e.sol !== null && e.t !== 'crystal' && this.st[e.i] !== e.sol); if (e) { const q = loc(...at(e, this.st[e.i])); q[1] += 2.15 + Math.sin(t * 3) * .08; glow(q, .2, COL[0]); } }
    this.core.count = this.halo.count = a; this.glows.count = b; for (const m of [this.core, this.halo, this.glows]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    this.prize.visible = this.n === 7 && !this.got(); this.prize.position.y = this.py + Math.sin(t * 2) * .06; this.prize.rotation.y = t * .8; this.ring.visible = tgt?.puz === 'item'; if (this.ring.visible) { const q = tgt.o.g.position; this.ring.position.set(q.x, q.y + .06, q.z); }
    // greet each room once, and let Biscuit help anyone who is stuck
    const r = this.where(); if (r !== this.room) { this.room = r; if (play && r >= 0 && !this.shown[r] && (r === 7 || r >= this.n)) { this.shown[r] = 1; this.ev('room', r); } }
    if (play && r === this.n && r < 7) { this.idle += dt; const w = [60, 120, 180][this.told]; if (this.idle > w) { this.ev('hint', this.told < 2 ? ROOMS[r].hint[this.told] : 'I can see a sparkle! Try the thing it is floating over.'); this.told++; } }
  }
}
