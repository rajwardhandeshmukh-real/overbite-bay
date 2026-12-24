// Things that leave a gun: empty magazines and spent shells. Only for the eyes and ears of whoever dropped them; nobody trips over one.
import * as THREE from 'three';
export interface Below { ground: (x: number, z: number, y: number) => number; sea: (x: number, z: number) => number }
export interface Knock { what: 'clatter' | 'splash'; /** How hard, 0 to 1. */ k: number }
const G = 9.8, STAY = 9;
export class Spent {
  p: THREE.Vector3; v: THREE.Vector3; q = new THREE.Quaternion(); spin: THREE.Vector3; r: number; t = 0; still = false; gone = false; private wet = false; private last = 9;
  constructor(p: { x: number; y: number; z: number }, v: { x: number; y: number; z: number }, r: number, spin = { x: 5, y: 1.5, z: 3 }) { this.p = new THREE.Vector3(p.x, p.y, p.z); this.v = new THREE.Vector3(v.x, v.y, v.z); this.spin = new THREE.Vector3(spin.x, spin.y, spin.z); this.r = r; }
  /** Fall for a moment. Says what it knocked against. */
  step(dt: number, W: Below): Knock[] {
    const out: Knock[] = []; this.t += dt; if (this.t > STAY) this.gone = true; if (this.gone || this.still || dt <= 0) return out; const { p, v } = this;
    if (this.wet) { v.multiplyScalar(Math.exp(-dt * 3)); v.y -= dt * 2.2; p.addScaledVector(v, dt); this.turn(dt * .4); if (p.y < W.ground(p.x, p.z, p.y) + this.r || this.t > 3) this.gone = p.y < -.5 || this.t > 3; return out; }
    p.x += v.x * dt; p.z += v.z * dt; p.y += v.y * dt - G * dt * dt / 2; v.y -= G * dt; this.turn(dt); const g = W.ground(p.x, p.z, p.y), s = W.sea(p.x, p.z);
    if (g < s - .05 && p.y < s) { this.wet = true; this.t = 0; out.push({ what: 'splash', k: Math.min(1, -v.y / 6) }); v.multiplyScalar(.3); return out; }
    if (p.y < g + this.r) { p.y = g + this.r; const hit = -v.y; if (hit > .55 && hit < this.last) { this.last = hit * .98; out.push({ what: 'clatter', k: Math.min(1, hit / 5.5) }); v.y = hit * .34; v.x *= .55; v.z *= .55; this.spin.set(this.spin.z * -.7, this.spin.y * .6, this.spin.x * .6); } else { v.set(0, 0, 0); this.still = true; this.settle(); } }
    return out;
  }
  private turn(dt: number) { const w = this.spin.length(); if (w > 1e-4) this.q.premultiply(T.setFromAxisAngle(A.copy(this.spin).divideScalar(w), w * dt)); }
  /** Comes to rest on its side: its long way (up in the gun) ends level with the ground. */
  private settle() { A.set(0, 1, 0).applyQuaternion(this.q); B.set(A.x, 0, A.z); if (B.lengthSq() < 1e-4) B.set(1, 0, 0); this.q.premultiply(T.setFromUnitVectors(A, B.normalize())); }
}
const A = new THREE.Vector3(), B = new THREE.Vector3(), T = new THREE.Quaternion();
/** How a line hangs between two ends: 0 at both, 1 in the middle, whatever its real sag. `ratio` is sag over span: the slacker it is, the fuller the curve. */
export function catenary(u: number, ratio: number): number { const k = Math.min(4, Math.max(.05, ratio * 4)), c = Math.cosh(k); return (c - Math.cosh(k * (2 * u - 1))) / (c - 1); }
/** Only the triangles of one moving part, as a thing of its own, standing around its own middle. `userData.mid` is where that was in the gun. */
export function partGeo(g: THREE.BufferGeometry, part: number): THREE.BufferGeometry {
  const s = g.getAttribute('aSway'), keep: number[] = []; for (let i = 0; i < s.count; i += 3) if (Math.floor(s.getX(i) + .001) === part) keep.push(i, i + 1, i + 2); const o = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) { const k = a.itemSize, src = a.array as Float32Array, d = new (src.constructor as Float32ArrayConstructor)(keep.length * k); keep.forEach((v, i) => { for (let j = 0; j < k; j++) d[i * k + j] = src[v * k + j]!; }); o.setAttribute(n, new THREE.BufferAttribute(d, k, a.normalized)); }
  o.computeBoundingBox(); o.boundingBox!.getCenter(A); o.userData.mid = A.toArray(); o.translate(-A.x, -A.y, -A.z); const w = o.getAttribute('aSway'); for (let i = 0; i < w.count; i++) w.setX(i, 0); o.computeBoundingSphere(); return o;
}
