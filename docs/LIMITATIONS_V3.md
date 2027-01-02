# DEAD AIR V3 — Limitations

**Branch:** `integration/v3-environment`  
**Route:** `/?visual=relay`

This report separates verified V3 evidence from checks that remain open. It does not replace the legacy M2/M2.5 documentation.

## Open checks

| Area | Current V3 status |
| --- | --- |
| Full E2E | 11/11 Chromium tests passed across V3 and legacy regression flows |
| Tripo credentials | Not present |
| fal credentials | Not present |
| StepFun credentials | Not present |
| New asset generation | Not performed |
| Live provider calls | Not performed |
| Mock mode | Explicitly labeled |
| Software WebGL | 1.7 FPS at 1920×1080 |
| RTX 2070 60 FPS | Untested |
| Missing production prompts | Documented as handoffs, not completed generations |

## Provider and asset-generation boundary

No Tripo, fal, or StepFun credentials were present. As a result, the V3 integration did not generate new assets or make live provider calls. Mock mode is explicitly labeled and must not be described as live provider output.

The registry records 32 external GLBs, 746,641 triangles, 53,116,600 bytes, 70 embedded images, and 20 Tripo provenance IDs. Those provenance IDs are inventory metadata, not evidence of new generation during this integration.

The exact missing Tripo prompts remain in [V3_ASSET_PIPELINE.md](V3_ASSET_PIPELINE.md). They are production handoffs only.

## Verification boundary

Verified checks:

- 219 unit tests pass.
- Typecheck passes.
- Build passes.
- `npm audit` reports 0 vulnerabilities.

Pending or untested:

- Live Tripo, fal, and StepFun calls.
- RTX 2070 60 FPS.

Historical M2.5 E2E and performance results do not establish V3 results. See [M25_IMPLEMENTATION.md](../M25_IMPLEMENTATION.md) and [PERFORMANCE_REPORT.md](../PERFORMANCE_REPORT.md) for the legacy baseline only.

## Performance boundary

The verified software-WebGL measurement is 1.7 FPS at 1920×1080 with a 672×378 internal buffer, 257 draw calls, and 607,711 triangles. Low, Medium, and High presets exist; High bloom and grain are disabled on the software renderer.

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
