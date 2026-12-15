# La Fonte on Well Street

Use **F** in the [standalone Old Town walk](old-town-guide.md#walk-old-town-with-a-body-camera). Approach the window, look inside the middle pitcher and turn toward the stair. The normal game keeps its interact key. The walk and Classic use the same rooms.

| At the entrance | Across the room |
| --- | --- |
| ![La Fonte doorway, linen and blue plaster](visual-targets/frames/vellara-fonte-east-approach.webp) | ![Tiled hall with stone stairs and fountain](visual-targets/frames/vellara-fonte-la-fonte.webp) |
| ![Painted spout and cream inner glaze](visual-targets/frames/vellara-fonte-carafe.webp) | ![Timber shelf seen along its length](visual-targets/frames/vellara-fonte-profile.webp) |
| ![Afternoon light on the west shop display](visual-targets/frames/vellara-fonte-west-service.webp) | ![The western window and its open side passage](visual-targets/frames/vellara-fonte-behind.webp) |

The [workrooms concept](visual-targets/vellara-workrooms.png) shows drinking cups and a row of pottery near the doorway. The game keeps the existing sill, blue dado and clear glass. This puts the shelf below the sill with three pitchers between the curtains. One cup is missing on the west side. The towel hangs over a brass rod with two moving hems. The shelf and its contents follow the masonry below the glass. Losing the pane alone leaves them in place. Earlier layouts without the window keep the original wall.

## What to inspect

- **At the counter and window**, look into the jugs. The glaze should roll over a smooth lip. The ivory interior should be clear of handle ends, flower motifs and stripes.
- **Along the wall**, watch the handle open against the window trim. The hook threads the cup loop. A short contact shadow sits beneath each vessel. The centre jug clears the bottom of the stone sill by about 13 mm.
- **Facing the square**, check that the view outside changes as you move. The two shops share the same static Well Street reflection on the glaze. Passing characters and damage do not update that capture.
- **In the street**, look along the shelves in the book, bread and produce shops. The [fixture test](../tools/test_vellara_shelves.cjs) checks the placement against the diagonal braces and crate timber.

## Artwork and scale

The [Blender recipe](../tools/studio/ewer.py) sweeps the wheel profile back into the hollow vessel. Its two open handle ends take their shape from the inner and outer wall radii at each height. Both ends sit midway through the clay. The [loader test](../tools/test_studio.cjs) casts from the wheel axis and checks all 26 terminal samples in the packed mesh. The worst measured clearance to the liner rose from **−3.62 mm to +2.82 mm** on the full-size model. Each scaled copy keeps the same proportions.

The [runtime paint](../src/environment/vellara-washstand.js) adds blue cinquefoils, pear motifs, small checks and lines hand-drawn around the wheel. The two new designs share one 1024 × 1024 sheet. The [paint seam](../src/environment/props.js) isolates the unpatterned lining and preserves the [Foil atlas](studio-stack.md#foil-and-pitcher-occlusion) for occlusion. Close views use the existing fine glaze cracks. The original jug measures 278 mm from foot to spout. Heights, colours, shop use and shelf dimensions are design choices for Vellara.

Each painted band has a 12-pixel repeat margin to keep adjacent paint out of the handle join. The [square page sampler](../src/environment/vellara-pages.js) selects mip levels from the original continuous UVs across tile boundaries. Look at the shoulder below the spout in the `carafe` view. The petals should run unbroken through the middle of the texture.

### Photographic references

These photographs informed proportions, grouping and decoration. The game contains no pixels or mesh data from them.

- [Achille Calzi, Faenza pitcher, 1917–19](https://commons.wikimedia.org/wiki/File:Achille_calzi,_brocca,_in_maiolica,_faenza_1917-1919.jpg). Pinched lip, stepped foot and checked rim. Photograph by Francesco Bini (Sailko), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- [Galileo Chini, floral vase, circa 1903–04](https://commons.wikimedia.org/wiki/File:Galileo_chini_per_arte_della_ceramica,_vaso_con_fiori,_in_maiolica,_fontebuoni_1903-1904_ca.jpg). Dark blue stems on ivory slip. Photograph by Francesco Bini (Sailko), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- [Faenza exhibition room, 1930–33](https://commons.wikimedia.org/wiki/File:Ante-bellum_sezione-700-800_1930-1933_web.jpg). Groups of upright and low vessels in a museum display. Museo Internazionale delle Ceramiche in Faenza, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

## Reproduce the review

Run from the repository root. See the [studio instructions](studio-stack.md#foil-and-pitcher-occlusion) for restoring the lighting chart and [texture guide](old-town-textures.md) for the offline bake. The camera test uses Classic, WebGL 2 and the simulation's standing height, with actors and HUD hidden. Frames here are reduced from native 3840 × 2160 captures. Some use a narrower field of view to inspect the finish. These are visual checks, separate from frame-time measurement.

```sh
node tools/test_studio.cjs
node tools/test_vellara_washstand.cjs
node tools/test_vellara_shelves.cjs
python3 tools/bundle.py --check
out=$(mktemp -d)
python3 tools/test_environments.py index.html --map vellara --tier 3 --portals \
  --la-fonte --width 3840 --height 2160 --out "$out/day"
python3 tools/test_environments.py index.html --map vellara --tier 3 --portals \
  --la-fonte --rain --width 1280 --height 720 --out "$out/rain"
```
