# DEAD AIR M2.5 — Technical Decisions

## Decision 001 — Retain Three.js and the M2 backend

**Status:** Accepted

Three.js 0.186.1 already supports the required interior scale, PBR materials, dynamic lights, CanvasTexture displays, positional Web Audio, and browser deployment. The existing server owns Step 5, StepAudio, sessions, survivor state, and diagnostics. A Godot migration would discard working integrations without solving a scoped gameplay requirement.

## Decision 002 — Custom fixed-step capsule collision

**Status:** Accepted

The relay is a single-floor, no-jump environment. A 0.30 m radius capsule can be collision-tested as a swept circle against expanded static AABBs in XZ, with axis-separated sliding and fixed 60 Hz substeps. This avoids a physics-engine dependency while providing robust wall, corner, and doorway behavior.

## Decision 003 — Local Relay 04 power and scenario state

**Status:** Accepted

Relay 04 breakers, lamps, shutter, and telephone are physically local. Their state is deterministic and client-owned. Vesper generator power and survivor state remain server-authoritative. The client reports radio transmissions through the existing API and reconciles delayed responses against the current local sequence.

## Decision 004 — Event-driven horror authority

**Status:** Accepted

Environmental events are triggered only by validated local transitions: first radio exchange, relay trip, pump-entry threshold, breaker reset, return to radio, and optional bunk-room investigation. AI output cannot directly trigger horror events.

## Decision 005 — Procedural temporary assets

**Status:** Accepted

No paid image or 3D generation credits are consumed. Metric procedural geometry establishes scale, collision, interaction, lighting, and audio first. `ASSET_REGISTRY.json` identifies production replacements and preserves named interactive components.

## Decision 006 — Isolated `?visual=relay` route

**Status:** Accepted

The default workstation, `?visual=3d`, and `?audition=1` remain unchanged. The first-person slice is loaded lazily so existing routes do not pay its runtime cost.

## Decision 007 — Spatial audio with honest browser fallback

**Status:** Accepted

Generated StepAudio buffers and procedural radio bursts use positional Web Audio. Browser speech cannot be routed through Web Audio, so fallback dialogue uses distance-aware volume/captions and is explicitly reported as non-spatial.

## Decision 008 — Server-authoritative Channel 05 restoration event

**Status:** Accepted

Relay power and shutter state remain local, but Channel 05 is survivor-state authority. A validated `POST /api/session/:id/relay-event` event applies `power_restored` on the server, reveals Vale, and appends a system transmission. Sessions created with `relayEncounter: true` do not reveal Channel 05 merely because Mercer was contacted.

## Decision 009 — Static material batching and software-renderer fallback

**Status:** Accepted

Static geometry is merged by material while preserving interactive roots, the breaker handle, and shutter. This reduced the dressed scene from roughly 300 draw calls to 86. Detected software renderers use a 0.5 auto pixel ratio; Low uses 0.35. Hardware remains capped at 1.5. Software results are reported separately and are not treated as RTX 2070 evidence.

## Decision 010 — Widen doorways from real-input evidence

**Status:** Accepted

Low-FPS real-input replay exposed capsule margins that allowed ordinary overshoot to catch door jambs and the pump casing. The radio doorway, service entrance, and pump-east opening were widened, and the pump/bench positions were adjusted. Collision was not weakened and the 108 m² footprint was preserved.

## Decision 011 — Cancel stale telemetry on restart

**Status:** Accepted

Session polling now uses an AbortController. Restart aborts in-flight telemetry before deleting the old session, preventing stale-session 404s and false console failures.

## Decision 012 — One owner for each radio receive latch

**Status:** Accepted

`useGameSession` owns the `receiving` state for opening and AI dialogue. Scripted Relay dialogue uses the same `RadioAudio` instance but has its own local receive state. Before scripted speech starts, RelayStation calls the speech-only cancellation boundary so the opening audio playback and session latch are cleared without aborting an in-flight player transmission. Pause suspends speech and defers any response that arrives until resume. Channel changes and restarts use the stronger operation invalidation path that cancels both transmission and speech. This prevents superseded speech from leaving the radio UI locked, playing through pause, or silently dropping a player message.

## Decision 013 — Resolve ASR session identity at submission time

**Status:** Accepted

The push-to-talk provider is created once, before a session exists. Its session-ID and fallback callbacks therefore read a render-updated ref rather than capturing the initial `null` value. Server ASR and fallback attribution use the active session after power-on and restart without recreating recognition providers or resetting an in-flight recording.
