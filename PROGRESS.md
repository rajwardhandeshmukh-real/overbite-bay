# Progress
Resume from the first unticked item. Run every heavy step through `scripts/guard.sh run -- <cmd>`.

- [x] 1. Guard, Electron shell, icon, packaging proven (`node scripts/package.mjs mac-arm64`)
- [x] Simulation: all 12 fish, 6 tools, 4 rods, 6 upgrades, 3 regions, 2 giants + finale, orders, rent, tutorial (headless, `src/sim`, `src/shared`)
- [x] Host/client netcode over an interface, with in-memory links (`src/net`), bots (`src/bot`), tests (`npm test`)
- [ ] Drawing, sound, input, UI (`src/client`)
- [ ] PeerJS transport
- [ ] App tests (`tests/app/*.mjs`), screenshots, soak
- [ ] Final packaging, MORNING_REPORT.md

Handy: `node tests/play.mjs <players> <shifts> <seed> skip fx`, `node tests/giants.mjs 1 4`
