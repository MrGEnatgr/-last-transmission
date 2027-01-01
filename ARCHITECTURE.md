# DEAD AIR Architecture

## Scope

This document describes the M2 survival scenario: a local, voice-first radio game with four independent survivors, a deterministic living-station simulation, a server-side Step 5 boundary, structured memory, relationships, outcomes, and clearly labeled mock fallbacks.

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

Vitest covers simulation and server boundaries. Playwright covers boot, text transmission, movement, memory, and restart in a real browser. The production build must pass before delivery.
