# DEAD AIR V3 — StepFun Integration Report

**Branch:** `integration/v3-environment`  
**Route:** `/?visual=relay`

## Integration result

V3 is integrated as the new playable Relay baseline. The integration used local assets and the explicitly labeled mock path; it did not perform new provider generation or live provider calls.

| Provider area | Credentials present | New generation/live call performed |
| --- | --- | --- |
| Tripo | No | No |
| fal | No | No |
| StepFun | No | No |

Mock mode is explicitly labeled. No mock output is presented as a live Tripo, fal, or StepFun response.

## Runtime provider boundaries

| Area | Implemented path | Authority / fallback |
| --- | --- | --- |
| Step 5 conversation | Server-side `Step5Provider` with strict JSON Schema validation, timeout, bounded retries, and request validation | Model output proposes actions only; the deterministic simulation accepts or rejects them before state mutation |
| StepAudio ASR | Server `/api/audio/asr` SSE adapter with WAV validation and per-session attribution | Adaptive client selection uses server ASR when diagnostics confirm support, otherwise browser recognition or text fallback |
| StepAudio TTS | Server `/api/audio/tts` and `/api/audio/tts/stream` adapters with per-survivor voice configuration | Generated audio plays through the radio Web Audio graph; browser speech is the explicit fallback |
| StepAudio generation | Server `/api/audio/generate` adapter | Disabled unless live mode and `AUDIO_ALLOW_GENERATION=1`; no generation request was made in this environment |
| Text fallback | Always-available transmission field | Remains usable when microphone, ASR, TTS, or provider credentials are unavailable |

API keys are read only from server environment variables. The browser receives diagnostics and public DTOs, never provider credentials or private character knowledge.

## Seated voice lifecycle fixes

- Release now waits for in-flight adaptive recognition initialization before starting the finalization timeout, preventing the first spoken transmission from being discarded on slow diagnostics.
- Initialization is bounded at 10 seconds and aborts cleanly if stalled.
- Diagnostics failure selects server ASR when browser recognition is unsupported, instead of selecting an unusable browser provider.
- Long browser-speech dialogue uses a bounded duration-based watchdog instead of cutting every line off at eight seconds.
- Pause, restart, channel changes, and session replacement cancel recognition, speech synthesis, and provider requests through generation/session checks.

## Asset evidence

The V3 registry records:

| Metric | Verified value |
| --- | ---: |
| External GLBs | 34 |
| Triangles | 773,527 |
| GLB bytes | 56,382,520 |
| Embedded images | 76 |
| Tripo provenance IDs | 22 |

Source of record: [ASSET_REGISTRY_V3.json](../ASSET_REGISTRY_V3.json).

The 22 provenance IDs are recorded metadata. The two newest assets were supplied pre-generated and integrated without regeneration; they are not evidence of live provider calls during this integration.

## Production handoff

The exact missing Tripo prompts are in [V3_ASSET_PIPELINE.md](V3_ASSET_PIPELINE.md). They remain production handoffs; they were not submitted and must not be described as completed asset generation.

Screenshots are stored in [docs/screenshots/v3/](screenshots/v3/).

## Verification evidence

| Check | Result |
| --- | --- |
| Unit tests | 221 pass |
| Typecheck | Pass |
| Build | Pass |
| `npm audit` | 0 vulnerabilities |
| Full Chromium E2E | 12/12 passed across V3 and legacy regression flows |
| Production smoke | Built app served on 4173/8787; Relay route started with zero browser errors |

The current browser result is recorded in [TEST_RESULTS_V3.md](TEST_RESULTS_V3.md). See [LIMITATIONS_V3.md](LIMITATIONS_V3.md) for remaining provider and hardware checks.

## Remaining provider work

Live Tripo, fal, and StepFun behavior remains unverified because credentials were absent. Any future live check must use safeguarded credentials and report its actual result separately from this mock-mode integration.
