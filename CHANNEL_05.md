# DEAD AIR M4 — Channel 05

**Branch:** `feature/m4-psychological-horror`  
**Endpoint:** `POST /api/session/:sessionId/entity`

## Identity

Channel 05 is the signal associated with Dr. Adrian Vale. It is not a physical survivor and has no body, location, inventory or ability to act on the station. It uses Vale's synthetic radio identity; it never clones or impersonates the player's voice.

## Knowledge boundary

The entity receives only:

- The latest player transcript.
- Up to eight actual operator phrases from the current session.
- Up to eight confirmed simulation events visible to Vale.

It cannot access information outside the game session, claim real-world knowledge, invent causes or witnesses, or reference information it could not plausibly have intercepted.

## Stages

1. **Contact:** calm acknowledgment of the carrier.
2. **Echo:** reflects a supplied operator phrase or answers with bounded uncertainty.
3. **Warning:** refers only to supplied confirmed events and applies narrative pressure.

The server derives the stage from authoritative state. The model must return the current stage exactly.

## Protocol

Request:

```json
{
  "transcript": "Who is this?",
  "requestId": "optional-id"
}
```

Response:

```json
{
  "response": {
    "dialogue": "You are still there.",
    "emotion": "calm",
    "intent": "acknowledge",
    "stage": "contact"
  },
  "provider": {
    "mode": "mock",
    "model": null,
    "label": "MOCK ADAPTER — NOT STEP 5"
  },
  "fallback": false,
  "state": { "...": "public game state" }
}
```

The endpoint is fixed to Channel 05; client-supplied channel selection is rejected. It returns `409` until the fifth signal is active. Entity output has no action, delta, memory or voice fields. Applying an exchange appends the dialogue and marks Vale answered; it cannot mutate power, health, trust, movement, doors or other simulation state.

## Client behavior

Channel 05 transmissions use the entity endpoint instead of the survivor endpoint. Responses play through the existing radio queue with Vale's synthetic voice and subtitles. Text-input players receive the same experience. Cancellation, restart and stale-session guards use the same operation tracker as survivor dialogue.

## Fallback

Provider failure or invalid output uses a deterministic, stage-appropriate response. The API and UI identify mock/fallback mode honestly. No live Step 5 or StepAudio result is claimed without credentials and a measured smoke test.
