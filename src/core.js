// Shared game context + small math helpers. Every module talks through G.
import * as THREE from 'three';
export { THREE };

export const G = {
  time: 0, dt: 0, state: 'boot', slow: 1, slowT: 0, hitstop: 0,
  settings: { sens: 1, vol: 0.85, fov: 78, bright: 1, quality: 'auto', diff: 1, voice: 'mumble', shake: 1, flash: true },
  ghosts: [], tasks: [],
  mobile: !!globalThis.MOBILE, // set by mobile.html
  view: () => [innerWidth || 2, innerHeight || 2], // size of the picture (mobile.js swaps it when the page is turned)
  tx: s => s, // rewrites key names in on-screen text (src/mobile.js)
};

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
// tall screens get a wider vertical view so the sides are not cropped away
export const fitFov = (v, aspect, k = .5) => aspect >= 1 ? v : Math.atan(Math.tan(v * Math.PI / 360) * aspect ** -k) * 360 / Math.PI;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export const distXZ = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Deterministic RNG so that the house is always built the same way.
export function mulberry(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// ---- game-time coroutines -------------------------------------------------
// Story scripts are async functions that wait on *game* time, so pausing the
// game pauses the story. Bumping G.scriptGen cancels every running script.
G.scriptGen = 0;
export class Cancelled extends Error {}
export function until(fn, timeout = Infinity) {
  const gen = G.scriptGen; let t = 0;
  return new Promise((res, rej) => G.tasks.push({ gen, rej, step(dt) { t += dt; if (t >= timeout) { res(false); return true; } const v = fn(); if (v) { res(v); return true; } } }));
}
export const wait = s => { let t = 0; return until(() => (t += G.dt) >= s); };
export function every(fn) { // run fn(dt) each tick until it returns true
  const gen = G.scriptGen;
  return new Promise((res, rej) => G.tasks.push({ gen, rej, step(dt) { if (fn(dt)) { res(); return true; } } }));
}
export function runTasks(dt) {
  const list = G.tasks; G.tasks = [];
  for (const t of list) {
    if (t.gen !== G.scriptGen) { t.rej(new Cancelled()); continue; }
    if (!t.step(dt)) G.tasks.push(t);
  }
}
export const run = async fn => { try { await fn(); } catch (e) { if (!(e instanceof Cancelled)) { console.error(e); G.lastError = e; } } };
