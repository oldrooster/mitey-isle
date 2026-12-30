// The sparkle that shows what to change next, once Biscuit has run out of hints. It is drawn over everything, so nothing in the room can hide it.
import * as THREE from 'three';
let tex = null;
function star() {
  if (tex) return tex; const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 128; x.translate(64, 64);
  const g = x.createRadialGradient(0, 0, 6, 0, 0, 62); g.addColorStop(0, 'rgba(255,200,60,.95)'); g.addColorStop(.45, 'rgba(255,180,40,.45)'); g.addColorStop(1, 'rgba(255,170,30,0)'); x.fillStyle = g; x.fillRect(-64, -64, 128, 128);
  x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 15 : 50; x[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, -Math.cos(a) * r); } x.closePath(); x.lineJoin = 'round'; x.lineWidth = 9; x.strokeStyle = '#8a4a10'; x.stroke(); x.fillStyle = '#fff6cc'; x.fill();
  tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}
export function sparkle(parent) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: star(), transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); s.renderOrder = 60; s.visible = false; parent.add(s); return s; }
// put it at x, y, z, bobbing and twinkling. big = 1, or more when it is seen from far above
export function twinkle(s, x, y, z, t, big = 1) { const k = big * (.95 + Math.sin(t * 4) * .1); s.position.set(x, y + Math.sin(t * 3) * .09, z); s.scale.set(k, k, 1); s.material.rotation = Math.sin(t * 1.7) * .2; s.visible = true; }
