import * as cove from './cove.js';
import * as wilds from './wilds.js';
import { labyrinth } from './labyrinth.js';
import { Kit } from '../kit.js';
const B = { ...cove, ...wilds, labyrinth, ship: cove.shipSite };
export function buildSite(s, lod, terrain) {
  const y0 = s.sea ? 0 : s.type === 'grotto' ? 0 : s.h ?? s.y ?? (s.type === 'tunnel' ? 0 : terrain.height(s.x, s.z));
  const k = new Kit({ lod, seed: Math.round(s.x * 7 + s.z * 13) }), c = Math.cos(s.rot), n = Math.sin(s.rot);
  k.mat('paint', 0xffffff);
  const env = { y0, g: (x, z) => terrain.height(s.x + x * c + z * n, s.z - x * n + z * c) - y0, gw: (x, z) => terrain.height(s.x + x, s.z + z) - y0 };
  k.push(0, 0, 0, s.rot); B[s.type](k, s, env); k.pop();
  return { out: k.done(!lod), y0 };
}
