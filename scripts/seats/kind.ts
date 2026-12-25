// Where hands go on a thing: one table for each item, next to this file. scripts/bake-grips.ts works out the fingers from it.
import type { P3 } from '../../src/client/gfx/grasp.ts';
export type { P3 } from '../../src/client/gfx/grasp.ts';
export interface Seat { item: number; rod?: number; side: 1 | -1; mode: 'wrap' | 'pinch' | 'flat' | 'open' | 'hook'; /** Where the palm touches (wrap, flat) or what the finger tips meet at (pinch). */ at: P3; /** Which way the fingers point, and the palm faces. */ f: P3; p: P3; /** The hand goes along with this part. */ on?: string; /** And nothing else is in the way: the last bit is pushed home with open fingers. */ alone?: boolean; /** Works a trigger. */ trigger?: boolean; /** This hand closes over the right one. */ over?: string; /** How thick a pinched thing is. */ thick?: number; /** For `hook`: the last bone of the forefinger goes through a ring, pointing this way, its middle at `at`. */ through?: P3 }
export type Seats = Record<string, Seat>;
export const R = 'Socket_RightHand_', L = 'Socket_LeftHand_', KNOB: P3 = [-.059, -.034, 0];
