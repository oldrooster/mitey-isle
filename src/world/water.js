// Sea, swamp, river and pools. One wave function is shared by the shader, the boat and swimmers.
import * as THREE from 'three';
import { U } from './materials.js';
import { X0, Z0, NX, NZ, STEP, POOLS, GRIDS } from './layout.js';
// Some dungeons are entered down stairs that pass below the level of the sea. There is no water inside, so the sea leaves a gap between their walls
const DRY = GRIDS.filter(G => G.y > 0 && G.drop > G.y).map(G => { const k = G.run / G.drop, c = Math.cos(G.rot), n = Math.sin(G.rot), f = v => v.toFixed(4), a = 3 + G.y * k; return `{ vec2 e = vW.xz - vec2( ${f(G.x)}, ${f(G.z)} ); float u = e.x * ${f(c)} - e.y * ${f(n)}, v = e.x * ${f(n)} + e.y * ${f(c)}; if ( uPool < .5 && abs( v ) < 1.8 && u > ${f(a - 2)} && u < ${f(a + 3.5 * k + .15)} ) discard; }`; }).join(' ');
const W = [[.8, .6, .055, 1.05, .2], [-.45, .89, .09, 1.35, .12], [.98, -.2, .17, 1.9, .055]]; // dir x, dir z, freq, speed, amp
export let sea = { chop: 1 };
export function waveHeight(x, z, t, depth) { const a = Math.min(1, Math.max(0, (depth - .3) / 7)) * sea.chop + .12; let y = 0; for (const w of W) y += Math.sin((x * w[0] + z * w[1]) * w[2] * 1.6 + t * w[3]) * w[4]; return y * a; }
const VERT = `varying vec3 vW; varying float vD; uniform float uTime, uChop, uPool; uniform sampler2D uHeight;
float ht( vec2 p ) { vec2 q = ( ( p - vec2( ${X0.toFixed(1)}, ${Z0.toFixed(1)} ) ) / ${STEP.toFixed(1)} + .5 ) / vec2( ${NX.toFixed(1)}, ${NZ.toFixed(1)} ); if ( q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. ) return -34.; return texture2D( uHeight, q ).r; }
void main() { vec4 w = modelMatrix * vec4( position, 1. ); float d = w.y - ht( w.xz ); float a = clamp( ( d - .3 ) / 7., 0., 1. ) * uChop + .12; a *= 1. - uPool; float r = distance( w.xz, cameraPosition.xz ); a *= smoothstep( 900., 250., r );
  ${W.map(w => `w.y += sin( ( w.x * ${w[0].toFixed(3)} + w.z * ${w[1].toFixed(3)} ) * ${(w[2] * 1.6).toFixed(4)} + uTime * ${w[3].toFixed(3)} ) * ${w[4].toFixed(3)} * a;`).join(' ')}
  vW = w.xyz; vD = d; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = `precision highp float; varying vec3 vW; varying float vD; uniform float uTime, uNight, uPool, uFar, uUnder; uniform vec3 uSun, uSunC, uSky, uFogC, uZen; uniform sampler2D uNoise, uHeight, uMat1;
void main() {
  ${DRY}
  vec2 q = ( ( vW.xz - vec2( ${X0.toFixed(1)}, ${Z0.toFixed(1)} ) ) / ${STEP.toFixed(1)} + .5 ) / vec2( ${NX.toFixed(1)}, ${NZ.toFixed(1)} ); bool inside = q.x > 0. && q.y > 0. && q.x < 1. && q.y < 1.;
  float base = inside ? texture2D( uHeight, q ).r : -34.; float d = max( 0., ( uPool > .5 ? vW.y : 0. ) - base ), mud = inside && uPool < .5 ? texture2D( uMat1, q ).z : 0.; mud *= smoothstep( -4.5, -2., base );
  vec3 V = cameraPosition - vW; float dist = length( V ); V /= dist; float near = exp( - dist * .006 );
  vec2 p = vW.xz; vec3 n1 = texture2D( uNoise, p * .035 + uTime * vec2( .011, .007 ) ).rgb, n2 = texture2D( uNoise, p * .09 - uTime * vec2( .013, .019 ) ).rgb, n3 = texture2D( uNoise, p * .012 + uTime * .003 ).rgb;
  vec2 sl = ( n1.rg - .5 ) * .55 + ( n2.gb - .5 ) * .5; vec3 N = normalize( vec3( sl.x * ( .25 + .75 * near ), 1.6, sl.y * ( .25 + .75 * near ) ) );
  vec3 shal = vec3( .16, .80, .78 ), mid = vec3( .035, .50, .64 ), deep = vec3( .012, .19, .38 ); vec3 c = mix( shal, mid, smoothstep( .3, 5.5, d ) ); c = mix( c, deep, smoothstep( 5., 24., d ) ); c *= .86 + .3 * n3.g;
  c = mix( c, mix( vec3( .16, .24, .10 ), vec3( .06, .13, .085 ), smoothstep( .2, 2.2, d ) ), mud );
  float day = mix( 1., .16, uNight ); vec3 lit = uSunC * .22 + uSky * .5; c *= max( lit, vec3( .10, .12, .17 ) ) * 1.35;
  float fr = pow( 1. - max( dot( N, V ), 0. ), 4. ); vec3 R = reflect( - V, N ); vec3 sky = pow( mix( uFogC, uZen, smoothstep( 0., .6, R.y ) ), vec3( 2.2 ) ); c = mix( c, sky, clamp( fr * .75 + .05, 0., .72 ) * ( 1. - uUnder ) );
  vec3 H = normalize( uSun + V ); float sp = pow( max( dot( N, H ), 0. ), 260. ) * 2.2 + pow( max( dot( normalize( N + vec3( ( n2.r - .5 ) * .5, 0., ( n1.b - .5 ) * .5 ) ), H ), 0. ), 90. ) * step( .57, n2.r ) * .9; c += sp * uSunC * smoothstep( -.02, .1, uSun.y );
  // foam: a lapping edge, a second travelling line, and whitecaps offshore
  float lap = sin( uTime * .9 + n3.r * 9. ) * .5 + .5, e = d + ( n1.r - .5 ) * .9; float foam = smoothstep( .34 + lap * .25, .12, e ) * .95; float ln = abs( e - ( .75 + lap * .6 ) ); foam += smoothstep( .13, .03, ln ) * step( .42, n2.g ) * .7; foam += smoothstep( .72, .8, n1.r * .55 + n2.r * .45 ) * smoothstep( 7., 16., d ) * .4 * near * smoothstep( .1, .8, sin( p.x * .031 + 2.3 * sin( p.y * .017 + uTime * .05 ) ) * sin( p.y * .023 + 1.7 * sin( p.x * .013 ) ) + n3.g * .6 ); foam *= 1. - mud * .8; foam = clamp( foam, 0., 1. );
  c = mix( c, vec3( .97, 1., 1. ) * max( lit * 1.25, vec3( .12 ) ), foam );
  float a = mix( .16, .96, 1. - exp( - d * mix( .17, 1.4, mud ) ) ); a = max( a, fr * .8 ); a = max( a, foam ); a *= smoothstep( 0., .1, d + foam * .05 ); a = max( a, smoothstep( 60., 400., dist ) * .92 * step( .06, d ) ); if ( uUnder > .5 ) a = .82;
  c = pow( clamp( c, 0., 1. ), vec3( 1. / 2.2 ) ); float f = 1. - exp( - pow( dist / uFar, 1.35 ) * 2.4 ); c = mix( c, uFogC, f ); gl_FragColor = vec4( c, a ); }`;
export class Water {
  constructor(scene) {
    this.u = { uTime: U.uTime, uNight: U.uNight, uSun: U.uSun, uSunC: U.uSunC, uSky: U.uSky, uNoise: U.uNoise, uHeight: U.uHeight, uMat1: U.uMat1, uFogC: { value: new THREE.Color() }, uZen: { value: new THREE.Color() }, uFar: { value: 1500 }, uChop: { value: 1 }, uUnder: { value: 0 } };
    const mk = pool => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...this.u, uPool: { value: pool } }, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.mat = mk(0); this.group = new THREE.Group(); scene.add(this.group); this.setDetail(1);
    const pm = mk(1); for (const p of POOLS) { const g = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), m = new THREE.Mesh(g, pm); m.scale.set(p.rx * 1.35, 1, p.rz * 1.35); m.position.set(p.x, p.y, p.z); m.renderOrder = 2; scene.add(m); }
  }
  setDetail(q) { // camera-centred rings: dense nearby, reaching the horizon
    if (this.mesh) { this.group.remove(this.mesh); this.mesh.geometry.dispose(); } const seg = [48, 96, 144][q], rings = [26, 44, 64][q], P = [0, 0, 0], I = [];
    for (let j = 0; j < rings; j++) { const r = 1.2 * Math.pow(6200 / 1.2, j / (rings - 1)); for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2 + (j % 2) * Math.PI / seg; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
    for (let i = 0; i < seg; i++) I.push(0, 1 + (i + 1) % seg, 1 + i); for (let j = 0; j < rings - 1; j++) for (let i = 0; i < seg; i++) { const a = 1 + j * seg + i, b = 1 + j * seg + (i + 1) % seg, c = a + seg, d = b + seg; I.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.group.add(this.mesh);
  }
  update(cam) { this.group.position.set(cam.x, 0, cam.z); }
}
