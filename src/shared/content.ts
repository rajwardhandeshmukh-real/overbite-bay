// Every number and word that describes the game's content lives here.
export const GAME_VERSION = '1.0.0';
export const PROTOCOL = 1;
export const TICK = 60;
export const DT = 1 / TICK;
export const MAX_PLAYERS = 4;
export const CLOUD_Y = -6;
export const LOST_Y = -8.5;

export const CREW = [
  { id: 'toaster', name: 'Bernard Crumb', role: 'Toaster, retired', line: 'Forty years on the same setting.' },
  { id: 'kettle', name: 'Dame Whistle', role: 'Kettle, semi-retired', line: 'Boils over easily.' },
  { id: 'blender', name: 'Pulse Perkins', role: 'Blender, recalled twice', line: 'Has never once been gentle.' },
  { id: 'cooker', name: 'Auntie Grain', role: 'Rice cooker, in charge', line: 'Keeps everyone warm.' },
] as const;

export const REGIONS = [
  { id: 'shelf', name: 'Lamplight Shelf', pay: 1, blurb: 'Quiet ledges and old lamps. When the bell rings, the cloud tide climbs over the low jetties.', hazard: 'Cloud tide' },
  { id: 'mill', name: 'Windmill Graveyard', pay: 1.2, blurb: 'Broken mills that never stopped turning. Mind the blade. Brace for gusts.', hazard: 'Gusts and blades' },
  { id: 'pantry', name: 'Thunder Pantry', pay: 1.4, blurb: 'Somebody shelved a storm up here. Lightning strikes where the floor glows.', hazard: 'Lightning' },
] as const;

export type Shape = 'ball' | 'capsule' | 'box' | 'disc';
export interface Species {
  name: string; trait: string; note: string; tip: string;
  value: number; weights: [number, number, number]; shape: Shape; r: number; len: number; mass: number;
  tough: number; stun: number; grip: number; friction: number; bounce: number; big: boolean; pull: number;
  color: string; belly: string; mark: string; // mark: shape used by the colour-blind-safe markers
}
const S = (s: Species) => s;
export const SPECIES: readonly Species[] = [
  S({ name: 'Crumbfin', trait: 'Flops', note: 'Tastes of toast. Is not made of toast. Nobody has checked twice.', tip: 'One good bonk and it naps.', value: 22, weights: [10, 7, 5], shape: 'capsule', r: .26, len: .34, mass: 3, tough: 30, stun: 14, grip: 2.4, friction: .7, bounce: .25, big: false, pull: .35, color: '#e8a04c', belly: '#ffe2ad', mark: 'circle' }),
  S({ name: 'Buttereel', trait: 'Slides', note: 'Has never held a job, or been held at all.', tip: 'Sauce gives it something to grip.', value: 30, weights: [7, 0, 6], shape: 'capsule', r: .17, len: .85, mass: 3, tough: 32, stun: 13, grip: .7, friction: 0, bounce: .1, big: false, pull: .45, color: '#ffd84f', belly: '#fff6bf', mark: 'wave' }),
  S({ name: 'Puffaloon', trait: 'Floats off', note: 'Holds its breath, and grudges.', tip: 'Stick a plunger on it before it leaves.', value: 36, weights: [6, 6, 0], shape: 'ball', r: .34, len: 0, mass: 2, tough: 34, stun: 13, grip: 2, friction: .6, bounce: .5, big: false, pull: .4, color: '#f58fb0', belly: '#ffe3ec', mark: 'ring' }),
  S({ name: 'Lodestone Tunny', trait: 'Magnetic', note: 'Every spoon in the diner points at it.', tip: 'Big. Bring a friend or use the winch.', value: 84, weights: [0, 3.5, 4], shape: 'capsule', r: .48, len: .8, mass: 16, tough: 62, stun: 24, grip: 3.2, friction: .8, bounce: .1, big: true, pull: .8, color: '#5a6f9e', belly: '#cfd9ee', mark: 'square' }),
  S({ name: 'Nestling Cod', trait: 'Splits', note: 'There is a smaller cod in there. There always is.', tip: 'Three small ones make one full order.', value: 36, weights: [6, 6, 0], shape: 'capsule', r: .3, len: .34, mass: 4, tough: 30, stun: 14, grip: 2.2, friction: .7, bounce: .2, big: false, pull: .4, color: '#63b28d', belly: '#d9f5df', mark: 'dots' }),
  S({ name: 'Jellybounder', trait: 'Bounces', note: 'Set but not settled.', tip: 'Hit it on the way down, not on the way up.', value: 34, weights: [6, 0, 6], shape: 'ball', r: .33, len: 0, mass: 2.6, tough: 32, stun: 13, grip: 1.8, friction: .4, bounce: 1.02, big: false, pull: .4, color: '#b57be8', belly: '#ecd9ff', mark: 'triangle' }),
  S({ name: 'Wheelchovy', trait: 'Rolls', note: 'Has the right of way. Ask it.', tip: 'It turns wide. Cut the corner.', value: 40, weights: [2, 8, 0], shape: 'disc', r: .42, len: .15, mass: 4, tough: 36, stun: 13, grip: 1.8, friction: 1.4, bounce: .15, big: false, pull: .5, color: '#4fa7d8', belly: '#dff3ff', mark: 'wheel' }),
  S({ name: 'Prickleback', trait: 'Spiky, sticks', note: 'Will cling to a wall out of spite.', tip: 'Never hug it awake.', value: 44, weights: [4, 5, 5], shape: 'ball', r: .3, len: 0, mass: 3.4, tough: 40, stun: 13, grip: 0, friction: 1.6, bounce: 0, big: false, pull: .55, color: '#7a9a3a', belly: '#e6efb4', mark: 'star' }),
  S({ name: 'Anvil Grouper', trait: 'Heavy stomps', note: 'Once sank a lighthouse by leaning.', tip: 'Jump when it lands. Two carry it, or the winch does.', value: 95, weights: [3, 3, 0], shape: 'box', r: .52, len: .42, mass: 22, tough: 72, stun: 26, grip: 3.2, friction: .9, bounce: 0, big: true, pull: .9, color: '#7d6a78', belly: '#d8c7cd', mark: 'bar' }),
  S({ name: 'Fusefish', trait: 'Zaps', note: 'Runs on spite and about nine volts.', tip: 'Step back when it hums.', value: 50, weights: [0, 0, 7], shape: 'capsule', r: .25, len: .4, mass: 3, tough: 38, stun: 13, grip: 1.6, friction: .6, bounce: .25, big: false, pull: .55, color: '#35c7b8', belly: '#fff59a', mark: 'bolt' }),
  S({ name: 'Moonbream', trait: 'Low gravity', note: 'Gravity is more of a suggestion.', tip: 'Wait for it to come down. It will, mostly.', value: 46, weights: [0, 6, 5], shape: 'ball', r: .33, len: 0, mass: 2.4, tough: 36, stun: 14, grip: 2, friction: .4, bounce: .55, big: false, pull: .5, color: '#c9d2f2', belly: '#ffffff', mark: 'moon' }),
  S({ name: 'Magpike', trait: 'Steals', note: 'Collects other people\'s afternoons.', tip: 'Bonk it and it drops the goods.', value: 54, weights: [2.5, 0, 6], shape: 'capsule', r: .24, len: .5, mass: 3, tough: 38, stun: 13, grip: 1.6, friction: .7, bounce: .2, big: false, pull: .6, color: '#33344f', belly: '#f3f3f8', mark: 'diamond' }),
];
export const SP = { crumb: 0, eel: 1, puff: 2, tunny: 3, cod: 4, jelly: 5, wheel: 6, prickle: 7, anvil: 8, fuse: 9, moon: 10, magpie: 11 } as const;
export const GILDED_CHANCE = .05;
export const GILDED_MULT = 3;

export const TOOLS = [
  { id: 'pan', name: 'Frying Pan', price: 0, cd: .45, blurb: 'Swing at things. They leave.' },
  { id: 'plunger', name: 'Plunger Launcher', price: 0, cd: .9, blurb: 'Sticks a fish to the spot with a rope.' },
  { id: 'sauce', name: 'Sauce Cannon', price: 120, cd: .32, blurb: 'Lobs sauce. Slows fish, makes them grippy, adds flavour.' },
  { id: 'whisk', name: 'Whisk Drill', price: 160, cd: 0, blurb: 'Hold it. Everything nearby gets whisked in.' },
  { id: 'mitt', name: 'Oven-Mitt Grapple', price: 200, cd: .8, blurb: 'Yanks fish to you, or you to the wall.' },
  { id: 'pepper', name: 'Pepper Bomb', price: 220, cd: 2.4, blurb: 'Bounces, thinks about it, then sneezes everybody.' },
] as const;
export const TOOL = { pan: 0, plunger: 1, sauce: 2, whisk: 3, mitt: 4, pepper: 5 } as const;

export const RODS = [
  { id: 'spoon', name: 'Bent Spoon', price: 0, cast: 1, line: 1, reel: 1, gild: 1, jitter: 0, blurb: 'Does everything. Excels at nothing.' },
  { id: 'noodle', name: 'Noodle Whip', price: 180, cast: 1.4, line: .72, reel: 1.05, gild: 1, jitter: 0, blurb: 'Reaches far shoals. The line snaps easily.' },
  { id: 'girder', name: 'Girder Pole', price: 240, cast: .72, line: 1.7, reel: .85, gild: 1, jitter: 0, blurb: 'Nearly unsnappable. Short, slow, stubborn.' },
  { id: 'jitter', name: 'Jitterbug', price: 300, cast: 1, line: .9, reel: 1.4, gild: 2.2, jitter: 1, blurb: 'Fast, and gilded fish love it. The tension never sits still.' },
] as const;

export const UPGRADES = [
  { id: 'burner', name: 'Hot Burner', price: 180, blurb: 'Every dish pays 20% more.' },
  { id: 'stools', name: 'Plush Stools', price: 140, blurb: 'Customers wait 35% longer.' },
  { id: 'winch', name: 'Turbo Winch', price: 160, blurb: 'The winch hauls twice as fast.' },
  { id: 'bumpers', name: 'Deck Bumpers', price: 200, blurb: 'Low rails keep fish on the main deck.' },
  { id: 'neon', name: 'Neon Sign', price: 260, blurb: 'One more order at a time, and better tips.' },
  { id: 'mat', name: 'Bounce Mat', price: 150, blurb: 'A springy mat by the kitchen. Flings fish and friends.' },
] as const;
export const UP = { burner: 0, stools: 1, winch: 2, bumpers: 3, neon: 4, mat: 5 } as const;

export const HATS = [
  { name: 'No hat', need: 0 }, { name: 'Paper hat', need: 1 }, { name: 'Colander', need: 2 }, { name: 'Teacup', need: 4 },
  { name: 'Propeller', need: 6 }, { name: 'Cupcake case', need: 8 }, { name: 'Captain', need: 10 }, { name: 'Gilded crown', need: 12 },
] as const; // need = different fish in your field guide
export const PAINTS = [
  { name: 'Tomato', hex: '#e2503f' }, { name: 'Mint', hex: '#6fc3a4' }, { name: 'Butter', hex: '#f3c74e' },
  { name: 'Lilac', hex: '#a58be0' }, { name: 'Sky', hex: '#62aee0' }, { name: 'Cream', hex: '#f3e4c6' },
] as const;
/** Player markers use a shape as well as a colour. */
export const PLAYER_MARKS = ['circle', 'square', 'triangle', 'diamond'] as const;
export const PLAYER_COLORS = ['#ff7a59', '#3fb8c9', '#ffd35c', '#b48cf2'] as const;

export const CUSTOMERS = ['Mizzle', 'Gustav', 'Mrs. Brella', 'Vane', 'Lumen'] as const;

export const SHIFT_SECONDS = 420;
export const FINAL_SHIFT = 9;
export const RENT_EVERY = 3;
export const START_COINS = 40;

export const MYSTERY = [
  { id: 'rush', name: 'Rush order', text: 'Serve it in 80 seconds.', time: 80 },
  { id: 'airmail', name: 'Airmail', text: 'Throw it in from 7 metres or more.', time: 130 },
  { id: 'bounced', name: 'Bank shot', text: 'It must bounce before it lands in the pot.', time: 130 },
] as const;

export const BOSSES = [
  { id: 'ladle', name: 'Old Mother Ladle', sub: 'She smelled the soup.', hp: 620 },
  { id: 'cruller', name: 'The Thunder Cruller', sub: 'Deep fried by lightning.', hp: 600 },
  { id: 'barge', name: 'The Final Notice', sub: 'Lord Pennywrench has come for the bolts.', hp: 660 },
] as const;
export const BOSS = { ladle: 0, cruller: 1, barge: 2 } as const;

// ---- shared numeric codes ----
/** Entity kinds in the world and on the wire. */
export const EK = { fish: 1, prop: 2, plunger: 3, sauce: 4, pepper: 5, dumpling: 6, puddle: 7, marker: 8, ring: 9 } as const;
export const PROPS = ['pot', 'can', 'crate', 'bucket'] as const; // pot, can and bucket are metal
/** Fish / entity flag bits. */
export const EF = { gilded: 1, stunned: 2, air: 4, sauced: 8, tied: 16, mini: 32, held: 64, hot: 128 } as const;
/** Button bits. */
export const BT = { jump: 1, sprint: 2, grab: 4, use: 8, aim: 16, emote: 32 } as const;
/** Player flag bits. */
export const PF = { ground: 1, sprint: 2, stumble: 4, fallen: 8, carrying: 16, using: 32, aiming: 64, emote: 128, grapple: 256, sauced: 512, offline: 1024 } as const;
/** Fishing stages. */
export const FS = { none: 0, charge: 1, fly: 2, wait: 3, bite: 4, fight: 5 } as const;
/** One-shot effects sent from host to clients: [code, x, y, z, a, b]. */
export const FX = {
  bonk: 1, bonkMiss: 2, stun: 3, wake: 4, land: 5, impact: 6, splash: 7, cast: 8, hookIn: 9, bite: 10, hooked: 11, snap: 12, slack: 13,
  launch: 14, grab: 15, throw: 16, wriggle: 17, serve: 18, served: 19, wrong: 20, coins: 21, plunger: 22, plungerHit: 23, sauce: 24, splat: 25,
  mitt: 26, mittHit: 27, pepper: 28, boom: 29, zap: 30, zapWarn: 31, stomp: 32, split: 33, deflate: 34, steal: 35, playerFall: 36, playerBack: 37,
  playerHit: 38, strikeWarn: 39, strike: 40, gustWarn: 41, gust: 42, tideWarn: 43, tide: 44, winchOn: 45, winchOff: 46, bossTell: 47, bossHit: 48,
  bossAttack: 49, bossPhase: 50, bossDown: 51, style: 52, orderNew: 53, orderLate: 54, mystery: 55, bounce: 56, spitOut: 57, lost: 58, jumpPad: 59, bossRoar: 60,
  emote: 61, ding: 62, bolt: 63,
} as const;
/** Style labels, index = first bit value order. */
export const STYLE = { long: 1, bounce: 2, air: 4, pass: 8, sauce: 16, gilded: 32 } as const;
/** What a giant is doing right now. Every attack has its own tell state so clients can animate it. */
export const BA = { intro: 0, idle: 1, slamTell: 2, slam: 3, stagger: 4, inhaleTell: 5, inhale: 6, spitTell: 7, spit: 8, recover: 9, dead: 10, boltTell: 12, diveTell: 13, dive: 14, ringTell: 15, clawTell: 16, claw: 17, low: 18, leave: 19 } as const;
