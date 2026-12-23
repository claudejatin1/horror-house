// The face every tenant of the house wears: the picture in assets/ghosts/face.jpg on a solid block over the head.
import { THREE, G } from './core.js';
import { patch } from './render.js';
import { FACE } from './ghostmedia.js';

let tex = null, geo = null;
export function loadFace() {
  return new Promise(res => { const i = new Image(); i.onload = () => { tex = new THREE.Texture(i); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true; res(true); }; i.onerror = () => res(false); i.src = FACE; });
}
// The block's origin is the point between the eyes, one unit is half the wearer's head width.
const SIDE = 1.15, EYE_V = .5, EYE_U = [.76, .52]; // half the block's width; where the eyes sit in the picture, from its top left
export const EYES = EYE_U.map(u => [(u - .5) * 2 * SIDE, 0]); export const eyeZ = SIDE;
function block() {
  if (geo) return geo; const h = SIDE * 2 * tex.image.height / tex.image.width; // as tall as the picture needs, so it is never stretched
  geo = new THREE.BoxGeometry(SIDE * 2, h, SIDE * 2, 6, 6, 6); geo.translate(0, (EYE_V - .5) * h, 0);
  const n = geo.attributes.normal, t = geo.attributes.uv; // four sides show the whole picture; top and bottom borrow a strip from its edges
  for (let i = 0; i < t.count; i++) { if (n.getY(i) > .5) t.setY(i, .93 + t.getY(i) * .04); else if (n.getY(i) < -.5) t.setY(i, .04 + t.getY(i) * .04); }
  return geo;
}
// Turns a face pivot so its picture side points straight at the player's eyes, upright, whatever the head or body under it is doing.
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export function facePlayer(pivot) {
  pivot.getWorldPosition(_p).subVectors(G.camera.position, _p); const flat = Math.hypot(_p.x, _p.z); if (flat < 1e-4) return;
  pivot.parent.getWorldQuaternion(_q).invert(); pivot.quaternion.setFromEuler(_e.set(-Math.atan2(_p.y, flat), Math.atan2(_p.x, _p.z), 0, 'YXZ')).premultiply(_q);
}
// u: the wearer's uniforms, shared so that the face dissolves, flashes and jitters with the body
export function ghostFace(u, half, rim, tint = 0xa39b90) {
  if (!tex) return null; const m = patch(new THREE.MeshStandardMaterial({ map: tex, color: tint, roughness: .9, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .02 }), 'ghost', { uRim: new THREE.Color(rim), uRimP: .3, uVein: 0, uPore: 0, uFade: 0, uSolid: .1 });
  for (const k of ['uDissolve', 'uAlpha', 'uJit', 'uFlash']) m.userData.u[k] = u[k];
  const f = new THREE.Mesh(block(), m); f.scale.setScalar(half); f.castShadow = true; f.frustumCulled = false; return f;
}
