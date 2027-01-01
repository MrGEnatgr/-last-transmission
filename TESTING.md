# DEAD AIR Testing

## Verification record

Last updated 2027-01-01. Rows without a separate date reflect the latest recorded run; earlier production-smoke evidence was captured on 2026-12-31.

| Check | Command | Result |
| --- | --- | --- |
| Unit and contract tests | `npm test` | 192 tests passed across 49 files |
| Typecheck | `npm run typecheck` | Passed for shared, server, and client |
| Production build | `npm run build` | Passed |
| Browser end-to-end | `npx playwright test --workers=1` | 9 Chromium flows passed |
| Dependency audit | `npm audit` | 0 vulnerabilities |
| Production launcher | `npm start` + HTTP checks | Client 200; API healthy; public session payload verified |
| Production audio diagnostics | `GET /api/audio/diagnostics` | Mock mode, formal model IDs, voices, limits, and zero spend reported correctly |

## M1.5 audio coverage

- StepAudio TTS request contract and binary response
- TTS SSE chunk parsing
- ASR Max SSE request contract and final transcript
- StepAudio Gen request contract
- Spend estimates and per-request/total guards
- Fixed-dialogue cache versus dynamic responses
- Provider diagnostics and latency summaries
- Mock audio labeling and unavailable ASR behavior
- Audio API routes and header sanitization
- WAV encoding and channel DSP profiles
- Adaptive browser/server recognition selection and startup race handling
- PTT recognition survives the `idle → recording` render
- Microphone startup/stop cancellation cannot trigger stale uploads
- Adaptive STOP cannot cancel a newer recognition session
- Server ASR failure opens a browser-recognition fallback cooldown
- ASR duration is derived from WAV data rather than trusted from the client
- Provider timeouts cover body consumption
- Truncated SSE streams fail closed
- CRLF SSE framing is accepted
- Early streaming cancellation settles spend reservations
- Generated audio queue preserves request order

## M1.5 visual benchmark

Headless Chromium, software WebGL, 1920×1080:

| Route | FPS | p95 |
| --- | ---: | ---: |
| Default workstation | 39 | 33.4 ms |
| Three.js optimized greybox | 13 | 89.7 ms |

The Three.js prototype is not recommended as the primary hackathon route until hardware-GPU testing is complete.

Final independent review: no remaining Critical or Important findings.

## M2 coverage

- Four independent character contexts and private channel isolation.
- Structured memory categories, metadata, bounds, retrieval, promises, deception, contradiction, and broken promises.
- Directional relationships and co-location-only knowledge spread.
- Power allocation, generator upgrades, medical treatment, shelter, exposure, injuries, fatigue, and loss.
- Autonomous movement, bounded encounters, rescue countdown, extraction, all three endings, incident reports, and replay.
- Session request limits, cancellation, duplicate prevention, and AI/audio diagnostics.
- 100 seeded playthroughs: 34 successful, 33 partial, 33 dead-air.
- Twelve repeat seed/strategy comparisons.
- Browser coverage for each channel, simultaneous movement, encounter, power allocation, refusal, deterioration, successful evacuation, and failed evacuation.
- Public DTO redaction of raw emotion and model intent.
- Fixed-step fractional-time accumulation and terminal-state transmission races.
- Live promise fulfillment/breaking and investigation-based deception contradiction.
- Waveform delayed-permission cleanup.
- Audio route rate limits, required session attribution, per-session quotas, and concurrency caps.
- Encounter allowlisting that excludes operator claims and private content.

See [M2_TEST_REPORT.md](M2_TEST_REPORT.md) for commands, timings, screenshots, and live-verification limits.

## M2.5 first-person coverage

- Metric layout navigation with the shutter open and closed.
- Capsule sweep/slide collision, controller acceleration, pitch clamp, and reset.
- Pointer-lock, drag, keyboard-look, pause, focus-loss, and stuck-key recovery.
- First-hit interaction range, occlusion, and interactive ancestry after batching.
- Static material batching while preserving animated and interactive subtrees.
- Encounter promise timeout, blackout, separation, return/continue, breaker restoration, and Channel 05 synchronization.
- Relay-event authority rejection for legacy and completed sessions.
- Speech cancellation identity guards and radio-audio decode failure sequencing.
- Pause during opening speech clears receive locks and restores workstation text fallback after resume.
- Speech cancellation preserves an in-flight transmit operation and applies its result.
- Response speech arriving while paused is deferred until resume.
- Server ASR and fallback reporting use the current session ID after power-on and restart.
- Real-input controller smoke, complete encounter at 1920×1080 and 1366×768, and return branch.
- Legacy workstation, M2, voice audition, and `?visual=3d` regressions in the same sequential Chromium run.

The final sequential Playwright run passed all 9 flows. Software-WebGL navigation tests use real keyboard input with doorway-sized alignment bands; they do not mutate controller state to force completion. Live Step 5/StepAudio, RTX 2070 performance, and human fear/motion-comfort checks remain unverified.

Independent M2.5 review findings were addressed and regression-tested, including receive-latch recovery, transmit-preserving speech cancellation, paused-response deferral, and current-session ASR identity.

## Automated coverage

### Shared contracts

- Empty and whitespace-only transcripts are rejected.
- Transcripts are trimmed and length-limited.
- Unknown channels are rejected.
- Movement actions require targets.
- Wait actions cannot target rooms.
- AI responses reject missing fields, extra fields, and impossible deltas.

### Simulation

- Mercer starts in Storage beside the Generator Room.
- Adjacent movement is accepted and completes after travel time.
- Non-adjacent movement is rejected without mutation.
- Sealed Laboratory B movement is rejected.
- Generator restoration requires Mercer to be in the Generator Room.
- Power restoration unlocks the lab seal.
- Temperature and emergency power change over time.
- Memory is bounded to 12 entries.
- Trust and stress are clamped.
- Transmission history is bounded to 80 entries.
- First contact introduces channel 05.
- Restart creates a clean session.

### Server AI boundary

- Step 5 request uses the official endpoint, model, bearer auth, and strict JSON Schema.
- Malformed JSON is rejected.
- 429 responses retry once.
- 401 responses do not retry and do not expose the key.
- Timeouts fail closed.
- Prompt context excludes other characters' private facts and channel history.
- Available actions are limited to reachable options.
- API rejects empty transcripts without adding log entries.
- Channel 05 is locked until the teaser appears.
- Restart returns a new session.
- Public session responses omit private facts, known facts, and memories.
- Laboratory B becomes enterable after its seal is released.
- Concurrent transmissions are serialized without losing updates.
- A session restarted during an AI request is not resurrected.
- Rate limiting applies to transmissions, not health or telemetry reads.

### Client

- Push-to-talk transitions from idle to recording to processing.
- Empty speech returns a useful fallback message.
- Receive state locks transmission.
- Provider errors recover without removing text fallback.
- Delayed final recognition results are awaited after SPACE release.
- Recognition finalization is bounded and idempotent.
- API client posts validated transcripts and surfaces server errors.
- Character voice profiles are distinct.
- Rejected simulation actions are visible in the radio console.

### Browser flow

The Playwright test verifies:

1. Boot screen and power-on.
2. Mock provider labeling.
3. Mercer opening subtitle.
4. Text transmission.
5. Validated movement and in-transit map route.
6. Channel 05 reveal.
7. Persistent memory response.
8. Adrian Vale archive record.
9. Restart clearing channel 05.
10. Layout at 1920×1080 and 1366×768.
11. No browser console errors.
12. Restart clears unsent text and recognition state.

## Manual checks still recommended

- Real microphone permission grant and denial in Chrome/Edge.
- Spoken phrase recognition latency with a physical microphone.
- Headphone and speaker mix balance.
- Genuine Step 5 call with a funded API key.
- Genuine StepAudio ASR/TTS/Gen calls with a funded StepFun key.
- Three.js performance on a hardware-GPU target machine.
- Longer human multi-survivor play and live Step 5/StepAudio verification with funded credentials.

## Screenshots

- [1920×1080 workstation](docs/screenshots/workstation-1920x1080.png)
- [1920×1080 transmission](docs/screenshots/transmission-1920x1080.png)
- [1366×768 workstation](docs/screenshots/workstation-1366x768.png)
