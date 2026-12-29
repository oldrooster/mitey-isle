// Proves the rooms of all five dungeons made of squares: ice, potions, water, song and the Quarry. It tries every move from
// every position and checks that a room can be won, that there is exactly one shortest set of moves, that every other way
// of winning still needs the same bridges and the same bottles, that the way out is shut at first, and that once a room is
// solved there is a clear walk back through it. In the song rooms it tries every arrangement of the animals instead, and
// exactly one of them may work.   node tools/gridcheck.mjs [ice|witch|tide|song|quarry] [room]
import { solve, DX, DZ } from '../src/world/gridsolve.js';
import * as ice from '../src/world/ice.js';
import * as potions from '../src/world/potions.js';
import * as tides from '../src/world/tides.js';
import * as songs from '../src/world/songs.js';
import * as riddles from '../src/world/riddles.js';
// one arrangement only, everything within reach whatever stands where, and the hint always points at the next thing to do until the door opens
function songcheck(M, R, s, no) {
  const A = M.answers(R); if (A.length !== 1) no.push(A.length + ' arrangements work'); if (M.view(R, s).up) no.push('starts solved');
  const seen = new Set([R.inn]); for (const c of seen) for (let d = 0; d < 4; d++) { const x = c % 9 + DX[d], z = (c / 9 | 0) + DZ[d], e = z * 9 + x; if (x < 0 || z < 0 || x > 8 || z > 7 || seen.has(e) || R.g[e] !== '.') continue; seen.add(e); }
  const reach = c => DX.some((dx, d) => { const x = c % 9 + dx, z = (c / 9 | 0) + DZ[d]; return x >= 0 && z >= 0 && x < 9 && z < 8 && seen.has(z * 9 + x); }); for (const c of [...R.stands, ...R.perch]) if (!R.fixed[c] && !reach(c)) no.push('cannot reach ' + c);
  let n = 0; for (; n < 60 && !M.view(R, s).up; n++) { const c = M.tip(R, s); if (c === null || c === undefined) { no.push('the hint has nothing to say'); break; } let m = null; for (let d = 0; d < 4 && !m; d++) { const x = c % 9 - DX[d], z = (c / 9 | 0) - DZ[d], e = z * 9 + x; if (x < 0 || z < 0 || x > 8 || z > 7 || !seen.has(e)) continue; const q = M.act(R, s, e, d, M.view(R, s)); if (q && !q.no) m = q; } if (!m) { no.push('the hint points at something that cannot be done'); break; } s = m.s; }
  if (!M.view(R, s).up) no.push('the hints do not get there'); return { len: n, states: A.tried };
}
let bad = 0; const [only, one] = process.argv.slice(2);
for (let [name, M, solid] of [['ice', ice, '#F<>^v'], ['witch', potions, '#-+'], ['tide', tides, '#TUVWXY'], ['song', songs, null], ['quarry', riddles, '#-+<>^v/\\STLO01234Kkj']]) {
  if (only && only !== name) continue; let last = null;
  M.ROOMS.forEach((R, n) => {
    if (one && +one !== n + 1) return; const s = M.init(R), no = [], song = name === 'song', a = song ? songcheck(M, R, s, no) : solve(M, R, s, { cap: 1e6, all: true });
    if (song) solid = R.g.replaceAll('.', ''); else if (a.len < 1) no.push(a.len === -2 ? 'too big to prove' : a.len ? 'no answer' : 'starts solved'); else { if (a.ways !== 1) no.push(a.ways + ' shortest answers'); if (!a.core) no.push('can be won without the same bridges or bottles'); }
    if (R.w !== 9 || R.d !== 8 || solid.includes(R.g[R.inn]) || solid.includes(R.g[R.out])) no.push('bad shape'); if (last === null ? n === 0 && R.enter !== 3 : last !== R.enter) no.push('doors do not meet'); last = R.exit;
    const q = [R.inn], seen = new Set(q); for (const c of q) for (let d = 0; d < 4; d++) { const x = c % 9 + DX[d], z = (c / 9 | 0) + DZ[d], e = z * 9 + x; if (x < 0 || z < 0 || x > 8 || z > 7 || seen.has(e) || solid.includes(R.g[e])) continue; seen.add(e); q.push(e); } if (!seen.has(R.out)) no.push('no way back through when solved');
    if (name === 'tide' && a.path) { const e = a.path.at(-1).s, V = M.view(R, e); if (R.gates.length && !V.up) no.push('the gates and the plate do nothing'); if (V.at[R.out] >= 0) no.push('something is left in the doorway'); }
    if (R.hint.length !== 2 || R.hint.some(h => h.length < 12)) no.push('needs two hints'); if (no.length) bad++;
    console.log(`${name} ${n + 1} ${no.length ? 'BAD' : 'OK '} ${R.name}: ${a.len} moves, ${a.states} positions${no.length ? ' - ' + no.join(', ') : ''}`);
  });
}
process.exit(bad ? 1 : 0);
