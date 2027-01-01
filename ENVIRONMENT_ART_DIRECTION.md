# DEAD AIR M2.5 — Environment Art Direction

## Direction

Relay 04 should feel like a staffed industrial Antarctic relay post that has been maintained too long: painted steel, worn laminate, aluminium, rubber, paper, frosted glass, and cold exterior light. It is not a spaceship, asylum, neon cyberpunk set, or abandoned factory covered in rust.

The communications room is the hero. It should read as a physical workplace before it reads as a horror location.

## Composition

- The frost window anchors the north wall and exposes layered exterior depth.
- The desk lamp creates a warm safe pool; the CRT and indicators provide restrained green/amber accents.
- The radio and microphone are the tactile center of the workspace.
- The service corridor uses lowered ceilings, bulkheads, supports, and a red emergency fixture to make the desk feel farther away.
- The pump room has the strongest mechanical silhouette: motor, casing, gauge, pipes, and double doorway.
- The breaker cabinet is a physical destination with a large red handle and legible label.

## Material language

| Material | Use | Rules |
|---|---|---|
| Painted steel | Walls, cabinets, desk | Muted olive/green; seams and fasteners; no mirror shine |
| Laminate | Desk, crates | Worn warm brown/green; subtle paper texture |
| Aluminium | Window, ducts, controls | Brushed, cool, restrained roughness variation |
| Dark steel | Equipment, frames | Charcoal with edge wear, not heavy rust |
| Rubber | Knobs, microphone, cables | Matte, tactile, light-absorbing |
| Paper | Logbook, photograph, documents | Warm neutral; period typography |
| Bakelite-style plastic | Radio controls | Dark brown/black, conservative bevels |
| Frosted glass | Window | Translucent, cold, imperfect; no expensive refraction |

## Exterior

The exterior is built from real layered geometry and particles:

1. Glass and frost plane.
2. Near snow bank and station wall.
3. Distant research structures.
4. Communications tower and blinking beacon.
5. Wind-driven snow particles.
6. Cold directional light and fog.

This creates parallax and changing occlusion as the player moves. It is not a photographic backdrop.

## Lighting values

- Normal: cold overhead, warm desk lamp, CRT glow, blue exterior.
- Failed: overhead and desk off; battery CRT and exterior remain.
- Emergency: red fixtures and low ambient fill preserve navigation without restoring comfort.
- Restored: overhead returns with short delays; desk and bunk lights recover progressively.

## Rejected directions

- No neon, cyan/magenta gradients, bloom-heavy screens, or cyberpunk UI.
- No asylum tiles, shackles, blood walls, or medical horror shorthand.
- No uniform rust/dirt layer; wear is concentrated on edges, controls, floor thresholds, and handles.
- No unmodified cube props or fake painted controls where a physical control is interactive.
- No photographic workstation box that replaces the inhabited room.

## Production replacement

Current geometry is procedural temporary art. Production GLBs must preserve metric scale, named interactive parts, pivots, material slots, simplified collision, and the composition described above. See `ASSET_REGISTRY.json` and `ASSET_PRODUCTION_REQUESTS.md`.
