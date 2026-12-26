// Which noise belongs to which part of which weapon. Other people hear the main steps; you hear every one, because it is in your hands.
import { W } from '../../shared/content.ts';
import type { BeatName } from '../../shared/reload.ts';
import type { Move } from '../gfx/choreo.ts';
import type { Foley } from '../gfx/motion.ts';
/** A clip, how loud, how high, and how much later. */
export interface Part { n: string; g: number; r: number; t?: number }
const p = (n: string, g = 1, r = 1, t = 0): Part => ({ n, g, r, t });
type Steps = Partial<Record<BeatName | Move, Part[]>>;
/* The first noise of a step is the one its picture shows, and it knocks within a fiftieth of a second of the call. The slap is the exception: the hand arrives first, the bolt two hundredths later. */
const OWN: Record<number, Steps> = {
  [W.flare]: { open: [p('break.open')], eject: [p('case.out')], feed: [p('case.in')], load: [p('case.seat')], shut: [p('break.shut'), p('hammer.0', .8, 1, .17)], close: [p('hammer.1')] },
  [W.staple]: { release: [p('mag.release', 1, 1.06)], out: [p('mag.out', .9, 1.06)], lip: [p('mag.lip', .9, 1.06), p('mag.well', .7, 1.08, .012)], in: [p('mag.in', .9, 1.06), p('mag.spring', .5, 1.1, .02)], pull: [p('smg.back')], open: [p('smg.notch')], rack: [p('smg.slap'), p('chamber', .4, 1.12, .024)] },
  /* Pump and bolt are heard twice on every way: something rubs from the moment they set off (pull, push), and there is a clack where they stop. That is called back and home between two shots, open and close in a reload. The scrape of the bolt carries its own knock at the end, so all of it belongs to the pull. */
  [W.shred]: { open: [p('pump.0')], push: [p('pump.rub', .5, 1.4)], feed: [p('shell.rub')], load: [p('shell.drop')], close: [p('pump.1'), p('chamber', .35, .9, .014)], shell: [p('shell.in'), p('mag.spring', .35, 1.45, .012)], pull: [p('pump.rub', .6, 1.2)], rack: [p('pump.1', 1, 1, .032), p('pump.rub', .5, 1.5), p('chamber', .35, .9, .046)], back: [p('pump.0')], home: [p('pump.1', 1, 1, .01), p('chamber', .35, .9, .024)] },
  [W.harpoon]: { pull: [p('bolt.lift', 1, 1, .035), p('bolt.draw', 1, 1, .003)], open: [p('chamber', .4, .95, .012)], release: [p('mag.release', 1, .84)], out: [p('mag.out', 1, .82)], lip: [p('mag.lip', 1, .84), p('mag.well', .8, .86, .012)], in: [p('mag.in', 1, .84), p('mag.spring', .55, .84, .02)], seat: [p('mag.tap', 1, .9)], push: [p('bolt.push')], close: [p('bolt.shut'), p('chamber', .5, .82, .006)], back: [p('chamber', .4, .95, .012)], home: [p('bolt.shut'), p('chamber', .5, .82, .006)] },
  [W.fizz]: { pin: [p('pin')], spoon: [p('spoon')] },
};
/** From across the beach a step is one noise: what is only a lead-in or an afterthought for your own ears is left out. */
const FAR: typeof OWN = {
  [W.flare]: { shut: [p('break.shut')] },
  [W.staple]: { lip: [], in: [p('mag.in', 1, 1.06)], pull: [], rack: [p('smg.slap')] },
  [W.shred]: { pull: [], push: [], feed: [], close: [p('pump.1')], shell: [p('shell.in')], rack: [p('pump.0'), p('pump.1', 1, 1, .13)], home: [p('pump.1')] },
  [W.harpoon]: { pull: [], open: [p('bolt.draw')], lip: [], in: [p('mag.in', 1, .84)], push: [], close: [p('bolt.shut')], back: [p('bolt.draw')], home: [p('bolt.shut')] },
};
export const MECH = (id: number, ev: BeatName | Move, own: boolean): readonly Part[] => (own ? undefined : FAR[id]?.[ev]) ?? OWN[id]?.[ev] ?? [];

/** Everything that can fall out of your hands: magazines, the case of each cartridge, the lever of a grenade, and the grenade. */
export type { Dropped } from '../gfx/spent.ts'; import type { Dropped } from '../gfx/spent.ts';
/** What that sounds like when it lands. surf is a MAT number: sand and grass are soft, metal counts as rock, and the sea takes everything the same way, by weight. */
export const dropped = (what: Dropped, surf: number, wet: number): string => surf === 4 ? what === 'mag' || what === 'grenade' ? 'drop.plop' : 'drop.plip' : `drop.${what}.${surf === 2 ? 'wood' : surf === 3 || surf === 5 ? 'rock' : wet > .3 ? 'wet' : 'sand'}`;

/** Things to do while looking a weapon over: a swivel swings, a sleeve moves, a palm on the wood, a thumb across the edge. */
export type Fidget = Foley;
const ANY: Record<Fidget, Part> = { lift: p('cloth', .9), clack: p('mag.release', .5), tick: p('reel', .7), whoosh: p('swing.0', .55, 1.12), rattle: p('sling', .8, 1.1), fizz: p('sling', .6, 1.35), slap: p('palm', .6), draw: p('cloth', .8), home: p('palm', .6), tap: p('tap', .6), line: p('line', .8), sling: p('sling'), cloth: p('cloth'), palm: p('palm', .8), thumb: p('thumb'), blade: p('blade.draw', .8), wood: p('palm', .8) };
/* 0 the rod, then the six weapons, then whatever you carry */
const KIND: readonly Partial<Record<Fidget, Part>>[] = [{}, { lift: p('blade.draw', .8), draw: p('blade.draw', .8), tap: p('thumb'), clack: p('thumb'), home: p('palm', .7), rattle: p('cloth', .8) }, { clack: p('break.open', .5), draw: p('break.open', .5), home: p('break.shut', .4), tick: p('hammer.0', .7) },
  { lift: p('sling', .8), clack: p('smg.notch', .5), draw: p('smg.back', .6), home: p('smg.notch', .55, .94), tap: p('mag.tap', .5, 1.06) }, { lift: p('sling', .8, .92), draw: p('pump.0', .4), home: p('pump.1', .36), clack: p('pump.0', .4), tick: p('hammer.0', .4, .8), tap: p('palm') },
  { lift: p('sling', .8, .88), clack: p('bolt.lift', .5), draw: p('bolt.draw', .5), home: p('bolt.shut', .36), tap: p('mag.tap', .5, .9) }, { tap: p('palm', .7, 1.15), rattle: p('sling', .7, 1.25) }, { lift: p('cloth', .8, .85) }];
export const handled = (f: Fidget, kind: number): Part => KIND[kind]?.[f] ?? ANY[f];
