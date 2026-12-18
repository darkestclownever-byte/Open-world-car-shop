# Third-party assets

## 3D vehicle
- **File:** `public/models/rally_suv_rescaldo.glb`
- **Asset:** Rescaldo 32 rally SUV model
- **Author:** Kayque Rotondo
- **Source:** https://github.com/kayquer/rally-cars-low-poly-3d-models
- **License:** CC0 1.0 Universal (see `public/models/RALLY-CARS-LICENSE.txt`)
- **Retrieved:** 2026-12-17

This previously used model remains in the project, but the active car is now Car Concept below. A procedural vehicle is the loading/failure fallback.

## Low-poly city, scenery, roads and props
- **Files:** `public/models/city/*.glb` (16 models)
- **Source:** https://github.com/kayquer/kit-cidade-lowpoly (Kit Cidade Low Poly)
- **License:** CC0 1.0 Universal; full text in `public/models/city/LICENSE.txt`.
- **Retrieved:** 2026-12-17
- **Used for:** houses, shop, petrol station, customer car, trees, rocks, hills, terrain, water, roads, street lights and signs. Models are reused in memory; some background buildings use simpler primitive scenery for performance, and primitives also remain as load-failure fallbacks.

## Surface textures
- **Grass:** "Dark grass" / grasslight-big by qubodup, based on work by the Blender Foundation and Lamoot. Copyright 2009 Blender Foundation, copyright 2009 Lamoot, copyright 2010 qubodup. [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). [Original source](https://opengameart.org/content/dark-grass); obtained from the [Three.js examples](https://github.com/mrdoob/three.js/tree/dev/examples/textures/terrain), resized and recompressed.
- **Asphalt color and normal:** ambientCG, [via tls-textures](https://github.com/itz019/tls-textures), CC0 1.0; resized and recompressed.
- A copy of these credits is bundled in `public/textures/ATTRIBUTION.txt`.

## Realism direction models
- `public/models/realistic/concept_car.glb`: **Car Concept**, © 2024 Darmstadt Graphics Group GmbH, model and textures by Eric Chadwick; based on a public-domain model by Unity Fan. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Source and legal notices](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept). The model contains Khronos Group logos, which remain trademarks. Mesh simplified with glTF-Transform 4.5.1 (ratio 0.4, error 0.002).
- `building1.glb`, `building2.glb`: Quaternius, [Downtown City MegaKit](https://quaternius.itch.io/downtown-city-megakit), CC0 1.0; `tree1.glb`–`tree3.glb`: Quaternius, [Stylized Nature MegaKit](https://quaternius.itch.io/stylized-nature-megakit), CC0 1.0. Optimized WebP conversions obtained from [Skyline Run](https://github.com/anshaneja5/skyline-run/blob/main/CREDITS.md); meshes further simplified (ratio 0.35, error 0.004). These are stylized, not photorealistic scans.
- `streetlamp.glb`: [Poly Haven street_lamp_01](https://polyhaven.com/a/street_lamp_01), CC0 1.0, processed geometry obtained from [On Your Left](https://github.com/openzigs/onyourleft).
- The app exposes attribution via **Asset credits**; source files remain locally bundled.

## Instanced landscape models
- `public/models/landscape/generated_fir_a-middle.glb` and `generated_oak_a-middle.glb`: generated with EZ-Tree; [On Your Left source](https://github.com/openzigs/onyourleft/tree/main/apps/web/public/realistic), generated tree output dedicated CC0 as described in its [asset policy](https://github.com/openzigs/onyourleft/blob/main/docs/adr/0049-open-asset-sources-for-the-realistic-world.md). These files are retained but the active streamed trees are the textured `public/models/realistic/tree1.glb` and `tree2.glb` documented above; these are stylized, not photogrammetry.
- `public/models/landscape/boulder_01.glb`: Poly Haven `boulder_01`, CC0, [source](https://polyhaven.com/a/boulder_01); optimized glTF from [On Your Left](https://github.com/openzigs/onyourleft/tree/main/apps/web/public/realistic).
- `public/basis/`: Three.js Basis Universal transcoder, Apache 2.0, distributed with Three.js. Used to decode the rock's KTX2 textures.
- Engine, wind, impact and service sounds are synthesized at runtime; no third-party audio files are used.

## Traffic, pedestrians, and workshop parts

The active roster is 30 local vehicle files: twelve Vinish.Dev models (CC BY 4.0, mirrored to RHD with Indian plates by [Gyrusk](https://github.com/Gyrusk/Car-Game/blob/main/CREDITS.md), subsequently simplified and resized), ten Mint models (CC0, AI-generated generic stand-ins, simplified), four Innerscene models (CC0), Car Concept (CC BY 4.0), and three Kayque Rotondo cars (CC0, stylized). They are different files, not licensed replicas of real Indian brands; some are similar in appearance. Names, attribution, links and modification notes are bundled in `public/models/traffic/CREDITS.txt`. Traffic loads only nearby actors rather than all vehicles at once.

Fifteen animated human models are bundled: seven MakeHuman/Quaternius CC0 models processed by police-command and eight Vinish.Dev rigged people (CC BY 4.0) obtained from Gyrusk. Thirty appearances vary clothing tint and height across the fifteen base meshes, not 30 separately modeled humans. Full attribution is in `public/models/people/CREDITS.txt`.

Thirty-one generic stock-level models from [Scitizia Parts 64](https://github.com/kayquer/scitizia-pecas-64) by Kayque Rotondo (CC0) and a Kenney wheel (CC0) are bundled under `public/models/parts/`. The garage shows a selection alongside simple procedural engine, steering, battery, glass and bucket props. They are not specific to each vehicle. The laptop catalogue saves purchased stock; the garage can consume shared parts for a selected car, improving one of seven simplified condition systems. Fitting is menu-based, without physical disassembly or realistic per-part simulation. See `public/models/parts/CREDITS.txt`.
