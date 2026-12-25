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
  /* The pump has two names in each direction. Worked between shots it is back and home, called as the arm sets off: the bars are heard running first, and the clack comes when they arrive. In a reload it is open and close. */
  [W.shred]: { open: [p('pump.0', 1, 1, .012), p('pump.rub', .5, 1.4)], push: [p('pump.rub')], feed: [p('shell.rub')], load: [p('shell.drop')], close: [p('pump.1'), p('chamber', .35, .9, .014)], shell: [p('shell.in'), p('mag.spring', .35, 1.45, .012)], pull: [p('pump.0')], rack: [p('pump.1', 1, 1, .032), p('pump.rub', .5, 1.5), p('chamber', .35, .9, .046)], back: [p('pump.0', 1, 1, .05), p('pump.rub', .6, 1.2)], home: [p('pump.1', 1, 1, .028), p('pump.rub', .5, 1.5), p('chamber', .35, .9, .042)] },
  [W.harpoon]: { open: [p('bolt.lift'), p('bolt.draw', 1, 1, .045)], release: [p('mag.release', 1, .84)], out: [p('mag.out', 1, .82)], lip: [p('mag.lip', 1, .84), p('mag.well', .8, .86, .012)], in: [p('mag.in', 1, .84), p('mag.spring', .55, .84, .02)], seat: [p('mag.tap', 1, .9)], push: [p('bolt.push')], close: [p('bolt.shut'), p('chamber', .5, .82, .006)], back: [p('bolt.lift'), p('bolt.draw', 1, 1, .045)], home: [p('bolt.shut'), p('chamber', .5, .82, .006)] },
  [W.fizz]: { pin: [p('pin')], spoon: [p('spoon')] },
};
/** From across the beach a step is one noise: what is only a lead-in or an afterthought for your own ears is left out. */
const FAR: typeof OWN = {
  [W.flare]: { shut: [p('break.shut')] },
  [W.staple]: { lip: [], in: [p('mag.in', 1, 1.06)], pull: [], rack: [p('smg.slap')] },
  [W.shred]: { push: [], feed: [], close: [p('pump.1')], shell: [p('shell.in')], rack: [p('pump.0'), p('pump.1', 1, 1, .13)], home: [p('pump.1')] },
  [W.harpoon]: { open: [p('bolt.draw')], lip: [], in: [p('mag.in', 1, .84)], push: [], close: [p('bolt.shut')], back: [p('bolt.draw')], home: [p('bolt.shut')] },
};
export const MECH = (id: number, ev: BeatName | Move, own: boolean): readonly Part[] => (own ? undefined : FAR[id]?.[ev]) ?? OWN[id]?.[ev] ?? [];

/** Everything that can fall out of your hands: magazines, the case of each cartridge, the lever of a grenade, and the grenade. */
export type Dropped = 'mag' | 'brass9' | 'brass300' | 'hull' | 'flarecase' | 'spoon' | 'grenade';
/** What that sounds like when it lands. surf is a MAT number: sand and grass are soft, metal counts as rock, and the sea takes everything the same way, by weight. */
export const dropped = (what: Dropped, surf: number, wet: number): string => surf === 4 ? what === 'mag' || what === 'grenade' ? 'drop.plop' : 'drop.plip' : `drop.${what}.${surf === 2 ? 'wood' : surf === 3 || surf === 5 ? 'rock' : wet > .3 ? 'wet' : 'sand'}`;

/** Things to do while looking a weapon over that have no name in the shows yet: a swivel swings, a sleeve moves, a palm on the wood, a thumb across the edge. */
export type Fidget = Foley | 'sling' | 'cloth' | 'palm' | 'thumb';
const ANY: Record<Fidget, Part> = { lift: p('cloth', .9), clack: p('mag.release', .5), tick: p('reel', .7), whoosh: p('swing.0', .55, 1.12), rattle: p('sling', .8, 1.1), fizz: p('sling', .6, 1.35), slap: p('palm', .6), draw: p('cloth', .8), home: p('palm', .6), tap: p('tap', .6), line: p('line', .8), sling: p('sling'), cloth: p('cloth'), palm: p('palm', .8), thumb: p('thumb') };
/* 0 the rod, then the six weapons, then whatever you carry */
const KIND: readonly Partial<Record<Fidget, Part>>[] = [{}, { lift: p('blade.draw', .8), draw: p('blade.draw', .8), tap: p('thumb'), clack: p('thumb'), home: p('palm', .7), rattle: p('cloth', .8) }, { clack: p('break.open', .5), draw: p('break.open', .5), home: p('break.shut', .4), tick: p('hammer.0', .7) },
  { lift: p('sling', .8), clack: p('smg.notch', .5), draw: p('smg.back', .6), home: p('smg.notch', .55, .94), tap: p('mag.tap', .5, 1.06) }, { lift: p('sling', .8, .92), draw: p('pump.0', .4), home: p('pump.1', .36), clack: p('pump.0', .4), tick: p('hammer.0', .4, .8), tap: p('palm') },
  { lift: p('sling', .8, .88), clack: p('bolt.lift', .5), draw: p('bolt.draw', .5), home: p('bolt.shut', .36), tap: p('mag.tap', .5, .9) }, { tap: p('palm', .7, 1.15), rattle: p('sling', .7, 1.25) }, { lift: p('cloth', .8, .85) }];
export const handled = (f: Fidget, kind: number): Part => KIND[kind]?.[f] ?? ANY[f];
