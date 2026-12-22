// Kit: builds furniture out of bevelled primitives, merged per material.
import { THREE, V } from './core.js';
import { TX } from './textures.js';
import { patch } from './render.js';

export const M = {};
export function buildMaterials() {
  const std = (o, kind) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), kind);
  const tex = (t, o = {}) => std({ map: TX[t].map, normalMap: TX[t].normalMap, roughnessMap: TX[t].roughnessMap, roughness: 1, ...o });
  Object.assign(M, {
    wood: tex('wood'), oldwood: tex('oldwood'), fabric: tex('fabric'), metal: tex('metal', { metalnessMap: TX.metal.roughnessMap, metalness: .85 }), paper: tex('paper'), rug: tex('rug', { polygonOffset: true, polygonOffsetFactor: -1 }), flesh: tex('flesh'), brick: tex('brick'),
    leather: tex('fabric', { roughness: .45 }), plain: std({ roughness: .55 }), gloss: std({ roughness: .12 }), black: std({ roughness: .35, color: 0x101010 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }), glass: std({ roughness: .06, transparent: true, opacity: .35, depthWrite: false }),
  });
  const arch = t => patch(new THREE.MeshStandardMaterial({ map: TX[t].map, normalMap: TX[t].normalMap, roughnessMap: TX[t].roughnessMap, roughness: 1 }), 'arch');
  M.arch = {}; for (const t of ['wallGreen', 'wallRed', 'wallBlue', 'wallRose', 'floor', 'oldwood', 'plaster', 'ceil', 'concrete', 'tile', 'lino', 'brick', 'dirt', 'flesh']) M.arch[t] = arch(t);
}

const _c = new THREE.Color();
function finish(g, o, scale) { // planar uv + tint; expects non-indexed
  const p = g.attributes.position, n = p.count, uv = new Float32Array(n * 2), c = new Float32Array(n * 3); if (!g.attributes.normal) g.computeVertexNormals(); const nn = g.attributes.normal; _c.set(o.c ?? 0xffffff);
  for (let i = 0; i < n; i += 3) {
    const ax = Math.abs(nn.getX(i) + nn.getX(i + 1) + nn.getX(i + 2)), ay = Math.abs(nn.getY(i) + nn.getY(i + 1) + nn.getY(i + 2)), az = Math.abs(nn.getZ(i) + nn.getZ(i + 1) + nn.getZ(i + 2));
    for (let j = i; j < i + 3; j++) { const x = p.getX(j), y = p.getY(j), z = p.getZ(j); let u, v; if (o.uv) { u = g.attributes.uv.getX(j); v = g.attributes.uv.getY(j); } else { if (ax >= ay && ax >= az) { u = y; v = z; } else if (ay >= az) { u = x; v = z; } else { u = x; v = y; } if (o.long === 'y' && ax < ay + az && az >= ay) { const t = u; u = v; v = t; } u = u * scale + (o.off || 0); v = v * scale + (o.off || 0) * .7; } uv[j * 2] = u; uv[j * 2 + 1] = v; c[j * 3] = _c.r; c[j * 3 + 1] = _c.g; c[j * 3 + 2] = _c.b; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
function chamfer(w, h, d, b) {
  const x = w / 2, y = h / 2, z = d / 2; b = Math.min(b, x * .6, y * .6, z * .6); const P = [], N = [];
  const tri = (a, c, e) => { const n = V().subVectors(c, a).cross(V().subVectors(e, a)); if (n.dot(V().addVectors(a, c).add(e)) < 0) { const t = c; c = e; e = t; n.negate(); } n.normalize(); for (const q of [a, c, e]) { P.push(q.x, q.y, q.z); N.push(n.x, n.y, n.z); } };
  const quad = (a, c, e, f) => { tri(a, c, e); tri(a, e, f); };
  const S = [1, -1], f = (sx, sy, sz, a) => V(sx * (x - (a === 0 ? 0 : b)), sy * (y - (a === 1 ? 0 : b)), sz * (z - (a === 2 ? 0 : b)));
  for (const s of S) { quad(f(s, 1, 1, 0), f(s, -1, 1, 0), f(s, -1, -1, 0), f(s, 1, -1, 0)); quad(f(1, s, 1, 1), f(-1, s, 1, 1), f(-1, s, -1, 1), f(1, s, -1, 1)); quad(f(1, 1, s, 2), f(-1, 1, s, 2), f(-1, -1, s, 2), f(1, -1, s, 2)); }
  for (const s of S) for (const t of S) { quad(f(s, t, 1, 0), f(s, t, -1, 0), f(s, t, -1, 1), f(s, t, 1, 1)); quad(f(s, 1, t, 0), f(s, -1, t, 0), f(s, -1, t, 2), f(s, 1, t, 2)); quad(f(1, s, t, 1), f(-1, s, t, 1), f(-1, s, t, 2), f(1, s, t, 2)); for (const r of S) tri(f(s, t, r, 0), f(s, t, r, 1), f(s, t, r, 2)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), one = V(1, 1, 1);
const UVS = { wood: .7, oldwood: .5, fabric: 1.4, leather: 1.4, metal: 1, brick: .5, flesh: .4, paper: 1 };

export class Kit {
  constructor() { this.parts = {}; this.cols = []; this.stack = [new THREE.Matrix4()]; }
  at(x, y, z, ry, fn) { const m = this.stack.at(-1).clone().multiply(new THREE.Matrix4().makeRotationY(ry || 0).setPosition(x, y, z)); this.stack.push(m); fn(this); this.stack.pop(); return this; }
  add(mat, g, x, y, z, o = {}) {
    if (g.index) g = g.toNonIndexed(); _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)); o.off ??= (x * 1.37 + z * .77 + y * .31);
    g = finish(g, o, UVS[mat] || 1); _m.compose(V(x, y, z), _q, one); g.applyMatrix4(_m); g.applyMatrix4(this.stack.at(-1)); (this.parts[mat] ??= []).push(g); return this;
  }
  box(mat, w, h, d, x, y, z, o = {}) { return this.add(mat, chamfer(w, h, d, o.b ?? .008), x, y, z, o); }
  cyl(mat, rt, rb, h, x, y, z, o = {}) { return this.add(mat, new THREE.CylinderGeometry(rt, rb, h, o.n || 14, 1, !!o.open), x, y, z, o); }
  sph(mat, r, x, y, z, o = {}) { const g = new THREE.SphereGeometry(r, o.n || 14, o.m || 10, 0, 6.2832, o.t0 || 0, o.t1 || Math.PI); if (o.s) g.scale(...o.s); g.computeVertexNormals(); return this.add(mat, g, x, y, z, o); }
  lathe(mat, pts, x, y, z, o = {}) { return this.add(mat, new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), o.n || 16), x, y, z, o); }
  torus(mat, r, t, x, y, z, o = {}) { return this.add(mat, new THREE.TorusGeometry(r, t, 8, o.n || 24, o.arc || 6.2832), x, y, z, o); }
  tube(mat, pts, r, o = {}) { return this.add(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), o.seg || pts.length * 5, r, o.n || 7), 0, 0, 0, o); }
  col(x0, y0, z0, x1, y1, z1) { const m = this.stack.at(-1), a = V(x0, y0, z0).applyMatrix4(m), b = V(x1, y1, z1).applyMatrix4(m); this.cols.push([a.x, a.y, a.z, b.x, b.y, b.z]); return this; }
  // one mesh, one draw call per material
  mesh(shadow = true) {
    const keys = Object.keys(this.parts); if (!keys.length) return null; const all = [], mats = []; let start = 0; const geo = new THREE.BufferGeometry();
    for (const k of keys) { let n = 0; for (const g of this.parts[k]) { all.push(g); n += g.attributes.position.count; } geo.addGroup(start, n, mats.length); mats.push(M[k]); start += n; }
    for (const [a, s] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { const d = new Float32Array(start * s); let o = 0; for (const g of all) { d.set(g.attributes[a].array, o); o += g.attributes[a].array.length; } geo.setAttribute(a, new THREE.BufferAttribute(d, s)); }
    geo.computeBoundingBox(); geo.computeBoundingSphere(); const m = new THREE.Mesh(geo, mats.length > 1 ? mats : mats[0]); m.castShadow = shadow; m.receiveShadow = true; return m;
  }
}
