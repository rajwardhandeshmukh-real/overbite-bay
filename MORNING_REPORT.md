# Morning report: Skyhook Diner

The game is finished and runs on this Mac, alone and with two connected copies. The Windows version is **built, not tested**.

## Which file goes to whom
All in the `release` folder:

| Send this | To | Size |
|---|---|---|
| `SkyhookDiner-Mac-AppleSilicon.zip` | Friends with an M1 or newer Mac | 113.5 MB |
| `SkyhookDiner-Mac-Intel.zip` | Friends with an older Intel Mac | 120.6 MB |
| `SkyhookDiner-Windows.zip` | Friends with 64-bit Windows 10 or 11 | 140.6 MB |
| `Skyhook Diner.app` | You. Double-click it | |

Each zip has a `HOW_TO_PLAY.txt`. Tell Windows friends to extract the whole zip first. Everyone will see a security warning the first time, because the game is not registered with Apple or Microsoft. The text file explains how to get past it.

## What I ran, and what happened
| Check | Result |
|---|---|
| Opens through macOS's normal launcher, as a double-click does | Works |
| 45 automated tests (coins, orders, saves, message checks, fish, network) | All pass |
| Full run, lesson to finale, by a simulated player with no graphics | Completed solo and with four players |
| Lesson on screen | Completed in the development build |
| Finale on screen | Beaten in the packaged app, through to the victory screen |
| Two packaged copies joined by room code over the internet | All 20 checks pass: join, catch, carry together, serve, drop out and return, lock, kick, version message, host leaving |
| Keyboard, menus, changing keys, saving, damaged save, window size, fullscreen, Quit | Work in the packaged app |
| Both Mac zips, unzipped | Signatures verify |
| Errors in the game's console | None in the final runs |

## Measurements
| | Limit | Measured |
|---|---|---|
| Memory, 10-minute soak, as Activity Monitor counts it | 800 MB aim | 514 MB at the start, 494 MB at the end, 514 MB peak |
| The same, adding up each process (counts shared memory more than once) | 1.2 GB | 714 MB start, 642 MB end, 749 MB peak in the soak; 881 MB highest in any test |
| Frame rate in the soak | 60 | 59 average; lowest reading 45 |
| Draw calls | 200 | 111 |
| Triangles | 250,000 | about 86,000 |
| Physics bodies | 60 | 26 (four players) |
| Peak memory of everything I ran | 1.5 GB (my own cap) | 1,533 MB |
| Peak memory of the whole Mac | 7 GB | 6,334 MB (6.2 GB) |
| Project folder | 3 GB | 1.6 GB |

I capped myself at 1.5 GB rather than 3 GB, because the Mac was already using about 5.5 GB when I started.

## Not tested
- **Windows.** I checked the zip's contents, that the program is a 64-bit Windows one, and that it holds the same game code as the Mac version. It has never been run.
- **Two different homes.** Both copies ran on this Mac. Joining between two networks, a network that blocks connections, and the TURN relay setting are untested.
- **Mac with Windows together.** They share the same code, but this has not been tried.
- **A real Intel Mac.** The Intel app opened here through Apple's translation layer. I did not play it.
- **A slower laptop.** All speeds are from this M2.
- **A real controller.** I tested with a simulated one.
- **The first-launch warnings.** The steps in `HOW_TO_PLAY.txt` are from knowledge, not from going through them.
- **People.** Every player was a bot. Nobody has judged whether it is fun, whether the difficulty is right, or how it sounds. I only measured that every sound plays and none is too loud.

## Worth knowing
- **It may be too easy on money.** The bots ended with far more coins than the rent needed. People will earn less, but if rent feels trivial, that is the first thing to adjust.
- **Nothing on your content list was cut**: 12 fish, 6 tools, 4 rods, 6 upgrades, 3 regions, 2 giants and the finale.
- Shifts are 7 minutes of orders, about 8 with shopping or a giant.
- Hosting uses the free public PeerJS server to introduce players. If it is down, nobody can join by code, but solo play still works.
- My choices are in `DECISIONS.md`. The work is saved in local git only; nothing was uploaded.
- Every test app, and the setting that kept your Mac awake, has been stopped.
