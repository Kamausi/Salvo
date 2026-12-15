# Morning deliveries in Vellara

[Walk Old Town](old-town-guide.md#morning-deliveries) · [Rebuild the materials](old-town-textures.md) · [Film the walk](old-town-capture.md#capture-and-inspect)

Start in the square at **0**. Follow the short route through **K**, **L** and **J**, then turn back into the street at **9**. For a second look, enter the shops on the other side of the district. The lighting, contents and small details change even when the two floor plans match.

![In-engine views of the wine bench, pear crate and bread trough](visual-targets/frames/vellara-deliveries.webp)

## Work left unfinished

| Stop | Look close | Turn around |
| --- | --- | --- |
| Tree beds | A small white butterfly lands on flowering sage in dry weather. Watch the feet as the stem moves. | Look under the plane tree for fern fronds. Follow the paving to the fountain. |
| Market Street | Pears rest on a folded newspaper. Follow the same page under the fruit and out between the slats. | Compare the stock on the shelves with the fruit stall outside and the second shop across the square. |
| Bakers’ Row | Look for shadows under the crusts and the striped towel where it crosses the lip of the trough. | Walk back to the cooling rack and see where the floor changes from shade to direct sun. |
| Wine Street | A flask stands in its woven carrier beside two loose corks. The two benches have different clippings from the same paper. | Look for the same vintage labels on the high shelves. The brass rails get darker as they enter the timber uprights. |
| Well Street | The carrier below the stairs sits on the tiles. The mineral water bottles above the counter catch a different reflection. | In a local match, compare the pottery on the wall with the baskets on the floor when support is lost. |
| Gate streets | In rain, look for copper outlets, falling drops and rings in the runoff. | Walk under a roof and check where the rain and wet paving stop. The separate walking build has clear skies. |

The two [historical photographs](../art/vellara/press/README.md) came from European newspapers. The local newspaper, vintages and [label artwork](../art/vellara/labels.png) belong to the fictional district. See the [credits](credits.md#vellara-artwork-and-props).

## Visual targets

These two reference boards set goals for shape, material, prop scale and contrast. They are original image studies. The first strip on this page comes from the running game. The renderer builds each room from geometry and uses none of the boards as scenery.

| Wine bench, stairs, cloth and bread | Tree beds, drainpipes and paving |
| --- | --- |
| [![Interior target board](visual-targets/vellara-deliveries.webp)](visual-targets/vellara-deliveries.webp) | [![Street target board](visual-targets/vellara-growth.webp)](visual-targets/vellara-growth.webp) |

Study the shoulder of [a demijohn at Carmignano](https://commons.wikimedia.org/wiki/File:Carmignano_demijohn.jpg), [the cellar barrels](https://commons.wikimedia.org/wiki/File:Carmignano_barrels.jpg) and [the basket around a flask near Savona](https://commons.wikimedia.org/wiki/File:Damigiana_entroterra_Savona.JPG). For the weave, compare [handmade bottle carriers](https://commons.wikimedia.org/wiki/File:Glass_bottles_Korbflasche_Handmade.JPG) and [a later Swedish example](https://commons.wikimedia.org/wiki/File:1967_Swedish_10_litre_carboy.jpg). The latter is useful for silhouette only. These photographs are references. The [geometry](../src/environment/vellara-cooper.js) uses dimensions in metres, deterministic variation and a common bench footprint.

## How the room reacts

The [placement survey](../tools/test_vellara_plots.cjs) checks the ground floor in ten shops against the installed native map. It reserves the stair approach and the two routes in each room. Two wine houses have a second delivery under the stairs. The six [pottery shelves](../src/environment/vellara-crockery.js) use the wall’s existing destruction ID. Loose deliveries stand on their own feet. A stair tread identifies the floor-lighting run and carries none of the new furniture. Small decorative pieces have no new solid collision.

| Layer | What changes | Where to verify |
| --- | --- | --- |
| District daylight | The C++ tracer bakes the intact shell, the roofless shell and the open interior separately. The runtime chooses the light field for the surviving structure. | [Daylight and its limits](old-town-daylight.md) |
| Close contact | The same tracer samples the nearest 10 cm around the assembled goods. The delivery file holds 365,185 vertex samples for 12 arrangements. A separate file shades the shelves. | [Reproduce the two bakes](old-town-textures.md#shelf-and-delivery-contact-lighting) |
| Ground-floor daylight | [Six directions per opening](../src/environment/vellara-openings.js) estimate light arriving through the inner and outer edges of the reveal. The solver accounts for glazing, walls, steps and large items. Breaking a pane updates its room even when the layout stays the same. | [Window, wall and rematch checks](../tools/test_vellara_openings.cjs) |
| Reflections | Each pair of shops on Wine, Market and Well Streets has east and west probes. The glass projects the reflection and transmission onto the room box and samples the matching panorama. | [Capture and restore all ten shop probes](old-town-textures.md#shop-reflections) |

The [receiver pass](../src/environment/vellara-receivers.js) evaluates coarse wall vertices directly. Dense props reuse six directional values on a temporary grid at six intervals per metre. Each shaded vertex keeps a normalized three-byte colour correction. Daylight uses a local room model. A narrow adjacent passage can admit less light than the estimate. Small objects and moving players do not enter this occlusion model. The room reflections keep their original contents after damage. The folded towels are static geometry.

## Capture the same walk twice

Build [Classic](../README.md) and run from the checkout with the [browser prerequisites](visual-targets/README.md). Use a fresh directory. The saved camera marks include narrow inspection lenses at standing height. Use the separate [body-camera recording](old-town-guide.md#morning-deliveries) to judge normal movement and field of view.

```sh
work=$(mktemp -d)
for sky in clear rain
do
  set --
  if [ "$sky" = rain ]; then set -- --rain; fi
  python3 tools/test_environments.py index.html --map vellara --tier 3 \
    --width 3840 --height 2160 --webp --portals --highlights \
    --out "$work/$sky" "$@"
done
python3 tools/compare_environments.py "$work/clear" "$work/rain" \
  --walk --weather --targets --out "$work/Old-Town-4K.zip"
```

Extract the whole archive and open `index.html`. **T** toggles the art study. **P** brings up a still from the published Pier 07 walk. Compare what happens to the same material or shadow at a different location. Only the two weather views share a camera.

Press **W** for the other weather or **S** to drag a split across the scene. At the outlets, the reference switches from dry stone to runoff when rain takes most of the frame. Use **F** to fill the screen with the game, and the arrow keys to move between stops. The capture details give the build and source hashes.

For specific details, replace `--highlights` on **both** runs with one of these routes.

| Cameras | Where they look |
| --- | --- |
| `--deliveries` | 23 views from both sides of the district, including the cuttings and the return to the street |
| `--shop-stock` | 16 views of the six racks, the brasswork and the two label designs |
| `--shelves` | Six views of the jugs and bowls |
| `--alleys` | Twelve views of runoff, citrus and sage |
| `--trade-route` | All 57 views above and seven more at the market, courtyard and square |
| `--highlights` | A 15-view selection for a smaller 4K comparison |

For the full material and program review add `--texture-hashes --shader-review` to the two `--trade-route` runs. Add `--restore-check` to exercise context loss. [Read the shader capture guide](renderer-portability.md) before interpreting a relink result. Browser validation on software graphics cannot establish the frame rate of a player’s GPU.
