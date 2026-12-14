# Pier 07 scene and lighting guide

Start with `src/world.mjs`. Its `world()` function builds a fresh static scene for the browser and the offline lighting exporter. Make structural changes here or in a generator called by this function. This keeps geometry, lightmap coordinates and collision in agreement.

## Walk the layout

Coordinates are right-handed, in metres. Y points up. Facing the water at negative Z, the workshop is on the left at negative X and the warehouse on the right at positive X. The player starts with feet at `[0.35, 0, 11.8]` and a nominal eye height of 1.65 m. The movement limits in `src/movement.mjs` are X from −12 to 12 and Z from −18.8 to 12.7. Distant shoreline buildings are scenery.

The following points are **(X, Z)**. Follow each line in order, turning at the listed corners. Each side route connects to the main lane.

| Route | Walkthrough |
| --- | --- |
| Main lane | (0, 9) → (0, −17) |
| Workshop | (0, 3.7) → (−7.25, 3.7) → (−7.25, −6) → (0, −6) |
| Warehouse | (0, −0.4) → (7.75, −0.4) → (7.75, −11) → (0, −11) |
| Second warehouse arch | (0, −6.65) → (7.75, −6.65), joining the warehouse route |

The workshop has a 3 m opening between sliding doors at X = −3.6 and a side exit at Z = −4. The warehouse has two open arches at X = 4.5 and a side exit at Z = −9. For an eye-height review, check the door tracks from below, turn back toward the bright quay from each workshop bench, and look inland from the warehouse arches toward the boat in its cradle. Walk all five thresholds in both directions.

## Review the walk

The ten viewpoints and the turns between them live in `tools/walk.mjs`. The east arch closest to the water is a short out-and-back detour before the quay. The offline world test drives the standing player from spawn through all ten positions and back using the 120 Hz movement controller. It uses the actual static collision boxes, with no patrol present. The test checks each stop within 2 mm of its stated coordinates and checks eye height throughout. The visual review uses stills from the same camera positions with the HUD hidden. The match recording uses a separate live input route.

After changing the layout, rebuild the plan with `node tools/walk.mjs`, refresh the images with `python3 tools/stills.py`, then run `python3 tools/review.py SALVO-Pier-07-Review.html`. The world test rejects a stale plan, a blocked stop or a broken return route. The standalone game excludes the review data.

## Lighting at the thresholds

The canopy lamps in `inland.mjs` and the arch lights and ceiling pendants in `architecture.mjs` share their positions with `surfaces.mjs`. The practical lights fade across the masonry thickness. The overhead shades cast down toward the walls, work surfaces and floor. The room masks approximate obstruction. Small objects cast no additional local shadows from these lights.

The shoreline forms a separate ring of real terrain and buildings. A field of gullies breaks the terraces behind the promenade. The renderer projects cloud shading along the sun direction on the hills, then samples a thin layer of high humidity in four steps along distant view rays. The reflected views use the same world positions. This pass changes the scenery outside the lighting export and leaves the traced triangles unchanged.

## Where to edit

| File under `src/` | Responsibility |
| --- | --- |
| `world.mjs` | Primitive builders, material registry, seeded generator calls, quay paving, drains and atlas packing |
| `cargo.mjs`, `inland.mjs` | Freight crates, return walls, clock and dispatch yard |
| `architecture.mjs`, `workshop.mjs` | Riveted sliding doors, steel rollers, wall brackets, fitted arch shutters, practical lights and work bays |
| `green.mjs` | Five-lobed leaves and buds, ivy, three-strand mooring rope, poles and overhead services |
| `harbor.mjs`, `shoreline.mjs`, `derrick.mjs` | Terraced coast, hillside towns, harbor crane, trawler and sailboats |
| `debris-worker.mjs`, `scatter.mjs` | Independently seeded fallen foliage and stone scatter, outside the bake |
| `enamel.mjs` | Painted wayfinding plates, border wear and oxidation seeded by sign text |
| `surfaces.mjs`, `daylight.mjs` | Texture preparation, signs, lighting lookup, surface shaders, cloud deck and aerial perspective |
| `batches.mjs` | 12 m spatial cells near the pier, 46 m cells on the coast, angle-weighted terrain normals |
| `exposure.mjs` | Weather protection under roofs and local occlusion around obstacles |
| `water.mjs` | Sea surface, wave dispersion, waterline foam and reflected daylight |
| `engine.mjs` | Static world assembly, sunlight depth map, reflected camera and render passes |
| `play.mjs`, `movement.mjs` | Player collision, movement limits, view and session logic |

Keep generator order stable. Each receives its own seeded random stream based on its index. Use the supplied `rng()` for variation. Adding a call advances the sequence for subsequent items in that generator.

- Use `box(material, center, size, options)` for structural pieces. Supply full dimensions and XYZ Euler rotations in radians. Beam and tube endpoints are world positions. For custom triangles, wind vertices counterclockwise as seen from the lit side. The winding sets the bake normal.
- Set `solid: true` on walls and blocking props. A rotated solid still produces an axis-aligned bounding box. Split walls around openings and keep lintels above head height. Thin trim can remain decorative.
- Set `bake: true` on large architectural boxes. Eligible faces have both dimensions above 0.41 m. The packer excludes low undersides, reserves two texels per edge and lowers density if necessary. A change to one piece can move other charts. Unmapped triangles have lightmap UVs of `[-1, -1]`.
- Keep material indices aligned with the shader in `surfaces.mjs`. The nine cells of `assets/harbor.png` run row by row from ochre through red. `assets/paving.png` supplies the tenth layer. The browser prepares 512 × 512 tiles and derives relief and roughness from brightness. The baker uses the material's representative linear RGB multiplied by its tint. If a texture changes substantially in brightness or hue, update `base` in `world.mjs` and rebake.

## Weather and water

Rain exposure comes from upward-facing roof triangles projected onto the 28 m × 33 m quay. The mask stores 12 samples per metre. A separable tent filter softens the eave transition. The second channel darkens paving near solid objects. Moving a roof changes puddle placement on the next load. Keep the roof material on structural slopes.

The harbor surface is 0.62 m below the street. Four gravity waves displace a nonuniform grid, with higher frequencies confined to the near field. To add a fixed vessel, extend its hull through the waterline. The renderer intersects geometry with the tide plane to derive a distance field and uses that field to concentrate foam at hulls, piers and buoys.

The street and harbor use different mirrored cameras. The horizontal pavement pass covers puddles throughout the playable area. The harbor pass uses the lower sea level and a coastal subset of the batches. Test both from the quay and from a low stance in the lane.

## Rebuild lighting

Run from the Pier 07 directory (`modes/pier-07` in the full repository) with Node.js, Bash, a C++17 compiler with threads, and Python 3 for the transport tests. The baker writes little-endian floats. Set `CXX` to select the compiler. `LIGHTING_TMPDIR` can place large geometry exports on a separate volume. The compiled tracer runs from the usual executable temporary directory.

```sh
python3 tests/bake.py
bash tools/lighting.sh 768 4
sha256sum assets/* vendor/* references/* > assets.sha256
node tests/world.mjs
node tests/take.mjs
```

On macOS use `shasum -a 256 assets/* vendor/* references/* > assets.sha256` for the checksum step.

The two shell arguments are samples per receiver and worker count. The script fixes the diffuse bounce limit at five. **It replaces all four lighting artifacts in `assets/`**, including when run at a reduced sample count. Rebuild at 768 before shipping. For a disposable test bake without changing those artifacts, run the two stages separately.

```sh
work=$(mktemp -d)
node tools/scene.mjs "$work/scene.txt" "$work/scene.json"
bash tools/bake.sh "$work/scene.txt" "$work/lightmap.bin" "$work/probes.bin" 16 5 4
```

1. `tools/scene.mjs` exports every mapped triangle plus triangles with at least one vertex satisfying both `abs(x) < 30` and `abs(z) < 32`. Distant scenery can therefore appear on screen without contributing indirect light. The exporter records a SHA-256 of the text input in `scene.json`.
2. `tools/bake.sh` compiles `tools/bake.cpp` in a temporary directory. The tracer builds a four-way BVH, rasterizes chart receivers, and samples the sky, emissive geometry and bounced sunlight. The browser shades direct sunlight at the receiver using a filtered 2048 × 2048 depth map updated each frame to include the patrols. If changing time of day, match the direction in `engine.mjs` and strength in `surfaces.mjs` to the settings in `tools/bake.cpp`.
3. `lightmap.bin` stores a 384 × 384 lower-left-origin RGB irradiance atlas. `probes.bin` stores a 12 × 4 × 17 grid at 2 m spacing from `[-11, 0.5, -19]`, X varying fastest. Each probe stores four RGB coefficients in order C0, Cx, Cy, Cz. Both files are headerless float32. The shader uses the atlas on mapped faces, evaluates the directional grid on nearby unmapped surfaces, and uses a sky approximation farther away.
4. `bake.json` records the actual work. The static scene contains 299,918 triangles. Of those, 186,418 participate in the bake. The atlas has 81 charts, 83,615 mapped texels and 816 probes. At 768 samples this gives 64,843,008 primary paths. This count excludes subsequent bounce and visibility rays.

## Verification and limits

`tests/bake.py` checks small synthetic scenes for sky integration, chart padding, occlusion, bounce depth, probe order, repeatability across worker counts and truncated input rejection. `tests/world.mjs` checks reconstruction, triangle data, chart seams and gutters, collider bounds, the exported scene hash and bake counts. Its route checks sweep a continuous 0.80 m square with 1.86 m headroom along the four lines above. This leaves clearance around the runtime player's 0.29 m radius and 1.78 m height.

`tests/environment.mjs` checks roof shelter, sea level and coastline samples, hard versus smooth normals and the batch vertex count. `tests/movement.mjs` checks braking, headroom and crouch transitions.

`tests/take.mjs` runs the recorded route through the gameplay controller. It checks eye height, continuity, six clear sightlines through static geometry, and matching game events at 60 and 24 frames per second.

The scene hash covers exporter input only. Changes to the tracer, sky or lighting constants require a fresh bake even when the hash stays the same. The offline checks cannot detect decorative geometry crossing a path, light leaks or exposure shifts. Recheck those at eye height after rebuilding.
