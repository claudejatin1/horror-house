// "Sculpting" organic bodies: a signed-distance field is built from rounded
// cones and ellipsoids, meshed with surface nets, and auto-skinned to bones.
import { THREE, V, clamp, lerp } from './core.js';
import { fbm } from './textures.js';

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const col = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

export class Sculpt {
  constructor() { this.p = []; }
  // rounded cone from a to b
  cone(bone, a, b, ra, rb, c, k = .06, o = {}) { this.p.push({ t: 0, bone, a, b, ra, rb, c: col(c), k, ...o }); return this; }
  // ellipsoid, optional rotation [x,y,z]
  ell(bone, c0, r, c, k = .05, o = {}) { let q = null; if (o.rot) q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...o.rot)).invert(); this.p.push({ t: 1, bone, a: c0, r, c: col(c), k, q, ...o }); return this; }
  sub(bone, c0, r, c, k = .03, o = {}) { return this.ell(bone, c0, r, c, k, { ...o, neg: 1 }); }
  mirror(fn) { for (const s of [1, -1]) fn(s, s > 0 ? 'L' : 'R'); return this; }
}
const _v = new THREE.Vector3();
function dist(p, x, y, z) {
  if (p.t === 0) {
    const a = p.a, b = p.b, bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
    const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-9));
    return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (p.ra + (p.rb - p.ra) * h);
  }
  let dx = x - p.a[0], dy = y - p.a[1], dz = z - p.a[2];
  if (p.q) { _v.set(dx, dy, dz).applyQuaternion(p.q); dx = _v.x; dy = _v.y; dz = _v.z; }
  const r = p.r, k0 = Math.hypot(dx / r[0], dy / r[1], dz / r[2]), k1 = Math.hypot(dx / (r[0] * r[0]), dy / (r[1] * r[1]), dz / (r[2] * r[2]));
  return k1 < 1e-6 ? -Math.min(...r) : k0 * (k0 - 1) / k1;
}
function bounds(p, m) {
  if (p.t === 0) { const r = Math.max(p.ra, p.rb) + m; return [0, 1, 2].map(i => [Math.min(p.a[i], p.b[i]) - r, Math.max(p.a[i], p.b[i]) + r]); }
  const R = p.q ? Math.max(...p.r) : 0; return [0, 1, 2].map(i => [p.a[i] - (R || p.r[i]) - m, p.a[i] + (R || p.r[i]) + m]);
}

export function meshSDF(sc, cell, { bones = null, rough = 0, roughScale = 3, sharp = 60, skinK = 26 } = {}) {
  const P = sc.p, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of P) if (!p.neg) bounds(p, cell * 3 + rough).forEach((b, i) => { lo[i] = Math.min(lo[i], b[0]); hi[i] = Math.max(hi[i], b[1]); });
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell) + 1), [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz).fill(.5), sy = nx, sz = nx * ny;
  for (const p of P) {
    const b = bounds(p, p.k + cell * 3), i0 = [0, 1, 2].map(i => Math.max(0, Math.floor((b[i][0] - lo[i]) / cell))), i1 = [0, 1, 2].map(i => Math.min(n[i] - 1, Math.ceil((b[i][1] - lo[i]) / cell)));
    for (let z = i0[2]; z <= i1[2]; z++) for (let y = i0[1]; y <= i1[1]; y++) for (let x = i0[0]; x <= i1[0]; x++) {
      const i = x + y * sy + z * sz, d = dist(p, lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell);
      F[i] = p.neg ? -smin(-F[i], d, p.k) : smin(F[i], d, p.k);
    }
  }
  if (rough) for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const i = x + y * sy + z * sz; if (Math.abs(F[i]) < cell * 3 + rough) { const u = (lo[0] + x * cell) * roughScale, v = (lo[1] + y * cell) * roughScale, w = (lo[2] + z * cell) * roughScale; F[i] += (fbm(u * .1 + 3, v * .1 + 3 + w * .07, 8, 3, 5) + fbm(w * .1 + 7, v * .1 + 5 - u * .05, 8, 3, 9) - 1) * rough; }
  }
  // surface nets
  const idx = new Int32Array(nx * ny * nz).fill(-1), pos = [], tri = [];
  const cx = [0, 1, 0, 1, 0, 1, 0, 1], cy = [0, 0, 1, 1, 0, 0, 1, 1], cz = [0, 0, 0, 0, 1, 1, 1, 1], E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  const off = cx.map((_, i) => cx[i] + cy[i] * sy + cz[i] * sz), f = new Float32Array(8);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const i = x + y * sy + z * sz; let m = 0; for (let k = 0; k < 8; k++) { f[k] = F[i + off[k]]; if (f[k] < 0) m |= 1 << k; }
    if (m === 0 || m === 255) continue;
    let X = 0, Y = 0, Z = 0, c = 0;
    for (const [a, b] of E) { if (((m >> a) & 1) === ((m >> b) & 1)) continue; const t = f[a] / (f[a] - f[b]); X += lerp(cx[a], cx[b], t); Y += lerp(cy[a], cy[b], t); Z += lerp(cz[a], cz[b], t); c++; }
    idx[i] = pos.length / 3; pos.push(lo[0] + (x + X / c) * cell, lo[1] + (y + Y / c) * cell, lo[2] + (z + Z / c) * cell);
    const inside = m & 1;
    const q = (a, b, c2, d) => { if (a < 0 || b < 0 || c2 < 0 || d < 0) return; if (inside) tri.push(a, b, c2, a, c2, d); else tri.push(a, c2, b, a, d, c2); };
    if (y && z && inside !== ((m >> 1) & 1)) q(idx[i], idx[i - sy], idx[i - sy - sz], idx[i - sz]);
    if (x && z && inside !== ((m >> 2) & 1)) q(idx[i], idx[i - sz], idx[i - 1 - sz], idx[i - 1]);
    if (x && y && inside !== ((m >> 4) & 1)) q(idx[i], idx[i - 1], idx[i - 1 - sy], idx[i - sy]);
  }
  const vn = pos.length / 3, colr = new Float32Array(vn * 3), si = bones ? new Uint16Array(vn * 4) : null, sw = bones ? new Float32Array(vn * 4) : null;
  const names = bones ? Object.keys(bones) : [], bi = P.map(p => names.indexOf(p.bone)), w = new Float32Array(names.length || 1), ds = new Float32Array(P.length);
  for (let i = 0; i < vn; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; let dm = 1e9;
    for (let j = 0; j < P.length; j++) { ds[j] = Math.abs(dist(P[j], x, y, z)); const e = ds[j] - (P[j].pri || 0); if (e < dm) dm = e; }
    let r = 0, g = 0, b = 0, t = 0; w.fill(0);
    for (let j = 0; j < P.length; j++) { const e = Math.exp(-(ds[j] - (P[j].pri || 0) - dm) * sharp * 4); r += P[j].c[0] * e; g += P[j].c[1] * e; b += P[j].c[2] * e; t += e; if (bones && bi[j] >= 0) w[bi[j]] = Math.max(w[bi[j]], Math.exp(-Math.max(0, ds[j]) * skinK)); }
    colr[i * 3] = r / t; colr[i * 3 + 1] = g / t; colr[i * 3 + 2] = b / t;
    if (bones) {
      const top = [...w.keys()].sort((a, b2) => w[b2] - w[a]).slice(0, 4); let s = 0; top.forEach(k => s += w[k] ** 3);
      top.forEach((k, m) => { si[i * 4 + m] = k; sw[i * 4 + m] = w[k] ** 3 / (s || 1); });
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(colr, 3)); geo.setIndex(vn > 65535 ? new THREE.Uint32BufferAttribute(tri, 1) : new THREE.Uint16BufferAttribute(tri, 1));
  if (bones) { geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
  geo.computeVertexNormals(); return geo;
}

// ---- humanoid rig ----------------------------------------------------------
const PARENT = { hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', jaw: 'head', uarmL: 'chest', farmL: 'uarmL', handL: 'farmL', uarmR: 'chest', farmR: 'uarmR', handR: 'farmR', thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR' };

export class Rig { // clone-able skinned body with identity-rest bones
  constructor(geo, joints, material) {
    this.joints = joints; this.bones = {}; const list = [];
    for (const n in PARENT) { const b = new THREE.Bone(); b.name = n; const p = PARENT[n]; b.position.set(...joints[n]); if (p) { b.position.sub(V(...joints[p])); this.bones[p].add(b); } b.userData.rest = b.position.clone(); this.bones[n] = b; list.push(b); }
    this.root = new THREE.Group(); this.mesh = new THREE.SkinnedMesh(geo, material); this.mesh.add(this.bones.hips); this.root.add(this.mesh);
    this.mesh.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(list)); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    const dir = (a, b) => V(...joints[b]).sub(V(...joints[a])).normalize(); this.rest = {};
    for (const s of ['L', 'R']) { this.rest['uarm' + s] = dir('uarm' + s, 'farm' + s); this.rest['farm' + s] = dir('farm' + s, 'hand' + s); this.rest['thigh' + s] = dir('thigh' + s, 'shin' + s); this.rest['shin' + s] = dir('shin' + s, 'foot' + s); }
    this.tmp = {};
  }
  // aim a two-bone limb; directions are in the parent (chest or hips) space
  limb(a, b, d1, d2, k = 1) {
    const q1 = _q1.setFromUnitVectors(this.rest[a], _a.set(...d1).normalize()), q2 = _q2.setFromUnitVectors(this.rest[b], _b.set(...d2).normalize());
    this.bones[a].quaternion.slerp(q1, k); this.bones[b].quaternion.slerp(_q3.copy(q1).invert().multiply(q2), k);
  }
  arm(s, d1, d2, k) { this.limb('uarm' + s, 'farm' + s, d1, d2, k); }
  leg(s, d1, d2, k) { this.limb('thigh' + s, 'shin' + s, d1, d2, k); }
  rot(n, x, y, z, k = 1) { this.bones[n].quaternion.slerp(_q1.setFromEuler(_e.set(x, y, z)), k); }
}
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _a = V(), _b = V(), _e = new THREE.Euler();

const mid = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const add = (a, x, y, z) => [a[0] + x, a[1] + y, a[2] + z];

function fingers(sc, bone, wrist, dir, s, len, r, c, curl = 0, n = 4) { // simple hands that follow the forearm
  const d = V(...dir).normalize(), side = V(0, 0, 1), palm = d.clone().multiplyScalar(len * .55).add(V(...wrist));
  sc.cone(bone, wrist, palm.toArray(), r * 1.7, r * 2.3, c, .03);
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * r * 1.75, a = palm.clone().addScaledVector(side, o).addScaledVector(d, r), dn = V(-s * d.y, 0, 0);
    const b = a.clone().addScaledVector(d, len * .45).add(V(-s * .3 * len * curl, 0, 0)), e = b.clone().addScaledVector(d, len * .5 * (1 - curl)).add(V(-s * .5 * len * curl, 0, 0));
    sc.cone(bone, a.toArray(), b.toArray(), r * .9, r * .75, c, .012); sc.cone(bone, b.toArray(), e.toArray(), r * .75, r * .42, c, .01);
  }
  const t = palm.clone().addScaledVector(side, r * 2.6).addScaledVector(d, -len * .1); sc.cone(bone, mid(wrist, palm.toArray(), .4), t.toArray(), r * 1.1, r * .8, c, .02); sc.cone(bone, t.toArray(), t.clone().addScaledVector(d, len * .3).add(V(0, 0, r)).toArray(), r * .8, r * .5, c, .01);
}

// Brick Maddox. 2.02 m tall, roughly the same distance across.
export function sculptBrick() {
  const SK = 0xb87a58, SK2 = 0xa96a4a, SH = 0xb9b3a2, PA = 0x3e424a, HA = 0x23150c, J = {
    hips: [0, 1.02, 0], spine: [0, 1.17, 0], chest: [0, 1.38, 0], neck: [0, 1.66, -.02], head: [0, 1.76, 0], jaw: [0, 1.76, .03],
    uarmL: [.31, 1.55, -.02], farmL: [.55, 1.27, -.02], handL: [.74, 1.03, .02], uarmR: [-.31, 1.55, -.02], farmR: [-.55, 1.27, -.02], handR: [-.74, 1.03, .02],
    thighL: [.13, .96, 0], shinL: [.17, .53, 0], footL: [.18, .1, -.02], thighR: [-.13, .96, 0], shinR: [-.17, .53, 0], footR: [-.18, .1, -.02],
  };
  const s = new Sculpt();
  // torso: V-taper under a doomed tank top
  s.ell('hips', [0, 1.0, 0], [.195, .13, .15], PA, .06).ell('spine', [0, 1.16, .015], [.19, .16, .145], SH, .08);
  s.ell('chest', [0, 1.42, -.01], [.27, .19, .165], SH, .09);
  s.mirror((m, L) => {
    s.ell('chest', [m * .128, 1.485, .09], [.165, .088, .078], SH, .026, { rot: [.25, m * .22, m * -.1] }); // pecs
    s.ell('chest', [m * .215, 1.37, -.05], [.085, .19, .1], SH, .06, { rot: [0, 0, m * -.3] }); // lats
    s.cone('chest', [m * .05, 1.68, -.045], [m * .25, 1.58, -.05], .085, .08, SK, .07); // traps
    for (let i = 0; i < 3; i++) s.ell('spine', [m * .05, 1.08 + i * .075, .135], [.05, .036, .03], SH, .016);
    // delts / arms
    s.ell('uarm' + L, [m * .335, 1.55, -.01], [.12, .115, .12], SK, .045);
    const a = J['uarm' + L], b = J['farm' + L], h = J['hand' + L];
    s.cone('uarm' + L, a, b, .085, .07, SK, .05); s.ell('uarm' + L, add(mid(a, b, .52), m * .005, .01, .055), [.075, .115, .07], SK, .03, { rot: [0, 0, m * .7] }); s.ell('uarm' + L, add(mid(a, b, .48), m * .01, 0, -.06), [.075, .13, .068], SK2, .03, { rot: [0, 0, m * .7] });
    s.cone('farm' + L, b, h, .078, .047, SK, .04); s.ell('farm' + L, add(mid(b, h, .28), m * .012, .012, .012), [.075, .11, .078], SK, .035, { rot: [0, 0, m * .67] });
    s.cone('farm' + L, mid(b, h, .82), h, .052, .05, 0xcfc6b0, .012, { pri: .006 });
    fingers(s, 'hand' + L, h, [m * .6, -.78, .05], m, .13, .021, SK2, .75);
    // legs
    const t = J['thigh' + L], k = J['shin' + L], f = J['foot' + L];
    s.cone('thigh' + L, t, k, .145, .095, PA, .06); s.ell('thigh' + L, add(mid(t, k, .45), m * .02, 0, .05), [.1, .2, .09], PA, .05); s.cone('shin' + L, k, f, .092, .07, PA, .05); s.ell('shin' + L, add(mid(k, f, .3), 0, 0, -.045), [.075, .13, .06], PA, .04);
    // pink bunny slippers
    s.ell('foot' + L, [m * .19, .065, .07], [.085, .068, .165], 0xc56b86, .03, { pri: .01 }); s.ell('foot' + L, [m * .19 - .035, .17, .14], [.018, .07, .02], 0xd889a0, .015, { rot: [-.35, 0, .2] }); s.ell('foot' + L, [m * .19 + .035, .17, .14], [.018, .07, .02], 0xd889a0, .015, { rot: [-.35, 0, -.2] });
  });
  // straps + neck + head
  s.mirror(m => s.cone('chest', [m * .15, 1.5, .1], [m * .165, 1.66, -.03], .035, .034, SH, .02, { pri: .016 }).cone('chest', [m * .165, 1.66, -.03], [m * .15, 1.52, -.12], .034, .035, SH, .02, { pri: .016 }));
  s.cone('neck', [0, 1.58, -.03], [0, 1.74, 0], .1, .088, SK, .05);
  s.ell('head', [0, 1.86, .005], [.09, .118, .108], SK, .03).ell('jaw', [0, 1.78, .045], [.078, .058, .072], SK, .03);
  s.ell('head', [0, 1.885, .088], [.078, .02, .025], SK2, .018); // brow
  s.cone('head', [0, 1.87, .1], [0, 1.835, .132], .014, .021, SK2, .014);
  s.mirror(m => { s.sub('head', [m * .036, 1.862, .118], [.02, .013, .02], 0x4a2a1c, .012); s.ell('head', [m * .036, 1.862, .093], [.017, .015, .015], 0xe8e2d4, .004, { pri: .004 }); s.ell('head', [m * .036, 1.862, .1065], [.0075, .0085, .006], 0x0a0806, .002, { pri: .012 }); s.ell('head', [m * .092, 1.855, 0], [.016, .032, .022], SK2, .012); s.cone('head', [m * .02, 1.888, .117], [m * .062, 1.893, .1], .0105, .007, HA, .006, { pri: .008 }); });
  s.ell('head', [0, 1.905, -.012], [.095, .088, .108], HA, .012); // buzz cut
  s.ell('jaw', [0, 1.768, .058], [.08, .06, .072], HA, .02, { pri: .004 }).ell('jaw', [0, 1.722, .072], [.055, .062, .046], HA, .03, { pri: .004 }); // beard
  s.cone('head', [-.045, 1.804, .115], [.045, 1.804, .115], .014, .014, HA, .012, { pri: .006 }).ell('jaw', [0, 1.787, .125], [.028, .007, .012], 0x7c4038, .004, { pri: .012 });
  return { geo: meshSDF(s, .0125, { bones: PARENT, sharp: 130, skinK: 30 }), J };
}

// ghost bodies – same rig, very different proportions
export function sculptGhost(kind) {
  const g = {
    tenant: { h: 1.72, c: 0x8d96a0, c2: 0x4c525c, thin: .8, arm: 1.05, head: 1, dress: true, cell: .0115 },
    crawler: { h: 1.62, c: 0x9d9284, c2: 0x5b4038, thin: .62, arm: 1.42, head: 1.12, cell: .011 },
    possessed: { h: 2.5, c: 0x837a70, c2: 0x2a2424, thin: .72, arm: 1.4, head: .92, suit: true, cell: .0135 },
    shadow: { h: 2.05, c: 0x050507, c2: 0x000000, thin: .66, arm: 1.3, head: .9, cell: .013 },
    nan: { h: 1.52, c: 0xa7b0bc, c2: 0x69727f, thin: .95, arm: .95, head: 1.06, dress: true, nan: true, cell: .011 },
  }[kind];
  const u = g.h / 1.75, th = g.thin, A = g.arm, C = g.c, D = g.c2, y = v => v * u, J = {
    hips: [0, y(.95), 0], spine: [0, y(1.08), -.01], chest: [0, y(1.26), -.02], neck: [0, y(1.47), -.03], head: [0, y(1.56), 0], jaw: [0, y(1.57), .03],
  };
  for (const [m, L] of [[1, 'L'], [-1, 'R']]) {
    J['uarm' + L] = [m * .17 * (th * .4 + .6), y(1.41), -.02]; J['farm' + L] = add(J['uarm' + L], m * .17 * A, -.21 * A * u, 0); J['hand' + L] = add(J['farm' + L], m * .15 * A, -.2 * A * u, .02);
    J['thigh' + L] = [m * .085, y(.9), 0]; J['shin' + L] = [m * .1, y(.49), .01]; J['foot' + L] = [m * .105, y(.08), -.02];
  }
  const s = new Sculpt(), r = v => v * th;
  s.ell('hips', J.hips, [r(.13), .09 * u, r(.1)], g.suit ? D : C, .05).ell('spine', [0, y(1.08), 0], [r(.1), .13 * u, r(.075)], g.suit ? D : C, .06).ell('chest', [0, y(1.3), -.015], [r(.165), .15 * u, r(.105)], g.suit ? D : C, .06);
  if (!g.suit && !g.nan) for (let i = 0; i < 5; i++) s.mirror(m => s.cone('chest', [m * .02, y(1.38 - i * .05), r(.1)], [m * r(.13), y(1.345 - i * .05), r(.03)], .011, .009, C, .012)); // ribs
  if (!g.suit && !g.nan) for (let i = 0; i < 9; i++) s.ell(i < 4 ? 'spine' : 'chest', [0, y(1.02 + i * .048), -r(.1) - .004], [.013, .014, .018], C, .012); // spine
  if (g.suit) { s.cone('chest', [0, y(1.4), r(.09)], [0, y(1.1), r(.09)], .018, .032, 0x5a1414, .006, { pri: .01 }); s.mirror(m => s.cone('chest', [m * .05, y(1.42), r(.085)], [m * .02, y(1.2), r(.1)], .025, .01, 0x8f8878, .008, { pri: .006 })); }
  s.cone('neck', J.neck, [0, y(1.58), 0], r(.05), r(.045), C, .04);
  const hy = y(1.655), hs = g.head * u ** .4;
  s.ell('head', [0, hy, 0], [.075 * hs, .105 * hs, .092 * hs], C, .03).cone('jaw', [0, hy - .07 * hs, .035 * hs], [0, hy - .1 * hs, .06 * hs], .045 * hs, .034 * hs, C, .03);
  if (g.nan) { // Nan Rosie: bun, cardigan, reading glasses
    s.ell('head', [0, hy + .045, -.02], [.09, .085, .095], 0xd9dde2, .02).ell('head', [0, hy + .12, -.055], [.05, .045, .05], 0xd9dde2, .02);
    s.mirror(m => { s.sub('head', [m * .03, hy + .008, .1], [.018, .012, .02], 0x39424d, .012); s.ell('head', [m * .03, hy + .008, .074], [.012, .011, .012], 0xf4f7ff, .003, { pri: .008 }); }); s.ell('head', [0, hy - .025, .09], [.013, .018, .02], C, .012); s.sub('head', [0, hy - .058, .094], [.026, .005, .02], 0x5b3a42, .006);
  } else if (kind === 'shadow') {
    s.mirror(m => { s.cone('head', [m * .03, hy + .08 * hs, -.01], [m * .09, hy + .22 * hs, -.05], .022, .004, C, .03); });
  } else { // sunken eyes, unhinged mouth
    s.mirror(m => { s.sub('head', [m * .033 * hs, hy + .012, .092 * hs], [.026 * hs, .024 * hs, .04 * hs], 0x030202, .012, { pri: .012 }); });
    const mo = kind === 'tenant' ? .036 : kind === 'crawler' ? .064 : .056; s.sub('jaw', [0, hy - .075 * hs, .1 * hs], [.031 * hs, mo * hs, .06 * hs], 0x070101, .012, { pri: .014 });
    s.sub('head', [0, hy - .02 * hs, .1 * hs], [.012 * hs, .016 * hs, .016 * hs], 0x120808, .01);
    if (kind === 'crawler') for (let i = -2; i <= 2; i++) { s.cone('head', [i * .0095, hy - .03, .078], [i * .009, hy - .05, .08], .005, .002, 0xc9bb94, .002, { pri: .02 }); s.cone('jaw', [i * .0095, hy - .125, .078], [i * .009, hy - .105, .08], .005, .002, 0xc9bb94, .002, { pri: .02 }); }
    if (kind === 'crawler') for (let i = 0; i < 9; i++) { const a = -2.4 + i * .6 + Math.PI; s.cone('head', [Math.sin(a) * .06, hy + .06, Math.cos(a) * .06 - .015], [Math.sin(a) * .11, hy - .16 - (i % 3) * .05, Math.cos(a) * .09 - .05], .022, .005, 0x120d0b, .018); }
    if (kind === 'possessed') { s.ell('head', [0, hy + .12, -.01], [.125, .012, .125], 0x0d0b0b, .008, { pri: .01 }).cone('head', [0, hy + .12, -.01], [0, hy + .23, -.015], .078, .083, 0x0d0b0b, .008, { pri: .01 }); }
    if (kind === 'tenant') s.ell('head', [0, hy + .03, -.025], [.088, .1, .095], 0x2b2a30, .02).cone('head', [0, hy, -.03], [0, hy - .3, -.085], .05, .02, 0x2b2a30, .03);
  }
  s.mirror((m, L) => {
    const a = J['uarm' + L], b = J['farm' + L], h = J['hand' + L], c = g.suit || g.nan ? D : C; s.cone('chest', [m * .03, y(1.44), -.03], a, r(.05), r(.05), c, .07).ell('uarm' + L, a, [r(.055), r(.055), r(.055)], c, .07);
    s.cone('uarm' + L, a, b, r(.045), r(.034), c, .04).ell('farm' + L, b, [r(.04), r(.04), r(.04)], c, .02).cone('farm' + L, b, h, r(.04), r(.026), c, .03);
    fingers(s, 'hand' + L, h, [m * .5, -.8, .06], m, (g.nan ? .1 : kind === 'crawler' ? .19 : .16) * u ** .3, g.nan ? .012 : .0125, C, .12);
    const t = J['thigh' + L], k = J['shin' + L], f = J['foot' + L];
    if (!g.dress) { s.cone('thigh' + L, t, k, r(.085), r(.05), g.suit ? D : C, .05).ell('shin' + L, k, [r(.055), r(.06), r(.055)], g.suit ? D : C, .02).cone('shin' + L, k, f, r(.055), r(.032), g.suit ? D : C, .04).cone('foot' + L, f, add(f, 0, -.035, .17), r(.04), r(.03), g.suit ? 0x0c0a0a : C, .03); }
  });
  if (g.dress) { // nightgown / cardigan skirt that dissolves into smoke
    s.cone('hips', [0, y(.95), 0], [0, y(.5), 0], r(.14), r(.21), g.nan ? 0x5a5566 : C, .06).cone('hips', [0, y(.5), 0], [0, y(.12), -.02], r(.21), r(.27), g.nan ? 0x5a5566 : D, .06);
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; s.cone('hips', [Math.sin(a) * r(.12), y(.85), Math.cos(a) * r(.11)], [Math.sin(a) * r(.25), y(.08), Math.cos(a) * r(.25)], .03, .05, g.nan ? 0x4c4858 : D, .03); }
  }
  const eye = kind === 'nan' ? null : [.033 * hs, hy + .012, (kind === 'shadow' ? .088 : .072) * hs];
  return { geo: meshSDF(s, g.cell, { bones: PARENT, rough: kind === 'nan' ? .004 : .018, roughScale: 4, sharp: 90 }), J, h: g.h, eye };
}

// First-person arm. +Y is towards the fist, +Z faces up/outwards.
export function sculptArm(open) {
  const SK = 0xb87a58, SK2 = 0xa7694a, TP = 0xd8cfba, up = new Sculpt(), f = new Sculpt();
  up.cone('', [0, -.1, 0], [0, .33, 0], .105, .08, SK, .05).ell('', [0, .15, .062], [.092, .15, .082], SK, .03).ell('', [.012, .12, -.06], [.09, .16, .08], SK2, .03).ell('', [0, -.12, 0], [.14, .13, .14], SK, .05);
  f.cone('', [0, -.02, 0], [0, .3, 0], .078, .047, SK, .04).ell('', [.032, .085, .018], [.062, .125, .066], SK, .03).ell('', [-.034, .09, -.01], [.055, .12, .062], SK, .028).ell('', [0, .1, .04], [.04, .13, .036], SK, .02);
  f.cone('', [0, .235, 0], [0, .315, 0], .054, .05, TP, .01, { pri: .006 });
  for (let i = 0; i < 4; i++) f.cone('', [-.018, .24 + i * .022, .004], [.018, .25 + i * .022, .004], .047, .047, TP, .008, { pri: .006 });
  const hy = .36, c = [SK, SK2];
  f.ell('', [0, hy + .012, 0], [.066, .066, .046], open ? SK : TP, .025, { pri: .002 });
  if (!open) {
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .033, d = Math.abs(i - 1.4) * .006; f.cone('', [x, hy + .045 - d, .03], [x, hy + .088 - d, .018], .022, .021, TP, .008); f.cone('', [x, hy + .09 - d, .016], [x, hy + .088 - d, -.032], .0205, .019, SK, .006); f.cone('', [x, hy + .086 - d, -.034], [x, hy + .03, -.042], .0185, .017, SK2, .005); }
    f.cone('', [-.06, hy - .02, -.01], [-.066, hy + .04, -.036], .025, .021, SK, .015).cone('', [-.066, hy + .042, -.04], [.0, hy + .058, -.06], .0205, .018, SK2, .008);
  } else {
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .035, sp = (i - 1.5) * .012; f.cone('', [x, hy + .05, .012], [x + sp, hy + .115, .008], .02, .018, SK, .012); f.cone('', [x + sp, hy + .115, .008], [x + sp * 1.7, hy + .155, -.022], .0175, .0165, SK, .005); f.cone('', [x + sp * 1.7, hy + .155, -.022], [x + sp * 2, hy + .168, -.058], .016, .013, SK2, .005); }
    f.cone('', [-.05, hy - .01, -.01], [-.1, hy + .045, -.025], .026, .021, SK, .02).cone('', [-.1, hy + .045, -.025], [-.118, hy + .085, -.05], .02, .015, SK2, .006);
  }
  return { upper: meshSDF(up, .0095, { sharp: 60 }), fore: meshSDF(f, .0058, { sharp: 110 }) };
}

// The Landlord – a torso the size of a room, wearing the house.
export function sculptBoss() {
  const C = 0x6f5e52, D = 0x3a2a24, W = 0x4a3320, s = new Sculpt(), h = new Sculpt(), a = new Sculpt();
  s.ell('', [0, 0, 0], [2.3, 2.6, 1.5], C, .5).ell('', [0, 2.3, .1], [2.9, 1.5, 1.6], C, .7).cone('', [0, -1, 0], [0, -4.5, 0], 1.9, 2.8, D, .9);
  for (let i = 0; i < 6; i++) s.mirror(m => s.cone('', [m * .35, 2.4 - i * .55, 1.55], [m * 2.1, 2.0 - i * .52, .75], .17, .12, 0x9a8c78, .16));
  s.sub('', [0, 1.0, 1.7], [.72, .95, .75], 0x3a0505, .25, { pri: .05 });
  s.mirror(m => { s.ell('', [m * 2.7, 2.7, 0], [1.1, 1.0, 1.0], C, .5); for (let i = 0; i < 5; i++) s.cone('', [m * (.6 + i * .5), 3.2, -.3], [m * (.9 + i * .75), 4.3 + (i % 2) * .8, -.9], .17, .06, W, .15); });
  const face = (x, y, z, q, c) => { s.ell('', [x, y, z], [.42 * q, .55 * q, .3 * q], c, .2); s.mirror(m => s.sub('', [x + m * .15 * q, y + .08 * q, z + .27 * q], [.1 * q, .11 * q, .14 * q], 0x050202, .06, { pri: .03 })); s.sub('', [x, y - .26 * q, z + .27 * q], [.13 * q, .19 * q, .14 * q], 0x080202, .06, { pri: .03 }); };
  face(-1.4, 1.9, 1.35, 1, 0xa8988a); face(1.55, 1.2, 1.25, .9, 0x9a8c80); face(1.1, -.9, 1.35, .95, 0xa8988a); face(-1.1, -.6, 1.4, 1.1, 0x9c8d80); face(-.1, -1.9, 1.75, .9, 0xa8988a); face(2.0, -1.8, 1.3, .8, 0x968a7e); face(-2.0, -2.0, 1.3, .85, 0x968a7e);
  // head: stretched undertaker's face with a door for a mouth
  h.ell('', [0, .5, 0], [.85, 1.15, .9], C, .3).cone('', [0, -.3, .2], [0, -1.0, .35], .62, .5, C, .3).ell('', [0, .85, .72], [.72, .16, .22], C, .15);
  h.mirror(m => { h.sub('', [m * .33, .58, .92], [.23, .2, .4], 0x030101, .12, { pri: .06 }); h.cone('', [m * .7, .1, .4], [m * .4, -.7, .75], .16, .1, D, .15); h.cone('', [m * .5, 1.3, 0], [m * 1.5, 2.3, -.3], .2, .05, W, .18); h.cone('', [m * 1.05, 1.9, -.15], [m * 1.0, 2.7, -.2], .1, .03, W, .1); h.cone('', [m * .2, 1.5, -.1], [m * .45, 2.6, -.4], .17, .04, W, .15); });
  h.sub('', [0, -.55, .85], [.32, .52, .5], 0x0a0101, .12, { pri: .06 }); h.cone('', [0, .5, .85], [0, .12, 1.05], .1, .15, C, .1); h.sub('', [0, .1, 1.12], [.1, .08, .1], 0x080202, .05);
  for (let i = -2; i <= 2; i++) { h.cone('', [i * .12, -.08, .82], [i * .11, -.3, .86], .055, .02, 0xb7a888, .02, { pri: .06 }); h.cone('', [i * .12, -1.02, .8], [i * .11, -.8, .86], .055, .02, 0xb7a888, .02, { pri: .06 }); }
  // forearm + hand, +Y towards the fingers, +Z back of the hand
  a.cone('', [0, -3.2, 0], [0, 0, 0], .62, .36, C, .3).ell('', [.12, -2.2, .1], [.62, 1.0, .6], C, .3); for (let i = 0; i < 4; i++) a.cone('', [.1 - i * .1, -2.7 + i * .5, .3], [.5 - i * .3, -1.9 + i * .55, .75], .12, .03, W, .1);
  a.ell('', [0, .55, 0], [.68, .7, .3], C, .2);
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .34; a.cone('', [x, 1.0, .05], [x * 1.18, 1.7, .22], .17, .15, C, .08).cone('', [x * 1.18, 1.7, .22], [x * 1.25, 2.25, -.12], .145, .11, C, .05).cone('', [x * 1.25, 2.25, -.12], [x * 1.25, 2.5, -.5], .1, .02, 0x15100c, .04); }
  a.cone('', [-.55, .35, 0], [-1.05, .95, -.05], .2, .16, C, .12).cone('', [-1.05, .95, -.05], [-1.15, 1.5, -.35], .15, .03, 0x2a2018, .05);
  return { body: meshSDF(s, .1, { rough: .16, roughScale: 1.1, sharp: 10 }), head: meshSDF(h, .05, { rough: .07, roughScale: 2, sharp: 16 }), hand: meshSDF(a, .068, { rough: .07, roughScale: 2, sharp: 14 }) };
}
