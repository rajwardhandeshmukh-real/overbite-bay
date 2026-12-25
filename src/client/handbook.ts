// How to play, in seven short pages. Key names go in braces and show whatever the player has set them to.
import type { Pin } from '../shared/awards.ts';
export interface Row { icon: { key?: string; fish?: number; weapon?: number; rod?: number; lure?: number; pin?: Pin }; title: string; text: string }
export interface Page { id: string; name: string; rows: Row[]; /** Followed by the whole list of kill bonuses. */ bonuses?: boolean }
export const PAGES: readonly Page[] = [
  { id: 'fish', name: 'Fishing', rows: [
    { icon: { rod: 0 }, title: 'Cast', text: 'Take out your rod with {slot1} and face the sea. The dark shapes are fish. Hold {use} to wind up, then let go. Longer is further.' },
    { icon: { key: 'use' }, title: 'Strike', text: 'Watch the float. When it goes under and the game says "Now", press {use} straight away. Too slow and the fish leaves with your bait and a story to tell.' },
    { icon: { fish: 1 }, title: 'Reel it in', text: 'Hold {use} to pull. The left bar is the strain on your line: when it turns red, let go for a moment or it snaps. When the right bar is full, the fish is yours.' },
    { icon: { lure: 1 }, title: 'Better gear', text: 'Rods from the shop cast further and hold more. Bait brings quicker bites, rarer fish and more gold teeth. The worm is not consulted.' },
  ] },
  { id: 'fight', name: 'Fighting', rows: [
    { icon: { weapon: 0 }, title: 'Machete', text: 'Hold {use} to keep slashing, left and right. For a home run with the flat of the blade, hold {aim} first, then swing. It never runs out, unlike your patience.' },
    { icon: { weapon: 1 }, title: 'Guns', text: 'Press {use} to fire, hold {aim} to aim and press {reload} to reload. The flare pistol reloads by itself. The big number is the gun, the small one your bag. The shop has an Ammo page for empty bags.' },
    { icon: { weapon: 5 }, title: 'Grenade', text: 'Hold {use} to pull the pin and wind up, then let go to throw. It also goes off under water, and it refills by itself. Nobody has looked into how.' },
    { icon: { fish: 6 }, title: 'They do not give up', text: 'A landed fish fights until it is belly up or you are flat on your back. Falling into the sea does not end it. It lives there. Swimming takes both hands: weapons are put away and a fish you carry floats off.' },
    { icon: { key: 'inspect' }, title: 'Look it over', text: 'Press {inspect} to turn over whatever you are holding. A fish in your arms also shows its weight, its badges and what the scale will pay.' },
  ] },
  { id: 'pay', name: 'Getting paid', rows: [
    { icon: { pin: 'scale' }, title: 'The big scale', text: 'Pick up a finished fish with {grab}, carry it to the big yellow scale and put it on top. Hold {use} and let go to throw it instead.' },
    { icon: { pin: 'star' }, title: 'Tricks', text: 'How you finish a fish decides what it is worth. Throw it onto the scale from five steps away for a little more. See "Kill bonuses".' },
    { icon: { pin: 'tooth' }, title: 'Gold teeth', text: 'Gold-toothed fish shine, and they are worth six times more. Better bait finds more of them. Nobody asks whose teeth they were.' },
    { icon: { pin: 'slot' }, title: 'The slot machine', text: 'Three of a kind pays well, and the rest is printed on the front. Over time the machine wins. It has a bigger house than you.' },
  ] },
  { id: 'bonus', name: 'Kill bonuses', bonuses: true, rows: [
    { icon: { pin: 'star' }, title: 'One kill, many badges', text: 'Everything that was special about the shot that finished a fish lights up beside the crosshair, and multiplies its price.' },
    { icon: { pin: 'coin' }, title: 'They multiply each other', text: 'Two badges of 1.5x make 2.25x. Five times or more is officially impressive. Keith does the sum on his fingers.' },
    { icon: { pin: 'scale' }, title: 'The price goes with the fish', text: 'The tag over a finished fish already includes its badges, whoever carries it to the scale.' },
  ] },
  { id: 'live', name: 'Staying alive', rows: [
    { icon: { pin: 'plaster' }, title: 'Your teeth', text: 'The ten teeth at the bottom left are your health. Keep out of trouble for seven seconds and they grow back. Please do not tell the dentist.' },
    { icon: { pin: 'flame' }, title: 'The grill', text: 'Put a small finished fish on the grill and take it off when the bell rings. Then press {use} to eat: a full set of teeth, and you hit harder for 90 seconds.' },
    { icon: { pin: 'heart' }, title: 'Dying, briefly', text: 'You get up again after a moment, a little poorer. Friends can hold {grab} next to you to pull you up sooner, and you can do the same for them.' },
  ] },
  { id: 'jobs', name: 'Jobs and islands', rows: [
    { icon: { pin: 'book' }, title: 'Jobs', text: 'The card at the top left says what to do and how far you are. The yellow marker shows where. When the card goes green, collect your pay.' },
    { icon: { pin: 'coin' }, title: 'The shop', text: 'Gladys sells rods, bait and weapons from the hut with the striped awning. Each island has something new, and a different Gladys.' },
    { icon: { pin: 'crown' }, title: 'The bell', text: 'Every island has a giant. The last job on the island sends you to ring its bell. Red on the ground shows where it will hit.' },
    { icon: { pin: 'boat' }, title: 'The boat', text: 'Beat the giant and the boat at the pier takes the whole crew to the next island. You can always row back. The past is still there.' },
    { icon: { pin: 'tooth' }, title: 'Lost dentures', text: 'Eight crates are hidden on every island. Walk into one to open it. The eighth pays a bonus. If you can see them chattering, you are close.' },
  ] },
  { id: 'crew', name: 'With friends', rows: [
    { icon: { pin: 'boat' }, title: 'Invite', text: 'In the pause menu choose "Invite friends", then "Open a room". Send your friends the code. They can be anywhere, on Mac or Windows.' },
    { icon: { pin: 'case' }, title: 'Join', text: 'On the first screen choose "Join a friend" and type the code. Everybody needs the same version of the game.' },
    { icon: { pin: 'coin' }, title: 'What you share', text: 'Money, weapons and jobs belong to the whole crew, and are saved by whoever hosts. Your fish file, hat and achievements are your own.' },
    { icon: { pin: 'heart' }, title: 'Help each other', text: 'Big fish are easier with two people hitting them, as in most offices. Throw a fish to a friend for a bonus, and hold {grab} to pull up anyone who is down.' },
  ] },
];
