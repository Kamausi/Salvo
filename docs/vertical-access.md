# Classic building access

Choose a local match and look for the paired gold chevrons on the minimap. They start at the foot of a staircase and point uphill. Walk or sprint up and down at standing height. A turn on the half landing leads to the next flight in the narrow houses and clock towers.

| District | Playable structures | Street entrances | Upper levels | Initial native rows in local mode 0 |
| --- | ---: | ---: | ---: | ---: |
| Vellara Old Town | 22 | 42 | 22 | 664 |
| Ferro Yard | 8 | 16 | 8 | 538 |

These counts come from `sim_box_count()` with intact buildings. They include reserved rows for original structures. Other modes can allocate extra obstacles. For the full nine-location checklist and open checks, see the [map review register](map-reviews.md).

In Old Town the two wine annexes connect at street level. Eighteen homes and shops have one extra floor. Each clock tower has two more floors at 3.2 m and 6.4 m. Walk in through the square-facing doorway, turn to the first flight and follow the brass wall rail. A side gallery looks out over the roofs beside the clock.

## Ferro Yard on foot

| Building pair | Entry and ascent | What to check |
| --- | --- | --- |
| West and east office blocks 8–9 | Enter under the dispatch clock or from the side. Follow the return stairs to 3 m and 6 m. | Cross the ground floor, turn on each half landing and look back from the glazed upper bays. Check the space between desks, records cabinets and the rail. |
| North sheds 4–5 and transfer sheds 6–7 | The single flights lead to storage decks at 4.2 m and 3.85 m respectively. | Walk past the service station, switchgear and cart. Take the stairs, pass the racks and pallets, then return through the second doorway. |
| Dock workshops 10–11 | Both entrances are at street level. | Cross between the work counter and stores. Check the clock, pinned shift records and the view back onto the apron. |

The mirrored clock-office entries shift 1.397 m along the original facades to meet the steel frames and keep the loading apron connected. The remaining 56 entrances across the two districts follow the original survey. Record a reason and rerun traversal tests whenever an entrance changes.

## What can change during a local Ferro match

- **Windows.** The 60 glazed openings admit sightlines and register hits in both directions. The adjacent wall blocks the line while intact. A crossing shot, a nearby blast or loss of every supporting wall segment can shatter the glass. A ribbon of panes with narrow cosmetic mullions shares one break state per opening. Glass uses separate sensors outside the native row count.
- **Structure.** Each building checks its own path to ground after damage. Roofs are split into four sections. Floor pieces wider and deeper than 4 m are also quartered. Stair landings retain their outline. Individual steps and rails can break. Losing a step clears the building's gold chevrons. Intact-route checks apply before damage.
- **Furnishings.** Desks, records cabinets, pallets, racks, carts, service stations and switchgear have solid footprints. They can break directly, drop with the support underneath or be struck by a falling section. Papers, phones and lamps follow their parent fixture. Wall-mounted boards follow their wall. The smaller details share the parent's collision.
- **Falling debris.** An exposed player under a failing overhead section can receive a “Ceiling falling · Move” warning. Heavy falling pieces use swept contact tests at 60 Hz and can hurt players. An intact intervening floor provides shelter. Small chips and glass splinters are visual. Collision uses simplified boxes, so irregular edges can differ from the physical boundary.
- **After impact.** Selected ground impacts can leave up to 32 solid, breakable piles. Placement rejects occupied space and protects spawn points, flags, entrances and stair route marks. Amber rectangles on the minimap show the piles. Layout changes also refresh sound occlusion. A match restart clears debris and restores the original structure.

## District coverage

| Location | Evidence in this branch | Remaining review |
| --- | --- | --- |
| Vellara Old Town | Native routes, two tower ascents, denser square trees, baked lighting | Additional room dressing, glazing, linen and side-street comparisons |
| Ferro Yard | Stair routes, mirrored crossings, furnished bays, curtain motion, baked lighting and local structural damage | Live pacing, damaged upper routes, visual comparisons and hardware measurements |
| Kessa Ridge | 10 buildings and 20 doors surveyed | Lodge, slope, service rooms and snow line |
| Harra Wells | 18 buildings and 32 doors surveyed | Courtyards, interiors, shade cloth and palms |
| Kestrel Valley | 23 buildings and 46 doors surveyed | Farmhouses, barns, tree line and field routes |
| Qarat Basin | 24 buildings and 48 doors surveyed | Towers, arcades, market and outlying compounds |
| Varn Crossing | 18 buildings and 36 doors surveyed | Mill floors, riverbanks, crossings and warehouses |
| Pier 07 | Separate waterfront build, two traversable buildings and lighting reference | Repeat the multi-angle prop, glazing and cloth review |
| Sublevel Five | Separate transfer hall build and camera harness | Underground room and route review |

For every district, start with the existing landmarks, spawn paths and objective locations. Review both approaches to a major intersection, entrances, upper floors, perimeter paths, long views and nearby surfaces. Dress work areas, thresholds and blank edges with objects that explain the location. Keep the central routes legible. Review a close crop of a real material next to the lighting target. Check foliage and wind-driven textiles where those elements occur. Record gameplay and art comparisons separately. A passed survey alone indicates no new accessible rooms.

## Scope and compatibility

A structure is an in-bounds permanent building in Classic's collision table. Rows of scenery beyond the map boundary have no walkable footprint. Pier 07 and Sublevel Five have separate worlds. This table covers local Classic matches and their Theater recordings. It describes player traversal. The supplied simulation's bot navigation has no authored multi-floor routes.

New local Ferro player matches record `floorplan=storeys-1` and `fracture=1`. Theater uses those flags to rebuild the layout. Spectator starts and earlier Ferro recordings with only the floor plan retain the 494-row mode 0 layout with fixed stairs and unbreakable glazing. Recordings without a floor plan and remote matches keep the original geometry. The dedicated host is distributed separately. Preserve old layouts when versioning changes to released rooms.

## Building and testing

[The floor plan](../src/environment/floorplan.js) compiles after simulation initialization and supplies dimensions to the renderer. The survey uses metres and the same signed tangents as `facesOf` in `src/game.js`. Segmented roofs retire the full-footprint collider below the world, preserve its ID for artwork and install four physical sections at the original elevation. The [local destruction controller](../src/environment/destruction.js) advances Rapier with the simulation. Native collision, damage, scoring and respawns remain authoritative.

The permanent collider and public float tables are separate in this WASM build. CI pins the module digest. The adapter compares each permanent row against the public row, verifies headroom and the full plan's box budget before changing the roof heights, then uses the script collider API to refresh navigation. Recheck the permanent table layout and its capacity on any simulation upgrade.

Run from the repository root.

```sh
node tools/test_layouts.cjs /tmp/salvo-layouts.json
node tools/test_storeys.cjs /tmp/salvo-routes.json
node tools/test_windows.cjs /tmp/salvo-openings.json
node tools/test_cloth.cjs
node tools/test_support.cjs
node tools/test_crush.cjs
node tools/test_rubble.cjs
node tools/test_fragments.cjs
node tools/test_fracture_skin.cjs
node tools/test_wreckage.cjs
node tools/test_scatter.cjs
node tools/test_collapse.cjs
python3 tools/test_environments.py --source --map vellara --tier 3 --portals --coverage --breakables --out /tmp/vellara
python3 tools/test_environments.py --source --map vellara --tier 3 --portals \
  --view -.42 12 0 2.45 18 --view -21.01 14.75 -18.65 2.26 11.45 \
  --view -23 29.18 -20.22 3.51 29.18 --view -20.54 21.11 -21.14 1.7 28 \
  --landing 4 1 -21.2 4.18 21 --landing 8 1 -21.44 3.92 13.36 \
  --landing 24 1 -1.82 4.5 20 --landing 24 2 -1.82 7.82 20 \
  --fov 72 --width 1280 --height 720 --out /tmp/staircases
python3 tools/angle_review.py /tmp/staircases /tmp/staircases.html
```

The layout test pins the imported simulation and checks the initial collision rows, ladders, player positions, sides and objective data across 166 supported Classic map and mode pairs. New parts must stay in the surveyed building footprints. The window test checks the native simulation through the openings and at solid controls beside them. The cloth test covers contacts, sag, fixed anchors, frame cadence and resets.

The storey test checks spawn connectivity, then walks the actual controller in from each entrance, up the flights and back outside. It repeats the stairs at a sprint, rejects jumps, mantles, crouching, damage and missed landings, and checks determinism after restart. It compares paired Ferro crossing times within one tick, exercises both Ferro layouts and installs the plan in each eligible mode. The optional JSON contains actual per-route checkpoints and the collision digest.

The browser test checks the finished mesh triangles inside each aperture for obstructing signs, foliage and other scenery. For a landing shot it walks the controller from the bottom pad and reads the player's native eye height. The camera points at the requested world mark with actors, HUD and viewmodel hidden for environmental review.

The support tests remove parts one at a time, then remove all foundations. The collapse test checks pane breakage, shelter, obstruction by settled rubble, clearance, cleanup and replay under different event batching. These checks cover specific scenarios. Review the [three-camera collapse sequence](visual-targets/README.md#ferro-yard-collapse-review) with the actual rendered assets before sign-off.
