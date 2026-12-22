// Lightweight AABB world: static boxes in a hash grid, capsule-ish bodies, rays.
import { V } from './core.js';

const CELL = 2, key = (x, z) => (x + 512) * 2048 + (z + 512);
export class Physics {
  constructor() { this.grid = new Map(); this.dyn = new Set(); this.stamp = 0; this.near = []; }
  box(x0, y0, z0, x1, y1, z1, tag = 'wall', ref = null) {
    const b = { x0: Math.min(x0, x1), y0: Math.min(y0, y1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), z1: Math.max(z0, z1), tag, ref, on: true, s: 0 };
    this.each(b, k => { let c = this.grid.get(k); if (!c) this.grid.set(k, c = []); c.push(b); }); return b;
  }
  remove(b) { b.on = false; this.each(b, k => { const c = this.grid.get(k), i = c ? c.indexOf(b) : -1; if (i >= 0) c.splice(i, 1); }); }
  each(b, f) { for (let x = Math.floor(b.x0 / CELL); x <= Math.floor(b.x1 / CELL); x++) for (let z = Math.floor(b.z0 / CELL); z <= Math.floor(b.z1 / CELL); z++) f(key(x, z)); }
  query(x0, z0, x1, z1) {
    const o = this.near; o.length = 0; this.stamp++;
    for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++) for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++) { const c = this.grid.get(key(x, z)); if (c) for (const b of c) if (b.s !== this.stamp) { b.s = this.stamp; if (b.on) o.push(b); } }
    return o;
  }
  // body: {pos (feet), vel, r, h, step, ghost?} -> sets onGround, hit
  move(b, dt, gravity = 18) {
    const sp = Math.hypot(b.vel.x, b.vel.y, b.vel.z) * dt, n = Math.min(12, Math.max(1, Math.ceil(sp / .22))), d = dt / n, p = b.pos, v = b.vel; b.hit = null; const wasG = b.onGround;
    for (let k = 0; k < n; k++) {
      v.y -= gravity * d; p.x += v.x * d; p.z += v.z * d; const st = b.onGround ? (b.step ?? .38) : .12;
      const near = this.query(p.x - b.r - .1, p.z - b.r - .1, p.x + b.r + .1, p.z + b.r + .1);
      for (const q of near) {
        if (q.y1 <= p.y + st || q.y0 >= p.y + b.h || q.tag === 'phantom' && b.phase || b.ignore === q.ref && q.ref) continue;
        const cx = Math.max(q.x0, Math.min(p.x, q.x1)), cz = Math.max(q.z0, Math.min(p.z, q.z1)); let dx = p.x - cx, dz = p.z - cz, dd = dx * dx + dz * dz;
        if (dd >= b.r * b.r) continue; let nx, nz, pen;
        if (dd > 1e-8) { dd = Math.sqrt(dd); nx = dx / dd; nz = dz / dd; pen = b.r - dd; }
        else { const l = p.x - q.x0, r = q.x1 - p.x, f = p.z - q.z0, g = q.z1 - p.z, m = Math.min(l, r, f, g); nx = m === l ? -1 : m === r ? 1 : 0; nz = nx ? 0 : m === f ? -1 : 1; pen = m + b.r; }
        p.x += nx * pen; p.z += nz * pen; const vn = v.x * nx + v.z * nz;
        if (vn < 0) { if (!b.hit || -vn > b.hit.speed) b.hit = { speed: -vn, nx, nz, box: q }; const e = b.bounce || 0; v.x -= nx * vn * (1 + e); v.z -= nz * vn * (1 + e); }
      }
      p.y += v.y * d; let g = -1e9, gb = null; const rr = b.r * .75;
      for (const q of this.query(p.x - rr, p.z - rr, p.x + rr, p.z + rr)) {
        if (b.ignore === q.ref && q.ref) continue; const cx = Math.max(q.x0, Math.min(p.x, q.x1)), cz = Math.max(q.z0, Math.min(p.z, q.z1)); if ((p.x - cx) ** 2 + (p.z - cz) ** 2 > rr * rr) continue;
        if (q.y1 <= p.y + st + .02 && q.y1 > g) { g = q.y1; gb = q; } else if (v.y > 0 && q.y0 > p.y + b.h * .6 && q.y0 < p.y + b.h) { p.y = q.y0 - b.h; v.y = 0; }
      }
      if (p.y <= g + (wasG && v.y <= 0 ? .22 : 0)) { b.fall = b.onGround ? 0 : -v.y; p.y = g; if (v.y < 0) v.y = 0; b.onGround = true; b.ground = gb; } else b.onGround = false;
    }
    return b;
  }
  ray(o, d, max = 50, filter) { // -> {t, box, n, p} | null
    let best = null, bt = max; const ex = o.x + d.x * max, ez = o.z + d.z * max;
    for (const q of this.query(Math.min(o.x, ex), Math.min(o.z, ez), Math.max(o.x, ex), Math.max(o.z, ez))) {
      if (filter && !filter(q)) continue; let t0 = 0, t1 = bt, ax = -1, sg = 0, ok = true;
      for (let a = 0; a < 3; a++) {
        const oo = a === 0 ? o.x : a === 1 ? o.y : o.z, dd = a === 0 ? d.x : a === 1 ? d.y : d.z, lo = a === 0 ? q.x0 : a === 1 ? q.y0 : q.z0, hi = a === 0 ? q.x1 : a === 1 ? q.y1 : q.z1;
        if (Math.abs(dd) < 1e-9) { if (oo < lo || oo > hi) { ok = false; break; } continue; }
        let a0 = (lo - oo) / dd, a1 = (hi - oo) / dd, s = -1; if (a0 > a1) { const t = a0; a0 = a1; a1 = t; s = 1; } if (a0 > t0) { t0 = a0; ax = a; sg = s; } if (a1 < t1) t1 = a1; if (t0 > t1) { ok = false; break; }
      }
      if (ok && ax >= 0 && t0 < bt) { bt = t0; best = { t: t0, box: q, n: V(ax === 0 ? sg : 0, ax === 1 ? sg : 0, ax === 2 ? sg : 0) }; }
    }
    if (best) best.p = V(o.x + d.x * bt, o.y + d.y * bt, o.z + d.z * bt); return best;
  }
  sight(a, b) { const d = b.clone().sub(a), l = d.length(); if (l < .01) return true; d.divideScalar(l); return !this.ray(a, d, l, q => q.tag === 'wall' || q.tag === 'door'); }
}
