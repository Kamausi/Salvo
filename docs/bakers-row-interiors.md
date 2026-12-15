# Bakers’ Row interiors

These stills record the first pass at `e2bba56`. The [wider Old Town comparison](old-town-benchmark.md) returns to the same cameras after the work on the market, rear interiors and upper rooms.

Both bakeries use the long wall opposite the flour delivery. The east shop keeps the copper moulds above the order books. In the west shop one rolling pin is missing from the rack. Compare the pattern of the tile border, the chalked baking times and the tins in each cupboard.

The images below are reduced copies of the Classic framebuffer. The left column uses main at `542f7ef`. Both sides use the same player eye, aim, field of view, weather and graphics settings. The camera hides the actors and HUD.

| Before | After |
| --- | --- |
| ![East bakery from the door](visual-targets/frames/row-shop-before.webp) | ![From the same door, the copper tools, bread list and blue-green panels](visual-targets/frames/row-shop-after.webp) |
| ![The back wall of the east bakery](visual-targets/frames/row-wall-before.webp) | ![The moulds under their light, the cupboard and tile border](visual-targets/frames/row-wall-after.webp) |
| ![The empty wall beside the bread poster](visual-targets/frames/row-slate-before.webp) | ![A closer view of the chalked times and flour packets](visual-targets/frames/row-slate-after.webp) |
| ![Order books in the west bakery](visual-targets/frames/row-pins-before.webp) | ![The new rolling pin rack above the order books](visual-targets/frames/row-pins-after.webp) |
| ![West bedroom from the bed](visual-targets/frames/row-west-before.webp) | ![Instruments and a shelf of painted dishes in the west bedroom](visual-targets/frames/row-west-after.webp) |
| ![East bedroom from the bed](visual-targets/frames/row-east-before.webp) | ![Harbour chart and ship’s wheel in the east bedroom](visual-targets/frames/row-east-after.webp) |
| ![Cooling shelf with bright flecks across the cuts](visual-targets/frames/row-crust-before.webp) | ![Toasted roll shoulders, flour and pale crumb](visual-targets/frames/row-crust-after.webp) |
| ![Loaves beneath the stairs in clear weather](visual-targets/frames/row-trough-before.webp) | ![Flour on the crust and crumb inside each cut](visual-targets/frames/row-trough-after.webp) |
| ![Loaves beneath the stairs in rain](visual-targets/frames/row-rain-before.webp) | ![The dry crust beneath the same stairs in rain](visual-targets/frames/row-rain-after.webp) |
| ![Ground floor rug seen from the entry](visual-targets/frames/row-runner-before.webp) | ![The star trellis and embroidered borders on the same floor](visual-targets/frames/row-runner-after.webp) |

## What changed

* [Back walls](../src/environment/vellara-forno.js). Both panels follow the original chair rail and continue behind the counter. The tool lights use the [counter light model](../src/environment/vellara-bench.js), with the sides of the rack limiting the spread. The daylight export has ten work lights, including the two new strips. The [fixture test](../tools/test_vellara_forno.cjs) checks the position of each tube, its supporting wall and the return of the original colours after a reset.
* [Bedrooms](../src/environment/vellara-bakers-rooms.js). The instruments, plate shelf, chart and wheel share the wall panels behind them. The [room test](../tools/test_vellara_rail.cjs) checks the clearance above the flight and the contact of the dishes with the ledge. Historic layouts without a bed skip the new bedroom fittings.
* [Bread](old-town-bakery.md#crust-and-crumb). The two masks vary surface roughness, flour and the colour inside a cut independently of the room lighting. The tray, liner and loaf shapes keep their positions.
* [Rugs](old-town-textures.md). The two designs occupy the original atlas and follow the existing folds. Each motif starts at 1280 × 2560. The repeated pile has its own texture coordinates.

## Cost in Classic

The nine dry cameras in build `058c19e65c87` took three to seven more draw calls each than in `542f7ef`. District geometry rose from 9,448,330 to 9,574,310 triangles and from 464,221,963 to 471,156,049 bytes. The two builds returned the same 692 collision boxes and 70 openings. The counts exclude texture storage and give no measure of frame time on target hardware.

## Reproduce the 4K stills

Use the [Classic browser prerequisites](visual-targets/README.md) and the same Chromium version for both builds. From the repository root, save the old game alongside the current one and use the current capture tool for both. The commands save lossless PNGs and a camera record in each output folder.

```sh
work=$(mktemp -d)
git show 542f7ef:index.html > "$work/before.html"
cp index.html "$work/after.html"
for version in before after
do
  python3 tools/test_environments.py "$work/$version.html" --map vellara \
    --bakers-interiors --tier 3 --width 3840 --height 2160 --portals \
    --texture-hashes --out "$work/$version"
  python3 tools/test_environments.py "$work/$version.html" --map vellara \
    --view 19.17 11.67 18.61 .52 11.2 --fov 37 --rain --tier 3 \
    --width 3840 --height 2160 --portals --texture-hashes --out "$work/$version-rain"
done
python3 tools/pier_materials.py --review "$work/after-rain" --dry "$work/after"
```

The nine daytime views cover the entrance, east wall, chalkboard, west rack, cooling basket, trough, runner and the two upper rooms. The tenth view repeats the trough in rain. Its field of view is 37° in both weathers. The browser test resets movement before each bedroom shot so one room’s approach cannot change the next camera.
