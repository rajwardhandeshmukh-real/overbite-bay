// Which bonuses a kill earns. All the rules in one place.
import { EF, STYLE, TRICK, upgDmg, W, WEAPONS } from '../shared/content.ts';
import { floorAt } from '../shared/move.ts';
import type { Ent, Player, World } from './world.ts';

/** How the trigger was pulled. Flares and bombs carry it with them until they land. */
export interface Shot { w: number; air: boolean; spin: boolean; ads: boolean; quick: boolean; last: boolean }
/** What else is known about the blow that did it. `far` is metres from the eye, for bullets only. */
export interface Blow { shot?: Shot | null; far?: number; head?: boolean; blast?: boolean; styles?: number[] }
/** `last`: nothing left in the magazine after this one. */
export const shotOf = (w: World, p: Player, id: number, last: boolean): Shot => ({ w: id, last, air: p.mv.air > TRICK.air, spin: w.tick <= p.spunT, ads: p.aiming, quick: p.aiming && w.tick - p.aimT <= TRICK.quick * 60 });
/** What one pull of the trigger can do, for the weapons that count as far too much. */
const power = (w: World, id: number) => id === W.shred || id === W.harpoon || id === W.fizz ? WEAPONS[id]!.dmg * (id === W.shred ? 9 : 1) * upgDmg(w.levels[id]!) : 0;

/** `n`: how many this one blow finished. `run`: which one this is for the player, in quick succession. `full`: it had not been touched. */
export function badges(w: World, e: Ent, p: Player, b: Blow, n: number, run: number, full: boolean): number[] {
  const S = STYLE, l = [...b.styles ?? []], s = b.shot, gun = !!s && s.w !== W.case && s.w !== W.fizz && !b.blast, F = e.fish!, h = e.y - e.r - floorAt(w.level, e.x, e.z, .1, e.y), it = e.air > .22 && h > .5, me = !!s?.air || p.mv.air > TRICK.air, far = b.far ?? 0;
  if (it) l.push(S.air); if (me) l.push(S.jump); if (it && me) l.push(S.dogfight); if (s ? s.spin : w.tick <= p.spunT) l.push(S.spin); if (b.blast) l.push(S.boom); if (s?.w === W.case) l.push(S.melee);
  if (gun) { if (b.head) l.push(S.head); if (far > TRICK.far) l.push(S.long); if (b.far !== undefined && far < TRICK.close) l.push(S.close); /* a bounced one does not know how far it came */ if (s.quick) l.push(S.quick); else if (!s.ads && far > TRICK.hip) l.push(S.noscope); } else if (b.head && s?.w === W.case) l.push(S.head);
  if (s?.last) l.push(S.last); if (full && !b.blast) l.push(S.one); if (s && power(w, s.w) >= e.max * 2) l.push(S.over); if (e.flags & EF.gilded) l.push(S.rare); if (e.hitBy.some(i => i !== p.id)) l.push(S.steal); if (F.hits >= TRICK.hits || F.first && w.tick - F.first > TRICK.long * 60) l.push(S.finally);
  if (n > 1) l.push(S.multi); if (run > 1) l.push(run > 4 ? S.penta : run === 4 ? S.quadra : run === 3 ? S.triple : S.double); const all = [...new Set(l)]; if (all.length >= TRICK.combo) all.push(S.combo); return all;
}
