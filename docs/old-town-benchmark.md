# Vellara Old Town at standing height

[Review register](map-reviews.md) · [Camera list](visual-targets/vellara-views.json) · [Capture script](../tools/vellara_stills.py)

**Keep Vellara under review.** The two bakeries, cupboard lighting and textile close-ups now hold up beside the Pier 07 workbench. Both gate approaches and the long Well Street views still lack the depth of the Pier lane. The original courtyard view remains partly obstructed.

The comparison covers 128 angles from 120 standing positions in the Classic game, captured in Chromium. Each angle has a dry pair and a rain pair. The [capture index](visual-targets/vellara-4k.json) records the poses, 512 PNG hashes and download checksums. Eye height is 1.62 m above the feet. The district cameras use a 65° field of view. The detail views use lenses down to 25°.

The left side uses [main at `542f7ef`](https://github.com/Kamausi/Salvo/commit/542f7ef9b276772ad0e24c9739b1cdf306a3e3f5). The right side uses the reviewed Classic page with SHA-256 `494b0faba652abacea1d237df1c105ecc8f7c381e2384622d528563e5777aa6f`. These previews reduce the full frame to 1280 × 720. Each original is a 3840 × 2160 PNG read from the WebGL canvas immediately after the game’s post-processing pass. Actors, menus and the first-person overlay are hidden for the comparison. Existing street vehicles keep their simulated poses.

## Bakers’ Row

The wall opposite the flour delivery now has a strip light, a rack of working tools and a slate with the day’s bread. The shelf edges cast a narrow shadow over the backboard. The two bakery rooms have different upper walls. One family keeps a tambourine, a six-string guitar and painted dishes. The other has a harbour chart and a wheel.

| Before · `542f7ef` | After · same camera |
| --- | --- |
| [![Copper pans and a poster on a bare bakery wall](visual-targets/frames/vellara-review-hearth-before.webp)](visual-targets/frames/vellara-review-hearth-before.webp) | [![The illuminated copper rack, slate, stock shelves and patterned tile rail](visual-targets/frames/vellara-review-hearth-after.webp)](visual-targets/frames/vellara-review-hearth-after.webp) |
| [![Reflections on the scored loaves by the stairs](visual-targets/frames/vellara-review-scores-before.webp)](visual-targets/frames/vellara-review-scores-before.webp) | [![The same loaves with dry floured grooves and darker, split crust](visual-targets/frames/vellara-review-scores-after.webp)](visual-targets/frames/vellara-review-scores-after.webp) |
| [![Star-patterned rug on octagonal tiles](visual-targets/frames/vellara-review-binding-before.webp)](visual-targets/frames/vellara-review-binding-before.webp) | [![Knots, yarn ends and a continuous woven edge across the same tiles](visual-targets/frames/vellara-review-binding-after.webp)](visual-targets/frames/vellara-review-binding-after.webp) |
| [![The upstairs return above Bakers’ Row](visual-targets/frames/vellara-review-room-10-before.webp)](visual-targets/frames/vellara-review-room-10-before.webp) | [![The instruments and blue dishes above the landing](visual-targets/frames/vellara-review-room-10-after.webp)](visual-targets/frames/vellara-review-room-10-after.webp) |

The crust uses the original bread scan. The toasted surface breaks into lighter flour along each cut. Look for the darker edge of the score and the contact with the cloth. The [bread test](../tools/test_vellara_bread.cjs) checks the material and the [cooling rack test](../tools/test_vellara_cooling.cjs) checks the bread against its supports.

To check the white streaks on the bread, take three 256 × 256 samples from `scores`, centred at (385, 1912), (1447, 1467) and (2325, 938). Count a pixel when all three colour channels reach 180 and the largest and smallest differ by at most 42. The daylight total fell from 2,111 to zero. The rain total fell from 849 to zero. Median brightness increased in all six samples. These bounds isolate three cuts and cannot measure gloss across the entire loaf.

The [woven borders](../src/environment/vellara-household.js) follow all 42 original rug footprints. Their 5,227 ties end in 18,818 individual strands. On these 42 installed rugs, the lowest measured densities were 573.5 texels per metre in the ornament and 1,023.5 in the pile. The tassels are still rather straight at full resolution. Those density figures describe the texture coordinates on the installed surfaces. They cannot establish how much detail the original photograph resolved.

## Rear shops

Compare the falloff below the bottle cornice with the pool of light by the stairs. The cabinet light picks out the labels. The stair fitting lights the crate at floor level. Removing the supporting step takes the lamp, shade and pool of light with it. The crate stays on the floor. The [light check](old-town-daylight.md#shop-and-stair-lights) covers all 22 fittings.

| Before · `542f7ef` | After · same camera |
| --- | --- |
| [![Bottles and baskets in the shade beside the stair flight](visual-targets/frames/vellara-review-well-lamp-before.webp)](visual-targets/frames/vellara-review-well-lamp-before.webp) | [![Local light on the basket weave, glass shoulders and wood crate](visual-targets/frames/vellara-review-well-lamp-after.webp)](visual-targets/frames/vellara-review-well-lamp-after.webp) |
| [![The Well Street wall between the bottles and the barrel](visual-targets/frames/vellara-review-well-counter-before.webp)](visual-targets/frames/vellara-review-well-counter-before.webp) | [![The cobalt and white dish rack beside the La Fonte print](visual-targets/frames/vellara-review-well-counter-after.webp)](visual-targets/frames/vellara-review-well-counter-after.webp) |
| [![The original spring-house wall](visual-targets/frames/vellara-review-plates-13-before.webp)](visual-targets/frames/vellara-review-plates-13-before.webp) | [![Five upright plates above the jugs and bowls](visual-targets/frames/vellara-review-plates-13-after.webp)](visual-targets/frames/vellara-review-plates-13-after.webp) |
| [![The wine shelf before relighting](visual-targets/frames/vellara-review-case-west-before.webp)](visual-targets/frames/vellara-review-case-west-before.webp) | [![Labels, wood and brass visible under the shelf light](visual-targets/frames/vellara-review-case-west-after.webp)](visual-targets/frames/vellara-review-case-west-after.webp) |
| [![The plaster wall at the east wine shop](visual-targets/frames/vellara-review-proof-east-before.webp)](visual-targets/frames/vellara-review-proof-east-before.webp) | [![The new La Riva wine print with three glasses on the shelf](visual-targets/frames/vellara-review-proof-east-after.webp)](visual-targets/frames/vellara-review-proof-east-after.webp) |
| [![The bare market wall in rain](visual-targets/frames/vellara-review-rain-arance-before.webp)](visual-targets/frames/vellara-review-rain-arance-before.webp) | [![Working light on the orange print and suspended scale](visual-targets/frames/vellara-review-rain-arance-after.webp)](visual-targets/frames/vellara-review-rain-arance-after.webp) |
| [![West Market Street facing the exit](visual-targets/frames/vellara-review-view26-before.webp)](visual-targets/frames/vellara-review-view26-before.webp) | [![Printed produce cards, packing equipment and stock in the same room](visual-targets/frames/vellara-review-view26-after.webp)](visual-targets/frames/vellara-review-view26-after.webp) |
| [![The East Well Street interior in rain](visual-targets/frames/vellara-review-rain-view24-before.webp)](visual-targets/frames/vellara-review-rain-view24-before.webp) | [![Shaded stair cupboard and bright opening under the same wet sky](visual-targets/frames/vellara-review-rain-view24-after.webp)](visual-targets/frames/vellara-review-rain-view24-after.webp) |

At full resolution, the glass stems in the east wine shop almost disappear against the plaster. The feet still meet the shelf. The bottom row of the bottle cabinet stays considerably darker than the top row. In rain the east crate remains dim. The wall beside the east cask still looks sparse.

## Upper rooms

Lavender and olive prints hang beside the beds in the two Well Street houses. Facing the stairs in the same rooms, long runs of plaster still look bare. The Wine Street hangings have different stitched vines. Little Square has a harbour print in one house and a valley viaduct in the other. The tailors’ pinned cloth samples come from the bolts on their windowsills. Each of the [four framed prints](../tools/test_vellara_prints.cjs) fits one supporting panel. The bottom of the harbour print clears the floor at the stair return by over 2.1 m.

| Before · `542f7ef` | After · same camera |
| --- | --- |
| [![Wall above the west Market Street bed](visual-targets/frames/vellara-review-room-bed-8-before.webp)](visual-targets/frames/vellara-review-room-bed-8-before.webp) | [![An open silk fan between two tears in the wallpaper](visual-targets/frames/vellara-review-room-bed-8-after.webp)](visual-targets/frames/vellara-review-room-bed-8-after.webp) |
| [![Little Square facing the clothes rail](visual-targets/frames/vellara-review-room-landing-14-before.webp)](visual-targets/frames/vellara-review-room-landing-14-before.webp) | [![Hand-coloured viaduct beside the lamp](visual-targets/frames/vellara-review-room-landing-14-after.webp)](visual-targets/frames/vellara-review-room-landing-14-after.webp) |
| [![East Market Street looking toward the stair sign](visual-targets/frames/vellara-review-room-landing-17-before.webp)](visual-targets/frames/vellara-review-room-landing-17-before.webp) | [![The dress pattern and pinned swatch beside the light switch](visual-targets/frames/vellara-review-room-landing-17-after.webp)](visual-targets/frames/vellara-review-room-landing-17-after.webp) |

## Market and courtyard

The striped awning, valance and counter skirt use different cuts of one fabric. Check the turned hems and the colour of the shaded fruit against the open street. In the east courtyard, a shop sign, flowers and damp stone pick out the return from the arcade. Fallen leaves collect beside both legs of the existing low wall. They remain hard to see in the wet corner. The fruit in the green stall also loses contrast under the rain sky.

| Before · `542f7ef` | After · same camera |
| --- | --- |
| [![Fruit under the market canopy](visual-targets/frames/vellara-review-fruit-stall-before.webp)](visual-targets/frames/vellara-review-fruit-stall-before.webp) | [![Weathered striped cotton and light on the baskets](visual-targets/frames/vellara-review-fruit-stall-after.webp)](visual-targets/frames/vellara-review-fruit-stall-after.webp) |
| [![East court facing the Arcade shop](visual-targets/frames/vellara-review-fishmonger-before.webp)](visual-targets/frames/vellara-review-fishmonger-before.webp) | [![Enamel fishmonger sign beneath the shutters](visual-targets/frames/vellara-review-fishmonger-after.webp)](visual-targets/frames/vellara-review-fishmonger-after.webp) |
| [![The east court in rain](visual-targets/frames/vellara-review-rain-court-before.webp)](visual-targets/frames/vellara-review-rain-court-before.webp) | [![Wet stone along the wall facing the fishmonger](visual-targets/frames/vellara-review-rain-court-after.webp)](visual-targets/frames/vellara-review-rain-court-after.webp) |
| [![Rear corner by the tower](visual-targets/frames/vellara-review-view22-before.webp)](visual-targets/frames/vellara-review-view22-before.webp) | [![Green doors and twin lamps above the entrance, with the cart to the left](visual-targets/frames/vellara-review-view22-after.webp)](visual-targets/frames/vellara-review-view22-after.webp) |

## Pier 07 comparison

The [district review](../tools/district_review.py) pairs each of the 29 cameras with one waterfront still and a cell in the Old Town art references. Both weather runs use the same sequence. The table records what is visible at those marks. The art references and Pier stills are separate from the matched PNGs.

| Cameras | Comparison in daylight and rain |
| --- | --- |
| 1–3 · Fountain, arcade and tree beds | The mosaic still reflects the canopy and the dark arcade still frames the clock. The wet apron has a strong reflected sky. The foliage and planter shadows run together more than in the Pier entrance. Little changed at these three angles. |
| 4–7 · Market and citrus | The rear row of apples separates from the wood even under the awning. The lemon skins have a quieter reflection and the baskets sit in shade above the grain. In rain the rear baskets are still dim. The wide street beyond has fewer layers than the target alley. |
| 8–9 · Cantina and Wine Street | Bottle labels, cupboard hinges and grain remain visible beneath the stair. The rug has distinct medallions and looks less worn. Compared with the Pier slip, the far wall has gentler light falloff. |
| 10–12 · Grocer, Well Street and Bakers’ Row | The grocer’s counter stays much the same. The Well Street sign and copper ladles fill the plaster beside the balance. The ledge light picks up the bottle shoulders in both weathers. The bakery rack comes into view at the right edge. Use the reverse bakery view for the tools. |
| 13–14 · Shop 16 and Tanners’ Lane | The shop corner and its shadow hold up in both skies. The stair sign, machine and spools stay legible, although the cast iron still blends into the wood in shade. The Pier plans have a clearer pool of light. |
| 15–16 · Belfries and lantern | The warm wall at the ivy separates from the distant dome. The dome occupies little of the view, especially in rain. The existing lantern reads more strongly under cloud. |
| 17–20 · Both gates and both Well Street approaches | The towers and entries still guide the eye. Rain breaks up the paving with narrow reflections. In daylight the long rows of stone and broad walls repeat, with fewer deep shadows in the foreground than the Pier lane. This is the largest remaining gap. |
| 21 · East courtyard return | The fishmonger’s sign and shutters now identify the far shop in both skies. The existing vehicle blocks the lower facade. The closer courtyard cameras show the stone joints and wall base. |
| 22–23 · Bell tower return and West Laundry Alley | Twin lamps and green door leaves mark the opening against the pink wall. Their reflections stay local in the rain. The bakery lettering is readable at the right. The wet background loses some roof detail in haze. |
| 24–26 · Well, bakery and market interiors | The timber overhead and in the stair cupboards has visible grain in the dark. The Well room keeps the luminous opening, the bakery keeps a dark recess under the stair and the market gains a packing board beside the fruit. The difference is clearest under cloud. |
| 27 · Upstairs tailor | The floor pattern and beams separate in shadow. The return beside the stair sign still looks plain from this angle. The reverse bedroom views show the clothing patterns. The reference has a denser work area. |
| 28–29 · Clock tower floors | The gears, masonry and timber remain readable close up. Both cameras face the mechanism and show little of the window. They cannot establish parity with the reference’s backlit stone arch. |

### Light under the stairs

The rain frames show grain between the hinges where the cupboard doors used to look almost black. The nearby floor stays bright. The table gives the median of 0.2126 R + 0.7152 G + 0.0722 B on the stored 8-bit image, rounded to one decimal place. The pixel bounds start at the top-left corner of the 4K original and exclude the right and bottom endpoints. These numbers describe the displayed pixels. The exposure stayed at 1.015 for daylight pairs and 0.9744 for rain pairs.

| Area | Bounds in pixels | Day before → after | Rain before → after |
| --- | --- | ---: | ---: |
| 9 · Wine Street doors | (1390, 1150)–(1615, 1410) | 22.4 → 45.3 | 15.4 → 30.7 |
| 24 · Well Street doors | (210, 1330)–(483, 1580) | 6.9 → 16.9 | 8.9 → 18.3 |
| 24 · Tiles by the opening | (1920, 1425)–(2075, 1545) | 196.5 → 196.1 | 143.6 → 145.5 |
| 25 · Bakery doors | (787, 1288)–(1001, 1535) | 5.3 → 19.5 | 6.8 → 19.8 |

## Verification

The 29 district cameras use the same 692 collision boxes and 70 openings in both builds. Their positions, targets, lenses, vehicle counts, post-processing, HDR and 24-bit depth settings match within each weather. There are 26 active ground reflections in the daylight sample and 29 in rain. All use HDR.

| District measurement | `542f7ef` | Reviewed |
| --- | ---: | ---: |
| Geometry triangles | 9,448,330 | 10,516,886 |
| Geometry bytes, day | 464,221,963 | 523,748,997 |
| Geometry bytes, rain | 464,618,315 | 524,145,349 |
| Draw calls per view, day | 474–1,255 | 496–1,295 |
| Draw calls per view, rain | 475–1,257 | 497–1,297 |
| Shared dry and wet surfaces | 173 | 184 |
| Base UV groups at 512 texels per metre or above | 867 of 867 | 932 of 932 |

The additional geometry costs 56.77 MiB in either weather. The counts exclude textures and render targets. Rain adds one wet tread mask. Each of the 185 measured textures has at least 512 pixels along the shorter side. See the [surface audit](old-town-textures.md) for exceptions outside the measured set.

The software WebGL counts include static geometry outside the field of view. Draw calls include extra passes. Frame time on target hardware remains unmeasured.

### Supports, lighting and recovery

A clean export passed the [32 street and counter checks](../tools/test_vellara_details.cjs) and [67 room and detail checks](../tools/test_vellara_room_views.cjs) in both modes and three layouts. The checks use the native floor and solid geometry. The fruit stalls passed 40 basket contact checks. The east courtyard test covers the two stone bases, leaves, ground clearance, shadows and reset.

A fresh export of the final page reproduced the scene, sky and support data used for the lighting bake byte for byte. The intact, roof-loss and open-wall cases each used 16,515,072 primary paths and five diffuse bounces. All 22 area emitters match the positions of the installed fittings. The [lighting notes](old-town-daylight.md) give the bake settings.

At East Well Street house 13, breaking the window changed the lighting on 218 washcoat and 13,948 oak vertices in each weather. The maximum change on the oak was only two byte levels. House 12 served as the unchanged control. Graphics recovery preserved the opening and a fresh match restored both buffers. Readbacks of 11 daylight and 12 rain reflection targets matched across graphics recovery. In a separate six-view shelf check, Chromium relinked 198 WebGL programs in daylight and 200 in rain.

### Market Street shop 16 after damage

The internal damage check uses street, side and reverse stills at six states. The two scenarios use house 14 as a control. The first removes all eight ground supports. In the second, wall 390 remains. Repeating each scenario in rain gave 72 internal frames across both weathers. The reverse angle shows the surviving shopfront beside the fruit cart. From the front, the exposed plaster looks flat in direct sun. The side view separates the roof sections more clearly than the front view, where they still read as a single sheet at impact. In rain, the paving reflects the exposed wall and stairs after settlement.

| Simulation tick | All supports gone | One support left |
| --- | --- | --- |
| 5 | 10 pieces pending | 10 pieces pending |
| 26 | 12 roof cells visible, none pending | 12 roof cells visible, none pending |
| 45 | 12 roof cells visible | 8 roof cells visible |
| 378 | 4 cover piles, no active fragments | 4 cover piles, no active fragments |
| Reset | No remaining cover or pending pieces | No remaining cover or pending pieces |

All four runs relit 2,150 floor vertices each. The [scenario check](../tools/check_collapse.js) and [paired review](../tools/collapse_review.py) verify the support IDs, fixed cameras and events. These checks cover one shop.

## Reproduce the pairs

Use a clean checkout of this revision with Python, Node, Chromium, Playwright and ImageMagick. Fetch the baseline commit first if the local clone lacks it. Keep the same browser and renderer for both pages. The two versions use separate capture folders. This keeps the working tree and the earlier Bakers’ Row captures intact.

```sh
work=$(mktemp -d)
git show 542f7ef:index.html > "$work/before.html"
make check
node tools/test_vellara_details.cjs
node tools/test_vellara_room_views.cjs
python3 tools/vellara_stills.py "$work/before.html" index.html --out "$work/pairs" --zip
python3 tools/vellara_stills.py "$work/before.html" index.html --out "$work/pairs" --verify-only --zip
python3 tools/pier_materials.py --dry "$work/pairs/district-day/after" \
  --review "$work/pairs/district-rain/after"
```

| Study | Pairs per weather | Contents |
| --- | ---: | --- |
| `district` | 29 | Square, stalls, gates, interiors, back streets and upper galleries |
| `details` | 32 | Counters, fruit, delivery stock, courtyard and doors |
| `rooms` | 31 | Bakeries, bedrooms, packing rooms, wall treatments and water |
| `crafts` | 12 | Bread, knots, lamps, silk and metalwork |
| `landings` | 24 | Eight cupboard views and two views of each of the other eight bedrooms |

Use `--study crafts --weather day` for a shorter run. The verifier checks the build digest, tier, weather, renderer, lens, view target, feet, eye, exposure, HDR settings, frame dimensions and individual image hashes. It also checks the registered angles against both sets. Each ZIP contains only original PNGs. The two files with each number end in `A-before` and `B-after`. Pixel hashes can vary between machines.

[Earlier Bakers’ Row pass](bakers-row-interiors.md) · [Surface checks and reflections](old-town-textures.md) · [Lighting rebuild](old-town-daylight.md)
