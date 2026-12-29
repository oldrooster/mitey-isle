// The island plan. Everything is placed in pixel coordinates of the illustrated map
// (public/map.jpg, 1152x864), so the world and the in-game map always agree.
import { clamp, smooth, segDist, catmull } from '../core/noise.js';

export const SX = 2.1, SZ = 2.5, CX = 577, CY = 430;
export const W = (px, py) => [(px - CX) * SX, (py - CY) * SZ];
export const toMap = (x, z) => [x / SX + CX, z / SZ + CY];

export const STEP = 2, CHUNK = 128;
export const X0 = -1280, Z0 = -1152, NX = 1281, NZ = 1153;
export const CHUNKS_X = 20, CHUNKS_Z = 18;
export const HMIN = -40, HMAX = 300;

// ---- coastline (clockwise) -------------------------------------------------
export const COAST = [
  [168, 240], [185, 208], [215, 190], [262, 178], [325, 176], [362, 160], [400, 168], [435, 158], [470, 128], [520, 108], [575, 98], [630, 106],
  [675, 130], [715, 158], [760, 178], [805, 170], [860, 160], [920, 165], [972, 185], [1002, 218], [1010, 262], [988, 300], [978, 340], [1004, 374], [1042, 400],
  [1062, 440], [1055, 490], [1022, 532], [990, 556], [972, 582], [936, 577], [890, 570], [850, 566], [805, 578], [758, 590], [730, 606], [728, 640], [742, 678],
  [764, 700], [742, 722], [705, 745], [668, 750], [644, 742], [648, 712], [640, 676], [604, 652], [546, 644], [490, 654], [452, 680], [440, 704], [452, 730], [444, 752], [415, 756],
  [386, 750], [364, 738], [342, 746], [334, 726], [352, 706], [330, 700], [282, 710], [230, 702], [180, 672], [150, 640], [148, 600], [166, 568], [170, 540],
  [150, 512], [110, 492], [104, 460], [130, 430], [166, 406], [172, 380], [178, 352], [150, 340], [132, 310], [150, 280]
].map(p => W(p[0], p[1]));

export const ISLETS = [ // px, py, radius m, height
  [155, 160, 74, 9], [975, 140, 82, 9], [120, 213, 24, 2.2], [235, 128, 22, 2], [925, 128, 20, 2], [160, 366, 14, 5], [1045, 302, 16, 4]
].map(i => [...W(i[0], i[1]), i[2], i[3]]);
export const SEA_ROCKS = [[1040, 600, 9, 16], [1038, 640, 8, 14], [1040, 720, 7, 11], [802, 772, 8, 8], [770, 780, 6, 5], [905, 585, 5, 4], [1012, 700, 9, 13], [738, 748, 6, 4], [120, 300, 7, 7], [330, 762, 6, 6]]
  .map(i => [...W(i[0], i[1]), i[2], i[3]]);

// ---- regions ---------------------------------------------------------------
export const REGIONS = ['canyon', 'peaks', 'swamp', 'jungle', 'dunes', 'cove', 'plains', 'reef'];
export const REGION_NAMES = {
  canyon: 'Lost Canyon & Forgotten Mines', peaks: 'The Shadowed Peaks', swamp: "Whispering Swamp & Witch's Bayou", jungle: 'Forbidden Jungle & Ancient Ruins',
  dunes: "Smuggler's Dunes & Desert Oasis", cove: "Pirate's Cove & Port Smuggler", plains: 'The Great Labyrinth', reef: "Siren's Reef & Sunken Grotto", sea: 'The Open Sea'
};
const BLOBS = { // px, py, radius px
  canyon: [[225, 255, 95], [300, 280, 95], [385, 225, 85], [230, 345, 78], [330, 345, 80], [420, 315, 70], [185, 380, 32]],
  peaks: [[475, 195, 80], [570, 180, 115], [660, 190, 80], [540, 270, 65], [630, 270, 65], [500, 240, 60], [585, 310, 40]],
  swamp: [[790, 235, 90], [890, 230, 100], [955, 270, 70], [800, 310, 65], [885, 315, 65], [720, 290, 42]],
  jungle: [[780, 420, 70], [880, 420, 85], [975, 435, 85], [960, 510, 65], [860, 520, 55], [760, 500, 60], [730, 555, 40], [700, 610, 30], [745, 375, 42]],
  dunes: [[190, 465, 88], [290, 450, 80], [370, 460, 65], [250, 560, 105], [350, 535, 75], [230, 650, 80], [400, 510, 48]],
  cove: [[400, 640, 58], [380, 700, 55], [470, 610, 55], [545, 615, 48], [620, 625, 55], [685, 680, 65], [430, 575, 45], [500, 560, 42], [560, 560, 26], [650, 600, 32]],
  plains: [[577, 425, 150], [470, 470, 45], [600, 530, 48], [660, 540, 32], [577, 345, 38]],
  reef: [[840, 650, 110], [950, 660, 90], [880, 710, 80]]
};
const BW = REGIONS.map(r => BLOBS[r].map(b => [...W(b[0], b[1]), b[2] * 2.3]));
export function regionWeights(x, z, out = new Float32Array(8), sharp = 9) {
  let sum = 0;
  for (let i = 0; i < 8; i++) {
    let m = -3;
    for (const b of BW[i]) { const v = 1 - Math.hypot(x - b[0], z - b[1]) / b[2]; if (v > m) m = v; }
    sum += out[i] = Math.exp(m * sharp);
  }
  for (let i = 0; i < 8; i++) out[i] /= sum;
  return out;
}
export function coastDist(x, z) { // signed metres, + inland
  let d = 1e9, inside = false;
  for (let i = 0, j = COAST.length - 1; i < COAST.length; j = i++) {
    const a = COAST[i], b = COAST[j];
    const s = segDist(x, z, a[0], a[1], b[0], b[1])[0]; if (s < d) d = s;
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside ? d : -d;
}

// ---- heights: hand placed masses --------------------------------------------
export const MESAS = [ // px, py, radius m, top m
  [222, 238, 118, 92], [262, 214, 60, 62], [385, 212, 92, 104], [345, 208, 48, 66], [430, 240, 66, 78], [228, 345, 100, 46], [190, 300, 52, 50], [405, 330, 82, 52],
  [452, 292, 56, 58], [290, 372, 60, 38], [370, 385, 48, 34], [300, 232, 46, 60], [190, 385, 40, 30], [296, 278, 52, 58], [352, 276, 50, 60], [300, 200, 46, 48], [352, 192, 50, 72], [374, 322, 44, 44], [306, 336, 46, 42],
  [390, 270, 40, 50], [270, 318, 34, 34], [340, 370, 22, 26], [455, 345, 22, 30], [350, 240, 34, 66]
].map(m => [...W(m[0], m[1]), m[2], m[3]]);
export const CHASM = catmull([[322, 190], [318, 235], [325, 285], [340, 320], [348, 352], [330, 400]].map(p => W(p[0], p[1])), 10);
export const PEAKS = [ // px, py, radius m, top m
  [574, 178, 250, 268], [498, 190, 170, 168], [532, 160, 150, 176], [640, 172, 170, 190], [692, 205, 130, 128], [455, 212, 120, 120], [520, 232, 120, 110],
  [668, 245, 120, 100], [612, 228, 110, 140], [480, 262, 90, 78], [650, 290, 85, 62]
].map(m => [...W(m[0], m[1]), m[2], m[3]]);
export const COVE_HILLS = [
  [385, 612, 62, 44], [425, 575, 62, 56], [470, 552, 66, 64], [512, 540, 58, 62], [360, 655, 55, 36], [350, 700, 42, 26], [405, 545, 46, 38], [690, 650, 66, 36],
  [672, 600, 52, 40], [712, 712, 52, 24], [635, 578, 40, 26], [548, 560, 34, 30]
].map(m => [...W(m[0], m[1]), m[2], m[3]]);
export const RIVER = catmull([[862, 338], [845, 372], [872, 420], [884, 448], [866, 478], [836, 505], [828, 530], [842, 566], [850, 600]].map(p => W(p[0], p[1])), 10);
export const REEF = [ // polyline of raised reef rock: px, py, crest height
  [[1000, 602, 3], [1016, 640, 5], [1008, 690, 4.5], [975, 728, 4], [920, 742, 3], [860, 738, 1.5], [805, 730, .6]],
  [[985, 610, 1], [945, 600, 2.5], [915, 612, 1]], [[790, 610, -1], [810, 600, .4], [838, 612, -1]]
].map(l => l.map(p => [...W(p[0], p[1]), p[2]]));

// ---- pools of water that are not at sea level -------------------------------
export const POOLS = [
  { x: W(312, 522)[0], z: W(312, 522)[1], rx: 58, rz: 44, y: 7, depth: 4.5, name: 'oasis' },
  { x: W(550, 262)[0], z: W(550, 262)[1], rx: 26, rz: 22, y: 70, depth: 4, name: 'tarn' },
];

// ---- paths: px, py[, forced height] ------------------------------------------
const P = (w, pts, o = {}) => ({ w, pts: pts.map(p => [...W(p[0], p[1]), p[2] ?? NaN]), ...o });
export const PATHS = [
  // labyrinth <-> peaks, the long winding climb
  P(5, [[577, 335, 14], [588, 318, 20], [560, 303, 30], [548, 290, 39], [600, 284, 52], [632, 272, 64], [600, 262, 75], [572, 258, 82], [560, 244, 92], [588, 236, 104], [628, 230, 118],
    [640, 214, 132], [618, 206, 146], [580, 212, 160], [548, 206, 172], [560, 194, 184], [600, 196, 200], [622, 186, 214], [606, 172, 226]], { snow: 1 }),
  P(4, [[606, 172, 226], [592, 178, 240], [578, 180, 256]], { snow: 1 }),
  P(4, [[548, 206, 172], [530, 204, 168]], { snow: 1 }),
  // labyrinth <-> cove
  P(6, [[577, 520, 14], [578, 540, 14], [600, 552, 14], [590, 575, 12], [560, 590, 11], [545, 612, 8], [545, 632, 4]]),
  P(5, [[545, 632, 4], [500, 638, 4], [462, 655, 4], [428, 680, 4], [418, 705, 5], [428, 728, 12]]),
  P(5, [[545, 632, 4], [590, 636, 4], [630, 652, 4], [656, 678, 4.5], [658, 706, 12]]),
  // labyrinth <-> jungle, and around the ruins
  P(5, [[600, 552, 14], [640, 548, 14], [676, 540], [712, 520], [760, 512], [800, 500], [832, 498, 6.2], [866, 494, 6], [905, 498], [935, 490], [965, 478]]),
  P(5, [[676, 540], [700, 555], [735, 548], [775, 552], [820, 548, 5]]),
  P(5, [[668, 425, 14], [700, 430], [745, 440], [785, 446], [812, 462], [842, 464, 6.2], [882, 464, 6.2], [905, 452], [930, 448], [945, 446]]),
  P(5, [[905, 452], [898, 420], [890, 400]]),
  P(5, [[965, 478], [995, 462], [1003, 450]]),
  P(5, [[712, 520], [708, 560], [718, 590, 3.2], [745, 606, 1.6]]),
  // jungle <-> swamp
  P(4, [[869, 252, 1.2], [874, 252.4, 1.3], [880, 252.8, 1.5]]),
  P(5, [[745, 440], [735, 400], [728, 365], [740, 335, 1.8], [757, 325, 1.6]]),
  // labyrinth <-> dunes
  P(6, [[487, 455, 14], [460, 478, 13], [430, 484], [395, 470], [360, 482], [335, 500], [285, 495], [240, 480], [205, 478]]),
  P(5, [[335, 500], [345, 540], [385, 552], [402, 556]]),
  P(5, [[285, 495], [262, 520], [262, 560], [255, 596], [235, 610]]),
  P(5, [[285, 495], [282, 440], [300, 412, 20], [330, 405, 14], [345, 398, 10]]),
  P(4, [[430, 484], [420, 490, 12]]),
  P(4, [[640, 548, 14], [653, 555, 14]]),
  // canyon trails
  P(5, [[345, 398, 10], [340, 362, 9], [334, 325, 9], [322, 285, 8], [318, 240, 8], [320, 205, 6]]),
  P(5, [[300, 412, 20], [262, 402, 23], [248, 385, 24], [248, 364, 25]]),
  P(5, [[460, 478, 13], [440, 440, 16], [448, 410, 18], [425, 400, 20], [405, 388, 22]]),
  P(5, [[448, 410, 18], [470, 370, 24], [480, 335, 32], [468, 320, 38]]),
  P(5, [[468, 320, 38], [462, 268, 52], [440, 262, 60], [428, 272, 62]]),
  P(5, [[248, 385, 24], [205, 378, 30], [172, 352, 34], [178, 322, 44], [205, 300, 52], [232, 288, 58], [262, 282, 61], [262, 272, 63]]),
  P(4, [[262, 272, 63], [269.9, 264, 61], [265.1, 260, 56.5], [260.8, 256.4, 51.8], [260.8, 253.2, 50], [261.6, 249.2, 50], [260.4, 244, 50]]),
  P(4, [[428, 272, 62], [400, 272, 66], [372, 262, 72], [355, 245, 76], [348, 232, 78]]),
].map(p => ({ ...p, line: catmull(p.pts.map(q => q.slice()), 8) }));

// ---- tunnels you can walk through ---------------------------------------------
// ends are cut into the hillside; `out` is the direction you face when leaving
const T = (id, style, pts, r = 3.1) => ({ id, style, r, h: 5.2, pts: pts.map(p => { const w = W(p[0], p[1]); return [w[0], p[2], w[1]]; }) });
export const TUNNELS = [
  T('mineA', 'mine', [[248, 358, 25], [244, 335, 28], [226, 315, 35], [214, 290, 45], [222, 270, 55], [238, 264, 61], [249, 266, 63]]),
  T('mineB', 'mine', [[405, 380, 22], [398, 350, 28], [412, 322, 36], [430, 300, 47], [428, 282, 57], [428, 276, 62]]),
  T('smuggler', 'cave', [[424, 498, 12], [444, 520, 11], [468, 545, 9], [478, 575, 7], [476, 608, 5], [476, 622, 4.6]]),
  T('beach', 'cave', [[712, 598, 3], [694, 590, 5], [676, 588, 8], [664, 575, 12], [658, 562, 14]]),
  // hidden places: a door in a cliff, a short passage and a cavern. a = the way the door faces (16ths of a turn from south)
  ...[
    ['moonpool', 'Moonpool Grotto', 'plains', 486, 348, 3, 13.9, 11, 9.5], ['geode', 'The Glittering Geode', 'canyon', 316, 284, 4, 8, 10, 9], ['dragon', "The Dragon's Nap", 'peaks', 618, 286, 1, 30.4, 11, 9],
    ['mushroom', 'Mushroom Hollow', 'swamp', 728, 336, 6, 2.6, 9, 7.5], ['tombroom', "The Sun King's Treasury", 'dunes', 278, 414, 0, 6.6, 8.5, 6.5], ['hideout', "Smugglers' Hideout", 'cove', 530, 562, 1, 7.1, 8.5, 6]
  ].map(([id, name, region, px, py, a, y, R, H]) => {
    const an = a / 16 * Math.PI * 2, o = [Math.sin(an), Math.cos(an)], [x, z] = W(px, py), at = (d, yy) => [x - o[0] * d, yy, z - o[1] * d], y1 = Math.max(1.4, y - 1.6), c = at(12 + R * .94, y1);
    return { id, name, region, px, py, style: 'secret', r: 1.75, h: 3.3, out: o, yaw: an, pts: [at(1, y), at(4.5, y - (y - y1) * .3), at(8.5, y1), at(12, y1)], room: { x: c[0], y: y1, z: c[2], R, H } };
  })
].map(t => {
  t.line = catmull(t.pts, 4);
  const L = t.line, n = L.length, dir = (a, b) => { const l = Math.hypot(a[0] - b[0], a[2] - b[2]); return [(a[0] - b[0]) / l, (a[2] - b[2]) / l]; };
  t.portals = [{ p: L[0], out: dir(L[0], L[2]) }, { p: L[n - 1], out: dir(L[n - 1], L[n - 3]) }]; if (t.room) t.portals.length = 1;
  t.box = [Math.min(...L.map(p => p[0])) - 12, Math.min(...L.map(p => p[2])) - 12, Math.max(...L.map(p => p[0])) + 12, Math.max(...L.map(p => p[2])) + 12]; if (t.room) { const q = t.room, e = q.R + 4; t.box = [Math.min(t.box[0], q.x - e), Math.min(t.box[1], q.z - e), Math.max(t.box[2], q.x + e), Math.max(t.box[3], q.z + e)]; }
  return t;
});
// the mirror rooms under the Temple of the Sun, in the temple's own frame: x right, z towards the gate.
// Heights are relative to y. See sunmaze.js for the grid.
export const SUN = (() => { const [x, z] = W(230, 625), rot = 25 * Math.PI / 180; return { x, z, rot, y: 9, floor: -6.4, H: 5.4, HM: 7, top: 1.2, zt: -13.8, zb: -24.3, lens: [-19, 2.95, 3] }; })();
export const sunLocal = (x, z) => { const c = Math.cos(SUN.rot), n = Math.sin(SUN.rot), a = x - SUN.x, b = z - SUN.z; return [a * c - b * n, a * n + b * c]; };
{ const c = Math.cos(SUN.rot), n = Math.sin(SUN.rot), at = (x, y, z) => [SUN.x + x * c + z * n, SUN.y + y, SUN.z - x * n + z * c], P = [[-30, -79], [42, -79], [42, -12], [-30, -12]].map(p => at(p[0], 0, p[1]));
  TUNNELS.push({ id: 'suntemple', style: 'sun', sun: true, r: 1.3, h: 3, line: [at(0, SUN.top, -13.2), at(0, SUN.floor, SUN.zb), at(8, SUN.floor, -40), at(2, SUN.floor, -72)], portals: [{ p: at(0, SUN.top, -13.2), out: [n, c] }], box: [Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[2])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[2]))] }); }
function sunAt(t, x, z, pad) {
  const [lx, lz] = sunLocal(x, z); if (lz > -13.2 || lz < -78 - pad) return null; const room = { sun: 1 };
  if (lz > -24.6) return Math.abs(lx) < 1.3 + Math.min(pad, .5) ? { t, d: 0, y: SUN.y + SUN.floor + (SUN.top - SUN.floor) * Math.max(0, Math.min(1, (lz - SUN.zb) / (SUN.zt - SUN.zb))), h: 3 } : null;
  if (lz > -58.5) return lx > (lz > -41.5 ? -9 : -25) && lx < 41 ? { t, d: 0, y: SUN.y + SUN.floor, h: SUN.H, room } : null; return lx > -29 && lx < 13 ? { t, d: 0, y: SUN.y + SUN.floor, h: SUN.HM, room } : null;
}
// how high the dunes must be here so nothing under the temple shows
export function sunCover(x, z) { const [a, b] = sunLocal(x, z), f = (x0, x1, z0, z1) => Math.hypot(Math.max(x0 - a, 0, a - x1), Math.max(z0 - b, 0, b - z1)); return [[f(-9, 41, -58, -26), SUN.y + SUN.floor + SUN.H + 2.6], [f(-25, 0, -58, -41), SUN.y + SUN.floor + SUN.H + 2.6], [f(-29, 13, -78.5, -57), SUN.y + SUN.floor + SUN.HM + 2.6]]; }
// The Runaway Railway, inside the big mesa: a grid of c-metre cells, x east, z south, floor at y.
// Rooms and track are in railway.js. Three mouths open on the terrace: the way in, the way out by cart, and the way home.
export const MINE = { x: -781, z: -500, y: 50, c: 2.2, H: 6, mouth: -675, vault: [-712, -690, -457.5, -439], in: 15, out: 3, home: -447 };
export const mineX = g => MINE.x + g * MINE.c, mineZ = g => MINE.z + g * MINE.c;
TUNNELS.push({ id: 'railway', style: 'mine', rail: true, r: 2.3, h: 4, line: [[MINE.mouth, 50, mineZ(MINE.in)], [mineX(20), 50, mineZ(8)]], portals: [mineZ(MINE.in), mineZ(MINE.out), MINE.home].map(z => ({ p: [MINE.mouth, 50, z], out: [1, 0] })), box: [-786, -505, -670, -436] });
// the last ride: out over the canyon, down the chasm and home again. The rails are missing between gap[0] and gap[1] (metres along).
export const RIDE = { gap: [97, 121], line: catmull([[-664, 50.2, -493.4], [-646, 51.5, -494.5], [-626, 59, -499], [-607, 69, -507], [-590, 77, -518], [-572, 78, -528], [-554, 64, -530], [-541, 42, -521], [-537, 25, -508], [-537, 15.5, -492], [-540, 14, -475], [-544, 15, -458], [-556, 17, -444], [-575, 20, -438], [-596, 24.5, -439], [-612, 31, -441], [-625, 40, -443.5], [-637, 49.4, -446], [-648, 51, -447], [-660, 50.5, -447], [-672, 50.2, -447], [-690, 50.2, -447], [-701, 50.2, -447]], 2) };
function mineAt(t, x, z, pad) {
  const { c, y, mouth, vault: v } = MINE, X = mineX, Z = mineZ, room = { rail: 1 }, q = Math.min(pad, .5), at = h => ({ t, d: 0, y, h, room }), hall = z0 => x >= X(37) && x < mouth + 2.4 && Math.abs(z - z0) < 1.75 + q ? { t, d: 0, y, h: 3.6 } : null;
  if (x > X(-.5) - q && x < X(42.5) + q && z > Z(-.5) - q && z < Z(7.5) + q || x > X(-.5) - q && x < X(38.5) + q && z >= Z(7.5) && z < Z(16.5) + q) return at(MINE.H);
  if (x > v[0] - q && x < v[1] + q && z > v[2] - q && z < v[3] + q) return at(MINE.H + 1); void c;
  return hall(Z(MINE.in)) || (x > X(42) && hall(Z(MINE.out))) || hall(MINE.home);
}
// The Frozen Observatory, Griselda's Potion Cellar, the Singing Pyramid and the Drowned Palace: dungeons on the same plan, a grid of c-metre cells.
// In a dungeon's own frame u runs inwards from the front door and v across. Four rooms go in, a corridor turns, four come back,
// and the last one opens into a big chamber with its own way back to the front hall. The rooms are in ice.js, potions.js, songs.js and tides.js.
const grid = (id, px, pz, y, rot, o) => ({ id, x: px, z: pz, y, rot, c: 2.2, H: 5, HV: 5, hall: 24, drop: 0, run: 17.6, enter: 3, w: 9, d: 8, dolls: [], ...o });
export const GRIDS = [
  grid('frozen', 102, -502, 117.3, 120 * Math.PI / 180, { HV: 8.4 }),
  grid('cellar', 636, -448, 1.5, 0, { drop: 11, mound: 13, dolls: [[0, 19, 4, 4], [7, 19, 4, 4]] }),
  grid('choir', 745, -37.5, 15, 0, { drop: 11, HV: 8, notch: 4 }), // the way in is cut into the west face of the Great Pyramid
  grid('palace', 832, 352, 3, 0, { drop: 18, run: 27, hall: 33.4, H: 6.6, HV: 7.6, mound: 13 }), // under the sea off the beach by the grotto
  grid('quarry', W(577, 425)[0], W(577, 425)[1] + 5, 28.08, Math.PI / 2, { drop: 24, run: 36, hall: 43, HV: 8 }) // down through the citadel, under the maze. Shut until the Captain opens his mouth: see captain.js
];
export const gridLocal = (G, x, z) => { const c = Math.cos(G.rot), n = Math.sin(G.rot), a = x - G.x, b = z - G.z; return [a * c - b * n, a * n + b * c]; };
export const gridWorld = (G, u, v) => { const c = Math.cos(G.rot), n = Math.sin(G.rot); return [G.x + u * c + v * n, G.z - u * n + v * c]; };
export const gridU = (G, X) => G.hall + G.c * (X + 1), gridV = (G, Z) => G.c * (Z - G.enter); // grid column and row to metres
export const gridFloor = (G, u) => -G.drop * Math.max(0, Math.min(1, (u - 3) / G.run)); // the front hall may run downhill
const gridRects = G => { const U = X => gridU(G, X), V = Z => gridV(G, Z), y = -G.drop; return [[U(-1.5), U(41.5), V(-.5), V(16.5), y, G.H], [U(-8.5), U(-1.5), V(8.5), V(16.5), y, G.HV], [U(-2.5), U(-1.5), V(3.7), V(8.6), y, 3.4], ...G.dolls.map(q => [U(q[0] - .5), U(q[0] + q[2] - .5), V(q[1] - .5), V(q[1] + q[3] - .5), y, G.H])]; };
for (const G of GRIDS) { G.rects = gridRects(G); const at = (u, v) => { const [x, z] = gridWorld(G, u, v); return [x, G.y + gridFloor(G, u), z]; }, u1 = gridU(G, 43), v0 = gridV(G, -2), v1 = Math.max(gridV(G, 18), ...G.rects.map(r => r[3] + 3)), P = [at(-4, v0), at(u1, v0), at(u1, v1), at(-4, v1)];
  TUNNELS.push({ id: G.id, style: 'grid', grid: G, shut: G.id === 'quarry', through: G.id === 'quarry' ? 'labyrinth' : '', r: 2.3, h: 3.6, line: [at(0, 0), at(G.hall, 0), at(gridU(G, 20), gridV(G, 8))], portals: [{ p: at(0, 0), out: [-Math.cos(G.rot), Math.sin(G.rot)] }], box: [Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[2])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[2]))] }); }
function gridAt(t, x, z, pad) {
  const G = t.grid, [u, v] = gridLocal(G, x, z), q = Math.min(pad, .5); for (const [a, b, c, d, y, h] of G.rects) if (u > a - q && u < b + q && v > c - q && v < d + q) return { t, d: 0, y: G.y + y, h, room: { grid: G } };
  return u > (t.through ? -.4 : -2.4) && u < G.hall + .1 && Math.abs(v) < 1.75 + q ? { t, d: 0, y: G.y + gridFloor(G, u), h: 3.6 } : null;
}
export function tunnelAt(x, z, pad = 0) { // → {t, d, y, h} nearest tunnel floor and headroom, or null
  for (const t of TUNNELS) {
    if (t.shut) continue; const b = t.box; if (x < b[0] || z < b[1] || x > b[2] || z > b[3]) continue; if (t.sun || t.rail || t.grid) { const q = (t.sun ? sunAt : t.rail ? mineAt : gridAt)(t, x, z, pad); if (q) return q; continue; }
    if (t.room) { const q = t.room, d = Math.hypot(x - q.x, z - q.z); if (d < q.R + pad) return { t, d, y: q.y, h: q.H, room: q }; }
    let best = 1e9, y = 0;
    for (let i = 0; i < t.line.length - 1; i++) {
      const a = t.line[i], c = t.line[i + 1], [d, k] = segDist(x, z, a[0], a[2], c[0], c[2]);
      if (d < best) { best = d; y = a[1] + (c[1] - a[1]) * k; }
    }
    if (best < t.r + pad) return { t, d: best, y, h: t.h };
  }
  return null;
}
const [QX, QZ] = W(577, 425);
// true where terrain triangles must be removed so that a tunnel mouth is open
export function isHole(x, z) {
  if (Math.abs(x - SUN.x) < 40 && Math.abs(z - SUN.z) < 40) { const [a, b] = sunLocal(x, z); if (Math.abs(a) < 2.3 && b < -13 && b > -21.2) return true; }
  if (Math.abs(x - QX) < 3.4 && z < QZ - 15 && z > QZ - 32) return true; // under the citadel, where the stairs to the Quarry pass
  for (const t of TUNNELS) if (!t.sun && !t.through) for (const { p, out } of t.portals) {
    const dx = x - p[0], dz = z - p[2], a = dx * out[0] + dz * out[1], s = Math.abs(dx * out[1] - dz * out[0]);
    if (t.rail || t.grid ? a > -4 && a < 1.5 && s < t.r - .1 : t.room ? a > -4.5 && a < 1.5 && s < t.r + .9 : a > -7 && a < 1.5 && s < t.r - 0.1) return true;
  }
  return false;
}

// ---- sites: everything that is built. pad = flattened radius, h = forced height ----
const S = (type, px, py, o = {}) => ({ id: o.id || `${type}_${px}_${py}`, type, px, py, x: W(px, py)[0], z: W(px, py)[1], rot: 0, r: 20, ...o });
const deg = Math.PI / 180;
export const SITES = [
  // Great Labyrinth
  S('labyrinth', 577, 425, { r: 262, pad: 1, ellipse: [262, 226], h: 14 }),
  S('camp', 612, 541, { r: 9, pad: 10, h: 14 }),
  // Peaks
  S('observatory', 606, 166, { r: 24, pad: 22, h: 227, rot: 20 * deg }),
  S('summitFlag', 576, 180, { r: 5, pad: 5, h: 257 }),
  S('lodge', 524, 204, { r: 20, pad: 20, h: 168, rot: 90 * deg }),
  S('monolith', 645, 212, { r: 9, pad: 11, h: 133, height: 34 }),
  S('monolith', 641, 268, { r: 7, pad: 9, h: 66, height: 20 }),
  S('monolith', 572, 236, { r: 5, pad: 7, h: 99, height: 11 }),
  // Canyon
  S('mineYard', 262, 270, { r: 24, pad: 22, h: 63, rot: 10 * deg }),
  S('mineYard', 236, 374, { r: 18, pad: 17, h: 25, small: 1 }),
  S('mineYard', 418, 392, { r: 16, pad: 15, h: 21, small: 1 }),
  S('mineYard', 470, 322, { r: 14, pad: 14, h: 38, small: 1 }),
  S('ropeBridge', 322, 268, { r: 40, a: [298, 270], b: [347, 266], ha: 58, hb: 58 }),
  S('ropeBridge', 322, 226, { r: 40, a: [298, 228], b: [346, 224], ha: 62, hb: 66 }),
  S('ropeBridge', 346, 332, { r: 40, a: [312, 346], b: [382, 322], ha: 38, hb: 42 }),
  S('minePortal', 352, 214, { r: 8, pad: 8, h: 78, rot: 180 * deg }),
  // Swamp
  S('boardwalk', 800, 290, { r: 130 }),
  S('greatTree', 905, 212, { r: 26, pad: 24, h: 1.4, size: 1.75 }),
  S('greatTree', 836, 196, { r: 15, pad: 14, h: 1, size: 1.05 }),
  S('greatTree', 757, 246, { r: 15, pad: 14, h: 1.2, size: 1.0 }),
  S('greatTree', 722, 292, { r: 13, pad: 12, h: 2, size: .85 }),
  S('greatTree', 955, 282, { r: 15, pad: 14, h: 1, size: 1.05 }),
  S('witchHut', 868, 262, { r: 16, pad: 13, h: .8, rot: 200 * deg }),
  S('swampRuin', 888, 322, { r: 22, pad: 22, h: 1.5 }),
  S('swampRuin', 780, 350, { r: 14, pad: 14, h: 1.7, small: 1 }),
  // Jungle
  S('pyramid', 945, 415, { r: 48, pad: 52, h: 15 }),
  S('temple', 790, 456, { r: 17, pad: 20, h: 14, rot: 200 * deg, style: 'dome' }),
  S('temple', 882, 388, { r: 12, pad: 14, h: 13, rot: 160 * deg, style: 'shrine' }),
  S('temple', 1004, 440, { r: 12, pad: 14, h: 15, rot: 190 * deg, style: 'shrine' }),
  S('temple', 968, 494, { r: 18, pad: 20, h: 12, rot: 180 * deg, style: 'gate' }),
  S('temple', 772, 520, { r: 11, pad: 12, h: 12, rot: 10 * deg, style: 'arch' }),
  S('columns', 922, 508, { r: 16, pad: 17, h: 9 }),
  S('stoneBridge', 862, 464, { r: 26, len: 46, h: 6 }),
  S('stoneBridge', 849, 497, { r: 26, len: 44, h: 6 }),
  // Dunes
  S('desertRuin', 200, 455, { r: 34, pad: 34, h: 11 }),
  S('monolith', 255, 530, { r: 7, pad: 9, h: 10, height: 19, sand: 1 }),
  S('desertTomb', 360, 458, { r: 16, pad: 17, h: 13, rot: 160 * deg }),
  S('desertTomb', 402, 545, { r: 16, pad: 17, h: 11, rot: 200 * deg }),
  S('desertTemple', 230, 625, { r: 34, pad: 34, h: 9, rot: 25 * deg }),
  S('oasis', 312, 522, { r: 74 }),
  // Pirate's Cove
  S('village', 545, 650, { r: 290 }),
  S('lighthouse', 428, 734, { r: 11, pad: 11, h: 13 }),
  S('lighthouse', 655, 713, { r: 11, pad: 11, h: 13, small: 1 }),
  S('ship', 492, 712, { r: 26, rot: 60 * deg, sea: 1, size: 1 }),
  S('ship', 600, 722, { r: 26, rot: -50 * deg, sea: 1, size: .95 }),
  S('ship', 572, 676, { r: 22, rot: 25 * deg, sea: 1, size: .8 }),
  // offshore ships from the map
  S('ship', 405, 118, { r: 26, rot: 100 * deg, sea: 1, size: 1 }),
  S('ship', 84, 386, { r: 26, rot: 20 * deg, sea: 1, size: 1.1 }),
  S('ship', 494, 790, { r: 24, rot: 80 * deg, sea: 1, size: .9 }),
  // Reef
  S('wreck', 852, 628, { r: 26, rot: 40 * deg, size: 1, y: -2.8 }),
  S('wreck', 806, 662, { r: 24, rot: -30 * deg, size: .85, y: -4.5 }),
  S('grotto', 945, 645, { r: 58, y: 0 }),
  S('sunkenTemple', 885, 685, { r: 24, pad: 24, h: -9.5 }),
  // islets
  S('islet', 155, 160, { r: 30 }), S('islet', 975, 140, { r: 30, hut: 1 }),
];
for (const t of TUNNELS) { const m = t.line[t.line.length >> 1]; SITES.push({ id: 'tunnel_' + t.id, type: 'tunnel', way: t, x: m[0], z: m[2], rot: 0, r: Math.max(t.box[2] - t.box[0], t.box[3] - t.box[1]) / 2, tunnel: t.id }); }
SITES.push({ id: 'trestle', type: 'trestle', x: -604, z: -484, y: 0, rot: 0, r: 82 });

export const BOARDWALK = [[757, 325], [800, 312], [845, 312], [798, 287], [822, 270], [800, 246], [842, 238], [868, 252]].map(p => W(p[0], p[1]));
export const BOARDWALK2 = [[845, 312], [868, 318]].map(p => W(p[0], p[1]));

// Keep vegetation and rocks away from these
export function blocked(x, z, pad = 0) {
  for (const s of SITES) {
    if (s.type === 'village' || s.type === 'tunnel' || s.type === 'grotto' || s.type === 'oasis' || s.type === 'islet' || s.type === 'trestle' || s.sea) continue;
    if (s.type === 'boardwalk') { for (const L of [BOARDWALK, BOARDWALK2]) for (let i = 0; i < L.length - 1; i++) if (segDist(x, z, L[i][0], L[i][1], L[i + 1][0], L[i + 1][1])[0] < 4 + pad) return true; continue; }
    if (s.type === 'ropeBridge') { const a = W(...s.a), b = W(...s.b); if (segDist(x, z, a[0], a[1], b[0], b[1])[0] < 6 + pad) return true; continue; }
    const dx = x - s.x, dz = z - s.z;
    if (s.ellipse) { if (Math.hypot(dx / (s.ellipse[0] + 6), dz / (s.ellipse[1] + 6)) < 1) return true; }
    else if (dx * dx + dz * dz < (s.r + pad) ** 2) return true;
  }
  for (const h of HOUSES) if (Math.hypot(x - h.x, z - h.z) < 8 + pad) return true;
  for (const t of TUNNELS) for (const { p } of t.portals) if (Math.hypot(x - p[0], z - p[2]) < 11 + pad) return true;
  if (x > -668 && x < -528 && z > -538 && z < -430) for (const p of RIDE.line) if (Math.hypot(x - p[0], z - p[2]) < 3.4 + pad * .5) return true;
  return false;
}
// village houses: px, py, size, style
export const HOUSES = [
  [408, 660, 1, 0], [406, 688, .85, 1], [452, 632, 1.15, 2], [493, 603, 1.25, 3], [496, 630, .95, 0], [520, 620, .85, 1], [442, 660, .7, 1],
  [592, 616, .95, 0], [620, 630, 1.2, 2], [655, 640, 1, 0], [668, 668, .85, 1], [604, 594, .8, 1], [640, 612, .8, 0], [400, 712, .75, 1],
  [430, 692, 1.1, 2, -1.95], [640, 650, .94, 1, -.71], [586, 630, 1.05, 1, -.19], [656, 660, .87, 1, -.91], [664, 676, 1, 1, -1.24], [626, 643, .91, 2, -.55], [435, 686, .91, 1, -2.17], [416, 681, .9, 1, 1.04], [553, 584, 1, 1, .79],
  [428, 702, 1, 0, -1.67], [407, 707, .82, 0, 1.67], [668, 682, .89, 0, -1.38], [457, 651, 1.02, 2, .61], [582, 589, .87, 0, -2.71], [431, 665, .97, 0, .74], [601, 645, .79, 1, 2.77], [431, 715, 1.02, 1, -1.13], [600, 632, .82, 0, -.34]
].map(h => { const [x, z] = W(h[0], h[1]); const [bx, bz] = W(545, 690); return { x, z, s: Math.max(.88, h[2]), style: h[3], rot: h[4] ?? Math.atan2(bx - x, bz - z) }; });
export const DOCKS = [[500, 652, 505, 688], [546, 640, 548, 672], [590, 648, 586, 684], [458, 688, 478, 696]].map(d => [W(d[0], d[1]), W(d[2], d[3])]);
export const BOAT_MOORINGS = [[516, 680, 0], [748, 616, 2], [152, 182, 0], [968, 162, 3], [1070, 470, 1.6], [120, 520, 4.7], [900, 590, 2]].map(m => [...W(m[0], m[1]), m[2]]);

// ---- places to discover and fast travel to ---------------------------------------
const L = (id, name, region, px, py, spx = px, spy = py, r = 40, y) => ({ id, name, region, px, py, x: W(px, py)[0], z: W(px, py)[1], sx: W(spx, spy)[0], sz: W(spx, spy)[1], r, y });
export const LANDMARKS = [
  L('port', 'Port Smuggler', 'cove', 545, 640, 545, 634, 55), L('lighthouse', 'Old Lighthouse', 'cove', 428, 730, 424, 722, 30), L('light2', 'Little Lighthouse', 'cove', 655, 713, 657, 702, 28),
  L('camp', "Wanderer's Camp", 'plains', 612, 541, 606, 547, 25), L('southgate', 'Labyrinth South Gate', 'plains', 577, 516, 577, 521, 28), L('citadel', 'Heart of the Labyrinth', 'plains', 577, 425, 577, 447, 40), L('northgate', 'Labyrinth North Gate', 'plains', 577, 336, 577, 330, 28),
  L('frozen', 'The Frozen Observatory', 'peaks', ...toMap(98, -509), ...toMap(107, -493), 24), L('monument', 'The Frozen Monolith', 'peaks', 645, 212, 639, 215, 28), L('lodge', "Miners' Lodge", 'peaks', 524, 204, 534, 204, 28), L('observatory', 'Observatory Summit', 'peaks', 606, 168, 607, 173, 28), L('summit', 'Top of the World', 'peaks', 576, 180, 578, 181, 12),
  L('canyon', 'Canyon Floor', 'canyon', 334, 325, 334, 325, 30), L('mineyard', 'Forgotten Mines', 'canyon', 262, 270, 256, 276, 32), L('lowermine', 'Lower Diggings', 'canyon', 238, 374, 250, 380, 26), L('eastmine', 'East Shaft', 'canyon', 418, 392, 424, 399, 26), L('railway', 'The Runaway Railway', 'canyon', 257, 242.6, 262.3, 243.2, 24), L('bridge', 'Rickety Bridge', 'canyon', 304, 269.7, 297.6, 270.1, 20),
  L('oasis', 'Desert Oasis', 'dunes', 312, 522, 335, 503, 60), L('desertruin', 'Sunken Colonnade', 'dunes', 200, 455, 206, 469, 40), L('deserttemple', 'Temple of the Sun', 'dunes', 230, 625, 240, 642, 42), L('tomb', "Smuggler's Tomb", 'dunes', 360, 458, 360, 474, 24), L('smugglercave', "Smuggler's Tunnel", 'dunes', 424, 498, 424, 490, 20),
  L('swampgate', 'Lantern Boardwalk', 'swamp', 757, 325, 750, 329, 25), L('witch', "The Witch's Hut", 'swamp', 868, 262, 862, 256, 24), L('cellar', "Griselda's Cellar", 'swamp', ...toMap(645, -448), ...toMap(627, -447), 22), L('greattree', 'The Whispering Tree', 'swamp', 905, 212, 893, 219, 42), L('drowned', 'Drowned Ruins', 'swamp', 888, 322, 880, 327, 28),
  L('pyramid', 'The Great Pyramid', 'jungle', 945, 415, 945, 441, 60), L('choir', 'The Singing Pyramid', 'jungle', ...toMap(735, -37.5), ...toMap(727, -37.5), 14), L('junglegate', 'Jungle Gate', 'jungle', 772, 520, 776, 510, 22), L('dome', 'Temple of Leaves', 'jungle', 790, 456, 790, 446, 24), L('columns', 'Whispering Columns', 'jungle', 922, 508, 915, 500, 24), L('gatetemple', 'Serpent Temple', 'jungle', 968, 494, 966, 482, 24),
  L('beach', 'Castaway Beach', 'reef', 742, 612, 742, 607, 26), L('wreck', 'Wreck of the Salty Mite', 'reef', 852, 628, 842, 574, 38), L('palace', 'The Drowned Palace', 'reef', ...toMap(840, 352), ...toMap(820, 352), 18), L('grotto', 'Sunken Grotto', 'reef', 945, 645, 972, 578, 46),
  L('islew', 'Westwind Islet', 'sea', 155, 160, 155, 168, 60), L('islee', 'Eastwind Islet', 'sea', 975, 140, 975, 148, 60),
];
for (const t of TUNNELS) if (t.room) { const [x, , z] = t.line[0], q = t.room; LANDMARKS.push({ id: t.id, name: t.name, region: t.region, px: t.px, py: t.py, x: q.x, z: q.z, sx: x + t.out[0] * 5, sz: z + t.out[1] * 5, r: q.R, secret: 1 }); }
export const SERPENT = W(1040, 795);
export const START = { x: W(545, 634)[0], z: W(545, 634)[1], yaw: 0 };
// rising warm air for the glider: px, py, radius m, ceiling m
export const UPDRAFTS = [[334, 268, 16, 135], [262, 420, 14, 80], [470, 300, 13, 150], [577, 478, 13, 95], [690, 470, 13, 85], [905, 470, 14, 95], [345, 575, 13, 85], [565, 578, 13, 95], [600, 318, 14, 165], [560, 215, 13, 250], [770, 610, 13, 70]].map(u => { const p = W(u[0], u[1]); return { x: p[0], z: p[1], r: u[2], top: u[3] }; });
