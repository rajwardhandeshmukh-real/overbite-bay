// The fishing line: a string of small weights that remember where they were a moment ago (Verlet), tied at the rod tip and at the hook.
// Slack, it is held together by its length and hangs, swings and floats. Taut, its own tension pulls it straight, so it shakes from side to side and sings.
export interface Dot { x: number; y: number; z: number }
export interface Pull { /** Metres of line out beyond the straight way there. */ slack: number; /** 0 loose, 1 about to break. */ tension: number; /** Height of the water under it. */ water: number; /** Nobody is at the other end. */ quiet?: boolean }
const N = 23, STEP = 1 / 600, G = 9.8, clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x;
/** How much spare line gives this much sag. */
export const slackOf = (d: number, sag: number) => d > 0 ? 8 * sag * sag / (3 * d) : 0;
/** 0 until the line is properly tight, 1 at the point of breaking. */
export const singing = (tension: number) => tension > .52 ? clamp((tension - .52) / .48, 0, 1) : 0;
/** What you hear of it: how loud, and how fast the clip runs. A string: tighter is higher, shorter is higher, and the run of the fish drives it. */
export function whistle(tension: number, d: number, run: number): { vol: number; pitch: number } { const k = singing(tension) || 0; return { vol: k ? clamp(k ** 1.3 * (.2 + .03 * clamp(run || 0, 0, 8)), 0, .5) : 0, pitch: clamp(.82 * Math.sqrt(.5 + k) * (12 / clamp(d || 12, 4, 40)) ** .22, .6, 2) }; }

export class Strand {
  readonly n = N; private p = new Float64Array(N * 3); private q = new Float64Array(N * 3); private born = false; private left = 0; private ends = new Float64Array(6); private next = .1; private was = 0;
  x(i: number) { return this.p[i * 3]!; } y(i: number) { return this.p[i * 3 + 1]!; } z(i: number) { return this.p[i * 3 + 2]!; }
  /** A knock to the side, in metres a second, strongest at `u` along the line. */
  pluck(u: number, x: number, y: number, z: number) { const h = STEP; for (let i = 1; i < N - 1; i++) { const d = (i / (N - 1) - u) * 4, k = Math.exp(-d * d) * h; this.q[i * 3]! -= x * k; this.q[i * 3 + 1]! -= y * k; this.q[i * 3 + 2]! -= z * k; } }
  private lay(a: Dot, b: Dot) { for (let i = 0; i < N; i++) { const u = i / (N - 1); this.p[i * 3] = this.q[i * 3] = a.x + (b.x - a.x) * u; this.p[i * 3 + 1] = this.q[i * 3 + 1] = a.y + (b.y - a.y) * u; this.p[i * 3 + 2] = this.q[i * 3 + 2] = a.z + (b.z - a.z) * u; } this.ends.set([a.x, a.y, a.z, b.x, b.y, b.z]); this.left = 0; this.born = true; }
  step(dt: number, a: Dot, b: Dot, o: Pull) {
    if (!Number.isFinite(a.x + a.y + a.z + b.x + b.y + b.z + dt) || dt <= 0) return; const E = this.ends; if (!this.born || Math.hypot(a.x - E[0]!, a.y - E[1]!, a.z - E[2]!) > 6 + dt * 30 || Math.hypot(b.x - E[3]!, b.y - E[4]!, b.z - E[5]!) > 6 + dt * 60) this.lay(a, b);
    // a long stall is not made up for, but the ends always finish where they are now
    const T = clamp(o.tension || 0, 0, 1), P = this.p, Q = this.q, F = E.slice(), to = [a.x, a.y, a.z, b.x, b.y, b.z]; this.left += Math.min(dt, .1); const steps = Math.floor(this.left / STEP + 1e-6), K = singing(T); this.left -= steps * STEP;
    if (!o.quiet) { if (T > this.was + .02 && T > .4) this.shake(1.1 * (T - this.was) * 4, .35); this.next -= dt; if (this.next <= 0) { this.next = (.05 + Math.random() * .1) / (.5 + T); if (K > 0) this.shake(.8 + 2 * K, .55 + Math.random() * .35); } } this.was = T;
    for (let s = 1; s <= steps; s++) {
      const k = s / steps; for (let j = 0; j < 3; j++) { P[j] = F[j]! + (to[j]! - F[j]!) * k; P[(N - 1) * 3 + j] = F[3 + j]! + (to[3 + j]! - F[3 + j]!) * k; }
      const dx = P[(N - 1) * 3]! - P[0]!, dy = P[(N - 1) * 3 + 1]! - P[1]!, dz = P[(N - 1) * 3 + 2]! - P[2]!, d = Math.hypot(dx, dy, dz), slack = Math.max(0, o.slack), rest = (d + slack) / (N - 1), tight = clamp(1 - slack / (.004 * d + .02), 0, 1);
      /* the speed of a wave along it, chosen so that you can see it: 4 to 11 swings a second however far out the hook is */ const beat = 4 + 7 * T, w = tight * (2 * beat * (N - 1)) ** 2, weight = G * (1 - tight), air = Math.exp(-STEP * (tight > .5 ? 1.8 : 3.2));
      for (let i = 1; i < N - 1; i++) for (let j = 0, m = i * 3; j < 3; j++, m++) { const x = P[m]!, v = (x - Q[m]!) * air; Q[m] = x; this.f[m] = v + ((P[m - 3]! + P[m + 3]! - 2 * x) * w - (j === 1 ? weight : 0)) * STEP * STEP; }
      for (let m = 3; m < (N - 1) * 3; m++) P[m]! += this.f[m]!;
      if (tight < 1) for (let it = 0; it < 6; it++) for (let c = 0; c < N - 1; c++) { const i = it & 1 ? N - 2 - c : c, m = i * 3, x = P[m + 3]! - P[m]!, y = P[m + 4]! - P[m + 1]!, z = P[m + 5]! - P[m + 2]!, l = Math.hypot(x, y, z) || 1e-9, e = (l - rest) / l; if (e <= 0) continue; const A = i === 0 ? 0 : i === N - 2 ? 1 : .5, B = i === N - 2 ? 0 : i === 0 ? 1 : .5; P[m]! += x * e * A; P[m + 1]! += y * e * A; P[m + 2]! += z * e * A; P[m + 3]! -= x * e * B; P[m + 4]! -= y * e * B; P[m + 5]! -= z * e * B; }
      /* it floats */ for (let i = 1; i < N - 1; i++) { const m = i * 3; if (P[m + 1]! < o.water) { P[m + 1] = o.water; Q[m] = P[m]! - (P[m]! - Q[m]!) * .97; Q[m + 1] = o.water; Q[m + 2] = P[m + 2]! - (P[m + 2]! - Q[m + 2]!) * .97; } }
    }
    for (let j = 0; j < 3; j++) { P[j] = Q[j] = to[j]!; P[(N - 1) * 3 + j] = Q[(N - 1) * 3 + j] = to[3 + j]!; } E.set(to);
  }
  private f = new Float64Array(N * 3); private gone = 0; private hx = NaN; private hz = 0;
  /** How fast the hook is moving, smoothed. Call it once a frame. */
  run(dt: number, h: Dot): number { if (dt > 0) { const v = this.hx === this.hx ? Math.min(20, Math.hypot(h.x - this.hx, h.z - this.hz) / dt) : 0; this.gone += (v - this.gone) * (1 - Math.exp(-dt * 7)); this.hx = h.x; this.hz = h.z; } return this.gone; }
  /** The fish shakes its head, or the pull comes on all at once. Sideways to the line. */
  private shake(v: number, u: number) { const P = this.p, dx = P[(N - 1) * 3]! - P[0]!, dz = P[(N - 1) * 3 + 2]! - P[2]!, l = Math.hypot(dx, dz) || 1, s = v * (Math.random() < .5 ? -1 : 1) * (.6 + Math.random() * .4); this.pluck(u, -dz / l * s, (Math.random() - .5) * v * .8, dx / l * s); }
}
