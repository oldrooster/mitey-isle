// The Heart of the Labyrinth: six hollows round the obelisk, and Captain Quandary, who has been standing under it all along.
// Put a keepsake in every hollow and he comes up. His mouth is the way into the Quarry.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { meshFrom } from '../player/mitey.js';
import { GRIDS, TUNNELS } from './layout.js';
import { PIECES, KEEPS } from './story.js';
import { keepsake, pedestal } from './keepsakes.js';
import { obelisk, C, TAU } from './sites/common.js';
import { save } from '../core/settings.js';
import { damp, clamp, smooth } from '../core/noise.js';
const G = GRIDS.find(g => g.id === 'quarry'), WAY = TUNNELS.find(t => t.id === 'quarry'), CX = G.x, CZ = G.z - 5, Y = G.y, UP = 15.7, HATY = 13.1;
const SPOTS = [40, 82, 124, -124, -82, -40].map((a, i) => { const t = a * Math.PI / 180; return { id: PIECES[i], x: Math.sin(t) * 12.4, z: Math.cos(t) * 12.4, a: t }; });
export const SHOW = 31; // seconds
const LINES = [[16.4, 'WHO... has answered my SIX riddles?'], [20.4, 'Ha! A small one! The small ones always see what the big ones miss.'], [24.4, 'Then come in, Captain. I have kept my BEST riddle for last.']];
const ease = k => k * k * (3 - 2 * k), at = (t, a, b) => ease(clamp((t - a) / (b - a)));
const qmark = (k, x, y, z, s, o) => { k.push(x, y, z, 0, 0, 0, s); const p = []; for (let i = 0; i <= 9; i++) { const a = -2.6 + i / 9 * 4.1; p.push([Math.sin(a) * .5, .5 + Math.cos(a) * .5, 0]); } k.tube([...p, [.06, -.12, 0], [0, -.42, 0]], .13, 6, o).sphere(0, -.8, 0, .17, { seg: 8, ...o }); k.pop(); };
export class Captain {
  constructor(scene, phys, mats, ev) { this.phys = phys; this.mats = mats; this.ev = ev; this.g = new THREE.Group(); this.g.position.set(CX, Y, CZ); this.g.visible = false; scene.add(this.g); phys.puzzles.push(this); this.t = -1; this.up = save.risen ? 1 : 0; this.jaw = this.up; this.lid = this.up; this.far = new THREE.Vector3(); this.drop = {}; WAY.shut = !save.risen; }
  get showing() { return this.t >= 0; }
  mk(f, dim = 0) { const k = new Kit({ seed: 9, solid: false }); k.dim = dim; f(k); return meshFrom(k.done(false), this.mats); }
  build() {
    this.built = true; const add = (f, to = this.g) => { const m = this.mk(f); to.add(m); return m; };
    this.stone = add(k => obelisk(k, 0, 0, 0, 27, 5.4, 0x8fa3ad, { cap: C.gold, glyph: 0x7fe8f5, glow: .9 }));
    add(k => { for (const s of SPOTS) { k.push(s.x, 0, s.z, s.a); pedestal(k, s.id, KEEPS[s.id].color); k.pop(); } k.mat('paint', C.gold); for (const [r, w] of [[10.6, .16], [8.2, .1]]) k.lathe(0, .02, 0, [[r, 0], [r + w, .03]], 56, { open: true, gloss: 1, glow: .1 }); for (const s of SPOTS) k.push(0, .03, 0, s.a).box(0, 0, 9.4, .14, .03, 2.2, { bev: 0, gloss: 1, glow: .1 }).pop(); });
    this.keeps = SPOTS.map(s => { const m = add(k => keepsake(k, s.id)); m.scale.setScalar(1.5); return m; });
    this.rays = SPOTS.map(s => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: KEEPS[s.id].color, transparent: true, opacity: .4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })); this.g.add(m); return m; });
    this.sky = new THREE.Mesh(this.rays[0].geometry, this.rays[0].material.clone()); this.sky.material.color.set(0xfff0b0); this.g.add(this.sky);
    this.head = new THREE.Group(); this.g.add(this.head); add(k => this.face(k), this.head); this.chin = add(k => this.teeth(k), this.head);
    this.eyes = add(k => { for (const a of [-1, 1]) { k.push(a * 2.75, 9.1, 5.42); k.mat('paint', 0xfff3c0).sphere(0, 0, 0, .98, { s: [1.15, .92, .4], seg: 14, glow: .85 }); k.color(0x2f9ab0).sphere(0, -.04, .3, .5, { s: [1, 1, .4], seg: 12, glow: .7 }); k.color(0x14202c).sphere(0, -.04, .44, .26, { s: [1, 1, .4], seg: 9, glow: .1 }); k.color(0xffffff).sphere(.14, .13, .53, .09, { seg: 6, glow: 1 }); k.pop(); } }, this.head);
    this.lids = [-1, 1].map(a => { const m = add(k => k.mat('stone', 0x9dabac).sphere(0, 0, 0, 1.16, { s: [1.12, .98, .56], seg: 14 }).box(0, -.86, .2, 2.2, .16, .5, { bev: .05 }), this.head); m.position.set(a * 2.75, 9.1, 5.46); return m; });
    this.brows = [-1, 1].map(a => { const m = add(k => { k.mat('stone', 0xd8d0ba); k.tube([[-1.6, -.3, 0], [-.6, .22, .2], [.6, .3, .2], [1.75, -.1, -.1]].map(p => [p[0] * a, p[1], p[2]]), e => .46 - Math.abs(e - .45) * .4, 7); }, this.head); m.position.set(a * 2.9, 10.65, 5.8); return m; });
    this.tache = [-1, 1].map(a => { const m = add(k => { k.mat('stone', 0xdcd4be); k.tube([[0, 0, 0], [1.3, .1, .35], [2.7, -.35, .3], [4.1, -.1, .05], [4.95, .9, -.2], [4.6, 1.9, -.2], [3.8, 1.9, 0], [3.75, 1.25, .1]].map(p => [p[0] * a, p[1], p[2]]), e => .74 - e * .5, 9); }, this.head); m.position.set(0, 5.35, 6.1); return m; });
  }
  // a stone portrait, twelve metres across, hollow where the stairs go down
  face(k) {
    const S = 0xa9b4b2, D = 0x93a0a2; k.mat('stone', S); for (const a of [-1, 1]) { k.box(a * 4.35, -1, -.2, 3.9, 6.6, 11.2, { bev: .5, ao: .2, vary: .06 }).sphere(a * 4.3, 4.4, 4.2, 1.9, { s: [1, .85, .8], seg: 12 }); k.sphere(a * 6.5, 8, -.4, 1.35, { s: [.45, 1.25, 1], seg: 10 }); k.color(D).sphere(a * 6.85, 7.95, -.2, .8, { s: [.35, 1.2, .9], seg: 9 }); k.color(S); }
    k.box(0, 4.35, -.3, 12.3, 8.6, 11, { bev: .7, ao: 0, vary: .06 }); k.box(0, -.3, -5.4, 11.6, 9.6, .9, { bev: .2 }); // the back of his head, down to the ground to hide the stairs
    k.mat('stone', 0xb8c0ba).box(0, 5.3, 5.7, 1.9, 1.3, 2.1, { bev: .5 }).push(0, 6.1, 5.2, 0, -.2).box(0, 0, .3, 1.35, 4.1, 1.5, { taper: .72, bev: .4 }).pop(); for (const a of [-1, 1]) k.sphere(a * .85, 5.8, 5.9, .62, { seg: 9 });
    k.mat('paint', 0x3c4650); for (const a of [-1, 1]) k.sphere(a * 2.75, 9.1, 5.1, 1.35, { s: [1.1, .95, .3], seg: 14 }); // eye sockets
    k.mat('paint', 0x16121c); k.box(0, 4.42, 1.6, 4.4, .1, 6, { bev: 0 });
    k.mat('stone', 0xd8d0ba); for (const a of [-1, 1]) for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) k.sphere(a * (2.95 + j * 1.35 + (i % 2) * .35), .35 + i * .86, 5.3 - j * .3, .82, { s: [1, .95, .8], seg: 8 }); // his beard, either side of the door
    for (const a of [-1, 1]) for (let i = 0; i < 6; i++) k.sphere(a * 6.1, 1 + i * 1.05, -1.4 - (i % 2) * .9, 1.15, { s: [.6, .95, 1], seg: 8 }).sphere(a * 5.9, 1.2 + i * 1.05, -4, 1.1, { s: [.7, .95, 1], seg: 8 });
    const g = { gloss: 1, glow: .14 }; k.mat('paint', C.gold).lathe(2.75, 9.1, 5.62, [[1.42, 0], [1.62, .08], [1.62, .22], [1.42, .3]], 26, { rx: Math.PI / 2, open: true, ...g }).tube([[4.2, 8.5, 5.8], [5.4, 7, 5.6], [6.3, 5.6, 4], [6.6, 6.6, 1]], .09, 5, g); { const p = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU; p.push([-6.75, 5.6 + Math.cos(a) * .85, -.2 + Math.sin(a) * .85]); } k.tube(p, .16, 6, g); } // monocle, chain and earring
    // the hat
    k.mat('stone', 0x54707e); const lift = a => .5 - .5 * Math.cos(3 * a + Math.PI), R = 10.2; for (const [y, flip] of [[0, 0], [-.55, 1]]) k.grid((u, v) => { const a = (flip ? 1 - u : u) * TAU, r = 5 + v * (R - 5 - lift(a) * 3.1), t = Math.max(0, v - .25) / .75; return [Math.sin(a) * r, HATY - .2 + y + t * t * lift(a) * 4.2 + t * .25, Math.cos(a) * r]; }, 48, 6, {}); k.lathe(0, HATY - .9, 0, [[6.3, 0], [6.2, .8], [5.9, 2.2], [5.2, 3.1]], 20, {});
    { const p = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, r = R - lift(a) * 3.1; p.push([Math.sin(a) * r, HATY + .05 + lift(a) * 4.2 - .2, Math.cos(a) * r]); } k.mat('paint', C.gold).tube(p, .26, 6, g); } k.mat('stone', 0xe8e0c8); k.push(0, HATY + .6, 0); k.pop();
    qmark(k, 0, 12.75, 6.55, 1.25, { gloss: 1, glow: .3 }); k.mat('leaves', 0x3fa89a); for (let i = 0; i < 9; i++) { const a = i / 8; k.push(-6.2 - a * 2.6, HATY + 2.4 + Math.sin(a * 2.4) * 3.4, -1.6 - a * 2.4, -.7, -.3 - a * 1.4, .3).box(0, 0, 0, 1.6 - a * .8, 1.7, .16, { bev: .06, taper: .6 }).pop(); }
    k.mat('leaves', 0x6fa04a); for (const [x, y, z, r] of [[-5.4, 12.6, 4.2, .9], [5.9, 5.9, 2, .8], [3.6, 12.5, 5.4, .6], [-6.2, 3, 3.6, .8]]) k.leafy(x, y, z, r, 14, { leaf: .35 });
  }
  teeth(k) { k.mat('paint', 0x16121c).box(0, 0, 4.35, 4.4, 4.55, .2, { bev: 0 }); k.mat('stone', 0xb8c0ba).box(0, 0, 5.1, 4.4, 4.5, .55, { bev: .1 }); k.mat('paint', 0xf6ecd4); for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) k.box(-1.6 + i * .8, .55 + j * 1.75, 5.42, .74, 1.7, .22, { bev: .1, color: i === 1 && j ? C.gold : 0xf6ecd4 }); }
  // --- the six hollows
  placed(id) { return save.ring.includes(id); }
  near(p, yaw) {
    if (!this.built || !this.g.visible || this.showing || save.risen) return null; const x = p.x - CX, z = p.z - CZ; if (Math.abs(p.y - Y) > 2) return null; let b = null, bd = 2.3; SPOTS.forEach((s, i) => { if (this.placed(s.id)) return; const dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz), f = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / (d || 1); if (d < bd && f > .1) { bd = d; b = { ring: i, label: save.pieces.includes(s.id) ? `put ${KEEPS[s.id].name} in its place` : 'look at the hollow' }; } }); return b;
  }
  use(t, ctl) { const s = SPOTS[t.ring]; if (!save.pieces.includes(s.id)) return this.ev('hollow', KEEPS[s.id].hollow); save.ring.push(s.id); this.drop[s.id] = 0; this.ev('place', { n: save.ring.length, id: s.id, at: this.world(s.x, 1.4, s.z) }); if (save.ring.length === SPOTS.length) { this.t = -1.6; this.start = 1; void ctl; } }
  world(x, y, z) { return new THREE.Vector3(CX + x, Y + y, CZ + z); }
  // --- the show
  begin(ctl) { this.t = 0; this.start = 0; this.said = 0; this.quake = 0; const p = this.world(0, .05, 14.2); ctl.teleport(p.x, p.y, p.z, Math.PI); this.ev('begin'); }
  finish(ctl) { this.t = -1; save.risen = true; WAY.shut = false; this.up = this.jaw = this.lid = 1; const p = this.world(0, .05, 12.5); ctl.teleport(p.x, p.y, p.z, Math.PI); this.ev('end'); }
  forget() { save.risen = false; save.ring = []; WAY.shut = true; this.up = this.jaw = this.lid = 0; this.t = -1; }
  view(cam) { // where the camera is while he wakes up
    const t = this.t, K = [[0, [9, 5, 19], [0, 5, 0]], [4, [-3, 3.2, 21], [0, 15, 0]], [6, [-15, 1.7, 15], [0, 2.5, 0]], [9, [-8.5, 6.5, 25], [0, 9, 0]], [14, [14, 9, 34], [0, 15, 0]], [16, [3, 7, 21], [0, 8.6, 0]], [24, [-3.5, 7.6, 18.5], [0, 8.2, 0]], [26.6, [0, 3, 20], [0, 5, 0]], [28, [40, 34, 78], [0, 16, 0]], [31, [52, 46, 92], [0, 18, 0]]];
    let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const [t0, a, b] = K[i], [t1, c, d] = K[i + 1], e = ease(clamp((t - t0) / (t1 - t0))), L = (p, q) => p.map((v, j) => v + (q[j] - v) * e), P = L(a, c), Q = L(b, d), s = this.shake * .16; cam.position.set(CX + P[0] + Math.sin(t * 41) * s, Y + P[1] + Math.sin(t * 53) * s, CZ + P[2]); cam.up.set(0, 1, 0); cam.lookAt(CX + Q[0], Y + Q[1], CZ + Q[2]); if (cam.fov !== 60) { cam.fov = 60; cam.updateProjectionMatrix(); }
  }
  get gloom() { const t = this.t; return t < 0 ? 0 : Math.min(at(t, 1, 5), 1 - at(t, 27, 30.5)); }
  // --- getting in the way
  solve(p, r, h, wall) {
    if (!this.g.visible) return; let x = p.x - CX, z = p.z - CZ; if (Math.abs(x) > 16 || Math.abs(z) > 16 || p.y > Y + 50 || p.y < Y - 1.5) return; const push = (nx, nz, d) => { x += nx * d; z += nz * d; wall(nx, 0, nz, 1); }, block = (x0, x1, z0, z1) => { const a = x - x0 + r, b = x1 + r - x, c = z - z0 + r, d = z1 + r - z, m = Math.min(a, b, c, d); if (m <= 0) return; if (m === a) push(-1, 0, a); else if (m === b) push(1, 0, b); else if (m === c) push(0, -1, c); else push(0, 1, d); };
    if (p.y < Y + 2.2) for (const s of SPOTS) { const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz); if (d < .72 + r && d > 1e-4) push(dx / d, dz / d, .72 + r - d); }
    if (!this.up) block(-5.1, 5.1, -5.1, 5.1); else { const top = HATY + .4; if (p.y > Y + top - 1.4) { const d = Math.hypot(x, z); if (p.y > Y + UP - 1) block(-5.1, 5.1, -5.1, 5.1); if (d < 9 && p.y < Y + top) { p.y = Y + top; this.phys.c.ground = true; } } else if (!(this.jaw > .9 && this.phys.c.tunnel?.t === WAY && Math.abs(x) < 2.3)) { if (this.jaw > .9 && Math.abs(x) < 1.75) { if (z > -6 && z < 5) block(-6.4, 6.4, -6, 3.4); } else block(-6.4, 6.4, -6, 5.6); } }
    p.x = CX + x; p.z = CZ + z;
  }
  floor(x, y, z) { return this.up && this.g.visible && y > Y + HATY - .5 && Math.hypot(x - CX, z - CZ) < 9 ? Y + HATY + .4 : -1e3; }
  ray(o, v, max) {
    if (!this.g.visible || this.phys.inTunnel(o)?.t === WAY) return max; const lo = this.up ? [-6.4, 0, -6] : [-5, 0, -5], hi = this.up ? [6.4, HATY + 3, 5.8] : [5, 26, 5], q = [o.x - CX, o.y - Y, o.z - CZ], d = [v.x, v.y, v.z]; let a = 0, b = max; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-5) { if (q[i] < lo[i] || q[i] > hi[i]) return max; continue; } const s = (lo[i] - q[i]) / d[i], e = (hi[i] - q[i]) / d[i]; a = Math.max(a, Math.min(s, e)); b = Math.min(b, Math.max(s, e)); } return a < b && a > 0 ? Math.min(max, a) : max;
  }
  update(dt, time, p, ctl, far, sealed) {
    const d = Math.hypot(p.x - CX, p.z - CZ); this.g.visible = d < far && !sealed; if (!this.g.visible && !this.showing) return; if (!this.built) this.build(); if (this.start && (this.t += dt) >= 0) this.begin(ctl); this.shake = 0;
    if (this.showing && !this.start) { const t = this.t += dt; this.up = at(t, 6, 14.2); this.lid = at(t, 15.2, 16); this.jaw = at(t, 26, 28); this.shake = Math.min(at(t, 3.4, 5), 1 - at(t, 13.6, 14.8)) + .8 * Math.max(0, 1 - Math.abs(t - 14.4) * 1.6); if (t > 3.4 && t < 14.4 && (this.quake -= dt) < 0) { this.quake = .7; this.ev('quake', this.world(0, .3, 0)); } if (t > 14.3 && this.was < 14.3) this.ev('thud', this.world(0, .3, 0)); if (t > 15.2 && this.was < 15.2) this.ev('eyes'); if (t > 26 && this.was < 26) this.ev('jaw'); LINES.forEach(([s, m], i) => { if (t > s && this.said === i) { this.said++; this.ev('say', m); } }); this.was = t; if (t > SHOW) this.finish(ctl); }
    const T = this.showing && !this.start ? this.t : -1, up = this.up, wob = this.shake * .07; this.stone.position.set(Math.sin(time * 47) * wob, up * UP, 0); this.head.visible = up > 0; this.head.position.set(Math.sin(time * 43) * wob, (up - 1) * UP, 0); this.chin.position.y = -4.6 * this.jaw; this.chin.visible = this.jaw < .99;
    const talk = T > 16 && T < 26.5 ? 1 : 0, breathe = Math.sin(time * 1.1) * .05; this.lids.forEach((m, i) => { const blink = Math.max(0, 1 - Math.abs((time * .23 + 0 * i) % 1 - .5) * 60); m.scale.y = 1; m.position.y = 9.1 + (this.lid - (this.lid > .9 ? blink : 0)) * 1.55; m.visible = this.lid < .99 || blink > .05; m.scale.setScalar(this.lid < .5 ? 1 : 1); }); this.brows.forEach((m, i) => { m.position.y = 10.65 + breathe + talk * (.35 + .3 * Math.sin(time * 3 + i * 2.2)) + at(T, 15, 16) * .3 * (T > 0 ? 1 : 0); m.rotation.z = (i ? 1 : -1) * talk * .12 * Math.sin(time * 2.3 + i); }); this.tache.forEach((m, i) => { m.rotation.z = (i ? 1 : -1) * (talk * .09 * Math.sin(time * 13) + breathe * .5); });
    this.keeps.forEach((m, i) => { const s = SPOTS[i], on = this.placed(s.id) || save.risen; m.visible = on && !(save.risen && 0); if (!on) return; const k = this.drop[s.id] = Math.min(1, (this.drop[s.id] ?? 1) + dt * 1.3), fly = T > 0 ? at(T, 1, 4) * (1 - at(T, 12, 15)) : 0, a = s.a + fly * T * 1.4, r = 12.4 - fly * 5; m.position.set(Math.sin(a) * r, 1.62 + (1 - ease(k)) * 1.6 + Math.sin(time * 1.7 + i) * .06 + fly * (5 + Math.sin(T * 2 + i) * 1.2), Math.cos(a) * r); m.rotation.y = s.a + time * .7; });
    this.rays.forEach((m, i) => { const s = SPOTS[i], on = this.placed(s.id) && !save.risen, k = this.drop[s.id] ?? 1; m.visible = on; if (!on) return; const join = T > 0 ? at(T, 1.5, 4) : 0, h = 40 * ease(k), tx = -s.x * join, tz = -s.z * join, ty = h * (1 - join) + (26 + up * UP) * join, l = Math.hypot(tx, tz, ty); m.position.set(s.x, 1.3, s.z); m.scale.set(.16 + join * .2, l, .16 + join * .2); m.quaternion.setFromUnitVectors(UPV, V.set(tx, ty, tz).normalize()); m.material.opacity = (.17 + .04 * Math.sin(time * 3 + i) + join * .14) * (T > 0 ? 1 - at(T, 14, 16) : 1); });
    this.sky.visible = T > 14 || save.risen; this.sky.position.set(0, 25.5 + UP, 0); const w = T > 0 ? at(T, 14.3, 15.5) : 1; this.sky.scale.set(.5 + w * .5, 180, .5 + w * .5); this.sky.material.opacity = w * (T > 0 ? .4 : .13) + .03 * Math.sin(time * 2);
  }
}
const UPV = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(); void damp; void smooth;
