// Day/night sky, sun + moon light, haze colours and per-region mood.
import * as THREE from 'three';
import { U } from './materials.js';
import { clamp, smooth, damp } from '../core/noise.js';
const K = (t, z, h, sun, si, amb, gr, ai, fog) => ({ t, z: new THREE.Color(z), h: new THREE.Color(h), sun: new THREE.Color(sun), si, amb: new THREE.Color(amb), gr: new THREE.Color(gr), ai, fog });
const KEYS = [ // hour, zenith, horizon, sun colour/intensity, sky fill, ground bounce, fill intensity
  K(0, 0x0b1738, 0x23407a, 0x9db9ff, 1.05, 0x5a78c8, 0x3a4468, 1.45), K(4.6, 0x14224e, 0x4a5a92, 0x9db9ff, .8, 0x6078c0, 0x3a4468, 1.35), K(6, 0x4a78b8, 0xffb98a, 0xffa468, 1.5, 0x9aa8d8, 0x7a6458, 1.35),
  K(7.6, 0x3f8fdc, 0xffe2bd, 0xffd9a0, 2.7, 0xa8cdf5, 0x9a8a68, 1.6), K(11, 0x2f86dd, 0xc9e9f7, 0xfff0d2, 3.3, 0xb8dcff, 0xa89a78, 1.75), K(15, 0x3389dc, 0xd2ebf4, 0xffeac4, 3.2, 0xb8dcff, 0xa89a78, 1.7),
  K(17.4, 0x3f7fc8, 0xffdca0, 0xffc47a, 2.7, 0xb0c0ea, 0x9a7f60, 1.5), K(18.9, 0x4a5aa0, 0xff9a70, 0xff8a55, 1.5, 0x9a92cc, 0x74566a, 1.25), K(20.2, 0x1c2a62, 0x6a5a92, 0x9db9ff, .7, 0x6474bc, 0x3e4668, 1.4), K(24, 0x0b1738, 0x23407a, 0x9db9ff, 1.05, 0x5a78c8, 0x3a4468, 1.45)
];
export const MOODS = { // fog distance factor, haze tint + amount, light tint
  canyon: [.95, 0xffc79a, .22, 0xfff0e0], peaks: [.9, 0xdfeeff, .3, 0xf4f8ff], swamp: [.24, 0x9fc59a, .55, 0xd6e8c8], jungle: [.62, 0xb8e0b0, .28, 0xf4ffe4], dunes: [.85, 0xffe2ac, .3, 0xfff2d6], cove: [1, 0xffffff, 0, 0xffffff], plains: [1, 0xffffff, 0, 0xffffff], reef: [1, 0xc8f6f2, .15, 0xffffff], sea: [1.15, 0xffffff, 0, 0xffffff]
};
export class Sky {
  constructor(scene) {
    this.scene = scene; this.hour = 9.5; this.running = true; this.dayLength = 1080; this.mood = { f: 1, c: new THREE.Color(1, 1, 1), a: 0, l: new THREE.Color(1, 1, 1) }; this.under = 0; this.cave = 0; this.far = 1500;
    this.fog = scene.fog = new THREE.Fog(0xcfe8f5, 10, 1500); this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.target = new THREE.Object3D(); scene.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.5); scene.add(this.hemi);
    this.u = { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunD: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() }, uMoon: { value: new THREE.Vector3() }, uNight: U.uNight, uTime: U.uTime, uNoise: U.uNoise, uFogA: { value: 0 }, uFogC: { value: new THREE.Color() } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u, vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4( mat3( viewMatrix ) ) * vec4( position, 1. ); gl_Position = p.xyww; }',
      fragmentShader: `precision highp float; varying vec3 vD; uniform vec3 uZen, uHor, uSunD, uSunCol, uMoon, uFogC; uniform float uNight, uTime, uFogA; uniform sampler2D uNoise;
      float h3( vec3 p ) { p = fract( p * .3183099 + .1 ); p *= 17.; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
      void main() { vec3 d = normalize( vD ); float y = max( d.y, 0. ); vec3 c = mix( uHor, uZen, pow( smoothstep( 0., .75, y ), .62 ) ); float s = max( dot( d, uSunD ), 0. ); c += uSunCol * ( pow( s, 5. ) * .14 + pow( s, 60. ) * .3 ) * ( 1. - uNight * .7 ); c = mix( c, vec3( 1., .97, .86 ), smoothstep( .9991, .9995, s ) );
        if ( uNight > .02 && d.y > 0. ) { vec3 g = floor( d * 170. ); float r = h3( g ); vec3 q = fract( d * 170. ) - .5; float st = step( .9955, r ) * smoothstep( .42, .05, length( q ) ) * ( .6 + .4 * sin( uTime * 2. + r * 900. ) ); c += st * uNight * smoothstep( 0., .25, y ); vec2 mw = d.xz / ( y + .4 ); float b = exp( - pow( mw.x * .8 + mw.y * .6, 2. ) * 5. ); c += b * uNight * vec3( .10, .11, .20 ) * texture2D( uNoise, mw * .35 ).r; }
        float mo = dot( d, uMoon ); vec3 mt = cross( uMoon, vec3( 0., 1., 0. ) ); float cr = texture2D( uNoise, vec2( dot( d, mt ), d.y ) * 3. ).r; c = mix( c, vec3( .93, .95, 1. ) * ( .8 + .3 * cr ), smoothstep( .9982, .9987, mo ) * smoothstep( .1, .5, uNight ) ); c += vec3( .5, .62, .95 ) * pow( max( mo, 0. ), 90. ) * .3 * uNight;
        // painted clouds in two drifting layers
        if ( d.y > .015 ) { for ( int i = 0; i < 2; i ++ ) { float fi = float( i ); vec2 p = d.xz / ( d.y + .16 ) * ( .085 + fi * .06 ) + uTime * vec2( .0011, .0004 ) * ( 1. + fi ) + fi * .37; float n = texture2D( uNoise, p ).r * .65 + texture2D( uNoise, p * 2.7 + .2 ).g * .28 + texture2D( uNoise, p * 7.1 ).b * .1; float a = smoothstep( .53 + fi * .03, .66 + fi * .03, n ) * smoothstep( .015, .16, d.y ); float lt = texture2D( uNoise, p + uSunD.xz * .02 ).r * .65 + texture2D( uNoise, ( p + uSunD.xz * .012 ) * 2.7 + .2 ).g * .28; float sh = smoothstep( -.1, .14, n - lt + .03 ); vec3 cc = mix( mix( uZen, uHor, .55 ) * .92, vec3( 1. ), sh ); cc = mix( cc, mix( uHor, vec3( 1. ), .5 ), .25 ); cc *= mix( vec3( 1. ), uHor * 1.1 + .1, uNight * .85 ); c = mix( c, cc, a * ( .88 - fi * .25 ) ); } }
        c = mix( c, uFogC, clamp( uFogA + smoothstep( .10, -.02, d.y ), 0., 1. ) ); gl_FragColor = vec4( c, 1. ); }` }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    this._z = new THREE.Color(); this._h = new THREE.Color(); this._c = new THREE.Color(); this.snap = 0;
  }
  setShadow(size, range) { const s = this.sun; s.castShadow = size > 0; this.range = range; if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; } if (size) { s.shadow.mapSize.set(size, size); const c = s.shadow.camera; c.left = c.bottom = -range; c.right = c.top = range; c.near = 1; c.far = 420; c.updateProjectionMatrix(); s.shadow.bias = -.0006; s.shadow.normalBias = range / size * 3.2; s.shadow.radius = 2.4; } }
  update(dt, focus, region) {
    if (this.running) this.hour = (this.hour + dt * 24 / this.dayLength) % 24; const h = this.hour; let i = 0; while (KEYS[i + 1].t < h) i++; const a = KEYS[i], b = KEYS[i + 1], t = (h - a.t) / (b.t - a.t);
    const night = 1 - smooth(5.2, 6.6, h) + smooth(18.8, 20.1, h); U.uNight.value = clamp(night);
    const ang = (h - 6) / 12 * Math.PI, sd = this.u.uSunD.value.set(Math.cos(ang) * .9, Math.sin(ang), .48).normalize(); const ma = ((h + 12) % 24 - 6) / 12 * Math.PI, md = this.u.uMoon.value.set(Math.cos(ma) * .75, Math.sin(ma) * .8 + .15, -.5).normalize(); const useMoon = h < 5.4 || h > 19.6, L = useMoon ? md : sd;
    U.uSun.value.set(L.x, Math.max(L.y, .16), L.z).normalize(); const m = MOODS[region] || MOODS.sea, M = this.mood, k = 1 - Math.exp(-dt * .9); M.f += (m[0] - M.f) * k; M.a += (m[2] - M.a) * k; M.c.lerp(this._c.set(m[1]), k); M.l.lerp(this._c.set(m[3]), k);
    const hor = this._h.copy(a.h).lerp(b.h, t), zen = this._z.copy(a.z).lerp(b.z, t), lum = hor.r * .3 + hor.g * .5 + hor.b * .2; hor.lerp(this._c.copy(M.c).multiplyScalar(lum * 1.02 + .02), M.a); zen.lerp(hor, M.a * .45);
    const edge = Math.min(smooth(5.0, 5.5, h) + (1 - smooth(4.9, 5.4, h)), 1) * (1 - Math.max(0, 1 - Math.abs(h - 5.4) / .35) * .9) * (1 - Math.max(0, 1 - Math.abs(h - 19.6) / .35) * .9);
    this.sun.color.copy(a.sun).lerp(b.sun, t).multiply(M.l); this.sun.intensity = (a.si + (b.si - a.si) * t) * edge * (1 - this.under * .35); this.hemi.color.copy(a.amb).lerp(b.amb, t); this.hemi.groundColor.copy(a.gr).lerp(b.gr, t); this.hemi.intensity = (a.ai + (b.ai - a.ai) * t);
    U.uSunC.value.copy(this.sun.color).multiplyScalar(this.sun.intensity); U.uSky.value.copy(this.hemi.color).multiplyScalar(this.hemi.intensity * .75);
    if (this.gloom > 0) { const g = this.gloom; hor.lerp(this._c.set(0x2a2440), g * .72); zen.lerp(this._c.set(0x120e26), g * .8); this.sun.intensity *= 1 - g * .72; this.hemi.intensity *= 1 - g * .5; U.uSunC.value.multiplyScalar(1 - g * .72); U.uSky.value.multiplyScalar(1 - g * .5); } // something is waking up
    // fog is mixed after tone mapping, so hand three the display colour. Under water / in caves it closes in.
    const fc = this._c.copy(hor); let far = this.far * M.f * (1 - U.uNight.value * .25); if (this.under > 0) { const dc = new THREE.Color(0x2fb4c4).lerp(new THREE.Color(0x0a4f78), clamp(this.depth / 14)).multiplyScalar(1 - U.uNight.value * .7); fc.lerp(dc, this.under); far += (95 - far) * this.under; } if (this.cave > .01) { fc.lerp(new THREE.Color(0x1a1512), this.cave * .9); far += (90 - far) * this.cave; }
    this.fog.color.copy(fc); this.fog.far = far; this.fog.near = this.under ? .1 : 14; this.u.uFogC.value.copy(fc).convertLinearToSRGB(); this.u.uZen.value.copy(zen).convertLinearToSRGB(); this.u.uHor.value.copy(hor).convertLinearToSRGB(); this.u.uSunCol.value.copy(this.sun.color).convertLinearToSRGB(); this.u.uFogA.value = Math.max(this.under, this.cave * .9, M.f < .5 ? (.5 - M.f) * 1.3 : 0);
    if (this.sun.castShadow) { const r = this.range * 2 / this.sun.shadow.mapSize.x * 4; const sx = Math.round(focus.x / r) * r, sy = Math.round(focus.y / r) * r, sz = Math.round(focus.z / r) * r; this.sun.target.position.set(sx, sy, sz); this.sun.position.copy(U.uSun.value).multiplyScalar(210).add(this.sun.target.position); } else { this.sun.target.position.copy(focus); this.sun.position.copy(U.uSun.value).multiplyScalar(210).add(focus); }
  }
}
void damp;
