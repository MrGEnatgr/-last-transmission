# DEAD AIR V3 — Automated Test Results

**Branch:** `integration/v3-environment`  
**Route:** `/?visual=relay`

## Verified local gates

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npm test` | 221 passed across 53 files |
| Typecheck | `npm run typecheck` | Passed for shared, server, and client |
| Production build | `npm run build` | Passed |
| Dependency audit | `npm audit --omit=dev` | 0 vulnerabilities |
| Asset registry | `npm run assets:registry` | 34 GLBs registered; deterministic output verified |
| Diff whitespace | `git diff --check` | Passed |
| Production smoke | `npm start` on 4173/8787 | Relay route started with zero browser errors; API reported explicit mock audio mode |

## Browser coverage

The V3 Playwright suite covers:

- Chair raycast, smooth seating, seated 360° look, repeated sit/stand, pause, and restart.
- Full six-act Relay loop at 1920×1080 and 1366×768.
- Promise choice, unstable/brownout/blackout/emergency/restored lighting.
- Flashlight operation and all four breaker switches in deterministic order.
- Airlock unlock/opening, exterior window, Channel 05, operator log, and final decision.
- Asset-load failure reporting without falling back to the greybox.
- Legacy M2 workstation, evacuation, voice audition, and Three.js regression flows.
- Supplied Tripo fixture/internals registry entries, provenance, visible cover attachment, and gameplay-node bindings.

Full Chromium E2E status: **12/12 passed**. The suite was run serially in three batches: 4 focused relay/asset flows, 3 V3 flows (including both required resolutions), and 5 M2/workstation regression flows.

## Captures

Actual rendered V3 gameplay captures are stored in [docs/screenshots/v3/](screenshots/v3/). The E2E capture route does not enable the benchmark overlay.

## Boundaries

- Two pre-generated Tripo assets were supplied and integrated without regeneration; no live provider calls were made.
- RTX 2070 performance is untested. The measured software-WebGL result is documented in [PERFORMANCE_REPORT_V3.md](PERFORMANCE_REPORT_V3.md).
