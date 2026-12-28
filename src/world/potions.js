// Griselda's Potion Cellar: the rules, with no graphics. A room is a grid seen from above, west to east.
//   # wall   . floor   n low arch   m mouse hole   ~ brook   P lily pad (on the brook)   - a sip that shrinks   + a sip that grows
//   B boulder   c crate   p heavy plate   g gate, up while every plate has something on it
// Sizes: 0 tiny, 1 just right, 2 giant. Mouse holes are for tiny, arches for anyone but a giant, and only a giant can wade.
// Giants push boulders and crates, just-right Mitey pushes crates, one step at a time. In the brook they make a stepping stone.
// Tiny Mitey can ride a lily pad: it glides straight on until something stops it. Every bottle holds one sip. The way out only opens for someone just right.
import { DX, DZ } from './gridsolve.js';
export function room(name, hint, rows, enter, exit) { const w = rows[0].length, d = rows.length, g = rows.join(''); return { name, hint, w, d, g, enter, exit, inn: enter * w, out: exit * w + w - 1, plates: [...g].flatMap((q, i) => q === 'p' ? [i] : []) }; }
// o = things as cell * 4 + kind (0 crate, 1 boulder, 3 lily pad), f = filled brook, u = bottles drunk, x = size, p = where Mitey is
export const init = R => ({ o: [...R.g].flatMap((q, i) => q === 'c' ? [i * 4] : q === 'B' ? [i * 4 + 1] : q === 'P' ? [i * 4 + 3] : []), f: [], u: [], x: 1, p: R.inn });
export const key = s => s.o.join() + '/' + s.f.join() + '/' + s.u.join() + '/' + s.x;
export const look = (R, s) => s.o.join() + '/' + s.f.join() + '/' + s.u.join();
export function view(R, s) { // 0 free, 1 solid, 2 brook, 3 brook with a pad, 4 crate, 5 boulder, 6 arch, 7 mouse hole
  const m = new Uint8Array(R.w * R.d), up = R.plates.every(c => s.o.some(o => o >> 2 === c && (o & 3) < 2)); for (let i = 0; i < m.length; i++) { const q = R.g[i]; m[i] = '#-+'.includes(q) ? 1 : q === '~' || q === 'P' ? 2 : q === 'n' ? 6 : q === 'm' ? 7 : q === 'g' ? up ? 0 : 1 : 0; } for (const c of s.f) m[c] = 0; for (const o of s.o) m[o >> 2] = (o & 3) === 3 ? 3 : 4 + (o & 3); m.up = up; return m;
}
const fits = (x, v) => v === 0 || v === 6 && x < 2 || v === 7 && x === 0 || (v === 2 || v === 3) && x === 2;
export const walk = (R, s, c, V) => fits(s.x, V[c]);
export const won = (R, s, F) => s.x === 1 && F.includes(R.out);
export function act(R, s, c, d, V) {
  const w = R.w, x = c % w + DX[d], z = (c / w | 0) + DZ[d], q = z * w + x, h = V[q]; if (x < 0 || z < 0 || x >= w || z >= R.d) return null; const g = R.g[q];
  if (g === '-' || g === '+') { if (s.u.includes(q)) return null; const y = s.x + (g === '+' ? 1 : -1), a = g === '+' ? 'grow' : 'shrink'; if (y < 0 || y > 2 || !fits(y, V[c])) return { a, no: 1, at: q, why: y < 0 || y > 2 ? 'size' : 'tight' }; return { a, to: q, at: q, s: { ...s, u: [...s.u, q].sort((a, b) => a - b), x: y, p: c } }; }
  if (h === 3 && s.x === 0) { let a = x, b = z, n = 0; for (;;) { const i = a + DX[d], j = b + DZ[d]; if (i < 0 || j < 0 || i >= w || j >= R.d || V[j * w + i] !== 2) break; a = i; b = j; n++; } const i = a + DX[d], j = b + DZ[d], t = j * w + i, e = b * w + a; if (i < 0 || j < 0 || i >= w || j >= R.d || !fits(0, V[t])) return { a: 'ride', no: 1, at: q }; return { a: 'ride', to: q + '>' + t, at: q, end: e, land: t, n, s: { ...s, o: s.o.map(o => o >> 2 === q ? e * 4 + 3 : o).sort((a, b) => a - b), p: t } }; }
  if (h !== 4 && h !== 5) return null; const kind = h - 4; if (s.x < 1 + kind) return { a: 'push', no: 1, at: q, why: 'weak', kind }; const i = x + DX[d], j = z + DZ[d], e = j * w + i; if (i < 0 || j < 0 || i >= w || j >= R.d) return { a: 'push', no: 1, at: q, why: 'stuck', kind }; const v = V[e]; if (v !== 0 && v !== 2 || R.g[e] === 'g') return { a: 'push', no: 1, at: q, why: 'stuck', kind };
  const rest = s.o.filter(o => o >> 2 !== q), sunk = v === 2; return { a: 'push', to: q + '>' + e, at: q, end: e, kind, n: 1, sunk, s: { ...s, o: sunk ? rest : [...rest, e * 4 + kind].sort((a, b) => a - b), f: sunk ? [...s.f, e].sort((a, b) => a - b) : s.f, p: c } };
}
export const ROOMS = [
  room("A Small Door", ["Blue bottles make you tiny. Red bottles make you bigger. There is one sip in each.", "Go through the mouse hole while you are tiny. The big door only opens for someone the right size, so you need a red bottle too."], ["#....##..", ".#.###..#", "...-...#.", "....m.#..", ".#...+...", ".####.#..", ".....m...", "#..##...."], 3, 5),
  room("A Giant's Job", ["Only a giant can push a boulder. Do all the heavy work before you shrink.", "Roll the southern boulder east along the wall until you can get round behind it. The other one only needs a single shove."], ["####...-#", "....#...+", "...-...#.", "...B...#.", "..#...#..", ".+#..#.m.", "..###...#", ".B......."], 5, 2),
  room("Stepping Stones", ["A crate or a boulder in the brook makes a stepping stone, and it stays there.", "The crate goes into the brook first. Then a boulder can roll right over it, all the way to the south east."], ["..#..#+..", "..+...#.m", ".~.B.....", "#.~.##..~", "#.m..~...", "..~.c.#.#", "...~.#.~.", ".B.#..#.-"], 2, 4),
  room("All Aboard", ["Someone tiny can ride a lily pad. It glides straight on until something stops it.", "Nudge the west crate one step north before you drink anything. The other crate is for the brook by the east wall."], ["..m.#..~.", "...-..~.#", "..P.~..#m", "c.#.+...#", ".-.P...~.", "#.#..~#..", "..c...+..", "#.....~#~"], 4, 6),
  room("Heavy Plates", ["The gates are up while every plate has something standing on it.", "The crate belongs on the plate in the south west. The boulder from the top goes on the other one, the long way round."], ["..#..#...", "..B.#g...", "....m.#..", "B+c#.#...", "....-....", "....pg#..", ".p#...#..", "..##..#.."], 6, 3),
  room("Low Arches", ["A giant will not fit under a low arch. Look which bottles are on which side before you drink one.", "Roll the boulder east, then north, then into the brook. That stone is the giant's way across, and tiny feet can use it too."], ["..#..+.#.", "..#.#.nc.", "+...~...~", ".n#..-~#.", ".cB....#.", "....#m.-.", ".##..B-..", "~~.+...#."], 3, 1),
  room("The Gate Shuffle", ["Nothing has to stay on a plate for ever. A gate only needs to be up while you are using it.", "When the gate is up you can stand right in the gateway and push the boulder west. After that the crate and the boulder are both for the brook in the south."], [".#..+#..n", "..~..-...", ".np#cB.g.", "+...B.c.m", "##..#.#-.", "##...+...", "#.~.~.-..", ".....#m.."], 1, 5),
  room("Griselda's Last Order", ["Nothing in here is just in the way. The plate, the gate and the brook along the top all belong together.", "With the gate up, someone can stand in the gateway and push the crate beside it east, into the brook. After that a boulder can roll right over it to the next square of water."], ["..gc.~~-#", "..~m~m.m.", ".....P~#.", "..+.pBc..", "-B.~c.#B.", ".P~...#..", "n.#...##.", ".##.#+n#."], 5, 3)
];
