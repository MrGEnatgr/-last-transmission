# DEAD AIR Three.js Feasibility

## Prototype scope

The experimental route is isolated behind:

```text
?visual=3d
?visual=3d&benchmark=1
```

The default workstation remains unchanged and is still the recommended demo route.

## Implemented

- Procedural room, desk, CRT cabinet, radio receiver, desktop microphone, cables, window, fluorescent fixture, papers, indicator lights, and dust.
- Fixed first-person camera with constrained pointer parallax.
- Cold directional, overhead spot, CRT green, and radio amber lighting.
- Existing React workstation and SVG map rendered through `CSS3DRenderer` onto the CRT plane.
- Native-resolution HTML text and real pointer/keyboard input through the CSS3D transform.
- Shadow-free greybox profile at 0.75 WebGL render scale.
- Benchmark overlay reporting FPS, p95 frame time, draw calls, and triangles.

## Display integration options evaluated

| Option | Text clarity | Input reliability | Perspective correctness | Complexity | Decision |
| --- | --- | --- | --- | --- | --- |
| CSS3DRenderer + React portal | Excellent | High in browser test | Correct | Medium | Used for prototype |
| Aligned HTML overlay with projected corners | Excellent | High | Approximate | Medium | Viable fallback |
| Dynamic CanvasTexture | Poor for small UI | Poor | Correct | High | Rejected for primary UI |
| Rebuild UI in WebGL | Medium | Medium | Correct | Very high | Rejected |

## Measured performance

Measured in headless Chromium with software WebGL at 1920×1080. These numbers are not a hardware-GPU guarantee.

| Route/profile | FPS | p95 frame time | Draw calls | Triangles |
| --- | ---: | ---: | ---: | ---: |
| Default DOM/SVG workstation | 39 | 33.4 ms | — | — |
| Three.js, shadows, 1.0 scale | 6 | 203.1 ms | 140 | 6,776 |
| Three.js, no shadows, 1.0 scale | 7 | 155.0 ms | 51 | 2,278 |
| Three.js, no shadows, 0.75 scale | 13 | 89.7 ms | 51 | 2,276 |

The 1366×768 capture reported the same 12–13 FPS range under software rendering.

## Visual assessment

- The room reads as a cold, isolated communications space.
- The CRT is the visual focal point and the existing interface remains crisp.
- Radio, microphone, desk, window, and fluorescent lighting establish physical context.
- The greybox is intentionally simple and dark; generated hero assets would materially improve it.
- Text is readable in screenshots, but the CRT occupies a smaller portion of the screen than the default UI.

## Functional assessment

The Playwright route successfully:

1. Powered on the game.
2. Rendered the WebGL scene and CSS3D interface.
3. Displayed the facility schematic.
4. Accepted a typed transmission through the transformed CRT interface.
5. Received Mercer's reply and updated the map.
6. Captured screenshots at 1920×1080 and 1366×768.
7. Reported benchmark data without console errors.

## Recommendation

**Do not migrate the hackathon build to Three.js yet.** The prototype proves the display integration and visual direction are feasible, but software-WebGL performance is well below the default UI and hardware-GPU performance remains unverified.

Near-term recommendation:

1. Keep Option A as the reliable default.
2. Develop Option B, the 2.5D environmental composite, for the next visual step.
3. Retain Option C as an M4 experimental branch.

Option C should proceed only after:

- Hardware-GPU testing reaches a stable 30 FPS minimum, with 60 FPS preferred.
- The CRT UI passes readability and input checks on target machines.
- Hero assets are approved and decimated to budget.
- Draw calls and fill cost are profiled with real materials and lighting.
- A fallback to the DOM workstation remains automatic.

## Likely optimizations if Option C continues

- Render 3D at a capped 30 FPS while keeping HTML input responsive.
- Merge static geometry by material.
- Replace multiple point lights with baked/emissive approximation.
- Use a single shadow-casting light only if hardware profiling justifies it.
- Keep WebGL resolution below CSS resolution while preserving native HTML text.
- Reduce dust/transparency overdraw.
- Use generated GLB assets only after topology and texture budgets are validated.

## Screenshots

- [Three.js 1920×1080](docs/screenshots/threejs-1920x1080.png)
- [Three.js 1366×768](docs/screenshots/threejs-1366x768.png)
