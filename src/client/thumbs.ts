// Small pictures of fish, gear and people for the menus, photographed with the game's own renderer.
import * as THREE from 'three';
import type { Look } from '../net/protocol.ts';
import { FishBody } from './gfx/fish.ts';
import { exact } from './gfx/geo.ts';
import { bobber, gear, issued, PARTS } from './gfx/gear.ts';
import { BRASS, kit } from './gfx/make/tools.ts';
import { partGeo } from './gfx/spent.ts';
import { FIN } from './gfx/steel.ts';
import { W } from '../shared/content.ts';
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
/** How much more light a picture needs until what is in it is as bright as `want` (0 to 255). A black gun on a dark belt is a hole otherwise. */
export function exposure(d: ArrayLike<number>, want: number): number { let s = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3]! > 128) { s += d[i]! * .21 + d[i + 1]! * .71 + d[i + 2]! * .08; n++; } return n ? Math.min(4.5, Math.max(.75, (want / Math.max(4, s / n)) ** 1.7)) : 1; }
/** What each gun fires: how long and how thick the real one is, in metres, and how many are in the picture. */
export const ROUNDS: Record<number, { l: number; d: number; n: number }> = { [W.flare]: { l: .08, d: .0265, n: 3 }, [W.staple]: { l: .0297, d: .0099, n: 5 }, [W.shred]: { l: .065, d: .0224, n: 4 }, [W.harpoon]: { l: .0855, d: .0136, n: 4 } };
/** One fresh round, standing on its base. The gun's own where its model has one that is whole, or else one made here. */
export function cartridge(i: number): THREE.BufferGeometry {
  const { l, d } = ROUNDS[i]!, V = new THREE.Vector3(), stand = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); const b = g.boundingBox!, c = b.getCenter(V); g.translate(-c.x, -b.min.y, -c.z); g.computeBoundingBox(); return g; };
  if (gear(i + 1).hi.getAttribute('aSway')) { const own = partGeo(gear(i + 1).hi, PARTS.round); if (own.getAttribute('position').count) { stand(own.rotateX(Math.PI / 2)); own.boundingBox!.getSize(V); if (Math.abs(V.y - l) < l * .06 && V.x > d * .95 && V.x < d * 1.25 && Math.abs(V.x - V.z) < d * .06) return own; } own.dispose(); }
  const g = kit(), COPPER = exact('#b87145'), LEAD = exact('#6d5a49'), PRIMER = exact('#b9bcc0'), cap = (r: number) => g.tex(FIN.polished).turn([[0, -.0001], [r, -.0001], [r, .0004], [0, .0004]], 14, PRIMER, {}, 0);
  if (i === W.staple) { g.tex(FIN.brass).turn([[0, 0], [.00497, 0], [.00497, .0012], [.0044, .0016], [.0044, .0024], [.00496, .0031], [.00484, .0192], [0, .0192]], 26, BRASS, {}, .0002); g.tex(FIN.polished).turn([[0, .019], [.0045, .019], [.0045, .0218], [.0042, .0248], [.0034, .0274], [.0021, .0291], [.0009, .0297], [0, .0297]], 26, COPPER, {}, .0003); cap(.0022); }
  else if (i === W.harpoon) { g.tex(FIN.brass).turn([[0, 0], [.0068, 0], [.0068, .0013], [.0061, .0018], [.0061, .0028], [.0067, .0036], [.0063, .0535], [.0044, .058], [.0043, .0655], [0, .0655]], 28, BRASS, {}, .0002); g.tex(FIN.polished).turn([[0, .065], [.0039, .065], [.0039, .07], [.0036, .0745], [.0029, .0795], [.0019, .0835], [.0013, .0843], [0, .0843]], 26, COPPER, {}, .0003); g.turn([[0, .0842], [.0012, .0842], [.0009, .0853], [0, .0855]], 14, LEAD, {}, .0001); cap(.0027); }
  else if (i === W.shred) { const RED = exact('#8c2a20'); g.tex(FIN.brass).turn([[0, 0], [.0112, 0], [.0112, .0016], [.0104, .0022], [.0104, .0165], [0, .0165]], 28, BRASS, {}, .0003); g.tex(FIN.poly).plate(Array.from({ length: 40 }, (_, k): [number, number] => { const a = k / 40 * 6.28319, q = k % 2 ? .01015 : .0098; return [Math.cos(a) * q, Math.sin(a) * q]; }), .044, RED, { y: .0385, rx: -Math.PI / 2 }, 0); g.turn([[0, .0602], [.0101, .0602], [.0101, .0628], [.0092, .065], [.0082, .0648], [.003, .0626], [0, .0624]], 28, RED, {}, .0002); /* the folds that hold the shot in */ for (let k = 0; k < 6; k++) { const a = k * 1.0472; g.box(.0011, .0008, .0074, RED, { x: Math.sin(a) * .0046, y: .0641, z: Math.cos(a) * .0046, ry: a }, .0002); } cap(.0031); }
  else { const CARD = exact('#8a3a26'), WAX = exact('#a4442c'); g.tex(FIN.brass).turn([[0, 0], [.0153, 0], [.0153, .0016], [.0131, .0022], [.0131, .003], [.0133, .0036], [.0133, .0205], [0, .0205]], 28, BRASS, {}, .0003); g.tex(FIN.paper).turn([[0, .0205], [.0131, .0205], [.0131, .0735], [0, .0735]], 28, CARD, {}, .0004); g.turn([[0, .048], [.01325, .048], [.01325, .06], [0, .06]], 28, exact('#b9aa86'), {}, .0001); g.turn([[0, .0735], [.013, .0735], [.013, .0775], [.0118, .08], [.0098, .08], [.0092, .0788], [0, .0788]], 26, WAX, {}, .0003); cap(.0033); }
  return stand(g.build());
}
/** How each weapon lies in its picture: turned until you look at its right side, where the cases come out, and then muzzle up. A long thing has most room from corner to corner. */
const LIE: readonly (readonly [turn: number, up: number])[] = [[-1.5, .72], [-1.36, .34], [-1.36, .3], [-1.42, .66], [-1.42, .68], [-.62, -.16]];
export class Thumbs {
  st: Stage; cache = new Map<string, string>(); scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(26, 1, .05, 60); rt: THREE.WebGLRenderTarget; out: THREE.WebGLRenderTarget; q = new THREE.Scene(); qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); m: THREE.ShaderMaterial; buf = new Uint8Array(S * S * 4); cv = document.createElement('canvas'); private px: HTMLCanvasElement | null = null;
  constructor(st: Stage) {
    this.st = st; this.cv.width = this.cv.height = S; this.rt = new THREE.WebGLRenderTarget(S, S, { type: THREE.HalfFloatType, samples: 4 }); this.out = new THREE.WebGLRenderTarget(S, S, { depthBuffer: false }); this.m = new THREE.ShaderMaterial({ uniforms: { t: { value: this.rt.texture }, gain: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D t; uniform float gain; void main(){ vec4 c=texture2D(t,v); vec3 x=c.rgb/max(c.a,.001)*.86*gain; x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); x=pow(x,vec3(1./2.2)); float l=dot(x,vec3(.21,.71,.08)); x=mix(vec3(l),x,1.12); gl_FragColor=vec4(x,c.a); }', depthTest: false, depthWrite: false, blending: THREE.NoBlending }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const o = new THREE.Mesh(g, this.m); o.frustumCulled = false; this.q.add(o);
    const sun = new THREE.DirectionalLight('#fff3dc', 3.1), rim = new THREE.DirectionalLight('#a9d8ff', 1.7); sun.position.set(-3, Y + 5, 5); sun.target.position.set(0, Y, 0); rim.position.set(4, Y + 2, -4); rim.target.position.set(0, Y, 0); this.scene.add(sun, sun.target, rim, rim.target, new THREE.HemisphereLight('#dff1ff', '#b59b8a', 1.1)); this.scene.fog = new THREE.Fog('#fff', 900, 1000);
  }
  private shoot(o: THREE.Object3D, cx: number, cy: number, cz: number, tx: number, ty: number, tz: number, fov = 26, fit = false, small = 0, want = 0): string {
    const r = this.st.r, c = this.cam; this.scene.add(o); this.scene.environment = this.st.env?.texture ?? null; this.scene.environmentIntensity = .5; c.fov = fov; c.position.set(cx, Y + cy, cz); c.lookAt(tx, Y + ty, tz); c.updateProjectionMatrix(); c.updateMatrixWorld(); const eye = U.uEye.value.clone(), old = r.getRenderTarget(), col = new THREE.Color(); r.getClearColor(col); const al = r.getClearAlpha(); U.uEye.value.copy(c.position); r.setClearColor(0, 0); const take = () => { r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, c); r.setRenderTarget(this.out); r.render(this.q, this.qc); r.readRenderTargetPixels(this.out, 0, 0, S, S, this.buf); }, G = this.m.uniforms.gain!; G.value = 1; take(); if (want) G.value = exposure(this.buf, want);
    if (fit) { let x0 = S, x1 = 0, y0 = S, y1 = 0; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (this.buf[(y * S + x) * 4 + 3]! > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 > x0) { const w = Math.max(x1 - x0, y1 - y0) * 1.07 + 2; c.setViewOffset(S, S, (x0 + x1) / 2 - w / 2, S - (y0 + y1) / 2 - w / 2, w, w); take(); c.clearViewOffset(); } } // second photo, zoomed so that it fills the frame
    G.value = 1; r.setRenderTarget(old); r.setClearColor(col, al); U.uEye.value.copy(eye); this.scene.remove(o);
    const k = this.cv.getContext('2d')!, d = k.createImageData(S, S); for (let y = 0; y < S; y++) d.data.set(this.buf.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4); k.putImageData(d, 0, 0); if (small) { const n = small, p = this.px ??= document.createElement('canvas'); p.width = p.height = n; const q = p.getContext('2d', { willReadFrequently: true })!; q.imageSmoothingQuality = 'high'; q.clearRect(0, 0, n, n); q.drawImage(this.cv, 0, 0, n, n); const i = q.getImageData(0, 0, n, n); pixels(i.data, n); q.putImageData(i, 0, 0); return p.toDataURL('image/png'); } return this.cv.toDataURL('image/webp', .9);
  }
  private get(k: string, f: () => string) { let r = this.cache.get(k); if (!r) { r = f(); this.cache.set(k, r); } return r; }
  fish(i: number, gold = false) { return this.get(`f${i}${gold ? 'g' : ''}`, () => { const b = new FishBody(i, gold), L = b.f.L; b.jaw(.55); b.m.u.uLimb.value.y = .35; b.m.u.uLimb.value.w = .5; b.m.u.uBend.value.y = .35; b.o.position.y = Y; b.o.rotation.y = -1.05; b.o.castShadow = false; const s = 1 / Math.max(L, .72); b.o.scale.setScalar(s); const u = this.shoot(b.o, 0, .5, 4.4, 0, .02, 0, 34, true); b.dispose(); return u; }); }
  private things(i: number, rod: number) { const g = gear(i, rod), o = new THREE.Group(); const k = mesh(g.hi, issued(i, true)); o.add(k); o.traverse(x => { x.castShadow = false; }); return { o, g }; }
  weapon(i: number, small = false) { return this.get('w' + i + (small ? 's' : ''), () => { const { o } = this.things(i + 1, 0), b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()), [turn, up] = LIE[i]!; const w = new THREE.Group(); o.position.sub(c); w.add(o); w.position.y = Y; w.rotation.set(0, turn, up, 'ZYX'); w.scale.setScalar(1.02 / Math.max(z.x, z.y, z.z)); return this.shoot(w, 0, .3, 2.9, 0, 0, 0, 34, true, small ? PX : 0, small ? 118 : 96); }); }
  /** What the box holds: a row of rounds standing on their bases, and one lying in front. */
  ammo(i: number) {
    return this.get('a' + i, () => {
      const { l, d, n } = ROUNDS[i]!, g = cartridge(i), m = issued(i + 1, true), w = new THREE.Group(), step = (g.boundingBox!.max.x - g.boundingBox!.min.x) * 1.12, wide = Math.max(l, step * (n - 1)), put = (x: number, y: number, z: number) => { const o = new THREE.Mesh(g, m); o.castShadow = false; o.position.set(x, y, z); w.add(o); return o; };
      for (let k = 0; k < n - 1; k++) put((k - (n - 2) / 2) * step, 0, k % 2 ? -step * .3 : 0); const o = put(l * .5, d * .5, step * 1.35); o.rotation.set(0, .22, Math.PI / 2);
      w.scale.setScalar(1 / wide); w.position.y = Y - l * .5 / wide; w.rotation.set(.3, -.12, 0); const u = this.shoot(w, 0, .35, 3.1, 0, 0, 0, 34, true, 0, 118); g.dispose(); return u;
    });
  }
  rod(i: number, small = false) { return this.get('r' + i + (small ? 's' : ''), () => { const { o } = this.things(0, i), w = new THREE.Group(); o.position.z = .42; if (small) o.scale.set(2.6, 2.6, 1); w.add(o); w.position.y = Y; w.rotation.set(0, 1.2, .55, 'ZYX'); w.scale.setScalar(.92); const u = this.shoot(w, .22, .5, 2.6, .22, .2, 0, 60, true, small ? PX : 0); return u; }); }
  lure(i: number) { return this.get('l' + i, () => { const o = mesh(bobber(i)); o.castShadow = false; o.position.y = Y + .06; o.scale.setScalar(2.6); const u = this.shoot(o, .5, .2, 2.4, 0, 0, 0, 40, true); o.geometry.dispose(); return u; }); }
  private person(w: Parameters<typeof lookWear> extends never ? never : ReturnType<typeof lookWear>, full: boolean, item = -1) { const p = new Person(w); Object.assign(p.st, { x: 0, y: Y, z: 0, yaw: Math.PI - .32, item }); for (let i = 0; i < 40; i++) p.update(1 / 60); p.mesh.castShadow = false; p.root.updateMatrixWorld(true); const u = full ? this.shoot(p.root, 0, 1.3, 5.9, 0, 1.06, 0, 28, true) : this.shoot(p.root, 0, 1.84 * (w.tall ?? 1), 2.6, 0, 1.74 * (w.tall ?? 1), 0, 20); p.dispose(); return u; }
  npc(i: number) { return this.get('n' + i, () => this.person(npcWear(i), false)); }
  look(l: Look, id = 0, full = true) { return this.get(`p${l.skin}.${l.shirt}.${l.tie}.${l.hat}.${id}.${full ? 1 : 0}`, () => { if (this.cache.size > 160) for (const k of this.cache.keys()) if (k[0] === 'p') { this.cache.delete(k); break; } return this.person(lookWear(l, id), full, full ? 1 : -1); }); }
}
