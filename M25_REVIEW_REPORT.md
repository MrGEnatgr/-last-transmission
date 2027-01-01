# DEAD AIR M2.5 — Independent Review Report

**Review date:** 2027-01-01<br>
**Scope:** M2.5 first-person Relay 04 implementation and regression fixes<br>
**Method:** Read-only independent review of server authority, restart/synchronization, speech lifecycle, input locking, collision/interaction, and browser evidence.

## Findings addressed

### Server authority and session safety

- Relay restoration now rejects legacy sessions and completed incidents.
- Restart is atomic across server and local encounter state.
- Stale telemetry polling is aborted before restart.
- Channel 05 synchronization has bounded retries and an explicit retry state.

### Radio, speech, and input lifecycle

- Channel hotkeys respect the same receive/busy locks as the radio UI.
- Push-to-talk resets on pause.
- Canceled speech utterances cannot complete newer playback.
- Audio decode failures cannot permanently block the sequenced queue.
- Scripted Mercer speech clears the session receive latch before taking over the radio.
- Pause clears both session and local receive latches.
- Speech cancellation is separate from transmit cancellation, so pausing or scripted dialogue cannot silently abort an in-flight player message.
- Response speech that arrives while paused is deferred until resume.
- Server ASR and fallback reporting resolve the current session after power-on and restart.

### Collision, interaction, and rendering

- Shutter collision is removed only after the visual shutter clears the capsule.
- The storage-crate collider is represented by visible geometry.
- Emergency-fixture materials are disposed with the scene.
- Benchmark sampling resets when a shift starts or restarts.
- Real-input doorway margins were widened from evidence without weakening collision.

### Test quality

- Encounter tests wait for the radio lock to clear before selecting a promise.
- The pause test asserts `RX AUDIO` is active before pausing and verifies text fallback after resume.
- Hook tests prove speech cancellation preserves transmission and paused responses are deferred.
- Software-WebGL navigation uses real input and doorway-sized alignment bands rather than mutating controller state.

## Final verification

- `npm run typecheck`: passed.
- `npm test`: 192 tests passed across 49 files.
- `npm run build`: passed; existing lazy Three.js chunk-size warning remains.
- `npm audit --audit-level=moderate`: 0 vulnerabilities.
- `npx playwright test --workers=1`: all 9 Chromium flows passed.
- `ASSET_REGISTRY.json`: valid JSON.

## Remaining limitations

- Live Step 5 and StepAudio calls require funded credentials and were not run.
- RTX 2070 60 FPS and GPU-memory targets were not measured.
- Human fear response, motion comfort, and subtitle readability were not playtested.
- Breaker validity is client-authoritative for this single-player slice; the server is not cheat-resistant.
- Relay restoration is not yet represented in deterministic replay/incident-event timelines.
- Relay 04 art remains procedural temporary geometry pending production GLB/glTF replacement.
- M3 has not been started.
