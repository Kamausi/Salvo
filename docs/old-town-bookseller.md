# The bookshop on East Little Square

[Old Town guide](old-town-guide.md) · [Walk controls](old-town-guide.md#walk-old-town-with-a-body-camera) · [Artwork and credits](credits.md#vellara-artwork-and-props)

Enter **Libreria** from the square, or press **B** in the [offline walk](../tools/build_old_town_walk.py). The case beside the Regata poster holds four prints for sale. Look through either door to see the real street. Turn left for the Campanile exit. Return through the square door to find the shop sign above the shutters.

## In the game

| In from the square | Facing back out |
| --- | --- |
| ![The green desk lamp, art display, tiled aisle and stairs](visual-targets/frames/vellara-book-entry.webp) | ![The open door lights the tile and the near edge of the runner](visual-targets/frames/vellara-book-return.webp) |
| **Worktop** | **Prints for sale** |
| ![Cased glass lamp and a ledger on the timber counter](visual-targets/frames/vellara-book-counter.webp) | ![Four illustrated boards lean behind the brass keeper](visual-targets/frames/vellara-book-prints.webp) |
| **At the stairs** | **Piazzetta exit** |
| ![Orders tied in string and a book left open on the tiles](visual-targets/frames/vellara-book-parcels.webp) | ![The enamel arrow with a nautical motif and three rusted fixings](visual-targets/frames/vellara-book-exit.webp) |

These are reduced copies of 3840 × 2160 Classic captures from a standing eye at 1.62 m. The harness keeps the map, terrain, lighting and post-processing active. It hides the HUD, actors and first-person model. The pictures show the rendered environment and do not measure frame rate.

## Reference and design decisions

[View the original two-angle concept](visual-targets/vellara-bookseller.webp). The upper panel sets the entrance composition. The lower one sets the return view, including the warm patch of sun on cool tile and the book left open beneath the stairs. The concept is image-generated reference art. The runtime has no reference backdrop.

The existing floor plan determines the width of each entrance, the first riser, the runner and the wall available beside the Regata print. The case is narrower than in the concept so the damage to its right remains visible. Its four curved prints, brass guard and parcel slots belong to one rear wall. The arrow belongs to another. Breaking either wall takes its fittings with it. The returns on the floor stay on the ground if the stair cheek breaks away. Leaves gather to the sides of both thresholds. The central approach stays clear.

The view from the square also exposed a district-wide sign mismatch. The same trade now controls a shop’s exterior lettering and its stock. [The façade test](../tools/test_vellara_bays.cjs) checks both the current layout and recorded layouts. A shop can have several signs.

## Reproduce the camera review

Use the [Classic browser harness](visual-targets/README.md) and run from the repository root. Choose a new output directory. A 4K capture can take considerably longer than an ordinary frame on software graphics.

```sh
python3 tools/bundle.py
out=$(mktemp -d)
python3 tools/test_environments.py index.html --map vellara --tier 3 --bookseller \
  --portals --texture-hashes --width 3840 --height 2160 --out "$out/clear"
python3 tools/test_environments.py index.html --map vellara --tier 3 --bookseller --rain \
  --portals --texture-hashes --width 1280 --height 720 --out "$out/rain"
python3 tools/pier_materials.py --review "$out/rain" --dry "$out/clear"
```

The [twelve fixed marks](../tools/test_environments.py) cover the entrance, reverse, counter, spines, case, prints, order slips, stair parcels, apron, enamel exit, second threshold and shopfront. Each weather report includes accepted camera positions, lens angles, frame sizes, material bindings and hashes. Compare the passes at the same dimensions for a pixel comparison. The cross-weather test above compares the underlying texture pixels independently of output size.

## Rebuild and verify

* [Paper and paint](../tools/studio/ledger-lamp/README.md#paper-and-paint) gives the image inputs and the cook. [Verify all Old Town textures](old-town-textures.md) includes the district’s other materials.
* [Clearance drawing](../tools/studio/ledger-lamp/CAD.md) describes the lamp geometry and mechanical fit. The [constructed lamp](../tools/studio/ledger-lamp/README.md) is fixed in its reading position in Classic.
* [Diffuse bake](old-town-daylight.md#bookshop-task-light) covers the intact district and two damage states. [Little Square reflection](studio-stack.md#little-square-reflection) covers the glass, brass and inkstand. Both are offline assets. Sunlight, view-dependent highlights, exposure in the walk and the rain treatment respond at runtime.

```sh
node tools/test_vellara_bays.cjs
node tools/test_vellara_books.cjs
node tools/test_vellara_ledger_light.cjs
node tools/test_vellara_returns.cjs
node tools/test_vellara_pages.cjs
node tools/test_vellara_steps.cjs
```
