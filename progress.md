Original prompt: Build a playable browser game prototype inspired by classic top-down Zelda-like adventure games using TypeScript, Phaser 3, Vite, HTML/CSS. Create "The Goblin Road" with player movement, melee combat, patrolling/chasing enemies, health, coins/hearts/key pickups, locked gate, objective HUD, sound hooks, title screen/stretch features if time allows, and a compact village-to-watchtower first level.

## 2026-06-04

- Started implementation as a self-contained game under `games/The-Goblin-Road/` to fit the static hub structure.
- Chosen approach: Phaser 3 + Vite + TypeScript with procedural sprites and map objects, so real assets can be swapped in later without changing gameplay systems.
- Implemented the first playable level, metadata draft entry, and thumbnail.
- Build passed after installing dependencies. In-app browser visual check rendered the level correctly; headless WebGL screenshots were black, so Phaser was switched to the Canvas renderer for more reliable automated screenshots.
- Verified with the develop-web-game Playwright client: title start, movement burst, attack input, state hook, and screenshot capture.
- Verified targeted mechanics in the browser: coin pickup, captain defeat, Sunstone Key spawn/collection, ruin gate opening, and watchtower victory message.
- Completed a larger polish pass: combat telegraphs, captain charge behavior, hit pause, stronger knockback, player invulnerability flashing, arena lock/unlock, proximity tutorial dialogue, mute control, richer ground detail, more props/pickups, restart-after-win, asset manifest, hub publishing metadata, Pages build workflow, and Playwright coverage.
- Verified after polish with `npm.cmd run build`, `node scripts/validate-site.mjs`, `npm.cmd run test:e2e`, and the develop-web-game Playwright client against the built static `dist/index.html`.
- TODO: Consider code-splitting Phaser or tuning Vite chunk warnings before the project grows much larger.
- Second improvement pass added stamina-driven dash, shield/block with stamina cost, enemy health bars, boss health bar, zone/location text, objective direction arrow, wider HUD, and test coverage for block behavior.
- Verified again with `npm.cmd run build:goblin-road`, `npm.cmd run validate`, `npm.cmd run test:e2e`, and a built-game screenshot/state check through the develop-web-game client.
- Integrated downloaded top-down RPG and Village Top Down assets into `games/The-Goblin-Road/public/external-assets`.
- Reworked the presentation toward a pixel-art 2.5D look: tiled grass/water, asset-based houses, bridge, cliffs, farms, trees, fences, darker vignette, bottom-origin depth layering, pixel rendering, and a portrait/hearts/stamina HUD.
- Verified after asset integration with `npm.cmd run build:goblin-road`, `npm.cmd run validate`, `npm.cmd run test:e2e`, and a built-game screenshot/state check.
- Added second level `DungeonScene`: The Sunken Watchtower, entered after the overworld watchtower.
- Dungeon includes 11 rooms/zones, scrolling camera, room graph, small keys, boss key, chests, locked doors, push-block pressure plate, flooded corridor slowdown, secret cracked wall, chapel ambush, boss room with Goblin Bellkeeper and summoned minions, final summit completion.
- Added Playwright coverage for overworld-to-dungeon transition and dungeon key/boss/completion progression.
- Completed a dungeon visual pass: stone floor tiling, room shadow bands, doorway frames, banners, rune circles, torches, cracked walls, rubble, barrels, shelves, water channels, spikes, statues, bell props, and clearer room-specific set dressing.
- Tuned dungeon camera/HUD framing so objective text remains readable while the larger 2.5D room layout stays visible.
- Verified the final pass with `npm.cmd run build:goblin-road`, `npm.cmd run validate`, `npm.cmd run test:e2e`, and an in-browser canvas screenshot/state check against the built static game.
- Added clearer Sunken Watchtower first-room guidance: objective/hint HUD text now explains that the Small Key is in the east Guard Room chest, visible room plaques point to the Guard Room and locked lower door, and the Guard Room hint updates after entry.
- Bumped the hub cache version so GitHub Pages iframe URLs refresh to the hint-enabled build.
- Fixed dungeon doorway usability: door triggers are now larger invisible activation zones separate from the visible door art, and room transitions include a short grace window so entering the Guard Room is reliable and fair.
- Improved stage-two dungeon readability: added current-room fog so the map no longer reads as an exposed grid, tightened door trigger depth/cooldowns, made the waterwheel puzzle readable, and made the blue plate solve the gate reliably by standing on it or pushing the crate onto it.
- Overall improvement roadmap pass: restored Shift dash and stamina in the dungeon, added a visited-room minimap, clarified Flooded Corridor objectives, removed the water-goblin ambush from that navigation room, and added test coverage for dungeon dash/Flooded Corridor guidance.
- Added another polish layer for the overall roadmap: dungeon enemies now show health bars after damage, sword hits knock enemies back, player damage has knockback plus short invulnerability, and room transitions show a room-title toast.
- Refinement after screenshot inspection: changed dungeon HUD to numeric HP and moved the room-entry toast below the persistent room title so stage-two feedback reads cleanly.
- Final visual tweak: room-entry toast now appears near the lower screen edge as an Entered cue, avoiding overlap with the room title and in-room signage.

## 2026-08-27 — Combat Lab export

- New prompt: "Export the PlayCanvas Combat Lab game so it is playable independently in the Game Hub."
- Generated PlayCanvas static download build `#48627` from the current `Ruined Keep Blockout` scene and downloaded the 29 MB build archive.
- Added the extracted standalone runtime under `games/Combat-Lab/`, a gameplay thumbnail, published Game Hub metadata, and a cache-version bump.
- Added a non-visual diagnostics hook and a Playwright integration test for the Game Hub iframe.
- Validated standalone rendering, pointer lock, movement, light attack, block, jump, two active enemies, and console output. The full 11-test Game Hub suite passes.

## 2026-12-21 — Coastal Dreams, Golden Road update

- Requested scope: upgrade the UI, driving, scenery, sound, mission and persistent home improvements. Test in the Game Hub and publish through Pages.
- Added a cinematic title, free roam, compact HUD, pause controls and road guidance. The SUV now has suspension, a chase camera, lights, collision response and local procedural audio.
- Dinner Before Sunset links the Santa Fe shops to Golden Road. A smooth delivery earns a bonus. Five saved $500 contributions improve the property and unlock the furnished home.
- Inspected game captures and verified keyboard driving, pause, map, dusk, delivery scoring, replay, saved balances, legacy saves, home unlocks, surf and sail in Chromium. Run tests/coastal-dreams.spec.ts for the two integrated Playwright scenarios.
- Corrected the shop driveway grade, GPS label, and duplicate reward text. The optional 61 MB close-up tree loads only near the tree in exterior view.
- Future testing: physical mobile controls are outside this keyboard/mouse release. Check close-up detail and GPU frame time on more devices.

## 2026-12-21 - Walk the block

- Goal from Brian: make the immediate neighborhood recognizable at eye level, using public data and original art without a photo walk.
- Added a direct Walk the block start with the driving HUD and map hidden. WASD walks, the mouse or Q and R turn, O brings back the controls, N toggles dusk and H returns to the SUV.
- Twelve neighboring houses use approximate local frontage and setback measurements from Encinitas. The grade uses a USGS 3DEP profile sampled every 5 m with 10 m side samples. See ASSET_CREDITS.md for sources. The playable bungalow remains fictional and supports all five improvements.
- Replaced repeating scenery in this stretch with original single-story facades, pitched roofs, utility drops, weathered pavement, driveways, fences, palms and planted yards. Colors, garden features, driveways and rear structures are artistic approximations.
- Verification covers eye height, hidden labels, walking, turning, dusk, switching back to third person, and entering the SUV through Game Hub. Existing scenarios cover the delivery, legacy saves and activity unlocks.
- Next visual check: compare familiar silhouettes and yard colors with resident feedback. No household images or Street View textures were imported.

## 2026-12-21 - Golden Road at street level

- Request from Brian: make Golden Road look more realistic and publish the upgrade.
- Retained the city's approximate frontages and USGS slopes. Added bark, branching trees and palms, low-water flower beds, timber grain, more utility and curb details, road wear and three parked car designs. Refined the SUV's lenses, body, mirrors, grille and wipers.
- Added cooler sky fill, warm afternoon light, tighter shadows, coastal haze, a porch light, and window reflections with separate interior and street layers. Reflections use a simplified projection of the block to avoid extra scene renders.
- Checked the menu, walk, front yard, opposite houses, dusk and return to driving at the Game Hub subpath. The new materials reuse local assets. Fences, plantings and individual house designs are illustrative.
- Future checks: compare the block with resident feedback and profile older GPUs.

## 2026-12-21 - Golden Road duplex walk

- Replaced the starter house with two stucco wings, two single garages off a shared drive, a side passage and dual entries. The exterior is an interpretation. Finishes and landscaping are illustrative.
- Retained all five home fund milestones. Paired mailboxes, porch lights, new plantings, shutters, cedar, paving and a shaded deck track the existing save. Either entrance can open the unlocked home.
- Walk the block starts in the same street view. Press V on foot near home in photo mode to cycle the front yard, drive, garage court, rear garden and street. N changes the light and O returns to normal play.
- Updated the 12 other central-block homes, trees, hedges and verges. Kept the existing roads, terrain, missions, sandbox and runtime assets.
- Verified new and upgraded views in daylight and at dusk. Added browser coverage for view cycling, walking into the garage wall and entering the unlocked home, alongside the delivery, reload, free roam and activity checks.

## 2026-12-21 - Corrected Golden Road location and Pacific Dirt

- Moved the duplex to the west frontage, with the front unit facing east and the shared drive on the south. Kept the authored garden, entry and collision geometry together and moved the camera stops, home checkpoint, postcard and return route. No new identifying labels.
- Added Pacific Dirt in the open space east of Nardo Road. From the menu choose Dirt jumps, or use the map to drive there. W accelerates, A and D steer, X resets the run and H returns home.
- A continuous terrain profile drives the dirt mesh and four tire contact points. The main jump, two return jumps, banked turns and clockwise gate sequence support repeat laps. Distance, suspension, dust and landed records respond to the run.
- Browser tests cover the west-side walk and unlocked front door, dinner delivery, prior saves, a complete lap with three landings, airborne exit prevention, map access, reset and persisted track records. Metadata and syntax validation also passed.

## 2026-12-21 - Coastal Dreams detail preview

- Rendered a silent 14-second loop and a still image from the Golden Road dusk camera. The Coastal Dreams detail page plays the loop without loading the game, with a pause control, a mobile layout and a still image for reduced motion or data saving.
- Verified playback and looping in Chromium and checked six screen sizes. Four browser tests cover play and pause, navigation, reduced motion, video failure and an unrelated game page. Metadata and script validation passed.

## 2026-12-21 - Pacific Dirt and the Coastal Dreams second pass

- Dirt jumps and Drive track start a fresh player in High Tide, the monster truck. K cycles vehicles while stopped at the gantry. U switches truck paint after a scored lap. Three clean landings and two breakaway stacks on one lap unlock Riptide. Y plays or skips the best jump. X retries and H returns to the SUV at home.
- Added the optional high line, bank refinements, individual records and gate comparisons, target debris, slow-motion playback, engine and landing audio, coastal scenery and touch driving. The player fills the available Game Hub viewport. The iframe sandbox and detail page preview are unchanged.
- Verified 18 Chromium and scoring tests, including the invalid infield record, 20-lap replay bounds, older saves and blocked storage, keyboard and two-finger controls, both trucks, story delivery, free roam, walking and preview. Reviewed day, dusk, airborne and replay captures. Touch tests use emulated hardware.
- See [the implementation roadmap](docs/pacific-dirt/ROADMAP.md) and [second pass](docs/pacific-dirt/SECOND-PASS.md). Future checks include device performance on physical phones and controller tuning.
