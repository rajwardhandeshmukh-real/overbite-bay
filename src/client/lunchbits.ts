// The parts of the Lunch Break that are only arithmetic and words.
import { money } from './dom.ts';
/** A weight on a spring. `step` says when it has come to rest. */
export class Spring {
  x: number; v = 0; k: number; c: number;
  constructor(k = 240, c = 16, x = 0) { this.k = k; this.c = c; this.x = x; }
  step(to: number, dt: number): boolean { let t = Math.min(.1, dt); while (t > 0) { const h = Math.min(t, 1 / 120); this.v += (this.k * (to - this.x) - this.c * this.v) * h; this.x += this.v * h; t -= h; } if (Math.abs(to - this.x) < .002 && Math.abs(this.v) < .02) { this.x = to; this.v = 0; return true; } return false; }
}
/** Three goes at a crumb, not too far apart. Returns how many that makes. */
export class Crumb { private n = 0; private last = -1e9; private x = 0; private y = 0; tap(now: number, x = 0, y = 0): number { this.n = now - this.last < 3500 && this.n < 3 ? this.n + 1 : 1; this.last = now; this.x = x; this.y = y; return this.n; } /** Whether it hung here, in pixels, a moment ago: it swings away from under the pointer when it is touched. */ near(now: number, x: number, y: number) { return now - this.last < 3500 && Math.hypot(x - this.x, y - this.y) < 30; } }
export const WORD = 'snack';
/** Listens for the word, but only while the pointer rests on the ring pull. */
export class Whisper { private s = ''; key(k: string, on: boolean): boolean { if (!on) { this.s = ''; return false; } if (k.length !== 1) return false; this.s = (this.s + k.toLowerCase()).slice(-WORD.length); if (this.s !== WORD) return false; this.s = ''; return true; } }
/** A lure on a swivel. Angles in radians; three blades. Returns how many blades went past. */
export class Fidget { a = 0; v = 0; flick(v: number) { this.v = Math.max(-40, Math.min(40, this.v + v)); } step(dt: number): number { const was = Math.floor(this.a / 2.0944); this.a += this.v * dt; this.v *= Math.exp(-dt * .34); this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), dt * .9); return Math.abs(Math.floor(this.a / 2.0944) - was); } }
export const clock = (sec: number) => { const s = Math.max(0, Math.floor(sec)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, p = (n: number) => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`; };
/** What each thing on the dock does, in words. */
export const CHOICES = { play: 'Back to work', settings: 'Settings', fish: 'Fish file', quit: 'Quit', room: 'Invite friends', guide: 'How to play', lesson: 'Repeat the lesson', awards: 'Achievements', look: 'Staff badge' } as const;
/** Where the crab's tune has a note worth opening your mouth for, in seconds from the first one. The clip `lunch.fanfare` sings the same ones. */
export const SUNG = [1.6, 1.8, 2, 2.4, 2.6, 2.8, 3.2, 3.6, 3.8, 4] as const;
export interface LunchState { online: boolean; code: string; host: boolean; lesson: boolean; face: string; title: string; since: number; caught: number; kills: number; best: number; downs: number; coins: number; earned: number }
/** The lines of the receipt, after `sec` seconds at work. */
export const print = (s: LunchState, sec: number): [string, string][] => [['Time at work', clock(sec)], ['Fish caught', String(s.caught)], ['Finished off', String(s.kills)], ['Best sale', money(s.best)], ['Floor naps', String(s.downs)], ['Brought in', money(s.earned)], ['Crew money', money(s.coins)]];
