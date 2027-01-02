# DEAD AIR V3 — Tripo Production Asset Integration

**Branch:** `integration/v3-environment`  
**Base commit:** `42325fe`  
**Scope:** Replace the procedural fluorescent fixture and breaker internals with the two supplied optimized GLBs. No assets were regenerated.

## Supplied assets

| Runtime asset | Provider model ID | Optimized geometry | Textures | Runtime placement |
| --- | --- | --- | --- | --- |
| `Relay04-Fixture.glb` | `01a2d45a-9388-74aa-9327-692896c37ce6` | 10,386 triangles, 4 meshes | 3 × 2048 JPEG | Top mount at `(0, 2.98, 3)` |
| `Relay04-Internals.glb` | `01a2d45a-d9c0-7540-b9cd-36bf69b4fa81` | 16,500 triangles, 1 mesh | 3 × 1024 JPEG | Inner cover center `(0.309, 0, -0.058)`, rotated π about Y |

The immutable raw sources, job prompts, task IDs, checksums, and conversion tools are preserved under `assets-source/relay-v3/`. Runtime files remain under `client/public/assets/relay-v3/` and are loaded externally by `GLTFLoader`.

## Integration result

- Removed the procedural fixture housing, tubes, diffuser, cage, brackets, and conduit.
- Removed the procedural breaker rails, busbars, terminals, fuses, relays, PCB, meter, wiring, glands, and warning plate.
- Preserved independent `tube-a`, `tube-b`, and `diffuser` material controls for normal, unstable, brownout, blackout, emergency, and restored states.
- Preserved the original `Cover`, `Switch_MAIN`, `Switch_RADIO`, `Switch_HEAT`, and `Switch_LIGHTS` pivots and interaction IDs.
- Attached the production insert after the V3 cover-fitting pass so it remains visible when the cover opens.
- Kept the insert passive and fused; the four original switches and indicator lamps remain independently animated.
- Added bounded texture anisotropy, static local matrices for the fixture/insert, and selective shadow casting for the fixture housing and breaker insert.

## Verification

| Check | Result |
| --- | --- |
| Unit tests | 221 passed across 53 files |
| Typecheck | Passed |
| Production build | Passed |
| `npm audit --omit=dev` | 0 vulnerabilities |
| Chromium E2E | 12/12 passed across V3 and legacy regression flows |
| Full V3 flow | Passed at 1920×1080 and 1366×768 |
| Breaker targeting | `MAIN`, `RADIO`, `HEAT`, `LIGHTS` all raycast-accessible after opening |
| Production smoke | Passed on 4173/8787 with zero browser errors |

New regression coverage is in `client/src/relay/V3Assets.test.ts` and `tests/e2e/tripo-assets.spec.ts`.

## Geometry optimization

| Asset | Raw triangles | Optimized triangles | Reduction |
| --- | ---: | ---: | ---: |
| Fixture | 101,752 | 10,386 | 89.8% |
| Breaker internals | 350,728 | 16,500 | 95.3% |
| Combined | 452,480 | 26,886 | 94.1% |

Combined GLB size fell from 13,215,936 bytes to 3,265,920 bytes, a 75.3% reduction.

## Measured rendering cost

Software WebGL, 1920×1080 viewport, 672×378 internal buffer:

| Camera view | FPS | Draw calls | Rendered triangles |
| --- | ---: | ---: | ---: |
| Starting workstation view | 1.6 | 257 | 607,711 |
| Production fixture view | 5.2 | 44 | 282,772 |
| Open breaker view | 5.0 | 58 | 274,834 |

The starting-view count is unchanged because the fixture is behind the starting camera and the breaker insert is concealed by the closed cover. These are current view-specific measurements, not a controlled before/after FPS comparison. RTX 2070 performance remains untested.

## Screenshots

- [Fixture 1920×1080](screenshots/v3/tripo-fixture-1920x1080.png)
- [Fixture 1366×768](screenshots/v3/tripo-fixture-1366x768.png)
- [Closed breaker 1920×1080](screenshots/v3/tripo-breaker-closed-1920x1080.png)
- [Closed breaker 1366×768](screenshots/v3/tripo-breaker-closed-1366x768.png)
- [Open breaker 1920×1080](screenshots/v3/tripo-breaker-open-1920x1080.png)
- [Open breaker 1366×768](screenshots/v3/tripo-breaker-open-1366x768.png)
- [Visible insert 1920×1080](screenshots/v3/tripo-breaker-insert-1920x1080.png)
- [Visible insert 1366×768](screenshots/v3/tripo-breaker-insert-1366x768.png)

## Remaining issues

- No blocking visual defect was found in the supplied assets or their placement.
- The closed breaker remains intentionally dark during emergency lighting; the insert is readable with the flashlight.
- Tripo usage rights and license evidence are not bundled and must be checked in the Tripo account before release.
- RTX 2070 60 FPS is untested; software WebGL remains slow.
