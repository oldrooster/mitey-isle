// Proves the mine cart rooms: tries every journey a cart can take and checks that exactly one reaches the gate
// with every crystal, that it is the stored answer, and that no room starts solved.   node tools/railcheck.mjs
import { ROOMS, roll, start, gems, pull } from '../src/world/railway.js';
let bad = 0; const st0 = start();
ROOMS.forEach((q, r) => {
  const key = c => c.k || c.i, all = new Set([...q.cells.values()].filter(c => c.y).map(key)), rel = c => { const f = [...q.cells.values()].find(v => v.y && key(v) === key(c)); return f.init ^ c.init; }; // twins keep their difference
  const as = new Map(), wins = [], ends = {}; let n = 0; const go = () => { const t = roll(r, null, c => { const v = as.get(key(c)); return v === undefined ? undefined : v ^ rel(c); }); if (t.ask) { for (const v of [0, 1]) { as.set(key(t.ask), v); go(); } as.delete(key(t.ask)); return; } n++; ends[t.end] = (ends[t.end] || 0) + 1; if (t.end === 'win') wins.push([new Map(as), t.path.length]); }; go();
  const st = structuredClone(st0); let pulls = 0; for (const c of q.cells.values()) if (c.y && c.sol !== null && st[r][c.i] !== c.sol) { pull(st, r, c); pulls++; }
  const ok = wins.length === 1 && roll(r, st[r]).end === 'win' && roll(r, st0[r]).end !== 'win'; if (!ok) bad++;
  const next = ROOMS[r + 1]; const g = next && [next.ox + next.s[0], next.oz + next.s[1], next.s[2]], join = !next || q.gate[0] + [0, 1, 0, -1][q.o[2]] === g[0] && q.gate[1] + [-1, 0, 1, 0][q.o[2]] === g[1] && g[2] === q.o[2]; if (!join) bad++;
  console.log(`room ${r + 1} ${ok && join ? 'OK ' : 'BAD'} ${q.name}: ${n} journeys, ${wins.length} good (${wins.map(w => w[1] + ' cells')}), ${all.size} levers, ${pulls} to pull, ${gems(r)} crystals, starts "${roll(r, st0[r]).end}"`, JSON.stringify(ends));
});
process.exit(bad ? 1 : 0);
