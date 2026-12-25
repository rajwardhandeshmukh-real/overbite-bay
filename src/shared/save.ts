// What is kept between sessions. Every field is checked when loaded; anything odd falls back to a safe value.
import { HATS, ISLES, LURES, QUESTS, RODS, SHIRTS, SKINS, SPECIES, TIES, UPG_MAX, WEAPONS } from './content.ts';
import { cleanName, type Look } from '../net/protocol.ts';
import { AWARDS, TALLY, type Tally } from './awards.ts'; import { fullOf } from './reload.ts';
export interface GuideEntry { c: number; g: number; best: number }
export interface RunSave { coins: number; isle: number; open: number; quest: number; step: number; count: number; rods: boolean[]; lures: boolean[]; weapons: boolean[]; levels: number[]; dentures: number[]; beaten: number[]; earned: number; /** Work done towards a job nobody has given you yet: which one, and how much. */ early: { q: number; n: number }; /** All the rounds the host carries for each gun, in it and in the bag. */ rounds: number[] }
const ALL = WEAPONS.map(w => w.mag + w.bag), MOST = WEAPONS.map((w, i) => fullOf(i) + w.bag); /* one more fits in a gun with a chamber */
export interface SaveData { v: 2; look: Look; token: string; run: RunSave | null; guide: GuideEntry[]; gear: { rod: number; lure: number }; tricks: number; wins: number; hints: string[]; awards: string[]; tally: Tally }
export const newRun = (): RunSave => ({ coins: 0, isle: 0, open: 1, quest: 0, step: 0, count: 0, rods: RODS.map(r => r.price === 0), lures: LURES.map(r => r.price === 0), weapons: WEAPONS.map(w => w.price === 0), levels: WEAPONS.map(() => 0), dentures: ISLES.map(() => 0), beaten: ISLES.map(() => 0), earned: 0, early: { q: -1, n: 0 }, rounds: [...ALL] });
export const newLook = (): Look => ({ name: '', skin: 0, shirt: 0, tie: 0, hat: 0 });
export const newSave = (token: string): SaveData => ({ v: 2, look: newLook(), token, run: null, guide: SPECIES.map(() => ({ c: 0, g: 0, best: 0 })), gear: { rod: 0, lure: 0 }, tricks: 0, wins: 0, hints: [], awards: [], tally: { ...TALLY } });
/** What a player holds on arriving: what the host has saved, or what a guest was using in this same room a moment ago. */
export const gearOnJoin = (host: boolean, room: string, own: SaveData['gear'], last: { room: string; rod: number; lure: number } | null): SaveData['gear'] => !host && last?.room === room ? { rod: last.rod, lure: last.lure } : own;
const I = (v: unknown, lo: number, hi: number, d: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : d;
const flags = (v: unknown, base: boolean[]) => base.map((b, i) => b || (Array.isArray(v) && v[i] === true));
const ints = (v: unknown, n: number, hi: number) => Array.from({ length: n }, (_, i) => I(Array.isArray(v) ? v[i] : 0, 0, hi, 0));
const O = (v: unknown): Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
export function cleanRun(v: unknown): RunSave | null {
  if (v === null || typeof v !== 'object') return null; const r = O(v), n = newRun(), open = I(r.open, 1, ISLES.length, 1);
  return { coins: I(r.coins, 0, 1e8, 0), isle: I(r.isle, 0, open - 1, 0), open, quest: I(r.quest, 0, QUESTS.length, 0), step: I(r.step, 0, 2, 0), count: I(r.count, 0, 1e7, 0), rods: flags(r.rods, n.rods), lures: flags(r.lures, n.lures), weapons: flags(r.weapons, n.weapons), levels: ints(r.levels, WEAPONS.length, UPG_MAX), dentures: ints(r.dentures, ISLES.length, 255), beaten: ints(r.beaten, ISLES.length, 1e6), earned: I(r.earned, 0, 1e9, 0), early: { q: I(O(r.early).q, -1, QUESTS.length, -1), n: I(O(r.early).n, 0, 1e7, 0) }, rounds: ALL.map((n, i) => I(Array.isArray(r.rounds) ? r.rounds[i] : n, 0, MOST[i]!, n)) };
}
export function cleanLook(v: unknown): Look { const l = O(v); return { name: l.name ? cleanName(l.name) : '', skin: I(l.skin, 0, SKINS.length - 1, 0), shirt: I(l.shirt, 0, SHIRTS.length - 1, 0), tie: I(l.tie, 0, TIES.length - 1, 0), hat: I(l.hat, 0, HATS.length - 1, 0) }; }
export function cleanSave(v: unknown, token: string): SaveData {
  const s = O(v), n = newSave(token), g = O(s.gear); if (s.v !== 2) return n; const guide = Array.isArray(s.guide) ? s.guide : [];
  const run = cleanRun(s.run), tally = Object.fromEntries(Object.keys(TALLY).map(k => [k, I(O(s.tally)[k], 0, 1e9, 0)])) as Tally; if (!s.tally && run && run.earned > 0) tally.sell = 1; // from before achievements: no beginner, though nobody counted
  return { v: 2, look: cleanLook(s.look), token: typeof s.token === 'string' && /^[a-z0-9-]{16,40}$/.test(s.token) ? s.token : token, run, guide: SPECIES.map((_, i) => { const e = O(guide[i]); return { c: I(e.c, 0, 1e6, 0), g: I(e.g, 0, 1e6, 0), best: typeof e.best === 'number' && Number.isFinite(e.best) ? Math.min(3, Math.max(0, e.best)) : 0 }; }), gear: { rod: I(g.rod, 0, RODS.length - 1, 0), lure: I(g.lure, 0, LURES.length - 1, 0) }, tricks: I(s.tricks, 0, 1e7, 0), wins: I(s.wins, 0, 1e6, 0), hints: Array.isArray(s.hints) ? s.hints.filter((h): h is string => typeof h === 'string' && h.length < 24).slice(0, 60) : [],
    awards: Array.isArray(s.awards) ? AWARDS.map(a => a.id).filter(id => (s.awards as unknown[]).includes(id)) : [], tally };
}
