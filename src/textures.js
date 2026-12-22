// All textures are generated at load time – no image files needed.
import { THREE, mulberry, clamp, lerp } from './core.js';

const S = 512;
const R = mulberry(7);
const LUT = new Float32Array(65536).map(() => R());
const lat = (x, y, s) => LUT[(x * 374761 + y * 668265 + s * 9176) & 65535];
export function tnoise(u, v, per, s = 0) { // tileable value noise, u,v in 0..1
  const x = u * per, y = v * per, xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const x0 = ((xi % per) + per) % per, x1 = (x0 + 1) % per, y0 = ((yi % per) + per) % per, y1 = (y0 + 1) % per;
  const a = lat(x0, y0, s), b = lat(x1, y0, s), c = lat(x0, y1, s), d = lat(x1, y1, s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export function fbm(u, v, per, oct = 4, s = 0) { let a = 0, k = .5, n = 0; for (let i = 0; i < oct; i++) { a += tnoise(u, v, per, s + i) * k; n += k; k *= .5; per *= 2; } return a / n; }

export function noiseTexture() {
  const n = 256, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, i = (y * n + x) * 4;
    d[i] = clamp((fbm(u, v, 5, 5, 1) - .5) * 1.7 + .5) * 255; d[i + 1] = clamp((fbm(u, v, 6, 3, 21) - .5) * 1.6 + .5) * 255; d[i + 2] = clamp((fbm(u, v, 10, 4, 41) - .5) * 1.7 + .5) * 255; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// fn(u,v) -> [r,g,b,height,roughness]  (colours in 0..1 sRGB)
function bake(fn, bump = 2, metal = 0, S2 = S) {
  const n = S2, col = new Uint8Array(n * n * 4), nor = new Uint8Array(n * n * 4), rou = new Uint8Array(n * n * 4), H = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const p = fn(x / n, y / n), i = y * n + x, j = i * 4;
    col[j] = clamp(p[0]) * 255; col[j + 1] = clamp(p[1]) * 255; col[j + 2] = clamp(p[2]) * 255; col[j + 3] = 255;
    H[i] = p[3]; rou[j] = 255; rou[j + 1] = clamp(p[4]) * 255; rou[j + 2] = (p[5] ?? metal) * 255; rou[j + 3] = 255;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const l = H[y * n + (x + n - 1) % n], r = H[y * n + (x + 1) % n], d = H[((y + n - 1) % n) * n + x], u = H[((y + 1) % n) * n + x];
    let nx = (l - r) * bump * 6, ny = (d - u) * bump * 6; const k = 1 / Math.hypot(nx, ny, 1), j = (y * n + x) * 4;
    nor[j] = (nx * k * .5 + .5) * 255; nor[j + 1] = (ny * k * .5 + .5) * 255; nor[j + 2] = (k * .5 + .5) * 255; nor[j + 3] = 255;
  }
  const mk = (d, srgb) => { const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: mk(col, true), normalMap: mk(nor), roughnessMap: mk(rou), metalnessMap: null };
}
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const hx = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];

function damask(u, v) { // ornamental repeat, 0..1 mask
  const cell = (cx, cy) => {
    const x = (((u * 4 + cx) % 1) + 1) % 1 - .5, y = (((v * 3 + cy) % 1) + 1) % 1 - .5, a = Math.atan2(y, Math.abs(x)), r = Math.hypot(x * 1.25, y * .95);
    const petal = .24 + .11 * Math.cos(a * 6) + .05 * Math.cos(a * 14 + 1), ring = Math.abs(r - petal);
    const stem = Math.abs(Math.abs(x) - .06 * (1 + Math.cos(y * 18))) < .012 && Math.abs(y) > .3 ? 1 : 0;
    return Math.max(r < petal - .06 && Math.cos(a * 6 + r * 30) > -.2 ? .7 : 0, ring < .022 ? 1 : 0, r < .05 ? 1 : 0, stem);
  };
  return Math.max(cell(0, 0), cell(.5, .5) * .85);
}
function wallpaper(base, ink, seed) {
  base = hx(base); ink = hx(ink);
  return bake((u, v) => {
    const n = fbm(u, v, 6, 4, seed), f = fbm(u, v, 60, 2, seed + 5), d = damask(u, v), wear = clamp((fbm(u, v, 4, 5, seed + 9) - .5) * 5 + .15);
    let c = mix3(base, ink, d * (1 - wear * .8)); const stripe = Math.abs(((u * 8) % 1) - .5) < .03 ? .88 : 1;
    c = mix3(c, [.36, .29, .19], clamp(n * 1.5 - .62)); const k = (.8 + f * .3) * stripe;
    const tear = fbm(u, v, 5, 5, seed + 30) > .665 ? 1 : 0; if (tear) c = mix3([.42, .38, .31], [.3, .27, .22], f);
    return [c[0] * k, c[1] * k, c[2] * k, d * .1 + f * .12 - tear * .35 + (Math.abs(((u * 2) % 1) - .5) > .496 ? -.4 : 0), .78 - d * .22 + tear * .2];
  }, 1.4);
}
function planks(base, dark, rows, seed, gloss = .55, S2 = S) {
  base = hx(base); dark = hx(dark);
  return bake((u, v) => {
    const r = Math.floor(v * rows), fv = v * rows - r, off = LUT[r * 71 + seed & 65535], uu = (u + off) % 1, seg = Math.floor(uu * 2), fu = uu * 2 - seg, id = LUT[(r * 131 + seg * 17 + seed) & 65535];
    const grain = fbm((u + id) % 1, (v * 9 + id * 3) % 1, 6, 4, seed + 3) * .6 + tnoise((u * 1 + id) % 1, v, rows * 14, seed + 8) * .4;
    const ring = Math.abs(Math.sin((fv * 5 + grain * 7 + id * 9)));
    let c = mix3(base, dark, clamp(grain * .75 + ring * .28 + id * .42 - .3)); const gap = fv < .035 || fv > .965 || fu < .006 ? 1 : 0;
    const sc = tnoise(u, v, 90, seed + 60) > .93 ? .12 : 0; const k = 1 - gap * .85 - sc;
    return [c[0] * k, c[1] * k, c[2] * k, grain * .16 + ring * .05 - gap * .6, gloss + grain * .3 + gap * .3];
  }, 1.5, 0, S2);
}
function plaster(base, seed, crack = 1) {
  base = hx(base);
  return bake((u, v) => {
    const n = fbm(u, v, 5, 6, seed), f = fbm(u, v, 40, 3, seed + 9), w = fbm(u, v, 6, 5, seed + 17), cr = Math.abs(w - .5) < .006 * crack ? 1 : 0, peel = n > .64 ? 1 : 0;
    const k = .72 + f * .3 + n * .18 - cr * .45 - peel * .22; return [base[0] * k, base[1] * k * (1 - peel * .04), base[2] * k * (1 - peel * .12), f * .25 + n * .2 - cr * .7 - peel * .3, .9];
  }, 1.4);
}
const TX = {};
export function buildTextures(step) {
  const jobs = {
    wallGreen: () => wallpaper(0x3c4a3a, 0x6d7450, 100), wallRed: () => wallpaper(0x4e2320, 0x8a5a38, 200), wallBlue: () => wallpaper(0x2f3b48, 0x6b7580, 300), wallRose: () => wallpaper(0x7a6358, 0x8f3f3e, 400),
    floor: () => planks(0x7a5233, 0x2d1a0e, 8, 500, .42), wood: () => planks(0x6b4426, 0x25130a, 2, 600, .4), oldwood: () => planks(0x6d6050, 0x2c251d, 6, 700, .75),
    plaster: () => plaster(0xa59c88, 800), ceil: () => plaster(0x8d8576, 850, 1.6), concrete: () => plaster(0x6b6a66, 900, .8),
    tile: () => bake((u, v) => { const k = 8, x = u * k, y = v * k, fx = x % 1, fy = y % 1, g = fx < .045 || fy < .045 ? 1 : 0, id = LUT[(Math.floor(x) * 31 + Math.floor(y) * 57) & 65535], d = fbm(u, v, 5, 5, 11), s = clamp(d * 2 - .85); let c = mix3([.74, .78, .74], [.45, .4, .26], s * .8); const m = g ? .3 : .88 + id * .12; return [c[0] * m, c[1] * m, c[2] * m, (g ? -.6 : 0) + id * .03, g ? .9 : .16 + s * .5]; }, 1.4),
    lino: () => bake((u, v) => { const k = 4, x = Math.floor(u * k), y = Math.floor(v * k), fx = u * k % 1, fy = v * k % 1, w = (x + y) & 1, d = fbm(u, v, 5, 5, 61), f = fbm(u, v, 50, 2, 63), s = clamp(d * 2.2 - .9), g = fx < .012 || fy < .012; let c = w ? [.68, .64, .52] : [.13, .15, .14]; c = mix3(c, [.24, .19, .12], s * .75); const m = (.85 + f * .2) * (g ? .4 : 1); return [c[0] * m, c[1] * m, c[2] * m, f * .06 - (g ? .3 : 0), .3 + s * .5]; }, 1),
    brick: () => bake((u, v) => { const ry = v * 12, r = Math.floor(ry), x = u * 5 + (r & 1) * .5, fx = x % 1, fy = ry % 1, n = fbm(u, v, 30, 4, 71), e = Math.min(fx, 1 - fx) * 2.4, e2 = Math.min(fy, 1 - fy), m = Math.min(e, e2) + n * .08 - .04 < .1 ? 1 : 0, id = LUT[(Math.floor(x) % 5 * 91 + r * 37) & 65535], d = fbm(u, v, 5, 5, 77); let c = m ? [.36, .34, .3] : mix3([.36, .17, .12], [.2, .12, .1], id); const k = .6 + n * .5 + d * .25; return [c[0] * k, c[1] * k, c[2] * k, (m ? -.5 : 0) + n * .35, .92]; }, 1.6),
    dirt: () => bake((u, v) => { const n = fbm(u, v, 6, 6, 81), f = fbm(u, v, 50, 3, 85), p = tnoise(u, v, 26, 90) > .8 ? 1 : 0, k = .4 + n * .6 + f * .25; return [.29 * k + p * .05, .23 * k + p * .05, .17 * k + p * .05, n * .8 + f * .4 + p * .2, .96]; }, 1.8),
    fabric: () => bake((u, v) => { const a = Math.sin(u * 402) * Math.sin(v * 402), n = fbm(u, v, 7, 5, 91), k = .7 + a * .12 + n * .35; return [k, k * .98, k * .95, a * .22 + n * .3, .95]; }, 1.1),
    metal: () => bake((u, v) => { const n = fbm(u, v, 6, 6, 95), f = fbm(u, v, 60, 2, 99), r = clamp((n - .5) * 7); const c = mix3([.62, .62, .6], [.36, .17, .08], r); const k = .75 + f * .3; return [c[0] * k, c[1] * k, c[2] * k, r * .3 * f + f * .05, .32 + r * .6, 1 - r]; }, 1.2),
    rug: () => bake((u, v) => { const x = Math.abs(u - .5) * 2, y = Math.abs(v - .5) * 2, e = Math.max(x, y), w = Math.sin(u * 800) * Math.sin(v * 800) * .08, n = fbm(u, v, 6, 5, 111); let c = [.33, .07, .06]; if (e > .93) c = [.5, .4, .22]; else if (e > .8) c = (Math.sin(x * 40) * Math.sin(y * 40) > 0) ? [.09, .1, .17] : [.45, .33, .17]; else { const q = Math.hypot(x, y * 1.1), a = Math.atan2(y, x), m = q < .3 + .1 * Math.cos(a * 8); c = m ? (q < .14 ? [.5, .38, .18] : [.1, .11, .2]) : Math.sin(x * 26 + Math.sin(y * 14) * 2) > .82 ? [.48, .33, .17] : c; } const k = .55 + n * .65 + w; return [c[0] * k, c[1] * k, c[2] * k, w * 2 + n * .3, .97]; }, 1),
    flesh: () => bake((u, v) => { const n = fbm(u, v, 6, 6, 121), r = Math.abs(fbm(u, v, 5, 4, 125) - .5) * 7, v2 = clamp(1 - r); const k = .5 + n * .6; return [.42 * k + v2 * .12, .13 * k, .12 * k + v2 * .03, n * .6 + v2 * .7, .35 + n * .3]; }, 2),
    paper: () => bake((u, v) => { const n = fbm(u, v, 5, 5, 131), k = .72 + n * .35; return [.86 * k, .78 * k, .6 * k, n * .1, .9]; }, .5, 0, 128),
  };
  const names = Object.keys(jobs); let i = 0;
  return { total: names.length, next() { if (i >= names.length) return false; TX[names[i]] = jobs[names[i]](); i++; return true; } };
}
export { TX };

export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
