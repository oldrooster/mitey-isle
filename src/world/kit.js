// Kit: a tiny procedural modeller. Everything built on the island goes through it, so a
// whole site ends up as ONE draw call (vertex colour + texture-array layer per vertex).
// It never touches the DOM, so it runs in the worker as well as on the main thread.
import { Matrix4, Vector3, Euler, Quaternion } from 'three';
import { rng, noise2, clamp } from '../core/noise.js';

export const TEX = ['sand', 'grass', 'jungle', 'redrock', 'rock', 'snow', 'mud', 'dirt', 'planks', 'stone', 'bark', 'leaves', 'roof', 'cloth', 'thatch', 'sandstone', 'cobble', 'paint'];
export const LAYER = Object.fromEntries(TEX.map((n, i) => [n, i]));
const TILE = { sand: 4, grass: 3, jungle: 3.5, redrock: 7, rock: 6, snow: 5, mud: 4, dirt: 4, planks: 1.7, stone: 3.4, bark: 1.6, leaves: 1.7, roof: 1.9, cloth: 3, thatch: 1.8, sandstone: 4.2, cobble: 2.6, paint: 3 };
const v = new Vector3(), n = new Vector3(), M = new Matrix4(), Q = new Quaternion(), E = new Euler(), S = new Vector3(1, 1, 1), T = new Vector3();
const lin = c => { c /= 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); };
const hex = h => [Math.sqrt(lin(h >> 16 & 255)), Math.sqrt(lin(h >> 8 & 255)), Math.sqrt(lin(h & 255))]; // stored as sqrt(linear)

class Buf { // growable typed array
  constructor(A, cap = 4096) { this.a = new A(cap); this.n = 0; }
  push3(a, b, c) { if (this.n + 4 > this.a.length) this.grow(); const q = this.a; q[this.n++] = a; q[this.n++] = b; q[this.n++] = c; }
  push4(a, b, c, d) { if (this.n + 4 > this.a.length) this.grow(); const q = this.a; q[this.n++] = a; q[this.n++] = b; q[this.n++] = c; q[this.n++] = d; }
  push2(a, b) { if (this.n + 4 > this.a.length) this.grow(); this.a[this.n++] = a; this.a[this.n++] = b; }
  push1(a) { if (this.n + 4 > this.a.length) this.grow(); this.a[this.n++] = a; }
  grow() { const b = new this.a.constructor(this.a.length * 2); b.set(this.a); this.a = b; }
  done() { return this.a.slice(0, this.n); }
}

export class Kit {
  constructor({ lod = 0, seed = 1, solid = true } = {}) {
    this.lod = lod; this.r = rng(seed); this.solidDefault = solid;
    this.P = new Buf(Float32Array); this.N = new Buf(Int8Array); this.C = new Buf(Uint8Array); this.U = new Buf(Float32Array); this.X = new Buf(Uint8Array); this.I = new Buf(Uint32Array);
    this.cP = new Buf(Float32Array, 1024); this.cI = new Buf(Uint32Array, 1024); this.cT = new Buf(Uint8Array, 1024);
    this.m = new Matrix4(); this.stack = []; this.lights = [];
    this.col = [1, 1, 1]; this.lay = 17; this.o = {}; this.marks = []; this.dim = 0; this.bias = 0;
  }
  // --- state
  mat(layer, color) { this.lay = LAYER[layer]; this.tile = TILE[layer]; if (color !== undefined) this.col = hex(color); return this; }
  color(c) { this.col = hex(c); return this; }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) { this.stack.push(this.m.clone()); M.compose(T.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(s, s, s)); this.m.multiply(M); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  at(x, y, z, ry, rx, rz, s, fn) { if (typeof rx === 'function') { fn = rx; rx = rz = 0; s = 1; } this.push(x, y, z, ry, rx, rz, s); fn(this); this.pop(); return this; }
  light(x, y, z, color = 0xffb45a, size = 1, flicker = 1) { v.set(x, y, z).applyMatrix4(this.m); this.lights.push({ x: v.x, y: v.y, z: v.z, color, size, flicker }); }
  mark(type, data = {}) { const e = this.m.elements; v.set(0, 0, 0).applyMatrix4(this.m); this.marks.push({ ...data, type, x: v.x, y: v.y, z: v.z, yaw: Math.atan2(e[8], e[10]), s: Math.hypot(e[0], e[1], e[2]) }); return this; } // doors, rooms, people
  // no two pieces share a plane: each one is a couple of millimetres bigger than the last, so
  // flush faces never fight over the same depth
  eps(min) { this.bias = (this.bias + 1) % 17; return Math.min(this.bias * .0018, min * .08); }
  // --- core
  mesh(P, N, I, o = {}) { // P,N flat arrays; I triangle list
    if (o.detail && this.lod) return this;
    const base = this.P.n / 3, m = this.m, cnt = P.length / 3, vary = 1 + (this.r() - .5) * (o.vary ?? .14), hs = o.hue ? hex(o.hue) : null;
    let y0 = 1e9, y1 = -1e9; if (o.ao || o.top) for (let i = 1; i < P.length; i += 3) { if (P[i] < y0) y0 = P[i]; if (P[i] > y1) y1 = P[i]; }
    const e = o.glow ? Math.round(clamp(o.glow) * 255) : 0, k = 1 / (o.tile || this.tile || 3), top = o.top !== undefined ? hex(o.top) : null, off = this.r() * 7;
    const col = o.color !== undefined ? hex(o.color) : this.col, lay = o.layer ? LAYER[o.layer] : this.lay, und = o.under ?? this.dim;
    for (let i = 0; i < cnt; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2];
      v.set(x, y, z).applyMatrix4(m); n.set(a, b, c).transformDirection(m);
      this.P.push3(v.x, v.y, v.z); this.N.push4(n.x * 127, n.y * 127, n.z * 127, 0);
      const f = y1 > y0 ? (y - y0) / (y1 - y0) : 1, d = vary * (o.ao ? 1 - o.ao * (1 - f) * (1 - f) : 1);
      let R = col[0], G = col[1], B = col[2]; if (top) { R += (top[0] - R) * f; G += (top[1] - G) * f; B += (top[2] - B) * f; }
      const w = o.shade ? o.shade(x, y, z, i) : 1;
      this.C.push4(clamp(R * d * w) * 255, clamp(G * d * w) * 255, clamp(B * d * w) * 255, e);
      if (o.uv) this.U.push2(o.uv[i * 2] * k, o.uv[i * 2 + 1] * k);
      else { const ax = Math.abs(a), ay = Math.abs(b), az = Math.abs(c); // box projection in metres
        if (o.vert) { ax > az ? this.U.push2(y * k, z * k + off) : this.U.push2(y * k, x * k + off); }
        else if (ay > ax && ay > az) this.U.push2(x * k + off, z * k); else if (ax > az) this.U.push2(z * k + off, y * k); else this.U.push2(x * k + off, y * k); }
      const s = o.sway ? (typeof o.sway === 'function' ? o.sway(x, y, z) : o.sway) : 0;
      this.X.push4(lay, clamp(s) * 255, (o.gloss || 0) * 255, clamp(typeof und === 'function' ? und(x, y, z, a, b, c) : +und) * 255);
    }
    const p = P, det = o.keep;
    for (let i = 0; i < I.length; i += 3) { // auto-orient by vertex normals so primitives can't be inside out
      let a = I[i], b = I[i + 1], c = I[i + 2];
      if (!det) {
        const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2], wx = p[c * 3] - p[a * 3], wy = p[c * 3 + 1] - p[a * 3 + 1], wz = p[c * 3 + 2] - p[a * 3 + 2];
        const gx = uy * wz - uz * wy, gy = uz * wx - ux * wz, gz = ux * wy - uy * wx;
        if (gx * (N[a * 3] + N[b * 3] + N[c * 3]) + gy * (N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1]) + gz * (N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2]) < 0) { const t = b; b = c; c = t; }
      }
      this.I.push3(base + a, base + b, base + c);
    }
    if (o.collide ?? (this.solidDefault && !o.detail && !o.sway)) this.collider(P, I, o.tag || 0);
    return this;
  }
  collider(P, I, tag = 0) {
    const base = this.cP.n / 3;
    for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(this.m); this.cP.push3(v.x, v.y, v.z); this.cT.push1(tag); }
    for (let i = 0; i < I.length; i++) this.cI.push1(base + I[i]);
  }
  cbox(x, y, z, w, h, d, ry = 0, tag = 0) { // collision only
    const c = Math.cos(ry), s = Math.sin(ry), P = []; for (const Y of [0, h]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const u = a * w / 2, t = b * d / 2; P.push(x + u * c + t * s, y + Y, z - u * s + t * c); }
    this.collider(P, [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7], tag); return this;
  }
  // --- primitives. boxes/cylinders sit on y (their base)
  box(x, y, z, w, h, d, o = {}) {
    if (o.detail && this.lod) return this;
    const b = this.lod || o.bev === 0 ? 0 : Math.min(o.bev ?? .05, w * .3, h * .3, d * .3), tp = o.taper ?? 1, tz = o.taperZ ?? tp, j = o.jit || 0, ry = o.ry || 0, rx = o.rx || 0, rz = o.rz || 0, ep = this.eps(Math.min(w, h, d));
    const P = [], N = [], I = [], W = w / 2 + ep, H = h / 2 + ep, D = d / 2 + ep, H0 = h / 2, faces = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]], id = {};
    const J = {}; const jit = (sx, sy, sz) => { const k = sx + ',' + sy + ',' + sz; return J[k] || (J[k] = [(this.r() - .5) * j, (this.r() - .5) * j, (this.r() - .5) * j]); };
    for (const [ax, s] of faces) {
      const c = [];
      for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const sg = ax === 0 ? [s, p, q] : ax === 1 ? [p, s, q] : [p, q, s], e = [W, H, D].map((v, i) => i === ax ? v : v - b), t = jit(...sg);
        const f = sg[1] > 0 ? [tp, tz] : [1, 1];
        const px = sg[0] * e[0] * f[0] + t[0], py = sg[1] * e[1] + t[1], pz = sg[2] * e[2] * f[1] + t[2];
        c.push(P.length / 3); id[ax + '|' + sg] = P.length / 3; P.push(px, py + H0, pz); N.push(ax === 0 ? s : 0, ax === 1 ? s : 0, ax === 2 ? s : 0);
      }
      I.push(c[0], c[1], c[2], c[0], c[2], c[3]);
    }
    if (b) {
      const g = (ax, s) => id[ax + '|' + s];
      for (const a of [-1, 1]) for (const c of [-1, 1]) {
        I.push(g(0, [a, c, -1]), g(0, [a, c, 1]), g(1, [a, c, 1]), g(0, [a, c, -1]), g(1, [a, c, 1]), g(1, [a, c, -1]));
        I.push(g(0, [a, -1, c]), g(0, [a, 1, c]), g(2, [a, 1, c]), g(0, [a, -1, c]), g(2, [a, 1, c]), g(2, [a, -1, c]));
        I.push(g(1, [-1, a, c]), g(1, [1, a, c]), g(2, [1, a, c]), g(1, [-1, a, c]), g(2, [1, a, c]), g(2, [-1, a, c]));
        for (const e of [-1, 1]) I.push(g(0, [a, c, e]), g(1, [a, c, e]), g(2, [a, c, e]));
      }
    }
    const coll = o.collide ?? (this.solidDefault && !o.detail && !o.sway);
    this.push(x, y, z, ry, rx, rz); this.mesh(P, N, I, { ...o, collide: false });
    if (coll) { const c = [], K = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]; for (const Y of [0, 1]) for (const [a, e] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) c.push(a * (w / 2) * (Y ? tp : 1), Y * h, e * (d / 2) * (Y ? tz : 1)); this.collider(c, K, o.tag || 0); }
    return this.pop();
  }
  beam(a, b, w, h = w, o = {}) { // box from point a to b
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
    this.push(a[0], a[1], a[2], Math.atan2(dx, dz), -Math.asin(clamp(dy / l, -1, 1)));
    this.box(0, -h / 2, l / 2, w, h, l, o); return this.pop();
  }
  cyl(x, y, z, rb, rt, h, seg = 10, o = {}) { return this.lathe(x, y, z, [[rb, 0], [rt, h]], seg, o); }
  lathe(x, y, z, prof, seg = 12, o = {}) { // profile [[r,y],...] bottom to top. Closed at both ends; o.open leaves both off, o.bottom: false only the lower one
    if (o.detail && this.lod) return this; if (this.lod) seg = Math.max(5, seg >> 1);
    const P = [], N = [], I = [], uv = [], arc = o.arc ?? Math.PI * 2, a0 = o.a0 || 0, rot = o.square ? Math.PI / 4 : 0, flat = o.flat, ep = o.open || prof[prof.length - 1][0] < .02 ? 0 : this.eps(prof[prof.length - 1][0]); let len = 0; if (ep) { prof = prof.map(p => p.slice()); const e = prof[prof.length - 1], q = prof[prof.length - 2]; if (e[1] !== q[1]) e[1] += ep; }
    const ring = (r, yy, nr, ny, u) => { const s = P.length / 3; for (let i = 0; i <= seg; i++) { const a = a0 + rot + i / seg * arc, c = Math.sin(a), d = Math.cos(a); P.push(c * r, yy, d * r); N.push(c * nr, ny, d * nr); uv.push(i / seg * Math.max(...prof.map(p => p[0])) * arc, u); } return s; };
    for (let k = 0; k < prof.length - 1; k++) {
      const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], l = Math.hypot(r1 - r0, y1 - y0); if (!l) continue; const nr = (y1 - y0) / l, ny = (r0 - r1) / l;
      if (flat) { for (let i = 0; i < seg; i++) { const s = P.length / 3, A = [i, i + 1].map(q => a0 + rot + q / seg * arc), mid = (A[0] + A[1]) / 2, mr = Math.max(...prof.map(p => p[0]));
          for (const [r, yy, u] of [[r0, y0, len], [r1, y1, len + l]]) for (const q of A) { P.push(Math.sin(q) * r, yy, Math.cos(q) * r); N.push(Math.sin(mid) * nr, ny, Math.cos(mid) * nr); uv.push((q - a0) * mr, u); }
          I.push(s, s + 1, s + 3, s, s + 3, s + 2); } }
      else { const a = ring(r0, y0, nr, ny, len), b = ring(r1, y1, nr, ny, len + l); for (let i = 0; i < seg; i++) I.push(a + i, a + i + 1, b + i + 1, a + i, b + i + 1, b + i); }
      len += l;
    }
    if (!flat && prof.length > 2 && !o.hard) { // smooth normals between consecutive segments with a gentle crease
      const st = (seg + 1), segs = P.length / 3 / st / 2; for (let k = 0; k < segs - 1; k++) { const a = (k * 2 + 1) * st, b = (k * 2 + 2) * st; const dot = N[a * 3] * N[b * 3] + N[a * 3 + 1] * N[b * 3 + 1] + N[a * 3 + 2] * N[b * 3 + 2]; if (dot > .55) for (let i = 0; i < st * 3; i++) N[a * 3 + i] = N[b * 3 + i] = (N[a * 3 + i] + N[b * 3 + i]) / 2; } }
    if (!o.open) for (const [e, ny] of [[prof[0], -1], [prof[prof.length - 1], 1]]) if (e[0] > .001 && (ny > 0 || o.bottom !== false)) { const s = P.length / 3; P.push(0, e[1], 0); N.push(0, ny, 0); uv.push(0, 0); for (let i = 0; i <= seg; i++) { const a = a0 + rot + i / seg * arc; P.push(Math.sin(a) * e[0], e[1], Math.cos(a) * e[0]); N.push(0, ny, 0); uv.push(Math.sin(a) * e[0], Math.cos(a) * e[0]); if (i) I.push(s, s + i, s + i + 1); } }
    this.push(x, y, z, o.ry || 0, o.rx || 0, o.rz || 0); this.mesh(P, N, I, { ...o, uv: o.boxuv ? undefined : o.vert ? uv.map((q, i) => uv[i ^ 1]) : uv }); return this.pop();
  }
  sphere(x, y, z, r, o = {}) { // ellipsoid with optional lumps; o.s=[sx,sy,sz], o.y0 cuts the bottom
    if (o.detail && this.lod) return this; let seg = o.seg || 12, rows = Math.max(3, Math.round(seg * .6)); if (this.lod) { seg = Math.max(5, seg >> 1); rows = Math.max(3, rows >> 1); }
    const P = [], N = [], I = [], s = o.s || [1, 1, 1], lump = o.lump || 0, sd = this.r() * 50, lat0 = o.y0 !== undefined ? Math.acos(clamp(-o.y0, -1, 1)) : 0;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, b = lat0 + j / rows * (Math.PI - lat0), nx = Math.sin(b) * Math.sin(a), ny = -Math.cos(b), nz = Math.sin(b) * Math.cos(a);
      const q = 1 + lump * (noise2(nx * 2.3 + sd + ny, nz * 2.3 + ny * 1.7) * 2 - 1);
      P.push(nx * r * s[0] * q, ny * r * s[1] * q, nz * r * s[2] * q); const l = Math.hypot(nx / s[0], ny / s[1], nz / s[2]); N.push(nx / s[0] / l, ny / s[1] / l, nz / s[2] / l);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; I.push(a, a + 1, b + 1, a, b + 1, b); }
    this.push(x, y, z, o.ry || 0, o.rx || 0, o.rz || 0); this.mesh(P, N, I, o); return this.pop();
  }
  rock(x, y, z, r, o = {}) { // chunky faceted boulder
    if (o.detail && this.lod) return this; const seg = this.lod ? 5 : o.seg || 7, rows = this.lod ? 3 : Math.max(3, seg - 2), g = [], s = o.s || [1, .8, 1], sd = this.r() * 99;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) { const ii = i % seg, a = (ii + (j % 2) * .5) / seg * Math.PI * 2, b = j / rows * Math.PI, q = 1 + ((j === 0 || j === rows) ? 0 : (noise2(ii * 1.7 + sd, j * 1.9 + sd) - .5) * .55); g.push([Math.sin(b) * Math.sin(a) * r * s[0] * q, -Math.cos(b) * r * s[1] * q, Math.sin(b) * Math.cos(a) * r * s[2] * q]); }
    const P = [], N = [], I = [];
    const tri = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let nx = u[1] * w[2] - u[2] * w[1], ny = u[2] * w[0] - u[0] * w[2], nz = u[0] * w[1] - u[1] * w[0]; const l = Math.hypot(nx, ny, nz); if (l < 1e-6) return; nx /= l; ny /= l; nz /= l; if (nx * a[0] + ny * a[1] + nz * a[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
      for (const p of [a, b, c]) { const q = Math.hypot(...p), k = .45; I.push(P.length / 3); P.push(...p); const e = [nx * (1 - k) + p[0] / q * k, ny * (1 - k) + p[1] / q * k, nz * (1 - k) + p[2] / q * k], el = Math.hypot(...e); N.push(e[0] / el, e[1] / el, e[2] / el); } };
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = g[j * (seg + 1) + i], b = g[j * (seg + 1) + i + 1], c = g[(j + 1) * (seg + 1) + i + 1], d = g[(j + 1) * (seg + 1) + i]; tri(a, b, c); tri(a, c, d); }
    this.push(x, y, z, o.ry ?? this.r() * 6, o.rx || 0, o.rz || 0); this.mesh(P, N, I, { ao: .35, ...o }); return this.pop();
  }
  grid(fn, nu, nv, o = {}) { // parametric sheet fn(u,v)->[x,y,z]; o.double for two-sided cloth
    if (o.detail && this.lod) return this; if (this.lod) { nu = Math.max(1, nu >> 1); nv = Math.max(1, nv >> 1); }
    const P = [], N = [], I = [], uv = [], g = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) g.push(fn(i / nu, j / nv));
    const G = (i, j) => g[clamp(j, 0, nv) * (nu + 1) + clamp(i, 0, nu)];
    for (const side of o.double ? [1, -1] : [1]) {
      const s = P.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = G(i, j), a = G(i - 1, j), b = G(i + 1, j), c = G(i, j - 1), d = G(i, j + 1), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - c[0], wy = d[1] - c[1], wz = d[2] - c[2]; let x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; const l = (Math.hypot(x, y, z) || 1) * side; P.push(...p); N.push(x / l, y / l, z / l); uv.push(i / nu * (o.uvw || 3), j / nv * (o.uvh || 3)); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = s + j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1; side > 0 ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); }
    }
    return this.mesh(P, N, I, { keep: true, uv: o.boxuv ? undefined : uv, ...o });
  }
  tube(pts, r, seg = 6, o = {}) { // r number or fn(t)
    if (o.detail && this.lod) return this; if (this.lod) { seg = Math.max(3, seg >> 1); if (pts.length > 6) pts = pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1); }
    const P = [], N = [], I = [], uv = [], R = typeof r === 'function' ? r : () => r; let len = 0, up = new Vector3(0, 1, 0);
    const t = new Vector3(), b = new Vector3(), c = new Vector3();
    pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], d = pts[Math.min(pts.length - 1, i + 1)]; t.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]).normalize(); if (i === 0 && Math.abs(t.y) > .9) up.set(1, 0, 0); b.crossVectors(up, t).normalize(); c.crossVectors(t, b); up.copy(c); if (i) len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]); const q = R(i / (pts.length - 1));
      for (let k = 0; k <= seg; k++) { const w = k / seg * Math.PI * 2, x = Math.cos(w), y = Math.sin(w), nx = b.x * x + c.x * y, ny = b.y * x + c.y * y, nz = b.z * x + c.z * y; P.push(p[0] + nx * q, p[1] + ny * q, p[2] + nz * q); N.push(nx, ny, nz); uv.push(len, k / seg * 6.28 * Math.max(q, .1)); } });
    for (let j = 0; j < pts.length - 1; j++) for (let k = 0; k < seg; k++) { const a = j * (seg + 1) + k, d = a + seg + 1; I.push(a, a + 1, d + 1, a, d + 1, d); }
    if (o.cap) for (const e of [0, pts.length - 1]) { const s = P.length / 3, p = pts[e], q = pts[e ? e - 1 : 1], l = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), m = p.map((v, i) => (v - q[i]) / l); P.push(...p); N.push(...m); uv.push(0, 0); for (let k = 0; k <= seg; k++) { const a = (e * (seg + 1) + k) * 3; P.push(P[a], P[a + 1], P[a + 2]); N.push(...m); uv.push(Math.cos(k / seg * 6.28) * .2, Math.sin(k / seg * 6.28) * .2); if (k) e ? I.push(s, s + k, s + k + 1) : I.push(s, s + k + 1, s + k); } } // sawn-off ends
    if (o.vert) for (let i = 0; i < uv.length; i += 2) [uv[i], uv[i + 1]] = [uv[i + 1], uv[i]];
    return this.mesh(P, N, I, { uv, ...o });
  }
  prism(pts, depth, o = {}) { // extrude a convex-ish 2D (x,y) outline along z, centred
    if (o.detail && this.lod) return this; const P = [], N = [], I = [], d = depth / 2 + this.eps(depth), c = pts.length; let ar = 0; for (let i = 0; i < c; i++) { const a = pts[i], b = pts[(i + 1) % c]; ar += a[0] * b[1] - b[0] * a[1]; } const sg = Math.sign(ar);
    for (const s of [1, -1]) { const b = P.length / 3; for (const p of pts) { P.push(p[0], p[1], s * d); N.push(0, 0, s); } for (let i = 1; i < c - 1; i++) I.push(b, b + i, b + i + 1); }
    for (let i = 0; i < c; i++) { const a = pts[i], b = pts[(i + 1) % c], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l * sg, ny = -(b[0] - a[0]) / l * sg, s = P.length / 3; P.push(a[0], a[1], d, b[0], b[1], d, b[0], b[1], -d, a[0], a[1], -d); for (let k = 0; k < 4; k++) N.push(nx, ny, 0); I.push(s, s + 1, s + 2, s, s + 2, s + 3); }
    return this.mesh(P, N, I, o);
  }
  arch(x, y, z, w, h, depth, thick, o = {}) { // free-standing arch: opening w x h (h to crown), wall thickness around it
    const pts = 8, r = w / 2, sp = h - r; this.push(x, y, z, o.ry || 0);
    this.box(-r - thick / 2, 0, 0, thick, sp, depth, o).box(r + thick / 2, 0, 0, thick, sp, depth, o);
    for (let i = 0; i < pts; i++) { const a = i / pts * Math.PI, b = (i + 1) / pts * Math.PI, q = r + thick; this.prism([[Math.cos(a) * r, sp + Math.sin(a) * r], [Math.cos(a) * q, sp + Math.sin(a) * q], [Math.cos(b) * q, sp + Math.sin(b) * q], [Math.cos(b) * r, sp + Math.sin(b) * r]], depth, { ...o, vary: .25 }); }
    return this.pop();
  }
  stairs(x, y, z, w, n, rise, run, o = {}) { // climbs towards +z
    this.push(x, y, z, o.ry || 0); for (let i = 0; i < n; i++) this.box(0, o.solid === false ? i * rise : 0, (i + .5) * run, w, o.solid === false ? rise : (i + 1) * rise, run, { ...o, ry: 0, collide: false, bev: .04 });
    const H = n * rise, D = n * run, W = w / 2; this.collider([-W, 0, -run * .4, W, 0, -run * .4, W, H, D - run * .4, -W, H, D - run * .4, W, H, D, -W, H, D, W, 0, D, -W, 0, D], [0, 2, 1, 0, 3, 2, 3, 5, 4, 3, 4, 2, 1, 2, 4, 1, 4, 6, 0, 7, 5, 0, 5, 3, 7, 6, 4, 7, 4, 5], 0); return this.pop();
  }
  leafy(x, y, z, r, count, o = {}) { // foliage puff: lumpy core + loose leaves that break up the outline
    const s = o.s || [1, .8, 1]; this.sphere(x, y, z, r * .93, { seg: o.seg || 9, lump: .22, s, ao: .5, vary: .16, collide: false, ...o });
    if (this.lod) return this; const P = [], N = [], I = [], sz = (o.leaf || .3);
    for (let i = 0; i < count; i++) {
      const u = this.r() * 2 - 1, a = this.r() * 6.283, q = Math.sqrt(1 - u * u), nx = q * Math.cos(a), ny = u, nz = q * Math.sin(a), px = nx * r * s[0], py = ny * r * s[1], pz = nz * r * s[2], b = this.r() * 6.283;
      const tx = Math.cos(b), tz = Math.sin(b), k = sz * (.7 + this.r() * .7), ox = nx * k * .75 + tx * k * .6, oy = ny * k * .75 - k * .25, oz = nz * k * .75 + tz * k * .6, wx = -tz * k * .42, wz = tx * k * .42, c = P.length / 3;
      P.push(px, py, pz, px + ox * .55 + wx, py + oy * .55 + k * .12, pz + oz * .55 + wz, px + ox * 1.25, py + oy * 1.25, pz + oz * 1.25, px + ox * .55 - wx, py + oy * .55 + k * .12, pz + oz * .55 - wz);
      for (let j = 0; j < 4; j++) N.push(nx, ny * .8 + .2, nz); I.push(c, c + 1, c + 2, c, c + 2, c + 3, c, c + 2, c + 1, c, c + 3, c + 2);
    }
    this.push(x, y, z); this.mesh(P, N, I, { keep: true, ao: .4, collide: false, ...o, s: undefined, detail: false }); return this.pop();
  }
  // --- output
  done(collide = true) {
    const out = { position: this.P.done(), normal: this.N.done(), color: this.C.done(), uv: this.U.done(), misc: this.X.done(), index: this.I.done(), lights: this.lights, marks: this.marks };
    if (collide && this.cI.n) { out.cpos = this.cP.done(); out.cindex = this.cI.done(); out.ctag = this.cT.done(); }
    return out;
  }
}
export const buffersOf = g => ['position', 'normal', 'color', 'uv', 'misc', 'index', 'cpos', 'cindex', 'ctag'].map(k => g[k]?.buffer).filter(Boolean);
