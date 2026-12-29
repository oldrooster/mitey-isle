import * as THREE from 'three';
import { settings, save, persist, preset } from './core/settings.js';
import { Input } from './core/input.js';
import { Audio } from './core/audio.js';
import { UI } from './ui/ui.js';
import { U, propMaterial } from './world/materials.js';
import { World } from './world/world.js';
import { Water, waveHeight } from './world/water.js';
import { Sky } from './world/sky.js';
import { Effects } from './world/effects.js';
import { Wildlife } from './world/wildlife.js';
import { Doors } from './world/doors.js';
import { Chests } from './world/chests.js';
import { Folk, FOLK } from './world/folk.js';
import { SunTemple } from './world/suntemple.js';
import { ROOMS, LAST, ITEMS } from './world/sunmaze.js';
import { MineCarts } from './world/minecarts.js';
import { ROOMS as YARDS } from './world/railway.js';
import { Frozen } from './world/frozen.js';
import { Cellar } from './world/cellar.js';
import { Choir } from './world/choir.js';
import { Palace } from './world/palace.js';
import { ANIMALS } from './world/songs.js';
import { END } from './world/gridrooms.js';
import { Quarry } from './world/quarry.js';
import { Captain } from './world/captain.js';
import { PIRATE, PIECES, KEEPS } from './world/story.js';
import { Physics } from './player/physics.js';
import { Controller } from './player/controller.js';
import { Boat } from './player/boat.js';
import { buildPirate, buildGlider, buildParrot, Animator } from './player/mitey.js';
import { LAYER } from './world/kit.js';
import { LANDMARKS, REGIONS, REGION_NAMES, regionWeights, START } from './world/layout.js';
import { clamp, damp, smooth, angDiff } from './core/noise.js';

const ui = new UI(), canvas = document.getElementById('view'), audio = new Audio(); audio.vol = settings.master; audio.mus = settings.music;
const TOUCH = matchMedia('(pointer: coarse)').matches; if (TOUCH) document.body.classList.add('touch');
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }); } catch { ui.fail('This device could not start 3D graphics. Update your browser, or close other tabs and try again.'); throw new Error('no webgl'); }
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ui.fail('The graphics were reset by your device. Reload to carry on from where you were.'); });
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .12, 6500); let q = preset(), dpr = 1;
const sky = new Sky(scene), water = new Water(scene), world = new World(scene, renderer, q), phys = new Physics(world), input = new Input(canvas, ui); input.touch = TOUCH;
const st = { pos: new THREE.Vector3(), region: 'cove', under: false, cave: 0, y: 0 }; let boat, ctl, mitey, anim, glider, parrot, fx, life, doors, chests, folk, temple, rail, frozen, cellar, choir, palace, quarry, captain, heroMat, blob, talk = null;
const cam = { yaw: START.yaw + Math.PI, pitch: .2, dist: 5.4, want: 5.4, cur: 5.4, idle: 9, fov: 60, tgt: new THREE.Vector3(), y: 0 }; let state = 'load', time = 0, busyTravel = false, shown = '', seaT = 0;
const game = { audio, scene, camera, renderer, world, sky, water, st, cam, ui, input, settings, get ctl() { return ctl; }, get boat() { return boat; }, get mitey() { return mitey; }, get state() { return state; }, get doors() { return doors; }, get folk() { return folk; }, get temple() { return temple; }, get rail() { return rail; }, get frozen() { return frozen; }, get cellar() { return cellar; }, get choir() { return choir; }, get palace() { return palace; }, get quarry() { return quarry; }, get captain() { return captain; }, save, target: () => target(), phys, use: () => use(), step, travel, applyQuality, dbg: {} }; window.__mitey = game; window.__LM = LANDMARKS;

function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); ui.ms = null; }
function applyQuality(first) {
  q = preset(); dpr = Math.min(devicePixelRatio || 1, q.dpr); sky.far = q.far; renderer.shadowMap.enabled = q.shadow > 0; sky.setShadow(q.shadow, q.shadowRange); renderer.shadowMap.needsUpdate = true; water.setDetail(q.water); if (!first) { world.setQuality(q); fx.setup(q); fx.setLights(q.lights); life.setQuality(q); scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); fresh = true; } else resize();
}
addEventListener('resize', () => { fresh = true; }); addEventListener('orientationchange', () => setTimeout(() => { fresh = true; }, 250));

const events = (n, v) => {
  const p = ctl.pos; switch (n) {
    case 'hop': rail.hop(ctl); break; case 'door': case 'shut': audio.fx(n); break; case 'step': { const s = palace.wet ? 'water' : phys.c.tunnel?.t.sun || ['frozen', 'choir', 'palace', 'quarry'].includes(phys.c.tunnel?.t.id) ? 'stone' : phys.c.tunnel?.t.grid ? 'wood' : phys.c.tunnel?.t.rail ? 'grass' : st.room ? 'wood' : surface(); audio.fx('step', s); if (v > 5 && s !== 'wood') fx.puff(p, s === 'water' ? { c: 0xe8ffff, n: 4, up: 2, g: 6, s: .16, l: .4, a: .8, spread: 1.4 } : { c: { sand: 0xe8d09a, snow: 0xffffff, stone: 0xc9c2b4, grass: 0xb0a878 }[s], n: 2, a: s === 'snow' ? .8 : .38 }); break; }
    case 'land': audio.fx('land', v); if (v > 5) { anim.land = Math.min(1, v / 14); fx.puff(p, { n: Math.min(12, v | 0), spread: 2.4, up: .6, c: 0xe0d2ae }); } break;
    case 'splash': audio.fx('splash', v); fx.puff(p.clone().setY(ctl.wl), { c: 0xf0ffff, n: 14, up: 3 + v * .3, spread: 2.4, g: 9, s: .3, l: .7, a: .85 }); break;
    case 'dive': case 'surface': audio.fx(n); break; case 'jump': audio.fx('jump'); break; case 'unfurl': audio.fx('unfurl'); tip('glide', 'Push forward to swoop, pull back to float. Look for spirals of warm air.'); break; case 'climb': audio.fx('climb'); tip('climb', TOUCH ? 'Climbing! Push up to climb, tap jump to leap.' : 'Climbing! W to go up, Space to leap, C to let go.'); break; case 'board': audio.fx('board'); cam.want = 15; tip('sail', TOUCH ? 'Push up to sail, left and right to steer. Tap the boat again to step off.' : 'W to sail, A and D to steer, Shift for full sail, E to step off.'); break; case 'disembark': audio.fx('board'); cam.want = 5.4; break; default: audio.fx(n);
  }
};
let grids = []; const tips = {}; const tip = (k, m) => { if (tips[k] > 1) return; tips[k] = (tips[k] || 0) + 1; ui.hint(m, 6000); };
function surface() { const p = ctl.pos, d = world.data; if (ctl.wl !== undefined && p.y < ctl.wl - .06 && !phys.c.tunnel) return 'water'; if (phys.c.site) return ['cove', 'swamp', 'canyon'].includes(st.region) ? 'wood' : 'stone'; if (phys.c.rock || phys.c.tunnel) return 'stone'; const w = [0, 1, 2, 3, 4, 5, 6, 7].map(i => d.weight(i, p.x, p.z)), i = w.indexOf(Math.max(...w)); return ['sand', 'grass', 'grass', 'stone', 'stone', 'snow', 'grass', 'sand'][i]; }

async function boot() {
  applyQuality(true); requestAnimationFrame(loop); await world.init(import.meta.env.BASE_URL, (v, t) => ui.progress(v, t));
  heroMat = propMaterial({ hq: true }); mitey = buildPirate(); scene.add(mitey); anim = new Animator(mitey); glider = buildGlider(heroMat); glider.visible = false; scene.add(glider); parrot = buildParrot(heroMat); scene.add(parrot);
  boat = new Boat(world, phys, propMaterial({ hq: true }), save.boat); ctl = new Controller(world, phys, boat, events); fx = new Effects(scene, q); fx.groundDrafts((x, z) => world.height(x, z)); life = new Wildlife(world, propMaterial({ hq: false }), q); life.setQuality(q); doors = new Doors(world, phys, propMaterial({ hq: true }), n => events(n)); chests = new Chests(world, phys, scene, propMaterial({ hq: true }), fx, chestEvent, save.chests); ui.chests = chests; ui.count(); gild(); folk = new Folk(world, phys, doors, life.g); temple = new SunTemple(scene, phys, propMaterial({ hq: true }), puzzleEvent); rail = new MineCarts(scene, phys, propMaterial({ hq: true }), railEvent); { const m = propMaterial({ hq: true }); frozen = new Frozen(scene, phys, m, (n, v) => gridEvent(frozen, n, v)); cellar = new Cellar(scene, phys, m, (n, v) => gridEvent(cellar, n, v)); choir = new Choir(scene, phys, m, (n, v) => gridEvent(choir, n, v)); palace = new Palace(scene, phys, m, (n, v) => gridEvent(palace, n, v)); quarry = new Quarry(scene, phys, m, (n, v) => gridEvent(quarry, n, v)); grids = [frozen, cellar, choir, palace, quarry]; captain = new Captain(scene, phys, m, captainEvent); }
  blob = new THREE.Mesh(new THREE.CircleGeometry(.42, 20).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, uniforms: { a: { value: .4 } }, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: 'varying vec2 v; uniform float a; void main() { gl_FragColor = vec4( .02, .03, .06, a * smoothstep( .5, .1, distance( v, vec2( .5 ) ) ) ); }' })); blob.renderOrder = 1; scene.add(blob);
  crown(); const s = save.pos; ctl.teleport(s ? s[0] : START.x, s ? s[1] + .3 : world.height(START.x, START.z) + 1.8, s ? s[2] : START.z, s ? s[3] : START.yaw); cam.yaw = ctl.yaw + Math.PI + .5; sky.hour = save.hour ?? settings.hour; sky.running = settings.cycle; st.pos.copy(ctl.pos);
  const t0 = performance.now(); let n0 = 0; await new Promise(ok => { const i = setInterval(() => { world.update(st.pos, camera, true); n0 = Math.max(n0, world.pending); ui.progress(.55 + .45 * clamp(1 - (world.pending - 12) / Math.max(20, n0)), 'Waking the gulls'); if ((near() && performance.now() - t0 > 600) || performance.now() - t0 > 45000) { clearInterval(i); ok(); } }, 60); });
  settle(); ui.place({ x: ctl.pos.x, z: ctl.pos.z, yaw: ctl.yaw }); state = 'title'; ui.ready();
}
const near = () => { for (const e of world.sites) if (e.d < 70 && !e.have0) return false; const c = world.chunks; for (const [, k] of c) if (k.lod < 0 && !k.empty) return false; const x = Math.floor((st.pos.x + 1280) / 128), z = Math.floor((st.pos.z + 1152) / 128), k = c.get(z * 100 + x); return !k || k.empty || k.lod === 0; };
function settle() { const p = ctl.pos, f = phys.floor(p.x, p.y + 2.2, p.z); if (Math.abs(f - p.y) < 6 || p.y < f) p.y = f + .02; for (let i = 0; i < 4; i++) phys.resolve(p); }
async function travel(l) {
  if (!l || busyTravel) return; busyTravel = true; hush(); input.enabled = false; ui.fade(true); await new Promise(r => setTimeout(r, 380)); const y = Math.max(l.y ?? -99, world.height(l.sx, l.sz)); if (ctl.mode === 'sail') { ctl.mode = 'ground'; cam.want = 5.4; } ctl.teleport(l.sx, y + .5, l.sz, Math.atan2(l.x - l.sx, l.z - l.sz) || 0); cam.yaw = ctl.yaw; cam.pitch = .16; st.pos.copy(ctl.pos); boat.moor(ctl.pos, true); const t0 = performance.now();
  await new Promise(ok => { const i = setInterval(() => { world.update(st.pos, camera, true); if ((near() && performance.now() - t0 > 250) || performance.now() - t0 > 12000) { clearInterval(i); ok(); } }, 50); }); const top = l.id === 'pyramid' || l.id === 'citadel' ? 0 : 3; ctl.pos.y = phys.floor(l.sx, world.height(l.sx, l.sz) + top + .6, l.sz) + .05; ctl.vel.set(0, 0, 0); cam.tgt.copy(ctl.pos); cam.snap = true; regionNow(); ui.fade(false); busyTravel = false; input.enabled = state === 'play' && !ui.paused; ui.banner('You have arrived at', l.name, 2600);
}
ui.folk = FOLK.length; ui.on('play', () => { state = 'play'; if (save.pieces.length && !save.told && !save.risen) setTimeout(() => ui.hint(save.pieces.length > 1 ? 'Biscuit: Look! There was something tucked inside each map piece all along. Open your map pieces and see!' : 'Biscuit: Look! There was something tucked inside your map piece all along. Open your map pieces and see!', 9000), 9000); save.told = 1; input.enabled = true; audio.start(); audio.fx('discover'); cam.want = 5.4; setTimeout(() => ui.hint(TOUCH ? 'Drag on the left to walk, drag on the right to look around.' : 'W A S D to walk, mouse to look, Space to jump. Click to capture the mouse.', 7000), 900); if (!TOUCH) try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* optional */ } });
ui.on('click', () => { if (audio.on) audio.fx('click'); }); ui.on('pause', v => { input.enabled = !v && state === 'play'; if (v) { input.release(); saveNow(); } }); ui.on('travel', l => travel(l)); ui.on('quality', () => applyQuality());
ui.on('setting', k => { if (k === 'hour') sky.hour = settings.hour; if (k === 'cycle') sky.running = settings.cycle; if (k === 'master' || k === 'music') audio.set(settings.master, settings.music); if (k === 'dynRes') { dpr = Math.min(devicePixelRatio || 1, q.dpr); fresh = true; } });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && state === 'play' && !ui.paused && !input.touch && document.hasFocus() && !busyTravel) ui.open('menu'); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { saveNow(); audio.ctx?.suspend(); } else if (audio.on) audio.ctx.resume(); }); addEventListener('pagehide', () => saveNow());
function saveNow() { if (!ctl || state === 'load') return; const p = ctl.pos; if (ctl.mode === 'ground') save.pos = [p.x, p.y, p.z, ctl.yaw].map(v => +v.toFixed(2)); save.boat = [boat.pos.x, boat.pos.z, boat.yaw].map(v => +v.toFixed(2)); save.hour = +sky.hour.toFixed(2); persist(); }

const rw = new Float32Array(8), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(); let regT = 0, regWant = '', regHold = 0, saveT = 0;
function region(dt) {
  regT -= dt; if (regT > 0) return; regT = .35; const p = ctl.pos; regionWeights(p.x, p.z, rw); let b = 0; for (let i = 1; i < 8; i++) if (rw[i] > rw[b]) b = i; let r = REGIONS[b]; if (r !== 'reef' && world.height(p.x, p.z) < -6 && !phys.c.tunnel || Math.abs(p.x) > 1080 || Math.abs(p.z) > 880) r = 'sea'; if (r === regWant) regHold += .35; else { regWant = r; regHold = 0; } if (r !== st.region && regHold > .7) st.region = r; if (state === 'play' && st.region !== shown && regHold > .7) { if (shown) ui.banner('Entering', REGION_NAMES[st.region]); shown = st.region; }
  if (state === 'play') for (const l of LANDMARKS) if (!save.found.includes(l.id) && Math.hypot(l.x - p.x, l.z - p.z) < l.r && (l.id !== 'summit' || p.y > 245) && (!l.secret || phys.inTunnel(p)?.t.id === l.id)) { save.found.push(l.id); ui.count(); audio.fx(l.secret ? 'secret' : 'discover'); const left = LANDMARKS.filter(q => !q.secret === !l.secret && !save.found.includes(q.id)).length; ui.banner(l.secret ? left ? `Hidden place found, ${left} to go` : 'Every hidden place found!' : left ? 'New place discovered' : 'Every place on the isle found!', l.name, 4600); saveNow(); break; }
}
function regionNow() { regT = 0; regWant = l0(ctl.pos); regHold = 1; st.region = shown = regWant; }
const l0 = p => { regionWeights(p.x, p.z, rw); let b = 0; for (let i = 1; i < 8; i++) if (rw[i] > rw[b]) b = i; return REGIONS[b]; };
function camUpdate(dt, inp) {
  const s = settings.sens * (camera.fov / 60), m = ctl.mode; cam.yaw -= inp.lookX * s; cam.pitch += inp.lookY * s * (settings.invertY ? -1 : 1); cam.idle = Math.abs(inp.lookX) + Math.abs(inp.lookY) > .0005 ? 0 : cam.idle + dt; cam.pitch = clamp(cam.pitch, -1.15, 1.35); if (inp.zoom) cam.want = clamp(cam.want * (1 + inp.zoom * .1), 2.2, m === 'sail' ? 32 : 13);
  const moving = ctl.speed > 1.2; if (state === 'play' && moving && cam.idle > (input.touch ? .5 : 1.6)) { const d = angDiff(cam.yaw, ctl.yaw), k = m === 'ride' ? 2.6 : m === 'glide' || m === 'sail' ? 1.6 : input.touch ? .85 : .4; if (Math.abs(d) < 2.5) cam.yaw += d * (1 - Math.exp(-k * dt)); if (cam.idle > 2.5) cam.pitch = damp(cam.pitch, m === 'dive' ? cam.pitch : m === 'sail' ? .22 : .2, .5, dt); }
  const sz = ctl.size, spy = state === 'play' && inp.spy, h = (m === 'sail' ? 2.6 : m === 'swim' ? 1.35 : m === 'dive' ? .8 : 1.4) * sz; v1.copy(m === 'sail' ? boat.pos : ctl.pos); v1.y += h; if (cam.snap) { cam.tgt.copy(v1); cam.snap = false; cam.cur = cam.want; } cam.tgt.x = damp(cam.tgt.x, v1.x, 22, dt); cam.tgt.z = damp(cam.tgt.z, v1.z, 22, dt); cam.tgt.y = damp(cam.tgt.y, v1.y, m === 'ground' ? 11 : 16, dt); if (cam.tgt.distanceTo(v1) > 3) cam.tgt.copy(v1);
  if (state === 'title') { cam.yaw += dt * .06; cam.pitch = damp(cam.pitch, .13, 1, dt); }
  const dir = v2, aim = a => { const cp = Math.cos(a); dir.set(-Math.sin(cam.yaw) * cp, Math.sin(a), -Math.cos(cam.yaw) * cp); }; aim(cam.pitch); let want = cam.want + (m === 'glide' ? 2.6 : 0) + (state === 'title' ? .4 : 0); const tun = phys.inTunnel(ctl.pos); if (tun) want = Math.min(want, tun.room?.grid ? 4.8 : tun.room || m === 'ride' ? 6 : 3.6) * (sz < 1 ? .25 + .75 * sz : .3 + .7 * sz); else if (st.room) want = Math.min(want, 3.4); { // among tall things the camera climbs until it can see over them
    const q = tun?.room?.grid && !spy && phys.puzzles.find(q => q.tall && q.at?.n >= 0 && q.at.n < 8); let up = 0; if (q) { let far = -1; for (let a = 0; a < .8 && cam.pitch + a < 1.25; a += .1) { aim(cam.pitch + a); const d = q.tall(cam.tgt, dir, want); if (d > far + .4) { far = d; up = a; } if (d >= want) break; } } cam.lift = damp(cam.lift || 0, up, 5, dt); aim(cam.pitch + cam.lift); }
  let d = m === 'sail' ? want : Math.max(.5 * Math.min(1, sz), phys.ray(cam.tgt, dir, want + .35 * Math.min(1, sz)) - .35 * Math.min(1, sz)); cam.cur = d < cam.cur ? damp(cam.cur, d, 26, dt) : damp(cam.cur, d, 4, dt); camera.position.copy(cam.tgt).addScaledVector(dir, spy ? 0 : cam.cur);
  if (!tun) { const g = world.height(camera.position.x, camera.position.z) + .3; if (camera.position.y < g) camera.position.y = g; } if (m !== 'dive' && !spy) { const wl = world.waterLevel(camera.position.x, camera.position.z), gd = world.height(camera.position.x, camera.position.z); if (gd < wl && camera.position.y < wl + .35 && ctl.pos.y > wl - 1.4) camera.position.y = wl + .35; }
  v3.copy(spy ? camera.position : cam.tgt).addScaledVector(dir, -1); if (state === 'title') v3.y += .12; camera.lookAt(v3); ui.spy(spy); { const nr = cam.cur > 2.6 && !tun && !st.room && !spy ? .3 : sz < .7 ? .05 : .12; if (camera.near !== nr) { camera.near = nr; camera.updateProjectionMatrix(); } } mitey.visible = !spy && cam.cur > .9 * sz; const base = (innerWidth < innerHeight ? 74 : 60) + (st.room ? 12 : 0); cam.fov = damp(cam.fov, spy ? 13 : base + clamp((ctl.speed - 7) * .9, 0, 9), spy ? 12 : 5, dt); if (Math.abs(camera.fov - cam.fov) > .02) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
}
// what the action button does here: talk to someone, or open a door
function target() { const wet = ['swim', 'dive'].includes(ctl.mode); if (wet) return chests.near(ctl.pos, true); if (!['ground', 'air'].includes(ctl.mode)) return null; if (talk) return talk.c; const z = temple.near(ctl.pos, ctl.yaw) || rail.near(ctl.pos, ctl.yaw); if (z) return z; for (const g of [...grids, captain]) { const q = g.near(ctl.pos, ctl.yaw); if (q) return q; } const a = folk.near(ctl.pos), b = doors.near(ctl.pos); const c = chests.near(ctl.pos); const turn = o => Math.abs(angDiff(ctl.yaw, Math.atan2(o.x - ctl.pos.x, o.z - ctl.pos.z))); if (c && !(a && turn(a) < turn(c) - .15) && !(b && turn(b) < turn(c) - .15)) return c; /* beside a door or a person, whichever she faces */ return a && b ? folk.nd < doors.nd ? a : b : a || b; }
function use(t = target()) {
  if (!t) return; if (t.chest) { ctl.yaw = Math.atan2(t.x - ctl.pos.x, t.z - ctl.pos.z); return chests.open(t); } if (t.puz) return temple.use(t); if (t.rail) return rail.use(t, ctl); if (t.grid) return t.grid.use(t, ctl); if (t.ring !== undefined) return captain.use(t, ctl); if (!t.say) return doors.toggle(t, ctl.pos); const pitch = 190 + (t.i * 67) % 260;
  if (!talk) { if (!save.met.includes(t.id)) save.met.push(t.id); talk = { c: t, n: 0 }; ctl.yaw = Math.atan2(t.x - ctl.pos.x, t.z - ctl.pos.z); } else if (++talk.n >= t.say.length) return hush();
  ui.talk(t.name, t.say[talk.n], talk.n < t.say.length - 1); audio.fx('talk', pitch);
}
// a chest swings open, and then its coins arrive one by one
function chestEvent(c, name, area) {
  if (!c) return void audio.fx('gem', name % 3); save.chests = [...chests.got]; audio.fx('door'); ui.count(); saveNow(); const q = chests.areas()[area], n = chests.count, all = n === chests.total;
  setTimeout(() => { ui.banner(`Treasure ${n} of ${chests.total}`, name, 4600); if (n === 1) setTimeout(() => ui.hint('There are treasure chests all over the isle. Look in the menu to see what you have found.', 7000), 4800); }, 650);
  if (all) setTimeout(() => { audio.fx('secret'); gild(); ui.banner('Every treasure on Mitey Isle!', 'You have won the golden glider', 7000); ui.hint('Jump, then jump again in the air, to spread your golden wings.', 9000); }, 5600);
  else if (q.got.length === q.n) setTimeout(() => { audio.fx('discover'); ui.banner('Every chest opened', REGION_NAMES[area], 4200); }, 5600);
}
// the golden glider, for whoever has opened every chest
function gild() { if (!glider || glider.userData.gold || chests.count < chests.total) return; glider.userData.gold = 1; glider.traverse(o => { const g = o.geometry; if (!g?.attributes.misc) return; const c = g.attributes.color, m = g.attributes.misc; for (let i = 0; i < c.count; i++) if (m.getX(i) === LAYER.cloth) { const r = c.getX(i), b = c.getZ(i); r > b * 1.4 ? c.setXYZW(i, 1, .97, .78, .1) : c.setXYZW(i, 1, .8, .22, .16); m.setZ(i, 255); } c.needsUpdate = m.needsUpdate = true; }); }
// what the mirror temple has to tell us
function puzzleEvent(n, v) {
  if (['turn', 'push', 'glass', 'lit'].includes(n)) audio.fx(n, v);
  else if (n === 'solved') { audio.fx('gate', v); saveNow(); }
  else if (n === 'room') v === 0 ? ui.banner(`${PIRATE.short} was here`, ROOMS[0].name, 4200) : v === LAST ? ui.banner('At last', "The Sun King's Chamber", 4200) : ui.banner(`Mirror room ${v} of ${LAST - 1}`, ROOMS[v].name, 3600);
  else if (n === 'aim') { audio.fx('push'); ui.hint(input.touch ? 'Drag, or use the stick, to swing the light. Hit the mirror with the little sun on top.' : 'Move the mouse, or use W A S D, to swing the light. Hit the mirror with the little sun on top.', 9000); }
  else if (n === 'lock') { audio.fx('lit', 0); ui.hint('Got it! Now turn the mirrors to carry the light to the golden door.', 7000); saveNow(); }
  else if (n === 'hint') { audio.fx('chirp'); ui.hint('Biscuit: ' + v, 11000); }
  else if (n === 'piece') { audio.fx('secret'); saveNow(); ui.open('quarry'); }
  else if (n === 'gong') { audio.fx('gate', -12); replay('deserttemple'); }
}
// what the mine carts have to tell us
const BUMP = { back: 'Back where we started! Try some different levers.', bar: 'Clonk! That arm wants its own crystal first.', buf: 'Boing! Into the hay. That way is a dead end.', loop: 'Round and round and round! That trip never ends.', none: 'The gate wants its crystals first. Look on the rails!', some: 'So close! The gate still wants another crystal.' };
function railEvent(n, v) {
  if (['turn', 'clack', 'chain'].includes(n)) audio.fx(n, v);
  else if (n === 'gem') { audio.fx('gem', v); fx.puff(v3.copy(ctl.pos).setY(ctl.pos.y + 1), { c: [0xff8a8a, 0x8accff, 0x9cf0aa][v], n: 12, up: 2.4, g: 3, s: .16, l: .7, a: .9, spread: 2.4 }); }
  else if (n === 'flip') audio.fx('turn');
  else if (n === 'open') { audio.fx('gate', rail.n); saveNow(); }
  else if (n === 'ride') { audio.fx('board'); cam.want = v ? 7 : 5.4; cam.pitch = v ? .22 : .42; cam.yaw = ctl.yaw = Math.atan2(2 * (rail.q.x * rail.q.z + rail.q.w * rail.q.y), 1 - 2 * (rail.q.x ** 2 + rail.q.y ** 2)); if (v) ui.banner('Hold on to your hat', 'The Last Ride', 3600); else tip('ride', TOUCH ? 'Off we go! Tap jump to hop out.' : 'Off we go! Space to hop out.'); }
  else if (n === 'bump') { audio.fx('bump'); ui.hint('Biscuit: ' + BUMP[v], 5200); }
  else if (n === 'dim') { ui.fade(v); if (!v) cam.snap = true; }
  else if (n === 'through') { cam.want = 5.4; if (v >= YARDS.length) ui.hint('Every yard is solved! One last ride is waiting for you. Hop back in when you are ready.', 9000); saveNow(); }
  else if (n === 'hopped') { cam.want = 5.4; audio.fx('jump'); if (v) ui.hint('The cart rolls back to the station and waits for you.', 5000); }
  else if (n === 'whisk') cam.want = 5.4;
  else if (n === 'climb') ui.hint('Clack, clack, clack... it is a long way up!', 4000);
  else if (n === 'gap') { audio.fx('whoosh'); ui.hint('Biscuit: The bridge is OUT! WHEEEE!', 4500); }
  else if (n === 'phew') { audio.fx('land', 9); audio.fx('whoosh'); }
  else if (n === 'home') { cam.want = 5.4; audio.fx('discover'); saveNow(); if (!v) ui.hint('What a ride! The way out is back along the track.', 5000); }
  else if (n === 'sky') { audio.fx('unfurl'); cam.snap = true; if (v) tip('sky', input.touch ? 'You can walk and pull levers from up here. Tap the spyglass again to come down.' : 'You can walk and pull levers from up here. Press Q again to come down.'); }
  else if (n === 'room') { if (v > YARDS.length) ui.banner('End of the line', "Quandary's Last Stop", 4200); else { ui.banner(`Cart yard ${v} of ${YARDS.length}`, YARDS[v - 1].name, 3600); if (v < 3) setTimeout(() => { if (rail.room === v - 1) ui.hint(input.touch ? 'Tap the spyglass to see the whole yard from above.' : 'Press Q to see the whole yard from above.', 7000); }, 3800); } }
  else if (n === 'hint') { audio.fx('chirp'); ui.hint('Biscuit: ' + v, 11000); }
  else if (n === 'piece') { audio.fx('secret'); saveNow(); ui.open('quarry'); }
  else if (n === 'bell') { audio.fx('gate', -12); replay('railway'); }
}
// what the four dungeons made of squares have to tell us
const gridTip = (k, m, ms = 6500) => { if (tips[k]) return; tips[k] = 9; setTimeout(() => ui.hint(m, ms), 300); };
const VOICE = {
  song: { solved: 'The door hums along and slides away. What a lovely tune!', last: 'The Grand Stage', room: 'Singing room', again: 'The animals have all wandered back to their perches.' },
  tide: { solved: 'The great shell opens, and the water tidies itself away behind you.', last: "The Serpent's Pool", room: 'Palace room', again: 'The water is back where it was, and the serpent has gone back to sleep.' }
};
function gridEvent(g, n, v) {
  if (g === quarry ? quarryEvent(n, v) : VOICE[g.key] && deepEvent(g, n, v)) return;
  const p = ctl.pos, ice = g === frozen || g === quarry, puffs = (c, k, o = {}) => fx.puff(v3.copy(o.at || p).setY((o.at || p).y + (o.at ? 0 : .9)), { c, n: k, up: 1.6, g: 1.5, s: .3, l: .9, a: .8, spread: 2.2, ...o });
  if (n === 'push') { audio.fx(v.kind && !ice || v.kind === 2 ? 'push' : 'slide', v.n); anim.land = .3; }
  else if (n === 'stop') audio.fx('bump'); else if (n === 'splash') { audio.fx('splash', 6); puffs(ice ? 0xdff6ff : 0x9dffb0, 16, { at: v, up: 3.4, g: 8 }); }
  else if (n === 'bad') { audio.fx('bump'); ui.hint('Biscuit: ' + v, 4200); }
  else if (n === 'take') { audio.fx('light'); gridTip('flame', 'You have a flame! It melts one thing, and then it is gone.'); } else if (n === 'back') audio.fx('light');
  else if (n === 'melt') { audio.fx('melt'); puffs(0xe8f8ff, 18, { at: v, up: 2.2 }); } else if (n === 'out') { audio.fx('whoosh'); puffs(0x9aa4b0, 10); ui.hint('Biscuit: Whoosh! The wind blew the flame out. Could something stand in its way?', 6000); }
  else if (n === 'shrink' || n === 'grow') { audio.fx(n); puffs(n === 'grow' ? 0xff9a70 : 0x8ac8ff, 16); cam.want = 5.4; } else if (n === 'ride') audio.fx('dive'); else if (n === 'ashore') audio.fx('land', 4); else if (n === 'bars') audio.fx(v ? 'gate' : 'shut', -4);
  else if (n === 'undo') { audio.fx('undo'); cam.snap = ctl.vel.lengthSq() < .01; } else if (n === 'again') { audio.fx('undo'); cam.snap = true; ui.hint('The room is back just as you found it. Undo works on that too.', 4500); }
  else if (n === 'solved') { audio.fx('gate', v); saveNow(); if (v < END - 1) ui.hint(ice ? 'The door melts away, and everything settles flat behind you.' : 'Click! The door knows you, and Griselda\'s cellar tidies itself up.', 4500); }
  else if (n === 'door') ui.hint('Biscuit: That door only opens for someone who is just the right size!', 6000);
  else if (n === 'stuck') { audio.fx('chirp'); ui.hint('Biscuit: I think we are stuck! Undo a move or two, or start the room again.', 8000); }
  else if (n === 'sky') { audio.fx('unfurl'); cam.snap = true; if (v) tip('gsky', input.touch ? 'You can walk and push from up here. Tap the spyglass again to come down.' : 'You can walk and push from up here. Press Q again to come down.'); }
  else if (n === 'room') { if (v === END) ui.banner('At last', ice ? 'The Star Chamber' : "Griselda's Parlour", 4200); else if (v < END) { ui.banner(`${ice ? 'Frozen room' : 'Cellar room'} ${v + 1} of ${END}`, g.R[v].name, 3600); if (v < 2) setTimeout(() => { if (g.room === v) ui.hint(v ? input.touch ? 'Tap the spyglass to see the whole room from above.' : 'Press Q to see the whole room from above.' : input.touch ? 'Nothing here can go wrong. The two buttons at the top undo a move, or start the room again.' : 'Nothing here can go wrong. Z takes back a move, R starts the room again.', 7500); }, 3800); } }
  else if (n === 'hint') { audio.fx('chirp'); ui.hint('Biscuit: ' + v, 11000); }
  else if (n === 'dome') { audio.fx('melt'); audio.fx('discover'); ui.hint('The warm air rushes in, and the frozen dome melts away. Look at all those stars!', 7000); }
  else if (n === 'look') { audio.fx('unfurl'); ui.hint(input.touch ? 'Drag to look about. Find the four pictures on the floor, in order, and hold each one still. Tap jump to step back.' : 'Find the four pictures on the floor, in order, and hold each one still. Press E to step back.', 9000); }
  else if (n === 'unlook') audio.fx('unfurl'); else if (n === 'star') { audio.fx('lit', v); audio.fx('gem', v % 3); ui.hint(v < 4 ? ['', 'One! On to the second picture.', 'Two! Halfway across the sky.', 'Three! Only one more.'][v] : 'All four!', 4000); saveNow(); }
  else if (n === 'notstar') { audio.fx('chirp'); ui.hint('Biscuit: Pretty, but that is not the next picture on the floor. Count its stars!', 5500); }
  else if (n === 'stars') { audio.fx('secret'); ui.hint('Something is floating down from the dome...', 5000); }
  else if (n === 'dim') { ui.fade(v); if (!v) { cam.snap = true; cam.yaw = ctl.yaw; } } else if (n === 'tiniest') { audio.fx('discover'); ui.banner("A doll's house in a doll's house", 'The Tiniest Room', 4200); }
  else if (n === 'piece') { audio.fx('secret'); saveNow(); ui.open('quarry'); }
  else if (n === 'restart') { audio.fx('gate', -12); replay(g === frozen ? 'frozen' : 'cellar'); }
}
// what is special to the Singing Pyramid and the Drowned Palace. → true if there is nothing more to do
function deepEvent(g, n, v) {
  const T = VOICE[g.key], p = ctl.pos, touch = input.touch;
  if (n === 'note') audio.fx('note', v); else if (n === 'take' || n === 'put' || n === 'swap') audio.fx(n === 'take' ? 'jump' : 'clack');
  else if (n === 'pet') { if (!tips['pet' + v]) { tips['pet' + v] = 9; const q = ANIMALS[v]; ui.hint(`The ${q.name} ${q.does}.`, 5500); } }
  else if (n === 'pour') { audio.fx('pour'); if (g.room >= 0 && g.room < END) gridTip('pour', 'A tap moves one measure of water from the first pool on its sign into the second.'); }
  else if (n === 'solved') { audio.fx('gate', v); saveNow(); if (v < END - 1) ui.hint(T.solved, 4500); }
  else if (n === 'room') { if (v === END) { ui.banner('At last', T.last, 4200); setTimeout(() => { if (g.room === END && !g.fin) ui.hint(g.key === 'song' ? 'Wave to the singers one at a time, and put the song on the wall back together.' : 'Shh! Someone is asleep. Pour the three jugs until the water stands at the red lines, and see who wakes up.', 9000); }, 4400); } else { ui.banner(`${T.room} ${v + 1} of ${END}`, g.R[v].name, 3600); if (v < 2) setTimeout(() => { if (g.room !== v) return; ui.hint(v ? touch ? 'Tap the spyglass to see the whole room from above.' : 'Press Q to see the whole room from above.' : g.key === 'song' ? 'Carry the animals to the round stands, so that the song reaches the stone ear just the way it likes it.' : 'You can swim across the top of the water, but only onto something exactly as high. Turn the shell taps to change it.', 8500); }, 3800); } }
  else if (n === 'wave') audio.fx('chirp'); else if (n === 'hush') { audio.fx('undo'); ui.hint('Hush! Everyone is quiet and ready to begin again.', 3500); }
  else if (n === 'muddle') { audio.fx('bump'); ui.hint('Biscuit: Ha ha, what a muddle! That is not quite the song on the wall. Let us try again.', 5500); }
  else if (n === 'chorus') { audio.fx('secret'); saveNow(); ui.hint('Bravo! The whole choir is dancing, and the great flower is opening...', 6000); }
  else if (n === 'scoop') { audio.fx('dive'); gridTip('scoop', 'Now go to another jug to pour the water in. It stops when that jug is full, or this one is empty.', 7500); } else if (n === 'unscoop') audio.fx('undo'); else if (n === 'refill') { audio.fx('pour'); ui.hint('All the water is back in the big jug.', 3500); }
  else if (n === 'wake') { audio.fx('secret'); saveNow(); ui.hint('Yaaawn! The serpent has been keeping something safe for you, right on the end of its nose.', 7000); }
  else if (n === 'sky') { audio.fx('unfurl'); cam.snap = true; if (v) tip('gsky', touch ? 'You can walk and use things from up here. Tap the spyglass again to come down.' : 'You can walk and use things from up here. Press Q again to come down.'); }
  else if (n === 'push') { audio.fx('push', 1); if (v.drop) setTimeout(() => audio.fx('splash', 5), 330); } else if (n === 'stop') { /* it just rolls */ }
  else if (n === 'restart') { audio.fx('gate', -12); replay(g.G.id); } else return false; void p; return true;
}
// what the last dungeon has to tell us. → true if there is nothing more to do
function quarryEvent(n, v) {
  const touch = input.touch, boom = (at, k) => { for (let i = 0; i < k; i++) setTimeout(() => { if (quarry.room !== END) return; const w = quarry.world(at[0] + Math.random() * 7 - 3.5, at[1] + Math.random() * 8 - 4, 3 + Math.random() * 3); fx.puff(w, { c: [0xff6a5a, 0xffd84a, 0x5ae08a, 0x5ab8ff, 0xd08aff][i % 5], n: 22, up: 2.2, g: 2.4, s: .22, l: 1.3, a: 1, spread: 4.6 }); audio.fx('lit', i % 4); }, 250 + i * 420); };
  if (n === 'mirror' || n === 'lever') audio.fx(n === 'mirror' ? 'turn' : 'clack'); else if (n === 'note') audio.fx('note', v); else if (n === 'ding') { audio.fx('gem', 2); quarry.dong = 1; gridTip('ding', 'Now you are humming the tune! Sing it to an animal, and see what comes back.'); }
  else if (n === 'pet') { audio.fx('chirp'); if (!tips['pet' + v]) { tips['pet' + v] = 9; const q = ANIMALS[v]; ui.hint(`The ${q.name} ${q.does}.`, 5500); } }
  else if (n === 'pour') { audio.fx('pour'); gridTip('swap', 'The blue pool and the pink pool share their water. When one stands up, the other lies down.', 7500); }
  else if (n === 'trip') { audio.fx('board'); cam.want = 6; } else if (n === 'sploosh') { audio.fx('splash', 6); fx.puff(v3.copy(v).setY(v.y + .8), { c: 0xd8f6ff, n: 14, up: 2.6, g: 7, s: .22, l: .6, a: .9, spread: 2.4 }); } else if (n === 'ashore') { audio.fx('land', 4); cam.want = 5.4; }
  else if (n === 'splash') { audio.fx('splash', 6); fx.puff(v3.copy(v).setY(v.y + .6), { c: 0xd8f6ff, n: 14, up: 3, g: 8, s: .26, l: .7, a: .9, spread: 2.2 }); gridTip('bung', 'Glug! It has bunged up the spout, so that square will stay dry for good.', 6500); }
  else if (n === 'solved') { audio.fx('gate', v); saveNow(); if (v < END - 1) ui.hint('Click! The question mark spins round, and the room puts itself to bed.', 4500); }
  else if (n === 'door') ui.hint('Biscuit: That door only opens for someone who is just the right size!', 6000);
  else if (n === 'room') { if (v === END) { ui.banner('At last', "Quandary's Hoard", 4600); setTimeout(() => { if (quarry.room === END && !quarry.got()) ui.hint('Six locks, and you have six keepsakes. There is a rhyme on the stand that says which goes first.', 9000); }, 4800); } else { ui.banner(`Quarry room ${v + 1} of ${END}`, quarry.R[v].name, 3600); if (!v) setTimeout(() => { if (quarry.room === 0) ui.hint(touch ? 'Everything you have learned is in here. The spyglass and the undo buttons still work.' : 'Everything you have learned is in here. Q looks down from above, Z takes back a move, R starts the room again.', 8500); }, 3800); } }
  else if (n === 'rhyme') read('The rhyme on the stand', ['First, what wakes the land each day.', 'Next, what that one melts away.', 'Then, what slept beneath the foam.', 'Then, the wheel that rolls us home.', 'Fifth, the one that sings a tune.', 'Last, a sip by light of moon.']);
  else if (n === 'unlock') { audio.fx('lit', v % 4); audio.fx('clack'); saveNow(); if (v < 6) ui.hint(['', 'Click! One lock is open.', 'Click! Two.', 'Click! Three. Halfway there.', 'Click! Four.', 'Click! Only one left.'][v], 3200); }
  else if (n === 'spring') { audio.fx('bump'); ui.hint('Biscuit: Sproing! They have all popped shut again. The rhyme knows the right order.', 5500); }
  else if (n === 'lid') { audio.fx('gate', 0); audio.fx('secret'); saveNow(); ui.hint('The great lid is opening...', 4500); boom([-3 + quarry.G.hall - 8, 13], 5); }
  else if (n === 'treasure') { audio.fx('secret'); save.hoard = true; crown(); saveNow(); boom([quarry.G.hall - 9, 13], 14); ui.banner("You solved Quandary's Quarry!", 'Captain of the Puzzling Isle', 6500); setTimeout(() => read(PIRATE.full, LETTER), 6200); }
  else if (n === 'restart') { audio.fx('gate', -12); replay('citadel'); } else return false; return true;
}
const LETTER = ['Dear Captain. If you are reading this, then you have done what nobody has ever done.', 'You caught the sun. You rode the runaway carts. You melted the ice, and you were small, and you were big.', 'You sang with stone, and you told the sea where to stand. And you never once gave up!', 'All the gold in this room is yours. But it was never the real treasure. The real treasure is a mind that loves a puzzle.', 'So take my golden hat. I will not be needing it. There is only one Puzzling Pirate on this isle now, and it is YOU.'];
// something written down, read a line at a time
function read(name, say) { if (busyTravel) return; talk = { c: { name, say, x: ctl.pos.x, z: ctl.pos.z, i: 0, id: '' }, n: 0 }; ui.talk(name, say[0], say.length > 1); audio.fx('talk', 200); }
// the golden hat, worn over the old one by anyone who has solved the Quarry
let gold = null; function crown() { if (!save.hoard || gold || !mitey) return; const b = mitey.userData.bones.head; gold = quarry.goldHat(); b.add(gold); b.updateWorldMatrix(true, false); gold.position.set(0, 1.57 - b.getWorldPosition(new THREE.Vector3()).y / (mitey.scale.y || 1) + mitey.position.y, -.012); }
// the Captain, at the Heart of the Labyrinth
function captainEvent(n, v) {
  if (n === 'hollow') { audio.fx('chirp'); ui.hint('Biscuit: ' + v, 6500); } else if (n === 'place') { audio.fx('lit', v.n % 4); audio.fx('push'); fx.puff(v.at, { c: KEEPS[v.id].color, n: 24, up: 2.4, g: 1.4, s: .2, l: 1, a: 1, spread: 2.6 }); saveNow(); if (v.n < PIECES.length) ui.hint(`It fits! ${['', 'One', 'Two', 'Three', 'Four', 'Five'][v.n]} of ${PIECES.length} hollows filled.`, 4000); }
  else if (n === 'begin') { audio.fx('secret'); audio.fx('gate', -12); hush(); ui.hint(''); saveNow(); } else if (n === 'quake') { audio.fx('gate', -24); audio.fx('push'); for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28, r = 5.5 + Math.random() * 4; fx.puff(v3.copy(v).add(v1.set(Math.sin(a) * r, 0, Math.cos(a) * r)), { c: 0xd8cbb0, n: 7, up: 2.2, g: .6, s: 1.1, l: 1.6, a: .7, spread: 2.6, grow: 2 }); } }
  else if (n === 'thud') { audio.fx('land', 14); audio.fx('bump'); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; fx.puff(v3.copy(v).add(v1.set(Math.sin(a) * 8, 0, Math.cos(a) * 8)), { c: 0xe8dcc0, n: 6, up: 1.4, g: .3, s: 1.3, l: 1.8, a: .75, spread: 5, grow: 2.2 }); } }
  else if (n === 'eyes') audio.fx('light'); else if (n === 'say') { ui.say(`${PIRATE.short}: ${v}`); for (let i = 0; i < 3; i++) setTimeout(() => audio.fx('talk', 74), i * 480); } else if (n === 'jaw') { ui.say(''); audio.fx('gate', -12); audio.fx('push'); }
  else if (n === 'end') { ui.say(''); cam.want = 7; cam.yaw = ctl.yaw; cam.pitch = .1; cam.snap = true; document.body.classList.remove('film'); audio.fx('discover'); ui.banner('The way is open', PIRATE.hoard, 5000); saveNow(); }
}
// start a puzzle from the very beginning: from the menu, the temple gong or the station bell
const status = (n, max, won, begun) => won ? 'Solved' : !begun ? 'Ready to play again' : n >= max ? 'Every room solved, map piece waiting' : `${n} of ${max} rooms solved`;
ui.puz = () => [ // only the ones finished at least once: a name in the list would give a secret away
  { id: 'deserttemple', piece: 'sun', name: "The Sun King's Mirrors", begun: temple.lock || temple.n > 0 || temple.st.some((v, i) => v !== ITEMS[i].s), status: status(Math.max(0, temple.n - 1), LAST - 1, temple.won, temple.n > 0 || temple.lock) },
  { id: 'railway', piece: 'mine', name: 'The Runaway Railway', begun: rail.touched(), status: status(rail.n, YARDS.length, rail.won, rail.touched()) },
  { id: 'frozen', piece: 'ice', name: 'The Frozen Observatory', begun: frozen.touched(), status: status(frozen.n, END, frozen.won, frozen.touched()) },
  { id: 'cellar', piece: 'witch', name: "Griselda's Potions", begun: cellar.touched(), status: status(cellar.n, END, cellar.won, cellar.touched()) },
  { id: 'choir', piece: 'song', name: 'The Singing Pyramid', begun: choir.touched(), status: status(choir.n, END, choir.won, choir.touched()) },
  { id: 'palace', piece: 'tide', name: 'The Drowned Palace', begun: palace.touched(), status: status(palace.n, END, palace.won, palace.touched()) },
  { id: 'citadel', piece: 'quarry', name: PIRATE.hoard, begun: quarry.touched(), status: quarry.won || !quarry.touched() ? status(quarry.n, END, quarry.won, quarry.touched()) : `${quarry.n} of ${END} rooms solved` }].filter(q => q.piece === 'quarry' ? save.hoard : save.pieces.includes(q.piece));
function replay(id) { const l = LANDMARKS.find(q => q.id === id), t = { railway: rail, frozen, cellar, choir, palace, citadel: quarry }[id] || temple; travel(l).then(() => { t.reset(); saveNow(); }); setTimeout(() => ui.hint(id === 'citadel' ? 'Every room in the Quarry is back the way the Captain left it.' : id === 'choir' ? VOICE.song.again : id === 'palace' ? VOICE.tide.again : id === 'railway' ? 'Every lever and cart is back where it began.' : id === 'frozen' ? 'The ice has crept back, and the stars are hidden again.' : id === 'cellar' ? 'Every bottle is full, and everything is back in its place.' : 'The great lens and all the mirrors have turned back to the start.', 6000), 1500); }
ui.on('replay', replay);
function hush() { talk = null; ui.talk(null); }
let acc = 0, hudN = 0, frames = 0, last = 0, fpsT = 0, ms = 16, dynT = 0, fresh = false, calm = 0, drops = 0;
function step(dt, render = true) {
  time += dt; U.uTime.value = time; const inp = input.frame(dt); if (inp.menu && state === 'play') { ui.paused ? ui.close() : ui.open('menu'); } if (inp.map && state === 'play') { ui.stack[0] === 'map' ? ui.close() : ui.paused || ui.open('map'); }
  st.room = doors.room(ctl.pos); ctl.indoor = !!st.room || !!phys.inTunnel(ctl.pos)?.t.sun || temple.room > 0 || !temple.room && temple.roof || rail.room >= 0 || grids.some(g => g.room >= 0); const gd = grids.find(g => g.room >= 0 && g.room < END); if (gd) { if (inp.spyTap) gd.spy(); inp.spy = false; if (inp.undo && !ui.paused) gd.undo(ctl); if (inp.again && !ui.paused) gd.again(ctl); } document.body.classList.toggle('sky', !!gd?.sky || rail.sky); ui.tools(!!gd && gd.room === gd.n && state === 'play'); ctl.size = (grids.find(g => g.size !== 1) || cellar).size; const rider = grids.find(g => g.riding); if (rail.room >= 0 && rail.room < YARDS.length) { if (inp.spyTap) rail.spy(); inp.spy = false; } const tgt = captain.showing ? null : target(); if (inp.action && tgt && !busyTravel) { use(tgt); inp.action = false; } if (captain.showing) { if ((inp.action || inp.jump) && captain.t > 3) captain.t = Math.max(captain.t, 30.9); inp.move.x = inp.move.y = inp.lookX = inp.lookY = inp.zoom = 0; inp.jump = inp.jumpHeld = inp.down = inp.downHeld = inp.spy = inp.action = false; } const gaze = temple.aiming ? temple : frozen.aiming ? frozen : null; if (gaze) { if (!ui.paused) gaze.steer(inp, dt, settings.invertY); inp.move.x = inp.move.y = inp.lookX = inp.lookY = inp.zoom = 0; inp.jump = inp.jumpHeld = inp.down = inp.downHeld = inp.spy = false; } if (talk && Math.hypot(talk.c.x - ctl.pos.x, talk.c.z - ctl.pos.z) > 5) hush();
  if (!busyTravel) { if (ctl.mode !== 'sail') boat.moor(ctl.pos); const n = Math.ceil(dt / .034); for (let i = 0; i < n; i++) { if (i) inp.jump = inp.action = inp.down = false; ctl.update(dt / n, time, inp, rail.sky ? Math.PI : gd?.sky ? gd.upYaw() : cam.yaw, cam.pitch); } if (rider || grids.find(g => g.riding)) (rider?.riding ? rider : grids.find(g => g.riding) || rider).drive(dt, ctl); else rail.drive(dt, ctl); if (ctl.mode === 'ground') folk.push(ctl.pos); if (ctl.mode !== 'sail') { boat.speed = damp(boat.speed, 0, 1, dt); boat.settle(time, dt); } }
  const p = ctl.pos, m = ctl.mode; st.pos.copy(p); st.y = p.y; U.uPlayer.value.copy(p); region(dt); camUpdate(dt, inp); if (temple.aiming) temple.view(camera); if (rail.sky) { rail.view(camera); mitey.visible = true; } if (gd?.sky) { gd.view(camera); mitey.visible = true; } if (frozen.aiming) { frozen.aim(camera); mitey.visible = false; ui.spy(true); } if (captain.showing) { captain.view(camera); mitey.visible = true; document.body.classList.add('film'); } sky.gloom = captain.gloom; if (st.aim && !gaze) { cam.snap = true; cam.yaw = ctl.yaw; } st.aim = !!gaze;
  const cwl = world.waterLevel(camera.position.x, camera.position.z), cg = world.height(camera.position.x, camera.position.z); const tun = phys.inTunnel(p), ctun = phys.inTunnel(camera.position); st.under = !ctun && camera.position.y < cwl + waveHeight(camera.position.x, camera.position.z, time, cwl - cg) * (cwl ? 0 : 1) - .02 && cg < cwl; sky.under = st.under ? 1 : 0; sky.depth = cwl - camera.position.y; st.cave = damp(st.cave, tun ? 1 : 0, 3, dt); let mouth = 1; if (tun) for (const { p: q0 } of tun.t.portals) mouth = Math.min(mouth, smooth(4, 16, Math.hypot(p.x - q0[0], p.z - q0[2]))); st.cv = damp(st.cv || 0, tun ? mouth : 0, 4, dt); st.in = damp(st.in || 0, st.room ? 1 : 0, 6, dt); st.lit = Math.max(st.cv, st.in * .75); sky.cave = st.cv; for (const mt of [mitey.userData.mat, heroMat]) mt.userData.uCave.value = Math.max(st.cv * .8, st.in * .5); water.u.uUnder.value = st.under ? 1 : 0;
  sky.update(dt, p, st.region); settings.hour = sky.hour; water.u.uFogC.value.copy(sky.u.uFogC.value); water.u.uZen.value.copy(sky.u.uZen.value); water.u.uFar.value = sky.fog.far; water.update(camera.position); fx.au.uPx.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  // pose Mitey, her glider and Biscuit the parrot
  mitey.position.copy(p); mitey.rotation.y = ctl.yaw; if (m === 'sail') { boat.helm(mitey.position); mitey.quaternion.copy(boat.root.quaternion).multiply(boat.tilt.quaternion); } else if (m === 'ride' && !grids.some(g => g.riding)) mitey.quaternion.copy(rail.q); else mitey.rotation.set(0, ctl.yaw, 0); if (m === 'glide') mitey.rotation.z = -ctl.turn * .35; mitey.scale.setScalar(ctl.size); anim.update(dt, { mode: m === 'ride' && cellar.riding ? 'ground' : m === 'ride' && quarry.riding ? 'ride' : palace.wet && m === 'ground' ? 'swim' : m, speed: grids.some(g => g.riding) ? 0 : ctl.speed / Math.sqrt(ctl.size), vy: ctl.vel.y, turn: ctl.turn, climbX: ctl.cx, climbY: ctl.cy, pitch: ctl.pitch });
  const gl = m === 'glide'; glider.userData.s = damp(glider.userData.s || 0, gl ? 1 : 0, gl ? 14 : 20, dt); glider.visible = glider.userData.s > .04 && mitey.visible; if (glider.visible) { const s = glider.userData.s; glider.scale.set(s, .4 + s * .6, s); glider.position.set(0, 1.63, .02).applyEuler(mitey.rotation).add(mitey.position); glider.rotation.set(.12 + clamp(ctl.vel.y * -.03, -.2, .25), ctl.yaw, -ctl.turn * .45, 'YXZ'); }
  mitey.updateMatrixWorld(true); parrot.visible = mitey.visible; const wet = m === 'swim' || m === 'dive'; parrot.scale.setScalar(ctl.size); v1.set(.19, 1.155, -.015); if (wet || gl || m === 'air') v1.set(.75 + Math.sin(time * 1.7) * .2, wet ? 2.5 : 2.15, -.5 + Math.cos(time * 1.3) * .2); else v1.copy(v2.set(.02, .235, -.005).applyMatrix4(mitey.userData.bones.chest.matrixWorld)).add(v3.set(.17 * ctl.size, 0, 0).applyQuaternion(mitey.quaternion)).sub(mitey.position), parrot.userData.sit = 1; if (wet || gl || m === 'air') { v1.applyEuler(v2e(ctl.yaw)); parrot.userData.sit = 0; if (m === 'dive') v1.y = Math.max(v1.y, ctl.wl + 1.2 - p.y); } v1.add(mitey.position); const pk = parrot.userData.sit ? 24 : 5; if (parrot.position.distanceTo(v1) > 12) parrot.position.copy(v1); parrot.position.lerp(v1, 1 - Math.exp(-pk * dt)); const pd = parrot.position.distanceTo(v1), fly = !parrot.userData.sit || pd > .2; parrot.rotation.set(fly ? .5 : Math.sin(time * 2.1) * .04, ctl.yaw + (fly ? 0 : Math.sin(time * .7) * .5), 0); const f = fly ? Math.sin(time * 26) * .9 : 0; parrot.userData.L.rotation.z = fly ? f : -1.35; parrot.userData.R.rotation.z = fly ? -f : 1.35;
  { const fl = phys.floor(p.x, p.y + .6, p.z), dh = p.y - fl; blob.visible = mitey.visible && m !== 'sail' && m !== 'swim' && m !== 'dive' && (q.shadow === 0 || m === 'air' || m === 'glide'); blob.position.set(p.x, fl + .05, p.z); blob.material.uniforms.a.value = .5 / (1 + Math.max(0, dh) * .12); blob.scale.setScalar(ctl.size * (1 + clamp(dh * .05, 0, 1.4))); }
  if (m === 'sail' && Math.abs(boat.speed) > 2 && (seaT -= dt) < 0) { seaT = .05; const s = Math.sin(boat.yaw), c = Math.cos(boat.yaw), k = Math.min(1, boat.speed / 14); for (const [a, b] of [[.7, 3.4], [-.7, 3.4], [.7, -4.2], [-.7, -4.2]]) fx.puff(v1.set(boat.pos.x + c * a + s * b, boat.pos.y + .1, boat.pos.z - s * a + c * b), { c: 0xffffff, n: 1, up: .5 + k * 1.1, g: 2, s: .3 + k * .28, l: 1.2, a: .55 * k, spread: 1.3, grow: 1.6 }); } if ((m === 'swim' && ctl.speed > 1 || m === 'dive') && (seaT -= dt) < 0) { seaT = m === 'dive' ? .4 : .16; fx.puff(v1.copy(p).setY(m === 'dive' ? p.y + 1.3 : ctl.wl - .02), { c: 0xffffff, n: m === 'dive' ? 3 : 2, up: m === 'dive' ? 1.6 : .5, g: m === 'dive' ? -1 : 1, s: m === 'dive' ? .08 : .3, a: .6, l: 1, spread: .4 }); }
  fx.update(dt, { ...st, cave: st.cv }, world, camera); life.update(dt, time, st); doors.update(dt, p, q.siteNear * 1.3 + 70); chests.update(dt, p, q.siteNear * .35 + 28); folk.update(dt, p, talk?.c); captain.update(dt, time, p, ctl, q.siteFar, !!world.only); temple.update(dt, time, p, state === 'play' && !ui.paused, tgt); rail.update(dt, time, p, state === 'play' && !ui.paused, tgt); for (const g of grids) g.update(dt, time, p, state === 'play' && !ui.paused, tgt, ctl); const deep = grids.find(g => g.room >= 0 && (g.room < END || g !== frozen)), down = ctun?.t.through && camera.position.y < ctun.t.grid.y - 1; world.seal(down ? 'tunnel_quarry' : deep && ctun ? 'tunnel_' + deep.G.id : ''); if (!busyTravel) world.update(p, camera);
  const nb = !tgt && ctl.nearBoat(), tap = input.touch ? 'Tap to ' : 'Press E to '; ui.prompt(state !== 'play' || ui.paused || talk ? '' : tgt ? tap + (tgt.label ? tgt.label : tgt.say ? input.touch ? 'talk' : 'talk to ' + tgt.name : tgt.open ? 'close the door' : 'open the door') : nb ? tap + 'set sail' : ''); ui.act(tgt ? tgt.chest ? 'chest' : tgt.rail === 'cart' ? 'cart' : tgt.puz || tgt.rail || tgt.grid || tgt.ring !== undefined ? 'turn' : tgt.say ? 'talk' : 'door' : 'boat'); ui.pad(!!tgt || nb || m === 'sail', m === 'swim' || m === 'dive' || m === 'climb', m === 'air' ? 'Glide' : m === 'glide' ? 'Fold' : m === 'dive' ? 'Up' : m === 'climb' ? 'Leap' : m === 'ride' ? 'Hop out' : 'Jump'); if (m === 'swim') tip('swim', TOUCH ? 'Hold the down arrow to dive under.' : 'Hold C to dive under, Space to come up.');
  const hh = world.height(p.x, p.z); const dun = tun?.t.sun ? 'temple' : tun?.t.rail || m === 'ride' ? 'mine' : tun?.t.id === 'quarry' ? 'quarry' : ''; audio.update(dt, { track: dun || (m === 'sail' ? 'reef' : st.region), inside: !!dun || !!tun?.t.grid || audio.score?.decks.some(d => !d.off && ['temple', 'mine', 'quarry'].includes(d.name)), coast: hh < 3 && p.y < 12 ? 1 : clamp(1 - (hh - 3) / 14) * .5, alt: Math.max(0, p.y - 20), under: st.under, cave: Math.max(st.cv, st.in * .45), region: st.region, night: U.uNight.value, wind: gl ? clamp(ctl.speed / 16) : m === 'sail' ? clamp(boat.speed / 22) : 0, river: st.region === 'jungle' && hh < 6 ? 1 : 0 }); if ((saveT += dt) > 15) { saveT = 0; if (state === 'play') saveNow(); } if (render && ++hudN % 6 === 1) { ui.place({ x: p.x, z: p.z, yaw: ctl.yaw }); if (ui.stack.includes('settings')) ui.hour(sky.hour); }
  if (render) { renderer.info.reset(); renderer.render(scene, camera); }
}
const ev = new THREE.Euler(), v2e = y => ev.set(0, y, 0);
function loop(t) {
  requestAnimationFrame(loop); if (state === 'load' || game.manual) return; const raw = (t - last) / 1000; last = t; if (raw <= 0) return; const dt = Math.min(raw, .1); frames++; if (ui.paused && state === 'play' && !fresh) { if (frames % 3 === 0) step(.0001); return; } if (fresh) { fresh = false; resize(); } step(ui.paused && state === 'play' ? .0001 : dt);
  if (raw < .25) { acc += raw; ms = ms * .95 + raw * 1000 * .05; } fpsT += raw; if (fpsT > .5) { fpsT = 0; ui.fps(settings.fps ? `${Math.round(1000 / ms)} fps  ${ms.toFixed(1)} ms\n${renderer.info.render.calls} draws  ${(renderer.info.render.triangles / 1000).toFixed(0)}k tris\n${settings.quality}  x${dpr.toFixed(2)}` : ''); }
  // the new size waits for the next step: changing it wipes the canvas, so it must always be followed by a drawing
  if (settings.dynRes && (dynT += raw) > 1.6 && !document.hidden) { dynT = 0; calm--; const max = Math.min(devicePixelRatio || 1, q.dpr); if (ms > 21 && dpr > q.minDpr) { dpr = Math.max(q.minDpr, dpr * .88); fresh = true; calm = Math.min(120, 12 * ++drops); } else if (ms < 17.6 && dpr < max && calm <= 0) { dpr = Math.min(max, dpr * 1.1); fresh = true; } } // after slowing down it waits longer and longer before trying to go sharper
}
boot().catch(e => { console.error(e); ui.fail('The island could not load. Check your connection and try again.'); });

if (import.meta.env.PROD && 'serviceWorker' in navigator && window.top === window) navigator.serviceWorker.register('./sw.js').catch(() => { /* offline play is optional */ });
