// Renderer, room-clipped lights, patched materials and the post stack.
import { THREE, G, clamp, damp, V, fitFov } from './core.js';
import { noiseTexture } from './textures.js';

const SHADOWED = G.mobile ? 1 : 2, CLIPPED = 4, FX = G.mobile ? 1 : 2, N = SHADOWED + CLIPPED + FX;
const shared = {
  uLBMin: { value: Array.from({ length: N }, () => V(-1e4, -1e4, -1e4)) },
  uLBMax: { value: Array.from({ length: N }, () => V(1e4, 1e4, 1e4)) },
  uTime: { value: 0 }, uNoise: { value: null }, uRot: { value: 0 }, uClaim: { value: 0 },
};
export const sharedU = shared;

const lightsChunk = THREE.ShaderChunk.lights_fragment_begin.replace(
  'getPointLightInfo( pointLight, geometryPosition, directLight );',
  `getPointLightInfo( pointLight, geometryPosition, directLight );
   { vec3 bd = max( uLBMin[ i ] - vWP, vWP - uLBMax[ i ] ); directLight.color *= 1.0 - smoothstep( 0.0, 0.22, max( bd.x, max( bd.y, bd.z ) ) ); }`);

/* kinds:
   arch  – walls/floors: corner occlusion + damp stains
   prop  – furniture: light dirt
   skin  – procedural pore/vein bump in bind space
   ghost – skin + rim light, dissolve and dithered opacity */
export function patch(mat, kind = 'prop', extra = {}) {
  const u = mat.userData.u = {};
  for (const k in extra) u[k] = { value: extra[k] };
  if (kind === 'ghost') { u.uDissolve ??= { value: 0 }; u.uRim ??= { value: new THREE.Color(0x88bbff) }; u.uRimP ??= { value: 1 }; u.uAlpha ??= { value: 1 }; u.uJit ??= { value: 0 }; u.uFlash ??= { value: 0 }; u.uFade ??= { value: 0 }; u.uSolid ??= { value: 0 }; }
  const skin = kind === 'skin' || kind === 'ghost';
  if (skin) { u.uVein ??= { value: 0.5 }; u.uPore ??= { value: 1 }; u.uBS ??= { value: 1 }; }
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, shared, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vWN; varying vec3 vBP; uniform float uTime;
        ${kind === 'arch' ? 'attribute vec4 aRoom; attribute vec2 aY; varying vec4 vRoom; varying vec2 vY;' : ''}
        ${kind === 'ghost' ? 'uniform float uJit;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vBP = position;
        ${kind === 'arch' ? 'vRoom = aRoom; vY = aY;' : ''}
        ${kind === 'ghost' ? 'transformed += normal * uJit * ( sin( position.y * 31.0 + uTime * 43.0 ) * sin( position.x * 27.0 - uTime * 31.0 ) );' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wq = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq;
        #endif
        vWP = ( modelMatrix * wq ).xyz; vWN = mat3( modelMatrix ) * objectNormal; }`);
    let f = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vWN; varying vec3 vBP;
        uniform vec3 uLBMin[ ${N} ]; uniform vec3 uLBMax[ ${N} ]; uniform float uTime; uniform sampler2D uNoise; uniform float uRot;
        ${kind === 'arch' ? 'varying vec4 vRoom; varying vec2 vY;' : ''}
        ${skin ? `uniform float uVein, uPore, uBS, uClaim;
          float bh( vec3 p, vec3 w ) {
            p *= uBS;
            vec4 a = texture2D( uNoise, p.zy * 1.9 ) * w.x + texture2D( uNoise, p.xz * 1.9 ) * w.y + texture2D( uNoise, p.xy * 1.9 ) * w.z;
            vec4 b = texture2D( uNoise, p.zy * 9.0 ) * w.x + texture2D( uNoise, p.xz * 9.0 ) * w.y + texture2D( uNoise, p.xy * 9.0 ) * w.z;
            float v = max( smoothstep( 0.055, 0.0, abs( a.g - 0.5 ) ), 0.7 * smoothstep( 0.05, 0.0, abs( a.b - 0.47 ) ) );
            return v * uVein * 0.0022 + ( b.r * 0.0016 + b.b * 0.0010 ) * uPore + a.r * 0.004 * uPore;
          }` : ''}
        ${kind === 'ghost' ? 'uniform float uDissolve, uRimP, uAlpha, uFlash, uFade, uSolid; uniform vec3 uRim;' : ''}
        ${extra.uTat ? 'uniform sampler2D uTat; uniform vec4 uTatR;' : ''}`)
      .replace('#include <lights_fragment_begin>', lightsChunk);
    if (kind === 'arch') f = f.replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 an = abs( normalize( vWN ) );
          float dx = min( vWP.x - vRoom.x, vRoom.z - vWP.x ), dz = min( vWP.z - vRoom.y, vRoom.w - vWP.z );
          float dy = vWP.y - vY.x, dt = vY.y - vWP.y;
          float ao = mix( 1.0, 0.45 + 0.55 * smoothstep( -0.05, 0.8, dx ), 1.0 - an.x ) * mix( 1.0, 0.45 + 0.55 * smoothstep( -0.05, 0.8, dz ), 1.0 - an.z );
          ao *= mix( 1.0, ( 0.5 + 0.5 * smoothstep( -0.05, 0.6, dy ) ) * ( 0.55 + 0.45 * smoothstep( -0.05, 0.6, dt ) ), 1.0 - an.y );
          vec2 wuv = an.y > 0.5 ? vWP.xz * 0.11 : vec2( ( vWP.x + vWP.z ) * 0.13, vWP.y * 0.09 );
          vec4 n1 = texture2D( uNoise, wuv ); vec4 n2 = texture2D( uNoise, wuv * 4.3 + 0.37 );
          float drip = an.y > 0.5 ? 0.0 : smoothstep( 0.52, 0.85, texture2D( uNoise, vec2( ( vWP.x + vWP.z ) * 0.55, vWP.y * 0.035 ) ).r ) * smoothstep( 2.9, 0.4, dt );
          float st = smoothstep( 0.45, 0.8, n1.r * 0.7 + n2.r * 0.35 );
          diffuseColor.rgb *= ao * mix( vec3( 1.0 ), vec3( 0.42, 0.36, 0.27 ), clamp( st * 0.8 + drip * 0.55, 0.0, 0.95 ) );
          float rt = smoothstep( 1.0 - uRot, 1.15 - uRot, n1.g * 0.6 + n2.b * 0.4 );
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.035, 0.012, 0.012 ), rt * 0.93 );
        }`);
    if (kind === 'prop') f = f.replace('#include <map_fragment>', `#include <map_fragment>
        { float n = texture2D( uNoise, vWP.xz * 0.5 + vWP.y * 0.3 ).r; diffuseColor.rgb *= 0.62 + 0.55 * n; }`);
    if (extra.uTat) f = f.replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 tuv = ( vBP.xy - uTatR.xy ) / uTatR.zw; float inb = step( 0.0, tuv.x ) * step( tuv.x, 1.0 ) * step( 0.0, tuv.y ) * step( tuv.y, 1.0 ) * step( 0.0, vBP.z );
          vec4 t = texture2D( uTat, tuv ); diffuseColor.rgb = mix( diffuseColor.rgb, t.rgb * 0.35, t.a * 0.85 * inb ); }`);
    if (skin) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 w = abs( normalize( cross( dFdx( vBP ), dFdy( vBP ) ) ) + 1e-4 ); w = w * w; w /= ( w.x + w.y + w.z );
          vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition );
          float h0 = bh( vBP, w ); float dhx = bh( vBP + dFdx( vBP ), w ) - h0; float dhy = bh( vBP + dFdy( vBP ), w ) - h0;
          vec3 R1 = cross( sy, normal ), R2 = cross( normal, sx ); float det = dot( sx, R1 ) * ( gl_FrontFacing ? 1.0 : -1.0 );
          vec3 g = sign( det ) * ( dhx * R1 + dhy * R2 );
          normal = normalize( abs( det ) * normal - g );
          float vv = smoothstep( 0.09, 0.0, abs( texture2D( uNoise, vBP.zy * 1.9 * uBS ).g * w.x + texture2D( uNoise, vBP.xz * 1.9 * uBS ).g * w.y + texture2D( uNoise, vBP.xy * 1.9 * uBS ).g * w.z - 0.5 ) );
          float bl = texture2D( uNoise, vBP.xy * 0.9 + vBP.z ).b;
          diffuseColor.rgb *= 0.78 + 0.4 * bl;
          ${kind === 'skin' ? 'diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.012, 0.0, 0.02 ), clamp( vv * uClaim * 1.4 + smoothstep( 1.1 - uClaim * 0.8, 1.3 - uClaim * 0.8, bl + 0.35 ) * uClaim, 0.0, 0.96 ) );' : 'diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.25, 0.2, 0.32 ), vv * 0.75 );'}
        }`);
    if (kind === 'ghost') f = f.replace('#include <opaque_fragment>', `
        { vec3 vd = normalize( vViewPosition ); float fr = pow( 1.0 - abs( dot( vd, normal ) ), 2.2 );
          float dn = texture2D( uNoise, vBP.xy * 1.3 + vec2( 0.0, uTime * 0.02 ) ).r * 0.55 + texture2D( uNoise, vBP.zy * 3.1 ).b * 0.45;
          dn = clamp( ( dn - 0.2 ) * 1.6, 0.0, 1.0 );
          float dz = uDissolve * 1.15;
          if ( dn < dz - 0.02 ) discard;
          float al = uAlpha * ( 1.0 - uFade * smoothstep( 0.75, 0.0, vBP.y ) );
          float bn = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) + uTime * 3.7 ) );
          if ( al * ( 0.92 + 0.5 * fr + uSolid ) < bn ) discard;
          outgoingLight += uRim * uRimP * ( fr * 0.9 + 0.02 );
          outgoingLight += uRim * 5.0 * smoothstep( 0.1, 0.0, dn - dz ) * step( 0.01, uDissolve );
          outgoingLight = mix( outgoingLight, vec3( 2.4, 2.2, 2.0 ), uFlash );
        }
        #include <opaque_fragment>`);
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => 'hh-' + kind + (extra.uTat ? 't' : '');
  return mat;
}

const FS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;
const fsMat = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });

export class Renderer {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping;
    r.autoClear = false; r.info.autoReset = false;
    shared.uNoise.value = noiseTexture();
    this.scale = G.mobile ? .85 : 1; this.fps = 60;
    this.fx = { drunk: 0, hurt: 0, rage: 0, cold: 0, desat: 0, fade: 1, flash: 0, warp: 0, roll: 0, white: 0, dream: 0 };
    this.composite = fsMat(COMPOSITE, {
      t: { value: null }, b: { value: null }, uT: { value: 0 }, uAsp: { value: 1 }, uExp: { value: 1 },
      drunk: { value: 0 }, hurt: { value: 0 }, rage: { value: 0 }, cold: { value: 0 }, desat: { value: 0 }, fade: { value: 0 }, flash: { value: 0 }, warp: { value: 0 }, white: { value: 0 }, dream: { value: 0 }, uNoise: shared.uNoise });
    this.bright = fsMat(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); for(int i=0;i<4;i++){ vec2 o = vec2( i==0||i==2 ? -1. : 1., i<2 ? -1. : 1. ); c += min( texture2D( t, vUv + o*px ).rgb, vec3(12.) ); } c*=.25; float l = max(c.r,max(c.g,c.b)); gl_FragColor = vec4( c * smoothstep( .55, 1.6, l ) + c*.05, 1. ); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.blur = fsMat(`varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t,vUv).rgb*.196; c += (texture2D(t,vUv+d*1.41).rgb+texture2D(t,vUv-d*1.41).rgb)*.297; c += (texture2D(t,vUv+d*3.29).rgb+texture2D(t,vUv-d*3.29).rgb)*.094; c += (texture2D(t,vUv+d*5.3).rgb+texture2D(t,vUv-d*5.3).rgb)*.011; gl_FragColor=vec4(c,1.); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.composite); this.quad.frustumCulled = false;
    this.fsScene = new THREE.Scene(); this.fsScene.add(this.quad); this.fsCam = new THREE.Camera();
    this.armCam = new THREE.PerspectiveCamera(58, 1, 0.02, 12); this.armCam.layers.set(1);
    this.makeLights();
    addEventListener('resize', () => this.resize());
    this.resize();
  }
  makeLights() {
    const g = this.lightRoot = new THREE.Group(); G.scene.add(g);
    this.slots = [];
    for (let i = 0; i < N; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 14, 1.8); l.layers.enable(1); l.position.y = 500;
      if (i < SHADOWED) { l.castShadow = true; l.shadow.mapSize.setScalar(G.mobile ? 256 : 512); l.shadow.bias = -0.004; l.shadow.normalBias = 0.03; l.shadow.radius = 2.5; l.shadow.camera.near = 0.08; l.shadow.autoUpdate = false; l.shadow.camera.layers.enable(2); }
      g.add(l); this.slots.push({ l, lamp: null, fade: 0, i });
    }
    this.fxSlots = this.slots.slice(SHADOWED + CLIPPED).map(s => Object.assign(s, { life: 0, max: 1, power: 0 }));
    const s = this.spot = new THREE.SpotLight(0xffe9c8, 0, 24, 0.5, 0.55, 1.0); s.castShadow = true; s.shadow.mapSize.setScalar(G.mobile ? 512 : 1024); s.shadow.bias = -0.0015; s.shadow.normalBias = 0.02; s.shadow.camera.near = 0.15; s.shadow.radius = 2; s.layers.enable(1); s.shadow.camera.layers.enable(5);
    g.add(s, s.target);
    this.hemi = new THREE.HemisphereLight(0x5a6c90, 0x2a2018, 0.42); this.hemi.layers.enable(1); g.add(this.hemi);
  }
  flashLight(pos, color, power, life = 0.25, dist = 9) { // short-lived effect light
    let s = this.fxSlots[0]; for (const q of this.fxSlots) if (q.life < s.life) s = q;
    s.l.position.copy(pos); s.l.color.set(color); s.power = power; s.life = s.max = life; s.l.distance = dist;
  }
  updateLights(dt) {
    const w = G.world, cam = G.camera.position; if (!w) return;
    const lamps = [];
    for (const L of w.lamps) {
      L.update(dt);
      if (!w.visible.has(L.room)) continue;
      if (L.level * L.power < 0.01 && L.target < 0.01) continue;
      L.score = L.pos.distanceTo(cam) - (L.room === G.player?.room ? 6 : 0) - (L.priority || 0); lamps.push(L);
    }
    lamps.sort((a, b) => a.score - b.score);
    const assign = (from, count) => {
      const want = lamps.splice(0, count), slots = this.slots.slice(from, from + count);
      for (const s of slots) if (s.lamp && !want.includes(s.lamp)) { s.fade -= dt * 6; if (s.fade <= 0) { s.fade = 0; s.lamp = null; } }
      for (const L of want) {
        let s = slots.find(q => q.lamp === L); if (!s) { s = slots.find(q => !q.lamp); if (s) { s.lamp = L; s.fade = 0; s.fresh = 1; } }
        if (s) s.fade = Math.min(1, s.fade + dt * 6);
      }
      return slots;
    };
    if (this.snap) dt = 1; this.snap = false;
    const sh = assign(0, SHADOWED), cl = assign(SHADOWED, CLIPPED);
    sh.forEach((s, i) => {
      this.setSlot(s);
      const every = this.lowShadows ? 6 : 2;
      if (s.lamp && (s.fresh || (this.frame + i) % every === 0)) { s.l.shadow.needsUpdate = true; s.fresh = 0; }
    });
    cl.forEach(s => {
      this.setSlot(s);
      if (s.lamp) { const b = s.lamp.room; shared.uLBMin.value[s.i].set(b.x0 - .06, b.y0 - .06, b.z0 - .06); shared.uLBMax.value[s.i].set(b.x1 + .06, b.y1 + .3, b.z1 + .06); }
    });
    for (const s of this.fxSlots) { s.life -= dt; s.l.intensity = s.life > 0 ? s.power * (s.life / s.max) : 0; }
  }
  setSlot(s) {
    const L = s.lamp; if (!L) { s.l.intensity = 0; return; }
    s.l.position.copy(L.pos); s.l.color.copy(L.color); s.l.intensity = L.level * L.power * s.fade; s.l.distance = L.range;
  }
  resize() {
    const [w, h] = G.view(), q = G.settings.quality;
    const base = Math.min(devicePixelRatio || 1, q === 'ultra' ? 2 : 1.25);
    const pr = this.pr || base * (q === 'low' ? 0.55 : q === 'medium' ? 0.75 : this.scale);
    this.lowShadows = q === 'low';
    this.r.setPixelRatio(1); this.r.setSize(w, h, false);
    const W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr));
    if (this.rt) { this.rt.dispose(); this.b1.dispose(); this.b2.dispose(); this.c1.dispose(); this.c2.dispose(); }
    const o = { type: THREE.HalfFloatType, depthBuffer: true, samples: q === 'low' || q === 'medium' || G.mobile && q === 'auto' ? 0 : 4 };
    this.rt = new THREE.WebGLRenderTarget(W, H, o);
    const m = (d) => new THREE.WebGLRenderTarget(Math.max(2, W / d | 0), Math.max(2, H / d | 0), { type: THREE.HalfFloatType, depthBuffer: false });
    this.b1 = m(4); this.b2 = m(4); this.c1 = m(12); this.c2 = m(12);
    this.r.setSize(Math.max(W, 2), Math.max(H, 2), false); // output matches internal res, CSS scales it
    G.camera.aspect = w / h; this.armCam.aspect = w / h; this.armCam.fov = fitFov(58, w / h, .8); this.armCam.updateProjectionMatrix(); G.camera.updateProjectionMatrix();
  }
  warm() { this.r.setRenderTarget(this.rt); this.r.compile(G.scene, G.camera); const f = G.scene.fog; G.scene.fog = null; this.r.compile(G.scene, this.armCam); G.scene.fog = f; this.r.setRenderTarget(null); } // compile every shader up front
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.fsScene, this.fsCam); }
  adapt(dt) { // dynamic resolution in 'auto'
    this.fps = damp(this.fps, 1 / Math.max(dt, 0.001), 1.2, dt);
    this.adaptT = (this.adaptT || 0) + dt;
    if (G.settings.quality !== 'auto' || this.adaptT < 2.5 || this.pr) return;
    this.adaptT = 0; const s = this.scale;
    // a phone in battery saver is locked to 30: shrinking the picture will not help, so stop trying
    if (G.mobile && this.fps > 28 && this.fps < 31.5) { if (this.cap30 === undefined) this.cap30 = 0; if (++this.cap30 > 2) { if (s < .7) { this.scale = .7; this.resize(); } return; } } else this.cap30 = 0;
    if (this.fps < 42) this.scale = Math.max(0.45, s * 0.84); else if (this.fps > 57 && s < 1) this.scale = Math.min(1, s * 1.08);
    if (this.scale < .55 && this.fps < 38) this.lowShadows = true; if (Math.abs(this.scale - s) > 0.02) { const l = this.lowShadows; this.resize(); this.lowShadows ||= l; }
  }
  render(dt) {
    const r = this.r, cam = G.camera; this.frame = (this.frame || 0) + 1; r.info.reset();
    shared.uTime.value = G.time;
    this.updateLights(dt);
    r.setRenderTarget(this.rt); r.setClearColor(G.scene.fog ? G.scene.fog.color : 0, 1); r.clear();
    r.shadowMap.autoUpdate = true;
    r.render(G.scene, cam);
    if (G.arms?.root.visible) {
      this.armCam.position.copy(cam.position); this.armCam.quaternion.copy(cam.quaternion); this.armCam.updateMatrixWorld();
      const fog = G.scene.fog; G.scene.fog = null; r.setRenderTarget(this.rt); r.shadowMap.autoUpdate = false; r.clearDepth(); const sp = this.spot.intensity; this.spot.intensity = sp * .03; for (const q of this.slots) { q.i0 = q.l.intensity; q.l.intensity *= Math.min(.8, .12 + q.l.position.distanceTo(cam.position) * .3); } r.render(G.scene, this.armCam); this.spot.intensity = sp; for (const q of this.slots) q.l.intensity = q.i0; G.scene.fog = fog; r.shadowMap.autoUpdate = true;
    }
    const px = this.bright.uniforms.px.value, bu = this.blur.uniforms;
    this.bright.uniforms.t.value = this.rt.texture; px.set(1 / this.rt.width, 1 / this.rt.height); this.pass(this.bright, this.b1);
    const bl = (a, b, k) => { bu.t.value = a.texture; bu.d.value.set(k / a.width, 0); this.pass(this.blur, b); bu.t.value = b.texture; bu.d.value.set(0, k / b.height); this.pass(this.blur, a); };
    bl(this.b1, this.b2, 1); bu.t.value = this.b1.texture; bu.d.value.set(1 / this.b1.width, 0); this.pass(this.blur, this.c1); bl(this.c1, this.c2, 1.3);
    const u = this.composite.uniforms; u.t.value = this.rt.texture; u.b.value = this.c1.texture; (u.b2 ??= { value: null }).value = this.b1.texture;
    u.uT.value = G.time % 100; u.uAsp.value = cam.aspect; u.uExp.value = 2.65 * G.settings.bright;
    for (const k of ['drunk', 'hurt', 'rage', 'cold', 'desat', 'fade', 'flash', 'warp', 'white', 'dream']) u[k].value = this.fx[k];
    this.pass(this.composite, null);
  }
}

const COMPOSITE = `
varying vec2 vUv; uniform sampler2D t, b, b2, uNoise; uniform float uT, uAsp, uExp, drunk, hurt, rage, cold, desat, fade, flash, warp, white, dream;
vec3 aces( vec3 x ){ x *= 0.62; return clamp( ( x * ( 2.51 * x + 0.03 ) ) / ( x * ( 2.43 * x + 0.59 ) + 0.14 ), 0.0, 1.0 ); }
float h( vec2 p ){ return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
void main(){
  vec2 uv = vUv, c = uv - 0.5; float r2 = dot( c, c );
  float dk = drunk + dream * 0.35;
  uv += dk * 0.012 * vec2( sin( uv.y * 7.0 + uT * 1.3 ), cos( uv.x * 6.0 + uT * 1.1 ) );
  uv += warp * 0.03 * vec2( sin( uv.y * 23.0 + uT * 11.0 ), sin( uv.x * 19.0 - uT * 9.0 ) ) * r2 * 3.0;
  uv -= c * r2 * ( 0.05 * rage + warp * 0.2 );
  float ca = 0.0012 + dk * 0.006 + hurt * 0.008 + warp * 0.012 + rage * 0.003;
  vec2 o = c * ca * 3.0 * ( 0.4 + r2 * 3.0 );
  vec3 col = vec3( texture2D( t, uv + o ).r, texture2D( t, uv ).g, texture2D( t, uv - o ).b );
  if ( dk > 0.01 ) {
    vec2 s = vec2( sin( uT * 0.9 ) * 0.02, cos( uT * 0.7 ) * 0.008 ) * dk;
    col = mix( col, 0.5 * ( texture2D( t, uv + s ).rgb + texture2D( t, uv - s ).rgb ), 0.6 * min( dk, 1.0 ) );
    col = mix( col, texture2D( b2, uv ).rgb * 1.2 + col * 0.6, 0.35 * min( dk, 1.0 ) );
  }
  col += texture2D( b, uv ).rgb * ( 0.55 + dream * 0.6 ) + texture2D( b2, uv ).rgb * 0.35;
  col *= uExp;
  float vg = smoothstep( 0.95, 0.12, r2 * ( 1.35 + hurt * 0.8 ) ); col *= mix( 0.35, 1.0, vg );
  float frost = cold * smoothstep( 0.16, 0.5, r2 + ( texture2D( uNoise, vUv * vec2( uAsp, 1.0 ) * 1.4 ).g - 0.5 ) * 0.32 );
  col = mix( col, vec3( 0.30, 0.42, 0.55 ) * ( 0.25 + 0.5 * texture2D( uNoise, vUv * vec2( uAsp, 1.0 ) * 5.0 ).r ), frost * 0.55 );
  col += vec3( 0.55, 0.02, 0.0 ) * hurt * smoothstep( 0.08, 0.5, r2 );
  col = mix( col, col * vec3( 1.5, 0.62, 0.42 ) + vec3( 0.03, 0.0, 0.0 ), rage * ( 0.45 + 0.4 * smoothstep( 0.05, 0.4, r2 ) ) );
  col = aces( col );
  float l = dot( col, vec3( 0.299, 0.587, 0.114 ) );
  col = mix( col, vec3( l ) * vec3( 0.9, 0.98, 1.08 ), clamp( desat + 0.12, 0.0, 1.0 ) );
  col += flash * vec3( 0.8, 0.85, 1.0 );
  col = pow( max( col, 0.0 ), vec3( 1.0 / 2.2 ) );
  col += ( h( floor( gl_FragCoord.xy ) + fract( uT * 7.13 ) * 91.0 ) - 0.5 ) * ( 0.045 + 0.05 * dk ) * ( 1.0 - 0.5 * l );
  col = mix( col, vec3( 0.93, 0.9, 0.84 ), white ); col *= 1.0 - fade;
  gl_FragColor = vec4( col, 1.0 );
}`;
