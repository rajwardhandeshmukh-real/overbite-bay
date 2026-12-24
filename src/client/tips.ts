// Said once, the first time something comes up. `later` ones wait until the first-day lesson is over, because the lesson already covers them.
export interface Tip { title: string; text: string; later?: boolean; drop?: boolean }
export const TIPS = {
  launch: { title: 'It is coming for you', text: 'A landed fish fights until one of you is finished. Press {slot2} for your briefcase, or use anything else you own.', drop: true },
  kill: { title: 'Dealt with', text: 'Belly up, crosses for eyes: it is safe to carry. Pick it up with {grab} and take it to the big scale.', drop: true },
  sea: { title: 'It is still fighting', text: 'A live fish that gets back into the water does not leave. Shoot it, swim after it, or stand your ground: it will be back.' },
  style: { title: 'Tricks pay', text: 'Mid-air hits, long shots, spins and home runs raise the price of that fish. You see the total when it is sold.', later: true },
  gold: { title: 'Gold teeth', text: 'This one shines, and it is worth six times the usual price. Do not let anybody drop it.' },
  hurt: { title: 'Mind your teeth', text: 'The ten teeth at the bottom left are your health. Stay out of trouble for seven seconds and they grow back.' },
  down: { title: 'Knocked flat', text: 'That costs a little money. Friends can pull you up. A fish from the grill gives you a full set of teeth at once.' },
  dry: { title: 'Out of ammunition', text: 'Press {reload} to reload. The number by your belt shows what is left.' },
  tell: { title: 'Red means move', text: 'Red on the ground is where it is about to hit. Get out of it, then hit back while it rests.' },
  denture: { title: 'Lost dentures', text: 'Eight crates are hidden on every island. Each one pays, and the eighth pays best. Look up high and behind things.' },
  scare: { title: 'They did not like that', text: 'You cannot hurt the islanders. Fish, bullets and briefcases bounce off them. They will remember, though.' },
  bell: { title: 'Something big', text: 'Ringing the bell wakes this island\'s giant. Bring a gun, a full set of teeth and, if you have one, a friend.' },
  boat: { title: 'New island', text: 'New fish, new jobs and better gear in the shop. You can take the boat back whenever you like.' },
  thief: { title: 'Pikepockets', text: 'They steal money and run. Finish one off and you get it back.' },
} satisfies Record<string, Tip>;
export type TipId = keyof typeof TIPS;
