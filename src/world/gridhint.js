// Works out Biscuit's next hint away from the game, so the picture never stutters.
import { solve } from './gridsolve.js';
import * as ice from './ice.js';
import * as potions from './potions.js';
import * as tides from './tides.js';
import * as riddles from './riddles.js';
onmessage = e => { const { id, kind, n, s } = e.data, M = { ice, tide: tides, quarry: riddles }[kind] || potions, a = solve(M, M.ROOMS[n], s, { cap: 9e4 }), t = a.path?.[0]; postMessage({ id, len: a.len, step: t && { a: t.a, at: t.at, d: t.d, from: t.from } }); };
