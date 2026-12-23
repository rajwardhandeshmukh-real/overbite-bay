// The whole orchestra, in plain arithmetic. No DOM, no samples: it runs in Node, in a worker and on the page.
// A song is a list of hits per track. Notes are rendered once, cached, and mixed in blocks through track effects,
// a reverb, a tempo delay and a small mastering chain. Loops are seamless because the last seconds are played first, silently.
export const SR = 44100;
export type Buf = Float32Array<ArrayBuffer>;
/** One rendered note. r is missing for mono instruments. */
export interface Samp { l: Buf; r?: Buf }
const TAU = Math.PI * 2, { sin, cos, exp, sqrt, abs, min, max, floor, ceil, PI } = Math;
export const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);
export const db = (x: number) => 10 ** (x / 20);
export const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const buf = (sec: number): Buf => new Float32Array(max(8, ceil(sec * SR)));

/** Seeded random numbers, so a tune renders the same every time. */
export class Rng {
  private s: number;
  constructor(seed: number) { this.s = seed >>> 0; }
  next() { this.s = (this.s + 0x6d2b79f5) >>> 0; let t = this.s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  r(a: number, b: number) { return a + (b - a) * this.next(); }
  /** Roughly normal, spread 1. */
  g() { return (this.next() + this.next() + this.next() + this.next() - 2) * 1.73; }
  pick<T>(a: readonly T[]): T { return a[floor(this.next() * a.length)]!; }
}
export const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

const NM = (1 << 17) - 1;
/** White noise to read from any offset. */
export const NOISE: Buf = (() => { const a = new Float32Array(NM + 1), r = new Rng(7); for (let i = 0; i <= NM; i++) a[i] = r.next() * 2 - 1; return a; })();

// ------------------------------------------------------------------ filters
export type FilterKind = 'lp' | 'hp' | 'bp' | 'peak' | 'lo' | 'hi' | 'notch';
export class Biquad {
  b0 = 1; b1 = 0; b2 = 0; a1 = 0; a2 = 0; z1 = 0; z2 = 0;
  constructor(kind: FilterKind, f: number, q = .707, gain = 0) { this.set(kind, f, q, gain); }
  set(kind: FilterKind, f: number, q = .707, gain = 0) {
    const w = TAU * min(f, SR * .49) / SR, c = cos(w), s = sin(w), al = s / (2 * q), A = 10 ** (gain / 40); let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
    if (kind === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (kind === 'hp') { b1 = -(1 + c); b0 = b2 = (1 + c) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (kind === 'bp') { b0 = al; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (kind === 'notch') { b0 = b2 = 1; b1 = a1 = -2 * c; a0 = 1 + al; a2 = 1 - al; }
    else if (kind === 'peak') { b0 = 1 + al * A; b1 = a1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
    else { const k = 2 * sqrt(A) * al, g = kind === 'lo' ? 1 : -1; b0 = A * (A + 1 - g * (A - 1) * c + k); b1 = g * 2 * A * (A - 1 - g * (A + 1) * c); b2 = A * (A + 1 - g * (A - 1) * c - k); a0 = A + 1 + g * (A - 1) * c + k; a1 = -g * 2 * (A - 1 + g * (A + 1) * c); a2 = A + 1 + g * (A - 1) * c - k; }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0; return this;
  }
  run(x: Buf, n = x.length, from = 0) { const { b0, b1, b2, a1, a2 } = this; let { z1, z2 } = this; for (let i = from; i < n; i++) { const v = x[i]!, y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; x[i] = y; } this.z1 = abs(z1) < 1e-20 ? 0 : z1; this.z2 = abs(z2) < 1e-20 ? 0 : z2; return x; }
}
/** Filter a whole buffer in place. */
export const filt = (x: Buf, kind: FilterKind, f: number, q?: number, g?: number) => new Biquad(kind, f, q, g).run(x);
/** State variable filter whose cutoff moves: f(t) in Hz. out: 0 low, 1 band, 2 high. */
export function sweep(x: Buf, f: (t: number) => number, q: number, out: 0 | 1 | 2): Buf {
  let a = 0, b = 0, g = 0; const k = 1 / q;
  for (let i = 0; i < x.length; i++) { if (!(i & 15)) g = Math.tan(PI * clamp(f(i / SR), 15, SR * .45) / SR); const h = (x[i]! - a * (g + k) - b) / (1 + g * (g + k)), bp = g * h + a, lp = g * bp + b; a = g * h + bp; b = g * bp + lp; x[i] = out === 0 ? lp : out === 1 ? bp * k : h; }
  return x;
}

// ------------------------------------------------------------------ helpers on buffers
/** Scale so the loudest 50 ms has a set level, then apply velocity. Every instrument leaves through here, so track gains mean what they say. */
export function level(s: Samp, v: number, target = .2): Samp {
  const w = floor(SR * .05), { l, r } = s; let best = 1e-9;
  for (let i = 0; i < l.length; i += w >> 1) { let e = 0; const n = min(l.length, i + w); for (let j = i; j < n; j++) { const a = l[j]!, b = r ? r[j]! : a; e += a * a + b * b; } best = max(best, e / (2 * w)); if (i > SR * 1.5) break; }
  const g = target * v ** 1.5 / sqrt(best); for (let i = 0; i < l.length; i++) l[i]! *= g; if (r) for (let i = 0; i < r.length; i++) r[i]! *= g; return s;
}
/** Short ramps at both ends: nothing starts or stops on a step. */
export function trim(x: Buf, inS = .0005, outS = .006): Buf { const a = min(x.length >> 1, ceil(inS * SR)), b = min(x.length >> 1, ceil(outS * SR)), n = x.length; for (let i = 0; i < a; i++) x[i]! *= i / a; for (let i = 0; i < b; i++) x[n - 1 - i]! *= i / b; return x; }
export function add(out: Buf, x: Buf, g = 1, at = 0): Buf { const o = floor(at * SR), n = min(x.length, out.length - o); for (let i = 0; i < n; i++) out[o + i]! += x[i]! * g; return out; }
/** Reads a buffer at a changing speed (cubic): bends, scoops, vibrato on plucked notes. */
export function warp(x: Buf, ratio: (t: number) => number): Buf {
  const n = x.length, y = new Float32Array(n); let p = 0, r = 1;
  for (let i = 0; i < n; i++) { if (!(i & 15)) r = ratio(i / SR); const k = p | 0; if (k + 2 >= n) break; const f = p - k, a = k > 0 ? x[k - 1]! : 0, b = x[k]!, c = x[k + 1]!, d = x[k + 2]!, m = (c - a) * .5, q = (d - b) * .5, s = b - c; y[i] = b + f * (m + f * (-3 * s - 2 * m - q + f * (2 * s + m + q))); p += r; }
  return y;
}
export const soft = (x: number) => x > 3 ? 1 : x < -3 ? -1 : x * (27 + x * x) / (27 + 9 * x * x);

// ------------------------------------------------------------------ strings: a digital waveguide with a tuned loop
export interface StrOpt { t1: number; hi: number; pos: number; cut: number; noise: number; rel: number; beat?: number; pick?: number; click?: number; ring?: boolean }
/** t1: seconds for the fundamental to fall 60 dB; hi: the same at 3 kHz; pos: where it is plucked; cut: how hard the finger is; pick: pickup position for electric ones. */
export function str(f: number, dur: number, o: StrOpt, r: Rng): Buf {
  const held = o.ring ? o.t1 : min(dur, o.t1), n = ceil((held + o.rel * 2.6) * SR), out: Buf = new Float32Array(n);
  const one = (f: number, t1: number, hi: number, amp: number) => {
    const w0 = TAU * f / SR, wh = TAU * max(3000, f * 3) / SR, g0 = 10 ** (-3 / (f * t1)), gh = 10 ** (-3 / (f * min(hi, t1 * .98))), H = (a: number, w: number) => (1 - a) / sqrt(1 + a * a - 2 * a * cos(w));
    let lo = 0, up = .93; for (let i = 0; i < 26; i++) { const a = (lo + up) / 2; if (H(a, wh) / H(a, w0) > gh / g0) lo = a; else up = a; }
    const a = (lo + up) / 2, g = min(.99998, g0 / H(a, w0)), pd = Math.atan2(a * sin(w0), 1 - a * cos(w0)) / w0, P = SR / f - pd, N = floor(P - .15), d = P - N, c = sin((1 - d) * w0 / 2) / sin((1 + d) * w0 / 2);
    // the shape a plucked string pushes on the bridge: a pulse as wide as the plucking point, rounded by the finger
    const line = new Float32Array(N), k = 1 - exp(-TAU * o.cut / SR), wide = max(1, o.pos * N), off = floor(r.next() * NM); let s = 0, m = 0;
    for (let i = 0; i < N; i++) line[i] = (i < wide ? 1 : -wide / (N - wide)) + NOISE[(off + i) & NM]! * o.noise;
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < N; i++) { s += (line[i]! - s) * k; if (pass) line[i] = s; }
    for (let i = 0; i < N; i++) m += line[i]!; m /= N; for (let i = 0; i < N; i++) line[i]! -= m;
    let p = 0, lp = 0, x1 = 0, y1 = 0; const tap = o.pick ? max(1, floor(o.pick * N)) : 0, b = 1 - a;
    for (let i = 0; i < n; i++) { const x = line[p]!; lp = b * x + a * lp; const z = lp * g, y = c * (z - y1) + x1; x1 = z; y1 = y; line[p] = y; if (tap) { let q = p + tap; if (q >= N) q -= N; out[i]! += (x - line[q]!) * amp; } else out[i]! += x * amp; if (++p === N) p = 0; }
  };
  // two planes of vibration, a hair apart: the note blooms and beats instead of dying in a straight line
  one(f * 2 ** (-(o.beat ?? .6) / 2400), o.t1, o.hi, .68); one(f * 2 ** ((o.beat ?? .6) / 1100), o.t1 * .42, o.hi * .8, .32);
  if (o.click) { const off = floor(r.next() * NM); let e = o.click; for (let i = 0; i < 420; i++) { out[i]! += NOISE[(off + i) & NM]! * e; e *= .988; } }
  const h = floor(held * SR), q = exp(-1 / (o.rel * .42 * SR)); let e = 1; for (let i = h; i < n; i++) { e *= q; out[i]! *= e; }
  return trim(out, .0008, .01);
}

// ------------------------------------------------------------------ struck things: sums of decaying modes
/** Adds one ringing mode. t60 in seconds, att softens its start. */
export function mode(out: Buf, f: number, amp: number, t60: number, phase = 0, at = 0, att = 0) {
  if (f > SR * .46) return; const o = floor(at * SR), n = min(out.length, o + ceil(t60 * 1.25 * SR)), w = TAU * f / SR, r = 10 ** (-3 / (t60 * SR)), c = 2 * r * cos(w), q = r * r; let y1 = amp * sin(phase - w) / r, y2 = amp * sin(phase - 2 * w) / q;
  if (att > 0) { const k = 1 - exp(-1 / (att * SR)); let e = 0; for (let i = o; i < n; i++) { const y = c * y1 - q * y2; y2 = y1; y1 = y; e += (1 - e) * k; out[i]! += y * e; } }
  else for (let i = o; i < n; i++) { const y = c * y1 - q * y2; y2 = y1; y1 = y; out[i]! += y; }
}
/** Adds a decaying burst of noise. a: attack, d: time to fall 60 dB. */
export function hiss(out: Buf, amp: number, a: number, d: number, r: Rng, at = 0) { const o = floor(at * SR), off = floor(r.next() * NM), q = 10 ** (-3 / (d * SR)), A = max(1, a * SR), n = min(out.length, ceil(o + A + d * SR * 1.2)); let e = amp; for (let i = o; i < n; i++) { const k = i - o; if (k < A) out[i]! += NOISE[(off + k) & NM]! * amp * k / A; else { out[i]! += NOISE[(off + k) & NM]! * e; e *= q; } } }
/** Adds a sine whose pitch falls (or climbs) from f0 to f1 with time constant tau. */
export function glide(out: Buf, f0: number, f1: number, tau: number, amp: number, d: number, at = 0, a = .001) { const o = floor(at * SR), q = 10 ** (-3 / (d * SR)), k = exp(-1 / (tau * SR)), A = max(1, a * SR), n = min(out.length, ceil(o + d * SR * 1.2)); let e = amp, s = 1, p = 0; for (let i = o; i < n; i++) { const j = i - o; p += TAU * (f1 + (f0 - f1) * s) / SR; s *= k; out[i]! += sin(p) * e * (j < A ? j / A : 1); e *= q; } }

// ------------------------------------------------------------------ blown, bowed and buzzing things: stacks of band-limited waves
const TS = 2048;
/** One cycle from harmonic strengths, through a small inverse Fourier transform. */
export function cycle(amps: Float64Array, spread: number, r: Rng): Buf {
  const re = new Float64Array(TS), im = new Float64Array(TS); let e = 0;
  for (let k = 1; k < min(TS / 2, amps.length); k++) { const a = amps[k]!; if (!a) continue; const p = spread * r.next() * TAU; re[k] = a * sin(p); im[k] = -a * cos(p); re[TS - k] = re[k]!; im[TS - k] = -im[k]!; e += a * a; }
  for (let i = 1, j = 0; i < TS; i++) { let b = TS >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const x = re[i]!, y = im[i]!; re[i] = re[j]!; im[i] = im[j]!; re[j] = x; im[j] = y; } }
  for (let len = 2; len <= TS; len <<= 1) { const w = TAU / len, h = len >> 1; for (let k = 0; k < h; k++) { const c = cos(w * k), s = sin(w * k); for (let i = k; i < TS; i += len) { const j = i + h, x = re[j]! * c - im[j]! * s, y = re[j]! * s + im[j]! * c; re[j] = re[i]! - x; im[j] = im[i]! - y; re[i]! += x; im[i]! += y; } } }
  const o = new Float32Array(TS + 1), g = 1 / sqrt(max(1e-12, e) * 2); for (let i = 0; i < TS; i++) o[i] = re[i]! * g; o[TS] = o[0]!; return o;
}
const stacks = new Map<string, Buf[]>();
export const clearTables = () => stacks.clear();
/** Several cycles from dull to bright. h(n, f, b) is the strength of harmonic n (whose frequency is f) at brightness b. */
export function stack(name: string, f: number, levels: number, h: (n: number, f: number, b: number) => number, spread = 0): Buf[] {
  const m = Math.round(12 * Math.log2(f / 440) * 2), key = `${name}${m}`, old = stacks.get(key); if (old) return old;
  const N = min(TS / 2 - 1, floor(SR * .43 / f)), tabs: Buf[] = [];
  for (let l = 0; l < levels; l++) { const a = new Float64Array(N + 1), b = levels > 1 ? l / (levels - 1) : 1; for (let n = 1; n <= N; n++) { const x = n * f / (SR * .43); a[n] = h(n, n * f, b) * (x > .8 ? (1 - x) * 5 : 1); } tabs.push(cycle(a, spread, new Rng(hash(name)))); }
  stacks.set(key, tabs); return tabs;
}
/** p: pitch ratio, a: loudness, b: brightness 0..1 */
export interface Ctl { p: number; a: number; b: number }
export function wave(out: Buf, f: number, tabs: Buf[], ctl: (t: number, c: Ctl) => void, gain = 1, phase = 0, n = out.length) {
  const K = 32, top = tabs.length - 1, c: Ctl = { p: 1, a: 0, b: 0 }; let ph = phase * TS; ctl(0, c); let amp = c.a * gain, br = clamp(c.b, 0, 1) * top;
  for (let i = 0; i < n; i += K) {
    const e = min(n, i + K); ctl(e / SR, c); const a2 = c.a * gain, b2 = clamp(c.b, 0, 1) * top, lo = min(max(0, top - 1), br | 0), T = tabs[lo]!, U = tabs[min(top, lo + 1)]!, inc = f * c.p * TS / SR, da = (a2 - amp) / K, dm = (b2 - br) / K; let m = br - lo;
    for (let j = i; j < e; j++) { const k = ph | 0, x = ph - k, s = T[k]! + x * (T[k + 1]! - T[k]!), u = U[k]! + x * (U[k + 1]! - U[k]!); out[j]! += (s + (u - s) * m) * amp; amp += da; m += dm; ph += inc; if (ph >= TS) ph -= TS; }
    br = b2; amp = a2;
  }
}
/** Attack, hold with a slow swell, release. */
const shape = (t: number, dur: number, a: number, rel: number) => t < a ? sin(t / a * PI / 2) ** 2 : t < dur ? 1 : exp(-(t - dur) / (rel * .3));
const vib = (t: number, rate: number, cents: number, after: number, ph: number) => 2 ** (cents / 1200 * sin(TAU * rate * t + ph) * clamp((t - after) / .25, 0, 1));
/** Glide from the last note of a legato line, or a small scoop from below. */
/** Nobody holds a note perfectly still: a slow, unrepeatable wander, about -1..1. */
const wander = (r: Rng, hz: number) => { const a = r.r(0, TAU), b = r.r(0, TAU), c = r.r(0, TAU), k = r.r(.85, 1.2) * hz * TAU; return (t: number) => .5 * sin(k * t + a) + .32 * sin(k * 2.31 * t + b) + .22 * sin(k * 4.17 * t + c); };
const scoop = (t: number, from: number, m: number, time: number, cents: number) => 2 ** ((from ? (from - m) * exp(-t / time) : -cents / 100 * exp(-t / (time * .7))) / 12);

// ------------------------------------------------------------------ instruments. m: MIDI note, d: seconds, v: 0..1, from: note to slide from (0 = none)
export type Inst = (m: number, d: number, v: number, r: Rng, from: number) => Samp;
const bend = (x: Buf, from: number, m: number, rate = 0, cents = 0) => from || cents ? warp(x, t => (from ? 2 ** ((from - m) * exp(-t / .028) / 12) : 1) * (cents ? vib(t, rate, cents, .22, 0) : 1)) : x;
const reeds = (n: number, f: number, b: number) => (n % 2 ? 1 : .72) / n ** (1.25 - b * .45) / (1 + (f / (1500 + b * 2300)) ** 4) * (1 + .9 * exp(-(((f - 1100) / 520) ** 2)));
const brassy = (n: number, f: number, b: number) => (.35 + .65 * min(1, n / 2)) / (1 + (f / (420 + b * b * 3300)) ** (3.4 - b)) * (1 + .5 * exp(-(((f - 1250) / 600) ** 2)));
const muted = (n: number, f: number, b: number) => (.25 + .75 * min(1, n / 3)) / n ** .35 * (.18 + 1.6 * exp(-(((f - 1650) / 620) ** 2)) + .5 * exp(-(((f - 700) / 380) ** 2))) / (1 + (f / (1300 + b * 2600)) ** 4);
const bowed = (n: number, f: number, b: number) => 1 / n ** 1.05 / (1 + (f / (900 + b * 3000)) ** 3) * (1 + .6 * exp(-(((f - 480) / 160) ** 2)) + .5 * exp(-(((f - 1100) / 300) ** 2)));
const clar = (n: number, f: number, b: number) => (n % 2 ? 1 : .05 + .3 * clamp((f / n - 350) / 700, 0, 1)) / n ** (1.15 - .2 * b) / (1 + (f / (1100 + b * 1900)) ** 4);
const aah = (n: number, f: number, b: number) => 1 / n ** .7 * (exp(-(((f - 660) / 170) ** 2)) + .55 * exp(-(((f - 1120) / 200) ** 2)) + .16 * b * exp(-(((f - 2700) / 420) ** 2)) + .1 / (1 + (f / 500) ** 2));
const BARS: Record<number, number> = { 1: .55, 3: .45, 2: 1, 4: .7, 6: .34, 8: .42, 12: .16, 16: .2 };

/** A section: several players per side, each a little early or late and a little out. */
function section(m: number, d: number, tabs: Buf[], r: Rng, players: number, spread: number, a: number, rel: number, vc: number, br: (t: number) => number, from: number, time: number): Samp {
  const n = d + rel, s = { l: buf(n), r: buf(n) }, f = mtof(m);
  for (let side = 0; side < 2; side++) for (let i = 0; i < players; i++) { const det = ((i + .5) / players * 2 - 1) * spread * (side ? 1 : -1) + r.g() * spread * .15, late = r.next() * a * .35, rate = r.r(4.8, 5.8), ph = r.r(0, TAU), A = a * r.r(.85, 1.2), dr = r.r(.15, .4); wave(side ? s.r : s.l, f, tabs, (t, c) => { const u = max(0, t - late); c.p = 2 ** (det / 1200) * vib(t, rate, vc, .15, ph) * scoop(u, from, m, time, 12) * 2 ** (sin(TAU * dr * t + ph) * 2.2 / 1200); c.a = shape(u, d - late, A, rel) * (u > 0 ? 1 : 0); c.b = br(u); }, i && players < 4 ? .62 : 1, r.next()); }
  trim(s.l, .002, .02); trim(s.r, .002, .02); return s;
}
/** Breath: noise tuned round the note. */
function breath(out: Buf, f: number, q: number, amp: (t: number) => number, r: Rng) { const n = out.length, x = new Float32Array(n), off = floor(r.next() * NM); let a = 0; for (let i = 0; i < n; i++) { if (!(i & 31)) a = amp(i / SR); x[i] = NOISE[(off + i) & NM]! * a; } add(out, filt(filt(x, 'bp', f, q), 'bp', f, q * .5)); }

export const INST: Record<string, Inst> = {
  nylon: (m, d, v, r, from) => level({ l: bend(str(mtof(m), d, { t1: clamp(3.4 * 2 ** ((50 - m) / 26), .9, 5), hi: .4, pos: .19 + r.g() * .012, cut: 1900 + v * 5600, noise: .16, rel: .1, beat: 1.1, click: .035 * v }, r), from, m, 5.2, d > .7 ? 7 : 0) }, v),
  pluck: (m, d, v, r) => level({ l: str(mtof(m), d, { t1: clamp(2.6 * 2 ** ((50 - m) / 26), .8, 4), hi: .34, pos: .24 + r.g() * .015, cut: 1800 + v * 4600, noise: .14, rel: .16, beat: 1.4, click: .02 }, r) }, v),
  uke: (m, d, v, r) => level({ l: str(mtof(m), d, { t1: clamp(1.15 * 2 ** ((62 - m) / 24), .5, 1.6), hi: .27, pos: .22 + r.g() * .02, cut: 3400 + v * 6800, noise: .22, rel: .07, beat: 1.6, click: .05 * v }, r) }, v),
  /** Steel string, picked. */
  steel6: (m, d, v, r) => level({ l: str(mtof(m), d, { t1: clamp(3.6 * 2 ** ((50 - m) / 26), 1, 5), hi: .55, pos: .13 + r.g() * .01, cut: 3600 + v * 7600, noise: .2, rel: .08, beat: 1, click: .07 * v }, r) }, v),
  upright: (m, d, v, r, from) => { const f = mtof(m), x = str(f, d, { t1: 1.9, hi: .13, pos: .16, cut: 420 + v * 900, noise: .1, rel: .09, beat: 1.2, click: .03 * v }, r); mode(x, 96, .32 * v, .12, 0); mode(x, 178, .12 * v, .07, 0); return level({ l: bend(x, from, m) }, v); },
  ebass: (m, d, v, r, from) => level({ l: bend(str(mtof(m), d, { t1: 3.2, hi: .34, pos: .13, cut: 900 + v * 2600, noise: .1, rel: .05, beat: .5, pick: .22, click: .05 * v }, r), from, m) }, v),
  surf: (m, d, v, r, from) => level({ l: bend(str(mtof(m), d, { t1: clamp(4 * 2 ** ((52 - m) / 24), 1.2, 5), hi: .8, pos: .1, cut: 2600 + v * 4200, noise: .12, rel: .07, beat: .7, pick: .17, click: .09 * v }, r), from, m, 5.4, d > .35 ? 12 : 0) }, v),
  /** Dry electric notes for the distortion to chew on; chug is the palm-muted kind. */
  power: (m, d, v, r) => level({ l: str(mtof(m), d, { t1: 4.5, hi: .9, pos: .14, cut: 3200, noise: .25, rel: .04, beat: .8, pick: .12, click: .12 }, r) }, v),
  chug: (m, _d, v, r) => level({ l: str(mtof(m), .16, { t1: .42, hi: .07, pos: .11, cut: 2600, noise: .3, rel: .035, beat: .6, pick: .1, click: .2 }, r) }, v),

  marimba: (m, _d, v, r) => { const f = mtof(m), T = clamp(1.5 * 2 ** ((55 - m) / 17), .22, 2.4), x = buf(T * 1.1); mode(x, f, 1, T, 0, 0, .0022); mode(x, f * 3.98, .34 * v, T * .24, 1); mode(x, f * 9.7 * r.r(.99, 1.01), .16 * v * v, T * .09, 2); mode(x, f * 1.003, .2, T * .5, 1.5, 0, .012); const c = buf(.05); hiss(c, .5 * v, .0008, .022, r); filt(c, 'lp', 900 + 900 * v); add(x, c); mode(x, 230, .1 * v, .05, 0); return level({ l: trim(x) }, v); },
  steel: (m, _d, v, r) => { const f = mtof(m), T = clamp(1.25 * 2 ** ((67 - m) / 30), .6, 1.7), n = ceil(T * 1.1 * SR), x: Buf = new Float32Array(n); mode(x, f, 1, T, 0, 0, .003); mode(x, f * 2.001, .42, T * .75, .4, 0, .014); mode(x, f * 1.9965, .34, T * .6, 2, 0, .022); mode(x, f * 3.004, .2 * v, T * .42, 1, 0, .008); mode(x, f * 4.01, .17 * v, T * .3, 2, 0, .006); mode(x, f * 5.13, .075 * v, T * .16, 0); mode(x, f * 6.27, .05 * v, T * .12, 1); const c = buf(.03); hiss(c, .35 * v, .0005, .014, r); filt(c, 'bp', 2100, .8); add(x, c); return level({ l: trim(warp(x, t => 1 + .0045 * v * exp(-t / .045))) }, v); },
  kalimba: (m, _d, v, r) => { const f = mtof(m), T = clamp(1.5 * 2 ** ((67 - m) / 26), .5, 2.2), x = buf(T * 1.1); mode(x, f, 1, T, 0, 0, .0015); mode(x, f * 2.002, .07, T * .4, 1); mode(x, f * 5.42, .15 * v, .16, 1); mode(x, f * 8.9, .06 * v, .07, 2); const c = buf(.04); hiss(c, .3 * v, .0006, .02, r); filt(c, 'bp', 1300, .7); add(x, c); mode(x, 188, .16 * v, .07, 0); return level({ l: trim(x) }, v); },
  vibes: (m, d, v, r) => { const f = mtof(m), T = clamp(3.4 * 2 ** ((62 - m) / 20), 1.2, 4), n = min(T, d + .5), x = buf(n), p = r.r(0, TAU); mode(x, f, 1, T, 0, 0, .002); mode(x, f * 3.99, .22 * v, T * .25, 1); mode(x, f * 10.1, .07 * v, T * .07, 2); for (let i = 0; i < x.length; i++) { const t = i / SR; x[i]! *= (1 + .24 * sin(TAU * 5.1 * t + p)) * (t > d ? exp(-(t - d) / .12) : 1); } return level({ l: trim(x, .0005, .02) }, v); },
  glock: (m, _d, v, r) => { const f = mtof(m), T = 1.5, x = buf(T); mode(x, f, 1, T, 0, 0, .0008); mode(x, f * 2.71, .24 * v, T * .4, 1); mode(x, f * 5.15, .1 * v, T * .15, 2); mode(x, f * r.r(1.0015, 1.003), .3, T * .8, 1); return level({ l: trim(x) }, v); },
  bell: (m, _d, v) => { const f = mtof(m), x = buf(4.2); for (const [k, a, t] of [[.5, .5, 4], [1, 1, 3.2], [1.19, .55, 2.4], [1.5, .3, 1.8], [2, .6, 1.7], [2.52, .25, 1], [2.66, .22, .9], [3.01, .25, .7], [4.17, .16, .4], [5.43, .1, .25]] as const) { mode(x, f * k, a, t, k); mode(x, f * k * 1.0016, a * .4, t * .9, k + 1); } return level({ l: trim(x, .0005, .05) }, v); },

  accordion: (m, d, v, r, from) => { const f = mtof(m), T = stack('acc', f, 4, reeds, .15), x = buf(d + .12), q = wander(r, 1.5), A = from ? .03 : .05; for (const [c, g] of [[0, 1], [8.5, .5], [-7, .38]] as const) wave(x, f, T, (t, o) => { const e = q(t); o.p = 2 ** (c / 1200) * scoop(t, from, m, .02, 10); o.a = shape(t, d, A, .12) * (.84 + .16 * sin(PI * min(1, t / max(.3, d)))) * (1 + .06 * e); o.b = (.25 + .6 * v) * (.7 + .3 * min(1, t / .12)) * (1 + .13 * e); }, g, r.next()); breath(x, 2600, .5, t => .02 * shape(t, d, .03, .1), r); const c = buf(.03); hiss(c, .25, .001, .02, r); add(x, filt(c, 'bp', 1800, .9), .5); return level({ l: trim(x, .002, .02) }, v); },
  clarinet: (m, d, v, r, from) => { const f = mtof(m), T = stack('clar', f, 4, clar), x = buf(d + .14), rate = r.r(4.7, 5.3), w = wander(r, 1.7), q = wander(r, 2.9); wave(x, f, T, (t, o) => { o.p = scoop(t, from, m, .024, 18) * vib(t, rate, 9, .3, 0) * 2 ** (w(t) * 3 / 1200); o.a = shape(t, d, from ? .03 : .055, .14) * (.9 + .1 * sin(PI * min(1, t / max(.4, d)))) * (1 + .05 * q(t)); o.b = (.12 + .75 * v * min(1, t / .09)) * (1 + .14 * q(t)); }, 1, r.next()); breath(x, f * 2.4, 1.2, t => .13 * shape(t, d, .02, .1) * (1 + 1.6 * exp(-t / .03)), r); return level({ l: trim(x, .002, .02) }, v); },
  whistle: (m, d, v, r, from) => { const f = mtof(m), T = stack('whis', f, 2, (n, _f, b) => [0, 1, .1 + .1 * b, .05 + .06 * b, .02, .01][n] ?? 0), x = buf(d + .12), rate = r.r(4.9, 5.7), w = wander(r, 1.9), q = wander(r, 3.4), a = from ? .025 : .045; wave(x, f, T, (t, o) => { const e = w(t); o.p = scoop(t, from, m, .03, 45) * vib(t, rate, 17, .16, 0) * 2 ** (e * 5 / 1200); o.a = shape(t, d, a, .1) * (1 + .07 * sin(TAU * rate * t + 1) + .09 * q(t)); o.b = v * (.8 + .3 * q(t)); }, 1, 0); breath(x, f, 5, t => (1 + 1.6 * exp(-t / .025)) * shape(t, d, .012, .1), r); breath(x, f * 1.9, 1.1, t => (.16 + .3 * exp(-t / .02)) * shape(t, d, .01, .1), r); breath(x, 5600, .7, t => .05 * shape(t, d, .012, .1), r); return level({ l: trim(x, .002, .02) }, v); },
  flute: (m, d, v, r, from) => { const f = mtof(m), T = stack('flu', f, 3, (n, f, b) => [0, 1, .18 + .42 * b, .1 + .22 * b, .03 + .1 * b, .02 + .05 * b, .02 * b, .012 * b][n] ?? 0 / f), x = buf(d + .16), rate = r.r(4.8, 5.4), w = wander(r, 1.6), q = wander(r, 3.1); wave(x, f, T, (t, o) => { const u = vib(t, rate, 11, .25, 0); o.p = scoop(t, from, m, .025, 22) * u * 2 ** (w(t) * 3.5 / 1200); o.a = shape(t, d, from ? .035 : .07, .16) * (1 + (u - 1) * 16) * (1 + .06 * q(t)); o.b = v * (.6 + .4 * min(1, t / .15)) * (1 + .15 * q(t)); }, 1, 0); breath(x, f, 3, t => (.85 + 1.5 * exp(-t / .035)) * shape(t, d, .015, .12), r); breath(x, f * 2.6, 1, t => (.22 + .3 * exp(-t / .03)) * shape(t, d, .012, .12), r); breath(x, 4600, .6, t => .035 * shape(t, d, .015, .12), r); return level({ l: trim(x, .002, .02) }, v); },
  /** Sliding, singing, slightly unwell. For the eel. */
  saw: (m, d, v, r, from) => { const f = mtof(m), T = stack('ther', f, 2, (n, _f, b) => 1 / n ** (2.6 - b * .9)), x = buf(d + .2); wave(x, f, T, (t, o) => { o.p = scoop(t, from, m, .07, 120) * vib(t, 5.9, 32, .1, 0); o.a = shape(t, d, .09, .2); o.b = v; }, 1, 0); breath(x, f, 9, t => .1 * shape(t, d, .05, .2), r); return level({ l: trim(x, .002, .03) }, v); },
  mute: (m, d, v, r, from) => { const f = mtof(m), T = stack('mute', f, 4, muted), x = buf(d + .08), rate = r.r(5.1, 5.7), w = wander(r, 1.8), q = wander(r, 3); wave(x, f, T, (t, o) => { o.p = scoop(t, from, m, .022, 38) * vib(t, rate, 14, .22, 0) * 2 ** (w(t) * 3 / 1200); o.a = shape(t, d, .022, .07) * (.82 + .3 * exp(-t / .07)) * (1 + .04 * q(t)); o.b = (.25 + .7 * v) * (.65 + .35 * min(1, t / .06)) * (1 + .1 * q(t)); }, 1, r.next()); breath(x, 2100, .8, t => .06 * exp(-t / .02) + .008 * shape(t, d, .02, .05), r); return level({ l: trim(x, .0015, .015) }, v); },
  trumpet: (m, d, v, r, from) => { const f = mtof(m), T = stack('brass', f, 6, brassy), x = buf(d + .1), rate = r.r(5, 5.6), w = wander(r, 1.8), q = wander(r, 3); wave(x, f, T, (t, o) => { o.p = scoop(t, from, m, .02, 42) * vib(t, rate, 13, .28, 0) * 2 ** (w(t) * 3 / 1200); const e = shape(t, d, .028, .09); o.a = e * (.84 + .3 * exp(-t / .06)) * (1 + .04 * q(t)); o.b = e * (.3 + .58 * v + .22 * exp(-t / .05)) * (1 + .08 * q(t)); }, 1, r.next()); breath(x, 1700, .8, t => .05 * exp(-t / .016), r); return level({ l: trim(x, .0015, .015) }, v); },
  /** Trumpets and trombones standing up together. */
  brass: (m, d, v, r, from) => { const s = section(m, d, stack('brass', mtof(m), 6, brassy), r, 2, 9, .03, .1, 7, t => (.34 + .55 * v) * (min(1, t / .035) * .85 + .3 * exp(-t / .07)), from, .02); return level(s, v); },
  bone: (m, d, v, r, from) => level(section(m, d, stack('bone', mtof(m), 6, (n, f, b) => brassy(n, f * 1.35, b)), r, 2, 8, .035, .12, 5, t => (.3 + .6 * v) * (min(1, t / .045) * .85 + .35 * exp(-t / .09)), from, .03), v),
  strings: (m, d, v, r, from) => level(section(m, d, stack('bow', mtof(m), 4, bowed, .3), r, 3, 13, d > .5 ? .16 : .05, d > .5 ? .4 : .12, 11, t => (.2 + .65 * v) * (.6 + .4 * min(1, t / .4)), from, .045), v),
  pad: (m, d, v, r) => level(section(m, d, stack('pad', mtof(m), 3, (n, f, b) => 1 / n ** 1.2 / (1 + (f / (420 + 900 * b)) ** 2.4), .8), r, 2, 7, min(.5, d * .4), .7, 4, t => .15 + .6 * v * min(1, t / 1.1), 0, 1), v),
  choir: (m, d, v, r, from) => level(section(m, d, stack('aah', mtof(m), 3, aah, .4), r, 4, 16, .11, .35, 16, t => .3 + .6 * v * min(1, t / .3), from, .05), v),
  organ: (m, d, v, r) => { const f = mtof(m) / 2, T = stack('org', f, 1, n => BARS[n] ?? 0, 1), x = buf(d + .05); wave(x, f, T, (t, o) => { o.p = 1; o.a = t < .004 ? t / .004 : t < d ? 1 : exp(-(t - d) / .012); o.b = 0; }, 1, r.next()); mode(x, f * 6, .5 * v, .28, 0); const c = buf(.02); hiss(c, .6, .0004, .008, r); add(x, filt(c, 'bp', 2600, .7), .5); return level({ l: trim(x, .001, .01) }, v); },
  /** Growling synth bass: a saw and a square an octave down with a closing filter. */
  growl: (m, d, v, r, from) => { const f = mtof(m), T = stack('grw', f, 6, (n, f, b) => (1 / n + (n % 2 ? .3 / n : 0)) / (1 + (f / (190 + 3400 * b * b)) ** 2.6)), x = buf(d + .05); for (const c of [-5, 5]) wave(x, f, T, (t, o) => { o.p = 2 ** (c / 1200) * scoop(t, from, m, .03, 0); o.a = t < .004 ? t / .004 : t < d ? .8 + .2 * exp(-t / .2) : exp(-(t - d) / .015); o.b = (.32 + .5 * v) * (.55 + .45 * exp(-t / .11)); }, .5, r.next()); mode(x, f, .42, 3, 0, 0, .004); const h = floor(d * SR), q = exp(-1 / (.015 * SR)); let e = 1; for (let i = h; i < x.length; i++) { e *= q; x[i]! *= max(e, .0001); } return level({ l: trim(x, .001, .01) }, v); },
};

// ------------------------------------------------------------------ drums. Each takes loudness and a generator and gives one hit.
export type Drum = (v: number, r: Rng) => Samp;
const M = (x: Buf, v: number, t: number, i = .0004): Samp => level({ l: trim(x, i, .008) }, v, t);
function metal(x: Buf, r: Rng, n: number, lo: number, hi: number, t60: number, amp: number, tilt = 0) { for (let i = 0; i < n; i++) { const u = (i + r.next()) / n, f = lo * (hi / lo) ** u; mode(x, f, amp * r.r(.4, 1) / n * 2.4 * (1 - tilt * u), t60 * r.r(.55, 1.15) * (1 - .45 * u), r.r(0, TAU)); } }
const skin = (f: number, t: number, drop: number, slap: number, tone: number): Drum => (v, r) => { const x = buf(t * 1.15), k = r.r(.99, 1.01) * f; glide(x, k * (1 + drop * v), k, .028, 1, t); mode(x, k * 1.593, .4 * v, t * .5, 1); mode(x, k * 2.136, .26 * v, t * .36, 2); mode(x, k * 2.653, .16 * v, t * .26, 0); const c = buf(.08); hiss(c, slap * (.4 + v), .0006, .035, r); filt(c, 'bp', tone, .7); add(x, c); return M(x, v, .2); };
export const DRUM: Record<string, Drum> = {
  kick: (v, r) => { const x = buf(.34); glide(x, 135, 50, .022, 1, .3); const c = buf(.03); hiss(c, .5 * v, .0005, .012, r); filt(c, 'lp', 2800); add(x, c); mode(x, 98, .25, .09, 0); return M(x, v, .3); },
  thump: (v, r) => { const x = buf(.3); glide(x, 98, 56, .02, 1, .24); const c = buf(.03); hiss(c, .2 * v, .001, .014, r); filt(c, 'lp', 1100); add(x, c); return M(x, v, .24, .0015); },
  boom: (v, r) => { const x = buf(.5); glide(x, 190, 46, .02, 1, .42); const c = buf(.04); hiss(c, 1.2 * v, .0003, .012, r); filt(c, 'peak', 3400, 1, 8); filt(c, 'lp', 6500); add(x, c, .5); for (let i = 0; i < x.length; i++) x[i] = soft(x[i]! * 1.7); return M(x, v, .32); },
  snare: (v, r) => { const x = buf(.3); glide(x, 212, 184, .012, .8, .16); mode(x, 331, .4, .1, 1); mode(x, 487, .18, .06, 2); const c = buf(.3); hiss(c, 1, .0004, .2, r); hiss(c, .8, .0003, .035, r); filt(c, 'hp', 1300, .6); filt(c, 'peak', 4800, .8, 3); filt(c, 'lp', 10500); add(x, c, .5 + .4 * v); return M(x, v, .22); },
  crack: (v, r) => { const x = buf(.42); glide(x, 240, 190, .012, 1, .2); mode(x, 355, .5, .13, 1); const c = buf(.42); hiss(c, 1, .0003, .3, r); hiss(c, 1.2, .0002, .04, r); filt(c, 'hp', 1000, .6); filt(c, 'peak', 3600, .8, 3); filt(c, 'lp', 11500); add(x, c, .75); for (let i = 0; i < x.length; i++) x[i] = soft(x[i]! * 1.5); return M(x, v, .24); },
  brush: (v, r) => { const x = buf(.2); hiss(x, 1, .003, .13, r); filt(x, 'hp', 1500); filt(x, 'lp', 7800); mode(x, 200, .16, .08, 0); return M(x, v, .1); },
  swish: (v, r) => { const x = buf(.42), off = floor(r.next() * NM); for (let i = 0; i < x.length; i++) { const u = i / x.length; x[i] = NOISE[(off + i) & NM]! * sin(PI * u) ** 1.6 * (1 + .3 * NOISE[(i >> 6) & NM]!); } filt(x, 'hp', 1900); filt(x, 'lp', 6500); return M(x, v, .06, .01); },
  rim: (v, r) => { const x = buf(.12); mode(x, 492 * r.r(.99, 1.01), .8, .05, 1); mode(x, 1687, 1, .035, 0); mode(x, 2610, .5, .02, 2); mode(x, 390, .4, .08, 0); const c = buf(.01); hiss(c, .5, .0002, .005, r); add(x, c); return M(x, v, .12); },
  hat: (v, r) => { const x = buf(.12); metal(x, r, 22, 5200, 15500, .07, 1); hiss(x, .4, .0004, .055, r); filt(x, 'hp', 6200); return M(x, v, .06); },
  open: (v, r) => { const x = buf(.55); metal(x, r, 30, 4300, 15500, .5, 1, .3); const c = buf(.5); hiss(c, .35, .001, .4, r); add(x, c); filt(x, 'hp', 5400); return M(x, v, .065); },
  ride: (v, r) => { const x = buf(1.7); metal(x, r, 34, 420, 13500, 1.6, .8, .2); mode(x, 3120, .16, .3, 0); mode(x, 4730, .12, .22, 1); const c = buf(.02); hiss(c, .8, .0002, .008, r); filt(c, 'hp', 3000); add(x, c, .7); filt(x, 'hp', 900); return M(x, v, .05); },
  crash: (v, r) => { const one = () => { const x = buf(2.6); metal(x, r, 60, 520, 15000, 2.5, 1.1, .3); const c = buf(2.4); hiss(c, .5, .003, 1.4, r); filt(c, 'hp', 3200); add(x, c, .8); filt(x, 'hp', 480); return trim(x, .001, .1); }; return level({ l: one(), r: one() }, v, .12); },
  tomLo: skin(82, .55, .3, .35, 1500), tomMid: skin(112, .48, .3, .35, 1700), tomHi: skin(152, .4, .3, .35, 1900),
  taiko: (v, r) => { const x = buf(1.25); glide(x, 98, 58, .035, 1, 1.05); mode(x, 104, .5, .5, 1); mode(x, 151, .3, .34, 2); mode(x, 213, .18, .22, 0); const c = buf(.12); hiss(c, 1.2 * v, .0008, .07, r); filt(c, 'lp', 1700); add(x, c, .8); return M(x, v, .3); },
  conga: skin(208, .34, .06, .3, 1200), congaLo: skin(158, .42, .06, .28, 1000), slap: (v, r) => { const x = buf(.16); mode(x, 330, .5, .08, 0); mode(x, 905, .5, .05, 1); mode(x, 1480, .35, .035, 0); const c = buf(.1); hiss(c, 1, .0003, .045, r); filt(c, 'bp', 2300, .8); add(x, c, 1.4); return M(x, v, .15); }, palm: skin(196, .09, .04, .35, 800),
  bongoHi: skin(420, .16, .07, .5, 2600), bongoLo: skin(312, .2, .07, .45, 2100),
  shaker: (v, r) => { const x = buf(.12); hiss(x, 1, .018, .06, r); filt(x, 'bp', 6800, .8); filt(x, 'hp', 3600); return M(x, v, .06, .002); },
  cabasa: (v, r) => { const x = buf(.15); for (let i = 0; i < 26; i++) hiss(x, r.r(.3, 1) * sin(PI * (i + .5) / 26), .0002, .009, r, i * .0038 + r.next() * .003); filt(x, 'hp', 4800); filt(x, 'lp', 11000); return M(x, v, .06); },
  tamb: (v, r) => { const x = buf(.26); for (let k = 0; k < 4; k++) { const j = buf(.2); metal(j, r, 9, 5600, 13500, .16, 1); add(x, j, r.r(.4, 1), k * r.r(.004, .011)); } hiss(x, .2, .001, .05, r); filt(x, 'hp', 4600); return M(x, v, .06); },
  block: (v, r) => { const x = buf(.12), f = 905 * r.r(.995, 1.005); mode(x, f, 1, .07, 0); mode(x, f * 1.52, .5, .045, 1); mode(x, f * 2.6, .3, .02, 0); const c = buf(.01); hiss(c, .5, .0002, .004, r); add(x, c); return M(x, v, .12); },
  blockLo: (v, r) => { const x = buf(.14), f = 640 * r.r(.995, 1.005); mode(x, f, 1, .085, 0); mode(x, f * 1.49, .5, .05, 1); mode(x, f * 2.7, .3, .02, 0); const c = buf(.01); hiss(c, .5, .0002, .004, r); add(x, c); return M(x, v, .12); },
  clave: (v) => { const x = buf(.12); mode(x, 2480, 1, .075, 0); mode(x, 2480 * 2.6, .2, .02, 0); mode(x, 1240, .15, .04, 0); return M(x, v, .1); },
  clap: (v, r) => { const x = buf(.3); for (const [t, a] of [[0, .7], [.011, .8], [.021, .6], [.031, 1]] as const) hiss(x, a, .0004, t > .03 ? .17 : .018, r, t * r.r(.9, 1.1)); filt(x, 'bp', 1350, .75); filt(x, 'hp', 600); return M(x, v, .13); },
  cowbell: (v) => { const x = buf(.34); for (const [f, a, t] of [[562, 1, .3], [845, .9, .24], [1690, .4, .1], [2530, .25, .07], [3370, .16, .05]] as const) mode(x, f, a, t, f); return M(x, v, .12); },
  timbale: (v, r) => { const x = buf(.36); mode(x, 318 * r.r(.99, 1.01), 1, .24, 0); mode(x, 503, .7, .2, 1); mode(x, 764, .5, .16, 2); mode(x, 1190, .3, .1, 0); mode(x, 2350, .14, .07, 1); const c = buf(.03); hiss(c, .8 * v, .0003, .012, r); add(x, c); return M(x, v, .16); },
  /** Dentures. The one instrument no other island has. */
  teeth: (v, r) => { const x = buf(.07), k = r.r(.94, 1.06); for (const [f, a, t] of [[1870, 1, .026], [2790, .8, .02], [4120, .55, .014], [5630, .3, .01], [760, .5, .03]] as const) mode(x, f * k * r.r(.99, 1.01), a, t, 0); const c = buf(.006); hiss(c, .6, .0002, .003, r); add(x, c); return M(x, v, .1); },
  guiro: (v, r) => { const x = buf(.3); let t = 0; for (let i = 0; i < 24; i++) { hiss(x, .4 + i / 40, .0002, .008, r, t); t += .0128 - i * .00016; } filt(x, 'bp', 3100, 1.1); return M(x, v, .08); },
  gong: (v, r) => { const x = buf(4); metal(x, r, 40, 95, 3800, 4, 1, .6); glide(x, 74, 70, .3, .7, 3.4, 0, .02); filt(x, 'lp', 4200); return M(x, v, .2, .004); },
};

// ------------------------------------------------------------------ track effects. l0 is where the block starts in the loop, len the loop length: every wobble fits the loop a whole number of times.
export interface Fx { run(l: Buf, r: Buf, n: number, at: number, len: number): void; wide?: boolean }
const fit = (hz: number, len: number) => max(1, Math.round(hz * len / SR)) / len;
export const eq = (...bands: [FilterKind, number, number?, number?][]): Fx => { const L = bands.map(b => new Biquad(...b)), R = bands.map(b => new Biquad(...b)); return { run(l, r, n) { for (const b of L) b.run(l, n); if (r !== l) for (const b of R) b.run(r, n); } }; };
/** The wooden box: resonances added to the raw string. */
export const body = (dry: number, modes: [number, number, number][]): Fx => { const B = modes.map(([f, q]) => new Biquad('bp', f, q)), g = modes.map(m => m[2]), t = new Float32Array(4096), o = new Float32Array(4096); return { run(l, _r, n) { for (let i = 0; i < n; i++) o[i] = l[i]! * dry; for (let k = 0; k < B.length; k++) { t.set(l.subarray(0, n)); B[k]!.run(t, n); const a = g[k]!; for (let i = 0; i < n; i++) o[i]! += t[i]! * a; } l.set(o.subarray(0, n)); } }; };
export const trem = (hz: number, depth: number): Fx => ({ run(l, r, n, at, len) { const w = fit(hz, len) * TAU; for (let i = 0; i < n; i++) { const s = sin(w * (at + i)), g = 1 - depth * (.5 + .5 * s * (1.5 - .5 * s * s)); l[i]! *= g; if (r !== l) r[i]! *= g; } } });
export const warm = (drive: number, out = 1 / soft(drive)): Fx => ({ run(l, r, n) { for (let i = 0; i < n; i++) l[i] = soft(l[i]! * drive) * out; if (r !== l) for (let i = 0; i < n; i++) r[i] = soft(r[i]! * drive) * out; } });
export const squash = (thr: number, ratio: number, att = .004, rel = .12): Fx => { let e = 0; const a = 1 - exp(-1 / (att * SR)), b = 1 - exp(-1 / (rel * SR)), k = 1 - 1 / ratio, T = db(thr); return { run(l, r, n) { for (let i = 0; i < n; i++) { const x = max(abs(l[i]!), abs(r[i]!)); e += (x - e) * (x > e ? a : b); if (e > T) { const g = (T / e) ** k; l[i]! *= g; if (r !== l) r[i]! *= g; } } } }; };
/** Leslie cabinet: treble horn and bass drum turning at different speeds past two microphones. */
export const rotary = (hz: number): Fx => {
  const D = 1024, h = new Float32Array(D), d = new Float32Array(D); let p = 0, lp = 0; const k = 1 - exp(-TAU * 780 / SR);
  return { wide: true, run(l, r, n, at, len) { const w = fit(hz, len) * TAU, u = fit(hz * .82, len) * TAU; for (let i = 0; i < n; i++) { const x = l[i]!; lp += (x - lp) * k; h[p] = x - lp; d[p] = lp; const a = w * (at + i), b = u * (at + i), rd = (q: Buf, t: number) => { const y = p - t + D, j = y | 0, f = y - j; return q[j & (D - 1)]! * (1 - f) + q[(j + 1) & (D - 1)]! * f; }; const s = sin(a), c = sin(a + 1.9), e = sin(b); l[i] = rd(h, 40 + 17 * s) * (1 + .38 * s) + rd(d, 60 + 9 * e) * (1 + .16 * e); r[i] = rd(h, 40 + 17 * c) * (1 + .38 * c) + rd(d, 60 - 9 * e) * (1 - .16 * e); p = (p + 1) & (D - 1); } } };
};
/** Spring tank: a long chain of all-passes smears each echo into a drip. Runs at half rate; springs have no treble. */
export const spring = (mix: number): Fx => {
  const N = 54, a = .62, x1 = new Float64Array(N), y1 = new Float64Array(N), A = new Float32Array(1024), B = new Float32Array(1400), hp = new Biquad('hp', 170), lp = new Biquad('lp', 3900, .8), t = new Float32Array(4096); let p = 0, q = 0, fa = 0, fb = 0, last = 0, lastR = 0;
  return { wide: true, run(l, r, n) {
    t.set(l.subarray(0, n)); hp.run(t, n); lp.run(t, n);
    for (let i = 0; i < n; i += 2) {
      const va = A[p]!, vb = B[q]!; fa += (va - fa) * .55; fb += (vb - fb) * .5; let x = t[i]! + .1 * (vb - va); for (let k = 0; k < N; k++) { const y = a * (x - y1[k]!) + x1[k]!; x1[k] = x; y1[k] = y; x = y; }
      A[p] = x - .66 * fa; B[q] = x * .8 - .62 * fb; if (++p >= 797) p = 0; if (++q >= 1049) q = 0;
      const wl = (va + .45 * vb) * mix, wr = (vb + .45 * va) * mix, d0 = l[i]!, d1 = i + 1 < n ? l[i + 1]! : 0; l[i] = d0 + (last + wl) * .5; r[i] = d0 + (lastR + wr) * .5; if (i + 1 < n) { l[i + 1] = d1 + wl; r[i + 1] = d1 + wr; } last = wl; lastR = wr;
    }
  } };
};
/** Valve amplifier flat out, at four times the sample rate so the fizz does not fold back, then a guitar cabinet. */
export const amp = (gain: number, out: number): Fx => {
  const Q = 8, H = new Float64Array(Q * 4), up = new Float64Array(Q), dn = new Float64Array(64); let s = 0; for (let i = 0; i < Q * 4; i++) { const x = (i - Q * 2 + .5) / 4, w = .42 + .5 * cos(PI * (i - Q * 2 + .5) / (Q * 2)) + .08 * cos(TAU * (i - Q * 2 + .5) / (Q * 2)); H[i] = sin(PI * x * .92) / (PI * x) * w; s += H[i]!; } for (let i = 0; i < Q * 4; i++) H[i]! /= s;
  const pre = [new Biquad('hp', 130), new Biquad('peak', 720, .7, 5), new Biquad('lp', 6200)], cab = [new Biquad('hp', 85), new Biquad('peak', 125, 1.1, 3), new Biquad('peak', 430, .8, -4), new Biquad('peak', 2100, .9, 2.5), new Biquad('lp', 4300, .75), new Biquad('lp', 4900, .6)]; let u = 0, q = 0, dc = 0;
  return { run(l, _r, n) {
    for (const b of pre) b.run(l, n);
    for (let i = 0; i < n; i++) {
      u = (u + Q - 1) & (Q - 1); up[u] = l[i]! * gain * 4; for (let ph = 0; ph < 4; ph++) { let y = 0; for (let k = 0; k < Q; k++) y += H[k * 4 + ph]! * up[(u + k) & (Q - 1)]!; y = soft(y + .22) - .2; q = (q + 63) & 63; dn[q] = soft(y * 1.8); }
      let y = 0; for (let k = 0; k < Q * 4; k++) y += H[k]! * dn[(q + k) & 63]!; dc += (y - dc) * .0008; l[i] = (y - dc) * out;
    }
    for (const b of cab) b.run(l, n);
  } };
};

// ------------------------------------------------------------------ rooms
/** Extra pick-ups part of the way down four of the lines, so the room answers at once instead of after a gap. */
const EARLY: readonly (readonly [number, number])[] = [[2, .23], [5, .31], [7, .43], [4, .57]];
/** Feedback delay network: eight wandering, darkening lines mixed by a Hadamard matrix, with diffusers in front. Reads the send, writes the wet. */
export class Reverb {
  private lines: Buf[]; private pos = new Int32Array(8); private lp = new Float64Array(8); private hp = new Float64Array(8); private g = new Float64Array(8); private ap: Buf[]; private ai = new Int32Array(8); private pre: [Buf, Buf]; private pp = 0; private damp: number;
  constructor(sec: number, size = 1, damp = .35, pre = .018) {
    const ms = [31.7, 37.1, 41.9, 46.3, 53.9, 61.3, 68.9, 76.1]; this.lines = ms.map(t => new Float32Array(ceil(t * size * SR / 1000) + 40)); ms.forEach((t, i) => { this.g[i] = 10 ** (-3 * t * size / 1000 / sec); });
    this.ap = [4.77, 3.59, 12.73, 9.31, 4.91, 3.73, 12.31, 9.71].map(t => new Float32Array(ceil(t * SR / 1000))); const P = max(1, floor(pre * SR)); this.pre = [new Float32Array(P), new Float32Array(P)]; this.damp = damp;
  }
  run(sl: Buf, sr: Buf, ol: Buf, or: Buf, n: number, gain: number, at: number, len: number) {
    gain *= .74; const { lines, pos, lp, hp, g, ap, ai, pre, damp } = this, x = new Float64Array(8), mod = new Float64Array(8), P = pre[0].length, [t0, t1, t2, t3] = EARLY.map(([k, u]) => floor(lines[k]!.length * (1 - u))) as [number, number, number, number], tap = (k: number, t: number) => { const q = lines[k]!, j = pos[k]! + t; return q[j >= q.length ? j - q.length : j]!; }, w = fit(.42, len) * TAU, Rl = 1 / sqrt(8);
    for (let i = 0; i < n; i++) {
      if (!(i & 15)) for (let k = 0; k < 8; k++) mod[k] = 14 + 11 * sin(w * (k % 3 + 1) * (at + i) + k * 1.7);
      let a = pre[0][this.pp]!, b = pre[1][this.pp]!; pre[0][this.pp] = sl[i]!; pre[1][this.pp] = sr[i]!; if (++this.pp === P) this.pp = 0;
      for (let k = 0; k < 4; k++) { const q = ap[k]!, j = ai[k]!, d = q[j]!, y = d - a * .62; q[j] = a + y * .62; a = y; ai[k] = j + 1 === q.length ? 0 : j + 1; const q2 = ap[k + 4]!, j2 = ai[k + 4]!, d2 = q2[j2]!, y2 = d2 - b * .62; q2[j2] = b + y2 * .62; b = y2; ai[k + 4] = j2 + 1 === q2.length ? 0 : j2 + 1; }
      for (let k = 0; k < 8; k++) { const q = lines[k]!, N = q.length, m = mod[k]!, z = m | 0, f = m - z; let j = pos[k]! + z; if (j >= N) j -= N; const j2 = j + 1 === N ? 0 : j + 1, v = q[j]! * (1 - f) + q[j2]! * f; lp[k]! += (v - lp[k]!) * (1 - damp); hp[k]! += (lp[k]! - hp[k]!) * .012; x[k] = (lp[k]! - hp[k]!) * g[k]!; }
      ol[i]! += (x[0]! - x[2]! + x[4]! - x[6]! + .6 * (x[1]! - x[5]!) + .24 * a + .8 * (tap(2, t0) - tap(7, t2))) * gain; or[i]! += (x[1]! - x[3]! + x[5]! - x[7]! + .6 * (x[0]! - x[4]!) + .24 * b + .8 * (tap(5, t1) - tap(4, t3))) * gain;
      for (let s = 1; s < 8; s <<= 1) for (let k = 0; k < 8; k++) if (!(k & s)) { const p = x[k]!, q = x[k + s]!; x[k] = p + q; x[k + s] = p - q; }
      for (let k = 0; k < 8; k++) { const q = lines[k]!, j = pos[k]!; q[j] = x[k]! * Rl + (k & 1 ? b : a) * .5 * (k & 2 ? -1 : 1) + 1e-18; pos[k] = j + 1 === q.length ? 0 : j + 1; }
    }
  }
}
/** Ping-pong echo in time with the music, darker each time round. */
export class Echo {
  private a: Buf; private b: Buf; private p = 0; private la = 0; private lb = 0; private ha = 0; private hb = 0; private fb: number;
  constructor(sec: number, fb: number) { const n = Math.round(sec * SR); this.a = new Float32Array(n); this.b = new Float32Array(n); this.fb = fb; }
  run(s: Buf, ol: Buf, or: Buf, n: number, gain: number, vl: Buf, vr: Buf, toRev: number) { const { a, b, fb } = this, N = a.length; for (let i = 0; i < n; i++) { const x = a[this.p]!, y = b[this.p]!; this.la += (x - this.la) * .32; this.lb += (y - this.lb) * .32; this.ha += (this.la - this.ha) * .03; this.hb += (this.lb - this.hb) * .03; const u = this.la - this.ha, v = this.lb - this.hb; a[this.p] = s[i]! + v * fb; b[this.p] = u * .92; if (++this.p === N) this.p = 0; ol[i]! += u * gain; or[i]! += v * gain; vl[i]! += u * toRev; vr[i]! += v * toRev; } }
}

// ------------------------------------------------------------------ the desk
/** at: samples from the start of the loop. key names the note so repeats share one rendering. */
export interface Hit { at: number; key: string; make: () => Samp; g: number; pan: number }
export interface Track { name: string; hits: Hit[]; gain: number; pan: number; rev: number; dly: number; fx: Fx[]; stereo: boolean }
export interface Mix { tracks: Track[]; len: number; room: { sec: number; size: number; damp: number; pre: number; gain: number }; echo: { sec: number; fb: number; gain: number }; lufs: number; glue: number; air?: number; /** How much the sides are lifted. Past 1.5 the widest parts would turn inside out. */ wide?: number }
export interface Stereo { l: Buf; r: Buf }
interface Voice { s: Samp; p: number; gl: number; gr: number; key: string }
const BLOCK = 2048, PRE = 7 * SR;
/** Renders one stem. Yields its progress 0..1 so a caller without a worker can spread the work out. */
export function* renderMix(mix: Mix, solo?: string): Generator<number, Stereo, void> {
  const { len } = mix, pre = min(PRE, len), L: Buf = new Float32Array(len), R: Buf = new Float32Array(len), tracks = mix.tracks.filter(t => !solo || t.name === solo), cache = new Map<string, Samp>(), uses = new Map<string, number[]>(), KEEP = 16 * SR; // a note is kept only while it will be wanted again soon
  const plan = tracks.map(t => { const h: { at: number; h: Hit }[] = []; for (const x of t.hits) { const at = ((Math.round(x.at) % len) + len) % len; h.push({ at, h: x }); if (at >= len - pre) h.push({ at: at - len, h: x }); } h.sort((a, b) => a.at - b.at); for (const x of h) { const u = uses.get(x.h.key); if (u) u.push(x.at); else uses.set(x.h.key, [x.at]); } return { t, h, i: 0, on: [] as Voice[] }; }); for (const u of uses.values()) u.sort((a, b) => b - a);
  const a = new Float32Array(BLOCK), b = new Float32Array(BLOCK), bl = new Float32Array(BLOCK), br = new Float32Array(BLOCK), sl = new Float32Array(BLOCK), sr = new Float32Array(BLOCK), sd = new Float32Array(BLOCK), room = new Reverb(mix.room.sec, mix.room.size, mix.room.damp, mix.room.pre), echo = new Echo(mix.echo.sec, mix.echo.fb);
  for (let at = -pre; at < len; at += BLOCK) {
    const n = min(BLOCK, len - at), end = at + n; bl.fill(0); br.fill(0); sl.fill(0); sr.fill(0); sd.fill(0);
    for (const q of plan) {
      const t = q.t; if (!q.on.length && !t.fx.length && !(q.i < q.h.length && q.h[q.i]!.at < end)) continue; a.fill(0); if (t.stereo) b.fill(0);
      while (q.i < q.h.length && q.h[q.i]!.at < end) { const e = q.h[q.i++]!, h = e.h; let s = cache.get(h.key); if (!s) { s = h.make(); cache.set(h.key, s); } const p = clamp(h.pan, -1, 1); q.on.push({ s, p: at - e.at, gl: h.g * (t.stereo ? cos((p + 1) * PI / 4) * 1.414 : 1), gr: h.g * sin((p + 1) * PI / 4) * 1.414, key: h.key }); }
      for (let k = q.on.length - 1; k >= 0; k--) {
        const v = q.on[k]!, s = v.s.l, i0 = max(0, -v.p), i1 = min(n, s.length - v.p), o = v.p, g = v.gl;
        if (t.stereo) { const u = v.s.r ?? s, h = v.gr; for (let i = i0; i < i1; i++) { a[i]! += s[o + i]! * g; b[i]! += u[o + i]! * h; } } else for (let i = i0; i < i1; i++) a[i]! += s[o + i]! * g;
        v.p += n; if (v.p >= s.length) { q.on[k] = q.on[q.on.length - 1]!; q.on.pop(); const u = uses.get(v.key)!; while (u.length && u[u.length - 1]! < end) u.pop(); if (!u.length || u[u.length - 1]! > end + KEEP) cache.delete(v.key); }
      }
      let wide = t.stereo; for (const f of t.fx) { if (f.wide && !wide) { b.set(a); wide = true; } f.run(a, wide ? b : a, n, at, len); }
      const th = (clamp(t.pan, -1, 1) + 1) * PI / 4, gl = t.gain * cos(th) * 1.414, gr = t.gain * sin(th) * 1.414, y = wide ? b : a, v = t.rev, d = t.dly * t.gain;
      for (let i = 0; i < n; i++) { const p = a[i]! * gl, s = y[i]! * gr; bl[i]! += p; br[i]! += s; sl[i]! += p * v; sr[i]! += s * v; } if (d) for (let i = 0; i < n; i++) sd[i]! += (a[i]! + y[i]!) * .5 * d;
    }
    echo.run(sd, bl, br, n, mix.echo.gain, sl, sr, .35); room.run(sl, sr, bl, br, n, mix.room.gain, at, len);
    if (at + n > 0) { const o = max(0, -at); L.set(bl.subarray(o, n), at + o); R.set(br.subarray(o, n), at + o); }
    yield (at + pre) / (len + pre);
  }
  if (mix.wide) { const w = (mix.wide - 1) / 2; for (let i = 0; i < L.length; i++) { const d = (L[i]! - R[i]!) * w; L[i]! += d; R[i]! -= d; } yield 1; }
  clearTables(); if (!solo) yield* master(L, R, mix.lufs, mix.glue, mix.air ?? 0); return { l: L, r: R };
}

// ------------------------------------------------------------------ mastering, on the finished loop, in place and round the corner
/** Integrated loudness in the broadcast sense (K-weighting, gated). Good to a few tenths. */
export function loudness(l: Buf, r: Buf, gate = true): number {
  const hop = floor(SR * .1), n = l.length, ch = [l, r].map(x => { const e = new Float64Array(ceil(n / hop)), a = new Biquad('hi', 1681, .7072, 4), b = new Biquad('hp', 38, .5); let p1 = 0, p2 = 0, q1 = 0, q2 = 0; for (let i = 0; i < n; i++) { const v = x[i]!, y = a.b0 * v + p1; p1 = a.b1 * v - a.a1 * y + p2; p2 = a.b2 * v - a.a2 * y; const z = b.b0 * y + q1; q1 = b.b1 * y - b.a1 * z + q2; q2 = b.b2 * y - b.a2 * z; e[(i / hop) | 0]! += z * z; } return e; });
  const w: number[] = [], m = ch[0]!.length; for (let i = 0; i + 4 <= m || i === 0; i++) { let s = 0, c = 0; for (let k = i; k < min(m, i + 4); k++) { s += ch[0]![k]! + ch[1]![k]!; c++; } w.push(s / (min(c * hop, n))); }
  const f = (s: number) => -.691 + 10 * Math.log10(s + 1e-12), mean = (t: number) => { let s = 0, c = 0; for (const x of w) if (f(x) > t) { s += x; c++; } return c ? s / c : 1e-12; }; return f(gate ? mean(f(mean(-70)) - 10) : mean(-120));
}
const ceilDb = db(-1.2);
/** Yields between passes, so that without a worker the page never waits for more than one of them. */
export function* master(l: Buf, r: Buf, lufs: number, glue: number, air = 0): Generator<number, void, void> {
  const n = l.length, lead = min(n, 3 * SR), scale = (g: number) => { for (let i = 0; i < n; i++) { l[i]! *= g; r[i]! *= g; } };
  for (const x of [l, r]) { const f = [new Biquad('hp', 30, .6)]; if (air) f.push(new Biquad('hi', 4200, .6, air)); const end = x.slice(n - lead); for (const h of f) { h.run(end); h.run(x); yield 1; } }
  scale(db(-16 - loudness(l, r))); yield 1;
  // slow bus compression: about two or three decibels when the band is loud
  const thr = db(-19), at = 1 - exp(-1 / (.03 * SR)), rl = 1 - exp(-1 / (.28 * SR)); let e = 0, g = 1;
  for (let i = n - lead; i < 2 * n; i++) { const j = i < n ? i : i - n, a = l[j]!, b = r[j]!, p = (a * a + b * b) * .5; e += (p - e) * (p > e ? at : rl); if (!(i & 7)) { const s = sqrt(e); g = s > thr ? (thr / s) ** glue : 1; } if (i >= n) { l[j] = a * g; r[j] = b * g; } if (!(i & 0x7ffff)) yield 1; }
  // round off the tallest peaks, then set the level and catch what is left with a look-ahead limiter
  yield 1; scale(db(lufs - loudness(l, r))); yield 1; const knee = .62, cap = ceilDb, rnd = (x: number) => { const a = abs(x); if (a <= knee) return x; const u = (a - knee) / (cap + .12 - knee); return Math.sign(x) * (knee + (cap + .12 - knee) * soft(u)); }; for (let i = 0; i < n; i++) { l[i] = rnd(l[i]!); r[i] = rnd(r[i]!); }
  yield 1; scale(db(lufs - loudness(l, r))); yield 1; const look = 96, q = 1 - exp(-1 / (.06 * SR)), need = (j: number) => { const p = max(abs(l[j]!), abs(r[j]!)); return p > cap ? cap / p : 1; }, G: Buf = new Float32Array(n); let h = 1;
  for (let i = 0; i < n; i++) G[i] = need(i); yield 1; for (let i = n - 2; i >= -look; i--) { const j = (i + n) % n, k = (j + 1) % n, up = G[k]! + (1 / look) * .5; if (up < G[j]!) G[j] = up; } yield 1;
  for (let i = n - lead; i < 2 * n; i++) { const j = i % n; h = min(G[j]!, h + (1 - h) * q); if (i >= n) { l[j]! *= h; r[j]! *= h; } }
}
