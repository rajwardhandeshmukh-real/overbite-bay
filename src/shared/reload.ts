// What is inside a gun, and the steps that fill it again. The host counts bullets with this, and every screen draws and plays the same steps from the same clock.
import { W, WEAPONS } from './content.ts';
/** `rounds` counts everything in the gun, the one in the chamber too. `seated`: the magazine is in; on the pump shotgun, which has none, that the pump is forward. `ready`: one is in the chamber and the gun is shut. */
export interface Works { rounds: number; seated: boolean; ready: boolean; /** Rounds in the bag. Left out where nobody counts them: then there are always enough. */ spare?: number }
/** Sent as a number, so new ones go at the end. */
export const BEATS = ['release', 'out', 'in', 'rack', 'open', 'eject', 'load', 'close', 'shell'] as const;
export type BeatName = typeof BEATS[number];
export interface Beat { ev: BeatName; /** Seconds from the start. */ t: number }
/** tactical: one stays in the chamber. dry: from empty. finish: only what was left undone last time. */
export interface Plan { kind: 'tactical' | 'dry' | 'finish'; beats: Beat[]; end: number }
/** The most a gun can hold: a full magazine, and one in the chamber where there is a chamber behind it. */
export const fullOf = (id: number) => WEAPONS[id]!.mag + (id === W.staple || id === W.harpoon ? 1 : 0);
export const canFire = (g: Works) => g.ready && g.rounds > 0;
/** Guns whose action is worked by hand after a shot, as long as there is another round to bring up: how many seconds after the shot it is home again. The hands do it by this number, and a reload that is asked for meanwhile waits for it. */
export const STROKE: Readonly<Record<number, number>> = { [W.shred]: .43, [W.harpoon]: .94 };
/** Is it still being worked, `since` seconds after a shot that left the gun `ready` or not? With the last round gone nobody works it: that reload opens it anyway. */
export const working = (id: number, since: number, ready: boolean): boolean => ready && since < (STROKE[id] ?? -1);
/** The same for the picture: the clack is called when the pump begins to hit its stop, and it lies still a moment later. */
export const moving = (id: number, since: number, ready: boolean): boolean => working(id, since - .025, ready);
const P = (kind: Plan['kind'], end: number, ...b: [BeatName, number][]): Plan => ({ kind, end, beats: b.map(([ev, t]) => ({ ev, t })) });

/** What reloading would do now, or null if there is nothing to do. */
export function plan(id: number, g: Works): Plan | null {
  const mag = WEAPONS[id]?.mag ?? 0, bag = g.spare ?? Infinity, more = g.rounds < mag && bag > 0;
  if (id === W.staple) { /* its bolt does not stay open on an empty magazine: the handle is drawn back into its notch by hand, and slapped down at the end */
    if (!g.seated) return g.ready ? P('finish', .84, ['in', .46]) : P('finish', 1.42, ['in', .46], ['rack', 1.06]);
    if (!g.ready && g.rounds) return P('finish', .7, ['rack', .34]); if (!more) return null; return g.ready ? P('tactical', 1.36, ['release', .22], ['out', .47], ['in', 1]) : P('dry', 2.46, ['open', .34], ['release', .72], ['out', .93], ['in', 1.5], ['rack', 2.1]);
  }
  if (id === W.harpoon) {
    if (!g.seated) return g.ready ? P('finish', 1.1, ['in', .62]) : P('finish', 1.72, ['in', .62], ['close', 1.32]);
    if (!g.ready && g.rounds) return P('finish', .84, ['close', .48]); /* the bolt is still back */ if (!more) return null; return g.ready ? P('tactical', 1.86, ['release', .31], ['out', .57], ['in', 1.35]) : P('dry', 2.62, ['open', .3], ['release', .7], ['out', .94], ['in', 1.63], ['close', 2.23]);
  }
  if (id === W.flare) { /* one at a time: there is nothing to top up. Loaded and shut, but not cocked yet: that much is left to do */
    if (!g.ready && g.rounds) return P('finish', .74, ['close', .5]); return more ? P('dry', 1.74, ['open', .26], ['eject', .48], ['load', 1.02], ['close', 1.5]) : null;
  }
  if (id === W.shred) { /* `seated` means that the pump is forward. From empty it is drawn back, one shell is dropped in through the open port, and it is shut: that one can be fired at once. The rest go into the tube, one by one. */
    const b: [BeatName, number][] = [], top = Math.min(mag, g.rounds + bag); let n = g.rounds, t = 0;
    if (!g.ready) { if (!n) { if (!bag) return null; if (g.seated) b.push(['open', t = .3]); b.push(['load', t += .56]); n++; } b.push(['close', t += .32]); if (n >= top) return P(g.rounds || !g.seated ? 'finish' : 'dry', t + .28, ...b); } else if (!more) return null;
    t += .42; for (; n < top; n++, t += .36) b.push(['shell', t]); return P(g.ready ? 'tactical' : g.rounds || !g.seated ? 'finish' : 'dry', t - .36 + .26, ...b);
  }
  return null;
}
/** Seconds from one shot to the next, for as long as there are rounds. Whoever holds a single one loads after every shot, and can fire again as soon as the gun is shut, a moment before the hands have come to rest. */
export const pace = (id: number): number => { const g = WEAPONS[id]!; return g.rate + (g.mag === 1 ? plan(id, { rounds: 0, seated: true, ready: false })!.beats.at(-1)!.t : 0); };
/** How far along a reload is that began with the gun in this state, `t` seconds ago. The screen works from this. */
export interface Going { id: number; t: number; plan: Plan; /** 0 to 1. */ u: number; from: Works }
/** The host tells how far a reload is 20 times a second. This runs on between two messages, so that hands and magazine do not stutter, and it never goes back, or steps would be heard twice. */
export class ReloadClock {
  t = 0; private h = 0; private wait = 0;
  /** `busy`: on this screen pump or bolt is still on its way home from the last shot. The host has waited for that, but the shot and the news of the reload travel separately, and one can be a little quicker than the other. So the picture waits too, though not for long: if the shot was held up badly, the reload goes on without the rest of the stroke. */
  step(host: number, dt: number, busy = false) {
    if (host <= 0 || busy && !this.t && host < .2) return this.t = this.h = this.wait = 0; const news = host !== this.h, again = host < this.h; this.wait = news ? 0 : this.wait + dt; this.h = host; if (!this.t || again) return this.t = host; /* the first message, or a new reload: within one, the host's own number only rises */
    const off = host - this.t; if (news && off > .12) return this.t = host; /* far behind: catch up */ if (this.wait > .5) return this.t; /* nothing heard for a while: hold still, not run ahead of the gun */ return this.t += dt * (news ? off < -.03 ? .6 : 1 + Math.max(0, off) * 3 : 1);
  }
}
export function going(id: number, t: number, from: Works): Going | null { const p = t > 0 ? plan(id, from) : null; return p ? { id, t, plan: p, u: Math.min(1, t / p.end), from } : null; }
/** How many a fresh magazine holds, for a reload that began like this. */
export const coming = (id: number, from: Works) => Math.min(WEAPONS[id]!.mag, (from.spare ?? Infinity) + (from.seated ? from.rounds - (from.ready ? 1 : 0) : 0));
/** How many rounds are to be seen in the magazine: the old one keeps what was in it until it is out of the picture, a fresh one already has what it will bring. */
export const inMag = (id: number, now: Works, from?: Works, fresh = false) => { if (fresh && from) return coming(id, from); const g = from?.seated && !now.seated ? from : now; return g.rounds - (g.ready ? 1 : 0); };
/** One step happens. What goes into the gun comes out of the bag, and what was left in the old magazine goes back into it. */
export function turn(id: number, g: Works, ev: BeatName): void {
  const mag = WEAPONS[id]!.mag, take = (n: number) => { const k = Math.min(n, g.spare ?? Infinity); g.rounds += k; if (g.spare !== undefined) g.spare -= k; };
  if (ev === 'out') { const stay = g.ready ? 1 : 0; if (g.spare !== undefined) g.spare += g.rounds - stay; g.seated = false; g.rounds = stay; } else if (ev === 'in') { g.seated = true; take(mag); } else if (ev === 'open') { g.ready = false; if (id === W.shred) g.seated = false; } else if (ev === 'rack' || ev === 'close') { g.ready = g.rounds > 0; if (id === W.shred) g.seated = true; } else if (ev === 'load') take(Math.min(1, mag - g.rounds)); else if (ev === 'shell') take(Math.min(1, mag - g.rounds));
}
