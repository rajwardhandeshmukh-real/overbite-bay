// Things that leave a hand: empty magazines, a spent flare, the lever of a grenade. Only for the eyes and ears of whoever dropped them; nobody trips over one. The little cases of a burst have a list of their own in brass.ts.
import * as THREE from 'three';
export interface Below { ground: (x: number, z: number, y: number) => number; sea: (x: number, z: number) => number; /** What lies there, and how wet it is. */ surf?: (x: number, z: number, y: number) => { surf: number; wet: number } }
export interface Knock { what: 'clatter' | 'splash'; /** How hard, 0 to 1. */ k: number; surf: number; wet: number }
/** What can lie on the ground and be heard doing it. */
export type Dropped = 'mag' | 'brass9' | 'brass300' | 'hull' | 'flarecase' | 'spoon' | 'grenade';
/** How a thing falls: kilograms, half its length, half its thinnest side, and how it turns as it leaves. `box`: half its size each way, so that a long one touches the ground with its end first. */
export interface Body { kg: number; half: number; lie: number; spin: { x: number; y: number; z: number }; box?: readonly [number, number, number] }
/** Empty weights of the real ones. A long magazine is the curved one for thirty, a short one the steel box of the rifle. */
export function bodyOf(what: Dropped, g: THREE.BufferGeometry): Body {
  const b = g.boundingBox!, x = (b.max.x - b.min.x) / 2, y = (b.max.y - b.min.y) / 2, z = (b.max.z - b.min.z) / 2, half = Math.max(x, y, z); const kg = what === 'mag' ? half > .06 ? .16 : .12 : what === 'grenade' ? .4 : what === 'flarecase' ? .022 : .012;
  return { kg, half, lie: Math.min(x, y, z), box: [x, y, z], spin: what === 'mag' ? { x: 3.4, y: 1.2, z: 2.2 } : what === 'spoon' ? { x: 9, y: 24, z: 7 } : { x: 14, y: 3, z: 6 } };
}
const G = 9.8, STAY = 9;
/** How much of its speed each kind of ground gives back, and how much of its sliding it takes: sand, grass, wood, rock. */
const BOUNCE = [.13, .2, .37, .43], RUB = [.7, .55, .34, .3];
export class Spent {
  kg: number; half: number; box: readonly [number, number, number] | null; private lay = 0;
  p: THREE.Vector3; v: THREE.Vector3; q = new THREE.Quaternion(); spin: THREE.Vector3; r: number; t = 0; still = false; gone = false; private wet = false; private last = 9;
  constructor(p: { x: number; y: number; z: number }, v: { x: number; y: number; z: number }, r: number, spin = { x: 5, y: 1.5, z: 3 }, body: { kg: number; /** Half its length. */ half: number; box?: readonly [number, number, number] } = { kg: .2, half: .02 }) { this.kg = body.kg; this.half = body.half; this.box = body.box ?? null; this.p = new THREE.Vector3(p.x, p.y, p.z); this.v = new THREE.Vector3(v.x, v.y, v.z); this.spin = new THREE.Vector3(spin.x, spin.y, spin.z); this.r = r; }
  /** Fall for a moment. Says what it knocked against. */
  step(dt: number, W: Below): Knock[] {
    const out: Knock[] = []; this.t += dt; if (this.t > STAY) this.gone = true; if (this.gone || this.still || dt <= 0) return out; const { p, v } = this; if (this.lay) { this.settle(dt, W); return out; }
    if (this.wet) { v.multiplyScalar(Math.exp(-dt * 3)); v.y -= dt * 2.2; p.addScaledVector(v, dt); this.turn(dt * .4); if (p.y < W.ground(p.x, p.z, p.y) + this.r || this.t > 3) this.gone = p.y < -.5 || this.t > 3; return out; }
    p.x += v.x * dt; p.z += v.z * dt; p.y += v.y * dt - G * dt * dt / 2; v.y -= G * dt; this.turn(dt); const g = W.ground(p.x, p.z, p.y), s = W.sea(p.x, p.z);
    if (g < s - .05 && p.y < s) { this.wet = true; this.t = 0; out.push({ what: 'splash', k: Math.min(1, -v.y / 6 * (.6 + this.kg * 2)), surf: 4, wet: 1 }); v.multiplyScalar(.3); return out; }
    const foot = this.foot(); if (p.y < g + foot) { p.y = g + foot; const hit = -v.y; if (hit < 0) return out; if (hit > .55 && hit < this.last) { this.last = hit * .98; const on = W.surf?.(p.x, p.z, p.y) ?? { surf: 2, wet: 0 }, m = Math.min(3, Math.max(0, on.surf)), e = (BOUNCE[m] ?? .3) * (on.surf < 2 ? 1 - on.wet * .5 : 1), rub = 1 - (RUB[m] ?? .4); out.push({ what: 'clatter', k: Math.min(1, hit / 5.5), surf: on.surf, wet: on.wet }); v.y = hit * e; v.x *= rub; v.z *= rub;
      /* it lands on one end: the push up there turns it round its middle, the harder the ground the more */ A.set(0, 1, 0).applyQuaternion(this.q); const end = A.y > 0 ? -1 : 1, kick = 3 * (1 + e) * hit / this.half * (.12 + e * .55), lx = A.x * end, lz = A.z * end; this.spin.multiplyScalar(.35 + e * .8); this.spin.x += -lz * kick; this.spin.z += lx * kick; const w = this.spin.length(); if (w > 26) this.spin.multiplyScalar(26 / w); } else { v.set(0, 0, 0); this.lay = 1e-6; this.settle(dt, W); } }
    return out;
  }
  private turn(dt: number) { const w = this.spin.length(); if (w > 1e-4) this.q.premultiply(T.setFromAxisAngle(A.copy(this.spin).divideScalar(w), w * dt)); }
  /** How far its middle is above whatever its lowest corner touches. */
  private foot() { if (!this.box) return this.r; const { x, y, z, w } = this.q, [a, b, c] = this.box; return Math.max(this.r, Math.abs(2 * (x * y + w * z)) * a + Math.abs(1 - 2 * (x * x + z * z)) * b + Math.abs(2 * (y * z - w * x)) * c); }
  /** Topples over and comes to rest on its broadest side, as the ground slopes. A round one lies on its side and does not mind which way up that is. */
  private settle(dt: number, W: Below) {
    this.lay += dt; const { p } = this, e = .05, g = W.ground(p.x, p.z, p.y); N.set(W.ground(p.x - e, p.z, p.y) - W.ground(p.x + e, p.z, p.y), 2 * e, W.ground(p.x, p.z - e, p.y) - W.ground(p.x, p.z + e, p.y)); if (N.y < Math.hypot(N.x, N.z) * .9) N.set(0, 1, 0); N.normalize(); const [a, b, c] = this.box ?? [1, 2, 1]; T.copy(this.q).invert(); A.copy(N).applyQuaternion(T); /* which way is up, seen from the thing itself */
    const s = [a, b, c], most = Math.max(a, b, c), least = Math.min(a, b, c), rod = s.filter(q => q < least * 1.25).length === 2 && most > least * 1.25; if (rod) { if (a === most) A.x = 0; else if (b === most) A.y = 0; else A.z = 0; if (A.lengthSq() < 1e-6) A.set(a === most ? 0 : 1, a === most ? 1 : 0, 0); A.normalize(); } else A.set(a === least ? Math.sign(A.x) || 1 : 0, a !== least && b === least ? Math.sign(A.y) || 1 : 0, a !== least && b !== least ? Math.sign(A.z) || 1 : 0);
    B.copy(A).applyQuaternion(this.q); T.setFromUnitVectors(B, N); const left = 2 * Math.acos(Math.min(1, Math.abs(T.w))), part = left < .02 ? 1 : Math.min(1, dt * (2 + this.lay * 40) / left); this.q.premultiply(T.slerp(I, 1 - part)).normalize(); p.y = g + this.foot(); if (part === 1) this.still = true;
  }
}
const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), T = new THREE.Quaternion(), I = new THREE.Quaternion(), T2 = new THREE.Quaternion();
interface At { x: number; y: number; z: number } interface Turn extends At { w: number }
/** Numbers for one moment of a flight, how long it takes to be where it really is, and how long one waits for a hand that never opens. */
const NUM = 8, JOINS = .6, PATIENCE = .32;
/** Your own grenade is thrown twice: by the rules as soon as the button is let go, and by your hand a tenth of a second later, when the arm has come round. This remembers where the rules have it and shows nothing until the hand opens. From there it flies the same way, a little late at first and a little faster than it is, until both are in one place. */
export class Thrown {
  private h: number[] = []; private since = -1; private late = 0; private from: { p: THREE.Vector3; q: THREE.Quaternion } | null = null; open = false; private off = new THREE.Vector3(); private turn = new THREE.Quaternion(); /** When the news of the throw came. */ readonly told: number;
  constructor(told: number) { this.told = told; }
  /** This is where the rules have it at `t`. */
  put(t: number, p: At, q: Turn) { const h = this.h; if (h.length === NUM && Math.hypot(h[1]! - p.x, h[2]! - p.y, h[3]! - p.z) < 1e-6) h.length = 0; /* it has not set off yet */ if (h.length >= NUM * 240) h.splice(0, NUM); h.push(t, p.x, p.y, p.z, q.x, q.y, q.z, q.w); }
  /** The hand opens, here. Without a place nothing is known about a hand, and it is simply where it is. */
  let(p?: THREE.Vector3, q?: THREE.Quaternion) { if (this.open) return; this.open = true; if (p && q) this.from = { p: p.clone(), q: q.clone() }; }
  /** Where it is to be seen. Says how much of that is still the hand's doing, from 1 down to 0, or -1 while it is not to be seen at all. */
  show(t: number, p: THREE.Vector3, q: THREE.Quaternion): number {
    const h = this.h; if (t - this.told > PATIENCE) this.let(); if (!this.open || !h.length) return -1; if (this.since < 0) { this.since = t; if (this.from) { this.late = t - h[0]!; this.at(h[0]!, p, q); this.off.copy(this.from.p).sub(p); this.turn.copy(this.from.q).multiply(q.invert()); } }
    const k = this.from ? Math.max(0, 1 - (t - this.since) / JOINS) ** 2 : 0; this.at(t - this.late * k, p, q); if (k > 0) { p.addScaledVector(this.off, k); q.premultiply(T.identity().slerp(this.turn, k)); } return k;
  }
  private at(t: number, p: THREE.Vector3, q: THREE.Quaternion) { const h = this.h, n = h.length / NUM; let i = n - 1; while (i > 0 && h[i * NUM]! > t) i--; const a = i * NUM, b = Math.min(n - 1, i + 1) * NUM, u = b > a ? Math.min(1, Math.max(0, (t - h[a]!) / (h[b]! - h[a]! || 1))) : 0; p.set(h[a + 1]!, h[a + 2]!, h[a + 3]!).lerp(A.set(h[b + 1]!, h[b + 2]!, h[b + 3]!), u); q.set(h[a + 4]!, h[a + 5]!, h[a + 6]!, h[a + 7]!).slerp(T2.set(h[b + 4]!, h[b + 5]!, h[b + 6]!, h[b + 7]!), u); }
}
/** How a line hangs between two ends: 0 at both, 1 in the middle, whatever its real sag. `ratio` is sag over span: the slacker it is, the fuller the curve. */
export function catenary(u: number, ratio: number): number { const k = Math.min(4, Math.max(.05, ratio * 4)), c = Math.cosh(k); return (c - Math.cosh(k * (2 * u - 1))) / (c - 1); }
/** Only the triangles of one moving part, as a thing of its own, standing around its own middle. `userData.mid` is where that was in the gun. With `front`, only what sticks out further ahead than that many metres. */
export function partGeo(g: THREE.BufferGeometry, part: number, front = -9): THREE.BufferGeometry {
  const s = g.getAttribute('aSway'), P = g.getAttribute('position'), keep: number[] = []; for (let i = 0; i < s.count; i += 3) if (Math.floor(s.getX(i) + .001) === part && P.getZ(i) < -front) keep.push(i, i + 1, i + 2); const o = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) { const k = a.itemSize, src = a.array as Float32Array, d = new (src.constructor as Float32ArrayConstructor)(keep.length * k); keep.forEach((v, i) => { for (let j = 0; j < k; j++) d[i * k + j] = src[v * k + j]!; }); o.setAttribute(n, new THREE.BufferAttribute(d, k, a.normalized)); }
  o.computeBoundingBox(); o.boundingBox!.getCenter(A); o.userData.mid = A.toArray(); o.translate(-A.x, -A.y, -A.z); const w = o.getAttribute('aSway'); for (let i = 0; i < w.count; i++) w.setX(i, 0); o.computeBoundingSphere(); return o;
}
