// Player movement. A pure function of state, input and island, run identically by the
// host and by the predicting client.
import { BT, DT, GRAV } from './content.ts';
import { clamp, lookDir, type V3 } from './math.ts';
import { EDGE, groundAt, near, slopeAt, waveAt, type Level, type Prim } from './terrain.ts';

/** mz is -1 for forward, +1 for back. `vt` is the moment (host tick, low 16 bits) the player was looking at. */
export interface Input { seq: number; buttons: number; mx: number; mz: number; yaw: number; pitch: number; slot: number; vt: number }
export interface MoveState {
  x: number; y: number; z: number; vx: number; vy: number; vz: number; ground: boolean; swim: boolean; held: number;
  coyote: number; jumpBuf: number; stumble: number; mul: number; air: number; t: number;
}
export const newMove = (x: number, y: number, z: number): MoveState => ({ x, y, z, vx: 0, vy: 0, vz: 0, ground: false, swim: false, held: 0, coyote: 0, jumpBuf: 0, stumble: 0, mul: 1, air: 0, t: 0 });
export const P_RADIUS = .35, P_HEIGHT = 1.72, EYE = 1.52, STEP = .48;
const WALK = 5, RUN = 8, JUMP = 7, STEEP = 1.15;

/** Horizontal push needed to get a circle out of a solid, or null. */
function pushOut(p: Prim, x: number, z: number, r: number): { x: number; z: number } | null {
  if (p.k === 'cyl') { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), R = p.hx + r; if (d >= R) return null; return d < 1e-5 ? { x: R, z: 0 } : { x: dx / d * (R - d), z: dz / d * (R - d) }; }
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw), wx = x - p.x, wz = z - p.z, lx = c * wx - s * wz, lz = s * wx + c * wz, qx = clamp(lx, -p.hx, p.hx), qz = clamp(lz, -p.hz, p.hz);
  let ox = lx - qx, oz = lz - qz; const d = Math.hypot(ox, oz); if (d >= r) return null;
  if (d > 1e-5) { const k = (r - d) / d; ox *= k; oz *= k; }
  else { const px = p.hx - Math.abs(lx), pz = p.hz - Math.abs(lz); if (px < pz) { ox = (px + r) * Math.sign(lx || 1); oz = 0; } else { ox = 0; oz = (pz + r) * Math.sign(lz || 1); } }
  return { x: c * ox + s * oz, z: -s * ox + c * oz };
}
/** Highest place to stand at or below `maxY` under a circle: ground or the top of something solid. */
export function floorAt(L: Level, x: number, z: number, r: number, maxY: number): number {
  let best = groundAt(L, x, z); for (const p of near(L, x, z)) { const top = p.y + p.hy; if (top <= maxY && top > best && pushOut(p, x, z, r)) best = top; } return best;
}
/** True if a point is inside something solid or under the ground. */
export function blocked(L: Level, x: number, y: number, z: number, r = 0): boolean { if (y < groundAt(L, x, z)) return true; for (const p of near(L, x, z)) if (y < p.y + p.hy + r && y > p.y - p.hy - r && pushOut(p, x, z, Math.max(r, .001))) return true; return false; }

export function stepMove(m: MoveState, inp: Input, L: Level): void {
  const dt = DT, stun = m.stumble > 0; m.t += dt; if (stun) m.stumble = Math.max(0, m.stumble - dt);
  const jumpDown = (inp.buttons & BT.jump) !== 0; m.jumpBuf = jumpDown && !m.held ? .13 : Math.max(0, m.jumpBuf - dt); m.held = jumpDown ? 1 : 0; m.coyote = m.ground ? .1 : Math.max(0, m.coyote - dt);
  let ix = clamp(inp.mx, -1, 1), iz = clamp(inp.mz, -1, 1); const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
  const gy = groundAt(L, m.x, m.z), sea = waveAt(L.isle, m.x, m.z, m.t, gy); m.swim = sea - gy > 1.15 && m.y < sea - 1.0 && !m.ground;
  const wade = m.ground ? clamp((sea - m.y) / 1.2, 0, 1) : 0, sprint = (inp.buttons & BT.sprint) !== 0 && iz < -.1;
  const sp = (m.swim ? sprint ? 4.8 : 3.4 : (sprint ? RUN : WALK) * (1 - wade * .45)) * clamp(m.mul, 0, 1.6) * (stun ? .12 : 1), s = Math.sin(inp.yaw), c = Math.cos(inp.yaw);
  let tx = (ix * c + iz * s) * sp, tz = (-ix * s + iz * c) * sp;
  const R = Math.hypot(m.x, m.z); if (R > EDGE - 6) { const k = clamp((R - EDGE + 6) / 6, 0, 1.4) * 5.2; tx -= m.x / R * k; tz -= m.z / R * k; } // the current brings you back
  const acc = (m.swim ? 14 : m.ground ? stun ? 6 : 58 : stun ? 2 : 16) * dt, dx = tx - m.vx, dz = tz - m.vz, dl = Math.hypot(dx, dz); if (dl > acc) { m.vx += dx / dl * acc; m.vz += dz / dl * acc; } else { m.vx = tx; m.vz = tz; }
  if (m.swim) { const want = sea - 1.22; m.vy += ((want - m.y) * 26 - m.vy * 6) * dt; m.vy = Math.max(m.vy, -7); if (m.jumpBuf > 0 && m.y > want - .35) { m.vy = 5.6; m.jumpBuf = 0; } }
  else { m.vy -= GRAV * dt; if (m.jumpBuf > 0 && m.coyote > 0 && !stun) { m.vy = JUMP * (1 - wade * .25); m.ground = false; m.coyote = 0; m.jumpBuf = 0; } if (m.vy > 3 && !jumpDown && !stun && m.vy < JUMP) m.vy -= GRAV * dt * .8; }
  m.vy = clamp(m.vy, -32, 26); m.vx = clamp(m.vx, -28, 28); m.vz = clamp(m.vz, -28, 28);
  if (m.ground) { const g = slopeAt(L, m.x, m.z), k = Math.hypot(g.x, g.z); if (k > (m.y < 2 ? 3 : STEEP) && Math.abs(m.y - gy) < .1) { const nx = g.x / k, nz = g.z / k, up = m.vx * nx + m.vz * nz; if (up > -3.5) { m.vx -= nx * (up + 3.5); m.vz -= nz * (up + 3.5); } } } // too steep to climb: slide. Banks beside the water can always be climbed
  const steps = Math.max(1, Math.ceil(Math.hypot(m.vx, m.vz) * dt / .18)), h = dt / steps;
  for (let i = 0; i < steps; i++) {
    m.x += m.vx * h; m.z += m.vz * h;
    for (const p of near(L, m.x, m.z)) {
      const top = p.y + p.hy, bot = p.y - p.hy; if (top <= m.y + (m.ground || m.swim ? STEP : .14) || bot >= m.y + P_HEIGHT) continue;
      const o = pushOut(p, m.x, m.z, P_RADIUS); if (!o) continue; m.x += o.x; m.z += o.z;
      const ol = Math.hypot(o.x, o.z); if (ol > 1e-6) { const nx = o.x / ol, nz = o.z / ol, vn = m.vx * nx + m.vz * nz; if (vn < 0) { m.vx -= nx * vn; m.vz -= nz * vn; } }
    }
  }
  const oldY = m.y; m.y += m.vy * dt; const g1 = groundAt(L, m.x, m.z);
  if (m.vy > 0) { for (const p of near(L, m.x, m.z)) { const bot = p.y - p.hy; if (bot >= oldY + P_HEIGHT - .06 && bot < m.y + P_HEIGHT && pushOut(p, m.x, m.z, P_RADIUS * .8)) { m.y = bot - P_HEIGHT; m.vy = 0; } } if (m.y < g1) m.y = g1; m.ground = false; }
  else { const f = floorAt(L, m.x, m.z, P_RADIUS * .7, oldY + (m.ground || m.swim ? STEP : .14)); if (m.y <= f || (m.ground && m.y - f < .42 && m.vy > -4)) { m.y = f; m.vy = 0; m.ground = true; } else m.ground = false; }
  m.air = m.ground || m.swim ? 0 : m.air + dt;
}
/** The person or place in front of you that E would act on, and how squarely you are looking at it (1 = dead on). */
export function lookSpot(L: Level, m: V3, yaw: number, pitch: number): { npc: number; id: string; dot: number } | null {
  const f = lookDir(yaw, 0), d = lookDir(yaw, pitch), aim = (x: number, y: number, z: number) => { let b = -1; for (const h of [.6, 1.2, 1.7]) { const dx = x - m.x, dy = y + h - m.y - EYE, dz = z - m.z; b = Math.max(b, (dx * d.x + dy * d.y + dz * d.z) / Math.max(.2, Math.hypot(dx, dy, dz))); } return b; };
  const facing = (x: number, z: number, r: number) => { const dx = x - m.x, dz = z - m.z, l = Math.hypot(dx, dz); return l < r && (l < 1 || (dx * f.x + dz * f.z) / l > .3); };
  for (const n of L.npcs) if (facing(n.x, n.z, 3.2)) return { npc: n.i, id: 'npc' + n.i, dot: aim(n.x, n.y, n.z) }; for (const s of L.spots) if (facing(s.x, s.z, s.r + 1)) return { npc: -1, id: s.id, dot: aim(s.x, s.y, s.z) }; return null;
}
/** Looking at a person or a machine beats something lying about near it; the scale and grill never do, you pick fish off those. */
export const spotWins = (s: { id: string; dot: number } | null, item: number) => !!s && s.id !== 'scale' && s.id !== 'grill' && s.dot > item + .02;
