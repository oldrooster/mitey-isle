// Proves every mirror room can be solved, does not start solved, and says how many ways there are.
// It only tries settings the light can reach, so even the biggest room takes a moment.
import { ITEMS, ROOMS, LAST, trace, steps, start, next } from '../src/world/sunmaze.js';
let bad = 0; const st = ITEMS.map(e => e.sol ?? e.s), init = start();
ROOMS.forEach((R, r) => {
  const mv = ITEMS.filter(e => e.r === r && steps(e) > 1), ctl = []; for (const e of mv) { const c = e.k && ctl.find(q => q[0].k === e.k); c ? c.push(e) : ctl.push([e]); } // chained mirrors are one control
  const t0 = st.slice(); for (const e of mv) t0[e.i] = init[e.i]; const t = t0.slice(), set = new Map(), sols = []; let tried = 0; const slides = ctl.filter(c => c[0].t === 'slide');
  const spin = (c, go) => { const keep = c.map(e => t[e.i]); for (let i = 0; i < steps(c[0]); i++) { set.set(c, t[c[0].i]); go(); for (const e of c) t[e.i] = next(e, t[e.i]); } c.forEach((e, i) => { t[e.i] = keep[i]; }); set.delete(c); };
  const run = () => { tried++; const tr = trace(t, r); for (const i of tr.touched) { const c = ctl.find(c => c.some(e => e.i === i)); if (c && !set.has(c)) return spin(c, run); } if (tr.done(r)) sols.push(mv.filter(e => tr.touched.has(e.i)).map(e => [e.i, t[e.i], e.t])); };
  const pre = i => i === slides.length ? run() : spin(slides[i], () => pre(i + 1)); pre(0);
  const real = new Set(sols.map(s => s.filter(q => q[2] !== 'wheel').map(q => q[0] + '=' + q[1]).join(' '))); // swapping the two colours of one crystal is the same answer
  let taps = 0, chained = true; for (const c of ctl) { const n = c.filter(e => e.sol !== null).map(e => { let n = 0; for (let s = init[e.i]; s !== e.sol; s = next(e, s)) n++; return n; }); if (n.length) taps += n[0]; if (n.some(v => v !== n[0])) chained = false; }
  const fine = trace(st, r).done(r) && !trace(t0, r).done(r) && !trace(st, r, false).done(r) && chained && real.size === 1; if (!fine) bad++;
  console.log(`${r} ${R.name.padEnd(22)} ${fine ? 'OK ' : 'BAD'} controls ${ctl.length}, ${real.size} real answer${real.size === 1 ? '' : 's'}, ${taps} taps from the start, ${tried} different light paths tried`);
});
const end = trace(st, LAST).sun; console.log('sun disc lit at the end:', end); process.exit(bad || !end ? 1 : 0);
