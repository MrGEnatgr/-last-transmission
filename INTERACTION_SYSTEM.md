# DEAD AIR M2.5 — Interaction System

**Implementation:** `client/src/relay/InteractionSystem.ts`, `RelayStation.tsx`, `Workstation.ts`, `props.ts`

## Framework

- Center-screen raycast from the active camera.
- Maximum distance: 1.5 m.
- First hit wins; walls, furniture, and equipment occlude interaction.
- Hit resolves to the nearest ancestor with `interactionId`.
- Focus text is exposed to the HUD and `data-focus` for accessible testing.
- Raycasts run at 10 Hz rather than every rendered frame.
- Static batching preserves interactive roots and animated subassemblies.

## Interaction vocabulary

The registry and metadata model reserve the following verbs:

`press`, `toggle`, `rotate`, `pull`, `hold`, `inspect`, `pick-up`, `open`, `close`, `operate`.

The M2.5 vertical slice physically implements or uses:

| Verb | Current example | Behavior |
|---|---|---|
| `operate` | Radio, keyboard | Enter seated workstation mode |
| `inspect` | CRT, scope, CCTV, logbook, photograph, pump, stores, airlock | Show focus/feedback; preserve text fallback |
| `press` | Breaker, cassette | Trigger deterministic local state or equipment sound |
| `toggle` | Desk lamp | Equipment feedback; lighting state remains power-authoritative |
| `hold` | Push-to-talk | Web Audio/API path with press/release cancellation and text fallback |

`rotate`, `pull`, `pick-up`, `open`, and `close` are supported by the production asset metadata plan but do not have required player-facing instances in this first-encounter slice. They are not claimed as completed gameplay verbs.

## State and causality

- Breaker interaction is rejected unless the local encounter is in `blackout` or `separation`.
- Breaker handle rotates before/with restoration feedback.
- Power restoration updates local lights, shutter collision, shutter animation, and server-authoritative Channel 05 availability.
- Shutter collision is removed only when open.
- Radio operation enters a smooth camera transition; movement and half-turn are suppressed until it finishes.
- Leaving the workstation restores the saved physical position and view.
- Optional telephone interaction produces local text/equipment feedback without advancing required progression.

## Audio and accessibility

- Equipment interactions use the independent equipment bus.
- Focus prompts are text-based and do not rely on color or sound alone.
- PTT has a visible hold control and a text fallback through the same validated API.
- Reduced Motion disables head bob; camera transitions remain short and non-shaking.
- Provider failure cannot permanently block the physical puzzle.

## Verification

- Unit tests prove nearest-visible selection, wall occlusion, distance limit, and interactive ancestry after batching.
- Real-input E2E proves workstation entry/exit, breaker focus, restoration, and both encounter branches.
- `data-focus` is asserted before breaker activation to prevent false-positive interaction tests.
