// Who does what, when: which hand is where, and how far every moving part has gone, while a gun is fired, filled again or looked over.
// Plain numbers against the clock of the reload itself, so a picture can never be ahead of or behind the bullets.
import { W, WEAPONS } from '../../shared/content.ts';
import type { BeatName, Going, Plan, Works } from '../../shared/reload.ts';
/** Where a hand can be. `tap` is a flat palm against the bottom of the magazine, `under` the same a hand's breadth lower. `away` is down out of the picture, where the pockets are; the others are places on the thing itself. */
export type Place = 'support' | 'mag' | 'rack' | 'slide' | 'crank' | 'line' | 'grip' | 'bolt' | 'under' | 'tap' | 'away';
/** Arrives at this second, having taken this long, there. */
export type Stop = readonly [at: number, takes: number, where: Place];
export interface Go { a: Place; b: Place; u: number }
/** 0 at rest, 1 all the way: slide or bolt back, port cover open, hammer cocked, barrel broken open, latch pressed, pump back, bolt handle lifted. `cyl` counts chambers, `drums` and `handle` turns. */
export interface Rig { slide: number; cover: number; trigger: number; hammer: number; barrel: number; latch: number; cyl: number; drums: number; pump: number; lift: number; handle: number; sag: number }
export const NAMES = ['slide', 'cover', 'trigger', 'hammer', 'barrel', 'latch', 'cyl', 'drums', 'pump', 'lift', 'handle', 'sag'] as const satisfies readonly (keyof Rig)[];
export const atRest = (): Rig => ({ slide: 0, cover: 0, trigger: 0, hammer: 0, barrel: 0, latch: 0, cyl: 0, drums: 0, pump: 0, lift: 0, handle: 0, sag: 0 });
export type Six = [x: number, y: number, z: number, rx: number, ry: number, rz: number];
export interface Frame { /** Added to the way the thing is held. */ d: Six; rig: Rig; left: Go; right: Go; /** The magazine (or shell): how many metres out along its way, whether a hand has it, whether it is out of sight, whether it is a new full one, and whether the old one is falling by itself. */ slip: number; held: boolean; gone: boolean; full: boolean; loose: boolean }
const clamp = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x; /** Slow, quick, slow. */ export const ramp = (t: number, a: number, b: number) => { const u = clamp((t - a) / (b - a || 1e-6)); return u * u * (3 - 2 * u); }, /** Lets go: quicker and quicker. */ snap = (t: number, a: number, b: number) => { const u = clamp((t - a) / (b - a || 1e-6)); return u * u; };
/** Which two places a hand is between. The first stop is where it starts. */
export function go(S: readonly Stop[], t: number): Go { let a = S[0]![2]; for (const [at, takes, where] of S.slice(1)) { if (t >= at) { a = where; continue; } return t > at - takes ? { a, b: where, u: ramp(t, at - takes, at) } : { a, b: a, u: 0 }; } return { a, b: a, u: 0 }; }
/** How far a magazine comes down before it is clear, and a shell back. */
export const OUT = { [W.staple]: .15, [W.harpoon]: .085, [W.flare]: .085, [W.shred]: .07 } as Record<number, number>;
/** How far an empty staple magazine is drawn falling before it is a thing of its own, and how fast it goes by then; how far a spent flare case hops out. */
export const FALL = .17, FALL_V = Math.sqrt(2 * 9.8 * FALL), HOP = .2;
/** What a gun looks like when nothing is going on. */
export function resting(id: number, w: Works, rig = atRest()): { rig: Rig; gone: boolean; spear: boolean } {
  if (id === W.staple) rig.slide = w.ready || w.rounds ? 0 : 1; if (id === W.flare) { rig.hammer = w.ready ? 1 : 0; rig.barrel = !w.ready && w.rounds ? 1 : 0; } if (id === W.harpoon && !w.ready && (w.rounds || !w.seated)) rig.slide = rig.lift = 1; return { rig, gone: !w.seated && (id === W.staple || id === W.harpoon), spear: w.ready };
}
/** Everything about a reload at one moment. */
export function filling(g: Going): Frame & { spear: boolean } {
  const { id, t, plan, from } = g, end = plan.end, when = (ev: BeatName) => plan.beats.find(b => b.ev === ev)?.t, first = plan.beats[0]!.t, last = plan.beats[plan.beats.length - 1]!.t, R = resting(id, from), rig = R.rig, dry = plan.kind === 'dry', far = OUT[id] ?? .1; const up = ramp(t, 0, Math.min(.24, first + .06)) * (1 - ramp(t, Math.max(last, end - .3), end)); const lean = (...d: Six): Six => d.map(v => v * up) as Six;
  const f: Frame & { spear: boolean } = { d: [0, 0, 0, 0, 0, 0], rig, left: { a: 'support', b: 'support', u: 0 }, right: { a: 'grip', b: 'grip', u: 0 }, slip: 0, held: false, gone: R.gone, full: false, loose: false, spear: R.spear }; const L: Stop[] = [[-9, 0, id === W.flare ? 'away' : 'support']], H: Stop[] = [[-9, 0, 'grip']];
  if (id === W.staple || id === W.harpoon) {
    const S = id === W.staple, rel = when('release'), out = when('out'), inn = when('in'), rack = when('rack'), open = when('open'), close = when('close'); f.d = S ? lean(-.075, .045, .035, .3, .34, -.34) : lean(-.07, .07, .03, .2, .3, -.3);
    if (rel !== undefined && out !== undefined) {
      if (S) { const c = ramp(t, 0, rel - .02) * (1 - ramp(t, rel + .05, rel + .27)); /* tipped towards the middle, so that you see the finger find the catch */ f.d[0] -= c * .05; f.d[1] += c * .03; f.d[4] -= c * .55; f.d[5] += c * .95; if (dry) { /* first of all: is it really empty? */ const e = ramp(t, 0, LOOK - .03) * (1 - ramp(t, LOOK + .06, rel - .03)); f.d[1] += e * .035; f.d[2] += e * .03; f.d[3] += e * .12; f.d[5] += e * .5; } } if (S) rig.latch = ramp(t, rel - .13, rel) * (1 - ramp(t, rel + .08, rel + .24)); /* the forefinger goes to the catch, pushes it in, and comes back; on the rifle it is the thumb of the other hand */
      if (S && dry) { L.push([rel, .24, 'away']); /* out from under it first */ /* the empty one drops by its own weight */ const fall = 4.9 * Math.max(0, t - rel - .02) ** 2; if (fall < FALL) f.slip = fall; else f.gone = f.loose = true; }
      else { L.push(S ? [rel + .05, .14, 'mag'] : [rel - .01, .25, 'mag'], [out + .26, .24, 'away']); if (t > rel) f.held = true; f.slip = ramp(t, rel + .05, out + .02) * far; if (dry && t > out + .03) { /* empty: swept out and left to fall */ f.held = false; f.gone = f.loose = true; } if (t > out + .26) f.gone = true; }
    } else if (inn !== undefined) L.push([Math.max(.16, inn - .36), Math.max(.16, inn - .4), 'away']);
    if (inn !== undefined) {
      const up0 = inn - (S ? .15 : .2), from0 = out === undefined ? Math.max(.16, inn - .36) : out + .26, rise = Math.min(S ? .26 : .34, up0 - from0); L.push([up0, Math.max(.05, rise), 'mag']); if (t > up0 - rise) { f.gone = false; f.held = t < inn; f.full = true; const lip = far * .16; /* finds the well, meets the catch, and only then goes home */ f.slip = t < up0 ? far : t < inn - .075 ? far + (lip - far) * ramp(t, up0, inn - .075) : t < inn - .03 ? lip * (1 - .12 * Math.sin((t - inn + .075) / .045 * Math.PI)) : lip * (1 - snap(t, inn - .03, inn)); }
      else if (t > from0 || out === undefined && R.gone) f.gone = true;
      if (dry) { /* it is in, but not trusted yet: down goes the hand, and up again flat */ const hit = inn + SLAP; L.push([hit - .062, .098, 'under'], [hit, .052, 'tap']); if (t >= inn && t < hit) f.slip = LAST * (1 - snap(t, hit - .012, hit)); const k = Math.sin(clamp((t - hit + .012) / .13) * Math.PI); f.d[1] += k * .013; f.d[3] += k * .055; }
    }
    if (rack !== undefined) { const pull = rack - .2, free = inn === undefined ? 0 : inn + (dry ? SLAP + .03 : 0); L.push([pull, Math.min(.24, pull - free - .02), 'rack']); const lock = rig.slide; rig.slide = t < rack ? Math.max(lock, lock + (1.16 - lock) * ramp(t, pull + .02, rack - .05)) : 1.16 * (1 - snap(t, rack, rack + .035)); if (t > rack - .15) rig.cover = 1 - ramp(t, end - .16, end); }
    if (open !== undefined) { H.push([open - .1, .16, 'bolt']); rig.lift = ramp(t, open - .09, open); rig.slide = ramp(t, open, open + .13); if (close !== undefined && close - open > .7) H.push([open + .28, .15, 'grip']); }
    if (close !== undefined) { if (open === undefined || close - open > .7) H.push([close - .24, .2, 'bolt']); if (t > close - .2) { rig.slide = 1 - ramp(t, close - .18, close - .06); rig.lift = 1 - ramp(t, close - .06, close); } H.push([close + .22, .18, 'grip']); f.spear ||= t >= close - .06; }
    L.push([Math.min(end, last + .3), .24, 'support']);
  }
  if (id === W.flare) {
    const open = when('open'), eject = when('eject'), load = when('load'), close = when('close')!, k = when('load') === undefined ? 1 : 0; f.d = lean(-.075, .05, .02, .5, .3, -.16); rig.barrel = open === undefined ? rig.barrel : ramp(t, open - .02, open + .1) * (1 + .1 * Math.sin(Math.min(1, Math.max(0, t - open - .06) / .16) * Math.PI)); rig.latch = open === undefined ? 0 : ramp(t, open - .12, open - .02) * (1 - ramp(t, open + .1, open + .22)); if (t > close - .11) rig.barrel = (k ? 1 : rig.barrel) * (1 - snap(t, close - .11, close)); rig.hammer = from.ready ? 1 : ramp(t, open === undefined ? 0 : open, (open ?? 0) + .14);
    if (open !== undefined) { const c = ramp(t, 0, open - .04) * (1 - ramp(t, open + .02, open + .2)); f.d[0] -= c * .04; f.d[4] -= c * .5; f.d[5] += c * .7; } const shut = Math.sin(clamp((t - close + .12) / .24) * Math.PI); f.d[3] += shut * .22; f.d[1] += shut * .02;
    if (load !== undefined) { const gone = eject ?? (open ?? 0) + .12, reach = load - .16, off = Math.max(gone + .08, reach - .3); f.loose = t > gone + .07; /* from then on: a slow picture must not miss it */ L.push([reach, reach - Math.max(gone, reach - .3), 'mag'], [load + .3, .24, 'away']); /* on its way up, still below the picture, while the old one hops out */ if (t > off) { f.held = t < load; f.full = true; f.slip = t < reach ? far : far * (1 - ramp(t, reach, load)); } else if (t > gone) { f.slip = snap(t, gone, gone + .07) * HOP; f.gone = f.loose; } }
  }
  if (id === W.shred) {
    const S = plan.beats.filter(b => b.ev === 'shell').map(b => b.t), rack = when('rack'); f.d = lean(-.05, .05, .03, .26, .42, -.42); let n = 0; f.gone = false;
    for (const s of S) { const gap = s - (S[S.indexOf(s) - 1] ?? s - .4), quick = Math.min(.17, gap * .5); L.push([s - quick - .04, .14, 'away'], [s - .05, quick * .8, 'mag']); if (t > s - quick - .03 && t < s) { f.held = true; f.full = true; f.slip = t < s - .05 ? far * .8 : far * .8 * (1 - ramp(t, s - .05, s)); } n += ramp(t, s + .01, s + .1); } rig.cyl = n;
    if (rack !== undefined) { L.push([rack - .16, .12, 'support']); rig.pump = ramp(t, rack - .15, rack - .06) * (1 - ramp(t, rack - .015, rack + .05)); } L.push([end - .02, .16, 'support']); L.sort((a, b) => a[0] - b[0]);
  }
  f.left = go(L, t); f.right = go(H, t); return f;
}
/** Seconds between shots, and what moves by itself after one: `t` seconds since, `left` rounds still in it. */
export function firing(id: number, t: number, left: Works, rig: Rig): void {
  const rate = WEAPONS[id]?.rate ?? 1; if (t > rate + .5) return; if (id === W.staple) { const s = t < .022 ? t / .022 : left.ready || left.rounds ? 1 - clamp((t - .022) / .05) : 1; rig.slide = Math.max(rig.slide, s); rig.cover = Math.max(rig.cover, 1 - ramp(t, .3, .5)); }
  if (id === W.shred) { rig.cyl += ramp(t, .05, .16) - 1; rig.drums += (1 - Math.exp(-t * 4)) * 1.5; if (left.ready) rig.pump = Math.max(rig.pump, ramp(t, .22, .34) * (1 - ramp(t, .37, .48))); }
  if (id === W.harpoon && left.ready) { const lift = ramp(t, .34, .44) * (1 - ramp(t, .86, .94)), back = ramp(t, .44, .58) * (1 - ramp(t, .66, .84)); rig.lift = Math.max(rig.lift, lift); rig.slide = Math.max(rig.slide, back); }
  if (id === W.flare) rig.hammer = left.ready ? ramp(t, .12, .3) : 0;
}
/** The right hand leaves the grip to work the bolt between two shots. */
export const cycling = (t: number): Go => go([[-9, 0, 'grip'], [.33, .16, 'bolt'], [1.12, .17, 'grip']], t);

/** From empty: when you look at the open slide, and how long after the magazine is in it gets its slap; the last bit it goes up then. */
const LOOK = .16, SLAP = .17, LAST = .0024;
/** Small steps between the big ones, for the ears of whoever does it: a look whether it is empty, the slap under the magazine, the magazine finds the well, a slide or pump is drawn back, a bolt is pushed home, a round is fed; and, after a shot, the action goes back and home by itself. */
export type Move = 'check' | 'seat' | 'lip' | 'pull' | 'push' | 'feed' | 'back' | 'home' | 'shut' | 'pin' | 'spoon';
export function moves(id: number, P: Plan): { ev: Move; t: number }[] {
  const o: { ev: Move; t: number }[] = [], dry = P.kind === 'dry'; if (dry && id === W.staple) o.push({ ev: 'check', t: LOOK }); for (const b of P.beats) { if (b.ev === 'in') { o.push({ ev: 'lip', t: b.t - .075 }); if (dry) o.push({ ev: 'seat', t: b.t + SLAP }); } if (b.ev === 'rack') o.push({ ev: 'pull', t: b.t - (id === W.shred ? .125 : .15) }); if (b.ev === 'close' && id === W.harpoon) o.push({ ev: 'push', t: b.t - .17 }); if (b.ev === 'load') o.push({ ev: 'feed', t: b.t - .11 }); if (b.ev === 'shell') o.push({ ev: 'feed', t: b.t - .066 }); } return o;
}
/** Seconds after a shot at which the action is worked. */
export const CYCLE: Partial<Record<number, readonly { ev: Move; t: number }[]>> = { [W.shred]: [{ ev: 'back', t: .27 }, { ev: 'home', t: .43 }], [W.harpoon]: [{ ev: 'back', t: .44 }, { ev: 'home', t: .94 }] };
