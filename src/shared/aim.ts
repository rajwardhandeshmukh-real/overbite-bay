// Which thing the crosshair is on. Shared so the on-screen prompt always matches what E will do.
import { EK, FS } from './content.ts';
import { lookDir, type V3 } from './math.ts';
import type { Spot } from './level.ts';
export interface Aimable { id: number; kind: number; sub: number; flags: number; x: number; y: number; z: number; r?: number }
export const REACH = 2.9;
export function pickTarget(eye: V3, yaw: number, pitch: number, ents: readonly Aimable[], spots: readonly Spot[], fs: number): { ent?: Aimable; spot?: Spot } | null {
  if (fs >= FS.fly) return null;
  const d = lookDir(yaw, pitch); let best: { ent?: Aimable; spot?: Spot } | null = null, bs = .1;
  const score = (x: number, y: number, z: number, r: number, reach: number) => {
    const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z, l = Math.hypot(dx, dy, dz); if (l > reach + r) return -1;
    const c = (dx * d.x + dy * d.y + dz * d.z) / Math.max(l, .01), need = l < 1.7 + r ? .45 : .8; return c < need ? -1 : c * 2 - l * .35;
  };
  for (const e of ents) { if (e.kind !== EK.fish && e.kind !== EK.prop) continue; const s = score(e.x, e.y, e.z, e.r ?? .35, REACH) + (e.kind === EK.fish ? .35 : 0); if (s > bs) { bs = s; best = { ent: e }; } }
  for (const p of spots) { if (p.id === 'pot') continue; const s = score(p.x, p.y, p.z, .4, p.r + .6); if (s > bs) { bs = s; best = { spot: p }; } }
  return best;
}
