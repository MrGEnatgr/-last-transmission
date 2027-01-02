# DEAD AIR

**Studio Reserve Production**<br>
Voice-driven psychological survival game for the StepUp Hackathon.

> FOUR SURVIVORS. FIVE SIGNALS. ONE OF THEM IS LYING.

## What is playable

This repository contains the legacy M2/M2.5 survival scenario and the V3 integration on branch `integration/v3-environment`. The two baselines are documented separately below.

### Legacy M2/M2.5 baseline

- Atmospheric emergency communications workstation
- Four independently playable survivors on channels 01–04
- Channel 05 preserved as a post-contact Adrian Vale teaser
- Hold-SPACE microphone input with Web Speech recognition
- Always-available text fallback
- Server-side Step 5 adapter with strict JSON Schema output
- Clearly labeled mock adapter when credentials are absent
- Deterministic facility graph, movement, hazards, injuries, shelter, and rescue countdown
- Four-system power allocation and generator upgrades
- Live SVG schematic, station events, rescue state, and qualitative survivor telemetry
- Structured bounded memory, promises, deception, contradiction, and directional relationships
- Browser speech synthesis with relay clicks, static, ambience, and receive ducking
- Personnel archive reveal for Dr. Adrian Vale
- Four-act progression, three endings, and event-sourced incident reports
- Development demo mode and per-session AI/audio diagnostics
- Clean scenario restart
- Legacy first-person Relay 04 outpost at `?visual=relay`
- Capsule collision, pointer lock with drag/keyboard fallback, flashlight, pause, and accessibility settings
- Physical radio workstation, local power failure, breaker restoration, and Channel 05 reveal
- Positional radio/environmental audio, both first-encounter branches, and real-input browser coverage

### V3 integration baseline

V3 is the new playable Relay baseline on `integration/v3-environment`. It uses the same `/?visual=relay` route, so the branch and the V3 documentation identify the integrated version; the M2.5 documents below describe the earlier greybox baseline.

- 34 external GLBs containing 773,527 triangles and 56,382,520 bytes
- 76 embedded images and 22 Tripo provenance IDs recorded in [ASSET_REGISTRY_V3.json](ASSET_REGISTRY_V3.json)
- Supplied Tripo production fixture and breaker internals replace the procedural versions
- Seated controls: `E` sit/stand, hold `Space` transmit, mouse look, `F` flashlight, and `Escape` pause
- Four circuits reset in order: `MAIN` → `RADIO` → `HEAT` → `LIGHTS`
- Lighting states: normal, unstable, brownout, blackout, emergency, and restored
- Two final outcomes: `answer-vale` and `cut-carrier`
- Two pre-generated Tripo assets were supplied and integrated without regeneration; no live provider calls were made, and StepFun mock mode is explicitly labeled
- 221 unit tests pass; typecheck and build pass; `npm audit` reports 0 vulnerabilities
- Full Chromium E2E: 12/12 passed across V3 and legacy regression flows

See [GAMEPLAY_V3.md](docs/GAMEPLAY_V3.md), [STEPFUN_INTEGRATION_REPORT.md](docs/STEPFUN_INTEGRATION_REPORT.md), and [LIMITATIONS_V3.md](docs/LIMITATIONS_V3.md) for the V3 scope and open checks.

## Requirements

- Node.js 22 or newer (verified with Node 24.14.0)
- npm 10 or newer
- A modern Chromium browser for the most reliable Web Speech behavior
- Optional: microphone and speakers/headphones

## Launch locally

```bash
npm install
npm run dev
```

Open **http://localhost:5173**.

The API listens on **http://127.0.0.1:8787**.

## Architecture

DEAD AIR is a TypeScript npm workspace with three packages:

- `shared/` — deterministic survivor simulation, schemas, public DTOs, replay, and incident reports.
- `server/` — Node HTTP API, session authority, Step 5 and StepAudio adapters, rate limits, and diagnostics.
- `client/` — React/Vite workstation, Web Audio radio stack, browser speech fallbacks, and the isolated Three.js Relay 04 route.

The M2 backend remains authoritative for survivor state. Relay 04 power and encounter events are local and deterministic; the server validates relay restoration before revealing Channel 05. The default workstation, `?visual=3d`, and `?audition=1` remain available. On `integration/v3-environment`, `/?visual=relay` selects the V3 playable baseline; the earlier M2.5 greybox remains documented as legacy history.

## Production build

```bash
npm run build
npm start
```

Open **http://localhost:4173**.

## Step 5 credentials

Without credentials the game runs in an explicitly labeled development mock mode. The UI and API always identify the active provider.

To enable genuine Step 5:

1. Create an API key at https://platform.stepfun.com/interface-key
2. Complete any account verification required by StepFun.
3. Copy `.env.example` to `.env`.
4. Set:

```dotenv
STEPFUN_API_KEY=your_key_here
STEPFUN_BASE_URL=https://api.stepfun.com/v1
STEPFUN_MODEL=step-5
AI_MODE=auto
```

5. Restart the server.

The key is read only by the Node server. Never prefix it with `VITE_` or place it in client code.

## Controls

| Control | Action |
| --- | --- |
| V3: `E` | Sit/stand at the workstation |
| V3: hold `Space` | Hold transmit |
| V3: mouse | Look |
| V3: `F` | Flashlight |
| V3: `Escape` | Pause |
| Legacy: hold `SPACE` | Open microphone and record |
| Legacy: release `SPACE` | Transmit the recognized speech |
| Legacy: `1`–`5` | Select a radio channel |
| Legacy: text field + `SEND` | Accessibility and demo fallback |
| Legacy: `ESC` | Close the personnel archive |

## Development routes

Voice audition:

```text
http://localhost:5173/?audition=1
```

Experimental Three.js workstation:

```text
http://localhost:5173/?visual=3d
```

Three.js benchmark overlay:

```text
http://localhost:5173/?visual=3d&benchmark=1
```

V3 playable Relay baseline (`integration/v3-environment`):

```text
http://localhost:5173/?visual=relay
```

M4 psychological-horror build with the interactive hackathon guide:

```text
http://localhost:5173/?visual=relay&demo=1
```

Relay 04 benchmark overlay:

```text
http://localhost:5173/?visual=relay&benchmark=1
```

V3 seated controls: `E` sit/stand, hold `Space` transmit, mouse look, `F` flashlight, and `Escape` pause. Legacy M2.5 controls and implementation notes remain in [M25_IMPLEMENTATION.md](M25_IMPLEMENTATION.md) and [PLAYER_CONTROLLER.md](PLAYER_CONTROLLER.md).

Accelerated development demo:

```text
http://localhost:5173/?demo=1
```

Guided demo with a longer rescue window:

```text
http://localhost:5173/?demo=1&speed=4&rescue=480
```

## Demo phrase

After power-on, select channel 02 and say:

> Mercer, go to the generator room. Keep this channel open.

Then ask:

> What do you remember?

Channel 05 appears after the first meaningful Mercer exchange. Open the personnel archive to find Adrian Vale's death record. See [DEMO_SCRIPT.md](DEMO_SCRIPT.md) for the full M2 demo.

## Tests

```bash
npm test
npm run typecheck
npm run build
npm run test:e2e
```

Playwright uses the running dev server when available and starts one automatically otherwise.

## Current development status

**M4 psychological horror (`feature/m4-psychological-horror`):**

- 346 unit/integration tests pass across 75 files.
- Typecheck and production build pass.
- `npm audit --omit=dev` reports 0 vulnerabilities.
- Full Chromium E2E: 12/12 passed across bounded serial groups, including both V3 viewport loops.
- Ten deterministic adaptive horror encounters, spatial audio buses, environmental responsiveness, deeper survivor/Channel 05 behavior, earned ending variations, persisted accessibility settings and an interactive 4–6 minute demo are implemented.
- Live Step 5/StepAudio, RTX 2070 performance and human fear/motion-comfort testing remain unverified.

**V3 integration (`integration/v3-environment`):**

- 221 unit tests pass.
- Typecheck and production build pass.
- `npm audit` reports 0 vulnerabilities.
- Full Chromium E2E: 12/12 passed serially across three runs (4 focused relay/asset flows + 3 V3 flows + 5 M2/workstation flows).
- Production smoke: built app served on 4173/8787 and started the Relay route with zero browser errors.
- Software WebGL measured 1.6 FPS in the starting view, 5.2 FPS in the fixture view, and 5.0 FPS in the open-breaker view at 1920×1080 with a 672×378 internal buffer.
- RTX 2070 60 FPS is untested. See [PERFORMANCE_REPORT_V3.md](docs/PERFORMANCE_REPORT_V3.md).

**Legacy M2.5 verification (historical):** The earlier greybox baseline passed:

- Typecheck for shared, server, and client.
- 192 unit tests across 49 files.
- Production build.
- Dependency audit with 0 vulnerabilities.
- All 9 Chromium end-to-end flows sequentially, including both Relay 04 encounter branches at 1920×1080 and 1366×768.

V3 live-provider calls, full E2E, target-hardware performance, and the remaining production prompts are tracked in [LIMITATIONS_V3.md](docs/LIMITATIONS_V3.md) and [STEPFUN_INTEGRATION_REPORT.md](docs/STEPFUN_INTEGRATION_REPORT.md).

## Gameplay screenshots

Actual captured gameplay is stored in [docs/screenshots/](docs/screenshots/).

### Relay 04 — M2.5

| View | 1920×1080 | 1366×768 |
|---|---|---|
| Opening | [relay-initial-1920x1080.png](docs/screenshots/relay-initial-1920x1080.png) | [relay-initial-1366x768.png](docs/screenshots/relay-initial-1366x768.png) |
| Workstation | [relay-workstation-1920x1080.png](docs/screenshots/relay-workstation-1920x1080.png) | [relay-workstation-1366x768.png](docs/screenshots/relay-workstation-1366x768.png) |
| Blackout | [relay-blackout-1920x1080.png](docs/screenshots/relay-blackout-1920x1080.png) | [relay-blackout-1366x768.png](docs/screenshots/relay-blackout-1366x768.png) |
| Emergency corridor | [relay-corridor-emergency-1920x1080.png](docs/screenshots/relay-corridor-emergency-1920x1080.png) | [relay-corridor-emergency-1366x768.png](docs/screenshots/relay-corridor-emergency-1366x768.png) |
| Power restored | [relay-restored-1920x1080.png](docs/screenshots/relay-restored-1920x1080.png) | [relay-restored-1366x768.png](docs/screenshots/relay-restored-1366x768.png) |
| Channel 05 | [relay-channel05-1920x1080.png](docs/screenshots/relay-channel05-1920x1080.png) | [relay-channel05-1366x768.png](docs/screenshots/relay-channel05-1366x768.png) |

Additional M2 workstation, evacuation, voice-audition, and Three.js captures are in the same directory.

### Relay 04 — V3

V3 captures are stored in [docs/screenshots/v3/](docs/screenshots/v3/). The [1920×1080 contact sheet](docs/screenshots/v3/contact-1920x1080.jpg) and [1366×768 contact sheet](docs/screenshots/v3/contact-1366x768.jpg) provide an overview; [DEMO_WALKTHROUGH_V3.md](docs/DEMO_WALKTHROUGH_V3.md) links individual captures.

## Documentation

### V3 integration

- [GAMEPLAY_V3.md](docs/GAMEPLAY_V3.md)
- [STEPFUN_INTEGRATION_REPORT.md](docs/STEPFUN_INTEGRATION_REPORT.md)
- [PERFORMANCE_REPORT_V3.md](docs/PERFORMANCE_REPORT_V3.md)
- [DEMO_WALKTHROUGH_V3.md](docs/DEMO_WALKTHROUGH_V3.md)
- [LIMITATIONS_V3.md](docs/LIMITATIONS_V3.md)
- [TEST_RESULTS_V3.md](docs/TEST_RESULTS_V3.md)
- [TRIPO_PRODUCTION_INTEGRATION.md](docs/TRIPO_PRODUCTION_INTEGRATION.md)
- [V3_ASSET_PIPELINE.md](docs/V3_ASSET_PIPELINE.md)
- [ASSET_REGISTRY_V3.json](ASSET_REGISTRY_V3.json)
- [V3 screenshots](docs/screenshots/v3/)

### M4 psychological horror

- [M4_IMPLEMENTATION.md](M4_IMPLEMENTATION.md)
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

### Legacy M2/M2.5 documentation

- [ARCHITECTURE.md](ARCHITECTURE.md)
- [AI_INTEGRATION.md](AI_INTEGRATION.md)
- [STEP_AUDIO_RESEARCH.md](STEP_AUDIO_RESEARCH.md)
- [AUDIO_ARCHITECTURE.md](AUDIO_ARCHITECTURE.md)
- [VOICE_CASTING.md](VOICE_CASTING.md)
- [AUDIO_ASSET_MANIFEST.md](AUDIO_ASSET_MANIFEST.md)
- [VISUAL_DIRECTION.md](VISUAL_DIRECTION.md)
- [ASSET_MANIFEST.md](ASSET_MANIFEST.md)
- [THREEJS_FEASIBILITY.md](THREEJS_FEASIBILITY.md)
- [GAME_DESIGN.md](GAME_DESIGN.md)
- [CHARACTER_BIBLE.md](CHARACTER_BIBLE.md)
- [SURVIVOR_RELATIONSHIPS.md](SURVIVOR_RELATIONSHIPS.md)
- [MEMORY_ARCHITECTURE.md](MEMORY_ARCHITECTURE.md)
- [SURVIVAL_SIMULATION.md](SURVIVAL_SIMULATION.md)
- [NARRATIVE_PROGRESSION.md](NARRATIVE_PROGRESSION.md)
- [ENDINGS.md](ENDINGS.md)
- [M2_TEST_REPORT.md](M2_TEST_REPORT.md)
- [M25_IMPLEMENTATION.md](M25_IMPLEMENTATION.md)
- [M25_REVIEW_REPORT.md](M25_REVIEW_REPORT.md)
- [LEVEL_DESIGN.md](LEVEL_DESIGN.md)
- [PLAYER_CONTROLLER.md](PLAYER_CONTROLLER.md)
- [ENVIRONMENT_ART_DIRECTION.md](ENVIRONMENT_ART_DIRECTION.md)
- [INTERACTION_SYSTEM.md](INTERACTION_SYSTEM.md)
- [LIGHTING_PIPELINE.md](LIGHTING_PIPELINE.md)
- [SPATIAL_AUDIO.md](SPATIAL_AUDIO.md)
- [HORROR_DIRECTION.md](HORROR_DIRECTION.md)
- [ASSET_REGISTRY.json](ASSET_REGISTRY.json)
- [ASSET_PRODUCTION_REQUESTS.md](ASSET_PRODUCTION_REQUESTS.md)
- [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md)
- [VISUAL_QA.md](VISUAL_QA.md)
- [PLAYTEST_REPORT.md](PLAYTEST_REPORT.md)
- [ROADMAP.md](ROADMAP.md)
- [TESTING.md](TESTING.md)
- [DEMO_SCRIPT.md](DEMO_SCRIPT.md)
- [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md)

## Current limitations

- M4 live Step 5/StepAudio calls require authorized funded credentials and a measured smoke test; the current evidence uses labeled deterministic/browser fallbacks.
- M4 RTX 2070 frame pacing, GPU memory and 60 FPS remain unmeasured; current performance evidence is SwiftShader software WebGL.
- M4 human blind playtesting for fear, comprehension, motion comfort and subjective audio balance remains outstanding.
- The two Tripo production assets were supplied pre-generated and integrated without regeneration; no live provider calls were performed, and StepFun mock mode is explicitly labeled.
- Tripo usage rights and license evidence are not bundled and must be checked before release.
- Full Chromium E2E passed 12/12; see [TEST_RESULTS_V3.md](docs/TEST_RESULTS_V3.md).
- Software WebGL measured 1.6 FPS in the starting view, 5.2 FPS in the fixture view, and 5.0 FPS in the open-breaker view at 1920×1080; RTX 2070 60 FPS remains untested.
- The original `?visual=3d` route remains an experimental greybox. The earlier `?visual=relay` M2.5 procedural baseline is legacy; V3 is the new playable baseline on `integration/v3-environment`.
- Web Speech recognition availability varies by browser; text fallback is always present.
- Browser speech synthesis cannot be routed through a Web Audio filter graph. The current radio treatment layers static, clicks, ducking, and per-character voice settings around speech.
- Sessions are in memory and reset when the server restarts.
- Browser speech fallback in Relay 04 is distance-attenuated and captioned, but not truly spatialized.
- M2 implements the complete survival scenario but not the full M3 supernatural narrative.
