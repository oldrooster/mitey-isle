// The Frozen Observatory: the rules, with no graphics. A room is a grid seen from above, west to east.
//   # rock   . floor   ~ water   o ice block   s statue frozen in ice   S bare statue   F fire   < > ^ v wind blowing that way
// Ice slides until something stops it. A bare statue only moves one step. Either one fills a square of water, and that can be walked on.
// A flame melts one thing, then it is spent: an ice block, the ice around a statue, or the frozen door. Wind blows it out, unless something stands in the way.
import { DX, DZ } from './gridsolve.js';
const BLOW = { '^': 0, '>': 1, v: 2, '<': 3 };
// a state: o = things as cell * 4 + kind (0 ice, 1 frozen statue, 2 statue), f = filled water, x = 1 with a flame in hand, p = where Mitey is
export function room(name, hint, rows, enter, exit) { const w = rows[0].length, d = rows.length, g = rows.join(''), R = { name, hint, w, d, g, enter, exit, inn: enter * w, out: exit * w + w - 1, vents: [] }; [...g].forEach((q, i) => { if (BLOW[q] !== undefined) R.vents.push([i, BLOW[q]]); }); return R; }
export const init = R => ({ o: [...R.g].flatMap((q, i) => 'osS'.includes(q) ? [i * 4 + 'osS'.indexOf(q)] : []), f: [], x: 0, p: R.inn });
export const key = s => s.o.join() + '/' + s.f.join() + '/' + s.x;
export const look = (R, s) => s.o.join() + '/' + s.f.join();
const HARD = '#F<>^v';
export function view(R, s) { // what is where: 0 free, 1 solid, 2 open water, 4 + kind for a thing; and where the wind blows
  const m = new Uint8Array(R.w * R.d), wind = new Uint8Array(R.w * R.d); for (let i = 0; i < m.length; i++) { const q = R.g[i]; m[i] = HARD.includes(q) ? 1 : q === '~' ? 2 : 0; } for (const c of s.f) m[c] = 0; for (const o of s.o) m[o >> 2] = 4 + (o & 3);
  for (const [c, d] of R.vents) { let x = c % R.w + DX[d], z = (c / R.w | 0) + DZ[d]; while (x >= 0 && z >= 0 && x < R.w && z < R.d) { const q = z * R.w + x; if (m[q] && m[q] !== 2) break; wind[q] = 1; x += DX[d]; z += DZ[d]; } }
  m.wind = wind; return m;
}
export const walk = (R, s, c, V) => V[c] === 0 && !(s.x && V.wind[c]);
export const won = (R, s, F) => !!s.x && F.includes(R.out);
export function act(R, s, c, d, V) {
  const w = R.w, x = c % w + DX[d], z = (c / w | 0) + DZ[d], q = z * w + x, h = V[q]; if (x < 0 || z < 0 || x >= w || z >= R.d) return null;
  if (R.g[q] === 'F') return { a: s.x ? 'back' : 'take', to: q, at: q, s: { ...s, x: s.x ? 0 : 1, p: c } };
  if (s.x && h === 0 && V.wind[q]) return { a: 'out', to: q, at: q, s: { ...s, x: 0, p: q } };
  if (h < 4) return null; const kind = h - 4, rest = s.o.filter(o => o >> 2 !== q);
  if (s.x) return kind === 2 ? { a: 'melt', no: 1, at: q } : { a: 'melt', to: q, at: q, kind, s: { o: kind ? [...rest, q * 4 + 2].sort((a, b) => a - b) : rest, f: s.f, x: 0, p: c } };
  let a = x, b = z, n = 0, sunk = false; for (;;) { const i = a + DX[d], j = b + DZ[d]; if (i < 0 || j < 0 || i >= w || j >= R.d) break; const v = V[j * w + i]; if (v !== 0 && v !== 2) break; a = i; b = j; n++; if (v === 2) { sunk = true; break; } if (kind === 2) break; }
  if (!n) return { a: 'push', no: 1, at: q }; const e = b * w + a; return { a: 'push', to: q + '>' + e, at: q, end: e, kind, n, sunk, s: { o: sunk ? rest : [...rest, e * 4 + kind].sort((a, b) => a - b), f: sunk ? [...s.f, e].sort((a, b) => a - b) : s.f, x: 0, p: c } };
}
export const ROOMS = [
  room("The First Push", ["Push the ice and see where it stops. It only stops when something is in the way.", "You need a bridge beside the fire. Let the first block be a wall for the second one."], ["#......~#", "........#", ".##.o..#.", ".......~.", "#..o.####", "..#...~..", ".....F..#", "..##.#..#"], 3, 5),
  room("Two Small Bridges", ["The ice that falls in the water makes a bridge. You need two of them, side by side.", "The block near the top cannot go straight there. Send it west, then south, then east."], ["#.....~#.", "#.o...#..", "#..#.#.~.", "......~~.", ".o.....##", "..o..F#..", ".#...~~..", ".#..#...~"], 5, 2),
  room("A Road to Melt", ["A flame melts one thing, and then it is gone. The fire never runs out, so you can always fetch another.", "To push a block south you must stand behind it. Slide three blocks up into the top left corner, then melt the one in the very corner."], [".o....##.", "..o..F##.", "..o..~###", ".o....#..", "..~~##...", "~...#....", ".....~...", "..##.~..#"], 2, 4),
  room("The Draughty Hall", ["The stone faces blow flames out. A big block of ice makes a fine windbreak.", "One face blows down the east wall, right past the door. Park a block just under its chin."], [".#~...>.<", "....oo...", "..~....o.", "..~##..o.", ".#......v", "#.#...~..", "#..~#~...", "...F....."], 4, 6),
  room("The Frozen Statue", ["That statue is only frozen in. Free it with a flame, and it moves one step at a time without sliding.", "Put the statue in the southern square of water. Then you can stand on it and push a block north."], [".......##", "#.o...#..", "....~s~~#", "....#.~o.", "F.#o...#.", "~~....~.#", "........#", "...#.#~#."], 6, 3),
  room("A Friend of Stone", ["The statue stays exactly where you leave it, so it is very good at stopping blocks.", "Leave the statue in the very middle of the room, one step below the row with the water. Blocks that come down against it can slide east."], [".#.#....#", ".o...v.F.", ".....<.>.", ".o#...~.~", ".........", "s.so.#~.~", "#~.^~..~.", "....~...."], 3, 1),
  room("The Long Way Round", ["A statue in ice slides like ice. A bare one only takes one step at a time. Think about which you need before you fetch a flame.", "Slide the statue all the way round to the fire while it is still frozen. Once it is free, walk it down to the stone face in the south and leave it right in front."], [".oo..v.o.", "..o~.....", "<.F..>.~.", "....#.#..", "#.......~", "#..~~....", "~.#..^.s.", "~~#..#..."], 1, 5),
  room("Quandary's Frozen Riddle", ["Look at the two squares of water in the south east first. What could you put in them, and how would it get there?", "Free the statue first and walk it three steps east along the top. Then push the northern block west into the water, and you can get behind the statue to walk it all the way down."], [".~.~~~o..", "..s.....>", "...#...~#", ".#...o^..", ".....#.<.", "....#.#oo", "...o..~~s", "F.....v.."], 5, 3)
];
