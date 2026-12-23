# Progress
Everything on the build list is done. See MORNING_REPORT.md for results and what is untested.

To carry on:
- `npm test` runs the unit tests. `node tests/play.mjs <players> <shifts> <seed>` and `node tests/giants.mjs 1 4` run the bots without graphics.
- `PACKED=1 scripts/guard.sh run -- node tests/app/two.mjs` (also `controls`, `finale`, `full`, `soak`) tests `release/Skyhook Diner.app`.
- To test an unpackaged build with `scripts/dev.sh tests/app/look.mjs`, first unzip the cached `electron-v45.8.2-darwin-arm64.zip` from `.cache/electron` into `.tools/dev` with `ditto -xk`. It was removed to save space.
- `node scripts/build.mjs`, then `node scripts/package.mjs mac-arm64`, `mac-x64` or `windows`, one at a time, through `scripts/guard.sh run --`.

Next: play it with people on two networks, run it on a Windows PC, then tune rent.
