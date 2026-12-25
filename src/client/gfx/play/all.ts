// How every item is played, by its number: 0 the rod, then the weapons.
import { flare } from './flare.ts';
import { grenade } from './grenade.ts';
import type { Play } from './kind.ts';
import { machete } from './machete.ts';
import { rifle } from './rifle.ts';
import { rod } from './rod.ts';
import { shotgun } from './shotgun.ts';
import { smg } from './smg.ts';
export const PLAY: readonly Play[] = [rod, machete, flare, smg, shotgun, rifle, grenade];
