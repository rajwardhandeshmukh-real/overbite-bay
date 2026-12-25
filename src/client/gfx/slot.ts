// The Lucky Molar's reels, lever, lights and display, as plain numbers. The model that wears them is in molar.ts.
import { FX } from '../../shared/content.ts';
import { chance, ODDS, PLACE, rungs, RUNG, SKIN, stops, SYMBOLS, tense, tier, TRIP } from '../../shared/slots.ts';

export type RGB3 = [number, number, number];
export const MOODS = ['idle', 'spin', 'tense', 'hold', 'win', 'jackpot', 'lose'] as const; export type Mood = typeof MOODS[number];
/** One lamp: a bulb with its place in the row, or a strip of tube in one of four colours. */
export interface Lamp { k: 'bulb' | 'magenta' | 'cyan' | 'gold' | 'lime'; i: number; n: number }
const N = SYMBOLS.length;
/** The angle of one picture on a reel, and how many teeth of the ratchet go by with it. */
export const CELL = Math.PI * 2 / N, TEETH = 2;

const PACE = 13, RAMP = .12, CRAWL = .1, clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Pictures left to go before a reel stops, for a reel that runs at one picture a second. Seconds from the moment it is let go. */
function left(t: number, stop: number, slow: number): number {
  if (t >= stop) return 0; const full = slow < stop ? (stop - slow) * (CRAWL + (1 - CRAWL) / 3) : 0, end = Math.min(slow, stop);
  if (t >= end) { const u = (t - slow) / (stop - slow); return (stop - slow) * (CRAWL * (1 - u) + (1 - CRAWL) * (1 - u) ** 3 / 3); }
  return full + end - (t < RAMP ? RAMP / 2 + t * t / (2 * RAMP) : t);
}
/** How far each reel goes past its picture before the pawl pulls it back, in pictures: 4.7, 5.6 and 6.5 degrees. */
const PAST = [.163, .194, .224];
/** Where each reel is, in pictures along the strip. It only ever runs forwards and stops on the picture the host drew. */
export class Reels {
  at: number[] = [PLACE[2]!, PLACE[2]!, PLACE[2]!]; /** Pictures a second. */ speed = [0, 0, 0]; /** Teeth of the ratchet that went past in this picture: which reel, how many, and how fast it was going (1 is full speed). */ ticks: { reel: number; v: number; n: number }[] = []; private want = [2, 2, 2]; private S = [0, 0, 0]; private slow = [9, 9, 9]; private v = [0, 0, 0]; t = 99;
  spin(r: readonly number[]) {
    this.t = 0; this.S = stops(r).map(s => s - TRIP); this.want = r.map(s => PLACE[s]!); this.slow = [9, 9, tense(r) ? this.S[1]! : 9]; this.at = this.at.map(p => ((Math.round(p) % N) + N) % N);
    /* the speed is trimmed so that a whole number of turns ends on the right picture */
    this.v = this.at.map((p, i) => { const gap = ((this.want[i]! - p) % N + N) % N, way = left(0, this.S[i]!, this.slow[i]!); return (gap + N * Math.max(+(gap < 3), Math.round((PACE * way - gap) / N))) / way; });
    this.want = this.at.map((p, i) => Math.round(p + this.v[i]! * left(0, this.S[i]!, this.slow[i]!)));
  }
  /** Returns the reels that stopped just now. */
  update(dt: number): number[] {
    const was = this.t - TRIP, t = (this.t += dt) - TRIP, hit: number[] = []; this.ticks.length = 0; if (was > 9 || t < 0) { this.speed.fill(0); return hit; }
    for (let i = 0; i < 3; i++) { const S = this.S[i]!, old = this.at[i]!; if (was < S && t >= S) hit.push(i); const u = t - S; this.at[i] = u < 0 ? this.want[i]! - this.v[i]! * left(t, S, this.slow[i]!) : u > 1.5 ? this.want[i]! : this.want[i]! + PAST[i]! * Math.exp(-u * 12.5) * Math.sin(u * 30); this.speed[i] = u < 0 ? (this.at[i]! - old) / Math.max(dt, 1e-4) : 0;
      if (was < S) { const to = u < 0 ? this.at[i]! : this.want[i]!, n = Math.floor(to * TEETH + 1e-6) - Math.floor(old * TEETH + 1e-6); if (n > 0) this.ticks.push({ reel: i, n, v: clamp((to - old) / Math.max(dt, 1e-4) / PACE, .02, 1.4) }); } }
    return hit;
  }
}

/** Where the lever turns, on the left, where your free hand is, and how far from there its knob is. In metres. */
export const PIVOT = { x: -.79, y: 1.2, z: .1, h: .64 } as const;
/** The lever: how far it is down, in radians. A hand takes hold of it, leans on it against the spring until it trips the catch, holds on for a moment and lets go. */
export const GRASP = .1, LETGO = TRIP + .11, DOWN = 1.32;
export class Lever {
  a = 0; private v = 0; private t = 99; pull() { this.t = 0; this.v = 0; }
  update(dt: number) {
    const t = this.t += dt; if (t < GRASP) return; if (t < TRIP) { const u = (t - GRASP) / (TRIP - GRASP); /* heavy at first, and then it goes all at once */ this.a = Math.max(this.a, DOWN * (.12 * u + .88 * u * u * u)); this.v = 0; return; }
    if (t < LETGO) { const u = t - TRIP; this.a = DOWN + .05 * Math.exp(-u * 38) * Math.sin(u * 95); return; }
    /* the spring takes it back, past the top and down again */ for (let q = Math.min(dt, .1); q > 0; q -= 1 / 480) { const h = Math.min(q, 1 / 480); this.v += (-290 * this.a - 15 * this.v) * h; this.a += this.v * h; } if (Math.abs(this.a) < 4e-4 && Math.abs(this.v) < .01) this.a = this.v = 0;
  }
}
/** The money on its way into the chute, `t` seconds after the pull: how far along it is from your hand to the slot, and how high above the straight line, in metres. */
export const COIN = .21;
export const coinAt = (t: number): { p: number; up: number } | null => t < 0 || t > COIN ? null : { p: (t / COIN) ** .85, up: .3 * Math.sin(Math.PI * (t / COIN) ** .85) };

const NEON: Record<'magenta' | 'cyan' | 'gold' | 'lime', RGB3> = { magenta: [1, .014, .39], cyan: [.01, .79, 1], gold: [1, .53, .01], lime: [.33, 1, .012] };
const hue = (h: number): RGB3 => { h = (h % 1 + 1) % 1 * 6; const f = (o: number) => Math.min(1, Math.max(0, Math.abs((h + o) % 6 - 3) - 1)); return [f(0), f(4), f(2)]; }, dim = (c: RGB3, k: number): RGB3 => [c[0] * k, c[1] * k, c[2] * k], STRIPE = ['magenta', 'cyan', 'lime', 'gold'];
/** Gold that has just been poured: it goes from orange to nearly white and back, at most three times a second. */
export const molten = (t: number) => .5 + .5 * Math.sin(t * (9 + Math.min(1.7, t) * 4));
/** Two beats and a rest. */
export const thump = (t: number) => { const u = t % .92, b = (x: number) => x < 0 ? 0 : Math.min(1, x * 28) * Math.exp(-x * 9); return Math.min(1, b(u) + .62 * b(u - .24)); };
/**
 * Brightness and colour of one lamp. Over 1 it glows. Rows run, colours turn and pairs swap places, but the
 * machine as a whole never flashes more than three times a second, because that can make people ill.
 */
export function lampAt(m: Mood, t: number, l: Lamp): RGB3 {
  if (l.k === 'bulb') { const run = (v: number) => (l.i + Math.floor(v)) % 3 === 0, up = 1 - Math.abs(l.i / l.n * 2 - 1); /* 0 at both feet of the arch, 1 at the top of it */
    switch (m) {
      case 'spin': return run(-15 * t + 3000) ? dim(NEON.gold, 3.4) : dim(NEON.magenta, 1.1); case 'tense': return run(3 * t + 5.5 * t * t) ? dim([1, .44 + .3 * molten(t), .01 + .1 * molten(t)], 3.4 + 1.3 * molten(t)) : dim(NEON.gold, .55); case 'hold': return up < t * 5 ? dim(NEON.gold, 2.2) : dim(NEON.magenta, .7);
      case 'win': return (l.i + Math.floor(t * 7)) % 2 ? dim(NEON.gold, 4.2) : dim(NEON.lime, 1.4); case 'jackpot': return dim(hue(l.i / l.n * 2 - t * 1.1), (l.i + Math.floor(t * 11)) % 2 ? 4.6 : 2.2);
      case 'lose': return dim(NEON.gold, .12); default: { /* nobody playing: four turns, one after another, so that something is always going on */ const u = t % 20; if (u < 5) { const d = Math.abs((l.i / l.n - u / 2.5 + 9) % 1 - .5) * 2; return dim(NEON.gold, .3 + 3.3 * Math.max(0, 1 - (1 - d) * 4.5)); } if (u < 10) return dim(NEON.gold, run(-4 * u + 3000) ? 2.8 : .4); if (u < 15) return dim(NEON.gold, (l.i + Math.floor(u * 2.4)) % 2 ? 2.6 : .35); return dim(NEON.gold, .3 + 2.9 * thump(u - 15)); }
    } }
  const c = NEON[l.k], p = STRIPE.indexOf(l.k) / 4;
  switch (m) {
    case 'spin': return dim(c, 2.1); case 'tense': return l.k === 'gold' ? dim([1, .4 + .3 * molten(t), .01 + .12 * molten(t)], 2.2 + 1.4 * molten(t)) : dim(c, l.k === 'cyan' ? 2.3 : .9); case 'hold': return dim(c, 1.6); case 'win': return dim(c, 2.8); case 'jackpot': return dim(hue(t * .7 + p), t % .4 < .2 ? 3.7 : 2.7); /* the strobe: two and a half a second, and no faster */
    case 'lose': return dim(c, .5 + 2.2 * Math.min(.4, t)); default: return dim(c, 1.6 + .12 * Math.sin(t * 1.4 + p * 6.28));
  }
}
/** What the machine throws on the sand, the rocks, your hands and what you hold: a light on each side, one from the sign above and one from the tray below. In metres, in the machine's own directions. */
export const bounce = (m: Mood, t: number): { x: number; y: number; z: number; r: number; c: RGB3 }[] => ([['magenta', -.95, 1.15, .75, 4.6, .36], ['cyan', .95, 1.3, .75, 4.6, .3], ['gold', 0, 2.35, .85, 5.6, .42], ['lime', 0, .42, 1.05, 3, .22]] as const).map(([k, x, y, z, r, a]) => { const c = lampAt(m, t, { k, i: 0, n: 1 }); if (k !== 'gold') return { x, y, z, r, c: dim(c, a) }; /* the bulbs are up there too */ const b = [0, 7, 13, 20, 26, 33].map(i => lampAt(m, t, { k: 'bulb', i, n: 40 })); return { x, y, z, r, c: c.map((v, i) => a * (v * .6 + .55 * b.reduce((s, o) => s + o[i]!, 0) / b.length)) as RGB3 }; });

const LONG: Partial<Record<Mood, number>> = { win: 1.9, jackpot: 5, lose: .4 };
/** How much darker the island gets while the last reel turns. */
const GLOOM = .25;
/** What the machine paid, kept back until its last reel stands still: the host counts the time a little ahead of the picture. */
export class Late {
  private q: number[][] = [];
  /** What to tell now that this has happened: nothing yet if it is a result and the reels still turn. A new pull first lets out the old result. */
  take(f: number[], turning: boolean): number[][] { if (f[0] === FX.spin) return [...this.q.splice(0), f]; if (!turning || f[0] !== FX.win && !(f[0] === FX.lose && f[5]! >= 0)) return [f]; this.q.push(f); return []; }
  due(turning: boolean) { return turning ? [] : this.q.splice(0); }
  clear() { this.q.length = 0; }
}
/** What a pull does to your own picture, `d` metres from the machine: whoever pulled is knocked about and leans in. Everybody else only sees it get dark, and only while they look (`seen`, 0 to 1). */
export const felt = (mine: boolean, d: number, seen: number) => ({ knock: mine && d < 5, lean: mine ? clamp((6 - d) / 2, 0, 1) : 0, dim: clamp((9 - d) / 4, 0, 1) * (mine ? 1 : seen) });
/** The whole act, from the pull to the lights calming down. */
export class Act {
  reels = new Reels(); lever = new Lever(); mood: Mood = 'idle'; t = 0; /** Seconds since the pull. */ since = 99; /** How much darker the rest of the island is, 0 to a quarter. */ gloom = 0; /** How far you lean in, 0 to 1. */ tight = 0; r: readonly number[] = [0, 1, 2]; private more = 0;
  private go(m: Mood) { this.mood = m; this.t = 0; }
  spin(r: readonly number[]) { this.r = r; this.reels.spin(r); this.lever.pull(); this.since = 0; this.go('spin'); }
  /** A reel is still moving, or about to. */
  get turning() { return this.since < stops(this.r)[2]!; /* which counts from the pull */ }
  end(pay: number) { const k = tier(pay); this.more = k === 3 ? 3.5 : 0; this.go(k > 1 ? 'jackpot' : k ? 'win' : 'lose'); }
  update(dt: number): number[] {
    this.t += dt; this.since += dt; this.lever.update(dt); const hit = this.reels.update(dt); if (hit.includes(1) && tense(this.r)) this.go('tense'); if (hit.includes(2) && (this.mood === 'spin' || this.mood === 'tense')) this.go('hold');
    const m = this.mood, hope = tense(this.r), want = m === 'spin' ? GLOOM * .2 : m === 'tense' ? GLOOM : m === 'hold' && hope ? GLOOM * .8 : 0; this.gloom = want || m === 'hold' ? this.gloom + (want - this.gloom) * (1 - Math.exp(-dt * 5)) : 0; const lean = m === 'tense' || m === 'hold' && hope ? 1 : 0; this.tight += (lean - this.tight) * (1 - Math.exp(-dt * (lean ? 2.6 : 9)));
    if (this.t > (LONG[m] ?? (m === 'hold' ? 2 : 99)) + (m === 'jackpot' ? this.more : 0) && m !== 'idle') this.go('idle'); return hit;
  }
}

/** What the display above the reels has to say. */
export interface Shown { /** Times the stake. */ mult: number; label: string; odds: string; /** What the last rolls paid, the newest at the end. */ hist: number[] }
const SHORT = ['SKULL', 'BOOM', 'SEVEN', 'DIAMOND', 'CROWN', 'ANCHOVY', 'SKIN'];
export class Board {
  private last = 0; private hist: number[] = []; private r: readonly number[] = [0, 1, 2];
  spin(r: readonly number[]) { this.r = r; this.last = 0; }
  end(pay: number) { this.last = pay; this.hist.push(pay); if (this.hist.length > 8) this.hist.shift(); }
  read(A: Act): Shown {
    const l = rungs(this.last), mult = A.mood === 'jackpot' && l.length ? l[Math.min(l.length - 1, Math.floor(A.t / RUNG))]! : this.last; if (A.mood === 'tense' || A.mood === 'hold' && tense(this.r)) return { mult: A.mood === 'tense' ? 0 : mult, label: SHORT[this.r[0]!]!, odds: ODDS[this.r[0]!] + '%', hist: this.hist };
    const s = A.mood === 'idle' ? (SKIN + Math.floor(A.t / 2.5)) % N : SKIN; return { mult, label: SHORT[s]!, odds: '1:' + Math.round(1 / chance(s)), hist: this.hist };
  }
}

/** One coin out of the tray, in the machine's own metres: where, how fast, how far it leans from lying flat, which way it is turned, and how long it has been out. */
export interface Coin { on: boolean; p: [number, number, number]; v: [number, number, number]; tilt: number; roll: number; turn: number; spin: number; age: number; size: number }
/** What the tray pours out when you win: 1 a pair, 2 three alike, 3 three of something rare. */
export class Hopper {
  private floor: (x: number, z: number) => number; /** `floor` is how high the ground is out there, in the same metres. */ constructor(floor: (x: number, z: number) => number = () => 0) { this.floor = floor; }
  static readonly MOST = 92; coins: Coin[] = Array.from({ length: Hopper.MOST }, () => ({ on: false, p: [0, 0, 0], v: [0, 0, 0], tilt: 0, roll: 0, turn: 0, spin: 0, age: 0, size: 1 })); private due = 0; private left = 0; private rate = 0; private k = 0; private next = 0; private t = 0;
  get busy() { return this.left > 0 || this.coins.some(c => c.on); }
  empty() { this.left = this.due = 0; for (const c of this.coins) c.on = false; }
  pour(k: number) { this.k = k; this.left = [0, 11, 46, Hopper.MOST][k]!; this.rate = this.left / [1, .35, 1.5, 2.6][k]!; this.due = 0; this.t = 0; }
  update(dt: number) {
    dt = Math.min(dt, .05); this.t += dt; this.due += this.left > 0 ? this.rate * dt : 0;
    while (this.due >= 1 && this.left > 0) { this.due--; this.left--; const c = this.coins[this.next++ % Hopper.MOST]!, r = Math.random, big = this.k > 1, swing = big ? Math.sin(this.t * 7.5) * .55 : 0; Object.assign(c, { on: true, p: [(r() - .5) * .34, .40 + r() * .05, .60 + r() * .05], v: [swing + (r() - .5) * (big ? .9 : .7), (big ? 2.5 : 1.0) + r() * (big ? 1.7 : .8), .45 + r() * (big ? 1.0 : .7)], tilt: r() * 6, roll: (r() - .5) * 34, turn: r() * 6, spin: (r() - .5) * 9, age: 0, size: 1 }); }
    for (const c of this.coins) { if (!c.on) continue; c.age += dt; const base = this.floor(c.p[0], c.p[2]) + .003, low = c.p[1] < base + .0005 && Math.abs(c.v[1]) < .06;
      if (!low) { c.v[1] -= 9.81 * dt; for (let i = 0; i < 3; i++) c.p[i]! += c.v[i]! * dt; c.tilt += c.roll * dt; c.turn += c.spin * dt; if (c.p[2] < .55) { c.p[2] = .55; c.v[2] = Math.abs(c.v[2]) * .4; } if (c.p[1] < base) { c.p[1] = base; c.v[1] = Math.abs(c.v[1]) * .34; c.v[0] *= .55; c.v[2] *= .55; c.roll *= -.45; c.spin *= .6; if (c.v[1] < .22) c.v[1] = 0; } }
      else { /* it rattles round on its edge, faster and flatter, and then it lies there */ const to = Math.round(c.tilt / Math.PI) * Math.PI; c.tilt = to + (c.tilt - to) * Math.exp(-dt * 9); c.turn += c.spin * dt; c.spin *= Math.exp(-dt * 6); c.v[0] *= Math.exp(-dt * 12); c.v[2] *= Math.exp(-dt * 12); c.v[1] = 0; c.p[0] += c.v[0] * dt; c.p[2] += c.v[2] * dt; c.p[1] = this.floor(c.p[0], c.p[2]) + .003; if (Math.abs(c.tilt - to) < .01) c.tilt = 0; }
      c.size = Math.min(1, Math.max(0, (5.4 - c.age) / .5)); if (c.age > 5.4) c.on = false; }
  }
}
