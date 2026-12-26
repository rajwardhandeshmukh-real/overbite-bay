// What is not drawn because nobody can see it: walls that face the sun in the picture of the shadows, and plants, stones and flowers that are behind you.
import * as THREE from 'three';
/** Things on this layer are only in the shadows, never in the picture: the sun's camera sees it, yours does not. */
export const SHADE = 1;
/** Leaves move in the wind, a little way out of the ball round them. */
const SWAY = .6;
const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), BALL = new THREE.Sphere(), M = new THREE.Matrix4();

/** The sun never moves, and shadows are made of the sides that face away from it. So for a building, which never moves either, that half of its triangles goes to the front of the list, and only those are sent to the picture of the shadows.
 * Call it before the shape has been drawn for the first time. Gives back the thing that throws the shadow, or nothing when this one has to do it the ordinary way. */
export function lee(o: THREE.Mesh, sun: THREE.Vector3): THREE.Mesh | null {
  const g = o.geometry, m = o.material as THREE.Material; if (!o.castShadow || !o.isMesh || (o as THREE.InstancedMesh).isInstancedMesh || g.index || Array.isArray(m) || m.side !== THREE.FrontSide || m.shadowSide !== null || o.customDepthMaterial) return null; o.updateMatrix(); if (!o.matrix.equals(M.identity())) return null; /* it may move */
  const p = g.getAttribute('position'), n = p.count / 3, back: number[] = [], front: number[] = []; for (let i = 0; i < n; i++) { A.fromBufferAttribute(p, i * 3); B.fromBufferAttribute(p, i * 3 + 1).sub(A); N.fromBufferAttribute(p, i * 3 + 2).sub(A); N.crossVectors(B, N).normalize(); (N.dot(sun) < .01 ? back : front).push(i); }
  const order = back.concat(front); for (const a of Object.values(g.attributes) as THREE.BufferAttribute[]) { const k = a.itemSize * 3, was = a.array.slice(); order.forEach((from, to) => { for (let j = 0; j < k; j++) a.array[to * k + j] = was[from * k + j]!; }); }
  if (!g.boundingSphere) g.computeBoundingSphere(); const s = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) s.setAttribute(k, a); s.boundingSphere = g.boundingSphere!.clone(); s.setDrawRange(0, back.length * 3);
  const c = new THREE.Mesh(s, m); c.castShadow = true; c.layers.set(SHADE); o.castShadow = false; o.userData.stands = true; return c;
}

/** How a kind of plant or stone looks: from near, from further away, and how far one can see it at all. */
export interface Kind { near: THREE.BufferGeometry; far?: THREE.BufferGeometry; mat: THREE.Material; depth?: THREE.Material | null; casts: boolean; reach?: number }
export interface Copy { m: THREE.Matrix4; c?: THREE.Color }
/** Which copies are drawn: `fine` is how near one must be to be drawn in full, `reach` the share of its usual distance at which it is gone. */
export interface Ask { fine: number; reach: number }
/** Many copies of one shape. Each is looked at by itself in every frame: the ones in the picture are drawn in the picture, the ones whose shadow can fall into it in the shadows, and nothing else anywhere. Small things grow out of the ground as you come nearer and do not appear all at once. */
export class Flock {
  readonly root = new THREE.Group(); readonly n: number; private k: Kind; private at: Float32Array; private m: Float32Array; private c: Float32Array | null; private d: Float32Array; private see: Uint8Array; private shade: Uint8Array; private full: Uint8Array; private sets: { o: THREE.InstancedMesh; id: Int32Array; s: Float32Array; far: boolean; dark: boolean; size: number }[] = [];
  constructor(k: Kind, list: Copy[]) {
    const n = this.n = list.length; this.k = k; this.at = new Float32Array(n * 4); this.m = new Float32Array(n * 16); this.c = list[0]?.c ? new Float32Array(n * 3) : null; this.d = new Float32Array(n); this.see = new Uint8Array(n); this.shade = new Uint8Array(n); this.full = new Uint8Array(n); for (const g of [k.near, k.far]) if (g && !g.boundingSphere) g.computeBoundingSphere();
    list.forEach((l, i) => { l.m.toArray(this.m, i * 16); if (this.c) l.c!.toArray(this.c, i * 3); BALL.copy(k.near.boundingSphere!); if (k.far) BALL.union(k.far.boundingSphere!); BALL.applyMatrix4(l.m); this.at.set([BALL.center.x, BALL.center.y, BALL.center.z, BALL.radius], i * 4); });
    for (const dark of k.casts ? [false, true] : [false]) for (const g of k.far ? [k.near, k.far] : [k.near]) { const o = new THREE.InstancedMesh(g, k.mat, n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (this.c) { o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); o.instanceColor.setUsage(THREE.DynamicDrawUsage); } if (k.depth) o.customDepthMaterial = k.depth; o.frustumCulled = false; o.receiveShadow = true; o.castShadow = dark; if (dark) o.layers.set(SHADE); else o.userData.stands = k.casts; this.root.add(o); this.sets.push({ o, id: new Int32Array(n).fill(-1), s: new Float32Array(n), far: g === k.far, dark, size: (g.index ? g.index.count : g.getAttribute('position').count) / 3 }); }
    this.whole();
  }
  /** Where everything is, seen from here. `view` and `sun` are what your eyes and the sun's picture take in. */
  look(e: { x: number; z: number }, view: THREE.Frustum, sun: THREE.Frustum) { const a = this.at, sway = this.k.depth ? SWAY : 0; for (let i = 0; i < this.n; i++) { const j = i * 4; this.d[i] = Math.hypot(a[j]! - e.x, a[j + 2]! - e.z); BALL.center.set(a[j]!, a[j + 1]!, a[j + 2]!); BALL.radius = a[j + 3]! + sway; this.see[i] = view.intersectsSphere(BALL) ? 1 : 0; this.shade[i] = this.k.casts && sun.intersectsSphere(BALL) ? 1 : 0; } }
  /** How large copy `i` is drawn in this set, 0 for not at all. One that is drawn in full stays so until it is clearly further away. */
  private size(i: number, far: boolean, dark: boolean, q: Ask): number { if (!(dark ? this.shade : this.see)[i]) return 0; const d = this.d[i]!; if (this.k.far && far === d < q.fine * (this.full[i] ? 1 : .9)) return 0; if (!this.k.reach) return 1; const k = Math.min(1, Math.max(0, (1 - d / (this.k.reach * q.reach)) * 4)); return k * k * (3 - 2 * k); }
  /** What that would cost. */
  cost(q: Ask, o: { a: number; c: number }) { for (const s of this.sets) { let n = 0; for (let i = 0; i < this.n; i++) if (this.size(i, s.far, s.dark, q) > .02) n++; if (n) { o.a += n * s.size; o.c++; } } }
  /** Do it. Only what has changed is written. */
  settle(q: Ask) { for (const s of this.sets) this.fill(s, i => this.size(i, s.far, s.dark, q)); if (this.k.far) for (let i = 0; i < this.n; i++) this.full[i] = this.d[i]! < q.fine * (this.full[i] ? 1 : .9) ? 1 : 0; }
  private fill(s: Flock['sets'][number], size: (i: number) => number) { const M = s.o.instanceMatrix, T = M.array, C = s.o.instanceColor; let n = 0, news = false; for (let i = 0; i < this.n; i++) { const k = size(i); if (k <= .02) continue; if (s.id[n] !== i || s.s[n] !== k) { s.id[n] = i; s.s[n] = k; news = true; for (let j = 0; j < 16; j++) T[n * 16 + j] = this.m[i * 16 + j]! * (j < 12 ? k : 1); if (C) for (let j = 0; j < 3; j++) C.array[n * 3 + j] = this.c![i * 3 + j]!; } n++; } s.o.count = n; s.o.visible = n > 0; if (news) { M.needsUpdate = true; if (C) C.needsUpdate = true; } }
  /** Do they throw shadows? */ get casts() { return this.k.casts; }
  /** Every copy at once, as it looks from far away, for whoever wants a picture of the whole island. The next `settle` puts it right again. */
  whole() { for (const s of this.sets) this.fill(s, () => !s.dark && s.far === !!this.k.far ? 1 : 0); }
}
/** Draw now, or leave the last picture where it is? While nothing in it moves quickly, every second one will do. */
export class Lull { private left = 0; /** Draw the next one whatever happens: there is nothing on the screen. */ wake() { this.left = 0; } due(quick: boolean): boolean { if (quick || !this.left) { this.left = 1; return true; } this.left = 0; return false; } }
