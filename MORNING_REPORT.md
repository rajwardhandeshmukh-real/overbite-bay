# Report: Overbite Bay

Version 2.7.0 is packaged and runs on this Mac, alone and online. The Windows version is **built, not tested**. Two things still have to be run on the finished file: the full round of app tests and the ten-minute test. They passed or were in order on the same build before packaging, as the tables below say.

**It is not an exact copy of *How to Fish*.** That game's name, characters, art and maps belong to the people who made it. This is an original game of the same kind: gloomy islands, first-person physics fishing, weapons, trick shots, selling your catch, jobs and giants, for one to four players. You are insurance adjusters recovering 40,000 sunken dentures, and the fish found them first.

## New in version 2.7.0
| You said | Now |
|---|---|
| Use image-based lighting | The game keeps a small live picture of what is around you, and everything shiny is lit by it and mirrors it: sky, sea, sand and palms. The blade of the machete shows the beach you stand on |
| Use crepuscular rays | Rays of sunlight fall through the clouds, between the palms and past the houses, and get weaker when something stands in the way |
| Emphasise both on things in the hand, except the fish | Weapons, rods and whatever else you carry (crates, the ball, a gold tooth) get the strongest reflections, stripes of sunlight that slide over them, and rays and floating dust around them. A fish in your hands gets none of that. On Low quality the rays and the dust in the air around them are off |
| Redesign everything about the weapons after real ones | All six are new, from the shape to the smallest screw (table below) |
| And their animations | Every reload, shot, inspection, swing and throw is new and follows how the real thing is handled. Your friends' reloads and swings can be read from outside, too |

| Weapon | Made after | How it works now |
|---|---|---|
| Machete | The 18-inch military machete | Cuts from the right and the left in turn. The home run is a blow with the flat of the blade |
| Flare Pistol | A 26.5 mm signal pistol that breaks open | One flare. It opens, the empty case falls, and your left hand pushes in the next one by itself |
| Submachine Gun (the Stapler) | A 9 mm gun with a curved 30-round magazine | From empty: handle back, magazine out, magazine in, then a slap that sends the bolt home |
| Pump Shotgun (the Shredder) | A 12-gauge pump gun | Nine pellets. You pump after every shot. From empty, the first shell goes in at the side, the others from below, one at a time |
| Hunting Rifle (The Last Word) | A .300 magnum bolt-action rifle with a scope | You lift, pull, push and close the bolt after every shot, and the case flies out |
| Grenade | The ribbed "pineapple" grenade | The left hand pulls the pin, the lever flies off when you let go |

**Where I did it differently, and why.**
- **No makers' names or logos.** Those belong to the makers. Sizes, working parts and handling are after the real ones; the engravings are this game's own. The nicknames from the office stay.
- **The reflections are made live, not from photos.** You asked for no downloaded pictures at the start, and this way the gun mirrors the place you are really in.
- **They are still built from formulas and triangles,** at most 15,000 for the one in your hands, so that the game runs on an ordinary laptop. They look like the real ones; they are not photographs.

**This changes how the game plays.** The flare pistol holds one flare instead of four, but each one hurts about twice as much. The submachine gun has 30 rounds instead of 36, fires a real 720 a minute at 8 damage each, and wanders in long bursts, so fire short ones. Bags are smaller for two guns: 24 flares (a box of 6 for $6) and 300 submachine gun rounds (a box of 60 for $12). If your bag held more, you start with a full one. Nothing else in your save changes.

**Also fixed on the way:**
- Pressing R right after a shot waits for the pump or the bolt and then reloads by itself. Before, it broke the movement off in the middle.
- The rifle comes up to your eye before you see through its scope.
- Hands no longer jump when you change weapon, break off a reload or drop a fish, and fingers no longer go through the metal.
- Friends close their hands round what they hold, their feet stay where they put them, and a light fish they carry alone lies in their arms.
- Behind a menu the island is drawn half as often, which leaves your Mac more room.
- **Fish no longer fly off the island by themselves.** When somebody was knocked out, helped up or put somewhere else, whatever touched them could be hit at more than 600 km/h. In my test 18 of 48 things were flung away before the fix, and none after it. A friend on a bad connection could do the same on a smaller scale by walking into things. That is fixed too.
- The thumb used to end like a sawn-off pipe where it met the hand. It now grows out of the wrist.
- The smoke of a flare that bounces off somebody ends softly instead of folding over, and friends' heads no longer snap up when they lift something.

**Everyone needs 2.7.0.** Send your friend the new file. An older copy gets a "different game version" message.

**Where the facts come from:** [MP5](https://en.wikipedia.org/wiki/Heckler_%26_Koch_MP5) and [the slap on its handle](https://www.americanrifleman.org/content/to-slap-or-not-to-slap-heckler-koch-s-mp5), [Remington 870](https://en.wikipedia.org/wiki/Remington_Model_870), [signal pistol](https://pdf.nauticexpo.com/pdf/painswessex/signal-pistol-calibre-4-26-5-mm/32190-45751.html), [bolt-action rifle](https://www.browning.com/products/firearms/rifles/discontinued/x-bolt-hunter.html), [Mk 2 grenade](https://en.wikipedia.org/wiki/Mk_2_grenade), [18-inch military machete](https://militaria.co.uk/product/us-18-machete-in-scabbard-by-ontario-knife-co-dated-1943/), and for the sun rays [GPU Gems 3, chapter 13](https://developer.nvidia.com/gpugems/gpugems3/part-ii-light-and-shadows/chapter-13-volumetric-light-scattering-post-process).

## New in version 2.6.0
| You said | Now |
|---|---|
| I should be able to buy ammo from the shop | The shop has an Ammo page: one box, a full bag, or everything at once. Flares are 12 for $6, staples 72 for $14, shredder shells 10 for $40 and harpoons 6 for $90 |
| In the lunch break menu, things go into the table when I stop pointing at them | They land on the table with a small knock. Every one of the twelve things used to dip, the receipt by 22 mm. None does now |

**This changes how the game plays.** Reloading used to be free for ever, so there was nothing to buy. Now every gun has a bag of spare rounds (48 flares, 360 staples, 50 shells, 24 harpoons), and reloading takes from it. New guns, your existing save and friends who join start with a full bag. The briefcase never runs out and Fizz Bombs still refill by themselves, so you can never be left with nothing. By your belt, the big number is what is in the gun and the small one what is in your bag. The crew shares the money, but everybody has their own bag.

**Also fixed:** a reload that was cut short just before the slide went home left the gun dead for as long as you held the trigger. Holding it now finishes the reload and goes on firing. That could have happened to you in 2.5.0 too.

## New in version 2.5.0
| Your brief | Now |
|---|---|
| 1. Real-looking guns and rods | Every surface is either a metal or not, with measured roughness, milling marks, worn edges, soot and thumbprints. Barrels are hollow with grooves inside, screws have hexagon sockets, each gun has its own serial number, the scope glass shines green and purple, and the staple gun's clear magazine shows its rounds. Rods have woven carbon, lacquered wraps and cork with a worn patch. The line is a real string: it hangs, floats, shakes and whistles when it is tight |
| 2. Eyes | The pupil is 24% as wide as the iris. Behind a clear dome sits a hollow iris that shifts when a head turns. There are fine veins, a lower lid, and a wet line on it that catches the sky and the slot machine |
| 3. Hands and weight | Arms are two real bones with damped elbows. Everything has a weight, from 0.26 kg for the lightest rod to 5.1 kg for the rifle. Heavy things lag, swing past and settle; a light rod bends in the air. Fingers tighten when a gun kicks |
| 4. Inspecting | Guns: a look along the side, a 15 mm pull on the slide that shows the brass inside, the bottom of the magazine, and down the barrel of the two short ones. Rods: the guides, one flick of the reel, a pluck on the line. It breathes slightly, and shooting, aiming, reloading or swimming ends it in the very next picture |
| 5. Reloads | Short with a round left, long from empty, with a slap from the palm and a tilt of the view. Each step has its own small sound. Magazines fall with spin and sound different on wood, stone and wet sand |
| 6. Footsteps | Three layers: heel, ground and gear. Ten versions of each for wet sand, dry grit, rock, planks, shallow water and grass. What you hear is what is painted under your foot, on all three islands |
| 7. Swimming | From chest deep, no key, wheel or button brings anything into your hands. Below the surface everything is muffled (about 520 Hz), water pulls at the edges of the picture, and the first thing you draw on land drips for 2.5 seconds |
| 8. Lunch Break | No longer a flat menu but a real 3D place: a weathered dock with a cooler, a sandwich, a cold can, a till receipt that keeps count and a rusted latch, seen through a lens with a soft background. Three clicks on the small golden fish under the lid open it |
| 9. Slot machine | Rebuilt: iron and brushed metal with rust at the corners, curved glass with dust and smudges, bulbs with filaments, three real drums, a lever with a spring, coloured light on you and the rocks, and a display with odds and the last rolls. The stops, the long last reel, the darker island and the closer view follow your times. It also takes dead fish as money |

**Where I did it differently, and why.**
- **No 4K or 8K picture files.** The surfaces are formulas on the graphics chip, sharp down to a tenth of a millimetre. A set of 8K pictures for one gun is several hundred MB, and the whole game may use 1.2 GB.
- **Real-looking, not a photograph.** The guns, rods and slot machine have real materials and real light, but the game still has to run at 60 pictures a second on an ordinary laptop.
- **The slot machine never fakes a near miss.** When the jackpot stops one notch away, that is where it really landed. The odds on the machine are the true ones, it is game money only, and nothing flashes more than three times a second, because faster can cause seizures.
- **You cannot look down the rifle's barrel.** It is a metre long, and no arm can turn that end to its owner's eye. Friends can see it.
- **The flare gun and the shredder get no slap from the palm,** because they have no magazine.
- **The thud of a footstep has no random delay.** Only the grit and the rattle of your gear do. A late thud makes walking feel slow.
- **In a big window or full screen the picture is a little softer** than before: 1920 by 1200 points at most, stretched to fit. More would break your memory limit. At normal window size nothing changes.
- **It is a crab with a crown,** and the rest of the machine is this game's own too.

## New in version 2.4.0
| Your brief | Now |
|---|---|
| 1. Realistic guns, melee and rods, nothing else | Brushed and blued steel, worn edges, soot at the muzzle, stippled grips, lacquered walnut, see-through magazines with cartridges in them, woven carbon rods with cork, wrapped guides and a reel that turns. Slides, bolts, levers and triggers move. The islands and people keep their look |
| 2. Smaller pupils | 40% smaller, with a dark ring, fine streaks and a wet shine that picks up the sky and the slot machine's neon |
| 3. Footsteps | Rebuilt. Heel and toe are separate sounds, on the exact moment of your stride, with six versions of each for wet sand, rock, planks, shallow water and grass. They follow your speed and never cut each other off |
| 4. Hands on things | Palms and fingers close round every item without gaps, elbows bend properly, and the trigger finger lies along the frame until you shoot |
| 5. Inspect with F or I | Guns: tilt, look at the markings, pull the slide back a little to check, turn the muzzle, tap the magazine. Rods: roll the blank in the light, click the reel, tug the line. Shooting, aiming, reloading or swimming breaks it off at once |
| 6. Reloads | Four guns, each with a short version when one is still in the chamber and a long one from empty. A finger presses the catch, and the empty magazine or case falls and rattles. The counter changes when the magazine clicks in, and if you stop halfway the gun stays exactly as you left it |
| 7. Swimming | Everything is put away, no key or wheel brings it back, and your arms swim. Water laps at the bottom of the picture and sounds are half muffled. On land the same item comes out again, dripping |
| 8. Lunch Break | The pause menu is now the lid of the crew's cooler box, with the island out of focus behind it. The sandwich, the can, the tackle box and the receipt are the buttons. The flask steams, the spinner spins, and the receipt shows how the day is going. There is a secret on it too |
| 9. Slot machine | Chrome, frosted bulbs, reels that overshoot and settle, a lever with weight, rising notes for each reel, a coin fountain with a counting multiplier, and the island goes dark while the last reel turns |

**Where I did it differently, and why.**
- **No 4K picture files.** The materials are formulas on the graphics chip. A 4K set for every gun would need about ten times the memory you allowed. Formulas also stay sharp up close.
- **No recordings.** All sounds are made in code, as you asked at the start. So there is no `mag_release_click.wav`, but there is a sound for each of those steps.
- **The slot machine does not fake near misses.** The tension only comes when the first two reels really match. Bulbs flash at most three times a second, because faster can cause seizures.
- **There is no crouching in this game,** so footsteps get quieter when you walk slowly or aim. Metal floors sound like rock, and you do not hear other players' footsteps.
- **Still not *How to Fish* itself.** The features are from your brief; the art, names and sounds are this game's own.

## New in version 2.3.0
| You asked for | Now |
|---|---|
| Score system with 23 kill bonuses | All 23, with the values from your list, and they multiply each other: 360 x No scope x Aerial x Headshot is 2.81 times the price. Every badge pops up in its own colour with a higher note than the last, then the total. From 5 times up you get "Impressive!". Four older bonuses are still there too, so 27 in all, plus new jobs and an achievement for them |
| Hands that move | Springy hands: a figure-eight sway in step with your feet, lag and tilt when you turn, a dip when you land, a kick for every shot. A second quick swing of the briefcase is a punch with the left |
| Inspect with F or I | Works for the rod, all six weapons and anything you carry. Fish hang floppy in your hands with a card that shows weight, length, bonuses and price |
| Loud slot machine | The Lucky Molar: neon pink, cyan, gold and lime, turning reels, running bulbs, a lever you really pull, clicks, thuds, a held breath when the first two match, coins and confetti for a jackpot, and a sad noise when you lose. Game money only |
| Moody world, smooth light | Shadows reach to the horizon, haze lies over the water, soft light on edges, a wet shine on fish, and gold-toothed fish, muzzle flashes and the slot machine glow against the grey |
| Slightly pixelated display | Pixel numbers, small pixel pictures on the belt, a square crosshair and pixel frames. Longer texts stay in a normal, readable letter |

**Not copied.** Your brief says to replicate *How to Fish* exactly. I built the features you listed, but with this game's own art, names, sounds and slot machine.

**A few things work differently from the brief.** "Longshot" starts at 30 m, because the islands are too small for 50 to 100 m. The close weapon is the briefcase, not a knife or brass knuckles. Soft shading in corners (SSAO) is only on with High quality, because it is the heaviest effect and slower laptops need the room.

## New in version 2.2.0
| You said | Now |
|---|---|
| It looks like a game for a 7 year old | The candy-coloured menus are gone. Everything is dark paper, rubber stamps and forms from a company that has given up. Hearts and sweets are gone too: getting helped up now costs you paperwork |
| More humorous | Every name, job, sign, tip and message is rewritten in dry, dark office humour. Example: Mr. Gums is still officially deceased and would like that sorted out |
| Goofy characters, two white circles with a black dot | Everybody has big uneven white eyes with loose black dots that wobble when they move and pop out when they are scared. The fish and giants have them too |
| Paler colours | All colours are faded. Measured on matching pictures, colour strength is down by more than half |
| Darker all around | Heavy skies on all three islands, dark menus, and slower music in a minor key. Dark, but you can still see everything you need |
| Name tags on top | Everybody has a name over their head, friends and islanders, with a line about what they do or are muttering. Whoever has a job for you has a "!" as well |
| Everyone taller | Islanders are 1.93 to 2.30 m tall with long legs and smaller heads. You are taller too, and look at the world from 30 cm higher |

## New in version 2.1.0
| You said | Now |
|---|---|
| The dead fish does not show in the Firm Grip letter task | Every fish you finish off counts straight away, and so do ones you dealt with before you took the job. The job card shows the number, for example "1 of 2" |
| A fish that drops back in the water gets away | It stays and keeps fighting you until it is dead or you are |
| Water comes inside the boat | New boat, with a dry floor |
| The brown curved ribs, the blue and white umbrella and the people are pass through | They are solid, and so are the buildings, the shipwreck, the boat and the giants. You bump into them, and so do shots, fish and thrown things |
| People should be scared, and bullets should bounce off them | They duck, run and shout. Bullets and thrown things bounce off, and nobody can be hurt |
| Achievement notifications | 26 achievements, shown as a card on screen when you earn them, with a page that lists them |
| Better tutorial, and explain the game better | A first-day lesson in small steps that waits for you to do each one, short tips when something is new, "How to play" pages in the pause menu, and price tags in the shop. New game shows the lesson again |
| Better graphics and characters | New people and crew with faces and poses; new ground, trees, lava, buildings, bell and lamps; fish look at you, and finished ones have crosses for eyes |
| Check everything once more | Six separate reviews of the whole game, then a seventh of my fixes. Everything they found that I could confirm is fixed. See "Found late" below |

## Fixed in version 2.0.2
- **Short casts.** A fish hooked close to the beach used to come out in under half a second. It now runs for open water first, so with the first rod it takes about 5 seconds, against about 6 to 7 for an ordinary cast. Longer casts feel the same as before.

## Fixed in version 2.0.1
- **Hit boxes.** You could lift the beach ball from 3.3 m away, even while looking past it. Now you have to be within about 2 m and look at it, and you cannot reach through walls. Shots, briefcase swings, fish bites, the fishing hook, rocks, trees and the tent also match what you see now.
- **Hands.** They were upside down. They are rebuilt with a wrist, and they close round whatever you hold.

## What you asked for before that
| You said | Now |
|---|---|
| W and S are switched | Fixed. W goes forward and S goes back, tested with real key presses in the finished app |
| Better graphics and textures | New islands, water, sky, grass, shadows, textures, fish and people. All made in code, nothing downloaded |
| Better physics | Fish are floppy two-part bodies you can throw, carry together, bounce and dunk. Weapons knock them about |
| Better music | New tunes for every island and every giant |
| It feels like a sample game | A story of 16 jobs over 3 islands, with an ending |

In the game: 15 fish, each with a rare gold-toothed version; 6 weapons with upgrades; 4 rods; 3 baits; 3 islands; 3 giants with 3 phases each; 24 hidden denture crates; 27 achievements, a grill, a slot machine (game money only), 27 kill bonuses, hats and a fish file.

## Which file goes to whom
All in the `release` folder:

| Send this | To | Size |
|---|---|---|
| `OverbiteBay-Mac-AppleSilicon.zip` | Friends with an M1 or newer Mac | 114.1 MB |
| `OverbiteBay-Mac-Intel.zip` | Friends with an older Intel Mac | 121.1 MB |
| `OverbiteBay-Windows.zip` | Friends with 64-bit Windows 10 or 11 | 141.1 MB |
| `Overbite Bay.app` | You. Double-click it | |

Each zip has a `HOW_TO_PLAY.txt`. Tell Windows friends to extract the whole zip first. Everyone sees a security warning the first time, because the game is not registered with Apple or Microsoft. The text file explains how to get past it.

The finished files of Skyhook Diner were deleted on 26 December, with your OK. Its source is still in git under the tag `skyhook-diner`, so it can be built again.

## What I ran, and what happened
| Check | Result |
|---|---|
| 950 automated tests | All pass, run in four parts because all at once need too much memory |
| 481 checks in the running game, in 19 tests, on the 2.7.0 build before it was packaged | All pass |
| The finished 2.7.0 app: mouse and shop, and two minutes of nonstop play | 37 checks pass. The first try at the mouse test failed because another window had the mouse; the second passed. The two minutes ran at 59.9 pictures a second with 10 slow ones out of 7,166. My limit, which is meant for ten minutes, allows 8 there |
| Ten minutes of nonstop play with 2.7.0 | **Not judged yet.** It ran once while your own game was open and used most of the graphics chip: 59.1 pictures a second, 504 slow ones |
| 16 whole games by robot players without graphics, 1 to 4 players: 10 on the 2.7.0 rules and 6 more after the last fixes | All reached the ending, nobody got stuck |
| Memory at the hardest moments, in a window nearly as big as the screen | Continue on each island and sailing to each: 1,062 MB at most, looked at many times a second |
| Hands, reloads, inspecting and swimming, in the finished app | 41 checks: no item can be brought out in the water with any key or the wheel, stopping a reload leaves the gun as it was, and every sound comes with the picture that belongs to it |
| In and out of the sea with every item while hammering every key | 36 checks, looking at every single picture: nothing floats, nothing makes a sound, and what you draw on land drips for 2.5 seconds |
| Hardware against surroundings | 27 checks: guns and rods never glow, only the slot machine does, on every island |
| The shop with its Ammo page, at two window sizes | 28 checks at the normal size on 2.7.0, 26 at the small one on 2.6.0: prices, buttons, an empty gun with an empty bag, and that a controller keeps its place |
| Lunch Break, in the finished app | 63 checks: every button, the flask, the spinner, the receipt and the secret |
| Standing still in 35 to 42 places against each giant, in every phase | None gets stuck. Inside the arena you are hit almost everywhere. The exception is a narrow strip at the south edge in the eel's first phase, which it cannot reach. From its second phase on it can |
| The first-day lesson, played through in the finished app | Every step works, it can be skipped, and it is still there after a break |
| Badges at five window sizes, in the finished app | 3 or 10 badges at once stay clear of messages, the counter, the ammunition and the cards |
| Menus and pages, in the finished app | Small letters are big enough to read, a controller can reach every button, and at three window sizes the messages do not cover each other or the middle of the screen |
| Opens through macOS's normal launcher, as a double-click does | Works |
| The last job on screen, in the finished app | Giant beaten in all three phases, ending shown, job handed in and saved |
| Real mouse capture and looking around | Works in the finished app. Earlier this was only tested with a stand-in |
| Keys, controller (simulated), menus, saving, damaged save, window size, Quit | All pass in the finished app |
| Closing or quitting at a bad moment | Progress and settings are kept |
| Online, over the real internet: host, join by code, carry together, drop out and return, lock, remove, version message, host leaving | All pass, with one finished app and one robot player. While I was building 2.3.0, hosting failed 2 checks in one run. I did not find out why, and it has not come back |
| Both Mac zips, unzipped | Signatures verify, same game as the one I tested |
| Windows zip | Opens without errors, holds a 64-bit Windows program and the same game |
| Errors in the game's console | None in the final runs |

## Measurements
Measured on the 2.7.0 build, except where it says otherwise.

| | Limit | Measured |
|---|---|---|
| Memory, 10 minutes of nonstop play | under 1.2 GB (1,228 MB) | 958 MB at the start, 970 MB at the end, 1,065 MB at most |
| The most I saw in any test | under 1.2 GB (1,228 MB) | 1,119 MB, on the first round trip of all islands |
| Memory aim | under 800 MB | **Missed on every quality.** After a minute of play, measured on 2.5.0: about 895 MB on Low, 910 MB on Medium and 1,016 MB on High. The 715 and 780 MB in my earlier reports were from version 2.0.0 and no longer true |
| Growth over time, alone | none | Level: 1,031 MB on average on lap 2 of every island and giant, 1,029 MB on the last |
| Growth over time, with three friends | none | Not growing: 894, 883, 869 and 874 MB after four rounds of friends swapping items, leaving and coming back |
| Frame rate, 10 minutes of nonstop play | 60 | On 2.6.0: 59.9 average, 23 slow frames out of 36,065. On 2.7.0 so far two minutes: 59.9 average, never under 57 |
| Time to draw a picture with the new light | 16.6 ms | 7.4 to 7.7 ms on the three islands. The new light is 0.6 to 0.75 ms of that |
| Triangles | 250,000 | 243,998 at most, over thousands of views, most of them with a full crew, 12 fish and a giant |
| Draw calls | 200 | 154 at most, in the same views |
| Physics bodies | 60 | 45 at most across the last 6 robot games |
| Peak memory of everything I ran | 3 GB, and my own cap of 1.5 GB | 1,848 MB, once: I ran six robot games at the same time, which was my mistake. The guard stopped them. Three at a time since then |
| Peak memory of the whole Mac | 7 GB | 6,840 MB |
| Project folder | 3 GB (3,072 MB) | **Went over for a short while in earlier versions:** 3,116 MB, 3,207 MB and 3,372 MB, while I unpacked all three finished files to check them. In 2.5.0 once more, 3,125 MB, and once exactly at the limit. Each time I cleared my own leftovers. While I built 2.7.0 it went over three more times, 3,753 MB at most, because of several work copies and one download by a helper (see below). After the clean-up on 26 December: 1,500 MB |

## A mistake of mine
One of my helpers started Electron, the engine the game runs on, in a way that downloads it again. That put 259 MB into the project folder, which I removed, and 116 MB outside it, in `Library/Caches/electron` in your home folder. You had asked me to work only inside the project folder. It was an ordinary copy of the engine and did nothing by itself. With your OK I deleted that copy too, on 26 December.

## Not tested
- **Memory in real full screen.** The biggest window I measured was 1495 by 1008, a bit smaller than your screen. The picture itself stops growing there, only the text on it gets a little bigger.
- **Windows.** I checked what is inside the zip. The game has never been run on Windows.
- **Two homes.** Everything ran on this Mac. Joining between two networks, and a network that blocks connections, are untested.
- **Two full copies side by side.** They do not fit under my memory cap, so the second player was a robot without graphics.
- **Mac with Windows together, a real Intel Mac, a real controller, a slower laptop.**
- **The first-launch warnings.** The steps in `HOW_TO_PLAY.txt` are from knowledge, not from going through them.
- **People.** Every player in my tests was a robot. They cannot judge if it is fun, if the prices are right, or how the music sounds.

## Found late, and fixed
**2.7.0:** a round of helpers looking at each other's work, then four reviews with fresh eyes on the joined game. Of their 23 findings 21 were real. The ones you would have noticed:
- A fish vanished in the middle of the first lesson. It had been hit at 600 km/h by a player who was only being helped up. That fault was in every earlier version as well.
- Crates, the ball and the gold tooth got none of the light you asked for, although only the fish was to go without.
- Pressing R at the right moment made the flare pistol shoot every 1.6 seconds instead of every 2.
- The hand jumped 15 cm when you reloaded an empty rifle while you were looking it over.
- The tip about R came when your bag was empty and R could not help.
- Looking over the shotgun showed 13 damage, less than the machete. It is nine pellets of 13.
- The engraving on the shotgun had the model number of a famous real gun.

All are fixed, and each has its own test now. Two things I know of and left: something squeezed against a low edge can still be flung, and a heavy fish that two people carry floats in front of them, because the second one has to be able to aim at it.

**2.6.0:** one review with fresh eyes, and 21 games by robots with limited ammo.
- Two robot games got stuck, both with a gun whose reload had been cut short (see above).
- With an empty gun and an empty bag, holding the trigger clicked 60 times a second. It clicks once now.
- With a controller, filling a bag threw you back to the Weapons page on the next press.
- Leaving with a full gun, one in the chamber and a full bag lost that one round.
- When you reloaded a gun that was not empty, the old magazine turned empty in your hand.
- The Ammo page popped up without its little drop.

All are fixed, and each has its own test now.

**2.5.0:** five reviews with fresh eyes, one after another, and much stricter memory tests. The ones you would have noticed:
- **Memory went over your limit of 1.2 GB (1,228 MB), and my old test could not see it.** Right after starting a new game it reached 1,460 MB. In a window nearly as big as the screen it reached 1,321 MB, and that was so in earlier versions too, which I had told you were fine. My ten-minute test used a smaller window and looked only twice a minute. Now it looks about once a second, and another test covers the big window, starting on every island and sailing. The table above has what they say now.
- The first of my repairs for that made the first stop for lunch stick for 0.4 seconds. The second made badges stutter as they slid in. The first is fixed, the second taken back.
- A dead fish you fed to the slot machine jumped half a metre and doubled in size as it left your arms, and some flipped over in the air.
- The slot machine told you the result 0.3 seconds after the last reel had stopped. Now it is the same picture.
- When a friend pulled the lever, their gun kicked instead of their hand going to it, and when a friend won, your own picture shook.
- Reloading an empty harpoon rifle made your left hand jump 19 cm in one picture, every time.
- When you fed the machine a fish, your hands vanished for a moment.
- After looking over a rod, the reel wound itself back.
- On a touch screen, nothing on the lunch dock opened.

All are fixed, and each has its own test now.

**2.4.0:** five reviews with fresh eyes, my own look at the photos, and the last round of tests. The ones you would have noticed:
- Every gun and rod in a friend's hands was nearly black. A setting covered them in soot from end to end. Yours looked right, which is why I found it so late.
- The flare pistol's empty case usually vanished instead of falling, and a falling magazine jumped 18 cm and had a third of its sides missing.
- Low sun on the water filled much of the picture with white while you swam.
- If a room closed while you were swimming, the title music stayed muffled.
- Stopping a rifle reload near the end made the bolt snap shut and open again.
- An older one: shots went through the last giant's lamp while he was biting.
- An older one: finished fish rolled down the beach like logs. More than half of those I left on sloping sand went for a walk, many of them into the sea. Now they lie where they land.
- An older one: a fish lying a little downhill could not be picked up unless you almost stood on it.

All are fixed, and each has its own test now. My first repair of the rolling fish had mistakes of its own: about one thrown fish in twenty stayed standing on its tail. The fifth review found that, and it is fixed too.

**2.3.0:** four reviews with fresh eyes, then a fifth that doubted the first four. They found 27 different things and I fixed them all. The ones you would have noticed: your arms crossed when you looked over a beach ball, your hand grabbed air beside the slot machine's lever, a friend who joined late saw prices that were too low, leaving while the reels turned lost your win, and the badges covered other messages.

**2.2.0:** two reviews with fresh eyes. They found that the shopkeepers stood with their backs to you, that a name could show twice over one head, that long messages could get stuck, and that your briefcase had lost reach when everybody grew. All fixed, each with its own test.

**2.1.0:** the last review checked my own fixes and found four mistakes in them. The serious one: the first giant could freeze inside the shipwreck if you stood still at the bell. My robots never noticed, because they always move. All four are fixed, and each has its own test now.

**Before that:** memory climbed whenever friends swapped weapons, and a pile of fish in a giant fight broke the triangle limit. Both are fixed and have their own tests.

I cannot promise there are no mistakes left. Robots tested this, and people do things robots do not. If something looks wrong, tell me what you were doing and I will fix it.

## Worth knowing
- If a friend's computer struggles, Settings has Low and Medium. Automatic steps down by itself.
- Hosting uses the free public PeerJS server to introduce players. If it is down, nobody can join by code, but playing alone still works.
- Everyone needs the same version, so send all your friends files from the same day.
- My choices are in `DECISIONS.md`. The work is saved in local git only; nothing was uploaded.
