# Progress
The game is now Overbite Bay, and it is finished. Skyhook Diner is at the git tag `skyhook-diner`.

To carry on:
- `npm test` runs the unit tests. `node tests/play.mjs <players> <minutes> <seed>` plays a whole game with robots and no graphics.
- Real-app tests, always through the guard and one at a time: `scripts/guard.sh run -- node tests/app/controls.mjs`. The others are `mouse.mjs`, `closing.mjs`, `limits.mjs [quality]`, `laps.mjs`, `crew.mjs`, `finale.mjs`, `online.mjs host`, `online.mjs join` and `soak.mjs 10`. Put `PACKED=1` in front to test `release/Overbite Bay.app`.
- To run an unpackaged build, unzip the cached `electron-v45.8.2-darwin-arm64.zip` from `.cache/electron` into `.tools/dev` with `ditto -xk`.
- `node scripts/build.mjs`, then `node scripts/package.mjs mac-arm64`, `mac-x64` or `windows`, one at a time, through `scripts/guard.sh run --`. Run `scripts/guard.sh check` after each.
- Hit boxes: `src/shared/reach.ts` holds the shape of every loose thing and the rule for reaching. `tests/reach.test.ts` checks them, and the hands.
- `DESIGN.md` says what the game is, `DECISIONS.md` why it is that way, `MORNING_REPORT.md` what was tested.

Next: play it with people on two networks, run it on a Windows PC, listen to the music by ear, then tune prices.
