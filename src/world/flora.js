// Plants, rocks and corals. Each builder is called for LOD 0 and LOD 1 (far blob).
import { Kit } from './kit.js';
import { catmull } from '../core/noise.js';
const sw = (h, k = .3) => (x, y, z) => Math.min(1, Math.max(0, y / h) ** 1.5 * k);
const trunk = (k, pts, r0, r1, o = {}) => k.tube(catmull(pts, .9), t => r0 + (r1 - r0) * t + (t < .12 ? (r0 * .5) * (1 - t / .12) : 0), 7, { vert: true, ao: .3, ...o });
const frond = (k, x, y, z, a, len, w, droop, o = {}) => { // arching palm/fern leaf made of two pitched halves
  const ca = Math.cos(a), sa = Math.sin(a), n = k.lod ? 2 : o.n || 8;
  for (const s of [1, -1]) k.grid((u, v) => { const t = v * len, wd = w * Math.sin(Math.min(1, v * 1.15 + .08) * Math.PI * .93) * (o.notch && !k.lod && Math.round(v * n) % 2 ? .66 : 1); const e = u * wd * s, py = y + Math.sin(v * 1.5) * len * .3 - v * v * droop - Math.abs(e) * .55; return [x + ca * t - sa * e, py, z + sa * t + ca * e]; }, 1, n, { double: true, collide: false, sway: (X, Y, Z) => Math.min(.7, Math.hypot(X - x, Z - z) / len * .5), ...o });
};
const under = (k, y, r, seg, color) => k.mat('leaves').lathe(0, y, 0, [[.05, .5], [r, 0]], seg, { color, open: true, collide: false }); // the dark inside of a layer of pine branches
const F = {
  jungleTree(k) {
    k.mat('bark', 0x7d5f43); trunk(k, [[0, -1, 0], [.3, 3, .1], [-.1, 6.5, .3], [.2, 9.5, 0]], .5, .28);
    if (!k.lod) for (let i = 0; i < 5; i++) { const a = i * 1.26 + .3; k.tube([[Math.cos(a) * .28, 2.5, Math.sin(a) * .28], [Math.cos(a) * .72, .95, Math.sin(a) * .72], [Math.cos(a + .12) * 1.25, .12, Math.sin(a + .12) * 1.25], [Math.cos(a + .3) * 2.1, -.5, Math.sin(a + .3) * 2.1]], t => .2 + Math.sin(t * 3.1) * .1, 5, { vert: true, collide: false }); }
    if (!k.lod) for (const [a, h] of [[.4, 6], [2.6, 7], [4.6, 6.4]]) k.tube([[0, h, 0], [Math.cos(a) * 1.4, h + 1, Math.sin(a) * 1.4], [Math.cos(a) * 2.6, h + 2.4, Math.sin(a) * 2.6]], t => .2 - t * .1, 5, { vert: true });
    k.mat('leaves', 0x2f7a2c); const B = [[0, 10.4, 0, 3], [2.6, 9.2, .6, 2.1], [-2.3, 9.4, 1.2, 2.2], [-.4, 9, -2.5, 2.2], [1.2, 8.7, 2.4, 1.9], [.6, 12.1, -.4, 2]];
    for (const [x, y, z, r] of k.lod > 1 ? B.slice(0, 1).map(b => [0, 10, 0, 4.4]) : B) k.leafy(x, y, z, r, 46, { leaf: .75, top: 0x74b53c, s: [1, .72, 1], sway: .14, seg: k.lod ? 10 : 9 });
  },
  jungleTall(k) {
    k.mat('bark', 0x8d7355); trunk(k, [[0, -1, 0], [-.2, 5, 0], [.3, 10, .2], [0, 15, 0]], .55, .25);
    if (!k.lod) for (let i = 0; i < 4; i++) { const a = i * 1.57 + .5; k.tube([[Math.cos(a) * .3, 3.2, Math.sin(a) * .3], [Math.cos(a) * .85, 1.1, Math.sin(a) * .85], [Math.cos(a + .1) * 1.5, .15, Math.sin(a + .1) * 1.5], [Math.cos(a + .25) * 2.5, -.6, Math.sin(a + .25) * 2.5]], t => .22 + Math.sin(t * 3.1) * .12, 5, { vert: true, collide: false }); }
    k.mat('leaves', 0x296b35); for (const [x, y, z, r] of k.lod > 1 ? [[0, 15.4, 0, 4.6]] : [[0, 15.8, 0, 3], [2.4, 14.8, .8, 2.2], [-2.2, 15, -.8, 2.3], [.2, 14.4, -2.4, 2], [-.6, 14.6, 2.3, 2]]) k.leafy(x, y, z, r, 40, { leaf: .8, top: 0x5fa838, s: [1.1, .5, 1.1], sway: .16 });
    if (!k.lod) { k.mat('leaves', 0x4d8a35); for (let i = 0; i < 6; i++) { const a = i * 1.05, r = 1.6 + (i % 3) * .5; k.tube([[Math.cos(a) * r, 14.6, Math.sin(a) * r], [Math.cos(a) * r * 1.1, 11, Math.sin(a) * r * 1.1], [Math.cos(a) * r, 8 + i % 3, Math.sin(a) * r]], .05, 3, { sway: .3, collide: false }); } }
  },
  oak(k) {
    k.mat('bark', 0x74543a); trunk(k, [[0, -1, 0], [.2, 1.8, 0], [-.1, 4, .1]], .48, .34); if (!k.lod) for (const a of [.3, 2.3, 4.4]) k.tube([[0, 3.2, 0], [Math.cos(a) * 1.3, 4.4, Math.sin(a) * 1.3], [Math.cos(a) * 2, 5.6, Math.sin(a) * 2]], t => .22 - t * .1, 5, { vert: true });
    k.mat('leaves', 0x4f8d33); for (const [x, y, z, r] of k.lod > 1 ? [[0, 6.4, 0, 3.6]] : [[0, 6.9, 0, 2.5], [2, 5.8, .4, 1.8], [-1.8, 6, .9, 1.9], [-.3, 5.7, -2, 1.8], [.6, 5.6, 2, 1.6]]) k.leafy(x, y, z, r, 46, { leaf: .6, top: 0x9ac548, s: [1, .8, 1], sway: .12 });
  },
  pine(k) {
    k.mat('bark', 0x6d4c36).cyl(0, -1, 0, .34, .16, 8, 6, { vert: true }); k.mat('leaves', 0x2c5c46); const n = k.lod > 1 ? 3 : k.lod ? 5 : 6;
    for (let i = 0; i < n; i++) { const t = i / n, y = 1.5 + t * 7.4, r = 2.6 * (1 - t * .8), h = (k.lod > 1 ? 4 : 2.5) * (1 - t * .45); k.lathe(0, y, 0, [[r, -.35], [r * .55, h * .4], [.05, h]], k.lod ? 10 : 11, { ao: .55, top: 0x4c8558, sway: .06, open: true, collide: false, shade: k.lod ? undefined : (X, Y, Z, i) => i % 2 ? .8 : 1.1 }); under(k, y - .36, r, k.lod ? 10 : 11, 0x1c3d30); }
  },
  snowPine(k) {
    k.mat('bark', 0x5e4636).cyl(0, -1, 0, .32, .14, 7, 6, { vert: true }); const n = k.lod ? 3 : 5;
    for (let i = 0; i < n; i++) { const t = i / n, y = 1.2 + t * 6.4, r = 2.2 * (1 - t * .8), h = (k.lod ? 3.6 : 2.3) * (1 - t * .45); k.mat('leaves', 0x2f5a50).lathe(0, y, 0, [[r, -.3], [r * .7, h * .28]], 10, { ao: .5, open: true, collide: false }); under(k, y - .31, r, 10, 0x1f4038); k.mat('snow', 0xe8f1fa).lathe(0, y, 0, [[r * .78, h * .16], [r * .55, h * .42], [.05, h]], 10, { open: true, collide: false }); }
  },
  palm(k) {
    k.mat('bark', 0xa5835a); const pts = [[0, -1, 0], [.25, 2, 0], [.9, 4.6, .1], [1.9, 7, .2]]; k.tube(catmull(pts, k.lod ? 3 : .55), t => .3 - t * .14 + (t < .1 ? .16 * (1 - t * 10) : 0) + (k.lod ? 0 : (Math.round(t * 16) % 2) * .025), 7, { ao: .25 });
    const n = k.lod > 1 ? 5 : k.lod ? 8 : 10; for (let i = 0; i < n; i++) { k.mat('leaves', i % 2 ? 0x5a9a3c : 0x4a8a38); frond(k, 1.9, 7, .2, i / n * 6.28 + (i % 2) * .25, 3.5 + (i % 3) * .4, .55, 1.7 + (i % 3) * .75, { top: 0x8cc04c, notch: 1, n: 10 }); }
    if (!k.lod) { k.mat('paint', 0x6b4a2c); for (const a of [0, 2.1, 4.2]) k.sphere(1.9 + Math.cos(a) * .3, 6.75, .2 + Math.sin(a) * .3, .19, { seg: 7 }); }
  },
  cypress(k) { // swamp tree: flared roots, flat dark crown, hanging moss
    k.mat('bark', 0x6f6350); trunk(k, [[0, -1.5, 0], [.15, 2.5, .1], [-.2, 6, 0], [.1, 9, 0]], .62, .26);
    if (!k.lod) for (let i = 0; i < 7; i++) { const a = i * .9; k.tube([[Math.cos(a) * .3, 2.2, Math.sin(a) * .3], [Math.cos(a) * .9, .8, Math.sin(a) * .9], [Math.cos(a) * 1.8, -.9, Math.sin(a) * 1.8]], t => .22 - t * .05, 5, { vert: true }); }
    k.mat('leaves', 0x3d5c33); const B = k.lod > 1 ? [[0, 9.2, 0, 4.2]] : [[0, 9.8, 0, 2.6], [2.4, 8.6, .5, 1.9], [-2.2, 8.9, .8, 1.9], [.2, 8.5, -2.3, 1.8], [-.2, 8.3, 2.2, 1.7]];
    for (const [x, y, z, r] of B) { k.leafy(x, y, z, r, 34, { leaf: .55, top: 0x7a9544, s: [1.15, .5, 1.15], sway: .12 }); if (!k.lod) for (let i = 0; i < 5; i++) { const a = i * 1.26 + x, q = r * .8; k.mat('thatch', 0x8a9a6a).grid((u, v) => [x + Math.cos(a) * q + (u - .5) * .55 * (1 - v * .7), y - r * .2 - v * (1.6 + (i % 3) * .6), z + Math.sin(a) * q + (u - .5) * .3], 1, 3, { double: true, collide: false, sway: (X, Y) => Math.min(.8, (y - Y) * .28) }); k.mat('leaves', 0x3d5c33); } }
  },
  deadTree(k) { k.mat('bark', 0x8d8270); trunk(k, [[0, -1, 0], [.2, 2, 0], [-.2, 4.2, .2], [.3, 6, 0]], .34, .08); for (const [a, h, l] of [[.5, 2.6, 1.9], [2.5, 3.4, 1.7], [4.4, 4.1, 1.3], [5.6, 2.1, 1.2]]) k.tube([[0, h, 0], [Math.cos(a) * l * .6, h + .5, Math.sin(a) * l * .6], [Math.cos(a) * l, h + 1.5, Math.sin(a) * l]], t => .13 - t * .1, 4, { vert: true, collide: false }); },
  cactus(k) { k.mat('cloth', 0x5d8f4a); const rib = (X, Y, Z, i) => i % 2 ? .75 : 1.1; k.lathe(0, -.5, 0, [[.34, 0], [.42, 1.4], [.4, 3], [.28, 3.7], [.05, 3.95]], 12, { shade: rib }); for (const [a, h, l] of [[.4, 1.4, 1.3], [3.4, 1.9, .9]]) k.tube(catmull([[0, h, 0], [Math.cos(a) * .7, h + .05, Math.sin(a) * .7], [Math.cos(a) * .85, h + .5, Math.sin(a) * .85], [Math.cos(a) * .85, h + l, Math.sin(a) * .85]], .3), t => t > .93 ? .1 : .24, 8, { shade: rib }); if (!k.lod) k.mat('paint', 0xf07aa8).sphere(0, 3.5, 0, .16, { s: [1, .6, 1], seg: 6 }).sphere(.86, 2.4, .32, .11, { s: [1, .6, 1], seg: 6 }); },
  bush(k) { k.mat('leaves', 0x4a8a34); for (const [x, y, z, r] of k.lod ? [[0, .5, 0, 1.1]] : [[0, .6, 0, .85], [.8, .4, .2, .6], [-.6, .4, .5, .65]]) k.leafy(x, y, z, r, 30, { leaf: .34, top: 0x8dbf4a, s: [1, .8, 1], sway: .06 }); },
  berryBush(k) { F.bush(k); if (!k.lod) { k.mat('paint', 0xd6385a); for (let i = 0; i < 12; i++) { const a = i * 2.4, r = .75 + (i % 3) * .15; k.sphere(Math.cos(a) * r, .55 + (i % 4) * .17, Math.sin(a) * r * .9, .07, { seg: 5 }); } } },
  fern(k) { k.mat('leaves', 0x3f8a3a); const n = k.lod ? 4 : 8; for (let i = 0; i < n; i++) frond(k, 0, .05, 0, i / n * 6.28, 1.15 + (i % 2) * .25, .22, .45, { top: 0x86c455, n: 5 }); },
  banana(k) { k.mat('bark', 0x9aa055).cyl(0, -.3, 0, .16, .1, 1.7, 6); const n = k.lod ? 4 : 7; for (let i = 0; i < n; i++) { k.mat('leaves', 0x4f9a3a); frond(k, 0, 1.3, 0, i / n * 6.28, 2.1 + (i % 2) * .5, .42, 1 + (i % 3) * .4, { top: 0x9ad04f, n: 6 }); } },
  flower(k) { const c = [0xf5c945, 0xe8574f, 0xf6f1e4, 0xb06ad8]; for (let i = 0; i < (k.lod ? 3 : 6); i++) { const a = i * 2.4, r = .12 + i * .07, h = .3 + (i % 3) * .1, x = Math.cos(a) * r, z = Math.sin(a) * r; k.mat('leaves', 0x5a9a3c).tube([[x * .6, 0, z * .6], [x, h, z]], .014, 3, { sway: sw(.5) }); k.mat('paint', c[k.kind || 0]).lathe(x, h - .02, z, [[.02, 0], [.085, .05]], 6, { sway: () => .2 }); if (!k.lod) k.mat('paint', 0xf0a020).sphere(x, h + .035, z, .028, { seg: 5, sway: () => .2 }); } },
  flowerRed(k) { k.kind = 1; F.flower(k); }, flowerWhite(k) { k.kind = 2; F.flower(k); }, flowerPurple(k) { k.kind = 3; F.flower(k); },
  hibiscus(k) { F.bush(k); if (!k.lod) for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .8, y = .5 + (i % 4) * .2; k.mat('paint', i % 3 ? 0xf0487c : 0xff9a3c).lathe(Math.cos(a) * r, y, Math.sin(a) * r, [[.03, 0], [.17, .1]], 5, { rx: .8, ry: -a + 1.57, sway: .06 }); } },
  rock(k) { k.mat('rock', 0x9a9a98).rock(0, .3, 0, 1.1, { seg: 9, tile: 2.4, top: 0xb2b4ae }); if (!k.lod) k.rock(1.05, .1, .5, .5, { top: 0xaeb0a8 }).rock(-.8, .05, -.7, .4); },
  rockMossy(k) { k.mat('rock', 0x7d8278).rock(0, .3, 0, 1.2, { seg: 9, tile: 2.4, top: 0x7da050 }); if (!k.lod) k.rock(-1, .1, .5, .55, { top: 0x7da050 }).rock(.9, 0, -.8, .4, { top: 0x7da050 }); },
  rockRed(k) { k.mat('redrock', 0xb0603a).rock(0, .3, 0, 1.2, { seg: 9, tile: 2.4, top: 0xd98a58, s: [1.1, .85, 1] }); if (!k.lod) k.rock(1.1, .1, -.4, .6, { top: 0xd98a58 }).rock(-.7, 0, .9, .45, { top: 0xd98a58 }); },
  hoodoo(k) { k.mat('redrock', 0xb4633c); let y = -1; for (const [r, h] of [[1.9, 2.4], [1.25, 2], [.85, 2.2], [1.25, 1.1], [1.5, 1]]) { k.lathe(0, y, 0, [[r, 0], [r * 1.08, h * .5], [r * .9, h]], 8, { flat: true, ao: .2, vary: .3 }); y += h; } },
  rockSand(k) { k.mat('sandstone', 0xd9b67c).rock(0, .2, 0, 1, { seg: 9, tile: 2.4, top: 0xecd29c, s: [1.2, .6, 1], layer: 'rock' }); if (!k.lod) k.rock(1, 0, .4, .4, { layer: 'rock' }); },
  rockSnow(k) { k.mat('rock', 0x8b919b).rock(0, .3, 0, 1.3, { seg: 9, tile: 2.4, top: 0xe9f0f8 }); if (!k.lod) k.rock(1.2, .1, .3, .6, { top: 0xe9f0f8 }); },
  crystal(k) { const c = [0x55d8ee, 0x8f7cf5]; k.mat('paint'); for (let i = 0; i < 6; i++) { const a = i * 1.1, t = i ? .45 : 0, h = i ? .7 + (i % 3) * .35 : 1.7; k.push(Math.sin(a) * .25 * !!i, 0, Math.cos(a) * .25 * !!i, a, t); k.lathe(0, -.1, 0, [[.14, 0], [.19, h * .7], [.01, h]], 6, { flat: true, color: c[i % 2], top: 0xe8fbff, glow: .35, collide: false, gloss: 1 }); k.pop(); } },
  reeds(k) { k.mat('leaves', 0x7f9a4a); for (let i = 0; i < (k.lod ? 4 : 9); i++) { const a = i * 2.4, r = .08 + i * .05, h = 1.3 + (i % 3) * .4, x = Math.cos(a) * r, z = Math.sin(a) * r; k.tube([[x, -.5, z], [x * 1.3, h * .6, z * 1.3], [x * 1.8, h, z * 1.8]], t => .028 * (1 - t * .5), 3, { sway: sw(2, .35) }); if (i % 3 === 0) { k.mat('bark', 0x6b4426).cyl(x * 1.75, h - .1, z * 1.75, .06, .055, .38, 6, { sway: .3 }); k.mat('leaves', 0x7f9a4a); } } },
  lily(k) { for (let i = 0; i < 5; i++) { const a = i * 2.4, r = i * .42; k.mat('leaves', 0x4f8f45).cyl(Math.cos(a) * r, -.02, Math.sin(a) * r, .38, .4 - (i % 2) * .1, .05, 10, { arc: 5.7, a0: a, top: 0x74ad55, collide: false }); } k.mat('paint', 0xf9d3e4); for (const [r, h] of [[.17, .1], [.1, .16]]) k.lathe(.42, .03, .1, [[.04, 0], [r, h]], 7, { collide: false }); },
  mushroom(k) { for (const [x, z, s, c] of [[0, 0, 1, 0xc9553c], [.35, .2, .6, 0xd98a45], [-.25, .3, .5, 0xc9553c]]) { k.mat('paint', 0xefe3c8).cyl(x, -.1, z, .07 * s, .05 * s, .45 * s, 7, { collide: false }); k.color(c).lathe(x, .3 * s, z, [[.02, .02], [.26 * s, 0], [.2 * s, .13 * s], [.02, .22 * s]], 10, { collide: false }); if (!k.lod) k.color(0xfff6df).sphere(x + .1 * s, .46 * s, z + .06 * s, .035 * s, { seg: 5 }).sphere(x - .09 * s, .45 * s, z + .08 * s, .03 * s, { seg: 5 }); } },
  glowshroom(k) { for (let i = 0; i < 4; i++) { const a = i * 1.7, x = Math.cos(a) * .3, z = Math.sin(a) * .3, s = .6 + (i % 3) * .3; k.mat('paint', 0xbfe8d8).cyl(x, -.1, z, .05, .04, .5 * s, 6, { collide: false }); k.color(0x46e0c0).lathe(x, .36 * s, z, [[.02, .02], [.2 * s, 0], [.14 * s, .13], [.02, .2]], 9, { glow: .75, collide: false }); } },
  shrub(k) { k.mat('thatch', 0xa8985a); for (let i = 0; i < (k.lod ? 5 : 12); i++) { const a = i * 2.4, l = .5 + (i % 4) * .14; k.tube([[0, -.05, 0], [Math.cos(a) * l * .5, l * .7, Math.sin(a) * l * .5], [Math.cos(a) * l, l, Math.sin(a) * l]], t => .025 * (1 - t * .7), 3, { sway: sw(1, .2) }); } },
  bones(k) { k.mat('paint', 0xefe6cf); for (let i = 0; i < 5; i++) for (const s of [1, -1]) k.tube([[i * .4 - .8, 0, 0], [i * .4 - .8, .55, s * .5], [i * .4 - .7, .95 - i * .06, s * .28]], t => .06 * (1 - t * .5), 5); k.tube([[-1, .06, 0], [1.2, .06, 0]], .07, 5); k.sphere(1.6, .22, 0, .32, { s: [1.2, .8, .85], seg: 9 }); k.color(0x3a3028).sphere(1.75, .3, .2, .08, { seg: 6 }).sphere(1.75, .3, -.2, .08, { seg: 6 }); },
  coralBranch(k) { k.mat('paint', 0xff4f5e); const br = (p, d, l, r, n) => { const e = [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l]; k.tube([p, e], t => r * (1 - t * .3), 5, { top: 0xffb48a, collide: false, glow: .5, cap: !n || k.lod > 0 && n < 2 }); if (n && !(k.lod && n < 2)) for (let i = 0; i < 3; i++) { const a = i * 2.1 + n, q = .6; br(e, [d[0] * .6 + Math.cos(a) * q, .75, d[2] * .6 + Math.sin(a) * q], l * .72, r * .7, n - 1); } }; br([0, -.2, 0], [0, 1, 0], .55, .13, 3); },
  coralFan(k) { k.mat('leaves', 0xe8429a); for (const [a, s] of [[.3, 1], [1.7, .7]]) { k.push(0, 0, 0, a); k.grid((u, v) => { const t = (u - .5) * 2.4, r = v * 1.3 * s; return [Math.sin(t) * r, Math.cos(t) * r * .95, Math.sin(u * 14) * .04 + v * .12]; }, 10, 4, { double: true, top: 0xffa0d8, sway: .12, glow: .5 }); k.pop(); } },
  coralBrain(k) { k.mat('cobble', 0xff9a3a).sphere(0, .1, 0, .85, { s: [1, .75, 1], seg: 14, y0: .2, top: 0xffd27a, lump: .08, glow: .45 }); if (!k.lod) k.color(0xc05ae0).sphere(.95, 0, .35, .45, { s: [1, .8, 1], y0: .2, top: 0xf0a8ff, glow: .45 }); },
  coralTube(k) { k.mat('paint', 0xf5a62a); for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? .22 + i * .04 : 0, h = .6 + (i * 7 % 4) * .28; k.lathe(Math.cos(a) * r, -.1, Math.sin(a) * r, [[.1, 0], [.13, h * .8], [.19, h], [.13, h - .02], [.09, h - .2]], 8, { top: 0xfff07a, collide: false, glow: .5 }); } },
  seaweed(k) { k.mat('leaves', 0x3f9a52); for (let i = 0; i < (k.lod ? 3 : 7); i++) { const a = i * 2.4, r = i * .09, h = 1.6 + (i % 3) * .8; k.grid((u, v) => [Math.cos(a) * r + (u - .5) * .22 * (1 - v * .6) + Math.sin(v * 5 + i) * .14, v * h - .1, Math.sin(a) * r + Math.cos(v * 4 + i) * .12], 1, 6, { double: true, top: 0x9fd35a, sway: sw(3, 1) }); } },
  starfish(k) { k.mat('paint', 0xf08038); for (let i = 0; i < 5; i++) { const a = i * 1.2566; k.push(0, .03, 0, a); k.prism([[-.09, 0], [.09, 0], [.0, .0]], .1); k.tube([[0, .03, 0], [0, .04, .16], [0, .02, .34]], t => .085 * (1 - t * .75), 5, { collide: false, top: 0xffb868 }); k.pop(); } },
  driftwood(k) { k.mat('bark', 0xb5a48a); k.tube([[-1.6, .1, 0], [-.4, .22, .2], [.8, .16, -.1], [1.7, .3, .1]], t => .2 - t * .1, 6, { cap: true }); k.tube([[.2, .2, 0], [.5, .7, .5]], t => .08 - t * .05, 4, { detail: true, cap: true }); },
  grass(k) { k.mat('leaves', 0x5c9a35); for (let i = 0; i < 6; i++) { const a = i * 2.4, r = .05 + i * .045, h = .3 + (i % 3) * .1, w = .032, x = Math.cos(a) * r, z = Math.sin(a) * r, t = a * 1.7, cx = Math.cos(t) * w, cz = Math.sin(t) * w, lx = Math.cos(a) * h * .42, lz = Math.sin(a) * h * .42; k.mesh([x - cx, -.05, z - cz, x + cx, -.05, z + cz, x + lx * .4 + cx * .7, h * .6, z + lz * .4 + cz * .7, x + lx * .4 - cx * .7, h * .6, z + lz * .4 - cz * .7, x + lx, h, z + lz], Array(5).fill([0, 1, 0]).flat(), [0, 1, 2, 0, 2, 3, 3, 2, 4], { keep: true, top: 0xb4d95e, ao: .35, sway: sw(.6, .32) }); } },
  dryGrass(k) { F.grass(k); }
};
export const FLORA = F;
export function buildFlora(name, lod) { const k = new Kit({ lod, seed: name.length * 91 + name.charCodeAt(0) * 7 + name.charCodeAt(name.length - 1), solid: false }); k.mat('paint', 0xffffff); F[name](k); return k.done(false); }

// ---- where things grow. region weights (0 canyon 1 peaks 2 swamp 3 jungle 4 dunes 5 cove 6 plains 7 reef) + limits
// d: tries per 64 m cell, r: collider radius, big: visible to the horizon
export const SCATTER = [
  { t: 'jungleTree', d: 60, reg: { 3: 1 }, mat: [2, .25], h: [2.5, 60], slope: .7, s: [.75, 1.35], r: .55, big: 1, sp: 4.6 },
  { t: 'jungleTall', d: 16, reg: { 3: 1 }, mat: [2, .25], h: [4, 60], slope: .7, s: [.8, 1.25], r: .6, big: 1, sp: 6 },
  { t: 'oak', d: 9, reg: { 6: 1, 5: .7, 1: .3 }, mat: [1, .5], h: [4, 60], slope: .6, s: [.8, 1.3], r: .5, big: 1, sp: 7 },
  { t: 'palm', d: 9, reg: { 5: 1, 3: .5, 7: .7, sea: 1 }, mat: null, h: [1.6, 13], slope: .6, s: [.75, 1.25], r: .32, big: 1, sp: 4 },
  { t: 'pine', d: 26, reg: { 1: 1, 6: .12 }, mat: [1, .4], h: [15, 95], slope: .95, s: [.8, 1.4], r: .4, big: 1, sp: 4 },
  { t: 'snowPine', d: 9, reg: { 1: 1 }, mat: [5, .35], h: [60, 190], slope: .9, s: [.7, 1.2], r: .4, big: 1, sp: 5 },
  { t: 'cypress', d: 15, reg: { 2: 1 }, mat: null, h: [-1.2, 5], slope: .6, s: [.7, 1.3], r: .65, big: 1, sp: 7 },
  { t: 'deadTree', d: 4, reg: { 2: 1, 0: .25, 1: .15 }, mat: null, h: [-.8, 80], slope: .6, s: [.8, 1.3], r: .3, big: 1, sp: 6 },
  { t: 'cactus', d: 6, reg: { 4: 1, 0: .4 }, mat: null, h: [5, 60], slope: .4, s: [.7, 1.4], r: .4, big: 1, sp: 6 },
  { t: 'hoodoo', d: 3.4, reg: { 0: 1 }, mat: null, h: [7, 90], slope: .6, s: [.7, 1.6], r: 1.7, big: 1, sp: 9 },
  { t: 'bush', d: 24, reg: { 6: 1, 5: 1, 3: 1, 1: .4 }, mat: [1, .3], h: [2.5, 80], slope: .8, s: [.6, 1.4] },
  { t: 'berryBush', d: 5, reg: { 6: 1, 5: 1 }, mat: [1, .5], h: [2.5, 80], slope: .6, s: [.7, 1.2] },
  { t: 'hibiscus', d: 10, reg: { 3: 1, 5: .4 }, mat: null, h: [2.5, 60], slope: .7, s: [.7, 1.2], notSand: 1 },
  { t: 'fern', d: 60, reg: { 3: 1, 2: .35 }, mat: [2, .2], h: [1, 60], slope: .8, s: [.7, 1.6] },
  { t: 'banana', d: 20, reg: { 3: 1 }, mat: [2, .2], h: [2, 60], slope: .7, s: [.8, 1.5] },
  { t: 'flower', d: 26, reg: { 6: 1, 5: .8, 1: .5 }, mat: [1, .5], h: [3, 90], slope: .5, s: [.9, 1.5], cl: 1 },
  { t: 'flowerRed', d: 20, reg: { 6: 1, 5: .8 }, mat: [1, .5], h: [3, 90], slope: .5, s: [.9, 1.5], cl: 1 },
  { t: 'flowerWhite', d: 20, reg: { 6: 1, 3: .4, 1: .5 }, mat: [1, .4], h: [3, 90], slope: .5, s: [.9, 1.5], cl: 1 },
  { t: 'flowerPurple', d: 18, reg: { 6: 1, 2: .5, 1: .4 }, mat: null, h: [1.5, 90], slope: .5, s: [.9, 1.5], cl: 1, notSand: 1 },
  { t: 'rock', d: 7, reg: { 1: 1, 6: .25, 5: .6 }, mat: null, h: [2, 220], slope: .9, s: [.4, 1.35], r: 1, sp: 3 },
  { t: 'rockSnow', d: 6, reg: { 1: 1 }, mat: [5, .3], h: [60, 260], slope: .9, s: [.5, 1.8], r: 1, sp: 3 },
  { t: 'rockMossy', d: 7, reg: { 3: 1, 2: .7 }, mat: null, h: [-.5, 60], slope: .9, s: [.5, 1.6], r: 1, sp: 3 },
  { t: 'rockRed', d: 15, reg: { 0: 1 }, mat: null, h: [5, 110], slope: .8, s: [.35, 1.9], r: 1.1, sp: 3 },
  { t: 'rockSand', d: 6, reg: { 4: 1, 7: .4 }, mat: null, h: [.5, 40], slope: .7, s: [.4, 1.7], r: .9, sp: 3 },
  { t: 'shrub', d: 18, reg: { 4: 1, 0: 1 }, mat: null, h: [4, 90], slope: .6, s: [.7, 1.7] },
  { t: 'bones', d: .5, reg: { 4: 1, 0: .6 }, mat: null, h: [4, 60], slope: .3, s: [.8, 1.6] },
  { t: 'crystal', d: 2, reg: { 0: 1 }, mat: null, h: [5, 100], slope: .7, s: [.6, 1.5] },
  { t: 'reeds', d: 60, reg: { 2: 1 }, mat: null, h: [-.7, .4], slope: 1, s: [.8, 1.3] },
  { t: 'lily', d: 34, reg: { 2: 1 }, mat: null, h: [-3, -.45], slope: 2, s: [.7, 1.5], float: 1 },
  { t: 'mushroom', d: 14, reg: { 2: 1, 3: .4 }, mat: null, h: [.4, 40], slope: .6, s: [.8, 2] },
  { t: 'glowshroom', d: 14, reg: { 2: 1 }, mat: null, h: [.3, 5], slope: .7, s: [.8, 1.8] },
  { t: 'driftwood', d: 1.6, reg: { 3: 1, 4: 1, 5: 1, 7: 1, sea: 1 }, mat: [0, .6], h: [.4, 2.2], slope: .4, s: [.7, 1.3] },
  { t: 'starfish', d: 4, reg: { 3: 1, 5: 1, 4: 1, 7: 1, sea: 1 }, mat: null, h: [-9, .6], slope: .5, s: [.8, 1.8] },
  { t: 'coralBranch', d: 44, reg: { 7: 1, sea: .1 }, mat: null, h: [-14, -1.3], slope: 2, s: [.8, 2.4], cl: 1 },
  { t: 'coralFan', d: 34, reg: { 7: 1, sea: .1 }, mat: null, h: [-14, -1.5], slope: 2, s: [.7, 1.8], cl: 1 },
  { t: 'coralBrain', d: 26, reg: { 7: 1, sea: .08 }, mat: null, h: [-14, -1], slope: 2, s: [.6, 2], cl: 1 },
  { t: 'coralTube', d: 32, reg: { 7: 1, sea: .1 }, mat: null, h: [-14, -1.2], slope: 2, s: [.8, 2.2], cl: 1 },
  { t: 'seaweed', d: 34, reg: { 7: 1, sea: .6, 5: .5, 3: .3 }, mat: null, h: [-16, -2.4], slope: 2, s: [.8, 1.8], cl: 1 },
];
