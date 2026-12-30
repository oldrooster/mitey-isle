// Quandary's Quarry, live: sunlight, ice, potions, songs, water and carts, all in the same eight rooms. The rules are in riddles.js.
import * as THREE from 'three';
import { GridRooms, END } from './gridrooms.js';
import * as RIDDLES from './riddles.js';
import { Cellar, mousehole, tallThing } from './cellar.js';
import { BEAT, Choir } from './choir.js';
import { Frozen } from './frozen.js';
import { sign } from './figures.js';
import { cartKit } from './minecarts.js';
import { keepsake } from './keepsakes.js';
import { KEEPS } from './story.js';
import { ANIMALS } from './songs.js';
import { GRIDS, gridU, gridV } from './layout.js';
import { turned, pads, place } from './gridplan.js';
import { DX, DZ } from './gridsolve.js';
import { C, TAU } from './sites/common.js';
import { damp, clamp } from '../core/noise.js';
import { nudge, save } from '../core/settings.js';
const G = GRIDS.find(g => g.id === 'quarry'), SIZE = [.34, 1, 1.85], BEAM = 1.38, DEEP = 1.2, SOLID = '#-+<>^v/\\STLO01234Kkj', CU = (gridU(G, -8.5) + gridU(G, -1.5)) / 2, CV = (gridV(G, 8.5) + gridV(G, 16.5)) / 2;
// the locks on the great chest, from left to right, and the order the rhyme asks for
export const LOCKS = ['tide', 'sun', 'witch', 'mine', 'ice', 'song'], ORDER = ['sun', 'ice', 'tide', 'mine', 'song', 'witch'], CHEST = [CU - 3.2, CV], RHYME = [CU + 1.2, CV - 3.4];
const lockAt = i => [CHEST[0] + 2.0, CHEST[1] - (i - 2.5) * .98], base = GridRooms.prototype;
// clear, slowly rippling water: the bottom shows through it, light plays over it, and it laps at the stones round the edge
const LEVEL = -.52, water = (c, d, a) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color(c) }, d: { value: new THREE.Color(d) }, a: { value: a }, t: { value: 0 } },
  vertexShader: 'attribute vec4 e; varying vec3 w; varying vec2 q; varying vec4 k; void main() { vec4 p = modelMatrix * vec4( position, 1. ); w = p.xyz; q = uv; k = e; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `uniform vec3 c, d; uniform float a, t; varying vec3 w; varying vec2 q; varying vec4 k;
void main() {
  vec2 p = w.xz * 2.1; p += .55 * vec2( sin( p.y * .9 + t * .55 ), cos( p.x * 1.1 - t * .48 ) ); p += .3 * vec2( sin( p.y * 2.1 - t * .8 ), cos( p.x * 1.9 + t * .7 ) );
  float n = sin( p.x * 1.3 ) * sin( p.y * 1.5 ), net = 1. - smoothstep( .0, .16, abs( n ) ), big = .5 + .5 * sin( w.x * 1.1 + t * .4 + sin( w.z * 1.4 - t * .3 ) );
  vec3 v = normalize( cameraPosition - w ), N = normalize( vec3( cos( p.x * 1.3 ) * .22, 1., cos( p.y * 1.5 ) * .22 ) ); float f = pow( 1. - max( dot( N, v ), 0. ), 3. ), g = pow( max( dot( N, normalize( v + vec3( .35, .8, .25 ) ) ), 0. ), 90. );
  vec4 s = mix( vec4( 9. ), vec4( q.y, 1. - q.x, 1. - q.y, q.x ), step( .5, k ) ); float m = min( min( s.x, s.y ), min( s.z, s.w ) ) - .038, lap = .034 + .012 * sin( t * 1.1 + p.x * 1.7 + p.y * 1.3 );
  float foam = smoothstep( lap + .012, lap, m ) * .5, shade = smoothstep( .3, .0, m );
  vec3 o = mix( d, c, big * .55 + .25 ); o = mix( o, d, shade * .45 ); o += c * net * .4 + vec3( net * .04 ); o = mix( o, mix( c, vec3( 1. ), .35 ), f * .4 ); o += g * .2; o = mix( o, mix( c, vec3( 1. ), .45 ), foam );
  gl_FragColor = vec4( o, clamp( a + net * .1 + f * .2 + g * .12 + foam, 0., .96 ) );
  #include <colorspace_fragment>
}` });
export class Quarry extends GridRooms {
  constructor(scene, phys, mats, ev) { super(scene, phys, mats, ev, G, RIDDLES, 'quarry'); this.queue = []; this.hop = new Map(); this.done = []; this.lid = this.won ? 1 : 0; }
  get shade() { return 0x0c0a12; } get home() { return this.s.x; } get glide() { return .24; }
  lost() { return false; }
  label(m) { return { shrink: 'sip the shrinking potion', grow: 'sip the growing potion', turn: 'turn the mirror', tap: 'turn the tap', points: 'pull the lever', bell: 'ring the bell', cart: 'ride the cart' }[m.a] || (m.a === 'sing' ? `sing to the ${ANIMALS[m.pet ?? +this.R[this.n].g[m.at]].name}` : ['push the crate', 'push the boulder', 'slide the ice'][m.kind]); }
  why(m) {
    const w = m.why; return w === 'here' ? 'Not while you are standing right there! You would be in the way.' : w === 'size' ? m.a === 'grow' ? 'Any bigger and you would go through the roof!' : 'Any smaller and we would never find you again!' : w === 'tight' ? 'There is no room to grow in here.' : w === 'quiet' ? 'You have no tune to sing yet. Is there a bell in here?' : w === 'long' ? 'That tune is quite long enough already!' : w === 'none' ? 'Then there would be no tune left at all!' : w === 'same' ? 'That would not change your tune one bit.'
      : w === 'away' ? 'The cart is not here. It must be at the other end.' : w === 'heavy' ? 'Creeeak! You are far too big for that little cart.' : w === 'short' ? 'You are too tiny to climb in, or to reach the brake.' : w === 'points' ? 'The rails are set for the other line.' : w === 'block' ? 'Something is standing on the rails.' : w === 'land' ? 'There would be nowhere dry to climb out at the other end.' : w === 'weak' ? this.s.x === 0 ? 'Hnnngh! It is far too big for someone so small.' : 'Hnnngh! Only a giant could shift that boulder.' : 'It will not budge that way. Something is behind it.';
  }
  exit() { return null; }
  shut() { return this.s.x !== 1; }
  back() { if (this.s.x !== 1) { this.s = this.fresh(); this.past = []; } }
  // the pools are puddles in the floor. Nobody walks into one, except a giant, who wades
  ground(n, u, v) {
    const a = place(G, u, v); if (a.n !== n) return null; const x = Math.round(a.x), z = Math.round(a.z), at = (i, j) => i < 0 || j < 0 || i > 8 || j > 7 ? '#' : this.R[n].g[j * 9 + i]; if (!'~Rab'.includes(at(x, z))) return null; const wet = (i, j) => n === this.n && '~Rab'.includes(at(i, j)) && this.V[j * 9 + i] === 2; if (!wet(x, z)) return this.F;
    let e = 1; for (let d = 0; d < 4; d++) if (!wet(x + DX[d], z + DZ[d])) e = Math.min(e, .5 - (a.x - x) * DX[d] - (a.z - z) * DZ[d]); return this.F - .95 * clamp((e - .3) / .19);
  }
  shape(n, x, z) { if (x < 0 || z < 0 || x > 8 || z > 7) return 0; if (n === this.n) return base.shape.call(this, n, x, z); return SOLID.includes(this.R[n].g[z * 9 + x]) ? 1 : 0; }
  top(n, c) { const q = this.R[n].g[c]; if (q === '#') return 2.75; if ('-+'.includes(q)) return 3.4; if ('Kkj'.includes(q)) return 2.9; if (SOLID.includes(q)) return 2.4; if (n !== this.n) return 0; const v = this.V[c]; return v === 4 || v === 5 ? 2.3 : v === 6 ? 2.1 : v === 7 ? 2.7 : 0; }
  // --- models
  thing(k, q) { if (q < 2) return tallThing(k, q); k.mat('paint', 0x9fe0ff).box(0, .02, 0, 1.86, 2.06, 1.86, { bev: .16, gloss: 1, glow: .3 }); k.color(0xeafaff); for (const [x, y, z, r] of [[.5, 1.4, .94, .5], [-.4, .7, .94, .3], [.94, .9, .3, .4], [-.94, 1.3, -.3, .45], [.2, 1.1, -.94, .5]]) k.box(x, y - r / 2, z, Math.abs(x) > .9 ? .02 : r * .3, r, Math.abs(z) > .9 ? .02 : r * .3, { bev: 0, glow: .6, rz: Math.abs(z) > .9 ? .5 : 0, rx: Math.abs(x) > .9 ? .5 : 0 }); k.box(0, 2.07, 0, 1.4, .02, 1.4, { bev: 0, glow: .5 }); }
  slab(k, q) { // what fell in, now a stepping stone. A finished room has boards over all its puddles
    k.mat('paint', q === 2 ? 0x8accec : q === 1 ? 0x8a7c98 : 0x6a4630).box(0, -1.1, 0, 2.0, .72, 2.0, { bev: 0 }); if (q === 2) return Frozen.prototype.slab.call(this, k); if (q === 1) return Cellar.prototype.slab.call(this, k); for (let i = 0; i < 5; i++) k.mat('planks', i % 2 ? 0xa8703e : 0x96623a).box(-.85 + i * .425, -.4, 0, .41, .39, 2.1, { bev: .03 }); k.mat('planks', 0x7a4a2c); for (const a of [-1, 1]) k.box(0, -.02, a * .82, 2.08, .025, .2, { bev: 0 });
  }
  plate(k, i) { k.mat('stone', i ? 0xc8829e : 0x5fa6b6).box(0, -1.1, 0, 2.08, 1.06, 2.08, { bev: .03 }); sign(k, i, 1, -.012, .5); } // the floor of a linked pool
  pools(n, o) { // the water in a room, a flat sheet for each kind of pool, each square knowing which of its sides are banks
    const R = this.R[n], s = turned(n) ? -1 : 1; ['a', 'b', '~R'].forEach((q, i) => {
      const P = [], U = [], E = [], I = [], is = (x, z) => x >= 0 && z >= 0 && x < 9 && z < 8 && q.includes(R.g[z * 9 + x]); [...R.g].forEach((g, c) => { if (!q.includes(g)) return; const [u, v] = this.spot(n, c), x = c % 9, z = c / 9 | 0, j = P.length / 3, e = [is(x, z - 1), is(x + 1, z), is(x, z + 1), is(x - 1, z)].map(w => w ? 0 : 1); for (const [a, b] of [[0, 0], [0, 1], [1, 1], [1, 0]]) { P.push(u + (a * 2.2 - 1.1) * s, LEVEL, v + (b * 2.2 - 1.1) * s); U.push(a, b); E.push(...e); } I.push(j, j + 1, j + 2, j, j + 2, j + 3); }); if (!I.length) return;
      const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); f.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); f.setAttribute('e', new THREE.Float32BufferAttribute(E, 4)); f.setIndex(I); const m = new THREE.Mesh(f, this.wm[i]); m.renderOrder = 2; o.g.add(m);
    });
  }
  // swap a stepping stone for one made of whatever fell in
  sank(c, q, o) { const old = o.slabs.get(c); if (!old || old.userData.q === q) return; const m = this.mk(k => this.slab(k, q)); m.position.copy(old.position); m.rotation.copy(old.rotation); m.visible = old.visible; m.userData.q = q; o.g.remove(old); old.geometry.dispose(); o.g.add(m); o.slabs.set(c, m); }
  store() { base.store.call(this); save.quarry.k = this.fell; }
  load() { this.fell = { ...save.quarry?.k }; base.load.call(this); }
  gate(k, n) { for (let i = 0; i < 6; i++) k.mat('planks', i % 2 ? 0x8a5432 : 0x7a4a2c).box(-.92 + i * .368, .04, 0, .36, 3.04, .22, { vert: true }); k.mat('paint', C.gold).box(0, .4, 0, 2.2, .16, .3, { gloss: .8 }).box(0, 2.62, 0, 2.2, .16, .3, { gloss: .8 }); for (const f of [-1, 1]) { k.push(0, 1.5, f * .15, f < 0 ? Math.PI : 0); if (n === END) k.mat('paint', C.gold).cyl(0, 0, 0, .74, .74, .05, 20, { rx: Math.PI / 2, gloss: 1 }); k.mat('paint', n === END ? 0xb3283a : 0xffd86a); const p = []; for (let i = 0; i <= 9; i++) { const a = -2.6 + i / 9 * 4.1; p.push([Math.sin(a) * .3, .28 + Math.cos(a) * .3, .06]); } k.tube([...p, [.04, -.08, .06], [0, -.26, .06]], .08, 6, { glow: .5 }).sphere(0, -.5, .06, .1, { seg: 7, glow: .5 }); k.pop(); } }
  swing(g, k) { g.m.position.y = k * 3.02; g.m.visible = k < .985; }
  stage() { this.vault(); }
  dress() { Choir.prototype.dress.call(this); this.wm = [water(0x22b4e0, 0x0a5c98, .62), water(0xf0589c, 0x961c5c, .62), water(0x46a052, 0x1a5a34, .78)]; const box = new THREE.BoxGeometry(1, 1, 1); this.sunM = new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: .42, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }); this.beams = new THREE.InstancedMesh(box, this.sunM, 80); this.beams.frustumCulled = false; this.beams.count = 0; this.beams.renderOrder = 4; this.g.add(this.beams); }
  fit(n, o) {
    const R = this.R[n], ry = turned(n) ? Math.PI : 0, put = (m, c, y = 0) => { const [u, v] = this.spot(n, c); m.position.set(u, y, v); m.rotation.y = ry; o.g.add(m); return m; }, find = q => [...R.g].flatMap((c, i) => q.includes(c) ? [i] : []);
    for (const c of find('abR')) { const m = put(this.mk(k => this.slab(k)), c); m.visible = false; o.slabs.set(c, m); } this.pools(n, o); o.plates = new Map(); for (const c of find('ab')) o.plates.set(c, put(this.mk(k => this.plate(k, 'ab'.indexOf(R.g[c]))), c));
    o.cups = new Map(); for (const c of find('-+')) o.cups.set(c, put(this.mk(k => { const q = R.g[c]; Cellar.prototype.bottle.call(this, k, q === '+', 1.15); k.mat('paint', q === '+' ? 0xff6a4a : 0x4aa8ff).sphere(0, 2.66, 0, .3, { seg: 10, glow: 1 }); }, .1), c, .92));
    const holes = pads(R, 'm'); o.holes = holes.length ? this.mk(k => { for (const [x, z] of holes) { const [u, v] = this.spot(n, z * 9 + x); k.push(u, 0, v); mousehole(k, turned(n)); k.pop(); } }) : null; if (o.holes) o.g.add(o.holes);
    o.glass = R.glass.map(c => put(this.mk(k => { k.mat('paint', C.gold).lathe(0, .98, 0, [[.3, 0], [.34, .1], [.12, .2]], 12, { gloss: 1 }).box(0, 1.08, 0, 1.96, 1.36, .14, { bev: .04, gloss: 1 }); k.color(0xdff4ff); for (const f of [-1, 1]) k.box(0, 1.2, f * .075, 1.72, 1.12, .02, { bev: 0, glow: .55, gloss: 1 }); k.color(C.gold); k.box(0, 2.44, 0, 2.0, .06, .3, { bev: 0, glow: .4 }); }, .05), c)); // flat on to the diagonal: see turnTo
    o.ga = R.glass.map((c, i) => this.slope(n, i)); o.stones = R.stones.map(c => { const m = put(this.mk(k => { k.mat('paint', 0xffc23a).lathe(0, 1.0, 0, [[.05, 0], [.5, .4], [.4, .85], [.02, 1.35]], 8, { flat: true, gloss: 1, glow: .16 }); }, .25), c), l = put(this.mk(k => k.mat('paint', 0xfff0a0).lathe(0, .98, 0, [[.05, 0], [.54, .41], [.44, .87], [.02, 1.4]], 8, { flat: true, gloss: 1, glow: 1 }), 0), c); l.visible = false; return { m, l }; });
    o.bars = find('se').map(c => { const sun = R.g[c] === 's', m = put(this.mk(k => { k.mat('paint', sun ? 0xf0c04a : 0x5ac87a); for (let i = 0; i < 5; i++) k.cyl(-.8 + i * .4, 0, 0, .07, .07, 2.6, 6, { gloss: .6 }).cyl(0, 0, -.8 + i * .4, .07, .07, 2.6, 6, { gloss: .6 }); for (const y of [.5, 1.5, 2.4]) k.box(0, y, 0, 1.9, .1, .12, { gloss: .6 }).box(0, y, 0, .12, .1, 1.9, { gloss: .6 }); }, .2), c); m.userData = { sun, up: n < this.n ? 1 : 0, c }; return m; });
    o.lever = find('L').map(c => put(this.mk(k => { k.mat('paint', C.gold).beam([0, .7, 0], [.62, 2.2, 0], .14, .14, { gloss: 1 }).sphere(.64, 2.26, 0, .22, { seg: 10, glow: .3, gloss: 1, color: 0xff5a4a }); }, .1), c)); o.la = this.s.y && n === this.n ? 1 : 0;
    o.bell = find('O').map(c => { const m = put(this.mk(k => { k.mat('paint', C.gold).lathe(0, -1.25, 0, [[.62, 0], [.56, .1], [.36, .5], [.28, .86], [.06, 1.0]], 16, { gloss: 1, glow: .12 }).sphere(0, -1.26, 0, .14, { seg: 8 }).cyl(0, -.3, 0, .05, .05, .32, 6); }, .1), c, 2.52); m.userData.c = c; return m; });
    // the line that is set, lit up between the rails, and the cart
    o.lines = [1, 2].map(e => { const L = R.lines[e]; if (!L) return null; const m = this.mk(k => { k.mat('paint', e === 1 ? 0xff7a4a : 0x5ab8e8); for (let i = 1; i < L.length; i++) { const [a, b] = this.spot(n, L[i - 1]), [c, d] = this.spot(n, L[i]); for (const t of [.3, .7]) { const u = a + (c - a) * t, v = b + (d - b) * t; k.push(u, .1, v, Math.atan2(c - a, d - b), Math.PI / 2).prism([[-.22, 0], [.22, 0], [0, .42]], .03, { glow: .9 }).pop(); } } }, 0); o.g.add(m); return m; }); o.cart = R.stops[0] >= 0 && R.lines.some(Boolean) ? this.mk(k => cartKit(k, 0x3f7f86), .15) : null; if (o.cart) o.g.add(o.cart);
    o.lv = n === this.n ? [this.s.w ? 0 : 1, this.s.w ? 1 : 0] : n < this.n ? [0, 0] : [1, 0];
  }
  // mirrors: the angle that sends the light the right way, in the room's own frame
  slope(n, i) { const R = this.R[n], up = (R.g[R.glass[i]] === '/') !== !!((n === this.n ? this.s.m : 0) >> i & 1); return up ? Math.PI / 4 : -Math.PI / 4; }
  relay(n, o, live) {
    for (const [c, m] of o.cups) m.visible = live && !this.s.u.includes(c); if (o.holes) o.holes.position.y = live || n > this.n ? 0 : -2.9; for (const [c, m] of o.slabs) { const q = this.R[n].g[c]; if ('ab'.includes(q)) m.visible = live && this.s.f.includes(c); if (live && this.s.f.includes(c)) this.sank(c, this.fell[c] ?? (/o/.test(this.R[n].g) && !/c/.test(this.R[n].g) ? 2 : 0), o); }
    if (o.cart && !this.riding) { const at = live ? this.s.k : 0, [u, v] = this.spot(n, this.R[n].stops[at]), L = this.R[n].lines[at || 1] || this.R[n].lines[2], i = at ? L.length - 1 : 0, j = at ? i - 1 : 1, [a, b] = this.spot(n, L[i]), [c, d] = this.spot(n, L[j]); o.cart.position.set(u, .02, v); o.cart.rotation.y = Math.atan2(c - a, d - b); }
    if (live) this.ray2();
  }
  ray2() { // the sunbeams, as they fall now
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(); let i = 0; if (this.n < END && this.beams) for (const [from, to, d, edge] of this.V.beams) { const [a, b] = this.spot(this.n, from); let [c, e] = this.spot(this.n, to); const t = turned(this.n) ? -1 : 1; if (edge) { c += DX[d] * t * 1.1; e += DZ[d] * t * 1.1; } const l = Math.abs(c - a) + Math.abs(e - b); if (l < .01) continue; const melt = this.V[to] === 6; if (melt) { /* it always melts */ } for (const w of [.34, .12]) { P.set((a + c) / 2, BEAM + (w < .2 ? .001 : 0), (b + e) / 2); S.set(DX[d] ? l : w, w, DX[d] ? w : l); this.beams.setMatrixAt(i++, M.compose(P, q, S)); if (i >= 80) break; } } if (this.beams) { this.beams.count = i; this.beams.instanceMatrix.needsUpdate = true; }
  }
  row(...a) { Choir.prototype.row.apply(this, a); }
  look() { super.look(); if (this.built && this.n < END) this.ray2(); }
  // --- doing things
  use(t, ctl) { const n = this.n; const m = t.m, o = this.rooms[n]; if (m && !m.no && m.a === 'push' && m.sunk) { this.fell[m.end] = m.kind; this.sank(m.end, m.kind, o); } for (const c of m && !m.no && m.rose || []) { const q = o.things.get(c)?.userData.kind ?? 0; this.fell[c] = q; this.sank(c, q, o); } super.use(t, ctl); if (m?.gone?.length && n === this.n) this.melt = m.gone.slice(); }
  deed(m, o, g, to, ctl) {
    if (m.a === 'shrink' || m.a === 'grow') { o.cups.get(m.at).visible = false; this.busy = .7; this.ev(m.a); }
    else if (m.a === 'turn') { this.busy = .4; this.ev('mirror'); } else if (m.a === 'points') { this.busy = .35; this.ev('lever'); }
    else if (m.a === 'tap') { this.busy = 1.1; this.ev('pour'); for (const c of m.rose || []) { const h = o.things.get(c); if (!h) continue; o.things.delete(c); this.move(h, h.position.clone().setY(-2.2), .6, () => o.g.remove(h)); const s = o.slabs.get(c); s.visible = true; this.move(s, s.position.clone().setY(0), .5, null, s.position.clone().setY(-.3)); } }
    else if (m.a === 'bell' || m.a === 'sing') { this.busy = .3; this.ev(m.a === 'bell' ? 'ding' : 'pet', m.pet); this.swung = m.at; this.hum(this.s.t, m.a === 'bell' ? .3 : .15); }
    else if (m.a === 'cart') { const L = m.line.map(c => { const [u, v] = this.spot(this.n, c); return new THREE.Vector3(u, .02, v); }), [u, v] = this.spot(this.n, m.land); this.riding = { t: 0, L, a: ctl.pos.clone(), d: this.world(u, v), len: L.length - 1, wet: 0, cells: m.line }; ctl.mode = 'ride'; ctl.vel.set(0, 0, 0); this.busy = 1; this.ev('trip'); }
  }
  hum(s, at) { this.queue = [...s].map((q, i) => ({ t: at + i * BEAT, q: +q })); this.demo = 0; }
  hears() { const n = this.n; return this.at.n === n && n < END && !!this.R[n].want && !this.V.song; }
  listen() { if (!this.hears()) return; const s = this.R[this.n].want; this.hum(s, .35); this.queue.forEach((q, k) => { q.lit = k; }); this.demo = .85 + s.length * BEAT; this.lit = -1; this.ev('listen', this.demo); } // the tune the singing gate is waiting for
  drive(dt, ctl) {
    const r = this.riding; if (!r) return; const o = this.rooms[this.n], V = new THREE.Vector3(), end = () => { this.riding = null; this.relay(this.n, o, true); ctl.vel.set(0, 0, 0); if (ctl.mode === 'ride') ctl.mode = 'ground'; }; if (!o?.cart) return end(); if (ctl.mode !== 'ride') { end(); this.busy = 0; ctl.pos.copy(r.d); return; } r.t += dt; const T = r.len / 3.1 + .3, seat = () => { o.cart.localToWorld(V.set(0, .5, 0)); return V; }, hop = (a, b, k) => { ctl.pos.lerpVectors(a, b, k); ctl.pos.y += Math.sin(k * Math.PI) * .9; };
    if (r.t < .5) hop(r.a, seat().clone(), r.t / .5); else if (r.t < .55 + T) { const k = clamp((r.t - .5) / T), e = (k * k * (3 - 2 * k) * .6 + k * .4) * r.len, i = Math.min(r.len - 1, Math.floor(e)), f = e - i, A = r.L[i], B = r.L[i + 1], sm = Math.min(1, f + .5), cur = Math.atan2(B.x - A.x, B.z - A.z), Q = r.L[Math.min(r.len, i + 2)], nx = f > .5 && i + 2 <= r.len ? Math.atan2(Q.x - B.x, Q.z - B.z) : cur, pv = i > 0 && f < .5 ? Math.atan2(A.x - r.L[i - 1].x, A.z - r.L[i - 1].z) : cur, mix = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t; void sm; o.cart.position.lerpVectors(A, B, f); o.cart.rotation.y = f > .5 ? mix(cur, nx, f - .5) : mix(pv, cur, f + .5); o.cart.position.y = .02 + Math.abs(Math.sin(r.t * 22)) * .02; o.cart.updateMatrixWorld(); ctl.pos.copy(seat()); ctl.yaw = o.cart.rotation.y + G.rot; const c = r.cells[Math.round(e)], wet = 'R~ab'.includes(this.R[this.n].g[c]) && this.R[this.n].g[c] === 'R'; if (wet !== !!r.wet) { r.wet = wet; this.ev('sploosh', ctl.pos.clone()); } }
    else { const k = clamp((r.t - .55 - T) / .45); r.s ||= ctl.pos.clone(); hop(r.s, r.d, k); if (k >= 1) { end(); ctl.pos.copy(r.d); this.ev('ashore'); } } if (this.riding) this.busy = Math.max(this.busy, .2);
  }
  // --- the great chest
  got() { return this.fin >= LOCKS.length; }
  vault() {
    const g = this.stageG = new THREE.Group(); this.g.add(g); g.add(this.mk(k => {
      k.push(CHEST[0], 0, CHEST[1], Math.PI / 2); k.mat('stone', 0xb8ae98).box(0, 0, 0, 7.6, .34, 4.6, { bev: .08 }); k.mat('planks', 0x7a3a26).box(0, .34, 0, 6.6, 2.1, 3.0, { bev: .06 }); k.mat('paint', C.gold); for (const x of [-3.2, -1.1, 1.1, 3.2]) k.box(x, .32, 0, .3, 2.16, 3.16, { gloss: 1, bev: .03 }); k.box(0, .34, 1.5, 6.7, .24, .14, { gloss: 1 }).box(0, 2.24, 1.5, 6.7, .24, .14, { gloss: 1 }); k.color(0xffd86a).sphere(0, 2.3, 0, 3.0, { s: [1, .3, .46], seg: 20, lump: .1, gloss: 1, glow: .3 });
      LOCKS.forEach((id, i) => { const x = -(2.5 - i) * .98; k.push(x, 1.28, 1.56); k.mat('paint', 0x3a3440).box(0, -.44, 0, .84, .88, .1, { bev: .05 }); k.color(KEEPS[id].color).lathe(0, 0, .06, [[.34, 0], [.4, .03], [.34, .05]], 18, { rx: Math.PI / 2, open: true, glow: .6 }); k.pop(); }); k.pop();
      k.push(...[RHYME[0], 0, RHYME[1]], Math.PI * .25); k.mat('planks', 0x7a4a2c).box(0, 0, 0, .3, 1.1, .3).box(0, 0, 0, 1.1, .12, .8).push(0, 1.16, 0, 0, .5).box(0, 0, 0, 1.5, .08, 1.1); k.mat('cloth', 0xf0dca8).box(0, .09, 0, 1.3, .02, .92, { bev: 0 }); k.mat('paint', 0x5a3f28); for (let i = 0; i < 6; i++) k.box(-.06 + (i % 3) * .04, .11, -.34 + i * .13, .9 - (i % 3) * .14, .012, .04, { bev: 0 }); k.pop(); k.pop();
      k.push(CU + 5.2, 0, CV + 5.4); k.mat('planks', 0x7a4a2c); for (const a of [-1, 1]) k.box(a * .75, 0, 0, .16, 2.4, .16); k.box(0, 2.4, 0, 1.9, .16, .2); k.mat('paint', C.gold).lathe(0, 1.3, 0, [[.5, 0], [.44, .1], [.3, .5], [.2, .76], [.05, .86]], 14, { gloss: 1 }); k.pop();
    }, .1));
    this.lidG = new THREE.Group(); this.lidG.position.set(CHEST[0] - 1.5, 2.44, CHEST[1]); this.lidG.add(this.mk(k => { k.push(1.5, 0, 0, Math.PI / 2); k.mat('planks', 0x7a3a26).lathe(0, 0, 0, [[1.5, -3.3], [1.5, 3.3]], 14, { rz: Math.PI / 2, arc: Math.PI, a0: 0 }); k.mat('paint', C.gold); for (const x of [-3.2, -1.1, 1.1, 3.2]) k.lathe(x, 0, 0, [[1.56, -.16], [1.56, .16]], 14, { rz: Math.PI / 2, arc: Math.PI, a0: 0, gloss: 1 }); k.pop(); }, .1)); g.add(this.lidG);
    this.keys = LOCKS.map((id, i) => { const m = this.mk(k => keepsake(k, id), 0), [u, v] = lockAt(i); m.position.set(u, 1.28, v); m.rotation.y = Math.PI / 2; m.scale.setScalar(1.1); g.add(m); return m; });
    this.hat = this.goldHat(); g.add(this.hat);
    this.glow = new THREE.Mesh(new THREE.ConeGeometry(4.4, 7, 24, 1, true).rotateX(Math.PI).translate(0, 3.5, 0), new THREE.MeshBasicMaterial({ color: 0xffd86a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })); this.glow.position.set(CHEST[0], 1.6, CHEST[1]); g.add(this.glow);
  }
  goldHat() { return this.mk(k => { k.mat('paint', C.gold); const br = (a, t) => { const l = .5 - .5 * Math.cos(3 * a + Math.PI), r = .24 + t * (.34 - l * .1); return [Math.sin(a) * r, t * t * l * .26, Math.cos(a) * r]; }; k.grid((u, v) => br(u * TAU, v), 36, 4, { double: true, gloss: 1, glow: .2 }).lathe(0, -.01, 0, [[.26, 0], [.24, .12], [.18, .2], [.01, .23]], 16, { gloss: 1, glow: .2 }); k.color(0xb3283a).lathe(0, .02, 0, [[.265, 0], [.258, .05]], 16, { open: true }).sphere(0, .12, .25, .05, { seg: 8, glow: .8 }); }, 0); }
  finale(fu, fv) {
    if (this.at.n !== END) return null; let b = null, bd = 1e9; const test = (q, r, o) => { const du = q[0] - this.u, dv = q[1] - this.v, l = Math.hypot(du, dv), f = (du * fu + dv * fv) / (l || 1); if (l < r && f > .1 && l - f < bd) { bd = l - f; b = { grid: this, ...o }; } };
    test(RHYME, 2.1, { fin: 'rhyme', label: 'read the rhyme' }); if (!this.got()) LOCKS.forEach((id, i) => { if (!this.open2().includes(id)) test(lockAt(i), 2.1, { fin: 'lock', id, label: `use ${KEEPS[id].name}` }); }); else if (!this.won) { if (this.lid > .95) test([CHEST[0] + 1.9, CHEST[1]], 3.4, { fin: 'treasure', label: 'look inside' }); } else test([CU + 5.2, CV + 5.4], 2.3, { fin: 'again', label: 'ring the bell and start again' }); return b;
  }
  open2() { return ORDER.slice(0, this.fin); }
  finish(t) {
    if (t.fin === 'rhyme') return this.ev('rhyme'); if (t.fin === 'again') return this.ev('restart'); if (t.fin === 'treasure') { this.won = true; this.store(); return this.ev('treasure'); }
    if (t.id === ORDER[this.fin]) { this.fin++; this.store(); this.ev('unlock', this.fin); if (this.got()) this.ev('lid'); } else { if (this.fin) this.ev('spring'); else this.ev('bad', 'Clonk. That lock will not be the first. Have a look at the rhyme!'); this.fin = 0; this.store(); }
  }
  over() { this.queue = []; this.lid = 0; this.riding = null; this.melt = null; }
  solid(L, r, out, a) { if (a.n !== END) return; const bx = (x, z, w, d) => { const dx = L[0] - x, dz = L[1] - z, ex = Math.abs(dx) - w - r, ez = Math.abs(dz) - d - r; if (ex < 0 && ez < 0) out(ex > ez ? [Math.sign(dx) || 1, 0, -ex] : [0, Math.sign(dz) || 1, -ez]); }; bx(CHEST[0], CHEST[1], 2.0, 3.7); bx(RHYME[0], RHYME[1], .6, .6); bx(CU + 5.2, CV + 5.4, .9, .3); }
  ray(o, v, max) { return base.ray.call(this, o, v, max); }
  live(dt, t, p, ctl) {
    const r = this.at.n, n = this.n, here = r === n && r < END, want = here ? SIZE[this.s.x] : 1; this.size = damp(this.size, want, 7, dt); if (Math.abs(this.size - want) < .004) this.size = want;
    if (here && this.s.x === 1 && this.size > .97 && !this.busy && !this.riding && this.s.p === this.R[r].out) this.solved(); else if (here && this.s.p === this.R[r].out && this.s.x !== 1 && this.size !== 1 && !this.nag) { this.nag = 1; this.ev('door'); } if (this.s.p !== this.R[Math.min(n, 7)].out) this.nag = 0;
    if (this.melt && !this.busy) { const o = this.rooms[n]; for (const c of this.melt) { const g = o?.things.get(c); if (!g) continue; o.things.delete(c); this.ev('melt', this.world(...this.spot(n, c), .9)); const s = g.position.clone(); this.tw.push({ o: g, from: s, to: s.clone().setY(-.1), t: 0, dur: .7, step: e => g.scale.set(1 + e * .25, Math.max(.02, 1 - e), 1 + e * .25), done: () => o.g.remove(g) }); } this.melt = null; }
    for (const q of this.queue) { q.t -= dt; if (q.t <= 0) { this.ev('note', q.q); if (q.lit !== undefined) this.lit = q.lit; q.done = 1; } } this.demo = Math.max(0, (this.demo || 0) - dt); this.queue = this.queue.filter(q => !q.done);
    for (const m of this.wm) m.uniforms.t.value = t; this.beams.visible = here || this.room === n - 1 && n < END; this.sunM.opacity = .4 + Math.sin(t * 2.4) * .05; this.nn = 0; const size = this.sky ? .62 : .36;
    this.rooms.forEach((o, i) => {
      if (!o?.g.visible) return; const live = i === n, R = this.R[i], old = i < n; for (const m of o.cups.values()) m.rotation.y = t * .7 + (turned(i) ? 3 : 0); if (o.holes && old) o.holes.position.y = damp(o.holes.position.y, -2.9, 2, dt);
      for (const b of o.bars) { const up = old || live && (b.userData.sun ? this.V.up : this.V.song) ? 1 : 0; b.userData.up = damp(b.userData.up, up, 5, dt); b.position.y = -2.65 * b.userData.up; }
      R.glass.forEach((c, j) => { if (live) { const w = this.slope(i, j); o.ga[j] = damp(o.ga[j], w, 9, dt); } o.glass[j].rotation.y = o.ga[j]; }); R.stones.forEach((c, j) => { const on = old || live && this.V.lit.has(c); o.stones[j].l.visible = on; o.stones[j].m.visible = !on; if (on) o.stones[j].l.scale.setScalar(1 + Math.sin(t * 4) * .03); });
      o.la = damp(o.la, live && this.s.y ? 1 : 0, 9, dt); for (const m of o.lever) m.rotation.y = (turned(i) ? Math.PI : 0) + o.la * Math.PI; o.lines.forEach((m, e) => { if (m) m.visible = live && (!o.lines[0] || !o.lines[1] || (this.s.y ? 1 : 0) === e); }); for (const m of o.bell) m.rotation.x = Math.sin(t * 9) * .3 * Math.max(0, (this.dong = Math.max(0, (this.dong || 0) - dt * .5)));
      const w = live ? this.s.w : 0; [w ? 0 : 1, w ? 1 : 0].forEach((h, q) => { o.lv[q] = damp(o.lv[q], old ? 0 : h, 3.4, dt); }); for (const [c, m] of o.plates) m.position.y = live && this.s.f.includes(c) ? -DEEP : -DEEP * (o.lv[R.g[c] === 'a' ? 0 : 1] < .004 ? 0 : o.lv[R.g[c] === 'a' ? 0 : 1]); // as one floor comes up its partner goes down, and the water with it
      if (i > n || !o.bell.length && !R.want) return; for (const b of o.bell) { const [u, v] = this.spot(i, b.userData.c); this.row(R.tune, u, this.sky ? 2.95 : 3.15, v, size); } for (const b of o.bars) if (!b.userData.sun) { const [u, v] = this.spot(i, b.userData.c); this.row(R.want, u, this.sky ? 2.95 : 3.35, v, size * 1.1, live && !this.V.song ? k => this.demo ? k === this.lit ? 1 : .3 : .85 : 1, this.sky && b.userData.c % 9 === 8 ? Math.min(0, 1 - R.want.length * .37) : 0); }
    });
    if (here && this.s.t) this.row(this.s.t, this.u, p.y - this.F + 2.3 * this.size + .25, this.v, (this.sky ? .55 : .26) * (this.sky ? 1 : Math.max(.5, this.size))); // the tune she is humming goes along with her
    const near = r === END || r === END - 1 || this.gy[END] > .5 && r < 0; this.stageG.visible = near; if (near) { const L = this.open2(); LOCKS.forEach((id, i) => { const on = L.includes(id), m = this.keys[i], [u, v] = lockAt(i); m.visible = on; m.position.set(u - .02, 1.28, v); m.rotation.z = on ? t * .6 : 0; }); const open = this.got() ? 1 : 0; this.lid = clamp(this.lid + (open ? dt * .55 : -dt * 2)); const e = this.lid * this.lid * (3 - 2 * this.lid); this.lidG.rotation.z = e * 1.75; this.glow.material.opacity = e * (.16 + Math.sin(t * 2) * .03); this.hat.visible = e > .5 && !this.won; this.hat.position.set(CHEST[0] + .4, 3.2 + e * 1.1 + Math.sin(t * 1.6) * .08, CHEST[1]); this.hat.rotation.y = t * .8; this.hat.scale.setScalar(1.9); }
    if (r === END && !this.got()) { const h = nudge(this, dt, 'wait2', 'told2'); if (h >= 0) { this.ev('hint', ['Each line of the rhyme is about one keepsake. Which one wakes the land each day?', 'The sun first, then the ice. Which one came from under the sea?', 'Sun, ice, pearl, cog, whistle, and the teacup last of all.'][h]); } }
    this.prize.visible = false; this.arms.visible = false; this.notes.geometry.instanceCount = this.nn; this.nA.needsUpdate = this.nB.needsUpdate = true; void ctl;
  }
}
