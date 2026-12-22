# Coastal Dreams | Second roadmap

**Implemented and tested.** All five assignments are complete in the integrated build. The first playthrough showed a flat, empty horizon past the track, a large header above a cramped play area and little feedback when a run improved. Fix those, then verify the whole trip from Golden Road to the track and back.

| ID | Owner and files | Player benefit | Acceptance |
| --- | --- | --- | --- |
| P1 | Environment · coastal-horizon.js | Layer distant vegetation, a coastal silhouette and local details through the west side of the course. Add movement to the sky over both the neighborhood and track. | Inspect street, launch and replay by day and dusk. Preserve the driving line, sightlines, terrain and collision geometry. |
| P2 | Sound · coastal-audio.js | Give each vehicle a distinct engine sound, let tire noise drop away in flight and accent landings and breakaway targets. | Mute and pause work. Replay never triggers a second impact. Audio remains local and optional. |
| P3 | Lead · play.html, player styling, scene.js, coastal.css and touch controls | Give the game more room in Game Hub. Support driving, turning, interaction, retry and replay with on-screen controls. | Check phone and desktop layouts. Hold throttle and steering together. Verify release, cancellation, menu and return. Preserve sandbox and other games. |
| P4 | Lead · dirt-session.js and race display | Show the next corner, checkpoint progress, target feedback and a comparison against the player's best lap. | Clear feedback on leaving the course. Compare matching splits only. Reset invalidates partial runs and replay leaves time frozen. |
| P5 | QA · browser tests and visual review | Retain all completed activities and avoid dead ends. | Verify touch input, replay exits, both trucks, old saves, dinner, walking, the preview and the published game. |

P1, P2 and P3 can start together after the truck integration. P4 follows P3. P5 starts with test design and finishes on the combined build. The lead owns the shared scene, import versions and release. Keep the keyboard controls and the quiet walk available.

## Verification

- P1 added two distant ridges, eucalyptus and scrub, a roadside barrier with open access, and animated gulls. Four extra scenery meshes. Inspected daytime, dusk and replay views.
- P2 verified three different engine pitches and silence for tire effects during flight using offline audio tests. Playback suppresses live audio.
- P3 verified simultaneous throttle and steering, cancellation, vehicle swap, retry, replay and return to Golden Road in Chromium touch emulation. Inspected portrait and landscape layouts. Physical phone performance remains unmeasured.
- P4 verified that all four intermediate gates compare against a previous best and none show a comparison before a first lap. Target and landing feedback are separate from the lap total.
- P5 passed all 18 tests on the combined game and hub. Publication checks are separate from the automated suite.
