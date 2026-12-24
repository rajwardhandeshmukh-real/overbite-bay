// Every name, number and line of dialogue in the game. Plain data, shared by host and clients.
export const GAME = 'Overbite Bay', GAME_VERSION = '2.1.0', PROTOCOL = 22;
export const MAX_PLAYERS = 4, TICK = 60, DT = 1 / TICK, GRAV = 18, SEA = 0;

export const BT = { jump: 1, sprint: 2, grab: 4, use: 8, aim: 16, emote: 32, reload: 64 } as const;
export const PF = { fallen: 1, aiming: 2, using: 4, sprint: 8, ground: 16, swim: 32, reload: 64, emote: 128, burning: 256, away: 512, shocked: 1024, buff: 2048 } as const;
export const EK = { fish: 1, prop: 2, proj: 3 } as const;
export const EF = { held: 1, dead: 2, gilded: 4, shock: 8, burning: 16, angry: 32, puffed: 64, wet: 128 } as const;
export const FS = { none: 0, charge: 1, fly: 2, wait: 3, bite: 4, fight: 5 } as const;
export const PROP = { crate: 0, barrel: 1, ball: 2, cooler: 3, steak: 4, burnt: 5, chair: 6, tooth: 7 } as const;
export const PROJ = { flare: 0, harpoon: 1, fizz: 2, spit: 3, fire: 4, tooth: 5 } as const;

/** Things that happen, sent as [code, x, y, z, a, b, ...]. Drives sound, particles, shake and pop-ups. */
export const FX = {
  cast: 1, hookIn: 2, bite: 3, hooked: 4, snap: 5, slack: 6, launch: 7, splash: 8, swing: 9, bonk: 10, hit: 11, armor: 12, impact: 13,
  staple: 14, flare: 15, shred: 16, harpoon: 17, reload: 18, dry: 19, boom: 20, fizz: 21, kill: 22, style: 23, sell: 24, buy: 25, grab: 26, toss: 27,
  land: 28, hurt: 29, down: 30, revive: 31, respawn: 32, eat: 33, sizzle: 34, cooked: 35, burnt: 36, spin: 37, win: 38, lose: 39, talk: 40, questDone: 41, questNew: 42,
  denture: 43, roar: 44, slam: 45, bossHit: 46, phase: 47, bossDead: 48, shock: 49, spit: 50, fire: 51, puff: 52, steal: 53, travel: 54, wave: 55, tracer: 56, bossTell: 57, clamp: 58, bounce: 59, tooth: 60, chomp: 61, coin: 62, scare: 63, rico: 64,
} as const;

// ------------------------------------------------------------------ fish
export const AI = { flop: 0, hop: 1, bounce: 2, clam: 3, charge: 4, thief: 5, shock: 6, tank: 7, fly: 8, spit: 9, slam: 10, fire: 11, bomb: 12, duel: 13, shark: 14 } as const;
export interface Species { name: string; isle: number; ai: number; hp: number; dmg: number; speed: number; mass: number; len: number; r: number; pay: number; pull: number; w: number; big: boolean; a: string; b: string; c: string; blurb: string; tip: string }
const F = (name: string, isle: number, ai: number, hp: number, dmg: number, speed: number, mass: number, len: number, r: number, pay: number, pull: number, w: number, a: string, b: string, c: string, blurb: string, tip: string): Species => ({ name, isle, ai, hp, dmg, speed, mass, len, r, pay, pull, w, big: mass >= 30, a, b, c, blurb, tip });
export const SPECIES: readonly Species[] = [
  F('Nibblet', 0, AI.flop, 14, 3, 3.5, 3, .55, .14, 9, .3, 34, '#7fc4d8', '#eef6e6', '#3b7f9e', 'Bites things to see if they are ankles. They usually are.', 'Harmless-ish. Good for practice.'),
  F('Chompano', 0, AI.hop, 26, 7, 5.5, 6, .7, .22, 18, .45, 26, '#f2c14e', '#fff2c9', '#d9772b', 'Jumps first. Bites second. Thinks never.', 'It leaps straight at you. Step aside, then swing.'),
  F('Gumball Puffer', 0, AI.bounce, 40, 6, 5, 5, .55, .27, 27, .5, 17, '#f08a9b', '#fff0ea', '#c2446a', 'Fills up with air when upset. Is upset.', 'Every hit makes it bounce higher. Free air time.'),
  F('Clampdown', 0, AI.clam, 55, 12, 2.2, 16, .62, .32, 44, .6, 12, '#9a7bb0', '#f3d9e2', '#5a3f74', 'A clam with a full set of uppers and no manners.', 'Bullets bounce off when it is shut. Wait for the yawn.'),
  F('Barrelcuda', 0, AI.charge, 70, 14, 9, 30, 1.7, .26, 78, .78, 8, '#8fa7b8', '#e9eee6', '#39556b', 'Runs at people in a straight line. Has not discovered corners.', 'Sidestep and let it hit a tree.'),
  F('Pikepocket', 1, AI.thief, 60, 5, 8.5, 9, .95, .19, 95, .55, 24, '#7d9a4c', '#e6e7b8', '#3f5a2a', 'Grew little legs for one reason: your wallet.', 'It runs off with your money. Get it back by force.'),
  F('Molar Eel', 1, AI.shock, 85, 12, 5, 8, 1.5, .15, 130, .62, 20, '#4b5a8a', '#f4e36b', '#2a2f55', 'Conducts electricity and, on Sundays, a small choir.', 'Stand back when it glows. Never touch it while wet.'),
  F('Spittoona', 1, AI.spit, 110, 10, 3.5, 22, 1.15, .32, 165, .72, 17, '#4c8f8a', '#d8efe0', '#23504f', 'Its table manners are the reason it eats alone.', 'It spits where you are, not where you are going.'),
  F('Flying Flosser', 1, AI.fly, 65, 11, 9, 5, .9, .18, 185, .58, 14, '#d98a4e', '#fff0d8', '#8a4a2a', 'Learned to fly to avoid the dentist.', 'Circles, screeches, dives. Shoot it on the way down.'),
  F('Sturgeon General', 1, AI.tank, 260, 22, 3, 60, 2.2, .42, 340, .9, 7, '#6d6a5e', '#c9c2a5', '#403d36', 'Recommends that you stop.', 'Armoured in front. Get behind it or go for the belly.'),
  F('Hot Kipper', 2, AI.fire, 130, 12, 7, 8, .95, .2, 380, .6, 24, '#d9502e', '#ffd27a', '#5a1f1c', 'Best served from a distance.', 'Leaves fire behind it. Knock it into the sea.'),
  F('Grenadier', 2, AI.bomb, 90, 45, 6.5, 12, .8, .3, 420, .65, 20, '#5b6b4a', '#c7c98a', '#2f3a28', 'Short fuse. Actual fuse.', 'It lights up, then it goes. Knock it into the others, then run.'),
  F('Jackhammerhead', 2, AI.slam, 240, 24, 5, 45, 1.7, .36, 560, .82, 16, '#8a94a3', '#e8eaee', '#4a5260', 'Has been doing roadworks here since 1987.', 'Jump when it lands. The ground wave is the dangerous bit.'),
  F('Swordfishmonger', 2, AI.duel, 200, 26, 10, 34, 1.9, .27, 690, .85, 13, '#3f5f9a', '#dfe8f4', '#1f3158', 'Sells fish. Sells you, if you stand still.', 'Lunges, then gets its nose stuck. That is your moment.'),
  F('Great White Collar', 2, AI.shark, 480, 34, 7.5, 90, 2.9, .55, 1500, .98, 5, '#7c8794', '#f2f2ee', '#3c4650', 'Upper management.', 'Bites hard, tires fast. Bring friends or bring fizz.'),
];
export const GILD_CHANCE = .035, GILD_PAY = 6;

// ------------------------------------------------------------------ gear
export interface Rod { name: string; price: number; cast: number; line: number; reel: number; luck: number; isle: number; c: string; blurb: string }
export const RODS: readonly Rod[] = [
  { name: 'Company Twig', price: 0, cast: 1, line: 1, reel: 1, luck: 1, isle: 0, c: '#8a5a34', blurb: 'Issued by head office. Was a tree on Monday.' },
  { name: 'Weekend Warrior', price: 160, cast: 1.25, line: 1.35, reel: 1.2, luck: 1.15, isle: 0, c: '#d8452f', blurb: 'Fibreglass. Handles most fish and all small talk.' },
  { name: 'Overtime', price: 1100, cast: 1.5, line: 1.8, reel: 1.55, luck: 1.4, isle: 1, c: '#2f6fb0', blurb: 'Carbon. Hauls big things out of cold water.' },
  { name: 'Executive Decision', price: 5200, cast: 1.8, line: 2.6, reel: 2, luck: 2, isle: 2, c: '#e8b23a', blurb: 'Gold trim, the strongest line there is, no accountability.' },
];
export interface Lure { name: string; price: number; rare: number; gild: number; wait: number; isle: number; c: string; blurb: string }
export const LURES: readonly Lure[] = [
  { name: 'Worm', price: 0, rare: 1, gild: 1, wait: 1, isle: 0, c: '#d98a8a', blurb: 'Volunteer.' },
  { name: 'Party Spinner', price: 240, rare: 2.2, gild: 1.3, wait: .75, isle: 0, c: '#5fd0c4', blurb: 'Bigger fish come sooner. They heard there was cake.' },
  { name: 'Gold Floss', price: 1900, rare: 2.6, gild: 4, wait: .7, isle: 1, c: '#ffcf4a', blurb: 'Four times the gold-toothed fish. Minty.' },
];
export const W = { case: 0, flare: 1, staple: 2, shred: 3, harpoon: 4, fizz: 5 } as const;
export interface Weapon { name: string; price: number; isle: number; dmg: number; rate: number; mag: number; reload: number; range: number; kick: number; auto: boolean; blurb: string; how: string }
/** rate = seconds between shots. mag 0 = never reloads. */
export const WEAPONS: readonly Weapon[] = [
  { name: 'Briefcase', price: 0, isle: 0, dmg: 20, rate: .42, mag: 0, reload: 0, range: 2, kick: 7, auto: true, blurb: 'Leather, brass corners, one sandwich.', how: 'Swing it at anything with teeth. Hold aim first, then swing, for a home run.' },
  { name: 'Flare Pistol', price: 60, isle: 0, dmg: 26, rate: .5, mag: 4, reload: 1.3, range: 90, kick: 5, auto: false, blurb: 'For emergencies. Everything is an emergency.', how: 'Sets fish on fire. Flares drop as they fly, so aim high.' },
  { name: 'Staple Gun', price: 220, isle: 0, dmg: 8, rate: .085, mag: 36, reload: 1.5, range: 60, kick: 1.1, auto: true, blurb: 'Attaches regret to fish at 700 rounds a minute.', how: 'Hold to spray. Short bursts keep it steady.' },
  { name: 'Paper Shredder', price: 700, isle: 1, dmg: 13, rate: .85, mag: 5, reload: 1.9, range: 26, kick: 13, auto: false, blurb: 'Loaded with last year\'s reports.', how: 'Nine pieces a blast. Point it at the floor to jump higher.' },
  { name: 'Harpoon Rifle', price: 2200, isle: 1, dmg: 150, rate: 1.25, mag: 3, reload: 2.3, range: 200, kick: 14, auto: false, blurb: 'One fish, one hole, one very long invoice.', how: 'Aim to use the scope. Bonus for hitting without it.' },
  { name: 'Fizz Bomb', price: 90, isle: 0, dmg: 95, rate: .7, mag: 3, reload: 9, range: 0, kick: 16, auto: false, blurb: 'A mint in a bottle of cola. Science did this.', how: 'Hold to throw further. Works under water. Refills by itself.' },
];
export const UPG_MAX = 3, upgPrice = (w: number, lvl: number) => Math.round((WEAPONS[w]!.price || 80) * [.9, 2.2, 5][lvl]! / 10) * 10, upgDmg = (lvl: number) => [1, 1.4, 1.95, 2.8][lvl]!;

// ------------------------------------------------------------------ trick shots
export const STYLE = { air: 0, long: 1, noscope: 2, spin: 3, dunk: 4, multi: 5, home: 6, team: 7, bank: 8, jump: 9 } as const;
export const STYLES: readonly { name: string; mul: number }[] = [
  { name: 'Mid-air', mul: .5 }, { name: 'Long shot', mul: .5 }, { name: 'No scope', mul: .75 }, { name: 'Full spin', mul: 1 }, { name: 'Slam dunk', mul: 1 },
  { name: 'Two for one', mul: .75 }, { name: 'Home run', mul: .75 }, { name: 'Team lift', mul: .4 }, { name: 'Own goal', mul: .6 }, { name: 'Off the ground', mul: .3 },
];

// ------------------------------------------------------------------ places and people
export interface Isle { name: string; sub: string; boss: string; bossSub: string }
export const ISLES: readonly Isle[] = [
  { name: 'Milktooth Key', sub: 'Sun, sand, incisors', boss: 'Rent-Free Rita', bossSub: 'Twelve tonnes of tenant' },
  { name: 'Canine Cove', sub: 'Quiet woods, loud water', boss: 'The Long Goodbye', bossSub: 'It just keeps going' },
  { name: 'Wisdom Rock', sub: 'Nobody should live here', boss: 'The Chairman', bossSub: 'He would like a word' },
];
export const BOSS_HP = [2600, 6500, 15000] as const;
export interface Npc { name: string; isle: number; role: 'story' | 'shop' | 'scale' | 'side'; skin: string; top: string; bottom: string; hat: number; voice: number; /** Height, as a share of the usual two metres. */ tall: number; /** The small print on their name tag. */ job: string; idle: string[] }
export const NPCS: readonly Npc[] = [
  { name: 'Uncle Gums', isle: 0, role: 'story', skin: '#c98f68', top: '#5c8f7b', bottom: '#d9c9a3', hat: 3, voice: .75, tall: .95, job: 'Retired. Officially missing', idle: ['I had teeth once. Lovely things. Rented them.', 'Never fish on an empty stomach. Never swim on a full one. Never listen to me.', 'My dentist says I need a crown. Finally, some respect.'] },
  { name: 'Gladys', isle: 0, role: 'shop', skin: '#f0c4a2', top: '#d8452f', bottom: '#39405f', hat: 5, voice: 1.25, tall: .94, job: 'Shop. No refunds, no eye contact', idle: ['If it is broken, it was like that.', 'Buy something or lean attractively. Not both.', 'No refunds. No exchanges. Some biting.'] },
  { name: 'Honest Keith', isle: 0, role: 'scale', skin: '#8a5a3c', top: '#e8b23a', bottom: '#5b4636', hat: 0, voice: .95, tall: 1, job: 'Scale. Currently under investigation', idle: ['My thumb is not on the scale. It is near the scale.', 'Fresh pays more. Flying pays most.', 'Throw it in from over there. Go on. I pay extra for showing off.'] },
  { name: 'Dr. Plaque', isle: 0, role: 'side', skin: '#e9b48c', top: '#f4f4f0', bottom: '#8fb7c9', hat: 6, voice: 1.1, tall: 1.07, job: 'Dentist, licence pending since 1994', idle: ['Floss. I am begging this island to floss.', 'There are eight crates of dentures hidden on every island. I hear them chattering at night.', 'Say aah. No, not you. The fish.'] },
  { name: 'Ranger Thistle', isle: 1, role: 'story', skin: '#7a4b33', top: '#6d7f3f', bottom: '#4a3b2c', hat: 7, voice: 1.05, tall: 1, job: 'Ranger. Counts the bodies', idle: ['Do not feed the bears. The bears left. Because of the fish.', 'That is a nice tie. The eel will like that tie.', 'Leave only footprints. Take only fish.'] },
  { name: 'Gladys (no relation)', isle: 1, role: 'shop', skin: '#f0c4a2', top: '#2f6fb0', bottom: '#39405f', hat: 5, voice: 1.2, tall: .94, job: 'Shop. Legally a different person', idle: ['Never heard of her.', 'Everything is half price. It used to be a quarter.', 'You break it, it probably bites you.'] },
  { name: 'Fairly Honest Keith', isle: 1, role: 'scale', skin: '#8a5a3c', top: '#7d9a4c', bottom: '#5b4636', hat: 7, voice: .9, tall: 1.01, job: 'Scale. Out on bail', idle: ['Different scale. Same thumb.', 'I will give you cash or a firm handshake.', 'Heads weigh extra. Teeth weigh extra extra.'] },
  { name: 'Morten', isle: 1, role: 'side', skin: '#f2cdb0', top: '#b8432f', bottom: '#39405f', hat: 4, voice: .7, tall: 1.12, job: 'Undertaker, commission only', idle: ['I am a lumberjack who is scared of trees. We all have something.', 'They creak. Why do they creak.', 'I have been hugging this axe for six years.'] },
  { name: 'The Auditor', isle: 2, role: 'story', skin: '#d8d2c8', top: '#33353f', bottom: '#26272e', hat: 8, voice: .82, tall: 1.09, job: 'Already knows what you did', idle: ['I have read your expense reports. All of them.', 'The volcano is tax deductible.', 'Between us, the Chairman has not filed since 1974.'] },
  { name: 'Gladys (deny everything)', isle: 2, role: 'shop', skin: '#f0c4a2', top: '#3a3444', bottom: '#39405f', hat: 5, voice: 1.15, tall: .94, job: 'Shop. You were never here', idle: ['Nobody saw you. Nobody saw me. That is 900 dollars.', 'It fell off a boat. The boat fell off a fish.', 'Heat resistant? It resists nothing.'] },
  { name: 'Former Keith', isle: 2, role: 'scale', skin: '#8a5a3c', top: '#8f3a2e', bottom: '#2b2b33', hat: 0, voice: .85, tall: 1, job: 'Scale. Deceased, for tax reasons', idle: ['They made me change my name.', 'Volcano rates. Do not ask.', 'Put it on the scale before it puts you on the scale.'] },
  { name: 'Pam from Payroll', isle: 2, role: 'side', skin: '#a8714c', top: '#c06a9a', bottom: '#39405f', hat: 9, voice: 1.3, tall: .96, job: 'Has not paid anyone since 2009', idle: ['You are all still on probation, by the way.', 'I came here to have a form signed. That was in March.', 'If you die, please fill in a B-14.'] },
];

export type Goal = 'catch' | 'kill' | 'sell' | 'air' | 'buy' | 'style' | 'cook' | 'boss' | 'dentures' | 'earn' | 'spin';
export interface Quest { isle: number; title: string; goal: Goal; n: number; sp?: number; pay: number; ask: string[]; hint: string; how: string; done: string[] }
/** One chain per island, in order. The crew shares it. */
export const QUESTS: readonly Quest[] = [
  { isle: 0, title: 'Wet paperwork', goal: 'catch', n: 1, pay: 10, ask: ['You must be the insurance people. I can tell by the shoes. And the flippers over the shoes.', 'Forty thousand sets of dentures went down with that ship. The fish found every one.', 'Take your rod to the water. Hold to wind up, let go to cast. When it tugs, tug back.'], hint: 'Cast into the sea, wait for the tug, then pull', how: 'Stand by the sea and face the dark shapes. Hold {use}, let go to cast, and press {use} again when it tugs.', done: ['There it is! And there it goes! And it is biting your leg!'] },
  { isle: 0, title: 'A firm letter', goal: 'kill', n: 2, pay: 15, ask: ['Company policy says a fish has to be dealt with before it can be processed.', 'You were issued a briefcase. Swing it like you mean it.'], hint: 'Finish off two fish, any way you like', how: 'Catch a fish, press {slot2} and hit it until it goes belly up. Any weapon counts, on land or in the water.', done: ['Beautiful. Very professional. There is a scale in your hair.'] },
  { isle: 0, title: 'Assets recovered', goal: 'sell', n: 2, pay: 25, ask: ['Pick up what is left and take it to Honest Keith at the big scale.', 'Carry it, throw it, kick it. He pays by weight and by drama.'], hint: 'Put fish on the big scale by the hut', how: 'Pick up a finished fish with {grab}, carry it to the scale and put it on top. Or throw it.', done: ['Money! Real money! It is damp, but it is real!'] },
  { isle: 0, title: 'Tools of the trade', goal: 'buy', n: 1, pay: 20, ask: ['A briefcase only gets you so far. Usually about two metres.', 'Go and see Gladys. Flare pistol. Sixty dollars. Do not point it at the hut. Again.'], hint: 'Buy a weapon from Gladys', how: 'Gladys keeps shop under the striped awning. Press {grab} at her counter.', done: ['Oh good. You are armed. I feel so safe.'] },
  { isle: 0, title: 'Hang time', goal: 'air', n: 3, pay: 90, ask: ['Now here is a secret. When you land a fish it comes out of the water like a cork.', 'Hit it before it touches the ground and Keith pays half as much again. He cries, too. It is beautiful.'], hint: 'Finish off fish while they are in the air', how: 'A fish flies in when you land it. Hit it before it touches the ground. A gun makes this much easier.', done: ['Did you SEE that? I did not. I was blinking. Do it again some time.'] },
  { isle: 0, title: 'Jaw samples', goal: 'catch', n: 2, sp: 3, pay: 140, ask: ['Dr. Plaque wants two Clampdowns. Big purple clams, full uppers, terrible attitude.', 'Better rods and lures bring up better fish. Gladys has both. Gladys has everything.'], hint: 'Catch two Clampdowns', how: 'The yellow marker shows where they swim. They bite harder than they look, and better bait finds them sooner.', done: ['He cried as well. This is an emotional island.'] },
  { isle: 0, title: 'Notice of eviction', goal: 'boss', n: 1, pay: 500, ask: ['There is a hermit crab at the wreck. Rita. She moved into a shipping container and has not paid a penny.', 'Ring the dinner bell on the far beach. Shoot her in the face when she is tired. Politely.', 'Do this and I will lend you my boat. It is a good boat. It has a bottom.'], hint: 'Ring the bell at the wreck and beat Rita', how: 'Bring a gun and a full set of teeth. Red on the ground shows where she will hit. Aim for the face when she rests.', done: ['She is gone! The beach is ours! Take the boat at the pier. Canine Cove is that way. Do not look at the eel.'] },
  { isle: 1, title: 'Local wildlife', goal: 'kill', n: 5, pay: 220, ask: ['Welcome to Canine Cove. The brochure says peaceful. The brochure was eaten.', 'Thin the numbers for me. Five will do. Mind your wallet, some of them have legs.'], hint: 'Finish off five fish', how: 'Any weapon counts. If one drops into the water, finish it off there.', done: ['The woods feel calmer already. That is probably the shock.'] },
  { isle: 1, title: 'Camp cooking', goal: 'cook', n: 2, pay: 260, ask: ['Nobody fights an eel on an empty stomach. Put a fish on the grill and wait for the bell.', 'Take it off before it burns, then eat it. You will feel like a new adjuster.'], hint: 'Grill two fish and eat them', how: 'Put a small finished fish on the grill. When the bell rings pick it up with {grab}, then press {use} to eat.', done: ['Tender. Flaky. A bit toothy.'] },
  { isle: 1, title: 'Lost property', goal: 'catch', n: 2, sp: 5, pay: 380, ask: ['The Pikepockets have been through every tent. They took my badge, my keys and my sandwich.', 'Bring in two. Keep a hand on your tie.'], hint: 'Catch two Pikepockets', how: 'The yellow marker shows where they swim. They run off with your money, so be quick with them.', done: ['My badge! And someone else\'s badge. I am two rangers now.'] },
  { isle: 1, title: 'Showing off', goal: 'style', n: 6, pay: 520, ask: ['I am told you people do tricks.', 'Long shots, spins, dunks. Give me six. For morale. My morale.'], hint: 'Earn six trick bonuses', how: 'Mid-air hits, long shots, full spins, home runs and throwing a fish onto the scale from five steps away all count.', done: ['I have not felt joy since the bears left. Thank you.'] },
  { isle: 1, title: 'The long goodbye', goal: 'boss', n: 1, pay: 1600, ask: ['Something is living under the marsh. It comes up in one place and goes down in another. We have never seen the middle.', 'Ring the bell on the marsh stones. Watch the bubbles. Jump the sparks.'], hint: 'Ring the bell at the marsh and beat the eel', how: 'Bubbles show where it comes up. Jump when the ring of sparks reaches you. Hit its head when it rests.', done: ['It is over. It is finally over. It took so long to be over.', 'There is a ferry to Wisdom Rock. The ferry is also your boat. Mind the lava.'] },
  { isle: 2, title: 'Field audit', goal: 'earn', n: 2500, pay: 800, ask: ['Adjusters. You are late, wet and under budget.', 'Earn two and a half thousand dollars on this rock and I will consider you staff.'], hint: 'Sell fish on Wisdom Rock', how: 'Everything you sell here counts. Rare fish, gold teeth and tricks pay far more.', done: ['Acceptable. I have made a small tick. Treasure it.'] },
  { isle: 2, title: 'Controlled demolition', goal: 'catch', n: 2, sp: 11, pay: 1100, ask: ['The Grenadiers keep blowing up the filing cabinets.', 'Land two of them. Standing well back is not only allowed, it is in the handbook.'], hint: 'Catch two Grenadiers', how: 'The yellow marker shows where they swim. When one flashes red it is about to go off: run.', done: ['The filing cabinets thank you. What remains of them.'] },
  { isle: 2, title: 'Hostile takeover', goal: 'kill', n: 1, sp: 14, pay: 2200, ask: ['The Chairman sends his sharks first. Great White Collars. Very firm bite.', 'Remove one. Send a message. Copy me in.'], hint: 'Finish off a Great White Collar', how: 'The yellow marker shows where they swim. Bring your best weapon and eat something first.', done: ['The message was received. The reply was mostly bubbles.'] },
  { isle: 2, title: 'Final settlement', goal: 'boss', n: 1, pay: 10000, ask: ['This is it. The Chairman has the last set. Solid gold. Forty teeth. Each one is worth more than you.', 'Ring the bell at the crater. Knock out the teeth. When he breathes in, feed him something fizzy.', 'And adjusters? Straighten your ties.'], hint: 'Ring the bell at the crater and beat the Chairman', how: 'Shoot his teeth. Throw a Fizz Bomb into his mouth when he breathes in. Keep out of the red.', done: ['Claim number one is settled. Head office is thrilled. They have sent a pen.', 'You may go home. Or you may keep fishing. I know which one I would tick.'] },
];
export const DENTURES = 8, DENTURE_PAY = [40, 160, 600] as const;

// ------------------------------------------------------------------ looks
export const HATS: readonly { name: string; need: number }[] = [
  { name: 'Bare head', need: 0 }, { name: 'Hard hat', need: 0 }, { name: 'Office fan', need: 2 }, { name: 'Straw hat', need: 4 }, { name: 'Beanie', need: 6 }, { name: 'Sun visor', need: 8 }, { name: 'Head mirror', need: 10 }, { name: 'Ranger hat', need: 12 }, { name: 'Bowler', need: 14 }, { name: 'Party hat', need: 15 }, { name: 'Traffic cone', need: 5 }, { name: 'Golden gnashers', need: 99 },
];
export const SKINS = ['#f2cdb0', '#e0a57e', '#b97a52', '#8a5a3c', '#5b3a2a', '#8fc9a0'] as const;
export const SHIRTS: readonly { name: string; c: string }[] = [{ name: 'Tuesday blue', c: '#a9c8e8' }, { name: 'Lunch-stain white', c: '#f2efe4' }, { name: 'Salmon', c: '#f2a08a' }, { name: 'Mint', c: '#a5dcc0' }, { name: 'Lilac', c: '#c7b3e6' }, { name: 'Casual Friday', c: '#f5c84c' }];
export const TIES = ['#d8452f', '#2f6fb0', '#e8b23a', '#3f8f5a', '#8a4fb0', '#2b2b33'] as const;
export const PCOLORS = ['#ffb02e', '#38c6c0', '#ff6f91', '#9d8bff'] as const;
export const DEFAULT_NAMES = ['Adjuster', 'Temp', 'Intern', 'Consultant'] as const;
