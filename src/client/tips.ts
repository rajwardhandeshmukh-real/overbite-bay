// Said once, the first time something comes up. `later` ones wait until the first-day lesson is over, because the lesson already covers them.
import { W } from '../shared/content.ts';
/** Is there anything R can do for a gun that just clicked? With an empty bag the counter by your belt says where to get more, and the tip waits for a gun that has some. */
export const rHelps = (id: number, bag: readonly number[] | undefined): boolean => id !== W.fizz && (bag?.[id] ?? 0) > 0;
export interface Tip { title: string; text: string; later?: boolean; drop?: boolean }
export const TIPS = {
  launch: { title: 'It is coming for you', text: 'A landed fish fights until one of you is a statistic. Press {slot2} for your machete, or use anything else you own.', drop: true },
  kill: { title: 'Dealt with', text: 'Belly up, crosses for eyes: it has stopped appealing. Pick it up with {grab} and take it to the big scale.', drop: true },
  sea: { title: 'It is still fighting', text: 'A live fish in the water has not left. It is thinking. Shoot it from the shore or stand your ground: it will be back.' },
  swim: { title: 'Both hands, please', text: 'You need them to swim, so weapons and rods are put away until you can stand, and a fish you carry floats off. Press {grab} to shove whatever is in your face.' },
  style: { title: 'Showing off pays', text: 'Finish a fish in the air, in the face, from far away or after a full spin, and every badge multiplies its price. The Handbook has all of them. The fish gets nothing.', later: true },
  look: { title: 'Have a proper look', text: 'Press {inspect} to look over whatever you are holding: what it weighs, what it does and what it will fetch. Works on fish, guns and fruit.', later: true },
  gold: { title: 'Gold teeth', text: 'This one shines, and it is worth six times the usual price. Friendships have ended over less.' },
  hurt: { title: 'Mind your teeth', text: 'The ten teeth at the bottom left are your health. Stay out of trouble for seven seconds and they grow back. Doctors are worried.' },
  down: { title: 'Knocked flat', text: 'Dying costs a little money, like everything else. Friends can pull you up. Grilled fish gives you a full set of teeth at once.' },
  dry: { title: 'Out of ammunition', text: 'Press {reload} to reload. The big number by your belt is what is in the gun, the small one is what is in your bag. The fish can count too.' },
  low: { title: 'Your bag is getting light', text: 'Reloading takes rounds from your bag, and the bag is not a well. The shop has an Ammo page. The machete never runs out of machete.' },
  tell: { title: 'Red means move', text: 'Red on the ground is where it is about to hit. Get out of it, then hit back while it rests. It will not apologise.' },
  denture: { title: 'Lost dentures', text: 'Eight crates are hidden on every island. Each one pays, the eighth pays best. Look up high and behind things. If you can see them chattering, they have seen you.' },
  scare: { title: 'They did not like that', text: 'You cannot hurt the islanders. Bullets and blades bounce off them, like bills. Bullets tend to be returned to the sender.' },
  bell: { title: 'Something big', text: 'Ringing the bell wakes this island\'s giant. Bring a gun, a full bag of ammo, a full set of teeth and, if you still have one, a friend.' },
  boat: { title: 'New island', text: 'New fish, new jobs, better gear in the shop, same life insurance. You can take the boat back whenever you like.' },
  thief: { title: 'Pikepockets', text: 'They steal money and run. Finish one off and you get it back. The courts have stopped caring.' },
} satisfies Record<string, Tip>;
export type TipId = keyof typeof TIPS;
