// The Lucky Molar's reels and lights, as plain numbers. The model that wears them is in molar.ts.
import { stops, tense, tier } from '../../shared/slots.ts';

export type RGB3 = [number, number, number];
export const MOODS = ['idle', 'spin', 'tense', 'hold', 'win', 'jackpot', 'lose'] as const; export type Mood = typeof MOODS[number];
/** One lamp: a bulb with its place in the row, or a strip of tube in one of four colours. */
export interface Lamp { k: 'bulb' | 'magenta' | 'cyan' | 'gold' | 'lime'; i: number; n: number }

const PACE = 12, RAMP = .3, CRAWL = .1;
/** Pictures left to go before a reel stops, for a reel that runs at one picture a second. */
function left(t: number, stop: number, slow: number): number {
  if (t >= stop) return 0; const full = slow < stop ? (stop - slow) * (CRAWL + (1 - CRAWL) / 3) : 0, end = Math.min(slow, stop);
  if (t >= end) { const u = (t - slow) / (stop - slow); return (stop - slow) * (CRAWL * (1 - u) + (1 - CRAWL) * (1 - u) ** 3 / 3); }
  return full + end - (t < RAMP ? RAMP / 2 + t * t / (2 * RAMP) : t);
}
/** Where each reel is, in pictures. It only ever runs forwards and stops on the picture the host drew. */
export class Reels {
  at: number[] = [2, 2, 2]; /** Pictures a second. */ speed = [0, 0, 0]; /** Teeth of the ratchet that went past in this picture: which reel, and how fast it was going (1 is full speed). */ ticks: { reel: number; v: number }[] = []; private want = [2, 2, 2]; private S = [0, 0, 0]; private slow = [9, 9, 9]; private v = [0, 0, 0]; t = 99;
  spin(r: readonly number[]) {
    this.t = 0; this.S = stops(r); this.want = [...r]; this.slow = [9, 9, tense(r) ? this.S[1]! : 9]; this.at = this.at.map(p => ((p % 5) + 5) % 5);
    /* the speed is trimmed so that a whole number of turns ends on the right picture */
    this.v = this.at.map((p, i) => { const gap = ((this.want[i]! - p) % 5 + 5) % 5, way = left(0, this.S[i]!, this.slow[i]!); return (gap + 5 * Math.max(1, Math.round((PACE * way - gap) / 5))) / way; });
    this.want = this.at.map((p, i) => Math.round(p + this.v[i]! * left(0, this.S[i]!, this.slow[i]!)));
  }
  /** Returns the reels that stopped just now. */
  update(dt: number): number[] {
    const was = this.t, t = this.t = was + dt, hit: number[] = []; this.ticks.length = 0; if (was > 9) { this.speed.fill(0); return hit; }
    for (let i = 0; i < 3; i++) { const S = this.S[i]!, old = this.at[i]!; if (was < S && t >= S) hit.push(i); const u = t - S; this.at[i] = u < 0 ? this.want[i]! - this.v[i]! * left(t, S, this.slow[i]!) : this.want[i]! + .235 * Math.exp(-u * 12.5) * Math.sin(u * 30); this.speed[i] = u < 0 ? (this.at[i]! - old) / Math.max(dt, 1e-4) : 0; if (was < S && Math.floor(this.at[i]!) > Math.floor(old)) this.ticks.push({ reel: i, v: Math.min(1.4, Math.max(.02, (this.at[i]! - old) / Math.max(dt, 1e-4) / PACE)) }); }
    return hit;
  }
}

const NEON: Record<'magenta' | 'cyan' | 'gold' | 'lime', RGB3> = { magenta: [1, .014, .39], cyan: [.01, .79, 1], gold: [1, .53, .01], lime: [.33, 1, .012] };
const hue = (h: number): RGB3 => { h = (h % 1 + 1) % 1 * 6; const f = (o: number) => Math.min(1, Math.max(0, Math.abs((h + o) % 6 - 3) - 1)); return [f(0), f(4), f(2)]; }, dim = (c: RGB3, k: number): RGB3 => [c[0] * k, c[1] * k, c[2] * k], STRIP = ['magenta', 'cyan', 'lime', 'gold'];
/**
 * Brightness and colour of one lamp. Over 1 it glows. Rows run, colours turn and pairs swap places, but the
 * machine as a whole never flashes more than three times a second, because that can make people ill.
 */
export function lampAt(m: Mood, t: number, l: Lamp): RGB3 {
  if (l.k === 'bulb') { const run = (v: number) => (l.i + Math.floor(v)) % 3 === 0, up = 1 - Math.abs(l.i / l.n * 2 - 1); /* 0 at both feet of the arch, 1 at the top of it */
    switch (m) {
      case 'spin': return run(-15 * t + 3000) ? dim(NEON.gold, 3.4) : dim(NEON.magenta, 1.1); case 'tense': return run(3 * t + 5.5 * t * t) ? dim(NEON.gold, 4.2) : dim(NEON.magenta, .7); case 'hold': return up < t * 5 ? dim(NEON.gold, 2.2) : dim(NEON.magenta, .7);
      case 'win': return (l.i + Math.floor(t * 7)) % 2 ? dim(NEON.gold, 4.2) : dim(NEON.lime, 1.4); case 'jackpot': return dim(hue(l.i / l.n * 2 - t * 1.1), (l.i + Math.floor(t * 11)) % 2 ? 4.6 : 2.2);
      case 'lose': return dim(NEON.gold, .12); default: { /* nobody playing: three turns, one after another, so that something is always going on */ const u = t % 14; if (u < 6) return dim(NEON.gold, run(-4 * u + 3000) ? 2.8 : .45); if (u < 10) return dim(NEON.gold, up < (u - 6) / 2.6 ? 1.9 : .3); const d = Math.abs(((l.i / l.n - (u - 10) / 2 + 9) % 1)); return dim(NEON.gold, .35 + 3.4 * Math.max(0, 1 - d * 5)); }
    } }
  const c = NEON[l.k], p = STRIP.indexOf(l.k) / 4;
  switch (m) {
    case 'spin': return dim(c, 2.1); case 'tense': return dim(c, l.k === 'cyan' ? 2.6 + .5 * Math.sin(t * 15) : 1.1); case 'hold': return dim(c, 1.6); case 'win': return dim(c, 2.8); case 'jackpot': return dim(hue(t * .7 + p), t % .4 < .2 ? 3.7 : 2.7); /* the strobe: two and a half a second, and no faster */
    case 'lose': return dim(c, .3 + .5 * Math.min(1, t * t * .3)); default: return dim(c, 1.6 + .12 * Math.sin(t * 1.4 + p * 6.28));
  }
}
const LONG: Partial<Record<Mood, number>> = { win: 1.9, jackpot: 5, lose: 1.5 };
/** The whole act, from the pull to the lights calming down. */
export class Act {
  reels = new Reels(); mood: Mood = 'idle'; t = 0; /** How dark the rest of the island goes while the last reel turns, 0 to 1. */ gloom = 0; private r: readonly number[] = [0, 1, 2]; private more = 0;
  private go(m: Mood) { this.mood = m; this.t = 0; }
  spin(r: readonly number[]) { this.r = r; this.reels.spin(r); this.go('spin'); }
  end(pay: number) { const k = tier(pay); this.more = k === 3 ? 3.5 : 0; this.go(k > 1 ? 'jackpot' : k ? 'win' : 'lose'); }
  update(dt: number): number[] {
    this.t += dt; const hit = this.reels.update(dt); if (hit.includes(1) && tense(this.r)) this.go('tense'); if (hit.includes(2)) this.go('hold');
    const m = this.mood, want = m === 'spin' ? .14 : m === 'tense' ? .62 + .065 * this.r[0]! : m === 'hold' ? .55 * this.gloom + .2 * +tense(this.r) : 0; this.gloom = want ? this.gloom + (want - this.gloom) * (1 - Math.exp(-dt * 5)) : 0;
    if (this.t > (LONG[this.mood] ?? (this.mood === 'hold' ? 2 : 99)) + (this.mood === 'jackpot' ? this.more : 0) && this.mood !== 'idle') this.go('idle'); return hit;
  }
}
