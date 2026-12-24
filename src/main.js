// Boot, input, and the frame loop.
import { THREE, G, V, rand, clamp, damp, runTasks, run, fitFov } from './core.js';
import { Renderer, sharedU } from './render.js';
import { buildTextures } from './textures.js';
import { buildMaterials } from './kit.js';
import { Physics } from './physics.js';
import { buildHouse } from './layout.js';
import { FX } from './fx.js';
import { Audio } from './audio.js';
import { Player } from './player.js';
import { updateGhosts, clearGhosts } from './ghosts.js';
import { Dialogue } from './dialogue.js';
import { Horror } from './horror.js';
import { Story } from './story.js';
import { Boss } from './boss.js';
import { UI } from './ui.js';
import { Full } from './full.js';
import { loadFace } from './ghostface.js';

const canvas = document.getElementById('view'), root = document.getElementById('ui'); window.G = G;
G.timers = []; G.after = (s, fn) => G.timers.push({ t: s, fn }); G.hit = s => { G.hitstop = Math.max(G.hitstop, s); }; G.slowmo = (k, d) => { G.slow = k; G.slowT = d; };
const freshStats = () => ({ punches: 0, thrown: 0, kills: 0, scared: 0, dispelled: 0, checks: 0, drinks: 0, broken: 0, doors: 0, walls: 0, finishers: 0, real: 0, imagined: 0, deaths: 0, items: 0 }); G.stats = freshStats();
let memSave = null, keep = [];
G.loadSave = () => { const s = Story.load() || memSave; return s && s.ch ? s : null; };
// chapter select keeps documents and notices but forgets how badly it went
G.chapterSave = ch => { const s = G.loadSave() || {}; return { ...s, ch, claim: 0, docs: s.docs || [], keys: ch > 4 ? ["Nan's brass key"] : [] }; };

// ---- input ----------------------------------------------------------------
const I = G.input = { mx: 0, my: 0, l: false, lp: false, rp: false, run: false, stick: null, q: new Set(), key(c) { if (this.q.has(c)) { this.q.delete(c); return true; } return false; }, take(c) { this.q.delete(c); } }; G.keys = {}; I.touch = G.mobile;
let locked = false, free = false, cx = .5; const playing = () => G.state === 'play';
G.lock = () => { if (I.touch || locked) return; try { const r = canvas.requestPointerLock?.(); if (!canvas.requestPointerLock) free = true; r?.catch?.(() => { free = true; }); } catch { free = true; } }; G.unlock = () => { if (locked || document.pointerLockElement) { G.quietUnlock = true; document.exitPointerLock?.(); } };
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; if (locked) { free = false; if (!['play', 'doc'].includes(G.state)) G.unlock(); } else { if (!G.quietUnlock && playing()) pause(); G.quietUnlock = false; } }); document.addEventListener('pointerlockerror', () => { free = true; });
addEventListener('mousemove', e => { cx = e.clientX / innerWidth; if (!playing()) return; if (locked || free) { if (Math.abs(e.movementX) < 400) { I.mx += e.movementX; I.my += e.movementY; } } });
addEventListener('mousedown', e => { if (I.touch || !playing()) return; if (!locked && !free) { G.lock(); G.audio.init(); return; } if (!locked) G.lock(); if (e.button === 0) { I.l = true; I.lp = true; } if (e.button === 2) I.rp = true; });
addEventListener('mouseup', e => { if (e.button === 0) I.l = false; }); addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  const c = e.code; if (e.target.matches?.('input,select') && c !== 'Escape') return; if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c) && playing() || c === 'Tab' && G.state === 'inv') e.preventDefault(); if (e.repeat) return;
  if (G.state === 'doc') { if (['KeyE', 'Escape', 'Space', 'Enter'].includes(c) && performance.now() - G.ui.docAt > 150) { e.preventDefault(); G.ui.docClose?.(); } return; }
  if (G.state === 'inv') { if (['Tab', 'KeyI', 'Escape'].includes(c)) G.resume(); return; } if (G.state === 'pause') { if (c === 'Escape' || c === 'KeyP') G.resume(); return; } if (!playing()) return;
  G.keys[c] = true; if (c === 'Tab' || c === 'KeyI') { if (!G.player.dead && !G.player.fin) G.ui.inventory(); return; } if (c === 'Escape' || c === 'KeyP') { pause(); return; } if (c === 'KeyJ') { I.l = I.lp = true; } if (c === 'KeyK') I.rp = true; I.q.add(c);
});
addEventListener('keyup', e => { G.keys[e.code] = false; if (e.code === 'KeyJ') I.l = false; }); const drop = () => { G.keys = {}; I.l = I.lp = I.rp = false; I.q.clear(); I.mx = I.my = 0; I.stick = null; I.run = false; };
addEventListener('blur', () => { drop(); if (playing() && !window.TEST) pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && playing()) pause(); });
G.pause = pause; function pause() { if (!playing()) return; G.state = 'pause'; drop(); G.unlock(); G.ui.pause(); G.audio.c?.suspend?.(); }
G.resume = () => { G.ui.close(); G.state = 'play'; drop(); G.audio.c?.resume?.(); G.lock(); Full.resume(); last = performance.now(); };
Full.init({ playing, pause, touch: () => !!I.touch, landscape: true });
// touch on the desktop page: left stick, drag to look, buttons. Phones get mobile.html and src/mobile.js instead
addEventListener('touchstart', () => { if (I.touch) return; I.touch = true; root.classList.add('touching'); const t = document.createElement('div'); t.id = 'touch'; t.innerHTML = '<div class="look"></div><div class="stick"><i></i></div>' + [['Hit', 'hit', 24, 120], ['Grab', 'K', 92, 150], ['Use', 'KeyE', 24, 190], ['Roar', 'KeyQ', 92, 220], ['Slam', 'KeyF', 160, 130], ['Rage', 'KeyR', 160, 200], ['Look twice', 'KeyV', 24, 260], ['Light', 'KeyL', 92, 290], ['Menu', 'Escape', 24, 330]].map(([n, k, r, b]) => `<div class="tb" data-k="${k}" style="right:${r}px;bottom:${b - 90}px">${n}</div>`).join(''); root.insertBefore(t, root.firstChild); const st = t.querySelector('.stick'), nub = st.firstChild; const mv = e => { const r = st.getBoundingClientRect(), q = e.targetTouches[0]; let x = (q.clientX - r.left - 62) / 50, y = (q.clientY - r.top - 62) / 50; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } I.stick = { x, y }; I.run = l > 1.25; nub.style.transform = `translate(${x * 36}px,${y * 36}px)`; e.preventDefault(); }; st.addEventListener('touchstart', mv, { passive: false }); st.addEventListener('touchmove', mv, { passive: false }); st.addEventListener('touchend', () => { I.stick = null; I.run = false; nub.style.transform = ''; }); let lx = 0, ly = 0; const lk = t.querySelector('.look'); lk.addEventListener('touchstart', e => { lx = e.targetTouches[0].clientX; ly = e.targetTouches[0].clientY; }); lk.addEventListener('touchmove', e => { const q = e.targetTouches[0]; I.mx += (q.clientX - lx) * 2.6; I.my += (q.clientY - ly) * 2.6; lx = q.clientX; ly = q.clientY; }); t.querySelectorAll('.tb').forEach(b => { b.addEventListener('touchstart', e => { e.preventDefault(); if (!playing()) return; const k = b.dataset.k; if (k === 'hit') I.l = I.lp = true; else if (k === 'K') I.rp = true; else if (k === 'Escape') pause(); else I.q.add(k); }, { passive: false }); b.addEventListener('touchend', () => { if (b.dataset.k === 'hit') I.l = false; }); }); }, { once: true, passive: true });
const pad0 = {}; function pad() { const g = navigator.getGamepads?.()[0]; if (!g || !playing()) return; const dz = v => Math.abs(v) < .16 ? 0 : v; if (dz(g.axes[0]) || dz(g.axes[1])) I.stick = { x: dz(g.axes[0]), y: dz(g.axes[1]) }; else if (!I.touch) I.stick = null; I.mx += dz(g.axes[2] || 0) * 19; I.my += dz(g.axes[3] || 0) * 13; const M = { 0: 'Space', 2: 'KeyE', 1: 'KeyF', 3: 'KeyQ', 4: 'KeyV', 12: 'KeyL', 13: 'KeyG', 11: 'KeyR' }; g.buttons.forEach((b, i) => { const on = b.pressed; if (on !== !!pad0[i]) { if (M[i]) { G.keys[M[i]] = on; if (on) I.q.add(M[i]); } if (i === 7) { I.l = on; if (on) I.lp = true; } if (i === 6 && on) I.rp = true; if (i === 10 && on) I.run = !I.run; if (i === 9 && on) pause(); pad0[i] = on; } }); }

// ---- world ----------------------------------------------------------------
function newWorld() {
  G.scriptGen++; runTasks(0); G.tasks.length = 0; G.timers.length = 0; clearGhosts(); G.boss?.destroy(); for (const m of G.world?.mirrors || []) m.mesh.dispose?.(); for (const o of [...G.scene.children]) if (!keep.includes(o)) { G.scene.remove(o); o.traverse(m => { if (m.isMesh && !m.isSkinnedMesh) m.geometry.dispose(); }); }
  for (const s of G.R.slots) { s.lamp = null; s.fade = 0; } for (const m of G.fx.cracks) m.visible = false; G.slow = 1; G.slowT = 0; G.hitstop = 0; G.fighting = 0; G.bossFight = false; G.noMusic = false; G.coldT = 0; G.cineCam = null; Object.assign(G.R.fx, { drunk: 0, hurt: 0, rage: 0, cold: 0, desat: 0, fade: 1, flash: 0, warp: 0, white: 0, dream: 0 }); G.arms.bottle && Object.values(G.arms.bottle).forEach(b => b.visible = false); G.audio.hush = 0; G.audio.combat = 0; G.audio.hushGhost();
  G.scene.fog.density = .055; G.phys = new Physics(); buildHouse(); G.horror = new Horror(); G.dlg.reset(); G.dlg.scene = false; const p = G.player; p.reset(); p.noclip = false; p.rollT = 0; p.camOff = null; p.pitch = 0; p.eye = 1.82; delete p.finish; p.pumps = 0; const B = G.brick; B.free = false; B.hist.length = 0; B.mode = 'normal'; B.pose = 'stand'; B.show(false); B.root.visible = true; G.story = new Story(); G.stats = freshStats(); G.R.snap = true;
  const s = G.story.save.bind(G.story); G.story.save = ch => { const mx = Math.max(ch, G.loadSave()?.max || 0); s(ch); memSave = { ...(Story.load() || {}), ch, max: mx }; try { localStorage.setItem('hwlyd-save', JSON.stringify(memSave)); } catch { /* memory only */ } };
}
G.start = (ch, sv) => { G.audio.init(); G.ui.clear(); G.ui.close(); G.ui.cine(false); drop(); G.lock(); Full.resume(); newWorld(); G.lastStart = { ch, sv }; G.story.begin(ch, sv); warmed = 0; last = performance.now(); };
G.restartChapter = () => { const s = G.loadSave(), ch = G.story.ch || 1; G.start(ch, s && s.ch === ch ? s : ch === 1 ? null : G.chapterSave(ch)); };
G.toMenu = () => { G.unlock(); G.ui.clear(); G.ui.cine(false); G.audio.c?.resume?.(); newWorld(); G.state = 'menu'; menuScene(); G.ui.menu(); };
const _v = V(); let menuT = 0; function menuScene() { const B = G.brick, w = G.world; B.free = true; B.show(true); B.pose = 'arms'; B.root.position.set(-.35, 0, -1.4); B.yaw = .32; G.player.pos.set(-.2, 0, 2.2); G.player.room = w.rooms.hall; G.arms.root.visible = false; menuT = 0; G.R.fx.fade = 1; G.horror.baseRot = .15; w.doors.find(d => d.name === 'kitchenhall')?.open(null); }

// ---- loop -----------------------------------------------------------------
let last = 0, bolt = 12, boltK = 0, warmed = 0;
function lightning(dt) { bolt -= dt; const w = G.world; if (bolt < 0) { bolt = rand(16, 45); if (G.settings.flash) { boltK = 1; } G.audio.thunder(rand(.4, 1)); } boltK = Math.max(0, boltK - dt * 1.9); const L = boltK * (boltK > .55 && boltK < .75 ? .25 : 1); if (w.wmat) w.wmat.uniforms.L.value = L; for (const l of w.lamps) if (l.name === 'moon') { l.p0 ??= l.power; l.power = l.p0 * (1 + L * 9); } }
function step(dt) { // one tick of game time
  G.dt = dt; G.time += dt; const p = G.player, f = G.R.fx, st = G.state; for (let i = 0; i < G.timers.length; i++) { const t = G.timers[i]; if ((t.t -= dt) <= 0) { G.timers.splice(i--, 1); t.fn(); } } runTasks(dt); if (G.state !== st && G.state !== 'play') return;
  if (st === 'play') p.update(dt); else { G.brick.update(dt, p); const c = G.camera, q = G.cineCam; if (q) { c.position.copy(q.p); c.lookAt(q.t); const cf = fitFov(46, c.aspect); if (c.fov !== cf) { c.fov = cf; c.updateProjectionMatrix(); } } c.updateMatrixWorld(); G.R.spot.intensity = 0; }
  updateGhosts(dt); G.boss?.update(dt); G.world.update(dt); G.fx.update(dt); if (st === 'play') G.horror.update(dt); else sharedU.uRot.value = G.horror.baseRot; lightning(dt); G.world.updateVisible(st === 'play' ? _v.copy(p.pos).setY(p.pos.y + .1) : G.camera.position); G.ui.update(dt);
  const low = st === 'play' && !p.dead ? clamp(1 - p.hp / (p.maxhp * .35)) * (.3 + .08 * Math.sin(G.time * 5)) : 0; f.hurt = Math.max(low, f.hurt - dt * 1.3); f.rage = damp(f.rage, p.rage > 0 ? 1 : 0, 5, dt); f.drunk = damp(f.drunk, Math.min(1.2, p.drunk), 1.5, dt); f.warp = Math.max(0, f.warp - dt * .7); f.dream = Math.max(0, f.dream - dt * .55); f.flash = Math.max(0, f.flash - dt * 4); if (st !== 'play') f.cold = damp(f.cold, 0, 2, dt); sharedU.uClaim.value = damp(sharedU.uClaim.value, clamp(p.claim / G.story.claimMax), 1.5, dt);
}
G.step = step;
function frame(now) {
  requestAnimationFrame(frame); if (window.TEST) return; const raw = Math.min(.1, (now - last) / 1000 || .016); last = now; let dt = Math.min(raw, .05); pad(); if (free && !locked && playing() && !I.touch) { const e = cx < .12 ? cx / .12 - 1 : cx > .88 ? (cx - .88) / .12 : 0; I.mx += e * 1100 * dt; }
  if (G.slowT > 0) { G.slowT -= raw; dt *= G.slow; } if (G.hitstop > 0) { G.hitstop -= raw; dt *= .04; } tick(dt, raw);
}
function tick(dt, raw) {
  if (G.state === 'play' || G.state === 'cine') { step(dt); G.audio.update(dt); G.R.render(dt); if (G.state === 'play' && warmed++ > 60) G.R.adapt(raw); }
  else if (G.state === 'menu') { menuT += dt; const a = Math.sin(menuT * .17) * .25; G.cineCam = { p: V(-.75 + a, 1.02 + Math.sin(menuT * .23) * .06, 1.75), t: V(-1.0 + a * .3, 1.38, -1.4) }; G.R.fx.fade = clamp(1 - menuT / 2); G.brick.pose = menuT % 24 > 16 ? 'flex' : 'arms'; step(dt); G.audio.update(dt); G.R.render(dt); if (warmed++ > 60) G.R.adapt(raw); }
}
G.tick = tick;

async function boot(data = {}) {
  memSave = data.save || null; const L = document.createElement('div'); L.id = 'load'; L.innerHTML = '<h1>The House <em>Won\'t</em> Let You Die</h1><p>Waking the house</p><div class="bar"><i></i></div>'; root.append(L); const bar = L.querySelector('i'), msg = L.querySelector('p'); bar.style.transform = 'scaleX(0)'; const paint = (k, m) => { bar.style.transform = `scaleX(${k})`; if (m) msg.textContent = m; return new Promise(r => setTimeout(r, 0)); };
  try {
    G.audio = new Audio(); G.ui = new UI(root); root.append(L); G.scene = new THREE.Scene(); G.scene.fog = new THREE.FogExp2(0x05060a, .055); G.camera = new THREE.PerspectiveCamera(G.settings.fov, 1, .05, 80); G.R = new Renderer(canvas); const T = buildTextures(); let i = 0; await paint(.05, 'Peeling the wallpaper'); while (T.next()) { i++; await paint(.05 + .5 * i / T.total); } await paint(.58, 'Doing push-ups'); buildMaterials(); G.phys = new Physics(); G.fx = new FX(); G.dlg = new Dialogue(); G.player = new Player(); keep = [...G.scene.children]; await paint(.75, 'Raising the dead'); await loadFace(); const { bodies } = await import('./ghosts.js'); for (const k of ['tenant', 'crawler', 'possessed', 'shadow', 'nan']) { bodies(k); await paint(.75 + .04 * (i++ % 5)); } await paint(.95, 'Locking the doors'); newWorld(); { G.world.updateVisible(V(0, 1, 0)); const g = G.spawn('tenant', V(0, 0, 0), { silent: true }), h = new Boss(); G.R.warm(); g.remove(); h.destroy(); clearGhosts(); } G.state = 'menu'; menuScene(); G.ui.menu(); await paint(1); last = performance.now(); if (!window.TEST) requestAnimationFrame(frame); L.style.opacity = 0; L.style.pointerEvents = 'none'; setTimeout(() => L.remove(), 900); G.ready = true;
  } catch (e) { console.error(e); msg.textContent = /webgl/i.test(String(e)) ? 'This browser could not start WebGL 2. Turn on hardware acceleration, or try Chrome, Edge or Firefox on a computer.' : 'The house failed to load: ' + (e.message || e); }
}
window.claude?.hot?.snapshot?.(() => ({ save: G.loadSave?.() })); if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data ?? {});
