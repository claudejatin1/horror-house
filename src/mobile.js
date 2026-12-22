// Touch controls for phones and tablets. mobile.html loads this file, and this file loads the game.
import { G, V, clamp } from './core.js';

const root = document.getElementById('ui');
Object.assign(G.settings, { bright: 1.1, assist: true, buzz: true, lefty: false });

// ---- always widescreen ----------------------------------------------------
// Phones often have auto-rotate off, and many browsers cannot lock the screen, so an upright phone gets the page laid on its side.
const doc = document.documentElement; let turned = false;
function turn() { turned = innerHeight > innerWidth; doc.classList.toggle('turned', turned); doc.style.setProperty('--w', innerHeight + 'px'); doc.style.setProperty('--h', innerWidth + 'px'); }
G.view = () => turned ? [innerHeight || 2, innerWidth || 2] : [innerWidth || 2, innerHeight || 2];
const at = e => turned ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY }; // finger position on the picture
addEventListener('resize', turn); turn(); // registered before the renderer's own resize handler, so it sees the new size

// ---- words: the story talks about keys, a phone has buttons ----------------
const WORDS = [
  ['<b>WASD</b> move  <b>Mouse</b> look  <b>Shift</b> run  <b>E</b> use  <b>L</b> flashlight', '<b>Left thumb</b> move, push further to run  <b>Right thumb</b> look around'],
  ['<b>Left click</b> punch  <b>Hold and release</b> haymaker', 'Tap <b>Punch</b>. Hold it and let go for a haymaker'],
  ['<b>Right click</b> pick up furniture, again to throw it', '<b>Grab</b> picks up furniture. Tap it again to throw'],
  ['<b>Q</b> intimidate. Weak', '<b>Roar</b> at them. Weak'],
  ['<b>V</b> ground yourself', 'Tap <b>Ground</b>'], ['<b>V</b> check it', '<b>Ground</b> to check it'], ['<b>V</b> to ground yourself', 'Tap <b>Ground</b> to be sure'],
  ['<b>E</b> to finish', 'tap <b>Finish him</b>'], ['on it (L)', 'on it'], ['<b>R</b> to let it out', '<b>Rage</b> to let it out'], ['then <b>R</b>', 'then <b>Rage</b>'],
  ['<b>Q</b> to serve them', '<b>Roar</b> to serve them'], ['roar at it (Q)', 'roar at it'], ['Try Q.', 'Try Roar.'],
  ['Press F to slam', 'Tap Smash to slam'], ['then press R.', 'then tap Rage.'],
  ['Right click grabs a ghost by the throat. Click to headbutt. Right click again to throw it.', 'Grab takes a ghost by the throat. Punch to headbutt it. Grab again to throw it.'],
];
G.tx = s => { for (const [a, b] of WORDS) if (s.includes(a)) s = s.replace(a, b); return s; };
G.controls = [['Left thumb', 'Move. Push past the ring to run'], ['Right thumb', 'Drag anywhere to look. Dragging from Punch works too'], ['Punch', 'Every fourth hit is an uppercut. Hold and let go for a haymaker'], ['Grab', 'Pick up furniture, tap again to throw. Later: ghosts'], ['Use', 'Appears when there is something to open, read, take or finish'], ['Roar', 'Intimidate. Weak ghosts flee'], ['Jump', 'Over furniture, and over sweeping hands'], ['Ground', 'Hallucinations fade, real ghosts stay'], ['Smash', 'Slam the floor (unlocked in chapter two)'], ['Rage', 'When the meter is full (unlocked in chapter three)'], ['Drink', 'Appears when you carry a bottle. Never helps'], ['Top corner', 'Flashlight, journal, pause']];

// ---- layout ------------------------------------------------------------------
const icon = { light: '<path d="M8 3h8v4l-2 3v11h-4V10L8 7z M8 7h8"/>', bag: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z M5 17a3 3 0 0 1 3-3h11 M9 8h6"/>', pause: '<path d="M8 5v14 M16 5v14"/>' };
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${icon[k]}</svg>`;
const pad = document.createElement('div'); pad.id = 'pad'; pad.className = 'off';
pad.innerHTML = `<div class="ring"><i></i></div>
<div class="sys"><button data-k="light" aria-label="Flashlight">${svg('light')}</button><button data-k="bag" aria-label="Journal and pockets">${svg('bag')}</button><button data-k="pause" aria-label="Pause">${svg('pause')}</button></div>
<button class="use" data-k="use" hidden></button>
<div class="act">${[['punch', 'Punch'], ['grab', 'Grab'], ['roar', 'Roar'], ['jump', 'Jump'], ['ground', 'Ground'], ['smash', 'Smash'], ['rage', 'Rage'], ['drink', 'Drink']].map(([k, n]) => `<button class="b ${k}" data-k="${k}"><u></u><span>${n}</span></button>`).join('')}</div>`;
root.prepend(pad);
const $ = s => pad.querySelector(s), ring = $('.ring'), nub = ring.firstChild, use = $('.use'), btn = {}; pad.querySelectorAll('[data-k]').forEach(b => { btn[b.dataset.k] = b; });

// ---- fingers -----------------------------------------------------------------
const R = 52, fingers = new Map(); // pointerId -> what that finger is doing
const KEY = { use: 'KeyE', roar: 'KeyQ', ground: 'KeyV', smash: 'KeyF', rage: 'KeyR', drink: 'KeyG', light: 'KeyL' };
const live = () => G.state === 'play' && !G.player?.dead;
let aim = 0;
function down(k) {
  const I = G.input;
  if (k === 'punch') { I.l = I.lp = true; aim = .16; } else if (k === 'grab') { I.rp = true; if (!G.player.holding) aim = .12; }
  else if (k === 'jump') G.keys.Space = true; else if (k === 'pause') G.pause(); else if (k === 'bag') { if (!G.player.fin) { G.ui.inventory(); } } else I.q.add(KEY[k]);
}
function up(k) { if (k === 'punch') { G.input.l = false; aim = .16; } if (k === 'jump') G.keys.Space = false; }
function stick(f, q) {
  let x = (q.x - f.x) / R, y = (q.y - f.y) / R; const l = Math.hypot(x, y), I = G.input;
  I.run = l > 1.15; if (l > 1) { x /= l; y /= l; } const k = l < .14 ? 0 : 1; I.stick = { x: x * k, y: y * k };
  nub.style.transform = `translate(${x * R}px,${y * R}px)`; ring.classList.toggle('run', I.run);
}
const lift = () => { ring.classList.remove('on', 'run'); ring.style.left = ring.style.top = ''; nub.style.transform = ''; G.input.stick = null; G.input.run = false; };
pad.addEventListener('pointerdown', e => {
  if (!live()) return; const b = e.target.closest('[data-k]'), q = at(e), left = (q.x < G.view()[0] * .44) !== !!G.settings.lefty;
  try { pad.setPointerCapture(e.pointerId); } catch { /* finger already gone */ }
  if (b) { b.classList.add('down'); fingers.set(e.pointerId, { k: b.dataset.k, b, lx: q.x, ly: q.y }); down(b.dataset.k); return; }
  if (left && ![...fingers.values()].some(f => f.move)) {
    const f = { move: true, x: q.x, y: q.y }; fingers.set(e.pointerId, f); ring.style.left = f.x + 'px'; ring.style.top = f.y + 'px'; ring.classList.add('on'); stick(f, q); return;
  }
  fingers.set(e.pointerId, { look: true, lx: q.x, ly: q.y, x: q.x, y: q.y, t: performance.now() });
});
pad.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId); if (!f || !live()) return; const q = at(e); if (f.move) { stick(f, q); return; }
  // quick flicks turn further than slow drags, so a half turn fits on a small screen
  const dx = q.x - f.lx, dy = q.y - f.ly, k = 2.5 + Math.min(1.8, Math.hypot(dx, dy) * .09); f.lx = q.x; f.ly = q.y; G.input.mx += dx * k; G.input.my += dy * k * .8; if (Math.hypot(dx, dy) > 3) aim = Math.min(aim, .05);
});
function end(e) {
  const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); const q = at(e), [w, h] = G.view();
  if (f.move) lift(); else if (f.k) { f.b.classList.remove('down'); up(f.k); }
  else if (e.type === 'pointerup' && performance.now() - f.t < 220 && Math.hypot(q.x - f.x, q.y - f.y) < 9 && Math.hypot(q.x - w / 2, q.y - h / 2) < 110 && G.ui.pl && live()) G.input.q.add('KeyE'); // tap the thing itself
}
pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
// no ghost clicks, magnifiers, pinches or double-tap zooms while playing
for (const t of ['touchstart', 'touchmove', 'touchend']) pad.addEventListener(t, e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
const reset = () => { for (const f of fingers.values()) f.b?.classList.remove('down'); fingers.clear(); if (G.input) { lift(); G.input.l = false; } if (G.keys) G.keys.Space = false; };

// ---- every frame ---------------------------------------------------------------
let was = null, shown = {}; const set = (k, v, fn) => { if (shown[k] !== v) { shown[k] = v; fn(v); } };
function sync(dt) {
  const on = live(); if (on !== was) { was = on; pad.classList.toggle('off', !on); reset(); } if (!on) return;
  const p = G.player, h = p.holding, busy = !!p.busy, pl = busy ? '' : G.ui.pl || '';
  set('busy', busy, v => pad.classList.toggle('busy', v)); set('lefty', !!G.settings.lefty, v => root.classList.toggle('lefty', v));
  set('use', pl, v => { use.hidden = !v; use.textContent = v === 'FINISH HIM' ? 'Finish him' : v; use.classList.toggle('fin', v === 'FINISH HIM'); });
  set('grab', h ? 'Throw' : 'Grab', v => { btn.grab.lastChild.textContent = v; btn.grab.classList.toggle('hot', v === 'Throw'); }); set('punch', h ? h.isGhost ? 'Headbutt' : 'Break' : 'Punch', v => { btn.punch.lastChild.textContent = v; });
  set('smash', !!p.abil.smash, v => { btn.smash.hidden = !v; }); set('rage', !!p.abil.rage, v => { btn.rage.hidden = !v; }); set('hot', p.rageM >= 100 && !p.rage, v => btn.rage.classList.toggle('hot', v));
  set('drink', Object.values(p.bottles).some(n => n > 0), v => { btn.drink.hidden = !v; }); set('lit', !!p.flash, v => btn.light.classList.toggle('lit', v));
  for (const [k, v] of [['roar', (p.cd.roar || 0) / 4.5], ['ground', (p.cd.check || 0) / 2.5], ['smash', (p.cd.smash || 0) / 5], ['rage', p.rage ? 0 : 1 - p.rageM / 100], ['punch', 1 - (p.charging > .12 ? p.charging : 0)]]) set('c' + k, Math.round(clamp(v) * 24), n => { btn[k].firstChild.style.transform = `scaleY(${k === 'punch' ? 1 - n / 24 : n / 24})`; btn[k].classList.toggle('cool', n > 0 && k !== 'punch'); });
  // aim assist: a thrown fist leans towards the ghost it was meant for
  if (aim > 0) { aim -= dt; if (G.settings.assist && !busy) { const t = p.targets(4.2, .7).find(g => !g.hallu); if (t) p.lookAt(t.center(V()), 1 - Math.exp(-13 * dt)); } }
}
let t0 = 0; function loop(t) { requestAnimationFrame(loop); const dt = Math.min(.05, (t - t0) / 1000); t0 = t; if (G.ready) sync(dt); } requestAnimationFrame(loop); G.padSync = sync;

// ---- phone things ------------------------------------------------------------------
const fill = async () => { try { await doc.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* the browser said no, play in the page */ } };
if (document.fullscreenEnabled && doc.requestFullscreen) {
  G.fullscreen = () => document.fullscreenElement ? document.exitFullscreen().catch(() => { }) : fill();
  // starting or resuming a game takes the whole screen
  root.addEventListener('click', e => { const a = e.target.closest('[data-a]')?.dataset.a; if (/^(go\d|ch\d|continue|resume)$/.test(a || '') && !document.fullscreenElement) fill(); }, true);
}
let awake = null; const wake = async () => { try { if (!awake || awake.released) awake = await navigator.wakeLock?.request('screen'); } catch { awake = null; } };
addEventListener('pointerup', () => { if (!G.ready) return; const c = G.audio?.c; if (c && c.state !== 'running' && G.state !== 'pause') c.resume?.().catch?.(() => { }); if (G.state === 'play') wake(); }); // phones stop sound after a call or a lock

await import('./main.js');
const hit = G.hit; G.hit = s => { hit(s); if (G.settings.buzz && s > 0) try { navigator.vibrate?.(Math.round(10 + s * 260)); } catch { /* not on this phone */ } };
