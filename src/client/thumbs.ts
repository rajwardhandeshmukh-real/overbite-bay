// Small pictures of fish, gear and people for the menus, photographed with the game's own renderer.
import * as THREE from 'three';
import type { Look } from '../net/protocol.ts';
import { FishBody } from './gfx/fish.ts';
import { bobber, gear, issued, PARTS } from './gfx/gear.ts';
import { partGeo } from './gfx/spent.ts';
import type { Hard } from './gfx/steel.ts';
import { W, WEAPONS } from '../shared/content.ts';
import { U } from './gfx/mat.ts';
import { mesh } from './gfx/mat.ts';
import { lookWear, npcWear, Person } from './gfx/people.ts';
import type { Stage } from './gfx/stage.ts';
const S = 256, Y = 500, PX = 30;
/** Make a small picture look drawn in squares: every square is there or not, in few shades, with a dark line round the whole. */
export function pixels(d: Uint8ClampedArray, n: number): void {
  const on = new Uint8Array(n * n); for (let i = 0; i < n * n; i++) { on[i] = d[i * 4 + 3]! > 40 ? 1 : 0; d[i * 4 + 3] = on[i]! * 255; for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.round(d[i * 4 + c]! / 17) * 17; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; if (on[i]) continue; if (x && on[i - 1] || x < n - 1 && on[i + 1] || y && on[i - n] || y < n - 1 && on[i + n]) { d[i * 4] = 18; d[i * 4 + 1] = 21; d[i * 4 + 2] = 22; d[i * 4 + 3] = 255; } }
}
export class Thumbs {
  st: Stage; cache = new Map<string, string>(); scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(26, 1, .05, 60); rt: THREE.WebGLRenderTarget; out: THREE.WebGLRenderTarget; q = new THREE.Scene(); qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); m: THREE.ShaderMaterial; buf = new Uint8Array(S * S * 4); cv = document.createElement('canvas'); private px: HTMLCanvasElement | null = null;
  constructor(st: Stage) {
    this.st = st; this.cv.width = this.cv.height = S; this.rt = new THREE.WebGLRenderTarget(S, S, { type: THREE.HalfFloatType, samples: 4 }); this.out = new THREE.WebGLRenderTarget(S, S, { depthBuffer: false }); this.m = new THREE.ShaderMaterial({ uniforms: { t: { value: this.rt.texture } }, vertexShader: 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D t; void main(){ vec4 c=texture2D(t,v); vec3 x=c.rgb/max(c.a,.001)*.86; x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); x=pow(x,vec3(1./2.2)); float l=dot(x,vec3(.21,.71,.08)); x=mix(vec3(l),x,1.12); gl_FragColor=vec4(x,c.a); }', depthTest: false, depthWrite: false, blending: THREE.NoBlending }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const o = new THREE.Mesh(g, this.m); o.frustumCulled = false; this.q.add(o);
    const sun = new THREE.DirectionalLight('#fff3dc', 3.1), rim = new THREE.DirectionalLight('#a9d8ff', 1.7); sun.position.set(-3, Y + 5, 5); sun.target.position.set(0, Y, 0); rim.position.set(4, Y + 2, -4); rim.target.position.set(0, Y, 0); this.scene.add(sun, sun.target, rim, rim.target, new THREE.HemisphereLight('#dff1ff', '#b59b8a', 1.1)); this.scene.fog = new THREE.Fog('#fff', 900, 1000);
  }
  private shoot(o: THREE.Object3D, cx: number, cy: number, cz: number, tx: number, ty: number, tz: number, fov = 26, fit = false, small = 0): string {
    const r = this.st.r, c = this.cam; this.scene.add(o); this.scene.environment = this.st.env?.texture ?? null; this.scene.environmentIntensity = .5; c.fov = fov; c.position.set(cx, Y + cy, cz); c.lookAt(tx, Y + ty, tz); c.updateProjectionMatrix(); c.updateMatrixWorld(); const eye = U.uEye.value.clone(), old = r.getRenderTarget(), col = new THREE.Color(); r.getClearColor(col); const al = r.getClearAlpha(); U.uEye.value.copy(c.position); r.setClearColor(0, 0); const take = () => { r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, c); r.setRenderTarget(this.out); r.render(this.q, this.qc); r.readRenderTargetPixels(this.out, 0, 0, S, S, this.buf); }; take();
    if (fit) { let x0 = S, x1 = 0, y0 = S, y1 = 0; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (this.buf[(y * S + x) * 4 + 3]! > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 > x0) { const w = Math.max(x1 - x0, y1 - y0) * 1.07 + 2; c.setViewOffset(S, S, (x0 + x1) / 2 - w / 2, S - (y0 + y1) / 2 - w / 2, w, w); take(); c.clearViewOffset(); } } // second photo, zoomed so that it fills the frame
    r.setRenderTarget(old); r.setClearColor(col, al); U.uEye.value.copy(eye); this.scene.remove(o);
    const k = this.cv.getContext('2d')!, d = k.createImageData(S, S); for (let y = 0; y < S; y++) d.data.set(this.buf.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4); k.putImageData(d, 0, 0); if (small) { const n = small, p = this.px ??= document.createElement('canvas'); p.width = p.height = n; const q = p.getContext('2d', { willReadFrequently: true })!; q.imageSmoothingQuality = 'high'; q.clearRect(0, 0, n, n); q.drawImage(this.cv, 0, 0, n, n); const i = q.getImageData(0, 0, n, n); pixels(i.data, n); q.putImageData(i, 0, 0); return p.toDataURL('image/png'); } return this.cv.toDataURL('image/webp', .9);
  }
  private get(k: string, f: () => string) { let r = this.cache.get(k); if (!r) { r = f(); this.cache.set(k, r); } return r; }
  fish(i: number, gold = false) { return this.get(`f${i}${gold ? 'g' : ''}`, () => { const b = new FishBody(i, gold), L = b.f.L; b.jaw(.55); b.m.u.uLimb.value.y = .35; b.m.u.uLimb.value.w = .5; b.m.u.uBend.value.y = .35; b.o.position.y = Y; b.o.rotation.y = -1.05; b.o.castShadow = false; const s = 1 / Math.max(L, .72); b.o.scale.setScalar(s); const u = this.shoot(b.o, 0, .5, 4.4, 0, .02, 0, 34, true); b.dispose(); return u; }); }
  private things(i: number, rod: number) { const g = gear(i, rod), o = new THREE.Group(); const k = mesh(g.hi, issued(i, true)); o.add(k); o.traverse(x => { x.castShadow = false; }); return { o, g }; }
  weapon(i: number, small = false) { return this.get('w' + i + (small ? 's' : ''), () => { const { o } = this.things(i + 1, 0), b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()); const w = new THREE.Group(); o.position.sub(c); w.add(o); w.position.y = Y; w.rotation.set(0, i === 0 ? .5 : 1.12, .12); w.scale.setScalar(1.02 / Math.max(z.x, z.y, z.z)); const u = this.shoot(w, 0, .34, 2.7, 0, 0, 0, 34, true, small ? PX : 0); return u; }); }
  /** What a gun is fed with: two magazines of staples, or three of its shells or harpoon heads, stood on end. */
  ammo(i: number) {
    return this.get('a' + i, () => {
      const { o, g } = this.things(i + 1, 0), m = (o.children[0] as THREE.Mesh).material as Hard, mag = i === W.staple, p = partGeo(g.hi, mag ? PARTS.mag : PARTS.round, i === W.harpoon ? .5 : undefined), w = new THREE.Group(); if (mag) m.u.uRounds.value = WEAPONS[i]!.mag; else p.rotateX(i === W.harpoon ? Math.PI / 2 : -Math.PI / 2); p.computeBoundingBox();
      const z = p.boundingBox!.getSize(new THREE.Vector3()), n = mag ? 2 : 3; for (let j = 0; j < n; j++) { const c = new THREE.Mesh(p, m), k = j - (n - 1) / 2; c.position.set(k * z.x * 1.12, i === W.harpoon ? -Math.abs(k) * z.y * .12 : 0, -Math.abs(k) * z.z * .4); w.add(c); }
      w.position.y = Y; w.rotation.set(mag ? .12 : .34, mag ? -.7 : .3, i === W.harpoon ? -.5 : .1); w.scale.setScalar(1 / Math.max(z.y, z.x * 1.12 * n)); const u = this.shoot(w, 0, .5, 2.7, 0, 0, 0, 34, true); p.dispose(); return u;
    });
  }
  rod(i: number, small = false) { return this.get('r' + i + (small ? 's' : ''), () => { const { o } = this.things(0, i), w = new THREE.Group(); o.position.z = .42; if (small) o.scale.set(2.6, 2.6, 1); w.add(o); w.position.y = Y; w.rotation.set(0, 1.2, .55, 'ZYX'); w.scale.setScalar(.92); const u = this.shoot(w, .22, .5, 2.6, .22, .2, 0, 60, true, small ? PX : 0); return u; }); }
  lure(i: number) { return this.get('l' + i, () => { const o = mesh(bobber(i)); o.castShadow = false; o.position.y = Y + .06; o.scale.setScalar(2.6); const u = this.shoot(o, .5, .2, 2.4, 0, 0, 0, 40, true); o.geometry.dispose(); return u; }); }
  private person(w: Parameters<typeof lookWear> extends never ? never : ReturnType<typeof lookWear>, full: boolean, item = -1) { const p = new Person(w); Object.assign(p.st, { x: 0, y: Y, z: 0, yaw: Math.PI - .32, item }); for (let i = 0; i < 40; i++) p.update(1 / 60); p.mesh.castShadow = false; p.root.updateMatrixWorld(true); const u = full ? this.shoot(p.root, 0, 1.3, 5.9, 0, 1.06, 0, 28, true) : this.shoot(p.root, 0, 1.84 * (w.tall ?? 1), 2.6, 0, 1.74 * (w.tall ?? 1), 0, 20); p.dispose(); return u; }
  npc(i: number) { return this.get('n' + i, () => this.person(npcWear(i), false)); }
  look(l: Look, id = 0, full = true) { return this.get(`p${l.skin}.${l.shirt}.${l.tie}.${l.hat}.${id}.${full ? 1 : 0}`, () => { if (this.cache.size > 160) for (const k of this.cache.keys()) if (k[0] === 'p') { this.cache.delete(k); break; } return this.person(lookWear(l, id), full, full ? 1 : -1); }); }
}
