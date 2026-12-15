# Classic building access

For the two multi-storey districts below, choose a local match and look for the paired gold chevrons on the minimap. They start at the foot of a staircase and point uphill. Walk or sprint up and down at standing height. A turn on the half landing leads to the next flight in the narrow houses and clock towers.

| District | Playable buildings | Street entrances | Upper levels | Glazed openings | Native rows in local mode 0 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Vellara Old Town | 22 | 42 | 22 | 28 | 692 |
| Ferro Yard | 8 | 16 | 8 | 60 | 538 |

The last column comes from `sim_box_count()` at the start of a local player match. It includes reserved rows for original structures. Other modes can allocate extra obstacles. For the full nine-location checklist and open checks, see the [map review register](map-reviews.md).

## Vellara Old Town on foot

Use the [six-view art study](visual-targets/vellara-study.png) and [camera positions](visual-targets/vellara-views.json) alongside the walk. The numbers below are the building IDs in the [floor plan](../src/environment/floorplan.js). Eighteen buildings have one upper floor, two have two upper floors and the two annexes stay at street level.

| Building pair | Entry and ascent | What to check |
| --- | --- | --- |
| Wine Street houses 4–5 and annexes 6–7 | Try all three doors on each house, climb to 3.1 m, then cross each annex between its two doors. | Check bottle shelves and timber beams from both ends of the passage. Look back at the clotheslines. |
| Market Street houses 8–9 and shops 16–17 | Take either entrance. The houses rise to 2.65 m and the shops to 2.9 m. | Check baskets, weighing scales and labels at arm’s length. Look through the curtain gap from the landing and from the street. |
| Bakers’ Row houses 10–11 and shops 20–21 | Walk to 3.1 m in the houses and 3 m in the shops. Return through the opposite doorway in the shops. | Check that counters clear the approach to the stairs. Follow the light from each entrance onto the tiles. |
| Well Street 12–13 and Little Square 14–15 | Climb to 2.72 m and 3.1 m respectively. | Inspect the glazed [Well Street pitcher](../src/assets/props/vellara/ewer.json), its contact with the counter and the change in brightness upstairs. |
| Arcade shops 18–19 and Tanners’ Lane 22–23 | Cross each arcade shop and climb to 2.62 m. Use the same door in and out on Tanners’ Lane, with a landing at 3.1 m. | Check work shelves, thread spools and the sideboard clearance on the return path. |
| Bell towers 24–25 | Follow the brass rail around each return to the galleries at 3.2 m and 6.4 m. Descend through the same doorway. | Inspect the clockwork, the stairwell overhead and both outward views across the roofs. |

**Bedrooms.** The [bed plan](../src/environment/floorplan.js) adds 18 solid footprints to the homes and shops. Every mattress stands on a single upper deck. Walk the long side of each bed, turn to the window, walk back past the dresser where present and descend. Both bell towers retain their galleries. The bed is a single low, breakable obstacle. The posts, headboard above the mattress, loose clothes and bedside objects have no extra collision. Garments and cases follow their supporting floor. The paper and picture stains follow their wall sections.

The [furnishings](../src/environment/vellara-furnishings.js) use spare wall runs and 32 solid sideboards. The layout reserves the window bays before placing cabinets. The [cloth solver](../src/environment/cloth.js) pins curtains at the rail and tie, and animates banners and laundry between buildings. Inspect the hems against the jambs and the anchors after support loss.

The [floor lighting](../src/environment/vellara-light.js) combines daylight from authored openings, warm lamp pools and contact shade on tiles, boards and landings. Losing a lamp or nearby support changes the affected floor colors. The baked irradiance and probes stay fixed. Repeat the walk in rain. The [shelter mask](../src/environment/shelter.js) uses the highest intact roof, floor or landing to stop falling rain and limit the surface film. After roof loss, compare the exposed upper level with the shop below a surviving floor.

### The view back to the stairs

Walk upstairs on West Wine Street. The long-case wall clock is stopped at 10:08. In the East Well Street house, look for a wash shelf above the boots. Folded linen, a soap dish and a brown bottle sit above two striped hand towels. Both fixtures use the wall's destruction ID. Neither changes the route around the bed.

| Art direction | Standing cameras in Classic |
| --- | --- |
| [![Clock and wash shelf study](visual-targets/vellara-rail.webp)](visual-targets/vellara-rail.webp) | [![The stair return and nearby details](visual-targets/frames/vellara-rail.webp)](visual-targets/frames/vellara-rail.webp) |

The [upstairs viewer](../tools/upstairs_gallery.py) groups **74 views** by building and floor. Start at each of the 22 landings, turn toward the beds, then look back from beside them. At the four bell tower galleries, inspect the rear wall, window and mechanism. **P** switches the reference between a study and a captured view of comparable materials in Pier 07. **G** enlarges the game and **Esc** restores the pair.

From the project root with the [capture prerequisites](visual-targets/README.md), run

```sh
work=$(mktemp -d)
python3 tools/upper_review.py capture "$work/landings"
for route in bedrooms reverse towers
do
  python3 tools/upper_review.py capture "$work/$route" --"$route"
done
python3 tools/upstairs_gallery.py --entry index.html --landings "$work/landings" \
  --bedrooms "$work/bedrooms" --reverse "$work/reverse" --towers "$work/towers" \
  --out "$work/Upstairs.html"
```

The gallery checks the HTML build, browser, cameras and PNG hashes before packing the WebP copies. Keep the four capture directories to inspect original pixels. The [fixture test](../tools/test_vellara_rail.cjs) checks the geometry separately.

## Ferro Yard on foot

| Building pair | Entry and ascent | What to check |
| --- | --- | --- |
| West and east office blocks 8–9 | Enter under the dispatch clock or from the side. Follow the return stairs to 3 m and 6 m. | Cross the ground floor, turn on each half landing and look back from the glazed upper bays. Check the space between desks, records cabinets and the rail. |
| North sheds 4–5 and transfer sheds 6–7 | The single flights lead to storage decks at 4.2 m and 3.85 m respectively. | Walk past the service station, switchgear and cart. Take the stairs, pass the racks and pallets, then return through the second doorway. |
| Dock workshops 10–11 | Both entrances are at street level. | Cross between the work counter and stores. Check the clock, pinned shift records and the view back onto the apron. |

The mirrored clock-office entries shift 1.397 m along the original facades to meet the steel frames and keep the loading apron connected. The remaining 56 entrances across the two districts follow the original survey. Record a reason and rerun traversal tests whenever an entrance changes.

## Pier 07 on foot

In **Multiplayer → Standard → Custom match**, choose **Pier 07**. Leave the workshop through its open door, cross the loading lane and follow the apron to the quay. Look back toward the warehouse, walk through it and retrace the route. The two buildings use the waterfront scene’s fixed geometry. Stair and collapse checks below apply to Old Town and Ferro Yard.

The [Classic layout adapter](../src/environment/pier-layout.js) installs 92 solids from the [shared scene](../modes/pier-07/src/world.mjs) and six boundary boxes. This gives 98 native rows. The [layout test](../tools/test_pier_layout.cjs) checks 543 connected navigation cells, walks the controller from the workshop to the quay and verifies respawns and replay across the supported modes.

## What can change during a local player match

- **Windows.** Both districts allow sight and hits through the listed openings from either side. The adjacent intact wall blocks the line. A crossing shot, a nearby blast or loss of every supporting wall segment can shatter the glass. Vellara has one sheet per opening. Ferro’s narrow mullions share one break state per opening. Separate glass sensors sit outside the native row count.
- **Structure.** Each building checks its own path to ground after damage. Old Town has one roof support per lot. Once released, a roof splits into separately moving pieces. Ferro roofs have four independent sections, as do floor pieces wider and deeper than 4 m. Stair landings retain their outline. Individual steps and rails can break. Losing a step clears the building's gold chevrons. Intact-route checks apply before damage.
- **Furnishings.** Old Town sideboards and Ferro desks, records cabinets, pallets, racks, carts, service stations and switchgear have solid footprints. They can break directly, drop with the support underneath or be struck by a falling section. Small items follow their parent fixture and share its collision. Wall-mounted boards follow their wall.
- **Falling debris.** Progressive damage can trigger “Ceiling cracking” and a spatial strain sound before the ceiling breaks. Exposed players see “Ceiling falling · Move” on release, including a break with no prior cracking stage. The interval depends on further damage. There is no fixed grace period. Heavy falling pieces use swept contact tests at 60 Hz and can injure or kill players. An intact intervening floor provides shelter. Small chips and glass splinters are visual. Collision uses simplified boxes, so irregular edges can differ from the physical boundary.
- **After impact.** Selected ground impacts can leave up to 32 solid, breakable piles. Placement rejects occupied space and protects spawn points, flags, entrances and stair route marks. Amber rectangles on the minimap show the piles. Pieces can come to rest on unstable panels and fall again when those panels break. Layout changes also refresh sound occlusion. Switching to or from Holdout refreshes the structural identifiers when the number of native obstacles changes. A match restart clears debris and restores the original structure. The two arcade drains stand on iron feet because the native climb routes stay active after the walls fall. The brackets and hoppers come away with their supporting surfaces.

## District coverage

| Location | Current evidence | Remaining review |
| --- | --- | --- |
| Vellara Old Town | Native routes, two tower ascents, furnished rooms, breakable upper glazing, cloth physics, local collapse, floor lighting and rain shelter | Compare both approaches to each shop, room corners, rainy landings and damaged tower routes with the art targets |
| Ferro Yard | Stair routes, mirrored crossings, furnished bays, curtain motion, baked lighting and local structural damage | Live pacing, damaged upper routes, visual comparisons and hardware measurements |
| Kessa Ridge | 10 buildings and 20 doors surveyed | Lodge, slope, service rooms and snow line |
| Harra Wells | 18 buildings and 32 doors surveyed | Courtyards, interiors, shade cloth and palms |
| Kestrel Valley | 23 buildings and 46 doors surveyed | Farmhouses, barns, tree line and field routes |
| Qarat Basin | 24 buildings and 48 doors surveyed | Towers, arcades, market and outlying compounds |
| Varn Crossing | 18 buildings and 36 doors surveyed | Mill floors, riverbanks, crossings and warehouses |
| [Pier 07](#pier-07-on-foot) | Local Classic map, two traversable buildings and lighting reference | Repeat the multi-angle prop, glazing and cloth review |
| Sublevel Five | Zombies in SALVO with a dedicated camera harness | Underground room and route review |

For every district, start with the existing landmarks, spawn paths and objective locations. Review both approaches to a major intersection, entrances, upper floors, perimeter paths, long views and nearby surfaces. Dress work areas, thresholds and blank edges with objects that explain the location. Keep the central routes legible. Review a close crop of a real material next to the lighting target. Check foliage and wind-driven textiles where those elements occur. Record gameplay and art comparisons separately. A passed survey alone indicates no new accessible rooms.

## Old Town window checks

[![Bakers’ Row from two positions outside and two inside](visual-targets/frames/vellara-windows.webp)](visual-targets/frames/vellara-windows.webp)

The top pair looks in, the bottom pair looks out. Each row moves the player 50 cm while keeping the same point on the glass centred. The HUD and actors are hidden for the inspection.

Bakers’ Row 10 and 11, Well Street 12 and 13, and Market Street 16 and 17 each have a ground-floor pane. The sightline follows an opening in the masonry, with the same glass visible from both directions. The frames, rails and curtains stop at the edges. A shelf against solid masonry has no pane. Shutters covering solid walls stay closed. Address plates, signs and fabric trim use the town enamel atlas.

Run these from the repository root. The last command requires the same browser setup as the [district walk](visual-targets/README.md#vellara-old-town-district-and-collapse-reviews).

```sh
node tools/test_vellara_layouts.cjs
node tools/test_vellara_bays.cjs
node tools/test_vellara_shelves.cjs
node tools/test_windows.cjs /tmp/vellara-lines.json
python3 tools/window_review.py --entry index.html --fixtures /tmp/vellara-lines.json --out /tmp/vellara-glass
```

Open the self-contained `windows.html` from that directory. Use the arrow keys or camera buttons to switch between the original PNGs. Add `--review` to the final command to check and repackage an existing capture. Both pairs on Bakers’ Row move the eye sideways by half a metre. Objects in the room must shift relative to the frame. The reverse pair looks out at the same street. Check the curtain edges against the reveal, then compare the two solid facades. The renderer test also verifies the glass material, ownership and clearance of all 70 openings.

Use `--all-shops` for the full street walk. The first four stops check parallax in the west bakery. The next ten pair the street and room views of each remaining window, facing the same spot on the glass from opposite sides. The last two show open shelves against solid masonry. Use a separate directory for each run. Add `--rain` to check wet glazing and exterior reflections.

```sh
python3 tools/window_review.py --entry index.html --all-shops --out /tmp/vellara-shop-walk
```

To reproduce the comparison above from the verified captures, run the following in Bash with ImageMagick 7.

```sh
magick montage /tmp/vellara-glass/0-vellara-view{1,2,3,4}.png \
  -geometry '800x450+2+2' -tile 2x2 -background '#121619' -quality 92 \
  docs/visual-targets/frames/vellara-windows.webp
```

## Old Town counter checks

Compare the [four workroom captures](visual-targets/frames/vellara-workrooms.webp) to the [art target](visual-targets/vellara-workrooms.png) at stops 24–27. Check that the basin and rack leave the handrail clear. The hanging bakery tools and market stock must come away with their supporting wall. Look up at the sewing room through the window, then use the stairs to inspect the cloth folds at arm’s length.

Stand outside the West Market shop and line up the brass balance with the opening. Step 50 cm sideways. The near timber frame should move across the balance. Check the reverse view, then step inside and compare the tile joints, baskets and shelf ends. The [counter walk](../tools/window_review.py) tests that the line from the street to the balance clears both faces of the wall. It also covers the opposite market, Well Street, Bakers’ Row and Little Square.

```sh
python3 tools/window_review.py --counters --entry index.html --out /tmp/vellara-counters
node tools/test_vellara_bench.cjs
node tools/test_vellara_bread.cjs
node tools/test_vellara_books.cjs
node tools/test_vellara_steps.cjs
node tools/test_vellara_patterns.cjs
node tools/test_vellara_wash.cjs
node tools/test_vellara_sieves.cjs
```

Open `/tmp/vellara-counters/windows.html` offline. The arrow keys step through the 13 positions. The first four cover both sides of the same opening. Inspect the scale and marble for light reaching through walls and the bread trays for a gap below their bases. Check the book spines at the end of the walk.

Eight shelves carry a strip of opal glass. In rooms 8 to 13, 16 and 17, the strip and its wood or tile backing belong to the supporting wall. The case and its contents belong to the cabinet. Losing the support removes the strip’s direct contribution to the surviving counter. Rewinding restores the original vertex colors. Indirect light stays baked for the intact building. See [lighting reproduction](visual-targets/README.md).

## Old Town market exits

Walk from the Market Street houses (8 and 9) to the Wine Street entrances (4 and 5). The crate stack still blocks the straight route. Follow the gutter in either direction, clear the end of the stack, then turn and cross the street. The [standing route test](../tools/test_vellara_exits.cjs) takes both paths from each house and retraces them. The round trips took 697 and 683 ticks on both sides, including the walk back. The test also walks into the middle of the stack to catch accidental removal of the obstruction.

To repeat the [interior and street comparison](visual-targets/frames/vellara-lights.webp), run

```sh
node tools/test_vellara_exits.cjs
node tools/test_vellara_rosette.cjs
node tools/test_vellara_weather.cjs
python3 tools/test_environments.py index.html --map vellara --tier 3 --width 1280 --height 720 --portals --fov 65 --view -22.84 14.83 -23.17 2.03 15.82 --view 21.99 -13.87 21.91 1.39 -16.88 --view -23.60 18.90 -21.50 1.71 16.20 --view -22.99 9.15 -20.66 1.39 14.33 --view -22.1 13.03 -21.91 1.31 16.88 --view -22.17 15.10 -21.56 .39 17.13 --view 18.67 23.21 17.41 2.11 22.23 --out /tmp/salvo-lights
```

Use views 1, 5, 3 and 7 in reading order. In views 2, 4 and 6 inspect the mirrored approach, the ceiling and the joint between paving and tile. At both wall lights, check that the glass stays inside the bronze rim when moving past the sign.

## Scope and compatibility

A structure is an in-bounds permanent building in Classic's collision table. Rows of scenery beyond the map boundary have no walkable footprint. The seven original maps use the native layout survey. Pier 07 is the eighth Classic map and has its own local layout and boundary checks. Sublevel Five uses the Zombies simulation. The table below covers local Classic matches and their Theater recordings. It describes player traversal. The supplied simulation's bot navigation has no authored multi-floor routes.

New local Pier 07 recordings identify map 7 and `pier=pier-07-v1`. The dedicated host still uses maps 0–6. Local player matches in Old Town and Ferro Yard record `floorplan=storeys-1`. The other fields describe their geometry and how it fails.

| Recording | Fracture | Cascade | Floor and roof release |
| --- | --- | --- | --- |
| New Old Town | 3 | 2 | Each plate needs a path to two different sides of the building. The dropped roof separates into courses. |
| Earlier Old Town | 2 or 3 | 1 | Any live path to the ground holds the plate. Release proceeds in stages. |
| Ferro Yard | 1 | 1 | Uses the original staged release with the workshop panels. |
| Before staged release | Map revision at recording | Omitted | Original immediate release and gravity. |

A window base counts only for the plates it can reach. The two jambs of a single opening still represent one side. This is a gameplay rule for surveyed rooms. It does not estimate the forces inside a real building.

Theater uses the map and the recorded flags to rebuild the layout. Old Town recordings with `fracture=2` retain the 22 upper panes and original stair treads. Revision 3 keeps the route endpoints, removes 14 risers across straight flights and uses 18 additional wall segments to cut six openings. With revision 3 and no bedroom field, Standard starts at 674 native rows and Holdout at 678. New Old Town local matches record `bedrooms: 1` and append the beds after the original colliders. Holdout now starts at 696 of 700 rows. A removed bed frees its slot for reuse. The server reader rejects local layout and collapse flags. The local Old Town menu tour also uses the new shop windows. Earlier recordings with only the floor plan retain the fixed mode 0 layouts of 664 rows in Old Town and 494 in Ferro. Ferro also uses its fixed layout in the menu. These fixed layouts have no structural collapse. Recordings without a floor plan and remote matches keep the original geometry. The dedicated host is distributed separately.

## Timing a collapse

Direct damage takes effect immediately. In staged matches, the support graph checks the remaining paths to the ground. In Old Town with `cascade=2`, it first marks floor and roof plates for release if they can reach fewer than two distinct exterior sides. It repeats the check until the surviving plates are stable, then identifies any other pieces left without a path to ground.

For each failed piece the simulation measures the height difference from a failed support and schedules release at 65 ms per metre, rounded to 1–48 simulation ticks. A pending section still blocks travel and supports its glazing. A direct hit can break it early. Pause and replay seek follow the simulation clock. Restart discards pending releases.

The local Rapier world runs at 60 Hz. Staged releases use a downwards acceleration of 16.5 m/s². Recordings from before staged release retain 9.81 m/s². Both leave the player’s movement constants alone. Heavy slabs tilt visually toward the failed bearing. The damage test uses their swept boxes. Dust and small stones run in two instanced batches. The particles never decide who takes damage. The 32 ms initial camera compression affects presentation only.

Look for broken limestone, roof tile and exposed wood in Old Town. In Ferro, look for bent bars on torn concrete, distinct from the folded metal cladding. Check the camera from both sides of a pile and compare where movement stops with the visible outline. The fine projecting bars and chips have no individual movement collision.

## Building and testing

[The floor plan](../src/environment/floorplan.js) compiles after simulation initialization and supplies dimensions to the renderer. The survey uses metres and the same signed tangents as `facesOf` in `src/game.js`. Destructible layouts retire the original building collider below the world, preserve its ID for artwork and install the district’s roof sections at the original elevation. The [local destruction controller](../src/environment/destruction.js) advances Rapier with the simulation. Native collision, damage, scoring and respawns remain authoritative.

The permanent collider and public float tables are separate in this WASM build. CI pins the module digest. The adapter compares each permanent row against the public row, verifies headroom and the full plan's box budget before changing the roof heights, then uses the script collider API to refresh navigation. Recheck the permanent table layout and its capacity on any simulation upgrade.

Run from the repository root.

```sh
node tools/test_layouts.cjs /tmp/salvo-layouts.json
node tools/test_pier_layout.cjs
node tools/test_storeys.cjs /tmp/salvo-routes.json
node tools/test_windows.cjs /tmp/salvo-openings.json
node tools/test_cloth.cjs
node tools/test_vellara_cloth.cjs
node tools/test_shelter.cjs
node tools/test_studio.cjs
node tools/test_support.cjs
node tools/test_vellara_bearings.cjs
node tools/test_crush.cjs
node tools/test_rubble.cjs
node tools/test_rubble_routes.cjs
node tools/test_fragments.cjs
node tools/test_fracture_skin.cjs
node tools/test_wreckage.cjs
node tools/test_scatter.cjs
node tools/test_cascade.cjs
node tools/test_impact.cjs
node tools/test_collapse.cjs
node tools/test_vellara_collapse.cjs
python3 tools/test_environments.py --source --map vellara --tier 3 --portals --coverage --breakables --out /tmp/vellara
python3 tools/test_environments.py --source --map vellara --tier 3 --portals \
  --view -.42 12 0 2.45 18 --view -21.01 14.75 -18.65 2.26 11.45 \
  --view -23 29.18 -20.22 3.51 29.18 --view -20.54 21.11 -21.14 1.7 28 \
  --landing 4 1 -21.2 4.18 21 --landing 8 1 -21.44 3.92 13.36 \
  --landing 24 1 -1.82 4.5 20 --landing 24 2 -1.82 7.82 20 \
  --fov 72 --width 1280 --height 720 --out /tmp/staircases
python3 tools/angle_review.py /tmp/staircases /tmp/staircases.html
```

The layout test pins the imported simulation and checks the initial collision rows, ladders, player positions, sides and objective data across 166 map and mode pairs on the seven original Classic maps. The Pier test covers the nine local waterfront modes separately. New parts must stay in the surveyed building footprints. The window test checks the native simulation through the openings and at solid controls beside them. The cloth test covers contacts, sag, fixed anchors, frame cadence and resets.

The storey test checks spawn connectivity, then walks the actual controller in from each entrance, up the flights and back outside. It repeats the stairs at a sprint, rejects jumps, mantles, crouching, damage and missed landings, and checks determinism after restart. It compares paired Ferro crossing times within one tick, exercises current and earlier layouts in both districts and installs the plan in each eligible mode. The optional JSON contains actual per-route checkpoints and the collision digest.

The browser test checks the finished mesh triangles inside each aperture for obstructing signs, foliage and other scenery. For a landing shot it walks the controller from the bottom pad and reads the player's native eye height. The camera points at the requested world mark with actors, HUD and viewmodel hidden for environmental review.

The support tests remove parts one at a time, then remove all foundations. The Old Town bearing test checks 150 single supports and 446 pairs across 22 buildings, including two supports on the same side, interior dividers and window bases. It compares removal order, reset and the earlier single-path rule. The collapse test removes the base walls of each building, checks nearby buildings for unintended changes and compares two event batch sizes for all three generations of recordings.

The rubble route test walks the controller against a settled pile, climbs over it and checks the route after clearance. In the [one-wall market test](visual-targets/README.md#old-town-with-one-side-standing), clearing the pile must preserve the surviving wall’s collision and health. The Ferro test checks pane breakage, shelter, obstruction by settled rubble, clearance, cleanup and replay. Review the [three-camera collapse sequences](map-reviews.md#destruction-benchmark) with actual rendered assets before sign-off.
