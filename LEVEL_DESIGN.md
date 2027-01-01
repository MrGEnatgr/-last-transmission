# DEAD AIR M2.5 — Level Design

**Location:** Relay Station 04, Antarctica, July 1998<br>
**Footprint:** 12 m × 9 m, 108 m² gross, 2.75 m ceiling<br>
**Route:** `?visual=relay`

## Spatial story

Relay 04 is a staffed relay post, not a combat space. The communications room is the safest and most informative place. The service corridor, pump room, and electrical room make the player leave that safety to restore the local feed. The bunk room and sealed airlock suggest lives and routes that are not available tonight.

The core tension is physical: the radio is behind the player when they enter the corridor, and the breaker is beyond a second doorway and a mechanical obstacle.

## Rooms

| Area | Approx. role | Landmarks | Encounter function |
|---|---|---|---|
| Communications room | Primary safe hub | Desk, CRT, radio, microphone, scope, CCTV, lamp, logbook, photograph, frost window | First contact, promise, battery radio, return/reveal |
| Service corridor | Threshold and exposure | Red emergency fixture, lowered ceiling, structural supports, shutter | Separation call; visual/acoustic break from desk |
| Electrical room | Goal | Breaker cabinet, relay feed label, red handle, restoration light | Physical reset and shutter release |
| Pump/mechanical room | Obstacle and industrial character | Pump casing, motor, gauge, pipes, workbench, double doorway | Forces routed movement and exposes machinery sound |
| Sleeping quarters | Optional human trace | Bunk, locker, telephone | Optional no-dial-tone/fifth-carrier detail |
| Storage | Optional exploration | Racks, crates, supplies | Environmental storytelling and occlusion |
| Sealed airlock | Boundary | Sealed door, wheel, exterior label | Communicates that leaving is not an option |

## Critical path

1. Radio workstation → communications doorway.
2. Service corridor → widened pump entrance.
3. Pump room → clear lane between casing and workbench → 2.4 m double doorway.
4. Electrical room → breaker focus → `E`.
5. Restored lights and open shutter.
6. Return through pump/corridor → communications doorway.
7. Re-enter workstation → Channel 05.

The grid route is 13.1 m with the shutter closed or open after the doorway-margin revisions. The shutter still changes sightline and collision state, but not the required traversal distance.

## Doorway and collision revisions

Real-input replay at 5–8 FPS exposed capsule margins that were too tight for ordinary overshoot:

- Radio-room doorway widened from 1.2 m to 1.6 m.
- Pump/service entrance widened from 1.2 m to 2.3 m.
- Pump-east opening widened from 1.2 m to 2.4 m.
- Pump casing moved north/east and bench moved south to preserve a capsule-wide lane.

These are intentional level improvements, not test bypasses. The supplied room footprint and required standing points remain intact.

## Landmark and readability rules

- Every room has one primary silhouette: desk/window, red corridor fixture, breaker cabinet, pump motor, bunk/phone, storage racks, airlock wheel.
- Warm desk light marks safety; cold window light marks isolation; red emergency light marks degraded power.
- Important interactive parts have physical labels plus HUD focus text.
- The route never requires jumping, combat, or precise pixel-perfect movement.
- Optional areas are visible from the route but are not required to finish the first encounter.

## Horror pacing

- **Contact:** The room feels staffed and operational.
- **Promise:** The player chooses whether to commit emotionally.
- **Blackout:** The radio survives while the room becomes unfamiliar.
- **Separation:** The source of Mercer's voice is now behind the player.
- **Restoration:** Relief is immediate but the newly audible fifth channel removes comfort.
