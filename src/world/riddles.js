// Quandary's Quarry: the rules, with no graphics. All six kinds of puzzle in the same rooms. A room is a grid seen from above, west to east.
//   # wall   . floor   ~ deep water   a b linked pools: one is full while the other is empty, and T is a tap that swaps them
//   o ice block   c crate   B boulder   - a sip that shrinks   + a sip that grows   m mouse hole
//   < > ^ v a hole in the wall that lets the sun in, shining that way   / \ a mirror that can be turned   S a sun stone   s a sun gate, up while every sun stone is lit
//   K where the cart waits   k j the ends of the line   r rails on the floor   R rails over deep water   L a lever for the points
//   O a bell with a tune in it   0 to 4 a stone animal that changes the tune   e a singing gate, open to anyone who hums its own tune
// Sun melts ice. Ice slides until something stops it. Whatever is in the water makes a stepping stone, for good.
import { DX, DZ } from './gridsolve.js';
import { ANIMALS, MOST } from './songs.js';
const SUN = { '^': 0, '>': 1, v: 2, '<': 3 }, HARD = '#-+<>^v/\\STsKkjLO01234e';
export function room(name, hint, rows, enter, exit, tune = '', want = '') {
  const w = rows[0].length, d = rows.length, g = rows.join(''), find = q => [...g].flatMap((c, i) => q.includes(c) ? [i] : []), R = { name, hint, w, d, g, enter, exit, tune, want, inn: enter * w, out: exit * w + w - 1, suns: find('<>^v'), glass: find('/\\'), stones: find('S'), stops: [g.indexOf('K'), g.indexOf('k'), g.indexOf('j')], lines: [null, null, null] };
  // the rails from the cart's own stop to each end of the line
  for (const e of [1, 2]) { if (R.stops[0] < 0 || R.stops[e] < 0) continue; const from = new Map([[R.stops[0], -1]]), q = [R.stops[0]]; for (const c of q) for (let i = 0; i < 4; i++) { const x = c % w + DX[i], z = (c / w | 0) + DZ[i], n = z * w + x; if (x < 0 || z < 0 || x >= w || z >= d || from.has(n) || !(n === R.stops[e] || 'rR'.includes(g[n]))) continue; from.set(n, c); if (n !== R.stops[e]) q.push(n); } if (!from.has(R.stops[e])) continue; const l = []; for (let c = R.stops[e]; c >= 0; c = from.get(c)) l.unshift(c); R.lines[e] = l; }
  return R;
}
// a state: o = things as cell * 4 + kind (0 crate, 1 boulder, 2 ice), f = filled water, u = bottles drunk, x = size, w = which pool is full, m = mirrors turned, k = where the cart is, y = points, t = the tune she is humming, p = where Mitey is
export const init = R => settle(R, { o: [...R.g].flatMap((q, i) => q === 'c' ? [i * 4] : q === 'B' ? [i * 4 + 1] : q === 'o' ? [i * 4 + 2] : []), f: [], u: [], x: 1, w: 0, m: 0, k: 0, y: 0, t: '', p: R.inn }).s;
export const key = s => s.o.join() + '/' + s.f.join() + '/' + s.u.join() + '/' + [s.x, s.w, s.m, s.k, s.y, s.t].join();
export const look = (R, s) => s.o.join() + '/' + s.f.join() + '/' + s.u.join();
const wetAt = (q, w) => q === '~' || q === 'R' || q === (w ? 'b' : 'a');
// 0 free, 1 solid, 2 water, 4 crate, 5 boulder, 6 ice, 7 mouse hole. beams = every stretch of sunlight, lit = how many sun stones it reaches
const seen = new WeakMap(); // the same position is looked at many times over
export function view(R, s) { let v = seen.get(s); if (!v) seen.set(s, v = see(R, s)); return v; }
function see(R, s) {
  const n = R.w * R.d, m = new Uint8Array(n); for (let i = 0; i < n; i++) { const q = R.g[i]; m[i] = HARD.includes(q) ? 1 : wetAt(q, s.w) ? 2 : q === 'm' ? 7 : 0; } for (const c of s.f) m[c] = 0; for (const o of s.o) m[o >> 2] = 4 + (o & 3);
  const lit = new Set(); m.beams = []; m.hot = -1; for (const c0 of R.suns) { let d = SUN[R.g[c0]], c = c0, n = 0, from = c0; for (;;) { const x = c % R.w + DX[d], z = (c / R.w | 0) + DZ[d]; if (x < 0 || z < 0 || x >= R.w || z >= R.d) { m.beams.push([from, c, d, 1]); break; } c = z * R.w + x; const q = R.g[c], i = R.glass.indexOf(c); if (i >= 0) { m.beams.push([from, c, d, 0]); if (++n > 24) break; const up = (q === '/') !== !!(s.m >> i & 1); d = up ? [1, 0, 3, 2][d] : [3, 2, 1, 0][d]; from = c; continue; } if (m[c] === 0 || m[c] === 2 || 'Kkj'.includes(q)) continue; if (q === 'S') lit.add(c); if (m[c] === 6 && m.hot < 0) m.hot = c; m.beams.push([from, c, d, 0]); break; } }
  m.lit = lit; m.up = R.stones.length > 0 && lit.size === R.stones.length; m.song = !!R.want && s.t === R.want; if (m.up || m.song) for (let i = 0; i < n; i++) if (m.up && R.g[i] === 's' || m.song && R.g[i] === 'e') m[i] = 0; return m;
}
// the sun melts whatever ice it falls on, one block after another
export function settle(R, s) { const gone = []; if (R.suns.length) for (;;) { const V = view(R, s); if (V.hot < 0) break; const h = V.hot; gone.push(h); s = { ...s, o: s.o.filter(o => o >> 2 !== h) }; } return { s, gone }; }
const fits = (x, v) => v === 0 || v === 7 && x === 0 || v === 2 && x === 2;
export const walk = (R, s, c, V) => fits(s.x, V[c]);
export const won = (R, s, F) => s.x === 1 && F.includes(R.out);
const less = (a, b) => a - b;
export function act(R, s, c, d, V) {
  const w = R.w, x = c % w + DX[d], z = (c / w | 0) + DZ[d], q = z * w + x, h = V[q]; if (x < 0 || z < 0 || x >= w || z >= R.d) return null; const g = R.g[q];
  const does = (a, s2, o = {}) => { const { s: s3, gone } = settle(R, { ...s2, p: o.land ?? c }); if (!walk(R, s3, o.land ?? c, view(R, s3))) return { a, no: 1, at: q, why: 'here' }; return { a, to: q, at: q, ...o, gone, s: s3 }; }, no = (a, why, o = {}) => ({ a, no: 1, at: q, why, ...o });
  if (g === '-' || g === '+') { if (s.u.includes(q)) return null; const y = s.x + (g === '+' ? 1 : -1), a = g === '+' ? 'grow' : 'shrink'; if (y < 0 || y > 2) return no(a, 'size'); if (!fits(y, V[c])) return no(a, 'tight'); return does(a, { ...s, u: [...s.u, q].sort(less), x: y }); }
  if (g === '/' || g === '\\') return does('turn', { ...s, m: s.m ^ 1 << R.glass.indexOf(q) });
  if (g === 'T') { const k = s.w ? 'a' : 'b', up = s.o.filter(o => R.g[o >> 2] === k); return does('tap', { ...s, w: s.w ? 0 : 1, o: s.o.filter(o => !up.includes(o)), f: [...s.f, ...up.map(o => o >> 2)].sort(less) }, { rose: up.map(o => o >> 2) }); }
  if (g === 'L') return does('points', { ...s, y: s.y ? 0 : 1 });
  if (g === 'O') return s.t === R.tune ? null : does('bell', { ...s, t: R.tune });
  if (g >= '0' && g <= '4') { if (!s.t) return no('sing', 'quiet'); const t = ANIMALS[+g].f(s.t); if (!t || t.length > MOST) return no('sing', t ? 'long' : 'none'); return t === s.t ? no('sing', 'same') : does('sing', { ...s, t }, { pet: +g }); }
  if ('Kkj'.includes(g)) { const at = 'Kkj'.indexOf(g); if (s.k !== at) return no('cart', 'away'); if (s.x !== 1) return no('cart', s.x ? 'heavy' : 'short'); const e = at || (R.lines[2] && s.y ? 2 : 1); if (!R.lines[e]) return null; if (at && R.lines[2] && R.lines[1] && (at === 2) !== !!s.y) return no('cart', 'points'); const l = at ? [...R.lines[e]].reverse() : R.lines[e], k = at ? 0 : e; if (l.slice(1, -1).some(c => V[c] > 3)) return no('cart', 'block');
    const E = l[l.length - 1]; for (const i of [1, 2, 0, 3]) { const a = E % w + DX[i], b = (E / w | 0) + DZ[i], t = b * w + a; if (a < 0 || b < 0 || a >= w || b >= R.d || 'rR'.includes(R.g[t]) || !fits(1, V[t])) continue; return does('cart', { ...s, k }, { land: t, line: l, to: q + '>' + t }); } return no('cart', 'land'); }
  if (h < 4 || h > 6) return null; const kind = h - 4; if (kind < 2 && s.x < 1 + kind || !s.x) return no('push', 'weak', { kind });
  let a = x, b = z, n = 0, sunk = false; for (;;) { const i = a + DX[d], j = b + DZ[d], t = j * w + i; if (i < 0 || j < 0 || i >= w || j >= R.d) break; const v = V[t]; if (v !== 0 && v !== 2 || 'seR'.includes(R.g[t])) break; a = i; b = j; n++; if (v === 2) { sunk = true; break; } if (kind < 2) break; }
  if (!n) return no('push', 'stuck', { kind }); const e = b * w + a, rest = s.o.filter(o => o >> 2 !== q); return does('push', { ...s, o: sunk ? rest : [...rest, e * 4 + kind].sort(less), f: sunk ? [...s.f, e].sort(less) : s.f }, { to: q + '>' + e, end: e, kind, n, sunk });
}
export const ROOMS = [
  room('The Cold Welcome', ['Sunlight melts ice for ever, and we need every block. Look where the light will go before you turn the mirror.', 'Ice makes a fine stepping stone. Move all the ice out of the sunshine first, and turn the mirror last of all.'], ['##....S#.', '.#.../#.v', '#..o.#.#.', '.s....~..', 'o.....#o\\', '.../..#..', '.#..#>.#.', '~##.....~'], 3, 5, '', ''),
  room('The Tide Table Railway', ['The cart rolls happily through water, but not through crates. What has to float before you ride?', 'A crate in an empty pool floats up when the water comes back. Ride out, ride home again, and keep one crate for the end.'], ['b.#T..b##', '.#.~..#.T', '...b.#~~.', 'a...c.c~#', '.a.#..b..', '...~a##.#', 'rrr#.#b#.', 'K.Rrk#b.~'], 5, 2, '', ''),
  room('The Small Voice', ['The green gate opens for its own tune. Ring the bell, then let the animals change what you hum.', 'You can hum when you are tiny, and mouse holes lead to the best singers. Save the growing potion for the very end.'], ['..#.#....', '-.#.2.#1.', '.....c.me', '.....#..+', '.####.m..', '...#0.-3#', '.#m#.O#..', '##.......'], 2, 4, '21', '2222'),
  room('The Giant and the Sunbeam', ['A giant can wade through water, and push boulders too. Which way does the sun need to go?', 'The boulders are blocking the way out. Turn the tap once more while you are still big, and mind the order you push them in.'], ['#....a<.#', '..c#..s..', '......-#.', '#a..b#.a.', '..T#../a#', '.b#+b#.B#', '#..S./...', '...a#^.B.'], 4, 6, '', ''),
  room('The Two-Way Railway', ['That lever sends the cart down one line or the other. You will want to ride both ways, but not on the same rails.', 'Set the mirror by the wall before you ride away. Then turn the second one, and use the cart to get back.'], ['..\\.<...#', '#L/.S..o.', '#.rj..s.~', '..r#..#/.', 'K.rko...#', 'RRr..##..', '..o~#....', '#....~#..'], 6, 3, '', ''),
  room('The Drowned Songbook', ['Your tune stays with you wherever you go. Some singers can only be reached when the water moves.', 'Work backwards from the tune on the gate. The frog sings the last note twice, so she comes late in the song.'], ['bm.#m....', '-a#.b3.#.', 'a..a.O+.T', '...bb.#..', '..e...##.', 'a##.#2##.', '##a.c.#..', '4.0#...c.'], 3, 1, '020', '12111'),
  room('The Tinkerer\'s Knot', ['Everything here depends on something else. Start with the ice by the door, and find out where the cart can take you.', 'Before you shrink, line up the ice in the middle of the room. Nobody tiny can push anything at all!'], ['b#.a.#v..', '.m.c~.~.m', 'o.K/\\b\\a.', '~oR...T#s', '#rr.S.+..', '.ka.b.##.', '..o.b...#', 'a...-.b.#'], 1, 5, '', ''),
  room('Quandary\'s Masterpiece', ['Sun, ice, water, potions, songs and a cart. The sun gate and the singing gate are two separate riddles, so solve the sun first.', 'Grow, light the sun stone and only then ring the bell. The two animals on the west side take turns, and the cart takes you there and back again.'], ['....s....', '2.#-#..T~', '.o...m#0#', '.4...#Se.', '..bo.bK.m', '......RRa', '#\\~.a.\\kb', '.^+#.\\Ob.'], 5, 3, '201', '231')
];
