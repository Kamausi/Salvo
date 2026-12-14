# Classic building access

Choose a local match and look for the paired gold chevrons on the minimap. They start at the foot of a staircase and point uphill. Walk or sprint up and down at standing height. A turn on the half landing leads to the next flight in the narrow houses and clock towers.

| District | Playable structures | Street entrances | Upper levels | Normal match colliders |
| --- | ---: | ---: | ---: | ---: |
| Vellara Old Town | 22 | 42 | 22 | 662 |
| Ferro Yard | 8 | 16 | 8 | 494 |

In Old Town the two wine annexes connect at street level. Eighteen homes and shops have one extra floor. Each clock tower has two more floors at 3.2 m and 6.4 m. Walk in through the square-facing doorway, turn to the first flight and follow the brass wall rail. A side gallery looks out over the roofs beside the clock.

In Ferro Yard, approach a dispatch clock and use the open doorway below it. Two returning staircases reach 3 m and 6 m. The north and transfer sheds have single flights up to their storage decks at 4.2 m and 3.85 m. Two dock workshops stay at grade. The floor plan cuts 60 real glazed openings. A ribbon can contain several panes separated by narrow cosmetic mullions. Glass lets players see and register hits through it in either direction. The adjacent wall remains solid. The glass does not fracture.

The two clock-office entries move 1.397 m along their original facades to align with the visible steel frames and leave the loading apron connected around the corner. The west and east changes mirror each other. The remaining 56 installed entrances follow the original survey. A pair of studio targets can suggest a new opening, but each layout change needs a recorded reason and a native traversal test.

## District coverage

| Location | Evidence in this branch | Remaining review |
| --- | --- | --- |
| Vellara Old Town | Native routes, two tower ascents, denser square trees, baked lighting | Additional room dressing, glazing, linen and side-street comparisons |
| Ferro Yard | Native routes, paired crossing times, glazed sightlines, furnished floors, curtain motion, baked lighting | Human pacing and target-hardware checks |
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

The browser repo ships the compiled simulation. The dedicated host is distributed separately. Remote matches keep the host's original collision and artwork. Original recordings also keep that geometry. Local recordings carry a floor plan revision, which must match at playback. Changes to released room footprints, entrances or stairs require versioning the affected records and keeping the old data for playback.

## Building and testing

`src/environment/floorplan.js` contains the original Open Doors survey and the stair plans. The compiler runs once after simulation initialization. Each roof keeps its existing identity, elevation and ladder connections. Walls, landings and individual steps are indestructible simulation boxes. The renderer takes its dimensions from the same plan. The survey uses metres and the same signed tangents as `facesOf` in `src/game.js`.

The permanent collider and public float tables are separate in this WASM build. CI pins the module digest. The adapter compares each permanent row against the public row, verifies headroom and the full plan's box budget before changing the roof heights, then uses the script collider API to refresh navigation. Recheck the permanent table layout and its capacity on any simulation upgrade.

Run from the repository root.

```sh
node tools/test_layouts.cjs /tmp/salvo-layouts.json
node tools/test_storeys.cjs /tmp/salvo-routes.json
node tools/test_windows.cjs /tmp/salvo-openings.json
node tools/test_cloth.cjs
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

The storey test checks spawn connectivity, then walks the actual controller in from each entrance, up the flights and back outside. It repeats the stairs at a sprint, rejects jumps, mantles, crouching, damage and missed landings, and checks determinism after restart. It also installs the plan in each eligible mode. The optional JSON contains actual per-route checkpoints and the collision digest.

The browser test checks the finished mesh triangles inside each aperture for obstructing signs, foliage and other scenery. For a landing shot it walks the controller from the bottom pad and reads the player's native eye height. The camera points at the requested world mark with actors, HUD and viewmodel hidden for environmental review.
