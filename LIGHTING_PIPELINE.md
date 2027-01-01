# DEAD AIR M2.5 — Lighting Pipeline

**Implementation:** `client/src/relay/LightingRig.ts`, `SceneBuilder.ts`, `Exterior.ts`, `Displays.ts`

## Light sources

| Source | Motivation | Normal | Failed | Emergency | Restored |
|---|---|---:|---:|---:|---:|
| Cold overhead fixtures | Station power | 16 | 0 | 0 / brief flicker | 18, delayed |
| Warm desk lamp | Operator task light | 14 | 0 | 0 | 15, 0.8 s delay |
| Red emergency fixtures | Local battery bus | 0 | 5 | 7 | 0 |
| Bunk lamp | Restored secondary circuit | 0 | 0 | 0 | 9, 1.8 s delay |
| Exterior directional | Antarctic night sky | 0.65 | 0.8 | 0.7 | 0.65 |
| CRT glow | Battery-backed display | 3.5 | 0.4 | 0.4 | 3.5 |
| Hemisphere fill | Readability floor | 0.16 | 0.025 | 0.055 | 0.16 |
| Flashlight | Player-controlled torch | 0/26 | 0/26 | 0/26 | 0/26 |

## State machine

`RelayPowerState` is one of:

- `normal`
- `failed`
- `emergency`
- `restored`

The encounter director owns transitions. The lighting rig only interpolates toward the current state's targets. Restored lights use short deterministic delays so recovery reads as a sequence rather than a single pop.

## Fixtures and materials

- Overhead fixtures use a shared emissive material.
- Emergency fixtures are small red units with matching point lights.
- The desk lamp has a physical shade and warm point light.
- CRT and CCTV screens are `MeshBasicMaterial` with tone mapping disabled for legible phosphor output.
- Exterior beacon uses an emissive sphere plus a pulsing point light.

## Shadows and performance

- Flashlight shadow casting is disabled; the scoped slice does not depend on dynamic flashlight shadows.
- Static geometry is batched by material.
- No post-processing bloom, SSR, GI, or transmission pass is used.
- Window glass is transparent PBR without transmission to avoid an extra full-scene render.
- The lighting design therefore favors motivated sources, readable value structure, and cheap falloff over expensive effects.

## Visual QA

- Normal, failed, emergency, and restored states were captured at 1920×1080 and 1366×768.
- The first emergency capture was effectively black; a low-level hemisphere fill and motivated red corridor fixture were added.
- The final emergency capture shows doorway depth and structural silhouettes while preserving unease.

## Target-hardware work

- Validate shadow/light count and exposure on RTX 2070.
- Consider one restrained overhead shadow only if measurements show it is affordable.
- Re-check emergency-state readability with final production materials and textures.
