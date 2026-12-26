# Decisions

Made without asking, as requested. Newest game first; the notes for the first game, Skyhook Diner, are at the bottom.

# Overbite Bay (version 2)

## What to make
- The request was to copy the Steam game *How to Fish* exactly. That game's name, characters, art, islands, writing and music belong to its makers, so this is an original game of the same kind instead: first-person physics fishing with weapons, trick shots, jobs and giants, for one to four players.
- Nothing was taken from that game. Things specific to it were avoided on purpose, such as its characters, its giant pufferfish and its island layouts.
- Skyhook Diner was not thrown away. It is in git under the tag `skyhook-diner`. Its finished app and zips were deleted on 26 December 2026, with the player's OK.

## W and S
- They really were reversed in Skyhook Diner. One rule for "forward" is now written down in `src/shared/move.ts`, and a test presses the real keys in the real app and checks which way you go, in two directions, with the camera, and with a controller.

## Look and sound
- Every model, texture, tune and sound effect is still made in code. No downloads and no online generators.
- Fish bend as they swim and flop as two joined bodies, so a caught fish behaves like a fish and not like a box.
- Music is louder by default than before (70%), because it was easy to miss.

## Rules of play
- The crew shares money, rods, bait and weapons. Each player picks which rod and bait to carry.
- Going down costs a little money and a few seconds, never progress.
- Heavy fish can be dragged alone, slowly. Two people carry them properly.
- Running up the beach does not land a fish any faster than standing still: the line has to be reeled in.
- A hooked fish always has at least 14 m of water, times the rod's casting distance, to be won back. It is measured from the shore, so it does not matter how close to the beach it bit or how far up the beach you stand. Ordinary and long casts are longer than that anyway.
- The slot machine uses game money only, and pays back a little less than it takes.
- E acts on the thing under the crosshair, or failing that one you only just miss, so a ball at someone's feet does not stop you talking to them.

## Kill bonuses, weight, neon (2.3.0)
- The request was a brief that asks for the exact look and systems of *How to Fish*. The same answer as before: that game belongs to its makers, so the ideas in the brief (kill bonuses that multiply, hands with weight, a loud slot machine, dark islands with neon) were built into Overbite Bay with its own art, words, sounds and names.
- All 23 bonuses in the brief are in, with its multipliers. Four of our own stayed: slam dunk, home run, own goal and team lift. They all multiply, without a limit. That can make one kill worth a great deal, and that is the point.
- Long shot starts at 30 m, not at 50 to 100. The islands are about 100 m across and most fights happen near the water, so nobody would ever have seen it.
- Dogfight, Aerial and Fly fishing may all light up for the same kill, because the brief's own example stacks them.
- The multiplier travels with the fish, so whoever carries it to the scale gets paid the same.
- Hands: springs, not canned animations. Steps you hear and the sway you see come from the same clock.
- The inspect key is F, and I works too as long as it is not used for something else. On a controller it is the right stick. Only you see it, so a friend may see you standing still.
- The slot machine keeps the odds it had (it returns about 90%), and its pay table is now printed on the front. It pays game money only, which cannot be bought. The pause before the third reel happens only when the first two really match. It never pretends you nearly won.
- Nothing flashes as a whole more than three times a second, for the sake of people with photosensitive epilepsy.
- Neon is allowed in four places: the slot machine, kill bonuses, flashes from weapons, and gold-toothed fish. Everything else stays washed out, or none of it would stand out.
- Shadows: the sharp ones follow you for about 30 m. Beyond that the island's own shadows take over. They are drawn once when you arrive, so they cost nothing afterwards, and things that move have no shadow that far away.
- Contact shadows (ambient occlusion) stay on High only. They are the most expensive effect, and Low and Medium are for small laptops.
- The pixel look is for the screen furniture only: numbers, frames, crosshair and the little weapon pictures. Sentences keep the normal letters, because they have to be read.

## Less like a game for small children (2.2.0)
- The request: more humour, goofy people with two white circles and a black dot for eyes, paler colours, a darker tone, name tags, and everyone taller.
- "More humorous" was read as funnier for grown-ups, not sillier. The jokes are deadpan and a bit morbid: insurance, paperwork, bad management and death certificates. No crude or sexual jokes, no real people or brands.
- Instructions were kept plain. A joke may follow what to do, but never replace it.
- The eyes are the one goofy thing. Everything around them is played straight, because that is what makes them funny. The crew's mask covers their eyebrows, so the eyes do the work.
- All paint goes through one function that takes out part of the colour, so nothing bright was missed. Things you need to spot stay a little stronger: floats, gold teeth, warnings and the four player colours.
- Canine Cove came out nearly black at first. Its light was raised again: dark is a mood, not a reason to miss the fish.
- People are taller in the rules too, not only in the drawing. Their hit shapes, the height you look from and the roofs were changed together.
- Name tags on islanders hide behind walls and fade with distance. Tags on friends show up to 60 m away, because you need to find them. Tags are hidden while the island's name is on screen, because they overlapped.
- Islanders mutter under their name now and then, and their job title comes back in between.
- Six fish, one bait, one island and one person were renamed, because the old names sounded like toys: Minor Claim, Act of Cod, Inflated Claim, Moral Hazard, Flight Risk, Red Herring, Shiny Promise, Cavity Key and Mr. Gums (deceased). Saved games keep everything: they store numbers, not names.
- The happy tunes were kept, but moved to minor chords and slowed down. The tune everyone hums is still in there.
- After a last look with fresh eyes: shopkeepers and scale keepers stand facing you instead of the wall, shop signs hang in front of the roof so the joke can be read, bursts of stars are faded like the rest of the world, the pink puffer has bruises instead of sweets, hearts became teeth and paperwork, and the boat tickets show a small drawing of each island.
- Over the head of somebody with a job for you there is one name, not two: the floating marker gives way whenever the name tag is showing.
- Playing six whole games at once for testing went over my own 1.5 GB limit for a moment (1,848 MB, still under the 3 GB rule). The guard stopped it, as it should. Since then three at a time.

## A fight goes on to the end (2.1.0)
- A live fish that falls in the sea is only wet. It swims at anyone in the water, and jumps back out if nobody is. It leaves only when everyone is down or far away. You can finish it off in the water too.
- Jobs that ask for finished fish also count the ones finished shortly before the job was taken. "A firm letter" looked stuck because its two fish had already been dealt with.
- A finished fish cannot be mistaken for a live one: belly up, crosses for eyes and a price over it. A counter in the middle of the screen says "1 of 2" each time one counts.
- A fish that is shut in, or caught on something for a few seconds, jumps over it. If two jumps from the same spot fail, the third passes through whatever is in the way, so no fish can be stuck for good. Roofs are not safe from it either.
- A finished fish lies where it came to rest on dry ground. To the physics it is a round log, so it used to roll down the beach into the sea. On steep ground, on roofs and in the water it still moves.
- Picking things up: what lies up to 75 cm below your feet has the same reach as on level ground, because you bend down for it. Nothing can be taken from further away than on the flat.
- A finished fish never stays where nobody can get it. It slides off roofs, and one behind the shop counter is lifted back over it.
- Shots at the sea end just under the waves where the fish is. They used to end at the height of the sea under your own feet, so about half of the good shots at a swimming fish missed.
- A big fish bites as well as a small one of its kind. Its nose used to hold it out of its own biting range.
- A fish about to jump out from under the pier swims clear of the planks first.

## Solid things (2.1.0)
- Everything that looks solid is solid, from one list in `src/shared/shapes.ts` that the pictures and the physics both use: parasol, wreck ribs, buildings, pier posts, boat, islanders.
- Islanders cannot be hurt. They cover their faces and shout, and bullets, flares, harpoons and thrown things bounce off them.
- Things thrown at a giant bounce off it, and a hard throw hurts it a little. The Container Crab is stopped by the containers and the wreck, and tires itself out if it charges into one.
- The dinghy is a new model with a closed bow and a floor. The sea is cut away inside the hull, so waves never show in it.

- A giant's solid shape is a set of balls laid over the drawing, claws, legs, eyes and lamp post included. `tests/drawn.test.ts` shoots at every pose from all round and compares it with what is drawn.
- Things sound and splinter like what they are: sand, grass, wood, rock or metal.

## Fish a job asks for (2.1.0)
- When a job names a fish, a shoal of that kind stays within casting distance of land and swims to a float that waits for it. Before, a rare one could stay out of reach for a very long time.

## Explaining the game (2.1.0)
- A new game opens with an eleven-step lesson. Every step waits for you to do the thing, and it can be skipped or repeated from the pause menu.
- The first time something new happens (a live fish in the sea, a gold tooth, an empty magazine) a card explains it once.
- "How to play" has six pages, and shows the keys you have chosen, not the usual ones.
- 26 achievements, kept in the save. A new game does not clear them.
- Only one notice shows at a time, and the name of a new island goes first.

## Reach and hit boxes (2.0.1)
- You could lift a beach ball from 3.3 m away and while looking right past it. Now your arm is 1.9 m from the eyes to the near side of the thing, you have to look at it (15 cm of help), and nothing solid may be in between.
- The host, the prompt on screen and the shots all use the same shapes, in `src/shared/reach.ts`, so the prompt says what E really does.
- Loose things used to count as big balls. They now have their real shape: a chair is a seat and a back, a grilled fish is flat.
- The briefcase used to hit 2.7 m away and through walls. It now reaches 2.3 m (2 m until 2.2.0, when everybody's eyes moved 30 cm up), and since 2.2.0 it no longer reaches a giant through a wall either. It hits a little harder in return, so fights take about as long as before.
- Rocks, leaning trees and the tent are solid where they are drawn. Nobody can stand on the side of a trunk.
- The container crab's charge used to miss people right in front of it and hurt people beside it. Now it is the other way round.
- Fish bites, the fishing hook, thrown things and landing shocks were made to match what is drawn too.
- The version went up to 2.0.1. Players on 2.0.0 are told to update, because the two would disagree about what is solid.

## Hands (2.0.1)
- They were upside down because the hand model was turned a quarter turn the wrong way. They are new now, with a wrist, and every finger bends until it touches what it holds.

## Online
- Joining tries three times by itself. The free service that introduces the two computers sometimes loses a message, and that used to look like a blocked network.
- What a host learns about you is different in every room, so nobody can use it to pose as you somewhere else.
- Numbers sent by a host are limited before they reach the screen, so a cheating host cannot freeze a friend's game.
- Removing a player also works while they are away, and keeps them out of that room.

- 2.1.0 only plays with 2.1.0. What is solid, and what people do when shot at, has changed.

## Memory and speed
- The sound effects may take 26 MB instead of 25. The new sounds were trimmed first; shortening the birds and the sea to save the last 0.6 MB would have made them repeat sooner.
- The page asks the browser engine to tidy up after each island is loaded. That lowered memory in play from about 164 MB of script data to 94 MB.
- If the graphics driver resets, the game repaints its textures and carries on.
- My own programs stayed capped at 1.5 GB. Two full copies of this bigger game do not fit under that, so online play was tested with one full copy and one no-graphics robot player, over the real internet connection.
- The game counts what a frame will cost before drawing it, and picks the richest detail that fits under 250,000 triangles and 200 draw calls. It used to react after a heavy frame, and with three friends and a giant close by it reached 333,309 triangles and 223 draw calls. Earlier notes that said the limits were met had only measured lighter scenes. What gives way first: distant tree detail and a lighter copy of fish and people (hard to tell apart even close up), then small plants, the outer edge of the grass and distant shadows. Playing alone, it is almost never needed.
- The first version of that counting still failed with fish lying about: my test had left them out, and a full crew with twelve fish reached 329,048 triangles. A reviewer found it. The test now uses the game's own per-frame code, twelve fish, the widest view and a wide window, and counts the finishing passes in the 200 draw calls. It passes on High, Medium and Low.
- Everyone holding the same thing now shares one model of it. Before, each swap by a friend left the old model in memory, about 80 MB per 280 swaps, so a long evening with friends could have passed the 1.2 GB limit. My soak tests played alone and could not see it. `tests/app/crew.mjs` now covers it, and an hour of four-player play without graphics stays level.
- A fish or friend that has just switched to the lighter model keeps it for about a second. Without that, a crowded giant fight could flip one model 23 times in a second. Looking through the rifle scope counts as standing closer.
- High uses more memory than the 800 MB aim, because of the smoother edges in the picture. Low and Medium are inside it. High stays the starting point on a fast computer, because better graphics was the request and the 1.2 GB limit is not close.
- The 60 fps cap counts from when a frame was due, so 75, 90, 100 and 144 Hz screens also get 60. Before that fix they dropped to 37-50. A 50 Hz screen no longer counts as a slow computer.
- The project folder reached 3,116 MB, over its 3 GB (3,072 MB) limit, when the new zips were first made next to the old ones. The guard only checked the folder when asked. Leftover test profiles and sound files I had made were deleted, and the size is now checked after each package. It may have been a little higher for a few seconds while a build was being zipped.

## Saving
- The game saves when it is closed, and refuses to write anything until the old save has been read. Without the second rule, closing it in the first moments replaced the save with a blank one. A test closes the real app at that moment.

## Review
- Three reviewers read the code one after another and a fourth tried to disprove what they found. 26 of 27 findings were real (some twice). All are fixed. The other one, uneaten steaks staying on the ground, was harmless and was changed anyway.

# Skyhook Diner (version 1)
## Machine safety
- The Mac (8 GB, M2) was already using about 5.5 GB before work started, so my own processes are capped at 1.5 GB instead of 3 GB. "GB" here means what Activity Monitor shows (1024-based).
- `guard.sh` counts resident memory. That counts memory shared between processes more than once, so its figures are on the high side.
- The first version of the guard missed the direct child of `guard.sh run`. It was fixed and re-tested before the first packaging run. Peaks recorded earlier (npm install, first icon build) were discarded because they were wrong.
- "Processes I started" = registered process ids, their children, and anything running from inside this folder, which was empty at the start.
- Work is done by one agent, one heavy task at a time. Only light network lookups and file reads run side by side.

## Technology
- All dependency versions are pinned exactly.
- The page is served from a private `skyhook://` scheme instead of `file://`, as Electron's security guide recommends. The newer `protocol.registerSource` is marked experimental, so `protocol.handle` is used.
- Browser-style ".local" hiding of LAN addresses is turned off, because many routers cannot resolve those names and same-house games would fail. Players in a room can already see each other's address since the connection is direct.
- Electron 45 needs macOS 13 or newer, and Windows 10 or newer.
- Electron's "fuses" are left at defaults, so the exact app that ships can be driven by the automated tests.
- The bundled libraries' licences and Electron's own are included in every zip, in a `licences` folder.

## Game design
- A run is nine shifts. Rent is 400, 850, then 1300 coins, scaled up by crew size. Giants arrive on the evenings rent is due: Old Mother Ladle (shift 3), the Thunder Cruller (shift 6), and Lord Pennywrench's barge as the finale (shift 9). After that the diner can stay open for as long as you like.
- A shift is 7 minutes of orders. With shopping, or a giant, it comes to about 8.
- One missed rent is forgiven with a warning. The second ends the run, but the field guide and hats are kept.
- Mystery Orders use in-game coins only and the stake is capped at 80, so one bad bet cannot sink a run.
- Upgrades, rods and tools belong to the whole diner. Each player chooses what to carry.
- Falling off costs three seconds and nothing else.
- A grounded giant pushes players out of its body. Before that, the camera could end up inside it.
- Every fish and player has its own marker shape as well as a colour, so colour is never the only clue.
- A new player gets a random appliance, and two players with the same name are told apart with a number.

## Online play
- The free public PeerJS server only introduces the two computers. Game traffic goes directly between players. No account or server of ours is involved.
- Snapshots use a second channel that never resends. Coins, orders, shop choices and results use the reliable one.
- A dropped player's seat is held for them. If the room is full, the seat goes to the next person who joins.
- A TURN password is stored in plain text in the settings file on that computer. The Settings screen says so.

## Pace and memory
- The game caps itself at 60 fps and lowers quality by itself in steps when frames run long.
- Memory is quoted two ways: "Activity Monitor" is the real cost, and "summed resident" adds up each process and counts shared memory several times.

## After the last review (2.3.0)
- **The briefcase is this game's close attack.** A second quick swing is a left jab, so there is a punch to see; it does the same damage.
- **A fish that blows itself up** counts for the job of whoever hit it first, but earns no badges: nobody did anything clever.
- **Reels that are still turning have already been drawn.** Leaving the game pays what they show.
- **Burning is one hit**, however long it burns. A flare that comes back off an islander is never "Point blank" or "Quickscope".
- **Big things you look over are drawn smaller at arm's length**, so they fill the same part of the picture and still rest in your hands.
- **The lever is on the left**, where the free hand is. At the machine the belt, the ammunition and whatever you hold get out of the way.
- **Badges come first.** While they are up, the counter moves over, islanders' names fade and cards wait.

## The real-looking overhaul (2.5.0)
- **Only the hardware is realistic.** Weapons, rods, the slot machine and the lunch dock are measured materials. Islands, plants, people and fish keep their soft look, as the brief says.
- **No 4K or 8K picture files.** Every finish is a formula worked out on the graphics chip, down to a tenth of a millimetre. A set of 8K pictures for one gun is several hundred MB, and the whole game may use 1.2 GB.
- **A surface is a metal or it is not.** No finish says "half metal". The only values in between are where bare metal starts, one picture point wide, and thin soot.
- **Each item weighs what it weighs.** From 0.26 kg for the lightest rod to 5.1 kg for the rifle. The weight decides how far it lags behind when you turn fast, and how long it takes to settle.
- **The hand takes a small detour** round a gun when it goes for the magazine, instead of through it.
- **The thud of a footstep stays exactly on the picture.** Only the grit and the rattle of your gear come 0 to 18 thousandths of a second later, at random. Delaying the thud too would make walking feel late.
- **Ten takes of every footstep**, so the sound bank may be 31 MB instead of 28.5.
- **The shredder and the flare gun have no magazine**, so there is no slap from the palm. They are loaded shell by shell.
- **The camera's tilt follows the "screen shake" setting**, like every other shake.
- **Only the slot machine glows.** Highlights on guns and rods are capped just above white, so a wet barrel in the sun shines but never blooms like a lamp. Sight dots are enamel, not lights. `tests/app/contrast.mjs` measures it.
- **You see down the barrel of the flare gun and the staple gun** when you inspect them. The rifle is a metre long, and no arm can turn its muzzle round to its owner's eye. Its rifling is there, and friends can see it.
- **Inspecting is broken off in the very next picture** by shooting, aiming, reloading, changing item or water.
- **Friends carry the same worn, printed guns as you.** Guns in the shop are new: no wear, no thumbprints.

## The review of 2.5.0
- One reviewer after another, never two at once, because of the memory rule. They found 35 things. One was fixed already, two did not hold up, two were the same one, so 31 were left. All 31 are fixed, each with a test that failed first.

- **Then a second round on everything that had changed since.** It found 13 more, all real, and all fixed, each with a test that failed first. The worst three: a friend's gun kicked when they pulled the lever, a friend's win shook your picture, and your left hand jumped 19 cm in every reload of an empty harpoon rifle. The new checks also showed two hurried hand movements nobody had reported; they are slower now.
- **A third reader** checked those fixes and found four small leftovers: the first coin shower was not got ready in advance, half of the island was still kept twice, a boss tune could start late when a friend rang the bell, and a long touch left a thing lit. Fixed as well, with tests.
- **A fourth reader** checked the memory work, the fed fish and the guard, and found six things: the guard could miss graphics memory and kept some dead entries, a half-made fight layer was never made again after an unlucky boat trip, two quality steps did nothing in a big window, and a fed fish turned too far in its first picture and sometimes flipped over. Fixed, with tests.

## Memory (2.5.0)
The ten-minute test peaked at 1,460 MB, over your limit of 1.2 GB, just after a new game starts. What changed:
- **Nothing is kept twice.** Once a shape or a painted sheet is on the graphics chip, the copy on the page goes. If the chip ever forgets everything, which can happen when a laptop sleeps, the sheets are painted again. I made it forget once on purpose, and the picture came back whole.
- **A giant's music is made when that giant may come:** on the last job of an island, or when anybody comes near its bell once it is beaten. It used to be there all the time.
- **Shadow pictures take a quarter of the room,** because they only need depth. The dock has its own only while you are there.
- **Surfaces are got ready one at a time** while the title shows, not all at once.
- **The soak test now fails by itself above 1.2 GB.** Before, somebody had to read the number.
- **The hardest moments were found late.** The ten-minute test looks twice a minute, in a 1280x800 window, and starts on the first island. Looking three times a second showed 1,242 MB for about a second on the second island, 1,262 MB when sailing there, and 1,321 MB in a window nearly as big as the screen. The big window was over the limit in every version before this one too. `tests/app/start.mjs` now checks all of these.
- **The picture has a most: 1920 x 1200 pixels,** however big the window. Each pixel costs about 70 bytes on the graphics chip. In full screen on a sharp display the picture is therefore a little softer than before; at 1280x800 nothing changes. The memory limit was yours, the sharpness was mine.
- **Things are given back at once.** The browser engine counts neither sound data nor the page's copy of a shape when it decides whether to clean up, so 100 MB of used-up data stayed for 5 to 8 seconds. Sounds are now handed back as soon as they are copied, and the page is swept once, four pictures after a new island is first drawn (5 to 14 ms).
- **When the boat leaves, the old island's band packs up,** and the new one starts work two seconds after landing, because the graphics chip needs that room for a moment. The old tune plays until the new one is ready.
- **Getting lunch and the slot machine ready waits** until a newly built island has been up for five seconds. Not on the title's own island: nothing is built there when a game begins, and with the wait the first stop for lunch stuck for 0.4 seconds.
- **The engine tidies up earlier.** The JavaScript engine took up to 16 MB a piece for new data and kept it, and let leftovers pile up until they had doubled the page. Now it takes 4 MB a piece (`--max-semi-space-size=4`) and cleans up when its data has grown by a quarter (`--heap-growing-percent=25`). In the same 90 seconds of play the page stayed level at about 330 MB; before, it climbed past 500. The pictures come just as evenly. The price is about 50 ms when a game begins and up to 35 ms when the boat lands, both behind the fade.
- **Tried and taken back: one sheet for all text over the picture.** Whenever a badge moves, the browser gives it, and what lies over it, a window-sized sheet of its own: six at once, and up to 85 MB more. `will-change: contents` stops that, but then the whole sheet is painted again for every picture while something slides, and the thick outlines of the letters make that slow: in four minutes 40 slow pictures instead of 13, in bursts of a quarter of a second. Four arrangements in between saved 27 MB at best. Smoothness won, because the engine's settings alone keep the memory well under the limit. The ten-minute test now also fails when more than one picture in 900 is slow.
- **On an island only its own band stays.** The last island's tune and the title's are dropped once they have faded. The island's tune is kept through its fight and the victory. The price: when you leave a game, the island's tune plays on at the title for about four seconds, longer on a slow computer, until the title's tune is made again. Before, that only happened after a boat trip or a fight.
- **The ten-minute test looks at memory about once a second now,** not twice a minute. A peak of a second or two cannot hide between two looks any more. The first run of it failed at once: 1,233 MB for a moment, after 466 seconds, where the old test would have said 1,149. The changes above came from that. Older numbers in the reports come from the coarser test and may have missed such peaks.
- **The guard measures the real cost now.** Its plain sum counts shared pages several times and pages that were already given back: 1,411 MB on paper for 938 MB in use. The plain sum can be too low as well, because it leaves out the graphics chip: a test program with 262 MB there showed up as 32. My own cap of 1.5 GB is unchanged and held against the real number, as Activity Monitor shows it; your 3 GB is held against the plain sum, the stricter one; the 7 GB for the whole Mac is as it was. It had also grown slow, because it asked about 954 processes that ended long ago. It now stops a runaway in 2 to 4 seconds; it was up to 10.

## Lunch Break is a place (2.5.0)
- **It is a real 3D scene of its own**: a dock, a crate and a cooler. The island is not drawn while you are there, but the game goes on, because friends keep playing.
- **Every thing you can click also has an invisible button on it**, so the keyboard and a controller work too.
- **Quit is an enamel tag on a rusted latch**, so nobody has to guess what the latch does.
- **Low quality has no lens blur.** It is the most expensive part.
- **A click belongs to what is lit up.** Things rise towards you when you point at them, so each still counts where it lay before.
- **Nothing of the game follows you to the table**: no red edges, no water on the lens, no sound from under the sea. The heartbeat stays when you are badly hurt, because the game goes on without you.
- **The secret now gives you something**, a few gold flakes on your casts, for good. It changes nothing about the rules.

## The slot machine, second version (2.5.0)
- **Seven pictures, and the odds and prizes on it are the real ones.** It pays back about 90 of every 100 dollars. Game money only, and nothing can be bought with real money.
- **Near misses are never faked.** The computer draws the three reels first, all at once. When the third one stops one notch past the jackpot, that is where it landed. The rare pictures sit next to common ones on the strip, so it does happen.
- **The held breath is only for a pair that can pay.** Two skulls are nothing to get excited about.
- **Reels stop 0.8, 1.5 and 2.1 or 3.2 seconds after the lever catches**, which is 0.3 seconds after you pull it.
- **At most three flashes a second**, even in "strobe overdrive". Faster can cause seizures.
- **The knob is drawn in your hand while you pull.** A real arm is too short to reach a machine from where you stand. The knob in the hand covers exactly the same part of the picture as the one on the machine.
- **It takes fish.** Hold a dead one, point at the machine and press E: it swallows the fish and spins for what the scale would have paid.
- **It says nothing before the last reel has stopped.** Win, badge, coins and sound all wait for the picture, also for friends who watch.
- **Only the one who pulls is shaken and drawn closer.** Friends see and hear it, and their picture stays still. The light around the machine does go down for a friend who is looking at it, because it is part of the show, and not for one who looks away.
- **It is our own machine.** A crab crown, not a "Krab" one, and a molar on top.

## Hands, water and feet (2.4.0)
- **Swimming takes both hands.** From the moment you float until you stand in water below your chest, nothing can be held, picked or fired; the computer that runs the game enforces it, not only the screen. What you held comes back when you stand. E still shoves whatever is in your face, so water is a place you can get out of.
- **Reloading happens in steps, and the ammunition changes on the step, not at the end.** Stop halfway and the gun stays as you left it: magazine out, or a round in but not chambered. The staple gun and the harpoon keep a round in the chamber when you reload early; the flare gun breaks open; the shredder takes shells one at a time and can be interrupted between them.
- **A footstep is two sounds**, heel and toe, placed by the same clock that moves the camera. What you stand on is measured straight down at every step.
- **There is no crouching in this game**, so walking slowly and aiming are what make you quiet.
- **Every sound is made by code**, as you asked at the start, so there are no recordings: six different takes of each half of a step for each of five kinds of ground.
- **Guns and rods are drawn by the graphics chip from formulas** instead of 4K picture files. A set of 4K pictures for one weapon is about 100 MB of memory; ten of them would break your own limit of 1.2 GB. Formulas stay sharp however close you look and cost no memory.
- **The parts of a gun that move are one drawing call.** Slide, bolt, lever, trigger, drums, magazine and cartridges are numbered inside one model and moved by the graphics chip. As separate objects they would have broken the limit of 200 drawing calls.
- **Grips are worked out from the models by a script** (`scripts/bake-grips.ts`) and stored as numbers: palm, each finger, and the trigger finger separately. That finger lies along the frame until you fire. Elbows and shoulders are solved from that every frame.
- **A dropped magazine is only there for whoever dropped it.** It bounces and rattles, but nothing depends on it, so it is not sent to the others.
- **Eyes are a formula too**: ring, streaks, a pupil 40% smaller, and a wet dome that picks up the sky and nearby neon.
- **Each step of a reload has its own sound**, placed on the picture that shows it, at most 20 ms off. You hear all of your own; other people's guns are cut down to the main steps.
- **Metal floors sound like rock**, and other players' footsteps are not heard. Six more sets for each would have gone over the memory for sounds, which already went from 26 to 28.5 MB.
- **The harpoon's magazine moved** out of the trigger guard, where no hand could have pulled it.
- **Every gun that has a catch has a finger that presses it.** The right forefinger pushes the staple gun's button, the right thumb lifts the flare pistol's lever, and the left thumb pushes up the harpoon rifle's tab as that hand takes the magazine. They were chosen by what the hand can reach from its grip. The shredder is fed shell by shell and has no catch.
- **The spot for the trigger finger is stored for each gun** (`TARGETS` in `grips.ts`), next to the grips for the right and left hand.
- **A carried fish has no stored grip.** Fish come in hundreds of sizes, so the arms are spread to the size of the fish each time.
- **The shredder's pump is wood**, ribbed and lacquered, as you asked for shotguns.
- **While you swim, water laps at the lower third of the picture and the sound is half muffled.** With your head under, both are complete.
- **Sunlight on the water is limited close to your eyes.** From 20 cm above the water a single glint filled the picture with white.

## The slot machine (2.4.0)
- **It is honest.** Your brief asks for "near-miss psychology". The tension, the dark island and the slow last reel only happen when the first two reels really match, and the last one is drawn before they start turning. It never pretends you nearly won. Game money only, as before.
- **Never more than three flashes a second**, however exciting it gets, because faster flashing can cause seizures. The "strobe" for a jackpot is 2.5 a second.
- The last reel's note on a loss is a clank.

## Lunch Break (2.4.0)
- **You look down at the lid of the crew's cooler box.** Every choice is a thing lying on it: the sandwich goes back to work, the can is your friends, the tackle box holds the six smaller pages, and the receipt has two stubs to tear off, for leaving and for quitting.
- **The game goes on behind it**, out of focus, because friends keep playing.
- **All of it is drawn as vector pictures in code**, so it stays sharp at any window size.
- **Less motion** in the system settings means no leaning, wobbling or confetti here.
- **There is a secret.** Nothing in the game points to it, and it changes nothing about the rules. It is stored among the hints a save has already seen, so old saves keep working.

## Ammunition (2.6.0)
- **Every gun has a bag of spare rounds, and the shop sells more.** Before, reloading was free for ever, so there was nothing to buy. Reloading now takes rounds from the bag, and what was left in the old magazine goes back into it. Not one round is lost, whatever interrupts you.
- **The bag is large and the boxes are cheap.** At least eight reloads fit in it, and a box costs less than one ordinary fish of the island that sells the gun: 12 flares $6, 72 staples $14, 10 shells $40, 6 harpoons $90. Running dry should be a reason to visit the shop, not a punishment.
- **Nobody can get stuck without ammunition.** The briefcase never runs out, and the Fizz Bomb still refills itself. A new gun, a friend who joins, and every save from before this version start with a full bag.
- **Holding the trigger finishes a reload that was cut short,** and then goes on firing. Before, the gun waited for a fresh click, and a robot that held on stood in front of a fish for ever. An empty gun with an empty bag clicks once for each pull.
- **The money belongs to the crew, the bag to you.** One friend firing all night does not empty yours.
- **The shop opens at the Ammo page when a bag is less than a third full,** because that is what you came for. "Fill everything" does all guns at once.
- **Your bag is saved with your game;** a friend's bag is remembered as long as the room is open.
- **The lunch things land now.** Each hung on a spring that swung past its place on the way back, up to 22 mm into the table or the lid. Now it stops at the surface with a small knock, and a tilted one rests on its lowest corner.

## Real weapons and real light (2.7.0)
- **You asked for several helpers at once.** Your first brief said "no parallel subagents"; your newest message replaces that. Each helper works in its own copy of the project, and the copies are joined afterwards. The memory limits stay: heavy jobs still take turns.
- **The memory guard leaves your game alone.** It used to count everything that runs from this folder as mine, also a game you had opened yourself, and could have closed it. It now ignores a game opened the normal way. The limit for the whole Mac still sees it.
- **Each weapon follows one real kind, not one brand.** Sizes, working parts and handling come from the real ones: an 18-inch military machete, a 26.5 mm signal pistol, a roller-delayed 9 mm submachine gun, a 12-gauge pump shotgun, a .300 magnum bolt-action rifle, a pineapple grenade. Makers' names and logos belong to the makers, so all engravings are our own.
- **They keep a nickname from the office.** The submachine gun is the Stapler, the shotgun the Shredder, and the rifle is still The Last Word.
- **What changes in play, because the real ones work like that:**
  - The flare pistol holds one flare (it was 4) and loads the next by itself. Each flare hurts more.
  - The submachine gun has 30 rounds (it was 36) and shoots faster. It does not stay open when it is empty, so a reload from empty begins with the cocking handle and ends with a slap on it.
  - From empty, the first shell goes straight into the side of the shotgun and can be fired at once. The others go in from below, one at a time.
  - The machete cuts from alternating sides. The home run is a blow with the flat of the blade.
  - The left hand pulls the grenade's pin while you wind up.
- **Your bag still fits.** A save with more rounds than a bag now holds starts with a full bag; nothing else in a save changes.
- **"Last bullet" is not given for the flare pistol.** With one round in it, every shot would be the last.
- **Everybody needs 2.7.0.** The guns hold different numbers of rounds, so an older copy gets the "different game version" message.
- **The submachine gun fires at its real pace:** 720 rounds a minute at 8 damage each. A full second of fire does 96 damage. Before, the shop said one pace and the gun quietly rounded it to another. A full bag now does about a sixth less damage in all.
- **Long bursts wander.** The shop always said that short bursts keep it steady, but the spread never grew. Now five rounds fly straight, a whole magazine ends about three quarters wider than it began, and half a second of rest brings it back.
- **You pull its stock out when you aim,** like the real one. Pushed in, the end plate stood right in front of your eye.
- **R pressed right after a shot waits for the pump or the bolt,** and the reload then starts by itself.
- **You look through the telescope when the rifle is at your eye,** about a tenth of a second after you start to aim. Before, the picture came before the rifle did.
- **A light fish carried by one friend is drawn in that friend's arms.** In the rules it is held further out, where it looks right from their own eyes. A heavy fish stays where the rules have it, because somebody has to aim at it to help.
- **"Things held in the hand, except the fish" means everything but a fish.** Weapons and rods, but also a crate, the ball, a steak or a gold tooth that you carry in both hands, get the live reflections, the stripes of sunlight and the rays around them. They are ordinary things again when you put them down.
- **Our shotgun is a "MOD. 5000".** The number that stood there first is the model number of a famous real gun, and no maker's names or numbers go on ours.
- **The reflections are a small live picture of the surroundings,** one of its six sides drawn anew in every picture (every second picture on Low), instead of a finished photo of some other place. That keeps it cheap enough for a laptop, and it is what you really stand next to.
