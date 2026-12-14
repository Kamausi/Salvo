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
python3 tools/test_environments.py --out /tmp/targets --tier 3 --targets --width 1280 --height 720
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

The two Vellara areas have separate loading boundaries. Classic still runs the bundled WASM simulation and retains its original solid facades. Pier 07 uses its own traversable workshops, skirmish and baked lighting. The Classic wet streets and Varn river use one scene reflection at a time on supported quality tiers. The transfer hall has a separate local material response. Captures validate the camera, geometry and render path. They do not measure frame pacing on the target hardware.
