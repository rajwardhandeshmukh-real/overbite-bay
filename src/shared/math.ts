export type V3 = { x: number; y: number; z: number };
export type Q4 = { x: number; y: number; z: number; w: number };
export const v3 = (x = 0, y = 0, z = 0): V3 => ({ x, y, z });
export const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const TAU = Math.PI * 2;
export const wrapAngle = (a: number) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const lerpAngle = (a: number, b: number, t: number) => a + wrapAngle(b - a) * t;
export const dist = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const distXZ = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
export const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** Forward vector. yaw 0 looks along -Z, like a Three.js camera. */
export const lookDir = (yaw: number, pitch: number): V3 => ({ x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });
export const yawTo = (dx: number, dz: number) => Math.atan2(-dx, -dz);

/** Small seeded random generator so orders and tests are repeatable. */
export class Rng {
  s: number;
  constructor(seed: number) { this.s = seed >>> 0; }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(n: number) { return Math.floor(this.next() * n); }
  pick<T>(a: readonly T[]): T { return a[this.int(a.length)]!; }
  weighted(w: readonly number[]): number {
    let sum = 0; for (const x of w) sum += x;
    let r = this.next() * sum;
    for (let i = 0; i < w.length; i++) { r -= w[i]!; if (r < 0) return i; }
    return w.length - 1;
  }
}
export const qmul = (a: Q4, b: Q4): Q4 => ({
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z });
export const qyaw = (y: number): Q4 => ({ x: 0, y: Math.sin(y / 2), z: 0, w: Math.cos(y / 2) });
export const qrot = (q: Q4, v: V3): V3 => {
  const tx = 2 * (q.y * v.z - q.z * v.y), ty = 2 * (q.z * v.x - q.x * v.z), tz = 2 * (q.x * v.y - q.y * v.x);
  return { x: v.x + q.w * tx + q.y * tz - q.z * ty, y: v.y + q.w * ty + q.z * tx - q.x * tz, z: v.z + q.w * tz + q.x * ty - q.y * tx };
};
const h2 = (x: number, y: number, s: number) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth value noise, -1..1. The same numbers everywhere, so every player gets the same island. */
export function noise(x: number, y: number, seed = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = u * u * u * (u * (u * 6 - 15) + 10), b = v * v * v * (v * (v * 6 - 15) + 10);
  return (lerp(lerp(h2(xi, yi, seed), h2(xi + 1, yi, seed), a), lerp(h2(xi, yi + 1, seed), h2(xi + 1, yi + 1, seed), a), b)) * 2 - 1;
}
export function fbm(x: number, y: number, oct: number, seed = 0): number { let s = 0, a = .5, n = 0; for (let i = 0; i < oct; i++) { s += noise(x, y, seed + i * 17) * a; n += a; a *= .5; x = x * 2.03 + 11.7; y = y * 2.03 - 4.3; } return s / n; }
export const smoothstep = (a: number, b: number, x: number) => smooth((x - a) / (b - a));
