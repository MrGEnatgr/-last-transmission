# DEAD AIR Development Log

## 2026-12-30

### Workspace inspection

- Inspected the selected workspace before editing.
- Workspace was empty and not inside a Git repository.
- No unrelated user files were present or modified.

### Architecture and research

- Selected TypeScript, React, Vite, Node HTTP, Zod, Vitest, and Playwright.
- Chose a shared deterministic simulation module so client and server use the same room graph and contracts.
- Verified official StepFun API documentation before implementing the adapter.
- Confirmed `step-5`, `POST https://api.stepfun.com/v1/chat/completions`, bearer authentication, and strict `json_schema` output.
- Kept all provider credentials server-side.

### M0 foundation

- Created npm workspaces for `shared`, `server`, and `client`.
- Added strict TypeScript configuration, Vitest, Playwright, environment example, and ignore rules.
- Added Zod contracts for transcripts, actions, AI responses, and provider metadata.
- Upgraded Vitest and Zod after the first audit reported vulnerabilities; final audit reports zero vulnerabilities.

### M1 simulation

- Implemented ten-room facility graph with valid connections and travel time.
- Added four living survivors and the deceased Adrian Vale signal definition.
- Implemented movement validation, sealed-door checks, generator restoration, temperature, emergency power, trust, stress, and bounded memory.
- Added deterministic transmission IDs and bounded transmission history.

### M1 server and AI

- Implemented the official Step 5 transport with strict structured output, timeout, retry, and response validation.
- Implemented a contextual mock adapter for local development.
- Mock mode is labeled `MOCK ADAPTER — NOT STEP 5` in the API and workstation.
- Added session creation, telemetry polling support, transmission, restart, rate limiting, and generic client errors.
- Scoped each AI request to the active character's facts, memories, location, reachable actions, and channel history.

### M1 client and presentation

- Implemented hold-SPACE push-to-talk, Web Speech recognition, browser speech synthesis, procedural Web Audio ambience, relay clicks, static, and receive ducking.
- Added text fallback through the same validated API path.
- Built the full workstation: channel rack, CRT schematic, telemetry, waveform, subtitles, transmission log, archive, boot sequence, and restart.
- Added the fifth-signal teaser and Vale archive reveal after first contact.
- Tuned layout for 1920×1080 and 1366×768.

### Verification

- `npm test`: 57 tests passed across 16 files.
- `npm run typecheck`: passed.
- `npm run build`: passed.
- `npm run test:e2e`: passed in Chromium.
- `npm audit`: 0 vulnerabilities at the time of the final dependency check.
- Captured screenshots at both target resolutions.
- `npm start`: production client returned HTTP 200, API health passed, and a fresh session payload contained no private character knowledge.

## 2026-12-31 — M1.5 audio ecosystem and visual feasibility

- Verified official StepAudio 3 and Step Plan documentation, including formal model IDs, endpoint paths, voices, formats, controls, pricing, and account restrictions.
- Added server-side StepAudio ASR Max, TTS, and Gen adapters with SSE support, timeouts, cancellation, latency tracking, spend guards, and fixed-dialogue caching.
- Added audio diagnostics, TTS binary/SSE routes, ASR upload, and guarded Gen route.
- Added PCM/WAV microphone capture and adaptive server/browser recognition selection.
- Added generated-audio playback through a Web Audio radio DSP chain with filtering, saturation, compression, signal-dependent static, clicks, ducking, and a serialized queue.
- Added configurable English voice assignments and a development audition route at `?audition=1`.
- Added environmental audio and visual asset manifests plus fal/Tripo production prompts without spending generation credits.
- Added a procedural Three.js greybox behind `?visual=3d`, using CSS3DRenderer to keep the React CRT interface crisp and interactive.
- Measured default workstation at 39 FPS and software-WebGL Three.js at 13 FPS in headless Chromium.
- Recommended retaining the default workstation and pursuing the 2.5D environmental direction before any Three.js migration.
- `npm test`: 84 tests passed across 25 files.
- `npm run test:e2e`: 3 Chromium flows passed.

### Independent M1.5 review fixes

- Fixed a critical PTT effect-cleanup bug that aborted recognition immediately after START.
- Added operation generation and abort handling across transmit, TTS, channel change, restart, and unmount.
- Extended provider timeouts through audio/SSE body consumption.
- Made truncated or aborted SSE streams fail closed and added CRLF parsing.
- Made streaming spend reservations cancellation-safe.
- Added PCM recorder and server recognition generation guards.
- Prevented stale adaptive STOP callbacks from cancelling newer sessions.
- Added a browser-recognition cooldown after server ASR failures.
- Derived ASR billing duration from WAV metadata and rejected mismatched client claims.
- Fixed cache keys, audio queue ordering, audition staleness, Three.js sample growth, and Gen request validation.
- Final `npm test`: 103 tests passed across 30 files.
- Final `npm run test:e2e`: 3 Chromium flows passed.
- Final production smoke: client HTTP 200, API healthy, audio diagnostics in mock mode with zero spend.
- Final independent verification review: no remaining Critical or Important findings.

### Independent review fixes

- Added a public state DTO so private character knowledge never reaches the browser.
- Fixed Laboratory B remaining sealed after power restoration.
- Serialized session operations and blocked stale commits after restart.
- Awaited delayed speech-recognition finalization after push-to-talk release.
- Added deterministic refusal dialogue, corrected memory, and visible UI feedback for rejected actions.
- Limited session/rate-limit memory growth and scoped rate limiting to transmissions.
- Mirrored runtime bounds in the Step 5 JSON Schema.
- Reset recognition and text state on restart.

### Decisions and limits

- Used Node's built-in HTTP server instead of adding a framework.
- Used browser speech synthesis for the first slice; its output cannot be routed through Web Audio filtering, so radio texture is layered around it.
- Did not live-call Step 5 because no API key was available.
- M2–M5 were outside the M0/M1 assignment; M2 is documented below.

## 2026-12-31 — M2 The Living Station

- Expanded the deterministic shared simulation into a four-survivor survival scenario while preserving the M0/M1 workstation, audio integrations, browser fallbacks, and flagged Three.js route.
- Added independent character definitions for Ward, Mercer, Park, and Sokolov, including objectives, motivations, risk tolerance, decision tendencies, injuries, exposure, private knowledge, and directional relationships.
- Added structured bounded memory with facts, beliefs, operator claims, witnessed events, learned information, secrets, promises, deception, and emotional memories.
- Added promise tracking, evidence-based contradiction, broken-promise consequences, suspected-deception memory, and trust/morale/stress changes.
- Added four power systems, generator capacity upgrades, medical treatment, shelter recovery, exposure, injuries, fatigue, autonomous movement, cooldown-bounded encounters, rescue countdown, extraction, and deterministic replay.
- Added flexible four-act progression, staggered channel acquisition, successful/partial/dead-air endings, and event-sourced incident reports.
- Added development demo defaults, validated session options, restart option preservation, and configurable demo speed/rescue query parameters.
- Expanded Step 5 strict schema and mock behavior for all M2 actions. Added contextual action generation for power, treatment, shelter, and evacuation.
- Added per-session AI/audio request, token, cost, latency, failure, and fallback diagnostics; configurable AI token rates; request limits; abort propagation; and request-id deduplication.
- Integrated M2 state into the existing workstation: carrier state, objectives, qualitative condition/activity, power allocation, rescue countdown, station events, diagnostics, extraction markers, and incident report dialog.
- Added live telemetry polling without background AI calls.
- Added a 100-seed deterministic playthrough suite covering all three endings plus repeatability checks.
- Added M2 Playwright coverage for each channel, simultaneous movement, encounter, power allocation, refusal, deterioration, successful evacuation, and failed evacuation.
- `npm test`: 161 tests passed across 39 files after independent-review regression tests.
- `npm run typecheck`: passed.
- `npm run build`: passed; existing lazy Three.js chunk-size warning remains.
- `npm run test:e2e`: 5 Chromium flows passed.
- Final production smoke: client HTTP 200, API health HTTP 200, and demo session HTTP 201 with accelerated deterministic defaults and honest mock metadata.
- `npm audit --audit-level=moderate`: 0 vulnerabilities.
- Captured and reviewed all required M2 screenshots at 1920×1080 and 1366×768, plus the Three.js route.
- No Step 5 key is configured in this environment, so no live model or StepAudio verification is claimed. Mock results are explicitly labeled and are not a substitute for live checks.

### Independent M2 review fixes

- Removed raw emotion and model intent from public survivor/transmission DTOs and UI output.
- Added fixed one-second simulation ticks with a fractional-time accumulator for polling-independent determinism.
- Blocked terminal-state mutations and added a deferred-provider rescue-deadline race test.
- Integrated promise fulfillment/breaking and investigation evidence into live contradiction and trust flows.
- Fixed Waveform microphone cleanup when permission resolves after unmount.
- Rate-limited session/transmission/audio route groups, required session attribution for TTS/ASR, and added per-session audio quotas and concurrency caps.
- Limited encounter sharing to facts, beliefs, witnessed events, and learned information.
- Surfaced audio provider, latency, cost, and fallback diagnostics in the workstation.

## 2026-12-31 — M2.5 First-Person Psychological Horror

- Inspected the supplied ZIP/PDF, rendered all five plan pages, validated standing points and routes, and investigated `awesome-gamedev-agent-skills` at commit `1963ef1e45628f2e7ade9acf23ef5f2cb09c0c74`.
- Created a 149-file recoverable pre-change checkpoint with SHA-256 manifest.
- Retained Three.js/WebGL2 and the M2 backend; rejected an unnecessary Godot migration.
- Added the isolated `?visual=relay` route without changing the default workstation, `?visual=3d`, or `?audition=1`.
- Implemented a 12 m × 9 m relay outpost with fixed-step capsule collision, pointer lock, drag/keyboard look, flashlight, pause/focus recovery, sensitivity, FOV, Reduced Motion, and render-scale controls.
- Built the communications room, physical workstation, dynamic CRT/scope/CCTV/power displays, layered Antarctic exterior, pump room, electrical room, bunks, storage, and sealed airlock with procedural temporary assets.
- Fixed interactive hierarchy and breaker-handle preservation before static material batching.
- Reduced the dressed scene from roughly 300 draw calls to 86 through static batching, raycast/display throttling, removal of window transmission, and software-renderer scaling.
- Integrated the existing M2 session, AI, and audio path with seated radio operation, PTT/text fallback, local Relay power, spatial radio attenuation/occlusion, equipment, footsteps, breathing, and horror buses.
- Added server-authoritative relay restoration and Channel 05 gating while keeping local Relay power client-owned.
- Implemented promise capture, blackout, separation call, physical breaker reset, shutter recovery, optional bunk telephone, return/continue branches, and fifth-channel reveal.
- Real-input replay exposed tight pump/service/radio doorway margins; widened those openings and adjusted pump/bench placement rather than weakening collision.
- Fixed stale telemetry 404s on restart with AbortController cancellation.
- Captured and inspected normal, failed, emergency, restored, workstation, and Channel 05 views at 1920×1080 and 1366×768.
- Final software-WebGL profile: 86 draw calls, 24,418 triangles, 0.1 ms p95 physics, 5 FPS at 1920×1080 and 8 FPS at 1366×768 on SwiftShader. No RTX 2070 performance claim is made.
- `npm test`: 192 tests passed across 49 files.
- `npm run typecheck`: passed.
- `npm run build`: passed; existing lazy Three.js chunk-size warning remains.
- `npm audit --audit-level=moderate`: 0 vulnerabilities.
- All 9 Chromium Playwright flows passed sequentially, including legacy workstation/M2/audition/Three.js regressions.
- Relay smoke, both full-resolution encounter runs, and the real-input return branch passed.
- Live Step 5/StepAudio, target-hardware profiling, and human fear/motion-comfort testing remain environment-dependent.

### Final M2.5 review fixes

- Guarded relay restoration events so legacy and completed sessions cannot be mutated.
- Made restart atomic across server and local encounter state, and aborted stale telemetry before restart.
- Added bounded Channel 05 synchronization retries with an explicit workstation retry state.
- Applied shared radio-lock checks to channel hotkeys and reset push-to-talk state on pause.
- Added speech generation/identity guards and audio decode-failure sequencing.
- Delayed shutter collision removal until the visual shutter is clear and made the storage-crate collider visible.
- Fixed scripted Mercer speech canceling the opening transmission without clearing the session receive latch.
- Routed pause speech cancellation through the session boundary and added a resume-during-speech workstation unlock regression.
- Separated speech cancellation from transmit cancellation so pause and scripted dialogue preserve in-flight player messages; added a hook regression test.
- Deferred response speech that arrives while paused until resume; added a regression test for that ordering.
- Fixed server ASR capturing a null session ID at first render; the provider now resolves the current session after power-on and restart. Live provider calling remains unverified.
- Updated real-input encounter tests to wait for radio unlock and use doorway-appropriate alignment bands under software WebGL.

Final verification on 2027-01-01: typecheck passed, 192 unit tests passed across 49 files, production build passed, dependency audit reported 0 vulnerabilities, and all 9 Chromium flows passed sequentially.

## 2027-01-02 — M4 Psychological Horror, Adaptive AI and Immersion

- Created `feature/m4-psychological-horror` from the verified V3 baseline `f6ba7a5` without merging to `main`.
- Preserved the 34 production GLBs, supplied Tripo assets, first-person controls, radio/breaker/circuit interactions, six-act structure, Channel 05, four survivors, both original endings and text/browser fallbacks.
- Added rolling performance instrumentation, renderer statistics, JSON benchmark export and a repeatable seven-view benchmark script.
- Implemented a centralized deterministic `HorrorDirector` with normalized tension, seeded variation, eligibility, cooldowns, recovery, repetition limits, pause and snapshot support.
- Added ten interruptible horror encounters, pausable visual/audio timers, listener-relative spatial cues and environmental event scheduling.
- Expanded the Web Audio mixer to ten buses with independent volume, attenuation, occlusion, dialogue ducking and one-shot gating.
- Hardened survivor memory visibility, server-authoritative actions, Channel 05 grounding, stale-stage handling and legacy endpoint rejection.
- Added earned ending variations based on promises, return/continue choices, power restoration, entity contact, operator-log discovery, contradictory evidence and look/refuse decisions.
- Persisted sensitivity, FOV, graphics, reduced-motion, head-bob, sway, flashing, subtitle, directional-caption and bus-volume settings.
- Added the interactive 4–6 minute hackathon guide at `/?visual=relay&demo=1`.
- Completed three independent read-only specialist reviews and fixed all identified Critical/Important findings.
- Final verification: 346 unit/integration tests passed across 75 files; typecheck and production build passed; dependency audit reported 0 vulnerabilities; all 12 Chromium E2E cases passed across bounded serial groups.
- Updated V3 gameplay captures at 1920×1080 and 1366×768.
- Live Step 5/StepAudio, RTX 2070 performance and human fear/motion-comfort testing remain environment-dependent and are not claimed.
