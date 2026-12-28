// Proves the block rooms of the Frozen Observatory and the potion rooms of Griselda's cellar. It tries every move from
// every position and checks that a room can be won, that there is exactly one shortest set of moves, that every other way
// of winning still needs the same bridges and the same bottles, that the way out is shut at first, and that once a room is
// solved there is a clear walk back through it.   node tools/gridcheck.mjs [ice|witch] [room]
import { solve, DX, DZ } from '../src/world/gridsolve.js';
import * as ice from '../src/world/ice.js';
import * as potions from '../src/world/potions.js';
let bad = 0; const [only, one] = process.argv.slice(2);
for (const [name, M, solid] of [['ice', ice, '#F<>^v'], ['witch', potions, '#-+']]) {
  if (only && only !== name) continue; let last = null;
  M.ROOMS.forEach((R, n) => {
    if (one && +one !== n + 1) return; const s = M.init(R), a = solve(M, R, s, { cap: 1e6, all: true }), no = [];
    if (a.len < 1) no.push(a.len === -2 ? 'too big to prove' : a.len ? 'no answer' : 'starts solved'); else { if (a.ways !== 1) no.push(a.ways + ' shortest answers'); if (!a.core) no.push('can be won without the same bridges or bottles'); }
    if (R.w !== 9 || R.d !== 8 || solid.includes(R.g[R.inn]) || solid.includes(R.g[R.out])) no.push('bad shape'); if (last !== null && last !== R.enter) no.push('doors do not meet'); last = R.exit;
    const q = [R.inn], seen = new Set(q); for (const c of q) for (let d = 0; d < 4; d++) { const x = c % 9 + DX[d], z = (c / 9 | 0) + DZ[d], e = z * 9 + x; if (x < 0 || z < 0 || x > 8 || z > 7 || seen.has(e) || solid.includes(R.g[e])) continue; seen.add(e); q.push(e); } if (!seen.has(R.out)) no.push('no way back through when solved');
    if (R.hint.length !== 2 || R.hint.some(h => h.length < 12)) no.push('needs two hints'); if (no.length) bad++;
    console.log(`${name} ${n + 1} ${no.length ? 'BAD' : 'OK '} ${R.name}: ${a.len} moves, ${a.states} positions${no.length ? ' - ' + no.join(', ') : ''}`);
  });
}
process.exit(bad ? 1 : 0);
