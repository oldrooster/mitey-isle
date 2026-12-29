// Lists every treasure chest on the isle and checks each one has a treasure in src/world/treasures.js.
//   node tools/chestlist.mjs
import fs from 'node:fs';
import { unzlibSync } from 'fflate';
import { TerrainData } from '../src/world/terrainData.js';
import { SITES } from '../src/world/layout.js';
import { buildSite } from '../src/world/sites/index.js';
import { CHESTS, TREASURES } from '../src/world/treasures.js';
const T = TerrainData.decode(unzlibSync(new Uint8Array(fs.readFileSync(new URL('../public/world/island.bin', import.meta.url)))).buffer), all = []; let bad = 0;
for (const s of SITES) { const { out, y0 } = buildSite(s, 0, T); out.marks.filter(m => m.type === 'chest').forEach((m, i) => all.push({ id: s.id + '#' + i, x: +(m.x + s.x).toFixed(1), y: +(m.y + y0).toFixed(1), z: +(m.z + s.z).toFixed(1), yaw: +m.yaw.toFixed(2) })); }
if (process.argv[2] === '--json') console.log(JSON.stringify(all)); else { for (const c of all) { const t = TREASURES[c.id]; if (!t) bad++; console.log(c.id.padEnd(26), String([c.x, c.y, c.z]).padEnd(24), t ? t.join(': ') : 'NO TREASURE'); } for (const id of CHESTS) if (!all.some(c => c.id === id)) { bad++; console.log(id, 'IS NOT ON THE ISLE'); } if (new Set(CHESTS.map(c => TREASURES[c][1])).size !== CHESTS.length) { bad++; console.log('two treasures share a name'); } console.log(all.length, 'chests,', bad, 'problems'); process.exit(bad ? 1 : 0); }
