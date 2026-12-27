// The Sun King's Mirrors: the puzzle itself, with no graphics. Everything sits on a grid of 2 m
// cells in the temple's own frame. Light travels N, E, S, W (0..3); mirrors turn in eighths:
// 0 flat (east-west), 1 "/", 2 upright (north-south), 3 "\".
export const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0];
const TURN = { 1: [1, 0, 3, 2], 3: [3, 2, 1, 0] };
export const COLORS = [0xfff0b8, 0xff4a3a, 0x3fd06a, 0x4a9bff], COLOR_NAMES = ['clear', 'red', 'green', 'blue']; // panes: triangle, diamond, circle
export const ROOMS = [
  { name: 'The Sun Door', hint: ['The light wants to reach the golden door. Turn the mirrors to pass it along.', 'Follow the beam with your eyes. Turn the first mirror it touches until the light runs to the next one.'] },
  { name: 'First Light', x: 0, z: 18, gate: [8, 22], hint: ['One mirror, one shiny gate. Which way should the light bounce?', 'Stand by the mirror and keep turning it until the beam hits the gate.'] },
  { name: 'Round the Corner', x: 8, z: 18, gate: [16, 20], hint: ['A pillar is in the way. Light can go around if it bounces twice.', 'Not every mirror is useful. Send the light up, then across the top.'] },
  { name: 'The Sliding Mirror', x: 16, z: 18, gate: [18, 18], hint: ['One of these mirrors is on a track. Give it a push!', 'The sliding mirror must send light between the two pillars.'] },
  { name: 'Two Suns', x: 16, z: 10, gate: [16, 13], hint: ['The glass one splits light in two. The gate wants its beam and the crystal wants one as well.', 'Send one half straight up and across to the crystal. Take the other half the long way round to the gate.'] },
  { name: 'Painted Light', x: 8, z: 10, gate: [8, 13], hint: ['The coloured glass paints the light. Match the shape and colour on each crystal.', 'Two splitters: one sends light down to the red triangle, one sends light up to the blue circle.'] },
  { name: "The King's Test", x: 0, z: 10, gate: [5, 10], hint: ['Everything you have learned, all at once. Light the crystals first, then open the gate.', 'A splitter down for the crystals, straight on for the sliding mirror. Push it until it lines up with the mirror above.'] }
];
const I = (r, t, x, z, s, sol, o = {}) => ({ r, t, x, z, s, sol, ...o });
export const ITEMS = [
  I(0, 'mirror', 1, 46, 0, 3), I(0, 'mirror', 1, 43, 2, 1), I(0, 'mirror', 4, 43, 3, 1),
  I(1, 'mirror', 4, 22, 3, 1),
  I(2, 'mirror', 10, 22, 3, 1), I(2, 'mirror', 10, 20, 0, 1), I(2, 'mirror', 10, 24, 3, null),
  I(3, 'mirror', 22, 20, 1, 3), I(3, 'slide', 22, 22, 0, 1, { face: 1, stops: [[22, 22], [22, 23], [22, 24]] }), I(3, 'mirror', 18, 23, 1, 3),
  I(4, 'split', 18, 15, 3, 1), I(4, 'mirror', 18, 12, 3, 1), I(4, 'mirror', 22, 15, 3, 1), I(4, 'mirror', 22, 13, 0, 3), I(4, 'crystal', 21, 12, 0, 0, { c: 0 }),
  I(5, 'split', 14, 13, 3, 1), I(5, 'split', 12, 13, 1, 3), I(5, 'wheel', 14, 15, 2, 1), I(5, 'mirror', 14, 17, 3, 1), I(5, 'crystal', 11, 17, 0, 0, { c: 1 }), I(5, 'wheel', 12, 12, 1, 3), I(5, 'mirror', 12, 11, 1, 3), I(5, 'crystal', 9, 11, 0, 0, { c: 3 }),
  I(6, 'split', 6, 13, 3, 1), I(6, 'slide', 3, 13, 0, 1, { face: 3, stops: [[3, 13], [2, 13], [1, 13]] }), I(6, 'mirror', 2, 12, 3, 1), I(6, 'mirror', 5, 12, 3, 1), I(6, 'wheel', 6, 15, 3, 1), I(6, 'mirror', 6, 17, 2, 1), I(6, 'split', 4, 17, 1, 3), I(6, 'crystal', 2, 17, 0, 0, { c: 1 }), I(6, 'wheel', 4, 15, 2, 3), I(6, 'crystal', 4, 14, 0, 0, { c: 3 })
].map((e, i) => ({ ...e, i }));
export const PILLARS = [[12, 22], [20, 22], [20, 24]];
export const SOURCE = [7, 46], DOOR = [4, 40], ENTRY = [4, 26], SUN = [5, 1], PEDESTAL = [5, 4];
export const steps = e => e.t === 'slide' ? e.stops.length : e.t === 'wheel' ? 3 : e.t === 'crystal' ? 1 : 4;
export const next = (e, s) => e.t === 'wheel' ? s % 3 + 1 : (s + 1) % steps(e);
export const at = (e, s) => e.t === 'slide' ? e.stops[s] : [e.x, e.z];
export const start = () => ITEMS.map(e => e.s);
export const open = (x, z) => { // a cell light and people can cross (gates are handled by the caller)
  if (z >= 41 && z <= 46) return x >= 1 && x <= 7; if (z > 46) return false; if (z === 40) return x === 4; if (z >= 26) return x === 4;
  if (z < 10) return z > 0 && x > 0 && x < 10; return x > 0 && x < 24 && x % 8 !== 0 && z % 8 !== 2;
};
// follow the light. solved = how many rooms (door included) are open → segments, lit crystals, gate reached
export function trace(st, solved, from) {
  const grid = new Map(); for (const e of ITEMS) grid.set(at(e, st[e.i]).join(), e); for (const p of PILLARS) grid.set(p.join(), null);
  const gates = new Map(ROOMS.map((r, i) => [(i ? r.gate : DOOR).join(), i])), segs = [], lit = new Set(), wrong = new Set(), hit = new Set(), touched = new Set(), seen = new Set(); let sun = false;
  const q = [from || { x: SOURCE[0], z: SOURCE[1], d: 3, c: 0, l: 0 }];
  while (q.length) {
    const b = q.shift(); let { x, z } = b; const { d, c } = b, x0 = x, z0 = z; if (seen.has([x, z, d, c].join())) continue; seen.add([x, z, d, c].join()); let n = 0;
    const end = (ex, ez, len) => { segs.push({ a: [x0, z0], b: [ex, ez], c, l: b.l, len, i: b.i ?? -1 }); return b.l + len; };
    for (;;) {
      x += DX[d]; z += DZ[d]; n++; const key = x + ',' + z;
      if (gates.has(key)) { const g = gates.get(key); hit.add(g); const l = end(x, z, n * 2); if (g < solved) q.push(g ? { x, z, d, c, l } : { x: ENTRY[0], z: ENTRY[1], d: 0, c, l: l + 17 }); break; }
      if (x === SUN[0] && z === SUN[1]) { end(x, z, n * 2); sun = true; break; }
      if (!open(x, z)) { end(x - DX[d] * .5, z - DZ[d] * .5, n * 2 - 1); break; }
      if (!grid.has(key)) continue; const e = grid.get(key), l = end(x, z, n * 2); if (!e) break; touched.add(e.i); const s = st[e.i];
      if (e.t === 'crystal') { (e.c === 0 || e.c === c ? lit : wrong).add(e.i); break; }
      if (e.t === 'wheel') { q.push({ x, z, d, c: s, l, i: e.i }); break; }
      const o = e.t === 'slide' ? e.face : s; if (o === 1 || o === 3) q.push({ x, z, d: TURN[o][d], c, l, i: e.i }); else if ((o === 0) === (d === 1 || d === 3)) { q.push({ x, z, d, c, l, i: e.i }); break; } if (e.t === 'split') q.push({ x, z, d, c, l, i: e.i }); break;
    }
  }
  const done = r => hit.has(r) && ITEMS.every(e => e.r !== r || e.t !== 'crystal' || lit.has(e.i));
  return { segs, lit, wrong, hit, touched, sun, done };
}
