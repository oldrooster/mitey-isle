// Where every room of a grid dungeon sits: room cells to metres in the dungeon's own frame, and back again.
import { gridU, gridV } from './layout.js';
// rooms 0-3 go in along the first row; 4-7 come back along the second, turned half way round
export const origin = n => n < 4 ? [n * 10, 0] : [(7 - n) * 10, 9];
export const turned = n => n > 3;
export const cellAt = (n, x, z) => { const [ox, oz] = origin(n); return turned(n) ? [ox + 8 - x, oz + 7 - z] : [ox + x, oz + z]; }; // → dungeon column and row
export const spot = (G, n, x, z) => { const [a, b] = cellAt(n, x, z); return [gridU(G, a), gridV(G, b)]; };
export const place = (G, u, v) => { // → which room (8 = the last chamber, 9 and up = doll's rooms, -1 = none) and where in it, in cells
  const X = (u - G.hall) / G.c - 1, Z = v / G.c + G.enter; if (X > -9 && X < -1.4 && Z > 8.4 && Z < 17) return { n: 8, x: X, z: Z }; for (let i = 0; i < G.dolls.length; i++) { const [a, b, c, d] = G.dolls[i]; if (X > a - .6 && X < a + c - .4 && Z > b - .6 && Z < b + d - .4) return { n: 9 + i, x: X, z: Z }; }
  if (Z > -.6 && Z < 7.6) { const n = Math.floor((X + .6) / 10), x = X - n * 10; if (n >= 0 && n < 4 && x < 8.6) return { n, x, z: Z }; }
  if (Z > 8.4 && Z < 16.6) { const c = Math.floor((X + .6) / 10), x = X - c * 10; if (c >= 0 && c < 4 && x < 8.6) return { n: 7 - c, x: 8 - x, z: 7 - (Z - 9) }; } return { n: -1, x: X, z: Z };
};
export const gateAt = (G, n, R) => spot(G, n, 9, R.exit); // the wall cell the way out goes through
export const pads = (R, q) => [...R.g].flatMap((c, i) => c === q ? [[i % R.w, i / R.w | 0]] : []);
