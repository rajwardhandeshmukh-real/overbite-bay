// What is kept between sessions. Every field is checked when loaded; anything odd falls back to a safe value.
import { CREW, HATS, PAINTS, REGIONS, RODS, SPECIES, START_COINS, TOOLS, UPGRADES } from './content.ts';
import { cleanName, type Look } from '../net/protocol.ts';
export interface GuideEntry { c: number; s: number; g: number }
export interface RunSave { shift: number; coins: number; region: number; strikes: number; ups: boolean[]; tools: boolean[]; rods: boolean[]; endless: boolean; crewMax: number }
export interface SaveData { v: 1; look: Look; token: string; run: RunSave | null; guide: GuideEntry[]; tutorialDone: boolean; wins: number; best: number; gear: { rod: number; tools: number[] } }
export const newRun = (): RunSave => ({ shift: 0, coins: START_COINS, region: 0, strikes: 0, ups: UPGRADES.map(() => false), tools: TOOLS.map(t => t.price === 0), rods: RODS.map(r => r.price === 0), endless: false, crewMax: 1 });
export function newSave(token: string): SaveData { return { v: 1, look: { name: '', crew: 0, hat: 0, paint: 0 }, token, run: null, guide: SPECIES.map(() => ({ c: 0, s: 0, g: 0 })), tutorialDone: false, wins: 0, best: 0, gear: { rod: 0, tools: [0, 1, -1] } }; }
const I = (v: unknown, lo: number, hi: number, d: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : d;
const flags = (v: unknown, base: boolean[]) => base.map((b, i) => b || (Array.isArray(v) && v[i] === true));
const O = (v: unknown): Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
export function cleanRun(v: unknown): RunSave | null {
  if (v === null || typeof v !== 'object') return null; const r = O(v), n = newRun();
  return { shift: I(r.shift, 0, 999, 0), coins: I(r.coins, 0, 1e6, n.coins), region: I(r.region, 0, REGIONS.length - 1, 0), strikes: I(r.strikes, 0, 1, 0), ups: flags(r.ups, n.ups), tools: flags(r.tools, n.tools), rods: flags(r.rods, n.rods), endless: r.endless === true, crewMax: I(r.crewMax, 1, 4, 1) };
}
export function cleanSave(v: unknown, token: string): SaveData {
  const s = O(v), n = newSave(token), l = O(s.look), g = O(s.gear); if (s.v !== 1) return n;
  const guide = Array.isArray(s.guide) ? s.guide : [], tools = Array.isArray(g.tools) ? g.tools : n.gear.tools;
  return {
    v: 1, look: { name: l.name ? cleanName(l.name) : '', crew: I(l.crew, 0, CREW.length - 1, 0), hat: I(l.hat, 0, HATS.length - 1, 0), paint: I(l.paint, 0, PAINTS.length - 1, 0) },
    token: typeof s.token === 'string' && /^[a-z0-9-]{16,40}$/.test(s.token) ? s.token : token, run: cleanRun(s.run),
    guide: SPECIES.map((_, i) => { const e = O(guide[i]); return { c: I(e.c, 0, 1e6, 0), s: I(e.s, 0, 1e6, 0), g: I(e.g, 0, 1e6, 0) }; }),
    tutorialDone: s.tutorialDone === true, wins: I(s.wins, 0, 1e6, 0), best: I(s.best, 0, 1e7, 0),
    gear: { rod: I(g.rod, 0, RODS.length - 1, 0), tools: [0, 1, 2].map(i => I(tools[i], -1, TOOLS.length - 1, -1)) },
  };
}
