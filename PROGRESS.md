# Progress
The game is now Overbite Bay, and it is finished. Skyhook Diner is at the git tag `skyhook-diner`.

To carry on:
- `npm test` runs the unit tests. `node tests/play.mjs <players> <minutes> <seed>` plays a whole game with robots and no graphics.
- Real-app tests, always through the guard and one at a time: `scripts/guard.sh run -- node tests/app/controls.mjs`. The others are `mouse.mjs`, `closing.mjs`, `limits.mjs [quality]`, `laps.mjs`, `crew.mjs`, `finale.mjs`, `online.mjs host`, `online.mjs join` and `soak.mjs 10`. Put `PACKED=1` in front to test `release/Overbite Bay.app`.
- To run an unpackaged build, unzip the cached `electron-v45.8.2-darwin-arm64.zip` from `.cache/electron` into `.tools/dev` with `ditto -xk`.
- `node scripts/build.mjs`, then `node scripts/package.mjs mac-arm64`, `mac-x64` or `windows`, one at a time, through `scripts/guard.sh run --`. Packaging does not build; it stops if the build is older than the source. Run `scripts/guard.sh check` after each.
- Hit boxes: `src/shared/reach.ts` holds the shape of every loose thing and the rule for reaching. `tests/reach.test.ts` checks them, and the hands.
- What is solid is in `src/shared/shapes.ts`, used by both the drawing and the physics. `tests/shapes.test.ts` and `tests/solid.test.ts` check it.
- `tests/drawn.test.ts` compares the giants' hit shapes with the drawing, and looks for hollow or inside-out models. `tests/app/screens.mjs` checks the menus, cards, key labels, controller and lettering in the real app, at the normal and the smallest window size.
- Kill bonuses: rules in `src/sim/tricks.ts`, list in `src/shared/content.ts`, badges in `src/client/combo.ts`. Hands: `src/client/gfx/motion.ts`. Slot machine: `src/shared/slots.ts` (odds and timing), `src/client/gfx/slot.ts` (movement), `molar.ts` (model), `casing.ts` (surfaces), `emblem.ts` (pictures). Light: `air()` in `src/client/gfx/mat.ts`, `bake()` in `stage.ts`. Pixel figures: `node scripts/make-font.mjs --pixel`.
- Ammunition: sizes and prices in `src/shared/content.ts` (`bag`, `box`, `cost`), what the shop hands over in `ammoOffer`, the bag in `p.spare`, the page in `src/client/ui.ts` (`ammo`). `tests/ammo.test.ts` counts every round, `tests/app/shop.mjs` goes shopping.
- Reloads: steps and times in `src/shared/reload.ts`, used by the host and by the drawing. Each weapon has its own files: the model in `src/client/gfx/make/`, handling and animation in `src/client/gfx/play/`, where the hands sit in `scripts/seats/`, engravings in `src/client/gfx/marks.ts`. Grips: `node scripts/bake-grips.ts`, after any change to a model or a seat. Which sound belongs to which step: `src/client/audio/mech.ts`. `tests/mech.test.ts` holds sound and picture together.
- Lunch Break: `src/client/lunch.ts` (what it does), `src/client/gfx/cooler.ts` and `wares.ts` (the dock and the things on it), `lunchbits.ts` (springs, and the rules of the secret). `tests/app/lunch.mjs` tries all of it. `tests/app/hands.mjs` tries water, reloads and the slot machine's timing. `tests/app/torture.mjs` walks in and out of the sea with every item while hammering every key, and looks at every picture.
- Materials: finishes and measured roughness in `src/client/gfx/steel.ts`, checked by `tests/measured.test.ts`. A finish that needs few programs is much quicker to draw; see `only`, `bare` and `grain`.
- `tests/app/contrast.mjs` measures that the hardware never glows and the slot machine does. `tests/look.test.ts` holds what the last review found about models: hollow barrels, friends' guns, prints, wet eyes.
- Memory: `tests/spare.test.ts` checks that nothing is kept twice (`pack`, `chipOnly`, `paint` and `Shelf` in `geo.ts`), `soak.mjs 10` looks every second and fails above 1.2 GB, `start.mjs` does the same for Continue on each island and for sailing, in a window as big as the screen allows. The engine's settings are in `src/main/main.ts` (`js-flags`). `scripts/guard.sh` holds my cap against the real cost, as Activity Monitor shows it. `tests/review.test.ts` holds what the reviews of 2.5.0 found about hands.
- `tests/app/lesson.mjs` plays the whole first lesson and job two with real keys.
- `DESIGN.md` says what the game is, `DECISIONS.md` why it is that way, `MORNING_REPORT.md` what was tested.

Next: play it with people on two networks, run it on a Windows PC, listen to the music by ear, then tune prices.
