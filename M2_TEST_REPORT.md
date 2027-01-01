# DEAD AIR M2 — Test Report

**Date:** 2026-12-31<br>
**Milestone:** M2 — The Living Station<br>
**Result:** Implementation and deterministic verification passed. Live Step 5 / StepAudio verification remains outstanding because no server API key is configured in this environment.

## Automated tests

| Command | Result |
|---|---|
| `npm test` | **161 tests passed across 39 files** |
| `npm run typecheck` | **Passed** for shared, server, and client |
| `npm run build` | **Passed** for shared, server, and client |
| `npm run test:e2e` | **5 Playwright tests passed** |
| `npm audit --audit-level=moderate` | **0 vulnerabilities** |
| Production smoke | Client HTTP 200; API health HTTP 200; demo session HTTP 201 with mock provider and accelerated defaults |

The production build retains the existing Three.js chunk-size warning: the lazy `?visual=3d` bundle is approximately 549 kB minified. The default workstation bundle remains approximately 378 kB minified.

## Seeded deterministic playthroughs

`shared/test/seeded-playthroughs.test.ts` runs **100 seeded simulations without live API calls**:

| Ending | Runs |
|---|---:|
| Successful | 34 |
| Partial | 33 |
| Dead air | 33 |

The test verifies:

- Every run reaches its intended ending and generates a matching incident report.
- Every run emits a terminal `ending` event.
- Replay, event, and structured-memory bounds hold.
- Health, stress, fear, fatigue, morale, temperature, and power remain finite.
- No survivor is left in an unresolved movement state at the end of a run.
- A successful shelter-to-extraction policy converges for every tested seed.

Twelve additional seed/strategy pairs were run twice and produced identical outcome snapshots, including event text, survivor outcomes, RNG state, and rescue time.

## Browser verification

Playwright verified the default workstation, the development voice audition, and the flagged Three.js workstation. The M2 demo flow additionally verified:

- Channels 01–04 acquire carriers and remain independently selectable.
- Multiple survivors can move simultaneously.
- A deterministic co-location encounter appears in station events.
- Generator restoration, capacity upgrade, and medical power allocation update the UI.
- Impossible movement produces an in-character refusal.
- Station temperature and rescue countdown deteriorate over time.
- All four survivors can evacuate and produce a successful incident report.
- An untouched session reaches a dead-air incident report.

Observed M2 demo timings:

| Flow | Wall time |
|---|---:|
| Scripted successful evacuation (`speed=6`, `rescue=600`) | Approximately 96 s |
| Failed evacuation (`speed=20`, `rescue=30`) | 3.2 s |
| Default demo configuration (`speed=8`, `rescue=240`) | Approximately 30 s if idle |

All demo runs remain labeled `MOCK ADAPTER — NOT STEP 5`; mock responses are never presented as live AI.

## Screenshots

Generated under `test-results/screenshots/`:

- `m2-channel-01.png`
- `m2-channel-02.png`
- `m2-channel-03.png`
- `m2-channel-04.png`
- `m2-multiple-moving.png`
- `m2-deterioration.png`
- `m2-encounter.png`
- `m2-power-allocation.png`
- `m2-refusal.png`
- `m2-successful-evacuation.png`
- `m2-failed-evacuation.png`
- `workstation-1920x1080.png`
- `workstation-1366x768.png`
- `threejs-1920x1080.png`
- `threejs-1366x768.png`
- `voice-audition.png`

Visual review covered 1920×1080 and 1366×768 workstation layouts and the Three.js CRT route. No console errors or page errors were observed in the passing Playwright flows.

## Live verification status

The environment check reported:

```json
{"step5KeyConfigured":false,"aiMode":"auto","audioMode":"auto"}
```

Therefore:

- No live Step 5 request was made.
- No live StepAudio ASR/TTS request was made.
- Mock adapter tests prove deterministic integration behavior only.
- They do **not** prove live model schema compliance, live voice quality, live latency, or live provider billing.

Live verification must be repeated with server-side credentials before release. The mock evidence in this report is not a substitute for that check.

## Coverage summary

M2 verification includes character privacy, bounded structured memory, promises and contradictions, asymmetric relationships, emotional variables, four-system power allocation, generator upgrades, exposure and injuries, treatment, shelter recovery, autonomous movement, encounters, act progression, rescue/extraction, all three endings, incident reports, replay, demo defaults, session request limits, cancellation, request deduplication, AI/audio usage diagnostics, public-state redaction, default UI, and Three.js UI preservation.

## Independent review and fixes

An independent read-only review found no Critical issues and eight Important issues. All eight were addressed before final verification:

1. Removed raw survivor emotion and transmission intent from public state and UI output.
2. Added a fractional-time accumulator so simulation rules run only on fixed one-second ticks.
3. Blocked transmissions before and after terminal states, including a provider-deadline race test.
4. Integrated promise keeping/breaking and investigation-based deception contradiction into live simulation flows.
5. Added Waveform microphone cancellation cleanup for delayed permissions.
6. Rate-limited expensive routes, required session attribution for TTS/ASR, and added per-session audio quotas and concurrency caps.
7. Restricted encounter sharing to an explicit shareable-memory allowlist.
8. Exposed active audio provider, latency, cost, and fallback diagnostics in the workstation.

Final independent review status: **no remaining Critical or Important findings after the fix pass**.

## Explicit non-goals

- No full M3 supernatural narrative was implemented.
- No major visual redesign was performed.
- No fal or Tripo credits were spent.
- No live provider result is claimed.
