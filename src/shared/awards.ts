// Achievements. Each one is a number to reach, read from the save and from what just happened, so the list can also show how far along you are.
import { DENTURES, FX, ISLES, SPECIES, STYLE, STYLES, TRICK, WEAPONS } from './content.ts';
import { unmask, worth } from './tricks.ts';
import type { Meta } from '../net/protocol.ts';
import type { SaveData } from './save.ts';

export type Pin = 'fish' | 'case' | 'coin' | 'flame' | 'wave' | 'wing' | 'scale' | 'star' | 'tooth' | 'book' | 'crown' | 'slot' | 'shout' | 'plaster' | 'boat' | 'heart';
export interface Award { id: string; name: string; text: string; pin: Pin; n: number; of: (s: SaveData, m: Meta | null) => number }
const bits = (n: number) => { let k = 0; for (; n; n &= n - 1) k++; return k; }, trick = (k: number) => (s: SaveData) => s.tally.styles >> k & 1, kinds = (s: SaveData) => s.guide.filter(e => e.c > 0).length, sum = (l: readonly number[]) => l.reduce((a, b) => a + b, 0);
/** Crates found on each island, and giants beaten: whichever is further, this crew or your own save. */
const crates = (s: SaveData, m: Meta | null) => ISLES.map((_, i) => Math.max(bits(m?.dentures[i] ?? 0), bits(s.run?.dentures[i] ?? 0))), beaten = (k: number) => (s: SaveData, m: Meta | null) => Math.max(m?.beaten[k] ?? 0, s.run?.beaten[k] ?? 0);
export const AWARDS: readonly Award[] = [
  { id: 'catch1', name: 'First claim', text: 'Land a fish', pin: 'fish', n: 1, of: kinds },
  { id: 'kill1', name: 'File closed', text: 'Finish off a fish', pin: 'case', n: 1, of: s => s.tally.kill },
  { id: 'sell1', name: 'Paid by weight', text: 'Sell a fish. Anywhere that will take it', pin: 'scale', n: 1, of: s => s.tally.sell },
  { id: 'eat1', name: 'Destroying the evidence', text: 'Grill a fish and eat it', pin: 'flame', n: 1, of: s => s.tally.eat },
  { id: 'air', name: 'Died in transit', text: 'Finish off a fish while it is in the air', pin: 'wing', n: 1, of: trick(STYLE.air) },
  { id: 'home', name: 'Out of the park', text: 'Finish off a fish with a home run swing', pin: 'case', n: 1, of: trick(STYLE.home) },
  { id: 'dunk', name: 'Nothing but scale', text: 'Throw a fish onto the big scale from five steps away', pin: 'scale', n: 1, of: trick(STYLE.dunk) },
  { id: 'wet', name: 'No swimming out of it', text: 'Finish off a fish in the water', pin: 'wave', n: 1, of: s => s.tally.wet },
  { id: 'gold', name: 'Gold standard', text: 'Land a gold-toothed fish', pin: 'tooth', n: 1, of: s => sum(s.guide.map(e => e.g)) },
  { id: 'kinds5', name: 'Known associates', text: 'Land five kinds of fish', pin: 'book', n: 5, of: kinds },
  { id: 'kinds15', name: 'Everyone is a suspect', text: 'Land every kind of fish', pin: 'book', n: SPECIES.length, of: kinds },
  { id: 'kill100', name: 'Company culture', text: 'Finish off a hundred fish', pin: 'fish', n: 100, of: s => s.tally.kill },
  { id: 'styles', name: 'Unnecessary force', text: 'Earn fifteen different kill bonuses', pin: 'star', n: 15, of: s => bits(s.tally.styles) },
  { id: 'wow', name: 'Overqualified', text: `Finish one fish for ${['', '', '', '', '', 'five'][TRICK.wow]} times its price or more`, pin: 'star', n: 1, of: s => Number(s.tally.combo >= TRICK.wow * 100) },
  { id: 'top', name: 'Big ticket', text: 'Sell one fish for $500 or more', pin: 'coin', n: 500, of: s => s.tally.top },
  { id: 'rich', name: 'Retirement plan', text: 'Have $5,000 at once', pin: 'coin', n: 5000, of: (s, m) => Math.max(m?.coins ?? 0, s.run?.coins ?? 0) },
  { id: 'arms', name: 'Reasonable force', text: 'Own every weapon', pin: 'star', n: WEAPONS.length, of: (s, m) => Math.max(...[m?.weapons, s.run?.weapons].map(l => (l ?? []).filter(Boolean).length)) },
  { id: 'crates', name: 'Full set', text: 'Find all eight denture crates on one island', pin: 'tooth', n: DENTURES, of: (s, m) => Math.max(...crates(s, m)) },
  { id: 'crates24', name: 'You have a problem', text: 'Find every denture crate on every island', pin: 'tooth', n: DENTURES * ISLES.length, of: (s, m) => sum(crates(s, m)) },
  { id: 'boss0', name: 'Eviction served', text: `Beat ${ISLES[0]!.boss}`, pin: 'crown', n: 1, of: beaten(0) },
  { id: 'boss1', name: 'A short goodbye', text: `Beat ${ISLES[1]!.boss}`, pin: 'crown', n: 1, of: beaten(1) },
  { id: 'boss2', name: 'Claim settled', text: `Beat ${ISLES[2]!.boss}`, pin: 'crown', n: 1, of: (s, m) => Math.max(s.wins, beaten(2)(s, m)) },
  { id: 'spin', name: 'Against all advice', text: 'Win on the slot machine', pin: 'slot', n: 1, of: s => s.tally.spin },
  { id: 'scare', name: 'Workplace complaint', text: 'Frighten an islander', pin: 'shout', n: 1, of: s => s.tally.scare },
  { id: 'down', name: 'Unpaid leave', text: 'Get knocked flat', pin: 'plaster', n: 1, of: s => s.tally.down },
  { id: 'crew', name: 'Shared liability', text: 'Share a shift with a friend', pin: 'boat', n: 1, of: s => s.tally.crew },
  { id: 'revive', name: 'Colleague of the month', text: 'Pull a friend back onto their flippers', pin: 'heart', n: 1, of: s => s.tally.revive },
];
/** What is counted for you personally. `styles` is one bit per kind of trick, `top` the best single sale, `combo` the best kill, in hundredths. */
export const TALLY = { kill: 0, sell: 0, eat: 0, wet: 0, styles: 0, top: 0, spin: 0, scare: 0, down: 0, crew: 0, revive: 0, combo: 0 };
export type Tally = typeof TALLY;

export class Awards {
  private save: () => SaveData; private tell: (a: Award) => void; private m: Meta | null = null; private raw: Meta | null = null;
  constructor(save: () => SaveData, tell: (a: Award) => void) { this.save = save; this.tell = tell; }
  /** Something happened in the world. `ground` is how high the ground is there: below zero is sea. Returns whether the counts changed. */
  fx(f: readonly number[], me: number, ground: number): boolean {
    const [code, , y = 0, , a = 0, b = 0, c = 0] = f, t = this.save().tally, up = (k: keyof Tally) => { t[k]++; };
    if (code === FX.kill && c === me) { up('kill'); if (ground < -.3 && y < .8) up('wet'); } else if (code === FX.style && b === me && STYLES[a]) t.styles |= 1 << a; else if (code === FX.tricks && b === me) { t.styles |= a; t.combo = Math.max(t.combo, Math.round(worth(unmask(a)) * 100)); } else if (code === FX.sell && c === me && b > 0) { up('sell'); t.top = Math.max(t.top, Math.round(a)); } else if (code === FX.eat && a === me) up('eat'); else if (code === FX.win && b === me) up('spin'); else if (code === FX.scare && c === me && b < 4) up('scare'); else if (code === FX.down && a === me) up('down'); else if (code === FX.revive && b === me && a !== me) up('revive'); else return false;
    this.check(); return true;
  }
  /** What a crew had before you came does not count as yours, only what goes up while you are there. `first` starts a new session. */
  meta(m: Meta, me: number, first = false) {
    const p = first ? null : this.raw, o = first || !this.m ? { ...m, coins: 0, weapons: [], dentures: m.dentures.map(() => 0), beaten: m.beaten.map(() => 0) } : this.m, own = (l: readonly boolean[]) => l.filter(Boolean).length, up = (k: 'dentures' | 'beaten') => m[k].map((v, i) => p && v > (p[k][i] ?? 0) ? v : o[k][i] ?? 0);
    this.m = { ...m, coins: p && m.coins > p.coins ? m.coins : o.coins, weapons: p && own(m.weapons) > own(p.weapons) ? m.weapons : o.weapons, dentures: up('dentures'), beaten: up('beaten') }; this.raw = m; if (m.players.some(p => p.on && p.id === me) && m.players.some(p => p.on && p.id !== me)) this.save().tally.crew ||= 1; this.check();
  }
  progress(id: string) { const a = AWARDS.find(o => o.id === id); return a ? Math.min(a.n, a.of(this.save(), this.m)) : 0; }
  has(id: string) { return this.save().awards.includes(id); }
  /** Hand out whatever has been earned and not yet given. */
  check() { const s = this.save(); for (const a of AWARDS) if (!s.awards.includes(a.id) && a.of(s, this.m) >= a.n) { s.awards.push(a.id); this.tell(a); } }
}
