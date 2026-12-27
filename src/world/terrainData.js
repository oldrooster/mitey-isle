// Height, normal and material queries over the baked island.
import { X0, Z0, NX, NZ, STEP, HMIN, HMAX } from './layout.js';
export class TerrainData {
  constructor(height, mat) { this.h = height; this.mat = mat; } // Float32Array, Uint8Array (12 bytes/cell planar: mat0, mat1, misc)
  static decode(buf) { // Uint16 delta-coded heights followed by 9 byte planes
    const n = NX * NZ, src = new Uint8Array(buf), h = new Float32Array(n);
    let p = 0;
    for (let j = 0; j < NZ; j++) { let v = 0; for (let i = 0; i < NX; i++, p++) { v = (v + (src[p] | src[p + n] << 8)) & 65535; h[p] = HMIN + v / 65535 * (HMAX - HMIN); } }
    const mat = new Uint8Array(n * 9);
    for (let k = 0; k < 9; k++) for (let j = 0; j < NZ; j++) { let v = 0; for (let i = 0; i < NX; i++) { const q = j * NX + i; v = (v + src[n * (2 + k) + q]) & 255; mat[n * k + q] = v; } }
    return new TerrainData(h, mat);
  }
  height(x, z) { // same triangle split as the rendered mesh
    let fx = (x - X0) / STEP, fz = (z - Z0) / STEP;
    if (fx < 0 || fz < 0 || fx >= NX - 1 || fz >= NZ - 1) return -30;
    const i = fx | 0, j = fz | 0; fx -= i; fz -= j;
    const h = this.h, a = h[j * NX + i], b = h[j * NX + i + 1], c = h[(j + 1) * NX + i], d = h[(j + 1) * NX + i + 1];
    return fx + fz < 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  }
  normal(x, z, out, e = 1.2) {
    const l = this.height(x - e, z), r = this.height(x + e, z), u = this.height(x, z - e), d = this.height(x, z + e);
    const nx = l - r, nz = u - d, ny = 2 * e, k = 1 / Math.hypot(nx, ny, nz);
    out.x = nx * k; out.y = ny * k; out.z = nz * k; return out;
  }
  weight(k, x, z) { // 0 sand 1 grass 2 jungle 3 redrock 4 rock 5 snow 6 mud 7 dirt 8 ao
    const i = Math.round((x - X0) / STEP), j = Math.round((z - Z0) / STEP);
    if (i < 0 || j < 0 || i >= NX || j >= NZ) return 0;
    return this.mat[NX * NZ * k + j * NX + i] / 255;
  }
}
