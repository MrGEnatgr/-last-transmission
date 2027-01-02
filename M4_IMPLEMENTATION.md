# DEAD AIR M4 — Implementation Report

**Branch:** `feature/m4-psychological-horror`
**Baseline:** `f6ba7a5` (`integration/v3-environment`)
**Implementation date:** 2027-01-02

## Scope and preservation

M4 extends the integrated V3 Relay station rather than replacing it. The implementation preserves:

- All 34 production GLBs and the supplied Tripo fixture/breaker assets.
- First-person movement, capsule collision, chair, radio, flashlight, breaker and four-circuit restoration.
- The six-act narrative, Channel 05, four survivors, both original ending IDs and all text/browser fallbacks.
- Server-authoritative survivor simulation, Step 5 structured-output contracts and StepAudio adapter boundaries.
- The default workstation, `?visual=3d`, `?audition=1`, legacy M2 flows and restart behavior.

No Relay V1/V2 rollback, primitive replacement of production assets, credential exposure, external generation spend, merge to `main` or force-push was performed.

## Delivered systems

| Area | Implementation |
| --- | --- |
| Performance | Rolling `PerformanceMonitor`, p50/p95/p99 and 1%-low metrics, physics/render timing, renderer stats, JSON export and repeatable benchmark script. |
| Horror direction | Deterministic seeded `HorrorDirector`, normalized tension, signal tracking, eligibility, cooldowns, recovery, repetition limits, pause and snapshot support. |
| Encounters | Ten interruptible timelines with spatial, narrative and dialogue prerequisites. |
| Audio | Ten-bus mixer, listener-relative spatialization, attenuation, occlusion, one-shot gating and authored procedural effects. |
| Environment | Electrical-state-responsive lighting, fixture instability, weather/antenna activity and sparse environmental event scheduling. |
| Survivor AI | Visibility-filtered memory, bounded knowledge sharing, server-validated actions and honest deterministic fallback. |
| Channel 05 | Dedicated entity endpoint, restricted context, contact/echo/warning stages and stale-stage protection. |
| Story | Six-act pacing and earned ending variations grounded in promises, evidence, contact, log discovery and look/refuse choices. |
| First-person/accessibility | Persisted sensitivity/FOV/graphics/motion/caption/audio settings, OS reduced-motion fallback, modal focus behavior and evidence subtitles away from the workstation. |
| Demo | Interactive 4–6 minute guide at `/?visual=relay&demo=1`, advancing only from real state changes. |

## Key files

- `client/src/relay/HorrorDirector.ts`
- `client/src/relay/HorrorSignalTracker.ts`
- `client/src/relay/HorrorEncounterRuntime.ts`
- `client/src/relay/EnvironmentalDynamics.ts`
- `client/src/relay/EnvironmentalEventScheduler.ts`
- `client/src/relay/PerformanceMonitor.ts`
- `client/src/relay/DemoDirector.ts`
- `client/src/relay/RelaySettings.ts`
- `client/src/relay/PausableTimers.ts`
- `client/src/relay/RelayStation.tsx`
- `client/src/relay/V3Scene.ts`
- `client/src/audio/RadioAudio.ts`
- `client/src/audio/ProceduralAudio.ts`
- `server/src/ai/entity.ts`
- `server/src/session.ts`
- `shared/src/serialization.ts`

## Behavioral safeguards

- The horror director selects encounters but cannot write authoritative simulation state.
- Critical objectives remain recoverable; encounters are interruptible and nonlethal.
- Pause freezes director, runtime, visual timers, environmental scheduling and relevant audio.
- Restart clears encounter history, cues, timers, consequences and demo progress.
- Channel 05 cannot use the legacy survivor transmission route.
- Public state redacts private character events and report entries while retaining sanitized operator-visible encounter events.
- Stale client responses cannot overwrite newer state or record unapplied narrative consequences.
- Provider and browser-speech fallbacks are visibly labeled.

## Documentation map

- [HORROR_DIRECTOR.md](HORROR_DIRECTOR.md)
- [HORROR_ENCOUNTERS.md](HORROR_ENCOUNTERS.md)
- [SPATIAL_AUDIO.md](SPATIAL_AUDIO.md)
- [AI_CHARACTER_BEHAVIOR.md](AI_CHARACTER_BEHAVIOR.md)
- [CHANNEL_05.md](CHANNEL_05.md)
- [STORY_AND_ENDINGS.md](STORY_AND_ENDINGS.md)
- [HACKATHON_DEMO_GUIDE.md](HACKATHON_DEMO_GUIDE.md)
- [PERFORMANCE_REPORT_M4.md](PERFORMANCE_REPORT_M4.md)
- [TEST_RESULTS_M4.md](TEST_RESULTS_M4.md)
- [PLAYTEST_REPORT_M4.md](PLAYTEST_REPORT_M4.md)
- [M4_REVIEW_REPORT.md](M4_REVIEW_REPORT.md)

## Remaining environment-dependent checks

- Live Step 5 and StepAudio calls with funded credentials.
- RTX 2070 frame pacing, GPU memory and 60 FPS validation.
- Human blind playtest for fear, comprehension, motion comfort and subjective mix balance.
