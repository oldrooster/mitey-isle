// Sailing ships: the big galleons, the wrecks, and Mitey's own sloop.
import { C, lantern, flag, rope, barrel, crate, cannon } from './common.js';
import { catmull } from '../../core/noise.js';
// Hull cross sections: u 0 (stern) .. 1 (bow), v 0 (keel) .. 1 (rail). +z is the bow.
export function hullFn(L, B, H) {
  const half = u => B / 2 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (u - .38) / .62), 2.4)), .75) * (.78 + .22 * Math.min(1, u / .3));
  const rail = u => H * (1 + .42 * Math.pow(Math.max(0, .34 - u) / .34, 1.2) + .3 * Math.pow(Math.max(0, u - .55) / .45, 2));
  const keel = u => -H * .62 + H * .7 * Math.pow(Math.max(0, u - .72) / .28, 2) + H * .12 * (1 - Math.min(1, u / .15));
  const fn = s => (u, v) => { const w = half(u), y = keel(u) + (rail(u) - keel(u)) * v, t = Math.pow(v, .42) * (1 - .1 * Math.max(0, v - .75) * 4 * .5); return [s * w * t, y, (u - .5) * L + (v > .5 ? (v - .5) * L * .06 * Math.pow(u, 3) : 0)]; };
  return { half, rail, keel, fn };
}
function sail(k, x, y, z, w, h, belly, o = {}) { // square sail hanging from a yard at y
  k.mat('planks', C.woodD).cyl(-w * .56, y, z, .1, .1, w * 1.12, 7, { rz: -Math.PI / 2, collide: false, vert: true });
  if (o.furled) { k.mat('cloth', o.color || C.sail).tube(catmull([[-w * .5, y - .1, z + .1], [-w * .25, y - .32, z + .15], [0, y - .22, z + .15], [w * .25, y - .32, z + .15], [w * .5, y - .1, z + .1]], .5), t => .18 + .06 * Math.sin(t * 25), 7, { collide: false }); return; }
  const tw = w * .92, bw = w; k.mat('cloth', o.color || C.sail).grid((u, v) => { const q = tw + (bw - tw) * v; return [(u - .5) * q, y - v * h + Math.sin(u * Math.PI) * v * h * .07, z + Math.sin(u * Math.PI) * Math.sin(Math.min(1, v * 1.1) * Math.PI * .85) * belly]; }, 8, 6, { double: true, collide: false, sway: (X, Y) => .1 * (y - Y) / h, shade: (X) => (Math.abs(((X / w * 5) % 1 + 1) % 1 - .5) < .06 ? .82 : 1) * (o.stripe && Math.floor((X / w + .5) * 5.999) % 2 ? .62 : 1) });
}
export function ship(k, o = {}) { // origin at waterline
  const L = o.L || 26, B = L * .28, H = L * .13, hull = hullFn(L, B, H), wreck = o.wreck, wood = wreck ? 0x74705a : 0x8b5a36, trim = wreck ? 0x6b7a5c : (o.trim || 0xd9a53a);
  const deck = u => hull.rail(u) - H * .3;
  for (const s of [1, -1]) {
    k.mat('planks', wood).grid(hull.fn(s), 18, 8, { double: true, uvw: L, uvh: H * 1.8, shade: (x, y) => wreck && Math.sin(x * 3.1 + y * 5 + s) > .8 ? .55 : y < -.05 ? .72 : 1, color: wood });
    const line = v => { const p = []; for (let i = 0; i <= 16; i++) { const q = hull.fn(s)(i / 16, v); p.push([q[0] * 1.02, q[1], q[2]]); } return p; };
    k.mat('planks', trim).tube(line(1), .13, 5, { collide: false }); k.color(0x5b3a24).tube(line(.72), .1, 5, { detail: true }).tube(line(.86), .07, 5, { detail: true, color: trim });
    if (!wreck) for (let i = 0; i < 5; i++) { const u = .26 + i * .1, q = hull.fn(s)(u, .79); k.mat('planks', 0x3c2a1e).box(q[0] * 1.005, q[1] - .3, q[2], .12, .6, .65, { detail: true, bev: 0 }); k.mat('paint', 0x33353b).cyl(q[0], q[1], q[2], .13, .15, .7, 8, { rz: -s * Math.PI / 2, detail: true, gloss: .5 }); }
  }
  // deck: strips across the hull
  const N = 16; for (let i = 0; i < N; i++) { if (wreck && (i === 5 || i === 6 || i === 11)) continue; const u0 = .015 + i / N * .93, u1 = .015 + (i + 1) / N * .93, w0 = hull.half(u0) * .96, w1 = hull.half(u1) * .96, aft = i < 5, y0 = aft ? hull.rail(.1) - H * .22 : deck(.45), z0 = (u0 - .5) * L, z1 = (u1 - .5) * L; k.mat('planks', wreck ? 0x7c7a62 : 0xb58a58).mesh([-w0, y0, z0, w0, y0, z0, w1, y0, z1, -w1, y0, z1], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2], { keep: true }); }
  const yA = hull.rail(.1) - H * .22, yM = deck(.45), zb = (.015 + 5 / N * .93 - .5) * L, wb = hull.half(.31) * .95;
  k.mat('planks', wood).box(0, yM, zb - .1, wb * 2, yA - yM, .2); // cabin bulkhead, door, stairs
  k.color(0x5b3a24).box(0, yM, zb + .04, 1, Math.min(1.9, yA - yM - .1), .12, { collide: false }); if (!wreck) for (const s of [-1, 1]) k.stairs(s * (wb - .75), yM, zb + (yA - yM) * 1.1, 1.1, 6, (yA - yM) / 6, (yA - yM) * 1.1 / 6, { ry: Math.PI });
  // stern
  k.mat('planks', wood).prism([[-hull.half(0), hull.rail(0)], [hull.half(0), hull.rail(0)], [hull.half(0) * .85, H * .2], [0, hull.keel(0)], [-hull.half(0) * .85, H * .2]].map(p => p), .16, { color: wood }); k.push(0, 0, -L / 2); k.prism([[-hull.half(0), hull.rail(0)], [hull.half(0), hull.rail(0)], [hull.half(0) * .85, H * .2], [0, hull.keel(0)], [-hull.half(0) * .85, H * .2]], .2);
  if (!wreck) { for (const x of [-1, 0, 1]) { k.mat('paint', 0xffd27a).box(x * B * .2, H * .72, -.12, B * .13, H * .32, .08, { glow: .8, collide: false, bev: 0 }); k.mat('planks', trim).box(x * B * .2, H * .68, -.14, B * .16, .1, .12, { detail: true }).box(x * B * .2, H * 1.04, -.14, B * .16, .1, .12, { detail: true }); } lantern(k, -B * .3, hull.rail(0) + .9, -.1, 0xffb45a, 1.3); lantern(k, B * .3, hull.rail(0) + .9, -.1, 0xffb45a, 1.3); k.mat('planks', C.woodD).box(-B * .3, hull.rail(0), -.1, .1, .95, .1).box(B * .3, hull.rail(0), -.1, .1, .95, .1); }
  k.pop();
  // rails posts, wheel, hatch
  k.mat('planks', trim); for (let i = 1; i < 14; i++) for (const s of [-1, 1]) { const q = hull.fn(s)(i / 15, 1); k.box(q[0] * .98, q[1] - .02, q[2], .09, .38, .09, { detail: true }); }
  if (!wreck) { const wz = zb - 2.2; k.mat('planks', C.woodD).box(0, yA, wz, .3, 1, .3); const p = []; for (let i = 0; i <= 14; i++) p.push([Math.cos(i / 14 * 6.283) * .55, yA + 1.2 + Math.sin(i / 14 * 6.283) * .55, wz + .25]); k.color(0xa8743f).tube(p, .05, 5, { collide: false }); for (let i = 0; i < 4; i++) k.box(0, yA + 1.2 - .75, wz + .25, .06, 1.5, .06, { rz: 0, collide: false, bev: 0 }).beam([-Math.cos(i * .785) * .75, yA + 1.2 - Math.sin(i * .785) * .75, wz + .25], [Math.cos(i * .785) * .75, yA + 1.2 + Math.sin(i * .785) * .75, wz + .25], .05, .05, { detail: true }); k.mat('planks', 0x6d4a2e).box(0, yM, L * .12, B * .34, .3, B * .34); barrel(k, B * .28, -L * .02, yM); crate(k, -B * .26, L * .04, yM); barrel(k, -B * .3, -L * .06, yM); cannon(k, B * .26, yM, L * .17, Math.PI / 2, .8); cannon(k, -B * .26, yM, L * .17, -Math.PI / 2, .8); }
  // bowsprit + figurehead
  k.mat('planks', C.woodD).beam([0, hull.rail(1) * .92, L * .44], [0, hull.rail(1) + L * .1, L * .5 + L * .2], .28, .28, { vert: true }); if (!wreck) { k.mat('paint', trim).sphere(0, hull.rail(1) * .72, L * .53, .42, { s: [.8, 1, 1.2], gloss: 1 }).tube([[0, hull.rail(1) * .72, L * .53], [0, hull.rail(1) * .4, L * .52], [0, hull.rail(1) * .15, L * .48]], t => .4 - t * .3, 7, { gloss: 1, collide: false }); }
  // masts
  const masts = o.masts || [[.24, .78, 0], [.52, 1, 0], [.78, .85, 0]];
  masts.forEach(([u, s, br], i) => { const z = (u - .5) * L, y = i ? yM : yA, h = L * .78 * s; if (wreck && br) { k.mat('bark', 0x837a64).cyl(0, y - 1, z, .32, .26, h * br, 8, { vert: true }); return; }
    k.mat('bark', 0x8a6643).cyl(0, y - .5, z, .34 * s, .14, h, 9, { vert: true }); k.push(0, 0, 0);
    if (!wreck) { const f = o.furled; sail(k, 0, y + h * .56, z + .3, L * .4 * s, h * .4, 1.7, { furled: f, stripe: o.stripe, color: o.sail }); sail(k, 0, y + h * .86, z + .25, L * .3 * s, h * .26, 1.2, { furled: f, stripe: o.stripe, color: o.sail }); if (i === 1) { k.mat('planks', C.wood).lathe(0, y + h * .885, z, [[.55, 0], [.8, .9]], 10, { ao: .2 }); flag(k, 0, y + h * 1.06, z, 2.6, 1.6, 0x26242c, Math.PI * .5 + Math.PI); k.mat('bark', 0x8a6643).cyl(0, y + h * .9, z, .1, .07, h * .18, 6); } else flag(k, 0, y + h * .99, z, 1.7, .6, 0xc23b3b, -Math.PI / 2, false); }
    else if (i === 1) { k.mat('cloth', 0x9a9c84).grid((u, v) => [(u - .5) * 5, y + h * .8 - v * 5 * (1 - .4 * Math.abs(Math.sin(u * 9))), z + .3 + Math.sin(u * 3) * .4], 8, 4, { double: true, sway: .3, collide: false }); }
    for (const q of [-1, 1]) { const w = hull.half(u) * .98; for (const dz of [-1.2, 0, 1.2]) k.mat('cloth', 0x6b5a42).tube([[q * w, hull.rail(u), z + dz - .5], [q * .15, y + h * .8, z]], .03, 3, { detail: true }); if (!wreck) for (let j = 1; j < 8; j++) { const t = j / 9; k.tube([[q * (w + (.15 - w) * t), hull.rail(u) + (y + h * .8 - hull.rail(u)) * t, z - 1.7 * (1 - t)], [q * (w + (.15 - w) * t), hull.rail(u) + (y + h * .8 - hull.rail(u)) * t, z + .7 * (1 - t)]], .022, 3, { detail: true }); } }
    k.pop(); });
  if (!wreck) { const m = masts[masts.length - 1], top = yM + L * .78 * m[1] * .85, z = (m[0] - .5) * L; k.mat('cloth', o.sail || C.sail).grid((u, v) => { const a = [0, top * (1 - v) + (hull.rail(1) + .6) * v, z + (L * .66 - z) * v]; return [Math.sin(v * 3.14) * u * 1.1, a[1] - u * (1 - v) * v * 9 - u * .1, a[2] - u * (1 - v) * 1.5]; }, 4, 8, { double: true, collide: false, sway: .06 }); rope(k, [0, top, z], [0, hull.rail(1) + L * .1, L * .68], .1, .03); }
}
export function sloop(k) { // Mitey's boat, 8.5 m; sails are separate groups handled by the game
  const L = 8.6, B = 3, H = 1.05, hull = hullFn(L, B, H);
  for (const s of [1, -1]) { k.mat('planks', 0xa8683a).grid(hull.fn(s), 14, 7, { double: true, uvw: L, uvh: 2.2, shade: (x, y) => y < 0 ? .7 : 1 }); const line = v => { const p = []; for (let i = 0; i <= 14; i++) { const q = hull.fn(s)(i / 14, v); p.push([q[0] * 1.02, q[1], q[2]]); } return p; }; k.mat('paint', 0xf2bd3a).tube(line(1), .075, 6); k.color(0xb8353c).tube(line(.84), .07, 5); }
  const N = 10; for (let i = 0; i < N; i++) { const u0 = .03 + i / N * .9, u1 = .03 + (i + 1) / N * .9, w0 = hull.half(u0) * .93, w1 = hull.half(u1) * .93, y = .42; k.mat('planks', 0xc79a62).mesh([-w0, y, (u0 - .5) * L, w0, y, (u0 - .5) * L, w1, y, (u1 - .5) * L, -w1, y, (u1 - .5) * L], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 1, 2, 0, 2, 3], {}); }
  k.push(0, 0, -L / 2); k.mat('planks', 0x8f5530).prism([[-hull.half(0), hull.rail(0)], [hull.half(0), hull.rail(0)], [hull.half(0) * .8, .1], [0, hull.keel(0)], [-hull.half(0) * .8, .1]], .14); k.mat('paint', 0xf2bd3a).box(0, .75, -.1, .9, .3, .05, { gloss: 1 }); lantern(k, .8, 2.1, .1); k.mat('planks', C.woodD).box(.8, 1.3, .1, .07, .85, .07); k.pop();
  k.mat('planks', 0x8f5530).box(0, .42, 1.9, 1.7, .5, .5).box(0, .42, -.4, 2.3, .42, .45); k.mat('bark', 0x9a7048).cyl(0, .3, .8, .14, .08, 7.6, 9, { vert: true }); k.mat('planks', C.woodD).beam([0, 1.2, 3.6], [0, 1.9, 5.6], .14, .14); k.mat('paint', 0xf2bd3a).sphere(0, 1.92, 5.62, .13, { gloss: 1 });
  barrel(k, .6, 2.4, .42, .65); crate(k, -.55, 2.5, .42, .6); k.mat('cloth', C.rope); for (let i = 0; i < 3; i++) { const p = []; for (let j = 0; j <= 12; j++) p.push([-.75 + Math.cos(j / 12 * 6.283) * .25, .46 + i * .06, .2 + Math.sin(j / 12 * 6.283) * .25]); k.tube(p, .04, 4, { detail: true }); }
  for (const s of [-1, 1]) for (const z of [-.6, 1.4]) k.mat('cloth', 0x6b5a42).tube([[s * hull.half(.5) * .98, 1.15, z], [0, 6.8, .8]], .02, 3); rope(k, [0, 7.4, .8], [0, 1.95, 5.6], .05, .02);
}
