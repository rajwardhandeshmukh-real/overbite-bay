// The modelling kit. Rounded boxes, lathes, lofts and tubes, all carrying colour, texture layer, sway and bone, merged into one mesh.
import * as THREE from 'three';
import { TX } from './textures.ts';
const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), V = new THREE.Vector3(), NM = new THREE.Matrix3(), N3 = new THREE.Vector3();
let seed = 7; export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; export const reseed = (s: number) => { seed = s; };
export interface Tf { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number; s?: number }
export type RGB = [number, number, number];
const colC = new Map<string, RGB>(), TC = new THREE.Color();
/** Everything on these islands has been out in the salt too long: colours lose a good part of their strength and drift towards grey-green. Whites and blacks keep. */
export function faded(c: string): string { const v = parseInt(c.slice(1), 16), p = [v >> 16 & 255, v >> 8 & 255, v & 255], L = p[0]! * .3 + p[1]! * .59 + p[2]! * .11, s = Math.min(1, (Math.max(...p) - Math.min(...p)) / 70), k = .36 * s; return '#' + p.map((q, i) => Math.round((q + (L - q) * k) * (1 - .1 * s) + [104, 112, 106][i]! * .1 * s).toString(16).padStart(2, '0')).join(''); }
/** A colour as it is painted. */
export const rgb = (c: string): RGB => { let r = colC.get(c); if (!r) { r = pure(faded(c)); colC.set(c, r); } return r; };
const pure = (c: string): RGB => { TC.set(c); return [TC.r, TC.g, TC.b]; };
export const mix = (a: RGB, b: RGB, t: number): RGB => { t = t < 0 ? 0 : t > 1 ? 1 : t; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export const shade = (c: string, k: number): string => { TC.set(c).multiplyScalar(k); return '#' + TC.getHexString(); };
export const blend = (a: string, b: string, t: number): string => { const m = mix(pure(a), pure(b), t); TC.setRGB(m[0], m[1], m[2]); return '#' + TC.getHexString(); };
interface Raw { p: number[]; n: number[]; u: number[] } // triangles: position, normal, uv in metres
/** Builds the same model again with fewer sides and no rounded edges, for when it is far away or the picture is crowded. */
let light = false; export function lighter<T>(f: () => T): T { const s = seed; light = true; try { return f(); } finally { light = false; seed = s; } }
/** True while the simpler model is being built: skip anything too small to see from a distance. */
export const plain = () => light;
const few = (n: number) => light ? Math.max(4, Math.ceil(n * .5)) : n, ends = <T>(l: T[]) => light && l.length > 4 ? l.filter((_, i) => i % 2 === 0 || i === l.length - 1) : l;
const cache = new Map<string, Raw>();
const prim = (k: string, f: () => Raw) => { let r = cache.get(k); if (!r) { r = f(); cache.set(k, r); } return r; };
const raw = (): Raw => ({ p: [], n: [], u: [] });
const tri = (r: Raw, v: [number, number, number][], n: [number, number, number][], u: [number, number][]) => { for (let i = 0; i < 3; i++) { r.p.push(...v[i]!); r.n.push(...n[i]!); r.u.push(...u[i]!); } };
const quad = (r: Raw, v: [number, number, number][], n: [number, number, number][], u: [number, number][]) => { tri(r, [v[0]!, v[1]!, v[2]!], [n[0]!, n[1]!, n[2]!], [u[0]!, u[1]!, u[2]!]); tri(r, [v[0]!, v[2]!, v[3]!], [n[0]!, n[2]!, n[3]!], [u[0]!, u[2]!, u[3]!]); };
type T3 = [number, number, number];

/** Box with cut edges. Normals blend across the cut so it looks rounded. Texture runs along the longest side. */
function bevelBox(w: number, h: number, d: number, b: number): Raw {
  const r = raw(), H = [w / 2, h / 2, d / 2], L = [w, h, d], ax: [number, number, number][] = [[0, 1, 2], [1, 2, 0], [2, 0, 1]]; b = Math.min(b, w * .45, h * .45, d * .45);
  const vert = (axis: number, s: number, su: number, sv: number): T3 => { const [a, u, v] = ax[axis]!, o: T3 = [0, 0, 0]; o[a] = s * H[a]!; o[u] = su * (H[u]! - b); o[v] = sv * (H[v]! - b); return o; }, nor = (axis: number, s: number): T3 => { const o: T3 = [0, 0, 0]; o[axis] = s; return o; };
  const uvOf = (p: T3, axis: number): [number, number] => { const [, u, v] = ax[axis]!; return L[u]! > L[v]! ? [p[v]! + .37, p[u]! + .11] : [p[u]! + .37, p[v]! + .11]; };
  for (let a = 0; a < 3; a++) for (const s of [1, -1]) { const q = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([u, v]) => vert(a, s, u, v)); if (s < 0) q.reverse(); const n = nor(a, s); quad(r, q, [n, n, n, n], q.map(p => uvOf(p, a))); }
  if (b > 1e-4) {
    for (let a = 0; a < 3; a++) { const [, u, v] = ax[a]!; for (const su of [1, -1]) for (const sv of [1, -1]) { // edge running along axis a, between faces u and v
      const pu = (e: number): T3 => { const o: T3 = [0, 0, 0]; o[a] = e * (H[a]! - b); o[u] = su * H[u]!; o[v] = sv * (H[v]! - b); return o; }, pv = (e: number): T3 => { const o: T3 = [0, 0, 0]; o[a] = e * (H[a]! - b); o[u] = su * (H[u]! - b); o[v] = sv * H[v]!; return o; }; let q = [pu(-1), pv(-1), pv(1), pu(1)], n = [nor(u, su), nor(v, sv), nor(v, sv), nor(u, su)]; if (su * sv < 0) { q = q.reverse(); n = n.reverse(); } const t = q.map((p): [number, number] => [p[u]! + p[v]!, p[a]!]); quad(r, [q[0]!, q[3]!, q[2]!, q[1]!].reverse() as T3[], [n[0]!, n[3]!, n[2]!, n[1]!].reverse(), [t[0]!, t[3]!, t[2]!, t[1]!].reverse()); } }
    for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) { let q: T3[] = [[x * H[0]!, y * (H[1]! - b), z * (H[2]! - b)], [x * (H[0]! - b), y * H[1]!, z * (H[2]! - b)], [x * (H[0]! - b), y * (H[1]! - b), z * H[2]!]], n: T3[] = [[x, 0, 0], [0, y, 0], [0, 0, z]]; if (x * y * z < 0) { q = q.reverse(); n = n.reverse(); } tri(r, q, n, q.map((p): [number, number] => [p[0], p[2]])); }
  } return r;
}
/** Spin a profile of [radius, height] points around y. Sharp corners are kept where `hard` lists the point. */
function latheRaw(pts: [number, number][], seg: number, hard: number[] = [], arc = Math.PI * 2): Raw {
  const r = raw(), sn = (i: number): [number, number] => { const a = pts[i]!, b = pts[i + 1]!, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; }; let run = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!, b = pts[i + 1]!, f = sn(i), pr = i > 0 && !hard.includes(i) ? sn(i - 1) : f, nx = i < pts.length - 2 && !hard.includes(i + 1) ? sn(i + 1) : f, /* where the outline doubles back on itself (a brim, a canopy) the two sides cancel out: keep them apart */ avg = (o: [number, number]): [number, number] => { const x = f[0] + o[0], y = f[1] + o[1]; return Math.hypot(x, y) < .35 ? f : [x / 2, y / 2]; }, na = avg(pr), nb = avg(nx), len = Math.hypot(b[0] - a[0], b[1] - a[1]), R = Math.max(a[0], b[0]);
    for (let k = 0; k < seg; k++) { const t0 = k / seg * arc, t1 = (k + 1) / seg * arc, c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1), v: T3[] = [[a[0] * c0, a[1], a[0] * s0], [b[0] * c0, b[1], b[0] * s0], [b[0] * c1, b[1], b[0] * s1], [a[0] * c1, a[1], a[0] * s1]], n: T3[] = [[na[0] * c0, na[1], na[0] * s0], [nb[0] * c0, nb[1], nb[0] * s0], [nb[0] * c1, nb[1], nb[0] * s1], [na[0] * c1, na[1], na[0] * s1]], u: [number, number][] = [[t0 * R, run], [t0 * R, run + len], [t1 * R, run + len], [t1 * R, run]]; if (b[0] > 1e-5) tri(r, [v[0]!, v[1]!, v[2]!], [n[0]!, n[1]!, n[2]!], [u[0]!, u[1]!, u[2]!]); if (a[0] > 1e-5) tri(r, [v[0]!, v[2]!, v[3]!], [n[0]!, n[2]!, n[3]!], [u[0]!, u[2]!, u[3]!]); } run += len;
  } return r;
}
function fromThree(g: THREE.BufferGeometry, flat: boolean): Raw { const q = g.index ? g.toNonIndexed() : g; if (flat) q.computeVertexNormals(); const p = q.getAttribute('position'), n = q.getAttribute('normal'), r = raw(); for (let i = 0; i < p.count; i++) { r.p.push(p.getX(i), p.getY(i), p.getZ(i)); r.n.push(n.getX(i), n.getY(i), n.getZ(i)); r.u.push(0, 0); } return r; }
/** One slice of a loft: centre x, y, position along z, half width, half height, squareness (2 = round, 4 = boxy). */
export interface Ring { z: number; x?: number; y?: number; w: number; h: number; p?: number; k?: number }

/** Which way a triangle faces, for corners that came without a direction of their own. */
function facing(r: Raw, i: number): THREE.Vector3 { const q = (o: number) => new THREE.Vector3(r.p[(i + o) * 3]!, r.p[(i + o) * 3 + 1]!, r.p[(i + o) * 3 + 2]!), a = q(0), n = q(1).sub(a).cross(q(2).sub(a)); return n.lengthSq() > 1e-18 ? n.normalize() : n.set(0, 1, 0); }
export type Paint = string | ((x: number, y: number, z: number, i: number) => RGB);
export class Geo {
  pos: number[] = []; nor: number[] = []; col: number[] = []; uvl: number[] = []; swy: number[] = []; bon: number[] = []; bo2: number[] = []; wgt: number[] = []; jitter: number; layer: number = TX.snowless; scale = 1; b = 0; fixed = false; sway: ((x: number, y: number, z: number) => number) | null = null; /** Shared between two joints, for skin that bends smoothly: first joint, second joint, how much of the second. */ skin: ((x: number, y: number, z: number, i: number) => [number, number, number]) | null = null; private stack: THREE.Matrix4[] = []; private neg = false;
  constructor(jitter = .03) { this.jitter = jitter; }
  /** Pick the surface for everything added next. `m` is how many metres one tile covers. */
  tex(layer: number, m = 1) { this.layer = layer; this.scale = 1 / m; return this; }
  bone(i: number) { this.b = i; this.skin = null; return this; }
  push(t: Tf) { const m = new THREE.Matrix4().compose(P.set(t.x ?? 0, t.y ?? 0, t.z ?? 0), Q.setFromEuler(E.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, 'YXZ')), S.set((t.sx ?? 1) * (t.s ?? 1), (t.sy ?? 1) * (t.s ?? 1), (t.sz ?? 1) * (t.s ?? 1))), top = this.stack[this.stack.length - 1]; this.stack.push(top ? top.clone().multiply(m) : m); return this; }
  pop() { this.stack.pop(); return this; }
  /** Colour may be one colour, or a function of the point before it is placed. */
  add(r: Raw, color: string | ((x: number, y: number, z: number, i: number) => RGB), t: Tf = {}, boxUv = false) {
    this.push(t); const M = this.stack[this.stack.length - 1]!; this.pop(); NM.getNormalMatrix(M); this.neg = M.determinant() < 0; const base = typeof color === 'string' ? rgb(color) : null, n = r.p.length / 3, sc = this.scale, vj: number[] = [0, 1, 2], kx = Math.hypot(M.elements[0]!, M.elements[1]!, M.elements[2]!), ky = Math.hypot(M.elements[4]!, M.elements[5]!, M.elements[6]!), kz = Math.hypot(M.elements[8]!, M.elements[9]!, M.elements[10]!), off = this.fixed ? 0 : rnd() * 7;
    for (let i = 0; i < n; i += 3) { const j = 1 + (rnd() - .5) * 2 * this.jitter; if (this.neg) { vj[1] = 2; vj[2] = 1; } else { vj[1] = 1; vj[2] = 2; }
      const fx = Math.abs(r.n[i * 3]! + r.n[i * 3 + 3]! + r.n[i * 3 + 6]!), fy = Math.abs(r.n[i * 3 + 1]! + r.n[i * 3 + 4]! + r.n[i * 3 + 7]!), fz = Math.abs(r.n[i * 3 + 2]! + r.n[i * 3 + 5]! + r.n[i * 3 + 8]!);
      for (const o of vj) { const k = (i + o) * 3, x = r.p[k]!, y = r.p[k + 1]!, z = r.p[k + 2]!, c = base ?? (color as (x: number, y: number, z: number, i: number) => RGB)(x, y, z, i + o); V.set(x, y, z).applyMatrix4(M); this.pos.push(V.x, V.y, V.z); N3.set(r.n[k]!, r.n[k + 1]!, r.n[k + 2]!).applyMatrix3(NM); if (!(N3.lengthSq() > 1e-9)) N3.copy(facing(r, i)).applyMatrix3(NM); N3.normalize(); this.nor.push(N3.x, N3.y, N3.z); this.col.push(c[0] * j, c[1] * j, c[2] * j);
        if (boxUv) { const X = x * kx, Y = y * ky, Z = z * kz; if (fy >= fx && fy >= fz) this.uvl.push(X * sc + off, Z * sc, this.layer); else if (fx >= fz) this.uvl.push(Z * sc + off, Y * sc, this.layer); else this.uvl.push(X * sc + off, Y * sc, this.layer); } else this.uvl.push(r.u[(i + o) * 2]! * sc + off, r.u[(i + o) * 2 + 1]! * sc, this.layer);
        this.swy.push(this.sway ? this.sway(V.x, V.y, V.z) : 0); if (this.skin) { const k = this.skin(V.x, V.y, V.z, i + o); this.bon.push(k[0]); this.bo2.push(k[1]); this.wgt.push(k[2]); } else { this.bon.push(this.b); this.bo2.push(0); this.wgt.push(0); } } } return this;
  }
  box(w: number, h: number, d: number, color: Paint, t?: Tf, bevel = Math.min(w, h, d) * .14) { if (light) bevel = 0; return this.add(prim(`b${w},${h},${d},${bevel}`, () => bevelBox(w, h, d, bevel)), color, t); }
  cyl(rt: number, rb: number, h: number, seg: number, color: Paint, t?: Tf, bevel = Math.min(rt || rb, h) * .12) { const b = bevel; seg = few(seg); if (light) return this.add(prim(`cl${rt},${rb},${h},${seg}`, () => latheRaw([[0, -h / 2], [rb, -h / 2], [rt, h / 2], [0, h / 2]], seg, [1, 2])), color, t); return this.add(prim(`c${rt},${rb},${h},${seg},${b}`, () => latheRaw(([[0, -h / 2], [Math.max(0, rb - b), -h / 2], [rb, -h / 2 + b], [rt, h / 2 - b], [Math.max(0, rt - b), h / 2], [0, h / 2]] as [number, number][]), seg, [1, 4])), color, t); }
  /** Open cylinder wall without caps. */
  pipe(r: number, h: number, seg: number, color: string, t?: Tf) { seg = few(seg); return this.add(prim(`p${r},${h},${seg}`, () => { const a = latheRaw([[r, -h / 2], [r, h / 2]], seg), b = latheRaw([[r * .93, h / 2], [r * .93, -h / 2]], seg), c = latheRaw([[r, h / 2], [r * .93, h / 2]], seg); for (const k of ['p', 'n', 'u'] as const) a[k].push(...b[k], ...c[k]); return a; }), color, t); }
  cone(r: number, h: number, seg: number, color: Paint, t?: Tf) { seg = few(seg); return this.add(prim(`k${r},${h},${seg}`, () => latheRaw([[0, -h / 2], [r, -h / 2], [r * .52, h * .06], [0, h / 2]], seg, [1])), color, t); }
  lathe(pts: [number, number][], seg: number, color: string | ((x: number, y: number, z: number, i: number) => RGB), t?: Tf, hard: number[] = []) { seg = few(seg); return this.add(prim(`l${pts.join()}|${seg}|${hard.join()}`, () => latheRaw(pts, seg, hard)), color, t); }
  ball(r: number, detail: number, color: string | ((x: number, y: number, z: number, i: number) => RGB), t?: Tf) { if (light) detail = detail > 1 ? detail - 1 : -1; return this.add(prim(`s${detail}`, () => { const g = new THREE.SphereGeometry(1, detail < 0 ? 5 : [7, 10, 16, 24][detail]!, detail < 0 ? 3 : [5, 7, 11, 16][detail]!); return fromThree(g, false); }), color, { ...t, sx: r * (t?.sx ?? 1), sy: r * (t?.sy ?? 1), sz: r * (t?.sz ?? 1) }, true); }
  torus(r: number, tube: number, color: Paint, t?: Tf, arc = Math.PI * 2, seg = 18) { seg = few(seg); return this.add(prim(`t${r},${tube},${arc},${seg},${light}`, () => fromThree(new THREE.TorusGeometry(r, tube, light ? 4 : 7, seg, arc), false)), color, t, true); }
  /** Lumpy flat-sided stone. */
  rock(r: number, detail: number, k: number, color: string | ((x: number, y: number, z: number, i: number) => RGB), t?: Tf, s = 1, soft = false) { return this.add(prim(`r${detail},${k},${s},${soft}`, () => { const g = new THREE.IcosahedronGeometry(1, detail), p = g.getAttribute('position'), h = (x: number, y: number, z: number) => { const v = Math.sin(x * 12.9 + y * 78.2 + z * 37.7 + s * 5.1) * 43758.5; return v - Math.floor(v); }; for (let i = 0; i < p.count; i++) { const x = Math.round(p.getX(i) * 999) / 999, y = Math.round(p.getY(i) * 999) / 999, z = Math.round(p.getZ(i) * 999) / 999, q = 1 - k * .5 + h(x, y, z) * k; p.setXYZ(i, x * q, y * q, z * q); if (soft) g.getAttribute('normal').setXYZ(i, x, y, z); } return fromThree(g, !soft); }), color, { ...t, sx: r * (t?.sx ?? 1), sy: r * (t?.sy ?? 1), sz: r * (t?.sz ?? 1) }, true); }
  /** Flat outline given thickness, with thinner edges. Colour may fade from root (x = 0) to tip. */
  fin(pts: [number, number][], thick: number, color: string | ((x: number, y: number, z: number, i: number) => RGB), t?: Tf) { return this.add(prim('f' + thick + pts.join() + light, () => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), { depth: thick * .3, bevelEnabled: !light, bevelThickness: thick * .35, bevelSize: thick * .6, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -thick * .15); return fromThree(g, true); }), color, t, true); }
  /** Skin stretched over a row of slices. Rounded at both ends when `cap` is set. */
  loft(rings: Ring[], seg: number, color: (t: number, a: number) => RGB, t?: Tf, cap = true) {
    seg = few(seg); const r = raw(), pts: { p: T3; n: T3; u: [number, number] }[][] = [], C: RGB[] = []; let run = 0; const at = (g: Ring, a: number): T3 => { const c = Math.cos(a), s = Math.sin(a), q = 2 / (g.p ?? 2); return [(g.x ?? 0) + Math.sign(c) * Math.pow(Math.abs(c), q) * g.w, (g.y ?? 0) + Math.sign(s) * Math.pow(Math.abs(s), q) * g.h, g.z]; };
    rings.forEach((g, i) => { if (i) run += Math.hypot(g.z - rings[i - 1]!.z, (g.y ?? 0) - (rings[i - 1]!.y ?? 0)); const row: typeof pts[0] = []; for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, p = at(g, a), e = .03, q0 = at(g, a - e), q1 = at(g, a + e), A = rings[Math.max(0, i - 1)]!, B = rings[Math.min(rings.length - 1, i + 1)]!, pa = at(A, a), pb = at(B, a), T: T3 = [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]], L: T3 = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]]; let n: T3 = [T[1] * L[2] - T[2] * L[1], T[2] * L[0] - T[0] * L[2], T[0] * L[1] - T[1] * L[0]]; const l = Math.hypot(...n); n = l > 1e-9 ? [n[0] / l, n[1] / l, n[2] / l] : [0, 0, i ? 1 : -1]; row.push({ p, n, u: [k / seg * Math.PI * (Math.max(g.w, .02) + Math.max(g.h, .02)), run] }); } pts.push(row); });
    const N = rings.length; for (let i = 0; i < N - 1; i++) for (let k = 0; k < seg; k++) { const a = pts[i]![k]!, b = pts[i]![k + 1]!, c = pts[i + 1]![k + 1]!, d = pts[i + 1]![k]!, ca = color(i / (N - 1), k / seg), cb = color(i / (N - 1), (k + 1) / seg), cc = color((i + 1) / (N - 1), (k + 1) / seg), cd = color((i + 1) / (N - 1), k / seg); quad(r, [a.p, b.p, c.p, d.p], [a.n, b.n, c.n, d.n], [a.u, b.u, c.u, d.u]); C.push(ca, cb, cc, ca, cc, cd); }
    if (cap) for (const e of [0, N - 1]) { const g = rings[e]!, s = e ? 1 : -1, c: T3 = [g.x ?? 0, g.y ?? 0, g.z + s * Math.min(g.w, g.h) * .5]; for (let k = 0; k < seg; k++) { const a = pts[e]![k]!, b = pts[e]![k + 1]!, q = e ? [a, b] : [b, a]; tri(r, [q[0]!.p, q[1]!.p, c], [q[0]!.n, q[1]!.n, [0, 0, s]], [q[0]!.u, q[1]!.u, a.u]); const h = color(e ? 1 : 0, k / seg); C.push(h, h, h); } }
    return this.add(r, (_x, _y, _z, i) => C[i]!, t);
  }
  /** Round tube through points. */
  tube(p: [number, number, number, number][], seg: number, color: string | ((t: number) => RGB), t?: Tf) {
    seg = few(seg); p = ends(p); const r = raw(), C: RGB[] = [], cv = p.map(q => new THREE.Vector3(q[0], q[1], q[2])), F: { n: THREE.Vector3; b: THREE.Vector3 }[] = []; let up = new THREE.Vector3(0, 1, 0); const d0 = cv[1]!.clone().sub(cv[0]!).normalize(); if (Math.abs(d0.y) > .9) up = new THREE.Vector3(1, 0, 0); let run = 0; const runs: number[] = [];
    cv.forEach((c, i) => { const T = cv[Math.min(cv.length - 1, i + 1)]!.clone().sub(cv[Math.max(0, i - 1)]!).normalize(), n = up.clone().sub(T.clone().multiplyScalar(up.dot(T))).normalize(); F.push({ n, b: T.clone().cross(n) }); up = n; if (i) run += c.distanceTo(cv[i - 1]!); runs.push(run); });
    const at = (i: number, k: number): { p: T3; n: T3; u: [number, number] } => { const a = k / seg * Math.PI * 2, f = F[i]!, d = f.n.clone().multiplyScalar(Math.cos(a)).add(f.b.clone().multiplyScalar(Math.sin(a))), c = cv[i]!, R = p[i]![3]; return { p: [c.x + d.x * R, c.y + d.y * R, c.z + d.z * R], n: [d.x, d.y, d.z], u: [k / seg * 6.28 * R, runs[i]!] }; }, col = (i: number): RGB => typeof color === 'string' ? rgb(color) : color(i / (p.length - 1));
    for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < seg; k++) { const a = at(i, k), b = at(i, k + 1), c = at(i + 1, k + 1), d = at(i + 1, k); quad(r, [a.p, b.p, c.p, d.p], [a.n, b.n, c.n, d.n], [a.u, b.u, c.u, d.u]); const x = col(i), y = col(i + 1); C.push(x, x, y, x, y, y); }
    for (const e of [0, p.length - 1]) { const T = cv[Math.min(cv.length - 1, e + 1)]!.clone().sub(cv[Math.max(0, e - 1)]!).normalize().multiplyScalar(e ? 1 : -1), c = cv[e]!.clone().addScaledVector(T, p[e]![3] * .55), cc: T3 = [c.x, c.y, c.z], nn: T3 = [T.x, T.y, T.z]; for (let k = 0; k < seg; k++) { const a = at(e, k), b = at(e, k + 1), q = e ? [a, b] : [b, a]; tri(r, [q[0]!.p, q[1]!.p, cc], [q[0]!.n, q[1]!.n, nn], [a.u, b.u, a.u]); const h = col(e); C.push(h, h, h); } }
    return this.add(r, (_x, _y, _z, i) => C[i]!, t);
  }
  /** Ivory tooth standing on y = 0. A loose one also has a root end. */
  tooth(r: number, h: number, t?: Tf, color = '#fff6de', loose = false) { const l = this.layer, s = this.scale; this.tex(TX.snowless); this.lathe([...loose ? [[0, 0] as [number, number]] : [], [r * .92, 0], [r, h * .3], [r * .68, h * .72], [r * .2, h * .97], [0, h]], 7, (_x, y) => mix(rgb(shade(color, .74)), rgb(color), y / h * 1.7), t); this.layer = l; this.scale = s; return this; }
  /** An eye looking along -z of its own frame. */
  eye(r: number, t: Tf, lid?: string, mortal = false) {
    const l = this.layer, s = this.scale, sw = this.sway, part = sw ? sw(0, 0, 0) : 0; /* a quarter under the part number is only drawn while alive, a quarter over only when finished */ this.tex(TX.snowless); this.push(t); this.ball(r, r < .06 ? 1 : 2, '#fffef9');
    if (mortal) { this.sway = () => part + .25; for (const a of [.785, -.785]) this.box(r * 1.55, r * .36, r * .3, '#08070b', { z: -r * .92, rz: a }, 0); this.sway = () => part - .25; }
    this.lathe([[Math.sin(.5) * r * 1.05, Math.cos(.5) * r * 1.05], [Math.sin(.25) * r * 1.06, Math.cos(.25) * r * 1.06], [0, r * 1.06]], 12, '#08070b', { rx: -Math.PI / 2 }); this.sway = sw;
    if (lid) { this.tex(TX.skin); this.lathe([[r * 1.16, 0], [r * 1.09, r * .45], [r * .75, r * .9], [0, r * 1.16]], 12, lid, { rx: .3 }); } this.layer = l; this.scale = s; return this.pop();
  }
  get tris() { return this.pos.length / 9; }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(this.uvl, 3)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.swy, 1));
    if (this.bon.some(b => b)) { const n = this.bon.length, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = this.bon[i]!; si[i * 4 + 1] = this.bo2[i]!; sw[i * 4] = 1 - this.wgt[i]!; sw[i * 4 + 1] = this.wgt[i]!; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); } g.computeBoundingSphere(); return g;
  }
}
const subV = (a: T3, b: T3): T3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], crossV = (a: T3, b: T3): T3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unitV = (a: T3): T3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** A smooth curved sheet through a grid of points. `flip` turns it round, `shift` moves it along its own normal. Squares painted null are holes. */
export function sheet(g: Geo, f: (i: number, j: number) => T3, ni: number, nj: number, paint: (i: number, j: number) => string | null, flip = false, shift = 0) {
  const P: T3[][] = [], N: T3[][] = [], cl = (v: number, m: number) => Math.max(0, Math.min(m, v)); for (let i = 0; i <= ni; i++) { P.push([]); for (let j = 0; j <= nj; j++) P[i]!.push(f(i, j)); }
  for (let i = 0; i <= ni; i++) { N.push([]); for (let j = 0; j <= nj; j++) { let n = unitV(crossV(subV(P[cl(i + 1, ni)]![j]!, P[cl(i - 1, ni)]![j]!), subV(P[i]![cl(j + 1, nj)]!, P[i]![cl(j - 1, nj)]!))); if (flip) n = [-n[0], -n[1], -n[2]]; N[i]!.push(n); } }
  if (shift) for (let i = 0; i <= ni; i++) for (let j = 0; j <= nj; j++) { const p = P[i]![j]!, n = N[i]![j]!; P[i]![j] = [p[0] + n[0] * shift, p[1] + n[1] * shift, p[2] + n[2] * shift]; }
  const U: number[] = [0], W: number[] = [0]; for (let i = 1; i <= ni; i++) U.push(U[i - 1]! + Math.hypot(...subV(P[i]![nj]!, P[i - 1]![nj]!))); const m = ni >> 1; for (let j = 1; j <= nj; j++) W.push(W[j - 1]! + Math.hypot(...subV(P[m]![j]!, P[m]![j - 1]!)));
  const p: number[] = [], n: number[] = [], u: number[] = [], C: RGB[] = []; for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) { const c = paint(i, j); if (!c) continue; const k = rgb(c); for (const [a, b] of flip ? [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]] as const : [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) { p.push(...P[i + a]![j + b]!); n.push(...N[i + a]![j + b]!); u.push(W[j + b]!, U[i + a]!); C.push(k); } }
  g.add({ p, n, u }, (_x, _y, _z, q) => C[q]!);
}
/** Canvas-drawn picture. */
export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
