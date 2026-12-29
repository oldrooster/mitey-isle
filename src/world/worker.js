// Background builder: decodes the island and produces terrain chunks, vegetation and sites
// as transferable buffers so streaming never blocks the frame.
import { unzlibSync } from 'fflate';
import { BufferGeometry, BufferAttribute, DataUtils } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { TerrainData } from './terrainData.js';
import { X0, Z0, NX, NZ, STEP, CHUNK, SITES, GRIDS, gridLocal, regionWeights, blocked, isHole, POOLS, ISLETS } from './layout.js';
import { SCATTER } from './flora.js';
import { buildSite } from './sites/index.js';
import { buffersOf } from './kit.js';
import { rng, fbm, noise2 } from '../core/noise.js';
let T;
const CELL = 64;

function maps() { // GPU textures derived from the baked data
  const n = NX * NZ, m0 = new Uint8Array(n * 4), m1 = new Uint8Array(n * 4), nr = new Uint8Array(n * 4), hf = new Uint16Array(n), h = T.h, mat = T.mat;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const q = j * NX + i, p = q * 4; for (let k = 0; k < 4; k++) { m0[p + k] = mat[n * k + q]; m1[p + k] = mat[n * (k + 4) + q]; }
    const nx = h[j * NX + Math.max(0, i - 1)] - h[j * NX + Math.min(NX - 1, i + 1)], nz = h[Math.max(0, j - 1) * NX + i] - h[Math.min(NZ - 1, j + 1) * NX + i], l = 1 / Math.hypot(nx, 4, nz);
    nr[p] = (nx * l * .5 + .5) * 255; nr[p + 1] = (nz * l * .5 + .5) * 255; nr[p + 2] = mat[n * 8 + q]; nr[p + 3] = 255; hf[q] = DataUtils.toHalfFloat(h[q]);
  }
  return { m0, m1, nr, hf };
}
function chunk({ cx, cz, lod }) {
  const st = [1, 2, 4, 8, 16][lod], n = CHUNK / STEP / st, i0 = cx * CHUNK / STEP, j0 = cz * CHUNK / STEP, w = n + 1, P = [], I = [], h = T.h; let lo = 1e9, hi = -1e9;
  const H = (i, j) => h[Math.min(NZ - 1, j0 + j * st) * NX + Math.min(NX - 1, i0 + i * st)];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const y = H(i, j); P.push(i * st * STEP, y, j * st * STEP); if (y < lo) lo = y; if (y > hi) hi = y; }
  if (hi < -27) return { empty: true };
  const holes = lod < 3, ox = X0 + cx * CHUNK, oz = Z0 + cz * CHUNK, s = st * STEP;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = j * w + i, b = a + 1, c = a + w, d = c + 1, x = ox + i * s, z = oz + j * s;
    if (!(holes && isHole(x + s / 3, z + s / 3))) I.push(a, c, b); if (!(holes && isHole(x + s * 2 / 3, z + s * 2 / 3))) I.push(b, c, d);
  }
  const sk = 2 + st * 1.6, edge = (i, j) => { P.push(i * st * STEP, H(i, j) - sk, j * st * STEP); return P.length / 3 - 1; }; // skirts hide LOD seams
  for (const [f, flip] of [[t => [t, 0], 0], [t => [t, n], 1], [t => [0, t], 1], [t => [n, t], 0]]) { let pa = -1, pb; for (let t = 0; t <= n; t++) { const [i, j] = f(t), a = j * w + i, b = edge(i, j); if (pa >= 0) flip ? I.push(pa, pb, a, a, pb, b) : I.push(pa, a, pb, a, b, pb); pa = a; pb = b; } }
  const position = new Float32Array(P), index = new Uint16Array(I); return { position, index, lo: lo - sk, hi };
}
const wt = new Float32Array(8), nrm = {}, onIslet = (x, z) => ISLETS.some(s => Math.hypot(x - s[0], z - s[1]) < s[2] * 1.5 + 8);
const weights = (x, z, o, sh, ix = x, iz = z) => { if (onIslet(ix, iz)) { o.fill(0); o[5] = 1; return o; } return regionWeights(x, z, o, sh); };
function scatter({ cx, cz, big }) { // one 64 m cell; big = trees (kept for the whole island)
  const ox = X0 + cx * CELL, oz = Z0 + cz * CELL, out = {}, cols = [], R = rng(cx * 7919 + cz * 104729 + (big ? 1 : 2)), taken = [];
  weights(ox + CELL / 2, oz + CELL / 2, wt, 7); if (ISLETS.some(s => Math.hypot(ox + 32 - s[0], oz + 32 - s[1]) < s[2] * 1.5 + 55)) wt[5] = 1;
  for (const s of SCATTER) {
    if (!!s.big !== !!big) continue; let m = s.reg.sea || 0; for (const k in s.reg) if (k !== 'sea') m = Math.max(m, s.reg[k] * Math.min(1, wt[k] * 1.6)); if (m < .06) continue;
    const n = Math.floor(s.d * m + R()), list = []; if (!n) continue; const sx = R() * 99;
    for (let i = 0; i < n; i++) {
      const x = ox + R() * CELL, z = oz + R() * CELL, r = R(), rot = R() * 6.283; if (s.cl && noise2(x * .045 + sx, z * .045) < .5 + r * .1) continue;
      const y = T.height(x, z); if (y < s.h[0] || y > s.h[1]) continue; T.normal(x, z, nrm, 1.5); const slope = Math.sqrt(1 - nrm.y * nrm.y) / nrm.y; if (slope > s.slope) continue;
      weights(x + fbm(x * .012, z * .012, 2) * 34, z, wt, 8, x, z); let q = y < 14 && s.reg.sea || 0; for (const k in s.reg) if (k !== 'sea') q = Math.max(q, s.reg[k] * wt[k]); if (q < .28 && q < R() * .5) continue;
      if (s.mat && T.weight(s.mat[0], x, z) < s.mat[1]) continue; if (T.weight(7, x, z) > .25 || (s.notSand && T.weight(0, x, z) > .4)) continue;
      if (blocked(x, z, s.big ? 2.5 : .4) && !(y < -1 && s.cl)) continue; const sc = s.s[0] + (s.s[1] - s.s[0]) * r;
      if (POOLS.some(p => Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz) < 1.08)) continue;
      if (s.sp) { let ok = true; for (const t of taken) if (Math.hypot(t[0] - x, t[1] - z) < (t[2] + s.sp) / 2) { ok = false; break; } if (!ok) continue; taken.push([x, z, s.sp]); }
      const c = Math.cos(rot) * sc, a = Math.sin(rot) * sc; let yy = s.float ? .02 : y - .05 - slope * (s.r || .2) * .5;
      if (s.t.startsWith('rock') || (y < -1 && !s.float)) { // tilt with the slope a little
        const kx = -nrm.x / nrm.y * .7, kz = -nrm.z / nrm.y * .7; list.push(c, (c * kx - a * kz), -a, 0, 0, sc, 0, 0, a, a * kx + c * kz, c, 0, x, yy, z, 1);
      } else list.push(c, 0, -a, 0, 0, sc * (.92 + r * .16), 0, 0, a, 0, c, 0, x, yy, z, 1);
      if (s.r) cols.push(x, z, yy, s.r * sc, s.t.startsWith('rock') ? 1.05 * sc : 30, s.t.startsWith('rock') ? 1 : 0);
    }
    if (list.length) out[s.t] = new Float32Array(list);
  }
  return { cells: out, cols: new Float32Array(cols) };
}
function grass({ cx, cz, n }) { // 16 m tufts cell
  const S = 16, ox = X0 + cx * S, oz = Z0 + cz * S, R = rng(cx * 331 + cz * 7717), g = [], d = []; if (T.height(ox + 8, oz + 8) < -2) return { g: new Float32Array(0), d: new Float32Array(0) };
  for (let i = 0; i < n; i++) { const x = ox + R() * S, z = oz + R() * S, a = T.weight(1, x, z), j = T.weight(2, x, z), m = T.weight(6, x, z), s = T.weight(0, x, z), r = R(), y = T.height(x, z), rot = R() * 6.28; if (y < .35) continue; const p = a + j * .5 + m * .4; const dry = s > .55 && r < .035 && y > 3.5; if (!dry && (p < .35 || r > p * 1.15 || (a + j + m < .55))) continue; if (blocked(x, z, -1)) { continue; }
    const sc = (.75 + R() * .7) * (dry ? 1.3 : .75 + fbm(x * .05, z * .05, 2) * .5 + .3), c = Math.cos(rot) * sc, q = Math.sin(rot) * sc; (dry ? d : g).push(c, 0, -q, 0, 0, sc, 0, 0, q, 0, c, 0, x, y, z, 1); }
  return { g: new Float32Array(g), d: new Float32Array(d) };
}
function split(o, size, at = (x, z) => Math.floor(x / size) + ',' + Math.floor(z / size)) { // cut a big site into tiles so it can be culled and LOD'ed piecewise
  const tri = new Map(), P = o.position, I = o.index; for (let i = 0; i < I.length; i += 3) { const x = (P[I[i] * 3] + P[I[i + 1] * 3] + P[I[i + 2] * 3]) / 3, z = (P[I[i] * 3 + 2] + P[I[i + 1] * 3 + 2] + P[I[i + 2] * 3 + 2]) / 3, k = at(x, z); let a = tri.get(k); if (!a) tri.set(k, a = []); a.push(I[i], I[i + 1], I[i + 2]); }
  return [...tri].map(([key, l]) => { const mp = new Map(), idx = new Uint32Array(l.length); let n = 0; l.forEach((v, i) => { let q = mp.get(v); if (q === undefined) mp.set(v, q = n++); idx[i] = q; }); const pick = (s, c, A) => { const d = new A(n * c); for (const [v, q] of mp) for (let e = 0; e < c; e++) d[q * c + e] = s[v * c + e]; return d; }; return { key, position: pick(P, 3, Float32Array), normal: pick(o.normal, 4, Int8Array), color: pick(o.color, 4, Uint8Array), uv: pick(o.uv, 2, Float32Array), misc: pick(o.misc, 4, Uint8Array), index: idx }; });
}
function site({ i, lod }) {
  const s = SITES[i], { out, y0 } = buildSite(s, lod, T); let bvh = null;
  if (out.cpos) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(out.cpos, 3)); g.setIndex(new BufferAttribute(out.cindex, 1)); const b = new MeshBVH(g, { maxLeafSize: 8 }); bvh = MeshBVH.serialize(b, { cloneBuffers: false }); out.cindex = g.index.array; }
  const parts = s.r > 90 ? split(out, 64) : (G => G && !lod && split(out, 22, (x, z) => { const [u, v] = gridLocal(G, x + s.x, z + s.z); return Math.floor((u - G.hall) / 22) + ',' + Math.floor((v - G.c * (8 - G.enter)) / 24); }))(GRIDS.find(g => g.id === s.tunnel)) || [{ key: 'all', ...out }]; return { y0, parts: parts.map(({ key, position, normal, color, uv, misc, index }) => ({ key, position, normal, color, uv, misc, index })), lights: out.lights, marks: out.marks, cpos: out.cpos, cindex: out.cindex, ctag: out.ctag, bvh };
}
const F = { chunk, scatter, grass, site, maps };
self.onmessage = ({ data: { id, fn, a } }) => {
  if (fn === 'init') { const raw = unzlibSync(new Uint8Array(a.buf)); T = TerrainData.decode(raw.buffer); if (!a.main) return postMessage({ id, r: {} }); const m = maps(), h = T.h.slice(), mat = T.mat.slice(); return postMessage({ id, r: { ...m, h, mat } }, [m.m0.buffer, m.m1.buffer, m.nr.buffer, m.hf.buffer, h.buffer, mat.buffer]); }
  const r = F[fn](a), tr = new Set(); const walk = o => { if (!o || typeof o !== 'object') return; if (ArrayBuffer.isView(o)) return void tr.add(o.buffer); if (o instanceof ArrayBuffer) return void tr.add(o); for (const k in o) if (k !== 'lights' && k !== 'marks') walk(o[k]); }; walk(r); postMessage({ id, r }, [...tr]);
};
void buffersOf;
