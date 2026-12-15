# SALVO • Environment review

[Compare the current Old Town stills](../old-town-benchmark.md). The [4K capture tool](../../tools/vellara_stills.py) records the district, shops, rooms and close details as separate sets. It verifies each weather and build pairing before packaging the untouched PNG files. The [capture index](vellara-4k.json) records the camera positions, lens angles and SHA-256 digests of the frames and downloads.

For the [earlier Bakers’ Row stills](../bakers-row-interiors.md), compare the two shop walls and both upstairs rooms. For the earlier Old Town deliveries, start with [the shop and tree bed studies](../old-town-deliveries.md#visual-targets). Use [the matching camera routes](../old-town-deliveries.md#capture-the-same-walk-twice) to inspect 64 views at the player’s standing height, or select 15 highlights for a shorter 4K weather comparison. The three narrowest lenses are for inspecting bottle labels. For a moving view, follow [the five walk stops](../old-town-guide.md#morning-deliveries).

The nine locations cover all eight Classic maps and Sublevel Five in Zombies. Use the [map review register](../map-reviews.md) for district coverage and sign-off. Open [the comparison viewer](index.html) from a local checkout, or run the capture protocol to embed all nine comparisons into a single HTML file. Use the arrow keys to step through locations. Click a capture for a full-width inspection. The left image in each pair is generated concept art. The right image is an earlier engine capture at player eye height with the HUD hidden. The Pier 07 still comes from the waterfront reference scene.

| Location | Match the reference through | Render |
|---|---|---|
| Vellara · Old town | Bell tower, wet mosaic apron, stone arcade, hanging plants | [Square](frames/vellara.webp) |
| Vellara · Pier 07 | Workshop entry, quay silhouettes and patchy reflections | [Waterfront](../../modes/pier-07/docs/stills/entry.jpg) |
| Ferro Yard | Dispatch clock, freight doorways, glazed office bays | [Dispatch](frames/ferro.webp) |
| Kessa Ridge | Warm glazing, cold snow, split timber, massed firs | [Cabin](frames/kessa.webp) |
| Harra Wells | Striped canopies, mud walls, produce stalls | [Market](frames/harra.webp) |
| Kestrel Valley | Flowering vines, pale limewash, worn track | [Bend](frames/kestrel.webp) |
| Qarat Basin | Date grove, bright rim, gravel and low scrub | [Grove](frames/qarat.webp) |
| Varn Crossing | Arch and waterwheel, dappled banks, boat | [Channel](frames/varn.webp) |
| Sublevel Five | Tile band, damp floor, corroded doors, overhead fixtures | [Transfer](frames/transfer.webp) |

[East Little Square](../old-town-bookseller.md) compares the [two-view bookshop reference](vellara-bookseller.webp) against the finished room from both directions. Use `--bookseller` for the twelve native camera positions.

[Coast board](coast.webp) covers Vellara old town, Ferro, Kessa and Harra in reading order. [Inland board](inland.webp) covers Kestrel, Qarat, Varn and Sublevel Five. [Pier 07](../../modes/pier-07/references/target.png) has its own full frame. These boards and the Old Town and Ferro studies below are original image-generation outputs. They remain in the documentation and are excluded from the game bundles.

For a closer comparison, [follow the morning deliveries](../old-town-deliveries.md) and [turn back toward the stairs](../vertical-access.md#the-view-back-to-the-stairs). Both viewers keep art targets separate from live captures. Compare the smallest details against the original frame at full size before assessing the whole room.

## Capture protocol

For Classic maps 0–6, the district harness places the local simulated player at each camera mark. It checks the accepted feet position, gets the eye height from simulation state and executes the regular world, lighting and post-processing passes. Player models and overlays are suppressed. The capture uses a fixed layout seed. The transfer hall harness temporarily exposes the local camera inside the browser test. For Pier 07, use the [Classic browser check](../environment-checks.md#check-the-waterfront-in-classic) for the current match and Theater. Use the [waterfront reference cameras](../../modes/pier-07/docs/review.html) to compare the source scene at fixed headings. The [Old Town body camera](#old-town-body-camera) is a separate inspection walk.

**Recreate** from the repository root with Python 3, Playwright, Chromium and ImageMagick. Set CHROMIUM for a nonstandard browser path. On a Linux desktop with GL, set PIER_MESA=1 and DISPLAY. No network access is required for the tests themselves.

```sh
python3 tools/bundle.py
python3 tools/environment_assets.py
python3 tools/test_environments.py --out /tmp/classic --width 1280 --height 720
python3 tools/test_environments.py --out /tmp/wet --tier 3 --rain --maps 0 1 4 6 0 --shots 1
python3 tools/test_environments.py --out /tmp/targets --tier 3 --targets --breakables --width 1280 --height 720
python3 tools/test_sublevel_environment.py --out /tmp/ward --width 1920 --fov 60 --views transfer transfer-deep --play
python3 tools/visual_review.py --collect /tmp/targets /tmp/ward --tiles
python3 tools/bundle.py
python3 tools/bundle.py --check
python3 tools/visual_review.py --out /tmp/SALVO-Visual-Targets.html
```

The collection step writes eight WebPs for the seven original districts and the transfer hall. With `--tiles`, the seven district views and the [waterfront entry still](../../modes/pier-07/docs/stills/entry.jpg) supply the eight Classic map thumbnails. The [capture ledger](captures.json) stores the waterfront source and tile hashes under `pierTile`. Full-size review images and concept boards stay outside the game. The source digest identifies the capture build before repacking those thumbnails. Browser version, GPU and texture filtering can affect rasterization. The hashes check the recorded files. Cross-device raster output may vary.

For a second-build review, run the default three cameras per map against both HTML files with the same viewport and quality. Then run `python3 tools/compare_environments.py BASELINE CURRENT --out /tmp/compare.html`. The viewer checks native camera alignment, filenames and image hashes before producing the wipe comparison.

### Comparing one district

Capture the same camera route from the previous and current game. For example, run these commands with your two Classic HTML files in the repository root.

```sh
for version in previous current; do
  python3 tools/test_environments.py "$version.html" --maps vellara --tier 3 \
    --width 1280 --height 720 --fov 63 --out "/tmp/rooms-$version" \
    --view 21.96 28.13 17.97 .98 23.22 --view 8.5 -1.22 11.64 .99 0 \
    --landing 12 1 -23.63 3.53 -26
done
python3 tools/compare_environments.py /tmp/rooms-previous /tmp/rooms-current \
  --walk --labels 'Water jars' 'East Arcade' 'Upstairs' --out /tmp/rooms.html
```

The viewer follows the baseline order. Each original camera must have a matching filename, position, eye height, target, lens, viewport, weather and render settings. Extra views in the current run stay out of the comparison. Omit `--labels` to derive titles from filenames. Drag the divider or use the Before and After buttons. Capture details lists the hashes and camera coordinates. The default seven-map review still requires three views on each map.

## Material sources and limits

The primary art is procedural geometry and shader work in [src/environment](../../src/environment). The stone, timber, ground and wall scans come from Poly Haven, licensed CC0. See [common](../../src/assets/environment/common/CREDITS.txt), [coastal](../../src/assets/environment/riviera/CREDITS.txt) and [desert](../../src/assets/environment/oasis/CREDITS.txt) credits. Their manifests contain the source URLs and hashes. To verify the cook, save each original JPEG under its URL basename and run `python3 tools/environment_assets.py --originals /path/to/originals`.

Vellara Old Town and Pier 07 are two maps in one game. Both use the bundled Classic WASM simulation. New local Old Town and Ferro Yard matches open the surveyed buildings, while older replays keep their recorded collision layout. Pier 07 uses the [shared waterfront scene](../../modes/pier-07/src/world.mjs) and its own baked lighting. The workshop and warehouse have fixed geometry. The original timed patrol remains a developer reference. The Classic wet streets and Varn river use one scene reflection at a time on supported quality tiers. The transfer hall has a separate local material response. Captures validate the camera, geometry and render path. Frame pacing requires separate measurements on target hardware.

## One-location lighting and camera review

Work on one level from the scene export through the final camera check. For Vellara's old town, start in the repository root. Use the same Chromium build for comparisons. The exporter requires the offline Chromium setup above. The tracer needs a C++17 compiler. Its temporary executable must live on a volume which allows execution.

```sh
work=$(mktemp -d)
python3 tools/test_environments.py --source --map vellara --tier 3 --export-light --out "$work/geometry"
node tools/test_vellara_bench.cjs "$work/geometry/vellara.scene"
python3 tools/bake_environments.py --source "$work/geometry" --maps vellara
python3 tools/test_environments.py --source --map vellara --tier 3 --coverage --breakables --width 1280 --height 720 --out "$work/eyes"
```

The bench check matches all ten downward-facing light strips in the bake to their fixtures on the corresponding walls. The two tool racks on Bakers’ Row share a wall with their respective lights. The [counter walk](../vertical-access.md#old-town-counter-checks) shows their direct light and the shelf contact shadows.

For an offline, keyboard-navigable comparison, run `python3 tools/angle_review.py "$work/eyes" angles.html`.

Review all eight PNGs. The first matches the visual target, the next four turn the camera in 72-degree increments at the same native eye position. Three further compositions check the walking routes. Confirm the foreground, the opposite sides of the buildings and the way the light falls at the feet of objects. These are sample points. A successful run cannot certify every possible player angle.

To record new evidence for an unchanged menu tile, use `python3 tools/visual_review.py --update "$work/eyes" --keep-tile`. The recorder checks the thumbnail against its saved hash before writing. It preserves the original game build in `tileSource` and the new build in `source`. This lets the map and collapse records identify the same playable file. Omit the option when intentionally replacing the in-game thumbnail and rebuild the bundle.

To refresh the menu as well, publish just this location.

```sh
python3 tools/visual_review.py --update "$work/eyes"
python3 tools/bake_environments.py
python3 tools/test_environment_lighting.py
python3 tools/bundle.py
python3 tools/bundle.py --check
```

Use the level key in place of `vellara` for another map in the seven-district harness. For Sublevel Five, the same `--update` command takes the output of the desktop transfer test instead. Each replacement saves its own capture hash. The original collection hash identifies the initial review, before later per-location replacements.

### Light transport

`tools/export_lighting.js` traverses the actual Classic level once after the seeded geometry and surface maps have loaded. It exports opaque, stationary world triangles near the play area, tinting their albedo by sampled linear texture color. The atlas uses the flat native floor, avoiding coincident layers of pavement. Cutouts, instances, breakable parts, small trim and moving objects are omitted. The tracer handles skylight and indirect sunlight. The game still draws the direct sun, real-time shadows, rain and the planar reflection. In rain, the indirect contribution is reduced.

The same BVH tracer as [Pier 07](../../modes/pier-07/tools/bake.cpp) reads an optional seven-line environment file. In order it supplies lattice counts, origin, spacing, sun direction, sun intensity in linear RGB, horizon and zenith. Defaults keep the separate Pier 07 bake unchanged. Each district base uses 768 samples and up to five diffuse bounces, for 15,728,640 primary paths. The 128 × 128 horizontal irradiance map occupies the first 128 rows of a 128 × 208 linear RGBA8 texture. Rows 128–159 store four 32 × 32 probe slices. Ferro places them at 0.5, 3, 5.5 and 8 m. Rows 160–191 store the signed first-order luminance moments. RGB is measured relative to the upward open sky integral. The shader blends bilinearly within each slice and between neighboring heights, deflecting the lookup away from walls. The result modulates the existing indirect diffuse term on textured opaque surfaces.

Old Town samples light at heights of 0.5, 2.2, 3.9 and 5.6 m. A 3 m plane would cut through several decks. The renderer reads the vertical spacing from the bake record, discounts zero-energy probes in masonry and lets the sky take over above the grid.

Rows 192–199 hold two 8 × 8 × 8 fields of RGB irradiance for the upper bell chambers. Rows 200–207 hold their signed moments. Heights range from 6.62 to 9.07 m. Each extra volume uses 45 cm spacing horizontally and 35 cm vertically. The shader biases a sample 11.5 cm along the surface normal and fades to the district at the shell. Alpha marks valid samples so masonry cannot drag down the result. The towers add 786,432 paths, for 16,515,072 stored paths across Old Town.

The sampler occupies 104 KiB, including 8 KiB reserved for both towers. The [manifest](../../src/assets/environment/lighting/manifest.json) records which levels have a bake, the mesh and output hashes, solar parameters and receiver counts. A level without a bake uses the existing ambient term. These are coarse probes. Expect less precise darkness near narrow openings than in the dedicated waterfront scene, which has per-face charts. Canvas texture rasterization and compiler floating-point differences may affect data hashes across machines.

### Old Town body camera

See [La Fonte](../old-town-la-fonte.md) for the **F** shortcut, twelve fixed views and the pitcher and display checks.

Use the [illustrated walk guide](../old-town-guide.md#walk-old-town-with-a-body-camera) for movement controls, all seventeen shortcuts and a route through the rooms. Use a new local Classic match for rain and structural damage.

**Reference study.** The [interior of Giotto’s tower](https://commons.wikimedia.org/wiki/File:Florence,_Italy,_Inside_Giotto%27s_Bell_Tower.jpg) gives the scale of a narrow landing. Compare the [worn treads and cool window light](https://commons.wikimedia.org/wiki/File:Campanile_di_giotto,_scalini_inetrni.JPG) with the [warm stair fixtures](https://commons.wikimedia.org/wiki/File:Campanile_di_santa_maria_del_fiore,_interno.JPG). The [bronze at the opening](https://commons.wikimedia.org/wiki/File:Interior_of_Giotto%27s_Bell_Tower-3.jpg) has a dusty body and a much brighter lip. Use those differences to judge metal, stone and the transition outdoors. These photographs informed the design. The walk draws its own geometry and materials.

**On the GPU.** Three.js r187 supplies scene transforms, cameras, buffers and WebGL 2. [Vellara’s direct response](../../src/environment/old-town-brdf.glsl) uses a rough diffuse lobe and height-correlated Smith GGX on participating opaque materials. Nine shadow comparisons filter the cached sun map. High quality applies depth-based ambient occlusion and a [ten-step single-scattering pass](../../src/environment/airlight.glsl) before bloom. Sun visibility changes along the camera ray. Rain keeps the mist but drops the shafts. Eligible planar reflections use half-float color if the device supports it.

**Highlights in Old Town.** [The joinery review](../old-town-joinery.md) covers the two entrances, weathering, poster adhesion and the tile in direct sun. On floating-point targets Old Town compresses bright highlights before ACES and shares the bloom energy across the active levels. Both changes run during play, photo mode and the walk. Output remains SDR. The low preset skips post-processing.

**Under motion.** The walk uses the native movement predictor and a 1.62 m standing camera. Distance drives stride. A separate walk model reuses the civilian leather boots, fits trouser folds between the hips and ankles and samples the native floor boxes under the heel and toe. The steady option removes camera roll, stride motion, vertical lag and optical distortion. The [meter](../../src/environment/exposure.glsl) averages log luminance over 135 weighted samples before bloom. It moves faster into sunlight than into shade and resets at each new location. Two alternating one-pixel targets store gain in two channels so small changes accumulate on RGBA8 as well as RGBA16F. The final pass grades and tone maps to sRGB. Fixed-exposure inspection and gameplay do not use this meter.

**Repeat the review.** Install the [capture tools](#capture-protocol). Use a fresh output directory. The browser check steps only the walk’s animation callback, sends movement and mouse input and saves the WebGL drawing buffer. It leaves the camera and shaders in control of the image. Keep focus on the browser for pointer lock. The resulting images validate resolution and framing. They cannot measure live frame rate.

```sh
work=$(mktemp -d)
python3 tools/build_old_town_walk.py --out "$work/Old-Town.html"
node tools/test_old_town_walk.cjs . "$work/Old-Town.html"
node tools/test_walk_feet.cjs
node tools/test_vellara_roofs.cjs
node tools/test_tower_probes.cjs
python3 tools/test_walk_exposure.py
python3 tools/test_walk_browser.py "$work/Old-Town.html" --width 3840 --out "$work/walk"
python3 tools/tower_walk.py capture "$work/towers" --source
python3 tools/tower_walk.py report "$work/towers"
```

For a [diffuse-only comparison](../studio-stack.md#bounced-light-review), keep the camera, sun, weather, occupancy and exposure identical between lighting bakes. For an art comparison, run `tower_walk.py capture` with `--entry` pointing at the previous Classic HTML. Supply the two output directories to `tower_walk.py compare`. Static irradiance still represents the original structure after a collapse. The dry, solo walk does not simulate matches or destruction.

### Fountain Square

Stand at the [edge of the square](frames/vellara-walk-piazza.webp), then look back from the [opposite side](frames/vellara-walk-arcade.webp). Use the [first study](vellara-study.png) to judge canopy depth, sightlines to the tower and the scale of the paving. The [close view](frames/vellara-walk-tree-bed.webp) shows the transition from damp stone to flower bed. All three positions follow the first three stops in the [district route](vellara-views.json). The solo walk meters exposure as you move. Use Classic with fixed exposure for comparisons between builds.

The four tree beds share the fountain’s bevel generator. Each block samples a continuous patch of the limestone scan. The mortar stays behind the cut edges. The two drains face the fountain. Check that the original 68 flags and 50 laundry panels still move overhead. At the east and west gates, look for the far orchards and farm shutters through the same haze as the slopes. Check both sun and rain.

Use the [body camera capture](#old-town-body-camera) for the three walk frames. To compare two Classic builds, save the earlier HTML as `$previous` and run the following with Bash.

```bash
work=$(mktemp -d)
node tools/test_vellara_trees.cjs
node tools/test_vellara_cloth.cjs
node tools/test_vellara_skies.cjs
node tools/test_vellara_horizon.cjs
python3 tools/district_review.py --capture vellara --out "$work/before" --entry "$previous"
python3 tools/district_review.py --capture vellara --out "$work/after" --entry index.html
mapfile -t labels < <(python3 -c "import json; print(*[v['label'] for v in json.load(open('docs/visual-targets/vellara-views.json'))['views']], sep='\n')")
python3 tools/compare_environments.py "$work/before" "$work/after" --walk --labels "${labels[@]}" --out "$work/changes.html"
```

Open `changes.html` for the 29 matched views and `after/review.html` for the art references and Pier 07. The [wet route and collapse review](#vellara-old-town-district-and-collapse-reviews) cover weather and structural changes separately.

### Gate streets

Follow the line of pots along the walls in [Spello](https://commons.wikimedia.org/wiki/File:A_colourful_corner_in_Spello,_Umbria.jpg). The [young bay](https://commons.wikimedia.org/wiki/File:20050515-007-laurus-nobilis.jpg) has alternating leaves on reddish shoots. Compare the [chalked pot rim](https://commons.wikimedia.org/wiki/File:Laurus_nobilis_111.JPG) with the [rolled lips and darker clay below the citrus at Castello](https://commons.wikimedia.org/wiki/File:Parco_di_Castello,_agrumi_01.JPG). The [gate models](../../src/environment/vellara-citrus.js) use a turned profile shared with the stairwell ferns. The photographs serve as references only.

The [gate placements](../../src/environment/verge.js) use the local coordinates of each wall. Look across the wet cobbles from both approaches and down at each saucer. The bay beside the east market rests on a stone bridging the raised drain. Four herb pots nest below the larger crowns. Check the folds and central veins in daylight and watch the leaves and their shadows move together. Look for a dark contact under each saucer in sunshine and rain.

The contact marks share one blended draw. Moving leaves share the verge batch. The plants follow the supporting wall when it breaks. The original street collision and route widths stay in place. The light baker omits details below its triangle threshold, so the precomputed scene and lighting inputs for these pots match the square build byte for byte.

Run the following with Bash. The first test checks both supported layouts, openings, wind bounds and shadow ownership. The second walks and sprints seven routes in the current native layout. It also checks the framing of eight close views and seven reverse views against the native boxes. Inspect the actual frames for anything outside those boxes.

```bash
work=$(mktemp -d)
node tools/test_verge.cjs
node tools/test_vellara_gates.cjs
read -ra views <<< "$(node tools/test_vellara_gates.cjs --views)"
for weather in dry rain
do
  option=()
  if [[ $weather == rain ]]; then option=(--rain); fi
  python3 tools/test_environments.py index.html --map vellara --tier 3 --portals \
    --width 1280 --height 720 --fov 65 --out "$work/$weather" "${option[@]}" "${views[@]}"
done
```

Use the same `views` and weather to [compare builds](#comparing-one-district). For the previous game, extract `index.html` from commit `64f4e48`. Poses 1–4 visit the two markets. Poses 5–8 visit both ends of Well Street. Poses 9–15 turn back along the fronts and behind the crates. The [West Gate](frames/vellara-gate-citrus.webp) and [Well Street](frames/vellara-gate-well.webp) examples use poses 1 and 11 with the same lens at 3840 × 2160.

For the full material check, include the fountain after the 15 stops so the basin and tile maps reach the GPU. Use the same Bash session.

```bash
python3 tools/test_environments.py index.html --map vellara --tier 3 --portals --rain --surface-audit \
  --width 1280 --height 720 --fov 65 --out "$work/materials" "${views[@]}" --view -1.25 -7.51 -.16 2.18 0
python3 tools/pier_materials.py --review "$work/materials"
```

### Pier 07 materials in Old Town

Stand on the tower runner and look across the first stair return. The paving courses should continue under the fringe and stop at the edge of the landing. Turn toward the mechanism. The turned brass should catch narrow highlights while the stone, worn paint and dark timber keep their different surface finishes. Walk up to the wardrobe in the bedroom and inspect the cloth at the foot of the bed.

| Previous landing | Pier 07 paving on the same landing |
| --- | --- |
| ![Rubble pattern repeated from the wall](frames/vellara-landing-before.webp) | ![Cut stone under the same rug](frames/vellara-landing-after.webp) |

The baseline is [bffe07e](https://github.com/Kamausi/Salvo/commit/bffe07e9cd73ed2705432f939b4801d68a59d573). These two frames use the same 73° field of view, fixed exposure and simulated stair route. No reference photograph is drawn behind a window.

**Source materials.** [The mirror tool](../../tools/pier_materials.py) repacks both 1254 × 1254 PNG sheets as lossless WebP. It checks every decoded RGBA byte and extracts the packing routine from [Pier 07](../../modes/pier-07/src/surfaces.mjs). Run it without flags after editing Pier’s inputs. Regeneration requires ImageMagick with WebP support. The normal offline check uses the [recorded hashes](../../src/assets/pier/sheets.json). The Classic build also uses [Pier’s checked-in scene modules](../../tools/studio/pier_classic.py).

Both scenes crop the same three-pixel borders, blend a twelve-pixel seam, flip once and pack wrapped slopes, roughness and height. Each array has ten 512 × 512 runtime slices. Pier resamples nine 412 × 412 harbour crops and one 1248 × 1248 paving crop to that size. The two arrays total 20 MiB before mipmaps. The relief is estimated from luminance. Twelve Old Town materials use these layers, including the mottled lower walls. The top faces of stone landings use the paving directly. Plaster and timber retain their original finish under the fine grain.

**At arm’s length.** Compare the wall at the right edge of the [clock mechanism](frames/vellara-walk-gearwork.webp) to the grout [under the runner](frames/vellara-walk-underfoot.webp). The wall uses [Charlotte Baglioni’s Plaster Stone Wall 02](https://polyhaven.com/a/plaster_stone_wall_02) under the fine layer. Both the diffuse and OpenGL normal maps were filtered from the original 4K scans to 2048 × 2048. The [manifest](../../src/assets/environment/campane/materials.json) pins the sources and conversion settings. Other districts retain their previous stone maps.

**Lighting.** [The light exporter](../../tools/export_lighting.js) integrates the paving in linear light. Follow [Light transport](#light-transport) to rebuild the indirect contribution after changing large surfaces. The direct sun, shadow filter, weather film, reflections and exposure continue to respond while walking.

**Review.** The camera can render at 3840 × 2160 independently of the material dimensions. To repeat the High rain audit, use an empty output folder. The first two cameras see the wet tile tracks and the last sees the piazza.

```sh
work=$(mktemp -d)
python3 tools/pier_materials.py --check
node tools/test_vellara_surfaces.cjs
node tools/test_vellara_alloy.cjs
node tools/test_vellara_counter.cjs
python3 tools/test_environments.py index.html --map vellara --rain --portals --tier 3 \
  --surface-audit --width 1280 --height 720 --out "$work/rain" \
  --view -10 10.96 -10 .065 9.90 --view -8.5 .95 -8.5 .04 2.0 \
  --view -1.25 -7.51 -.16 2.18 0
python3 tools/pier_materials.py --review "$work/rain"
python3 tools/test_environments.py index.html --maps vellara kestrel vellara \
  --surface-audit --tier 1 --width 640 --height 360 --shots 1 --out "$work/return"
python3 tools/pier_materials.py --round-trip "$work/return"
```

**Results in Chromium 156 on Mesa.** Both visits to Old Town use the same fountain camera. Three.js r187 can reuse one district’s compiled shader with another’s uniform table. The test checks that the painted walls, flower sheets and both Pier arrays return. The [square-page adapter](../../src/environment/vellara-pages.js) now shares uniform handles between shader variants. Leaving the district clears the array values. Returning fills the same handles before the first frame. A shader without the sampler skips the upload. Kestrel must have no active Pier layers.

| Check | Result |
| --- | --- |
| High in rain, 1280 × 720 | 161 of 161 surface textures meet the 512 px minimum on both axes. All 70 openings passed. |
| Low in dry weather, 640 × 360 | 160 of 160 meet it on both visits. The wet print mask only appears in rain. |
| Active materials with Pier detail, in visit order | 12 in Old Town, 0 in Kestrel, 12 back in Old Town |
| Base colour density | All 850 measured room groups meet 512 texels/m. This includes all 42 runners. |
| Local wall shadows | 196 contact charts at 52 samples/m on both visits. These are lighting data and excluded from surface totals. |

In this review, the 2560 × 2560 atlas combined a 1254 × 1254 ornament with finer yarn. The coarsest dyed cloth measured 573.5 texels/m, but 27 runners fell below 512 ornament texels/m, down to 281 on the largest. The [current wool baker](../old-town-textures.md#cooling-rack-and-runners) draws both the pattern and the yarn at full resolution. The independent 512 × 512 pile detail still repeats every half metre and follows the folds.

The single fountain view left nine materials outside the draw list. After saving the image, the [coverage check](../../tools/cover_surfaces.js) turned a copy of the camera twice from the same eye to compile them. See `surfaceCoverage` in each map record. The [bakery review](../old-town-bakery.md) uses a separate sixteen-view route to check the light at arm’s length.

To check the page filtering, run `PIER_MESA=1 xvfb-run -a python3 tools/test_vellara_filter.py`. The test draws the same continuous gradient with and without the page arrays at nine combinations of aspect, wrap and scale. On local Mesa the worst channel difference fell from 248 to 3 out of 255. The failure was visible as a dotted diagonal line through the painted flowers on the La Fonte pitcher. Review the `carafe` view of `--la-fonte` at native size.

The audit counts scene material textures and the active shader samplers. Each array counts once, using the dimensions of one layer. It excludes actors, shadow and render targets, post-processing and lighting data. Matching Three.js handles and texture revisions indicate upload. They cannot measure a device’s resident mip level. Room density uses base UV area over triangle area, grouped by material, room and floor. The inspection now assigns the 20 permanent ground runners by location, alongside 22 attached to raised floors. The game keeps the same structural ownership. The report in `environments.json` separates the base pattern, second UV set and world-space layers.

### Upstairs material review

Start at the [tower stairs](frames/vellara-walk-stairs.webp). The reference for the return is the [bell tower study](vellara-campane.webp). The rough outside wall frames the older dressed stone between the flights. Both towers use staggered joints and individually bevelled corners. Their recessed mortar and all courses fit inside the original 12 cm divider and leave with it during a collapse.

In the [West Arcade bedroom](frames/vellara-walk-bedroom.webp), compare the blanket and wallpaper with the [bedroom study](vellara-bedrooms.webp). The loom draws the four cuts at 1152 px per side, keeping the printed stripes and checks at their original spacing. Check both ends of the rug, then turn toward the casement to see the mineral rings against the opposite wall. Old Town’s 1152 × 1024 glass sheet shares the same normalized positions as the 512 × 1024 version used elsewhere.

Repeat the five eye-height views below with an [earlier build](https://github.com/Kamausi/Salvo/commit/deb80c54c7bb15c4c35d443592d27d332e622b90) and the current one. Both captures use the current review tools. The comparison preserves the field of view and checks the camera coordinates.

```sh
work=$(mktemp -d)
git show deb80c54c7bb15c4c35d443592d27d332e622b90:index.html > "$work/before.html"
for stage in before after
do
  entry=index.html
  if [ "$stage" = before ]; then entry="$work/before.html"; fi
  python3 tools/test_environments.py "$entry" --map vellara --tier 3 --surface-audit \
    --width 1920 --height 1080 --fov 62 --out "$work/$stage" \
    --view 1.295 18.69 1.295 3.82 23.69 \
    --room 8 1 -21.1 9.91 -22.86 13.22 -23.14 3.05 15.2 \
    --room 12 1 -19 -28.26 -20.36 -25.89 -22.14 3.56 -23.7 \
    --room 12 1 -19 -28.26 -20.36 -25.89 -20.04 2.72 -25.1 \
    --room 9 1 21.1 -9.91 22.94 -13.32 23.8 4.24 -14.5
done
python3 tools/compare_environments.py "$work/before" "$work/after" --walk \
  --labels 'Clock tower stair' 'West Market Street' 'West Arcade' 'The wool runner' 'East Market Street' \
  --out "$work/rooms.html"
```

### Tanners’ Lane

Press **7** in the standalone walk to start in the ground-floor workroom on West Tanners’ Lane. Walk forward to the counter and look slightly down. A length of ivory cloth is caught under the needle. The hanging measuring tape and the rolls on the counter each have their own pattern. Check the gilt Vellara lettering, the wound thread on the shelves and the brass pins at the corners of the stair sign. The [sixteen-view review](../old-town-tanners.md) includes the east handwheel and both sides of the workbench under different window light.

| [Earlier counter](frames/vellara-tailor.webp) | [Needle, bobbin and feed plate](frames/vellara-tanners-needle-west.webp) |
| --- | --- |
| ![Earlier fabric stack and casting](frames/vellara-tailor.webp) | ![Current workbench from West Tanners’ Lane](frames/vellara-tanners-needle-west.webp) |

The two views use different framing. For matched camera comparisons use the [workroom capture route](../old-town-tanners.md#repeat-the-visual-check).

**Reproduction.** The [earlier build](https://github.com/Kamausi/Salvo/commit/80ce1f9fc73665504049817bc97d44691bb6c0db) accidentally sampled both the rugs and sewing kit from the same print. The [new kit](../old-town-tanners.md) has a separate 2048 × 2048 sheet. The stair labels and delivery slips are redrawn from vector paths at 2048 × 2048. Their UVs, physical size and positions are unchanged. The tailor test checks that either kit can load first. The surface audit checks the sources actually bound to the rendered batches.

```sh
work=$(mktemp -d)
git show 80ce1f9fc73665504049817bc97d44691bb6c0db:index.html > "$work/before.html"
node tools/test_vellara_tailor.cjs
for pass in before after; do
  entry=index.html
  if [ "$pass" = before ]; then entry="$work/before.html"; fi
  python3 tools/test_environments.py "$entry" --map vellara --tier 3 \
    --surface-audit --width 3840 --height 2160 --out "$work/$pass" \
    --view -8.64 -27.56 -8.50 1.30 -25.29 \
    --view -8.34 -26.27 -8.43 1.36 -25.24 \
    --view 8.61 26.57 8.55 1.22 25.29
done
python3 tools/compare_environments.py "$work/before" "$work/after" --walk \
  --labels "West workroom" "West workbench" "East workbench" --out "$work/tailor.html"
```

## Vellara Old Town district and collapse reviews

Use [six target compositions](vellara-study.png) and the [four skyline and interior studies](vellara-horizon.png) for the [29 stops](vellara-views.json). The route covers 26 ground views and three upper landings. Stops 17–26 cover the two gates, both ends of Well Street, the east courtyard, tower rear, laundry alley and three shop interiors. Check the copper seams and towers from both the long view and the lamp corner. Compare the hanging fabric and bottle racks from the sewing table and wine shop. Compare the arcades from opposite directions. Look for shadow contact under the trees, fruit baskets at the stalls and reflected light on the shop counters. Check all three staircase stops from the [walkthrough](../vertical-access.md#vellara-old-town-on-foot). In the [collapse study](vellara-collapse.png), compare damaged plaster and the debris silhouette from both sides of Market Street.

```sh
python3 tools/district_review.py --capture vellara --out /tmp/vellara-review --entry index.html
# Rebuild the viewer from that same set of captures without rerunning the game.
python3 tools/district_review.py --review vellara --out /tmp/vellara-review --entry index.html
python3 tools/district_review.py --capture vellara --rain --out /tmp/vellara-rain --entry index.html
python3 tools/rain_review.py /tmp/vellara-rain --entry index.html --sheet /tmp/hills.webp
python3 tools/window_review.py --entry index.html --out /tmp/vellara-glass
python3 tools/test_environments.py index.html --map vellara --tier 3 --collapse --out /tmp/vellara-collapse
python3 tools/collapse_review.py /tmp/vellara-collapse /tmp/vellara-collapse/review.html
```

In the rainy review, stops 15–23 open on the [four rain studies](vellara-rain.png). Choose **Study** for the original composition or press **P** twice to compare with Pier 07 and return to the rain reference. The artwork stays outside the game.

### Compare dry streets with rain

After the two district captures above, run this from the repository root. The output is a single HTML file with all 29 pairs, including the stairs and both clock room levels.

```sh
python3 - <<'PY'
import json, subprocess, sys
from pathlib import Path
route = json.loads(Path('docs/visual-targets/vellara-views.json').read_text())
subprocess.run([sys.executable, 'tools/compare_environments.py',
                '/tmp/vellara-review', '/tmp/vellara-rain', '--walk', '--weather',
                '--labels', *(v['label'] for v in route['views']),
                '--out', '/tmp/vellara-weather.html'], check=True)
PY
```

Drag across the frame or press **W** to switch weather, **S** to split, **F** to enlarge and **← / →** to move. When the divider has focus, use the arrows to adjust it and `[` or `]` to change views. **Capture details** shows both exposure multipliers. Look at the wet mosaic and the shadow under the arcade, then follow the same plaster and stone into a dark shop. Compare the approach to the staircase with the view back to the street.

Weather comparisons require the same build, browser, renderer, graphics tier, camera positions and view names, with the dry run first. Each pass keeps its atmosphere and exposure. A normal build comparison still requires matching weather. The separate **Pier 07** and **Study** controls in each district’s `review.html` compare the destination with its visual references.

The optional rain check reads the original PNGs from the verified 29-stop walk. It samples the slopes above the East Gate, West Gate, east courtyard and rear tower lane at stops 17, 18, 21 and 22. The sheet contains the four uncropped player views in that order. A spread below eight grey levels between the 10th and 90th percentiles flags a possible return of the solid fog band. The earlier broken build measured four at every sample. Inspect the imagery as well. This check cannot distinguish a convincing ridge from a high-contrast artifact. Revisit the sample rectangles if the framing changes.

Open `/tmp/vellara-review/review.html` offline. Select **Pier 07** or press **P**. The left pane now shows a comparable in-engine waterfront shot. The right pane keeps the current Old Town view. Use the arrow keys to compare the next pair and **G** to inspect the district in full. Switch back to **Study** or **Detail** for the original composition. The two districts have different geometry. Judge light falloff, grounding, scale and material response across comparable subjects. Pixel differences between districts have no pass threshold.

The collapse test removes the ground-floor supports of market shop 16 and checks house 14 across the lane. Follow all three cameras in the six phases described below. Watch the downpipes, projecting trim, laundry anchors, shelves and light pools as their supports fall. Compare restored glazing and cabinet contents after reset. Use `node tools/test_vellara_collapse.cjs` to exercise all 22 buildings. See the [studio workflow](../studio-stack.md) for counter and plant assets.

### Old Town household review

[Original visual target](vellara-household.webp) · [Four captured rooms](frames/vellara-household.webp) · [Seven source frames and cameras](vellara-household-captures.json)

Use the browser capture setup above, Python 3.10 or later and ImageMagick for the optional JPEG package. From the repository root run

```sh
python3 tools/environment_assets.py
node tools/test_vellara_household.cjs
node tools/test_vellara_switch.cjs
python3 tools/household_review.py /tmp/old-town-rooms --zip
python3 tools/household_review.py /tmp/old-town-rooms --check
```

Six cameras place the player on the ground. The seventh walks up the stairs of building 12 to the first landing. Classic renders each dry High view with a 52° field of view and an eye 1.62 m above the feet. Actors and HUD are hidden. The tool checks the current bundle, GI, portals, camera data, PNG dimensions and each file's SHA-256. The archive contains 4:4:4 JPEGs at native dimensions and the original PNG report. Hashes describe the PNGs from that run. Driver differences can change individual pixels.

Read the four-room sheet clockwise from top left as shots 6, 1, 7 and 5. Look for daylight on the water jars, worn cloth under the plates, the clear turn at the top of the stairs and the basket sitting on the barrel. Shots 2 through 4 isolate the damaged wall, case and meal. These are static composition checks. The software-rendered Linux run gives no Apple Silicon frame-rate measurement.

### Old Town with one side standing

Use the full collapse in `/tmp/vellara-collapse` from the preceding commands. Repeat the west market test on the same build with one ground wall left standing. This catches an earlier problem where one wall held up both floor plates and the entire roof.

```sh
node tools/test_vellara_bearings.cjs
node tools/test_cascade.cjs
python3 tools/test_environments.py index.html --map vellara --tier 3 --collapse --last-side --out /tmp/vellara-last-side
python3 tools/collapse_review.py /tmp/vellara-last-side /tmp/vellara-last-side/review.html
python3 tools/collapse_review.py /tmp/vellara-collapse /tmp/vellara-paired.html --compare-side /tmp/vellara-last-side
python3 tools/test_debris_feedback.py index.html --map vellara --out /tmp/vellara-feedback
```

Open `/tmp/vellara-paired.html` offline. Press **4** for impact at tick 45 or **5** for settled debris at tick 378. Press **S** to switch runs at the same tick and angle. Press **V** to cycle through the main, side and reverse cameras. Check the surviving plaster, the outline of each pile, the house across the lane and the restored shop after reset.

The viewer requires matching builds, quality tiers, weather and camera marks. The second run must leave exactly one of the original supports standing. It records that wall ID as `evidence.survivor`. Only the full collapse can supply the district’s `--record` ledger. Keep both capture directories for the original PNGs. The separate HUD test follows a local match from the first warning through debris contact and respawn.

### Street writing and upstairs rooms

The ten street stops cover both towers, two sides of Bakers’ Row, the produce stalls, the market houses and the two historical posters. Compare the original lettering against the mineral finish in sunlight and rain. At the tower, follow one mortar joint under the holiday advertisement and the overlapping curfew notice. The joint should keep its phase. Check that the printed sheet retains readable ink, especially in the dark portion of Mauzan’s coat.

```sh
git show b4ac883:index.html > /tmp/old-town-before.html
python3 tools/test_environments.py /tmp/old-town-before.html --map vellara --tier 3 --portals --inscriptions --width 1280 --height 720 --fov 52 --out /tmp/walls-before
python3 tools/test_environments.py index.html --map vellara --tier 3 --portals --inscriptions --width 1280 --height 720 --fov 52 --out /tmp/walls-now
python3 tools/compare_environments.py /tmp/walls-before /tmp/walls-now --walk --out /tmp/walls.html
python3 tools/test_environments.py index.html --map vellara --tier 3 --portals --inscriptions --rain --width 1280 --height 720 --fov 52 --out /tmp/walls-rain
```

For a near and oblique paper check, use the six views below. The first three face the Market Street print, the bakery print and the tower. The last three approach the same surfaces from the side. Watch for floating paper, flicker, or lighting that rotates with the player.

```sh
python3 tools/test_environments.py index.html --map vellara --tier 3 --portals --width 1344 --height 756 --fov 41 \
  --view 8.18 -6.98 7.92 1.56 -9 --view 4.1 -23.6 6 1.6 -23.34 --view -.55 23.85 -.28 1.48 22 \
  --view 3.68 -22 6 1.57 -23.34 --view 6.45 -8.05 7.92 1.56 -9 --view -1.96 22.95 -.52 1.50 22 --out /tmp/pasted
```

The upstairs walk uses the current test driver for both builds. Each climb starts from a fresh movement state and finishes at standing eye height. Check both towers twice, once on each accessible floor. Reject a frame if the camera stops on a stair, a light is inside a frame, or the roof flickers through plaster.

```sh
python3 tools/upper_review.py capture /tmp/upper-before --entry /tmp/old-town-before.html
python3 tools/upper_review.py capture /tmp/upper-now --entry index.html
python3 tools/upper_review.py compare /tmp/upper-before /tmp/upper-now --out /tmp/upper.html
```

### Old Town after curfew

In the dry walk, stops 21 and 22 open on the upper row of the [courtyard study](vellara-court.png). **Study** restores the wider reference. **P** compares with Pier 07 and returns to the courtyard. In rain these two stops retain their original overcast reference. The lower row is for the service meter and flower basket. Compare wall contact, age, placement and the depth of the open door.

The following 12 positions check the two approaches, both details, the old and new notices, the reverse approach, the radio, the handcart, the two shelter directions, the market shop and loose paper. All use the native eye height. The [game sheet](frames/vellara-court.webp) uses positions 1–4, and the [close views](frames/vellara-curfew.webp) use 5, 8, 7 and 9.

```sh
python3 tools/test_environments.py index.html --map vellara --tier 3 --portals \
  --width 1280 --height 720 --fov 65 --out /tmp/vellara-court \
  --view -4.74 28.2 5.65 1.59 27.03 \
  --view 26.38 5.44 14.55 1.64 0.87 \
  --view 23.6 5.34 22.5 1.84 7 \
  --view 3.8 28.5 6 2.1 29.05 \
  --view -1.0 26 1.05 1.92 22 \
  --view 4.55 24.1 -0.9 2.18 23.6 \
  --view -22.89 -14.06 -23.49 1.05 -14.106 \
  --view 6.76 24.7 8.79 0.84 21.55 \
  --view 3.11 26.09 6 1.6 25.68 \
  --view -10.23 6.4 -11.62 1.4 9 \
  --view -3.11 -26.09 -6 1.55 -25.68 \
  --view 1.4 24.8 1.0 .08 22.8
```

Check both turns for legible arrows beside the open doors. Lower the camera target at the last stop. Paper should stay above the flagstones right out to the gutter. The radio sits beside the bread basket on an existing counter. It has no sound or pickup action. Reset after collapsing the west market shop and confirm the posters disappear with the wall and return in place.

The four [printed designs](../../src/assets/props/vellara/prints.webp) share a single original, image-generated WebP atlas. The committed WebP is the production source. The [paper meshes](../../src/environment/vellara-notices.js) crop it by quadrant and generate their own seeded tears and folds. No image generation service is used by the build or game. Run `node tools/test_vellara_notices.cjs`, `node tools/test_vellara_carts.cjs` and `node tools/test_vellara_bread.cjs` to check support, contact, alignment and repeatability.

## Ferro Yard district review

Start with [the six compositions](ferro-study.png) and [eleven camera marks](ferro-views.json). Run from the repository root with a current bundle.

```sh
python3 tools/district_review.py --capture ferro --out /tmp/ferro-review --entry index.html
```

Open `/tmp/ferro-review/review.html`. Check both office landings, the upper shed stores and the approach from crane lane. Follow the [walkthrough](../vertical-access.md#ferro-yard-on-foot) in a live local match. Verify sightlines through the windows, movement around racks and the distinction between wall-mounted notices and items on the desks. These cameras show intact routes.

## Ferro Yard collapse review

Structural damage is active in new local Ferro player matches and their matching Theater replays. The [two-part concept](ferro-collapse.png) sets a visual target for partial damage and settled wreckage. Use a separate output directory for the scripted collapse.

```sh
python3 tools/test_environments.py index.html --map ferro --tier 3 --collapse --out /tmp/ferro-collapse
python3 tools/collapse_review.py /tmp/ferro-collapse /tmp/ferro-collapse/review.html
```

The [scenario](../../tools/check_collapse.js) removes the ground-level wall supports of west dock workshop 10. The game calculates which parts detach, fall and settle. The opposite workshop 11 must retain its roof. The simulation advances once per phase. Each phase has three eye-height views of the same tick.

| Phase | Tick at 60 Hz | Inspect in Main, Side and Reverse |
| --- | ---: | --- |
| Intact | 0 | Ground contact, clear doorways, fitted windows and furnished work areas |
| Release | 5 | Missing ground supports, a nonempty release queue and roof sections still in place |
| Fall | 26 | Empty release queue, falling roof, torn edges, trim, window fragments and gaps through the structure |
| Impact | 45 | Shadow contact, dust, grit and exposed cabinet backs. Check that foreground dust clears the view |
| Settled | 378 | Cleared air, grounded piles, usable gaps and any floating fittings or lingering shadows |
| Reset | 0 | Restored surfaces, glass and furniture with zero remaining cover or moving debris |

Open `/tmp/ferro-collapse/review.html`. Press **1–6** for a phase, **V** to cycle the camera and **T** to switch concept panels. The offline page embeds WebP previews and shares the phase counters across angles. Preserve all 18 original PNGs with `environments.json` for camera positions, hashes, tick counts and pile bounds. Confirm that the report has no failures and the build hash matches the file under review.

The phase labels identify sample times. Individual impacts may occur earlier or later. Check the exposed and sheltered player cases, delayed rack failure and movement against rubble with `node tools/test_collapse.cjs`. Review warning timing, sound, stairs and the minimap during live play. The scripted workshop run cannot establish the outcome for every upper deck, damage sequence or viewing angle. The existing lighting bake remains static after a collapse.

## Record a structural review

For Old Town and Ferro, record both the district walk and the collapse from one unchanged build. Use `python3 tools/visual_review.py --update "$work/eyes" --keep-tile` for the eight-angle walk, then add `--record` to the collapse review command. This saves the camera ledger and two player-height stills. Run `python3 tools/map_review.py` to refresh the [comparison with Pier 07](review.html). Validation checks hashes and requires all six phases in all three cameras.

Run each HUD check in a focused Chromium window. Each run captures five HUD states. The script applies partial damage at tick 80, checks the cracking warning while the slab is still intact and removes the remaining integrity at tick 110. Check the falling warning, debris death report and full-health respawn. The 30-tick interval is scripted for the test. In a match the next impact can occur sooner. Use an isolated display for each simultaneous run. Focus loss pauses a real match.

```sh
python3 tools/test_debris_feedback.py index.html --map vellara --out /tmp/market-hud
python3 tools/test_debris_feedback.py index.html --map ferro --out /tmp/yard-hud
python3 tools/film_collapse.py index.html --map vellara --angle main --out /tmp/market-film
python3 tools/film_collapse.py index.html --map ferro --angle side --out /tmp/yard-film
```

The optional motion check requires FFmpeg with libx264, AAC and ffprobe. It records a fixed eye-height view of the environment with actors and HUD hidden. The script removes the same ground supports 18 ticks into the take. The native simulation advances two ticks per frame. At 30 fps the default 72 frames span 2.4 seconds. These are offline renders. Measure real-time frame delivery separately.

Open `collapse.mp4` to hear only the structural sounds. The offline mix runs the game's procedural sounds, listener position and occlusion values through the browser audio graph. It excludes the rest of the game mix. Check `film.json` for the build digest, captured sound locations, first impact, frame hashes, queue counts and pile count. The rendered frames show the fall before the longer settlement and reset checks in the 18-frame study.

The High preset uses Ferro's bounded depth and existing sun shadow texture for six samples of directional scattering and an integrated exponential height profile. Rain keeps the height component only. The lower presets keep their original distance fog. Inspect bright edges in motion and check the horizon transition. The cladding, yard and slabs now use the existing floor scan for small-scale relief. Broken fixtures remove the corresponding local light from the floor and expose a rougher dust layer. The indirect atlas still represents the intact district.

## Old Town bedrooms

[Bedroom art direction](vellara-bedrooms.webp) · [Packing reference](vellara-packing.webp) · [In-engine case and wallpaper](frames/vellara-packing.webp) · [In-engine plaster stain](frames/vellara-picture-mark.webp)

The first two images are generated reference studies. The last two come from the game. The camera follows the native stair route, turns on the upper floor and walks to a standing view 1.62 m above the deck. Rendering uses the map lighting, shadows and post stack. Characters, HUD and first-person model are hidden. The snapshots do not measure hardware performance.

Run the paired walk from the repository root with the dependencies for the [street walk](#street-writing-and-upstairs-rooms). Use a fresh output directory for each capture.

```sh
work=$(mktemp -d)
git show e94058e:index.html > "$work/base.html"
python3 tools/upper_review.py capture "$work/before" --entry "$work/base.html" --bedrooms
python3 tools/upper_review.py capture "$work/after" --entry index.html --bedrooms
python3 tools/upper_review.py compare "$work/before" "$work/after" --bedrooms --out "$work/bedrooms.html"
```

The comparison checks all 18 routes, actual foot and eye positions, aim and field of view, all 70 openings and image digests. Omit `--bedrooms` on all three commands for the original 22 landing views including both floors of each bell tower. The paired walks cover both sides of the square.

For the peeling paper, look along the wall above the washstands in both Arcade shops, both Bakers’ Row shops and the east Tanners’ Lane house. A sheet should lie flat under the shelf and curl into the room only on an exposed seam. Run `node tools/test_vellara_keepsakes.cjs` to check the lifted edges against the fitted shelves, coat rails and picture frames. Run `node tools/test_vellara_wallpaper.cjs` to check both sides of each roll, its supporting wall and the window openings.

| West Arcade shop | West Bakers’ Row house |
| --- | --- |
| ![A torn seam just beyond the bookshelf above the washstand](frames/vellara-arcade-paper.webp) | ![Loose paper clear of the white curtain at the window](frames/vellara-curtain-paper.webp) |

The paper and the folded fabric on Market Street use separate textures. Check a legacy replay before a fresh local match and repeat in reverse order. The cloth should keep its four woven swatches. Check the four bedroom window bays through the full swing of the curtains. The brass stops, rod and gathered fabric need half a metre of clearance beyond either jamb.

For native 3840 × 2160 detail checks, each `--room` takes a building ID, floor, an XZ turn, an XZ stopping point and a world XYZ target. Repeat with `--rain` and a separate destination to check wet weather.

```sh
python3 tools/test_environments.py index.html --map vellara --tier 3 --portals --breakables \
  --width 3840 --height 2160 --fov 54 \
  --room 8 1 -21.1 9.91 -22.86 13.22 -23.14 3.05 15.2 \
  --room 9 1 21.1 -9.91 22.94 -13.32 23.8 4.24 -14.5 \
  --room 12 1 -19 -28.26 -20.36 -25.89 -22.14 3.56 -23.7 \
  --room 15 1 10.5 -28.38 7.36 -25.5 6.96 3.59 -22.88 \
  --room 8 1 -21.10 9.91 -22.86 13.22 -22.63 4.17 15.73 \
  --room 23 1 6.98 26.11 7.03 26.15 7.25 4.87 25.28 \
  --room 18 1 -8.70 -2.13 -8.28 0.56 -11.65 4.04 0.15 \
  --room 10 1 -20 -13.9 -20.1 -10.15 -23.73 4.85 -10.23 \
  --out "$work/detail"
```

The floor plan reserves each bed before the renderer chooses a bedside table, open or closed luggage, rug and garments. A fresh local match and its replay use the same arrangement. The table and travel case attach to the floor. Every wallpaper strip and old picture outline stays on its own wall. Standing movement, ownership, deck support, panel coverage and legacy counts are checked by the Vellara tests in [Checks](../../.github/workflows/checks.yml).

### Bedding and clothing

| Well Street | Little Square |
| --- | --- |
| ![Striped coverlet rolled over the foot of a wooden bed](frames/vellara-ticking.webp) | ![The pulled-back plaid cover and a dropped shirt near the iron bed](frames/vellara-plaid.webp) |

These are reduced copies of two standing views from the linked offline build. Compare them with the lower left and upper right panels of the [bedroom reference](vellara-bedrooms.webp). Look along the warp as it runs over the foot of the bed, then check the pressed hollow under each pillow. At Little Square follow the shirt cuff over the button placket. The loose garments are fixed poses attached to the floor panel. They do not simulate individual fibres or respond to footsteps.

To reproduce both views at native resolution, pass the path to the extracted ZIP's `index.html` or use the checkout as shown.

```sh
python3 tools/test_environments.py index.html --map vellara --tier 3 --portals --breakables \
  --width 3840 --height 2160 --fov 51 \
  --room 12 1 -19 -28.26 -20.36 -25.89 -22.14 3.56 -23.7 \
  --room 14 1 -10.3 28.4 -10.22 25.70 -8.47 3.89 23.49 \
  --out "$work/linen"
```

Use `e94058e` as the baseline in the paired bedroom walk for this fabric change, or `f0db2ab` to include the preceding wallpaper and packing work. Run `node tools/test_vellara_bedstead.cjs` for the seams, fitted bounds and repeatable weave atlas. Run `node tools/test_vellara_packing.cjs` for garment faces, support, clearances and replay placement.

### Looking back toward the stairs

[Stair return art direction](vellara-stair-return.webp) is a generated study. Compare the shape of the stair rail, the spacing around the light switch and the empty wall around each grouping. In the game the plaster and the missing picture should be visible through the empty frame. Check the wallpaper again on the opposite side. The changing silhouette of the torn edge should reveal different amounts of bare plaster as you walk by.

| West Well Street | West Market Street house |
| --- | --- |
| ![Cupboard with vacant hooks above a discarded frame beside a fern](frames/vellara-keypress.webp) | ![A pair of walking boots left under a coat and straw hat](frames/vellara-boots.webp) |

These views use the player camera with the HUD, first-person model and actors hidden. To compare all 18 routes with the previous build, run the following from the repository root. Substitute `--bedrooms` for `--reverse` on all three commands to inspect the lamps, portraits and bedside arrangements.

```sh
work=$(mktemp -d)
git show 381c883:index.html > "$work/base.html"
python3 tools/upper_review.py capture "$work/before" --entry "$work/base.html" --reverse
python3 tools/upper_review.py capture "$work/after" --entry index.html --reverse
python3 tools/upper_review.py compare "$work/before" "$work/after" --reverse --out "$work/return.html"
```

To reproduce the 4K details with the same eye height and 51° vertical field of view, use a fresh output directory.

```sh
python3 tools/test_environments.py index.html --map vellara --tier 3 --portals --breakables \
  --width 3840 --height 2160 --fov 51 \
  --room 12 1 -19 -28.26 -19.6 -27.6 -17.2 3.63 -29.68 \
  --room 5 1 18.1 -26.8 19.2 -26.2 17.22 3.49 -27.44 \
  --room 8 1 -21.93 9.87 -21.12 10.86 -20.01 3.56 8.32 \
  --room 11 1 20 13.9 20.1 10.15 22.54 3.94 8.6 \
  --room 4 1 -18.1 26.8 -19.5 26.22 -17.2 3.96 27.23 \
  --room 9 1 21.93 -9.87 22.52 -11.78 19.98 3.84 -8.18 \
  --room 16 1 -10.52 14.89 -10.51 10.14 -11.12 3.62 14.83 \
  --room 20 1 -10.31 -9.69 -9.94 -13.87 -10.82 3.82 -9.91 \
  --out "$work/details"
```

Run `node tools/test_vellara_bays.cjs` for the Wine Street threshold. Look along the skirting on the upper floor of both houses. A metal strip once visible behind the boots belonged to a shop sign mounted between the annex and house. The exterior signs should be visible from the street, clear of both interiors.

The two lamp profiles share the same light positions. Check `test_vellara_switch.cjs` for wall support and `test_vellara_dresser.cjs` for bedside contact. The key cupboards and print clusters use a free span of one wall panel. The oak cap and both stiles use the original parapet. The boots, empty frames and planters follow the supporting floor and shade the boards where they touch. Run `node tools/test_vellara_keepsakes.cjs` and `node tools/test_vellara_packing.cjs` to check the batched geometry, supports and clearance.

### Bell tower galleries

Compare the [four concept views](vellara-campane.webp) to the clockworks, stair turns and rear walls in both towers. Start at the square, climb the first flight and look back past the window. The west board lists an earlier mass. Upstairs the chart and pressure dial trade places between towers. Look for the changes of depth between the roller, the logbooks, the loose paper and the exposed stone.

| Landing | West | East |
| --- | --- | --- |
| First | ![Handbell and amended hours in the west tower](frames/vellara-bells.webp) | ![Pulley over the eastern curfew order](frames/vellara-east-bells.webp) |
| Second | ![Tide tables and weather dial](frames/vellara-tide.webp) | ![Spare line next to the logbooks](frames/vellara-east-tide.webp) |

These are reduced copies of four 3840 × 2160 game captures from the Campane build. For the wide comparison, use a new directory. The two walks cover four approaches per floor at 67°. The inspection views below use a closer approach at 54°.

```sh
work=$(mktemp -d)
git show 1020973:index.html > "$work/base.html"
python3 tools/upper_review.py capture "$work/before" --entry "$work/base.html" --towers
python3 tools/upper_review.py capture "$work/after" --entry index.html --towers
python3 tools/upper_review.py compare "$work/before" "$work/after" --towers --out "$work/galleries.html"
python3 tools/test_environments.py index.html --map vellara --tier 3 --portals --breakables \
  --width 3840 --height 2160 --fov 54 \
  --room 24 1 -.86 18.69 -.99 19.75 -1.19 4.99 21.75 \
  --room 24 2 -.86 18.69 -.99 20.06 -.87 7.99 21.75 \
  --room 25 1 .86 -18.69 .99 -19.75 1.19 4.99 -21.75 \
  --room 25 2 .86 -18.69 .99 -20.06 .87 7.99 -21.75 \
  --out "$work/details"
```

Run `node tools/test_vellara_galleries.cjs` for the print runs, plaster cuts, wall support, clearances and repeat placement in both modes. Run `node tools/test_vellara_clock.cjs` for the widths of the stair approaches, clock profiles and lancet openings. All fittings use the existing breakable rear panel. The Italian notices, tide tables and chart were drawn in code for the fictional town.
