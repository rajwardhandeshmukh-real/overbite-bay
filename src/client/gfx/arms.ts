// An arm you can see the end of: shoulder, elbow, wrist and fifteen finger bones in one skin, drawn in one go. Lives in camera space.
import * as THREE from 'three';
import { clamp } from '../../shared/math.ts';
import { Geo, mix, rgb, shade, type RGB } from './geo.ts';
import { finger, KNUCKLE, LEN, PALM, POSES, THICK, THUMB, type Cap, type P3, type Pose } from './grasp.ts';
import type { Mat } from './mat.ts';
import type { Wear } from './people.ts';
import { TX } from './textures.ts';
/** From wrist to elbow, and from elbow to shoulder. */
export const FORE = .262, UPPER = .3;
/** Joint numbers: 0 the palm, then three for each finger, forefinger first, three for the thumb, two halves of the forearm so that it can twist, and the upper arm. */
const F0 = 1, T0 = 13, WRIST = 16, ELBOW = 17, ARM = 18, N = 19; const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Bent straight along -z: the shape every joint starts from. */
function armGeo(w: Wear, s: number): THREE.BufferGeometry {
  const g = new Geo(.008), nails: [number, number][] = [], skin = rgb(w.skin), dark = rgb(shade(w.skin, .86)), warm = mix(skin, rgb('#d2705a'), .16), bed = mix(skin, rgb('#ff9f94'), .3), moon = mix(skin, rgb('#ffe9dc'), .5), rim = mix(skin, rgb('#fff6ea'), .8); g.tex(TX.skin, .22);
  /** A row of slices given from the tip back, because skin must be stretched from far to near. */
  const skinned = (R: [z: number, x: number, y: number, w: number, h: number, square?: number][], seg: number, c: (t: number, a: number) => RGB, cap = false) => g.loft(R.map(([z, x, y, W, H, p]) => ({ z, x: x * s, y, w: W, h: H, p: p ?? 2 })), seg, c, undefined, cap);
  /** A finger is a little thinner just before a joint than in it. Without that the open end of one bone shows as a bright edge outside the next one whenever the joint is bent. */ const NECK = .93;
  /** One bone: round where it meets the last one, so that a bent joint stays smooth outside and folds inside. */
  const bone = (n: number, x: number, y: number, z: number, l: number, a: number, b: number, tip: boolean, seg: number, c0: RGB, c1: RGB, root = 1) => { g.bone(n); const tail = root < 1 ? .55 : 1; /* the root of the thumb must not show through a bent wrist */ const R: [number, number, number, number, number][] = [...tip ? [[z - l - b * .94, x, y, b * .34, b * .3], [z - l - b * .62, x, y, b * .79, b * .74]] as [number, number, number, number, number][] : [], [z - l, x, y, tip ? b : b * NECK, tip ? b * .985 : b * NECK], [z - l * .45, x, y, (a + b) * .492, (a + b) * .488], [z, x, y, a * root, a * root], [z + a * .62 * tail, x, y, a * (root < 1 ? .6 : .78), a * (root < 1 ? .6 : .78)], [z + a * .97 * tail, x, y, a * .2, a * .2]]; const m = R.length - 1; skinned(R, seg, t => { const i = t * m; return mix(c1, c0, clamp((i - (tip ? 2 : 0)) / 2, 0, 1)); }, tip); };
  /** A nail lies in the skin, not on it: its sides and its root are level with the finger, whose eight flat sides it follows, and only the middle stands a third of a millimetre proud. White where it grows out, pink over the flesh, and a pale rim that ends where the finger ends. It stays in the layer of the skin, or it would be grey: only skin lets light through. */
  const nail = (x: number, y: number, z: number, b: number, back: number) => {
    /* from the root to the rim: the sides (how far along, half as wide as, as high as), the middle (how far along, as high as), how it leans, and what colour */
    const n0 = g.pos.length / 3, r: { p: number[]; n: number[]; u: number[] } = { p: [], n: [], u: [] }, C: RGB[] = [], rows: [sz: number, sx: number, sw: number, sh: number, mz: number, mh: number, lean: number, c: RGB][] = [[back - .0012, .44, 1.02, 1.005, back + .0006, 1.008, .1, moon], [0, .62, 1, .985, .0004, 1.024, -.08, bed], [-.42 * b, .61, .858, .819, -.52 * b, .812, -.3, bed], [-.55 * b, .5, .814, .768, -.67 * b, .74, -.42, rim]];
    const at = (j: number, i: number) => { const [sz, sx, sw, sh, mz, mh, lean] = rows[j]!, q = i - 1, X = q * sx * b, f = X / (sw * b), a = f * 1.35; return { p: [X, q ? sh * b * (1 - .4142 * Math.abs(f)) + .00005 : mh * b, q ? sz : mz], n: [Math.sin(a), Math.cos(a), lean], u: [X, q ? sz : mz] }; };
    for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) for (const [J, I] of (i ? [[j + 1, 1], [j, 1], [j + 1, 2], [j, 1], [j, 2], [j + 1, 2]] : [[j + 1, 0], [j, 0], [j, 1], [j + 1, 0], [j, 1], [j + 1, 1]]) as [number, number][]) { const v = at(J, I), l = Math.hypot(...v.n); r.p.push(...v.p); r.n.push(...v.n.map(k => k / l)); r.u.push(...v.u); C.push(I === 1 ? rows[J]![7] : mix(rows[J]![7], dark, J === 3 ? .1 : .28)); }
    g.tex(TX.skin, 2).add(r, (_x, _y, _z, i) => C[i]!, { x, y, z }).tex(TX.skin, .22); nails.push([n0, g.pos.length / 3]);
  };
  for (let i = 0; i < 4; i++) { const k = KNUCKLE[i]!; let z = k[2]; for (let j = 0; j < 3; j++) { const l = LEN[i]![j]!, a = THICK[i]![j]!, b = THICK[i]![j + 1]!; bone(F0 + i * 3 + j, k[0], k[1], z, l, a, b, j === 2, 8, j ? skin : dark, j === 2 ? warm : skin); if (j === 2) nail(k[0] * s, k[1], z - l, b, .0058); z -= l; } }
  { let z = THUMB.at[2]; for (let j = 0; j < 3; j++) { const l = THUMB.len[j]!, a = THUMB.thick[j]!, b = THUMB.thick[j + 1]!; bone(T0 + j, THUMB.at[0], THUMB.at[1], z, l, a, b, j === 2, j === 2 ? 8 /* like the fingers: with a ridge on top, under the nail */ : 9, skin, j === 2 ? warm : skin, j ? 1 : .8); if (j === 2) nail(THUMB.at[0] * s, THUMB.at[1], z - l, b, .0068); z -= l; } }
  // palm, wrist and forearm in one piece, with the two pads at the heel
  g.bone(0).skin = (_x, _y, z) => z < .036 ? [0, WRIST, ss(.004, .036, z)] : [WRIST, ELBOW, ss(.05, .17, z)];
  skinned([[-.0665, -.0085, .0005, .0255, .0072], [-.0595, -.0035, 0, .0375, .0108, 2.4], [-.048, 0, 0, .0436, .0124, 2.6], [-.028, 0, -.0005, .0418, .013, 2.6], [-.008, 0, -.0008, .0376, .0138, 2.5], [.012, 0, -.0005, .0326, .0158, 2.3], [.034, 0, 0, .0292, .0205], [.07, 0, 0, .0312, .0248], [.12, 0, 0, .0372, .0325], [.172, 0, 0, .0425, .039]], 12, (t, a) => mix(t < .3 ? mix(warm, skin, t / .3) : skin, dark, Math.max(0, -Math.sin(a * 6.2832)) * .3 * (t < .5 ? 1 : .3)), true);
  const pad0 = g.pos.length / 3; for (const [x, wide] of [[-.0225, 1.05], [.0235, 1]] as const) { /* the ball of the thumb goes with the thumb, and both pads run on into the wrist */ g.bone(0).skin = (_x, _y, z) => x < 0 && z < .002 ? [0, T0, .25 * (1 - ss(-.024, .002, z))] : [0, WRIST, ss(.004, .036, z)]; skinned([[-.047, x * 1.05, -.0045, .0035, .003], [-.034, x * 1.05, -.0062, .0112 * wide, .0098], [-.014, x, -.0068, .0142 * wide, .0132], [.006, x * .86, -.006, .0135 * wide, .0128], [.018, x * .7, -.0012, .0086, .0072], [.028, x * .56, .004, .003, .003]], 9, () => skin, true); } const pad1 = g.pos.length / 3;
  if (s < 0) { const strap = rgb('#2b2b33'); g.bone(WRIST); g.tex(TX.leather, .2); skinned([[.0445, 0, 0, .0305, .0232], [.0455, 0, 0, .0325, .0256], [.0585, 0, 0, .0333, .0268], [.0595, 0, 0, .0312, .0245]], 10, () => strap); g.tex(TX.metal, .2).cyl(.0165, .018, .008, 10, '#c9a24a', { y: .0288, z: .052 }).cyl(.0138, .0138, .002, 10, '#f2ead8', { y: .0333, z: .052 }, 0); }
  // a rolled sleeve from above the elbow
  g.tex(TX.cloth, .25).bone(ELBOW).skin = (_x, _y, z) => [ELBOW, ARM, ss(FORE - .045, FORE + .05, z)]; const top = rgb(w.top), cuff = rgb(shade(w.top, 1.14)), edge = rgb(shade(w.top, .72));
  skinned([[.1465, 0, 0, .044, .0405], [.1475, 0, 0, .0495, .0455], [.156, 0, 0, .0525, .0485], [.176, 0, 0, .0535, .0495], [.1795, 0, 0, .0505, .0465], [.183, 0, 0, .0535, .049], [.22, 0, 0, .0565, .053], [FORE, 0, 0, .0585, .057], [.32, 0, 0, .0575, .0585], [.4, 0, 0, .063, .064], [.5, 0, 0, .0715, .071], [FORE + UPPER + .34 /* on past the shoulder, so that its end is always behind you */, 0, 0, .078, .078]], 11, t => t < .1 ? edge : t < .36 ? cuff : t < .42 ? edge : top);
  const o = g.build(); o.userData.nails = nails; o.userData.pads = [pad0, pad1]; return o;
}
const X = new THREE.Vector3(1, 0, 0), Yv = new THREE.Vector3(0, 1, 0), Zv = new THREE.Vector3(0, 0, 1), P = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), C2 = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), PAD = new THREE.Vector3(1, 1, 1); let T21: number[] = [];
/** Left is right in a mirror. */
export const mirror = (q: THREE.Quaternion) => q.set(q.x, -q.y, -q.z, q.w);
export class Arm extends THREE.SkinnedMesh {
  /** How hard it holds on, 0 to 1: the pads of the fingers go flat and wide. */ grip = 0; private last: number[] = Array(21).fill(0); s: number; elbow = new THREE.Vector3(); shoulder = new THREE.Vector3(); /** Where the shoulder is when it is at ease. */ home: THREE.Vector3; private rest: THREE.Vector3[] = []; private swivel = 0; private geoR: THREE.BufferGeometry;
  constructor(w: Wear, s: number, mat: Mat | THREE.Material = new THREE.MeshBasicMaterial()) {
    const g = armGeo(w, s), bones = Array.from({ length: N }, () => new THREE.Bone()); super(g, mat as THREE.Material); this.geoR = g; this.s = s; this.home = new THREE.Vector3(.185 * s, -.27, .03);
    const at: P3[] = [[0, 0, 0]]; for (let i = 0; i < 4; i++) { let z = KNUCKLE[i]![2]; for (let j = 0; j < 3; j++) { at.push([KNUCKLE[i]![0], KNUCKLE[i]![1], z]); z -= LEN[i]![j]!; } } { let z = THUMB.at[2]; for (let j = 0; j < 3; j++) { at.push([THUMB.at[0], THUMB.at[1], z]); z -= THUMB.len[j]!; } } at.push([0, 0, 0], [0, 0, 0], [0, 0, FORE]);
    this.rest = at.map(a => new THREE.Vector3(a[0] * s, a[1], a[2])); for (const b of bones) b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; this.skeleton = new THREE.Skeleton(bones, this.rest.map(r => new THREE.Matrix4().makeTranslation(-r.x, -r.y, -r.z))); this.bindMode = 'detached'; this.frustumCulled = false; this.renderOrder = -1; this.soften(); this.bend(Array(21).fill(0)); this.place(P.set(.25 * s, -.3, -.4), Q.identity(), 0);
  }
  wear(w: Wear) { this.geoR.dispose(); this.geometry = this.geoR = armGeo(w, this.s); this.soften(); }
  /** A hand is one skin, not twenty pieces: light it as if every joint, the palm and the wrist melted into each other. */
  private soften() {
    this.bend(POSES.rest); this.skeleton.bones[0]!.matrixWorld.identity(); const g = this.geometry, p = g.getAttribute('position'), n = g.getAttribute('normal') as THREE.BufferAttribute, si = g.getAttribute('skinIndex'), s = this.s, nails = g.userData.nails as [number, number][], fing = [0, 1, 2, 3, 4].map(i => finger(i, POSES.rest)), arm: Cap = { a: [0, 0, .035], b: [0, 0, .13], r: .0215, r2: .03 }, palm = [...PALM, arm], own = [0, 1, 2, 3].map(i => [...palm, ...fing[i]!]), all = [...palm, ...fing[4]!, ...fing.slice(0, 4).map(f => f[0]!)], T = [...palm, ...fing[4]!];
    const d = (x: number, y: number, z: number, C: readonly Cap[]) => { let e = 0; for (const c of C) { const ax = c.a[0], ay = c.a[1], az = c.a[2], bx = c.b[0] - ax, by = c.b[1] - ay, bz = c.b[2] - az, u = clamp(((x - ax) * bx + (y - ay) * by + (z - az) * bz) / (bx * bx + by * by + bz * bz), 0, 1); e += Math.exp(-(Math.hypot(x - ax - bx * u, y - ay - by * u, z - az - bz * u) - c.r - (c.r2 - c.r) * u) / .0042); } return -Math.log(e); };
    for (let i = 0; i < p.count; i++) { const b = si.getX(i); if (b > 15 || nails.some(([a, e]) => i >= a && i < e)) continue; Q.setFromRotationMatrix(this.skeleton.bones[b]!.matrixWorld); A.fromBufferAttribute(p, i).applyMatrix4(this.skeleton.boneInverses[b]!).applyMatrix4(this.skeleton.bones[b]!.matrixWorld); const x = A.x * s, C = b === 0 ? all : b >= T0 ? T : own[Math.floor((b - F0) / 3)]!, h = 4e-4; B.set((d(x + h, A.y, A.z, C) - d(x - h, A.y, A.z, C)) * s, d(x, A.y + h, A.z, C) - d(x, A.y - h, A.z, C), d(x, A.y, A.z + h, C) - d(x, A.y, A.z - h, C)).normalize().applyQuaternion(Q.invert()); C2.fromBufferAttribute(n, i).lerp(B, b ? .9 : .9 * (1 - ss(.004, .034, p.getZ(i)))).normalize(); n.setXYZ(i, C2.x, C2.y, C2.z); }
    /* what hangs on two bones is drawn the way it looks with the hand at rest: undo what the thumb does to it there */
    { const [lo, hi] = g.userData.pads as [number, number], sw = g.getAttribute('skinWeight'), M = new THREE.Matrix4().multiplyMatrices(this.skeleton.bones[T0]!.matrixWorld, this.skeleton.boneInverses[T0]!), I = new THREE.Matrix4(), N3 = new THREE.Matrix4(); for (let i = lo; i < hi; i++) { const w = sw.getY(i); if (si.getY(i) !== T0 || w <= 0) continue; for (let k = 0; k < 16; k++) N3.elements[k] = I.elements[k]! * (1 - w) + M.elements[k]! * w; N3.invert(); A.fromBufferAttribute(p, i).applyMatrix4(N3); p.setXYZ(i, A.x, A.y, A.z); A.fromBufferAttribute(n, i).transformDirection(N3); n.setXYZ(i, A.x, A.y, A.z); } p.needsUpdate = true; }
    n.needsUpdate = true;
  }
  private set(n: number, x: number, y: number, z: number, q: THREE.Quaternion) { if (this.s < 0) mirror(q); this.skeleton.bones[n]!.matrixWorld.compose(A.set(x * this.s, y, z), q, this.fit); } private fit: THREE.Vector3 = ONE;
  squash(k: number) { this.grip = k; this.bend(this.last); }
  /** Bend the fingers. A tight grip closes the two outer joints a hair more, and presses their pads flat. */
  bend(p: Pose) {
    const L = this.last, g = this.grip; if (p !== L) for (let i = 0; i < 21; i++) L[i] = p[i]!; if (g > .004) { T21 = L.map((v, i) => i < 16 ? i % 4 > 1 && v > .04 ? v + .034 * g : v : i > 18 && v > .02 ? v + .03 * g : v); p = T21; } const pad = PAD.set(1 + .1 * g, 1 - .15 * g, 1 + .07 * g);
    for (let i = 0; i < 4; i++) { const c = finger(i, p); let b = 0; for (let j = 0; j < 3; j++) { b += p[i * 4 + 1 + j]!; const a = c[j]!.a; if (j === 2) this.fit = pad; this.set(F0 + i * 3 + j, a[0], a[1], a[2], Q.setFromAxisAngle(Yv, p[i * 4]!).multiply(Q2.setFromAxisAngle(X, -b))); this.fit = ONE; } }
    const c = finger(4, p); let b = 0; for (let j = 0; j < 3; j++) { if (j) b += p[18 + j]!; const a = c[j]!.a; if (j === 2) this.fit = pad; this.set(T0 + j, a[0], a[1], a[2], Q.setFromAxisAngle(Yv, p[16]!).multiply(Q2.setFromAxisAngle(X, -p[17]!)).multiply(Q2.setFromAxisAngle(Zv, p[18]!)).multiply(Q2.setFromAxisAngle(X, -b))); this.fit = ONE; }
  }
  /** Put the wrist here, turned like this, and let the arm follow: shoulder, elbow and wrist make a triangle whose elbow hangs down and out, swung round as far as the wrist needs. `out` lifts the elbows sideways. `dt` 0 settles at once. */
  place(at: THREE.Vector3, q: THREE.Quaternion, dt: number, out = 0) {
    this.position.copy(at); this.quaternion.copy(q); const S = this.shoulder.copy(this.home), s = this.s, max = (FORE + UPPER) * .985; A.copy(at).sub(S); let d = A.length(); if (d > max) { S.addScaledVector(A, 1 - max / d); d = max; } else if (d < .52) { /* something held close pushes the shoulder back, to where a real one is: a hand behind the eye. The forearm then comes from behind and not from below, and the wrist stays nearly straight */ const e = Math.max(.14, d + (.52 - d) * .85); A.y *= .4; A.setLength(e - d); S.sub(A); d = S.distanceTo(at); } A.copy(at).sub(S).normalize();
    const c = clamp((UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d), -1, 1), h = Math.sqrt(1 - c * c); B.set(s * (.42 + out * 1.1), -.85 + out * .75, .3); B.addScaledVector(A, -B.dot(A)).normalize(); C.crossVectors(A, B); P.set(0, 0, 1).applyQuaternion(q); /* the way the hand would like its forearm */
    const e = (a: number) => D.copy(S).addScaledVector(A, c * UPPER).addScaledVector(B, Math.cos(a) * h * UPPER).addScaledVector(C, Math.sin(a) * h * UPPER), cost = (a: number) => { const w = Math.max(0, e(a).sub(at).normalize().angleTo(P) - .25); return w * w + a * a * (a * s > 0 ? .3 /* across the body is the hard way */ : .16); }; let best = 0, bc = 1e9; for (let i = -10; i <= 10; i++) { const a = i * .13, k = cost(a); if (k < bc) { bc = k; best = a; } } { const a0 = cost(best - .13), a1 = cost(best + .13), den = a0 + a1 - 2 * bc; if (den > 1e-6) best += clamp(.5 * (a0 - a1) / den, -.5, .5) * .13; }
    this.swivel = dt > 0 ? this.swivel + (best - this.swivel) * (1 - Math.exp(-dt * 16)) : best; this.elbow.copy(e(this.swivel));
    // the forearm in the hand's own space: it points at the elbow, and its near half twists with the hand
    Q3.copy(q).invert(); D.copy(this.elbow).sub(at).applyQuaternion(Q3).normalize(); Q.setFromUnitVectors(Zv, D); const b = this.skeleton.bones, put = (n: number, p: THREE.Vector3, r: THREE.Quaternion) => b[n]!.matrixWorld.compose(p, r, ONE); b[0]!.matrixWorld.identity(); put(WRIST, B.set(0, 0, 0), Q);
    // the elbow is a hinge: its back faces away from the bend
    P.copy(this.shoulder).sub(this.elbow).applyQuaternion(Q3).normalize(); C.crossVectors(D, P); if (C.lengthSq() > 1e-4) { C.normalize(); const up = A.set(0, 1, 0).applyQuaternion(Q), side = B.set(1, 0, 0).applyQuaternion(Q), to = C.multiplyScalar(-s); let a = Math.atan2(to.dot(up), to.dot(side)); a = clamp(a, -1.5, 1.5) * .8; Q.premultiply(Q2.setFromAxisAngle(D, a)); } put(ELBOW, B.set(0, 0, 0), Q);
    Q2.setFromUnitVectors(D, P).multiply(Q); put(ARM, B.copy(D).multiplyScalar(FORE), Q2);
  }
  override dispose() { this.geoR.dispose(); this.skeleton.dispose(); return this; }
}

// ------------------------------------------------------------------ swimming
/** One moment of a stroke, for the right arm: where the wrist is, the way the fingers point and the palm faces, how cupped the hand is, and how hard it pushes the water. */
export interface Paddle { x: number; y: number; z: number; f: P3; p: P3; cup: number; push: number }
type Beat = readonly [x: number, y: number, z: number, fx: number, fy: number, fz: number, px: number, py: number, pz: number, cup: number, push: number];
/** Reach, catch, push, gather: a quarter of a stroke each. */
const BREAST: readonly Beat[] = [[.075, -.15, -.55, -.04, .06, -1, .3, -1, .06, .1, 0], [.3, -.165, -.5, .34, .02, -.94, .5, -.35, .8, .9, .8], [.235, -.33, -.33, -.28, -.3, -.9, -.25, -.3, .92, 1, 1], [.085, -.31, -.36, -.12, .22, -.97, -.72, -.68, .08, .5, .1]];
/** Staying where you are: slow figures of eight, palms pushing down. */
const TREAD: readonly Beat[] = [[.2, -.2, -.47, -.2, -.02, -.98, -.35, -.92, .1, .6, .3], [.29, -.225, -.45, .16, -.08, -.98, .4, -.9, .15, .8, .6], [.24, -.255, -.42, -.05, -.05, -1, .1, -1, .1, .7, .5], [.16, -.225, -.45, -.34, .02, -.94, -.45, -.88, .05, .6, .4]];
/** `u` counts strokes; `pace` 0 treads water, 1 goes somewhere. The hands never jump: the last quarter leads into the first. */
export function stroke(u: number, pace: number): Paddle {
  const i = Math.floor(u * 4), t = u * 4 - i, n = (K: readonly Beat[], j: number) => { const a = K[(i + 3) % 4]![j]!, b = K[i % 4]![j]!, c = K[(i + 1) % 4]![j]!, d = K[(i + 2) % 4]![j]!; return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }, k = clamp(pace, 0, 1), v = (j: number) => n(TREAD, j) + (n(BREAST, j) - n(TREAD, j)) * k;
  return { x: v(0), y: v(1), z: v(2), f: [v(3), v(4), v(5)], p: [v(6), v(7), v(8)], cup: clamp(v(9), 0, 1), push: clamp(v(10), 0, 1) };
}
