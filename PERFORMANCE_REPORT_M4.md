# DEAD AIR M4 — Performance Report

**Branch:** `feature/m4-psychological-horror`  
**Baseline:** `f6ba7a5`  
**Measurement date:** 2027-01-02  
**Renderer:** Headless Chromium 161, ANGLE/SwiftShader software WebGL  
**Viewport:** 1920×1080  
**Internal buffer:** 672×378 (0.35× pixel ratio)

## Instrumentation

M4 adds a rolling `PerformanceMonitor` with:

- Average FPS and frame time
- p50, p95 and p99 frame time
- 1%-low FPS
- p95 physics and render-submission time
- Draw calls, rendered triangles, geometry and texture counts
- Internal resolution, device pixel ratio, quality preset and renderer identity
- Machine-readable JSON export through `window.__relay.exportBenchmark()` in development

The development overlay is available at `/?visual=relay&benchmark=1`. It no longer labels every renderer as software WebGL.

## Repeatable procedure

1. Run `npm ci`.
2. Start `npm run dev`.
3. In another terminal run `npm run benchmark:relay`.
4. Read `test-results/relay-benchmark.json`.

The script measures starting view, seated workstation, window, breaker, flashlight, blackout and the existing major separation encounter. It records browser errors and exits nonzero if any occur.

For target-hardware verification, run the same command on the RTX 2070 at 1920×1080, repeat three times, and retain each JSON report. Do not compare a hardware run directly with this software-renderer report.

## Measured M4 software-WebGL results

| View | FPS | 1% low FPS | p95 frame ms | Draw calls | Triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Starting view | 1.76 | 1.40 | 712.2 | 257 | 607,711 |
| Seated workstation | 1.94 | 1.59 | 627.9 | 257 | 584,491 |
| Exterior window | 2.39 | 2.02 | 495.5 | 69 | 483,713 |
| Breaker | 2.81 | 2.45 | 408.8 | 57 | 261,210 |
| Flashlight | 1.62 | 1.28 | 779.3 | 258 | 633,211 |
| Blackout | 2.56 | 2.20 | 455.3 | 257 | 607,711 |
| Major encounter | 2.12 | 1.80 | 556.5 | 297 | 794,056 |

Physics p95 was approximately 0.1 ms in every sampled view. Render submission p95 ranged from 1.2–3.7 ms. These measurements identify rasterization and rendered-scene cost as the software-renderer bottleneck, not simulation physics.

## Changes

- Replaced the fixed three-second statistics block with a bounded rolling monitor.
- Added exact renderer, internal-resolution, DPR and preset reporting.
- Added JSON benchmark export and a seven-view capture script.
- Froze transforms on static imported asset pivots and fitting groups while retaining dynamic gameplay parents.
- Preserved Low, Medium and High quality controls and all source GLBs.

## Limits

- These are software-WebGL functional measurements, not RTX 2070 evidence.
- No 60 FPS target-hardware claim is made.
- The short software sample contains only 5–9 frames per view; percentile stability is limited.
- GPU memory, shader-compilation stalls and hardware frame pacing remain unmeasured.
- No source model was decimated and no production asset was replaced.
