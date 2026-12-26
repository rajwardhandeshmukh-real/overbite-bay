// What is written on the tag when you look something over.
import { pellets, PROP, RODS, SPECIES, upgDmg, UPG_MAX, WEAPONS } from '../shared/content.ts';
import { fishPrice } from '../sim/director.ts';
export interface About { title: string; note: string; gold: boolean; rows: [string, string][]; price: string }
const usd = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
export function about(o: { sp: number; size: number; gold: boolean; dead: boolean; mult: number }): About {
  const S = SPECIES[o.sp]!, kg = S.mass * o.size * o.size, big = o.size > 1.25 ? 'A big one of its kind' : o.size < .85 ? 'A small one of its kind' : 'An ordinary one of its kind', rows: [string, string][] = [['Weight', `${kg.toFixed(kg < 10 ? 1 : 0)} kg`], ['Length', `${(S.len * o.size).toFixed(2)} m`], ['Asking price', usd(fishPrice(o.sp, o.size, o.gold, 1))]]; if (o.mult > 1.001) rows.push(['Kill bonuses', `${o.mult.toFixed(2)}x`]);
  return { title: S.name, gold: o.gold, note: !o.dead ? 'Still alive, and looking you over too' : o.gold ? 'Gold teeth: rare, and worth six times the usual' : big, rows, price: usd(fishPrice(o.sp, o.size, o.gold, o.mult)) };
}
export function aboutThing(o: { item: number; rod: number; lvl: number; ammo: number; spare?: number }): About {
  if (!o.item) { const R = RODS[o.rod] ?? RODS[0]!, x = (n: number) => `${n.toFixed(n % 1 ? 2 : 0)}x`; return { title: R.name, gold: o.rod === 3, note: R.blurb, rows: [['Casting distance', x(R.cast)], ['Line strength', x(R.line)], ['Reeling speed', x(R.reel)], ['Luck', x(R.luck)]], price: '' }; }
  const W = WEAPONS[o.item - 1]!, rows: [string, string][] = [['Damage', `${pellets(o.item - 1) > 1 ? `${pellets(o.item - 1)} x ` : ''}${Math.round(W.dmg * upgDmg(o.lvl))}`], ['Upgrades', `${o.lvl} of ${UPG_MAX}`]]; if (W.mag) rows.push(['Loaded', `${o.ammo} of ${W.mag}`]); if (W.box && o.spare !== undefined) rows.push(['In your bag', `${o.spare} of ${W.bag}`]); return { title: W.name, gold: false, note: W.blurb, rows, price: '' };
}
const NOTES: Record<number, [string, string]> = { [PROP.crate]: ['Crate', 'Somebody else\'s property, until recently'], [PROP.barrel]: ['Barrel', 'It says "do not shake". Now it says it upside down'], [PROP.ball]: ['Beach ball', 'Contains a summer from before all this'], [PROP.steak]: ['Grilled fish', 'Smells like ten new teeth'], [PROP.tooth]: ['Gold tooth', 'It came out of something much larger than you'] };
export const aboutProp = (sub: number, name: string): About => { const n = NOTES[sub]; return { title: n?.[0] ?? name[0]!.toUpperCase() + name.slice(1), note: n?.[1] ?? 'Worth nothing. It has character', gold: sub === PROP.tooth, rows: [], price: '' }; };
