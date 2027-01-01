# DEAD AIR M2.5 — Playtest Report

**Date:** 2026-12-31–2027-01-01<br>
**Build:** Local Vite development server, mock AI/audio adapters explicitly labeled<br>
**Route:** `?visual=relay`

## Evidence classification

| Evidence type | Status |
|---|---|
| Automated unit/integration tests | Completed |
| Automated real-input browser playthroughs | Completed |
| Final sequential Chromium suite | 9/9 passed |
| Screenshot inspection | Completed at 1920×1080 and 1366×768 |
| Live Step 5 / StepAudio | Not run; no funded credentials available |
| Human playtest | Not run |
| Fear-response claim | Not made |

## Automated real-input journeys

### 1. Controller, pause, focus loss, restart

File: `tests/e2e/relay.spec.ts`

Verified:

- Route loads and WebGL scene initializes.
- `W` moves the capsule.
- `F` toggles flashlight.
- `Q` half-turns.
- `Esc` pauses while `RX AUDIO` is visibly active and resume restores input; the radio receive lock clears and the workstation text fallback is enabled after resume.
- A transmission that resolves after pause applies its state immediately but defers response speech until resume.
- Window blur clears held keys and pauses.
- Restart returns to the radio position, clears flashlight, resets local power, and starts a fresh server session.
- No console errors or failed resources after cancelling stale telemetry polling.

### 2. Complete first encounter — continue branch

File: `tests/e2e/relay-encounter.spec.ts`

Run through ordinary keyboard/mouse input at both 1920×1080 and 1366×768:

1. Begin shift and establish the M2 session.
2. Enter the workstation with `Tab`.
3. Wait for Mercer's request.
4. Choose `I WILL STAY ON THE RADIO`; the transmission goes through the existing server API and promise memory path.
5. Local Relay feed fails; radio remains on battery.
6. Leave the workstation and enter the service corridor.
7. Hear/read the separation call and continue to the electrical room.
8. Traverse the pump room and widened service doorway.
9. Acquire `Reset relay breaker` focus and press `E`.
10. Verify breaker animation, restored lighting, open shutter, server-authoritative Channel 05 availability, and return objective.
11. Return through the pump/corridor route.
12. Re-enter the workstation and verify Channel 05 is enabled.

Both resolution runs passed with no console errors.

### 3. Complete first encounter — return branch

File: `tests/e2e/relay-encounter.spec.ts`

Verified through real input at 1366×768:

1. Begin shift and enter the workstation.
2. Choose `SAY NOTHING`; no promise is recorded.
3. Wait for blackout.
4. Leave the workstation and enter the corridor.
5. Trigger the separation call.
6. Return to the radio before resetting the breaker.
7. Verify the director records the `returned` branch.

The unit suite additionally verifies that the returned branch can still reset the breaker and reach the Channel 05 reveal.

### 4. Provider-failure tolerance

File: `client/src/relay/EncounterDirector.test.ts`

Verified:

- A promise request that is not confirmed within eight seconds becomes `unconfirmed`.
- The countdown and blackout continue; the physical puzzle is not permanently blocked.
- No promise is marked as made without explicit successful confirmation.

This is an automated state-machine test, not a live provider outage test.

## Input and scenario observations

- Pointer lock, drag fallback, and keyboard look are implemented; pointer lock was used in the automated playthroughs.
- Movement uses fixed 60 Hz capsule collision with sliding. Doorway traversal required level-side margin fixes after real-input replay.
- Interaction uses first-hit raycasting with a 1.5 m reach; walls and furniture block activation.
- The seated workstation retains limited free look, supports PTT/text fallback, and can be exited with `E`.
- Restart cancels in-flight telemetry to prevent stale-session 404s.
- Push-to-talk resolves the current session ID after power-on and restart, so server ASR and fallback attribution are not tied to the initial unpowered render. This is unit-verified; live provider calling remains unverified.
- Scripted local speech cancels the session-owned opening transmission and clears its receive latch; the promise controls unlock after playback or watchdog completion.
- Radio audio uses a positional Web Audio path for generated/procedural sound. Browser speech fallback is distance-attenuated and captioned, but cannot be truly spatialized.

The final full suite passed sequentially. During low-FPS software-WebGL runs, exact-coordinate test alignment occasionally oscillated across doorway centerlines; the tests now use real-input alignment bands sized to the physical openings. This changed test navigation only, not collision, movement speed, or level geometry.

## Blind playtest protocol

Recruit one player per session. Do not explain the horror beat, breaker location, Channel 05, or controls beyond the on-screen prompts.

1. Start at 1920×1080 with headphones and Auto render scale.
2. Ask the player to think aloud only when confused; do not answer navigation questions.
3. Record time to first radio interaction, first promise decision, first corridor entry, breaker discovery, reset, and Channel 05 discovery.
4. Note every hesitation, wrong turn, missed focus prompt, unreadable subtitle, and moment the player feels safe or exposed.
5. After completion, ask:
   - When did you first consider leaving the workstation?
   - When did staying at the workstation become uncomfortable?
   - Did the radio feel like it came from the desk?
   - Did you believe the station was physically inhabited?
   - Which control or visual cue was unclear?
6. Repeat at 1366×768 and with Reduced Motion enabled.
7. Do not leading-question about fear. Record the player's own words and observable behavior.

## Remaining human checks

- Fear and tension response.
- Motion comfort and Reduced Motion adequacy.
- Subtitle reading speed during radio dialogue.
- Headphone mix balance and true spatial perception.
- Whether the widened service route preserves intended dread and navigation difficulty.
- Final production-art readability and detail density.
