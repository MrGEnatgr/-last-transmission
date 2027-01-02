# DEAD AIR V3 Asset Pipeline

## Scope and current status

The V3 scene loads the GLBs in `client/public/assets/relay-v3/` through `GLTFLoader` in `client/src/relay/V3Scene.ts`. The registry generator inspects those local files directly. It does not call a model provider, decode textures with a library, or modify the GLBs.

The original V3 integration did not generate assets. This follow-up integrated two user-supplied, pre-generated Tripo production assets without regeneration or live provider calls. Their raw sources, prompts, task IDs, checksums, and conversion tools are preserved under `assets-source/relay-v3/`.

## Reproduce the registry

From the repository root:

```sh
node scripts/generate-v3-asset-registry.mjs
```

The script writes `ASSET_REGISTRY_V3.json`. It sorts filenames and writes no timestamp or environment-specific path, so unchanged inputs produce byte-identical output. For each `*.glb` it records:

- Filename, byte size, and SHA-256.
- glTF node, mesh, and material counts.
- Triangle count derived from primitive accessors, including indexed/non-indexed lists, strips, and fans.
- Embedded image MIME type, source type, byte size, and PNG/JPEG dimensions where parseable.
- Named nodes and their node indices.
- The provenance model ID mapped by basename; `Relay04-plate.glb` maps to the `deck` provenance key.
- Runtime usage derived from the filename and the V3 loader/dressing code.

Legacy workstation and architecture GLBs have no entry in `provenance.json`; their `provenanceModelId` is `null` rather than an invented value.

## External production loading

Provider APIs belong to the offline production step, never the browser client. Production must:

1. Obtain and safeguard provider credentials outside the repository.
2. Submit an approved prompt or reference image to the external provider.
3. Poll the provider task outside the game and download every output.
4. Preserve the unmodified download and provider metadata before any conversion.
5. Inspect, normalize, and publish only the approved runtime derivative.

The existing runtime contract remains unchanged: `V3Scene.ts` resolves `${BASE_URL}assets/relay-v3/<filename>` and loads it with `GLTFLoader`. Do not add provider SDKs, API keys, or runtime generation calls to the client.

## Original-source preservation

The supplied immutable V3 archive is preserved at `assets-source/relay-v3/Relay04-V3-Source.zip` with SHA-256 `18480c7f9581cd8f2b71d9faff1cf208167dd9a75e5465e0222b0ae9f37a86c5`. Its `Tripo.json` provenance map is retained beside it. Keep future immutable provider originals outside the public web root, under `assets-source/relay-v3/originals/`. For each source, retain:

- The original GLB exactly as downloaded.
- Provider task/response JSON and the exact prompt or reference-image inputs.
- Provider/model ID, generation date, source URL, and license/usage evidence.
- SHA-256 of the original file.
- A record of every conversion, decimation, texture resize, and material edit.

Never overwrite an original with a normalized file. Publish derivatives to `client/public/assets/relay-v3/`, and keep `client/public/assets/relay-v3/provenance.json` as the basename-to-model-ID map. The provenance key for the floor plate remains `deck`, while the runtime filename remains `Relay04-plate.glb`.

## Inspection and normalization

1. Run the registry generator and compare hashes, counts, and image dimensions with the approved source.
2. Inspect hierarchy, bounds, normals, tangents, UV sets, material slots, texture color spaces, and animation clips. `gltf-transform inspect` may be used as an additional production tool, but is not required by the generator.
3. Normalize to meters, Y-up, and the V3 scene's existing forward/up conventions. Bake duplicate transforms and remove empty provider nodes only when doing so cannot damage an interactive pivot.
4. Preserve named interactive nodes. Do not flatten doors, breaker covers, switches, flashlight controls, radio selectors, keyboard controls, or replaceable display planes.
5. Keep texture budgets conservative: 2048 for hero base color and 1024 for supporting ORM/normal maps unless profiling justifies otherwise. Avoid expensive transmission.
6. Re-run the generator after normalization and review the before/after delta. A changed hash is expected for a derivative; the preserved original hash must remain unchanged.

## Pivots and collision

- Retain the gameplay pivots in `V3Scene.ts`, `stationAssets.mjs`, and `fittings.mjs` as the integration authority. The dressing code currently recenters, scales, and rotates imported art onto those pivots.
- Use floor-center roots for freestanding furniture and architecture, base-center roots for small props, hinge pivots for doors/covers, and emitter or grip pivots for handheld lights.
- Store pivot intent in provenance/normalization notes. Do not silently move an origin after a node has been bound to gameplay code.
- Author separate simplified collision geometry or sidecar collision bounds. Do not use high-resolution render meshes as collision. Name collision nodes explicitly and keep them out of material/texture processing where possible.
- Verify doorway clearance, stair/bridge edges, furniture footprints, cabinet door swing, and player camera clearance after scaling.

## Provenance and acceptance gate

A production asset is not approved until its registry entry has a valid SHA-256, expected counts and image dimensions, a documented pivot and collision contract, preserved named nodes, and a provenance model ID or a clearly documented non-provider source. Record any manual edits beside the original source hash.

Before publishing a derivative:

1. Load it through the actual Relay V3 route.
2. Check material assignment, texture orientation, scale, normals, and named-node bindings.
3. Exercise every affected interaction and collision path.
4. Capture normal, failed, emergency, and restored lighting states.
5. Profile triangles, draw calls, texture memory, load time, and frame time on the target browser/GPU.
6. Regenerate `ASSET_REGISTRY_V3.json` and retain the validation result with the production record.

## Supplied production assets

The former P0/P1 requests are now fulfilled by the supplied kit. The exact prompts remain in `assets-source/relay-v3/originals/jobs.json`; they must not be resubmitted for this integration.

### P0 — Industrial fluorescent ceiling fixture

Supplied as `Relay04-Fixture.glb`; integrated at the existing top mount `(0, 2.98, 3)` with independent `tube-a`, `tube-b`, and `diffuser` controls.

```text
Create a production-ready, metric-scale GLB of a worn late-1970s/early-1990s Antarctic research-station fluorescent ceiling fixture for a first-person horror game. The fixture is 1.72 meters wide, 0.42 meters deep, and approximately 0.44 meters high including ceiling brackets. It has a rectangular painted-steel housing, two exposed warm-white fluorescent tubes running left-to-right, recessed lamp sockets, a shallow removable diffuser, a dark steel wire guard, a rear ballast enclosure, two ceiling mounting brackets, aged fasteners, and a short conduit exit. Use restrained charcoal, faded olive, oxidized steel, yellowed plastic, and subtle edge wear; no heavy rust, no neon, no science-fiction styling, no branding, and no readable generated text. Model believable sheet-metal thickness, tube enamel, ceramic sockets, cable relief, and slight dust. Keep geometry under 12,000 triangles and textures at 2048 or lower. Use PBR materials. Preserve separate named nodes for housing-top, housing-left, housing-right, ballast-enclosure, tube-a, tube-b, diffuser, conduit, mounting brackets, sockets, and guard bars. Set meters, Y-up, floor/ceiling-mount pivot at the top center, and provide simple named collision proxies for the housing and brackets. The tubes and diffuser must be independently addressable for emissive lighting changes. No lights, cameras, animations, external URIs, or embedded executable data.
```

### P1 — Breaker interior components

Supplied as `Relay04-Internals.glb`; attached to the inner cover at `(0.309, 0, -0.058)` and rotated π about Y. The original cover, four switches, and indicator lamps remain separate and interactive.

```text
Create a production-ready, metric-scale GLB component set for the open interior of a late-1970s/early-1990s industrial electrical breaker cabinet in an Antarctic research station. Fit the existing cabinet interior, approximately 0.61 meters wide, 0.84 meters high, and 0.18 meters deep. Include two vertical galvanized mounting rails, exposed copper busbars, six numbered terminal blocks, two ceramic fuse holders with cylindrical fuses, two industrial relays, a small green control PCB with discrete chips, an analog meter with a separate needle, five neatly routed insulated wires, two cable glands, and a worn yellow danger plate with no readable generated text. Use painted steel, dark steel, copper, ceramic, rubber, aged PCB, and muted warning yellow. Keep the layout serviceable and uncluttered, with believable spacing, fasteners, wire bends, and restrained dust; no excessive rust, no glowing electronics, no modern consumer components, no branding, and no science-fiction styling. Keep the complete set under 18,000 triangles and textures at 1024 or lower. Use PBR materials. Preserve separate named nodes for mounting-rail, copper-busbar, terminal-01 through terminal-06, fuse-holder, fuse, relay-a, relay-b, pcb, pcb-chip, meter, meter-face, meter-needle, wire, cable-gland, and danger-plate. Set meters and Y-up, with the cabinet interior center as the root pivot, front facing the existing cabinet opening. Provide separate simplified collision proxies only for the rails, meter, and large relays; wires and small components must be non-colliding. No lights, cameras, animations, external URIs, or embedded executable data.
```
