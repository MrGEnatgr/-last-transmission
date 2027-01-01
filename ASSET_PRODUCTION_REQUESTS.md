# DEAD AIR M2.5 — Asset Production Requests

**Budget status:** No external image, 3D, or audio-generation credits were consumed.<br>
**Purpose:** Production handoff for replacing procedural temporary geometry without changing gameplay, scale, interaction, or collision contracts.

## Global technical contract

- Runtime format: GLB preferred; glTF allowed with external resources.
- Units: meters.
- Target: desktop first-person WebGL2, 1920×1080 on RTX 2070.
- Preserve named interactive parts and pivots from `ASSET_REGISTRY.json`.
- Provide separate simplified collision proxies; do not use render meshes as collision.
- Screen surfaces must remain replaceable planes for CanvasTexture displays.
- Use restrained late-1970s/early-1990s industrial materials: painted steel, enamel, aluminium, oxidized hardware, Bakelite, rubber, vinyl, galvanized ducts, frosted glass, fabric, paper, and worn laminate.
- No brand names, logos, readable generated text, cyberpunk styling, neon, excessive rust, or asylum imagery.
- Validate scale, normals, UVs, material slots, pivots, triangle count, texture size, and compression before integration.

## P0 — Communications room heroes

### Radio transceiver

- **Registry ID:** `radio-transceiver`
- **Target size:** 0.95 × 0.36 × 0.48 m
- **Named parts:** `channel-1` … `channel-5`, `frequency-dial`, `ptt-key`, `display`
- **Budget:** 12k–22k triangles; 2K base color; 1K ORM/normal if required
- **Acceptance:** Period-correct desk transceiver; tactile controls; five physical selectors; no touch UI; stable screen plane; separate PTT key; cable exit at rear.

### Push-to-talk microphone

- **Registry ID:** `ptt-microphone`
- **Target size:** approximately 0.18 × 0.39 × 0.18 m including stand
- **Named parts:** `ptt-cap`, `grille`, `stem`
- **Budget:** 8k–15k triangles; 1K–2K base color
- **Acceptance:** Weighted base, dark woven grille, worn momentary switch, coiled cable, no gaming aesthetic.

### CRT station display

- **Registry ID:** `crt-monitor`
- **Target size:** 0.82 × 0.68 × 0.58 m
- **Named parts:** `screen`, `power-led`, `cabinet`
- **Budget:** 18k–30k triangles; 2K base color
- **Acceptance:** Deep cabinet, aged bezel, subtle curvature, muted phosphor screen area, no baked dashboard content.

## P1 — Environment and landmarks

| Asset | Request | Acceptance |
|---|---|---|
| Architecture kit | Modular walls, door frames, bulkheads, supports, ducts, ceiling zones | Metric scale; reusable sections; collision proxies match widened doorway plan |
| Industrial desk | 3.2 × 0.9 × 0.9 m | Worn laminate, steel legs, cable cutouts, modesty panel |
| Pump assembly | 0.7 × 2.1 × 1.2 m | Motor, gauge, needle, bolts, pipes; preserve clear service lane |
| Breaker cabinet | West-facing, 1.8 m high | Separate animated red handle pivot; readable physical label plates |
| Frosted window | 3.84 × 1.08 m opening | Cold transparency, frost geometry, no expensive transmission requirement |
| Exterior station/tower | Optional GLB set | Layered near-to-far parallax; limited visibility; beacon remains independently animated |
| Storage racks | 1.0 × 2.1 × 1.2 m | Steel frame, original supply crates, restrained wear |
| Bunk telephone | 0.34 × 0.20 × 0.26 m | Separate receiver; period office design |
| Airlock | 2.25 m high sealed door | Separate wheel/spokes reserved for future interaction verbs |

## P2 — Small props and textures

- Cassette recorder with separate door and reels.
- Desk lamp with physical switch and warm shade.
- Logbook, papers, and fictional 1998 team photograph.
- Keyboard with merged key mesh and one interactive root.
- Coiled cables as reusable curve assets.
- Painted steel, laminate, aluminium, rubber, paper, and frost material set.

## Audio production requests

Procedural Web Audio is the default for responsive loops and state changes. StepAudio Gen may be auditioned later only after budget approval for:

- Antarctic wind bed.
- Distant metallic impacts.
- Structural creaking.
- Generator/relay restoration texture.

Acceptance: no music, no voices, no horror cliché, seamless loops where needed, restrained dynamics, and deterministic fallback to procedural sound.

## Integration checklist

1. Inspect with `gltf-transform inspect` or equivalent.
2. Validate metric bounds against the registry.
3. Confirm named parts and pivots survive optimization; do not flatten interactive nodes.
4. Assign PBR materials and replaceable screen planes.
5. Attach simplified collision proxies.
6. Compress with meshopt/DRACO and verify decoder fallback.
7. Load behind the Relay route with procedural fallback.
8. Capture normal, failed, emergency, and restored states at both target resolutions.
9. Replay the full encounter through real input.
10. Profile draw calls, triangles, texture/GPU memory, load time, and frame-time percentiles on RTX 2070.
