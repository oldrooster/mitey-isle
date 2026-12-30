// The Singing Pyramid: the rules, with no graphics. A room is a grid seen from above, west to east.
//   # stone   . floor   * a singing bird, where a song begins   = where a song is handed on   ! a stone ear, which waits for its own song
//   a..h a stand for an animal, in the order the song visits them   _ a perch, where an animal can wait
// A song is a row of notes, 0 to 3 from low to high. It runs along the vines from stand to stand, and each animal changes it in its own way.
// A stand with nobody on it stops the song. Where two vines meet, the first song is sung and then the second. The way out opens when every ear hears its song.
import { DX, DZ } from './gridsolve.js';
export const SH = 4; // a thing is cell * 16 + which animal
export const ANIMALS = [
  { name: 'sloth', does: 'sings the song backwards', f: s => [...s].reverse().join('') },
  { name: 'toucan', does: 'gobbles up the first note', f: s => s.slice(1) },
  { name: 'monkey', does: 'sings the first note one step higher', f: s => (+s[0] + 1) % 4 + s.slice(1) },
  { name: 'frog', does: 'sings the last note twice', f: s => s + s.slice(-1) },
  { name: 'armadillo', does: 'rolls the first note round to the end', f: s => s.slice(1) + s.slice(0, 1) }
];
export const MOST = 7; // no song gets longer than this
// vines: { to: glyph or number of the join or ear, from: [...] }. at = where each named point is
export function room(name, hint, rows, songs, vines, want, pets, fixed, enter, exit) {
  const w = rows[0].length, d = rows.length, g = rows.join(''), R = { name, hint, w, d, g, enter, exit, inn: enter * w, out: exit * w + w - 1, songs, want, fixed: {} }, find = q => [...g].flatMap((c, i) => c === q ? [i] : []);
  R.stands = [...g].flatMap((c, i) => c >= 'a' && c <= 'h' ? [[c, i]] : []).sort((a, b) => a[0] < b[0] ? -1 : 1).map(q => q[1]); R.birds = find('*'); R.ears = find('!'); R.joins = find('='); R.perch = find('_');
  // a point is 'a'..'h', '*0' a bird, '=0' a join, '!0' an ear
  const cell = R.cell = p => p[0] === '*' ? R.birds[+p[1] || 0] : p[0] === '=' ? R.joins[+p[1] || 0] : p[0] === '!' ? R.ears[+p[1] || 0] : R.stands[p.charCodeAt(0) - 97];
  for (const q of fixed || '') R.fixed[cell(q)] = 1; // carved from the same stone as the stand
  R.vines = vines.split(' ').map(v => { const [a, b] = v.split('>'); return { a, b, from: cell(a), to: cell(b) }; }); R.pets = pets; // pets: 'a2 _0' = who starts where
  R.start = pets.split(' ').map(p => { const [q, n] = p.split(':'), c = q[0] === '_' ? R.perch[+q[1]] : cell(q); return c * 16 + +n; }).sort((a, b) => a - b); return R;
}
export const init = R => ({ o: R.start.slice(), f: [], x: 0, p: R.inn }); // x = the animal in her arms, plus one
// does a saved game belong to this room as it is now? The rooms were made easier once, and may change again
export const fits = (R, s) => { const k = L => L.map(o => o & 15).sort().join(), o = [...s.o]; if (s.x) o.push(s.x - 1); return k(o) === k(R.start) && new Set(s.o.map(q => q >> SH)).size === s.o.length && s.o.every(q => R.stands.includes(q >> SH) || R.perch.includes(q >> SH)) && R.start.every(q => !R.fixed[q >> SH] || s.o.includes(q)) && R.g[s.p] === '.'; };
export const key = s => s.o.join() + '/' + s.x;
export const look = (R, s) => s.o.join() + '/' + s.x;
// what is sung at every point: { in: what arrives there, out: what goes on from there }, both by cell. null = silence
export function sing(R, at) {
  const inn = new Map(), out = new Map(), hear = c => { if (inn.has(c)) return inn.get(c); let s = ''; for (const v of R.vines) if (v.to === c) { const q = say(v.from); if (q === null || s === null) s = null; else s += q; } inn.set(c, s); return s; };
  const say = c => { if (out.has(c)) return out.get(c); const b = R.birds.indexOf(c); let s; if (b >= 0) s = R.songs[b]; else { s = hear(c); if (s !== null && R.stands.includes(c)) { const k = at(c); s = k < 0 ? null : ANIMALS[k].f(s); } } if (s === '' || s && s.length > MOST) s = null; out.set(c, s); return s; };
  for (const c of [...R.stands, ...R.joins]) say(c); for (const c of R.birds) say(c); for (const c of R.ears) hear(c); return { in: inn, out };
}
export const right = (R, w) => R.ears.map((c, i) => w.in.get(c) === R.want[i]);
export function view(R, s) { // 0 free, 1 not
  const m = new Uint8Array(R.w * R.d); for (let i = 0; i < m.length; i++) m[i] = R.g[i] === '.' ? 0 : 1; m.at = new Int8Array(m.length).fill(-1); for (const o of s.o) m.at[o >> SH] = o & 15; m.song = sing(R, c => m.at[c]); m.right = right(R, m.song); m.up = m.right.every(q => q); return m;
}
export const walk = (R, s, c, V) => V[c] === 0;
export const won = (R, s) => !s.x && view(R, s).up;
export function act(R, s, c, d, V) { // pick up, put down, or change places
  const w = R.w, x = c % w + DX[d], z = (c / w | 0) + DZ[d], q = z * w + x; if (x < 0 || z < 0 || x >= w || z >= R.d || !(R.stands.includes(q) || R.perch.includes(q))) return null; const k = V.at[q];
  if (R.fixed[q]) return s.x ? { a: 'swap', no: 1, at: q, kind: k } : { a: 'take', no: 1, at: q, kind: k };
  if (!s.x) return k < 0 ? null : { a: 'take', to: q, at: q, kind: k, s: { ...s, o: s.o.filter(o => o >> SH !== q), x: k + 1, p: c } };
  const o = [...s.o.filter(o => o >> SH !== q), q * 16 + s.x - 1].sort((a, b) => a - b); return { a: k < 0 ? 'put' : 'swap', to: q, at: q, kind: s.x - 1, other: k, s: { ...s, o, x: k + 1, p: c } };
}
// every way of putting the animals on the stands that opens the door. → [[animal on a, animal on b, ...], ...]
export function answers(R) {
  const have = Array(ANIMALS.length).fill(0), pin = {}; for (const o of R.start) { if (R.fixed[o >> SH]) pin[o >> SH] = o & 15; else have[o & 15]++; } const put = new Map(), out = []; let tried = 0;
  const go = i => { if (i === R.stands.length) { tried++; if (right(R, sing(R, c => put.get(c))).every(q => q)) out.push(R.stands.map(c => put.get(c))); return; } const c = R.stands[i]; if (c in pin) { put.set(c, pin[c]); return go(i + 1); } for (let k = 0; k < have.length; k++) if (have[k]) { have[k]--; put.set(c, k); go(i + 1); have[k]++; } }; go(0); out.tried = tried; return out;
}
// Biscuit's tip: the next animal to carry, straight from the answer
export function tip(R, s, want = R.answer ||= answers(R)[0]) {
  const at = new Map(s.o.map(o => [o >> SH, o & 15])), bad = R.stands.filter((c, i) => at.get(c) !== want[i]); if (s.x) { const k = s.x - 1, i = R.stands.findIndex((c, i) => want[i] === k && at.get(c) !== k); return i >= 0 ? R.stands[i] : R.perch.find(c => !at.has(c)) ?? bad[0]; }
  if (!bad.length) return null; for (const c of bad) { const k = want[R.stands.indexOf(c)]; for (const [q, n] of at) if (n === k && !R.fixed[q] && (R.perch.includes(q) || want[R.stands.indexOf(q)] !== n)) return q; } return bad[0];
}
export const ROOMS = [
  room("The First Song", ["Every animal changes the song in its own way. The stone ear by the door shows the song it wants to hear.", "The sloth sings the song backwards, and a toucan gobbles up the first note. Put the sloth in between the two toucans."], ["##.....##", "#.......#", "..._._._.", ".........", ".........", ".*.a.b.c.", "........!", "##.....##"], ["1320"], "*0>a a>b b>c c>!0", ["23"], "_0:1 _2:0 _1:1", "", 3, 4),
  room("One Step Higher", ["The monkey sings the first note one step higher. The steps go drop, leaf, sun, flower, and then back round to the drop.", "A sloth goes last, right before the stone ear. The other sloth can stay on its perch."], ["#..*....#", "......a.!", ".........", "...b.....", "......c..", ".........", "._._._._.", "#.......#"], ["1302"], "*0>a a>b b>c c>!0", ["203"], "_1:2 _3:0 _0:0 _2:1", "", 4, 2),
  room("Say That Again", ["The frog sings the last note twice. Try starting from the song the ear wants, and work your way back to the bird.", "The frog goes last, right before the stone ear. One toucan and one sloth can stay on their perches."], ["##._._._#", "._.......", ".........", ".*..a....", ".........", ".........", "..b..c..!", "._......."], ["2103"], "*0>a a>b b>c c>!0", ["3011"], "_0:3 _1:1 _2:1 _3:0 _4:0", "", 2, 5),
  room("Round and Round", ["The armadillo rolls the first note round to the end. One of the animals here is not needed.", "The armadillo goes first, and a sloth goes last."], ["#._.*..##", "......a..", "........!", "...b.....", "_......d.", ".........", "#....c...", "#._._._.."], ["0123"], "*0>a a>b b>c c>d d>!0", ["033"], "_0:0 _1:2 _2:4 _3:1 _4:0", "", 5, 3),
  room("One Song, Two Ears", ["After the first stand the vine splits, and the song goes both ways. Both stone ears have to be happy at once.", "The sloth goes first, where both songs begin. A toucan is all the ear with the shorter song needs after that."], ["##._._._#", ".*.....b.", "...a.....", "........!", ".........", "_.....d.!", "..c......", "..._...."+"."], ["123"], "*0>a a>b b>!0 a>c c>d d>!1", ["21", "210"], "_0:2 _1:0 _2:4 _3:2 _4:1", "", 3, 6),
  room("Two Birds", ["Two birds, two songs. At the purple flower, the vine with one dot is sung first and the vine with two dots second.", "The bird with the longer song needs the armadillo, and the other bird needs a monkey. The sloth can stay on its perch."], ["#_.*.._.#", ".....a...", "_.......!", ".......d.", "*...=....", ".......c.", "..b......", "_...._..."], ["320", "12"], "*0>a a>=0 *1>b b>=0 =0>c c>d d>!0", ["1322"], "_0:1 _1:4 _2:2 _3:2 _4:0", "", 6, 3),
  room("The Tangled Vine", ["The monkey next to the bird is part of the stone. One of the ears listens right at the purple flower, so make that one happy first.", "A toucan comes straight after the stone monkey, and an armadillo is the last one before the flower on the other bird's vine."], ["._._..f.!", "*.a......", "....b..e.", ".........", ".....=..!", "_........", "*..c..d..", "._._._._."], ["01", "32"], "*0>a a>b b>=0 *1>c c>d d>=0 =0>!1 =0>e e>f f>!0", ["0021", "120"], "a:2 _0:4 _1:4 _2:0 _3:3 _4:1 _5:2 _6:3", "a", 3, 6),
  room("Quandary's Great Round", ["Six stands to fill this time. Work backwards from the ear to the purple flower, and then give each bird its part.", "The first bird's song goes through a sloth and then an armadillo. The other one goes through a toucan and then a sloth."], ["#_.*.._._", ".....a...", "_.b.....!", ".......f.", "*...=....", ".......e_", "..c......", "_..d._._."], ["321", "202"], "*0>a a>b b>=0 *1>c c>d d>=0 =0>e e>f f>!0", ["312002"], "_0:4 _3:2 _4:2 _6:0 _5:3 _2:0 _1:4 _7:1", "", 6, 3)
];
