# DEAD AIR Visual Direction

## Direction

The player sits at a fixed first-person emergency communications workstation in a remote Antarctic research room in 1998. The interface is not a website floating in space; it is light emitted by a physical CRT inside a cold, maintained, slowly failing room.

References are used for atmosphere and interaction principles only:

- Stories Untold: physical-object framing and readable diegetic typography
- Iron Lung: claustrophobia, industrial utility, and restrained horror
- Killer Frequency: radio hardware as the center of interaction
- Observation: hard-science workstation credibility
- The Operator: isolated communications procedures and institutional dread

The environment, props, labels, layout, and narrative are original to DEAD AIR.

## Consistent visual language

- Charcoal painted metal, faded olive controls, black rubber, aged paper
- Phosphor green CRTs, amber warning lamps, emergency red only for failures
- Monospaced and condensed industrial typography
- Worn edges, screws, cable strain relief, engraved labels, subtle dust
- Cold fluorescent overhead light with weak warm desk illumination
- No modern glass panels, neon cyberpunk lighting, rounded SaaS cards, or decorative UI

## Option comparison

| Criterion | Option A: Enhanced fullscreen workstation | Option B: 2.5D environmental composite | Option C: Real-time Three.js workstation |
| --- | --- | --- | --- |
| Visual quality ceiling | Medium-high | High | Very high |
| Development time | Low | Medium | High |
| Performance | Excellent | Excellent | Good, hardware-dependent |
| Asset requirements | Generated textures, SVG, Canvas | One hero environment image plus layered props | GLB props, textures, lighting, optional maps |
| Integration complexity | Low | Medium | High |
| Accessibility | Excellent | Good with aligned HTML overlays | Good only with careful HTML/CSS3D treatment |
| Text readability | Excellent | Excellent if React stays HTML | Risk of blur/perspective distortion |
| Interaction reliability | Excellent | High | Medium-high |
| Hackathon demo impact | Medium | High | Very high |
| Regression risk | Very low | Low-medium | Medium-high |
| Cost | Low | Low-medium | Medium plus asset generation |

## Independent recommendation

**Use Option B as the near-term production direction.** It delivers physical-room immersion, preserves crisp React text and reliable input, and avoids staking the demo on real-time asset/lighting integration. Option A remains the safe default and fallback.

Option C has the highest ceiling, but it should be adopted only if the flagged prototype demonstrates stable frame times, readable UI, and reliable pointer/keyboard behavior on the target machines. The Three.js feasibility prototype will determine whether C is a future M4 route or remains an experiment.

## Prototype result

The flagged Three.js greybox rendered successfully and accepted real input through a CSS3D CRT overlay. However, headless software-WebGL measurement reached 13 FPS at 1920×1080 versus 39 FPS for the default DOM/SVG workstation. The prototype remains an experiment; Option B is still the recommended near-term direction. See [THREEJS_FEASIBILITY.md](THREEJS_FEASIBILITY.md).

## Asset platform findings

### fal

- Auth: `Authorization: Key $FAL_KEY`
- Sync: `POST https://fal.run/{owner}/{app}`
- Queue: `POST https://queue.fal.run/{owner}/{app}`
- Endpoint schema and pricing are model-specific.
- Documented examples include `fal-ai/flux/schnell` at $0.003/megapixel, `fal-ai/flux/dev` at $0.025/megapixel, `fal-ai/flux/pro/kontext` at $0.04/image, and `fal-ai/nano-banana-pro` at $0.15/image.
- Commercial usage is model-specific and must be checked before production.

### Tripo

- API v3 base: `https://openapi.tripo3d.ai/v3`
- Auth: `Authorization: Bearer $TRIPO_API_KEY`
- Current model IDs include H3.5 (`v3.5-20261108`), H3.1 (`v3.1-20260211`), H3.0, P2, and P1.
- H3.5 supports up to 2M triangles, or 5M with detailed geometry; DEAD AIR should request far lower budgets.
- Output includes GLB and supports GLTF/GLB, FBX, USDZ, OBJ, STL, and 3MF conversion.
- H3.5 text/image/multiview-to-3D is documented at $0.30 without texture and $0.40 with standard texture.
- Tripo terms permit commercial use, modification, distribution, and licensing of outputs, subject to input rights and terms.

## Production pipeline

1. Generate a consistent concept image with fal.
2. Review silhouette, scale, wear, and period correctness before 3D spend.
3. Upload the approved image to Tripo and run image-to-3D with H3.5.
4. Request standard texture and PBR maps only if the target renderer benefits.
5. Convert to GLB with a 2048 texture target for web.
6. Decimate to the manifest polygon budget and validate UVs/materials.
7. Import into Three.js only after the prototype gate passes.

No fal or Tripo credentials were available or used during this assignment.

## Sources

- https://fal.ai/docs/documentation/setting-up/authentication
- https://fal.ai/docs/api-reference/inference-api
- https://fal.ai/docs/model-api-reference/image-generation-api/nano-banana-pro
- https://fal.ai/docs/model-api-reference/image-generation-api/flux-pro-kontext
- https://developers.tripo3d.ai/en/docs/introduction
- https://developers.tripo3d.ai/en/docs/models-and-versions
- https://developers.tripo3d.ai/en/docs/generation-image-to-model/standard
- https://developers.tripo3d.ai/en/docs/models-convert
- https://developers.tripo3d.ai/en/pricing
- https://developers.tripo3d.ai/en/terms
