// Player movement. Pure function of state + input + level, run identically by the
// host and by the predicting client.
import { BT, DT } from './content.ts';
import { clamp } from './math.ts';
import type { Level, Prim } from './level.ts';

export interface Input { seq: number; buttons: number; mx: number; mz: number; yaw: number; pitch: number; slot: number }
export interface MoveState {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  ground: boolean; coyote: number; jumpBuf: number; held: number; // held = jump button was down last tick
  stumble: number; mul: number; slip: number; windX: number; windZ: number;
  pullX: number; pullY: number; pullZ: number; pullT: number;
}
export const newMove = (x: number, y: number, z: number): MoveState => ({ x, y, z, vx: 0, vy: 0, vz: 0, ground: false, coyote: 0, jumpBuf: 0, held: 0, stumble: 0, mul: 1, slip: 0, windX: 0, windZ: 0, pullX: 0, pullY: 0, pullZ: 0, pullT: 0 });
export const P_RADIUS = .36, P_HEIGHT = 1.55, EYE = 1.36, STEP = .47;
const GRAV = 17, WALK = 5.2, RUN = 8, JUMP = 6.4;

/** Horizontal push needed to get a circle out of a prim, or null. */
function pushOut(p: Prim, x: number, z: number, r: number): { x: number; z: number } | null {
  if (p.k === 'cyl') {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), R = p.hx * Math.max(1, p.taper) + r;
    if (d >= R) return null;
    if (d < 1e-5) return { x: R, z: 0 };
    return { x: dx / d * (R - d), z: dz / d * (R - d) };
  }
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  const wx = x - p.x, wz = z - p.z, lx = c * wx - s * wz, lz = s * wx + c * wz;
  const qx = clamp(lx, -p.hx, p.hx), qz = clamp(lz, -p.hz, p.hz);
  let ox = lx - qx, oz = lz - qz; const d = Math.hypot(ox, oz);
  if (d >= r) return null;
  if (d > 1e-5) { const k = (r - d) / d; ox *= k; oz *= k; }
  else { const px = p.hx - Math.abs(lx), pz = p.hz - Math.abs(lz); if (px < pz) { ox = (px + r) * Math.sign(lx || 1); oz = 0; } else { ox = 0; oz = (pz + r) * Math.sign(lz || 1); } }
  return { x: c * ox + s * oz, z: -s * ox + c * oz };
}
const over = (p: Prim, x: number, z: number, r: number) => {
  const reach = (p.k === 'cyl' ? p.hx * 1.3 : Math.hypot(p.hx, p.hz)) + r;
  if (Math.abs(x - p.x) > reach || Math.abs(z - p.z) > reach) return false;
  return pushOut(p, x, z, r) !== null;
};
/** Highest solid top at or below `maxY` under a circle; -Infinity if there is only sky. */
export function floorAt(L: Level, x: number, z: number, r: number, maxY: number): number {
  let best = -Infinity;
  for (const p of L.solids) { const top = p.y + p.hy; if (top <= maxY && top > best && over(p, x, z, r)) best = top; }
  return best;
}

export function stepMove(m: MoveState, inp: Input, L: Level): void {
  const dt = DT, stun = m.stumble > 0;
  if (stun) m.stumble -= dt;
  if (m.slip > 0) m.slip -= dt;
  const jumpDown = (inp.buttons & BT.jump) !== 0;
  if (jumpDown && !m.held) m.jumpBuf = .12; else m.jumpBuf = Math.max(0, m.jumpBuf - dt);
  m.held = jumpDown ? 1 : 0;
  m.coyote = m.ground ? .1 : Math.max(0, m.coyote - dt);

  let ix = clamp(inp.mx, -1, 1), iz = clamp(inp.mz, -1, 1); const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
  const sprint = (inp.buttons & BT.sprint) !== 0 && iz < -.1;
  const sp = (sprint ? RUN : WALK) * clamp(m.mul, 0, 1.5) * (stun ? .15 : 1);
  const s = Math.sin(inp.yaw), c = Math.cos(inp.yaw);
  const tx = (ix * c + iz * s) * sp + m.windX, tz = (-ix * s + iz * c) * sp + m.windZ;
  const acc = (m.ground ? (stun || m.slip > 0 ? 5 : 62) : 17) * dt;
  const dx = tx - m.vx, dz = tz - m.vz, dl = Math.hypot(dx, dz);
  if (dl > acc) { m.vx += dx / dl * acc; m.vz += dz / dl * acc; } else { m.vx = tx; m.vz = tz; }
  if (m.pullT > 0) {
    m.pullT -= dt;
    const px = m.pullX - m.x, py = m.pullY - (m.y + 1), pz = m.pullZ - m.z, d = Math.hypot(px, py, pz);
    if (d < 1.3) { m.pullT = 0; m.vx *= .5; m.vz *= .5; m.vy = Math.max(m.vy, 4.5); }
    else { const v = 17; m.vx += (px / d * v - m.vx) * .2; m.vy += (py / d * v - m.vy) * .2; m.vz += (pz / d * v - m.vz) * .2; m.ground = false; }
  } else m.vy -= GRAV * dt;
  if (m.jumpBuf > 0 && m.coyote > 0 && !stun) { m.vy = JUMP; m.ground = false; m.coyote = 0; m.jumpBuf = 0; }
  if (m.vy > 3 && !jumpDown && !stun && m.pullT <= 0 && m.vy < JUMP) m.vy -= GRAV * dt * .9; // short hops
  m.vy = clamp(m.vy, -30, 22); m.vx = clamp(m.vx, -26, 26); m.vz = clamp(m.vz, -26, 26);

  const steps = Math.max(1, Math.ceil(Math.hypot(m.vx, m.vz) * dt / .2)), h = dt / steps;
  for (let i = 0; i < steps; i++) {
    m.x += m.vx * h; m.z += m.vz * h;
    for (const p of L.solids) {
      const top = p.y + p.hy, bot = p.y - p.hy;
      if (top <= m.y + (m.ground ? STEP : .12) || bot >= m.y + P_HEIGHT) continue;
      const reach = (p.k === 'cyl' ? p.hx * 1.3 : Math.hypot(p.hx, p.hz)) + P_RADIUS;
      if (Math.abs(m.x - p.x) > reach || Math.abs(m.z - p.z) > reach) continue;
      const o = pushOut(p, m.x, m.z, P_RADIUS); if (!o) continue;
      m.x += o.x; m.z += o.z;
      const ol = Math.hypot(o.x, o.z); if (ol > 1e-6) { const nx = o.x / ol, nz = o.z / ol, vn = m.vx * nx + m.vz * nz; if (vn < 0) { m.vx -= nx * vn; m.vz -= nz * vn; } }
    }
  }
  const oldY = m.y; m.y += m.vy * dt;
  if (m.vy > 0) {
    for (const p of L.solids) { const bot = p.y - p.hy; if (bot >= oldY + P_HEIGHT - .05 && bot < m.y + P_HEIGHT && over(p, m.x, m.z, P_RADIUS * .8)) { m.y = bot - P_HEIGHT; m.vy = 0; } }
    m.ground = false;
  } else {
    const f = floorAt(L, m.x, m.z, P_RADIUS * .7, oldY + (m.ground ? STEP : .12));
    if (m.y <= f || (m.ground && f > -Infinity && m.y - f < .35 && m.vy > -4)) { m.y = f; m.vy = 0; m.ground = true; }
    else m.ground = false;
  }
}
