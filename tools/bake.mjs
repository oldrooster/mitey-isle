// Sculpts the island (heights, erosion, paths, materials, AO) into public/world/island.bin
import fs from 'node:fs';
import { zlibSync } from 'fflate';
import sharp from 'sharp';
import { clamp, lerp, smooth, fbm, ridged, noise2, segDist, catmull, rng } from '../src/core/noise.js';
import * as L from '../src/world/layout.js';
const { X0, Z0, NX, NZ, STEP, W, regionWeights } = L;
const t0 = Date.now(), log = m => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', m);
const H = new Float32Array(NX * NZ), idx = (i, j) => j * NX + i;
const RW = REG(), CD = new Float32Array(NX * NZ);
function REG() { return Array.from({ length: 8 }, () => new Float32Array(NX * NZ)); }

// --- coarse fields (8 m) for coast distance and region weights, bilinearly expanded
{
  const f = 4, cx = Math.ceil(NX / f) + 1, cz = Math.ceil(NZ / f) + 1, c = new Float32Array(cx * cz * 9), o = new Float32Array(8);
  for (let j = 0; j < cz; j++) for (let i = 0; i < cx; i++) {
    const x = X0 + i * f * STEP, z = Z0 + j * f * STEP, wx = x + fbm(x * .012, z * .012, 3) * 34, wz = z + fbm(x * .012 + 40, z * .012, 3) * 34;
    regionWeights(wx, wz, o); const q = (j * cx + i) * 9; for (let k = 0; k < 8; k++) c[q + k] = o[k];
    c[q + 8] = L.coastDist(x + fbm(x * .02, z * .02 + 9, 3) * 16, z + fbm(x * .02 + 70, z * .02, 3) * 16);
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const a = i / f, b = j / f, ii = a | 0, jj = b | 0, u = a - ii, v = b - jj, q = (jj * cx + ii) * 9, r = q + cx * 9;
    for (let k = 0; k < 9; k++) (k < 8 ? RW[k] : CD)[idx(i, j)] = (c[q + k] * (1 - u) + c[q + 9 + k] * u) * (1 - v) + (c[r + k] * (1 - u) + c[r + 9 + k] * u) * v;
  }
}
log('fields');
const lineDist = (line, x, z) => { let d = 1e9; for (let i = 0; i < line.length - 1; i++) { const s = segDist(x, z, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1])[0]; if (s < d) d = s; } return d; };
const terr = t => t <= 0 ? 0 : t < .07 ? .42 * smooth(0, .07, t) : t < .30 ? .42 + .05 * (t - .07) / .23 : t < .37 ? .47 + .28 * smooth(.30, .37, t) : t < .54 ? .75 + .04 * (t - .37) / .17 : t < .60 ? .79 + .21 * smooth(.54, .60, t) : 1;

function canyonH(x, z) {
  const wx = x + fbm(x * .03, z * .03, 3) * 15, wz = z + fbm(x * .03 + 9, z * .03 + 4, 3) * 15;
  let h = 15 + fbm(x * .015, z * .015, 3) * 5;
  for (const m of L.MESAS) { const d = Math.hypot(wx - m[0], wz - m[1]) / m[2]; if (d < 1) h = Math.max(h, lerp(14, m[3], terr(1 - d)) + fbm(x * .05, z * .05, 2) * 1.4); }
  return h;
}
function peaksH(x, z) {
  let c = 0, w = 0;
  for (const p of L.PEAKS) { const d = Math.hypot(x - p[0], z - p[1]) / p[2]; if (d < 1.25) { const v = p[3] * Math.pow(Math.max(0, 1 - d / 1.25), 1.35) * 1.12; w += Math.pow(v, 5); } }
  c = Math.pow(w, .2);
  const r = ridged(x * .0095 + 3, z * .0095 + 8, 5);
  return 14 + c * (.62 + .62 * r) + r * 12;
}
function dunesH(x, z) {
  const wz = z + fbm(x * .008, z * .008, 2) * 60, wx = x + fbm(x * .008 + 5, z * .008, 2) * 40;
  const u = (wx * .35 + wz) / 62, f = u - Math.floor(u), k = Math.floor(u);
  const ridge = f < .72 ? Math.pow(f / .72, 1.6) : 1 - smooth(.72, 1, f);
  const amp = 4 + 7 * noise2(x * .009 + k * 3.7, z * .004 + k);
  return 8 + ridge * amp + fbm(x * .006, z * .006, 2) * 5;
}
function coveH(x, z) {
  let h = 4.4 + fbm(x * .02, z * .02, 2) * .8;
  const r = ridged(x * .022, z * .022, 4);
  for (const m of L.COVE_HILLS) { const d = Math.hypot(x - m[0], z - m[1]) / m[2]; if (d < 1.2) h = Math.max(h, 4 + m[3] * Math.pow(Math.max(0, 1 - d / 1.2), 1.05) * (.7 + .6 * r) * 1.15); }
  return h;
}
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  const x = X0 + i * STEP, z = Z0 + j * STEP, q = idx(i, j), d = CD[q];
  if (d > -2) {
    let h = 0;
    const add = (k, f, shoulder) => { const w = RW[k][q]; if (w > .004) h += w * f * smooth(0, shoulder, d); };
    if (RW[0][q] > .004) add(0, canyonH(x, z), 16);
    if (RW[1][q] > .004) add(1, peaksH(x, z), 40);
    add(2, -.35 + fbm(x * .035, z * .035, 3) * 2.1 + fbm(x * .009, z * .009, 2) * 1.5, 18);
    if (RW[3][q] > .004) add(3, 13 + fbm(x * .007, z * .007, 4) * 13 + fbm(x * .03, z * .03, 3) * 2, 62);
    if (RW[4][q] > .004) add(4, dunesH(x, z), 95);
    if (RW[5][q] > .004) add(5, coveH(x, z), 26);
    add(6, 14 + fbm(x * .012, z * .012, 3) * 2.5, 60);
    add(7, 3, 50);
    { const sw = smooth(.25, .6, RW[2][q]) * smooth(4, 26, d); H[q] = lerp(Math.max(h, .012 * d + Math.min(d * .07, 1.6)), .35 + fbm(x * .035, z * .035, 3) * 2.3 + fbm(x * .009, z * .009, 2) * 1.4, sw); }
  } else {
    const e = -d; let y = -(e * .075 + smooth(12, 90, e) * 7 + smooth(90, 400, e) * 20) + fbm(x * .02, z * .02, 3) * Math.min(2.2, e * .04);
    const lag = RW[7][q]; // lagoon: scooped basins between coral shelves
    if (lag > .05 && x > W(728, 0)[0]) y = lerp(y, -(2.2 + smooth(8, 70, e) * 7.5 + fbm(x * .03, z * .03, 3) * 4.2), clamp(lag * 1.3) * (1 - smooth(W(0, 745)[1], W(0, 790)[1], z)));
    H[q] = Math.max(y, -34);
  }
  for (const s of L.ISLETS) { const dd = Math.hypot(x - s[0], z - s[1]) + fbm(x * .04, z * .04, 2) * s[2] * .3; if (dd < s[2] * 2.2) { const t = 1 - dd / s[2]; H[q] = Math.max(H[q], t > 0 ? Math.pow(t, .8) * s[3] : t * 9); } }
  for (const s of L.SEA_ROCKS) { const dd = Math.hypot(x - s[0], z - s[1]) + fbm(x * .15, z * .15, 2) * 2.5; if (dd < s[2] * 1.7) H[q] = Math.max(H[q], lerp(-12, s[3], smooth(1.25, .15, dd / s[2])) * (.8 + .3 * noise2(x * .2, z * .2))); }
}
for (const R of L.REEF) { // coral rock crescent
  for (let k = 0; k < R.length - 1; k++) { const a = R[k], b = R[k + 1];
    box(Math.min(a[0], b[0]) - 40, Math.min(a[1], b[1]) - 40, Math.max(a[0], b[0]) + 40, Math.max(a[1], b[1]) + 40, (x, z, q) => {
      const [d, t] = segDist(x, z, a[0], a[1], b[0], b[1]), dd = d + fbm(x * .06, z * .06, 3) * 9, top = lerp(a[2], b[2], t) + fbm(x * .11, z * .11, 3) * 2.2;
      H[q] = Math.max(H[q], lerp(top, -12, smooth(5, 30, dd)));
    }); }
}
function box(x0, z0, x1, z1, fn) {
  const i0 = Math.max(0, Math.floor((x0 - X0) / STEP)), i1 = Math.min(NX - 1, Math.ceil((x1 - X0) / STEP)), j0 = Math.max(0, Math.floor((z0 - Z0) / STEP)), j1 = Math.min(NZ - 1, Math.ceil((z1 - Z0) / STEP));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(X0 + i * STEP, Z0 + j * STEP, idx(i, j));
}
log('base');
// --- hydraulic erosion on the peaks (droplets)
{
  const R = rng(77), pk = RW[1]; let n = 0;
  const [ax, az] = W(400, 100), [bx, bz] = W(740, 345);
  while (n < 60000) {
    let px = (R.range(ax, bx) - X0) / STEP, pz = (R.range(az, bz) - Z0) / STEP; n++;
    if (pk[idx(px | 0, pz | 0)] < .4) continue;
    let dx = 0, dz = 0, sp = 1, wa = 1, sed = 0;
    for (let s = 0; s < 55; s++) {
      const i = px | 0, j = pz | 0; if (i < 2 || j < 2 || i > NX - 3 || j > NZ - 3) break;
      const u = px - i, v = pz - j, q = idx(i, j), a = H[q], b = H[q + 1], c = H[q + NX], d = H[q + NX + 1];
      const gx = (b - a) * (1 - v) + (d - c) * v, gz = (c - a) * (1 - u) + (d - b) * u, h = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
      dx = dx * .3 - gx * .7; dz = dz * .3 - gz * .7; const l = Math.hypot(dx, dz); if (l < 1e-4) break; dx /= l; dz /= l;
      const nx = px + dx, nz = pz + dz, ni = nx | 0, nj = nz | 0, nu = nx - ni, nv = nz - nj, m = idx(ni, nj); if (ni < 1 || nj < 1 || ni > NX - 3 || nj > NZ - 3) break;
      const nh = H[m] * (1 - nu) * (1 - nv) + H[m + 1] * nu * (1 - nv) + H[m + NX] * (1 - nu) * nv + H[m + NX + 1] * nu * nv, dh = nh - h;
      const cap = Math.max(-dh, .02) * sp * wa * 1.1; let am;
      if (sed > cap || dh > 0) am = dh > 0 ? Math.min(dh, sed) : (sed - cap) * .3; else am = -Math.min((cap - sed) * .22, -dh);
      sed -= am; const k = am * pk[q];
      H[q] += k * (1 - u) * (1 - v); H[q + 1] += k * u * (1 - v); H[q + NX] += k * (1 - u) * v; H[q + NX + 1] += k * u * v;
      sp = Math.sqrt(Math.max(0, sp * sp - dh * .6)); if (sp > 6) sp = 6; wa *= .98; px = nx; pz = nz;
    }
  }
}
for (let pass = 0; pass < 2; pass++) { const T = H.slice(); for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const q = idx(i, j); if (RW[1][q] > .05) H[q] = lerp(T[q], (T[q - 1] + T[q + 1] + T[q - NX] + T[q + NX]) / 4, .7 * RW[1][q]); } }
log('erosion');
const sample = (x, z) => { const fx = (x - X0) / STEP, fz = (z - Z0) / STEP, i = clamp(fx | 0, 0, NX - 2), j = clamp(fz | 0, 0, NZ - 2), u = fx - i, v = fz - j, q = idx(i, j); return (H[q] * (1 - u) + H[q + 1] * u) * (1 - v) + (H[q + NX] * (1 - u) + H[q + NX + 1] * u) * v; };
// --- chasm and river
const alongLine = (line, pad, fn) => { const xs = line.map(p => p[0]), zs = line.map(p => p[1]); box(Math.min(...xs) - pad, Math.min(...zs) - pad, Math.max(...xs) + pad, Math.max(...zs) + pad, (x, z, q) => { const d = lineDist(line, x, z); if (d < pad) fn(d, q, x, z); }); };
alongLine(L.CHASM, 46, (d, q, x, z) => { const dd = d + fbm(x * .04, z * .04, 3) * 7, inland = smooth(0, 20, CD[q]); if (inland > 0) H[q] = Math.min(H[q], lerp(7.5 + fbm(x * .05, z * .05, 2) * 1.2, 120, Math.pow(smooth(15, 34, dd), 1.4))); });
alongLine(L.RIVER, 80, (d, q, x, z) => { const dd = d + fbm(x * .05, z * .05, 2) * 3; H[q] = Math.min(H[q], dd < 9 ? -2.1 + 1.6 * smooth(4, 9, dd) : -.5 + Math.pow(dd - 9, 1.18) * .28); });
for (const p of L.POOLS) box(p.x - 90, p.z - 90, p.x + 90, p.z + 90, (x, z, q) => {
  const d = Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz) + fbm(x * .05, z * .05, 2) * .16;
  if (d < 1.9) H[q] = d < 1 ? lerp(p.y - p.depth, p.y + .25, Math.pow(d, 1.7)) : lerp(p.y + .25 + (d - 1) * 1.6, H[q], smooth(1.12, 1.9, d));
});
// --- flattened pads for buildings
const flat = (x0, z0, r, h, fall) => box(x0 - r - fall, z0 - r - fall, x0 + r + fall, z0 + r + fall, (x, z, q) => { const d = Math.hypot(x - x0, z - z0); if (d < r + fall) H[q] = lerp(h, H[q], smooth(r, r + fall, d)); });
for (const s of L.SITES) {
  if (s.ellipse) box(s.x - s.ellipse[0] - 70, s.z - s.ellipse[1] - 70, s.x + s.ellipse[0] + 70, s.z + s.ellipse[1] + 70, (x, z, q) => { const d = Math.hypot((x - s.x) / s.ellipse[0], (z - s.z) / s.ellipse[1]); H[q] = lerp(s.h, H[q], smooth(1.03, 1.22, d)); });
  else if (s.pad) flat(s.x, s.z, s.pad, s.h, s.h > 60 ? 9 : 14);
  if (s.type === 'ropeBridge') { const a = W(...s.a), b = W(...s.b); flat(a[0], a[1], 6, s.ha, 7); flat(b[0], b[1], 6, s.hb, 7);
    // guarantee a gap underneath the span
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]); box(Math.min(a[0], b[0]) - 14, Math.min(a[1], b[1]) - 14, Math.max(a[0], b[0]) + 14, Math.max(a[1], b[1]) + 14, (x, z, q) => { const [d, t] = segDist(x, z, a[0], a[1], b[0], b[1]), m = Math.min(t, 1 - t) * l; if (d < 13 && m > 8) H[q] = Math.min(H[q], lerp(s.ha, s.hb, t) - 5 - smooth(8, 18, m) * 9 + smooth(6, 13, d) * 3); });
  }
}
for (const h of L.HOUSES) flat(h.x, h.z, 9, clamp(sample(h.x, h.z), 3.6, 12), 8);
// --- paths: graded ribbons
const DIRT = new Float32Array(NX * NZ), profiles = [];
for (const p of L.PATHS) {
  const line = catmull(p.pts.map(q => [q[0], q[1], Number.isNaN(q[2]) ? Math.max(1.8, sample(q[0], q[1])) : q[2]]), 5);
  profiles.push([p, line]);
  const fall = 13, w = p.w * .5 + .8;
  const best = new Map();
  for (let k = 0; k < line.length - 1; k++) { const a = line[k], b = line[k + 1];
    box(Math.min(a[0], b[0]) - w - fall, Math.min(a[1], b[1]) - w - fall, Math.max(a[0], b[0]) + w + fall, Math.max(a[1], b[1]) + w + fall, (x, z, q) => {
      const [d, t] = segDist(x, z, a[0], a[1], b[0], b[1]); const o = best.get(q); if (d < w + fall && (!o || d < o[0])) best.set(q, [d, lerp(a[2], b[2], t)]); }); }
  for (const [q, [d, h]] of best) { const k = smooth(w, w + fall, d); if (DIRT[q] < .5) H[q] = lerp(h, H[q], k); else H[q] = lerp(H[q], h, (1 - k) * .5);
    const x = X0 + (q % NX) * STEP, z = Z0 + (q / NX | 0) * STEP; DIRT[q] = Math.max(DIRT[q], 1 - smooth(w * .55, w + 1.6, d + fbm(x * .2, z * .2, 2) * 1.3)); }
}
// pads win over the banks of paths
for (const s of L.SITES) if (s.pad && !s.ellipse) flat(s.x, s.z, s.pad * .8, s.h, s.pad * .35);
// --- tunnels: cover the bore, open the mouths
for (const t of L.TUNNELS) {
  if (t.through) continue; // runs down inside a building
  if (t.sun) { box(t.box[0] - 10, t.box[1] - 10, t.box[2] + 10, t.box[3] + 10, (x, z, q) => { for (const [d, y] of L.sunCover(x, z)) if (d < 9) { const [, b] = L.sunLocal(x, z); H[q] = Math.max(H[q], lerp(y, H[q], b > -26 ? smooth(0, 3.5, d) : smooth(2, 9, d))); } }); continue; }
  if (t.grid) { const G = t.grid, [fx, fz] = L.gridWorld(G, 6.5, 0); // solid ground over every room, and a grassy mound over the cellar stairs
    if (G.mound) box(fx - 24, fz - 24, fx + 24, fz + 24, (x, z, q) => { const [u, v] = L.gridLocal(G, x, z), d = Math.hypot((u - 6.5) * .9, v); if (u > -1) H[q] = Math.max(H[q], lerp(G.y + 7.4, H[q], smooth(3, G.mound, d))); });
    box(t.box[0] - 8, t.box[1] - 8, t.box[2] + 8, t.box[3] + 8, (x, z, q) => { const [u, v] = L.gridLocal(G, x, z); for (const [a, b, c, d, y, h] of [...G.rects, [5, G.hall, -2, 2, L.gridFloor(G, u), 3.6]]) { const e = Math.hypot(Math.max(a - u, 0, u - b), Math.max(c - v, 0, v - d)); if (e < 9 && u > 5) H[q] = Math.max(H[q], lerp(G.y + y + h + 2.2, H[q], smooth(2, 9, e))); } }); }
  else if (!t.rail) box(...t.box.map((v, i) => v + (i < 2 ? -20 : 20)), (x, z, q) => {
    let d = 1e9, y = 0; for (let i = 0; i < t.line.length - 1; i++) { const a = t.line[i], c = t.line[i + 1], [dd, k] = segDist(x, z, a[0], a[2], c[0], c[2]); if (dd < d) { d = dd; y = lerp(a[1], c[1], k); } }
    let nearMouth = false; for (const { p, out } of t.portals) if ((x - p[0]) * out[0] + (z - p[2]) * out[1] > -.5 && Math.hypot(x - p[0], z - p[2]) < 30) nearMouth = true;
    if (!nearMouth && d < 24) H[q] = Math.max(H[q], lerp(y + t.h + 5, H[q], smooth(t.room ? 6 : 9, t.room ? 15 : 24, d)));
    if (t.room && !nearMouth) { const e = Math.hypot(x - t.room.x, z - t.room.z) - t.room.R; if (e < 14) H[q] = Math.max(H[q], lerp(t.room.y + t.room.H + 4, H[q], smooth(2, 14, e))); }
  });
  for (const { p, out } of t.portals) box(p[0] - 26, p[2] - 26, p[0] + 26, p[2] + 26, (x, z, q) => {
    const dx = x - p[0], dz = z - p[2], a = dx * out[0] + dz * out[1], s = Math.abs(dx * out[1] - dz * out[0]);
    if (a > -.6 && a < 24) H[q] = lerp(p[1], H[q], Math.max(smooth(8, 22, a), smooth(6, 13, s)));
    else if (t.rail || t.grid) { if (a <= -.6 && a > -5.6) H[q] = lerp(p[1] + (t.grid?.notch || 7.5), H[q], smooth(3.4, 8, s)); } // a notch, so the cliff above stays whole
    else if (a <= -.6 && a > -12) H[q] = Math.max(H[q], lerp(p[1] + (t.room ? 5.6 : 8.5), H[q], smooth(8, 16, s)));
  });
}
// the runaway railway skims the terrace: keep the ground just under the sleepers
for (const p of L.RIDE.line) if (p[0] > -674) box(p[0] - 7, p[2] - 7, p[0] + 7, p[2] + 7, (x, z, q) => { const d = Math.hypot(x - p[0], z - p[2]), y = p[1] - .35; if (H[q] > y && H[q] < y + 9) H[q] = lerp(y, H[q], smooth(3, 7, d)); });
log('carving');
// --- gentle smoothing where it is not meant to be craggy
{ const T = H.slice(); for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const q = idx(i, j), a = (T[q - 1] + T[q + 1] + T[q - NX] + T[q + NX]) / 4; H[q] = lerp(T[q], a, Math.max(.12, (RW[4][q] + RW[6][q] + DIRT[q]) * .5 > .5 ? .5 : 0)); } }

// --- materials
const M = Array.from({ length: 9 }, () => new Uint8Array(NX * NZ));
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  const q = idx(i, j), h = H[q], x = X0 + i * STEP, z = Z0 + j * STEP, R = k => RW[k][q];
  const l = H[idx(Math.max(0, i - 1), j)], r = H[idx(Math.min(NX - 1, i + 1), j)], u = H[idx(i, Math.max(0, j - 1))], d = H[idx(i, Math.min(NZ - 1, j + 1))];
  const g = Math.hypot(r - l, d - u) / (2 * STEP), n1 = fbm(x * .045, z * .045, 3), w = new Float32Array(8);
  const cliff = smooth(.62, 1.05, g + n1 * .15);
  w[1] = R(6) + R(5) + R(1) * .8; w[2] = R(3) + R(2) * .35; w[3] = R(0) * .9; w[0] = R(4) + R(7) + R(0) * .35 * smooth(.1, .5, n1 + .2); w[6] = R(2);
  if (R(3) > .1) { const o = smooth(.1, .5, n1) * R(3); w[1] += o * .9; w[2] -= o * .7; }
  const snow = R(1) * smooth(66, 112, h + n1 * 30) * (1 - smooth(1.1, 1.9, g)); // snow settles high up on gentler slopes
  for (let k = 0; k < 8; k++) w[k] *= 1 - snow; w[5] = snow * 1.3;
  const red = smooth(.25, .6, R(0));
  for (let k = 0; k < 8; k++) w[k] *= 1 - cliff; w[3] += cliff * red; w[4] += cliff * (1 - red) * (1 - smooth(.5, .9, R(4))); w[0] += cliff * (1 - red) * smooth(.5, .9, R(4));
  if (R(1) > .3 && cliff < .9) w[4] += R(1) * smooth(.35, .75, g + n1 * .2) * .9 * (1 - snow * .8);
  if (L.ISLETS.some(s => Math.hypot(x - s[0], z - s[1]) < s[2] * 1.4 + 6)) { w.fill(0); const k = smooth(2.2, 4, h + n1); w[1] = k * (1 - cliff); w[0] = (1 - k) * (1 - cliff); w[4] = cliff; }
  const beach = (1 - smooth(1.6, 3.4, h + n1 * 1.2)) * (1 - R(2) * .85) * (1 - cliff * .8) * (CD[q] < 70 || h < .3 ? 1 : 0);
  for (let k = 0; k < 8; k++) w[k] *= 1 - beach; w[0] += beach;
  if (R(7) > .4 && h > -5) { const c = smooth(.35, .8, g) * .8; w[4] += c; }
  let dirt = DIRT[q] * (h > .4 ? 1 : 0) * (1 - cliff * .5); if (R(4) > .5) dirt *= .55; if (R(1) > .3 && h > 95) dirt *= .75;
  for (let k = 0; k < 8; k++) w[k] *= 1 - dirt; w[7] += dirt;
  let s = 0; for (let k = 0; k < 8; k++) s += w[k] = Math.max(0, w[k]); for (let k = 0; k < 8; k++) M[k][q] = Math.round(w[k] / s * 255);
}
log('materials');
// --- horizon ambient occlusion
{ const dirs = Array.from({ length: 8 }, (_, k) => [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)]), st = [1, 2, 4, 7, 12, 20];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const q = idx(i, j), h = H[q]; if (h < -6 && CD[q] < -40) { M[8][q] = 255; continue; } let o = 0;
    for (const [a, b] of dirs) { let m = 0; for (const s of st) { const ii = i + Math.round(a * s), jj = j + Math.round(b * s); if (ii < 0 || jj < 0 || ii >= NX || jj >= NZ) break; const t = (H[idx(ii, jj)] - h) / (s * STEP); if (t > m) m = t; } o += m / Math.sqrt(1 + m * m); }
    M[8][q] = Math.round(255 * clamp(1 - o / 8 * .95)); } }
log('ao');
// --- write: delta-coded so it compresses well
const n = NX * NZ, out = new Uint8Array(n * 11);
for (let j = 0; j < NZ; j++) { let v = 0; for (let i = 0; i < NX; i++) { const q = idx(i, j), e = Math.round(clamp((H[q] - L.HMIN) / (L.HMAX - L.HMIN)) * 65535), dl = (e - v) & 65535; v = e; out[q] = dl & 255; out[q + n] = dl >> 8; } }
for (let k = 0; k < 9; k++) for (let j = 0; j < NZ; j++) { let v = 0; for (let i = 0; i < NX; i++) { const q = idx(i, j); out[n * (2 + k) + q] = (M[k][q] - v) & 255; v = M[k][q]; } }
const z = zlibSync(out, { level: 9 }); fs.writeFileSync(new URL('../public/world/island.bin', import.meta.url), z);
log(`wrote ${(z.length / 1e6).toFixed(2)} MB`);
// --- report path grades, and a preview picture for checking against the map
for (const [p, line] of profiles) { let g = 0, at; for (let k = 1; k < line.length; k++) { const a = line[k - 1], b = line[k], s = Math.abs(sample(b[0], b[1]) - sample(a[0], a[1])) / Math.hypot(b[0] - a[0], b[1] - a[1]); if (s > g) { g = s; at = L.toMap(b[0], b[1]).map(Math.round); } } if (g > .8) console.log('steep path', g.toFixed(2), 'near', at); }
if (process.argv[2]) {
  const col = [[232, 206, 140], [118, 165, 74], [66, 116, 58], [186, 92, 54], [128, 128, 130], [240, 245, 250], [84, 92, 60], [176, 140, 96]], px = Buffer.alloc(n * 3);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const q = idx(i, j), a = H[q], b = H[idx(Math.min(NX - 1, i + 1), Math.min(NZ - 1, j + 1))], s = clamp(1 + (a - b) * .22, .45, 1.5) * M[8][q] / 255;
    for (let c = 0; c < 3; c++) { let v = 0; for (let k = 0; k < 8; k++) v += col[k][c] * M[k][q] / 255; v *= s; if (a < 0) v = lerp(v, [40, 130, 170][c], clamp(.35 - a * .06)); px[q * 3 + c] = clamp(v, 0, 255); } }
  await sharp(px, { raw: { width: NX, height: NZ, channels: 3 } }).png().toFile(process.argv[2]);
}
