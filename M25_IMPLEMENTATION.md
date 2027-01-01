# DEAD AIR M2.5 — Implementation

**Status:** Implemented; live-provider, target-hardware, and human playtest checks remain open<br>
**Route:** `?visual=relay`<br>
**Engine:** Existing Three.js 0.186.1 / WebGL2 stack<br>
**Server:** Existing M2 Node/Step 5/StepAudio backend

## Preservation audit

| Area | Decision | Reason |
|---|---|---|
| Default workstation | Preserve | Existing M2 game remains accessible and tested. |
| `?visual=3d` | Preserve | Experimental CRT greybox is independent of the new route. |
| `?audition=1` | Preserve | StepAudio voice workflow remains available. |
| M2 simulation | Preserve and extend only where required | Survivor state, memory, trust, AI, audio, and outcomes remain server-authoritative. |
| Three.js | Retain | Already installed, browser-native, and sufficient for the scoped interior. |
| Godot migration | Reject for M2.5 | No gameplay gap justifies discarding the working AI/audio/web stack within the hackathon scope. |
| Physics dependency | Do not add | A fixed-step capsule-versus-static-AABB controller is sufficient for a single-floor, no-jump experience. |
| Relay power | Local deterministic system | Relay 04 equipment is physically separate from Vesper's remote generator. |
| Horror events | Local validated state machine | AI may interpret dialogue but cannot arbitrarily trigger environmental events. |
| Assets | Procedural temporary geometry | No paid generation credits are consumed in this milestone. |

## Supplied-material validation

- Extracted `Dead-Air-M25.zip` without modifying the upload.
- Converted and inspected all five PDF pages.
- Relayed `relay.json` dimensions: 12 m east × 9 m south, 108 m² gross.
- Ran the supplied `check.py`: all standing points and both shutter states are reachable.
- Initial supplied-plan grid routes were 13.5 m closed and 13.1 m open.
- After real-input capsule-margin revisions, both shutter states use a 13.1 m service route.
- The shutter still changes sightline and collision state, but not required traversal distance.

## Module boundaries

New code lives under `client/src/relay/`:

- `layout.ts` — metric room, wall, furniture, prop, and navigation data.
- `collision.ts` — fixed-step capsule sweep/slide against static geometry.
- `PlayerController.ts` — fixed-step acceleration, capsule movement, look, and reduced-motion state.
- `input.ts` — named input actions, pointer lock, drag and keyboard fallback, and focus-loss recovery.
- `InteractionSystem.ts` — distance, first-hit line of sight, focus, and physical interaction state.
- `EncounterDirector.ts` — deterministic local power/encounter state machine.
- `SceneBuilder.ts` — architectural blockout and communications-room dressing.
- `Workstation.ts` — physical desk, radio, CRT, switches, and named interactive parts.
- `Displays.ts` — CanvasTexture screens for map, signal, scope, CCTV, and power.
- `../audio/RadioAudio.ts` — existing radio class extended with positional radio, room tone, equipment, footsteps, breathing, and horror buses.
- `RelayStation.tsx` — isolated React route, HUD, captions, pause, settings, and diagnostics.

The existing `useGameSession` and `usePushToTalk` hooks remain the radio/AI integration path.

## Definition of done for this slice

- Navigable six-room relay outpost at real player scale.
- Reliable first-person movement, turning, collision, interaction, flashlight, pause, and restart.
- Physical workstation connected to the existing radio session.
- Local power failure and restoration with visible/audible causality.
- Both reassurance and continue branches playable without provider dependency.
- Spatial radio and environmental audio with captions.
- Channel 05 reveal after restoration.
- Automated tests, real-input browser playthroughs, screenshots, and measured performance.
- Existing M2 routes and tests remain intact.

## Delivered evidence

- `npm test`: 192 tests passed across 49 files.
- `npm run typecheck`: passed.
- `npm run build`: passed; existing lazy Three.js chunk-size warning remains.
- All 9 Chromium Playwright flows passed sequentially, including legacy workstation, M2, voice audition, and `?visual=3d` regressions.
- Relay smoke E2E passed movement, flashlight, half-turn, pause/resume, blur recovery, and restart.
- Full first-encounter E2E passed at 1920×1080 and 1366×768 through promise, blackout, separation, breaker reset, return, and Channel 05 reveal.
- Real-input return-branch E2E passed.
- Captured and inspected the complete normal/failed/emergency/restored visual matrix at both target resolutions.
- Final software-WebGL profile: 86 draw calls, 24,418 triangles, 0.1 ms p95 physics, 5 FPS at 1920×1080 and 8 FPS at 1366×768 on SwiftShader.

## Current limitations

- No Concept D image file was attached beyond the written direction and PDF layout pages.
- Temporary procedural geometry is not final production art.
- Live Step 5/StepAudio verification still depends on server credentials.
- Human fear response and target RTX 2070 performance cannot be proven by headless tests.
- Browser speech fallback is distance-attenuated and captioned, but cannot be truly spatialized through Web Audio.
- The interaction framework reserves additional verbs, but rotate/pull/pick-up/open/close are not required player-facing instances in this slice.
- Breaker validity is client-authoritative for this single-player slice; the server rejects legacy/completed sessions but is not cheat-resistant.
- Relay restoration updates survivor flags and transmission history, but is not yet represented in deterministic replay/incident-event timelines.

## Final review regression fixes

- Scripted local Mercer speech now explicitly cancels the session-owned opening transmission before taking over the radio. This clears the session receive latch instead of leaving the workstation locked after browser speech ends.
- Encounter E2E now waits for the promise controls to unlock before clicking, so provider or speech latency cannot produce a false navigation failure.
- Software-WebGL navigation uses real-input alignment bands at wide doorway approaches rather than requiring exact coordinates that oscillate at 5 FPS. Collision geometry and player speed were not weakened.
- Pause now cancels speech through the session boundary, clearing both session and local receive latches; the smoke test resumes during opening speech and proves the workstation text fallback unlocks.
- Speech cancellation is tracked separately from transmit cancellation, so pausing or scripted dialogue cannot silently abort an in-flight player message. A hook regression test proves the transmit signal remains live and its result is applied.
- Response speech that arrives while paused is deferred until resume, preventing audio from playing behind the pause dialog or leaving the receive latch set.
- Push-to-talk now reads the current session ID through a render-updated ref, so server ASR and fallback attribution can resolve the active session after power-on and restart. Live provider calling remains unverified.
