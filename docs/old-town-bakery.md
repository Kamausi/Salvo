# Old Town · East Bakers’ Row

See the [matched stills from both bakeries and their upstairs rooms](bakers-row-interiors.md) for the current wall finishes, rugs and bread. The gallery below records the earlier fit of the cooling shelf.

![Looking across the bakery towards the square](visual-targets/frames/vellara-bakers-bakery.webp)

**Visit the shop.** Open the [Old Town walk](old-town-guide.md) and press **H**. Walk toward the stair for about three seconds. Turn right toward the cooling shelf. Look over the shelf at the tally, then down at the flour delivery. Turn back to find the work surface and copper moulds. Cross the square to find a radio on the other bakery counter.

The images here come from Classic with the HUD hidden. Each link opens a 1440 × 810 copy of a 3840 × 2160 capture. The [original workroom study](visual-targets/vellara-workrooms.png) shows the intended bakery at upper right. The street, stairs, shelves, tally and their shadows in these frames are rendered in the game.

## A delivery interrupted

| A receipt for two strips | A tray above the flour |
| --- | --- |
| [![Ink tally above the bakery shelf](visual-targets/frames/vellara-bakers-rack.webp)](visual-targets/frames/vellara-bakers-rack.webp) | [![Split crust, willow and the woven selvedge](visual-targets/frames/vellara-bakers-loaves.webp)](visual-targets/frames/vellara-bakers-loaves.webp) |
| [![The tall and short flour sacks on the tiled floor](visual-targets/frames/vellara-bakers-delivery.webp)](visual-targets/frames/vellara-bakers-delivery.webp) | [![Turn from the delivery back into the room](visual-targets/frames/vellara-bakers-over-sacks.webp)](visual-targets/frames/vellara-bakers-over-sacks.webp) |

Two strips bear the shop stamp. The clerk left the third unfinished. Below the tally, four scored rolls rest on two longer loaves in a willow tray. Look along the rim to see the reeds cross in front of and behind the stakes. A folded cotton liner slips over the edge of the board.

The [shelf](../src/environment/vellara-furnishings.js) occupies 68 cm above the delivery. This is a smaller rack than the one in the study. It fits the existing solid section of wall without crossing a door, stair approach or fracture seam. The tally, tray and fittings come down with that wall. The two [floor sacks](../src/environment/vellara-baggage.js) keep their own footing. The smaller paper packages on the worktops have pinched gussets and folded seams. All four counters use that packet.

### Crust and crumb

The pictures above predate the dry crust finish. In the current build, look for warm crumb inside the cuts and loose flour on the shoulders of the rolls. The [bread material](../src/environment/vellara-furnishings.js) reads two masks from each loaf’s second UV set. One follows the cut, the other follows the dusting. A second sample of the same crust texture breaks up their edges. This keeps the brightest flecks of flour separate from the colour of the torn dough and from the light falling on it.

Flour and crumb scatter highlights more broadly than the surrounding crust. The rain and roof shelter pass still runs after the dry roughness calculation. Check the cooling shelf and the [trough beneath the stairs](../src/environment/vellara-trough.js) in both weathers.

## Face the other way

| From the doorway | At the workbench |
| --- | --- |
| [![The return from the side entrance](visual-targets/frames/vellara-bakers-side-entry.webp)](visual-targets/frames/vellara-bakers-side-entry.webp) | [![Worktop and folded paper packet](visual-targets/frames/vellara-bakers-east-board.webp)](visual-targets/frames/vellara-bakers-east-board.webp) |
| [![Plaster, jamb and street light](visual-targets/frames/vellara-bakers-north-door.webp)](visual-targets/frames/vellara-bakers-north-door.webp) | [![Warm metal and a wire whisk hung from the rail](visual-targets/frames/vellara-bakers-pegs.webp)](visual-targets/frames/vellara-bakers-pegs.webp) |

| Above the stair rail | At the end of the rack |
| --- | --- |
| [![Beech hoops around the fine metal screens](visual-targets/frames/vellara-bakers-sieves.webp)](visual-targets/frames/vellara-bakers-sieves.webp) | [![Broken plaster and the two bread peels](visual-targets/frames/vellara-bakers-mesh.webp)](visual-targets/frames/vellara-bakers-mesh.webp) |

The [sieve rack](../src/environment/vellara-sieves.js) uses overlapping bent hoops and a narrow band around the wire. Compare the shadow inside the hoop with the softer one behind it. The [bakeware](../src/environment/vellara-bakeware.js) uses a revolved profile. Face UVs follow the circular pressings so the finish stays continuous across each centre.

The Museo Civico di Leonessa records a [beech bread peel](https://www.museum-eu.it/index.php/products-k2/categories/alimenti/item/15-pala), [sieves](https://www.museum-eu.it/index.php/products-k2/categories/alimenti/item/12-setaccio) and [boards](https://www.museum-eu.it/index.php/products-k2/categories/alimenti/item/14-tavola). The museum examples informed how the parts fit together. The shop retains its existing rail spacing. Its centre sieve measures 53 cm across, larger than the 41.5 cm museum example. See [art credits](credits.md) for the cookware, rationing records and original crust texture. The coupon layout, shop, copper finish and story are fictional.

## Light at the wall

The [light baker](old-town-daylight.md) handles broad diffuse illumination. Smaller fittings need a local shadow where they meet the wall. When the room batches are built, [the contact pass](../src/environment/vellara-mount-light.js) projects nearby triangles onto their own wall panels. Two filters approximate broad room and ceiling light. Each panel has a separate border to keep adjacent charts from shading one another.

The result takes one 3072 × 3072 single-channel texture, 9 MiB before driver overhead. It affects indirect diffuse light on the plaster. Daylight, direct lamp light and reflections keep their own response. The field is fixed to the wall, so a moving object cannot cast a travelling shadow through it. All 196 charts should be present at 52 samples per metre on the intact map.

## Across the square

[![Radio and bread on the opposite counter](visual-targets/frames/vellara-bakers-radio.webp)](visual-targets/frames/vellara-bakers-radio.webp)

Both shops have a lit worktop and sacks from the same mill. The west counter holds a small radio where the east counter has a second basket. Check the folds at the top of the flour packet against the shadow on the timber.

## Repeat the inspection

From the repository root, with the [browser dependencies](visual-targets/README.md) installed, run

```sh
node tools/test_vellara_cooling.cjs
node tools/test_vellara_bread.cjs
node tools/test_vellara_trough.cjs
node tools/test_vellara_sieves.cjs
node tools/test_vellara_household.cjs
node tools/test_vellara_mounts.cjs
work=$(mktemp -d)
python3 tools/test_environments.py index.html --map vellara --bakers-row \
  --tier 3 --portals --texture-hashes --width 3840 --height 2160 --out "$work"
```

The sixteen views include both worktops, the stair cupboard and the radio. `environments.json` records the lens, eye, target and digest of each original PNG. Use [the material review](old-town-textures.md) for the dry to rain comparison and [the capture guide](old-town-capture.md) for a moving pass.

**Open issues.** The room in the study gets a broader warm wash of daylight. In the walk the shelf is in shade and the parked vehicle fills part of the doorway. Look across the ceiling and along the stair before judging the room. The new surface detail reads most clearly at arm’s length. The standing view still exposes long stretches of even plaster and regularly spaced tiles.
