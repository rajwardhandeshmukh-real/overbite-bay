// Spent cases, as many as a long burst leaves behind. All of them are one mesh and one drawing call, made of the same metal and plastic as the guns: only the ones that still move are worked out again.
// Nothing is made anew while playing. Every case has its place in the lists from the start, and the oldest gives its place away.
import * as THREE from 'three';
import { exact, type RGB } from './geo.ts';
import { FIN, hard } from './steel.ts';
import type { Below } from './spent.ts';
export type CaseKind = 'brass9' | 'brass300' | 'hull';
/** Metres and kilograms of the real ones, empty: a 9 mm case, a long bottleneck rifle case, a 12-gauge plastic hull. `e` is how much of its speed it gets back from sand, grass, wood and rock. `arc`: a tapered one rolls in a circle this wide. */
export const CASES: Record<CaseKind, { len: number; r: number; kg: number; e: readonly number[]; arc: number; drag: number }> = {
  brass9: { len: .0192, r: .00495, kg: .004, e: [.13, .22, .46, .54], arc: 1.6, drag: .08 },
  brass300: { len: .0655, r: .0068, kg: .0155, e: [.11, .2, .43, .5], arc: .42, drag: .05 },
  hull: { len: .0685, r: .0112, kg: .0095, e: [.12, .2, .34, .38], arc: .9, drag: .4 },
};
export const MAX = 60;
/** What the cases need to know of the world. `wall`: is this spot inside something. `seen`: could somebody notice one vanish there. */
export interface Where extends Below { wall?: (x: number, y: number, z: number) => boolean; seen?: (x: number, y: number, z: number) => boolean }
const FREE = 0, FLY = 1, ROLL = 2, LIE = 3, FLOAT = 4, SINK = 5, G = 9.8, STAY = 24, SEG = 9, BANDS = 7, NV = BANDS * (SEG + 1) * 2, NI = BANDS * SEG * 6;
/** What sliding over sand, grass, wood and rock leaves of its speed at every touch. */
const KEEP = [.3, .42, .7, .74];
type Band = readonly [r0: number, y0: number, r1: number, y1: number, fin: number, col: RGB, dark: number];
const YELLOW = exact('#cf9c45')(), WORN = exact('#b48a45')(), CUP = exact('#c9a24e')(), INK = exact('#0b0a09')(), RED = exact('#7f2019')();
/** Seven rings each, from the middle of the base up to the mouth and down inside. `dark` 0 to 1 is how little light gets there. */
const RINGS: Record<CaseKind, (shell: RGB) => Band[]> = {
  brass9: () => [[0, 0, .00495, 0, FIN.brass, CUP, .1], [.00495, 0, .00495, .0012, FIN.brass, YELLOW, .05], [.0043, .0013, .0044, .0022, FIN.brass, YELLOW, .7], [.00494, .003, .00484, .0192, FIN.brass, YELLOW, 0], [.00484, .0192, .0045, .0192, FIN.brass, WORN, .1], [.0045, .0192, .0044, .013, FIN.brass, WORN, .7], [.0044, .013, 0, .0125, FIN.bore, INK, .95]],
  brass300: () => [[0, 0, .0068, 0, FIN.brass, CUP, .1], [.0068, 0, .0068, .0013, FIN.brass, YELLOW, .05], [.0061, .0014, .0062, .0026, FIN.brass, YELLOW, .7], [.0066, .0034, .0062, .0535, FIN.brass, YELLOW, 0], [.0062, .0535, .0043, .058, FIN.brass, WORN, 0], [.0043, .058, .0042, .0655, FIN.brass, WORN, .05], [.0039, .0655, 0, .052, FIN.bore, INK, .9]],
  hull: s => [[0, 0, .0112, 0, FIN.brass, CUP, .1], [.0112, 0, .0112, .0018, FIN.brass, YELLOW, .05], [.0103, .0019, .0103, .0125, FIN.brass, YELLOW, .05], [.01025, .0126, .01015, .063, FIN.poly, s, 0], /* the mouth, opened by the shot and a little frayed */ [.01015, .063, .0107, .0685, FIN.poly, s, .1], [.0101, .0685, .0094, .045, FIN.poly, s, .7], [.0094, .045, 0, .044, FIN.bore, INK, .95]],
};
interface Shape { p: Float32Array; n: Float32Array; c: Float32Array; t: Float32Array; s: Float32Array }
/** One case around its own middle, standing on its base. */
function shape(kind: CaseKind, shell: RGB): Shape {
  const o: Shape = { p: new Float32Array(NV * 3), n: new Float32Array(NV * 3), c: new Float32Array(NV * 3), t: new Float32Array(NV * 3), s: new Float32Array(NV) }, mid = CASES[kind].len / 2; let i = 0;
  for (const [r0, y0, r1, y1, fin, col, dark] of RINGS[kind](shell)) { const l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l; for (const [r, y] of [[r0, y0], [r1, y1]] as const) for (let k = 0; k <= SEG; k++, i++) { const a = k / SEG * 6.283185, x = Math.cos(a), z = Math.sin(a); o.p.set([x * r, y - mid, z * r], i * 3); o.n.set([x * nr, ny, z * nr], i * 3); o.c.set(col, i * 3); o.t.set([a * Math.max(r, .003), y, fin], i * 3); o.s[i] = dark * .88; } }
  return o;
}
/** One place in the list. */
export interface Spot { on: number; kind: CaseKind; x: number; y: number; z: number; vx: number; vy: number; vz: number; qx: number; qy: number; qz: number; qw: number; wx: number; wy: number; wz: number; /** Seconds since it left the gun, since it came to lie, and in the water. */ t: number; rest: number; born: number; told: boolean; still: boolean; rolls: boolean; size: number; going: boolean; dirty: boolean; lean: number; sea: number }
const R = (a: number) => (Math.random() - .5) * 2 * a;
export class Brass {
  o: THREE.Mesh; all: Spot[] = []; onLand: (kind: CaseKind, k: number, surf: number, wet: number, x: number, y: number, z: number) => void = () => {};
  /** The colour of the plastic shells the shotgun of today is loaded with. */ shell: () => RGB = () => RED;
  /** Where you look from. Nothing is thrown at that: a case as long as a finger, a hand's breadth from the eye, is as big as a boat. */ eye: V3 | null = null;
  private g = new THREE.BufferGeometry(); private A: { p: Float32Array; n: Float32Array; c: Float32Array; t: Float32Array; s: Float32Array }; private B: THREE.BufferAttribute[]; private shapes = new Map<CaseKind, Shape>(); private count = 0; private quiet = 0; private q = new THREE.Quaternion(); private ball = new THREE.Sphere(new THREE.Vector3(), 0);
  constructor() {
    const n = MAX * NV, A = this.A = { p: new Float32Array(n * 3), n: new Float32Array(n * 3), c: new Float32Array(n * 3), t: new Float32Array(n * 3), s: new Float32Array(n) }, ix = new Uint16Array(MAX * NI); let j = 0;
    for (let i = 0; i < MAX; i++) { for (let b = 0; b < BANDS; b++) for (let k = 0; k < SEG; k++) { const a = i * NV + b * (SEG + 1) * 2 + k, d = a + SEG + 1; ix.set([a, d, a + 1, a + 1, d, d + 1], j); j += 6; } this.all.push({ on: FREE, kind: 'brass9', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, qx: 0, qy: 0, qz: 0, qw: 1, wx: 0, wy: 0, wz: 0, t: 0, rest: 0, born: 0, told: false, still: false, rolls: false, size: 1, going: false, dirty: false, lean: 0, sea: 0 }); }
    this.B = ([['position', A.p, 3], ['normal', A.n, 3], ['color', A.c, 3], ['aT', A.t, 3], ['aSway', A.s, 1]] as const).map(([k, a, s]) => { const b = new THREE.BufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage); this.g.setAttribute(k, b); return b; }); this.g.setIndex(new THREE.BufferAttribute(ix, 1)); this.g.boundingSphere = this.ball; this.g.setDrawRange(0, 0);
    const m = hard({}); m.u.uRounds.value = 0; m.u.uLow.value = 1; this.o = new THREE.Mesh(this.g, m); this.o.castShadow = false; this.o.receiveShadow = true; this.o.visible = false;
  }
  /** Out of the port at `p` of a gun that stands at `at`, `v` metres a second to its right, up, and back. Whoever holds it may be running. */
  toss(kind: CaseKind, p: { x: number; y: number; z: number }, at: THREE.Matrix4, v: readonly [number, number, number], runX: number, runZ: number) {
    const i = this.place(), c = this.all[i]!, e = at.elements, k = 1 + R(.16), a = v[0] * k + R(.22), b = v[1] * (1 + R(.2)) + R(.12), d = v[2] + R(.35), s = kind === 'brass9' ? 1 : kind === 'brass300' ? .55 : .42; const l = (n: number) => Math.hypot(e[n]!, e[n + 1]!, e[n + 2]!) || 1, X = l(0), Y = l(4), Z = l(8);
    c.on = FLY; c.kind = kind; c.x = p.x; c.y = p.y; c.z = p.z; c.vx = e[0]! / X * a + e[4]! / Y * b + e[8]! / Z * d; c.vy = e[1]! / X * a + e[5]! / Y * b + e[9]! / Z * d; c.vz = e[2]! / X * a + e[6]! / Y * b + e[10]! / Z * d; if (this.eye) aside(c, c, this.eye); c.vx += runX; c.vz += runZ;
    /* it lay along the barrel, base towards the shooter, and the ejector kicks one side of that base: it cartwheels, base first */ const f = Math.SQRT1_2; Q.set(-f, 0, 0, f); this.q.setFromRotationMatrix(M.extractRotation(at)).multiply(Q); c.qx = this.q.x; c.qy = this.q.y; c.qz = this.q.z; c.qw = this.q.w; const turn = (26 + Math.random() * 16) * s, nod = R(13) * s; c.wx = -e[4]! / Y * turn + e[0]! / X * nod; c.wy = -e[5]! / Y * turn + e[1]! / X * nod; c.wz = -e[6]! / Y * turn + e[2]! / X * nod;
    c.t = c.rest = 0; c.born = this.count++; c.told = c.still = c.rolls = c.going = false; c.size = 1; c.lean = 0; this.dress(i, c);
  }
  private inSight: ((x: number, y: number, z: number) => boolean) | undefined;
  /** A free place, or that of the oldest one nobody is looking at, or simply the oldest. */
  private place(): number { let old = -1, gone = -1; for (let i = 0; i < MAX; i++) { const c = this.all[i]!; if (!c.on) return i; if (old < 0 || c.born < this.all[old]!.born) old = i; if (this.inSight && !this.inSight(c.x, c.y, c.z) && (gone < 0 || c.born < this.all[gone]!.born)) gone = i; } return gone < 0 ? old : gone; }
  private dress(i: number, c: Spot) { let s = this.shapes.get(c.kind); if (!s) this.shapes.set(c.kind, s = shape(c.kind, this.shell())); const A = this.A; A.c.set(s.c, i * NV * 3); A.t.set(s.t, i * NV * 3); A.s.set(s.s, i * NV); this.pose(i, c, s); this.sent(this.B, i, i); }
  /** Puts the corners of one case where it is now. */
  private pose(i: number, c: Spot, s = this.shapes.get(c.kind)!) {
    const { p, n } = this.A, k = c.on ? c.size : 0, x = c.qx, y = c.qy, z = c.qz, w = c.qw, m0 = 1 - 2 * (y * y + z * z), m1 = 2 * (x * y - w * z), m2 = 2 * (x * z + w * y), m3 = 2 * (x * y + w * z), m4 = 1 - 2 * (x * x + z * z), m5 = 2 * (y * z - w * x), m6 = 2 * (x * z - w * y), m7 = 2 * (y * z + w * x), m8 = 1 - 2 * (x * x + y * y); let j = i * NV * 3;
    for (let v = 0; v < NV * 3; v += 3, j += 3) { const a = s.p[v]! * k, b = s.p[v + 1]! * k, d = s.p[v + 2]! * k, e = s.n[v]!, f = s.n[v + 1]!, g = s.n[v + 2]!; p[j] = c.x + m0 * a + m1 * b + m2 * d; p[j + 1] = c.y + m3 * a + m4 * b + m5 * d; p[j + 2] = c.z + m6 * a + m7 * b + m8 * d; n[j] = m0 * e + m1 * f + m2 * g; n[j + 1] = m3 * e + m4 * f + m5 * g; n[j + 2] = m6 * e + m7 * f + m8 * g; } c.dirty = false;
  }
  /** Says which part of the lists has to go to the graphics chip. What was changed while nobody looked is still waiting there, so one stretch covers both. */
  private sent(B: THREE.BufferAttribute[], from: number, to: number) { for (const b of B) { const r = b.updateRanges[0], k = NV * b.itemSize; let a = from * k, e = (to + 1) * k; if (r) { a = Math.min(a, r.start); e = Math.max(e, r.start + r.count); r.start = a; r.count = e - a; b.updateRanges.length = 1; } else b.addUpdateRange(a, e - a); b.needsUpdate = true; } }
  /** One moment for all of them. */
  step(dt: number, W: Where) {
    this.inSight = W.seen; if (dt <= 0) return; this.quiet -= dt; let lo = MAX, hi = -1, last = -1, n = 0, busy = 0, x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (const c of this.all) if (c.on) busy++;
    if (busy > MAX - 8) { let old: Spot | null = null; for (const c of this.all) if (c.on && !c.going && (!old || c.born < old.born)) old = c; if (old) old.going = true; }
    for (let i = 0; i < MAX; i++) { const c = this.all[i]!; if (!c.on) continue; c.t += dt; if (c.t > STAY) { c.going = true; } if (c.going) { c.size -= dt / .45; c.dirty = true; if (c.size <= 0 || W.seen && !W.seen(c.x, c.y, c.z)) c.on = FREE; }
      const m = Math.max(1, Math.ceil(dt * 90)); if (c.on && !c.still) { for (let j = 0; j < m && c.on && !c.still; j++) this.move(c, dt / m, W); c.dirty = true; }
      if (!c.on) { c.size = 0; c.dirty = true; } if (c.dirty) { this.pose(i, c); lo = Math.min(lo, i); hi = Math.max(hi, i); } if (!c.on) continue; n++; last = i; if (c.x < x0) x0 = c.x; if (c.y < y0) y0 = c.y; if (c.z < z0) z0 = c.z; if (c.x > x1) x1 = c.x; if (c.y > y1) y1 = c.y; if (c.z > z1) z1 = c.z; }
    if (hi >= 0) this.sent(this.moves, lo, hi); this.g.setDrawRange(0, (last + 1) * NI); this.o.visible = n > 0; if (n) { this.ball.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); this.ball.radius = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + .06; }
  }
  private get moves() { return this.pair ??= [this.B[0]!, this.B[1]!]; } private pair: THREE.BufferAttribute[] | null = null;
  private land(c: Spot, k: number, surf: number, wet: number) { if (c.told) return; c.told = true; if (this.quiet > 0) return; this.quiet = .055; this.onLand(c.kind, k, surf, wet, c.x, c.y, c.z); }
  private move(c: Spot, h: number, W: Where) {
    const K = CASES[c.kind], high = c.y;
    if (c.on === FLY) {
      const k = Math.exp(-K.drag * h); c.vx *= k; c.vz *= k; let x = c.x + c.vx * h, z = c.z + c.vz * h; if (c.t < 2 && W.wall?.(x, c.y, z)) { x = c.x; z = c.z; c.vx *= -.35; c.vz *= -.35; } c.x = x; c.z = z; c.y += c.vy * h - G * h * h / 2; c.vy -= G * h; this.turn(c, h); const g = W.ground(x, z, high), s = W.sea(x, z);
      if (g < s - .04 && c.y < s) { c.sea = 0; const v = -c.vy; c.on = c.kind === 'hull' ? FLOAT : SINK; this.land(c, Math.min(1, .35 + v / 9), 4, 1); c.vx *= .35; c.vz *= .35; c.vy *= .3; c.wx *= .2; c.wy *= .2; c.wz *= .2; return; }
      const ay = Math.abs(1 - 2 * (c.qx * c.qx + c.qz * c.qz)), foot = ay * K.len / 2 + K.r * Math.sqrt(Math.max(0, 1 - ay * ay)); if (c.y > g + foot || c.vy > 0) { if (c.y < g + foot) c.y = g + foot; return; }
      c.y = g + foot; const hit = -c.vy, on = W.surf?.(x, z, c.y), surf = on?.surf ?? 2, m = Math.max(0, Math.min(3, surf)), wet = on?.wet ?? 0; if (hit > .5) this.land(c, Math.min(1, .2 + hit / 6.5), surf, wet);
      if (hit > .3 + (m < 2 ? .45 : 0)) { const e = K.e[m]! * (m < 2 ? 1 - wet * .5 : 1), side = KEEP[m]! * (.85 + Math.random() * .3); c.vy = hit * e * (.8 + Math.random() * .2); c.vx = c.vx * side + R(hit * e * .3); c.vz = c.vz * side + R(hit * e * .3); /* the end that touched is pushed up, so it goes over the other way round */ const w = Math.min(34, hit * e * 9 / (K.len * 60 + .4)); c.wx = c.wx * .45 + R(w); c.wy = c.wy * .5 + R(w * .5); c.wz = c.wz * .45 + R(w); return; }
      c.vy = 0; c.on = ROLL; c.rolls = m >= 2; c.rest = 0; if (m < 2) { c.vx = c.vz = 0; c.lean = R(.22); } return;
    }
    if (c.on === ROLL) { // on its side now: along its length it scrapes to a halt, across it rolls, and a tapered one goes round in an arc
      c.rest += h; let ax = 2 * (c.qx * c.qy - c.qw * c.qz), az = 2 * (c.qy * c.qz + c.qw * c.qx); const l = Math.hypot(ax, az); if (l < 1e-3) { ax = 1; az = 0; } else { ax /= l; az /= l; } const on = c.vx * -az + c.vz * ax, off = (c.vx * ax + c.vz * az) * Math.exp(-h * 14); let v = on; const brake = (c.rolls ? .55 + Math.abs(v) * .5 : 9) * h; v = Math.abs(v) < brake ? 0 : v - Math.sign(v) * brake;
      if (v) { const x = c.x + (-az * v + ax * off) * h, z = c.z + (ax * v + az * off) * h, g0 = W.ground(c.x, c.z, high), g = W.ground(x, z, high); if (g > g0 + .02 || W.wall?.(x, c.y + .01, z)) v *= -.3; else { v -= (g - g0) / Math.max(1e-4, Math.abs(v * h)) * Math.sign(v) * 5 * h; c.x = x; c.z = z; if (g < g0 - .05) { c.on = FLY; c.vx = -az * v; c.vz = ax * v; c.vy = 0; c.wx = ax * v / K.r * .4; c.wy = 0; c.wz = az * v / K.r * .4; return; } }
        /* over about its own axis, and round the point of its taper */ this.spin(c, ax, 0, az, v / K.r * h); this.spin(c, 0, 1, 0, v / K.arc * h); ax = 2 * (c.qx * c.qy - c.qw * c.qz); az = 2 * (c.qy * c.qz + c.qw * c.qx); const n = Math.hypot(ax, az) || 1; ax /= n; az /= n; }
      c.vx = -az * v + ax * off; c.vz = ax * v + az * off; const far = K.len * .45, ga = W.ground(c.x + ax * far, c.z + az * far, high + .02), gb = W.ground(c.x - ax * far, c.z - az * far, high + .02), slope = Math.abs(ga - gb) < .05 ? (ga - gb) / (2 * far) : 0; this.flat(c, ax, az, Math.atan(slope) + c.lean, 1 - Math.exp(-h * 22)); const ay = Math.abs(1 - 2 * (c.qx * c.qx + c.qz * c.qz)), up = c.lean ? K.r * .75 + ay * K.len * .3 : ay * K.len / 2 + K.r * Math.sqrt(Math.max(0, 1 - ay * ay)), g = W.ground(c.x, c.z, high) + (slope ? K.r / Math.cos(Math.atan(slope)) : up); c.y += (g - c.y) * (1 - Math.exp(-h * 40)); if (!v && Math.abs(off) < .02 && c.rest > .3) { c.y = g; this.flat(c, ax, az, Math.atan(slope) + c.lean, 1); c.on = LIE; c.still = true; c.rolls = false; c.vx = c.vy = c.vz = 0; } return;
    }
    if (c.on === FLOAT) { // the brass end hangs down, the open one looks out until it has drunk enough
      c.sea += h; const s = W.sea(c.x, c.z), k = Math.exp(-h * 1.6); c.vx = c.vx * k + R(.02); c.vz = c.vz * k + R(.02); c.x += c.vx * h; c.z += c.vz * h; c.y += (s - .006 - c.y) * (1 - Math.exp(-h * 9)); const ax = 2 * (c.qx * c.qy - c.qw * c.qz), az = 2 * (c.qy * c.qz + c.qw * c.qx), l = Math.hypot(ax, az) || 1; this.flat(c, ax / l, az / l, .75 + Math.sin(c.sea * 3.1 + c.born) * .12, 1 - Math.exp(-h * 4)); this.spin(c, 0, 1, 0, h * .3); if (c.sea > 6 + c.born % 5) { c.on = SINK; c.vy = 0; } return;
    }
    if (c.on === SINK) { c.sea += h; const k = Math.exp(-h * 4), to = c.kind === 'hull' ? -.22 : -.62; c.vx *= k; c.vz *= k; c.vy = c.vy * k + to * (1 - k); c.x += (c.vx + Math.sin(c.sea * 7 + c.born) * .05) * h; c.z += c.vz * h; c.y += c.vy * h; this.turn(c, h); const g = W.ground(c.x, c.z, high), s = W.sea(c.x, c.z); if (c.y < s - 1.3) c.on = FREE; else if (c.y < g + K.r) { c.y = g + K.r; c.on = ROLL; c.rolls = false; c.rest = 0; c.vx = c.vz = 0; c.lean = R(.15); } }
  }
  private turn(c: Spot, h: number) { const w = Math.hypot(c.wx, c.wy, c.wz); if (w > 1e-4) this.spin(c, c.wx / w, c.wy / w, c.wz / w, w * h); }
  /** Turned round a line in the world. */
  private spin(c: Spot, x: number, y: number, z: number, a: number) { const s = Math.sin(a / 2), w = Math.cos(a / 2), X = x * s, Y = y * s, Z = z * s, { qx, qy, qz, qw } = c, a0 = w * qx + X * qw + Y * qz - Z * qy, a1 = w * qy - X * qz + Y * qw + Z * qx, a2 = w * qz + X * qy - Y * qx + Z * qw, a3 = w * qw - X * qx - Y * qy - Z * qz, l = Math.hypot(a0, a1, a2, a3) || 1; c.qx = a0 / l; c.qy = a1 / l; c.qz = a2 / l; c.qw = a3 / l; }
  /** Brings its length some of the way to `up` radians above level, in the direction it already lies. */
  private flat(c: Spot, ax: number, az: number, up: number, part: number) { const ay = 1 - 2 * (c.qx * c.qx + c.qz * c.qz), now = Math.atan2(ay, Math.sqrt(Math.max(0, 1 - ay * ay))); this.spin(c, az, 0, -ax, -(up - now) * part); }
  clear() { for (let i = 0; i < MAX; i++) { const c = this.all[i]!; if (c.on) { c.on = FREE; c.size = 0; this.pose(i, c); this.sent(this.moves, i, i); } } this.g.setDrawRange(0, 0); this.o.visible = false; }
}
const Q = new THREE.Quaternion(), M = new THREE.Matrix4();
interface V3 { x: number; y: number; z: number }
/** What would fly at the eye goes past it instead, as fast as before: at least one metre a second of its way leads off. */
export function aside(p: V3, v: { vx: number; vy: number; vz: number }, eye: V3, off = 1): void { const x = p.x - eye.x, y = p.y - eye.y, z = p.z - eye.z, l = Math.hypot(x, y, z); if (l > 1.2 || l < 1e-3) return; const a = (v.vx * x + v.vy * y + v.vz * z) / l; if (a >= off) return; const s = Math.hypot(v.vx, v.vy, v.vz), sx = v.vx - x / l * a, sy = v.vy - y / l * a, sz = v.vz - z / l * a, q = Math.hypot(sx, sy, sz) || 1, k = Math.sqrt(Math.max(0, s * s - off * off)) / q; v.vx = sx * k + x / l * off; v.vy = sy * k + y / l * off; v.vz = sz * k + z / l * off; }
