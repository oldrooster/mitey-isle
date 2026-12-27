// Proves every mirror room can be solved, does not start solved, and says how many ways there are.
import { ITEMS, ROOMS, trace, steps, start, next } from '../src/world/sunmaze.js';
let bad = 0; const st = ITEMS.map(e => e.sol ?? e.s);
ROOMS.forEach((R, r) => {
  const mv = ITEMS.filter(e => e.r === r && steps(e) > 1), total = mv.reduce((a, e) => a * steps(e), 1), first = e => e.t === 'wheel' ? 1 : 0, init = start(), t0 = st.slice(); for (const e of mv) t0[e.i] = init[e.i];
  const used = new Set(trace(st, r).touched), sols = new Set(); let raw = 0; for (let n = 0; n < total; n++) { let k = n; const t = st.slice(); for (const e of mv) { t[e.i] = first(e) + k % steps(e); k = Math.floor(k / steps(e)); } if (trace(t, r).done(r)) { raw++; const tr = trace(t, r); sols.add(mv.filter(e => tr.touched.has(e.i)).map(e => e.i + '=' + t[e.i]).join(' ')); } }
  let taps = 0; for (const e of mv) if (e.sol !== null) for (let s = init[e.i]; s !== e.sol; s = next(e, s)) taps++; const fine = trace(st, r).done(r) && !trace(t0, r).done(r); if (!fine) bad++;
  console.log(`${r} ${R.name.padEnd(20)} ${fine ? 'OK ' : 'BAD'} movable ${mv.length}, ${total} settings, ${sols.size} different solutions (${raw} settings), ${taps} taps from the start, touches ${used.size}`); if (process.argv[2]) console.log([...sols].join('\n'));
});
console.log('sun disc lit at the end:', trace(st, 7).sun); process.exit(bad ? 1 : 0);
