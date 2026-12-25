// Ties everything together: the game loop, hosting and joining, saving, and the title screen.
import { Pace, tooSlow } from './pace.ts';
import * as THREE from 'three';
import { BT, DEFAULT_NAMES, DT, EK, FS, FX, GAME_VERSION, HATS, NPCS, PF, PROJ, QUESTS, SPECIES, W } from '../shared/content.ts';
import { clamp, yawTo, type V3 } from '../shared/math.ts';
import { buildLevel, groundAt } from '../shared/terrain.ts';
import { Lesson } from './lesson.ts';
import { Awards } from '../shared/awards.ts';
import { cleanSave, gearOnJoin, newSave, type SaveData } from '../shared/save.ts';
import { initPhysics } from '../sim/world.ts';
import { GameHost } from '../net/host.ts';
import { GameClient, type EndReason, type View } from '../net/client.ts';
import { directPair, type Link } from '../net/transport.ts';
import { joinRoom, PeerHost, type NetProblem } from '../net/peer.ts';
import type { ClientMsg, Look, Meta } from '../net/protocol.ts';
import { Bot } from '../bot/bot.ts';
import { dropped } from './audio/mech.ts';
import { bossSoon, Sound, type Tune } from './audio/sound.ts';
import { Controls } from './input.ts';
import { cleanSettings, defaults, turnOk, type Settings } from './settings.ts';
import { logo } from './dom.ts';
import { Stage } from './gfx/stage.ts';
import { WorldView } from './gfx/view.ts';
import { FishBody } from './gfx/fish.ts';
import { Late } from './gfx/slot.ts';
import { CARRIED } from './gfx/motion.ts';
import { lookWear, Person } from './gfx/people.ts';
import { Menus, PROBLEMS, SNACK, type Game } from './ui.ts';
import { Hud } from './hud.ts';
import { juice } from './juice.ts';
import { Thumbs } from './thumbs.ts';

interface Bridge { test: boolean; info(): Promise<{ version: string; platform: string; fullscreen: boolean }>; loadSave(): Promise<{ data: unknown; status: string }>; writeSave(j: string): Promise<boolean>; loadSettings(): Promise<unknown>; writeSettings(j: string): Promise<boolean>; quit(): Promise<void>; setFullscreen(on: boolean): Promise<boolean>; keepAwake(on: boolean): Promise<void>; onFullscreen(cb: (on: boolean) => void): void }
const bridge = (window as unknown as { overbite: Bridge }).overbite;
const $ = (id: string) => document.getElementById(id)!;
/** What a host gets to know you by: different in every room, so nobody can use it to pose as you elsewhere. */
const roomToken = async (t: string, code: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${t}:${code}`)))].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
const token = () => crypto.randomUUID().toLowerCase(), pick = (n: number) => Math.floor(Math.random() * n);
/** A new player gets a random outfit, so two new friends rarely turn up as twins. */
const firstSave = () => { const s = newSave(token()); s.look.skin = pick(5); s.look.shirt = pick(6); s.look.tie = pick(6); s.look.hat = pick(2); return s; };
/** Every sound that belongs to the island, and none that belongs to a button. */
const WORLD = /^(?!ui\.|lunch\.)/;
const TUNES: Tune[] = ['key', 'cove', 'rock'], BOSSES: Tune[] = ['boss1', 'boss2', 'boss3'], ACT = BT.grab | BT.use | BT.aim;

/** Building an island leaves a lot of scraps behind. Sweep them up while the loading card still covers the screen. */
const tidy = () => (globalThis as { gc?: () => void }).gc?.();
class App implements Game {
  s: Settings = defaults(); save: SaveData = firstSave(); private loaded = false; thumbs!: Thumbs; client: GameClient | null = null; hostG: GameHost | null = null; peer: PeerHost | null = null; isHost = false; code = ''; room: Game['room'] = 'none'; snd = new Sound(); ctl!: Controls; fullscreen = false;
  stage!: Stage; wv!: WorldView; menus!: Menus; hud!: Hud; cast: { p: Person; f: (t: number, p: Person) => void }[] = []; leapers: { b: FishBody; t: number; x: number; z: number; d: number }[] = [];
  last = 0; acc = 0; time = 0; lastRaf = 0; phase = 'title'; joinTry = 0; retries = 0; lastGear: { room: string; rod: number; lure: number } | null = null; bot: Bot | null = null; botOn = false; saveTimer = 0; setTimer = 0; stats = { fps: 60, calls: 0, tris: 0, worst: 0, frames: 0, slow: 0 }; private ft: number[] = []; private slowT = 0; private lod = 0; private last2 = 0; private pace = new Pace(); private pausedAt = 0; sessionTok = ''; isle = -1; prevBtn = 0; mute = 0; fov = 80; freeze = 0; shot: ((c: THREE.PerspectiveCamera) => void) | null = null; awards = new Awards(() => this.save, a => { this.hud.award(a); void this.store(); }); private v1 = new THREE.Vector3();

  async boot() {
    $('boot').prepend(logo()); const [sv, st, info] = await Promise.all([bridge.loadSave(), bridge.loadSettings(), bridge.info(), document.fonts.load('20px Overbite')]); this.save = sv.data ? cleanSave(sv.data, token()) : firstSave(); this.loaded = true; this.s = cleanSettings(st); this.fullscreen = info.fullscreen; bridge.onFullscreen(on => { this.fullscreen = on; this.menus.refresh(); }); this.sessionTok = this.save.token; await new Promise(r => setTimeout(r, 30));
    this.stage = new Stage($('c') as HTMLCanvasElement); this.thumbs = new Thumbs(this.stage); tidy(); this.wv = new WorldView(this.stage, $('pops'), $('tags')); this.wv.wants = c => { const M = c.meta!, q = QUESTS[M.quest]; return !!q && q.isle === M.isle && M.step !== 1; }; this.ctl = new Controls($('c') as HTMLCanvasElement, this.s); this.hud = new Hud($('hud'), this); this.menus = new Menus(this, $('ui')); await initPhysics(); tidy();
    const c = this.ctl; c.wet = () => !!this.client?.me?.wet; c.onFirst = () => this.snd.start(); c.onPause = () => this.pause(); c.onNav = d => { if (this.menus.open) this.menus.nav(d); }; c.onSlot = () => this.snd.ui('swap'); c.onInspect = () => { if (!this.menus.open && !this.hud.talk) this.wv.hands.show(); }; this.wv.hands.look.noise = n => this.snd.handle(n, this.wv.hands.look.kind === CARRIED); this.wv.onBeat = (ev, id) => this.snd.gear(ev, id); this.wv.onLitter = (k, x, y, z, shell) => k.what === 'splash' ? this.snd.at('foot.surf.heel', x, y, z, .9, 1.3) : this.snd.at(dropped(shell, k.surf, k.wet), x, y, z, .35 + .75 * k.k, .92 + Math.random() * .16); this.wv.onTick = (v, side, far) => this.snd.notch(v, side, far); addEventListener('resize', () => this.resize()); addEventListener('keydown', e => { if (e.code === 'Escape' && this.menus.open && !c.capture && !e.repeat && performance.now() - this.pausedAt > 200) { e.preventDefault(); this.menus.goBack(); } });
    this.settingsChanged(false); this.castTitle(); this.toTitle(); void this.stage.warm(); $('boot').remove(); if (sv.status === 'recovered') this.menus.message('Your save was repaired', 'The save file was damaged, so the game opened the spare copy it keeps. At most, the last minute or two is missing.'); else if (sv.status === 'damaged') this.menus.message('Your save could not be read', 'Both copies of the save file were damaged, so this is a fresh start.');
    this.last = this.lastRaf = performance.now(); const raf = (t: number) => { requestAnimationFrame(raf); this.frame(t); }; requestAnimationFrame(raf); setInterval(() => { if (performance.now() - this.lastRaf > 60) this.simulate(performance.now()); }, 15); // keeps hosting when the window is hidden
  }
  // ---- settings and saving
  settingsChanged(store = true) { const s = this.s; this.snd.volume(s.master, s.sfx, s.music); this.wv.hpBars = s.marks; this.wv.shakeK = s.shake; this.applyQuality(); this.resize(); if (store) { clearTimeout(this.setTimer); this.setTimer = window.setTimeout(() => void bridge.writeSettings(JSON.stringify(s)).catch(() => {}), 400); } }
  applyQuality() { const auto = this.s.quality < 0, q = (auto ? this.lod < 2 ? 2 : this.lod < 4 ? 1 : 0 : this.s.quality) as 0 | 1 | 2, sc = auto ? [1, .85, .9, .8, .9, .75, .6][this.lod]! : 1; this.stage.setQuality(q, sc); this.wv.P.density = [.5, .8, 1][q]!; }
  resize() { this.stage.resize(); }
  setFullscreen(on: boolean) { this.fullscreen = on; void bridge.setFullscreen(on).catch(() => {}); }
  /** Writes the save. Does nothing until the real one has been read, or closing during start-up would replace it with a blank one. */
  store(now = false): Promise<unknown> { if (!this.loaded) return Promise.resolve(); clearTimeout(this.saveTimer); const go = () => bridge.writeSave(JSON.stringify(this.save)).catch(() => { this.hud.toast('Could not write the save file. Is the disk full?', 'bad', 5000); }); if (now) return go(); this.saveTimer = window.setTimeout(() => void go(), 300); return Promise.resolve(); }
  myLook(): Look { const l = this.save.look; return { ...l, name: l.name || DEFAULT_NAMES[(l.shirt + l.tie) % 4]! }; }
  setLook(l: Look) { this.save.look = l; void this.store(); this.client?.say({ t: 'look', look: this.myLook() }); }

  // ---- title screen
  castTitle() {
    const mk = (skin: number, shirt: number, tie: number, hat: number, x: number, z: number, yaw: number, item: number, f: (t: number, p: Person) => void) => { const p = new Person(lookWear({ name: '', skin, shirt, tie, hat }, 0)); Object.assign(p.st, { x, y: 1.4, z, yaw, item, rod: 1 }); this.cast.push({ p, f }); };
    mk(3, 5, 1, 3, .9, 58.8, yawTo(1, .5), 0, (t, p) => { p.st.fs = FS.wait; p.st.pitch = Math.sin(t * .7) * .06; }); mk(0, 0, 0, 1, -1.1, 55.6, yawTo(-.2, 1), 1, (t, p) => { p.st.pitch = -.1; if (t % 3.4 < .02) p.do(1); }); mk(2, 3, 4, 10, 1.1, 52.6, yawTo(-.4, 1), -1, (_t, p) => { p.st.emote = true; }); mk(4, 2, 3, 2, -1, 50, yawTo(.5, 1), 3, (t, p) => { p.st.aim = t % 9 > 5; p.st.pitch = p.st.aim ? .35 : 0; });
    [4, 1, 9, 6].forEach((sp, i) => this.leapers.push({ b: new FishBody(sp, i === 2), t: i * 2.1, x: [6, 10, 8, 7][i]!, z: [51.5, 53, 47.5, 56][i]!, d: i % 2 ? 1 : -1 }));
  }
  toTitle() {
    this.phase = 'title'; this.isle = -1; this.wv.leave(); this.wv.lk = ''; const L = buildLevel(0); this.stage.setLevel(L); tidy(); this.wv.level(L); tidy(); for (const c of this.cast) this.stage.scene.add(c.p.root); for (const l of this.leapers) this.stage.scene.add(l.b.o); $('hud').classList.add('hide'); this.ctl.setPlaying(false); this.snd.quiet(); this.snd.heat = this.snd.danger = 0; this.snd.under = false; this.snd.play('menu'); this.menus.show('title'); void bridge.keepAwake(false).catch(() => {});
  }
  titleView(dt: number) {
    const st = this.stage, t = this.time, cam = st.cam, wv = this.wv, plop = (x: number, z: number) => juice([FX.splash, x, 0, z, 1], -1, wv, this.hud, () => ''); cam.position.set(8.4 + Math.sin(t * .1) * .5, 2.7 + Math.sin(t * .17) * .16, 66.5 + Math.cos(t * .1) * .5); if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); } cam.lookAt(-3.6, 2.9, 44); if (this.shot) this.shot(cam); cam.updateMatrixWorld(); wv.eye.copy(cam.position); st.begin(dt, t * 60); wv.t += dt; wv.B.begin(wv.eye); wv.M.begin(); wv.S.begin();
    for (const c of this.cast) { c.f(t, c.p); c.p.update(dt, 4); } for (const n of wv.npcs) { n.p.root.visible = true; n.p.mesh.castShadow = false; n.p.update(dt, 20); }
    for (const l of this.leapers) { const was = (l.t % 8.4) / 1.5; l.t += dt; const u = (l.t % 8.4) / 1.5, o = l.b.o; o.visible = u < 1; if (u < was) plop(l.x - 2.2 * l.d, l.z); if (was < 1 && u >= 1) plop(l.x + 2.4 * l.d, l.z); if (u < 1) { o.position.set(l.x + (u - .5) * 5 * l.d, -.7 + Math.sin(u * Math.PI) * 4.1, l.z); o.rotation.set(0, l.d * -Math.PI / 2, 0); o.rotateX(-Math.cos(u * Math.PI) * 1.05); l.b.m.u.uBend.value.w += dt * 18; l.b.jaw(.8); } }
    this.cast[0]!.p.tipWorld(this.v1); const a = this.v1, b = { x: a.x + 5.5, y: .02, z: a.z + 2.5 }, line: V3[] = []; for (let i = 0; i <= 14; i++) { const u = i / 14; line.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * .7, z: a.z + (b.z - a.z) * u }); } wv.B.line(line, .006, .006, [.85, .9, .95], .8); wv.B.end(dt); wv.M.end(dt, st.level!); wv.S.end(); wv.P.update(dt); wv.pops.update(dt, cam); st.render(dt, []);
  }

  // ---- starting and stopping a session
  private begin(link: Link, local: boolean) {
    for (const c of this.cast) c.p.root.removeFromParent(); for (const l of this.leapers) l.b.o.removeFromParent(); const c = this.client = new GameClient(link, this.myLook(), this.sessionTok, { local }); this.wv.reset(); this.hud.reset(); const day = local ? '' : this.menus.lastCode; if (!day || day !== this.day) { this.since = performance.now(); } this.day = day; /* coming back into the same room after a lost line is still the same day at work */ this.phase = 'joining'; this.isle = -1; this.acc = 0; this.ctl.slot = 0; this.ctl.yaw = this.ctl.pitch = 0; this.bot = null; this.mute = 0; void bridge.keepAwake(true).catch(() => {});
    c.onFx = l => { if (this.client === c) for (const f of l) this.effect(f); }; c.onMeta = (m, first) => { if (this.client === c) this.meta(m, first); }; c.onEnd = (r, v) => { if (this.client === c) this.ended(r, v); };
    c.onCatch = (sp, g, by, size) => { const e = this.save.guide[sp]!, had = e.c > 0; if (by !== c.id && had) return; e.c++; if (g) e.g++; e.best = Math.max(e.best, size); this.awards.check(); if (!had) { const n = this.save.guide.filter(x => x.c).length, hat = HATS.find(x => x.need === n); this.hud.toast(`New in the fish file: ${SPECIES[sp]!.name}`, 'good', 3600); if (hat) this.hud.toast(`Hat unlocked: ${hat.name}`, 'gold', 4200); this.snd.ui('quest'); } void this.store(); };
    c.onSay = (npc, lines, kind) => { if (this.client !== c) return; if (kind === 3) { this.menus.shopNpc = npc; this.over('shop'); this.snd.ui('open'); } else if (kind === 4) { this.over('boat'); this.snd.ui('open'); } else { this.hud.say(npc, lines, kind); this.mute = ACT; } }; c.onTrick = (by, n) => { if (by === c.id) { this.save.tricks += n; void this.store(); } };
    c.onWin = () => { this.save.wins++; void this.store(); setTimeout(() => { if (this.client === c) this.over('victory'); }, 7500); }; c.onWelcome = () => c.say({ t: 'equip', ...gearOnJoin(this.isHost, this.menus.lastCode, this.save.gear, this.lastGear) }); if (c.id >= 0) c.onWelcome(); if (c.meta) c.onMeta(c.meta, true);
  }
  /** Open a menu on top of the running game. */
  private over(s: 'shop' | 'boat' | 'victory' | 'pause' | 'room') { this.ctl.setPlaying(false); this.menus.show(s); }
  private hostSession(fresh: boolean) { this.teardown(); this.isHost = true; this.sessionTok = this.save.token; if (fresh) { this.save.run = null; this.save.gear = { rod: 0, lure: 0 }; } const H = this.hostG = new GameHost({ run: this.save.run, seed: (Math.random() * 2 ** 31) | 0 }); H.d.onSave = r => { this.save.run = r; void this.store(); }; const [a, b] = directPair(); H.addLink(a, true); this.begin(b, true); H.advance(performance.now()); }
  play(fresh: boolean) { this.hostSession(fresh); if (fresh) this.relearn(); }
  host() { this.hostSession(false); this.openRoom(); this.over('room'); }
  turn() { const t = this.s.turn; return t.url && turnOk(t.url) ? t : null; }
  openRoom() {
    if (!this.hostG || this.room === 'opening' || this.room === 'open') return; const H = this.hostG, P = this.peer = new PeerHost(this.turn()); this.room = 'opening'; this.menus.refresh(); P.onLink = l => { if (this.hostG === H) H.addLink(l); else l.close(); }; P.onState = s => { if (this.peer !== P) return; this.room = s; this.menus.refresh(); };
    let n = H.w.players.length; H.onRoster = () => { const k = H.w.players.filter(p => p.online).length; if (k !== n) this.snd.ui(k > n ? 'join' : 'leave'); n = k; };
    P.open().then(code => { if (this.peer !== P) { P.close(); return; } this.code = code; this.room = 'open'; this.menus.refresh(); }, () => { if (this.peer !== P) return; this.peer = null; this.room = 'failed'; this.hud.toast('No answer from the meeting point. Is this computer online?', 'bad', 5000); if (this.menus.open) this.menus.message(...PROBLEMS.offline); });
  }
  join(code: string) {
    const mine = ++this.joinTry, gone = () => mine !== this.joinTry, step = (s: string) => { this.menus.joinStep = s; if (this.menus.screen === 'joining') this.menus.refresh(); }; this.teardown(); this.isHost = false; this.menus.lastCode = code; this.menus.joinStep = 'Finding the meeting point'; this.menus.show('joining');
    joinRoom(code, this.turn(), s => { if (!gone()) step(s === 'server' ? 'Finding the meeting point' : s === 'room' ? 'Knocking on the door' : 'Connecting the two computers'); }, gone).then(async l => [l, await roomToken(this.save.token, code)] as const).then(([l, tok]) => { if (gone()) { l.close(); return; } this.sessionTok = tok; this.begin(l, false); l.start(); },
      (why: NetProblem) => { if (gone()) return; if (this.retries > 0 && (why === 'noroom' || why === 'offline')) { this.retries--; setTimeout(() => { if (!gone()) this.join(code); }, 2500); return; } this.retries = 0; const was = this.phase === 'lost'; if (this.phase !== 'title') this.toTitle(); this.menus.message(...PROBLEMS[was && why === 'noroom' ? 'lost' : why], code); });
  }
  cancelJoin() { this.joinTry++; this.retries = 0; this.teardown(); if (this.phase !== 'title') this.toTitle(); }
  private teardown() { const c = this.client; this.client = null; this.bot = null; c?.leave(); this.hostG?.d.flush(); this.hostG?.close(); this.hostG = null; this.peer?.close(); this.peer = null; this.code = ''; this.room = 'none'; this.isHost = false; if (c) { $('tags').style.visibility = 'hidden'; this.hud.reset(); this.stage.post.clear(); this.wv.reset(); this.news.clear(); this.snd.quiet(); this.snd.hush(); this.snd.still(WORLD); this.snd.swim = 0; this.snd.under = false; } }
  private day = '';
  leave() { this.day = ''; this.joinTry++; this.retries = 0; this.teardown(); this.toTitle(); void this.store(true); }
  quit() { this.teardown(); void this.store(true).then(() => bridge.quit()); }
  private ended(r: EndReason, ver: string) {
    const code = this.menus.lastCode; if (r === 'lost' && !this.isHost && this.phase === 'play') { this.retries = 3; this.phase = 'lost'; this.ctl.setPlaying(false); this.join(code); return; } this.joinTry++; this.teardown(); this.toTitle(); const M: Record<EndReason, [string, string, string?]> = {
      version: ['Different game version', `The host has version ${ver || 'unknown'} and you have version ${GAME_VERSION}. Everyone needs the same version to play together. Get the newest download and try again.`], full: ['The boat is full', 'There are already four people in that room.', code], locked: ['The room is locked', 'The host has locked it. Ask them to unlock it under Room and crew.', code], kicked: ['You were removed', 'The host removed you from this room.'], bad: ['The room did not understand us', 'Something went wrong while joining. Try again.', code], closed: ['The host has gone home', 'The room is closed. The money and weapons are saved with the host, and your fish file is saved here.'], lost: [...PROBLEMS.lost, code],
    }; this.menus.message(...M[r]);
  }

  // ---- commands from the menus
  lessonOn() { return !this.hud.lesson.done; } skipLesson() { this.hud.lesson.skip(); this.save.hints = [...this.save.hints.filter(h => h !== 'lesson' && h !== 'again'), 'lesson']; void this.store(); }
  relearn() { this.save.hints = [...this.save.hints.filter(h => h !== 'lesson' && h !== 'again'), 'again']; this.hud.lesson = new Lesson(false, true); void this.store(); } keyed(t: string) { return this.hud.keyed(t); }
  say(m: ClientMsg) { this.client?.say(m); } kick(id: number) { this.hostG?.kick(id); } lock(on: boolean) { this.hostG?.setLocked(on); }
  since = 0; /** The dock where you have lunch. */ cooler() { return this.stage.cooler(); }
  snack() { if (!this.save.hints.includes(SNACK)) this.save.hints = [SNACK, ...this.save.hints]; void this.store(); }
  resume() { if (!this.client) return this.toTitle(); this.menus.hide(); this.ctl.setPlaying(true); this.mute = ACT; }
  pause() { if (!this.client || this.menus.open) return; this.pausedAt = performance.now(); this.snd.ui('back'); this.over('pause'); }

  // ---- things the host tells us
  private meta(m: Meta, first: boolean) {
    const c = this.client!, me = m.players.find(p => p.id === c.id); if (this.isHost && me && !first && (me.rod !== this.save.gear.rod || me.lure !== this.save.gear.lure)) { this.save.gear = { rod: me.rod, lure: me.lure }; void this.store(); } if (!this.isHost && me && !first) this.lastGear = { room: this.menus.lastCode, rod: me.rod, lure: me.lure }; this.ctl.owned = [true, ...m.weapons]; this.awards.meta(m, c.id, first);
    if (m.isle !== this.isle) {
      this.isle = m.isle; this.phase = 'play'; this.retries = 0; this.news.clear(); if (!first) this.snd.still(WORLD, .5); if (this.menus.screen === 'shop' || this.menus.screen === 'boat') this.resume(); const L = c.level!; this.stage.setLevel(L); tidy(); this.wv.level(L); this.wv.reset(); tidy(); $('hud').classList.remove('hide'); this.hud.closeTalk(true); this.hud.fade(false); this.hud.title(m.isle); const n = L.npcs.find(o => NPCS[o.i]!.role === 'story')!, s = L.spawns[Math.max(0, c.id)]!; this.ctl.yaw = yawTo(n.x - s.x, n.z - s.z); this.ctl.pitch = -.04; if (first && this.menus.screen !== 'room') this.resume();
      this.last = performance.now();
    } else this.menus.refresh(); this.snd.play(m.phase === 'boss' ? BOSSES[m.isle]! : m.phase === 'victory' ? 'victory' : TUNES[m.isle]!);
  }
  /** What the slot machine paid, until its reels stand still. */ private news = new Late();
  private effect(f: number[]) {
    if (f[0] === FX.spin) for (const o of this.news.due(false)) this.effect(o); if (this.news.keep(f, !!this.wv.molar?.act.turning)) return; const [code, x, y, z, a = 0, b = 0, d = 0] = f as [number, number, number, number, number?, number?, number?], c = this.client!, id = c.id, H = this.hud; this.snd.fx(code, x, y, z, a, b, id, d); if (code === FX.cast && a === id) this.wv.gild = this.save.hints.includes(SNACK); juice(f, id, this.wv, H, i => c.meta?.players.find(p => p.id === i)?.name ?? 'Someone'); if (code === FX.kill && d === id) this.freeze = SPECIES[a]!.big ? .09 : .045; if (code === FX.bonk && a === id && b === 2) this.freeze = .07;
    if (code === FX.tricks && b === id) H.once('style'); if (code === FX.launch) H.once(d ? 'gold' : 'launch'); if (code === FX.kill && d === id) H.once('kill'); if (code === FX.down && a === id) H.once('down'); if (code === FX.bossTell && a >= 0) H.once('tell'); if (code === FX.dry && a === id && this.ctl.slot !== W.fizz + 1) H.once('dry'); if (code === FX.denture) H.once('denture'); if (code === FX.scare && d === id) H.once('scare'); if (code === FX.steal && a > 0) H.once('thief');
    if (c.level && this.awards.fx(f, id, groundAt(c.level, x, z))) void this.store();
  }

  // ---- time
  private slot0 = 0;
  simulate(now: number) {
    const dt = Math.min(.25, (now - this.last) / 1000); this.last = now; const c = this.client; if (!c) return; c.update(dt, now); this.acc += dt; let n = 0;
    while (this.acc >= DT && n < 8) {
      this.acc -= DT; n++; if (!c.level || c.id < 0) continue; let i = this.ctl.take(); if (this.botOn) { this.bot ??= new Bot(c, c.id); i = this.bot.think(); this.ctl.yaw = i.yaw; this.ctl.pitch = i.pitch; this.ctl.slot = i.slot; } if (this.scripted) { const s = this.scripted(i); if (s) i = s; }
      const dn = i.buttons & ~this.prevBtn; this.prevBtn = i.buttons; if (this.hud.talk) { if (dn & (BT.grab | BT.use | BT.jump)) this.hud.next(); this.mute = ACT | BT.jump; i.buttons &= ~this.mute; } else { if (dn & BT.grab && this.hud.reachable) this.wv.hands.do(4); this.mute &= i.buttons; i.buttons &= ~this.mute; } // the press that closes a chat should not also cast
      if (i.buttons & (BT.use | BT.aim | BT.reload) || i.slot !== this.slot0) this.wv.hands.look.stop(); this.slot0 = i.slot; /* now, and not when the host says so */ const wasG = c.me.ground; c.input(i); if (!this.menus.open && wasG && !c.me.ground && c.me.vy > 4) this.snd.jump();
    } if (n >= 8) this.acc = 0; if (this.client === c) this.hostG?.advance(now);
  }
  
  scripted: ((i: ReturnType<Controls['take']>) => ReturnType<Controls['take']> | null) | null = null;
  frame(now: number) {
    if (!this.pace.due(now)) return; const real = now - this.last2; this.last2 = now; this.lastRaf = performance.now(); const raw = Math.min(.1, real / 1000); this.time += raw; this.ctl.poll(raw); this.measure(real); this.simulate(performance.now()); const c = this.client, view = c?.meta && c.level && c.id >= 0 && this.isle === c.meta.isle ? c.view(Math.min(1, this.acc / DT)) : null; let dt = raw; if (this.freeze > 0) { this.freeze -= raw; dt = raw * .08; }
    this.stage.rehearse(); if (c && view) this.gameView(c, view, dt, raw); else if (!c) this.titleView(raw); this.stats.calls = this.stage.info.calls; this.stats.tris = this.stage.info.tris;
  }
  private gameView(c: GameClient, V: View, dt: number, raw: number) {
    const M = c.meta!, me = V.players.find(p => p.id === c.id), wv = this.wv, menu = this.menus.open, aim = !!me && (me.flags & PF.aiming) !== 0 && !menu, scope = aim && me!.item === 5 && !(me!.flags & PF.reload), z = scope ? .3 : aim ? .72 : 1; this.fov += (this.s.fov * z - this.fov) * Math.min(1, raw * (scope ? 18 : 12)); this.ctl.zoom = Math.max(.24, this.fov / this.s.fov);
    wv.freecam = !!this.shot; if (this.shot) { this.shot(this.stage.cam); this.stage.cam.updateMatrixWorld(); wv.eye.copy(this.stage.cam.position); } wv.real = raw; wv.update(c, V, dt, { yaw: this.ctl.yaw, pitch: this.ctl.pitch, menu, fov: this.fov, sprintFov: 6 }); for (const f of this.news.due(!!this.wv.molar?.act.turning)) this.effect(f); const down = !!me && (me.flags & PF.fallen) !== 0, u = this.stage.post.out.uniforms, table = this.menus.lay(raw); u.hurt!.value = Math.max(this.hud.hurtAmount, me && me.hp < .3 && !down ? .32 + Math.sin(this.time * 7) * .1 : 0); u.gray!.value += ((down ? .8 : 0) - u.gray!.value) * Math.min(1, raw * 5);
    if (table) this.stage.table(); else this.stage.render(dt, wv.held); this.hud.update(c, V, this.stage.cam, raw, menu); $('hud').classList.toggle('dimmed', menu); $('hud').classList.toggle('gone', table); $('tags').style.visibility = menu ? 'hidden' : ''; this.sound(c, V, M, me, raw, menu);
  }
  private sound(c: GameClient, V: View, M: Meta, me: View['players'][number] | undefined, dt: number, menu: boolean) {
    const s = this.snd, e = this.stage.cam.position, L = c.level!, near = (o: { x: number; y: number; z: number }) => Math.hypot(o.x - e.x, o.y - e.y, o.z - e.z), fade = (d: number, r: number) => clamp(1 - d / r, 0, 1) * .6; s.ear = { x: e.x, y: e.y, z: e.z, yaw: this.ctl.yaw }; s.under = !!this.stage.under && !this.menus.open; /* you stop for lunch on the dock */ s.swim = c.me.wet && !this.menus.open ? 1 : 0; const live = V.ents.filter(o => o.kind === EK.fish && !(o.flags & 2) && near(o) < 26).length, f = me?.fs === FS.fight; { const b = c.level?.spots.find(o => o.id === 'bell'); s.soon = bossSoon(M, b ? Math.hypot(b.x - e.x, b.z - e.z) : 1e3, s.soon); } s.heat = V.boss ? 1 : clamp(live * .4 + (f ? .45 : 0), 0, 1); s.danger = V.boss ? V.boss.phase / 2 : me && me.hp < .3 ? .8 : 0;
    s.loop('sea', clamp(1 - Math.max(0, e.y - 1) / 14, .25, 1) * .5, 1); s.loop('wind', M.isle === 2 ? .3 : .16, 1); s.loop('birds', M.isle === 2 || V.boss ? 0 : .3, 1); let lava = 99, fire = 99, zap = 99; for (const l of L.lava) lava = Math.min(lava, Math.hypot(l.x - e.x, l.z - e.z) - l.r); for (const o of V.ents) { if (o.kind === EK.proj ? o.sub === PROJ.fire : o.flags & 16) fire = Math.min(fire, near(o)); if (o.kind === EK.fish && o.flags & 8) zap = Math.min(zap, near(o)); } s.loop('lava', fade(lava, 14), 1); s.loop('fire', fade(fire, 12), 1); s.loop('zap', fade(zap, 14), 1); s.loop('reel', f ? me!.flags & PF.using ? .6 : .18 : 0, f ? .7 + me!.tension * .8 : 1); s.loop('sing', menu ? 0 : this.wv.song.vol, this.wv.song.pitch); s.loop('heartbeat', me && me.hp < .3 && !(me.flags & PF.fallen) ? .7 : 0, 1);
    if (!me || menu) return; for (const t of this.wv.treads) s.tread(t);
  }
  /** Watches the frame rate and steps quality down when Automatic is on. */
  private measure(ms: number) { if (ms > 400 || document.hidden) { this.ft = []; return; } this.stats.frames++; this.ft.push(ms); if (ms > 25) this.stats.slow++; if (ms > this.stats.worst) this.stats.worst = ms; if (this.ft.length < 90) return; const avg = this.ft.reduce((a, b) => a + b, 0) / this.ft.length, slow = tooSlow(this.ft); this.stats.fps = 1000 / avg; this.ft = []; if (this.s.quality >= 0 || !this.client) return; if (this.menus.table) { this.slowT = 0; return; } /* the lens at the table is heavier than the game, and nobody is playing */ this.slowT = slow ? this.slowT + 1 : 0; if (this.slowT >= 2 && this.lod < 6) { this.lod++; this.slowT = 0; this.applyQuality(); } }
}
const app = new App(); window.addEventListener('beforeunload', () => { app.hostG?.d.flush(); void app.store(true); if (app.setTimer) void bridge.writeSettings(JSON.stringify(app.s)).catch(() => {}); app.hostG?.close(); });
if (bridge.test) Object.assign(window, { app, THREE, __lv: buildLevel, __ground: groundAt });
app.boot().catch(e => { console.error(e); const b = document.getElementById('boot'); if (b) b.textContent = 'This computer could not start the 3D view. Updating the graphics driver usually fixes it.'; });
