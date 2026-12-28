// Mitey's movement: run, jump, climb, glide, swim, dive and sail.
import * as THREE from 'three';
import { clamp, damp, angDiff } from '../core/noise.js';
import { waveHeight } from '../world/water.js';
import { W, UPDRAFTS } from '../world/layout.js';
const v = new THREE.Vector3(), mv = new THREE.Vector3(), up = new THREE.Vector3(), rt = new THREE.Vector3(), prev = new THREE.Vector3();
void W;
export class Controller {
  constructor(world, phys, boat, events) { this.w = world; this.ph = phys; this.boat = boat; this.ev = events; this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.mode = 'air'; this.coyote = 0; this.push = 0; this.lost = 0; this.wn = new THREE.Vector3(0, 0, 1); this.turn = 0; this.speed = 0; this.cx = this.cy = 0; this.buffer = 0; this.stepT = 0; this.air = 0; this.noClimb = 0; this.surface = 'grass'; this.size = 1; }
  teleport(x, y, z, yaw) { if (this.mode === 'sail') this.boat.speed = 0; this.pos.set(x, y, z); this.vel.set(0, 0, 0); this.mode = 'air'; if (yaw !== undefined) this.yaw = yaw; this.air = 0; this.push = 0; }
  nearBoat() { return this.mode !== 'sail' && this.mode !== 'ride' && this.pos.distanceTo(this.boat.pos) < 7.5 && Math.abs(this.pos.y - this.boat.pos.y) < 4; }
  update(dt, t, inp, camYaw, camPitch) {
    dt = Math.min(dt, .05); const p = this.pos, V = this.vel, m = inp.move, mag = Math.min(1, Math.hypot(m.x, m.y)), wl0 = this.w.waterLevel(p.x, p.z), hgt = this.w.height(p.x, p.z), tun = this.ph.inTunnel(p), wl = wl0 + waveHeight(p.x, p.z, t, wl0 - hgt) * (wl0 ? 0 : 1); this.wl = wl; const s = Math.sin(camYaw), c = Math.cos(camYaw); mv.set(m.x * -c + m.y * s, 0, m.x * s + m.y * c); if (inp.jump) this.buffer = .14; else this.buffer -= dt; this.noClimb -= dt;
    if (this.mode === 'sail') { const b = this.boat; b.update(dt, t, m.y, m.x, inp.sprint); b.helm(p); this.yaw = b.yaw; this.speed = b.speed; this.turn = b.turn; if (inp.action || inp.jump) { const e = b.exit(this.ph); if (e) { p.copy(e); V.set(0, 0, 0); this.mode = 'ground'; } else { V.set(Math.cos(b.yaw) * 4, 5, -Math.sin(b.yaw) * 4); p.y += .6; this.mode = 'air'; this.air = 0; } b.speed *= .3; this.ev('disembark'); } return; }
    if (this.mode === 'ride') { this.turn = 0; if (inp.jump) this.ev('hop'); return; } // the cart does the driving
    if (inp.action && this.nearBoat()) { this.mode = 'sail'; this.boat.speed = 0; this.ev('board'); return; }
    const deep = !tun && hgt < wl - 1.05;
    if (this.mode !== 'swim' && this.mode !== 'dive' && !tun && p.y < wl - 1.08 && deep) { this.ev('splash', Math.abs(V.y)); this.mode = V.y < -11 ? 'dive' : 'swim'; if (this.mode === 'swim') V.y *= .2; else V.y *= .45; V.x *= .5; V.z *= .5; }
    prev.copy(p);
    if (this.mode === 'swim' || this.mode === 'dive') this.water(dt, inp, mag, camYaw, camPitch, wl, hgt); else if (this.mode === 'climb') this.climb(dt, inp, m); else this.land(dt, t, inp, mag, wl);
    const dist = V.length() * dt, n = Math.min(8, Math.ceil(dist / .22) || 1); let col; let g = false, w = false; for (let i = 0; i < n; i++) { p.addScaledVector(V, dt / n); col = this.ph.resolve(p, .32 * this.size, (this.mode === 'dive' ? 1.1 : 1.55) * this.size); g ||= col.ground; w ||= col.wall; if (col.ceil && V.y > 0) V.y = 0; } this.after(dt, inp, mag, g, w, col, wl);
    const lim = 1500; p.x = clamp(p.x, -lim, lim); p.z = clamp(p.z, -lim, lim); if (!this.ph.inTunnel(p)) { const h = this.w.height(p.x, p.z); if (p.y < h - .6) { p.y = h; V.y = 0; } } if (p.y < -60) p.y = 5;
  }
  face(dt, x, z, rate = 12) { const a = Math.atan2(x, z), d = angDiff(this.yaw, a); this.turn = damp(this.turn, clamp(d * 1.4, -1, 1), 8, dt); this.yaw += d * (1 - Math.exp(-rate * dt)); }
  land(dt, t, inp, mag, wl) {
    const V = this.vel, on = this.mode === 'ground', z = this.size, max = (inp.sprint ? 11.5 : 7) * mag * (z < 1 ? .4 + .6 * z : 1); let sink = 0; const wade = clamp((wl - this.pos.y) / 1.05); if (!this.ph.inTunnel(this.pos)) sink = wade;
    if (this.mode === 'glide') {
      const pitch = clamp(inp.move.y), tgt = 10.5 + pitch * 5 + (inp.sprint ? 3 : 0) - clamp(-inp.move.y) * 4; if (mag > .1) this.face(dt, mv.x, mv.z, 2.1); else this.turn = damp(this.turn, 0, 4, dt); this.gs = damp(this.gs, tgt, 1.6, dt); V.x = damp(V.x, Math.sin(this.yaw) * this.gs, 5, dt); V.z = damp(V.z, Math.cos(this.yaw) * this.gs, 5, dt); let lift = -1.7 - pitch * 1.3 - (inp.sprint ? 1.2 : 0);
      this.draft = 0; for (const u of UPDRAFTS) { const d = Math.hypot(this.pos.x - u.x, this.pos.z - u.z); if (d < u.r && this.pos.y < u.top) { lift = 9 * (1 - (d / u.r) ** 2 * .5) * clamp((u.top - this.pos.y) / 12, .1, 1); this.draft = 1; } } V.y = damp(V.y, lift, 2.6, dt); if (this.buffer > 0 && this.air > .3) { this.buffer = 0; this.mode = 'air'; this.ev('fold'); } this.speed = Math.hypot(V.x, V.z); return;
    }
    const acc = on ? 13 : 3.4, k = 1 - sink * .55; V.x = damp(V.x, mv.x * max * k, acc, dt); V.z = damp(V.z, mv.z * max * k, acc, dt); if (mag > .06) this.face(dt, mv.x, mv.z, on ? 12 : 5); else this.turn = damp(this.turn, 0, 8, dt); this.speed = Math.hypot(V.x, V.z);
    if (this.buffer > 0 && this.coyote > 0) { V.y = (inp.sprint ? 9.4 : 8.6) * (z < 1 ? .35 + .65 * z : 1); this.mode = 'air'; this.coyote = 0; this.buffer = 0; this.air = 0; this.ev('jump'); } else if (this.buffer > 0 && !on && this.air > .16 && V.y < 5) { const f = this.pos.y - Math.max(this.ph.floor(this.pos.x, this.pos.y + .5, this.pos.z), wl); if (f > 1.7 && z === 1) { this.buffer = 0; this.mode = 'glide'; this.gs = Math.max(8, this.speed); this.air = 0; V.y = Math.max(V.y, -2); this.ev('unfurl'); return; } }
    V.y -= (V.y > 0 && !inp.jumpHeld ? 30 : 21) * dt; if (V.y < -38) V.y = -38; if (on) V.y = Math.max(V.y, -4);
  }
  after(dt, inp, mag, ground, wall, col, wl) {
    const V = this.vel, p = this.pos; if (this.mode === 'climb') { if (col.wall && !col.noclimb) { this.wn.lerp(col.wn, 1 - Math.exp(-14 * dt)).normalize(); this.lost = 0; } else this.lost += dt; if (ground && col.gn.y > .62 && (this.cy <= 0 || !wall)) { this.mode = 'ground'; V.set(0, 0, 0); this.noClimb = .25; } else if (this.lost > .1) { this.mode = 'air'; this.air = 0; this.noClimb = .3; if (this.cy > 0) { V.set(-this.wn.x * 3.4, 5.4, -this.wn.z * 3.4); this.ev('mantle'); } } return; }
    if (this.mode === 'swim' || this.mode === 'dive') { if (ground && p.y > wl - .95) { this.mode = 'ground'; V.y = 0; } return; }
    if (this.mode !== 'ground') { this.air += dt; this.fall = Math.min(this.fall || 0, V.y); } if (ground && V.y <= .5) { if (this.mode !== 'ground') { this.ev(this.mode === 'glide' ? 'fold' : 'land', -(this.fall || 0)); this.fall = 0; } this.mode = 'ground'; this.coyote = .12; V.y = -1; this.air = 0; } else if (this.mode === 'ground') { // stick to slopes and steps going down
      this.coyote -= dt; const f = this.ph.floor(p.x, p.y + .4, p.z); if (V.y <= 0 && p.y - f < .55 && p.y - f > -.3) { p.y = f; V.y = -1; this.coyote = .12; } else if (this.coyote <= 0) { this.mode = 'air'; this.air = 0; if (V.y < 0) V.y = Math.max(V.y, -1.5); } } else this.coyote -= dt;
    if (wall) { const d = V.x * col.wn.x + V.z * col.wn.z; if (d < 0) { V.x -= col.wn.x * d; V.z -= col.wn.z * d; } const l = Math.hypot(col.wn.x, col.wn.z) || 1, into = -(mv.x * col.wn.x + mv.z * col.wn.z) / l; if (into > .68 && !col.noclimb && !this.indoor && this.noClimb <= 0 && col.wn.y > -.25) this.push += dt; else this.push = 0; if (this.push > (this.mode === 'ground' ? .22 : .05)) { if (this.mode === 'glide') this.ev('fold'); this.mode = 'climb'; this.wn.copy(col.wn); this.lost = 0; this.push = 0; V.set(0, 0, 0); this.ev('climb'); } } else this.push = Math.max(0, this.push - dt);
    if (this.mode === 'ground' && this.speed > .6) { this.stepT += dt * (1.45 + this.speed * .235) * 1.64; if (this.stepT > 1) { this.stepT = 0; this.ev('step', this.speed); } }
  }
  climb(dt, inp, m) {
    const n = this.wn, V = this.vel; rt.set(-n.z, 0, n.x).normalize(); up.crossVectors(n, rt); if (up.y < 0) up.negate(); this.cx = damp(this.cx, m.x, 10, dt); this.cy = damp(this.cy, m.y, 10, dt); const sp = inp.sprint ? 5.2 : 3.3; V.copy(up).multiplyScalar(this.cy * sp).addScaledVector(rt, this.cx * sp * .8).addScaledVector(n, -2.4); this.face(dt, -n.x, -n.z, 14); this.speed = Math.hypot(this.cx, this.cy) * sp;
    if (this.buffer > 0) { this.buffer = 0; this.mode = 'air'; this.air = 0; this.coyote = 0; if (m.y > .3) { V.copy(up).multiplyScalar(8.5).addScaledVector(n, .6); this.noClimb = .28; } else { V.set(n.x * 6.5, 6.5, n.z * 6.5); this.noClimb = .5; this.yaw = Math.atan2(n.x, n.z); } this.ev('jump'); }
    if (inp.down) { this.mode = 'air'; this.noClimb = .5; V.set(n.x * 1.5, 0, n.z * 1.5); }
  }
  water(dt, inp, mag, yaw, pitch, wl, hgt) {
    const V = this.vel, p = this.pos, sp = (inp.sprint ? 6.8 : 4.2) * mag; void hgt;
    if (this.mode === 'swim') { V.x = damp(V.x, mv.x * sp, 4, dt); V.z = damp(V.z, mv.z * sp, 4, dt); const y = wl - 1.16; V.y = damp(V.y, (y - p.y) * 7, 9, dt); if (inp.down) { this.mode = 'dive'; V.y = -4; this.ev('dive'); } else if (this.buffer > 0) { this.buffer = 0; V.y = 7.6; this.mode = 'air'; this.air = 0; p.y += .15; this.ev('splash', 4); } }
    else { const pt = clamp(-pitch, -1.2, 1.2), f = inp.move.y; const vy = Math.sin(pt) * f * sp + (inp.jumpHeld ? 4.6 : 0) - (inp.down || inp.downHeld ? 4.6 : 0); const k = 1 - Math.abs(Math.sin(pt)) * .5 * Math.abs(f); V.x = damp(V.x, mv.x * sp * k, 3, dt); V.z = damp(V.z, mv.z * sp * k, 3, dt); V.y = damp(V.y, vy + (mag < .1 && !inp.downHeld ? .25 : 0), 3, dt); this.pitch = damp(this.pitch || 0, clamp(-V.y * .14, -.8, .8), 6, dt); if (p.y > wl - 1.25) { this.mode = 'swim'; this.ev('surface'); } }
    if (mag > .06) this.face(dt, mv.x, mv.z, 6); else this.turn = 0; this.speed = Math.hypot(V.x, V.z);
  }
}
