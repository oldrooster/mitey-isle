// Streams the island around the player: terrain LODs, sites, vegetation, lights and colliders.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { U, propMaterial, terrainMaterial, noiseTexture, loadTextures, dataTex } from './materials.js';
import { TerrainData } from './terrainData.js';
import { X0, Z0, CHUNK, CHUNKS_X, CHUNKS_Z, SITES, POOLS } from './layout.js';
import { SCATTER, buildFlora } from './flora.js';
import { meshFrom } from '../player/mitey.js';
const CELL = 64, GC = 16, CX = CHUNK * CHUNKS_X / CELL, CZ = CHUNK * CHUNKS_Z / CELL;

class Pool { // off-thread builders, promise based
  constructor(n) { this.w = []; this.p = new Map(); this.id = 0; for (let i = 0; i < n; i++) { const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.onmessage = e => { const q = this.p.get(e.data.id); this.p.delete(e.data.id); w.load--; q[0](e.data.r); }; w.onerror = e => { console.error('worker', e.message, e.filename, e.lineno); this.err?.(new Error('World builder failed: ' + (e.message || 'worker could not start'))); }; w.load = 0; this.w.push(w); } }
  call(fn, a, i, tr) { return new Promise((ok, no) => { const w = i === undefined ? this.w.reduce((a, b) => b.load < a.load ? b : a) : this.w[i]; w.load++; this.p.set(++this.id, [ok, no]); w.postMessage({ id: this.id, fn, a }, tr || []); }); }
}
class Flora { // one InstancedMesh per type and LOD, refilled from the visible cells
  constructor(world) { this.w = world; this.t = {}; for (const s of [...SCATTER.map(s => [s.t, s.big]), ['grass', 0], ['dryGrass', 0]]) this.t[s[0]] = { big: s[1], g: [0, 1, ...(s[1] ? [2] : [])].map(l => buildFlora(s[0], l)), m: [], n: [0, 0, 0] }; this.setup(); }
  setup() {
    const q = this.w.q; for (const k in this.t) { const t = this.t[k], gr = k === 'grass' || k === 'dryGrass', far = gr ? q.grass : t.big ? q.trees : q.small; t.far = far; t.near = t.big ? q.treeNear : gr ? far : far * .4; for (let l = 0; l < t.g.length; l++) { if (t.m[l]) { this.w.scene.remove(t.m[l]); t.m[l].dispose(); t.m[l].material.dispose(); t.m[l].geometry.dispose(); } const mat = propMaterial({ fade: far, hq: q.props && l === 0, side: gr ? THREE.DoubleSide : THREE.FrontSide }); if (gr) { mat.defines.GRASS = 1; mat.customProgramCacheKey = () => 'grass' + q.props; } const tmp = meshFrom(t.g[l], mat), im = new THREE.InstancedMesh(tmp.geometry, mat, 64); im.count = 0; im.frustumCulled = false; im.castShadow = l === 0 && !gr && (t.big || q.shadow > 1024) && !['mushroom', 'glowshroom', 'fern', 'reeds', 'shrub', 'flower', 'flowerRed', 'flowerWhite', 'flowerPurple', 'lily', 'starfish'].includes(k); im.receiveShadow = l === 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); t.m[l] = im; this.w.scene.add(im); } }
    this.dirty = true;
  }
  begin() { for (const k in this.t) this.t[k].n.fill(0); }
  put(k, l, a) { const t = this.t[k], m = t.m[l], n = a.length / 16, need = t.n[l] + n; if (need > m.instanceMatrix.count) { const cap = Math.max(need, m.instanceMatrix.count * 2), b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16); b.setUsage(THREE.DynamicDrawUsage); b.array.set(m.instanceMatrix.array.subarray(0, t.n[l] * 16)); m.dispose(); m.instanceMatrix = b; } m.instanceMatrix.array.set(a, t.n[l] * 16); t.n[l] = need; }
  split(k, big, a, f, d) { // cells that straddle a detail ring are sorted plant by plant
    const T = this.t[k], n1 = T.near, n2 = big ? n1 * 3.6 : 1e9, far = d + 92; if (d > n2 || (d > n1 && far < n2)) return this.put(k, d > n2 ? 2 : 1, a); if (far < n1) return this.put(k, 0, a);
    const o = this.bin ??= [[], [], []]; o[0].length = o[1].length = o[2].length = 0; for (let i = 0; i < a.length; i += 16) { const q = Math.hypot(a[i + 12] - f.x, a[i + 14] - f.z); o[q < n1 ? 0 : q < n2 ? 1 : 2].push(i); }
    for (let l = 0; l < 3; l++) { const q = o[l]; if (!q.length) continue; const t = this.tmp?.length >= q.length * 16 ? this.tmp : (this.tmp = new Float32Array(q.length * 32)); q.forEach((i, j) => { for (let e = 0; e < 16; e++) t[j * 16 + e] = a[i + e]; }); this.put(k, l, t.subarray(0, q.length * 16)); }
  }
  end() { for (const k in this.t) { const t = this.t[k]; for (let l = 0; l < t.m.length; l++) { const m = t.m[l]; m.count = t.n[l]; m.visible = m.count > 0 && !this.w.only; if (m.count) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = true; } } } }
}
// VITE_ISLAND_TEXT=1 builds read a base64 copy, for hosts that do not serve binary files
async function fetchIsland(base) {
  const text = import.meta.env.VITE_ISLAND_TEXT, r = await fetch(base + 'world/island.' + (text ? 'txt' : 'bin')); if (!r.ok) throw new Error('island data: ' + r.status); if (!text) return r.arrayBuffer();
  const s = atob((await r.text()).trim()), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer;
}
export class World {
  constructor(scene, renderer, q) { this.scene = scene; this.renderer = renderer; this.q = q; this.chunks = new Map(); this.cells = new Map(); this.trees = new Map(); this.grass = new Map(); this.sites = SITES.map((s, i) => ({ s, i, lod: -1, want: -1, tiles: new Map(), busy: false })); this.colliders = new Map(); this.lights = []; this.busy = 0; this.group = new THREE.Group(); scene.add(this.group); this.fr = new THREE.Frustum(); this.lastRefresh = { x: 1e9, z: 0, d: new THREE.Vector3() }; this.stats = {}; this.markVer = 0; }
  async init(base, progress) {
    U.uNoise.value = noiseTexture(); progress(.05, 'Unrolling the map');
    const buf = await fetchIsland(base); progress(.25, 'Raising the island');
    this.pool = new Pool(2); const fail = new Promise((_, no) => { this.pool.err = no; }); const copy = buf.slice(0); this.pool.call('init', { buf: copy }, 1, [copy]).then(() => { this.second = true; });
    const [m, tex] = await Promise.race([Promise.all([this.pool.call('init', { buf, main: 1 }, 0, [buf]), loadTextures(this.q.tex, base, this.renderer)]), fail]);
    this.data = new TerrainData(m.h, m.mat); U.uTex.value = tex; this.tex = this.q.tex; U.uMat0.value = dataTex(m.m0); U.uMat1.value = dataTex(m.m1); U.uNrm.value = dataTex(m.nr); U.uHeight.value = dataTex(m.hf, THREE.HalfFloatType, THREE.RedFormat, false); this.base = base;
    progress(.5, 'Planting palm trees'); this.makeMats(); this.flora = new Flora(this); this.ready = true;
  }
  makeMats() { const o = this.tm, p = this.pm; this.tm = terrainMaterial(this.q.terrain); this.tm.visible = !this.only; this.pm = propMaterial({ hq: this.q.props }); for (const c of this.chunks.values()) if (c.mesh) c.mesh.material = this.tm; for (const s of this.sites) for (const t of s.tiles.values()) for (const m of t.m) if (m) m.material = this.pm; o?.dispose(); p?.dispose(); }
  async setQuality(q) { const old = this.q; this.q = q; this.makeMats(); this.flora.setup(); this.lastRefresh.x = 1e9; if (q.grassN !== old.grassN) this.grass.clear(); if (q.tex !== this.tex) { this.tex = q.tex; const t = await loadTextures(q.tex, this.base, this.renderer); U.uTex.value.dispose(); U.uTex.value = t; } }
  height(x, z) { return this.data.height(x, z); }
  waterLevel(x, z) { for (const p of POOLS) if (((x - p.x) / p.rx) ** 2 + ((z - p.z) / p.rz) ** 2 < 1.7) return p.y; return 0; }
  // --- streaming -------------------------------------------------------------------
  update(focus, camera, force) {
    const q = this.q; let todo = []; const LD = [150, 300, 620, 1150, 1e9].map(d => d * q.lodScale); LD[4] = 1e9;
    for (let cz = 0; cz < CHUNKS_Z; cz++) for (let cx = 0; cx < CHUNKS_X; cx++) {
      const k = cz * 100 + cx, x = X0 + cx * CHUNK, z = Z0 + cz * CHUNK, d = Math.hypot(Math.max(x - focus.x, 0, focus.x - x - CHUNK), Math.max(z - focus.z, 0, focus.z - z - CHUNK)); let c = this.chunks.get(k);
      if (d > q.view * 1.12) { if (c && !c.busy) { this.dropChunk(k, c); } continue; } if (d > q.view) continue; let lod = 0; while (d > LD[lod]) lod++; if (c && c.lod >= 0 && lod > c.lod && d < LD[c.lod] * 1.12) lod = c.lod; // hysteresis
      if (!c) this.chunks.set(k, c = { lod: -1 }); if (c.empty || c.busy || c.lod === lod) continue; todo.push([d + (c.lod < 0 ? 0 : 40), () => this.loadChunk(k, c, cx, cz, lod)]);
    }
    const sx = Math.floor((focus.x - X0) / CELL), sz = Math.floor((focus.z - Z0) / CELL), R = Math.ceil(q.small / CELL) + 1;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const cx = sx + i, cz = sz + j; if (cx < 0 || cz < 0 || cx >= CX || cz >= CZ) continue; const k = cz * 100 + cx, d = this.cellDist(cx, cz, CELL, focus); if (d < q.small && !this.cells.has(k)) { todo.push([d + 20, () => (this.cells.set(k, { busy: 1 }), this.pool.call('scatter', { cx, cz }).then(r => { this.cells.set(k, { cx, cz, ...r }); this.flora.dirty = true; }))]); } }
    for (const [k, c] of this.cells) if (!c.busy && this.cellDist(c.cx, c.cz, CELL, focus) > q.small * 1.4 + 20) this.cells.delete(k);
    if (this.trees.size < CX * CZ) { let best = []; for (let cz = 0; cz < CZ; cz++) for (let cx = 0; cx < CX; cx++) { const k = cz * 100 + cx; if (!this.trees.has(k)) { const d = this.cellDist(cx, cz, CELL, focus); best.push([d + 60, k, cx, cz]); } } best.sort((a, b) => a[0] - b[0]); for (const [d, k, cx, cz] of best.slice(0, 12)) todo.push([d, () => { this.trees.set(k, { busy: 1 }); return this.pool.call('scatter', { cx, cz, big: 1 }).then(r => { this.trees.set(k, { cx, cz, ...r }); this.flora.dirty = true; }); }]); }
    const gx = Math.floor((focus.x - X0) / GC), gz = Math.floor((focus.z - Z0) / GC), GR = Math.ceil(q.grass / GC);
    for (let j = -GR; j <= GR; j++) for (let i = -GR; i <= GR; i++) { const cx = gx + i, cz = gz + j, k = cz * 1000 + cx, d = this.cellDist(cx, cz, GC, focus); if (d < q.grass && !this.grass.has(k)) { todo.push([d + 5, () => (this.grass.set(k, { busy: 1 }), this.pool.call('grass', { cx, cz, n: q.grassN }).then(r => { this.grass.set(k, { cx, cz, ...r }); this.flora.dirty = true; }))]); } }
    for (const [k, c] of this.grass) if (!c.busy && this.cellDist(c.cx, c.cz, GC, focus) > q.grass + 24) this.grass.delete(k);
    for (const e of this.sites) { const s = e.s, d = Math.hypot(s.x - focus.x, s.z - focus.z) - s.r; e.d = d; const near = q.siteNear * (e.lod === 0 ? 1.18 : 1); e.want = d < near ? 0 : d < q.siteFar && s.type !== 'tunnel' ? 1 : -1; if (s.type === 'tunnel' && d < q.siteFar * .5 && e.want < 0) e.want = 1; if (e.busy) continue; if (e.want < 0) { if (e.tiles.size) this.dropSite(e); continue; } const big = s.r > 90; if (e.want === 0 ? !e.have0 || (big && !e.have1) : !e.have1) todo.push([Math.max(0, d) * .5 + (e.want ? 90 : 0), () => this.loadSite(e, e.want === 0 && !e.have0 ? 0 : 1)]); if (e.want === 1 && e.have0) { if (e.have1) this.dropSite(e, 0); } this.tileLod(e, focus); }
    todo.sort((a, b) => a[0] - b[0]); const max = force ? 40 : 7; for (const t of todo) { if (this.busy >= max) break; this.busy++; Promise.resolve(t[1]()).then(() => { this.busy--; }); }
    this.pending = todo.length + this.busy; this.cull(focus, camera);
  }
  cellDist(cx, cz, S, f) { const x = X0 + cx * S, z = Z0 + cz * S; return Math.hypot(Math.max(x - f.x, 0, f.x - x - S), Math.max(z - f.z, 0, f.z - z - S)); }
  async loadChunk(k, c, cx, cz, lod) {
    c.busy = true; const r = await this.pool.call('chunk', { cx, cz, lod }); c.busy = false; c.lod = lod; if (r.empty) { c.empty = true; return; } if (this.chunks.get(k) !== c) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(r.position, 3)); g.setIndex(new THREE.BufferAttribute(r.index, 1)); g.boundingBox = new THREE.Box3(new THREE.Vector3(0, r.lo, 0), new THREE.Vector3(CHUNK, r.hi, CHUNK)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    if (c.mesh) { c.mesh.geometry.dispose(); c.mesh.geometry = g; } else { c.mesh = new THREE.Mesh(g, this.tm); c.mesh.position.set(X0 + cx * CHUNK, 0, Z0 + cz * CHUNK); c.mesh.matrixAutoUpdate = false; c.mesh.updateMatrix(); c.mesh.receiveShadow = true; this.group.add(c.mesh); } c.mesh.castShadow = lod < 2;
  }
  dropChunk(k, c) { if (c.mesh) { this.group.remove(c.mesh); c.mesh.geometry.dispose(); } this.chunks.delete(k); }
  async loadSite(e, lod) {
    e.busy = true; const r = await this.pool.call('site', { i: e.i, lod }, this.second && lod === 0 ? 1 : undefined); e.busy = false; e['have' + lod] = true; e.lod = lod === 0 ? 0 : e.lod; e.y0 = r.y0;
    for (const p of r.parts) { let t = e.tiles.get(p.key); if (!t) e.tiles.set(p.key, t = { m: [null, null] }); const m = meshFrom(p, this.pm); m.position.set(e.s.x, r.y0, e.s.z); m.geometry.computeBoundingSphere(); const b = m.geometry.boundingSphere; t.c = [e.s.x + b.center.x, e.s.z + b.center.z, b.radius]; m.matrixAutoUpdate = false; m.updateMatrix(); m.castShadow = lod === 0; m.visible = false; if (t.m[lod]) { this.group.remove(t.m[lod]); t.m[lod].geometry.dispose(); } t.m[lod] = m; this.group.add(m); }
    if (r.bvh) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(r.cpos, 3)); g.setIndex(new THREE.BufferAttribute(r.cindex, 1)); const bvh = MeshBVH.deserialize(r.bvh, g), box = new THREE.Box3(); bvh.getBoundingBox(box); const o = new THREE.Vector3(e.s.x, r.y0, e.s.z); box.translate(o); this.colliders.set(e.i, { bvh, box, o, tag: r.ctag, index: r.cindex }); }
    e.lights = r.lights.map(l => ({ ...l, x: l.x + e.s.x, y: l.y + r.y0, z: l.z + e.s.z })); this.lightsDirty = true; if (lod === 0) { e.marks = r.marks.map(m => ({ ...m, x: m.x + e.s.x, y: m.y + r.y0, z: m.z + e.s.z })); this.markVer++; } this.tileLod(e, this.focus || e.s);
  }
  // deep inside a dungeon nothing of the island can be seen, so none of it is drawn. id = the tunnel we are in, or ''
  seal(id) { if (id === (this.only || '')) return; this.only = id; this.tm.visible = !id; for (const e of this.sites) if (e.tiles.size) this.tileLod(e, this.focus || e.s); for (const k in this.flora.t) for (const m of this.flora.t[k].m) if (m) m.visible = !id && m.count > 0; this.lastRefresh.x = 1e9; }
  tileLod(e, f) { const rooms = e.s.tunnel && this.only && e.tiles.size > 1; const n = this.q.siteNear * (e.s.r > 90 ? .55 : 1); for (const t of e.tiles.values()) { const d = Math.hypot(t.c[0] - f.x, t.c[1] - f.z) - t.c[2]; let l = e.want === 0 && (e.s.r <= 90 || d < n) ? 0 : 1; if (!t.m[l]) l = 1 - l; if (e.s.r > 90 && !t.m[1] && e.have1 && d > n) l = -1; for (let i = 0; i < 2; i++) if (t.m[i]) t.m[i].visible = i === l && d < (rooms ? 15 : this.q.siteFar) && !e.s.way?.shut && (!this.only || e.s.id === this.only); } }
  dropSite(e, only) { for (const [k, t] of e.tiles) { for (let i = 0; i < 2; i++) if (t.m[i] && (only === undefined || only === i)) { this.group.remove(t.m[i]); t.m[i].geometry.dispose(); t.m[i] = null; e['have' + i] = false; } if (!t.m[0] && !t.m[1]) e.tiles.delete(k); } if (only === undefined || only === 0) { this.colliders.delete(e.i); if (e.marks) { e.marks = null; this.markVer++; } e.lod = -1; e.have0 = false; } if (only === undefined) { e.have1 = false; e.lights = null; this.lightsDirty = true; } }
  cull(focus, camera) {
    this.focus = focus; const L = this.lastRefresh, dir = camera.getWorldDirection(new THREE.Vector3()), moved = Math.hypot(camera.position.x - L.x, camera.position.z - L.z); this.tick = (this.tick || 0) + 1; if (!this.flora.dirty && moved < 4 && dir.dot(L.d) > .9965) return; if (this.flora.dirty && moved < 4 && dir.dot(L.d) > .9965 && this.tick % 10) return; L.x = camera.position.x; L.z = camera.position.z; L.d.copy(dir); this.flora.dirty = false;
    const cam = camera.clone(); cam.fov = Math.min(120, camera.fov + 16); cam.far = this.q.trees + 100; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const b = new THREE.Box3(), F = this.flora, f = camera.position; F.begin();
    const go = (map, S, big) => { for (const c of map.values()) { if (!c.cells && !c.g) continue; const d = this.cellDist(c.cx, c.cz, S, f), x = X0 + c.cx * S, z = Z0 + c.cz * S; const far = big ? this.q.trees : S === GC ? this.q.grass : this.q.small; if (d > far) continue; b.min.set(x - 6, -30, z - 6); b.max.set(x + S + 6, 290, z + S + 6); if (d > 24 && !this.fr.intersectsBox(b)) continue; if (c.g) { if (c.g.length) F.put('grass', 0, c.g); if (c.d.length) F.put('dryGrass', 0, c.d); } else for (const k in c.cells) F.split(k, big, c.cells[k], f, d); } };
    go(this.trees, CELL, 1); go(this.cells, CELL, 0); go(this.grass, GC, 0); F.end();
  }
  allLights() { if (this.lightsDirty) { this.lightsDirty = false; this.lights = this.sites.flatMap(e => e.lights || []); this.lightVer = (this.lightVer || 0) + 1; } return this.lights; }
}
