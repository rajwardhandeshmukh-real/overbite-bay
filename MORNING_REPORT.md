# Report: Overbite Bay

The new game is finished and runs on this Mac, alone and online. The Windows version is **built, not tested**.

**It is not an exact copy of *How to Fish*.** That game's name, characters, art and maps belong to the people who made it. This is an original game of the same kind: sunny islands, first-person physics fishing, weapons, trick shots, selling your catch, jobs and giants, for one to four players. You are insurance adjusters recovering 40,000 sunken dentures, and the fish found them first.

## Fixed in version 2.0.2
- **Short casts.** A fish hooked close to the beach used to come out in under half a second. It now runs for open water first, so with the first rod it takes about 5 seconds, against about 6 to 7 for an ordinary cast. Longer casts feel the same as before.
- **Everyone needs 2.0.2.** Send friends the new files. An older copy gets a "different game version" message.

## Fixed in version 2.0.1
- **Hit boxes.** You could lift the beach ball from 3.3 m away, even while looking past it. Now you have to be within about 2 m and look at it, and you cannot reach through walls. Shots, briefcase swings, fish bites, the fishing hook, rocks, trees and the tent also match what you see now.
- **Hands.** They were upside down. They are rebuilt with a wrist, and they close round whatever you hold.

## What you asked for
| You said | Now |
|---|---|
| W and S are switched | Fixed. W goes forward and S goes back, tested with real key presses in the finished app |
| Better graphics and textures | New islands, water, sky, grass, shadows, textures, fish and people. All made in code, nothing downloaded |
| Better physics | Fish are floppy two-part bodies you can throw, carry together, bounce and dunk. Weapons knock them about |
| Better music | New tunes for every island and every giant |
| It feels like a sample game | A story of 16 jobs over 3 islands, with an ending |

In the game: 15 fish, each with a rare gold-toothed version; 6 weapons with upgrades; 4 rods; 3 baits; 3 islands; 3 giants with 3 phases each; 24 hidden denture crates; a grill, a slot machine (game money only), 10 kinds of trick shot, hats and a fish file.

## Which file goes to whom
All in the `release` folder:

| Send this | To | Size |
|---|---|---|
| `OverbiteBay-Mac-AppleSilicon.zip` | Friends with an M1 or newer Mac | 113.8 MB |
| `OverbiteBay-Mac-Intel.zip` | Friends with an older Intel Mac | 120.9 MB |
| `OverbiteBay-Windows.zip` | Friends with 64-bit Windows 10 or 11 | 140.8 MB |
| `Overbite Bay.app` | You. Double-click it | |

Each zip has a `HOW_TO_PLAY.txt`. Tell Windows friends to extract the whole zip first. Everyone sees a security warning the first time, because the game is not registered with Apple or Microsoft. The text file explains how to get past it.

Skyhook Diner is still there, in `release/old-skyhook-diner`.

## What I ran, and what happened
| Check | Result |
|---|---|
| 92 automated tests | All pass |
| 21 whole games by robot players without graphics, 1 to 4 players | All reached the ending. In an earlier round some robots got stuck at the bell and in the shipwreck. That was their aim and path-finding; a person can always walk or hop out |
| Opens through macOS's normal launcher, as a double-click does | Works |
| The last job on screen, in the finished app | Giant beaten in all three phases, ending shown, job handed in and saved |
| Real mouse capture and looking around | Works in the finished app. Earlier this was only tested with a stand-in |
| Keys, controller (simulated), menus, saving, damaged save, window size, Quit | All pass in the finished app |
| Closing or quitting at a bad moment | Progress and settings are kept |
| Online, over the real internet: host, join by code, carry together, drop out and return, lock, remove, version message, host leaving | All pass, with one finished app and one robot player |
| Both Mac zips, unzipped | Signatures verify, same game as the one I tested |
| Windows zip | Opens without errors, holds a 64-bit Windows program and the same game |
| Errors in the game's console | None in the final runs |

## Measurements
The 10-minute soak was run on version 2.0.0 and not repeated since. The limits, crew and online checks were.

| | Limit | Measured |
|---|---|---|
| Memory, 10-minute soak on High | under 1.2 GB | 928 MB at the start, 994 MB at the end, which was also the most. The last reading came just after a new island loaded; before that it was 821 to 929 MB |
| Memory aim | under 800 MB | **Missed on High.** About 715 MB on Low and 780 MB on Medium |
| Growth over time, alone | none | Level: 904 MB on average on lap 2 of every island and giant, 905 MB on lap 5 |
| Growth over time, with three friends | none | Level: 793, 761, 769 and 756 MB after four rounds of friends swapping items, leaving and coming back |
| Frame rate in the soak | 60 | 60 average, lowest reading 48; 10 slow frames out of 36,137 |
| Triangles | 250,000 | 244,000 at most, over 9,840 views, two thirds of them with a full crew, 12 fish and a giant |
| Draw calls | 200 | 197 at most, in the same views |
| Physics bodies | 60 | 31 at most, with four players |
| Peak memory of everything I ran | 3 GB, and my own cap of 1.5 GB | 1,768 MB, once. The guard stopped that run |
| Peak memory of the whole Mac | 7 GB | 6,792 MB |
| Project folder | 3 GB (3,072 MB) | **Went over once, at 3,116 MB**, and an earlier Windows package may have touched the limit for a few seconds. I cleared my own leftovers. The final packaging peaked at 2,906 MB and it is about 2,600 MB now |

## Not tested
- **Windows.** I checked what is inside the zip. The game has never been run on Windows.
- **Two homes.** Everything ran on this Mac. Joining between two networks, and a network that blocks connections, are untested.
- **Two full copies side by side.** They do not fit under my memory cap, so the second player was a robot without graphics.
- **Mac with Windows together, a real Intel Mac, a real controller, a slower laptop.**
- **The first-launch warnings.** The steps in `HOW_TO_PLAY.txt` are from knowledge, not from going through them.
- **People.** Every player was a robot. Nobody has judged if it is fun, if the prices are right, or how the music sounds.

## Found late, and fixed
Two reviews near the end found problems my own tests had missed. Memory climbed whenever friends swapped weapons, and a pile of fish in a giant fight broke the triangle limit. Both are fixed and now have their own tests. More may turn up once people play it together.

One online check failed once on 2.0.1: a robot caught nothing in 90 seconds. The cause was the test's own robot, which let go of the cast button too early when the connection had a delay. I fixed the robot, and the check then passed twice.

## Worth knowing
- If a friend's computer struggles, Settings has Low and Medium. Automatic steps down by itself.
- Hosting uses the free public PeerJS server to introduce players. If it is down, nobody can join by code, but playing alone still works.
- Everyone needs the same version, so send all your friends files from the same day.
- My choices are in `DECISIONS.md`. The work is saved in local git only; nothing was uploaded.
