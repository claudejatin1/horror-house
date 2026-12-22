// The house: rooms, walls with openings, doors, stairs, lamps, windows, mirrors.
import { THREE, G, V, rand, clamp, damp, lerp } from './core.js';
import { Kit, M } from './kit.js';
import { Prop } from './props.js';
import { Reflector } from '../vendor/Reflector.js';
import { sharedU } from './render.js';
import { canvasTex } from './textures.js';

const T = .1; // half wall thickness
export class Room {
  constructor(name, x0, z0, x1, z1, y0, h, o = {}) { Object.assign(this, { name, x0, z0, x1, z1, y0, y1: y0 + h, h, o }); this.links = []; this.ops = []; this.group = new THREE.Group(); this.kit = new Kit(); this.reverb = o.reverb ?? .3; this.tone = o.tone; G.scene.add(this.group); this.cx = (x0 + x1) / 2; this.cz = (z0 + z1) / 2; }
  has(p, m = 0) { return p.x > this.x0 - m && p.x < this.x1 + m && p.z > this.z0 - m && p.z < this.z1 + m && p.y > this.y0 - .45 && p.y < this.y1 + .3; }
}
export class Lamp {
  constructor(room, x, y, z, color, power, o = {}) {
    Object.assign(this, { room, base: V(x, y, z), pos: V(x, y, z), color: new THREE.Color(color), power, range: o.range || 11, on: o.on ?? true, flick: o.flick || 0, swing: o.swing || 0, priority: o.priority || 0, name: o.name, level: 0, target: 1, noise: 0, kill: 0 });
    this.mats = []; this.fire = o.fire; if (o.halo !== 0) { const s = this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .3, fog: false })); s.scale.setScalar(o.halo || 1.3); s.position.copy(this.pos); room.group.add(s); }
    G.world.lamps.push(this);
  }
  glow(mesh, k = 1) { const m = new THREE.MeshBasicMaterial({ color: this.color }); mesh.material = m; mesh.castShadow = false; this.mats.push([m, k]); this.room.group.add(mesh); this.follow = mesh; return this; }
  dip(s) { this.kill = Math.max(this.kill, s); }
  update(dt) {
    let t = this.on ? 1 : 0; this.kill = Math.max(0, this.kill - dt); if (this.kill > 0) t *= Math.random() > .72 ? .8 : 0;
    if (this.flick && t) { this.noise -= dt; if (this.noise < 0) { this.bad = Math.random() < this.flick; this.noise = this.bad ? rand(.03, .16) : rand(.3, 4); } if (this.bad) t *= Math.random() > .5 ? .15 : .75; }
    if (this.fire && t) t *= .75 + .25 * Math.sin(G.time * 11 + this.base.x) * Math.sin(G.time * 7.3) + .12 * Math.sin(G.time * 23);
    this.target = t; this.level = damp(this.level, t, 28, dt);
    if (this.swing) { const a = Math.sin(G.time * 1.7 + this.base.z) * this.swing; this.pos.set(this.base.x + a, this.base.y + Math.abs(a) * .12, this.base.z + a * .4); if (this.halo) this.halo.position.copy(this.pos); if (this.follow) this.follow.position.copy(this.pos); }
    if (this.halo) this.halo.material.opacity = this.level * .32; for (const [m, k] of this.mats) m.color.copy(this.color).multiplyScalar(k * (.02 + this.level * 2.2));
  }
}
let _halo; const haloTex = () => _halo ??= canvasTex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.18, 'rgba(255,255,255,.32)'); g.addColorStop(.5, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
export { haloTex };

export class Door {
  constructor(op, o) {
    this.op = op; this.rooms = op.rooms; const w = op.w - .06, h = op.h - .03; this.locked = !!o.locked; this.lockMsg = o.lockMsg; this.key = o.key; this.hp = o.hp ?? 60; this.angle = 0; this.target = 0; this.name = o.name || 'door'; this.sealed = false; this.broken = false; this.strong = o.strong;
    const k = new Kit(), c = o.color ?? 0x9a7354; k.box('wood', w, h, .05, w / 2, h / 2, 0, { c, long: 'y' }); for (const s of [-1, 1]) { for (const [y, q] of [[h * .27, h * .36], [h * .72, h * .4]]) for (const x of [.28, .72]) k.box('wood', w * .34, q, .016, w * x, y, s * .028, { c: 0x7c5c42, b: .012, long: 'y', off: x }); k.sph('metal', .032, w - .08, 1.0, s * .065, { c: 0xb99a55 }).box('metal', .05, .16, .008, w - .08, .98, s * .03, { c: 0xb99a55 }); }
    if (o.boards) for (let i = 0; i < 3; i++) k.box('oldwood', w + .3, .16, .03, w / 2, .7 + i * .5, .06, { rz: (i - 1) * .16 });
    this.pivot = new THREE.Group(); this.pivot.add(this.mesh = k.mesh()); this.pivot.position.set(op.axis === 'x' ? op.c - w / 2 : op.at, op.y, op.axis === 'x' ? op.at : op.c - w / 2); this.baseRot = op.axis === 'x' ? 0 : -Math.PI / 2; this.pivot.rotation.y = this.baseRot; op.rooms[0].group.parent.add(this.pivot);
    this.center = V(op.axis === 'x' ? op.c : op.at, op.y + 1.1, op.axis === 'x' ? op.at : op.c); op.door = this; G.world.doors.push(this); this.block();
  }
  block() { this.unblock(); const o = this.op, a = .06; this.box = o.axis === 'x' ? G.phys.box(o.c - o.w / 2, o.y, o.at - a, o.c + o.w / 2, o.y + o.h, o.at + a, 'door', this) : G.phys.box(o.at - a, o.y, o.c - o.w / 2, o.at + a, o.y + o.h, o.c + o.w / 2, 'door', this); }
  unblock() { if (this.box) { G.phys.remove(this.box); this.box = null; } }
  get isOpen() { return this.broken || Math.abs(this.angle) > .08; }
  open(from, slow = 1) { if (this.broken || this.sealed) return; const o = this.op, s = from ? (o.axis === 'x' ? from.z > o.at : from.x > o.at) : true; this.target = (s ? 1 : -1) * 1.75 * (o.axis === 'x' ? 1 : -1); this.speed = 3.2 * slow; this.unblock(); G.audio.creak(this.center, slow < 1 ? 1.6 : .8); }
  close(slam) { if (this.broken || !this.target && !this.angle) return; this.target = 0; this.speed = slam ? 16 : 3; this.slam = slam; if (!slam) G.audio.creak(this.center, .7); }
  toggle(from) { if (this.sealed) { G.say('sealed'); G.audio.thud(this.center, .4, 'wood'); return; } if (this.locked) { if (this.key && G.player.keys.has(this.key)) { this.locked = false; G.audio.key(this.center); this.open(from); G.ui.toast('Unlocked with the ' + this.key); } else { G.audio.rattle(this.center); this.rattle = .35; if (this.lockMsg) G.sayText(this.lockMsg, 3); else G.say('locked'); } return; } if (this.target) this.close(); else this.open(from); }
  punched(dmg, dir) { if (this.broken) return false; if (this.sealed) { G.audio.barrier(this.center, .4); return true; } if (this.strong && !G.player.rage) { G.audio.thud(this.center, 1, 'wood'); G.say('needrage'); this.rattle = .3; return true; } this.hp -= dmg; this.rattle = .35; G.fx.chips(this.center, 0x8a6a4a, 10, dir); if (this.hp <= 0) this.smash(dir); else G.audio.thud(this.center, .9, 'wood'); return true; }
  smash(dir) { this.broken = true; this.unblock(); this.pivot.visible = false; const o = this.op; G.fx.debris(this.center, V(o.axis === 'x' ? o.w / 2 : .05, o.h / 2, o.axis === 'x' ? .05 : o.w / 2), 'wood', dir.clone().multiplyScalar(9), 22); G.fx.puff(this.center, 0xa08a68, 16, 1.2); G.audio.smash(this.center, 'wood', 1.4); G.player.shake(.6); G.stats.doors++; this.onBreak?.(); }
  seal(v) { this.sealed = v; if (v && !this.broken) { this.close(true); } }
  update(dt) {
    const p = this.angle; if (this.angle !== this.target) { const d = this.target - this.angle, s = (this.speed || 3) * dt; this.angle = Math.abs(d) < s ? this.target : this.angle + Math.sign(d) * s; if (this.angle === 0 && p !== 0) { this.block(); if (this.slam) { G.audio.slam(this.center); G.player.shake(.25); this.slam = false; } else G.audio.thud(this.center, .3, 'wood'); } }
    this.rattle = Math.max(0, (this.rattle || 0) - dt); this.pivot.rotation.y = this.baseRot + this.angle + (this.rattle > 0 ? Math.sin(G.time * 70) * .035 * this.rattle * 3 : 0);
  }
}

// Red membrane the ghosts stretch across openings. Only rage breaks it.
export class Barrier {
  constructor(op, o = {}) {
    this.op = op; this.on = false; this.hp = 100; this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: sharedU.uTime, n: sharedU.uNoise, k: { value: 0 }, hit: { value: 0 }, asp: { value: op.w / op.h } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: 'varying vec2 u; uniform sampler2D n; uniform float t, k, hit, asp; void main(){ vec2 p = u * vec2( asp, 1. ); float a = texture2D( n, p * .5 + vec2( t * .02, t * .05 ) ).g, b = texture2D( n, p * .9 - vec2( t * .04, 0. ) ).g; float v = smoothstep( .09, 0., abs( a - .5 ) ) + smoothstep( .07, 0., abs( b - .5 ) ) * .7; float e = pow( max( abs( u.x - .5 ), abs( u.y - .5 ) ) * 2., 5. ); vec3 c = vec3( 1., .07, .04 ) * ( v * .75 + e * .7 + .07 ) + vec3( 1., .5, .3 ) * hit; gl_FragColor = vec4( c * k * ( .8 + .2 * sin( t * 6. ) ), 1. ); }' });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(op.w, op.h), this.mat); this.mesh.position.set(op.axis === 'x' ? op.c : op.at + (o.off || 0), op.y + op.h / 2, op.axis === 'x' ? op.at + (o.off || 0) : op.c); if (op.axis === 'z') this.mesh.rotation.y = Math.PI / 2; this.mesh.visible = false; G.scene.add(this.mesh); this.center = this.mesh.position; op.barrier = this; G.world.barriers.push(this);
  }
  set(on) { if (on === this.on) return; this.on = on; const o = this.op, a = .12; if (this.box) { G.phys.remove(this.box); this.box = null; } if (on) { this.hp = 100; this.mesh.visible = true; this.box = o.axis === 'x' ? G.phys.box(o.c - o.w / 2, o.y, o.at - a, o.c + o.w / 2, o.y + o.h, o.at + a, 'barrier', this) : G.phys.box(o.at - a, o.y, o.c - o.w / 2, o.at + a, o.y + o.h, o.c + o.w / 2, 'barrier', this); G.audio.barrier(this.center, 1); } }
  punched(d) { if (!this.on) return false; this.mat.uniforms.hit.value = 1; if (!this.breakable) { G.audio.barrier(this.center, .5); return true; } if (G.player.rage) { this.hp -= d; if (this.hp <= 0) { this.set(false); this.mat.uniforms.k.value = 0; G.fx.burst(this.center, 0xff3018, 60, 9); G.audio.barrierBreak(this.center); G.player.shake(1); G.say('barrierdown'); this.onBreak?.(); } else G.audio.barrier(this.center, 1); } else { G.audio.barrier(this.center, .6); G.player.addRage(G.player.abil.rage ? 34 : 0); G.say(G.player.abil.rage ? 'barrierrage' : 'barriernorage'); } return true; }
  update(dt) { const u = this.mat.uniforms; u.k.value = damp(u.k.value, this.on ? 1 : 0, 5, dt); u.hit.value *= Math.exp(-6 * dt); if (!this.on && u.k.value < .02) this.mesh.visible = false; }
}

class Mirror { // real planar reflection that can show things that are not there
  constructor(room, w, h, x, y, z, ry) {
    const sh = { ...Reflector.ReflectorShader, uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uN: { value: null }, crackd: { value: 0 }, uTint: { value: 0 } }, vertexShader: 'uniform mat4 textureMatrix; varying vec4 vU; varying vec2 vV; void main(){ vV = uv; vU = textureMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'uniform sampler2D tDiffuse, uN; uniform float crackd, uTint; varying vec4 vU; varying vec2 vV; void main(){ vec4 n = texture2D( uN, vV * .7 ), n2 = texture2D( uN, vV * 2.3 ); vec4 q = vU; q.xy += ( n.gb - .5 ) * .012 * q.w; vec3 c = texture2DProj( tDiffuse, q ).rgb * vec3( .78, .84, .8 ); float e = min( min( vV.x, 1. - vV.x ), min( vV.y, 1. - vV.y ) ); float d = smoothstep( .16, .0, e + ( n2.r - .5 ) * .2 ); c = mix( c, vec3( .035, .03, .022 ), d * .85 + n.r * .12 ); c = mix( c, c * vec3( 1.6, .4, .35 ), uTint ); gl_FragColor = vec4( c, 1. ); }' };
    const m = this.mesh = new Reflector(new THREE.PlaneGeometry(w, h), { textureWidth: 512, textureHeight: Math.round(512 * h / w), clipBias: .003, shader: sh, multisample: 0 }); m.material.uniforms.uN.value = sharedU.uNoise.value; m.position.set(x, y, z); m.rotation.y = ry; room.group.add(m); this.room = room; this.n = V(Math.sin(ry), 0, Math.cos(ry)); this.pos = V(x, y, z); this.w = w; this.h = h; G.world.mirrors.push(this);
    const orig = m.onBeforeRender, rc = m.getReflectionCamera; m.getReflectionCamera = c => { const q = rc.call(m, c); q.layers.set(0); q.layers.enable(2); q.layers.enable(3); return q; }; m.onBeforeRender = (r, s, c) => { if (c !== G.camera) return; G.brick?.forMirror(true); orig.call(m, r, s, c); G.brick?.forMirror(false); };
  }
  smash() { if (this.broken) return; this.broken = true; this.mesh.visible = false; G.fx.debris(this.pos, V(Math.abs(this.n.z) * this.w / 2 + .02, this.h / 2, Math.abs(this.n.x) * this.w / 2 + .02), 'glass', this.n.clone().multiplyScalar(5), 34); G.audio.smash(this.pos, 'glass', 1.4); this.onBreak?.(); }
}

export class World {
  constructor() { this.rooms = {}; this.ops = []; this.lamps = []; this.doors = []; this.barriers = []; this.mirrors = []; this.props = []; this.inter = []; this.visible = new Set(); this.anim = []; this.windows = []; }
  room(name, ...a) { return this.rooms[name] = new Room(name, ...a); }
  at(p) { let b = null; for (const n in this.rooms) { const r = this.rooms[n]; if (r.has(p) && (!b || r.y0 > b.y0)) b = r; } return b; }
  // opening between two rooms that share a wall
  link(a, b, c, w, o = {}) {
    a = this.rooms[a]; b = this.rooms[b]; const ax = Math.abs(a.x1 - b.x0) < .3 || Math.abs(b.x1 - a.x0) < .3, at = ax ? (Math.abs(a.x1 - b.x0) < .3 ? (a.x1 + b.x0) / 2 : (b.x1 + a.x0) / 2) : (Math.abs(a.z1 - b.z0) < .3 ? (a.z1 + b.z0) / 2 : (b.z1 + a.z0) / 2);
    const op = { axis: ax ? 'z' : 'x', at, c, w, y: o.y ?? Math.max(a.y0, b.y0), h: o.h || 2.25, sill: 0, rooms: [a, b], o }; this.ops.push(op); a.ops.push(op); b.ops.push(op); a.links.push(op); b.links.push(op);
    const k = new Kit(), z = o.frame ?? 0x7a5a42, q = .11; const put = (l, h2, u, y) => op.axis === 'x' ? k.box('wood', l, h2, .3, u, y, at, { c: z, long: h2 > l ? 'y' : '' }) : k.box('wood', .3, h2, l, at, y, u, { c: z, long: h2 > l ? 'y' : '' });
    put(q, op.h + q, c - w / 2 - q / 2 + .02, op.y + (op.h + q) / 2); put(q, op.h + q, c + w / 2 + q / 2 - .02, op.y + (op.h + q) / 2); put(w + q * 2, q, c, op.y + op.h + q / 2 - .02); if (op.axis === 'x') k.box('wood', w, .02, .3, c, op.y + .004, at, { c: z }); else k.box('wood', .3, .02, w, at, op.y + .004, c, { c: z });
    G.scene.add(op.mesh = k.mesh());
    new Barrier(op); if (o.door) new Door(op, o.door === true ? {} : o.door); return op;
  }
  stairLink(a, b, x, z, y) { const op = { stair: true, axis: 'x', at: z, c: x, w: 1.2, y, h: 3, rooms: [this.rooms[a], this.rooms[b]] }; op.rooms.forEach(r => r.links.push(op)); }
  window(room, side, c, w, y0, y1) { const r = this.rooms[room], ax = side === 'n' || side === 's', at = side === 'n' ? r.z0 - T : side === 's' ? r.z1 + T : side === 'w' ? r.x0 - T : r.x1 + T, s = side === 'n' || side === 'w' ? -1 : 1; r.ops.push({ axis: ax ? 'x' : 'z', at, c, w, y: r.y0 + y0, h: y1 - y0, win: true, rooms: [r] }); this.windows.push({ r, ax, at, s, c, w, y0: r.y0 + y0, y1: r.y0 + y1 }); }
  finish() { for (const n in this.rooms) this.shell(this.rooms[n]); for (const w of this.windows) this.pane(w); }
  shell(r) { // walls / floor / ceiling with holes, trim and colliders
    if (r.o.custom) return; const B = {}, P = G.phys, tone = { w: r.o.wall || 'plaster', f: r.o.floor || 'floor', c: r.o.ceil || 'ceil' };
    const quad = (tex, pts, n, uv) => { const b = B[tex] ??= { p: [], n: [], u: [], i: 0 }; const [a, c, d, e] = pts, q = [a, c, d, a, d, e]; const nn = V().subVectors(V(...c), V(...a)).cross(V().subVectors(V(...d), V(...a))); if (nn.dot(V(...n)) < 0) q.reverse(); for (const v of q) { b.p.push(...v); b.n.push(...n); b.u.push(...uv(v)); } };
    const SW = 2.6, SF = 2.3, hole = r.o.fhole, chole = r.o.chole;
    const rects = h => h ? [[r.x0, r.z0, r.x1, h[1]], [r.x0, h[3], r.x1, r.z1], [r.x0, h[1], h[0], h[3]], [h[2], h[1], r.x1, h[3]]].filter(q => q[2] - q[0] > .01 && q[3] - q[1] > .01) : [[r.x0, r.z0, r.x1, r.z1]];
    for (const [a, b, c, d] of rects(hole)) { quad(tone.f, [[a, r.y0, b], [c, r.y0, b], [c, r.y0, d], [a, r.y0, d]], [0, 1, 0], v => [v[0] / SF, v[2] / SF]); P.box(a - T, r.y0 - .2, b - T, c + T, r.y0, d + T, 'floor'); }
    if (!r.o.gable) for (const [a, b, c, d] of rects(chole)) { quad(tone.c, [[a, r.y1, b], [c, r.y1, b], [c, r.y1, d], [a, r.y1, d]], [0, -1, 0], v => [v[0] / SF, v[2] / SF]); P.box(a, r.y1, b, c, r.y1 + .1, d, 'ceil'); }
    const wh = r.o.gable ? r.o.gable : r.h, k = r.kit, wain = r.o.wain, bc = r.o.trim ?? 0x6f5340;
    for (const [axis, at, n, a0, a1] of [['x', r.z0, 1, r.x0, r.x1], ['x', r.z1, -1, r.x0, r.x1], ['z', r.x0, 1, r.z0, r.z1], ['z', r.x1, -1, r.z0, r.z1]]) {
      const ops = r.ops.filter(o => o.axis === axis && Math.abs(o.at - at) < .15).sort((p, q) => p.c - q.c), H = r.o.gable && axis === 'z' ? 0 : wh; let u = a0;
      const nor = axis === 'x' ? [0, 0, n] : [n, 0, 0], pt = (s, y) => axis === 'x' ? [s, y, at] : [at, y, s], tk = -n * T;
      const seg = (s0, s1, y0, y1) => { if (s1 - s0 < .005 || y1 - y0 < .005) return; quad(tone.w, [pt(s0, y0), pt(s1, y0), pt(s1, y1), pt(s0, y1)], nor, v => [(axis === 'x' ? v[0] : v[2]) / SW, v[1] / SW]); axis === 'x' ? P.box(s0, y0, at, s1, y1, at + tk, 'wall') : P.box(at, y0, s0, at + tk, y1, s1, 'wall'); };
      const trim = (s0, s1) => { const L = s1 - s0; if (L < .05) return; const put = (h, d, y, c, mat = 'wood') => axis === 'x' ? k.box(mat, L, h, d, (s0 + s1) / 2, y, at + n * d / 2, { c, b: .006 }) : k.box(mat, d, h, L, at + n * d / 2, y, (s0 + s1) / 2, { c, b: .006 }); if (r.o.trim !== 0) put(.15, .025, r.y0 + .075, bc); if (wain) { put(.92, .014, r.y0 + .56, 0x5e4634); put(.05, .045, r.y0 + 1.03, bc); const m = Math.max(1, Math.round(L / .6)); for (let i = 0; i <= m; i++) { const q = s0 + .04 + (L - .08) * i / m; axis === 'x' ? k.box('wood', .07, .86, .03, q, r.y0 + .58, at + n * .015, { c: bc, long: 'y' }) : k.box('wood', .03, .86, .07, at + n * .015, r.y0 + .58, q, { c: bc, long: 'y' }); } } };
      if (H) for (const o of ops) { const s0 = o.c - o.w / 2, s1 = o.c + o.w / 2; seg(u, s0, r.y0, r.y0 + H); trim(u, s0 - (o.win ? 0 : .1)); if (o.y > r.y0 + .01) { seg(s0, s1, r.y0, o.y); trim(s0, s1); } seg(s0, s1, o.y + o.h, r.y0 + H); u = s1; if (!o.win) u += 0; }
      if (H) { const last = ops.at(-1); seg(u, a1, r.y0, r.y0 + H); trim(u + (last && !last.win ? .1 : 0), a1); }
      if (r.o.crown && H) axis === 'x' ? k.box('plain', a1 - a0, .09, .07, (a0 + a1) / 2, r.y1 - .045, at + n * .035, { c: 0x6e675a, b: .03 }) : k.box('plain', .07, .09, a1 - a0, at + n * .035, r.y1 - .045, (a0 + a1) / 2, { c: 0x6e675a, b: .03 });
      if (r.o.gable && axis === 'z') { const zc = r.cz, pts = [[at, r.y0, r.z0], [at, r.y0, r.z1], [at, r.y0 + r.o.gable, r.z1], [at, r.y1, zc]], p2 = [[at, r.y0, r.z0], [at, r.y1, zc], [at, r.y1, zc], [at, r.y0 + r.o.gable, r.z0]]; quad(tone.w, pts, nor, v => [v[2] / SW, v[1] / SW]); quad(tone.w, p2, nor, v => [v[2] / SW, v[1] / SW]); P.box(at, r.y0, r.z0, at + tk, r.y1, r.z1, 'wall'); }
    }
    if (r.o.gable) { const g = r.y0 + r.o.gable, zc = r.cz, l = Math.hypot(r.z1 - zc, r.y1 - g); for (const s of [-1, 1]) { const z = s < 0 ? r.z0 : r.z1; quad(tone.c, [[r.x0, g, z], [r.x1, g, z], [r.x1, r.y1, zc], [r.x0, r.y1, zc]], [0, -(r.z1 - zc) / l, -s * (r.y1 - g) / l], v => [v[0] / SF, v[2] / SF]); P.box(r.x0, r.y0, z, r.x1, r.y1, z - s * .9, 'wall'); for (let x = r.x0 + .6; x < r.x1; x += 1.7) k.box('oldwood', .1, .16, l, x, (g + r.y1) / 2 - .09, (z + zc) / 2, { rx: s * Math.atan2(r.y1 - g, r.z1 - zc), c: 0x8a7a66 }); } P.box(r.x0, r.y1, r.z0, r.x1, r.y1 + .2, r.z1, 'ceil'); k.box('oldwood', r.x1 - r.x0, .2, .12, r.cx, r.y1 - .1, zc, { c: 0x8a7a66 }); }
    for (const t in B) { const b = B[t], g = new THREE.BufferGeometry(), n = b.p.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); const R = new Float32Array(n * 4), Y = new Float32Array(n * 2); for (let i = 0; i < n; i++) { R.set([r.x0, r.z0, r.x1, r.z1], i * 4); Y.set([r.y0, r.o.gable ? r.y1 + 3 : r.y1], i * 2); } g.setAttribute('aRoom', new THREE.BufferAttribute(R, 4)); g.setAttribute('aY', new THREE.BufferAttribute(Y, 2)); const m = new THREE.Mesh(g, M.arch[t]); m.castShadow = true; m.receiveShadow = true; r.group.add(m); (r.arch ??= []).push(m); }
    const km = r.kit.mesh(); if (km) r.group.add(km); for (const c of r.kit.cols) P.box(...c, 'static');
  }
  pane(w) { // stormy night behind dirty glass
    this.wmat ??= new THREE.ShaderMaterial({ uniforms: { t: sharedU.uTime, n: sharedU.uNoise, L: { value: 0 } }, vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u = uv; w = ( modelMatrix * vec4( position, 1. ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1. ); }', fragmentShader: `varying vec2 u; varying vec3 w; uniform sampler2D n; uniform float t, L; void main(){ vec3 d = normalize( w - cameraPosition ); vec2 s = vec2( ( w.x + w.z ) * 1.4 + d.x + d.z, w.y * .35 ); float r = 0.; for ( int i = 0; i < 2; i++ ) { float f = float( i ); vec2 q = s * vec2( 1.3 + f, 1. ) + vec2( f * .37, t * ( .22 + .13 * f ) ); r += smoothstep( .68, .84, texture2D( n, q ).r ) * .5; } float tree = smoothstep( .45, .6, texture2D( n, vec2( ( d.x + d.z ) * .4, d.y * .6 ) + .1 ).r + ( .15 - d.y ) * .5 ); float cl = texture2D( n, d.xz * .3 + t * .003 ).r; vec3 c = mix( vec3( .018, .03, .055 ) + cl * .035, vec3( .003 ), tree ); c += vec3( .05, .07, .1 ) * r; c += L * vec3( .75, .85, 1.1 ) * ( 1. - tree * .92 ) * ( .5 + cl ); gl_FragColor = vec4( c * ( .75 + .5 * texture2D( n, u ).b ), 1. ); }` });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w.w, w.y1 - w.y0), this.wmat), y = (w.y0 + w.y1) / 2; m.position.set(w.ax ? w.c : w.at + w.s * .02, y, w.ax ? w.at + w.s * .02 : w.c); m.rotation.y = w.ax ? (w.s > 0 ? Math.PI : 0) : (w.s > 0 ? -Math.PI / 2 : Math.PI / 2); w.r.group.add(m);
    const k = new Kit(), h = w.y1 - w.y0, c = 0x6f5c4a; k.at(m.position.x, w.y0, m.position.z, m.rotation.y, q => { for (const s of [-1, 1]) { q.box('wood', .1, h + .16, .16, s * (w.w / 2 + .03), h / 2, .1, { c, long: 'y' }).box('fabric', w.w * .3, h + .35, .05, s * w.w * .47, h / 2 - .02, .24, { c: w.r.o.curtain ?? 0x4a2420, b: .02 }); for (let i = 0; i < 3; i++) q.cyl('fabric', .035, .045, h + .33, s * (w.w * .36 + i * .1), h / 2 - .02, .26, { c: w.r.o.curtain ?? 0x4a2420, n: 8 }); } q.box('wood', w.w + .16, .1, .16, 0, h + .04, .1, { c }).box('wood', w.w + .3, .05, .26, 0, -.03, .14, { c }).box('wood', .035, h, .04, 0, h / 2, .04, { c }).box('wood', w.w, .035, .04, 0, h * .55, .04, { c }).cyl('metal', .015, .015, w.w * 1.5, 0, h + .17, .25, { rz: 1.571 }); }); const km = k.mesh(); w.r.group.add(km);
    new Lamp(w.r, m.position.x - (w.ax ? 0 : w.s * .7), y + .2, m.position.z - (w.ax ? w.s * .7 : 0), 0x5f86c8, 1.5, { halo: 0, name: 'moon', range: 6 });
  }
  mkDoor(op, o) { return new Door(op, o); }
  mkBarrier(op) { return new Barrier(op); }
  mirror(r, ...a) { return new Mirror(this.rooms[r], ...a); }
  prop(name, room, x, z, ry = 0, o = {}) { const r = this.rooms[room]; const p = new Prop(name, r, x, r.y0 + (o.y || 0), z, ry, o); p.id = o.id; return p; }
  use(pos, label, fn, o = {}) { const i = { pos, label, fn, r: o.r || .45, on: o.on ?? true, once: o.once, hold: o.hold, id: o.id }; this.inter.push(i); return i; }
  drop(i) { const k = this.inter.indexOf(i); if (k >= 0) this.inter.splice(k, 1); }
  lamp(room, ...a) { return new Lamp(this.rooms[room], ...a); }
  lightsIn(room) { return this.lamps.filter(l => l.room === room && l.name !== 'moon'); }
  flicker(room, s = 1) { for (const l of this.lamps) if ((!room || l.room === room) && l.name !== 'moon') l.dip(s * rand(.6, 1.2)); }
  // rooms reachable through open doorways are the only ones drawn
  updateVisible(p) {
    const cur = this.at(p) || this.last; if (!cur) return; this.last = cur; const v = this.visible; v.clear(); let f = [cur]; v.add(cur); for (let d = 0; d < 4 && f.length; d++) { const n = []; for (const r of f) for (const o of r.links) { if (o.door && !o.door.isOpen) continue; for (const q of o.rooms) if (!v.has(q)) { v.add(q); n.push(q); } } f = n; }
    for (const n in this.rooms) { const r = this.rooms[n]; r.group.visible = v.has(r); }
    for (const o of this.ops) if (o.mesh) o.mesh.visible = o.rooms.some(r => v.has(r)); for (const p2 of this.props) p2.mesh.visible = v.has(p2.room) || !p2.asleep; for (const d of this.doors) d.pivot.visible = !d.broken && d.rooms.some(r => v.has(r));
    return cur;
  }
  update(dt) {
    for (const d of this.doors) d.update(dt); for (const b of this.barriers) b.update(dt); for (let i = this.props.length - 1; i >= 0; i--) { const p = this.props[i]; p.update(dt); if (!p.asleep) { const r = this.at(p.pos); if (r) p.room = r; } } for (const a of this.anim) a(dt);
  }
  pathDoor(a, b) { // next opening on the way from room a to room b (BFS)
    if (a === b) return null; const from = new Map([[a, null]]), q = [a]; while (q.length) { const r = q.shift(); for (const o of r.links) for (const n of o.rooms) if (!from.has(n)) { from.set(n, [r, o]); if (n === b) { let c = n, s; while (from.get(c)) { s = from.get(c)[1]; c = from.get(c)[0]; } return s; } q.push(n); } } return null;
  }
}
