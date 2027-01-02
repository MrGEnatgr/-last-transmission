# DEAD AIR V3 — Gameplay

**Branch:** `integration/v3-environment`  
**Route:** `/?visual=relay`  
**Status:** New playable baseline with supplied Tripo production fixture and breaker internals; full Chromium E2E passed 12/12.

## Baseline identity

V3 is the current Relay baseline on `integration/v3-environment`. It uses external GLB art and is documented separately from the earlier M2.5 procedural greybox. The route URL is shared, so the branch and this document identify the V3 version.

Legacy references remain available:

- [M2.5 implementation](../M25_IMPLEMENTATION.md)
- [M2.5 review](../M25_REVIEW_REPORT.md)
- [Legacy performance report](../PERFORMANCE_REPORT.md)
- [Architecture](../ARCHITECTURE.md)

## Seated controls

| Control | V3 action |
| --- | --- |
| `E` | Sit/stand |
| Hold `Space` | Hold transmit |
| Mouse | Look |
| `F` | Flashlight |
| `Escape` | Pause |

## Circuit restoration

Four circuits reset in this required order:

1. `MAIN`
2. `RADIO`
3. `HEAT`
4. `LIGHTS`

The circuit order is part of the V3 gameplay contract. This document does not add unverified puzzle triggers or location instructions.

## Lighting states

V3 defines six lighting states:

- normal
- unstable
- brownout
- blackout
- emergency
- restored

The [V3 screenshot set](screenshots/v3/) includes captures named for blackout, emergency lighting, and restored power. See [DEMO_WALKTHROUGH_V3.md](DEMO_WALKTHROUGH_V3.md) for a capture index.

## Final outcomes

The two final outcome identifiers are:

- `answer-vale`
- `cut-carrier`

This document records the identifiers only; it does not claim a particular input sequence or choice mapping that has not been verified.

## Provider mode

Two pre-generated Tripo production assets were supplied for the fixture and breaker internals. They were integrated without regeneration. No live provider calls were made; StepFun mock mode is explicitly labeled and must not be presented as a live provider result.

See [STEPFUN_INTEGRATION_REPORT.md](STEPFUN_INTEGRATION_REPORT.md) for the integration evidence and [LIMITATIONS_V3.md](LIMITATIONS_V3.md) for open checks.

## Asset and verification summary

- 34 external GLBs
- 773,527 triangles
- 56,382,520 bytes
- 76 embedded images
- 22 Tripo provenance IDs
- Registry: [ASSET_REGISTRY_V3.json](../ASSET_REGISTRY_V3.json)
- 221 unit tests pass
- Typecheck passes
- Build passes
- `npm audit`: 0 vulnerabilities
- Full Chromium E2E: 12/12 passed
