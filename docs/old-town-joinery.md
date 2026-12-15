# Old Town shopfronts

[Walk Old Town](old-town-guide.md) · [Inside the bookshop](old-town-bookseller.md) · [Source textures](old-town-textures.md) · [Credits](credits.md#vellara-artwork-and-props)

In the offline walk, press **B**. Turn around, cross the threshold and look back toward the shop. The blue **Libreria** sign faces the square. The narrow door around the corner leads to the same room. The route below also checks the smaller shutters on Market Street, the painted slogan across the street and the view back out of the shop.

## In the game

| From the square | Inside the doorway |
| --- | --- |
| ![A pair of worn olive doors under the blue Libreria sign](visual-targets/frames/vellara-joinery-piazzetta.webp) | ![Sunlight across the pale tiles and dark green inserts](visual-targets/frames/vellara-joinery-sunlight.webp) |
| **At arm’s length** | **At the side entrance** |
| ![Worn keeper, ring pull and recessed timber panels](visual-targets/frames/vellara-joinery-pull.webp) | ![A narrow folded door and the staircase beyond it](visual-targets/frames/vellara-joinery-west-fold.webp) |
| **Printed paper on plaster** | **Looking out** |
| ![A faded loan poster above the exposed stone](visual-targets/frames/vellara-joinery-masonry.webp) | ![Tile, runner and the view out to the square](visual-targets/frames/vellara-joinery-from-the-shop.webp) |

These are reduced copies of 3840 × 2160 frames from Classic’s WebGL 2 renderer. The review camera stands at the height supplied by the game. It omits the HUD, characters and first-person overlay. The concept below is an art reference only.

## Concept and photographic references

The [Vellara shopfront concept](visual-targets/vellara-shopfront.webp) is a visual target generated with OpenAI. The new wood texture master and procedural hardware and wear details are original interpretations of the references below. No photographs were imported into the game or used as texture maps.

- [*Oratorio della Santissima Trinità, battente porta (Pernumia)*](https://commons.wikimedia.org/wiki/File:Oratorio_della_Santissima_Trinit%C3%A0,_battente_porta_(Pernumia).jpg) by [Threecharlie](https://commons.wikimedia.org/wiki/User:Threecharlie) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The twisted ring, riveted backplate and separate strike block informed the hardware silhouette and the way light catches worn metal edges.
- [*Green Door*](https://commons.wikimedia.org/wiki/File:Green_Door_(7228804700).jpg) by [Tony Hisgett](https://www.flickr.com/people/37804979@N00) · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). The Venetian doors show heavy wear on the bottom rails and around the pull, with deeper green paint surviving in sheltered grooves.
- [*Blue-painted door in Burano, detail*](https://commons.wikimedia.org/wiki/File:Blue-painted_door_in_Burano,_detail.jpg) by [Marco Ober](https://commons.wikimedia.org/wiki/User:Lion-hearted85) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Exposed timber along the grain and a small stain below the lock guided the placement of chips and discoloration.

- [*Palazzo Giugni, galleria, pavimento*](https://commons.wikimedia.org/wiki/File:Palazzo_giugni,_galleria,_pavimento.JPG) by Sailko · [CC BY 2.5](https://creativecommons.org/licenses/by/2.5/). The floor in Florence shows how glints break across the rims of the octagons. The green inset colour comes from the Vellara concept.
- [*Palazzo Valmarana, Vicenza*](https://commons.wikimedia.org/wiki/File:Palazzo_Valmarana_Vicenza_salone_2009-07-25_f01.jpg) by Marcok / it.wikipedia.org · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The worn corners, pitting and fine cracks provided a reference for joints. Tile size and material are design choices.

## Surface and light

* The [joinery](../src/environment/vellara-shutters.js) uses 539, 737 and 1087 mm leaves, with a 25 mm clearance from the jamb. The folded panels remain fixed to their wall pieces. There are 26 pairs and eight single leaves. Separate tower fronts, narrow service entrances and internal connections keep their original treatment.
* The [timber bake](../tools/studio/shutter.cjs) follows a low-error seam through the source. A 1024 px repeat covers 850 mm along the boards, rails and mitred mouldings. The second set of coordinates anchors palm wear at the keeper and a salt band above the cobbles. Static contact shading follows the brass plate, lower stop and the loop’s changing distance to the wood. A 12.2 mm brass loop is smaller than a texel of the main sunlight map. The [shutter shader](../src/environment/shutter-shadow.glsl) projects its tilted centreline and pivot along the sun onto the actual depth of each board and bevel. Filter width follows the projected pixel footprint. The sun mask leaves lamps and indirect light alone. A separate linear map holds the two normal components and roughness.
* The lime finish and its normal share coordinates. Old Town uses the fine relief of the same scan at a second scale. Its contribution fades as a screen pixel covers two to ten texels. The mineral detail pass uses at least mip 3 for the local average, which keeps close views from subtracting the sharp texture from itself. Broken areas show the stone substrate. [Pasted bills](../src/environment/vellara-paste.js) use the same plaster and stone relief as their supporting wall. Irregular worn edges share the stone course’s texture origin and disappear with the supporting section.
* The 78 [plaster breaks](../src/environment/facades.js) have a cut edge, a rounded return and a dark underside. Only the wear pattern uses a common seed across playlists. Each piece still follows its own wall when the room breaks.
* The [floor shader](../src/environment/vellara-glaze.js) separates the clay from the room illumination. Previously a bright doorway multiplied the same tint for window spill and direct sun. The [deck pass](../src/environment/vellara-light.js) now applies window and lamp bounce to indirect diffuse only. The [bake exporter](../tools/export_lighting.js) reads plain pigment. On the floor, the tint and contact factor occupy four normalized bytes per vertex. One more byte marks how close a tiled vertex is to an entrance.
* Six [local shadow fields](../src/environment/vellara-windfall.js) follow 30 fallen leaves and three scraps of paper. Each 256 × 256 RG layer covers a metre square. The red channel follows surface contact, the green channel follows the sun. Neither masks an entire decorative cluster. The thresholds keep the worn patches after structural damage. Actual rain tracks remain separate.
* The [daylight bake](old-town-daylight.md) covers the intact town, the missing roof and the open building. [Well Street](studio-stack.md#well-street-reflection), Little Square and both [Tanners’ Lane shops](studio-stack.md#tanners-lane-reflections) have separate fixed reflection captures. Wet tiles still use the live planar pass.
* On floating-point targets, the Old Town camera eases highlights above unit exposure with `1 + ln(peak)`. Scaling all three linear channels together retains color before the ACES fit. Dividing the bloom contribution across its levels keeps medium and high close at the same exposure. The display output is SDR.

## Verification

Run from the repository root with the [capture prerequisites](visual-targets/README.md#capture-protocol) and ImageMagick 7. Each review uses the same twelve views. The final view faces Fountain Square to include materials outside the bookshop.

```sh
node tools/studio/shutter.cjs --check src/assets/props/vellara
node tools/test_vellara_folded_doors.cjs
node tools/test_vellara_spall.cjs
node tools/test_vellara_glaze.cjs
node tools/test_vellara_returns.cjs
node tools/test_vellara_damp.cjs
python3 tools/test_shutter_shadow.py
node tools/test_vellara_bays.cjs
node tools/test_vellara_paste.cjs
python3 tools/test_walk_exposure.py

work=$(mktemp -d)
git show 2bdbd39:index.html > "$work/baseline.html"
for step in before after rain full
do
  entry=index.html
  weather=
  w=1280
  h=720
  if [ "$step" = before ]; then entry="$work/baseline.html"; fi
  if [ "$step" = rain ]; then weather=--rain; fi
  if [ "$step" = full ]; then w=3840; h=2160; fi
  python3 tools/test_environments.py "$entry" --map vellara --tier 3 \
    --width "$w" --height "$h" --portals --texture-hashes --joinery \
    $weather --out "$work/$step"
done
python3 tools/compare_environments.py "$work/before" "$work/after" \
  --walk --out "$work/doors.html"
```

The [geometry check](../tools/test_vellara_folded_doors.cjs) inspects normals, UV area, grain direction, fastener bounds, ring contact and wall assignment on the static, v2 and v3 layouts. Bounds checks catch separation and cannot prove exact solid contact. Inspect the close views as well. The 42 doors, 28 windows on v3 and 22 windows on the older layouts retain their apertures. No navigation or character data changes.


Use the [eight-view texture route](old-town-textures.md#square-textures-in-the-renderer) separately for the full dry and wet material comparison. The twelve views above stay below the copper roofs. Chromium can leave the cap’s three maps unbound throughout this route, so its texture count alone cannot verify uploads.

### What the current frames show

This High preset pass has 216 geometries and 7,954,366 triangles. The previous pass at `2bdbd39` had 216 and 7,859,912. These counts describe the scene before culling and extra render passes. The 4K captures used software WebGL 2 in Chromium. They measure image output only. Performance on Apple Silicon remains unmeasured.

At fixed exposure the [framebuffer test](../tools/test_walk_exposure.py) doubles linear light at each step and measures the average green channel of the central 16 × 16 pixels. All five values stayed distinct on both presets.

| Linear light | 1 | 2 | 4 | 8 | 16 |
| --- | ---: | ---: | ---: | ---: | ---: |
| High, 8-bit output | 226.38 | 240.10 | 245.64 | 247.68 | 249.21 |
| Medium, 8-bit output | 226.38 | 239.97 | 245.64 | 247.68 | 249.22 |

For the earlier painted timber study, compare `2bdbd39` with `de1cd4f` at the same 4K pull camera mark. In a 500 × 450 patch of plaster starting at (2495, 653) from the top left, mean gray changed from 165.19 to 164.91. Local contrast rose from 3.75 to 4.90. For this check, convert each original PNG with ImageMagick 7 to 8-bit gray. Measure the population standard deviation of the gray difference between each odd column from 9 onward and the column nine pixels to its left. A 512 × 512 timber patch starting at (605, 475) was identical in gray. These numbers check where the material changed. Review the images for realism.

### Direct sunlight review

The following crops use the original 4K PNGs from the two High preset builds. Convert each pixel to display luma with weights (0.2126, 0.7152, 0.0722) on the 8-bit RGB values. Local contrast here is the population standard deviation of the luma difference between pixels nine columns apart on the same row, inside the crop. Coordinates are measured from the top left.

| Frame and crop (x, y, width, height) | Mean before → after | Local contrast before → after |
| --- | ---: | ---: |
| Sunlight, one pale tile (1660, 1292, 90, 60) | 240.19 → 226.69 | 1.92 → 3.83 |
| Sunlight, tile field and joints (535, 900, 1115, 420) | 228.30 → 196.24 | 10.67 → 23.86 |
| Pull, timber outside the hardware (605, 475, 512, 512) | 105.28 → 105.28 | 16.87 → 16.87 |

The corrected light and the new material both contribute to this change. The [isolated WebGL projection test](../tools/test_shutter_shadow.py) measured 0.983 to 0.991 intersection over union against an independent ellipse and pin calculation across four forward-facing cases. The two back-facing panels stayed clear. Inspect the full images for remaining repetition across the floor and the warm-to-cool transition at the entrance. These checks establish specific changes at the shopfront. They do not certify district-wide visual parity with Pier 07.
