// What is inside a gun, and the steps that fill it again. The host counts bullets with this, and every screen draws and plays the same steps from the same clock.
import { W, WEAPONS } from './content.ts';
/** `rounds` counts everything in the gun, the one in the chamber too. `seated`: the magazine is in. `ready`: one is in the chamber and the gun is shut. */
export interface Works { rounds: number; seated: boolean; ready: boolean }
/** Sent as a number, so new ones go at the end. */
export const BEATS = ['release', 'out', 'in', 'rack', 'open', 'eject', 'load', 'close', 'shell'] as const;
export type BeatName = typeof BEATS[number];
export interface Beat { ev: BeatName; /** Seconds from the start. */ t: number }
/** tactical: one stays in the chamber. dry: from empty. finish: only what was left undone last time. */
export interface Plan { kind: 'tactical' | 'dry' | 'finish'; beats: Beat[]; end: number }
/** The most a gun can hold: a full magazine, and one in the chamber where there is a chamber behind it. */
export const fullOf = (id: number) => WEAPONS[id]!.mag + (id === W.staple || id === W.harpoon ? 1 : 0);
export const canFire = (g: Works) => g.ready && g.rounds > 0;
const P = (kind: Plan['kind'], end: number, ...b: [BeatName, number][]): Plan => ({ kind, end, beats: b.map(([ev, t]) => ({ ev, t })) });

/** What reloading would do now, or null if there is nothing to do. */
export function plan(id: number, g: Works): Plan | null {
  const mag = WEAPONS[id]?.mag ?? 0, more = g.rounds < mag;
  if (id === W.staple) {
    if (!g.seated) return g.ready ? P('finish', .84, ['in', .46]) : P('finish', 1.3, ['in', .46], ['rack', .98]);
    if (!g.ready && g.rounds) return P('finish', .62, ['rack', .3]); if (!more) return null; return g.ready ? P('tactical', 1.3, ['release', .16], ['out', .4], ['in', .94]) : P('dry', 1.78, ['release', .16], ['out', .38], ['in', .94], ['rack', 1.44]);
  }
  if (id === W.harpoon) {
    if (!g.seated) return g.ready ? P('finish', 1.1, ['in', .62]) : P('finish', 1.72, ['in', .62], ['close', 1.32]);
    if (!g.ready && g.rounds) return P('finish', 1.1, ['open', .3], ['close', .72]); if (!more) return null; return g.ready ? P('tactical', 1.8, ['release', .24], ['out', .52], ['in', 1.3]) : P('dry', 2.55, ['open', .3], ['release', .62], ['out', .86], ['in', 1.56], ['close', 2.16]);
  }
  if (id === W.flare) {
    if (!g.ready && g.rounds >= mag) return P('finish', .46, ['close', .24]); if (!more) return null; if (!g.ready && g.rounds) return P('finish', .96, ['load', .42], ['close', .74]);
    return g.ready ? P('tactical', 1.16, ['open', .2], ['load', .66], ['close', .96]) : P('dry', 1.54, ['open', .2], ['eject', .46], ['load', 1], ['close', 1.32]);
  }
  if (id === W.shred) {
    const b: [BeatName, number][] = []; let n = g.rounds, t = 0; if (!g.ready) { if (!n) { b.push(['shell', t = .44]); n++; } b.push(['rack', t += .32]); if (n >= mag) return P('finish', t + .3, ...b); } else if (!more) return null; t += b.length ? .4 : .42; for (; n < mag; n++, t += .33) b.push(['shell', t]); return P(g.ready ? 'tactical' : g.rounds ? 'finish' : 'dry', t - .33 + .26, ...b);
  }
  return null;
}
/** How far along a reload is that began with the gun in this state, `t` seconds ago. The screen works from this. */
export interface Going { id: number; t: number; plan: Plan; /** 0 to 1. */ u: number; from: Works }
/** The host tells how far a reload is 20 times a second. This runs on between two messages, so that hands and magazine do not stutter, and it never goes back, or steps would be heard twice. */
export class ReloadClock {
  t = 0; private h = 0; private wait = 0;
  step(host: number, dt: number) {
    if (host <= 0) return this.t = this.h = this.wait = 0; const news = host !== this.h, again = host < this.h; this.wait = news ? 0 : this.wait + dt; this.h = host; if (!this.t || again) return this.t = host; /* the first message, or a new reload: within one, the host's own number only rises */
    const off = host - this.t; if (news && off > .12) return this.t = host; /* far behind: catch up */ if (this.wait > .5) return this.t; /* nothing heard for a while: hold still, not run ahead of the gun */ return this.t += dt * (news ? off < -.03 ? .6 : 1 + Math.max(0, off) * 3 : 1);
  }
}
export function going(id: number, t: number, from: Works): Going | null { const p = t > 0 ? plan(id, from) : null; return p ? { id, t, plan: p, u: Math.min(1, t / p.end), from } : null; }
/** One step happens. */
export function turn(id: number, g: Works, ev: BeatName): void {
  const mag = WEAPONS[id]!.mag;
  if (ev === 'out') { g.seated = false; g.rounds = g.ready ? 1 : 0; } else if (ev === 'in') { g.seated = true; g.rounds = mag + (g.ready ? 1 : 0); } else if (ev === 'open') g.ready = false; else if (ev === 'rack' || ev === 'close') g.ready = g.rounds > 0; else if (ev === 'load') g.rounds = mag; else if (ev === 'shell') g.rounds = Math.min(mag, g.rounds + 1);
}
