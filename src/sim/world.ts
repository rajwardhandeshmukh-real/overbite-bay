// The authoritative world. Runs only on the host (or in tests); never draws anything.
import RAPIER from '@dimforge/rapier3d-compat';
import { BT, CLOUD_Y, DT, EF, EK, FS, FX, LOST_Y, PF, RODS, SP, SPECIES, TICK, TOOL, TOOLS, UP } from '../shared/content.ts';
import { clamp, distXZ, lookDir, qyaw, Rng, type Q4, type V3 } from '../shared/math.ts';
import { buildLevel, GANTRY, POT, TIDE, type Level } from '../shared/level.ts';
import { EYE, floorAt, newMove, P_HEIGHT, P_RADIUS, stepMove, type Input, type MoveState } from '../shared/move.ts';
import type { Dish } from '../shared/economy.ts';
import type { ESnap, Look, PSnap, ShoalSnap } from '../net/protocol.ts';
import { pickTarget } from '../shared/aim.ts';
import { fishHit, fishThink, newFishState, type FishState } from './fish.ts';
import { sauceTick, toolIdle, toolUse } from './tools.ts';
import { fishingTick, resetFishing, type Fishing } from './fishing.ts';
import type { BossFight } from './bosses.ts';

export interface Air { on: boolean; by: number; x: number; z: number; bounces: number; passes: number; last: number; stun: boolean; still: number; at: number }
export interface Ent {
  id: number; kind: number; sub: number; flags: number; aux: number; aux2: number; r: number;
  body: RAPIER.RigidBody | null; col: RAPIER.Collider | null;
  x: number; y: number; z: number; vx: number; vy: number; vz: number; q: Q4;
  age: number; ttl: number; owner: number; carriers: number[]; fish: FishState | null; air: Air; home: V3 | null;
  tie: { x: number; y: number; z: number; t: number } | null; sauce: number; quiet: number; data: number;
}
export interface Player {
  id: number; look: Look; online: boolean; mv: MoveState; queue: Input[]; lastSeq: number; budget: number; silent: number; prev: number;
  yaw: number; pitch: number; slot: number; rod: number; tools: number[]; cds: number[]; carry: number; charge: number; grip: number;
  fishing: Fishing; fallT: number; hook: { x: number; y: number; z: number; t: number } | null; heat: number; using: boolean; emote: number; sauce: number;
  stats: { caught: number; served: number; style: number; falls: number; bonks: number }; body: RAPIER.RigidBody | null; hurt: number;
}
export interface Shoal { sp: number; x: number; z: number; dir: number; water: number; t: number; claimed: number }

const G = { stat: 1, player: 2, dyn: 4, held: 8, proj: 16 };
const groups = (member: number, filter: number) => (member << 16) | filter;
const GR_STATIC = groups(G.stat, 0xffff), GR_PLAYER = groups(G.player, G.dyn | G.proj), GR_DYN = groups(G.dyn, G.stat | G.player | G.dyn | G.held | G.proj);
const GR_HELD = groups(G.held, G.stat | G.dyn), GR_PROJ = groups(G.proj, G.stat | G.dyn | G.player);
export const GR_RAY = groups(0xffff, G.stat);
export const MAX_FISH = 14;
let ready: Promise<void> | null = null;
export const initPhysics = () => ready ??= RAPIER.init();

export class World {
  phys: RAPIER.World; level: Level; region = 0; ups: boolean[] = [false, false, false, false, false, false]; arena = false;
  tick = 0; ents: Ent[] = []; players: Player[] = []; shoals: Shoal[] = []; fxq: number[][] = [];
  rng: Rng; nextEnt = 1; windX = 0; windZ = 0; gust = { t: 0, x: 0, z: 0, next: 0 }; tide = 0; tideT = 0; boltNext = 0;
  hazards = false; rotors: RAPIER.RigidBody[] = []; statics: RAPIER.Collider[] = []; winch: { ent: number; t: number; by: number } | null = null;
  boss: BossFight | null = null; wanted: number[] = []; tutorialFish = false; gildBonus = 1;
  /** Called when a fish drops in the pot. Returns true if it was eaten. */
  onServe: (d: Dish, by: number, e: Ent) => void = () => {};
  onCaught: (sp: number, gilded: boolean, by: number) => void = () => {};
  onUse: (spot: string, p: Player) => void = () => {};
  onSteal: (n: number) => number = () => 0;

  constructor(seed: number) {
    this.rng = new Rng(seed); this.phys = new RAPIER.World({ x: 0, y: -16, z: 0 }); this.phys.timestep = DT;
    this.level = buildLevel(0); this.setLevel(0, this.ups, false);
  }
  dispose() { this.phys.free(); }

  // ------------------------------------------------------------ level
  setLevel(region: number, ups: readonly boolean[], arena: boolean) {
    this.region = region; this.ups = [...ups]; this.arena = arena; this.clearEnts();
    for (const c of this.statics) this.phys.removeCollider(c, false); for (const b of this.rotors) this.phys.removeRigidBody(b);
    this.statics = []; this.rotors = []; this.level = buildLevel(region, ups, arena); this.winch = null; this.tide = 0; this.tideT = 0; this.windX = this.windZ = 0; this.gust = { t: 0, x: 0, z: 0, next: 12 }; this.boltNext = 6;
    for (const p of this.level.solids) {
      const d = p.k === 'box' ? RAPIER.ColliderDesc.cuboid(p.hx, p.hy, p.hz) : RAPIER.ColliderDesc.cylinder(p.hy, p.hx);
      d.setTranslation(p.x, p.y, p.z).setRotation(qyaw(p.yaw)).setFriction(.8).setRestitution(.1).setCollisionGroups(GR_STATIC);
      this.statics.push(this.phys.createCollider(d));
    }
    for (const r of this.level.rotors) {
      const b = this.phys.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(r.x, r.y, r.z)); this.rotors.push(b);
      for (let i = 0; i < r.blades / 2; i++) this.phys.createCollider(RAPIER.ColliderDesc.cuboid(r.len, r.hy, r.hw).setRotation(qyaw(i * Math.PI / r.blades)).setCollisionGroups(GR_STATIC), b);
    }
    for (const p of this.level.props) this.spawnProp(p.type, p.x, p.y + .2, p.z, true);
    this.shoals = []; for (let i = 0; i < (arena ? 0 : 9); i++) this.shoals.push(this.newShoal());
    for (const p of this.players) this.place(p);
  }
  clearEnts() { for (const e of this.ents) if (e.body) this.phys.removeRigidBody(e.body); this.ents = []; for (const p of this.players) { p.carry = 0; resetFishing(p); } }

  // ------------------------------------------------------------ players
  addPlayer(id: number, look: Look): Player {
    const body = this.phys.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 3, 0));
    this.phys.createCollider(RAPIER.ColliderDesc.capsule(P_HEIGHT / 2 - P_RADIUS, P_RADIUS).setCollisionGroups(GR_PLAYER).setFriction(.2), body);
    const p: Player = {
      id, look, online: true, mv: newMove(0, 0, 0), queue: [], lastSeq: 0, budget: 0, silent: 0, prev: 0, yaw: Math.PI, pitch: 0, slot: 0, rod: 0, tools: [TOOL.pan, TOOL.plunger, -1], cds: TOOLS.map(() => 0),
      carry: 0, charge: 0, grip: 0, fishing: { st: FS.none } as Fishing, fallT: 0, hook: null, heat: 0, using: false, emote: 0, sauce: 0, stats: { caught: 0, served: 0, style: 0, falls: 0, bonks: 0 }, body, hurt: 0,
    };
    resetFishing(p); this.players.push(p); this.players.sort((a, b) => a.id - b.id); this.place(p); return p;
  }
  removePlayer(id: number) { const p = this.players.find(q => q.id === id); if (!p) return; this.drop(p); if (p.body) this.phys.removeRigidBody(p.body); this.players = this.players.filter(q => q !== p); }
  setOnline(p: Player, on: boolean) {
    p.online = on; p.queue = []; if (!on) { this.drop(p); resetFishing(p); }
    p.body?.setEnabled(on); if (on) this.place(p);
  }
  place(p: Player) { const s = this.level.spawns[p.id % 4]!; Object.assign(p.mv, newMove(s.x, s.y + .05, s.z), { held: p.mv.held }); p.fallT = 0; p.carry = 0; p.hook = null; p.body?.setTranslation({ x: s.x, y: s.y + P_HEIGHT / 2, z: s.z }, true); }
  get active() { return this.players.filter(p => p.online); }
  eye(p: Player): V3 { return { x: p.mv.x, y: p.mv.y + EYE, z: p.mv.z }; }
  item(p: Player) { return p.slot === 0 ? 0 : (p.tools[p.slot - 1] ?? -1) + 1; }

  /** Launch a player. Comedy first: they fly, tumble briefly and are fine. */
  knock(p: Player, vx: number, vy: number, vz: number, stumble = .5) {
    if (p.fallT > 0 || !p.online) return;
    p.mv.vx += vx; p.mv.vz += vz; p.mv.vy = Math.max(p.mv.vy, vy); p.mv.ground = false; p.mv.coyote = 0; p.mv.pullT = 0; p.mv.stumble = Math.max(p.mv.stumble, stumble);
    if (stumble >= .5) { this.drop(p); p.charge = 0; }
    if (p.hurt <= 0) { p.hurt = .3; this.fx(FX.playerHit, p.mv.x, p.mv.y + 1, p.mv.z, p.id, Math.hypot(vx, vy, vz)); }
  }
  fx(code: number, x: number, y: number, z: number, a = 0, b = 0) { if (this.fxq.length < 160) this.fxq.push([code, r2(x), r2(y), r2(z), r2(a), r2(b)]); }

  // ------------------------------------------------------------ entities
  mk(kind: number, sub: number, x: number, y: number, z: number, r: number): Ent {
    const e: Ent = { id: this.nextEnt, kind, sub, flags: 0, aux: 0, aux2: 0, r, body: null, col: null, x, y, z, vx: 0, vy: 0, vz: 0, q: { x: 0, y: 0, z: 0, w: 1 }, age: 0, ttl: Infinity, owner: -1, carriers: [], fish: null, air: newAir(), home: null, tie: null, sauce: 0, quiet: 0, data: 0 };
    this.nextEnt = this.nextEnt >= 65000 ? 1 : this.nextEnt + 1; while (this.ents.some(o => o.id === this.nextEnt)) this.nextEnt++;
    this.ents.push(e); return e;
  }
  attach(e: Ent, desc: RAPIER.ColliderDesc, mass: number, o: { friction?: number; bounce?: number; ccd?: boolean; proj?: boolean; lock?: boolean; angDamp?: number } = {}) {
    const bd = RAPIER.RigidBodyDesc.dynamic().setTranslation(e.x, e.y, e.z).setCcdEnabled(!!o.ccd).setAngularDamping(o.angDamp ?? .8); if (o.lock) bd.lockRotations();
    e.body = this.phys.createRigidBody(bd);
    e.col = this.phys.createCollider(desc.setMass(mass).setFriction(o.friction ?? .7).setRestitution(o.bounce ?? .2).setCollisionGroups(o.proj ? GR_PROJ : GR_DYN), e.body);
  }
  remove(e: Ent) {
    if (this.winch?.ent === e.id) this.endWinch();
    for (const id of e.carriers) { const p = this.players.find(q => q.id === id); if (p && p.carry === e.id) p.carry = 0; }
    if (e.body) this.phys.removeRigidBody(e.body); e.body = null; this.ents = this.ents.filter(o => o !== e);
  }
  spawnProp(type: number, x: number, y: number, z: number, home = false): Ent {
    const e = this.mk(EK.prop, type, x, y, z, type === 2 ? .42 : .3);
    const d = type === 2 ? RAPIER.ColliderDesc.cuboid(.34, .34, .34) : RAPIER.ColliderDesc.cylinder(type === 1 ? .22 : .24, type === 1 ? .19 : .29);
    this.attach(e, d, type === 2 ? 5 : 2.5, { friction: .7, bounce: type === 2 ? .15 : .35 }); if (home) e.home = { x, y, z }; return e;
  }
  spawnFish(sp: number, x: number, y: number, z: number, gilded = false, mini = false): Ent {
    const s = SPECIES[sp]!, k = mini ? .62 : 1, r = s.r * k, e = this.mk(EK.fish, sp, x, y, z, s.shape === 'capsule' ? (s.r + s.len * .35) * k : r);
    const d = s.shape === 'capsule' ? RAPIER.ColliderDesc.capsule(s.len * k / 2, r).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }) : s.shape === 'box' ? RAPIER.ColliderDesc.cuboid(s.r * .8, s.r * .72, s.r * 1.15) : RAPIER.ColliderDesc.ball(r);
    this.attach(e, d, s.mass * (mini ? .35 : 1), { friction: s.friction, bounce: Math.min(1, s.bounce), ccd: true, lock: sp === SP.wheel, angDamp: 1.2 });
    e.fish = newFishState(this.rng); if (gilded) e.flags |= EF.gilded; if (mini) e.flags |= EF.mini;
    const fish = this.ents.filter(o => o.kind === EK.fish); if (fish.length > MAX_FISH) { const old = fish.find(o => !o.carriers.length && o !== e && this.winch?.ent !== o.id); if (old) { this.fx(FX.lost, old.x, old.y, old.z, old.sub); this.remove(old); } }
    return e;
  }
  /** Add velocity to a loose thing. Heavy fish shrug most of it off. */
  kick(e: Ent, vx: number, vy: number, vz: number, set = false) {
    if (!e.body) return; const k = e.kind === EK.fish && SPECIES[e.sub]!.big ? .38 : 1, v = e.body.linvel();
    e.body.setLinvel(set ? { x: vx, y: vy, z: vz } : { x: v.x + vx * k, y: v.y + vy * k, z: v.z + vz * k }, true); e.quiet = .12;
    e.body.setAngvel({ x: this.rng.range(-7, 7), y: this.rng.range(-5, 5), z: this.rng.range(-7, 7) }, true);
  }
  isBig(e: Ent) { return e.kind === EK.fish && SPECIES[e.sub]!.big; }
  stunned(e: Ent) { return (e.flags & EF.stunned) !== 0; }
  grounded(e: Ent, extra = .14): boolean { return this.ray(e.x, e.y, e.z, 0, -1, 0, e.r + extra) !== null; }
  ray(x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number): number | null {
    const h = this.phys.castRay(new RAPIER.Ray({ x, y, z }, { x: dx, y: dy, z: dz }), max, true, undefined, GR_RAY); return h ? h.timeOfImpact : null;
  }

  // ------------------------------------------------------------ carrying
  grab(p: Player, e: Ent): boolean {
    if (p.carry || (e.kind !== EK.fish && e.kind !== EK.prop) || !e.body) return false;
    if (e.air.on && e.air.by === p.id && this.tick - e.air.at < 24) return false; // let your own throw leave your hands
    const big = this.isBig(e); if (e.carriers.length && !big) return false;
    if (e.kind === EK.fish && !this.stunned(e) && SPECIES[e.sub]!.grip === 0) { // too spiky to hug
      const d = Math.max(.3, distXZ(p.mv, e)); this.knock(p, (p.mv.x - e.x) / d * 6, 4, (p.mv.z - e.z) / d * 6, .4); return false;
    }
    if (this.winch?.ent === e.id) this.endWinch();
    if (e.air.on && e.air.by >= 0 && e.air.last !== p.id) { e.air.passes++; this.fx(FX.style, e.x, e.y + .5, e.z, 8, p.id); }
    else if (!e.air.on) { const passes = e.air.passes; e.air = newAir(); e.air.passes = passes; }
    e.air.on = false; e.air.last = p.id; e.air.still = 0; e.carriers.push(p.id); e.flags |= EF.held; e.tie = null; p.carry = e.id; p.grip = 0; p.charge = 0;
    e.col?.setCollisionGroups(GR_HELD); this.fx(FX.grab, e.x, e.y, e.z, p.id, e.sub); return true;
  }
  drop(p: Player) {
    const e = this.ents.find(o => o.id === p.carry); p.carry = 0; p.charge = 0; if (!e) return;
    e.carriers = e.carriers.filter(id => id !== p.id); if (!e.carriers.length) { e.flags &= ~EF.held; e.col?.setCollisionGroups(GR_DYN); }
  }
  throwIt(p: Player, power: number) {
    const e = this.ents.find(o => o.id === p.carry); if (!e?.body) { p.carry = 0; return; }
    const big = this.isBig(e), crew = e.carriers.length, d = lookDir(p.yaw, clamp(p.pitch + .12, -1.3, 1.4));
    for (const id of [...e.carriers]) { const q = this.players.find(o => o.id === id); if (q) this.drop(q); }
    const sp = (6 + 12.5 * power) * (big ? (crew > 1 ? .72 : .3) : 1);
    e.body.setLinvel({ x: d.x * sp + p.mv.vx * .5, y: d.y * sp + 1.2, z: d.z * sp + p.mv.vz * .5 }, true); e.body.setAngvel({ x: this.rng.range(-6, 6), y: this.rng.range(-6, 6), z: this.rng.range(-6, 6) }, true);
    const passes = e.air.passes, stun = e.air.stun; e.air = { on: true, by: p.id, x: e.x, z: e.z, bounces: 0, passes, last: p.id, stun, still: 0, at: this.tick }; e.quiet = .15; e.owner = p.id;
    this.fx(FX.throw, e.x, e.y, e.z, p.id, power);
  }
  carryTick(p: Player) {
    const e = this.ents.find(o => o.id === p.carry); if (!e?.body) { p.carry = 0; return; }
    if (e.kind === EK.fish && !this.stunned(e) && !this.isBig(e)) {
      p.grip += DT / (SPECIES[e.sub]!.grip * (e.sauce > 0 ? 2.5 : 1));
      if (p.grip >= 1) { // it wriggles free and slaps you on the way out
        this.drop(p); const a = this.rng.range(0, 6.28); this.kick(e, Math.cos(a) * 3, 6, Math.sin(a) * 3, true); this.knock(p, -Math.cos(a) * 2, 2, -Math.sin(a) * 2, .25);
        this.fx(FX.wriggle, e.x, e.y, e.z, p.id, e.sub); return;
      }
    } else p.grip = 0;
    if (e.carriers[0] !== p.id) return; // the first carrier's tick moves it for everyone
    const big = this.isBig(e), crew = e.carriers.map(id => this.players.find(q => q.id === id)!).filter(Boolean);
    let tx = 0, ty = 0, tz = 0; const reach = big ? 1.35 : 1.05;
    for (const q of crew) { const d = lookDir(q.yaw, clamp(q.pitch, -.9, .8)); tx += q.mv.x + d.x * (reach + e.r * .5); ty += q.mv.y + EYE - .38 + d.y * reach; tz += q.mv.z + d.z * (reach + e.r * .5); }
    const n = crew.length; tx /= n; ty /= n; tz /= n; const lift = !big || n > 1;
    let vx = (tx - e.x) * 13, vy = (ty - e.y) * 13, vz = (tz - e.z) * 13; const max = big ? (lift ? 9 : 2.6) : 24, l = Math.hypot(vx, vy, vz); if (l > max) { vx *= max / l; vy *= max / l; vz *= max / l; }
    const cur = e.body.linvel(); if (!lift) vy = cur.y; // one appliance can only drag a big fish
    e.body.setLinvel({ x: vx, y: vy, z: vz }, true); const w = e.body.angvel(); e.body.setAngvel({ x: w.x * .8, y: w.y * .8, z: w.z * .8 }, true); e.quiet = .1;
    for (const q of crew) if (distXZ(q.mv, e) > 4.5 || Math.abs(q.mv.y - e.y) > 4) this.drop(q);
  }
  // ------------------------------------------------------------ winch
  startWinch(p: Player): boolean {
    if (this.winch) { this.endWinch(); return true; }
    let best: Ent | null = null, bd = 34; for (const e of this.ents) if (this.isBig(e) && this.stunned(e) && !e.carriers.length) { const d = distXZ(e, p.mv); if (d < bd) { bd = d; best = e; } }
    if (!best) return false; this.winch = { ent: best.id, t: 0, by: p.id }; best.tie = null; this.fx(FX.winchOn, best.x, best.y, best.z, best.sub); return true;
  }
  endWinch() { if (!this.winch) return; const e = this.ents.find(o => o.id === this.winch!.ent); if (e) { e.flags &= ~EF.held; e.col?.setCollisionGroups(GR_DYN); } this.winch = null; this.fx(FX.winchOff, GANTRY.x, GANTRY.y, GANTRY.z); }
  winchTick() {
    const w = this.winch; if (!w) return; const e = this.ents.find(o => o.id === w.ent); if (!e?.body || !this.stunned(e) || e.carriers.length) { this.endWinch(); return; }
    w.t += DT; const f = e.fish!; f.stun = Math.max(f.stun, 1.5); // it stays dizzy on the hook
    const d = distXZ(e, POT), sp = this.ups[UP.winch] ? 3.4 : 1.7, ty = d > 1.6 ? 2.35 : 2.1, up = clamp((ty - e.y) * 3, -2, 2.2);
    const go = e.y > ty - .9 ? sp : sp * .25; const k = d > .05 ? Math.min(go, d * 4) / d : 0;
    e.body.setLinvel({ x: (POT.x - e.x) * k, y: up, z: (POT.z - e.z) * k }, true); e.body.setAngvel({ x: 0, y: .8, z: 0 }, true); e.quiet = .1;
    e.col?.setCollisionGroups(w.t > 5 ? groups(G.held, 0) : GR_HELD); // stop snagging on scenery
    if (d < .3) { this.endWinch(); e.body.setLinvel({ x: 0, y: -2, z: 0 }, true); }
  }

  // ------------------------------------------------------------ damage
  daze(e: Ent, amount: number, by: number, hit = false) {
    if (e.kind !== EK.fish || !e.fish || this.stunned(e)) return;
    amount = fishHit(this, e, amount, hit); if (amount <= 0 || !this.ents.includes(e)) return;
    e.fish.daze += amount; e.fish.calm = 2.5;
    if (e.fish.daze >= SPECIES[e.sub]!.tough) this.stun(e, by);
  }
  stun(e: Ent, by: number) {
    const f = e.fish!; f.daze = SPECIES[e.sub]!.tough; f.stun = SPECIES[e.sub]!.stun; e.flags |= EF.stunned; f.loot = this.returnLoot(e);
    const high = !this.grounded(e, .7) && !e.carriers.length; if (high) { e.air.stun = true; this.fx(FX.style, e.x, e.y + .5, e.z, 4, by); }
    e.body?.setGravityScale(1, true); this.fx(FX.stun, e.x, e.y + e.r, e.z, e.sub, high ? 1 : 0);
  }
  returnLoot(e: Ent): number { const f = e.fish!; if (f.loot > 0) { const n = this.onSteal(-f.loot); this.fx(FX.coins, e.x, e.y + .5, e.z, n, 0); } const h = this.ents.find(o => o.id === f.prey); if (h) h.flags &= ~EF.held; f.prey = 0; return 0; }
  /** Radial blast from pepper, stomps, lightning and giants. */
  blast(x: number, y: number, z: number, r: number, power: number, dazeAmt: number, by: number, o: { players?: number; lift?: number; ground?: boolean } = {}) {
    for (const e of [...this.ents]) {
      if (!e.body || e.carriers.length) continue; const d = Math.hypot(e.x - x, e.y - y, e.z - z); if (d > r + e.r) continue;
      const k = 1 - .6 * d / (r + e.r), h = Math.max(.2, distXZ(e, { x, z })); this.kick(e, (e.x - x) / h * power * k, (o.lift ?? power * .7) * k, (e.z - z) / h * power * k); if (dazeAmt) this.daze(e, dazeAmt * k, by, true);
    }
    const pp = o.players ?? power; if (pp > 0) for (const p of this.active) {
      const d = Math.hypot(p.mv.x - x, p.mv.y + .7 - y, p.mv.z - z); if (d > r + .4 || (o.ground && !p.mv.ground)) continue;
      const k = 1 - .5 * d / (r + .4), h = Math.max(.2, distXZ(p.mv, { x, z })); this.knock(p, (p.mv.x - x) / h * pp * k, (o.lift ?? pp * .7) * k, (p.mv.z - z) / h * pp * k, .55);
    }
  }

  // ------------------------------------------------------------ shoals
  newShoal(): Shoal {
    const L = this.level; let sp: number;
    const missing = this.wanted.filter(s => !this.shoals.some(h => h.sp === s)); // whatever is on the order board is always swimming somewhere
    if (this.tutorialFish) sp = SP.crumb; else if (missing.length) sp = this.rng.pick(missing); else sp = this.rng.weighted(SPECIES.map(s => s.weights[this.region as 0 | 1 | 2]));
    const counts = L.waters.map((_, i) => this.shoals.filter(h => h.water === i).length - (i === 0 ? 2 : 0)); const water = counts.indexOf(Math.min(...counts)), w = L.waters[water]!, a = this.rng.range(0, 6.28), r = w.r * Math.sqrt(this.rng.next());
    return { sp, water, x: w.x + Math.cos(a) * r, z: w.z + Math.sin(a) * r, dir: this.rng.range(0, 6.28), t: 0, claimed: -1 };
  }
  shoalTick() {
    if (!this.shoals.length) return;
    for (const h of this.shoals) {
      h.t += DT; if (h.claimed >= 0) continue; const w = this.level.waters[h.water]!, dx = w.x - h.x, dz = w.z - h.z, d = Math.hypot(dx, dz);
      if (d > w.r) { const want = Math.atan2(dz, dx); h.dir += Math.atan2(Math.sin(want - h.dir), Math.cos(want - h.dir)) * .04; } else h.dir += (this.rng.next() - .5) * .09;
      h.x += Math.cos(h.dir) * 1.1 * DT; h.z += Math.sin(h.dir) * 1.1 * DT;
    }
    if (this.tick % 90 === 0) { // rotate stock so nothing ordered is ever unavailable
      const missing = this.wanted.some(s => !this.shoals.some(h => h.sp === s)); const old = this.shoals.filter(h => h.claimed < 0 && !this.wanted.includes(h.sp)).sort((a, b) => b.t - a.t)[0];
      if (old && (missing || old.t > 70)) { this.shoals = this.shoals.filter(h => h !== old); this.shoals.push(this.newShoal()); }
    }
  }
  takeShoal(h: Shoal) { this.shoals = this.shoals.filter(o => o !== h); this.shoals.push(this.newShoal()); }

  // ------------------------------------------------------------ one player input
  runInput(p: Player, inp: Input) {
    p.lastSeq = inp.seq; p.yaw = inp.yaw; p.pitch = inp.pitch; const down = inp.buttons & ~p.prev, up = p.prev & ~inp.buttons; p.prev = inp.buttons;
    for (let i = 0; i < p.cds.length; i++) if (p.cds[i]! > 0) p.cds[i]! -= DT; if (p.hurt > 0) p.hurt -= DT; if (p.emote > 0) p.emote -= DT; if (p.sauce > 0) p.sauce -= DT; if (p.hook && (p.hook.t -= DT) <= 0) p.hook = null;
    if (p.fallT > 0) { p.mv.held = inp.buttons & BT.jump ? 1 : 0; return; }
    if (inp.slot !== p.slot) { p.slot = inp.slot; p.charge = 0; p.using = false; if (p.slot !== 0) resetFishing(p); }
    const m = p.mv, e = p.carry ? this.ents.find(o => o.id === p.carry) : null, it = this.item(p), fighting = p.fishing.st === FS.fight;
    m.mul = (e ? (this.isBig(e) ? (e.carriers.length > 1 ? .68 : .34) : .92) : 1) * (fighting ? .45 : p.fishing.st >= FS.fly ? .8 : 1) * (p.sauce > 0 ? .6 : 1) * (this.tide > .5 && this.inLow(m.x, m.z) ? .6 : 1);
    m.windX = this.windX * (m.ground ? .55 : 1); m.windZ = this.windZ * (m.ground ? .55 : 1);
    if (this.tide > .4 && m.y < -1 && this.inLow(m.x, m.z)) { m.windX += Math.sign(m.x) * 2.4 * this.tide; m.slip = .2; }
    stepMove(m, inp, this.level);
    const use = (inp.buttons & BT.use) !== 0, able = m.stumble <= 0;
    if (down & BT.emote) { p.emote = 1.4; this.fx(FX.emote, m.x, m.y + 1.6, m.z, p.id); }
    if ((down & BT.grab) && able) {
      if (e) { const near = e.kind === EK.fish && distXZ(m, POT) < 3.3; if (near) this.toPot(p, e); else this.drop(p); }
      else {
        const t = pickTarget(this.eye(p), p.yaw, p.pitch, this.ents, this.level.spots, p.fishing.st);
        if (t?.ent) this.grab(p, t.ent as Ent); else if (t?.spot) { if (t.spot.id === 'winch') { if (!this.startWinch(p)) this.fx(FX.bonkMiss, m.x, m.y + 1, m.z, p.id, 1); } else this.onUse(t.spot.id, p); }
      }
    }
    p.using = false;
    if (p.carry) {
      if (use && able && !(down & BT.use) && p.charge >= 0) p.charge = Math.min(1, p.charge + DT / .8); else if (down & BT.use) p.charge = .001;
      if ((up & BT.use) && p.charge > 0) { const c = p.charge; p.charge = 0; this.throwIt(p, c); }
      return;
    }
    if (it === 0) fishingTick(this, p, use && able, (down & BT.use) !== 0 && able, (up & BT.use) !== 0);
    else if (it > 0) { if (use && able) toolUse(this, p, it - 1, (down & BT.use) !== 0); else toolIdle(p); }
  }
  inLow(x: number, z: number) { return this.level.low.some(([a, b, c, d]) => x > a - 1 && x < c + 1 && z > b - 1 && z < d + 1); }
  /** Helpful lob when you press E beside the pot. */
  toPot(p: Player, e: Ent) {
    const big = this.isBig(e); if (big && e.carriers.length < 2) { this.drop(p); return; }
    for (const id of [...e.carriers]) { const q = this.players.find(o => o.id === id); if (q) this.drop(q); }
    const t = .5; e.body!.setLinvel({ x: (POT.x - e.x) / t, y: (1.25 - e.y) / t + 8 * t, z: (POT.z - e.z) / t }, true); e.quiet = .3; e.col?.setCollisionGroups(groups(G.held, 0)); e.data = .45; e.owner = p.id; e.air.on = false;
    this.fx(FX.throw, e.x, e.y, e.z, p.id, .2);
  }

  // ------------------------------------------------------------ main step
  step() {
    this.tick++;
    for (const p of this.players) {
      if (!p.online) continue;
      // One input is one tick of movement. The budget stops a client from sending time faster than it passes.
      p.budget = Math.min(18, p.budget + 1); let n = 0;
      while (p.queue.length && p.budget >= 1 && n < 6) { p.budget--; n++; p.silent = 0; this.runInput(p, p.queue.shift()!); }
      if (!n && ++p.silent > 20) this.runInput(p, { seq: p.lastSeq, buttons: 0, mx: 0, mz: 0, yaw: p.yaw, pitch: p.pitch, slot: p.slot });
      this.fallCheck(p); if (p.carry) this.carryTick(p);
      const m = p.mv; p.body!.setNextKinematicTranslation({ x: m.x, y: m.y + P_HEIGHT / 2, z: m.z });
    }
    this.hazardTick(); this.shoalTick(); this.winchTick(); this.boss?.tick(this); sauceTick(this);
    for (const e of [...this.ents]) this.entTick(e);
    this.phys.step(); this.sync();
  }
  fallCheck(p: Player) {
    const m = p.mv; if (p.fallT > 0) {
      p.fallT -= DT; const s = this.level.spawns[p.id % 4]!, k = 1 - p.fallT / 3, t = clamp((k - .25) / .55, 0, 1); // the crane has you
      m.vx = m.vz = 0; m.vy = 0; m.ground = false; m.stumble = 0; m.pullT = 0; const tx = s.x, tz = s.z; m.x += (tx - m.x) * .035 * (t > 0 ? 1 : 0); m.z += (tz - m.z) * .035 * (t > 0 ? 1 : 0); m.y = k < .25 ? -9 : -9 + (s.y + 4.4 + 9) * (t * t * (3 - 2 * t));
      if (p.fallT <= 0) { p.fallT = 0; m.x = tx; m.z = tz; m.vy = 0; this.fx(FX.playerBack, m.x, m.y, m.z, p.id); } return;
    }
    if (m.y < LOST_Y || Math.hypot(m.x, m.z) > 75) { this.fx(FX.playerFall, m.x, CLOUD_Y, m.z, p.id); this.drop(p); resetFishing(p); p.fallT = 3; p.stats.falls++; p.hook = null; p.sauce = 0; }
  }
  hazardTick() {
    const t = this.tick * DT, L = this.level;
    L.rotors.forEach((r, i) => {
      const a = t * r.speed; this.rotors[i]!.setNextKinematicRotation(qyaw(a));
      for (const p of this.active) { const m = p.mv, dx = m.x - r.x, dz = m.z - r.z, d = Math.hypot(dx, dz); if (d > r.len + .3 || d < 1 || m.y > r.y + r.hy - .05 || m.y + P_HEIGHT < r.y - r.hy || p.hurt > 0) continue;
        const along = Math.cos(a) * dx - Math.sin(a) * dz, perp = Math.sin(a) * dx + Math.cos(a) * dz; if (Math.abs(perp) < r.hw + P_RADIUS && Math.abs(along) < r.len + .3) { const s = Math.sign(along) * r.speed * d * 1.6; this.knock(p, -Math.sin(a) * s + dx / d * 4, 5.5, -Math.cos(a) * s + dz / d * 4, .5); } }
    });
    if (!this.hazards) { this.windX *= .95; this.windZ *= .95; this.tide = Math.max(0, this.tide - DT); return; }
    if (this.region === 0) {
      const c = (this.tideT += DT) % TIDE.period, up0 = TIDE.period - TIDE.up; if (c >= up0 - TIDE.warn && c - DT < up0 - TIDE.warn) this.fx(FX.tideWarn, 0, 3, 8); if (c >= up0 && c - DT < up0) this.fx(FX.tide, 0, -1, 6);
      this.tide = c >= up0 ? clamp(Math.min((c - up0) / 1.5, (TIDE.period - c) / 1.5), 0, 1) : 0;
      if (this.tide > .3) for (const e of this.ents) if (e.body && !e.carriers.length && e.y < -.7 && this.inLow(e.x, e.z)) { const v = e.body.linvel(); e.body.setLinvel({ x: v.x + Math.sign(e.x) * 7 * DT, y: v.y + 10 * DT, z: v.z }, true); e.quiet = .1; }
    } else if (this.region === 1) {
      const g = this.gust; if (g.t > 0) { g.t -= DT; const k = Math.min(1, (4 - g.t) * 1.5, g.t * 1.5); this.windX = g.x * k; this.windZ = g.z * k; for (const e of this.ents) if (e.body && !e.carriers.length && !this.isBig(e) && e.kind !== EK.puddle) { const v = e.body.linvel(); e.body.setLinvel({ x: v.x + this.windX * 1.5 * DT, y: v.y, z: v.z + this.windZ * 1.5 * DT }, true); } if (g.t <= 0) { this.windX = this.windZ = 0; g.next = this.rng.range(20, 28); } }
      else { const n = g.next; g.next -= DT; if (n > 2.5 && g.next <= 2.5) { const a = this.rng.range(0, 6.28); g.x = Math.cos(a) * 5.4; g.z = Math.sin(a) * 5.4; this.fx(FX.gustWarn, g.x, 0, g.z); } if (g.next <= 0) { g.t = 4; this.fx(FX.gust, g.x, 0, g.z); } }
    } else {
      this.boltNext -= DT; if (this.boltNext <= 0) { this.boltNext = this.rng.range(6.5, 10.5) / (1 + (this.active.length - 1) * .2); const q = this.rng.next() < .6 && this.active.length ? this.rng.pick(this.active).mv : { x: this.rng.range(-9, 9), z: this.rng.range(-4, 12) }; this.lightning(q.x + this.rng.range(-1.4, 1.4), q.z + this.rng.range(-1.4, 1.4), 1.7, 2.3); }
    }
  }
  /** A glowing circle, then a strike. Handy for stunning fish if you lure them in. */
  lightning(x: number, z: number, delay: number, r: number) { const f = floorAt(this.level, x, z, .3, 3); if (f === -Infinity) return; if (x > -8.6 && x < 8.6 && z < -6) return; const e = this.mk(EK.marker, 0, x, f + .03, z, r); e.ttl = delay; e.data = delay; this.fx(FX.strikeWarn, x, f, z, r, delay); }

  entTick(e: Ent) {
    e.age += DT; e.ttl -= DT; if (e.quiet > 0) e.quiet -= DT; if (e.sauce > 0) { e.sauce -= DT; if (e.sauce <= 0) e.flags &= ~EF.sauced; }
    if (e.kind === EK.marker) { e.aux = clamp(1 - e.ttl / e.data, 0, 1); e.aux2 = clamp(e.r / 10, 0, 1); if (e.ttl <= 0) { this.remove(e); if (e.sub === 0) { this.fx(FX.strike, e.x, e.y, e.z, e.r); this.blast(e.x, e.y + .3, e.z, e.r, 5, 80, -1, { lift: 8, players: 6 }); } } return; }
    if (e.kind === EK.puddle) {
      e.aux = clamp(e.ttl / 10, 0, 1); if (e.ttl <= 0) { this.remove(e); return; } if (this.tick % 6) return;
      for (const o of this.ents) if (o.fish && o.y - e.y < o.r + .35 && distXZ(o, e) < 1.1 + o.r * .5) { o.sauce = Math.max(o.sauce, 4); o.flags |= EF.sauced; }
      for (const p of this.active) if (p.mv.ground && Math.abs(p.mv.y - e.y) < .3 && distXZ(p.mv, e) < 1.1) p.mv.slip = .35; return;
    }
    if (e.data > 0 && e.body && e.kind === EK.fish) { e.data -= DT; if (e.data <= 0) e.col?.setCollisionGroups(GR_DYN); }
    if (e.tie && e.body && !e.carriers.length) {
      e.tie.t -= DT; const dx = e.tie.x - e.x, dy = e.tie.y - e.y, dz = e.tie.z - e.z, d = Math.hypot(dx, dy, dz);
      if (d > 1.1) { const v = e.body.linvel(), k = Math.min(3, (d - 1.1) * 2.2); e.body.setLinvel({ x: v.x * .9 + dx / d * k, y: v.y * .9 + dy / d * k, z: v.z * .9 + dz / d * k }, true); }
      if (e.tie.t <= 0 || d > 9) { e.tie = null; e.flags &= ~EF.tied; }
    } else if (e.flags & EF.tied && !e.tie) e.flags &= ~EF.tied;
    if (e.fish) fishThink(this, e); else if (e.ttl <= 0 && (e.kind === EK.pepper || e.kind === EK.dumpling)) {
      this.remove(e); if (e.kind === EK.pepper) { this.fx(FX.boom, e.x, e.y, e.z, 4.6); this.blast(e.x, e.y - .2, e.z, 4.6, 9.5, 66, e.owner, { players: 8 }); this.boss?.hurtAt(this, e.x, e.y, e.z, 4, 34, e.owner); } else this.fx(FX.splat, e.x, e.y, e.z, 1); return;
    }
    if (e.kind === EK.dumpling) this.dumplingTick(e);
  }
  dumplingTick(e: Ent) {
    if (e.data > 0) { if (this.boss?.hurtAt(this, e.x, e.y, e.z, .8, 15, e.owner)) { this.fx(FX.splat, e.x, e.y, e.z, 1); this.remove(e); } return; } // batted back
    for (const p of this.active) if (Math.hypot(p.mv.x - e.x, p.mv.y + .7 - e.y, p.mv.z - e.z) < .85 && p.fallT <= 0) { this.knock(p, e.vx * .5, 5, e.vz * .5, .5); p.sauce = 1.5; this.fx(FX.splat, e.x, e.y, e.z, 1); this.remove(e); return; }
  }
  /** After physics: copy positions, notice impacts, bounces, landings, losses and pot deliveries. */
  sync() {
    for (const e of [...this.ents]) {
      const b = e.body; if (!b) continue; const t = b.translation(), v = b.linvel(), q = b.rotation(), dv = Math.hypot(v.x - e.vx, v.y - e.vy, v.z - e.vz);
      if (!Number.isFinite(t.x + t.y + t.z)) { this.remove(e); continue; }
      e.x = t.x; e.y = t.y; e.z = t.z; e.q = { x: q.x, y: q.y, z: q.z, w: q.w }; const sp = Math.hypot(v.x, v.y, v.z);
      if (sp > 30) b.setLinvel({ x: v.x * 30 / sp, y: v.y * 30 / sp, z: v.z * 30 / sp }, true);
      if (e.quiet <= 0 && !e.carriers.length) {
        if (dv > 3.2) { this.fx(FX.impact, e.x, e.y, e.z, Math.min(1, dv / 14), e.kind === EK.fish ? e.sub : 100 + e.sub); e.quiet = .1; if (e.air.on) { e.air.bounces++; this.fx(FX.bounce, e.x, e.y, e.z, e.air.bounces); } if (e.kind === EK.prop && e.air.on) this.propHit(e, dv); }
        if (e.air.on) { e.air.still = sp < 1.4 ? e.air.still + DT : 0; if (e.air.still > .35) { const s = e.air.stun; e.air = newAir(); e.air.stun = s; } }
      }
      if (e.air.on && e.owner >= 0 && sp > 6 && this.boss?.hurtAt(this, e.x, e.y, e.z, .4 + e.r, e.kind === EK.fish ? 20 : 14, e.owner)) { e.air.on = false; this.kick(e, -v.x * 1.3, 4, -v.z * 1.3); }
      e.vx = v.x; e.vy = v.y; e.vz = v.z;
      const mat = this.level.mat; if (mat && e.y < 1 + e.r && !e.carriers.length && distXZ(e, mat) < mat.r && v.y <= .5 && this.winch?.ent !== e.id) { const f = .92; b.setLinvel({ x: (POT.x - e.x) / f, y: 1.5 / f + 8 * f, z: (POT.z - e.z) / f }, true); e.quiet = .2; if (!e.air.on) { e.air = { ...newAir(), on: true, by: e.owner, last: e.owner, x: e.x, z: e.z, stun: e.air.stun }; } e.air.bounces++; this.fx(FX.jumpPad, mat.x, .2, mat.z); }
      if (e.fish) {
        if (!e.carriers.length && Math.abs(e.y - POT.rim) < .75 + e.r * .6 && distXZ(e, POT) < POT.r + .05 && v.y < 3 && !this.arena && this.potted(e)) continue;
        if (e.y > 3.5 && e.y < 6 && Math.abs(e.x) < 9.2 && e.z < -6 && e.z > -15 && sp < 2) this.kick(e, 0, 3, 5); // off the roof, please
        if (e.y > 15 || e.y < LOST_Y || Math.hypot(e.x, e.z) > 60) { this.fx(FX.lost, e.x, Math.max(e.y, CLOUD_Y), e.z, e.sub); this.returnLoot(e); this.remove(e); continue; }
      } else if (e.y < LOST_Y) { if (e.home) { b.setTranslation({ x: e.home.x, y: e.home.y + 3, z: e.home.z }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); e.vx = e.vy = e.vz = 0; e.quiet = .2; } else this.remove(e); }
    }
    const m = this.level.mat; if (m) for (const p of this.active) if (p.mv.ground && distXZ(p.mv, m) < m.r) { p.mv.vy = 10.5; p.mv.ground = false; p.mv.coyote = 0; this.fx(FX.jumpPad, m.x, .2, m.z); }
  }
  propHit(e: Ent, dv: number) { for (const o of this.ents) if (o.fish && Math.hypot(o.x - e.x, o.y - e.y, o.z - e.z) < o.r + e.r + .25) { this.daze(o, Math.min(26, dv * 2), e.owner, true); this.fx(FX.bonk, o.x, o.y, o.z, e.owner, .6); break; } }
  potted(e: Ent): boolean {
    if (!this.stunned(e)) { const a = this.rng.range(-.9, .9); e.body!.setLinvel({ x: Math.sin(a) * 5, y: 8, z: Math.cos(a) * 6 }, true); e.vx = Math.sin(a) * 5; e.vy = 8; e.vz = Math.cos(a) * 6; e.quiet = .3; this.fx(FX.spitOut, POT.x, POT.rim, POT.z, e.sub); return true; }
    const a = e.air, by = a.by >= 0 ? a.by : e.owner, dish: Dish = { sp: e.sub, gilded: !!(e.flags & EF.gilded), mini: !!(e.flags & EF.mini), sauced: !!(e.flags & EF.sauced), dist: a.on ? distXZ({ x: a.x, z: a.z }, POT) : 0, bounces: a.on ? a.bounces : 0, airStun: a.stun, passes: a.passes };
    this.remove(e); this.onServe(dish, by, e); return true;
  }

  // ------------------------------------------------------------ views for snapshots
  playerSnap(p: Player): PSnap {
    const m = p.mv, f = p.fishing, e = p.carry; let fl = 0; if (m.ground) fl |= PF.ground; if ((p.prev & BT.sprint) && Math.hypot(m.vx, m.vz) > 6) fl |= PF.sprint; if (m.stumble > 0) fl |= PF.stumble; if (p.fallT > 0) fl |= PF.fallen; if (e) fl |= PF.carrying; if (p.using) fl |= PF.using; if (p.prev & BT.aim) fl |= PF.aiming; if (p.emote > 0) fl |= PF.emote; if (p.hook) fl |= PF.grapple; if (p.sauce > 0) fl |= PF.sauced; if (!p.online) fl |= PF.offline;
    const h = p.hook ?? (f.st >= FS.fly ? f : m); return { id: p.id, flags: fl, x: m.x, y: m.y, z: m.z, yaw: p.yaw, pitch: p.pitch, item: Math.max(0, this.item(p)), charge: p.charge, fs: f.st, hx: h.x, hy: h.y, hz: h.z, held: e, tension: f.tension, prog: f.st === FS.fight ? clamp(1 - f.dist / f.dist0, 0, 1) : 0 };
  }
  entSnap(e: Ent): ESnap { const f = e.fish; return { id: e.id, kind: e.kind, sub: e.sub, flags: e.flags | (e.air.on ? EF.air : 0), aux: f ? (this.stunned(e) ? f.stun / SPECIES[e.sub]!.stun : f.daze / SPECIES[e.sub]!.tough) : e.aux, aux2: e.aux2, x: e.x, y: e.y, z: e.z, q: e.q }; }
  shoalSnaps(): ShoalSnap[] { return this.shoals.map(h => ({ sp: h.sp, x: h.x, z: h.z, dir: h.dir })); }
  rodOf(p: Player) { return RODS[p.rod]!; }
}
const r2 = (v: number) => Math.round(v * 100) / 100;
export const newAir = (): Air => ({ on: false, by: -1, x: 0, z: 0, bounces: 0, passes: 0, last: -1, stun: false, still: 0, at: 0 });
export const seconds = (s: number) => Math.round(s * TICK);
