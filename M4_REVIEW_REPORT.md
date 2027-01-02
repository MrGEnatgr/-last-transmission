# DEAD AIR M4 — Independent Review Report

**Date:** 2027-01-02
**Branch:** `feature/m4-psychological-horror`

## Review method

Three read-only specialist reviews were completed across:

1. Relay runtime, encounters, scene integration and accessibility.
2. Web Audio graph, procedural effects and lifecycle behavior.
3. Server/provider contracts, entity grounding, serialization privacy and client session races.

Findings were treated as regression risks and fixed before final verification. A final local correctness/security/performance review checked the remaining diff and test evidence.

## Critical and important findings fixed

### Relay runtime and scene

- Chair pivot matrix remained frozen after visual rotation.
- Third Knock produced an incorrect triplet/gate sequence.
- Pause did not freeze all scene/audio/visual timers.
- Horror events could continue after the ending.
- The operator log could be displaced by the eight-object inspection cap.
- Restored-power ignition used the wrong elapsed-time origin.
- Saved accessibility settings were not applied on first scene load.
- Horror evidence could be missed away from the workstation.
- Promise/branch consequences were recorded but not used by ending variation.
- Demo breaker encounter was unlikely to occur.
- Breathing continued through push-to-talk.
- Breaker footsteps were not listener-relative.
- The powerless-radio display exception was invisible.
- Ignoring a choice could corrupt the next encounter.
- Dialog focus allowed `Tab` to be captured.
- WebGL2 failure exposed a dead end.

### Audio

- High-frequency listener/panner updates scheduled unbounded AudioParam automation.
- Generated and browser speech could overlap.
- One-shot cues could stack without effective gating.

### Server, privacy and lifecycle

- Channel 05 could bypass the entity endpoint through legacy `/transmit`.
- Entity stage could become stale after simulation advancement.
- Entity dialogue could invent ungrounded events.
- Public DTO redaction also hid operator-visible encounter events.
- SSE upstream readers were not cancelled in `finally`.
- WAV duration accepted spoofed metadata and truncated data.
- StepAudio accepted empty or non-audio HTTP 200 responses.
- Step 5 retry usage omitted tokens from invalid attempts.
- Client polling could overwrite newer POST state.
- Stale sends could record narrative consequences.

## Regression tests added or updated

- Sanitized public encounter events remain visible while private events remain omitted.
- Pausable timer behavior and restart cleanup.
- Encounter choice timeout and behind-listener cue behavior.
- Promise/branch ending variations.
- Invalid provider response usage accounting.
- Entity grounding and legacy Channel 05 rejection.
- WAV metadata validation and invalid audio response rejection.
- Stale client response/speech handling.

## Final verification

- `npm test`: 346/346 passed across 75 files.
- `npm run typecheck`: passed.
- `npm run build`: passed with existing non-fatal warnings.
- `npm audit --omit=dev`: 0 vulnerabilities.
- Chromium E2E: 12/12 passed across bounded serial groups.
- `git diff --check`: passed.

## Residual limitations

- Live Step 5/StepAudio behavior is unverified without authorized credentials.
- RTX 2070 performance and GPU memory are unmeasured.
- Human fear, comprehension, motion comfort and subjective audio balance remain untested.
- The horror director is deterministic and bounded, not a learned model; its quality depends on authored signals and encounter design.

## Verdict

No known Critical or Important issue remains in the reviewed M4 diff. The branch is ready for the requested feature-branch delivery, with the environment-dependent limitations above stated explicitly.
