# DEAD AIR V3 — Performance Report

**Branch:** `integration/v3-environment`  
**Route:** `/?visual=relay`  
**Measurement context:** Software WebGL at a 1920×1080 viewport

## Measured result

| Metric | Verified V3 measurement |
| --- | ---: |
| Frame rate | 1.7 FPS |
| Viewport | 1920×1080 |
| Internal render buffer | 672×378 |
| Draw calls | 257 |
| Triangles rendered | 607,711 |

This is a software-WebGL measurement, not a hardware-GPU result. It must not be presented as RTX 2070 performance.

## Quality controls

Low, Medium, and High presets exist. On the software renderer, High bloom and grain are disabled.

The measured software result is 1.7 FPS. No 60 FPS claim is made for software WebGL.

## Asset inventory versus runtime render count

The asset registry and the runtime measurement report different triangle totals:

| Scope | Triangles |
| --- | ---: |
| Registry total across 32 external GLBs | 746,641 |
| Measured runtime render count | 607,711 |

These values are recorded separately. This report does not infer a cause for the difference.

The registry also records 53,116,600 GLB bytes, 70 embedded images, and 20 Tripo provenance IDs. See [ASSET_REGISTRY_V3.json](../ASSET_REGISTRY_V3.json).

## Target hardware

RTX 2070 60 FPS is **untested**. The software measurement cannot establish target-hardware frame rate, frame-time stability, GPU memory use, or visual-quality cost.

A future RTX 2070 check must report its own measured values before any 60 FPS claim is made.

## Verification status

- 219 unit tests pass.
- Typecheck passes.
- Build passes.
- `npm audit` reports 0 vulnerabilities.
- Full Chromium E2E passed 11/11 across V3 and legacy regression flows.

The earlier [M2.5 performance report](../PERFORMANCE_REPORT.md) describes the legacy greybox and is not a V3 hardware benchmark.

## Open performance checks

- RTX 2070 at 1920×1080, including sustained 60 FPS validation
- Live-provider checks when credentials are available
