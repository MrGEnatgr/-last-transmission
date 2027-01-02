# DEAD AIR | Relay 04
StepFun handoff for integration/v3-environment at 42325fe

Copy the kit's client and assets-source trees into the repository, preserving other files. Run git apply --check against integration.patch, then git apply with the same path from the repo root. Merge the two model IDs from jobs.json into the existing provenance.json following its naming convention. Update the asset registry and tests that enumerate files. Keep originals and tools outside the public web root. Check usage rights in the Tripo account before release. Original provider responses and license evidence are not bundled.

The lamp uses a top mount at (0, 2.98, 3). Independent emitting tube sleeves and a translucent diffuser sit over Tripo's fused steelwork and tubes. The breaker insert mounts to the inner cover, center (0.309, 0, -0.058), rotated pi about Y. Passive components including the meter are a single textured mesh. Preserve the original four switches and lamps. Both GLBs are metric and need no special decoder.

Local checks passed for patch application, esbuild transpilation, isolated Three.js loading with stubbed image decoding, five light modes and switch clearance using bounding boxes at one-degree increments from 0 to 140 degrees and three switch poses. Preview is a Blender render. Run typecheck, unit tests, build and Chromium flows. Inspect the actual player camera, breaker targeting and cover swing, emergency darkness, brownout and restored lighting. Check frame times on hardware. Report any issues with screenshots before merging.

Conversion used Node meshopt decoding, Blender 4.3.2 axis and scale normalization, mesh decimation, panel depth reduction, panel texture resizing and JPEG export. To reproduce, work in a temporary copy of tools, add both raw GLBs, run npm ci and for each name Fixture and Internals run the following with NAME replaced.

    node decode.mjs NAME
    blender -b -P dec.py -- NAME
    blender -b NAME.blend -P finish.py -- NAME
