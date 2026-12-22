// Movable, throwable, breakable furniture.
import { THREE, G, V, rand, clamp } from './core.js';
import { Kit } from './kit.js';
import { F } from './furniture.js';

const cache = {};
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = V(), _w = V();
export class Prop {
  constructor(name, room, x, y, z, ry = 0, o = {}) {
    const k = new Kit(); F[name](k, ...(o.args || [])); const m = this.mesh = k.mesh(); m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox, c = bb.getCenter(V());
    m.geometry.translate(-c.x, -c.y, -c.z); this.half = bb.getSize(V()).multiplyScalar(.5); if (o.shrink) this.half.multiplyScalar(o.shrink);
    this.name = name; this.room = room; this.mass = o.mass ?? clamp(this.half.x * this.half.y * this.half.z * 60, 1, 14); this.kind = o.kind || 'wood'; this.hp = o.hp ?? 20 + this.mass * 6; this.maxhp = this.hp;
    this.pos = m.position; this.quat = m.quaternion; this.pos.set(x, y + c.y, z); this.quat.setFromAxisAngle(V(0, 1, 0), ry); this.vel = V(); this.ang = V(); this.r = Math.max(.12, Math.min(this.half.x, this.half.y, this.half.z)); this.home = this.pos.clone(); this.homeQ = this.quat.clone(); this.o = o;
    this.asleep = true; this.held = false; this.poss = null; this.dead = false; this.thrown = 0; G.scene.add(m); G.world.props.push(this); this.solid();
  }
  aabb() { // world half-extents of the oriented box
    const e = _m.makeRotationFromQuaternion(this.quat).elements, h = this.half; return [Math.abs(e[0]) * h.x + Math.abs(e[4]) * h.y + Math.abs(e[8]) * h.z, Math.abs(e[1]) * h.x + Math.abs(e[5]) * h.y + Math.abs(e[9]) * h.z, Math.abs(e[2]) * h.x + Math.abs(e[6]) * h.y + Math.abs(e[10]) * h.z];
  }
  solid() { this.unsolid(); if (this.o.nocol) return; const [a, b, c] = this.aabb(), p = this.pos, f = .92; this.box = G.phys.box(p.x - a * f, p.y - b, p.z - c * f, p.x + a * f, p.y + b, p.z + c * f, 'prop', this); }
  unsolid() { if (this.box) { G.phys.remove(this.box); this.box = null; } }
  wake() { this.asleep = false; this.unsolid(); this.settle = 0; }
  push(v, spin = 1) { this.wake(); this.vel.add(v); this.ang.add(_v.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(spin * v.length() * .5 / Math.sqrt(this.mass))); }
  hurt(d, dir) { if (this.dead) return; this.hp -= d; if (this.hp <= 0) this.shatter(dir); else G.fx.puff(this.pos, 0xb09a78, 5, .4); }
  shatter(dir) {
    if (this.dead) return; this.dead = true; this.unsolid(); G.scene.remove(this.mesh); this.mesh.geometry.dispose(); const w = G.world.props, i = w.indexOf(this); if (i >= 0) w.splice(i, 1);
    G.fx.debris(this.pos, this.half, this.kind, dir || this.vel, 10 + this.mass * 2); G.fx.puff(this.pos, 0x9a8a70, 10, .9); G.audio.smash(this.pos, this.kind, clamp(this.mass / 8, .4, 1.4)); if (this.poss) this.poss.evict?.(this); this.onBreak?.(); G.stats && G.stats.broken++;
  }
  reset() { if (this.dead) return; this.pos.copy(this.home); this.quat.copy(this.homeQ); this.vel.set(0, 0, 0); this.ang.set(0, 0, 0); this.asleep = true; this.held = false; this.solid(); }
  update(dt) {
    if (this.asleep || this.held || this.dead) return; const p = this.pos, v = this.vel, r = this.r;
    if (this.poss) { p.addScaledVector(v, dt); this.spin(dt); return; } // driven by a ghost
    this.thrown = Math.max(0, this.thrown - dt); v.y -= 17 * dt; const sp = v.length(), n = Math.min(10, Math.max(1, Math.ceil(sp * dt / (r * .8)))), d = dt / n; let hitS = 0, hitN = null, ground = false;
    for (let i = 0; i < n; i++) {
      p.addScaledVector(v, d); const [ax, ay, az] = this.aabb(), rx = Math.min(ax, r * 1.6), rz = Math.min(az, r * 1.6);
      for (const q of G.phys.query(p.x - ax, p.z - az, p.x + ax, p.z + az)) {
        if (q.ref === this || q.tag === 'phantom') continue; const ox = Math.min(p.x + rx, q.x1) - Math.max(p.x - rx, q.x0), oy = Math.min(p.y + ay, q.y1) - Math.max(p.y - ay, q.y0), oz = Math.min(p.z + rz, q.z1) - Math.max(p.z - rz, q.z0);
        if (ox <= 0 || oy <= 0 || oz <= 0) continue; let nx = 0, ny = 0, nz = 0, pen;
        if (oy <= ox && oy <= oz || (p.y > q.y1 && v.y < 0)) { ny = p.y > (q.y0 + q.y1) / 2 ? 1 : -1; pen = oy; } else if (ox < oz) { nx = p.x > (q.x0 + q.x1) / 2 ? 1 : -1; pen = ox; } else { nz = p.z > (q.z0 + q.z1) / 2 ? 1 : -1; pen = oz; }
        p.x += nx * pen; p.y += ny * pen; p.z += nz * pen; const vn = v.x * nx + v.y * ny + v.z * nz; if (ny > 0) ground = true;
        if (vn < 0) { if (-vn > hitS) { hitS = -vn; hitN = [nx, ny, nz]; } const e = .22; v.x -= nx * vn * (1 + e); v.y -= ny * vn * (1 + e); v.z -= nz * vn * (1 + e); if (ny > 0 && Math.abs(v.y) < .8) v.y = 0; if (q.ref instanceof Prop && q.ref.asleep && -vn > 3) q.ref.push(_w.set(-nx, .2, -nz).multiplyScalar(-vn * .4 * Math.min(1, this.mass / q.ref.mass))); }
      }
      if (p.y < -90) { this.shatter(); return; }
    }
    if (this.thrown > 0) this.hitThings();
    if (this.dead) return;
    if (hitS > 2) { G.audio.thud(p, clamp(hitS / 12), this.kind); if (hitS > 5) { this.hurt(hitS * hitS * .55 * (this.thrown > 0 ? 1.4 : 1)); if (this.dead) return; if (hitN && !hitN[1] && hitS > 9) G.fx.crack(p.clone().sub(_v.set(...hitN).multiplyScalar(r)), V(...hitN), .5); } this.ang.multiplyScalar(.6); }
    this.spin(dt);
    if (ground) { v.x *= Math.exp(-5 * dt); v.z *= Math.exp(-5 * dt); this.ang.multiplyScalar(Math.exp(-6 * dt)); if (sp < 1.6) { this.upright(dt); this.settle += dt; if (this.settle > .7) { this.asleep = true; this.ang.set(0, 0, 0); v.set(0, 0, 0); this.solid(); } } else this.settle = 0; }
  }
  spin(dt) { const a = this.ang.length(); if (a > .01) this.quat.premultiply(_q.setFromAxisAngle(_v.copy(this.ang).divideScalar(a), a * dt)); }
  upright(dt) { // roll onto the nearest flat side
    let best = null, bd = 0; for (const a of AX) { const d = _v.copy(a).applyQuaternion(this.quat).y; if (d > bd) { bd = d; best = a; } } if (!best) return; _v.copy(best).applyQuaternion(this.quat); _q.setFromUnitVectors(_v, UP); _q2.copy(_q).multiply(this.quat); this.quat.slerp(_q2, 1 - Math.exp(-10 * dt));
  }
  hitThings() {
    const sp = this.vel.length(); if (sp < 4) return; const reach = Math.max(this.half.x, this.half.y, this.half.z) * .7 + .35;
    if (this.owner === 'player') for (const g of G.ghosts) { if (!g.hittable || this.lastHit === g) continue; const c = g.center(_w); if (c.distanceTo(this.pos) < reach + g.rad) { this.lastHit = g; g.damage(14 + this.mass * 3.2, _v.copy(this.vel).multiplyScalar(.8 + this.mass * .03), 'prop'); this.vel.multiplyScalar(.35); this.hurt(30); if (this.dead) return; } }
    else if (this.owner && this.lastHit !== G.player) { const c = _w.copy(G.player.pos); c.y += 1.1; if (c.distanceTo(this.pos) < reach + .4) { this.lastHit = G.player; G.player.damage(7 + this.mass * 1.1, this.pos, 'furniture'); this.vel.multiplyScalar(-.3); this.hurt(60); } }
  }
}
const _m = new THREE.Matrix4(), UP = V(0, 1, 0), AX = [V(1, 0, 0), V(-1, 0, 0), V(0, 1, 0), V(0, -1, 0), V(0, 0, 1), V(0, 0, -1)];
