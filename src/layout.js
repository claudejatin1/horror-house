// Floor plan and set dressing for 13 Mourning Lane.
import { THREE, G, V, rand, mulberry } from './core.js';
import { World, Lamp, haloTex } from './house.js';
import { Kit, M } from './kit.js';
import { F } from './furniture.js';
import { sharedU } from './render.js';
import { buildArena } from './boss.js';
import { canvasTex } from './textures.js';

const R = mulberry(1313), rr = (a, b) => a + R() * (b - a);
export const LONG = 208; // the corridor that isn't there: a 60 m copy of the east corridor

function stairs(k, x0, x1, zb, zt, y0, rise, n, mat, solid) {
  const run = (zt - zb) / n, h = rise / n, P = G.phys, w = x1 - x0, cx = (x0 + x1) / 2;
  for (let i = 0; i < n; i++) { const y = y0 + (i + 1) * h, z = zb + (i + .5) * run, a = Math.abs(run); k.box(mat, w, .045, a + .04, cx, y - .022, z - Math.sign(run) * .02, { c: 0xa98a6c, b: .01 }).box(mat, w, h, .02, cx, y - h / 2 - .02, zb + i * run, { c: 0x7c6248 }); P.box(x0, y - .3, z - a / 2, x1, y, z + a / 2, 'floor'); if (solid) k.box('wood', .05, y - y0, a, x0, (y + y0) / 2, z, { c: 0x5e4634, long: 'y' }); }
}
function rail(k, x, z0, z1, y, h = .95) { const n = Math.max(2, Math.round(Math.abs(z1 - z0) / .16)); for (let i = 0; i <= n; i++) k.lathe('wood', [[.018, 0], [.024, .12], [.014, .3], [.026, .5], [.014, .7], [.02, h]], x, y, z0 + (z1 - z0) * i / n, { n: 6, c: 0x9a7454 }); k.box('wood', .07, .06, Math.abs(z1 - z0) + .1, x, y + h, (z0 + z1) / 2, { c: 0x8a6448, b: .02 }); for (const z of [z0, z1]) k.box('wood', .11, h + .16, .11, x, y + (h + .16) / 2, z, { c: 0x8a6448, b: .015 }).sph('wood', .07, x, y + h + .2, z, { c: 0x8a6448 }); }
function frame(k, mat, w, h, x, y, z, ry, c = 0x5a4a30) { k.at(x, y, z, ry, q => { for (const s of [-1, 1]) q.box('wood', .06, h + .12, .05, s * (w / 2 + .03), 0, .02, { c, b: .015, long: 'y' }).box('wood', w + .12, .06, .05, 0, s * (h / 2 + .03), .02, { c, b: .015 }); }); }
const portraits = [];
function portrait(w, seed, room, W, H, x, y, z, ry) { // oil paintings whose eyes can move
  const t = canvasTex(256, 320, (c, a, b) => {
    const r = mulberry(seed), g = c.createRadialGradient(a / 2, b * .4, 20, a / 2, b * .45, b * .7); g.addColorStop(0, `hsl(${25 + r() * 30} 25% ${14 + r() * 8}%)`); g.addColorStop(1, '#070504'); c.fillStyle = g; c.fillRect(0, 0, a, b);
    const cx = a / 2 + (r() - .5) * 20, fy = b * .38, fw = 34 + r() * 8; c.fillStyle = `hsl(${r() * 360} 12% 9%)`; c.beginPath(); c.moveTo(20, b); c.quadraticCurveTo(30, b * .66, cx - 22, b * .6); c.lineTo(cx + 22, b * .6); c.quadraticCurveTo(a - 30, b * .66, a - 20, b); c.fill(); c.fillStyle = '#8a7a62'; c.beginPath(); c.moveTo(cx - 14, b * .56); c.lineTo(cx, b * .78); c.lineTo(cx + 14, b * .56); c.fill();
    const sk = c.createRadialGradient(cx - 12, fy - 14, 6, cx, fy, 70); sk.addColorStop(0, '#b79a78'); sk.addColorStop(.6, '#7a5a42'); sk.addColorStop(1, '#2a1a12'); c.fillStyle = sk; c.beginPath(); c.ellipse(cx, fy, fw, fw * 1.38, 0, 0, 7); c.fill(); c.fillRect(cx - 14, fy + fw, 28, 34);
    c.fillStyle = `hsl(20 20% ${6 + r() * 12}%)`; c.beginPath(); c.ellipse(cx, fy - fw * .85, fw * 1.12, fw * .75, 0, Math.PI, 0); c.fill(); if (r() > .5) { c.fillRect(cx - fw * 1.1, fy - fw * .9, 14, 60); c.fillRect(cx + fw * 1.1 - 14, fy - fw * .9, 14, 60); }
    for (const s of [-1, 1]) { c.fillStyle = '#1a100a'; c.beginPath(); c.ellipse(cx + s * 14, fy - 4, 9, 7, 0, 0, 7); c.fill(); } c.strokeStyle = '#3a2218'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(cx - 11, fy + 26); c.quadraticCurveTo(cx, fy + (r() > .5 ? 23 : 29), cx + 11, fy + 26); c.stroke(); c.beginPath(); c.moveTo(cx - 2, fy - 2); c.lineTo(cx - 5, fy + 12); c.lineTo(cx + 2, fy + 13); c.stroke();
    for (let i = 0; i < 500; i++) { c.strokeStyle = `rgba(0,0,0,${r() * .14})`; c.lineWidth = 1; const u = r() * a, v = r() * b; c.beginPath(); c.moveTo(u, v); c.lineTo(u + (r() - .5) * 26, v + (r() - .5) * 26); c.stroke(); }
    portrait.last = { ex: (cx / a - .5) * W, ey: (.5 - (fy - 4) / b) * H, dx: 14 / a * W };
  });
  const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: t, roughness: .35 })); m.receiveShadow = true; g.add(m); g.position.set(x + Math.sin(ry) * .025, y, z + Math.cos(ry) * .025); g.rotation.y = ry; room.group.add(g);
  const e = portrait.last, eyes = []; for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.CircleGeometry(W * .017, 10), new THREE.MeshBasicMaterial({ color: 0x9a8f7a })); q.position.set(e.ex + s * e.dx, e.ey, .004); const p = new THREE.Mesh(new THREE.CircleGeometry(W * .009, 8), new THREE.MeshBasicMaterial({ color: 0x050302 })); p.position.z = .003; q.add(p); g.add(q); eyes.push([q, p]); }
  frame(room.kit, null, W, H, x, y, z, ry); const o = { g, eyes, room, watch: false, W, n: V(Math.sin(ry), 0, Math.cos(ry)) }; portraits.push(o); return o;
}
function sconce(w, room, x, y, z, ry, color, power, o = {}) { const r = w.rooms[room], n = V(Math.sin(ry), 0, Math.cos(ry)); r.kit.at(x, y, z, ry, k => k.box('metal', .09, .2, .03, 0, 0, .015, { c: 0xa08850, b: .01 }).tube('metal', [[0, -.04, .02], [0, -.08, .1], [0, 0, .15]], .012, { c: 0xa08850 }).lathe('metal', [[.01, 0], [.045, .01], [.05, .025]], 0, 0, .15, { c: 0xa08850 })); const L = w.lamp(room, x + n.x * .22, y + .12, z + n.z * .22, color, power, { halo: .8, ...o }); const b = new THREE.Mesh(new THREE.CylinderGeometry(.045, .03, .13, 12, 1, false)); b.position.set(x + n.x * .15, y + .1, z + n.z * .15); return L.glow(b, 1.1); }
function bulb(w, room, x, y, z, color, power, o = {}) { const r = w.rooms[room], L = w.lamp(room, x, y, z, color, power, { halo: 1.1, ...o }); r.kit.cyl('plain', .006, .006, r.y1 - y, x, (r.y1 + y) / 2, z, { c: 0x111111, n: 5 }); const m = new THREE.Mesh(new THREE.SphereGeometry(.045, 12, 10)); m.position.set(x, y, z); return L.glow(m, 1.4); }
function tube(w, room, x, z, ry, color, power, o = {}) { const r = w.rooms[room], y = r.y1 - .12, L = w.lamp(room, x, y - .12, z, color, power, { halo: 1.8, ...o }); r.kit.at(x, y + .05, z, ry, k => k.box('plain', 1.3, .07, .2, 0, .02, 0, { c: 0x9a9a92 })); const m = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.2, 8)); m.rotation.set(0, ry, Math.PI / 2, 'YXZ'); m.position.set(x, y - .02, z); L.fluoro = true; return L.glow(m, 1.7); }
function candle(w, room, x, y, z, h = .14, lamp = 0) { const r = w.rooms[room]; r.kit.cyl('plain', .022, .026, h, x, y + h / 2, z, { c: 0xc9bd9c, n: 9 }).sph('plain', .03, x, y + .008, z, { s: [1.4, .3, 1.2], c: 0xc9bd9c, n: 8, m: 5 }); const f = new THREE.Mesh(new THREE.SphereGeometry(.014, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffb050 })); f.scale.y = 2.4; f.position.set(x, y + h + .03, z); r.group.add(f); w.anim.push(() => { f.scale.y = 2.2 + Math.sin(G.time * 13 + x * 9) * .4; }); if (lamp) return w.lamp(room, x, y + h + .12, z, 0xff9a40, lamp, { fire: true, halo: .7 }); }
function rug(k, w, d, x, y, z, ry = 0) { k.at(x, y, z, ry, q => { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); q.add('rug', g, 0, .012, 0, { uv: true }); }); }

export function buildHouse() {
  const w = G.world = new World();
  // ---- rooms
  w.room('living', -9, -.5, -1.6, 7, 0, 3, { wall: 'wallGreen', wain: true, crown: true, reverb: .22, tone: 'warm' });
  w.room('kitchen', -9, -7, -1.6, -.7, 0, 3, { wall: 'plaster', floor: 'lino', reverb: .35, tone: 'hum', curtain: 0x7a6a3a });
  w.room('hall', -1.4, -7, 1.6, 7, 0, 3, { wall: 'wallRed', wain: true, crown: true, fhole: [.35, -1, 1.6, 3.5], chole: [.35, -1, 1.6, 3.5], reverb: .42 });
  w.room('study', 1.8, -7, 9, -1.3, 0, 3, { wall: 'wallGreen', wain: true, crown: true, reverb: .18 });
  w.room('dining', 1.8, -1.1, 9, 7, 0, 3, { wall: 'wallRed', wain: true, crown: true, reverb: .3 });
  w.room('secret', 9.2, -6.4, 12.8, -2.2, 0, 2.7, { wall: 'flesh', floor: 'oldwood', ceil: 'flesh', trim: 0, reverb: .6, tone: 'heart' });
  w.room('uhall', -1.4, -7, 1.6, 7, 3.2, 2.8, { wall: 'wallBlue', wain: true, fhole: [.35, -1, 1.6, 3.5], reverb: .42 });
  w.room('bedroom', -9, -.5, -1.6, 7, 3.2, 2.8, { wall: 'wallBlue', reverb: .2 });
  w.room('bath', -6.6, -7, -1.6, -.7, 3.2, 2.8, { wall: 'tile', floor: 'tile', ceil: 'plaster', trim: 0, reverb: .75, tone: 'hum' });
  w.room('corridor', 1.8, -4.6, 9, -2.6, 3.2, 2.8, { wall: 'wallRose', wain: true, reverb: .45 });
  w.room('nan', 1.8, -2.4, 9, 4.6, 3.2, 2.8, { wall: 'wallRose', reverb: .15, curtain: 0x6a5a60 });
  w.room('nursery', 1.8, -8.6, 9, -4.8, 3.2, 2.8, { wall: 'wallBlue', reverb: .3 });
  w.room('atticstair', 9.2, -4.6, 10.6, 1.3, 3.2, 3, { wall: 'oldwood', floor: 'oldwood', ceil: 'oldwood', chole: [9.2, -3.2, 10.6, 1.3], trim: 0, reverb: .3 });
  w.room('attic', -6, -4.4, 10.6, 4.4, 6.4, 3.7, { wall: 'oldwood', floor: 'oldwood', ceil: 'oldwood', gable: 1.25, fhole: [9.2, -3.2, 10.6, 1.3], trim: 0, reverb: .35, tone: 'wind' });
  w.room('cellar', -1.4, -1.2, 1.6, 7, -3.2, 2.9, { wall: 'brick', floor: 'concrete', ceil: 'oldwood', chole: [.35, -1, 1.6, 3.5], trim: 0, reverb: .6, tone: 'drip' });
  w.room('boiler', -9, -.5, -1.6, 7, -3.2, 2.9, { wall: 'brick', floor: 'concrete', ceil: 'concrete', trim: 0, reverb: .65, tone: 'boiler' });
  w.room('storage', -9, -7, -1.6, -.7, -3.2, 2.9, { wall: 'concrete', floor: 'concrete', ceil: 'oldwood', trim: 0, reverb: .55, tone: 'drip' });
  w.room('gym', 1.8, -1.1, 9, 7, -3.2, 2.9, { wall: 'concrete', floor: 'concrete', ceil: 'concrete', trim: 0, reverb: .5, tone: 'hum' });
  w.room('crypt', -1.4, -8.4, 9, -1.4, -3.2, 2.9, { wall: 'brick', floor: 'dirt', ceil: 'brick', trim: 0, reverb: .8, tone: 'heart', fhole: [3.4, -6.4, 5.8, -4] });
  w.room('longhall', LONG - .2, -4.6, LONG + 64, -2.6, 3.2, 2.8, { wall: 'wallRose', wain: true, reverb: .55, tone: 'wind' });

  // ---- openings & doors
  w.link('living', 'hall', 5.1, 1.9, { h: 2.45 }); w.link('living', 'kitchen', -6.6, 1.15, { door: { name: 'kitchen' } });
  w.link('kitchen', 'hall', -4, 1.15, { door: { name: 'kitchenhall' } });
  w.link('hall', 'study', -4.2, 1.15, { door: { name: 'study', locked: true, lockMsg: 'Locked. In my own house. Cute. *cracks knuckles*', hp: 45 } });
  w.link('hall', 'dining', 5.4, 1.5, { h: 2.4 }); w.link('study', 'dining', 7, 1.15, { door: { name: 'studydining' } });
  w.link('study', 'secret', -4.2, 1.3, { h: 2.1, frame: 0x3a1a14 });
  w.link('uhall', 'bedroom', 5, 1.15, { y: 3.2, door: { name: 'bedroom' } }); w.link('uhall', 'bath', -4.6, 1.1, { y: 3.2, door: { name: 'bath' } });
  w.link('uhall', 'corridor', -3.6, 1.6, { y: 3.2, h: 2.35 }); w.link('corridor', 'nan', 7.4, 1.1, { y: 3.2, door: { name: 'nan', locked: true, lockMsg: "Nan's room. Nobody's opened it since the funeral.", key: 'nothing', strong: true, color: 0xb09a88 } });
  w.link('corridor', 'nursery', 4.2, 1.1, { y: 3.2, door: { name: 'nursery', color: 0xb5b0a0 } }); w.link('corridor', 'atticstair', -3.92, 1.15, { y: 3.2, door: { name: 'attic', color: 0x6d6050 } });
  w.link('cellar', 'boiler', 5.4, 1.2, { h: 2.15, door: { name: 'boiler', color: 0x6d6050 } }); w.link('cellar', 'gym', 5.4, 1.4, { h: 2.15 }); w.link('boiler', 'storage', -6, 1.2, { h: 2.15, door: { name: 'storage', color: 0x6d6050 } }); w.link('cellar', 'crypt', -.6, 1.3, { h: 2.15, frame: 0x2a1a14 });
  w.stairLink('hall', 'uhall', 1, 1.2, 0); w.stairLink('cellar', 'hall', 1, 1.2, -3.2); w.stairLink('atticstair', 'attic', 9.9, -1, 3.2);
  // front door (goes nowhere, on purpose)
  const H = w.rooms.hall; H.kit.box('wood', 1.2, 2.3, .06, -.4, 1.15, 6.96, { c: 0x5c3a2a, long: 'y' }).box('wood', 1.42, .12, .1, -.4, 2.36, 6.95, { c: 0x6f5340 }); for (const s of [-1, 1]) H.kit.box('wood', .12, 2.36, .1, -.4 + s * .66, 1.18, 6.95, { c: 0x6f5340, long: 'y' }).box('wood', .42, .8, .02, -.4 + s * .27, .65, 6.92, { c: 0x4a2c1e, b: .012 }).box('glow', .36, .8, .012, -.4 + s * .26, 1.65, 6.925, { c: 0x0b1424 }); H.kit.sph('metal', .04, -.9, 1.05, 6.88, { c: 0xb99a55 });
  for (let i = 0; i < 4; i++) H.kit.box('metal', .3, .03, .03, -.88, .7 + i * .25, 6.9, { c: 0x8a8478 }); H.kit.box('paper', .4, .28, .006, -.4, 1.62, 6.91, { c: 0xd8cba0, rz: .04 });

  // ---- windows
  w.window('living', 'w', 1.6, 1.3, .8, 2.5); w.window('living', 'w', 5, 1.3, .8, 2.5); w.window('living', 's', -5.3, 1.6, .8, 2.5);
  w.window('kitchen', 'w', -4.5, 1.2, 1.15, 2.4); w.window('study', 'n', 5.4, 1.4, .8, 2.5); w.window('dining', 'e', 1.4, 1.3, .8, 2.5); w.window('dining', 's', 5.4, 1.6, .8, 2.5);
  w.window('uhall', 's', -.4, 1.1, .9, 2.4); w.window('bedroom', 'w', 3, 1.4, .8, 2.3); w.window('bedroom', 's', -5.3, 1.4, .8, 2.3); w.window('nan', 'e', 3, 1.3, .8, 2.3); w.window('nursery', 'n', 6.6, 1.3, .8, 2.3); w.window('attic', 'w', 0, 1.1, 1.0, 2.2);

  // ---- stairs
  stairs(H.kit, .35, 1.6, 3.5, -1, 0, 3.2, 16, 'wood', true); H.kit.cols.push([.3, 0, -1, .38, 3, 3.45]); rail(H.kit, .4, 3.62, 3.62, 0, 1.0);
  H.kit.at(0, 0, 0, 0, k => { for (let i = 0; i < 16; i += 1) { const z = 3.5 - (i + .5) * .281, y = (i + 1) * .2; k.lathe('wood', [[.016, 0], [.022, .15], [.013, .35], [.022, .6], [.015, .92]], .42, y, z, { n: 6, c: 0x9a7454 }); } k.box('wood', .07, .06, 5.5, .42, 2.62, 1.25, { rx: Math.atan2(3.2, 4.5), c: 0x8a6448, b: .02 }); });
  const C = w.rooms.cellar; stairs(C.kit, .4, 1.55, 3.5, -1, -3.2, 3.2, 16, 'oldwood', false); G.phys.box(.3, -.25, -1.35, 1.6, 0, -.98, 'floor'); H.kit.box('wood', 1.3, .2, .3, .97, -.1, -1.0, { c: 0x6f5340 }); G.phys.box(.33, -3.2, -1, .4, -1.2, 1.4, 'static'); rail(C.kit, .4, 3.4, 3.4, -3.2, 1);
  for (const [x, z, a, b] of [[.33, 1.25, .06, 4.5], [1.0, 3.53, 1.3, .06]]) H.kit.box('wood', a, .3, b, x, -.13, z, { c: 0x5a4434 });
  // under-stair door (cellar)
  const op = { axis: 'x', at: -1.02, c: .98, w: 1.1, y: 0, h: 2.1, rooms: [H, C], o: {} }; w.ops.push(op); H.links.push(op); C.links.push(op); H.kit.box('wood', 1.3, .95, .08, .98, 2.53, -1.02, { c: 0x5e4634 }).box('wood', .1, 2.1, .1, .4, 1.05, -1.02, { c: 0x6f5340, long: 'y' }).box('wood', .1, 2.1, .1, 1.57, 1.05, -1.02, { c: 0x6f5340, long: 'y' }); G.phys.box(.35, 2.1, -1.06, 1.6, 3, -.98, 'wall'); w.mkDoor(op, { name: 'cellar', locked: true, lockMsg: 'Basement. Locked. Nan kept the key in her room.', key: "Nan's basement key", hp: 1e9 }); w.mkBarrier(op);
  const U = w.rooms.uhall; rail(U.kit, .33, -1, 3.55, 3.2); G.phys.box(.28, 3.2, -1, .4, 4.25, 3.6, 'static'); U.kit.at(.98, 3.2, 3.58, Math.PI / 2, k => rail(k, 0, -.6, .6, 0)); G.phys.box(.3, 3.2, 3.52, 1.6, 4.25, 3.64, 'static'); U.kit.box('wood', .06, .32, 4.5, .33, 3.08, 1.25, { c: 0x5a4434 }).box('wood', 1.3, .32, .06, .98, 3.08, 3.53, { c: 0x5a4434 }).box('wood', 1.3, .32, .06, .98, 3.08, -1.02, { c: 0x5a4434 });
  const AS = w.rooms.atticstair; stairs(AS.kit, 9.2, 10.6, -3.2, 1.3, 3.2, 3.2, 16, 'oldwood', false); G.phys.box(9.1, 6.2, 1.28, 10.7, 6.4, 1.6, 'floor');
  const A = w.rooms.attic; rail(A.kit, 9.14, -3.2, 1.3, 6.4); G.phys.box(9.06, 6.4, -3.3, 9.22, 7.4, 1.3, 'static'); A.kit.at(9.9, 6.4, -3.26, Math.PI / 2, k => rail(k, 0, -.65, .65, 0)); G.phys.box(9.1, 6.4, -3.34, 10.6, 7.4, -3.2, 'static');

  living(w); kitchen(w); hall(w); study(w); dining(w); secret(w); upstairs(w); basement(w); attic(w); corridors(w);
  buildArena(w); w.finish(); w.portraits = portraits;
  for (const r of ['longhall']) w.rooms[r].dream = true;
  w.anim.push(() => { // painted eyes follow the player when watched
    for (const p of portraits) { if (!w.visible.has(p.room)) continue; const c = p.g.worldToLocal(_t.copy(G.camera.position)), k = p.watch ? 1 : 0; for (const [q, e] of p.eyes) { q.visible = p.watch; e.position.x = k * Math.max(-1, Math.min(1, c.x / Math.max(.6, c.z))) * p.W * .008; e.position.y = k * Math.max(-1, Math.min(1, c.y / Math.max(.6, c.z))) * p.W * .006; } }
  });
  return w;
}
const _t = V();

function living(w) {
  const r = w.rooms.living, k = r.kit; rug(k, 3.6, 2.6, -5.4, 0, 3.1);
  w.chair = w.prop('armchair', 'living', -5.2, 4.75, Math.PI, { mass: 7 }); w.prop('sofa', 'living', -8.3, 3.3, Math.PI / 2, { mass: 12 }); w.table = w.prop('coffeeTable', 'living', -5.2, 3.2, .06, { mass: 4 });
  // TV
  w.prop('tvStand', 'living', -5.2, .05, 0, { mass: 6 }); const tv = w.tv = w.prop('tv', 'living', -5.2, .02, 0, { y: .54, mass: 6, kind: 'glass' });
  const sm = tv.screen = new THREE.ShaderMaterial({ uniforms: { t: sharedU.uTime, n: sharedU.uNoise, on: { value: 1 }, face: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: 'varying vec2 u; uniform float t, on, face; uniform sampler2D n; float h( vec2 p ){ return fract( sin( dot( p, vec2( 12.98, 78.2 ) ) ) * 43758.5 ); } void main(){ vec2 p = u - .5; float s = h( floor( u * vec2( 180., 130. ) ) + floor( t * 24. ) ); s *= .6 + .4 * sin( u.y * 300. ); float band = smoothstep( .1, 0., abs( fract( u.y + t * .13 ) - .5 ) ); vec2 q = p + vec2( ( h( vec2( floor( u.y * 40. ), floor( t * 12. ) ) ) - .5 ) * .03, 0. ); float f = smoothstep( .3, .26, length( q * vec2( 1.35, 1. ) ) ); f *= 1. - smoothstep( .06, .05, length( q - vec2( -.09, .06 ) ) ) ; f *= 1. - smoothstep( .06, .05, length( q - vec2( .09, .06 ) ) ); f *= 1. - smoothstep( .075, .06, length( ( q - vec2( 0., -.12 ) ) * vec2( 1., .6 ) ) ); float v = mix( s * .55 + band * .3, f * .9 + s * .25, face ); float e = smoothstep( .5, .42, max( abs( p.x ), abs( p.y ) ) ); gl_FragColor = vec4( vec3( .62, .78, 1. ) * v * 1.5 * e * on, 1. ); }' });
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(.56, .46), sm); sc.position.set(-.07, .01 - .18, .28 + .1); tv.mesh.add(sc); sc.position.z = tv.half.z + .004; sc.position.y = .36 - tv.half.y; w.tvLamp = w.lamp('living', -5.2, .95, .75, 0x86aaff, 5, { halo: 1.4, flick: .75, range: 9, name: 'tv', priority: 2 }); tv.onBreak = () => { w.tvLamp.on = false; };
  // fireplace on the north wall
  k.at(-3, 0, -.5, 0, q => { q.box('brick', 1.9, 1.25, .45, 0, .62, .2).box('black', .95, .8, .05, 0, .42, .41, { b: .002 }).box('wood', 2.15, .09, .6, 0, 1.3, .24, { c: 0x7a5a42, b: .02 }).box('brick', 1.3, 1.7, .3, 0, 2.15, .12).box('brick', 2.1, .07, .85, 0, .035, .35); for (let i = 0; i < 4; i++) q.cyl('oldwood', .05, .06, .55, -.12 + i * .08, .12 + (i % 2) * .08, .5, { rz: 1.571 + (i - 1.5) * .15, ry: i * .5 }); q.box('glow', .6, .03, .16, 0, .09, .5, { c: 0xff4a10 }).box('metal', .12, .3, .1, -.8, 1.5, .25, { c: 0xb99a55 }).box('plain', .3, .22, .06, .55, 1.46, .22, { c: 0x4a3a2a }); q.col(-.95, 0, -.1, .95, 1.35, .5); });
  w.lamp('living', -3, .55, .35, 0xff6a20, 7, { fire: true, halo: 1.3, range: 9 });
  // a trophy bass, because of course
  k.at(-3, 2.2, -.32, 0, q => q.box('wood', .8, .34, .03, 0, 0, .13, { b: .01, c: 0x9a7454 }).sph('gloss', .11, 0, 0, .18, { s: [2.4, 1, .5], c: 0x5a6a4a }).cyl('gloss', .02, .12, .16, -.3, 0, .17, { rz: 1.571, c: 0x4a5a3a, n: 6 }));
  w.prop('grandfatherClock', 'living', -8.6, .2, .5, { mass: 11, id: 'clock' }); w.prop('bookshelf', 'living', -7.4, 6.78, Math.PI, { mass: 12 }); w.prop('sideTable', 'living', -4.05, 4.6, 0); w.prop('floorLamp', 'living', -2.3, 1.1, 0, { mass: 2, kind: 'metal' }); w.floorLamp = w.lamp('living', -2.3, 1.55, 1.1, 0xffa850, 8, { halo: 1.2, flick: .05 });
  w.prop('crate', 'living', -3.7, 6.5, .2, { args: [true], mass: 3 }); w.prop('crate', 'living', -3.75, 6.5, .35, { y: .25, mass: 3 }); w.prop('dumbbell', 'living', -6.3, 5.8, .8, { kind: 'metal', mass: 7, args: [.13, .24] }); w.prop('dumbbell', 'living', -6.8, 5.5, 2, { kind: 'metal', mass: 7, args: [.13, .24] });
  for (const [t, x, z, l] of [['beer', -6.05, 4.5], ['beer', -5.9, 4.25, 1], ['whiskey', -4.7, 5.5, 1], ['beer', -7.5, 2.2, 1], ['beer', -6.4, 3.9], ['vodka', -4.3, 3.9, 1], ['beer', -2.1, 6.6], ['beer', -2.3, 6.5], ['beer', -2.2, 6.75, 1]]) F.bottle(k, t, x, l ? .035 : 0, z, l ? { rz: 1.571, ry: x * 9 } : {});
  k.box('paper', .34, .04, .34, -5.7, .03, 5.4, { c: 0xc8a878, ry: .4 }).box('paper', .3, .003, .42, -6.6, .02, 4.6, { c: 0xb0a890, ry: 1 }).box('paper', .3, .003, .42, -4.4, .02, 2.4, { c: 0xb0a890, ry: .3 });
  portrait(w, 11, r, .6, .75, -7.6, 1.75, -.5, 0); portrait(w, 12, r, .45, .56, -1.6, 1.8, 2.6, -Math.PI / 2);
}
function kitchen(w) {
  const r = w.rooms.kitchen, k = r.kit, c = 0x8a9080; w.cupboards = [];
  // run of counters along the north wall
  k.at(-5.6, 0, -6.68, 0, q => { q.box('wood', 4.6, .84, .6, 0, .46, 0, { c }).box('gloss', 4.7, .05, .68, 0, .9, .02, { c: 0x4a3f34, b: .012 }).box('black', 4.6, .08, .56, 0, .04, 0); q.box('metal', .7, .02, .42, .3, .93, .02).box('black', .6, .02, .34, .3, .935, .02).tube('metal', [[.3, .92, -.2], [.3, 1.2, -.2], [.3, 1.25, -.05], [.3, 1.14, .02]], .014); q.col(-2.35, 0, -.3, 2.35, .93, .34); F.bottle(q, 'whiskey', -.6, .925, -.1); F.bottle(q, 'beer', -.75, .925, 0); F.bottle(q, 'beer', -.9, .925, -.12); F.bottle(q, 'vodka', 1.6, .925, -.1); q.box('metal', .3, .2, .22, 1.2, 1.02, -.1, { c: 0xa0a09a }).cyl('metal', .12, .1, .1, -1.6, .97, 0).cyl('metal', .15, .13, .05, -1.95, .95, .1); for (let i = 0; i < 6; i++) q.cyl('gloss', .11, .08, .015, -.2, .93 + i * .017, -.05, { c: 0xc0bca8, n: 16 }); q.box('wood', .24, .34, .16, 2.05, 1.1, -.12, { c: 0x6b4a30 }); });
  for (let i = 0; i < 7; i++) { const x = -7.6 + i * .65; k.box('wood', .64, .75, .34, x, 1.95, -6.82, { c }); const d = new THREE.Group(), dk = new Kit(); dk.box('wood', .6, .72, .025, .3, 0, 0, { c: 0x949a88, off: i }).box('wood', .44, .54, .012, .3, 0, .016, { c: 0x7c8272, off: i }).sph('metal', .017, .54, -.25, .035, { c: 0xb99a55, n: 8, m: 6 }); d.add(dk.mesh()); d.position.set(x - .3, 1.95, -6.64); r.group.add(d); w.cupboards.push({ d, a: 0, t: 0 }); if (i < 6) k.box('wood', .58, .7, .02, x + .33, .5, -6.37, { c: 0x949a88, off: i }).sph('metal', .017, x + .55, .7, -6.35, { c: 0xb99a55, n: 8, m: 6 }); }
  w.anim.push(dt => { for (const c2 of w.cupboards) { c2.a += (c2.t - c2.a) * Math.min(1, dt * 14); c2.d.rotation.y = -c2.a; } });
  k.at(-2.5, 0, -6.6, 0, q => { q.box('gloss', .75, .9, .66, 0, .45, 0, { c: 0xa8a494, b: .02 }).box('black', .6, .42, .02, 0, .42, .34).box('metal', .5, .025, .03, 0, .72, .37).box('gloss', .75, .24, .06, 0, 1.02, -.3, { c: 0xa8a494 }); for (const x of [-.18, .18]) for (const z of [-.15, .15]) q.torus('black', .08, .015, x, .91, z, { rx: 1.571 }).torus('black', .04, .012, x, .91, z, { rx: 1.571 }); q.cyl('metal', .13, .12, .16, -.18, 1.0, -.15, { c: 0x4a4a4c }); q.col(-.38, 0, -.33, .38, .92, .35); });
  w.fridge = w.prop('fridge', 'kitchen', -8.5, -6.4, .12, { mass: 14, kind: 'metal', hp: 160 }); w.fridgeLamp = w.lamp('kitchen', -8.2, 1.2, -5.7, 0xfff2c0, 5, { on: false, halo: .8 });
  w.ktable = w.prop('table', 'kitchen', -5.2, -3.2, 0, { args: [1.7, 1.0, 0xc0a888], mass: 9 }); w.kchairs = [[-5.7, -2.35, Math.PI], [-4.7, -2.35, Math.PI + .15], [-5.7, -4.05, 0], [-4.6, -4.0, -.3]].map(([x, z, a]) => w.prop('chair', 'kitchen', x, z, a, { mass: 2.5 }));
  w.prop('crate', 'kitchen', -2.1, -1.2, .1, { mass: 3 }); w.prop('box', 'kitchen', -8.5, -1.3, .3, { args: [.55], mass: 2 }); w.prop('box', 'kitchen', -8.45, -1.35, .1, { args: [.42], y: .42, mass: 2 });
  k.sph('leather', .3, -2.3, .26, -2.2, { c: 0x15161a, s: [1, 1, .9] }).sph('leather', .24, -2.15, .2, -2.65, { c: 0x15161a }).cyl('leather', .05, .09, .14, -2.3, .56, -2.2, { c: 0x15161a });
  k.cyl('metal', .01, .01, 1.6, -5.2, 2.35, -5.5, { rz: 1.571 }); for (let i = 0; i < 5; i++) k.cyl('metal', .005, .005, .2, -5.8 + i * .3, 2.25, -5.5, { n: 4 }).cyl('metal', .1 + (i % 3) * .025, .08 + (i % 3) * .025, .05, -5.8 + i * .3, 2.02, -5.5, { rx: 1.571, c: i % 2 ? 0x8a5a38 : 0x50504e });
  tube(w, 'kitchen', -5.2, -3.4, 0, 0xd8f0dc, 13, { flick: .4, name: 'ktube' }); k.box('paper', .3, .42, .005, -1.61, 1.7, -2, { c: 0xc8c0a0, ry: 0 });
}
function hall(w) {
  const r = w.rooms.hall, k = r.kit; rug(k, 1.2, 4.2, -.5, 0, 2); rug(k, 1.2, 3.4, -.45, 0, -4.2);
  bulb(w, 'hall', -.45, 2.35, 4.4, 0xffb868, 8, { flick: .14, swing: .02 }); bulb(w, 'hall', 0, 2.35, -4.3, 0xffa858, 7, { flick: .22, name: 'hallback' });
  w.prop('cabinet', 'hall', -1.12, 2.4, Math.PI / 2, { args: [.95, .85, .4, 0x9a7a5c, 2], mass: 5 }); w.prop('coatRack', 'hall', -1.05, 6.4, 0, { mass: 3 });
  k.at(-1.4, 0, 2.4, Math.PI / 2, q => { q.box('plain', .2, .07, .16, .25, .92, .22, { c: 0x141210, b: .02 }).cyl('plain', .025, .025, .2, .25, 1.0, .22, { rz: 1.571, c: 0x141210 }); });
  frame(k, null, .6, .85, -1.4, 1.72, 2.4, Math.PI / 2, 0x9a7a40); w.hallMirror = w.mirror('hall', .6, .85, -1.375, 1.72, 2.4, Math.PI / 2);
  portrait(w, 21, r, .5, .62, -1.4, 1.8, -.9, Math.PI / 2); portrait(w, 22, r, .5, .62, -1.4, 1.8, .4, Math.PI / 2); portrait(w, 23, r, .7, .9, -.2, 1.8, -7, 0);
  for (const [x, z] of [[-1, 6.1], [.1, 6.4]]) k.box('leather', .14, .1, .32, x, .05, z, { c: 0x2a1c14, b: .04 });
}
function study(w) {
  const r = w.rooms.study, k = r.kit; rug(k, 3, 2.2, 5, 0, -4);
  w.prop('desk', 'study', 5.2, -5.4, 0, { mass: 12 }); w.prop('chair', 'study', 5.2, -4.5, Math.PI + .3, { mass: 2.5 }); w.prop('globe', 'study', 2.4, -6.4, 0, { mass: 2 });
  L: { const L = w.lamp('study', 4.6, 1.12, -5.3, 0x9fd880, 6, { halo: .9, flick: .04 }); const m = new THREE.Mesh(new THREE.CylinderGeometry(.03, .1, .1, 14)); m.position.set(4.6, 1.16, -5.3); L.glow(m, .9); k.cyl('metal', .012, .012, .34, 4.6, .97, -5.36, { c: 0xb99a55 }).cyl('metal', .07, .08, .02, 4.6, .81, -5.36, { c: 0xb99a55 }); }
  for (const x of [2.5, 3.65]) { k.at(x, 0, -1.5, Math.PI, q => { F.bookshelf(q, 1.1, 2.4); q.col(-.6, 0, -.18, .6, 2.4, .2); }); }
  k.at(8.8, 0, -2.0, -Math.PI / 2, q => { F.bookshelf(q, 1.0, 2.4); q.col(-.55, 0, -.18, .55, 2.4, .2); }); k.at(8.8, 0, -6.2, -Math.PI / 2, q => { F.bookshelf(q, 1.3, 2.4); q.col(-.7, 0, -.18, .7, 2.4, .2); });
  w.secretShelf = w.prop('bookshelf', 'study', 8.82, -4.2, -Math.PI / 2, { args: [1.55, 2.4, .95], mass: 14, hp: 1e9 });
  w.prop('cabinet', 'study', 2.15, -2.6, Math.PI / 2, { args: [.5, 1.3, .55, 0x7a8078, 4], kind: 'metal', mass: 9 }); w.prop('box', 'study', 7.4, -6.3, .2, { args: [.5], mass: 2 });
  portrait(w, 31, r, .8, 1.0, 3.6, 1.75, -7, 0); k.box('paper', 1.1, .75, .01, 7.4, 1.8, -6.985, { c: 0xb0a070 });
}
function dining(w) {
  const r = w.rooms.dining, k = r.kit; rug(k, 4, 2.6, 5.4, 0, 3);
  w.prop('table', 'dining', 5.4, 3, 0, { args: [3.0, 1.1, 0x9a7454], mass: 13, hp: 130 }); w.dchairs = [[4.4, 2.1, 0], [5.4, 2.1, 0], [6.4, 2.1, 0], [4.4, 3.9, Math.PI], [5.4, 3.9, Math.PI], [6.4, 3.9, Math.PI], [7.4, 3, -Math.PI / 2]].map(([x, z, a]) => w.prop('chair', 'dining', x, z, a, { mass: 2.5 }));
  w.piano = w.prop('piano', 'dining', 3.4, -.78, 0, { mass: 14, hp: 180 }); w.prop('cabinet', 'dining', 8.7, 4.9, -Math.PI / 2, { args: [1.5, 1.1, .5, 0x8a6448, 2], mass: 11 }); w.prop('vase', 'dining', 8.7, 4.9, 0, { y: 1.13, kind: 'glass', mass: 1, hp: 4 });
  const L = w.lamp('dining', 5.4, 2.15, 3, 0xffb060, 10, { halo: 2, flick: .08, swing: .03 }); k.cyl('metal', .01, .01, .7, 5.4, 2.6, 3, { c: 0xa08850 }).torus('metal', .4, .014, 5.4, 2.2, 3, { rx: 1.571, c: 0xa08850 }).sph('metal', .07, 5.4, 2.25, 3, { c: 0xa08850 }); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.cyl('metal', .008, .008, .4, 5.4 + Math.cos(a) * .2, 2.22, 3 + Math.sin(a) * .2, { rz: 1.571, ry: -a, c: 0xa08850 }).cyl('plain', .016, .016, .09, 5.4 + Math.cos(a) * .4, 2.26, 3 + Math.sin(a) * .4, { c: 0xd0c4a0, n: 8 }); const f = new THREE.Mesh(new THREE.SphereGeometry(.018, 8, 8)); f.scale.y = 1.7; f.position.set(5.4 + Math.cos(a) * .4, 2.33, 3 + Math.sin(a) * .4); L.glow(f, 1.4); L.follow = null; }
  portrait(w, 41, r, .7, .9, 9, 1.8, 3.6, -Math.PI / 2); portrait(w, 42, r, .5, .62, 3.4, 1.9, 7, Math.PI); portrait(w, 43, r, .5, .62, 7.6, 1.9, 7, Math.PI);
}
function secret(w) {
  const r = w.rooms.secret, k = r.kit; k.box('oldwood', 1.3, .9, .6, 12.2, .45, -4.3, { ry: 1.571, c: 0x5a3a2a }).box('paper', .5, .02, .36, 12.15, .92, -4.3, { ry: 1.4 }); k.col(11.85, 0, -5, 12.8, .9, -3.6);
  candle(w, 'secret', 12.2, .9, -4.85, .18, 6); candle(w, 'secret', 12.2, .9, -3.75, .1); candle(w, 'secret', 12.45, .9, -3.85, .22); candle(w, 'secret', 9.6, 0, -6, .2, 3);
  for (let i = 0; i < 16; i++) { const n = i < 8, x = 9.7 + (i % 8) * .38, z = n ? -6.4 : -2.2; frame(k, null, .22, .28, x, 1.5 + (i % 3) * .24, z, n ? 0 : Math.PI, 0x3a2a1a); k.box('paper', .22, .28, .01, x, 1.5 + (i % 3) * .24, z + (n ? .01 : -.01), { c: 0x6a5a44 }); }
}
function corridors(w) {
  const deco = (room, x0, n, dim) => { const r = w.rooms[room]; for (let i = 0; i < n; i++) { const x = x0 + i * 3.6; sconce(w, room, x + 1.6, 4.95, -2.6, Math.PI, 0xff9a5a, 4.5, { flick: dim ? .3 : .16, range: 7 }); rug(r.kit, 1.05, 3.5, x + 1.8, 3.2, -3.6, Math.PI / 2); } };
  deco('corridor', 1.8, 2); deco('longhall', LONG + 1.8, 17, true);
  const r = w.rooms.corridor; portrait(w, 51, r, .5, .62, 2.6, 4.9, -4.6, 0); portrait(w, 52, r, .5, .62, 6, 4.9, -4.6, 0); portrait(w, 53, r, .5, .62, 7.6, 4.9, -4.6, 0); w.prop('chair', 'corridor', 5.6, -2.9, Math.PI + .2, { mass: 2.5 });
  const L = w.rooms.longhall; for (let i = 0; i < 14; i++) portrait(w, 60 + (i % 3), L, .5, .62, LONG + 3 + i * 3.6, 4.9, -4.6, 0); w.longPortrait = portrait(w, 77, L, .9, 1.15, LONG - .2, 4.9, -3.6, Math.PI / 2);
  // the end of the endless hallway, which moves when you are not looking
  const g = w.longEnd = new THREE.Group(), k = new Kit(); k.box('plain', .1, 2.8, 2.0, .05, 1.4, 0, { c: 0x6a4e48 }).box('wood', .06, 2.25, 1.09, -.02, 1.12, -.32, { c: 0x6d6050, long: 'y' }).box('wood', .12, .12, 1.35, -.02, 2.3, -.32, { c: 0x7a5a42 }); for (const s of [-1, 1]) k.box('wood', .12, 2.3, .12, -.02, 1.15, -.32 + s * .6, { c: 0x7a5a42, long: 'y' }); k.sph('metal', .035, -.08, 1.0, .1, { c: 0xb99a55 }); g.add(k.mesh()); g.position.set(LONG + 9, 3.2, -3.6); L.group.add(g);
}
function upstairs(w) {
  const u = w.rooms.uhall, uk = u.kit; rug(uk, 1.2, 4, -.5, 3.2, 1.6); rug(uk, 1.2, 3.6, -.3, 3.2, -4.6);
  sconce(w, 'uhall', -1.4, 5.0, 1.2, Math.PI / 2, 0xffa45a, 5.5, { flick: .15 }); sconce(w, 'uhall', -1.4, 5.0, -2.6, Math.PI / 2, 0xffa45a, 5, { flick: .3 }); portrait(w, 24, u, .5, .62, -1.4, 4.85, 2.8, Math.PI / 2); portrait(w, 25, u, .5, .62, -1.4, 4.85, -.6, Math.PI / 2);
  w.prop('sideTable', 'uhall', -.9, -6.5, 0); w.prop('vase', 'uhall', -.9, -6.5, 0, { y: .62, kind: 'glass', mass: 1, hp: 4 }); w.prop('chair', 'uhall', 1.0, 5.9, -.8, { mass: 2.5 });
  // Brick's bedroom
  const b = w.rooms.bedroom, k = b.kit; rug(k, 2.6, 2, -5, 3.2, 3.2); k.at(-7.7, 3.2, 1.6, Math.PI / 2, q => { F.bed(q, 1.8, 0x3d4652, 0x8f8874); q.col(-1, 0, -1.1, 1, .7, 1.1); q.col(-1, 0, -1.12, 1, 1.25, -1.0); });
  w.prop('cabinet', 'bedroom', -8.55, 3.15, Math.PI / 2, { args: [.55, .6, .42, 0x9a7a5c, 2], mass: 4 }); L: { const L = w.lamp('bedroom', -8.5, 4.2, 3.15, 0xffb870, 7, { halo: 1, flick: .05 }); const m = new THREE.Mesh(new THREE.CylinderGeometry(.07, .13, .18, 14, 1, true)); m.position.set(-8.55, 4.12, 3.15); L.glow(m, .55); k.lathe('gloss', [[.06, 0], [.07, .04], [.02, .12], [.02, .2]], -8.55, 3.83, 3.15, { c: 0x6a4a3a }); }
  w.wardrobe = w.prop('wardrobe', 'bedroom', -5.4, 6.62, Math.PI, { mass: 13, hp: 120 }); w.prop('cabinet', 'bedroom', -2.0, 1.6, -Math.PI / 2, { args: [1.2, .9, .48, 0x9a7a5c, 3], mass: 10 }); w.coatrack = w.prop('coatRack', 'bedroom', -8.4, 6.4, 0, { mass: 3 }); w.prop('box', 'bedroom', -3.2, 6.4, .3, { args: [.6], mass: 3 }); w.prop('box', 'bedroom', -2.5, 6.3, -.2, { args: [.5], mass: 2 }); w.prop('dumbbell', 'bedroom', -5.4, 1.6, .5, { kind: 'metal', mass: 7, args: [.14, .26] }); w.prop('chair', 'bedroom', -4.2, .1, .1, { mass: 2.5 });
  for (const [t, x, z, l] of [['beer', -6.4, 2.9], ['beer', -6.2, 2.7, 1], ['whiskey', -8.3, 3.35], ['beer', -4.1, 4.6, 1]]) F.bottle(k, t, x, t === 'whiskey' ? 3.83 : l ? 3.235 : 3.2, z, l ? { rz: 1.571, ry: x * 7 } : {}); for (let i = 0; i < 5; i++) k.sph('fabric', .16, -6.6 + rr(-.4, .4), 3.24, 5.3 + rr(-.4, .4), { s: [1.4, .35, 1.1], c: [0x4a4a52, 0x7a746a, 0x5a2a24][i % 3], ry: i });
  k.box('paper', .6, .85, .006, -9 + .01, 5.0, .4, { ry: 1.571, c: 0x9a5a40 }); portrait(w, 26, b, .3, .36, -1.6, 4.75, 3, -Math.PI / 2); w.radioPos = V(-2.0, 4.2, 1.6); k.box('plain', .16, .16, .34, -2.0, 4.24, 1.75, { c: 0x3a2c20, b: .02 }).cyl('metal', .05, .05, .01, -2.085, 4.24, 1.66, { rz: 1.571 });
  // bathroom
  const t = w.rooms.bath, tk = t.kit; tk.at(-5.4, 3.2, -6.3, 0, q => { F.tub(q); q.col(-.9, 0, -.42, .9, .68, .42); }); tk.cyl('metal', .012, .012, 2.3, -5.45, 5.25, -5.8, { rz: 1.571 }); for (let i = 0; i < 9; i++) tk.cyl('fabric', .05, .07, 1.9, -6.45 + i * .09, 4.28, -5.8 + (i % 2) * .05, { c: 0xa8a48e, n: 8 });
  tk.at(-3.1, 3.2, -6.55, 0, q => { F.toilet(q); q.col(-.23, 0, -.32, .23, .5, .4); }); tk.at(-6.25, 3.2, -3.4, Math.PI / 2, q => { q.box('gloss', .75, .14, .5, 0, .84, .02, { c: 0xb8b5a4, b: .04 }).box('black', .5, .02, .3, 0, .905, .04, { b: .002 }).lathe('gloss', [[.13, 0], [.07, .1], [.06, .6], [.12, .8]], 0, 0, .0, { c: 0xb8b5a4 }).tube('metal', [[0, .9, -.18], [0, 1.05, -.18], [0, 1.06, -.06]], .015).box('metal', 1.3, .02, .14, 0, 1.02, -.27); q.col(-.4, 0, -.3, .4, .92, .28); });
  w.lamp('bath', -6.05, 5.72, -3.4, 0xe8f0e0, 3.4, { halo: 0, range: 4.5, flick: .08 }); w.bathMirror = w.mirror('bath', 1.3, 1.15, -6.575, 4.95, -3.4, Math.PI / 2); frame(tk, null, 1.3, 1.15, -6.6, 4.95, -3.4, Math.PI / 2, 0x8a8a84); tk.box('gloss', .16, .6, .4, -1.7, 4.8, -2.4, { c: 0xb8b5a4 }).box('fabric', .06, .6, .5, -1.65, 4.4, -1.4, { c: 0x8a7a70, b: .02 }); tube(w, 'bath', -4.2, -3.4, 1.571, 0xcfe8ff, 11, { flick: .45, name: 'btube' }); w.prop('cabinet', 'bath', -2.0, -5.6, -Math.PI / 2, { args: [.6, .8, .4, 0xb0b0a0, 2], mass: 4 }); tk.box('fabric', .9, .02, .55, -5.4, 3.215, -5.4, { c: 0x6a5a52 });
  // Nan's room
  const n = w.rooms.nan, nk = n.kit; rug(nk, 2.6, 2, 5.3, 3.2, 1.2); nk.at(3.0, 3.2, 1.2, Math.PI / 2, q => { F.bed(q, 1.4, 0x8a6a70, 0xb8b0a0); q.col(-.8, 0, -1.1, .8, .7, 1.1); q.col(-.8, 0, -1.12, .8, 1.25, -1.0); });
  w.vanity = w.prop('vanity', 'nan', 5.4, 4.3, Math.PI, { mass: 5 }); w.rocker = w.prop('rockingChair', 'nan', 7.6, 3.4, -2.3, { mass: 3 }); w.prop('wardrobe', 'nan', 8.6, .4, -Math.PI / 2, { args: [0xa58a78], mass: 13 }); w.prop('trunk', 'nan', 5.0, -.9, Math.PI, { mass: 6 }); w.prop('sideTable', 'nan', 2.2, 2.4, 0); L: { const L = w.lamp('nan', 2.2, 4.25, 2.4, 0xff9a88, 6, { halo: 1, flick: .06 }); const m = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10)); m.position.set(2.2, 4.08, 2.4); L.glow(m, .5); }
  portrait(w, 71, n, .4, .5, 1.8, 4.8, -1.2, Math.PI / 2); portrait(w, 72, n, .4, .5, 3.2, 4.8, 4.6, Math.PI); for (let i = 0; i < 6; i++) nk.sph('fabric', .06, 7.0 + (i % 3) * .14, 3.26 + (i > 2 ? .09 : 0), 4.2, { c: [0x8a3a4a, 0x3a5a6a, 0x9a8a4a][i % 3], n: 10, m: 8 });
  // nursery
  const y = w.rooms.nursery, yk = y.kit; rug(yk, 2.4, 1.8, 5, 3.2, -6.8); w.prop('crib', 'nursery', 7.9, -6.0, 1.571, { mass: 4 }); w.horse = w.prop('rockingHorse', 'nursery', 3.0, -7.4, .6, { mass: 3 }); w.dollhouse = w.prop('dollhouse', 'nursery', 5.2, -8.2, 0, { mass: 5 }); w.prop('trunk', 'nursery', 2.6, -5.4, .4, { mass: 6 }); w.prop('chair', 'nursery', 8.3, -8, -.6, { mass: 2 });
  for (let i = 0; i < 14; i++) { const s = .09; yk.box('wood', s, s, s, 4.6 + rr(-.8, .8), 3.245 + (i > 10 ? s : 0), -6.6 + rr(-.6, .6), { ry: rr(0, 3), c: [0xa84a3a, 0x3a6a8a, 0xb89a3a, 0x4a7a4a][i % 4], b: .008 }); }
  const NL = w.lamp('nursery', 5.2, 4.5, -7.6, 0x7fb0ff, 4, { halo: .8, flick: .1 }); const nm = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 10)); nm.position.set(5.2, 4.72, -8.2); NL.glow(nm, .8); yk.cyl('plain', .003, .003, .7, 7.9, 5.65, -6, { n: 4 }); for (let i = 0; i < 5; i++) yk.cyl('plain', .002, .002, .3, 7.9 + Math.cos(i * 1.257) * .25, 5.15, -6 + Math.sin(i * 1.257) * .25, { n: 4 }).sph('wood', .05, 7.9 + Math.cos(i * 1.257) * .25, 4.98, -6 + Math.sin(i * 1.257) * .25, { s: [1, .7, .4], c: 0xb0a890, n: 8, m: 6 }); yk.torus('wood', .25, .012, 7.9, 5.3, -6, { rx: 1.571 });
}
function basement(w) {
  const c = w.rooms.cellar, k = c.kit; bulb(w, 'cellar', -.5, -.95, 4.6, 0xffc070, 8, { flick: .2, swing: .1, name: 'cbulb' }); k.sph('plain', .5, .3, -3.198, 4.3, { s: [1, .006, .75], c: 0x180404 }); w.prop('barrel', 'cellar', -1.0, 6.5, 0, { mass: 7 }); w.prop('box', 'cellar', 1.15, 6.5, .2, { args: [.55], mass: 2 }); F.bottle(k, 'whiskey', -.2, -3.155, 4.1, { rz: 1.571, ry: 1 }); k.sph('fabric', .09, .55, -3.14, 4.7, { s: [1, .75, 1.9], c: 0xc56b86, ry: .7 }).cyl('fabric', .018, .014, .13, .5, -3.03, 4.8, { c: 0xd889a0 }).cyl('fabric', .018, .014, .13, .57, -3.03, 4.78, { c: 0xd889a0 });
  for (const y of [-.6, -.75]) k.cyl('metal', .045, .045, 8, -1.3, y, 2.9, { rx: 1.571, c: 0x8a7a68 });
  // Brick's gym
  const g = w.rooms.gym, gk = g.kit; gk.at(5.2, -3.2, 1.0, 0, q => { F.bench(q); F.barbell(q, 1.1); q.col(-.6, 0, -.55, .6, 1.0, .75); }); gk.box('black', 4.2, .02, 3, 5.2, -3.19, 1.2); gk.at(8.6, -3.2, 3.6, -Math.PI / 2, q => { q.box('metal', 2.2, .08, .4, 0, .5, 0, { rx: .3 }).box('metal', 2.2, .08, .4, 0, .95, -.1, { rx: .3 }); for (const s of [-1, 1]) q.box('metal', .08, 1.1, .4, s * 1.05, .55, 0); for (let i = 0; i < 5; i++) q.at(-.85 + i * .42, .52, .02, 0, z => F.dumbbell(z, .09, .13)).at(-.85 + i * .42, .97, -.08, 0, z => F.dumbbell(z, .075, .12)); q.col(-1.1, 0, -.2, 1.1, 1.1, .25); });
  for (let i = 0; i < 3; i++) w.prop('dumbbell', 'gym', 3.2 + i * .7, 5.6 - i * .4, i, { kind: 'metal', mass: 8, args: [.15, .28] }); w.gymMirror = w.mirror('gym', 2.6, 1.7, 5.4, -1.9, 6.97, Math.PI); frame(gk, null, 2.6, 1.7, 5.4, -1.9, 7, Math.PI, 0x4a4a4c);
  const bag = new Kit(); F.hangingBag(bag); w.bag = new THREE.Group(); w.bag.add(bag.mesh()); w.bag.position.set(2.9, -.35, 1.2); w.bagV = V(); g.group.add(w.bag); w.anim.push(dt => { const b = w.bag.rotation, v = w.bagV; v.x -= b.x * 14 * dt; v.z -= b.z * 14 * dt; v.multiplyScalar(Math.exp(-.9 * dt)); b.x += v.x * dt; b.z += v.z * dt; });
  tube(w, 'gym', 5.4, 2.6, 0, 0xfff0d0, 15, { flick: .12, name: 'gtube' }); gk.box('paper', .7, .95, .006, 8.985, -1.6, .4, { ry: 1.571, c: 0xb08a50 }); w.prop('crate', 'gym', 8.4, 6.4, 0, { mass: 3 });
  // boiler room
  const b = w.rooms.boiler, bk = b.kit; bk.at(-7.2, -3.2, 5.2, Math.PI * .75, q => { F.boiler(q); q.col(-.75, 0, -.75, .75, 2.2, .75); }); w.lamp('boiler', -6.45, -2.4, 4.45, 0xff5a18, 9, { fire: true, halo: 1.5 }); bulb(w, 'boiler', -3.6, -.95, 1.8, 0xffb060, 7, { flick: .25, swing: .05 });
  w.prop('table', 'boiler', -3.2, 6.2, 0, { args: [1.6, .8, 0x8a7a68], mass: 9 }); w.prop('barrel', 'boiler', -8.4, 1.2, 0, { mass: 7 }); w.prop('barrel', 'boiler', -8.3, 2.0, 0, { mass: 7 }); w.prop('crate', 'boiler', -2.2, 2.6, .3, { mass: 3 }); w.prop('box', 'boiler', -2.1, .2, .1, { args: [.6], mass: 3 }); for (const z of [.4, 3.1]) bk.cyl('metal', .07, .07, 7.3, -5.3, -.62, z, { rz: 1.571, c: 0x8a6a50 }); bk.cyl('metal', .05, .05, 7.4, -8.8, -.75, 3.2, { rx: 1.571, c: 0x7a7a72 });
  // storage
  const s = w.rooms.storage, sk = s.kit; for (const [x, z, a] of [[-8.6, -5.4, 1.571], [-8.6, -2.6, 1.571], [-5.4, -6.7, 0], [-3.4, -6.7, 0]]) sk.at(x, -3.2, z, a, q => { F.shelf(q); q.col(-.8, 0, -.23, .8, 1.9, .23); }); for (let i = 0; i < 4; i++) w.prop(i % 2 ? 'barrel' : 'crate', 'storage', -2.2 - (i % 2) * .8, -1.4 - (i > 1 ? 1 : 0), i, { mass: 6 }); w.prop('box', 'storage', -5.6, -3.8, .4, { args: [.6], mass: 3 }); w.prop('trunk', 'storage', -4.4, -1.2, Math.PI, { mass: 6 }); bulb(w, 'storage', -5.2, -.95, -3.6, 0xffa850, 5.5, { flick: .4, swing: .03 });
  // foundation chamber with the pit
  const q = w.rooms.crypt, ck = q.kit; for (const [x, z] of [[1.6, -7.9], [7.6, -7.8]]) ck.at(x, -3.2, z, .2, e => { F.coffin(e); e.col(-.4, 0, -1, .45, .5, 1); }); ck.at(8.3, -3.2, -3.2, .1, e => { F.coffin(e); e.col(-.4, 0, -1, .45, .5, 1); });
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, d = 1.95 + rr(-.1, .15); ck.box('brick', rr(.3, .5), rr(.14, .28), .3, 4.6 + Math.cos(a) * d, -3.12, -5.2 + Math.sin(a) * d, { ry: -a + 1.571, rx: rr(-.2, .2), c: 0x9a8a80 }); } for (const [x, z, l] of [[2.4, -5.2, 5], [6.8, -5.2, 0], [4.6, -7.4, 0], [4.6, -3, 5], [-.8, -7.6, 3], [8.4, -7.2, 0], [3, -7, 0], [6.2, -3.4, 0]]) { candle(w, 'crypt', x, -3.2, z, rr(.12, .25), l); candle(w, 'crypt', x + .15, -3.2, z + .1, rr(.08, .16)); }
  const hatch = new Kit(); for (let i = 0; i < 6; i++) hatch.box('oldwood', .42, .1, 2.6, -1.05 + i * .42, 0, 0, { off: i }); for (const z of [-.8, .8]) hatch.box('metal', 2.5, .03, .14, 0, .065, z, { c: 0x5a5048 }); hatch.torus('metal', .16, .025, 0, .1, 0, { rx: 1.571 }); w.hatch = new THREE.Group(); w.hatch.add(hatch.mesh()); w.hatch.position.set(4.6, -3.12, -5.2); q.group.add(w.hatch); w.hatchCol = G.phys.box(3.3, -3.4, -6.5, 5.9, -3.08, -3.9, 'floor');
  for (const [x, z, a, b2] of [[4.6, -6.4, 2.4, .1], [4.6, -4, 2.4, .1], [3.4, -5.2, .1, 2.4], [5.8, -5.2, .1, 2.4]]) ck.box('brick', a, 3.6, b2, x, -5, z, { c: 0x4a403a });
  const names = canvasTex(1024, 512, (x) => { x.fillStyle = '#3a322b'; x.fillRect(0, 0, 1024, 512); const L = ['AMBROSE VAIL · 1891', 'CONSTANCE VAIL · 1891', 'ELSIE VAIL · 1892', 'T. PRUITT, LODGER · 1907', 'THE BOARDER · 1923', 'NURSE A. HALLORAN · 1931', 'W. & D. COYLE · 1948', 'THE TALL MAN · 1957', 'P. OSTROWSKI · 1974', 'ROSEMARY MADDOX · 2009']; x.font = '34px "Special Elite", Courier New, monospace'; L.forEach((s2, i) => { x.fillStyle = 'rgba(8,5,3,.95)'; x.fillText(s2, 40 + (i % 2) * 500, 70 + (i >> 1) * 72 + (i % 3) * 4); }); x.fillStyle = '#d8b890'; x.font = '44px "Special Elite", Courier New, monospace'; x.fillText('BRICK MADDOX · THREE WEEKS AGO', 90, 465); });
  const nw = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.0), new THREE.MeshStandardMaterial({ map: names, roughness: .95 })); nw.position.set(4.6, -1.75, -8.385); nw.receiveShadow = true; q.group.add(nw);
}
function attic(w) {
  const r = w.rooms.attic, k = r.kit, y = 6.4; bulb(w, 'attic', 5.6, 8.6, 0, 0xffb868, 9, { flick: .15, swing: .22, name: 'abulb' }); bulb(w, 'attic', -1.6, 8.5, .3, 0xff9a58, 7, { flick: .3, swing: .12 });
  w.mannequins = [[2.4, -2.4, .5], [-.6, 2.5, 2.6], [6.6, 2.3, -2.2], [-4.4, -2.2, 1.1]].map(([x, z, a]) => w.prop('mannequin', 'attic', x, z, a, { mass: 3, kind: 'wood' })); w.prop('trunk', 'attic', 7.4, -2.6, 0, { mass: 6 }); w.prop('trunk', 'attic', -.4, -2.8, .1, { mass: 6 }); w.prop('coffin', 'attic', -4.6, 1.8, .3, { mass: 12 });
  for (const [x, z, s] of [[4.2, -2.9, .6], [4.9, -2.7, .5], [3.6, 2.8, .65], [4.3, 2.7, .5], [-2.2, 2.8, .6], [-2.8, -2.9, .5], [8, 2.6, .6]]) w.prop('box', 'attic', x, z, s * 5, { args: [s], mass: 3 }); w.prop('box', 'attic', 3.62, 2.8, 1, { args: [.45], y: .5, mass: 2 }); w.prop('sideTable', 'attic', 1.2, .4, 0); w.phono = w.prop('phonograph', 'attic', 1.2, .4, .5, { y: .62, mass: 3, kind: 'wood' }); w.prop('rockingHorse', 'attic', -3.2, .2, 2, { mass: 3 }); w.prop('crib', 'attic', -5.2, -.9, 0, { mass: 4 }); w.prop('chair', 'attic', 2.2, 1.2, 2.4, { mass: 2.5 });
  for (let i = 0; i < 9; i++) { const x = -5 + i * 1.7, s = i % 2 ? 1 : -1; k.tube('fabric', [[x, 9.6, s * .6], [x + .4, 9.2, s * 1.2], [x + .9, 9.35, s * 1.5]], .004, { c: 0xa0a0a0, n: 3 }); } candle(w, 'attic', 1.0, y + .62, .15, .12, 3);
}
