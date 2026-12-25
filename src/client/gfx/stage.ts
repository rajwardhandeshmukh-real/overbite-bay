// The set: renderer, sun, sky, sea and island, with quality levels. Knows nothing about players or rules.
import * as THREE from 'three'; import { chipOnly, repaint, tidy } from './geo.ts';
import { TICK } from '../../shared/content.ts';
import { groundAt, waveAmp, waveAt, type Level, mooring } from '../../shared/terrain.ts';
import { Budget } from './budget.ts';
import { Cooler } from './cooler.ts';
import { base, goldMat, GLOWS, loadTiles, shade, U } from './mat.ts';
import { heightTex, litter, makeGrass, makeGround, makeLava, maskTex, plant } from './land.ts';
import { Post } from './post.ts';
import { Probe } from './probe.ts';
import { across, beamU, type Light } from './rays.ts';
import { SOFT } from './steel.ts';
import { makeStructs, type Live } from './props.ts';
import { makeSea, seaU } from './sea.ts';
import { makeSky, MOODS, NOON, setMood, skyU, type Mood } from './sky.ts';
export type Quality = 0 | 1 | 2;
export interface Glow { x: number; y: number; z: number; r: number; c: [number, number, number]; life: number; max: number }
/** Per quality: shadow map size, shadow reach in metres, frames between shadow updates, antialiasing, near and far grass, sea detail, smallest pixel ratio. */
const Q = [{ sm: 1024, reach: 24, every: 3, aa: 0, ao: false, gn: 34, gf: 0, sea: 48, px: 1, bloom: true }, { sm: 1536, reach: 31, every: 2, aa: 2, ao: false, gn: 40, gf: 54, sea: 64, px: 1.25, bloom: true }, { sm: 2048, reach: 33, every: 1, aa: 4, ao: true, gn: 43, gf: 66, sea: 76, px: 1.5, bloom: true }] as const;
// Soft shadows without the library's per-pixel grain, which turns into stripes when the picture is scaled to the screen.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace('float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;', 'float phi = .6;');
/** The most pixels ever drawn, however big the window: each one costs 70 bytes on the chip, and a full screen used to take 200 MB more than an ordinary window. The browser stretches the picture to fit. */
const MOST = 1920 * 1200;
/** Programs that have let go of their text. */
const LEAN = new WeakSet<object>();
const FAR = 2048, v = new THREE.Vector3(), ax = new THREE.Vector3(), ay = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
export class Stage {
  r: THREE.WebGLRenderer; post: Post; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(78, 1, .06, 1400); sun = new THREE.DirectionalLight('#fff', 3); hemi = new THREE.HemisphereLight('#fff', '#888', .4); sky: THREE.Mesh; sea: THREE.Mesh | null = null; level: Level | null = null; key = ''; live: Live | null = null; world = new THREE.Group(); near: THREE.Object3D[] = []; lods: THREE.Object3D[] = []; budget = new Budget(); grass: THREE.Mesh[] = []; mood: Mood = MOODS[0]!; env: THREE.WebGLRenderTarget | null = null; pm: THREE.PMREMGenerator; /** The surroundings as they are right now, for what you hold. */ probe = new Probe(); /** How much of the sun rays belongs to what you hold: `emphasis` in rays.ts. It lasts for one frame, so whoever draws hands says it again. */ hold = 0; private held = 0; private beam: Light = { near: null, nearM: new THREE.Matrix4(), sun: U.uSun.value, color: U.uSunC.value, sky: new THREE.Color(), air: 1, hold: 0, under: 0 }; quality: Quality = 2; scale = 1; glows: Glow[] = []; frame = 0; time = 0; ripI = 0; under = 0; info = { calls: 0, tris: 0 }; tick = 0; w = 0; h = 0; flash = 0; private pushI = 0; private dirty = true;
  constructor(canvas: HTMLCanvasElement) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false; loadTiles(512); this.post = new Post(r); this.pm = new THREE.PMREMGenerator(r); this.sky = makeSky(); this.sun.castShadow = true; this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .05; this.sun.shadow.radius = 2.3; this.scene.fog = new THREE.Fog('#fff', 40, 300); this.scene.add(this.sky, this.sun, this.sun.target, this.hemi, this.world, this.cam);
    // After a driver hiccup or a sleep the graphics chip can forget everything. Paint it all again.
    canvas.addEventListener('webglcontextrestored', () => { loadTiles(512); repaint(); this.pm = new THREE.PMREMGenerator(r); this.probe.lost(); const L = this.level; this.key = ''; if (L) this.setLevel(L); if (this.lunch) this.lunch.scene.environment = this.overcast(); this.dirty = true; });
  }
  get isle() { return this.level?.isle ?? 0; }
  /** Build an island, throwing the last one away. */
  setLevel(L: Level) {
    this.scraps = 4; if (this.key === 'i' + L.isle) { this.level = L; return; } this.built++; this.born = this.time; this.key = 'i' + L.isle; this.clear(); this.level = L; { const b = mooring(L.isle); seaU.uMoor.value.set(b.x, b.z); seaU.uBoat.value.set(b.x, b.z, b.yaw, 0); } const M = this.mood = MOODS[L.isle]!, w = this.world; setMood(M); across(U.uSun.value, beamU.uBeamX.value, beamU.uBeamY.value); this.beam.sky.set(M.glow).multiplyScalar(M.night ? .5 : .8); this.post.mood(M); U.uRim.value.fromArray([[.32, .4, .5], [.75, .5, .32], [.8, .5, .95]][L.isle]!); U.uSkin.value = [1.2, 1.4, 2.8][L.isle]!; U.uH.value?.dispose(); U.uMask.value?.dispose(); U.uH.value = heightTex(L); U.uMask.value = maskTex(L); U.uAmp.value = waveAmp(L.isle); seaU.cShal.value.set(M.shallow); seaU.cDeep.value.set(M.deep);
    this.sun.color.set(M.sunC); this.sun.intensity = M.sunI; this.hemi.color.set(M.mid); this.hemi.groundColor.set(M.under); this.hemi.intensity = M.amb;
    w.add(...makeGround(L), ...plant(L), ...litter(L), ...makeLava(L)); const s = makeStructs(L); this.live = s.live; w.add(s.root); this.near = w.children.filter(o => o.userData.near); this.lods = w.children.filter(o => o.userData.lod); chipOnly(w); /* before anything is drawn, because it takes hold of what is sent from then on */ this.bake(); this.carpet(); this.mirror(s.root); this.dirty = true;
  }
  /** Light from all round: a still picture for the whole island, taken from above the place where everybody arrives, and a living one for your hands. Both show the ground, the sea and the houses, not only the sky. */
  private mirror(root: THREE.Object3D) { const L = this.level!, M = this.mood, p = L.spawns[0]!; seaU.fogC.value.set(M.fog); seaU.fogN.value = M.near; seaU.fogF.value = M.far; U.uMist.value = M.mist; U.uHaze.value.set(M.glow).multiplyScalar(M.shine); this.probe.level(L, root, (this.live?.lights ?? []) as never, M.env); this.env?.dispose(); this.env = this.pm.fromScene(this.probe.set, 0, .1, 400, { position: new THREE.Vector3(p.x, p.y + 7, p.z) }); this.scene.environment = this.env.texture; this.scene.environmentIntensity = M.env; }
  /** Paint the shadows of everything that stands still, once, for the whole island. Beyond the reach of the sharp shadow map these take over, so distant trees and houses stay on the ground without costing anything per frame. */
  private bake() {
    U.uFarK.value = 0; const r = this.r; if (!r.render) return; const F = this.farSun ??= new THREE.DirectionalLight(), S = F.shadow, live = this.live, hid: THREE.Object3D[] = [], hide = (o: THREE.Object3D) => { if (o.visible) { o.visible = false; hid.push(o); } };
    if (!S.map) { S.map = shade(FAR); const c = S.camera; c.left = c.bottom = -84; c.right = c.top = 84; c.near = 1; c.far = 260; c.updateProjectionMatrix(); }
    for (const o of [...this.near, ...this.lods.filter(o => o.userData.lod === 1), ...live?.dentures ?? [], ...live?.boat ? [live.boat] : []]) hide(o); this.world.traverse(o => { if ((o as THREE.Mesh).isMesh && !o.castShadow) hide(o); });
    F.position.copy(U.uSun.value).multiplyScalar(130); F.updateMatrixWorld(); F.target.updateMatrixWorld(); S.updateMatrices(F); const T = new THREE.Scene(), was = r.autoClear, M = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); T.overrideMaterial = M; T.add(this.world); r.autoClear = true; r.setRenderTarget(S.map as THREE.WebGLRenderTarget); r.render(T, S.camera); r.setRenderTarget(null); r.autoClear = was; M.dispose();
    this.scene.add(this.world); for (const o of hid) o.visible = true; U.uFar.value = S.map.depthTexture; U.uFarM.value.copy(S.matrix); U.uFarK.value = 1;
  }
  private farSun: THREE.DirectionalLight | null = null;
  /** Grass and sea, whose detail depends on the quality setting. */
  private carpet() { const q = Q[this.quality]; for (const o of [...this.grass, this.sea]) if (o) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); o.removeFromParent(); } this.grass = [makeGrass(this.isle, true, q.gn)]; if (q.gf) this.grass.push(makeGrass(this.isle, false, q.gf, q.gn * .2)); this.sea = makeSea(q.sea); this.scraps = 4; for (const o of [...this.grass, this.sea]) chipOnly(o); this.world.add(...this.grass, this.sea); }
  private clear() { const keep = new Set<unknown>([base(), goldMat()]), seen = new Set<unknown>(); this.world.traverse(o => { const m = o as THREE.Mesh; if (m.geometry && !seen.has(m.geometry)) { seen.add(m.geometry); m.geometry.dispose(); } for (const k of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) if (!keep.has(k) && !seen.has(k) && !(k as THREE.MeshBasicMaterial).userData.shared) { seen.add(k); (k as THREE.MeshBasicMaterial).map?.dispose(); k.dispose(); } if ((m as THREE.InstancedMesh).isInstancedMesh) (m as THREE.InstancedMesh).dispose(); }); this.world.clear(); this.grass = []; this.sea = null; this.near = []; this.lods = []; this.live = null; this.glows = []; }
  setQuality(q: Quality, scale: number) {
    if (q === this.quality && scale === this.scale && !this.dirty && this.w) return; const swap = q !== this.quality; this.quality = q; this.scale = scale; const o = Q[q], S = this.sun.shadow; SOFT.value = o.aa ? 1 : 0; S.mapSize.set(o.sm, o.sm); S.map?.dispose(); S.map = shade(o.sm); this.dirty = true; const c = S.camera; c.left = c.bottom = -o.reach; c.right = c.top = o.reach; c.near = 1; c.far = 170; c.updateProjectionMatrix(); U.uDetail.value = q ? 1 : .5; this.probe.quality(q); if (swap && this.level) this.carpet(); this.w = 0; this.resize();
  }
  resize() { const o = Q[this.quality], pr = Math.min(devicePixelRatio || 1, o.px, 1.5, Math.sqrt(MOST / (innerWidth * innerHeight))) * this.scale, w = Math.max(320, Math.round(innerWidth * pr)), h = Math.max(200, Math.round(innerHeight * pr)); if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.post.size(w, h, o.aa, o.ao, this.quality); this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix(); }
  // ---- little touches other parts ask for
  ripple(x: number, z: number, a = 1) { this.ripI = (this.ripI + 1) % 10; seaU.uRip.value[this.ripI]!.set(x, z, this.time, a); }
  glow(x: number, y: number, z: number, r: number, c: [number, number, number], life: number) { if (this.glows.length > 24) this.glows.shift(); this.glows.push({ x, y, z, r, c, life, max: life }); }
  /** Grass bends away from up to six things each frame. */
  push(x: number, y: number, z: number, r: number) { if (this.pushI < 6) U.uPush.value[this.pushI++]!.set(x, y, z, r); }
  seaAt(x: number, z: number) { const L = this.level; return L ? waveAt(L.isle, x, z, this.tick, groundAt(L, x, z)) : 0; }
  begin(dt: number, tick: number) { this.time += dt; this.tick = tick / TICK; U.uTime.value = this.time; U.uTick.value = this.tick; this.pushI = 0; }
  /** Draw the frame. The camera must be in place. `held` is a list of lights that live for this frame only. */
  render(dt: number, held: Glow[] = []) {
    const c = this.cam, M = this.mood, e = c.position, L = this.level; if (!L) return; this.lunch?.rise(); c.updateMatrixWorld(); U.uEye.value.copy(e); c.getWorldDirection(v); { const l = Math.hypot(v.x, v.z); if (l > .05) U.uAhead.value.set(v.x / l, v.z / l); } for (let i = this.pushI; i < 6; i++) U.uPush.value[i]!.set(0, -99, 0, 0); seaU.uC.value.set(Math.round(e.x), Math.round(e.z)); this.sky.position.set(0, 0, 0);
    this.under = e.y < this.seaAt(e.x, e.z) - .02 && groundAt(L, e.x, e.z) < 0 ? 1 : 0; const f = this.scene.fog as THREE.Fog; if (this.under) { f.color.set(M.deep).lerp(seaU.cShal.value, .35); f.near = .5; f.far = 24; U.uMist.value = 0; U.uHaze.value.setRGB(0, 0, 0); } else { f.color.set(M.fog); f.near = M.near; f.far = M.far; U.uMist.value = M.mist; U.uHaze.value.set(M.glow).multiplyScalar(M.shine); } seaU.fogC.value.copy(f.color); seaU.fogN.value = f.near; seaU.fogF.value = f.far; this.post.out.uniforms.under!.value = this.under; this.flash = Math.max(0, this.flash - dt * 4); skyU.sFlash.value = this.flash;
    { const q = Q[this.quality]; if (this.dirty || this.frame % q.every === 0) { c.getWorldDirection(v); const l = Math.hypot(v.x, v.z) || 1, d = q.reach * .56, tx = e.x + v.x / l * d, tz = e.z + v.z / l * d, s = U.uSun.value, st = q.reach * 2 / q.sm; ax.crossVectors(up, s).normalize(); ay.crossVectors(s, ax); const p = v.set(tx, 1.5, tz), a = p.dot(ax), b = p.dot(ay); p.addScaledVector(ax, Math.round(a / st) * st - a).addScaledVector(ay, Math.round(b / st) * st - b); this.sun.target.position.copy(p); this.sun.position.copy(p).addScaledVector(s, 90); this.sun.target.updateMatrixWorld(); this.r.shadowMap.needsUpdate = true; this.dirty = false; } }
    this.budget.reserve = this.probe.cost; this.budget.plan(this, dt, [0, 10, 16][this.quality]!, this.quality ? 1 : .6); this.lights(dt, held); const P = this.probe.stale ? this.probe.fresh(this.r, e) : this.probe.step(this.r, e); this.r.info.reset(); this.info = this.post.render(this.scene, c, this.time, 0, this.shine(dt)); for (const k of ['calls', 'tris'] as const) { this.info[k] += P[k]; this.budget.count[k] += P[k]; } this.budget.done(); if (++this.frame % 90 === 0) this.thin(); if (this.scraps && !--this.scraps) tidy();
  }
  /** What the sun does to the air in this frame. */
  private shine(dt: number): Light { const B = this.beam, S = this.sun.shadow; this.held += (this.hold - this.held) * (1 - Math.exp(-dt * 9)); this.hold = 0; beamU.uHold.value = B.hold = this.under ? this.held * .5 : this.held; B.near = S.map?.depthTexture ?? null; B.nearM = S.matrix; B.air = this.mood.rays; B.under = this.under; return B; }
  /** Pictures until the page is swept: by then the chip has everything new. */ private scraps = 0; private built = 0; private born = 0;
  /** May the graphics chip be given homework? Not in the first seconds of an island, when it has its hands full. The first one, behind the title, is different: nobody is playing yet. */
  private get calm() { return this.built < 2 || this.time - this.born > 5; }
  /** The graphics driver keeps the text of every program for as long as it is attached, 14 MB in all. It is only needed until the program is made. */
  private thin() { const gl = this.r.getContext(); for (const p of this.r.info.programs ?? []) { const q = p as unknown as { program: WebGLProgram; vertexShader: WebGLShader; fragmentShader: WebGLShader; isReady(): boolean; getUniforms(): unknown }; if (LEAN.has(p) || !q.isReady()) continue; LEAN.add(p); q.getUniforms(); /* reads what the driver had to say about it, which must come first */ gl.detachShader(q.program, q.vertexShader); gl.detachShader(q.program, q.fragmentShader); } }
  private lunch: Cooler | null = null;
  /** The place where you have lunch, built the first time somebody stops for it. It has its own sky, which is always the overcast one. */
  cooler(): Cooler { return this.lunch ??= new Cooler(this.overcast()); }
  private overcast(): THREE.Texture { const es = new THREE.Scene(), sky = makeSky(); setMood(MOODS[0]!); es.add(sky); this.lunchEnv?.dispose(); this.lunchEnv = this.pm.fromScene(es, 0, .1, 100); setMood(this.mood); sky.geometry.dispose(); (sky.material as THREE.Material).dispose(); return this.lunchEnv.texture; }
  private lunchEnv: THREE.WebGLRenderTarget | null = null;
  /** Get the graphics chip ready for it while something else is on the screen, so that stopping for lunch does not make the picture stick. */
  async warm() {
    const c = this.cooler(), r = this.r, had = new Set<string>(), none = new THREE.Object3D(); c.inside.visible = true; r.compile(none, c.cam, c.scene); r.compile(none, this.cam, this.scene); /* counts the lights: shadows drawn before that get programs nobody uses again */
    const ready = async () => { while (!this.calm) await new Promise(r => setTimeout(r, 200)); }, all = async (o: THREE.Object3D, cam: THREE.Camera, into: THREE.Scene, there = () => true) => { const list: THREE.Object3D[] = []; o.traverse(k => { const m = k as THREE.InstancedMesh; for (const f of [m.material ?? []].flat() as THREE.Material[]) { /* many copies at once, like the coins, need a program of their own */ const id = `${f.uuid} ${!!m.isInstancedMesh} ${!!m.instanceColor}`; if (had.has(id)) continue; had.add(id); const one = m.clone(false); one.material = f; list.push(one); } }); /* one after the other: all at once took 100 MB more for a moment */ for (const k of list) { await ready(); if (!there()) return; const was = r.getRenderTarget(); r.setRenderTarget(this.post.main); const done = r.compileAsync(k, cam, into); r.setRenderTarget(was); await done; } };
    await all(c.scene, c.cam, c.scene); for (let M; M !== this.live?.molar;) { await ready(); M = this.live?.molar; if (M) await all(M.root, this.cam, this.scene, () => M === this.live?.molar); } /* a new island has a new machine */ this.thin(); this.warmed = 1;
  }
  /** 1 when lunch is ready to be drawn once out of sight, 2 when that is done. */ warmed = 0;
  /** Call right before drawing the island: the picture of lunch that this makes is painted over before anybody sees it. */
  rehearse() { if (this.warmed !== 1 || !this.level || !this.calm) return; this.warmed = 2; this.table(); }
  /** Draw lunch instead of the island. Everything it borrows is given back at once. */
  table() {
    const c = this.lunch!, p = this.post, u = p.out.uniforms; c.sit(); const was = { under: u.under!.value, wet: u.wet!.value, sheet: u.sheet!.value, split: u.split!.value, gray: u.gray!.value, hurt: u.hurt!.value, pulse: u.pulse!.value }, spot = u.spot!.value.w, rim = U.uRim.value.clone(); p.mood(NOON); U.uRim.value.set(.3, .36, .42); Object.assign(u.under!, { value: 0 }); for (const k of ['wet', 'sheet', 'split', 'gray', 'hurt', 'pulse']) u[k]!.value = 0; u.spot!.value.w = 0; for (let i = 0; i < GLOWS; i++) { const l = c.lamps[i], g = U.uGlow.value[i]!; if (l) { g.set(l.p[0], l.p[1], l.p[2], l.r); U.uGlowC.value[i]!.set(l.c[0], l.c[1], l.c[2]); } else g.set(0, -99, 0, 1); }
    this.r.shadowMap.needsUpdate = c.stirred; this.r.info.reset(); this.info = p.render(c.scene, c.cam, this.time, c.focus); this.r.shadowMap.needsUpdate = false; this.dirty = true; for (const [k, v] of Object.entries(was)) u[k]!.value = v; u.spot!.value.w = spot; p.mood(this.mood); U.uRim.value.copy(rim); this.frame++;
  }
  private lights(dt: number, held: Glow[]) {
    const e = this.cam.position, t = this.time, l: { s: number; g: Glow; k: number }[] = [], add = (g: Glow, k: number) => { const s = (g.c[0] + g.c[1] + g.c[2]) * k * g.r / (4 + Math.hypot(g.x - e.x, g.y - e.y, g.z - e.z)); if (s > .02) l.push({ s, g, k }); }; for (const g of this.glows) g.life -= dt; this.glows = this.glows.filter(g => g.life > 0); for (const g of this.glows) add(g, Math.pow(g.life / g.max, 1.5)); for (const g of held) add(g, 1); (this.live?.lights ?? []).forEach((o, i) => { add(o as unknown as Glow, 1 - o.f * (.5 + .5 * Math.sin(t * 9 + i * 7) * Math.sin(t * 5.3 + i * 3))); }); l.sort((a, b) => b.s - a.s); for (let i = 0; i < GLOWS; i++) { const o = l[i], p = U.uGlow.value[i]!, c = U.uGlowC.value[i]!; if (o) { p.set(o.g.x, o.g.y, o.g.z, o.g.r); c.set(o.g.c[0] * o.k, o.g.c[1] * o.k, o.g.c[2] * o.k); } else p.set(0, -99, 0, 1); }
  }
}
