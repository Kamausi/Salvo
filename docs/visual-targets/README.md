# SALVO • Environment review

Open [the comparison viewer](index.html) from a local checkout, or run the last command below to embed all nine comparisons into a single HTML file. Use the arrow keys to step through locations. Click a capture for a full-width inspection. The left image in each pair is generated concept art. The right image comes from the game at player eye height, with the HUD hidden for a clear view.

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

[Coast board](coast.webp) covers Vellara old town, Ferro, Kessa and Harra in reading order. [Inland board](inland.webp) covers Kestrel, Qarat, Varn and Sublevel Five. [Pier 07](../../modes/pier-07/references/target.png) has its own full frame. All three concepts are original image-generation outputs. They remain in the documentation and are excluded from the game bundles.

## Capture protocol

The Classic harness places the local simulated player at each camera mark. It checks the accepted feet position, gets the eye height from simulation state and executes the regular world, lighting and post-processing passes. Player models and overlays are suppressed. The capture uses a fixed layout seed. The transfer hall harness temporarily exposes the local camera inside the browser test. Pier uses the separate [waterfront review](../../modes/pier-07/docs/review.html) and scene tools.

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

The collection step writes eight WebPs and [capture metadata](captures.json). Only the seven smaller map card images go in the Classic bundle. The source digest identifies the capture build before repacking those thumbnails. Browser version, GPU and texture filtering can affect rasterization. The hashes check the recorded files. Cross-device raster output may vary.

For a second-build review, run the default three cameras per map against both HTML files with the same viewport and quality. Then run `python3 tools/compare_environments.py BASELINE CURRENT --out /tmp/compare.html`. The viewer checks native camera alignment, filenames and image hashes before producing the wipe comparison.

## Material sources and limits

The primary art is procedural geometry and shader work in [src/environment](../../src/environment). The stone, timber, ground and wall scans come from Poly Haven, licensed CC0. See [common](../../src/assets/environment/common/CREDITS.txt), [coastal](../../src/assets/environment/riviera/CREDITS.txt) and [desert](../../src/assets/environment/oasis/CREDITS.txt) credits. Their manifests contain the source URLs and hashes. To verify the cook, save each original JPEG under its URL basename and run `python3 tools/environment_assets.py --originals /path/to/originals`.

The two Vellara areas have separate loading boundaries. Classic runs the bundled WASM simulation. New local Old Town and Ferro Yard matches open the surveyed buildings, while older replays keep their recorded collision layout. Pier 07 uses its own traversable workshops, skirmish and baked lighting. The Classic wet streets and Varn river use one scene reflection at a time on supported quality tiers. The transfer hall has a separate local material response. Captures validate the camera, geometry and render path. They do not measure frame pacing on the target hardware.

## One-location lighting and camera review

Work on one level from the scene export through the final camera check. For Vellara's old town, start in the repository root. Use the same Chromium build for comparisons. The exporter requires the offline Chromium setup above. The tracer needs a C++17 compiler. Its temporary executable must live on a volume which allows execution.

```sh
work=$(mktemp -d)
python3 tools/test_environments.py --source --map vellara --tier 3 --export-light --out "$work/geometry"
python3 tools/bake_environments.py --source "$work/geometry" --maps vellara
python3 tools/test_environments.py --source --map vellara --tier 3 --coverage --breakables --width 1280 --height 720 --out "$work/eyes"
```

For an offline, keyboard-navigable comparison, run `python3 tools/angle_review.py "$work/eyes" angles.html`.

Review all eight PNGs. The first matches the visual target, the next four turn the camera in 72-degree increments at the same native eye position. Three further compositions check the walking routes. Confirm the foreground, the opposite sides of the buildings and the way the light falls at the feet of objects. These are sample points. A successful run cannot certify every possible player angle.

Once reviewed, publish just this location.

```sh
python3 tools/visual_review.py --update "$work/eyes"
python3 tools/bake_environments.py
python3 tools/test_environment_lighting.py
python3 tools/bundle.py
python3 tools/bundle.py --check
```

Use the level key in place of `vellara` for another Classic location. For Sublevel Five, the same `--update` command takes the output of the desktop transfer test instead. Each replacement saves its own capture hash. The original collection hash identifies the initial review, before later per-location replacements.

### Light transport

`tools/export_lighting.js` traverses the actual Classic level once after the seeded geometry and surface maps have loaded. It exports opaque, stationary world triangles near the play area, tinting their albedo by sampled linear texture color. The atlas uses the flat native floor, avoiding coincident layers of pavement. Cutouts, instances, breakable parts, small trim and moving objects are omitted. The tracer handles skylight and indirect sunlight. The game still draws the direct sun, real-time shadows, rain and the planar reflection. In rain, the indirect contribution is reduced.

The same BVH tracer as [Pier 07](../../modes/pier-07/tools/bake.cpp) reads an optional seven-line environment file. In order it supplies lattice counts, origin, spacing, sun direction, sun intensity in linear RGB, horizon and zenith. Defaults keep the separate Pier 07 bake unchanged. Each Classic bake uses 768 samples and five diffuse bounces, for 15,728,640 primary paths. The 128 × 128 horizontal irradiance map occupies the first 128 rows of a 128 × 192 linear RGBA8 texture. Rows 128–159 store four 32 × 32 probe slices at 0.5, 3, 5.5 and 8 m. Rows 160–191 store the signed first-order luminance moments. RGB is measured relative to the upward open sky integral. The shader blends bilinearly within each slice and between neighboring heights, deflecting the lookup away from walls. The result modulates the existing indirect diffuse term on textured opaque surfaces.

Only the current level's 96 KiB atlas is decoded. The [manifest](../../src/assets/environment/lighting/manifest.json) records which levels have a bake, the mesh and output hashes, solar parameters and receiver counts. A level without a bake uses the existing ambient term. These are coarse probes. Expect less precise darkness near narrow openings than in the dedicated waterfront scene, which has per-face charts. Canvas texture rasterization and compiler floating-point differences may affect data hashes across machines.

## Ferro Yard district review

Run `python3 tools/district_review.py --capture ferro --out /tmp/ferro-review --entry index.html` after bundling. Open `/tmp/ferro-review/review.html` to compare the six original art targets with the ground and landing cameras in `ferro-views.json`. Each comparison distinguishes the concept from the actual player-height rendering. The board is a review aid and never enters the playable scene.
