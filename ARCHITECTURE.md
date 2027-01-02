# DEAD AIR Architecture

## Scope

This document describes the M2 survival scenario and the V3 Relay integration on branch `integration/v3-environment`. M2 is a local, voice-first radio game with four independent survivors, a deterministic living-station simulation, a server-side Step 5 boundary, structured memory, relationships, outcomes, and clearly labeled mock fallbacks. V3 is the new playable Relay baseline at `/?visual=relay`; the earlier M2.5 procedural greybox is retained as legacy documentation, not as the V3 baseline.

## Runtime shape

```text
React workstation (client)
  | hold SPACE / text fallback
  v
Node HTTP API (server)
  | validates transcript + channel
  | builds bounded character context
  v
Step 5 adapter OR explicit mock adapter
  | strict JSON response
  v
Simulation action validator
  | executes only allowed actions
  v
Updated station state -> subtitles, map, telemetry, log
```

The browser never receives an API key. The server never trusts model output as authoritative state.

## V3 integration boundary

The V3 route shares the Relay URL with the earlier slice, so branch `integration/v3-environment` and the V3 reports identify the integrated baseline. The legacy M2/M2.5 documentation remains available for historical comparison.

| Area | V3 contract |
| --- | --- |
| Route | `/?visual=relay` |
| External assets | 34 GLBs, 773,527 triangles, 56,382,520 bytes |
| Embedded images | 76 |
| Provenance | 22 Tripo provenance IDs in `ASSET_REGISTRY_V3.json` |
| Seated controls | `E` sit/stand, hold `Space` transmit, mouse look, `F` flashlight, `Escape` pause |
| Circuit restoration | `MAIN` → `RADIO` → `HEAT` → `LIGHTS` |
| Lighting states | normal, unstable, brownout, blackout, emergency, restored |
| Final outcomes | `answer-vale`, `cut-carrier` |

The asset inventory is recorded in [ASSET_REGISTRY_V3.json](ASSET_REGISTRY_V3.json), and V3 captures are in [docs/screenshots/v3/](docs/screenshots/v3/). Exact missing Tripo prompts remain production handoffs in [docs/V3_ASSET_PIPELINE.md](docs/V3_ASSET_PIPELINE.md).

The original integration had no provider credentials. This follow-up integrated two user-supplied, pre-generated Tripo production assets without regeneration or live provider calls. StepFun mock mode remains explicitly labeled.

## Legacy M2/M2.5 boundary

The default workstation, `?visual=3d`, and `?audition=1` remain documented in [README.md](README.md). The earlier Relay 04 M2.5 slice used procedural temporary art and is described by [M25_IMPLEMENTATION.md](M25_IMPLEMENTATION.md), [M25_REVIEW_REPORT.md](M25_REVIEW_REPORT.md), and [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md). Those documents do not establish V3 E2E or V3 hardware performance.

V3 gameplay, demo, provider, performance, and limitation details are separated into:

- [GAMEPLAY_V3.md](docs/GAMEPLAY_V3.md)
- [STEPFUN_INTEGRATION_REPORT.md](docs/STEPFUN_INTEGRATION_REPORT.md)
- [PERFORMANCE_REPORT_V3.md](docs/PERFORMANCE_REPORT_V3.md)
- [DEMO_WALKTHROUGH_V3.md](docs/DEMO_WALKTHROUGH_V3.md)
- [LIMITATIONS_V3.md](docs/LIMITATIONS_V3.md)

## Modules

| Path | Responsibility |
| --- | --- |
| `shared/src/types.ts` | Cross-runtime contracts for sessions, survivors, rooms, dialogue, and actions. |
| `shared/src/schemas.ts` | Zod schemas for HTTP input and model output. |
| `shared/src/simulation/` | Pure deterministic facility graph, character systems, memory, relationships, survival, acts, endings, reports, and replay. |
| `server/src/ai/` | Prompt construction, Step 5 transport, mock adapter, retries, timeout, and response validation. |
| `server/src/session.ts` | In-memory session store and transmission orchestration. |
| `server/src/app.ts` | Small HTTP API with input validation and generic error responses. |
| `client/src/speech/` | Replaceable recognition and synthesis providers. |
| `client/src/audio/` | Web Audio ambience, radio clicks/static, receive ducking, and voice playback coordination. |
| `client/src/components/` | Diegetic workstation panels and SVG facility schematic. |

## State authority

`Simulation` is the only writer of game state. A model response may propose:

- `move` to a named room
- `wait`
- `restore_power`
- `open_door`
- `investigate`
- `upgrade_generator`
- `allocate_power`
- `treat`
- `shelter`
- `evacuate`

The simulation checks room existence, graph adjacency, door state, survivor status, movement, power capacity, medical readiness, shelter access, extraction state, and narrative permissions. Rejected actions produce a visible, deterministic result and never partially mutate state.

## Session lifetime

Sessions are in memory for the prototype. Restart creates a fresh session with the same session options and clears client audio/recognition state. No accounts, database, or persistence service are required for M2.

## Speech strategy

Recognition can use server StepAudio ASR or the Web Speech API and always exposes a text field. Synthesis can use server StepAudio TTS or browser speech. Web Audio supplies procedural station ambience, relay clicks, static, and receive ducking. Browser speech output cannot be routed through a Web Audio filter graph, so its radio treatment is layered texture plus per-character rate/pitch/volume.

## Security boundary

- API keys are read only from server environment variables.
- Transcripts are length-limited and validated with Zod.
- Model responses are schema-validated and business-validated.
- Errors returned to the client do not include provider payloads or secrets.
- The API is local-only by default and has a simple per-IP transmission limit.
- Per-session AI request limits, abort propagation, and request-id deduplication prevent duplicate or runaway model calls.
- Public state is serialized through a redacted DTO that removes private facts, raw emotions, relationships, structured memories, and replay.

## Verification

For V3, 221 unit tests pass, typecheck and build pass, `npm audit` reports 0 vulnerabilities, and the full Chromium E2E suite passed 12/12 across V3 and legacy regression flows.

The measured V3 software-WebGL results at 1920×1080 with a 672×378 internal buffer are 1.6 FPS / 257 calls / 607,711 triangles in the starting view, 5.2 FPS / 44 calls / 282,772 triangles in the fixture view, and 5.0 FPS / 58 calls / 274,834 triangles in the open-breaker view. Low, Medium, and High presets exist; High bloom and grain are disabled on the software renderer. RTX 2070 60 FPS is untested. See [PERFORMANCE_REPORT_V3.md](docs/PERFORMANCE_REPORT_V3.md).

Vitest covers simulation and server boundaries. The current Playwright result is recorded in [TEST_RESULTS_V3.md](docs/TEST_RESULTS_V3.md); legacy results remain documented in [M2_TEST_REPORT.md](M2_TEST_REPORT.md) and [M25_IMPLEMENTATION.md](M25_IMPLEMENTATION.md).
