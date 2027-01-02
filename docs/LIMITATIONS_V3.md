# DEAD AIR V3 — Limitations

**Branch:** `integration/v3-environment`  
**Route:** `/?visual=relay`

This report separates verified V3 evidence from checks that remain open. It does not replace the legacy M2/M2.5 documentation.

## Open checks

| Area | Current V3 status |
| --- | --- |
| Full E2E | 12/12 Chromium tests passed across V3 and legacy regression flows |
| Tripo credentials | Not present |
| fal credentials | Not present |
| StepFun credentials | Not present |
| New asset generation | Not performed |
| Live provider calls | Not performed |
| Mock mode | Explicitly labeled |
| Software WebGL | 1.6 FPS starting / 5.2 FPS fixture / 5.0 FPS open breaker at 1920×1080 |
| RTX 2070 60 FPS | Untested |
| Supplied production assets | Fixture and breaker internals integrated; usage-rights evidence still required |

## Provider and asset-generation boundary

The fixture and breaker internals were supplied as pre-generated Tripo assets and integrated without regeneration. No live provider calls were made. StepFun mock mode is explicitly labeled and must not be described as live provider output.

The registry records 34 external GLBs, 773,527 triangles, 56,382,520 bytes, 76 embedded images, and 22 Tripo provenance IDs. Those provenance IDs are inventory metadata, not evidence of live generation during this integration.

Tripo usage rights and license evidence are not bundled and must be checked in the Tripo account before release.

## Verification boundary

Verified checks:

- 221 unit tests pass.
- Typecheck passes.
- Build passes.
- `npm audit` reports 0 vulnerabilities.

Pending or untested:

- Live Tripo, fal, and StepFun calls.
- RTX 2070 60 FPS.

Historical M2.5 E2E and performance results do not establish V3 results. See [M25_IMPLEMENTATION.md](../M25_IMPLEMENTATION.md) and [PERFORMANCE_REPORT.md](../PERFORMANCE_REPORT.md) for the legacy baseline only.

## Performance boundary

The verified software-WebGL measurements at 1920×1080 with a 672×378 internal buffer are 1.6 FPS / 257 calls / 607,711 triangles in the starting view, 5.2 FPS / 44 calls / 282,772 triangles in the fixture view, and 5.0 FPS / 58 calls / 274,834 triangles in the open-breaker view. Low, Medium, and High presets exist; High bloom and grain are disabled on the software renderer.

This measurement is not an RTX 2070 result. No target-hardware 60 FPS claim is made. See [PERFORMANCE_REPORT_V3.md](PERFORMANCE_REPORT_V3.md).

## Baseline boundary

V3 is the new playable baseline at `/?visual=relay` on `integration/v3-environment`. The earlier M2.5 procedural greybox is legacy. The shared route URL does not make their test or performance results interchangeable.

## Related V3 documents

- [GAMEPLAY_V3.md](GAMEPLAY_V3.md)
- [STEPFUN_INTEGRATION_REPORT.md](STEPFUN_INTEGRATION_REPORT.md)
- [PERFORMANCE_REPORT_V3.md](PERFORMANCE_REPORT_V3.md)
- [DEMO_WALKTHROUGH_V3.md](DEMO_WALKTHROUGH_V3.md)
- [ASSET_REGISTRY_V3.json](../ASSET_REGISTRY_V3.json)
- [V3 screenshots](screenshots/v3/)
