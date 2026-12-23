# Progress
Resume from the first unticked item. Run every heavy step through `scripts/guard.sh run -- <cmd>`.

- [x] 1. Guard, Electron shell, icon, packaging proven
- [x] Simulation, host/client netcode, bots, unit tests (`npm test`)
- [x] Drawing, sound, input, menus (`src/client`)
- [x] PeerJS transport and room codes (`src/net/peer.ts`)
- [x] App tests (`tests/app/*.mjs`; set `PACKED=1` to test the packaged app)
- [ ] 10-minute soak on the packaged app (`tests/app/soak.mjs`, log in `.test/soak.log`)
- [ ] Final packaging of all three zips, Mac signatures checked after unzipping
- [ ] MORNING_REPORT.md, then `scripts/guard.sh stop-all`

Handy: `scripts/dev.sh tests/app/look.mjs` builds and takes screenshots into `.test/shots`; `node tests/play.mjs <players> <shifts> <seed>`; `node tests/giants.mjs 1 4`
