# DEAD AIR V3 — Performance Report

**Branch:** `integration/v3-environment`  
**Route:** `/?visual=relay`  
**Measurement context:** Software WebGL at a 1920×1080 viewport

## Measured results

| Camera view | Frame rate | Draw calls | Rendered triangles |
| --- | ---: | ---: | ---: |
| Starting workstation view | 1.6 FPS | 257 | 607,711 |
| Production fixture view | 5.2 FPS | 44 | 282,772 |
| Open breaker view | 5.0 FPS | 58 | 274,834 |

All measurements used a 672×378 internal render buffer at a 1920×1080 viewport. These are software-WebGL results, not hardware-GPU results, and must not be presented as RTX 2070 performance.

The starting-view count is unchanged because the production fixture is behind the starting camera and the breaker insert is concealed by the closed cover. These are current view-specific measurements, not a controlled before/after FPS comparison.

## Production asset optimization

| Asset | Raw triangles | Optimized triangles | Reduction |
| --- | ---: | ---: | ---: |
| Fixture | 101,752 | 10,386 | 89.8% |
| Breaker internals | 350,728 | 16,500 | 95.3% |
| Combined | 452,480 | 26,886 | 94.1% |

Combined GLB size fell from 13,215,936 bytes to 3,265,920 bytes, a 75.3% reduction.

Runtime controls applied during integration:

- Bounded texture anisotropy to `min(8, renderer max)`.
- Static local matrices for the fixture and cover-mounted insert.
- Shadow casting limited to the fixture housing and breaker insert; tubes and diffuser do not cast shadows.
- Existing Low/Medium/High presets retained; High bloom and grain remain disabled on the software renderer.

## Asset inventory versus runtime render count

| Scope | Triangles |
| --- | ---: |
| Registry total across 34 external GLBs | 773,527 |
| Measured starting-view render count | 607,711 |
| Measured fixture-view render count | 282,772 |
| Measured open-breaker render count | 274,834 |

The registry also records 56,382,520 GLB bytes, 76 embedded images, and 22 Tripo provenance IDs. See [ASSET_REGISTRY_V3.json](../ASSET_REGISTRY_V3.json) and [TRIPO_PRODUCTION_INTEGRATION.md](TRIPO_PRODUCTION_INTEGRATION.md).

## Target hardware

RTX 2070 60 FPS is **untested**. The software measurements cannot establish target-hardware frame rate, frame-time stability, GPU memory use, or visual-quality cost.

A future RTX 2070 check must report its own measured values before any 60 FPS claim is made.

## Verification status

- 221 unit tests pass.
- Typecheck passes.
- Build passes.
- `npm audit` reports 0 vulnerabilities.
- Full Chromium E2E passed 12/12 across V3 and legacy regression flows.
- Production smoke passed on 4173/8787 with zero browser errors.

The earlier [M2.5 performance report](../PERFORMANCE_REPORT.md) describes the legacy greybox and is not a V3 hardware benchmark.

## Open performance checks

- RTX 2070 at 1920×1080, including sustained 60 FPS validation.
- Live-provider checks when credentials are available.
