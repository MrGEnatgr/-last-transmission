# DEAD M2.5 — Game Development Skills Applied

## Source inspected

Repository: https://github.com/gamedev-skills/awesome-gamedev-agent-skills<br>
Commit: `1963ef1e45628f2e7ade9acf23ef5f2cb09c0c74`<br>
Branch: `main`<br>
Inspected: 2026-12-31

The repository was cloned to a temporary directory and its README, installation guide, router, catalog, and relevant skill files were read directly. No vendor plugin or runtime dependency was installed.

## Skills loaded and applied

| Skill | Application in M2.5 |
|---|---|
| `router` | Confirmed the existing Three.js engine and routed work to web, discipline, and playtest skills. |
| `game-loop` | Build a representative playable stretch, replay it through ordinary controls, improve the weakest part, and retest. |
| `level-design` | Use the supplied metric plan, validate both shutter states, author the critical path and optional bunk-room detour, and test before dressing. |
| `input-systems` | Map physical inputs to named actions, separate held movement from pressed interactions, and provide alternate look controls. |
| `camera-systems` | Clamp first-person pitch, keep turning reliable, separate camera motion from collision, and support reduced motion. |
| `physics-tuning` | Run movement at a fixed 60 Hz, cap substeps after stalls, and use swept collision to prevent tunneling. |
| `game-feel` | Add proportional, transient interaction feedback without camera shake or input-blocking freeze. |
| `audio-design` | Use separate ambience, equipment, voice, and UI buses with restrained ducking and no continuous horror score. |
| `threejs-scene-setup` | Use the installed Three.js version, `setAnimationLoop`, `Timer`, clamped delta, resize handling, and disposal. |
| `threejs-materials-lighting` | Use PBR materials, motivated light sources, fitted shadows, sRGB texture rules, and readable darkness. |
| `threejs-gltf-loading` | Prepare the asset pipeline for future GLB/glTF replacement without flattening named interactive parts. |
| `threejs-interaction` | Use first-hit raycasts for interaction and line-of-sight validation. |
| `game-visuals` | Build composition from motivated light, layered depth, and readable silhouettes rather than flat photographic backdrops. |
| `create-game-assets` | Maintain an asset registry with dimensions, pivots, collision, provenance, prompts, and acceptance criteria. |
| `performance-optimization` | Measure frame time, draw calls, triangles, heap, and load time before optimizing; separate software and hardware evidence. |
| `web-game-playtest` | Prove before/input/after journeys with real browser input, screenshots, state, and console errors. |
| `e2e-testing` | Use stable Playwright locators, explicit state waits, artifact capture, and failure traces. |
| `game-docs` | Keep implementation and design documents synchronized with real code and measured evidence. |

## Loaded but not applied to required gameplay

- `shader-programming`: reserved for frost/snow only if simple particles and layered geometry prove insufficient; not required in the delivered slice.
- `save-systems`: not required for the session-scoped M2.5 slice.
- `game-ai`: not required; M2.5 has no enemy navigation.

## Unavailable or not applicable

- Godot, Unity, Unreal, Bevy, Phaser, PixiJS, Roblox, and other engine skills: not applicable because the project remains on Three.js.
- Vendor editor integrations: unavailable in this browser/TypeScript workspace.
- Concept D image file: not present in the supplied ZIP/PDF; only the written art direction and floor-plan pages were available.
- Hardware RTX 2070 profiling: unavailable in this environment; software-WebGL results will be reported separately.
