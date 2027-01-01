# DEAD AIR Asset Manifest

All dimensions are real-world targets for scene composition. Polygon and texture budgets are deliberately below Tripo/Fal maxima for browser performance.

## Hero asset 1: CRT communications monitor

| Field | Value |
| --- | --- |
| Purpose | Primary display for the existing React workstation and SVG map |
| Priority | P0 |
| Recommended method | fal concept image -> Tripo H3.5 image-to-3D -> GLB |
| Physical dimensions | 0.62 m wide × 0.48 m high × 0.52 m deep |
| Polygon budget | 18k–30k triangles |
| Texture resolution | 2048² base color; 1024² ORM/normal if PBR is used |
| Placement | Center of desk, slightly off-axis, screen facing seated camera |
| Interaction | Screen is a crisp CSS3D/HTML overlay; power LED and cabinet are visual only |
| Generation prompt | See below |
| Acceptance criteria | Correct 4:3 silhouette; deep cabinet; aged charcoal/olive plastic; readable emissive screen area; no modern bezel; no brand logos; cable exit at rear; stable UVs; under 30k triangles |

### fal concept prompt

```text
Product concept photograph of a fictional 1996 military-scientific CRT communications monitor, three-quarter front view, isolated on a neutral dark studio background. Deep charcoal painted metal cabinet with faded olive control strip, thick aged bezel, subtle screen curvature, small amber status lamps, worn engraved labels, recessed screws, cooling vents, heavy black cable exiting the back. Screen emits muted phosphor green technical schematic light. Realistic materials, restrained wear, industrial utility, no brand names, no logos, no readable text, no people, no neon, no cyberpunk styling. Sharp silhouette, physically plausible scale, soft museum lighting, high detail.
```

### Tripo 3D prompt

```text
A compact 1996 military-scientific CRT communications monitor, thick charcoal metal cabinet, faded olive lower control strip, deeply recessed curved glass, small amber pilot lamps, ventilation slots, screws and cable strain relief. Game-ready static prop, front-facing screen plane, no text, no logos, no characters. Realistic hard-surface geometry, conservative bevels, clean UV layout, PBR base color with subtle roughness variation.
```

## Hero asset 2: Military radio receiver

| Field | Value |
| --- | --- |
| Purpose | Physical source of channel selection and radio audio |
| Priority | P0 |
| Recommended method | fal concept image -> Tripo H3.5 image-to-3D -> GLB |
| Physical dimensions | 0.48 m wide × 0.18 m high × 0.32 m deep |
| Polygon budget | 12k–22k triangles |
| Texture resolution | 2048² base color; 1024² ORM/normal |
| Placement | Left of CRT, angled toward the operator |
| Interaction | Channel keys and tuning dial may animate; UI remains authoritative |
| Generation prompt | See below |
| Acceptance criteria | Period-correct rack/desk receiver; tactile knobs; speaker grille; frequency window; channel lamps; coiled cable; no modern touch UI; under 22k triangles |

### fal concept prompt

```text
Product concept photograph of a fictional 1996 military-scientific HF/VHF radio receiver on a dark industrial desk, three-quarter front view. Faded olive painted metal chassis, charcoal rubber knobs, recessed speaker grille, amber frequency display, five physical channel keys, small analog meter, worn labels, rack ears, heavy coiled cable. Muted phosphor and amber lighting, realistic dust and edge wear, no brand names, no logos, no readable text, no people, no neon. Crisp utility design, physically plausible, high-detail product photography.
```

### Tripo 3D prompt

```text
1996 military desk radio receiver, rectangular faded olive chassis, black rubber tuning knobs, speaker perforations, amber frequency window, five tactile channel buttons, analog meter, vents and rear cable connector. Static game-ready hard-surface prop, clean topology, conservative bevels, PBR materials, no text or logos.
```

## Hero asset 3: Desktop push-to-talk microphone

| Field | Value |
| --- | --- |
| Purpose | Tactile focus for the player's voice instrument |
| Priority | P0 |
| Recommended method | fal concept image -> Tripo H3.5 image-to-3D -> GLB |
| Physical dimensions | 0.09 m wide × 0.16 m high × 0.11 m deep base |
| Polygon budget | 8k–15k triangles |
| Texture resolution | 1024²–2048² base color; 512²–1024² ORM/normal |
| Placement | Right of CRT, close to operator, coiled cable leading off desk |
| Interaction | PTT cap depresses on hold; UI button remains accessible fallback |
| Generation prompt | See below |
| Acceptance criteria | Heavy desk base; textured black grill; worn switch; realistic cable; clear silhouette; no oversized gaming mic styling; under 15k triangles |

### fal concept prompt

```text
Product concept photograph of a rugged 1996 desktop push-to-talk radio microphone, three-quarter view on a dark industrial desk. Heavy weighted black base, rectangular metal body, dark woven microphone grille, large worn olive PTT button, small amber indicator, tightly coiled black cable with strain relief. Realistic materials, subtle edge wear, institutional military-scientific hardware, no brand names, no logos, no readable text, no people, no neon, no gaming aesthetic. Crisp silhouette, high-detail product photography.
```

### Tripo 3D prompt

```text
Rugged 1996 desktop radio push-to-talk microphone, weighted black base, rectangular painted metal body, dark woven grille, large olive momentary switch, amber pilot lamp, coiled cable and rear strain relief. Static game-ready hard-surface prop with a separately modeled button, clean topology, PBR materials, no text or logos.
```

## Supporting environment assets

| Asset | Priority | Method | Budget | Placement | Acceptance |
| --- | --- | --- | --- | --- | --- |
| Industrial desk | P1 | Procedural or Tripo H3.1 | 8k–15k tris, 2K texture | Center room | Worn laminate/metal, cable cutouts |
| Frosted window | P1 | Generated texture + procedural geometry | 1–2K texture | Back wall | Cold blue exterior, condensation, no readable outside detail |
| Fluorescent fixture | P1 | Procedural geometry | <2k tris | Ceiling | Faded industrial housing, subtle buzz audio |
| Coiled cables | P1 | Procedural curves | 2k–6k tris | Desk/radio/mic | No clipping, plausible bend radius |
| Printed station documents | P2 | Generated texture or Canvas | 1K texture | Desk/archive | Period typography, no modern UI |
| Personnel photographs | P2 | Generated texture or licensed assets | 512²–1K | Wall/archive | Original fictional people, consistent 1998 styling |
| Emergency indicator lights | P1 | Procedural geometry + emissive materials | <1k tris | Radio/monitor | Amber/red only, restrained bloom |
| Metal vent | P2 | Procedural geometry | 1k–3k tris | Wall | Supports wind/ventilation audio |

## Generation and integration pipeline

1. Generate one concept image per hero asset with fal after budget approval.
2. Review silhouette and period correctness before any Tripo spend.
3. Upload approved image through Tripo `POST /v3/files`.
4. Submit image-to-3D with H3.5 `v3.5-20261108`, standard texture, and a conservative geometry target.
5. Poll `GET /v3/tasks/{task_id}`.
6. Convert with `POST /v3/models/convert` to GLB and `texture_size: 2048`.
7. Decimate/retopologize to the manifest budget if required.
8. Validate scale, normals, UVs, material slots, and screen-plane alignment.
9. Import only into the flagged Three.js route until approved.

No generation credits were consumed for this manifest.
