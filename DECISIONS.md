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
