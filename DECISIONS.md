# Decisions

Made without asking, as requested.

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
