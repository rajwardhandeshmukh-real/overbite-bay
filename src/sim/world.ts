// The authoritative world. Runs only on the host (or in tests); never draws anything.
import RAPIER from '@dimforge/rapier3d-compat';
import { AI, BT, DT, EF, EK, FS, FX, GRAV, PF, PROJ, PROP, SPECIES, STYLE, STYLES, TICK, TRICK, W, WEAPONS } from '../shared/content.ts';
import { clamp, dist, lookDir, qrot, qyaw, Rng, wrapAngle, type Q4, type V3 } from '../shared/math.ts';
import { BODY, bodyH, buildLevel, groundAt, slopeAt, N, SIZE, waveAt, type Level } from '../shared/terrain.ts';
import { aimed, atGrill, canHold, headAt, nearestOn, PROPS, touch } from '../shared/reach.ts';
import { EYE, floorAt, newMove, P_HEIGHT, P_RADIUS, stepMove, type Input, type MoveState } from '../shared/move.ts';
import type { ESnap, Look, PSnap, ShoalSnap } from '../net/protocol.ts';
import { fishThink, newFish, type FishState } from './fish.ts';
import { reloadTick, stopReload, weaponTick } from './weapons.ts';
import type { Plan, Works } from '../shared/reload.ts';
import { toMask, worth } from '../shared/tricks.ts';
import { badges, type Blow, type Shot } from './tricks.ts';
import { fishingTick, resetFishing, type Fishing } from './fishing.ts';
import { bossSolid, type BossFight } from './bosses.ts';

export interface Ent {
  id: number; kind: number; sub: number; flags: number; size: number; hp: number; max: number; r: number; half: number; mass: number;
  body: RAPIER.RigidBody | null; tail: RAPIER.RigidBody | null; col: RAPIER.Collider | null; x: number; y: number; z: number; vx: number; vy: number; vz: number; q: Q4; bx: number; by: number;
  age: number; ttl: number; owner: number; carriers: number[]; fish: FishState | null; air: number; mult: number; styles: number[]; thrown: { by: number; x: number; z: number; t: number } | null; hist: Float32Array; home: V3 | null; burn: number; burnBy: number; cook: number; data: number; wet: number; hitBy: number[]; quiet: number; /** For things in flight: how they were fired, and from where. */ shot: Shot | null; from: V3 | null;
}
export interface Player {
  id: number; look: Look; online: boolean; mv: MoveState; queue: Input[]; lastSeq: number; budget: number; silent: number; prev: number; yaw: number; pitch: number; slot: number; rod: number; lure: number; lag: number;
  hp: number; hurtT: number; downT: number; reviveT: number; carry: number; charge: number; cd: number; ammo: number[]; /** Rounds in the bag, for each gun. */ spare: number[]; /** Is the magazine in, and is the gun shut with one in the chamber? */ seated: boolean[]; ready: boolean[]; /** Seconds into a reload, 0 without one. What is still to do, and how the gun was when it began. */ reloadT: number; plan: Plan | null; from: Works; /** The tick of the last shot from the gun in your hands, and whether R was pressed while its pump or bolt was still being worked. */ shotAt: number; again: boolean; fizzT: number; heat: number; using: boolean; aiming: boolean; emote: number; burn: number; shock: number; buff: number; spin: number; spinT: number; /** Ticks: a full turn counts until then, when you began to aim, your last kill, and how many in a row. */ spunT: number; aimT: number; sighted: boolean; runT: number; run: number;
  fishing: Fishing; body: RAPIER.RigidBody; stats: { caught: number; kills: number; best: number; downs: number; earned: number }; hitT: number;
}
export interface Shoal { sp: number; x: number; z: number; dir: number; t: number; claimed: number }

/** How high on each building is out of anybody's reach. */
const HIGH: Record<string, number> = { hut: 2.4, cabin: 2.6, container: 2.3, bigtooth: 2.8, slots: 1.5, fang: 1.2, scale: 1.3, parasol: 2.1, lamp: 1.8, bell: 2.2, wreck: 3.7, tower: 7.5 };
const G = { stat: 1, player: 2, dyn: 4, held: 8 }, groups = (m: number, f: number) => (m << 16) | f;
/** Nobody walks or falls this far in one tick. Whoever does (goes down, is helped up, is put somewhere else) is simply there: on the way the physics would hit everything with 180 metres a second. */
const LEAP = 1.3, /** One step of a run, in metres, and a little more. */ PACE = .16;
const GR_STATIC = groups(G.stat, 0xffff), GR_PLAYER = groups(G.player, G.dyn), GR_DYN = groups(G.dyn, G.stat | G.player | G.dyn), GR_HELD = groups(G.held, G.stat), GR_FREE = groups(G.held, 0), RAY_STATIC = groups(0xffff, G.stat);
export const MAX_FISH = 12, HIST = 32;
let ready: Promise<void> | null = null; export const initPhysics = () => ready ??= RAPIER.init();
const r2 = (v: number) => Math.round(v * 100) / 100;
/** What a flare does to whatever it meets: the number in the weapon table, times the upgrade of whoever fired it. A spit ball that a machete has sent back flies on as one too, but nobody fired that, and it keeps a number of its own. */
const SENT_BACK = 26, flareHit = (e: Ent) => (e.shot ? WEAPONS[W.flare]!.dmg : SENT_BACK) * e.size;

export class World {
  phys: RAPIER.World; level!: Level; tick = 0; time = 0; ents: Ent[] = []; players: Player[] = []; shoals: Shoal[] = []; fxq: number[][] = []; rng: Rng; nextEnt = 1; statics: RAPIER.Collider[] = []; boss: BossFight | null = null;
  levels: number[] = WEAPONS.map(() => 0); owned: boolean[] = WEAPONS.map(w => w.price === 0); grill: Ent[] = []; blastT = 0; respawnQ: { t: number; p: number; x: number; y: number; z: number }[] = []; force: number[] = []; want = -1;
  onKill: (e: Ent, p: Player | null, styles: number[]) => void = () => {}; onCatch: (sp: number, g: boolean, by: number, size: number) => void = () => {}; onSell: (e: Ent, by: number) => void = () => {}; onCook: (by: number) => void = () => {}; /** A fish held out to the slot machine. False if nobody wants it. */ onFeed: (e: Ent, p: Player) => boolean = () => false; onDown: (p: Player) => void = () => {}; /** Tricks earned after the kill itself. */ onStyle: (by: number, n: number) => void = () => {}; onUse: (spot: string, p: Player) => void = () => {}; onSteal: (n: number) => number = () => 0;
  constructor(seed: number) { this.rng = new Rng(seed); this.phys = new RAPIER.World({ x: 0, y: -GRAV, z: 0 }); this.phys.timestep = DT; this.setLevel(0); }
  dispose() { this.phys.free(); }

  // ------------------------------------------------------------ island
  setLevel(isle: number) {
    this.boss = null; this.clearEnts(); for (const c of this.statics) this.phys.removeCollider(c, false); this.statics = []; const L = this.level = buildLevel(isle), H = new Float32Array((N + 1) * (N + 1)); for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[i * (N + 1) + j] = L.h[j * (N + 1) + i]!;
    this.statics.push(this.phys.createCollider(RAPIER.ColliderDesc.heightfield(N, N, H, { x: SIZE, y: 1, z: SIZE }).setFriction(.85).setCollisionGroups(GR_STATIC)));
    for (const p of L.solids) { const d = p.k === 'box' ? RAPIER.ColliderDesc.cuboid(p.hx, p.hy, p.hz) : RAPIER.ColliderDesc.cylinder(p.hy, p.hx); this.statics.push(this.phys.createCollider(d.setTranslation(p.x, p.y, p.z).setRotation(qyaw(p.yaw)).setFriction(p.who === undefined ? .7 : .2).setRestitution(p.who === undefined ? .1 : .72).setRestitutionCombineRule(p.who === undefined ? RAPIER.CoefficientCombineRule.Average : RAPIER.CoefficientCombineRule.Max).setCollisionGroups(GR_STATIC))); } this.frights.clear();
    for (const p of L.props) this.spawnProp(p.t, p.x, p.y + .5, p.z, true); this.shoals = []; for (let i = 0; i < 9; i++) this.shoals.push(this.newShoal()); for (const p of this.players) this.place(p); this.respawnQ = [];
  }
  clearEnts() { for (const e of [...this.ents]) this.remove(e); for (const p of this.players) { p.carry = 0; resetFishing(p); } }
  sea(x: number, z: number) { return waveAt(this.level.isle, x, z, this.time, groundAt(this.level, x, z)); }
  depth(x: number, z: number) { return -groundAt(this.level, x, z); }

  // ------------------------------------------------------------ players
  addPlayer(id: number, look: Look): Player {
    const body = this.phys.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 3, 0)); this.phys.createCollider(RAPIER.ColliderDesc.capsule(P_HEIGHT / 2 - P_RADIUS, P_RADIUS).setCollisionGroups(GR_PLAYER).setFriction(.2), body);
    const p: Player = { id, look, online: true, mv: newMove(0, 0, 0), queue: [], lastSeq: 0, budget: 0, silent: 0, prev: 0, yaw: 0, pitch: 0, slot: 0, rod: 0, lure: 0, lag: 0, hp: 100, hurtT: 0, downT: 0, reviveT: 0, carry: 0, charge: 0, cd: 0, ammo: WEAPONS.map(w => w.mag), spare: WEAPONS.map(w => w.bag), seated: WEAPONS.map(() => true), ready: WEAPONS.map(() => true), reloadT: 0, plan: null, from: { rounds: 0, seated: true, ready: true }, shotAt: -999, again: false, fizzT: 0, heat: 0, using: false, aiming: false, emote: 0, burn: 0, shock: 0, buff: 0, spin: 0, spinT: 0, spunT: -1, aimT: -999, sighted: false, runT: -999, run: 0, fishing: { st: 0 } as Fishing, body, stats: { caught: 0, kills: 0, best: 0, downs: 0, earned: 0 }, hitT: 0 };
    resetFishing(p); this.players.push(p); this.players.sort((a, b) => a.id - b.id); this.place(p); return p;
  }
  removePlayer(id: number) { const p = this.players.find(q => q.id === id); if (!p) return; this.drop(p); this.phys.removeRigidBody(p.body); this.players = this.players.filter(q => q !== p); }
  /** Normal weight again, for something that was flying. */
  /** What stops it: everything, only walls and the ground (while carried), or nothing. */
  solid(e: Ent, to: 'all' | 'walls' | 'none') { const g = to === 'all' ? GR_DYN : to === 'walls' ? GR_HELD : GR_FREE; for (const b of [e.body, e.tail]) if (b) for (let i = 0; i < b.numColliders(); i++) b.collider(i).setCollisionGroups(g); }
  heavy(e: Ent) { e.body?.setGravityScale(1, true); e.tail?.setGravityScale(1, true); }
  setOnline(p: Player, on: boolean) { p.online = on; p.queue = []; if (!on) { this.drop(p); resetFishing(p); stopReload(p); p.downT = p.reviveT = 0; } p.body.setEnabled(on); if (on) this.place(p); }
  place(p: Player) { this.drop(p); resetFishing(p); const s = this.level.spawns[p.id % 4]!; Object.assign(p.mv, newMove(s.x, s.y + .05, s.z), { held: p.mv.held, t: this.time }); p.hp = 100; p.downT = 0; p.burn = p.shock = 0; p.body.setTranslation({ x: s.x, y: s.y + P_HEIGHT / 2, z: s.z }, true); }
  get active() { return this.players.filter(p => p.online); } get up() { return this.players.filter(p => p.online && p.downT <= 0); }
  eye(p: Player): V3 { return { x: p.mv.x, y: p.mv.y + EYE, z: p.mv.z }; }
  find(id: number) { return id ? this.ents.find(e => e.id === id) : undefined; }
  nearest(x: number, z: number, max = 99): Player | null { let b: Player | null = null, bd = max; for (const p of this.up) { const d = Math.hypot(p.mv.x - x, p.mv.z - z); if (d < bd) { bd = d; b = p; } } return b; }
  knock(p: Player, vx: number, vy: number, vz: number, stumble = 0) { if (!p.online) return; p.mv.vx += vx; p.mv.vz += vz; if (vy > 0) { p.mv.vy = Math.max(p.mv.vy, vy); p.mv.ground = false; p.mv.coyote = 0; } p.mv.stumble = Math.max(p.mv.stumble, stumble); if (stumble >= .5) this.drop(p); }
  /** Damage a player. A short grace period stops one bite counting twice. */
  hurt(p: Player, dmg: number, vx = 0, vy = 0, vz = 0, stumble = 0): boolean {
    if (!p.online || p.downT > 0 || (p.hurtT > 0 && dmg > 1)) return false; p.hp -= dmg * (p.buff > 0 ? .75 : 1); p.hitT = 7; if (dmg > 1) { p.hurtT = .55; this.fx(FX.hurt, p.mv.x, p.mv.y + 1, p.mv.z, p.id, dmg); } if (vx || vy || vz) this.knock(p, vx, vy, vz, stumble);
    if (p.hp <= 0) { p.hp = 0; p.downT = this.up.length > 1 ? 14 : 4.5; p.reviveT = 0; p.burn = 0; p.stats.downs++; this.drop(p); resetFishing(p); p.mv.stumble = 1; this.fx(FX.down, p.mv.x, p.mv.y, p.mv.z, p.id); this.onDown(p); } return true;
  }
  revive(p: Player, by: number) { if (p.downT <= 0) return; p.downT = 0; p.hp = 55; p.mv.stumble = 0; p.hurtT = 1.5; this.fx(FX.revive, p.mv.x, p.mv.y + 1, p.mv.z, p.id, by); }
  fx(code: number, x: number, y: number, z: number, a = 0, b = 0, ...more: number[]) { if (this.fxq.length < 220) this.fxq.push([code, r2(x), r2(y), r2(z), r2(a), r2(b), ...more.map(r2)]); }

  // ------------------------------------------------------------ things
  mk(kind: number, sub: number, x: number, y: number, z: number, r: number): Ent {
    const e: Ent = { id: this.nextEnt, kind, sub, flags: 0, size: 1, hp: 1, max: 1, r, half: 0, mass: 1, body: null, tail: null, col: null, x, y, z, vx: 0, vy: 0, vz: 0, q: { x: 0, y: 0, z: 0, w: 1 }, bx: 0, by: 0, age: 0, ttl: Infinity, owner: -1, carriers: [], fish: null, air: 0, mult: 1, styles: [], thrown: null, hist: new Float32Array(HIST * 3), home: null, burn: 0, burnBy: -1, cook: 0, data: 0, wet: 0, hitBy: [], quiet: 0, shot: null, from: null };
    this.nextEnt = this.nextEnt >= 65000 ? 1 : this.nextEnt + 1; while (this.ents.some(o => o.id === this.nextEnt)) this.nextEnt++; for (let i = 0; i < HIST; i++) { e.hist[i * 3] = x; e.hist[i * 3 + 1] = y; e.hist[i * 3 + 2] = z; } this.ents.push(e); return e;
  }
  remove(e: Ent) { for (const id of e.carriers) { const p = this.players.find(q => q.id === id); if (p && p.carry === e.id) p.carry = 0; } if (e.tail) this.phys.removeRigidBody(e.tail); if (e.body) this.phys.removeRigidBody(e.body); e.body = e.tail = null; e.col = null; this.ents = this.ents.filter(o => o !== e); }
  spawnProp(type: number, x: number, y: number, z: number, home = false): Ent {
    const d = PROPS[type]!, e = this.mk(EK.prop, type, x, y, z, Math.max(d.hx, d.hy)); e.hp = e.max = d.hp; e.mass = d.m; e.half = 0;
    e.body = this.phys.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation(qyaw(this.rng.range(0, 6.28))).setAngularDamping(.7).setLinearDamping(type === PROP.ball ? .25 : .05).setCcdEnabled(type === PROP.ball));
    const [main, ...more] = d.parts ?? []; for (const [px, py, pz, a, b, c] of more) this.phys.createCollider(RAPIER.ColliderDesc.cuboid(a, b, c).setTranslation(px, py, pz).setDensity(0).setFriction(.7).setRestitution(d.bounce).setCollisionGroups(GR_DYN), e.body);
    const c = main ? RAPIER.ColliderDesc.cuboid(main[3], main[4], main[5]).setTranslation(main[0], main[1], main[2]) : d.k === 'ball' ? RAPIER.ColliderDesc.ball(d.hx) : d.k === 'box' ? RAPIER.ColliderDesc.cuboid(d.hx, d.hy, d.hz) : RAPIER.ColliderDesc.cylinder(d.hy, d.hx); e.col = this.phys.createCollider(c.setMass(d.m).setFriction(.7).setRestitution(d.bounce).setCollisionGroups(GR_DYN), e.body); if (home) e.home = { x, y, z }; return e;
  }
  /** A fish is two bodies on a ball joint, so it bends, flops and hangs like one. Nose along +z. */
  spawnFish(sp: number, x: number, y: number, z: number, size = 1, gilded = false): Ent {
    size = Math.round(size * 64) / 64; /* as fine as it is sent, so the price over it is the price paid */ const s = SPECIES[sp]!, len = s.len * size, r = s.r * size, e = this.mk(EK.fish, sp, x, y, z, r), n = this.active.length, m = s.mass * size * size, front = Math.max(.02, len * .3 - r * .3), back = Math.max(.02, len * .2 - r * .2), RZ = { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 };
    e.size = size; e.half = Math.max(0, len / 2 - r); e.mass = m; e.max = e.hp = s.hp * (.55 + size * .45) * (1 + .22 * (n - 1)) * (gilded ? 1.6 : 1); if (gilded) e.flags |= EF.gilded;
    const bd = () => RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setAngularDamping(1.4).setLinearDamping(.05); e.body = this.phys.createRigidBody(bd().setCcdEnabled(true));
    e.col = this.phys.createCollider((s.ai === AI.clam || s.ai === AI.bounce ? RAPIER.ColliderDesc.ball(r) : RAPIER.ColliderDesc.capsule(front, r).setRotation(RZ).setTranslation(0, 0, len * .14)).setMass(m * .72).setFriction(s.ai === AI.bounce ? .3 : .55).setRestitution(s.ai === AI.bounce ? .92 : .22).setCollisionGroups(GR_DYN), e.body);
    if (s.ai !== AI.clam && s.ai !== AI.bounce) {
      e.tail = this.phys.createRigidBody(bd().setTranslation(x, y, z - len * .14).setAngularDamping(2.2)); this.phys.createCollider(RAPIER.ColliderDesc.capsule(back, r * .5).setRotation(RZ).setTranslation(0, 0, -len * .15).setMass(m * .28).setFriction(.5).setRestitution(.2).setCollisionGroups(GR_DYN), e.tail);
      const j = this.phys.createImpulseJoint(RAPIER.JointData.spherical({ x: 0, y: 0, z: -len * .1 }, { x: 0, y: 0, z: len * .04 }), e.body, e.tail, true); j.setContactsEnabled(false);
    }
    e.fish = newFish(this.rng); const all = this.ents.filter(o => o.kind === EK.fish); if (all.length > MAX_FISH) { const old = all.find(o => !o.carriers.length && o !== e && (o.flags & EF.dead) !== 0 && !(o.flags & EF.gilded)) ?? all.find(o => !o.carriers.length && o !== e); if (old) this.remove(old); } return e;
  }
  vel(e: Ent, vx: number, vy: number, vz: number, set = false) { for (const b of [e.body, e.tail]) if (b) { const v = b.linvel(); b.setLinvel(set ? { x: vx, y: vy, z: vz } : { x: v.x + vx, y: v.y + vy, z: v.z + vz }, true); } if (set) { e.vx = vx; e.vy = vy; e.vz = vz; } else { e.vx += vx; e.vy += vy; e.vz += vz; } }
  spinUp(e: Ent, k: number) { const a = () => this.rng.range(-k, k); e.body?.setAngvel({ x: a(), y: a(), z: a() }, true); e.tail?.setAngvel({ x: a(), y: a(), z: a() }, true); }
  /** Knock a loose thing about; light things fly, heavy things nudge. */
  shove(e: Ent, dx: number, dy: number, dz: number, power: number) { const k = power / Math.sqrt(Math.max(.6, e.mass) / 4); this.vel(e, dx * k, dy * k, dz * k); const v = Math.hypot(e.vx, e.vy, e.vz), m = 40 / v; if (m < 1) this.vel(e, e.vx * m, e.vy * m, e.vz * m, true); /* several grenades at once */ if (e.fish) this.drag(e, false); this.spinUp(e, Math.min(14, 2 + k * 1.2)); e.quiet = .18; }
  dead(e: Ent) { return (e.flags & EF.dead) !== 0; } species(e: Ent) { return SPECIES[e.sub]!; }
  /** Resting on something. A long fish on uneven ground may touch it only with its nose or tail, so then the physics is asked. */
  onFloor(e: Ent, extra = .16) {
    const h = e.y - floorAt(this.level, e.x, e.z, .1, e.y + .3) - e.r; if (h < extra) return true; const low = e.y - e.r - P_HEIGHT, hat = this.up.some(p => low > p.mv.y - .5 && low < p.mv.y + .3 && Math.hypot(p.mv.x - e.x, p.mv.z - e.z) < e.half * 2 + e.r + P_RADIUS); /* maybe on somebody's head */ if (!hat && (e.half < .3 || h > e.half + .5)) return false; let on = false;
    for (const b of [e.body, e.tail]) if (b && !on) for (let i = 0; i < b.numColliders() && !on; i++) { const c = b.collider(i); this.phys.contactPairsWith(c, o => { if (!on && !o.parent()?.isDynamic()) this.phys.contactPair(c, o, m => { if (m.numContacts() > 0 && Math.abs(m.normal().y) > .4) on = true; }); }); } return on;
  }
  ray(o: V3, d: V3, max: number): { t: number; ent: null } { const h = this.phys.castRay(new RAPIER.Ray(o, d), max, true, undefined, RAY_STATIC); return { t: h ? h.timeOfImpact : max, ent: null }; }
  /** Where a thing was `lag` ticks ago, which is where the shooter saw it. */
  past(e: Ent, lag: number): V3 { if (lag <= 0) return e; const i = ((this.tick - clamp(Math.round(lag), 0, HIST - 2)) % HIST + HIST) % HIST; return { x: e.hist[i * 3]!, y: e.hist[i * 3 + 1]!, z: e.hist[i * 3 + 2]! }; }
  /** First fish or prop along a ray. */
  rayEnts(o: V3, d: V3, max: number, lag: number, skip: Ent[] = [], pad = .04): { e: Ent; t: number } | null {
    let best: { e: Ent; t: number } | null = null;
    for (const e of this.ents) {
      if (e.kind === EK.proj || skip.includes(e) || e.flags & EF.held) continue; const t = touch(o, d, e, this.past(e, lag), pad); if (t !== null && t <= max && (!best || t < best.t)) best = { e, t };
    } return best;
  }

  // ------------------------------------------------------------ damage
  /** Hurt a fish or prop. Returns true if this finished it off. */
  damage(e: Ent, dmg: number, by: number, dir: V3, kick: number, o: Blow & { quiet?: boolean; pierce?: boolean; /** One more moment of a fire, not another hit. */ burn?: boolean } = {}): boolean {
    if (e.kind === EK.prop) { if (kick) this.shove(e, dir.x, dir.y, dir.z, kick); if (e.sub === PROP.barrel && !(e.flags & EF.dead)) { e.hp -= dmg; if (e.hp <= 0) { e.flags |= EF.dead; e.ttl = .12; e.owner = by; } } return false; }
    if (e.kind !== EK.fish) return false; const s = this.species(e), F = e.fish!; if (kick) this.shove(e, dir.x, dir.y, dir.z, kick * (s.ai === AI.bounce ? 1.7 : 1)); if (this.dead(e)) return false;
    let k = 1; const f = qrot(e.q, { x: 0, y: 0, z: 1 }); if (!o.pierce && s.ai === AI.clam && !(e.flags & EF.puffed)) k = .08; if (!o.pierce && s.ai === AI.tank && f.x * dir.x + f.z * dir.z < -.35 && this.onFloor(e, .3)) k = .15; if (s.ai === AI.duel && F.mode === 4) k = 2; if (s.ai === AI.shark && F.mode === 3) k = 1.6;
    if (k < .5) { this.fx(FX.armor, e.x, e.y, e.z, by); if (kick > 5 && s.ai === AI.clam) F.t = 9; }
    const d = dmg * k * (by >= 0 && (this.players.find(p => p.id === by)?.buff ?? 0) > 0 ? 1.25 : 1); const full = e.hp >= e.max && !F.hits; e.hp -= d; F.angry = 6; if (!o.burn) F.hits++; F.first ||= this.tick || 1; if (by >= 0 && !e.hitBy.includes(by)) e.hitBy.push(by); if (!o.quiet) this.fx(FX.hit, e.x, e.y + e.r, e.z, Math.max(1, d), by, k > 1 ? 1 : 0);
    if (s.ai === AI.bounce) e.flags |= EF.puffed; if (e.hp > 0) return false; this.kill(e, by, o, full); return true;
  }
  /** While a shot or a blast is still finding out how many it finished, the kills wait here. */
  private tally: { e: Ent; p: Player; b: Blow; full: boolean; run: number }[] | null = null;
  /** Everything finished off inside `f` counts as one blow. */
  oneBlow(f: () => void) { if (this.tally) return f(); const l: { e: Ent; p: Player; b: Blow; full: boolean; run: number }[] = []; this.tally = l; try { f(); } finally { this.tally = null; } for (const k of l) this.score(k.e, k.p, k.b, l.length, k.run, k.full); }
  private score(e: Ent, p: Player, b: Blow, n: number, run: number, full: boolean) {
    const l = badges(this, e, p, b, n, run, full), had = e.styles; e.styles = [...new Set([...had, ...l])]; e.mult = worth(e.styles); this.fx(FX.kill, e.x, e.y, e.z, e.sub, e.mult, p.id); if (e.styles.length) this.fx(FX.tricks, e.x, e.y + .4, e.z, toMask(e.styles), p.id, e.id); this.onKill(e, p, l.filter(k => !had.includes(k)));
  }
  /** `self`: it did this to itself. The player it was after still gets the credit, but there is nothing to show off and nothing left to sell. */
  kill(e: Ent, by: number, b: Blow = {}, full = false, self = false) {
    e.hp = 0; e.fish!.t = e.fish!.still = 0; if (e.fish!.leap) this.solid(e, 'all'); this.heavy(e); e.flags = (e.flags | EF.dead) & ~(EF.angry | EF.shock); const p = this.players.find(q => q.id === by) ?? null, F = e.fish!; if (F.loot > 0) { this.onSteal(-F.loot); this.fx(FX.sell, e.x, e.y, e.z, F.loot, 0, by); } F.loot = 0;
    if (!p) { this.fx(FX.kill, e.x, e.y, e.z, e.sub, e.mult, by); this.onKill(e, null, []); return; } p.stats.kills++; if (self) { this.fx(FX.kill, e.x, e.y, e.z, e.sub, e.mult, by); this.onKill(e, p, []); return; } p.run = this.tick - p.runT <= TRICK.rapid * TICK ? p.run + 1 : 1; p.runT = this.tick; if (this.tally) this.tally.push({ e, p, b, full, run: p.run }); else this.score(e, p, b, 1, p.run, full);
  }
  explode(x: number, y: number, z: number, R: number, dmg: number, by: number, own = false, shot: Shot | null = null) {
    this.fx(FX.boom, x, y, z, R > 5.5 ? 2 : 1, y < this.sea(x, z) ? 1 : 0);
    this.oneBlow(() => { for (const e of [...this.ents]) { if (e.kind === EK.proj) continue; const dx = e.x - x, dy = e.y - y, dz = e.z - z, d = Math.hypot(dx, dy, dz); if (d > R + e.r) continue; const k = 1 - clamp((d - e.r) / R, 0, 1) * .75, l = Math.max(.3, d); this.damage(e, dmg * k, by, { x: dx / l * .75, y: .75 + dy / l * .4, z: dz / l * .75 }, 13 * k + 3, { styles: own ? [STYLE.bank] : [], pierce: true, blast: true, shot }); } });
    for (const p of this.up) { const dx = p.mv.x - x, dy = p.mv.y + .9 - y, dz = p.mv.z - z, d = Math.max(.4, Math.hypot(dx, dy, dz)); if (d > R + .8) continue; const k = 1 - d / (R + 1.4); this.hurt(p, own ? dmg * k * .7 : p.id === by ? 14 * k : 5 * k, dx / d * 15 * k, 6 + 9 * k, dz / d * 15 * k, .3); if (own === false) this.knock(p, 0, 7 * k + 3, 0); }
    this.boss?.blast(x, y, z, R, dmg, by); for (const n of this.level.npcs) if (Math.hypot(n.x - x, n.y + 1 - y, n.z - z) < R + 3) this.scare(n, 3, by);
  }

  // ------------------------------------------------------------ islanders
  private frights = new Map<number, number>();
  /** The islander whose body reaches this spot. */
  npcAt(x: number, y: number, z: number, pad = 0) { return this.level.npcs.find(n => Math.hypot(n.x - x, n.z - z) < BODY.r + pad && y > n.y - pad && y < n.y + bodyH(n.i) + pad); }
  /** Give an islander a fright. `kind`: 0 swung at, 1 shot at, 2 something thrown, 3 a blast, 4 a live fish. They need a moment before the next one. */
  scare(n: { i: number; x: number; y: number; z: number }, kind: number, by = -1) { if (this.tick < (this.frights.get(n.i) ?? 0)) return; this.frights.set(n.i, this.tick + (kind === 4 ? 300 : 48)); this.fx(FX.scare, n.x, n.y + 1.5, n.z, n.i, kind, by); }
  /** Thrown things and angry fish near people. */
  private alarm(e: Ent) {
    const sp = Math.hypot(e.vx, e.vy, e.vz), flung = e.thrown !== null && this.tick - e.thrown.t < 200 || e.quiet > 0, live = e.kind === EK.fish && !this.dead(e); if (e.flags & EF.held || !(flung && sp > 2 || live && this.tick % 20 === 0)) return;
    for (const n of this.level.npcs) { const d = Math.hypot(e.x - n.x, e.z - n.z), h = e.y - n.y; if (h < -.6 || h > 2.9) continue; if (flung && sp > 2 && d < BODY.r + e.r + .25 || flung && sp > 7 && d < 1.5) this.scare(n, 2, e.thrown?.by ?? -1); else if (live && e.fish!.dazed <= 0 && d < 3) this.scare(n, 4); }
  }

  // ------------------------------------------------------------ carrying
  canGrab(e: Ent) { return canHold(e); }
  private aim(p: Player) { return aimed(this.level, p.mv, p.yaw, p.pitch, this.ents, e => this.past(e, p.lag)); }
  /** What a player would pick up right now. */
  grabTarget(p: Player): Ent | null { return this.aim(p)?.e ?? null; }
  /** A trick with a fish that is already finished. */
  private extra(e: Ent, k: number, by: number, up: number) { e.styles.push(k); e.mult *= STYLES[k]!.mul; this.fx(FX.style, e.x, e.y + up, e.z, k, by, e.id); this.onStyle(by, 1); }
  grab(p: Player, e: Ent) { if (p.carry || !e.body) return; if (e.thrown && e.thrown.by !== p.id && e.air > .2 && !e.styles.includes(STYLE.team)) this.extra(e, STYLE.team, p.id, .5); e.owner = p.id; e.carriers.push(p.id); e.flags |= EF.held; e.thrown = null; e.cook = 0; p.carry = e.id; p.charge = 0; if (e.fish) e.fish.leap = null; this.solid(e, 'walls'); this.fx(FX.grab, e.x, e.y, e.z, p.id, e.mass); }
  drop(p: Player) { const e = this.find(p.carry); p.carry = 0; p.charge = 0; if (!e) return; e.carriers = e.carriers.filter(i => i !== p.id); if (!e.carriers.length) { e.flags &= ~EF.held; this.solid(e, 'all'); } }
  toss(p: Player, power: number) {
    const e = this.find(p.carry); if (!e) { p.carry = 0; return; } const crew = e.carriers.length, d = lookDir(p.yaw, clamp(p.pitch + .1, -1.4, 1.45)); for (const id of [...e.carriers]) { const q = this.players.find(o => o.id === id); if (q) this.drop(q); }
    const sp = (4.5 + 15 * power) * clamp(1.25 - e.mass / (crew > 1 ? 150 : 70), .22, 1.1); this.vel(e, d.x * sp + p.mv.vx * .6, d.y * sp + 1.5 + Math.max(0, p.mv.vy * .4), d.z * sp + p.mv.vz * .6, true); this.spinUp(e, 5); e.thrown = { by: p.id, x: p.mv.x, z: p.mv.z, t: this.tick }; e.owner = p.id; this.fx(FX.toss, e.x, e.y, e.z, p.id, power);
  }
  /** Alone, a really heavy fish sags until its belly drags. */
  private carryTick(p: Player) {
    const e = this.find(p.carry); if (!e?.body) { p.carry = 0; return; } const big = clamp(e.mass / (e.carriers.length > 1 ? 130 : 60), 0, .62); p.mv.mul = Math.min(p.mv.mul, 1 - big);
    const crew = e.carriers.map(id => this.players.find(q => q.id === id)).filter((q): q is Player => !!q); if (crew[0] !== p) return; let x = 0, y = 0, z = 0; for (const q of crew) { const d = lookDir(q.yaw, clamp(q.pitch, -.75, .7)), far = 1.15 + e.r + (e.mass > 26 ? .5 : 0); x += q.mv.x + d.x * far + Math.cos(q.yaw) * .18; y += q.mv.y + EYE - .42 + d.y * far - (e.mass > 26 ? .5 : 0); z += q.mv.z + d.z * far - Math.sin(q.yaw) * .18; } x /= crew.length; y /= crew.length; z /= crew.length;
    const fl = floorAt(this.level, x, z, .1, p.mv.y + 1.2) + e.r, sag = crew.length > 1 ? 1 : clamp(1.35 - e.mass / 90, .25, 1); y = y < fl ? fl : fl + (y - fl) * sag; const dx = x - e.x, dy = y - e.y, dz = z - e.z, d = Math.hypot(dx, dy, dz); if (d > 5) { this.drop(p); return; } const k = Math.min(18, 26 / Math.max(1, d)); this.vel(e, clamp(dx * k, -20, 20) + p.mv.vx * .4, clamp(dy * k, -20, 20), clamp(dz * k, -20, 20) + p.mv.vz * .4, true);
    if (e.tail) { const v = e.tail.linvel(); e.tail.setLinvel({ x: v.x * .75 + p.mv.vx * .1, y: Math.min(v.y, 0) - .5, z: v.z * .75 + p.mv.vz * .1 }, true); } this.face(e, p.yaw + Math.PI / 2, 9);
    if (e.kind === EK.fish && !this.dead(e)) { e.data += DT; if (e.data > 2.2) { e.data = 0; this.drop(p); this.vel(e, this.rng.range(-3, 3), 6, this.rng.range(-3, 3), true); this.hurt(p, 3, 0, 2, 0); } }
  }
  /** A dead fish in your arms is as good as money to the slot machine. */
  private intoSlots(p: Player, e: Ent): boolean { return e.kind === EK.fish && this.dead(e) && aimed(this.level, p.mv, p.yaw, p.pitch, [])?.spot?.id === 'slots' && this.onFeed(e, p); }
  /** Beside the grill, letting go of a fish lays it on the grill. */
  private ontoGrill(p: Player, e: Ent): boolean {
    const g = this.level.structs.find(o => o.t === 'grill'); if (!g || !atGrill(this.level, p.mv) || e.mass > 26 || !(e.kind === EK.fish && this.dead(e) || e.kind === EK.prop && e.sub === PROP.steak)) return false;
    this.drop(p); const n = this.ents.filter(o => o !== e && Math.hypot(o.x - g.x, o.z - g.z) < 1.1 && o.y > g.y + .8 && o.y < g.y + 1.7).length, k = [0, -.55, .55][n % 3]!, x = g.x + Math.cos(g.yaw) * k, z = g.z - Math.sin(g.yaw) * k, y = g.y + 1.06 + e.r, q = qyaw(g.yaw); e.thrown = null;
    for (const b of [e.body, e.tail]) if (b) { b.setTranslation({ x, y, z }, true); b.setRotation(q, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); } e.x = x; e.y = y; e.z = z; this.fx(FX.sizzle, x, y, z); return true;
  }
  /** Turn a body towards a heading, upright, without teleporting it. */
  face(e: Ent, yaw: number, k: number, pitch = 0) { if (!e.body) return; const f = qrot(e.q, { x: 0, y: 0, z: 1 }), u = qrot(e.q, { x: 0, y: 1, z: 0 }), cp = Math.cos(pitch), tx = -Math.sin(yaw) * cp, ty = Math.sin(pitch), tz = -Math.cos(yaw) * cp, ux = -Math.sin(yaw) * -ty, uy = cp, uz = -Math.cos(yaw) * -ty; e.body.setAngvel({ x: (f.y * tz - f.z * ty + u.y * uz - u.z * uy) * k, y: (f.z * tx - f.x * tz + u.z * ux - u.x * uz) * k, z: (f.x * ty - f.y * tx + u.x * uy - u.y * ux) * k }, true); if (e.tail) { const q = e.tail.rotation(), g = qrot(q, { x: 0, y: 0, z: 1 }), h = qrot(q, { x: 0, y: 1, z: 0 }), kk = k * .6; e.tail.setAngvel({ x: (g.y * tz - g.z * ty + h.y * uz - h.z * uy) * kk, y: (g.z * tx - g.x * tz + h.z * ux - h.x * uz) * kk, z: (g.x * ty - g.y * tx + h.x * uy - h.y * ux) * kk }, true); } }

  // ------------------------------------------------------------ one step of the world
  /** Is there somewhere to stand within this many metres? */
  private landIn(x: number, z: number, m: number) { for (let k = 0; k < 36; k++) { const a = k * .5236, d = m * (Math.floor(k / 12) + 1) / 3; if (groundAt(this.level, x + Math.cos(a) * d, z + Math.sin(a) * d) > .4) return true; } return false; }
  /** `near`: close enough to land to be cast at. */
  private newShoal(near = false): Shoal { const L = this.level, plenty = !this.force.length && this.shoals.filter(o => o.sp === this.want).length > 2; let sp = this.pickSpecies(1); for (let i = 0; plenty && sp === this.want && i < 12; i++) sp = this.pickSpecies(1); /* the fish a job names stay, so three shoals of them are enough */ for (let i = 0; i < 60; i++) { const a = this.rng.range(0, 6.28), r = this.rng.range(24, 68), x = Math.cos(a) * r, z = Math.sin(a) * r; if (near && !this.landIn(x, z, 15)) continue; if (groundAt(L, x, z) < -1.6 && !L.holes.length || groundAt(L, x, z) < -1.6 && Math.hypot(x, z + 14) > 20) return { sp, x, z, dir: this.rng.range(0, 6.28), t: this.rng.range(20, 60), claimed: -1 }; } return { sp, x: 0, z: 66, dir: 0, t: 20, claimed: -1 }; }
  pickSpecies(rare: number): number { if (this.force.length) return this.force.shift()!; const l = SPECIES.map((s, i) => ({ s, i })).filter(o => o.s.isle === this.level.isle); return l[this.rng.weighted(l.map(o => Math.pow(o.s.w, 1 / rare) * (o.i === this.want ? 3 : 1)))]!.i; }
  takeShoal(s: Shoal) { Object.assign(s, this.newShoal()); }
  shoalSnaps(): ShoalSnap[] { return this.shoals.map(s => ({ sp: s.sp, x: s.x, z: s.z, dir: ((s.dir % 6.2832) + 6.2832) % 6.2832 })); }

  private playerStep(p: Player, i: Input) {
    const L = this.level, down = i.buttons & ~p.prev, up = p.prev & ~i.buttons; p.prev = i.buttons; p.lag = clamp((this.tick - i.vt) & 0xffff, 0, 0x7fff) > 60 ? 0 : (this.tick - i.vt) & 0xffff; const dy = wrapAngle(i.yaw - p.yaw); p.spin = p.spinT > 0 && Math.sign(dy || p.spin) === Math.sign(p.spin || dy) ? p.spin + dy : Math.abs(dy) > .01 ? dy : p.spin * .9; p.spinT = Math.abs(dy) > .012 ? .35 : p.spinT - DT; if (p.spinT <= 0) p.spin = 0; if (Math.abs(p.spin) > TRICK.spin) p.spunT = this.tick + TRICK.spun * TICK;
    p.yaw = i.yaw; p.pitch = i.pitch; p.using = p.aiming = false; const M = p.mv; M.mul = p.buff > 0 ? 1.12 : 1; if (p.shock > 0) M.mul *= .25; const wasAir = !M.ground && !M.swim, vy = M.vy, wasSwim = M.swim;
    if (p.downT > 0) { stepMove(M, { ...i, buttons: 0, mx: 0, mz: 0 }, L); return; }
    if (M.wet) { this.afloat(p, down, i.buttons); this.move(p, i, wasAir, vy, wasSwim); if (!M.wet) p.cd = Math.max(p.cd, .25); /* first it has to be drawn */ return; }
    const slot = i.slot === 0 || (i.slot <= WEAPONS.length && this.owned[i.slot - 1]) ? i.slot : p.slot; if (slot !== p.slot && !p.carry) { p.slot = slot; p.charge = 0; p.cd = Math.max(p.cd, .16); stopReload(p); if (p.fishing.st !== FS.fight) resetFishing(p); }
    if (down & BT.emote) { p.emote = 1.4; this.fx(FX.wave, M.x, M.y + 1.6, M.z, p.id); }
    if (p.carry) { this.carryTick(p); const e = this.find(p.carry); if (e) { if (e.kind === EK.prop && e.sub === PROP.steak && down & BT.use) { this.fx(FX.eat, M.x, M.y + 1.2, M.z, p.id); this.remove(e); p.hp = 100; p.buff = 90; p.cd = .4; this.onCook(p.id); } else { if (i.buttons & BT.use) p.charge = Math.min(1, p.charge + DT / .7); if (up & BT.use && p.charge > 0) { this.toss(p, p.charge); p.charge = 0; p.cd = .3; } else if (down & BT.grab && !this.ontoGrill(p, e) && !this.intoSlots(p, e)) this.drop(p); } } }
    else {
      if (down & BT.grab) this.interact(p); else if (i.buttons & BT.grab) this.helpUp(p);
      if (p.slot === 0) fishingTick(this, p, (i.buttons & BT.use) !== 0, (down & BT.use) !== 0, (up & BT.use) !== 0); else { if (p.fishing.st) resetFishing(p); weaponTick(this, p, i.buttons, down, up); }
    }
    this.move(p, i, wasAir, vy, wasSwim);
  }
  private move(p: Player, i: Input, wasAir: boolean, vy: number, wasSwim: boolean) {
    const L = this.level, M = p.mv; stepMove(M, i, L); if (this.boss) bossSolid(this.boss, M); if (M.swim && !wasSwim && wasAir && vy < -3) this.fx(FX.splash, M.x, 0, M.z, vy < -9 ? 2 : 1); if (M.ground && wasAir && vy < -19) this.hurt(p, (-vy - 18) * 3.2);
    for (const l of L.lava) if (Math.hypot(M.x - l.x, M.z - l.z) < l.r && M.y < l.y + .45) { if (this.hurt(p, 16, 0, 10, 0)) p.burn = 2; }
  }
  /** Swimming takes both hands. What you carried floats off, what you held is put away and stays the same until you are ashore, and the only thing left to do with your hands is to push. */
  private afloat(p: Player, down: number, buttons: number) {
    if (p.carry) this.drop(p); p.charge = 0; p.sighted = false; stopReload(p); if (p.fishing.st) resetFishing(p); if (down & BT.emote) { p.emote = 1.4; this.fx(FX.wave, p.mv.x, p.mv.y + 1.6, p.mv.z, p.id); }
    if (down & BT.grab) { const t = this.aim(p); if (t?.e) this.push(p, t.e); else if (!t) { const f = this.close(p); if (f) this.push(p, f); else this.interact(p); } else this.interact(p); } else if (buttons & BT.grab) this.helpUp(p);
  }
  /** A live fish within a kick of you, in front. */
  private close(p: Player): Ent | null { const d = lookDir(p.yaw, 0); let b: Ent | null = null, bd = 1.7; for (const e of this.ents) if (e.kind === EK.fish && !this.dead(e) && e.body && !(e.flags & EF.held)) { const c = nearestOn(e, e, p.mv), x = c.x - p.mv.x, z = c.z - p.mv.z, l = Math.hypot(x, z) - e.r; if (l < bd && Math.abs(e.y - p.mv.y - 1) < 2 && (x * d.x + z * d.z) / (Math.hypot(x, z) || 1) > .4) { bd = l; b = e; } } return b; }
  /** A two-handed shove. It does no harm, but whatever it was has to start again. */
  private push(p: Player, e: Ent) { if (!e.body || e.flags & EF.held || p.cd > 0) return; p.cd = .45; const d = lookDir(p.yaw, 0), v = clamp(9.5 - e.mass * .05, 3.5, 9); this.vel(e, d.x * v, 1.6, d.z * v, true); if (e.fish && !this.dead(e)) { e.fish.leap = null; e.fish.sea = 0; e.fish.cool = Math.max(e.fish.cool, 1.4); this.solid(e, 'all'); } else e.owner = p.id; this.fx(FX.splash, e.x, 0, e.z, 1); }
  private helpUp(p: Player) { for (const q of this.players) if (q !== p && q.online && q.downT > 0 && dist(q.mv, p.mv) < 2.6) { q.reviveT += DT; q.downT += DT; if (q.reviveT > 1.6) this.revive(q, p.id); return; } }
  interact(p: Player) {
    if (this.players.some(q => q !== p && q.online && q.downT > 0 && dist(q.mv, p.mv) < 2.6)) return; const t = this.aim(p); if (t?.e) { this.grab(p, t.e); if (p.fishing.st) resetFishing(p); } else if (t) this.onUse(t.spot!.id, p);
  }
  private playersTick() {
    for (const p of this.players) {
      if (!p.online) continue; p.budget = Math.min(14, p.budget + 1); let n = p.queue.length > 5 ? 3 : p.queue.length > 2 ? 2 : 1; p.silent = p.queue.length ? 0 : p.silent + 1;
      while (n-- > 0 && p.queue.length && p.budget >= 1) { const i = p.queue.shift()!; p.budget--; p.lastSeq = i.seq; this.playerStep(p, i); } if (p.silent > 12) stepMove(p.mv, { seq: 0, buttons: 0, mx: 0, mz: 0, yaw: p.yaw, pitch: 0, slot: 0, vt: 0 }, this.level);
      if (Math.abs(p.mv.t - this.time) > .25) p.mv.t = this.time; p.cd = p.cd < 1.01 * DT ? 0 : p.cd - DT; /* what is left over from adding up sixtieths must not cost a whole tick */ p.hurtT = Math.max(0, p.hurtT - DT); p.emote = Math.max(0, p.emote - DT); p.heat = Math.max(0, p.heat - DT * 2.2); p.buff = Math.max(0, p.buff - DT); p.shock = Math.max(0, p.shock - DT); p.hitT = Math.max(0, p.hitT - DT);
      reloadTick(this, p); if (p.ammo[W.fizz]! < WEAPONS[W.fizz]!.mag && (p.fizzT += DT) >= WEAPONS[W.fizz]!.reload) { p.fizzT = 0; p.ammo[W.fizz]!++; }
      if (p.burn > 0) { p.burn -= DT; if (p.mv.swim) p.burn = 0; p.hp -= 6 * DT; if (p.hp <= 0) { p.hp = .1; p.hurtT = 0; this.hurt(p, 2); } } if (p.hitT <= 0 && p.hp < 100 && p.downT <= 0) p.hp = Math.min(100, p.hp + 9 * DT);
      if (p.downT > 0 && (p.downT -= DT) <= 0) { this.place(p); this.fx(FX.respawn, p.mv.x, p.mv.y, p.mv.z, p.id); } { const b = p.body.translation(), to = { x: p.mv.x, y: p.mv.y + (p.downT > 0 ? -2 : P_HEIGHT / 2), z: p.mv.z }; if (Math.hypot(to.x - b.x, to.y - b.y, to.z - b.z) > LEAP) p.body.setTranslation(to, true); else { /* keys of a friend that arrive all at once: two or three steps in one tick are a quicker player, not a harder push */ const far = Math.hypot(to.x - b.x, to.z - b.z), k = PACE / far; if (far > PACE) p.body.setTranslation({ x: to.x - (to.x - b.x) * k, y: b.y, z: to.z - (to.z - b.z) * k }, true); p.body.setNextKinematicTranslation(to); } }
    }
  }
  /** Floating, sinking and drifting back to the beach. */
  private float(e: Ent) {
    if (!e.body || e.body.isSleeping()) return; const g = groundAt(this.level, e.x, e.z); if (g > .5) { e.wet = 0; return; } const sea = waveAt(this.level.isle, e.x, e.z, this.time, g), sub = clamp((sea - e.y) / (e.r * 2) + .5, 0, 1); if (sub <= 0) { e.wet = Math.max(0, e.wet - DT); return; }
    if (e.wet === 0 && e.vy < -3.5) this.fx(FX.splash, e.x, sea, e.z, e.mass > 20 ? 2 : 1); e.wet += DT; e.burn = 0; const R = Math.max(1, Math.hypot(e.x, e.z)), drift = .9 * DT, k = 1 - 2.4 * sub * DT;
    for (const b of [e.body, e.tail]) if (b) { const v = b.linvel(); b.setLinvel({ x: v.x * k - e.x / R * drift, y: (v.y + sub * 34 * DT) * (1 - 3.2 * sub * DT), z: v.z * k - e.z / R * drift }, true); }
  }
  private entsTick() {
    for (const e of [...this.ents]) {
      e.age += DT; if (e.body) { const t = e.body.translation(), v = e.body.linvel(); e.x = t.x; e.y = t.y; e.z = t.z; e.vx = v.x; e.vy = v.y; e.vz = v.z; e.q = e.body.rotation(); if (e.tail) { const f = qrot(e.tail.rotation(), { x: 0, y: 0, z: 1 }), iq = { x: -e.q.x, y: -e.q.y, z: -e.q.z, w: e.q.w }, l = qrot(iq, f); e.by = Math.atan2(l.x, Math.max(.05, l.z)); e.bx = Math.atan2(l.y, Math.max(.05, Math.hypot(l.x, l.z))); } }
      if (!Number.isFinite(e.x + e.y + e.z)) { this.remove(e); continue; } if (e.y < -14 || Math.hypot(e.x, e.z) > 110) { if (e.home) this.sendHome(e); this.remove(e); continue; }
      if (e.kind !== EK.proj && e.body && !(e.flags & EF.held)) { const g = groundAt(this.level, e.x, e.z), up = g - e.y; if (up > .05) { for (const b of [e.body, e.tail]) if (b) { const t = b.translation(); b.setTranslation({ x: t.x, y: t.y + up + e.r + .05, z: t.z }, true); } this.vel(e, e.vx, Math.max(0, e.vy), e.vz, true); e.y += up + e.r + .05; } } /* nothing may sink into the ground */
      const i = this.tick % HIST; e.hist[i * 3] = e.x; e.hist[i * 3 + 1] = e.y; e.hist[i * 3 + 2] = e.z; e.quiet = Math.max(0, e.quiet - DT);
      if (e.kind === EK.proj) { this.projTick(e); continue; } const floor = this.onFloor(e, .12); if (floor && e.air > .35 && e.quiet <= 0) this.fx(FX.land, e.x, e.y - e.r, e.z, e.mass > 40 ? 3 : e.mass > 12 ? 2 : 1, e.kind === EK.fish ? 1 : 0); e.air = floor || e.wet > 0 || e.flags & EF.held ? 0 : e.air + DT; this.float(e);
      if (!(e.flags & EF.held && e.kind === EK.prop && e.sub === PROP.steak) && (e.ttl -= DT) <= 0) { if (e.kind === EK.prop && e.sub === PROP.barrel) { const { x, y, z, owner } = e; if (e.home) this.sendHome(e); this.remove(e); this.explode(x, y, z, 5, 85, owner); } else this.remove(e); continue; }
      if (e.burn > 0) { e.burn -= DT; e.flags |= EF.burning; e.cook += e.kind === EK.fish && this.dead(e) ? 0 : 0; if (this.tick % 15 === 0) this.damage(e, 5.5, e.burnBy, { x: 0, y: 0, z: 0 }, 0, { quiet: this.tick % 30 !== 0, pierce: true, burn: true }); } else e.flags &= ~EF.burning;
      this.alarm(e); if (e.kind === EK.fish) { if (!this.dead(e)) fishThink(this, e); if (this.dead(e)) this.limp(e, floor); if (this.dead(e) && !e.carriers.length && e.age > 0) { e.fish!.t += DT; if (e.fish!.t > 150) this.remove(e); else this.slip(e); } }
      else if (e.home && e.sub !== PROP.barrel && !e.carriers.length && e.wet > 25) { this.sendHome(e); this.remove(e); }
      // things thrown hard enough hurt
      if (!(e.flags & EF.held) && e.thrown && this.tick - e.thrown.t < 150 && Math.hypot(e.vx, e.vy, e.vz) > 7) for (const o of this.ents) if (o !== e && o.kind === EK.fish && !this.dead(o) && dist(nearestOn(o, o, e), e) < o.r + e.r + .15) { const sp = Math.hypot(e.vx, e.vy, e.vz); this.damage(o, sp * Math.sqrt(e.mass) * .7, e.thrown.by, { x: e.vx / sp, y: .5, z: e.vz / sp }, 6, { styles: [STYLE.bank] }); this.fx(FX.bonk, o.x, o.y, o.z, e.thrown.by, 1); e.thrown.t = -999; break; }
    }
    this.scaleTick(); this.grillTick();
  }
  private sendHome(e: Ent) { if (e.home) this.respawnQ.push({ t: 25, p: e.sub, ...e.home }); }
  projTick(e: Ent) {
    if ((e.ttl -= DT) <= 0) { if (e.sub === PROJ.fizz) this.fizzGo(e); else this.remove(e); return; }
    if (e.sub === PROJ.fire) { if (this.tick % 12 === 0) for (const p of this.up) if (Math.hypot(p.mv.x - e.x, p.mv.z - e.z) < 1 && Math.abs(p.mv.y - e.y) < 1 && p.burn < .5) { p.burn = 1.6; this.hurt(p, 5); } return; }
    if (e.sub === PROJ.fizz) { e.data += DT; if (e.body && e.data > .1 && (this.boss?.near(e.x, e.y, e.z, .5) ?? false)) this.fizzGo(e); return; }
    const g = e.sub === PROJ.flare ? 5 : e.sub === PROJ.spit ? 13 : 0, L = this.level, ox = e.x, oy = e.y, oz = e.z; e.vy -= g * DT; e.x += e.vx * DT; e.y += e.vy * DT; e.z += e.vz * DT; const l = Math.hypot(e.x - ox, e.y - oy, e.z - oz) || 1e-6, d = { x: (e.x - ox) / l, y: (e.y - oy) / l, z: (e.z - oz) / l };
    if (e.sub === PROJ.flare) {
      const lag = Math.max(0, e.data - e.age * TICK), h = this.rayEnts({ x: ox, y: oy, z: oz }, d, l + .1, lag, [], .16), b = this.boss?.ray({ x: ox, y: oy, z: oz }, d, l + .2); if (b) { this.boss!.hit(b, flareHit(e), e.owner, d); this.remove(e); return; }
      const q = e.mult === 2 ? this.up.find(o => Math.hypot(o.mv.x - e.x, o.mv.z - e.z) < .5 && e.y > o.mv.y && e.y < o.mv.y + P_HEIGHT) : undefined; if (q) { if (q.hp > 6) this.hurt(q, Math.min(4, q.hp - 2), d.x * 4, 2, d.z * 4); this.fx(FX.fire, e.x, e.y, e.z, 1); this.remove(e); return; } /* one that came back off an islander */
      if (h) { const p = this.players.find(q => q.id === e.owner), at = { x: ox + d.x * h.t, y: oy + d.y * h.t, z: oz + d.z * h.t }, back = e.mult === 2; h.e.burn = 4; h.e.burnBy = e.owner; if (p) this.damage(h.e, flareHit(e), e.owner, d, 5, { shot: back && e.shot ? { ...e.shot, ads: true, quick: false } : e.shot, far: back || !e.from ? undefined : dist(e.from, at), head: headAt(h.e, this.past(h.e, lag), at), styles: back ? [STYLE.bank] : [] }); else this.damage(h.e, flareHit(e), e.owner, d, 5); this.fx(FX.fire, e.x, e.y, e.z, 1); this.remove(e); return; }
    } else { const p = this.up.find(q => Math.hypot(q.mv.x - e.x, q.mv.z - e.z) < .55 && e.y > q.mv.y - .2 && e.y < q.mv.y + P_HEIGHT + .1); if (p) { this.hurt(p, e.data, d.x * 5, 3, d.z * 5); this.fx(FX.splash, e.x, e.y, e.z, 0); this.remove(e); return; } }
    const t = this.ray({ x: ox, y: oy, z: oz }, d, l + .05).t, n = t < l + .05 ? this.npcAt(ox + d.x * t, oy + d.y * t, oz + d.z * t, .08) : undefined;
    if (n) { const b = this.bounce(n, { x: ox + d.x * t, y: oy + d.y * t, z: oz + d.z * t }, d, e.owner), v = Math.hypot(e.vx, e.vy, e.vz) * .6; this.scare(n, 1, e.owner); this.fx(FX.rico, b.o.x, b.o.y, b.o.z, n.i, e.sub === PROJ.flare ? W.flare : -1); Object.assign(e, { x: b.o.x, y: b.o.y, z: b.o.z, vx: b.d.x * v, vy: b.d.y * v + 2, vz: b.d.z * v, mult: 2 }); return; }
    if (t < l + .05 || e.y < this.sea(e.x, e.z) - .2 && groundAt(L, e.x, e.z) < 0) { this.fx(e.sub === PROJ.flare ? FX.fire : FX.splash, e.x, Math.max(e.y, groundAt(L, e.x, e.z)), e.z, 0); this.remove(e); }
  }
  /** Where a shot goes after hitting an islander: mostly back at whoever fired it. */
  bounce(n: { x: number; z: number }, at: V3, d: V3, by: number): { o: V3; d: V3 } {
    const l = Math.hypot(at.x - n.x, at.z - n.z) || 1, nx = (at.x - n.x) / l, nz = (at.z - n.z) / l, k = 2 * (d.x * nx + d.z * nz), p = this.players.find(q => q.id === by), R = (s: number) => this.rng.range(-s, s), e = p ? this.eye(p) : { x: at.x - d.x * 9, y: at.y - d.y * 9, z: at.z - d.z * 9 }, m = dist(e, at) || 1;
    let x = (d.x - k * nx) * .35 + (e.x - at.x) / m + R(.16), y = (e.y - at.y) / m + R(.12) - .02, z = (d.z - k * nz) * .35 + (e.z - at.z) / m + R(.16); const h = Math.hypot(x, y, z) || 1; x /= h; y /= h; z /= h; return { o: { x: at.x + nx * .06, y: at.y, z: at.z + nz * .06 }, d: { x, y, z } };
  }
  fizzGo(e: Ent) {
    const { x, y, z, owner, size, shot } = e, wet = y < this.sea(x, z) + .1 && this.depth(x, z) > 1; this.remove(e); this.explode(x, y, z, 5.2, WEAPONS[W.fizz]!.dmg * size, owner, false, shot);
    if (wet && this.blastT <= 0 && !this.boss) { this.blastT = 14; const n = 1 + this.rng.int(3); for (let i = 0; i < n; i++) { const p = this.players.find(q => q.id === owner); if (p) { const f = this.spawnFish(this.pickSpecies(1), x + this.rng.range(-1, 1), .6, z + this.rng.range(-1, 1), this.rng.range(.75, 1.1)); launchTo(this, f, p, .5); p.stats.caught++; this.onCatch(f.sub, false, owner, f.size); } } }
  }
  /** A finished fish on a roof slides off, and one behind the counter is thrown back over it. Nothing you have earned may lie where you cannot get it. */
  /** To the physics a fish is a smooth round log, which would roll down any beach. A finished one lies like a sack: on dry ground it stops rolling almost at once, and then stays there until something moves it, unless the ground is steep. Through the air, in the water and in your hands it moves freely, and so does one that still stands on its nose or leans on something: it has to fall over first. */
  private limp(e: Ent, floor: boolean) {
    const F = e.fish!, k = slopeAt(this.level, e.x, e.z), a = qrot(e.q, { x: 0, y: 0, z: 1 }), up = !!e.tail && Math.abs(a.y - k.x * a.x - k.z * a.z) > .3, lies = floor && !up && e.wet <= 0 && e.quiet <= 0 && !(e.flags & EF.held) && e.y - e.r - groundAt(this.level, e.x, e.z) < .35; /* not on a roof: it has to come down from there */
    this.drag(e, lies); if (F.rest) { if (e.body?.isSleeping()) return; F.rest = false; F.still = 0; } /* something ran into it */ if (lies && F.still >= .25 && Math.hypot(k.x, k.z) < .9) { e.body?.sleep(); e.tail?.sleep(); F.rest = true; }
  }
  private drag(e: Ent, lies: boolean) { e.body?.setAngularDamping(lies ? 40 : 1.4); e.tail?.setAngularDamping(lies ? 40 : 2.2); }
  private slip(e: Ent) {
    const F = e.fish!; if (e.flags & EF.held || e.air > .3 || Math.hypot(e.vx, e.vy, e.vz) > .7) { F.still = 0; return; } F.still += DT; if (F.still < 1.6) return; F.still = .6;
    for (const s of this.level.structs) { const top = HIGH[s.t]; if (!top) continue; const dx = e.x - s.x, dz = e.z - s.z, d = Math.hypot(dx, dz), y = e.y - s.y; if (d > 5 * s.s) continue; const c = Math.cos(s.yaw), n = Math.sin(s.yaw), x = dx * c - dz * n, z = dx * n + dz * c;
      if (s.t === 'hut' && Math.abs(x) < 2.75 && z > -2.1 && z < 1.05 && y < 2.2) { const lx = clamp(x, -1.6, 1.6), lz = 1.25, mx = s.x + lx * c + lz * n - e.x, my = s.y + 1.36 + e.r - e.y, mz = s.z - lx * n + lz * c - e.z; for (const b of [e.body, e.tail]) if (b) { const t = b.translation(); b.setTranslation({ x: t.x + mx, y: t.y + my, z: t.z + mz }, true); } this.vel(e, n * 3.6, 2, c * 3.6, true); this.fx(FX.bounce, s.x, s.y + 1.4, s.z, 1); return; } /* up over the counter and out */
      if (y > top * s.s) { const l = d > .2 ? d : 1, a = d > .2 ? 0 : 1; this.vel(e, (dx / l + a) * 2.6, 3.2, dz / l * 2.6, true); return; } }
  }
  private scaleTick() {
    const s = this.level.spots.find(o => o.id === 'scale'); if (!s) return; const top = s.y + .36;
    for (const e of [...this.ents]) { const fish = e.kind === EK.fish && this.dead(e), tooth = e.kind === EK.prop && e.sub === PROP.tooth; if ((!fish && !tooth) || e.flags & EF.held || Math.hypot(e.x - s.x, e.z - s.z) > 1.75 + e.half * .3 || e.y < s.y || e.y > top + 1.5) { if (fish) e.cook = Math.max(0, e.cook - .0001); continue; } if (e.data < 0) { e.data += DT; continue; } if (e.data !== -99 && e.vy > .5) continue;
      if (fish && e.thrown && Math.hypot(e.thrown.x - s.x, e.thrown.z - s.z) > 4) this.extra(e, STYLE.dunk, e.thrown.by, 1); this.onSell(e, e.thrown?.by ?? e.owner); this.remove(e); }
  }
  private grillTick() {
    const g = this.level.structs.find(o => o.t === 'grill'); if (!g) return;
    for (const e of [...this.ents]) { if (e.flags & EF.held || e.mass > 26 || Math.hypot(e.x - g.x, e.z - g.z) > 1.05 || e.y < g.y + .9 || e.y > g.y + 1.7) continue; const fish = e.kind === EK.fish && this.dead(e), st = e.kind === EK.prop && e.sub === PROP.steak; if (!fish && !st) continue; e.cook += DT; if (this.tick % 50 === 0) this.fx(FX.sizzle, e.x, e.y, e.z); if (fish && e.cook > 4.5) { const n = this.spawnProp(PROP.steak, e.x, e.y + .15, e.z); n.owner = e.owner; n.ttl = 240; this.fx(FX.cooked, e.x, e.y, e.z); this.remove(e); } else if (st && e.cook > 14) { this.spawnProp(PROP.burnt, e.x, e.y + .1, e.z).ttl = 40; this.fx(FX.burnt, e.x, e.y, e.z); this.remove(e); } }
  }
  step() {
    this.tick++; this.time = this.tick * DT; this.blastT = Math.max(0, this.blastT - DT); this.playersTick(); this.phys.step(); this.entsTick(); if (this.boss) { this.boss.tick(); if (this.boss) { for (const p of this.players) bossSolid(this.boss, p.mv); this.boss.bounceOff(); } }
    if (this.want >= 0 && this.tick % 30 === 0 && !this.shoals.some(s => s.sp === this.want)) { const s = this.shoals.filter(o => o.claimed < 0).sort((a, b) => a.t - b.t)[0]; if (s) Object.assign(s, this.newShoal(true), { sp: this.want }); } /* a job that names a fish always has some about, where you can get at them */
    for (const s of this.shoals) { const W = s.sp === this.want; if (!W) s.t -= DT; if (s.claimed < 0) { let v = 1.3, to: { x: number; z: number } | null = null; if (W) { let bd = 60; for (const p of this.players) { const f = p.fishing, d = Math.hypot(f.x - s.x, f.z - s.z); if (f.st === FS.wait && !f.shoal && d < bd) { bd = d; to = f; v = 3; } } if (!to && !this.landIn(s.x, s.z, 17)) { to = { x: 0, z: 0 }; v = 2.4; } } /* the ones a job asks for stay in reach, and come to a patient float */
      if (to) s.dir += clamp(wrapAngle(Math.atan2(to.z - s.z, to.x - s.x) - s.dir), -1.6 * DT, 1.6 * DT); else s.dir += Math.sin(this.time * .7 + s.sp) * .6 * DT; const nx = s.x + Math.cos(s.dir) * v * DT, nz = s.z + Math.sin(s.dir) * v * DT; if (groundAt(this.level, nx, nz) < -1.4 && Math.hypot(nx, nz) < 70) { s.x = nx; s.z = nz; } else s.dir += 2.4 * DT; if (s.t <= 0) Object.assign(s, this.newShoal()); } else if (!this.players.some(p => p.id === s.claimed && p.fishing.shoal === s)) s.claimed = -1; }
    for (const r of [...this.respawnQ]) if ((r.t -= DT) <= 0) { this.respawnQ.splice(this.respawnQ.indexOf(r), 1); this.spawnProp(r.p, r.x, r.y, r.z, true); }
  }

  // ------------------------------------------------------------ what everyone gets told
  playerSnap(p: Player): PSnap {
    const f = p.fishing, M = p.mv, F = PF; return { id: p.id, flags: (p.downT > 0 ? F.fallen : 0) | (p.aiming ? F.aiming : 0) | (p.using ? F.using : 0) | (p.prev & BT.sprint && Math.hypot(M.vx, M.vz) > 5.5 ? F.sprint : 0) | (M.ground ? F.ground : 0) | (M.swim ? F.swim : 0) | (M.wet ? F.wet : 0) | (p.reloadT > 0 ? F.reload : 0) | (p.emote > 0 ? F.emote : 0) | (p.burn > 0 ? F.burning : 0) | (p.online ? 0 : F.away) | (p.shock > 0 ? F.shocked : 0) | (p.buff > 0 ? F.buff : 0), x: M.x, y: M.y, z: M.z, yaw: p.yaw, pitch: p.pitch, item: p.slot, hp: p.hp / 100, charge: p.charge, fs: f.st, hx: f.x, hy: f.y, hz: f.z, held: p.carry, tension: f.tension, prog: f.st === FS.fight ? clamp(1 - f.dist / f.dist0, 0, 1) : p.downT > 0 ? clamp(p.reviveT / 1.6, 0, 1) : 0 };
  }
  entSnap(e: Ent): ESnap { return { id: e.id, kind: e.kind, sub: e.sub, flags: e.flags | (e.wet > 0 ? EF.wet : 0), size: e.size, hp: e.max > 0 ? clamp(e.hp / e.max, 0, 1) : 0, bx: e.bx, by: e.by, x: e.x, y: e.y, z: e.z, q: e.q }; }
}
/** The nearest place, starting here, with nothing overhead for a fish that is about to jump. */
export function clearSky(w: World, e: Ent): { x: number; z: number } | null {
  const m = e.r + .45, open = (x: number, z: number) => [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].every(([a, b]) => w.ray({ x: x + a!, y: e.y, z: z + b! }, { x: 0, y: 1, z: 0 }, 5).t > 4.9); if (open(e.x, e.z)) return e;
  for (let r = 1; r <= 8; r++) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + e.id, x = e.x + Math.cos(a) * r, z = e.z + Math.sin(a) * r; if (groundAt(w.level, x, z) < -.6 && open(x, z)) return { x, z }; } return null;
}
/** Send a fish out of the sea in a high arc that comes down on land near a player. */
export function launchTo(w: World, e: Ent, p: Player, k: number) {
  const c = clearSky(w, e); if (c && c !== e) { const mx = c.x - e.x, mz = c.z - e.z; for (const b of [e.body, e.tail]) if (b) { const t = b.translation(); b.setTranslation({ x: t.x + mx, y: t.y, z: t.z + mz }, true); } e.x = c.x; e.z = c.z; }
  const L = w.level, ax = p.mv.x - e.x, az = p.mv.z - e.z, al = Math.max(.5, Math.hypot(ax, az)); let best = { x: p.mv.x, z: p.mv.z, s: -9 };
  for (let i = 0; i < 26; i++) { const a = w.rng.range(-1.3, 1.3), r = w.rng.range(1.8, 5.5), c = Math.cos(a), s = Math.sin(a), dx = (ax * c - az * s) / al, dz = (ax * s + az * c) / al, x = p.mv.x + dx * r, z = p.mv.z + dz * r, f = floorAt(L, x, z, .2, p.mv.y + 1); const sc = (f > .55 ? 2 : -2) - Math.abs(f - p.mv.y) * .4 + w.rng.next() * .5; if (sc > best.s) best = { x, z, s: sc }; }
  const top = Math.max(e.y + 3, p.mv.y + 5.4 + k * 3.4), vy = Math.sqrt(2 * GRAV * (top - e.y)), land = floorAt(L, best.x, best.z, .2, p.mv.y + 1) + .3, T = vy / GRAV + Math.sqrt(2 * Math.max(.5, top - land) / GRAV); w.vel(e, (best.x - e.x) / T, vy, (best.z - e.z) / T, true); w.spinUp(e, 6); e.fish!.mode = 0; e.fish!.t = 0; e.fish!.dazed = T + .7; e.owner = p.id; e.air = .1;
}
