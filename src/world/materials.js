// Shared look: soft wrapped light, painterly texture array, wind, night glow, distance haze.
import * as THREE from 'three';
import { TEX } from './kit.js';
import { X0, Z0, NX, NZ, STEP } from './layout.js';
import { fbm, noise2 } from '../core/noise.js';

export const U = { // uniforms shared by every material
  uTime: { value: 0 }, uNight: { value: 0 }, uTex: { value: null }, uNoise: { value: null }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(1, 1, 1) }, uWind: { value: 1 }, uPlayer: { value: new THREE.Vector3() },
  uMat0: { value: null }, uMat1: { value: null }, uNrm: { value: null }, uHeight: { value: null }, uSky: { value: new THREE.Color(.6, .8, 1) }, uWet: { value: 0 }
};
// --- global tweaks to three's chunks ----------------------------------------------
const Ch = THREE.ShaderChunk;
Ch.lights_lambert_pars_fragment = Ch.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float dotNL = saturate( ( dot( geometryNormal, directLight.direction ) + 0.22 ) / 1.22 ); dotNL *= mix( dotNL, 1.0, 0.45 );');
Ch.lights_pars_begin = 'float gSun = 1.0, gRoom = 0.;\nfloat gAmb = 1.0;\n' + Ch.lights_pars_begin.replace('light.color = directionalLight.color;', 'light.color = directionalLight.color * gSun;').replace(/vec3 irradiance = ambientLightColor;/, 'vec3 irradiance = ambientLightColor * gAmb;').replace(/vec3 irradiance = mix\( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight \);/, 'vec3 irradiance = gAmb * mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );');
Ch.fog_fragment = `#ifdef USE_FOG
	float fogFactor = 1.0 - exp( - pow( vFogDepth / fogFar, 1.35 ) * 2.4 ); fogFactor *= smoothstep( fogNear * 0.2, fogNear + 1.0, vFogDepth );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`;

const HEAD_V = `attribute vec4 misc; varying vec2 vUv2; varying vec4 vMisc; varying float vGlow; varying vec3 vWp; uniform float uTime, uWind, uFade; uniform vec3 uPlayer;\n`;
const HEAD_F = `precision highp sampler2DArray; varying vec2 vUv2; varying vec4 vMisc; varying float vGlow; varying vec3 vWp; uniform sampler2DArray uTex; uniform sampler2D uNoise; uniform float uNight, uCave, uTime, uFlash; uniform vec3 uSun, uSunC, uSky;\n`;
export function propMaterial({ fade = 0, hq = true, side = THREE.FrontSide, ghost = false, skin = false } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side });
  const uFade = { value: fade }, uCave = { value: 0 }, uFlash = { value: 0 }; m.userData = { uFade, uCave, uFlash }; m.defines = { ...(hq ? { HQ: 1 } : {}), ...(fade ? { FADE: 1 } : {}), ...(skin ? { SKIN: 1 } : {}) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: U.uTime, uWind: U.uWind, uTex: U.uTex, uNoise: U.uNoise, uNight: U.uNight, uSun: U.uSun, uSunC: U.uSunC, uSky: U.uSky, uPlayer: U.uPlayer, uFade, uCave, uFlash });
    s.vertexShader = HEAD_V + s.vertexShader
      .replace('#include <color_vertex>', `vColor = vec4( color.rgb * color.rgb, 1.0 ); vGlow = color.a; vMisc = misc; vUv2 = uv;`)
      .replace('#include <begin_vertex>', `vec3 transformed = vec3( position );
        #ifdef USE_INSTANCING
          vec3 ip = instanceMatrix[3].xyz; float hh = fract( sin( dot( ip.xz, vec2( 12.98, 78.23 ) ) ) * 43758.5 );
          vColor.rgb *= ( .84 + .32 * hh ) * vec3( 1. + .12 * ( fract( hh * 7.3 ) - .5 ), 1., 1. - .1 * ( fract( hh * 3.7 ) - .5 ) );
          vec4 w4 = modelMatrix * instanceMatrix * vec4( transformed, 1. );
        #else
          vec4 w4 = modelMatrix * vec4( transformed, 1. );
        #endif
        #ifndef SKIN
        float sw = misc.y / 255.; if ( sw > 0. ) { float g = sin( uTime * 1.7 + w4.x * .13 + w4.z * .17 ) + .5 * sin( uTime * 3.9 + w4.x * .5 + w4.z * .37 + w4.y * .6 ); vec3 of = vec3( g + .5, - abs( g ) * .15, g * .6 ) * sw * .55 * uWind;
          #ifdef GRASS
            vec2 pd = w4.xz - uPlayer.xz; float pl = length( pd ); if ( pl < 1.3 && abs( w4.y - uPlayer.y ) < 1.5 ) of.xz += pd / max( pl, .1 ) * ( 1.3 - pl ) * .9 * step( .02, sw );
          #endif
          transformed += of; }
        #endif
        #ifdef FADE
          transformed *= smoothstep( uFade, uFade * .82, distance( cameraPosition.xz, w4.xz ) );
        #endif
        vWp = w4.xyz;`);
    s.fragmentShader = HEAD_F + s.fragmentShader.replace('#include <color_fragment>', `
        #ifdef FADE
          { float cd = distance( cameraPosition, vWp ); if ( cd < 3. && fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) > smoothstep( 1.1, 3., cd ) ) discard; }
        #endif
        vec3 tx = texture( uTex, vec3( vUv2, floor( vMisc.x + .5 ) ) ).rgb; diffuseColor.rgb *= vColor.rgb * tx * 2.;
        float under = max( vMisc.w / 255., uCave ); gSun = 1. - smoothstep( 0., .5, under ); gAmb = 1. - under * ( .3 + .42 * smoothstep( .5, 1., under ) ); gRoom = 1. - smoothstep( 0., .3, abs( under - .5 ) );`)
      .replace('#include <normal_fragment_maps>', `
        #ifdef HQ
          float bl = floor( vMisc.x + .5 ); if ( bl != 11. && bl != 13. && bl != 17. && bl != 14. ) { float hgt = tx.g * .035; vec3 dpx = dFdx( - vViewPosition ), dpy = dFdy( - vViewPosition ); vec3 r1 = cross( dpy, normal ), r2 = cross( normal, dpx ); float det = dot( dpx, r1 ); vec3 gr = sign( det ) * ( dFdx( hgt ) * r1 + dFdy( hgt ) * r2 ); normal = normalize( abs( det ) * normal - gr * smoothstep( 26., 7., length( vViewPosition ) ) ); }
        #endif`)
      .replace('#include <aomap_fragment>', `
        { vec3 V = normalize( vViewPosition ), Lv = normalize( ( viewMatrix * vec4( uSun, 0. ) ).xyz ); float gl = vMisc.z / 255., rim = pow( 1. - saturate( dot( normal, V ) ), 3. );
          reflectedLight.indirectDiffuse += rim * uSky * diffuseColor.rgb * .35 * gAmb;
          if ( gl > .01 ) { float sp = pow( saturate( dot( normal, normalize( Lv + V ) ) ), 48. ); vec3 r = reflect( - V, normal ); float up = ( viewMatrix * vec4( 0., 1., 0., 0. ) ).xyz == vec3( 0. ) ? 0. : dot( r, ( viewMatrix * vec4( 0., 1., 0., 0. ) ).xyz ); reflectedLight.directDiffuse += gl * ( sp * uSunC * gSun * 1.4 * diffuseColor.rgb + diffuseColor.rgb * mix( vec3( .05 ), uSky, smoothstep( -.25, .7, up ) ) * .8 * gAmb ); }
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3( .3, .235, .16 ) * gRoom;
          float gw = vGlow; totalEmissiveRadiance += diffuseColor.rgb * gw * mix( .45, 1.7 + .25 * sin( uTime * 7. + vWp.x * 3. + vWp.z ), max( uNight, under ) ); totalEmissiveRadiance += vec3( uFlash ); }`);
  };
  m.customProgramCacheKey = () => 'prop' + JSON.stringify(m.defines) + ghost;
  return m;
}
export function depthFor(fade) { // shadow pass shares the wind sway for instanced foliage
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking }); void fade; return d;
}
const hexv = h => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); };
export function terrainMaterial(hq = 2) {
  const m = new THREE.MeshLambertMaterial(); m.defines = { TQ: hq };
  const A = [0xf3dca2, 0x93bd42, 0x50833a, 0xd97440, 0x9fa2a8, 0xf4f8ff, 0x73743f, 0xcfa670].map(hexv), B = [0xe0b977, 0x5c9636, 0x2f6832, 0xb04f30, 0x787c88, 0xd9e6f6, 0x47553a, 0xab8350].map(hexv);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: U.uTime, uTex: U.uTex, uNoise: U.uNoise, uMat0: U.uMat0, uMat1: U.uMat1, uNrm: U.uNrm, uSun: U.uSun, uSunC: U.uSunC, uSky: U.uSky, uA: { value: A }, uB: { value: B } });
    s.vertexShader = 'varying vec3 vWp;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3( 0., 1., 0. );').replace('#include <begin_vertex>', 'vec3 transformed = vec3( position ); vWp = ( modelMatrix * vec4( position, 1. ) ).xyz;');
    s.fragmentShader = `precision highp sampler2DArray; varying vec3 vWp; uniform sampler2DArray uTex; uniform sampler2D uNoise, uMat0, uMat1, uNrm; uniform float uTime; uniform vec3 uSun, uSunC, uSky, uA[8], uB[8];
      vec3 gN; float gH; vec2 gDx, gDy, gZx, gZy, gXx, gXy;
      vec3 flat_( int i, float t ) { return textureGrad( uTex, vec3( vWp.xz * t, float( i ) ), gDx * t, gDy * t ).rgb; }
      vec3 wall_( int i, float t ) { vec3 a = abs( gN ); a = pow( a, vec3( 4. ) ); a /= a.x + a.y + a.z; vec3 c = vec3( 0. );
        if ( a.x > .08 ) c += a.x * textureGrad( uTex, vec3( vWp.zy * t, float( i ) ), gZx * t, gZy * t ).rgb; if ( a.z > .08 ) c += a.z * textureGrad( uTex, vec3( vWp.xy * t, float( i ) ), gXx * t, gXy * t ).rgb; if ( a.y > .08 ) c += a.y * flat_( i, t );
        return c / ( ( a.x > .08 ? a.x : 0. ) + ( a.y > .08 ? a.y : 0. ) + ( a.z > .08 ? a.z : 0. ) ); }
      ` + s.fragmentShader.replace('#include <color_fragment>', `
        vec2 tuv = ( ( vWp.xz - vec2( ${X0.toFixed(1)}, ${Z0.toFixed(1)} ) ) / ${STEP.toFixed(1)} + .5 ) / vec2( ${NX.toFixed(1)}, ${NZ.toFixed(1)} );
        vec4 nz = texture2D( uNoise, vWp.xz * .011 ), nf = texture2D( uNoise, vWp.xz * .067 ); tuv += ( nf.rg - .5 ) * .0009;
        vec4 w0 = texture2D( uMat0, tuv ), w1 = texture2D( uMat1, tuv ), nm = texture2D( uNrm, tuv ); gN = vec3( nm.x * 2. - 1., 0., nm.y * 2. - 1. ); gN.y = sqrt( max( .02, 1. - dot( gN.xz, gN.xz ) ) );
        gDx = dFdx( vWp.xz ); gDy = dFdy( vWp.xz ); gZx = dFdx( vWp.zy ); gZy = dFdy( vWp.zy ); gXx = dFdx( vWp.xy ); gXy = dFdy( vWp.xy );
        float W[8]; W[0] = w0.x; W[1] = w0.y; W[2] = w0.z; W[3] = w0.w; W[4] = w1.x; W[5] = w1.y; W[6] = w1.z; W[7] = w1.w; float TL[8]; TL[0] = .21; TL[1] = .17; TL[2] = .26; TL[3] = .1; TL[4] = .11; TL[5] = .16; TL[6] = .2; TL[7] = .24;
        vec3 acc = vec3( 0. ); float sum = 0.; gH = 0.; float dist = length( vViewPosition );
        for ( int i = 0; i < 8; i ++ ) { float w = W[i]; if ( w < .035 ) continue; vec3 t; bool rk = i == 3 || i == 4;
          #if TQ > 0
            if ( rk ) t = wall_( i, TL[i] ); else t = flat_( i, TL[i] );
            #if TQ > 1
              if ( dist > 45. ) t = mix( t, ( rk ? wall_( i, TL[i] * .23 ) : flat_( i, TL[i] * .23 ) ), smoothstep( 45., 160., dist ) * .75 );
            #endif
          #else
            t = rk && gN.y < .6 ? textureGrad( uTex, vec3( vWp.xy * TL[i], float( i ) ), gXx * TL[i], gXy * TL[i] ).rgb : flat_( i, TL[i] );
          #endif
          float v = i == 1 ? smoothstep( .3, .7, nz.g + ( nf.b - .5 ) * .5 ) : smoothstep( .3, .7, nz.r + ( nf.r - .5 ) * .4 ); vec3 c = mix( uB[i], uA[i], v );
          if ( i == 3 ) { float b = vWp.y * .13 + ( nz.b - .5 ) * 2.2; float s1 = smoothstep( .35, .5, abs( fract( b ) - .5 ) ), s2 = smoothstep( .3, .5, abs( fract( b * .37 + .3 ) - .5 ) ); c = mix( c, vec3( .86, .45, .24 ), s1 * .55 ); c = mix( c, vec3( .46, .13, .075 ), s2 * .5 ); }
          float l = dot( t, vec3( .333 ) ); w *= mix( 1., pow( l * 2., 2.5 ), .75 ); acc += c * t * 2. * w; gH += l * w; sum += w; }
        diffuseColor.rgb = acc / max( sum, .001 ); gH /= max( sum, .001 ); float ao = nm.z;
        float wet = smoothstep( .9, .15, vWp.y ) * step( -30., vWp.y ); diffuseColor.rgb *= mix( 1., .62, wet * ( 1. - w1.z ) );
        diffuseColor.rgb *= .9 + .22 * nz.b; gAmb = ao;
        #if TQ > 0
          if ( vWp.y < -.1 && dist < 120. ) { vec2 q = vWp.xz * .09; float c1 = texture2D( uNoise, q + uTime * .012 ).g, c2 = texture2D( uNoise, q * 1.31 - uTime * .014 + .4 ).g; float ca = pow( saturate( 1. - abs( c1 - c2 ) * 9. ), 3. ); diffuseColor.rgb += ca * vec3( .5, .65, .5 ) * smoothstep( -.1, -1.2, vWp.y ) * smoothstep( -22., -4., vWp.y ) * smoothstep( 120., 40., dist ); }
        #endif`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize( ( viewMatrix * vec4( gN, 0. ) ).xyz ); vec3 nonPerturbedNormal = normal;')
      .replace('#include <normal_fragment_maps>', `
        #if TQ > 1
          { float hgt = gH * .2 * ( w0.w + w1.x + w0.x * .35 + w1.w * .3 ); vec3 dpx = dFdx( - vViewPosition ), dpy = dFdy( - vViewPosition ); vec3 r1 = cross( dpy, normal ), r2 = cross( normal, dpx ); float det = dot( dpx, r1 ); vec3 gr = sign( det ) * ( dFdx( hgt ) * r1 + dFdy( hgt ) * r2 ); normal = normalize( abs( det ) * normal - gr * smoothstep( 40., 10., dist ) ); }
        #endif`)
      .replace('#include <aomap_fragment>', `{ vec3 V = normalize( vViewPosition ); float sn = w1.y; if ( sn > .3 && dist < 80. ) { float sp = step( .985, texture2D( uNoise, vWp.xz * 1.7 + V.xy * .15 ).a ); reflectedLight.directDiffuse += sp * uSunC * sn * .8; } }`);
  };
  m.customProgramCacheKey = () => 'terrain' + hq; return m;
}
export function noiseTexture() { // tiling RGBA noise: r,g,b smooth fbm channels, a white
  const S = 256, d = new Uint8Array(S * S * 4), per = (x, y, f, o) => { let s = 0, a = .5; for (let k = 0; k < 4; k++) { const n = f << k, X = x / S * n, Y = y / S * n, xi = Math.floor(X), yi = Math.floor(Y), h = (i, j) => noise2(((i % n) + n) % n + o * 57 + k * 13, ((j % n) + n) % n + o * 31), u = X - xi, v = Y - yi, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); s += a * ((h(xi, yi) * (1 - su) + h(xi + 1, yi) * su) * (1 - sv) + (h(xi, yi + 1) * (1 - su) + h(xi + 1, yi + 1) * su) * sv); a *= .5; } return s / .94; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const p = (y * S + x) * 4; for (let c = 0; c < 3; c++) d[p + c] = Math.max(0, Math.min(255, (per(x, y, 4 + c, c) - .5) * 1.5 * 255 + 127)); d[p + 3] = noise2(x * 1.37 + 900, y * 1.71 + 77) > .5 ? Math.random() * 255 : Math.random() * 250; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export async function loadTextures(size, base, renderer) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(size * size * 4 * TEX.length);
  const imgs = await Promise.all(TEX.map(n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('texture ' + n)); i.src = `${base}tex/${n}.jpg`; })));
  imgs.forEach((im, i) => { g.drawImage(im, 0, 0, size, size); data.set(g.getImageData(0, 0, size, size).data, i * size * size * 4); });
  const t = new THREE.DataArrayTexture(data, size, size, TEX.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(size > 256 ? 8 : 2, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t;
}
export function dataTex(d, type = THREE.UnsignedByteType, format = THREE.RGBAFormat, mips = true) { const t = new THREE.DataTexture(d, NX, NZ, format, type); t.magFilter = THREE.LinearFilter; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mips; t.anisotropy = mips ? 4 : 1; t.needsUpdate = true; return t; }
void fbm;
