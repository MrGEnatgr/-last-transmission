# DEAD AIR M2.5 — Player Controller

**Implementation:** `client/src/relay/PlayerController.ts`, `collision.ts`, `input.ts`

## Physical model

| Property | Value |
|---|---:|
| Capsule height | 1.78 m |
| Eye height | 1.62 m |
| Capsule radius | 0.30 m |
| Walk speed | 1.7 m/s |
| Hurry speed | 2.8 m/s |
| Simulation rate | Fixed 60 Hz |
| Maximum substeps/frame | 6 |
| Pitch clamp | ±82° |
| Interaction reach | 1.5 m |

The capsule is collision-tested as a swept circle in XZ against expanded static AABBs. Movement is subdivided into steps no larger than half the radius. X and Z are resolved separately to produce wall/corner sliding. The environment is single-floor and no jump is required, so no physics-engine dependency was added.

## Controls

| Input | Action |
|---|---|
| `W A S D` | Move |
| Mouse | Look when pointer lock is active |
| Left or right mouse drag | Look fallback |
| Arrow keys | Keyboard look fallback |
| `Shift` | Hurry |
| `E` | Interact / leave workstation |
| `F` | Flashlight |
| `Q` | Half-turn |
| `Tab` | Enter workstation near radio; focus text fallback while seated |
| `1`–`5` | Select channel while seated |
| `Space` | Hold push-to-talk while seated |
| `Esc` | Pause |

## Feel and accessibility

- Vector acceleration and deceleration are frame-rate independent.
- Walk acceleration time is 0.16 s; stop time is 0.12 s.
- Head bob is 8 mm and disabled by Reduced Motion.
- No camera shake, hit-stop, forced turn, or movement lock during horror beats.
- Sensitivity range: 0.0008–0.005.
- FOV range: 55–85.
- Render scale: Auto, High, Low.
- Pointer lock failure falls back to drag; keyboard look remains available.
- Blur/visibility loss clears held keys, releases pointer lock, and pauses.
- Camera transitions into/out of the workstation suppress movement and half-turn until complete.

## Verification

- Unit tests cover movement, hurry, collision sliding, shutter collision, pitch clamp, reset, key mapping, focus loss, and pointer-lock fallback.
- Real-input Playwright verifies `W`, `F`, `Q`, pause/resume, blur recovery, restart, workstation entry/exit, doorway traversal, breaker focus, and both encounter branches.
- Low-FPS replay exposed tight doorway margins; level geometry was widened rather than weakening collision.

## Limits

- No jumping, stairs, ladders, crouching, or vertical physics in this slice.
- Footstep audio is surface-approximated by zone, not derived from a physics material.
- Target-hardware feel still requires human playtesting at 60 FPS.
