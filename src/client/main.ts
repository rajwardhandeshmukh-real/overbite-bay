// Ties everything together: the game loop, hosting and joining, saving, and the camera on the title screen.
import * as THREE from 'three';
import { BT, CREW, DT, FINAL_SHIFT, FS, FX, GAME_VERSION, HATS, PF, REGIONS, SPECIES } from '../shared/content.ts';
import { buildLevel, SEATS } from '../shared/level.ts';
import { cleanSave, newSave, type SaveData } from '../shared/save.ts';
import { secondsLeft } from '../shared/orders.ts';
import { initPhysics } from '../sim/world.ts';
import { GameHost } from '../net/host.ts';
import { GameClient, type EndReason, type View } from '../net/client.ts';
import { directPair, type Link } from '../net/transport.ts';
import { joinRoom, PeerHost, type NetProblem } from '../net/peer.ts';
import type { ClientMsg, Look, Meta } from '../net/protocol.ts';
import { Bot } from '../bot/bot.ts';
import { Sound, type Tune } from './audio.ts';
import { Controls } from './input.ts';
import { drawMark, mesh } from './geo.ts';
import { crewModel, fishModel } from './models.ts';
import { cleanSettings, defaults, turnOk, type Settings } from './settings.ts';
import { Stage, type Quality } from './scene.ts';
import { Effects } from './effects.ts';
import { WorldView } from './view.ts';
import { Menus, PROBLEMS, type Game } from './ui.ts';
import { Hud } from './hud.ts';
import { juice } from './juice.ts';
import { makeThumbs, type Thumbs } from './thumbs.ts';

interface Bridge { test: boolean; info(): Promise<{ version: string; platform: string; fullscreen: boolean }>; loadSave(): Promise<{ data: unknown; status: string }>; writeSave(j: string): Promise<boolean>; loadSettings(): Promise<unknown>; writeSettings(j: string): Promise<boolean>; quit(): Promise<void>; setFullscreen(on: boolean): Promise<boolean>; keepAwake(on: boolean): Promise<void>; onFullscreen(cb: (on: boolean) => void): void }
const bridge = (window as unknown as { skyhook: Bridge }).skyhook;
const $ = (id: string) => document.getElementById(id)!;
const token = () => crypto.randomUUID().toLowerCase();

/** A new player gets a random appliance, so two new friends rarely turn up as twins. */
const firstSave = () => { const s = newSave(token()); s.look.crew = Math.floor(Math.random() * CREW.length); return s; };
class App implements Game {
  s: Settings = defaults(); save: SaveData = firstSave(); thumbs!: Thumbs; client: GameClient | null = null; hostG: GameHost | null = null; peer: PeerHost | null = null; isHost = false; code = ''; room: Game['room'] = 'none'; snd = new Sound(); ctl!: Controls; fullscreen = false;
  stage!: Stage; fx!: Effects; wv!: WorldView; cam = new THREE.PerspectiveCamera(78, 1, .06, 600); menus!: Menus; hud!: Hud; titleCast = new THREE.Group(); titleFish: { o: THREE.Object3D; t: number }[] = []; pics: HTMLImageElement[] = [];
  last = 0; acc = 0; time = 0; lastRaf = 0; phase = ''; joinTry = 0; retries = 0; boardAt = 0; stepD = 0; ground = true; bot: Bot | null = null; botOn = false; nightTimer = 0; seated = new Map<number, number>(); savedAt = 0; saveTimer = 0; setTimer = 0; stats = { fps: 60, calls: 0, tris: 0, worst: 0, frames: 0, slow: 0 }; private ft: number[] = []; private slowT = 0; private lod = 0; private last2 = 0; sceneCam = -1; grabWas = false; sessionTok = '';

  async boot() {
    const [sv, st, info] = await Promise.all([bridge.loadSave(), bridge.loadSettings(), bridge.info()]); this.save = sv.data ? cleanSave(sv.data, token()) : firstSave(); this.s = cleanSettings(st); this.fullscreen = info.fullscreen; bridge.onFullscreen(on => { this.fullscreen = on; this.menus.refresh(); }); this.sessionTok = this.save.token;
    this.thumbs = makeThumbs(); this.pics = this.thumbs.fish.map(u => { const i = new Image(); i.src = u; return i; }); this.stage = new Stage($('c') as HTMLCanvasElement); this.fx = new Effects(this.stage.scene, $('pops')); this.wv = new WorldView(this.stage, this.fx, this.cam, $('tags')); this.ctl = new Controls($('c') as HTMLCanvasElement, this.s); this.hud = new Hud($('hud'), this); this.menus = new Menus(this, $('ui')); await initPhysics();
    const c = this.ctl; c.onFirst = () => this.snd.start(); c.onPause = () => this.pause(); c.onNav = d => { if (!this.menus.open) return; this.menus.nav(d); }; c.onSlot = () => this.snd.ui('swap'); addEventListener('resize', () => this.resize()); addEventListener('keydown', e => { if (e.code === 'Escape' && this.menus.open && !c.capture && !e.repeat) { e.preventDefault(); this.menus.goBack(); } });
    this.castTitle(); this.settingsChanged(false); this.toTitle(); $('boot').remove(); if (sv.status === 'recovered') this.menus.message('Your save was repaired', 'The save file was damaged, so the game opened the spare copy it keeps. At most, the last shift is missing.'); else if (sv.status === 'damaged') this.menus.message('Your save could not be read', 'Both copies of the save file were damaged, so this is a fresh start. Sorry about that.');
    this.last = this.lastRaf = performance.now(); const raf = (t: number) => { requestAnimationFrame(raf); this.frame(t); }; requestAnimationFrame(raf); setInterval(() => { if (performance.now() - this.lastRaf > 60) this.simulate(performance.now()); }, 15); // keeps hosting when the window is hidden
  }
  // ---- settings and saving
  settingsChanged(store = true) { const s = this.s; this.snd.volume(s.master, s.sfx, s.music); this.wv.marksAlways = s.marks; this.fx.shakeScale = s.shake; this.applyQuality(); this.resize(); if (store) { clearTimeout(this.setTimer); this.setTimer = window.setTimeout(() => void bridge.writeSettings(JSON.stringify(s)).catch(() => {}), 400); } }
  applyQuality() { const auto = this.s.quality < 0, q = (auto ? this.lod < 2 ? 2 : this.lod < 4 ? 1 : 0 : this.s.quality) as Quality, sc = auto ? [1, .85, .9, .8, .9, .75, .6][this.lod]! : 1; this.stage.setQuality(q, sc); this.fx.density = q === 0 ? .5 : 1; }
  resize() { this.stage.resize(); this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix(); }
  setFullscreen(on: boolean) { this.fullscreen = on; void bridge.setFullscreen(on).catch(() => {}); }
  store(now = false) { clearTimeout(this.saveTimer); const go = () => { this.savedAt = Date.now(); return bridge.writeSave(JSON.stringify(this.save)).catch(() => { this.hud.toast('Could not write the save file. Is the disk full?', 'hot', 5000); }); }; if (now) return go(); this.saveTimer = window.setTimeout(() => void go(), 300); return Promise.resolve(); }
  myLook(): Look { const l = this.save.look; return { ...l, name: l.name || CREW[l.crew]!.name.slice(0, 14) }; }
  setLook(l: Look) { this.save.look = l; void this.store(); this.client?.say({ t: 'look', look: this.myLook() }); }

  // ---- title screen
  castTitle() { const spots = [[-.7, 2.4, .1], [.85, 3.3, 0], [2.3, 2.9, -.25], [3.8, 1.9, -.5]] as const; spots.forEach(([x, z, r], i) => { const m = crewModel(i, [0, 1, 2, 3][i]!, [1, 0, 4, 2][i]!); m.root.position.set(x, 0, z); m.root.rotation.y = Math.PI + r; m.arms[1]!.rotation.set(i === 1 ? 2.6 : .3, 0, .15); this.titleCast.add(m.root); }); for (const [i, sp] of [0, 4, 9, 2].entries()) { const f = fishModel(sp), g = new THREE.Group(), t = mesh(f.tail); t.position.z = f.tailZ; g.add(mesh(f.body), t); g.scale.setScalar(1.7); this.titleCast.add(g); this.titleFish.push({ o: g, t: i * 1.7 }); } }
  toTitle() { this.phase = 'title'; this.stage.setLevel(buildLevel(0, []), 'title'); this.stage.scene.add(this.titleCast); this.stage.customers.forEach((c, i) => { c.visible = i !== 1; c.position.set(SEATS[i]!.x, .72, SEATS[i]!.z); }); this.wv.hidden = true; this.wv.hand.visible = false; $('hud').classList.add('hide'); this.ctl.setPlaying(false); this.snd.quiet(); this.snd.heat = 0; this.snd.play('menu'); this.menus.show('title'); void bridge.keepAwake(false).catch(() => {}); }
  titleView(dt: number) { const t = this.time; this.cam.fov = 60; this.cam.updateProjectionMatrix(); this.cam.position.set(.4 + Math.sin(t * .12) * .7, 1.9 + Math.sin(t * .2) * .15, 8.6); this.cam.lookAt(-2.3, 2.35, 0); for (const f of this.titleFish) { f.t += dt; const u = (f.t % 6.5) / 1.7, i = this.titleFish.indexOf(f); f.o.visible = u < 1; if (u < 1) { const k = i % 2 ? 1 : -1; f.o.position.set(9 + i + k * (u - .5) * 5, -7 + Math.sin(u * Math.PI) * 11, -8 - i * 2); f.o.rotation.set(0, k * -Math.PI / 2, 0); f.o.rotateX(Math.cos(u * Math.PI) * 1.1); f.o.children[1]!.rotation.y = Math.sin(f.t * 18) * .6; } } this.titleCast.children.slice(0, 4).forEach((r, i) => { r.position.y = Math.abs(Math.sin(t * 2.6 + i * 1.3)) * .06; }); this.fx.begin(); if (this.stage.quality === 0) for (const r of this.titleCast.children.slice(0, 4)) this.fx.blob(r.position.x, 0, r.position.z, .5); this.fx.end(dt, this.cam); }

  // ---- starting and stopping a session
  private begin(link: Link, local: boolean) {
    this.stage.scene.remove(this.titleCast); const c = this.client = new GameClient(link, this.myLook(), this.sessionTok, { local }); this.wv.reset(); this.wv.hidden = false; this.hud.reset(); this.phase = ''; this.acc = 0; this.ctl.yaw = Math.PI; this.ctl.pitch = 0; this.ctl.slot = 0; this.bot = null; void bridge.keepAwake(true).catch(() => {});
    c.onFx = l => { if (this.client === c) for (const f of l) this.effect(f); }; c.onMeta = (m, first) => { if (this.client === c) this.meta(m, first); }; c.onEnd = (r, v) => { if (this.client === c) this.ended(r, v); }; c.onCatch = (sp, g, served, by) => { const e = this.save.guide[sp]!, had = e.c > 0; if (served) e.s++; else { e.c++; if (g) e.g++; if (!had) { const n = this.save.guide.filter(x => x.c).length, hat = HATS.find(x => x.need === n); this.hud.toast(`New in the field guide: ${SPECIES[sp]!.name}${hat ? `. Hat unlocked: ${hat.name}!` : ''}`, 'yay', 3800); } } void this.store(); void by; };
    c.onWelcome = () => { c.say({ t: 'equip', rod: this.save.gear.rod, tools: this.save.gear.tools }); }; if (c.id >= 0) c.onWelcome(); if (c.meta) c.onMeta(c.meta, true);
  }
  private hostSession() {
    this.teardown(); this.isHost = true; this.sessionTok = this.save.token; const H = this.hostG = new GameHost({ run: this.save.run, seed: (Math.random() * 2 ** 31) | 0 }); H.d.onSave = r => { this.save.run = r; if (r) this.save.best = Math.max(this.save.best, r.shift); void this.store(); }; H.d.onTutorial = () => { this.save.tutorialDone = true; void this.store(); }; const [a, b] = directPair(); H.addLink(a, true); this.begin(b, true); H.advance(performance.now());
  }
  play(tutorial: boolean) { this.hostSession(); if (tutorial) this.tutorial(); }
  host() { this.hostSession(); this.openRoom(); }
  turn() { const t = this.s.turn; return t.url && turnOk(t.url) ? t : null; }
  openRoom() {
    if (!this.hostG || this.room === 'opening' || this.room === 'open') return; const H = this.hostG, P = this.peer = new PeerHost(this.turn()); this.room = 'opening'; this.menus.refresh(); P.onLink = l => { if (this.hostG === H) { H.addLink(l); } else l.close(); }; P.onState = s => { if (this.peer !== P) return; this.room = s; this.menus.refresh(); };
    let n = H.w.players.length; H.onRoster = () => { const k = H.w.players.filter(p => p.online).length; if (k !== n) this.snd.ui(k > n ? 'join' : 'leave'); n = k; };
    P.open().then(code => { if (this.peer !== P) { P.close(); return; } this.code = code; this.room = 'open'; this.menus.refresh(); }, () => { if (this.peer !== P) return; this.peer = null; this.room = 'failed'; this.hud.toast('No answer from the meeting point. Is this computer online?', 'hot', 5000); if (this.menus.open) { this.menus.message(...PROBLEMS.offline, undefined, this.phase === 'lobby' || this.phase === 'results' ? 'night' : 'pause'); } });
  }
  join(code: string) {
    const mine = ++this.joinTry, gone = () => mine !== this.joinTry; this.teardown(); this.isHost = false; this.menus.lastCode = code; this.menus.joinStep = 'Finding the meeting point…'; this.menus.show('joining');
    joinRoom(code, this.turn(), s => { if (gone()) return; this.menus.joinStep = s === 'server' ? 'Finding the meeting point…' : s === 'room' ? 'Knocking on the door…' : 'Connecting the two kitchens…'; if (this.menus.screen === 'joining') this.menus.refresh(); }, gone).then(l => { if (gone()) { l.close(); return; } this.sessionTok = this.save.token; this.begin(l, false); l.start(); },
      (why: NetProblem) => { if (gone()) return; if (this.retries > 0 && (why === 'noroom' || why === 'offline')) { this.retries--; setTimeout(() => { if (!gone()) this.join(code); }, 2500); return; } this.retries = 0; if (this.phase !== 'title') this.toTitle(); this.menus.message(...PROBLEMS[why], code); });
  }
  cancelJoin() { this.joinTry++; this.retries = 0; this.teardown(); if (this.phase !== 'title') this.toTitle(); }
  private teardown() { clearTimeout(this.nightTimer); const c = this.client; this.client = null; this.bot = null; c?.leave(); this.hostG?.close(); this.hostG = null; this.peer?.close(); this.peer = null; this.code = ''; this.room = 'none'; this.isHost = false; this.seated.clear(); if (c) { this.wv.reset(); this.snd.quiet(); } }
  leave() { this.joinTry++; this.retries = 0; this.teardown(); this.toTitle(); void this.store(true); }
  quit() { this.teardown(); void this.store(true).then(() => bridge.quit()); }
  private ended(r: EndReason, ver: string) {
    const code = this.menus.lastCode; if (r === 'lost' && !this.isHost && this.phase !== 'title' && this.phase !== '') { this.retries = 3; this.phase = 'lost'; this.ctl.setPlaying(false); this.hud.toast('Connection lost. Trying to get back in…', 'hot', 4000); this.join(code); return; } this.joinTry++; this.teardown(); this.toTitle(); const M: Record<EndReason, [string, string, string?]> = {
      version: ['Different game version', `The host has version ${ver || 'unknown'} and you have version ${GAME_VERSION}. Everyone needs the same version to play together. Ask for the newest download and try again.`], full: ['The diner is full', 'There are already four appliances in there.', code], locked: ['The room is locked', 'The host has locked the door. Ask them to unlock it under Room and crew.', code], kicked: ['You have been shown the door', 'The host removed you from this room.'], bad: ['The room did not understand us', 'Something went wrong while joining. Try again.', code], closed: ['The host has gone home', 'The diner is closed for now. Coins and upgrades are safe with the host, and your field guide is saved here. Thanks for cooking!'], lost: [...PROBLEMS.lost, code],
    }; this.menus.message(...M[r]);
  }

  // ---- commands from the menus
  say(m: ClientMsg) { this.client?.say(m); } kick(id: number) { this.hostG?.kick(id); } lock(on: boolean) { this.hostG?.setLocked(on); } start() { this.hostG?.d.startShift(); } tutorial() { this.hostG?.d.startTutorial(); } skipTutorial() { this.save.tutorialDone = true; void this.store(); this.hostG?.d.endTutorial(); } newRun() { this.hostG?.d.newGame(); } proceed() { this.hostG?.d.proceed(); }
  resume() { if (!this.client) return this.toTitle(); this.menus.hide(); this.ctl.setPlaying(true); }
  pause() { if (!this.client || this.menus.open) return; this.ctl.setPlaying(false); this.snd.ui('back'); this.menus.show(this.phase === 'lobby' || this.phase === 'results' ? 'night' : 'pause'); }

  // ---- things the host tells us
  private meta(m: Meta, first: boolean) {
    const me = m.players.find(p => p.id === this.client!.id); if (me && !first && (me.rod !== this.save.gear.rod || me.tools.join() !== this.save.gear.tools.join())) { this.save.gear = { rod: me.rod, tools: [...me.tools] }; void this.store(); }
    this.stage.setLevel(this.client!.level!, this.client!.levelKey); if (m.phase !== this.phase) this.enter(m, first); else this.menus.refresh(); this.stage.mystery.visible = !!m.offer; this.stage.setRack(m.tools); this.boardAt = 0;
  }
  private enter(m: Meta, first: boolean) {
    const was = this.phase; this.phase = m.phase; clearTimeout(this.nightTimer); this.fx.clear(); this.wv.winching = false; const face = () => { this.ctl.yaw = Math.PI; this.ctl.pitch = 0; }, menu = (s: 'night' | 'over' | 'victory', ms: number) => { const go = () => { if (this.phase !== m.phase) return; this.ctl.setPlaying(false); this.menus.show(s); }; if (ms) this.nightTimer = window.setTimeout(go, ms); else go(); };
    const tune: Tune = m.phase === 'shift' ? (['shelf', 'mill', 'pantry'] as const)[m.region]! : m.phase === 'giant' ? m.shift % 9 === 0 && m.shift <= FINAL_SHIFT ? 'barge' : 'giant' : 'menu'; this.snd.play(tune); this.hud.e.toasts.replaceChildren();
    if (m.phase === 'shift') { face(); this.ctl.slot = 0; this.resume(); if (m.shift === 1) setTimeout(() => this.hud.once('go', 'Catch what the tickets ask for. Fish nobody ordered still sell, for less'), 3000); const hz = [null, 'Mind the turning blades, and brace when the wind whistles', 'Where the floor glows, lightning follows'][m.region]; if (hz) setTimeout(() => this.hud.once('hz' + m.region, hz), 5200); } else if (m.phase === 'tutorial') { face(); this.ctl.slot = 0; this.resume(); } else if (m.phase === 'giant') { face(); this.ctl.slot = 1; if (this.menus.open) this.resume(); }
    else if (m.phase === 'over') menu('over', 900); else if (m.phase === 'victory') { this.save.wins++; void this.store(); this.snd.chord([60, 64, 67, 72, 76, 79, 84, 88], 1.6, .12, .14); menu('victory', 1200); } else menu('night', first || was === '' || was === 'over' ? 0 : was === 'giant' ? 1500 : was === 'tutorial' ? 300 : 900);
  }
  private effect(f: number[]) { const [code, x, y, z, a = 0, b = 0] = f as [number, number, number, number, number?, number?], id = this.client!.id; this.snd.fx(code, x, y, z, a, b, id); juice(code, x, y, z, a, b, id, this.cam.position, this.wv, this.fx, this.hud, this.stage); if (code === FX.bonkMiss && a === id && b === 0) this.wv.swing = 1; if (code === FX.bonk && a === id && b !== .6) this.wv.swing = Math.max(this.wv.swing, .85); }

  // ---- time
  simulate(now: number) {
    const dt = Math.min(.25, (now - this.last) / 1000); this.last = now; const c = this.client; if (!c) return; c.update(dt, now); this.acc += dt; let n = 0; while (this.acc >= DT && n < 8) { this.acc -= DT; n++; if (c.level && c.id >= 0) { let i = this.ctl.take(); if (this.botOn) { this.bot ??= new Bot(c, 7, { style: true }); i = this.bot.think(); this.ctl.yaw = i.yaw; this.ctl.pitch = i.pitch; this.ctl.slot = i.slot; } if (this.scripted) { const s = this.scripted(i); if (s) i = s; } const wasG = c.me.ground; c.input(i); if (!this.menus.open && wasG && !c.me.ground && c.me.vy > 5) this.snd.jump(); const g = (i.buttons & BT.grab) !== 0; if (g && !this.grabWas && this.hud.target?.spot?.id === 'rack' && !this.menus.open) { this.ctl.setPlaying(false); this.menus.show('rack'); } this.grabWas = g; } } if (n >= 8) this.acc = 0; if (this.client === c) this.hostG?.advance(now);
  }
  scripted: ((i: ReturnType<Controls['take']>) => ReturnType<Controls['take']> | null) | null = null;
  frame(now: number) {
    if (now - this.last2 < 1000 / 60 - 1.6) return; const real = now - this.last2; this.last2 = now; this.lastRaf = performance.now(); const raw = Math.min(.1, real / 1000); this.time += raw; this.ctl.poll(raw); this.measure(real); this.simulate(performance.now());
    let dt = raw; const c = this.client, view = c?.meta && c.level && c.id >= 0 ? c.view(Math.min(1, this.acc / DT)) : null; if (this.wv.hitStop > 0) { this.wv.hitStop -= raw; dt = raw * .06; }
    if (c && view) this.gameView(c, view, dt, raw); else { this.wv.hand.visible = false; if (this.phase === 'title' || !c) this.titleView(raw); }
    const s = c?.snaps[c.snaps.length - 1]; this.stage.update(raw, this.time, this.cam, view && s ? { windX: s.windX, windZ: s.windZ, tide: s.tide, tick: view.tick } : { windX: 0, windZ: 0, tide: 0, tick: this.time * 60 }); this.wv.render(); const i = this.stage.renderer.info.render; this.stats.calls = i.calls; this.stats.tris = i.triangles;
  }
  private gameView(c: GameClient, V: View, dt: number, raw: number) {
    const M = c.meta!, me = V.players.find(p => p.id === c.id), aim = !!me && (me.flags & PF.aiming) !== 0, fov = this.s.fov * (aim ? .66 : 1) + (me && me.flags & PF.sprint ? 5 : 0); this.ctl.zoom = aim ? .6 : 1; this.cam.fov += (fov - this.cam.fov) * Math.min(1, raw * 11); this.cam.updateProjectionMatrix();
    this.wv.update(c, V, c.level!, dt, this.time, { yaw: this.ctl.yaw, pitch: this.ctl.pitch, menu: this.menus.open }); if (this.sceneCam >= 0) this.photo(this.sceneCam); this.fx.end(dt, this.cam); this.customers(M, raw); this.hud.update(c, V, c.level!, this.cam, raw, this.menus.open); $('hud').classList.toggle('hide', this.menus.open && this.menus.screen !== 'pause'); $('tags').style.visibility = this.menus.open ? 'hidden' : '';
    if (this.boardAt <= this.time) { this.boardAt = this.time + 1; this.board(M, c.hostTick); } const snd = this.snd, s = c.snaps[c.snaps.length - 1]!; snd.ear = { x: this.cam.position.x, y: this.cam.position.y, z: this.cam.position.z, yaw: this.ctl.yaw };
    let whisk = 0; for (const p of V.players) if (p.item === 4 && p.flags & PF.using) whisk = Math.max(whisk, p.id === c.id ? .5 : .4 / (1 + Math.hypot(p.x - me!.x, p.z - me!.z) / 5)); snd.loop('whisk', whisk, 1 + Math.sin(this.time * 7) * .04); const fight = me?.fs === FS.fight; snd.loop('reel', fight ? me!.flags & PF.using ? .34 : .06 : 0, fight ? .7 + me!.tension * 1.1 : 1); snd.loop('wind', Math.min(.4, .035 + Math.hypot(s.windX, s.windZ) * .07 + s.tide * .1), 1 + Math.hypot(s.windX, s.windZ) * .12); snd.loop('winch', this.wv.winching ? .12 : 0, 1 + Math.sin(this.time * 9) * .03); snd.heat = M.phase === 'shift' && secondsLeft(M.end, c.hostTick) < 60 ? 1 : 0;
    if (me && !this.menus.open) { const g = c.me.ground, sp = Math.hypot(c.me.vx, c.me.vz); if (g && sp > 1) { this.stepD += sp * raw; if (this.stepD > (sp > 6 ? 2.5 : 1.9)) { this.stepD = 0; snd.foot(sp > 6); } } if (g && !this.ground) snd.foot(true); this.ground = g; }
  }
  /** Fixed viewpoints for looking the regions over. */
  private photo(n: number) { const P = [[0, 9, 24, 0, 1, -4], [-20, 7, 18, 0, 1, 0], [0, 2.4, -1, 0, 1.6, -12], [16, 12, 30, 0, 0, 4], [0, 2.2, 4, 0, 2, 20], [6, 3, 8, -2, 1.4, -6], [22, 5, 4, 0, 0, 8]][n]!; this.cam.position.set(P[0]!, P[1]!, P[2]!); this.cam.lookAt(P[3]!, P[4]!, P[5]!); this.cam.updateMatrixWorld(); this.wv.hand.visible = false; }
  private customers(M: Meta, dt: number) { const show = M.phase === 'shift'; this.stage.customers.forEach((m, i) => { const o = show ? M.orders.find(x => x.seat === i) : undefined, k = Math.max(0, Math.min(1, (this.seated.get(i) ?? 0) + (o ? dt * 2.6 : -dt * 3))); this.seated.set(i, k); m.visible = k > 0; if (!m.visible) return; const e = 1 + Math.sin(k * Math.PI) * .2, left = o ? (o.end - this.client!.hostTick) / o.total : 1, cross = left < .22 ? Math.sin(this.time * 30) * .05 : 0; m.scale.set(1.15 * k * e, 1.15 * k * (2 - e), 1.15 * k * e); m.position.set(SEATS[i]!.x + cross, .72 + Math.abs(Math.sin(this.time * 2.2 + i)) * .05, SEATS[i]!.z); m.rotation.y = Math.sin(this.time * .7 + i * 2) * .2; }); }
  private board(M: Meta, tick: number) {
    const t = this.stage.boardTex, c = (t.image as HTMLCanvasElement).getContext('2d')!; c.fillStyle = '#24423e'; c.fillRect(0, 0, 512, 320); c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 3; c.strokeRect(8, 8, 496, 304); c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = '#fff3d6'; c.font = '900 27px "Arial Black", sans-serif'; const T = (s: string, x: number, y: number, w: number) => c.fillText(s, x, y, w);
    if (M.phase === 'shift' && M.orders.length) { T('ORDERS', 22, 32, 200); c.textAlign = 'right'; c.fillText(REGIONS[M.region]!.name, 490, 32, 280); M.orders.slice(0, 6).forEach((o, i) => { const x = 18 + (i % 2) * 242, y = 56 + Math.floor(i / 2) * 84, s = SPECIES[o.sp]!, k = secondsLeft(o.end, tick) * 60 / o.total; c.fillStyle = o.mystery >= 0 ? '#d9c6ff' : '#fff8e6'; c.fillRect(x, y, 234, 76); c.drawImage(this.pics[o.sp]!, x + 2, y + 2, 70, 66); drawMark(c, s.mark, x + 88, y + 24, 10, s.color); c.textAlign = 'left'; c.fillStyle = '#2b2140'; c.font = '900 17px "Arial Black", sans-serif'; T(s.name, x + 104, y + 24, 124); c.font = '700 18px "Trebuchet MS", sans-serif'; T(`${o.pay} coins`, x + 80, y + 48, 140); c.fillStyle = k < .25 ? '#e2412f' : '#1f8f88'; c.fillRect(x, y + 70, 234 * Math.min(1, k), 6); }); }
    else { c.textAlign = 'center'; c.font = '900 40px "Arial Black", sans-serif'; c.fillText(M.phase === 'giant' ? 'CLOSED:' : 'TODAY', 256, 78, 460); c.font = '900 30px "Arial Black", sans-serif'; c.fillStyle = '#ffd35c'; const L = M.phase === 'giant' ? ['GIANT ON DECK'] : M.phase === 'shift' ? ['Kettle is on.', 'Customers soon.'] : ['Fish.', 'Again.']; L.forEach((s, i) => c.fillText(s, 256, 150 + i * 48, 460)); } t.needsUpdate = true;
  }
  /** Watches the frame rate and steps quality down when Automatic is on. */
  private measure(ms: number) { if (ms > 400 || document.hidden) { this.ft = []; return; } this.stats.frames++; this.ft.push(ms); if (ms > 25) this.stats.slow++; if (ms > this.stats.worst) this.stats.worst = ms; if (this.ft.length < 90) return; const avg = this.ft.reduce((a, b) => a + b, 0) / this.ft.length; this.stats.fps = 1000 / avg; this.ft = []; if (this.s.quality >= 0 || !this.client) return; this.slowT = avg > 19.5 ? this.slowT + 1 : 0; if (this.slowT >= 2 && this.lod < 6) { this.lod++; this.slowT = 0; this.applyQuality(); } }
}
const app = new App(); window.addEventListener('beforeunload', () => { app.hostG?.close(); });
if (bridge.test) (window as unknown as { app: App }).app = app;
app.boot().catch(e => { console.error(e); const b = document.getElementById('boot'); if (b) b.textContent = 'This computer could not start the 3D view. Updating the graphics driver usually fixes it.'; });
