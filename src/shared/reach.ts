// What a shot touches and what a hand can reach. The host and the on-screen prompt both use this, so the prompt never lies.
import { AI, EF, EK, NPCS, PROP, SPECIES } from './content.ts';
import { clamp, lookDir, qrot, type Q4, type V3 } from './math.ts';
import { blocked, EYE } from './move.ts';
import { bodyH, type Level } from './terrain.ts';

/** Loose things: half width, half height, half depth, mass, health, bounce. The same numbers shape the physics, the shots and the reach. */
export interface PropShape { k: 'ball' | 'box' | 'cyl'; hx: number; hy: number; hz: number; m: number; hp: number; bounce: number; parts?: Part[] }
/** Middle, then half sizes, of one box of a thing that is not a plain block. */
type Part = [number, number, number, number, number, number];
const P = (k: PropShape['k'], hx: number, hy: number, hz: number, m: number, hp: number, bounce: number): PropShape => ({ k, hx, hy, hz, m, hp, bounce });
export const PROPS: Record<number, PropShape> = {
  [PROP.crate]: P('box', .42, .41, .42, 9, 60, .1), [PROP.barrel]: P('cyl', .37, .5, .37, 12, 22, .15), [PROP.ball]: P('ball', .42, .42, .42, 1.2, 999, .86), [PROP.cooler]: P('box', .41, .28, .27, 7, 999, .15),
  [PROP.steak]: P('box', .24, .06, .14, 1.5, 999, .1), [PROP.burnt]: P('box', .24, .06, .14, 1, 999, .1), [PROP.chair]: { ...P('box', .27, .46, .28, 4, 999, .2), parts: [[0, -.2, .01, .27, .26, .22], [0, .26, -.26, .27, .22, .08]] }, [PROP.tooth]: P('box', .19, .22, .19, 6, 999, .4),
};
/** Enough of a loose thing or a fish to test against; both the host's own and the ones sent to players fit. */
export interface Thing { kind: number; sub: number; size: number; flags: number; x: number; y: number; z: number; q: Q4 }

const inv = (q: Q4): Q4 => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w }), Z = { x: 0, y: 0, z: 1 };
/** Distance along a ray to a box or an upright cylinder at the origin, or null. Starting inside counts as touching at once. */
function solid(o: V3, d: V3, hx: number, hy: number, hz: number, round: boolean): number | null {
  let a = 0, b = Infinity; const slab = (p: number, v: number, h: number) => { if (Math.abs(v) < 1e-9) { if (Math.abs(p) > h) b = -1; return; } const t = (-h - p) / v, u = (h - p) / v; a = Math.max(a, Math.min(t, u)); b = Math.min(b, Math.max(t, u)); };
  slab(o.y, d.y, hy); if (!round) { slab(o.x, d.x, hx); slab(o.z, d.z, hz); } else { const A = d.x * d.x + d.z * d.z, B = o.x * d.x + o.z * d.z, C = o.x * o.x + o.z * o.z - hx * hx; if (A < 1e-9) { if (C > 0) b = -1; } else { const D = B * B - A * C; if (D < 0) b = -1; else { const s = Math.sqrt(D); a = Math.max(a, (-B - s) / A); b = Math.min(b, (-B + s) / A); } } }
  return a <= b ? a : null;
}
/** Distance along a ray to a rounded stick from c - f*h to c + f*h, or null. */
function stick(o: V3, d: V3, c: V3, f: V3, h: number, r: number): number | null {
  const x = o.x - c.x, y = o.y - c.y, z = o.z - c.z, df = d.x * f.x + d.y * f.y + d.z * f.z, od = x * d.x + y * d.y + z * d.z, of = x * f.x + y * f.y + z * f.z, k = 1 - df * df;
  let s = k > 1e-6 ? clamp((of - df * od) / k, -h, h) : 0, t = Math.max(0, s * df - od); s = clamp(of + t * df, -h, h); t = Math.max(0, s * df - od);
  const q = (x + d.x * t - f.x * s) ** 2 + (y + d.y * t - f.y * s) ** 2 + (z + d.z * t - f.z * s) ** 2; return q > r * r ? null : Math.max(0, t - Math.sqrt(r * r - q));
}
/** Where a ray first touches a thing whose middle is at `c`, with `pad` metres of forgiveness; null if it misses. */
export function touch(o: V3, d: V3, e: Thing, c: V3 = e, pad = 0): number | null {
  if (e.kind === EK.fish) { const S = SPECIES[e.sub]!, r = S.r * e.size; return stick(o, d, c, qrot(e.q, Z), Math.max(0, S.len * e.size / 2 - r), r + pad); }
  const s = PROPS[e.sub]; if (!s) return null; if (s.k === 'ball') return stick(o, d, c, Z, 0, s.hx + pad); const q = inv(e.q), O = qrot(q, { x: o.x - c.x, y: o.y - c.y, z: o.z - c.z }), D = qrot(q, d); if (!s.parts) return solid(O, D, s.hx + pad, s.hy + pad, s.hz + pad, s.k === 'cyl');
  let near: number | null = null; for (const [x, y, z, hx, hy, hz] of s.parts) { const t = solid({ x: O.x - x, y: O.y - y, z: O.z - z }, D, hx + pad, hy + pad, hz + pad, false); if (t !== null && (near === null || t < near)) near = t; } return near;
}
/** Did it land on the front quarter of a fish whose middle is at `c`? */
export const headAt = (e: Thing, c: V3, at: V3): boolean => { const f = qrot(e.q, Z); return (at.x - c.x) * f.x + (at.y - c.y) * f.y + (at.z - c.z) * f.z > SPECIES[e.sub]!.len * e.size * .25; };
/** Nothing solid between your eyes and a spot `t` metres along your gaze. */
const clear = (L: Level, o: V3, d: V3, t: number, step = .08) => { for (let s = .3; s < t - .04; s += step) if (blocked(L, o.x + d.x * s, o.y + d.y * s, o.z + d.z * s)) return false; return true; };

/** Could you see that spot from here? Stops half a metre short of it, so that a person does not hide their own face. */
export const inSight = (L: Level, o: V3, p: V3) => { const x = p.x - o.x, y = p.y - o.y, z = p.z - o.z, l = Math.hypot(x, y, z) || 1; return clear(L, o, { x: x / l, y: y / l, z: z / l }, l - .5, .16); };

/** An arm and a lean, from the eyes to the near side of the thing. */
export const ARM = 2.1; const PAD = .15, TALK = 2.6, STOOP = .75;
/** Loose things and fish that have stopped fighting. Light ones cannot be taken out of somebody's hands, heavy ones can be shared. */
export const canHold = (e: Thing) => e.kind === EK.prop ? !(e.flags & EF.held) : e.kind === EK.fish && ((e.flags & EF.dead) !== 0 || SPECIES[e.sub]!.ai === AI.flop) && !(e.flags & EF.held && SPECIES[e.sub]!.mass * e.size * e.size < 26);
export type Aim<T> = { e: T; spot: null } | { e: null; spot: { npc: number; id: string } };
/** The one thing E would act on: what the crosshair is on, or failing that what it only just misses. */
export function aimed<T extends Thing>(L: Level, m: V3, yaw: number, pitch: number, list: Iterable<T>, at: (e: T) => V3 = e => e): Aim<T> | null {
  const o = { x: m.x, y: m.y + EYE, z: m.z }, d = lookDir(yaw, pitch); let best: Aim<T> | null = null, cost = Infinity;
  /* Downhill the ground is further from your eyes, but you bend down for it: what lies a little below your feet is as near as something 20 cm high on the flat. */ const bent = (t: number) => { const y = EYE + d.y * t; return y < .2 && y > -STOOP && Math.hypot(d.x * t, EYE - .2, d.z * t) <= ARM; };
  // Anything squarely under the crosshair comes before anything beside it. Buildings come after small things, so that you can pick a fish off the grill.
  const offer = (a: Aim<T>, hit: (pad: number) => number | null, max: number, building = false, stoop = false) => { let low = stoop; for (const pad of [0, PAD]) { const t = hit(pad); if (t === null || t > max && !(low && bent(t))) continue; const c = pad ? 3 + t : building ? 2.95 : t; if (c >= cost) return; if (clear(L, o, d, t)) { cost = c; best = a; return; } if (t <= max) return; low = false; /* no stooping past an edge, but a near miss at arm's length still counts */ } };
  for (const e of list) if (canHold(e)) offer({ e, spot: null }, pad => touch(o, d, e, at(e), pad), ARM, false, true);
  for (const n of L.npcs) if (NPCS[n.i]!.role !== 'shop') offer({ e: null, spot: { npc: n.i, id: 'npc' + n.i } }, pad => solid({ x: o.x - n.x, y: o.y - n.y - bodyH(n.i) / 2, z: o.z - n.z }, d, .36 + pad, bodyH(n.i) / 2 + pad, .36 + pad, true), TALK);
  for (const s of L.spots) { const b = s.box; if (!b) continue; const c = Math.cos(b.yaw), q = Math.sin(b.yaw), x = o.x - b.x, z = o.z - b.z; offer({ e: null, spot: { npc: -1, id: s.id } }, pad => solid({ x: c * x - q * z, y: o.y - b.y, z: q * x + c * z }, { x: c * d.x - q * d.z, y: d.y, z: q * d.x + c * d.z }, b.hx + pad, b.hy + pad, b.hz + pad, false), s.id === 'boat' ? 4 : TALK, true); }
  return best;
}
/** The cooked fish you would take off the grill. One in somebody's hands is theirs. */
export function onGrill<T extends Thing>(L: Level, list: Iterable<T>): T | null { const g = L.structs.find(s => s.t === 'grill'); let b: T | null = null, bd = 1.3; if (g) for (const e of list) if (e.kind === EK.prop && e.sub === PROP.steak && canHold(e)) { const d = Math.hypot(e.x - g.x, e.z - g.z); if (d < bd) { bd = d; b = e; } } return b; }
/** Half the width of a thing as seen by somebody facing `yaw`. */
export function spanAcross(e: Thing, yaw: number): number { const rx = Math.cos(yaw), rz = -Math.sin(yaw); if (e.kind === EK.fish) { const S = SPECIES[e.sub]!, f = qrot(e.q, Z), r = S.r * e.size; return r + Math.abs(f.x * rx + f.z * rz) * Math.max(0, S.len * e.size / 2 - r); } const s = PROPS[e.sub]; if (!s) return .2; if (s.k !== 'box') return s.hx; const a = qrot(e.q, { x: 1, y: 0, z: 0 }), b = qrot(e.q, Z); return Math.abs(a.x * rx + a.z * rz) * s.hx + Math.abs(b.x * rx + b.z * rz) * s.hz; }
/** Close enough to the grill to lay a fish on it. */
export const atGrill = (L: Level, m: V3) => { const g = L.structs.find(s => s.t === 'grill'); return !!g && Math.hypot(m.x - g.x, m.z - g.z) < 2.4; };
/** The nearest point of a fish's back to a place, so that long fish are not treated as big balls. */
export const nearestOn = (e: Thing, c: V3, p: V3): V3 => { if (e.kind !== EK.fish) return c; const S = SPECIES[e.sub]!, h = Math.max(0, S.len * e.size / 2 - S.r * e.size), f = qrot(e.q, Z), s = clamp((p.x - c.x) * f.x + (p.y - c.y) * f.y + (p.z - c.z) * f.z, -h, h); return { x: c.x + f.x * s, y: c.y + f.y * s, z: c.z + f.z * s }; };
