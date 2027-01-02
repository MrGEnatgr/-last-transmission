# DEAD AIR M4 — Test Results

**Date:** 2027-01-02
**Branch:** `feature/m4-psychological-horror`
**Baseline:** `f6ba7a5`

## Automated unit/integration tests

```text
npm test
Test Files: 75 passed (75)
Tests:      346 passed (346)
```

Coverage includes director determinism, tension and cooldowns, encounter timelines, pausable timers, audio graph behavior, environmental dynamics, settings persistence, narrative consequences, demo progression, provider validation, entity grounding, public-state redaction and stale-session handling.

## Typecheck and production build

```text
npm run typecheck  -> passed
npm run build      -> passed
```

The build retains two non-fatal warnings:

- Zod dependency annotations that Rollup removes.
- The existing large Three.js chunk warning.

Neither warning indicates a failed build.

## Dependency audit

```text
npm audit --omit=dev
found 0 vulnerabilities
```

## Chromium end-to-end tests

All 12 cases passed serially across bounded groups:

| Group | Result |
| --- | --- |
| Workstation, M2 and supplied Tripo asset flows | 6/6 passed |
| Relay interaction and encounter recovery | 3/3 passed |
| V3 complete seated horror loop, 1920×1080 | passed |
| V3 complete seated horror loop, 1366×768 | passed |
| V3 seated 360 look, repeated seating, pause and graphics | passed |

The V3 file was split into individual runs because the combined command exceeded the 300-second tool window after its first long scenario had passed. Each V3 case then passed within its own bounded run.

## Production smoke

```text
npm start
GET  http://localhost:4173          -> 200
GET  http://127.0.0.1:8787/api/health -> 200
POST /api/session                    -> 201
```

The fresh session reported `MOCK ADAPTER — NOT STEP 5`, confirming the production server started successfully without presenting fallback mode as a live-provider result.

## Browser evidence

Updated captures are stored in [docs/screenshots/v3/](docs/screenshots/v3/), including:

- Starting position and full workstation.
- Seated view, rear view and overhead fixture.
- Closed/open breaker and flashlight blackout.
- Emergency lighting and restored power.
- Exterior window, airlock and final Channel 05 decision.

Both 1920×1080 and 1366×768 were exercised by real Playwright input.

## Performance evidence

See [PERFORMANCE_REPORT_M4.md](PERFORMANCE_REPORT_M4.md). Measurements used headless Chromium with ANGLE/SwiftShader software WebGL. They are functional evidence only and do not establish RTX 2070 performance.

## Not verified

- No live Step 5 or StepAudio request was made without authorized credentials.
- No RTX 2070 benchmark was available.
- No human blind playtest or subjective fear/motion-comfort assessment was performed.
