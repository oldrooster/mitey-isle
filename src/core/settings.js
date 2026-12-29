// Quality presets and persisted state
export const QUALITY = {
  high: { label: 'High', dpr: 2, minDpr: 1, tex: 512, terrain: 2, props: true, lodScale: 1, view: 2300, trees: 1900, treeNear: 85, small: 170, grass: 58, grassN: 420, shadow: 2048, shadowRange: 75, siteNear: 190, siteFar: 1700, water: 2, lights: 4, particles: 900, fish: 90, far: 2050 },
  medium: { label: 'Medium', dpr: 1.5, minDpr: .8, tex: 512, terrain: 1, props: true, lodScale: .72, view: 1900, trees: 1300, treeNear: 52, small: 110, grass: 38, grassN: 260, shadow: 1024, shadowRange: 48, siteNear: 125, siteFar: 1300, water: 1, lights: 2, particles: 450, fish: 50, far: 1500 },
  low: { label: 'Low', dpr: 1, minDpr: .6, tex: 256, terrain: 0, props: false, lodScale: .5, view: 1150, trees: 720, treeNear: 28, small: 62, grass: 20, grassN: 110, shadow: 0, shadowRange: 0, siteNear: 75, siteFar: 760, water: 0, lights: 0, particles: 150, fish: 24, far: 880 }
};
const KEY = 'mitey-isle-v1';
const guess = () => { const c = navigator.hardwareConcurrency || 4, touch = navigator.maxTouchPoints > 1; return touch ? 'medium' : c >= 8 ? 'high' : 'medium'; };
const DEF = { quality: null, dynRes: true, cycle: true, hour: 9.5, master: .8, music: .55, sens: 1, invertY: false, fps: false, wind: true };
let store = {}; try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private mode */ }
export const settings = { ...DEF, ...store.settings }; if (!QUALITY[settings.quality]) settings.quality = guess();
export const save = { found: [], met: [], pieces: [], sun: null, mine: null, ice: null, witch: null, song: null, tide: null, quarry: null, chests: [], ring: [], risen: false, hoard: false, told: 0, pos: null, boat: null, hour: null, ...store.save };
export function persist() { try { localStorage.setItem(KEY, JSON.stringify({ settings, save })); } catch { /* ignore */ } }
export const preset = () => QUALITY[settings.quality];
