// A dungeon of eight rooms made of squares, live: walk up to something and use it, one thing at a time.
// Every move can be taken back and every room started again. The rules are in ice.js, potions.js, songs.js and tides.js,
// the walls in sites/griddungeon.js, and what makes each dungeon itself in frozen.js, cellar.js, choir.js, palace.js and quarry.js.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { meshFrom } from '../player/mitey.js';
import { gridLocal, gridWorld, gridU, gridV } from './layout.js';
import { spot, place, gateAt, turned, pads } from './gridplan.js';
import { flood, DX, DZ } from './gridsolve.js';
import { keepsake } from './keepsakes.js';
import { damp, clamp } from '../core/noise.js';
import { save, nudge, calm, sparkles } from '../core/settings.js';
import { sparkle, twinkle } from './sparkle.js';
export const HALF = 1.1, END = 8;
const box = (p, x, z, a, b, r) => { const dx = p[0] - x, dz = p[1] - z, cx = clamp(dx, -a, a), cz = clamp(dz, -b, b), ex = dx - cx, ez = dz - cz, d = Math.hypot(ex, ez); if (d >= r) return null; if (d > 1e-5) return [ex / d, ez / d, r - d]; const px = a - Math.abs(dx), pz = b - Math.abs(dz); return px < pz ? [Math.sign(dx) || 1, 0, px + r] : [0, Math.sign(dz) || 1, pz + r]; };
export class GridRooms {
  constructor(scene, phys, mats, ev, G, M, key) {
    this.G = G; this.M = M; this.R = M.ROOMS; this.key = key; this.sh = M.SH || 2; this.ev = ev; this.phys = phys; this.mats = mats; this.F = G.y - G.drop; this.g = new THREE.Group(); this.g.position.set(G.x, G.y - G.drop, G.z); this.g.rotation.y = G.rot; this.g.visible = false; scene.add(this.g); phys.puzzles.push(this);
    this.rooms = []; this.tw = []; this.busy = 0; this.room = -1; this.at = { n: -1, x: 0, z: 0 }; this.p = new THREE.Vector3(1e6, 0, 0); this.shown = {}; this.idle = this.told = 0; this.sky = false; this.size = 1; this.past = []; this.tip = null; this.asked = 0; this.load();
  }
  fresh() { return { ...this.M.init(this.R[Math.min(this.n, END - 1)]) }; }
  load() { const s = save[this.key]; this.n = s?.n || 0; this.won = !!s?.won; this.fin = s?.fin || 0; this.s = this.fresh(); if (s?.s && this.n < END && (!this.M.fits || this.M.fits(this.R[this.n], { ...this.s, ...s.s }))) this.s = { ...this.s, ...s.s }; this.gy = this.R.map((r, i) => i < this.n ? 1 : 0); this.gy.push(this.n >= END ? 1 : 0); this.look(); }
  look() { if (this.n < END) this.V = this.M.view(this.R[this.n], this.s); }
  store() { const { p, ...s } = this.s; void p; save[this.key] = { n: this.n, s: { ...s, p: this.s.p }, won: this.won, fin: this.fin }; }
  touched() { return this.n > 0 || this.M.key(this.s) !== this.M.key(this.fresh()); }
  reset() { this.n = 0; this.won = false; this.fin = 0; this.s = this.fresh(); this.past = []; this.gy = this.gy.map(() => 0); this.idle = this.told = 0; this.shown = {}; this.tip = null; this.size = 1; this.tw = []; this.busy = 0; this.look(); this.rooms.forEach((o, i) => { if (o) this.lay(i); }); this.over?.(); this.store(); }
  // --- where things are
  world(u, v, y = 0) { const [x, z] = gridWorld(this.G, u, v); return new THREE.Vector3(x, this.F + y, z); }
  spot(n, c) { return spot(this.G, n, c % 9, c / 9 | 0); }
  find(p) { const [u, v] = gridLocal(this.G, p.x, p.z); this.u = u; this.v = v; if (p.y < this.F - 2 || p.y > this.F + 9 || u < -4) return { n: -1, x: 0, z: 0 }; return place(this.G, u, v); }
  cell(a = this.at) { return clamp(Math.round(a.z), 0, 7) * 9 + clamp(Math.round(a.x), 0, 8); }
  lost() { return this.phys && this.s.x !== this.home; }
  // --- models
  mk(f, dim = .3) { const k = new Kit({ seed: 5, solid: false }); k.dim = dim; f(k); return meshFrom(k.done(false), this.mats); }
  build() {
    this.built = true; this.gates = [...this.R.map((r, n) => { const [u, v] = gateAt(this.G, n, r); return { u, v, side: true, n }; }), { u: gridU(this.G, -2), v: gridV(this.G, 8), side: false, n: END }].map(g => { g.m = this.mk(k => this.gate(k, g.n)); g.m.position.set(g.u, 0, g.v); if (g.side) g.m.rotation.y = Math.PI / 2; this.g.add(g.m); return g; });
    this.mark = this.mk(k => { k.mat('paint', 0xffe08a); for (const a of [0, 1, 2, 3]) { k.push(0, 0, 0, a * Math.PI / 2); k.box(0, 0, 1.06, 2.2, .06, .09, { bev: 0, glow: 1 }); k.pop(); } }, 0); this.g.add(this.mark); this.arrow = this.mk(k => k.mat('paint', 0xffe08a).prism([[-.34, 0], [.34, 0], [0, .5]], .06, { rx: Math.PI / 2, glow: 1 }), 0); this.g.add(this.arrow);
    this.spark = sparkle(this.g); this.dark = new THREE.Mesh(new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: this.shade, fog: false })); this.dark.visible = false; this.g.add(this.dark);
    this.prize = this.mk(k => { k.mat('cloth', 0xf0dca8).grid((u, v) => [(u - .5) * .74 + Math.sin(v * 9) * .02, (v - .5) * .56 + Math.sin(u * 11) * .02, Math.sin(u * 5) * .04], 8, 6, { double: true }); k.mat('paint', 0x5a3f28); for (let i = 0; i < 6; i++) k.box(-.25 + i * .1, -.02 + (i % 2) * .05, .035, .07, .03, .02, { rz: .5 - i % 2 }); k.color(0xb3283a).box(.24, .14, .035, .16, .04, .02, { rz: .8 }).box(.24, .14, .035, .16, .04, .02, { rz: -.8 }); if (this.key !== 'quarry') k.push(0, -.42, .06, 0, 0, 0, .62), keepsake(k, this.key), k.pop(); }, .2); this.g.add(this.prize); this.dress();
  }
  // everything in room n that can move, made when it is first needed
  open(n) { if (this.rooms[n]) return this.rooms[n]; const o = this.rooms[n] = { g: new THREE.Group(), things: new Map(), slabs: new Map(), extra: {} }; this.g.add(o.g); for (const [x, z] of [...pads(this.R[n], '~'), ...pads(this.R[n], 'P')]) { const m = this.mk(k => this.slab(k)), [u, v] = spot(this.G, n, x, z); m.position.set(u, 0, v); m.visible = false; o.g.add(m); o.slabs.set(z * 9 + x, m); } this.fit?.(n, o); this.lay(n); return o; }
  lay(n) { // put a room's things where the state says
    const o = this.rooms[n], live = n === this.n; for (const t of o.things.values()) { o.g.remove(t); t.geometry.dispose(); } o.things.clear(); if (live) for (const q of this.s.o) { const c = q >> this.sh, kind = q & (1 << this.sh) - 1, m = this.mk(k => this.thing(k, kind, c)), [u, v] = this.spot(n, c); m.position.set(u, this.rise(c, m), v); if (turned(n)) m.rotation.y = Math.PI; m.userData.kind = kind; o.g.add(m); o.things.set(c, m); } for (const [c, m] of o.slabs) { m.visible = n < this.n || live && this.s.f.includes(c); m.position.y = 0; } this.relay?.(n, o, live);
  }
  move(o, to, dur, done, from = o.position.clone()) { this.tw.push({ o, from, to, t: 0, dur, done }); this.busy = Math.max(this.busy, dur); }
  // --- moves
  near(p, yaw = 0) {
    if (!this.built || !this.g.visible || this.busy > 0 || this.riding) return null; const a = this.at, fy = yaw - this.G.rot, fu = Math.sin(fy), fv = Math.cos(fy); if (a.n >= END) return this.finale?.(fu, fv) || null; if (a.n !== this.n) return null;
    const R = this.R[a.n], c = this.cell(), t = turned(a.n) ? -1 : 1; let best = null, bd = 1e9; const test = (d, o) => { const [u, v] = this.spot(a.n, c), du = u + DX[d] * t * 2.2 - this.u, dv = v + DZ[d] * t * 2.2 - this.v, l = Math.hypot(du, dv), f = (du * fu + dv * fv) / (l || 1), w = l - 1.5 * f; if (l < 2.6 && f > .2 && w < bd) { bd = w; best = o; } };
    for (let d = 0; d < 4; d++) { const m = this.M.act(R, this.s, c, d, this.V); if (m && m.a !== 'out') test(d, { grid: this, m, d, c, label: this.label(m) }); } if (c === R.out) { const l = this.exit(); if (l) test(1, { grid: this, exit: 1, d: 1, c, label: l }); } return best;
  }
  use(t, ctl) {
    if (t.fin) return this.finish(t, ctl); if (t.exit) return this.solved(ctl); const m = t.m; if (m.no) { this.ev('bad', this.why(m)); const o = this.rooms[this.n].things.get(m.at); if (o) { const p = o.position.clone(), s = turned(this.n) ? -1 : 1; this.move(o, p, .22, null, p.clone().add(new THREE.Vector3(DX[t.d] * s * .08, 0, DZ[t.d] * s * .08))); } return; }
    this.past.push(this.s); if (this.past.length > 300) this.past.shift(); this.s = m.s; this.look(); this.tip = null; const o = this.rooms[this.n], g = o.things.get(m.at), to = c => { const [u, v] = this.spot(this.n, c); return new THREE.Vector3(u, 0, v); };
    if (m.a === 'push') { o.things.delete(m.at); this.ev('push', m); if (!m.sunk) o.things.set(m.end, g); this.move(g, to(m.end), .16 + m.n * (this.glide || .3), () => { if (m.sunk) { this.ev('splash', this.world(...this.spot(this.n, m.end), .2)); const e = to(m.end); e.y = -2.1; this.move(g, e, .35, () => { o.g.remove(g); }); const s = o.slabs.get(m.end); s.visible = true; this.move(s, to(m.end), .35, null, to(m.end).setY(-.6)); } else this.ev('stop', m); }); }
    else this.deed(m, o, g, to, ctl); this.store(); this.idle = calm(this.idle, this.told); this.ask();
  }
  // undo the last thing done, or put the whole room back
  undo(ctl) { if (this.room !== this.n || this.n >= END || this.busy > 0 || this.riding) return; const s = this.past.pop(); if (!s) return this.ev('bad', 'There is nothing to take back yet.'); this.put(s, ctl); this.ev('undo'); }
  again(ctl) { if (this.room !== this.n || this.n >= END || this.busy > 0 || this.riding) return; if (this.M.key(this.s) === this.M.key(this.fresh())) return this.ev('bad', 'This room is already just as you found it.'); this.past.push(this.s); this.put(this.fresh(), ctl); this.ev('again'); }
  put(s, ctl) { const here = this.cell(); this.s = { ...s }; this.look(); const F = flood(this.M, this.R[this.n], this.s); this.tip = null; if (F.includes(here) && this.fits(here)) this.s.p = here; else { const [u, v] = this.spot(this.n, s.p), p = this.world(u, v, .02 + this.rise(s.p)); ctl.pos.copy(p); ctl.vel.set(0, 0, 0); } this.lay(this.n); this.store(); this.ask(); }
  fits() { return true; }
  rise() { return 0; } // how high the floor is on a square
  solved() { const n = this.n; this.n++; this.past = []; this.idle = this.told = 0; this.tip = null; this.sky = false; this.lay(n); for (const m of this.rooms[n].slabs.values()) this.move(m, m.position.clone(), .8, null, m.position.clone().setY(-1)); this.s = this.fresh(); this.look(); this.store(); this.ev('solved', n); }
  // --- hints
  ask() { this.asked++; if (this.told < 3 || this.n >= END) return; try { this.wk ||= Object.assign(new Worker(new URL('./gridhint.js', import.meta.url), { type: 'module' }), { onmessage: e => { if (e.data.id !== this.asked) return; this.tip = e.data; if (e.data.len === -1 && sparkles()) this.ev('stuck'); } }); this.wk.postMessage({ id: this.asked, kind: this.key, n: this.n, s: this.s }); } catch { /* hints are a luxury */ } }
  hears() { return false; } // is there a song here to listen to?
  // --- looking down from above
  spy() { if (this.room >= 0 && this.room < END) { this.sky = !this.sky; this.ev('sky', this.sky); return true; } return false; }
  upYaw() { return this.G.rot + (turned(this.room) ? 0 : Math.PI); }
  view(cam) { const n = this.room; if (n < 0 || n >= END) return; const [a, b] = spot(this.G, n, 4, 3.5), w = this.world(a, b), hx = 9 * 1.1 + .5, hz = 8 * 1.1 + 1.6, t = Math.tan(cam.fov * Math.PI / 360), d = Math.max(hz / t, hx / (t * cam.aspect)), y = this.upYaw(); cam.near = Math.max(.12, d - 3.4); cam.updateProjectionMatrix(); cam.position.set(w.x, this.F + d, w.z); cam.up.set(Math.sin(y), 0, Math.cos(y)); cam.lookAt(w.x, this.F, w.z); cam.up.set(0, 1, 0); }
  // --- walls that depend on the puzzle. Each square is either open or shut, whatever its size: no jumping or squeezing past
  shape(n, x, z) { if (x < 0 || z < 0 || x > 8 || z > 7) return 0; const c = z * 9 + x, q = this.R[n].g[c]; if (n !== this.n) return '#F<>^v-+'.includes(q) ? 1 : q === 'n' ? 3 : 0; if (this.M.walk(this.R[n], this.s, c, this.V)) return q === 'n' ? 3 : q === 'm' ? 2 : 0; return this.s.x && this.V.wind?.[c] && !this.V[c] ? 0 : 1; }
  solve(p, r, h, wall) {
    if (!this.g.visible || !this.built || p.y > this.F + 7 || p.y < this.F - 3) return; const [u, v] = gridLocal(this.G, p.x, p.z), a = place(this.G, u, v), L = [u, v]; let hit = false; const cs = Math.cos(this.G.rot), sn = Math.sin(this.G.rot), out = q => { if (!q) return; L[0] += q[0] * q[2]; L[1] += q[1] * q[2]; hit = true; wall(q[0] * cs + q[1] * sn, 0, -q[0] * sn + q[1] * cs, 1); };
    this.gates.forEach((g, i) => { if (this.gy[i] > .75) return; if (Math.abs(L[0] - g.u) < 3 && Math.abs(L[1] - g.v) < 3) out(box(L, g.u, g.v, g.side ? .22 : 1.2, g.side ? 1.2 : .22, r)); });
    if (a.n >= 0 && a.n < END) { const n = a.n, X = Math.round(a.x), Z = Math.round(a.z); for (let pass = 0; pass < 2; pass++) for (const [i, j] of [[0, 0], [0, -1], [1, 0], [0, 1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const s = this.shape(n, X + i, Z + j); if (!s) continue; const [cu, cv] = spot(this.G, n, X + i, Z + j); if (s === 1) { if (!(i || j)) { if (n === this.n) { const b = this.spot(n, this.s.p); L[0] = b[0]; L[1] = b[1]; hit = true; } continue; } out(box(L, cu, cv, HALF, HALF, r)); } else for (const e of [-1, 1]) for (const f of [-1, 1]) out(s === 2 ? box(L, cu + e * .72, cv + f * .72, .38, .38, r) : box(L, cu + e * .92, cv + f * .92, .18, .18, r)); }
      if (n === this.n && this.shut()) { const [bu, bv] = spot(this.G, n, -1, this.R[n].enter); out(box(L, bu, bv, HALF, 1.2, r)); } // the way in stays shut to anyone who is not themselves
      const y = this.ground(n, L[0], L[1]); if (y !== null && p.y < y + .02 && p.y > y - 1.6) { p.y = y; this.phys.c.ground = true; } }
    this.solid?.(L, r, out, a); if (hit) { const [x, z] = gridWorld(this.G, L[0], L[1]); p.x = x; p.z = z; }
  }
  shut() { return false; }
  ground(n, u, v) { const a = place(this.G, u, v); if (a.n !== n) return null; const x = Math.round(a.x), z = Math.round(a.z), c = z * 9 + x; if (x < 0 || z < 0 || x > 8 || z > 7 || !'~P'.includes(this.R[n].g[c])) return null; if (n !== this.n || this.s.f.includes(c)) return this.F; let e = 1; for (let d = 0; d < 4; d++) { const i = x + DX[d], j = z + DZ[d]; if (i < 0 || j < 0 || i > 8 || j > 7 || !'~P'.includes(this.R[n].g[j * 9 + i]) || this.s.f.includes(j * 9 + i)) e = Math.min(e, .5 - (a.x - x) * DX[d] - (a.z - z) * DZ[d]); } return this.F - .55 * clamp((e - .3) / .18); }
  floor(x, y, z) { if (!this.g.visible || Math.abs(y - this.F) > 6) return -1e3; const [u, v] = gridLocal(this.G, x, z), a = place(this.G, u, v); return a.n >= 0 && a.n < END ? this.ground(a.n, u, v) ?? -1e3 : -1e3; }
  // how far the eye can see from o along v before something tall gets in the way
  tall(o, v, max) {
    if (!this.g.visible || !this.built || this.key === 'tide' || this.at.n < 0 || this.at.n >= END) return max; const [ou, ov] = gridLocal(this.G, o.x, o.z), c = Math.cos(this.G.rot), s = Math.sin(this.G.rot), du = v.x * c - v.z * s, dv = v.x * s + v.z * c;
    for (let t = .5; t < max; t += .2) { const a = place(this.G, ou + du * t, ov + dv * t); if (a.n < 0 || a.n >= END) break; const x = Math.round(a.x), z = Math.round(a.z); if (x < 0 || z < 0 || x > 8 || z > 7) continue; if (o.y + v.y * t - this.F < this.top(a.n, z * 9 + x)) return Math.max(.25, t - .2); } return max;
  }
  // how high the sparkle floats over a square. Close by it comes down to just over her head, or it would be off the top of the screen
  aloft(c, u, v) { const h = this.key === 'tide' ? 3.7 : Math.max(2.1, this.top(this.n, c) + .5), near = this.sky ? 0 : clamp((8 - Math.hypot(u - this.u, v - this.v)) / 3.5); return h + (Math.min(h, this.p.y - this.F + 2.3 * Math.max(.8, this.size)) - h) * near; }
  top(n, c) { const q = this.R[n].g[c], w = this.key === 'witch'; if (q === '#') return w ? 2 : 2.75; if (w && '-+'.includes(q)) return 1.6; if ('<>^v'.includes(q)) return 2.4; if (n !== this.n) return 0; const v = this.V[c]; return w ? v === 4 || v === 5 ? 1.7 : v === 7 ? 1.8 : 0 : this.key === 'ice' && v >= 4 ? 1.6 : 0; }
  ray(o, v, max) { // shut gates block the view
    if (!this.g.visible || !this.built || o.y > this.F + 9 || o.y < this.F - 1) return max; const [ou, ov] = gridLocal(this.G, o.x, o.z), c = Math.cos(this.G.rot), s = Math.sin(this.G.rot), du = v.x * c - v.z * s, dv = v.x * s + v.z * c; this.gates.forEach((g, i) => { if (this.gy[i] > .75) return; const A = g.side ? du : dv, a = g.side ? ou - g.u : ov - g.v; if (Math.abs(A) < 1e-4) return; const t = -(a - Math.sign(a) * .18) / A; if (t < 0 || t > max) return; const w = g.side ? ov + dv * t - g.v : ou + du * t - g.u, y = o.y + v.y * t - this.F; if (Math.abs(w) < 1.15 && y > 0 && y < 3.1) max = t; });
    return this.tall(o, v, max); }
  update(dt, t, p, play, tgt, ctl) {
    this.p = p; const [u, v] = gridLocal(this.G, p.x, p.z), vis = u > -34 && u < 132 && v > -26 && v < 56; this.g.visible = vis; if (!vis) { this.room = -1; this.at = { n: -1, x: 0, z: 0 }; this.sky = false; this.size = 1; return; } if (!this.built) this.build();
    this.at = this.find(p); const n = this.n, r = this.at.n; this.busy = Math.max(0, this.busy - dt); for (const w of this.tw) { w.t += dt; const k = clamp(w.t / w.dur), e = k * k * (3 - 2 * k); w.o.position.lerpVectors(w.from, w.to, e); w.step?.(e); } const done = this.tw.filter(w => w.t >= w.dur); this.tw = this.tw.filter(w => w.t < w.dur); for (const w of done) w.done?.();
    if (r !== this.room) { const was = this.room; this.room = r; if (r >= END || r < 0) this.sky = false; if (n < END && r === n) { const i = this.R[n].enter * 9, F = flood(this.M, this.R[n], this.s); if (was !== -2 && !F.includes(this.cell())) { if (this.V[i] || (this.V.wind?.[i] && this.s.x)) { this.s = this.fresh(); this.past = []; } this.s.p = i; this.back?.(); this.look(); if (this.rooms[n]) this.lay(n); } } if (play && r >= 0 && !this.shown[r] && (r >= n || r === END)) { this.shown[r] = 1; this.ev('room', r); } }
    this.rooms.forEach((o, i) => { if (o) o.g.visible = Math.abs(i - r) < 2 || i === n && this.u > this.G.hall - 8; }); if (r >= 0 && r < END) { this.open(r); if (n < END && r === n - 1) this.open(n); } else if (u > this.G.hall - 10 && r < 0 && n < END) this.open(0);
    if (r === n && n < END && !this.riding) { const c = this.cell(); if (this.V[c] !== 1 && c !== this.s.p) { if (this.M.walk(this.R[n], this.s, c, this.V)) this.s.p = c; else if (this.s.x && this.V.wind?.[c]) { this.past.push(this.s); this.s = { ...this.s, x: 0, p: c }; this.look(); this.store(); this.ev('out'); this.ask(); } } }
    this.gates.forEach((g, i) => { this.gy[i] = damp(this.gy[i], i < END ? i < n ? 1 : 0 : n >= END ? 1 : 0, 3, dt); this.swing(g, this.gy[i]); }); this.dark.visible = this.sky; if (this.sky) this.dark.position.set(u, -1.6, v);
    const on = tgt?.grid === this && !tgt.fin && r < END; this.mark.visible = on; this.arrow.visible = false; if (on) { const [cu, cv] = this.spot(r, tgt.c), s = turned(r) ? -1 : 1, d = tgt.d; this.mark.position.set(cu + DX[d] * s * 2.2, .03 + this.rise(tgt.c), cv + DZ[d] * s * 2.2); if (tgt.m && ['push', 'ride'].includes(tgt.m.a) && !tgt.m.no) { this.arrow.visible = true; const f = 3.75 + Math.sin(t * 5) * .1; this.arrow.position.set(cu + DX[d] * s * f, .5 + this.rise(tgt.c), cv + DZ[d] * s * f); this.arrow.rotation.y = Math.atan2(DX[d] * s, DZ[d] * s); } }
    this.spark.visible = false; if (this.told > 2 && sparkles() && r === n && n < END && this.tip?.step && !this.busy) { const [su, sv] = this.spot(n, this.tip.step.at); twinkle(this.spark, su, this.aloft(this.tip.step.at, su, sv), sv, t, this.sky ? 2.3 : 1); } else if (this.told > 2 && sparkles() && r === n && n < END && this.tip?.len === 0) { const g = this.gates[n]; twinkle(this.spark, g.u, 1.9, g.v, t, this.sky ? 2.3 : 1); }
    if (play && r === n && n < END && this.told < 3) { if (nudge(this, dt) >= 0) { this.ev('hint', this.told < 3 ? this.R[n].hint[this.told - 1] : 'I can see a sparkle! Try the thing it is floating over.'); if (this.told === 3) this.ask(); } }
    this.live(dt, t, p, ctl);
  }
}
