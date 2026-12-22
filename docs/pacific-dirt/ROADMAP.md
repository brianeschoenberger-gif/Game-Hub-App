# Pacific Dirt | Coastal Dreams swarm roadmap

**First playable goal** — Choose **Dirt jumps**, hit the main ramp in a monster truck, feel the suspension compress on landing, finish a clockwise lap and return to Golden Road with the SUV intact.

**Status** — Implemented. See [the second pass](./SECOND-PASS.md) for follow-up changes. The track already has a main jump, two return jumps, banked bends, timed laps and saved records. Build on that course. The feature choices and tuning targets below are proposed defaults. [tasks.json](./tasks.json) contains the assignments, file ownership, prerequisites and acceptance criteria.

## Three playable milestones

| Milestone | What the player gets | Four parallel assignments | Integration check |
| --- | --- | --- | --- |
| 1 · Monster truck | Oversized tires, visible suspension and a chase view that shows the landing | T1 entry and records · T2 physics · T3 truck art · T4 driving tests | G1 completes a lap in both vehicles |
| 2 · Stunt lap | A choice of easy or high jump, stronger banking, breakaway targets and a score to beat | S1 scoring and HUD · S2 course · S3 targets · S4 scoring tests | G2 reconciles points, collisions and saves |
| 3 · Replay and garage | A slow-motion highlight, an earned paint scheme and a second truck | R1 controls and integration · R2 replay · R3 garage · R4 regression tests | G3 verifies replay isolation and rewards |

Each milestone is a stopping point. Fix driving feel before increasing ramp height. Keep the higher line optional so the family SUV can still finish the course. Leave motorcycles, multiplayer, online leaderboards and destruction outside the track for later decisions.

## Start the swarm

**Original launch plan** — The lead takes T1 and dispatches T2, T3 and T4. Work from the same revision. The [initial published baseline](https://github.com/brianeschoenberger-gif/Game-Hub-App/commit/d337eba29e528e009192ef32decfa2a7c7f7fba2) was used for the integration. Compare working files with the intended base and preserve unrelated edits. The lead shares the profile values first so art and physics can use the same dimensions. In the meantime, the workers can build the rig interface, reproduce the record bug and capture the SUV baseline.

> Take task `<ID>` from `docs/pacific-dirt/tasks.json`. Read this roadmap and AGENTS.md. Check that all predecessors are done. Change only the files assigned to your task. Use the interfaces below. If you need another owner's file, send the owner the exact request. Report your task ID, files changed, tests and results, evidence, and remaining risks. Leave merging and publication to the lead.

1. **Claim** — The lead alone edits the queue. Move `todo` → `active` → `review` → `done`. An unresolvable dependency becomes `blocked` with the reason and next owner in `evidence`. Recheck dependent work when a prerequisite reopens.
2. **Work** — Keep one writer per file. Use local modules and relative URLs under `games/Coastal-Dreams/`. Use fixtures for unfinished neighbors. Send integration changes to the lead. Keep test captures under `output/` and out of runtime assets.
3. **Join continuously** — T1, S1 and R1 connect changes as they arrive. Share an early test build while all four assignments are still open. QA starts with fixtures and finishes on the combined build. G1, G2 and G3 verify that build. Record the revision and evidence before closing each card. At each G task, the lead runs the combined checks, updates `progress.md` and releases the next group only on success. Return failures to the file owner.
4. **Release** — A passed gate means ready for release. For an authorized publication, deploy the reviewed revision, verify the Pages and validation jobs and smoke-test the live menu, lap, reset and preview. If a gate fails, keep the previous playable revision and its saves available.

From the repository root, list the next eligible assignments in PowerShell.

```powershell
$tasks = (Get-Content -Raw docs/pacific-dirt/tasks.json | ConvertFrom-Json).tasks
$done = @($tasks | Where-Object status -eq 'done' | ForEach-Object { $_.id })
$tasks | Where-Object {
    $_.status -eq 'todo' -and @($_.after | Where-Object { $_ -notin $done }).Count -eq 0
} | Select-Object id, owner, title
```

## Gate 1 · Land the truck

**Entry and exit.** Start at `(328, 180)` facing north. **Dirt jumps** and the map's **Drive track** start a new player in the monster truck. Driving in from Nardo Road keeps the SUV. Offer **Change vehicle** when stopped at the gantry. A change restarts the run. X retries with the same vehicle. H returns home on foot with the SUV at the curb. End the truck session on non-track travel or a job. Never swap rigs midair or because one tire touched grass.

**Shared vehicle contract.** T1 owns profiles keyed by `suv` and `monster`. Use metres, seconds and radians, with x east, z south and y up. Agree on tire radius, half track, half wheelbase, spring travel, clearance, collision width and length, eye height, grip and speed. T3 exports `buildMonster(T, vehicle, mat, profile)` matching the existing `buildWagon` return values `body, wheels, lights, shade`. Each wheel supplies `hub, spinner, side, z`. T2 accepts a registry of builders and profiles in `createDriving`, exposing `setVehicle(id)`, `capturePose()` and `applyPose(pose)`. Keep one vehicle root and the same `state.jump` object. Preserve the SUV's rack, paint and lights.

**Physics and records.** Use `heightAt` once per contact. It already includes `trackRise`. Use the active profile for wheel spin, contact, collision, dust and camera clearance. Before `suspension()` clears a landing, emit one event with run and jump IDs, launch and landing positions, elapsed air time, distance, impact speed and body tilt relative to the landing slope. The session decides eligibility before changing any best. The current driver can set `jump.best` before the session rejects an off-course landing.

**Pass when** both vehicles can clear the main jump and return pair, steer through both banks, and cross gates 0 → 1 → 2 → 3 → 4 → finish. Preserve the existing test floors on the standard route. Require at least three landings, peak above 3 m, airtime above 1 s, best over 20 m and a lap strictly between 10 and 40 s. Check crawling, full throttle and boost, no airborne exit with E, no double touchdown and no off-course best after reload. Inspect tire contact, gantry clearance and camera framing by day and at dusk.

## Gate 2 · Make one lap worth repeating

**Course.** S2 supplies stable launch IDs `main`, `double-a`, `double-b` and two target anchors to S1 and S3. The two main approaches share one scoring ID. Share anchor coordinates before placing props. Target at least 0.5 m more peak `car.y` at matched entry speed and heading, measured in world space. Use the existing `trackRise` for mesh and wheel contact. Keep the higher route inside the timed corridor. S3 sweeps between consecutive poses, checks height and emits one `{runId, targetId, time, seed}` per stack. A jump over a stack is a miss. Keep breakaways separate from the static scenery and hard road blockers.

**Scoring proposal.** Start a lap on the northbound gantry crossing. Require active free driving, no job, tour or waypoint, and `abs(trackOffset) <= 10.1` throughout the lap. The infield also passes `onDirt`, so that check alone is insufficient. Track each jump from takeoff through touchdown. Count each forward launch zone once per lap. An invalid route discards provisional points. Practice still shows distance.

| Action | Proposed points |
| --- | ---: |
| Valid landing | 10 × whole metres + 5 × whole tenths of a second airborne |
| Clean landing | +100 if impact is at most 9 m/s and pitch and roll errors each stay within 12° |
| Break a fresh target | +50 each, maximum two per lap |

A clean 25 m jump lasting 1.4 s plus one target earns **470 points**. Display the breakdown on landing. Commit the score once at a valid finish and start the next lap at zero. The initial 6 m/s cutoff rejected ordinary full-throttle runs. The tested limit is 9 m/s.

**Pass when** the example awards exactly 470, both lines finish, and consecutive laps reset targets and points. Verify high misses, reverse crossings, shortcuts, repeated hits, pausing and X in midair. Store bests by vehicle, retaining the existing SUV records in `coastal-pacific-dirt-v1`. Save a valid event trace and an invalid one for the next group.

## Gate 3 · Relive a jump and earn the next ride

**First handoff.** R1 shares the new truck profile, pose fields and replay operations `capture`, `play`, `sample` and `stop`. Include time, position, orientation, body movement, wheel angles, lights and target state in the capture contract. Expose sample and debris counts to QA.

**Replay.** Offer **Watch best jump** after a valid lap. R2 keeps six seconds of timestamped poses and seeded hits in a rolling buffer plus one best clip. Capture after movement and target detection. Play at 0.35× using interpolation and the existing renderer. R1 handles replay before live input and before `state.time` or traffic advances. Use a separate playback clock. Restore the exact live pose, camera and target state on exit. Clear held controls and support skip, retry and home. Never run score or save logic from playback.

**Garage.** Award a sunset paint scheme for the first valid scored lap. Unlock a lighter short-course truck for three clean zones and both targets in one legal lap. Keep the original monster available immediately. Show the next requirement at the pits. R3 adds `recordDirt(result)` to the existing progression path in `gameplay.js`. The current `recordCourse` would count dirt as surfing. Validate IDs in `coastal-dreams-progress-v1`, preserve home funds and prior progress, and handle `coastal-progress-reset` without clearing preferences.

**Pass when** two replays and a skip leave position, speed, time, gates, hits, cash, score and saves unchanged. Each reward fires once. Prove both unlock conditions are achievable with normal controls. Reload, erase, blocked storage and older saves all work. After 20 laps and retries, clip and mesh counts stay bounded and live debris never exceeds 64 fragments.

## Common checks at every gate

- Run `npm.cmd run validate` and `npm.cmd run test:e2e -- tests/coastal-dreams.spec.ts tests/coastal-preview.spec.ts`. Include `tests/dirt-score.spec.ts` from G2 onward. Inspect browser errors and screenshots as well as assertions.
- Use `window.advanceTime(ms)` and `window.render_game_to_text()` in the embedded player. Extend `dirt` with vehicle ID, valid lap, landing ID, score, hits, replay state and unlock IDs as implemented. Compare render calls and frame times on the same hardware, camera and settings before and after each milestone.
- Check a clean save and an upgraded one. Retest dinner delivery, free roam, the west-side duplex walk, home upgrades, map travel, the SUV and the slow Game Hub preview. Inspect desktop and narrow layouts for readable controls.
- Check project-subpath imports and update changed game module query versions consistently, including nested imports. Preserve the iframe sandbox and keep unrelated hub metadata unchanged.

**Planning baseline · December 21, 2026.** Reviewed against main `d337eba`. Metadata and script validation passed. All eight existing Coastal Dreams and preview tests passed in Chromium with local project-subpath routing. This baseline predates the new acceptance tests.

The default Windows runner stalled during server shutdown after reporting eight passes. Both specs serve their own files. On this workstation the following rerun finished cleanly using the local test configuration under `output/`. That configuration is outside version control.

```powershell
node node_modules/@playwright/test/cli.js test tests/coastal-dreams.spec.ts tests/coastal-preview.spec.ts --config=output/golden/qa/playwright.config.cjs --reporter=list
```
