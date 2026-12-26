// How a held thing is played: where it is held, how it kicks, what moves on it when, where both hands are, and how it is shown off.
// Every item has a file of its own next to this one, and this is what such a file is made of. Plain numbers, no drawing, so all of it can be tested without a window.
// Metres and radians, in front of the eye: +x right, +y up, -z away. Seconds count from the start of whatever is going on, on the clock of the rules, so a picture can never be ahead of or behind the bullets.
import type { BeatName, Going, Plan, Works } from '../../../shared/reload.ts';
import type { Part } from '../make/tools.ts';
/** Where a hand can be. `mag` is on the magazine or shell in it, wherever that is; `port` the same for a shell on its way to an open port; `tap` a flat palm against the bottom of the magazine, `under` the same a hand's breadth lower; `cock` on a cocking handle; `slap` flat on top of it; `pin` a finger through the ring of a grenade; `free` in the picture without holding anything. `away` is down out of the picture, where the pockets are; the others are places on the thing itself. Each one but `away` needs a seat of its own in scripts/seats. */
export type Place = 'support' | 'mag' | 'port' | 'rack' | 'slide' | 'crank' | 'line' | 'grip' | 'bolt' | 'under' | 'tap' | 'cock' | 'slap' | 'hammer' | 'pin' | 'free' | 'away';
/** Arrives at this second, having taken this long, there. */
export type Stop = readonly [at: number, takes: number, where: Place];
export interface Go { a: Place; b: Place; u: number; /** The part it holds at `a` goes with it, and the fingers stay shut. */ takes?: boolean }
/** 0 at rest, 1 all the way: slide or bolt back, bolt handle lifted, cocking handle back, and turned up into its notch, hammer cocked, barrel broken open, latch pressed, pump back, pin drawn, lever let go. `handle` counts turns of a reel, `sag` is how far the line is pulled down. */
export interface Rig { slide: number; lift: number; cock: number; notch: number; trigger: number; hammer: number; barrel: number; latch: number; pump: number; pin: number; lever: number; handle: number; sag: number }
export const NAMES = ['slide', 'lift', 'cock', 'notch', 'trigger', 'hammer', 'barrel', 'latch', 'pump', 'pin', 'lever', 'handle', 'sag'] as const satisfies readonly (keyof Rig)[];
export const atRest = (): Rig => ({ slide: 0, lift: 0, cock: 0, notch: 0, trigger: 0, hammer: 0, barrel: 0, latch: 0, pump: 0, pin: 0, lever: 0, handle: 0, sag: 0 });
export type Six = [x: number, y: number, z: number, rx: number, ry: number, rz: number];
/** Small steps between the big ones, for the ears of whoever does it: the slap under the magazine, the magazine finds the well, a slide, pump or handle is drawn back, a bolt is pushed home, a round is fed, a barrel is snapped shut; after a shot, the action goes back and home by itself; and a grenade loses its pin and its lever. */
export type Move = 'seat' | 'lip' | 'pull' | 'push' | 'feed' | 'shut' | 'back' | 'home' | 'pin' | 'spoon';
/** Everything about a reload at one moment. */
export interface Frame {
  /** Added to the way the thing is held. */ d: Six; rig: Rig; left: Go; right: Go;
  /** The magazine (or shell): how many metres out along its way, whether a hand has it, whether it is out of sight, whether it is a new full one, and whether the old one is falling by itself. */ slip: number; held: boolean; gone: boolean; full: boolean; loose: boolean;
  /** The shell in the hand belongs in the open port and not in the tube. */ port: boolean;
  /** One is to be seen in the chamber, spent or not. */ live: boolean;
}
/** One pose: seconds, x, y, z, then turned up, left and over. */
export type Key = readonly [t: number, x: number, y: number, z: number, rx: number, ry: number, rz: number];
/** A number that goes from one value to the next. */
export type Track = readonly (readonly [t: number, v: number])[];
/** Little noises of handling. */
export type Foley = 'lift' | 'clack' | 'tick' | 'whoosh' | 'rattle' | 'fizz' | 'slap' | 'draw' | 'home' | 'tap' | 'line' | 'sling' | 'blade' | 'wood' | 'cloth' | 'palm' | 'thumb';
export interface Show { keys: readonly Key[]; /** Little noises, each on the frame of what makes it. */ snd: readonly (readonly [number, Foley])[]; /** Where the two hands go meanwhile, and what moves on the thing itself. */ left?: readonly Stop[]; right?: readonly Stop[]; rig?: Partial<Record<keyof Rig, Track>>; /** The magazine comes this far out of its place. */ slip?: Track; /** The line is let go here. */ pluck?: number; /** With no magazine in it there is nothing more to see after this. */ bare?: number; /** The fingers take a slightly better hold, one after another, from here on. */ shift: readonly number[] }
/** What is going on with it now, reloads apart. `k`: 0 a shot, 1 a swing, 2 a home run, 3 a throw, and `act` the seconds since. `nth` counts swings, so that they can come from the other side. */
export interface Now { t: number; act: number; k: number; nth: number; /** What came before this, and how long that had been going when this began: a second cut starts where the first one is. */ was: number; wasK: number; wasNth: number; charge: number; ads: number; works: Works; mv: number; /** 1 at a full run. */ run: number; /** Where in a throw, on the clock of `throws`: 0 when there is none. */ toss: number }
/** Where it is held this moment, still to be added to. `hide`: it has left the hand. `follow`: how far the elbow swings out with it. */
export interface Pose { x: number; y: number; z: number; rx: number; ry: number; rz: number; hide: boolean; follow: number }
/** Moves the parts of the model. */
export interface Bench {
  /** Turned round its own pivot, and shifted. */ turn: (p: Part, rx: number, ry?: number, rz?: number, dx?: number, dy?: number, dz?: number) => void;
  /** Goes along with another part, turned and shifted on top of that. */ along: (p: Part, on: Part, rx?: number, ry?: number, rz?: number, dx?: number, dy?: number, dz?: number) => void;
  hide: (p: Part) => void;
  /** It has come off: its pivot is here now, in front of the eye, and it is turned like this, whatever the hand does. */ loose: (p: Part, x: number, y: number, z: number, rx: number, ry: number, rz: number) => void;
  /** This is the part a hand takes hold of when it goes to `mag` or `port`: call it after it has been put where it would be, and before it is hidden. */ lies: (p: Part) => void;
}
/** What the parts of the model need to know. */
export interface State { rig: Rig; slip: number; gone: boolean; live: boolean; port: boolean; /** Seconds since the last shot, or 9. */ since: number; /** 1 when it is held up to the eye. */ aim: number }
/** What flies out of it: which kind, at which steps (or with every shot), and how fast, seen from the gun. */
export interface Case { kind: 'brass9' | 'brass300' | 'hull'; shot?: boolean; at?: readonly (BeatName | Move)[]; v: readonly [number, number, number] }
export interface Play {
  /** Held at the hip and in front of the eye: x, y, z, up, left. The height of an aimed gun comes from its own sights. */ hip: readonly [number, number, number, number, number]; aim: readonly [number, number, number, number, number];
  /** Kilograms, how many hands share it, and how much of its turning happens out at the far end, after the hands have stopped. */ kg: number; hands: 1 | 2; reaches: number;
  /** How far back, how much up and how much roll one shot gives it. */ kick: readonly [number, number, number];
  show: Show;
  /** How far a magazine or shell comes out before it is clear. */ out?: number;
  /** The part that is dropped, how far it is drawn falling before it is a thing of its own, and how fast it leaves then, seen from the gun. */ drop?: { part: Part; at: number; v: readonly [number, number, number] };
  brass?: Case;
  /** What a gun looks like when nothing is going on. */ resting?: (w: Works, rig: Rig) => { gone?: boolean; live?: boolean };
  /** Fills in one moment of a reload. `f` starts at rest, with both hands at home. */ filling?: (g: Going, f: Frame, at: Clock) => void;
  /** What moves by itself after a shot: `t` seconds since, `left` what is still in it. */ firing?: (t: number, left: Works, rig: Rig) => void;
  /** Seconds after a shot at which the action is worked. */ cycle?: readonly { ev: Move; t: number }[];
  /** The small steps of a reload. */ moves?: (p: Plan) => { ev: Move; t: number }[];
  /** Swings, throws, and whatever else moves the whole thing. */ swing?: (n: Now, o: Pose) => void;
  /** For things that are thrown. The clock runs while the button is held down and waits at `ready`, when everything is prepared; let go early, it gets there `hurry` times as fast; from there it runs on to `end` by itself. Its small steps are told on the pictures that show them, each once in every throw. */
  throws?: { ready: number; hurry: number; end: number; steps: readonly { ev: Move; t: number }[] };
  /** There is none to hold: the hand stays down until the next one comes. */ none?: (w: Works, toss: number) => boolean;
  /** Parts that move with it. */ works?: (n: Now, rig: Rig) => void;
  /** Hands that leave their place outside a reload. */ left?: (n: Now) => Go | null; right?: (n: Now) => Go | null;
  /** Puts every part where it is now. */ parts: (b: Bench, s: State) => void;
}
/** Reads the clock of one reload. */
export interface Clock { t: number; end: number; dry: boolean; first: number; last: number; from: Works; /** When a step happens, if it does. */ when: (e: BeatName) => number | undefined; /** All of one kind. */ all: (e: BeatName) => number[]; /** 0 at both ends and 1 in between: how much of the way it is held for reloading. */ up: number; /** That much of a pose. */ lean: (...d: Six) => Six; /** The stops of both hands, to be filled in: they start at home. Read once `filling` is done, in the order of their times. */ L: Stop[]; R: Stop[] }

export const clamp = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x;
/** Slow, quick, slow. */
export const ramp = (t: number, a: number, b: number) => { const u = clamp((t - a) / (b - a || 1e-6)); return u * u * (3 - 2 * u); };
/** Lets go: quicker and quicker. */
export const snap = (t: number, a: number, b: number) => { const u = clamp((t - a) / (b - a || 1e-6)); return u * u; };
/** Up and down again, once, between two moments. */
export const bump = (t: number, a: number, b: number) => Math.sin(clamp((t - a) / (b - a || 1e-6)) * Math.PI);
/** Which two places a hand is between. The first stop is where it starts. */
export function go(S: readonly Stop[], t: number): Go { let a = S[0]![2]; for (const [at, takes, where] of S.slice(1)) { if (t >= at) { a = where; continue; } return t > at - takes ? { a, b: where, u: ramp(t, at - takes, at) } : { a, b: a, u: 0 }; } return { a, b: a, u: 0 }; }
/** A hand that starts out of the picture, one that starts on the thing, and the right one on its grip. */
export const FREE: Stop = [-9, 0, 'away'], HOLD: Stop = [-9, 0, 'support'], GRIP: Stop = [-9, 0, 'grip'];
