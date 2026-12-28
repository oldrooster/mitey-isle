// The Runaway Railway: the puzzle itself, with no graphics. Each room is a grid of cells with track in them.
// Headings are N, E, S, W (0..3). A cart rolls out of the start, takes every set of points the way its lever
// says, and must leave by the gate with every crystal in the room. Levers cannot be touched while it rolls.
//
// A cell is written xz (x in hex), then its open sides:
//   "4013"      plain track between sides 1 and 3 ("...0123" is a crossing, a single side is a buffer)
//   "...g0"     a crystal lies here; "...b0" an arm that lifts only for whoever carries crystal 0
//   "41y20310"  points: y, the stem side, the two branches, the lever as we find it, and the answer
//               (- when it does not matter). * flips after every pass from the stem. A letter ties levers together.
export const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0], GEMS = [0xff4a4a, 0x3fa8ff, 0x4fdc6a], TWINS = { A: 0xf08a24, B: 0x2fb8a8 }, LAST = 8;
// ox, oz: where the room sits in the mine. s: the start and heading. o: the last cell and heading. gate: the wall cell it leaves through
const R = (name, ox, oz, w, s, o, hint, data) => ({ name, ox, oz, w, d: 8, s, o, hint, gate: [ox + o[0] + DX[o[2]], oz + o[1] + DZ[o[2]]], cells: parse(data) });
function parse(t) {
  const m = new Map(); for (const q of t.split(' ')) { const x = parseInt(q[0], 16), z = +q[1], c = { x, z, i: z * 16 + x }; let r = q.slice(2);
    if (r[0] === 'y') { c.y = { stem: +r[1], b: [+r[2], +r[3]] }; c.init = +r[4]; c.sol = r[5] === '-' ? null : +r[5]; c.flip = r.includes('*'); c.k = /[AB]/.exec(r)?.[0]; c.s = [c.y.stem, ...c.y.b]; c.free = [0, 1, 2, 3].find(v => !c.s.includes(v)); }
    else { const g = /([gb])(\d)$/.exec(r); if (g) { c[g[1] === 'g' ? 'gem' : 'bar'] = +g[2]; r = r.slice(0, -2); } c.s = [...r].map(Number); } m.set(c.i, c); }
  return m;
}
export const ROOMS = [
  R("First Fork", 30, 9, 9, [8, 6, 3], [0, 2, 3], ["See the golden arrow on the track? That is the way the cart will go. Pull a lever and it swings over.", "Follow the rails backwards from the big gate to the cart. Which way must each arrow point?"],
    '0012 1013 2013 3013 4013 5023 01y12010 1113 2123 5120 0203 2210 3223 5220 3320 5320 3420 5420 3520 5510 6513 7523 3610 4613 5613 6613 76y13010 8613'),
  R("The Shiny Red Crystal", 20, 9, 9, [8, 2, 3], [0, 5, 3], ["The gate wants a shiny red crystal first! Look for it on the rails, then find a way to roll over it.", "Work backwards from the gate. Which bit of track goes in there, and what leads to that?"],
    '4012 5013 6013 7023 3112 41y2030- 7120 3201g0 420123 52y12311 6213 72y13010 8213 2312 3313 43y01311 5303 1412 24y02310 0513 15y13010 250123 3523 2601 3630'),
  R("The Cheeky Points", 10, 9, 9, [8, 5, 3], [0, 1, 3], ["Points on a purple star are cheeky! They flip over every time the cart goes through. The second time, you will go the other way.", "You can go through the star twice. The first time fetches the crystal, and the second time takes you home."],
    '2012 30y13200 4013 50y23100 6023 0113 11y13210 2103 3102 4121 51y30110 6130 1210 2213 3203 42y20101* 5213 6213 7223g0 4320 7320 4410 5413 6423 7420 6510 75y3100- 8513'),
  R("Blue Before Red", 0, 9, 9, [8, 1, 3], [3, 0, 0], ["Striped arms only lift for a cart that carries the crystal of the same colour. Do you need to go past that red arm at all?", "Two crystals, one cheeky star. The first time over the star fetches the blue one, and the second time fetches the red one."],
    '3010 4023 3112b0 41y10310 51y21301 6113g1 71y21301 8113 32y12000 4213 520123 6223 7202 3302 432 53y20100 630123 73y02301 3401 44y30201 5402 64y21000* 7403 4510g0 55y03111 6530'),
  R("Tangled Twins", 0, 0, 9, [3, 7, 0], [8, 5, 1], ["Points with matching pipes are twins. Pull one lever and the other one moves too.", "Try the orange twins first. They have to be right in both places at once, and that leaves only a few ways to go."],
    '7221 8232 5321 63y23101 73y30211B 8302 0421 1431 24y23111 3431 44y32111 540123 6430g1 7410 84y30201A 0510 15y12301* 250123 35y3210- 450123 55y32001A 8501 1601 26y03101 360123 46y13000B 5630g0 3720'),
  R("Two Locked Gates", 10, 0, 9, [0, 5, 1], [8, 2, 1], ["Red crystal for the red arm, blue crystal for the blue arm. You go in circles for a while before you go home!", "Two stars here, so two sets of points change behind you. Say the trip out loud: where will the arrow be next time?"],
    '2021 3031 4031 5031 6032 2120g0 5121 61y32001 22y21010A 3231 4231 5230 6202 8221 2320 6302 8320b1 24y21011 3423 6402 8420b0 0531 15y2310- 250123 3530 4521 55y31210 65y32000 7521 85y20310 1601 26y10300* 3631 46y30101* 5603 6601g1 76y31010A 8630'),
  R("Three Troublemakers", 20, 0, 11, [0, 2, 1], [10, 6, 1], ["Three stars and two sets of twins! Send your spyglass up and trace one lap at a time with your finger.", "You will go over one star twice. Work out which one, and what you fetch in between."],
    '3012 40y21300* 5023g1 1121 21y21310A 310123 410123 51y31000 6131 7131 8132 0231 12y31011 220123 32y0320- 4202g0 5212 6223 82y02101B 9232 23y01201* 3303g2 43y20110* 5303 63y21010A 7313 83y0230- 9302 2410 34y31210 4403 5421 6430 8402 94y01201 a432 3501 4531 55y30201B 85y20111 950123 a5y32010 5602 8601b0 9630 a601 570'),
  R("Quandary's Marshalling Yard", 32, 0, 11, [0, 6, 1], [10, 3, 1], ["This was his very own yard. Three crystals, two arms and three stars. Do not try to guess, try to plan!", "Red, blue, blue arm, red arm, and the green crystal very last. Now work out which way every arrow must point."],
    '5112 61y31210 7123 021 1223 52y20110 6203 7220b0 13y01200A 2313 3323 5302 7320 a321 1402 2412g1 34y31000 4413b1 54y0230-* 74y02100 8432 a420 15y1200- 2503 3521 45y21310 550123 65y23100 7530g2 85y1020-* 9513 a5y32011A 0631 16y13001 2631 36y31010 4630 56y12010 660123 7631 860123 96y31201 a630 5710g0 67y01300* 7713 87y10310 9703'),
];
export const gems = r => { let n = 0; for (const c of ROOMS[r].cells.values()) if (c.gem !== undefined) n++; return n; };
export const start = () => ROOMS.map(r => Object.fromEntries([...r.cells.values()].filter(c => c.y).map(c => [c.i, c.init])));
export function pull(st, r, c) { for (const q of ROOMS[r].cells.values()) if (q.y && (q === c || c.k && q.k === c.k)) st[r][q.i] ^= 1; }
// Roll the cart. Gives every cell it crosses as { c, from, to, gem, flip, way }, and how it ends:
// win, empty (at the gate without every crystal), back (home again), bar, buf (a buffer) or loop (round for ever)
export function roll(r, st, ask) {
  const q = ROOMS[r], [sx, sz, sd] = q.s, path = [{ c: q.cells.get(sz * 16 + sx), from: -1, to: sd }], fl = new Set(), got = new Set(), seen = new Set(), n = gems(r); let x = sx, z = sz, d = sd;
  for (;;) {
    x += DX[d]; z += DZ[d]; if (x < 0 || z < 0 || x >= q.w || z >= q.d) { const out = x === q.o[0] + DX[q.o[2]] && z === q.o[1] + DZ[q.o[2]]; return { end: out ? got.size === n ? 'win' : 'empty' : 'back', path, got }; }
    const c = q.cells.get(z * 16 + x), s = (d + 2) % 4, e = { c, from: s, to: -1 }; path.push(e); if (c.bar !== undefined && !got.has(c.bar)) return { end: 'bar', path, got };
    if (c.gem !== undefined && !got.has(c.gem)) { got.add(c.gem); e.gem = c.gem; } if (c.s.length === 1) return { end: 'buf', path, got };
    if (c.s.length === 4) e.to = d; else if (!c.y) e.to = c.s[0] === s ? c.s[1] : c.s[0]; else if (s !== c.y.stem) e.to = c.y.stem;
    else { const v = ask ? ask(c) : st[c.i]; if (v === undefined) return { ask: c }; e.way = v ^ (fl.has(c.i) ? 1 : 0); e.to = c.y.b[e.way]; if (c.flip) { e.flip = 1; fl.has(c.i) ? fl.delete(c.i) : fl.add(c.i); } }
    d = e.to; const k = [x, z, d, [...got].sort(), [...fl].sort()].join('|'); if (seen.has(k)) return { end: 'loop', path, got }; seen.add(k);
  }
}
// the shape of the track through a cell, in cells from its middle: a line, or a quarter circle
const side = s => [DX[s] * .5, DZ[s] * .5];
export function shape(a, b, n = 6) {
  const p = a < 0 ? [0, 0] : side(a), q = b < 0 ? [0, 0] : side(b); if (a < 0 || b < 0 || (a + b) % 2 === 0) return [p, q];
  const cx = p[0] + q[0], cz = p[1] + q[1], a0 = Math.atan2(p[1] - cz, p[0] - cx); let da = Math.atan2(q[1] - cz, q[0] - cx) - a0; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
  return Array.from({ length: n + 1 }, (_, i) => { const t = a0 + da * i / n; return [cx + Math.cos(t) * .5, cz + Math.sin(t) * .5]; });
}
