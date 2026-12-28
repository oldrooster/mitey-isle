// Works out the answer to a room of the Frozen Observatory or of Griselda's cellar, from any position in it.
// M is the rule book (ice.js or potions.js), R a room, s a state. Walking is free, everything else counts as one step.
export const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0];
// every cell that can be walked to from s.p
export function flood(M, R, s) {
  const seen = new Uint8Array(R.w * R.d), q = [s.p]; seen[s.p] = 1; const V = M.view(R, s);
  for (let i = 0; i < q.length; i++) { const x = q[i] % R.w, z = q[i] / R.w | 0; for (let d = 0; d < 4; d++) { const a = x + DX[d], b = z + DZ[d]; if (a < 0 || b < 0 || a >= R.w || b >= R.d) continue; const c = b * R.w + a; if (!seen[c] && M.walk(R, s, c, V, q[i])) { seen[c] = 1; q.push(c); } } }
  return q;
}
export function moves(M, R, s, F = flood(M, R, s)) { // [{ a: what, from: where to stand, d: facing, s: what comes of it }]
  const out = [], V = M.view(R, s); for (const c of F) { const x = c % R.w, z = c / R.w | 0; for (let d = 0; d < 4; d++) { const a = x + DX[d], b = z + DZ[d]; if (a < 0 || b < 0 || a >= R.w || b >= R.d) continue; const m = M.act(R, s, c, d, V); if (m && !m.no) out.push({ ...m, from: c, d }); } } return out;
}
// does every way of winning need the very same bridges and bottles as the shortest one?
const core = (M, a, ends) => ['f', 'u'].every(k => (a[k] || []).every(c => ends.every(e => e[k].includes(c))));
const key = (M, R, s) => { const F = flood(M, R, s); let p = F[0]; for (const c of F) if (c < p) p = c; return [M.key(s) + '|' + p, F]; };
// breadth first. → { len, path, ways: how many different shortest answers, ends: how many different ways the room can look when it is won, states }
export function solve(M, R, s0, { cap = 6e4, all = false } = {}) {
  const [k0, F0] = key(M, R, s0), m = new Map([[k0, { s: s0, F: F0, n: 0, up: [] }]]); let front = [k0], n = 0, len = -1; const wins = [], ends = new Map(), wonStates = [];
  while (front.length && (len < 0 || all)) {
    const next = []; for (const k of front) { const e = m.get(k); if (M.won(R, e.s, e.F)) { if (len < 0) len = n; if (n === len) wins.push(k); const q = M.look(R, e.s); if (!ends.has(q)) ends.set(q, n), wonStates.push(e.s); continue; }
      for (const t of moves(M, R, e.s, e.F)) { const [k2, F] = key(M, R, t.s), o = m.get(k2); if (!o) { if (m.size > cap) return { len: -2, states: m.size }; m.set(k2, { s: t.s, F, n: n + 1, up: [[k, t]] }); next.push(k2); } else if (o.n === n + 1) o.up.push([k, t]); } }
    front = next; n++;
  }
  if (len < 0) return { len: -1, states: m.size };
  const sets = new Set(); let path = null, count = 0; const walk = (k, tail) => { if (count > 400) return; const e = m.get(k); if (!e.up.length) { count++; path ||= tail.slice().reverse(); sets.add(tail.map(t => t.a + ',' + t.to).sort().join(' ')); return; } const did = new Set(); for (const [u, t] of e.up) { const q = u + t.a + t.to; if (did.has(q)) continue; did.add(q); tail.push(t); walk(u, tail); tail.pop(); } }; for (const k of wins) walk(k, []);
  return { len, path, ways: sets.size, orders: count, ends: ends.size, core: core(M, m.get(wins[0]).s, [...wonStates]), states: m.size };
}
