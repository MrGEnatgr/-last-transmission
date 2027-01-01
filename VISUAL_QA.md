# DEAD AIR M2.5 — Visual QA

**Date:** 2026-12-31<br>
**Route:** `?visual=relay`<br>
**Captures:** `test-results/screenshots/relay-*-1920x1080.png` and `relay-*-1366x768.png`

## Captured matrix

| View | 1920×1080 | 1366×768 | Result |
|---|---|---|---|
| Opening / communications room | `relay-initial-1920x1080.png` | `relay-initial-1366x768.png` | Pass |
| Seated workstation | `relay-workstation-1920x1080.png` | `relay-workstation-1366x768.png` | Pass |
| Power failed / radio battery | `relay-blackout-1920x1080.png` | `relay-blackout-1366x768.png` | Pass |
| Emergency corridor | `relay-corridor-emergency-1920x1080.png` | `relay-corridor-emergency-1366x768.png` | Pass after lighting/aim fix |
| Breaker / power restored | `relay-restored-1920x1080.png` | `relay-restored-1366x768.png` | Pass |
| Channel 05 at workstation | `relay-channel05-1920x1080.png` | `relay-channel05-1366x768.png` | Pass |

## Defects found and fixed

1. **Empty interactive group roots.** Workstation and prop helpers initially added geometry to the world root instead of their named groups. This broke interaction ancestry and placed several props at the origin. Fixed parent assignment and added batched-interaction regression coverage.
2. **Draw-call explosion.** The dressed scene initially submitted ~300 calls and stalled real input under SwiftShader. Static geometry is now merged by material while interactive roots, the breaker handle, and shutter remain independent.
3. **Window transmission cost.** `MeshPhysicalMaterial` transmission triggered an expensive extra scene pass. Replaced with transparent PBR glass plus frost geometry; layered exterior depth remains.
4. **Unreadable emergency corridor.** The first emergency capture was effectively black. Added low-level hemisphere fill and a motivated red fixture at the service corridor, then moved the capture to a readable doorway composition.
5. **Clipped doorway composition.** The first emergency fix sat too close to the frame. The capture now stands at the corridor center and shows the doorway, structural supports, and red falloff.
6. **1366×768 opening capture raced lazy loading.** The first capture contained only `INITIALIZING RELAY 04…`. The test now waits for the actual heading before capturing.
7. **Capsule margins too tight.** Real-input replay found the pump entrance, pump-east doorway, and radio-room doorway could block ordinary low-FPS overshoot. Widened the service entrance to 2.3 m, pump-east opening to 2.4 m, and radio-room opening to 1.6 m; moved the pump casing and bench to preserve a clear lane.
8. **Breaker focus too easy to miss.** The physical breaker now has a clear label, handle animation, first-hit focus prompt, and restoration feedback. E2E asserts focus before activation.

## Art-direction observations

- The communications room reads as an industrial Antarctic post: painted steel, laminate, rubber, aluminium, paper, warm desk lamp, cold window, CRT glow, and layered snow/exterior silhouettes.
- The workstation is physically populated rather than a flat dashboard: radio, microphone, scope, CCTV, keyboard, cassette, lamp, logbook, photograph, cables, and documents are separate meshes.
- Normal, failed, emergency, and restored states are visually distinct without bloom, neon, or excessive shake.
- The exterior has parallax layers: snow plane, station structures, tower, beacon, frost, particles, and glass.
- Temporary geometry remains intentionally simple in places. Production GLB replacement is required for final hand-authored detail.

## Limitations

- No Concept D image was attached beyond the written direction and PDF pages.
- Screenshots were captured with software WebGL at reduced internal resolution; they prove composition and state readability, not RTX 2070 image quality or 60 FPS.
- No human fear response, motion-comfort rating, or final art approval is claimed.
