# SALVO environment checks

[Back to SALVO](../README.md) · [Access routes](vertical-access.md) · [Camera positions and captures](visual-targets/README.md) · [Review register](map-reviews.md)

Use the current Classic build for gameplay checks. Eight maps share the simulation. The seven original maps use the district camera harness and Pier 07 has its own reference cameras. Sublevel Five in Zombies has a separate capture path. Keep each run’s build hash, map, weather and camera settings with its results.

## Structural damage in Old Town and Ferro Yard

Start a **new local match** on either map. Try the grocer beside the Vellara market or a Ferro dock workshop. Wall panels, roof sections, windows and fittings can break independently. When a bay loses support, the failure travels upward. Listen for the timber and masonry to strain before the next floor drops. A falling section can crush furniture or kill an exposed player. An intact floor above the player can stop it. If the ceiling cracks progressively, **Ceiling cracking** gives an early warning. **Ceiling falling · Move** means it has already broken. Sudden failures can skip the first warning.

**One wall can stay standing in Old Town while the room above it falls.** Each upper floor and roof section now needs support from two distinct sides of the building. Two pieces of the same wall count once. At West Market Street, compare [the one-wall test](visual-targets/README.md#old-town-with-one-side-standing) with the full collapse. Theater keeps the rules each match was recorded with. [Compare impact and settled debris](visual-targets/frames/vellara-one-wall.webp) with all sides down on the left and one wall standing on the right.

Follow the same building through six phases (intact, release, fall, impact, settled and reset) in the [market](visual-targets/vellara-collapse.json) or [workshop](visual-targets/ferro-collapse.json) records. In these fixtures the roof is still solid at tick 5. By tick 26 it is falling. A nearby landing compresses the camera briefly. The reduced motion option suppresses that effect.

Settled piles change movement and sightlines until cleared. Approach a low pile and jump to climb it. The [movement test](../tools/test_rubble_routes.cjs) checks the same route before and after clearing the obstruction. Small fragments and dust are cosmetic. Restarting the match restores the district. The [access guide](vertical-access.md) describes both districts and their replay rules. Previous recordings, the dedicated server and the other districts retain their existing physics.

### East Well Street window

The [opening test](../tools/check_opening_flux.js) follows a single ground-floor pane in house 13. Repeat it in both weathers. Each camera stays fixed at standing height. The Classic replay controller receives one crossing event, then the test loses and restores the WebGL context before restarting the room.

```sh
work=$(mktemp -d)
for sky in clear rain
do
  set --
  if [ "$sky" = rain ]; then set -- --rain; fi
  python3 tools/test_environments.py index.html --map vellara --tier 3 \
    --width 1440 --height 810 --portals --webp --pane-cycle --restore-check \
    --out "$work/$sky" "$@"
done
```

Read `maps[0].opening` in each `environments.json`. Opening the pane should brighten at least one vertex of both the limewash and the oak. The control room must keep its previous light. The break must preserve the simulation checksum. A graphics reset should keep the pane broken and retain the same vertex values and filtered reflections. The room reset must restore the original light buffer byte for byte. Moving foliage and temporal effects can still change the screen pixels. Omit `--restore-check` for the three-stage window test alone.

## Compare maps with Pier 07

Open [the offline review](visual-targets/review.html) from a local checkout. Select a location, compare its gameplay capture with Pier 07 and switch to its original art target. The [review register](map-reviews.md) lists the walks, visual goals and structural checks. Source coverage and visual approval are tracked separately. Every location still has open work.

Run `python3 tools/map_review.py` after updating a reference or the review catalog. Add `--standalone /tmp/salvo-review.html` to embed the images for offline use. Export review notes before closing the page.

## Verify a map change

Run the following in the repository root with Python 3 and Node.js 22. After changing source, rebuild with `python3 tools/bundle.py` before checking the package. These checks use the bundled simulation and local assets.

```sh
python3 tools/bundle.py --check
python3 tools/environment_assets.py
python3 tools/cook_props.py --check
python3 tools/studio/asset.py check
python3 tools/studio/rosette.py check
python3 tools/studio/brass.py check
python3 tools/studio/occlusion.py check
python3 -m unittest tools.studio.test_uv_quality tools.studio.test_fab
node tools/studio/weeds.mjs --check
node tools/test_studio.cjs
node tools/test_verge.cjs
python3 tools/bake_environments.py
python3 tools/test_environment_lighting.py
node tools/test_layouts.cjs
node tools/test_pier_layout.cjs
node tools/test_storeys.cjs
node tools/test_windows.cjs
node tools/test_cloth.cjs
node tools/test_vellara_trees.cjs
node tools/test_vellara_cloth.cjs
node tools/test_shelter.cjs
node tools/test_dust.cjs
node tools/test_impact.cjs
node tools/test_vellara_clock.cjs
node tools/test_vellara_steps.cjs
node tools/test_vellara_exits.cjs
node tools/test_vellara_rosette.cjs
node tools/test_vellara_weather.cjs
node tools/test_vellara_wash.cjs
node tools/test_vellara_sieves.cjs
node tools/test_vellara_patterns.cjs
node tools/test_vellara_glaze.cjs
node tools/test_vellara_fronts.cjs
node tools/test_vellara_folded_doors.cjs
node tools/studio/shutter.cjs --check src/assets/props/vellara
node tools/test_vellara_carts.cjs
node tools/test_vellara_notices.cjs
node tools/test_vellara_cover.cjs
node tools/test_vellara_skies.cjs
node tools/test_vellara_bays.cjs
node tools/test_vellara_shelves.cjs
node tools/test_vellara_bench.cjs
node tools/test_vellara_books.cjs
node tools/test_vellara_ledger_light.cjs
node tools/test_vellara_returns.cjs
node tools/test_vellara_pages.cjs
node tools/test_vellara_bread.cjs
node tools/test_vellara_household.cjs
node tools/studio/test_material.cjs
node tools/test_vellara_switch.cjs
node tools/test_vellara_layouts.cjs
node tools/test_vellara_horizon.cjs
python3 tools/test_district_benchmark.py
node tools/test_vellara_tailor.cjs
node tools/test_vellara_hamper.cjs
node tools/test_vellara_taglio.cjs
node tools/test_vellara_workshops.cjs
node tools/studio/workroom.cjs --check
node tools/test_vellara_collapse.cjs
python3 tools/vendor_rapier.py
node tools/test_support.cjs
node tools/test_vellara_bearings.cjs
node tools/test_fragments.cjs
node tools/test_rubble.cjs
node tools/test_rubble_routes.cjs
node tools/test_wreckage.cjs
node tools/test_crush.cjs
node tools/test_cascade.cjs
node tools/test_collapse.cjs
python3 tools/map_review.py --check
```

The [visual review guide](visual-targets/README.md) covers captures, source materials and the shared Pier 07 lighting tools. For changes to a tailor’s counter, follow the [workroom lighting tests and rebuild](old-town-tanners.md) before exporting the district. The [Ferro study](visual-targets/ferro-study.png) is original concept art for six locations. Only game captures appear in the map selector.

## Check the waterfront in Classic

The [Pier layout test](../tools/test_pier_layout.cjs) checks the nine local modes, the workshop route, placement, respawns and deterministic playback. With Python Playwright and Chromium available, run the [browser test](../tools/test_pier_launch.py) on the rebuilt game. It selects Pier 07, starts a 4v4 match, checks Theater playback and returns to Old Town. Use fresh output paths.

```sh
python3 tools/test_pier_launch.py --entry index.html --out /tmp/salvo-pier-classic
python3 tools/test_pier_launch.py --entry index.html --file --out /tmp/salvo-pier-file
```

Use [the waterfront reference tools](../modes/pier-07/README.md) for the fixed camera headings, original patrol and renderer tests. Benchmark the packaged game separately.

## Check the Old Town camera

Build [the body-camera walk](old-town-guide.md#walk-old-town-with-a-body-camera) and run its offline check from the repository root.

```sh
python3 tools/build_old_town_walk.py --out dist/SALVO-Old-Town-Walk.html
node tools/test_old_town_walk.cjs . dist/SALVO-Old-Town-Walk.html
```

Follow the [body-camera capture procedure](visual-targets/README.md#old-town-body-camera) for the seventeen stops, exposure checks and paired views. Return to Classic for rain and structural tests.

When changing browsers or compilers, [compare the tracer and inspect linked shader programs](renderer-portability.md). The optional shader capture runs after the camera measurements and writes a separate archive for each map.
