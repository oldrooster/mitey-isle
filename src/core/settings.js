// Quality presets and persisted state
export const QUALITY = {
  high: { label: 'High', dpr: 2, minDpr: 1, tex: 512, terrain: 2, props: true, lodScale: 1, view: 2300, trees: 1900, treeNear: 85, small: 170, grass: 58, grassN: 420, shadow: 2048, shadowRange: 75, siteNear: 190, siteFar: 1700, water: 2, lights: 4, particles: 900, fish: 90, far: 2050 },
  medium: { label: 'Medium', dpr: 1.5, minDpr: .8, tex: 512, terrain: 1, props: true, lodScale: .72, view: 1900, trees: 1300, treeNear: 52, small: 110, grass: 38, grassN: 260, shadow: 1024, shadowRange: 48, siteNear: 125, siteFar: 1300, water: 1, lights: 2, particles: 450, fish: 50, far: 1500 },
  low: { label: 'Low', dpr: 1, minDpr: .6, tex: 256, terrain: 0, props: false, lodScale: .5, view: 1150, trees: 720, treeNear: 28, small: 62, grass: 20, grassN: 110, shadow: 0, shadowRange: 0, siteNear: 75, siteFar: 760, water: 0, lights: 0, particles: 150, fish: 24, far: 880 }
};
// How soon Biscuit helps in a puzzle, in seconds without getting anywhere: a hint, a plainer hint, then a sparkle. rest = how long she waits after every move
export const HINTS = { lots: { at: [20, 40, 60], rest: 0 }, some: { at: [60, 120, 180], rest: 25 }, few: { at: [180, 300, 420], rest: 25 }, none: { at: [Infinity, Infinity, Infinity], rest: 0 } };
const KEY = 'mitey-isle-v1';
const guess = () => { const c = navigator.hardwareConcurrency || 4, touch = navigator.maxTouchPoints > 1; return touch ? 'medium' : c >= 8 ? 'high' : 'medium'; };
const DEF = { quality: null, dynRes: true, cycle: true, hour: 9.5, master: .8, music: .55, sens: 1, invertY: false, fps: false, wind: true, hints: 'some' };
let store = {}; try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private mode */ }
export const settings = { ...DEF, ...store.settings }; if (!QUALITY[settings.quality]) settings.quality = guess(); if (!HINTS[settings.hints]) settings.hints = 'some';
export const save = { found: [], met: [], pieces: [], sun: null, mine: null, ice: null, witch: null, song: null, tide: null, quarry: null, chests: [], ring: [], risen: false, hoard: false, told: 0, pos: null, boat: null, hour: null, ...store.save };
// count the time in o, and say which hint is due now, or -1. Never two in a row, even when the setting has just been changed
export function nudge(o, dt, idle = 'idle', told = 'told') { const h = o[told] || 0, w = HINTS[settings.hints].at[h]; o[idle] = (o[idle] || 0) + dt; if (w === undefined || o[idle] <= w) return -1; o[idle] = w; o[told] = h + 1; return h; }
export const calm = (idle, told) => { const h = HINTS[settings.hints]; return Math.min(idle, h.at[Math.min(2, told)] - h.rest); }; // a move was made: let her think
export const sparkles = () => settings.hints !== 'none';
export function persist() { try { localStorage.setItem(KEY, JSON.stringify({ settings, save })); } catch { /* ignore */ } }
export const preset = () => QUALITY[settings.quality];
