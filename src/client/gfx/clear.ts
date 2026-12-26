// A hand on its way from one place to another goes round the thing it belongs to, not through it.
// Each thing is kept as a coarse map: for every square centimetre seen from the side, how far it reaches to the left and to the right.
import * as THREE from 'three';
import { gear, PARTS, type Part } from './gear.ts';
import { finger, PALM, POSES, type Pose } from './grasp.ts';
import { GRIPS, OPENS } from './grips.ts';
import type { Place } from './play/kind.ts';
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const D = .01, Y0 = -.16, NY = 40, F0 = -.42, NF = 146, AIR = .011, STEP = .004, FAR = .15;
interface Map2 { part: number; x: Float32Array }
const maps = new Map<string, Map2[]>(), P = new THREE.Vector3(), Q = new THREE.Vector3(), M = new THREE.Matrix4(), Mi = new THREE.Matrix4(), E = new THREE.Vector3();
/** Parts that come off or fold away, and do not count as something in the way. */
const LOOSE = new Set<number>((['round', 'cover', 'latch', 'trigger'] as Part[]).map(p => PARTS[p])), OWN = new Set<number>([PARTS.barrel, PARTS.mag]);
function chart(item: number): Map2[] {
  const key = String(item); let L = maps.get(key); if (L) return L; L = []; maps.set(key, L); const g = gear(item, 0).lo, p = g.getAttribute('position'), s = g.getAttribute('aSway'), of = new Map<number, Map2>(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    const n = Math.floor(s.getX(i) + .001); if (LOOSE.has(n) || item === 5 && n === PARTS.slide /* the hand is on its way to that handle, not round it */) continue; const k = OWN.has(n) ? n : 0; let m = of.get(k); if (!m) { m = { part: k, x: new Float32Array(NY * NF * 2) }; for (let j = 0; j < m.x.length; j += 2) { m.x[j] = 9; m.x[j + 1] = -9; } of.set(k, m); L.push(m); }
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); const N = Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / .006) || 1;
    for (let u = 0; u <= N; u++) for (let v = 0; v <= N - u; v++) { const w = N - u - v, x = (a.x * u + b.x * v + c.x * w) / N, y = (a.y * u + b.y * v + c.y * w) / N, f = -(a.z * u + b.z * v + c.z * w) / N, iy = Math.floor((y - Y0) / D), jf = Math.floor((f - F0) / D); if (iy < 0 || jf < 0 || iy >= NY || jf >= NF) continue; const o = (jf * NY + iy) * 2; if (x < m.x[o]!) m.x[o] = x; if (x > m.x[o + 1]!) m.x[o + 1] = x; }
  } return L;
}
const taken = (m: Map2, p: THREE.Vector3): boolean => { const iy = Math.floor((p.y - Y0) / D), jf = Math.floor((-p.z - F0) / D); if (iy < 0 || jf < 0 || iy >= NY || jf >= NF) return false; const o = (jf * NY + iy) * 2; return p.x > m.x[o]! - AIR && p.x < m.x[o + 1]! + AIR; };
const dots: Float32Array = new Float32Array(3 * 40);
/** How far a hand here must move this way until no part of it is in the thing. All in the space of the thing. */
export function escape(item: number, parts: readonly THREE.Matrix4[], at: THREE.Vector3, q: THREE.Quaternion, pose: Pose, left: boolean, dir: THREE.Vector3, held = false): number {
  let n = 0; const e = left ? -1 : 1, put = (x: number, y: number, z: number) => { P.set(x * e, y, z).applyQuaternion(q).add(at); dots[n++] = P.x; dots[n++] = P.y; dots[n++] = P.z; }; for (let f = 0; f < 5; f++) for (const c of finger(f, pose)) { put((c.a[0] + c.b[0]) / 2, (c.a[1] + c.b[1]) / 2, (c.a[2] + c.b[2]) / 2); put(c.b[0], c.b[1], c.b[2]); } for (const c of PALM.slice(0, 5)) put((c.a[0] + c.b[0]) / 2, (c.a[1] + c.b[1]) / 2, (c.a[2] + c.b[2]) / 2);
  let far = 0; for (const m of chart(item)) { if (m.part === PARTS.mag && held || m.part && Math.abs(parts[m.part]!.determinant()) < 1e-6) continue; /* it is in the hand, or gone */ if (m.part) Mi.copy(parts[m.part]!).invert(); E.copy(dir); if (m.part) E.transformDirection(Mi); for (let i = 0; i < n; i += 3) { Q.set(dots[i]!, dots[i + 1]!, dots[i + 2]!); if (m.part) Q.applyMatrix4(Mi); for (let s = FAR; s >= far; s -= STEP) { P.copy(Q).addScaledVector(E, s); if (taken(m, P)) { far = Math.min(FAR, s + STEP); break; } } } } return far;
}
const FREE = (p: Place) => p === 'away';
/** On the flare pistol the thumb goes to the hammer and back while the rest of the hand stays round the handle: nothing to go round. */
const THUMB: readonly Place[] = ['grip', 'bolt', 'hammer'], /** And the hand that brings a cartridge stays where it is while its thumb goes round to push. */ PUSH: readonly Place[] = ['mag', 'port'];
/** 0 at a place where the hand is meant to touch, 1 on the way. */
export function between01(a: Place, b: Place, u: number, item: number): number { if (item === 2 && [THUMB, PUSH].some(l => l.includes(a) && l.includes(b))) return 0; if (a === b) return FREE(a) ? 1 : 0; const near = (k: number) => 1 - ss(0, .11, k); return 1 - Math.max(FREE(a) ? 0 : item === 2 && a === 'mag' ? near(u * 3.5) /* it lets go of a shell in an open barrel, and that shuts at once */ : near(a === 'support' ? u * (item === 5 ? 2.4 : 1.6) : u), FREE(b) ? 0 : near(1 - u)); }
/** Which way out: from under a gun downwards, otherwise to the hand's own side. The magazine of the rifle is flush with its belly, and the fingers lie round it as they do round the fore-end: that hand comes and goes straight from below. And one that reaches over the shotgun into its port has its fingers hooked round the far side: it comes and goes from above. */
export function wayOut(a: Place, b: Place, u: number, left: boolean, o: THREE.Vector3, item = 0): THREE.Vector3 { const low = (p: Place) => p === 'support' || p === 'under' || p === 'tap' || p === 'mag' && item === 5 ? 1 : 0, k = low(a) * (1 - u) + low(b) * u, up = item === 4 && left ? a === 'port' ? 1 - ss(.1, .6, u) : b === 'port' ? ss(.4, .9, u) : 0 : 0; if (up > 0) o.set(-1 + .75 * up, 1.3 * up - 1.6 * k * k * (1 - up), 0).normalize(); else o.set(left ? item === 5 ? .85 * k - 1 : -1 : 1, left ? -1.6 * k * k : .35, 0).normalize(); return o; }
/** The thumb that lies over the stock of the rifle: up in the air above it, and then down along the right side, where the bolt can pass on its way back. */
const UP = [1.28, -.63, .13, .34, .6], ASIDE = [.6, -.2, 1.2, .5, .4], BACK = .03, STAY = .3;
/** A hand round the stock of the rifle comes off with thumb and fingers first and with the palm last, and closes in the other order. As long as the bolt stands open the thumb stays on the right. `v`: how far it is from the grip, `bolt`: how far that is drawn, in metres. */
export function loosen(pose: number[], v: number, bolt: number): void {
  const off = ss(0, .12, v), k = Math.max(off, ss(0, BACK, bolt)), back = ss(.2, .5, v), o = off * (1 - back) * .8; if (o > 0) for (let i = 0; i < 16; i++) pose[i]! += ((i ? POSES.open[i]! : .12) - pose[i]!) * o;
  if (k > 0 && back < 1) for (let i = 0; i < 5; i++) { const n = pose[16 + i]!, t = k < .5 ? n + (UP[i]! - n) * k * 2 : UP[i]! + (ASIDE[i]! - UP[i]!) * (k * 2 - 1); pose[16 + i] = t + (n - t) * back; }
}
/** Where fingers go that have to let something past: straight. And the thumb: far out, up over the top, back beside the hand, or out sideways and round. */
const STRAIGHT = [0, .1, .06] as const; export const THUMBS: readonly (readonly number[])[] = [[1.25, .1, 1, .05, .05], [.95, -.5, 1, .1, .1], [.35, -.35, .9, .1, .1], [1.4, .6, .2, 0, .6]];
export const wayKey = (item: number, left: boolean, a: Place, b: Place) => `${item}.${left ? 'L' : 'R'}.${a}>${b}`;
/** Opens one finger this far. */
export function open(pose: number[], f: number, k: number, thumb = 0): void { if (k <= 0) return; if (f < 4) for (let i = 0; i < 3; i++) { const j = f * 4 + 1 + i; pose[j]! += (STRAIGHT[i]! - pose[j]!) * k; } else for (let i = 0; i < 5; i++) pose[16 + i]! += (THUMBS[thumb]![i]! - pose[16 + i]!) * k; }
/** The same for a hand that stays at a place and goes along with a part, like the one that pushes shells into a tube: by how far its wrist is from where the seat has it, a centimetre at a step. */
export const stayKey = (item: number, left: boolean, a: Place) => `${item}.${left ? 'L' : 'R'}.${a}`, SEAT: Partial<Record<Place, string>> = { mag: 'LeftHand_Mag', cock: 'LeftHand_Cock', slap: 'LeftHand_Slap', tap: 'LeftHand_Tap', under: 'LeftHand_Tap', port: 'LeftHand_Port', bolt: 'RightHand_Bolt' };
/** How far that is, in steps, or -1: at that place there is nothing to go along with. */
export function along(item: number, a: Place, p: THREE.Vector3): number { const g = SEAT[a] && GRIPS[`${item}.Socket_${SEAT[a]}`]; return g ? Math.min(15.999, Math.hypot(p.x - g.at[0] * g.side, p.y - g.at[1], p.z - g.at[2]) * 100) : -1; }
const row = (S: string | undefined, f: number, x: number): number => { if (!S || x < 0) return 0; const i = Math.floor(x), o = 1 + f * 17 + i; return (+S[o]! * (1 - x + i) + +S[o + 1]! * (x - i)) / 9; };
/** Fingers that close or let go do it round the thing and not through it. OPENS says how far each one opens on the way, from 0 to 9: first which way the thumb goes, then a row of seventeen for each finger. scripts/bake-grips.ts works it out picture by picture with the real shapes: the least that lets everything past. */
function past(pose: number[], item: number, left: boolean, a: Place, b: Place, u: number, w: number, p: THREE.Vector3): void {
  const go = a !== b && u > 0 && u < 1 ? OPENS[wayKey(item, left, a, b)] : undefined, A = OPENS[stayKey(item, left, a)], B = a === b ? undefined : OPENS[stayKey(item, left, b)]; if (!go && !A && !B) return; const v = a === b ? 0 : ss(0, 1, u), xa = A ? along(item, a, p) : -1, xb = B ? along(item, b, p) : -1, way = go ?? (v < .5 ? A ?? B : B ?? A)!;
  for (let f = 0; f < 5; f++) open(pose, f, Math.max(row(go, f, u * 16), row(A, f, xa) * (1 - v), row(B, f, xb) * v) * w, +way[0]!);
}
/** Keeps one hand clear, and does it smoothly: out of the way at once, back at leisure. */
export class Dodge {
  private at = new THREE.Vector3(); private want = new THREE.Vector3(); private dir = new THREE.Vector3(); private p = new THREE.Vector3(); private q = new THREE.Quaternion(); private r = new THREE.Quaternion();
  /** `hold`: where the thing is. Moves `h` out of it. `w` is how much this matters now. */
  run(dt: number, item: number, parts: readonly THREE.Matrix4[], hold: THREE.Matrix4, h: { p: THREE.Vector3; q: THREE.Quaternion; pose: Pose }, a: Place, b: Place, u: number, left: boolean, w: number, held = false): void {
    this.round(dt, item, parts, hold, h, a, b, u, left, w, held); if (item > 1 && item < 6) past(h.pose as number[], item, left, a, b, u, w, this.p.copy(h.p).applyMatrix4(M.copy(hold).invert())); /* the fingers last: they never change the road of the hand */
  }
  private round(dt: number, item: number, parts: readonly THREE.Matrix4[], hold: THREE.Matrix4, h: { p: THREE.Vector3; q: THREE.Quaternion; pose: Pose }, a: Place, b: Place, u: number, left: boolean, w: number, held: boolean): void {
    if (item === 5 && !left && (a === 'grip' || b === 'grip')) { const v = a === b ? 0 : a === 'grip' ? u : 1 - u; loosen(h.pose as number[], v, parts[PARTS.slide]!.elements[14]!); if (v > 0 && v < STAY) { /* the palm waits for them */ const m = ss(0, STAY, v), G = GRIPS['5.Socket_RightHand_Primary']!; this.r.setFromRotationMatrix(hold); h.p.lerp(this.p.set(G.at[0]!, G.at[1]!, G.at[2]!).applyMatrix4(hold), 1 - m); h.q.slerp(this.q.set(G.q[0]!, G.q[1]!, G.q[2]!, G.q[3]!).premultiply(this.r), 1 - m); } }
    const k = w * between01(a, b, u, item); this.want.set(0, 0, 0); if (k > .01) { M.copy(hold).invert(); this.p.copy(h.p).applyMatrix4(M); this.r.setFromRotationMatrix(M); this.q.copy(h.q).premultiply(this.r); wayOut(a, b, u, left, this.dir, item); this.want.copy(this.dir).multiplyScalar(escape(item, parts, this.p, this.q, h.pose, left, this.dir, held)); }
    const more = this.want.lengthSq() > this.at.lengthSq(); this.at.lerp(this.want, dt > 0 ? 1 - Math.exp(-dt * (more ? 140 : 16)) : 1); if (k < 1e-3 || this.at.lengthSq() < 1e-7) return; /* exactly there on arrival, however late the rest is */ h.p.add(this.p.copy(this.at).multiplyScalar(1 - (1 - k) ** 2).applyQuaternion(this.r.setFromRotationMatrix(hold)));
  }
}
