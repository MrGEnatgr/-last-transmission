# DEAD AIR M2.5 — Performance Report

**Date:** 2026-12-31<br>
**Route:** `?visual=relay&benchmark=1`<br>
**Renderer:** Three.js 0.186.1 / WebGL2<br>
**Test hardware:** Headless Chromium with ANGLE SwiftShader software rasterization<br>
**Target hardware:** RTX 2070 desktop at 1920×1080 — **not available in this environment**

## Method

- Measured 60 rendered frames after scene initialization.
- Captured frame intervals, fixed-step physics time, render submission time, first-frame time, draw calls, triangles, geometry/texture counts, and Chromium JS heap.
- Auto quality uses a 0.5 pixel ratio on detected software renderers and caps hardware pixel ratio at 1.5.
- Low quality uses 0.35 on software renderers and 0.75 on hardware; High uses up to 1.5.
- Software WebGL is a functional fallback test, **not** a representative RTX 2070 result.

## Measured results

| Metric | 1920×1080 viewport | 1366×768 viewport |
|---|---:|---:|
| Internal render buffer | 960×540 | 683×384 |
| Ready probe | 1,614 ms | 626 ms |
| First frame | 230 ms | 127 ms |
| FPS | 5 | 8 |
| Frame time p50 | 192.2 ms | 119.1 ms |
| Frame time p95 | 215.9 ms | 137.2 ms |
| Frame time p99 | 462.7 ms | 320.5 ms |
| Physics p95 | 0.1 ms | 0.1 ms |
| Render submission p95 | 4.6 ms | 6.0 ms |
| Draw calls | 86 | 86 |
| Triangles | 24,418 | 24,418 |
| Geometries | 86 | 86 |
| Textures | 11 | 11 |
| JS heap used | 28 MB | 30 MB |

The opening lazy-route capture at 1366×768 initially raced module loading. The E2E capture now waits for the `RELAY 04` heading before taking evidence.

## Optimization evidence

| Stage | Draw calls | Triangles | Software result |
|---|---:|---:|---|
| Dressed scene before batching | ~300 | ~53k | ~4 FPS; Playwright input stalled |
| Flashlight shadow disabled | ~310 | ~55k | No improvement; hypothesis rejected |
| Static material batching + throttled raycasts/displays | 151 | ~49k | Still too slow |
| Removed window transmission pass + software resolution fallback | 86 | ~24k | 5 FPS at 1920×1080; 8 FPS at 1366×768 |
| Final encounter scene | 86 | 24,418 | Real-input encounter passes at both resolutions |

Static meshes are merged by material while preserving interactive roots, the breaker handle, animated shutter, and disposal ownership. Interaction raycasts run at 10 Hz; CanvasTexture displays update at 5 Hz; radio occlusion runs at 5 Hz.

## Interpretation

- Physics is not the bottleneck: p95 physics is 0.1 ms.
- Draw submission is not the bottleneck: p95 submission is 4.6–6.0 ms.
- SwiftShader fill/lighting cost dominates the remaining frame time.
- The route is playable with real input on software WebGL at both required viewport sizes, but it does **not** meet 60 FPS there.
- No claim is made that the RTX 2070 target is met. A hardware pass must capture the same benchmark fields, GPU memory where exposed, shader compilation, audio latency, and sustained frame-time percentiles.

## Still required on target hardware

- Sustained 60 FPS and p99 frame-time budget at 1920×1080.
- GPU memory and texture budget validation.
- Flashlight, emergency lights, rapid camera movement, and repeated restart stress.
- Live StepAudio latency and cancellation behavior with funded credentials.
- Human playtest for fear, readability, and motion comfort.
