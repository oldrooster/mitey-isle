// The Drowned Palace: the rules, with no graphics. A room is a grid seen from above, west to east.
//   # wall   0 1 2 dry land that high   A B C a pool, dug right down to the floor   a b c the same pool where it is one step shallower
//   1st..6th shell tap: T U V W X Y   on top of that: o barrel   s stone   p plate   g gate, up while every plate has something on it
// The water in a pool stands 0, 1 or 2 high, and Mitey swims on top of it. She can go wherever it is level: from land to land,
// from water to a ledge that is just as high, or along the bottom of a pool that is dry. A tap moves one measure of water from
// one pool into another. Barrels float up and down with the water, stones sink to the bottom and make a step one high.
// Both can be pushed along, or down off an edge, never up.
import { DX, DZ } from './gridsolve.js';
const TAPS = 'TUVWXY', POOLS = 'ABC', P3 = [1, 3, 9];
export const WALL = 1, SEA = 3; // SEA: a tap that lets water in from the sea, or out into it
export function room(name, hint, rows, top, taps, start, enter, exit) {
  const w = rows[0].length, d = rows.length, g = rows.join(''), on = top.join(''), R = { name, hint, w, d, g, on, enter, exit, inn: enter * w, out: exit * w + w - 1, start };
  R.bed = [...g].map(q => q === '#' || TAPS.includes(q) ? 9 : '012'.includes(q) ? +q : 'ABC'.includes(q) ? 0 : 1); R.pool = [...g].map(q => POOLS.indexOf(q.toUpperCase())); R.tap = [...g].map(q => TAPS.indexOf(q));
  R.taps = taps.map(t => [...t].map(q => q === '*' ? SEA : POOLS.indexOf(q))); R.plates = [...on].flatMap((q, i) => q === 'p' ? [i] : []); R.gates = [...on].flatMap((q, i) => q === 'g' ? [i] : []); return R;
}
export const level = (x, p) => (x / P3[p] | 0) % 3;
// o = things as cell * 4 + kind (0 barrel, 1 stone), x = the three water levels, p = where Mitey is. f is only there because the solver looks at it
export const init = R => ({ o: [...R.on].flatMap((q, i) => q === 'o' ? [i * 4] : q === 's' ? [i * 4 + 1] : []), f: [], x: R.start.reduce((a, l, i) => a + l * P3[i], 0), p: R.inn });
export const key = s => s.o.join() + '/' + s.x;
export const look = (R, s) => s.o.join() + '/' + s.x;
// for each square: 1 if nobody can stand there, else 0, 2 or 3 for how high she would be. top = the same without barrels and gates
export function view(R, s) {
  const n = R.w * R.d, m = new Uint8Array(n), top = m.top = new Uint8Array(n), bed = m.bed = new Uint8Array(n); m.at = new Int8Array(n).fill(-1); for (const o of s.o) m.at[o >> 2] = o & 3; m.up = R.plates.every(c => m.at[c] >= 0);
  for (let i = 0; i < n; i++) { const q = R.bed[i], b = bed[i] = q === 9 ? 9 : q + (m.at[i] === 1 ? 1 : 0), l = R.pool[i] < 0 ? 0 : level(s.x, R.pool[i]); top[i] = q === 9 ? 9 : Math.max(b, l); m[i] = q === 9 || m.at[i] === 0 || top[i] > 2 ? 1 : top[i] ? top[i] + 1 : 0; } for (const c of R.gates) if (!m.up) m[c] = 1; return m;
}
export const high = v => v ? v - 1 : 0;
export const walk = (R, s, c, V, from = s.p) => V[c] !== 1 && V[c] === V[from];
export const won = (R, s, F) => F.includes(R.out);
export function act(R, s, c, d, V) {
  const w = R.w, x = c % w + DX[d], z = (c / w | 0) + DZ[d], q = z * w + x; if (x < 0 || z < 0 || x >= w || z >= R.d) return null; const t = R.tap[q];
  if (t >= 0) { const [a, b] = R.taps[t]; if (a !== SEA && !level(s.x, a)) return { a: 'pour', no: 1, at: q, why: 'dry' }; if (b !== SEA && level(s.x, b) > 1) return { a: 'pour', no: 1, at: q, why: 'full' }; return { a: 'pour', to: q, at: q, tap: t, s: { ...s, x: s.x - (a === SEA ? 0 : P3[a]) + (b === SEA ? 0 : P3[b]), p: c } }; }
  const k = V.at[q], h = high(V[c]); if (k < 0) return null; const l = R.pool[q] < 0 ? 0 : level(s.x, R.pool[q]); if ((k ? R.bed[q] : V.top[q]) !== h || k && l > h) return null; // out of reach, up on a ledge or down under the water
  const i = x + DX[d], j = z + DZ[d], e = j * w + i; if (i < 0 || j < 0 || i >= w || j >= R.d || V.at[e] >= 0 || V.top[e] > h || R.gates.includes(e)) return { a: 'push', no: 1, at: q, why: 'stuck', kind: k };
  return { a: 'push', to: q + '>' + e, at: q, end: e, kind: k, n: 1, drop: h - (k ? R.bed[e] : V.top[e]), s: { ...s, o: [...s.o.filter(o => o >> 2 !== q), e * 4 + k].sort((a, b) => a - b), p: c } };
}
export const ROOMS = [
  room("The Sea Taps", ["There are two pools, and each tap belongs to one of them. The wave on a sign means the sea.", "You need one pool full and the other one empty. Start with the blue star pool, and fill it right to the top."], ["00##22222", "00#22222#", "ATAB2222#", "00A2222##", "A22222000", "AA2202000", "AAUB00000", "AAB200000"], [".........", ".........", ".........", ".........", ".........", ".........", ".........", "........."], ["*A", "B*"], [0, 2, 0], 3, 4),
  room("Two Basins", ["What leaves one pool goes into the other. You can climb out of the water wherever the stone is just as high.", "Fill the blue star pool, then let just one measure back out. Now swim about at that height and see what you can reach."], ["AAAABBBB0", "AAAABBBB2", "AAAABBAUA", "AAAABB#0A", "0TAAAAAA2", "B0###AAA2", "BBBBBBBBB", "B00A##BB#"], [".........", ".........", ".........", ".........", ".........", ".........", ".........", "........."], ["AB", "BA"], [2, 0, 0], 4, 0),
  room("Round the Ring", ["The water goes round and round: from the star to the triangle, from the triangle to the ring, and from the ring back to the star.", "Send all the water the whole way round once, and then start it off a second time."], ["02AAAA000", "02AAAA000", "BTAAV0000", "CCCCC#000", "C##CU##CC", "###C11CCC", "AAAA11CC0", "A2AA0ACCC"], [".........", ".........", ".........", ".........", ".........", ".........", ".........", "........."], ["AB", "BC", "CA"], [2, 0, 2], 0, 6),
  room("Float Me a Barrel", ["The gates open when a barrel stands on the plate. Barrels float up and down with the water, just like you do.", "The plate is two steps up. Float the barrel across the ledge that is one step high, and then fill the yellow triangle pool to the top."], ["##0BBB100", "22BBBBB20", "22BB1BB20", "#BBBBBBU0", "#BB0B##AA", "#B00BBBB0", "0AAVBBBB0", "AA1A2BT00"], [".........", "........g", ".......p.", ".....o...", ".........", ".........", ".........", "........g"], ["AB", "BA", "*A"], [0, 1, 0], 6, 0),
  room("Stepping Stones", ["A stone will not float. It sinks to the bottom, and there it makes a step, just one high.", "One stone belongs at the far end of the blue star pool, right by the ledge. The other makes a step down on the dry floor, near a tap."], ["00AAAAA11", "##AA1AAU#", "0221#11B#", "2221#1100", "2211#1100", "221111100", "222##1TAA", "2222#0000"], [".s.......", ".........", "...s.....", ".........", ".........", ".........", ".........", "........."], ["AB", "BA"], [0, 2, 0], 0, 7),
  room("Deep and Shallow", ["Send the stone on its way first, while there is no water over it. A stone under water is hard to reach.", "The stone goes to the very end of its channel. The barrel floats out of the purple ring pool, through the blue star pool, and on to the ledge one step up."], ["1BB2ACB00", "CCC2CCAUa", "ACCCA211a", "AVCC11111", "ABCCT1111", "0CCCC1111", "0CCCC1111", "0CCCC1111"], [".......g.", ".....o...", ".........", "........g", "......p..", ".........", "s........", "........."], ["AB", "BC", "CA"], [0, 0, 2], 7, 0),
  room("After You", ["The barrel opens the gates and the stone makes a step. You need both of them, and they get in each other's way.", "The barrel goes first, right down on the dry floor to its plate. The stone follows it, and stops just behind."], ["0CCC000##", "CCCAA00##", "CCTWA000#", "CCAAV00B0", "22AACCB##", "AAAA01BAA", "AAACB00AA", "2UAAAAAAA"], [".........", ".........", ".......p.", ".........", "..o......", ".......s.", "......g..", "........."], ["AB", "BC", "CB", "BA"], [0, 2, 0], 0, 3),
  room("The Captain's Bath", ["Two barrels and one stone! Only one barrel belongs on the plate. The other one is just in your way.", "Roll the stone down beside the plate first. Then push the nearest barrel off to the far wall, and bring the other one round the long way, through the yellow triangle pool."], ["00000#000", "00000U000", "0000Aa000", "00BBBa200", "0000#a200", "00AAAA000", "200TAA#00", "200#AVA00"], [".........", "...g.....", ".........", ".........", ".....o...", ".s.o.....", ".......g.", "..p......"], ["AB", "BC", "CA"], [2, 2, 0], 3, 7)
];
