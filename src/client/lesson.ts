// The first-day lesson. One small step at a time, ticked off by doing it. Pure logic; the screen draws whatever step is current.
import { FS } from '../shared/content.ts';

/** What the player is up to right now. */
export interface Now { dt: number; /** Radians the view turned and metres walked since last time. */ turned: number; moved: number; quest: number; step: number; talking: boolean; fs: number; item: number; /** Fish you landed yourself. */ caught: number; /** Nobody else about, so any fish out there is yours. */ alone?: boolean; kills: number; sold: number; held: 'none' | 'live' | 'dead' | 'thing'; /** Live and dead fish out of the water near you. */ live: number; dead: number; /** In a menu, travelling, knocked flat: the clock stops. */ busy: boolean }
interface Tot { turned: number; moved: number; caught: number; kills: number; sold: number }
export interface Step { id: string; title: string; /** Key names go in braces: {use}, {grab}. */ text: string; /** The same for a controller, where it differs. */ pad?: string; done: (n: Now, t: Tot) => boolean; skip?: (n: Now) => boolean; /** Where to go back to when it has gone wrong, and how long to wait before deciding that. */ back?: (n: Now) => string | null; wait?: number }
const out = (n: Now) => n.live + n.dead > 0, mine = (n: Now) => n.alone !== false && n.live > 0, started = (n: Now) => n.talking || n.fs !== FS.none || out(n) || n.held !== 'none';
export const STEPS: readonly Step[] = [
  { id: 'look', title: 'Look around', text: 'Move the mouse to look about. The yellow marker always points at what to do next.', pad: 'Move the right stick to look about. The yellow marker always points at what to do next.', done: (n, t) => t.turned > 1.4 || started(n) },
  { id: 'walk', title: 'Walk it off', text: 'Walk with {fwd} {left} {back} {right}. Hold {sprint} to run and press {jump} to jump.', pad: 'Walk with the left stick, press it in to run, and press {jump} to jump.', done: (n, t) => t.moved > 4 || started(n) },
  { id: 'talk', title: 'Meet Mr. Gums', text: 'Walk up to him and press {grab}. He is only dead on paper. A yellow mark over somebody\'s head means paid work.', skip: n => n.quest > 0 || n.step > 0, done: n => n.quest > 0 || n.step > 0 },
  { id: 'cast', title: 'Cast your line', text: 'Face the sea, where the dark shapes swim. Hold {use} to wind up, then let go. {slot1} is your rod.', done: n => n.fs >= FS.fly || mine(n) },
  { id: 'bite', title: 'Wait for the tug', text: 'Watch the float. When it goes under and the game says "Now", press {use} straight away.', done: (n, t) => n.fs === FS.fight || n.caught > t.caught || mine(n), back: n => n.fs === FS.none ? 'cast' : null },
  { id: 'land', title: 'Reel it in', text: 'Hold {use} to pull. The left bar is the strain on your line: when it turns red, let go for a moment.', done: (n, t) => mine(n) || n.caught > t.caught, back: n => n.fs === FS.none ? 'cast' : null },
  { id: 'arm', title: 'It would like a word', text: 'You have landed it. You have not beaten it. It keeps fighting, on land and in the water. Press {slot2} for your machete.', done: n => n.item >= 1 || n.dead > 0, back: n => out(n) ? null : 'cast', wait: 4 },
  { id: 'swing', title: 'Finish it off', text: 'Hold {use} to keep swinging until its health bar is empty. For a home run, hold {aim} first, then swing.', done: (n, t) => n.kills > t.kills || n.dead > 0, back: n => out(n) ? null : 'cast', wait: 4 },
  { id: 'lift', title: 'Pick it up', text: 'Belly up, crosses for eyes: case closed. Walk up to it, look at it and press {grab}.', done: n => n.held === 'dead', back: n => out(n) ? null : 'cast', wait: 4 },
  { id: 'sell', title: 'Get paid', text: 'Carry it to the big scale. Press {grab} to put it down on top, or hold {use} and let go to throw it.', done: (n, t) => n.sold > t.sold, back: n => n.held === 'dead' ? null : n.dead > 0 ? 'lift' : 'cast', wait: 5 },
  { id: 'report', title: 'Collect your pay', text: 'The job card in the corner has gone green. Tell Mr. Gums, and ask him for the next job.', skip: n => n.quest > 0, done: n => n.quest > 0 },
];
const at = (id: string) => STEPS.findIndex(s => s.id === id), HOLD = .9;
export class Lesson {
  i: number; /** Seconds the tick has been showing, or -1 while the step is still open. */ tick = -1; private t: Tot = { turned: 0, moved: 0, caught: 0, kills: 0, sold: 0 }; private fresh = true; private lost = 0; private first = true;
  /** `again` for someone who asked to see it once more, however much they have done already. */
  constructor(done: boolean, again = false) { this.i = done ? STEPS.length : 0; this.first = !again; }
  get done() { return this.i >= STEPS.length; }
  get step(): Step | null { return STEPS[this.i] ?? null; }
  skip() { this.i = STEPS.length; }
  jump(id: string) { this.i = at(id); this.begin(); }
  private begin() { this.tick = -1; this.lost = 0; this.fresh = true; }
  /** Call every frame. True when the step on show has changed or has just been ticked. */
  update(n: Now): boolean {
    if (this.done) return false; if (this.first) { this.first = false; if (n.sold > 0) { this.skip(); return true; } } if (n.busy) return false; const s = this.step!;
    if (this.fresh) { this.fresh = false; this.t = { turned: 0, moved: 0, caught: n.caught, kills: n.kills, sold: n.sold }; if (this.tick < 0 && s.skip?.(n)) { this.i++; this.begin(); return true; } }
    if (this.tick >= 0) { this.tick += n.dt; if (this.tick < HOLD) return false; this.i++; this.begin(); return true; }
    this.t.turned += n.turned; this.t.moved += n.moved; if (s.done(n, this.t)) { this.tick = 0; return true; }
    const b = s.back?.(n) ?? null; this.lost = b ? this.lost + n.dt : 0; if (b && this.lost > (s.wait ?? 1.5)) { this.jump(b); return true; } return false;
  }
}
