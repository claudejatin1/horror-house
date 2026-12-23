// The sheet-ghost face every tenant of the house wears: the picture in assets/ghosts/face.jpg, draped over the head as a cloth hood.
import { THREE, G } from './core.js';
import { patch } from './render.js';
import { FACE } from './ghostmedia.js';

let tex = null, geo = null;
export function loadFace() {
  return new Promise(res => { const i = new Image(); i.onload = () => { tex = new THREE.Texture(i); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true; res(true); }; i.onerror = () => res(false); i.src = FACE; });
}
// Picture coordinates (690 x 600). The origin of the hood is the point between the eyes, one unit is half the head's width there.
const W = 690, H = 600, CX = 328, EY = 248, TOP = 27, HEM = 590, HALF = 205, DEPTH = 1.12;
export const EYES = [[(408 - CX) / HALF, 0], [(240 - CX) / HALF, 0]]; export const eyeZ = DEPTH * .93;
function hood() {
  if (geo) return geo; const P = [], T = [], I = [], cols = 28, rows = 26;
  for (const back of [0, 1]) {
    const base = P.length / 3;
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
      const a = (c / cols - .5) * Math.PI + back * Math.PI, hem = HEM + 34 * Math.sin(a * 5 + 1) + 22 * Math.sin(a * 11), k = r / rows, y = TOP + (hem - TOP) * k ** 1.25;
      const half = y < EY ? HALF * Math.sqrt(Math.max(0, 1 - ((EY - y) / (EY - TOP)) ** 2)) : HALF + (y - EY) * .2, fold = 1 + .07 * Math.max(0, (y - EY - 60) / 300) * Math.sin(a * 9 + 2);
      const x = Math.sin(a) * half * fold, z = Math.cos(a) * half * fold * DEPTH; P.push(x / HALF, (EY - y) / HALF, z / HALF);
      const px = CX + Math.sin(a) * half * .95 * (back ? -1 : 1), py = back ? 390 + 195 * k : Math.min(y, H - 6); T.push(px / W, 1 - py / H); // the back has no eyes, so it borrows the cloth below them
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const q = base + r * (cols + 1) + c; I.push(q, q + cols + 1, q + 1, q + 1, q + cols + 1, q + cols + 2); }
  }
  geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); geo.setIndex(I); geo.computeVertexNormals(); return geo;
}
// u: the wearer's uniforms, shared so that the face dissolves, flashes and jitters with the body
export function ghostFace(u, half, rim, tint = 0xa39b90) {
  if (!tex) return null; const m = patch(new THREE.MeshStandardMaterial({ map: tex, color: tint, roughness: .9, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .02 }), 'ghost', { uRim: new THREE.Color(rim), uRimP: .3, uVein: 0, uPore: 0, uFade: 0, uSolid: .1 });
  for (const k of ['uDissolve', 'uAlpha', 'uJit', 'uFlash']) m.userData.u[k] = u[k];
  const f = new THREE.Mesh(hood(), m); f.scale.setScalar(half); f.castShadow = true; f.frustumCulled = false; return f;
}
