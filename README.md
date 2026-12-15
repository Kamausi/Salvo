# SALVO

SALVO is a first-person shooter you can play offline in a browser with WebGL 2.

**[Download the game and source from main](https://github.com/Kamausi/Salvo/archive/refs/heads/main.zip)** · [Walk the districts](docs/vertical-access.md) · [Review the maps](docs/map-reviews.md)

1. Extract the ZIP. For Classic, open the top-level [index.html](index.html) directly in your browser.
2. Choose **Multiplayer → Standard**, select **Vellara Old Town** and start a new local match.
3. For the waterfront, run `python3 -m http.server 8931 --bind 127.0.0.1` from the extracted directory and select **Vellara / Pier 07** in [the local hub](http://127.0.0.1:8931/). For both games without a server, [build the linked offline package](#vellara-waterfront--pier-07).

**Looking for native source?** The [complete v52 project](versions/salvo-v52/) includes the [C++ simulation](versions/salvo-v52/sim.cpp), [match server](versions/salvo-v52/server/), [Rust services](versions/salvo-v52/services/) and [Salvo Script](versions/salvo-v52/salvoscript.js). See [how to run v52 separately](#salvo-v52-source).

### Walk Old Town with a body camera

Open **SALVO-Old-Town-Walk.html** from the [offline package](https://github.com/Kamausi/Salvo/actions/workflows/webpack.yml) or build it locally. The file includes the scene, textures, lighting, sound and movement simulation. It runs in a WebGL 2 browser without a server or account.

```sh
python3 tools/build_old_town_walk.py --out dist/SALVO-Old-Town-Walk.html
```

Use the `.zip` extension on the output path to package the same offline walk with its licenses and scan credits.

Start by the clock. Walk up to the gears, look down at the runner, then turn toward the tide ledger. The chart and the rooftops across the street are part of the same 3D scene. Exposure adapts as you turn. The separate walk keeps the match clock stopped and leaves your profile alone.

| Clock room | Across the landing |
| --- | --- |
| ![Sun on the roofs beside the gears](docs/visual-targets/frames/vellara-walk-clock.webp) | ![View back to the weather ledger](docs/visual-targets/frames/vellara-walk-charts.webp) |

Use **WASD** to walk, **Shift** to hurry, and the mouse, drag or arrow keys to look. **M** toggles the steady camera. **Esc** pauses. On touchscreens, drag on the left to move and the right to look.

Walk from any starting point or switch locations from the pause menu. Upper-floor shortcuts follow the actual stair routes.

| Place | Keys |
| --- | --- |
| Bell tower | **1** Stairs · **2** Bell board · **3** Tide chart · **6** Clock |
| Fountain Square | **4** Fountain · **9** Opposite arcade · **0** Stone tree bed |
| Homes and shops | **5** Bedroom · **7** Tailor · **8** Fruit counter |

Watch the [ripples in the basin](docs/studio-stack.md#old-town-water-and-painted-glaze) from the fountain rim. Rain changes how they spread across the tiles. On Well Street, walk up to the painted pitcher to see fine cracks in the glaze.

Look beneath the flags from both sides of [Fountain Square](docs/visual-targets/README.md#fountain-square). Step up to one of the four trees to see the staggered limestone joints and bronze drains under its rim.

| [Square](docs/visual-targets/frames/vellara-walk-piazza.webp) | [Opposite arcade](docs/visual-targets/frames/vellara-walk-arcade.webp) | [Tree bed](docs/visual-targets/frames/vellara-walk-tree-bed.webp) |
| --- | --- | --- |
| ![Fountain and clock tower](docs/visual-targets/frames/vellara-walk-piazza.webp) | ![Facing back across the fountain](docs/visual-targets/frames/vellara-walk-arcade.webp) | ![Stone and flowers under the canopy](docs/visual-targets/frames/vellara-walk-tree-bed.webp) |

[How the lighting works and how to repeat the captures](docs/visual-targets/README.md#old-town-body-camera).

The [Old Town camera review](https://github.com/Kamausi/Salvo/actions/workflows/old-town-walk.yml) checks the walk in Chromium on software graphics. Download **Old-Town-camera** from a successful run for the PNGs and `walk.json` with camera poses and file hashes. Changes to the walk controls on `codex/pier-07` trigger a 1080p run. Manual reviews also support 720p and 4K. Use these frames to judge composition and compare surfaces. Measure frame rate on the target hardware.

For a side-by-side tour, extract **Old-Town-district** and open `dry/review.html` or `rain/review.html` offline. Use the arrow keys to move through the 29 street and interior views. Press **P** to compare a shot with Pier 07. Both weather passes use the same 720p Classic camera marks. The manual workflow can select either weather, both, or the body camera alone.

### Along the gate streets

At the **West Gate**, follow the cobbles to the grocery. Look below the shutters for a small lemon tree and a pot of herbs. On **Well Street**, turn back toward the bookseller to see how the shopfronts frame the lane. In the rain, the leaves and the turned clay reflect in puddles.

| [West Gate at 4K](docs/visual-targets/frames/vellara-gate-citrus.webp) | [Well Street at 4K](docs/visual-targets/frames/vellara-gate-well.webp) |
| --- | --- |
| ![Lemon tree and herbs below a market shutter](docs/visual-targets/frames/vellara-gate-citrus.webp) | ![Looking along the street toward the bookshop](docs/visual-targets/frames/vellara-gate-well.webp) |

[Repeat the 15 eye-height views and walk the seven routes](docs/visual-targets/README.md#gate-streets).

### Old Town daylight

When a roof falls, the light on the walls and floor follows the opening. A surviving landing still casts shade. The [lighting guide](docs/old-town-daylight.md) covers the Pier 07 bakes, optional WebGPU computation and offline Rust fallback.

### Old Town materials

In **East Bakers’ Row**, look for two scored loaves cooling above the flour sacks. Across the market, garlic and herbs hang from the rafters. Climb upstairs to see the brass keyhole plates on the open walnut cabinets.

[Rebuild and check the Old Town textures](docs/old-town-textures.md). The renderer uses square texture layers without stretching the posters, curtains or gutter stone. The high-quality review compares 147 shared surface textures between clear skies and rain, plus the wet footprint mask.

| Well Street scales | Upstairs key cabinet |
| --- | --- |
| [![Glazed pitcher, weighing pans and fruit on the shop counter](docs/visual-targets/frames/vellara-rebake-counter.webp)](docs/visual-targets/frames/vellara-rebake-counter.webp) | [![Brass keyhole plate and room tags in the open cabinet](docs/visual-targets/frames/vellara-rebake-keyhole.webp)](docs/visual-targets/frames/vellara-rebake-keyhole.webp) |

Both images are 3840 × 2160 captures from the browser. Open either image to inspect it at full size.

Press **1** to start at the foot of the bell tower. Look at the joints along the right wall as you turn the corner. Press **5** for the West Arcade bedroom. Follow the weave of the runner up to the bed and look back toward the window.

| Tower stairs | West Arcade bedroom |
| --- | --- |
| [![Limestone courses beside the tower handrail](docs/visual-targets/frames/vellara-walk-stairs.webp)](docs/visual-targets/frames/vellara-walk-stairs.webp) | [![Light across the runner and striped bedspread](docs/visual-targets/frames/vellara-walk-bedroom.webp)](docs/visual-targets/frames/vellara-walk-bedroom.webp) |

Old Town uses [Pier 07’s original material sheets and 512 × 512 layers](docs/visual-targets/README.md#pier-07-materials-in-old-town). Walk up to the [brass gears and stonework](docs/visual-targets/frames/vellara-walk-gearwork.webp), then [look down at the landing](docs/visual-targets/frames/vellara-walk-underfoot.webp). A 2048 × 2048 scan preserves the edges of the stones at arm’s length. At the market, look for the hand-painted jug, produce signs and brass scales.

Visit the [tailor’s workbench on Tanners’ Lane](docs/visual-targets/README.md#tanners-lane). Look closely at the [measuring tape, the enamel nameplate and the folded fabric](docs/visual-targets/frames/vellara-tailor.webp).

### Upstairs in Vellara Old Town

Start a new local match and take the stairs above **Market Street**. Someone has left an open case beside the bed. A blue shirt hangs over the brass catches. Look up at the seams of the wallpaper, then turn toward the window and find the pale square where a photograph used to hang.

| West Market Street | East Market Street |
| --- | --- |
| [![An open travel case, loose scarf and rolled wallpaper beside the bed](docs/visual-targets/frames/vellara-packing.webp)](docs/visual-targets/frames/vellara-packing.webp) | [![A pale rectangular mark and an old nail hole on the plaster near the curtain](docs/visual-targets/frames/vellara-picture-mark.webp)](docs/visual-targets/frames/vellara-picture-mark.webp) |

All 18 upstairs rooms in the homes and shops have beds. The two bell towers keep their public galleries. In the [West Arcade bedroom](docs/visual-targets/frames/vellara-arcade-paper.webp), the paper has lifted above the washstand. The [Market Street close-up](docs/visual-targets/frames/vellara-wallpaper.webp) shows the pale backing and scraps still stuck to the plaster.

Compare the [striped cover at Well Street](docs/visual-targets/frames/vellara-ticking.webp) with the [unmade bed at Little Square](docs/visual-targets/frames/vellara-plaid.webp). A shirt lies where its owner dropped it, with one cuff folded across the buttons. The pillows, blankets and clothes keep their folds when you revisit the room.

On your way down, look for the [boots beneath the coat](docs/visual-targets/frames/vellara-boots.webp) in the West Market Street house. On West Well Street, a [broken picture frame](docs/visual-targets/frames/vellara-keypress.webp) leans against the wall below a key cupboard with three empty hooks. [Compare the view back to the stairs](docs/visual-targets/README.md#looking-back-toward-the-stairs) from all 18 bedrooms.

These are in-engine views at standing height with the HUD and characters hidden. [Walk the bedrooms and compare builds](docs/visual-targets/README.md#old-town-bedrooms) · [Check the floor plan and replay versions](docs/vertical-access.md#vellara-old-town-on-foot)

### The bell towers

On the first landing, look for a red wool pull and a [handbell beside the amended curfew](docs/visual-targets/frames/vellara-bells.webp). Climb another flight to see the [weather station](docs/visual-targets/frames/vellara-east-tide.webp). A keeper has filed seven logs and left a tide table under string. Turn back toward the window to see how the clock fits beside the winding stair. [Compare all 16 tower views](docs/visual-targets/README.md#bell-tower-galleries).

### Street writing in Vellara

Follow the fruit stalls to **Pane e pace**, then look beside the bakery on Little Square. The two 1917 loan posters in Old Town are reproductions of prints by Enrico Lionne and Achille Lucien Mauzan. Their ink fades toward the sunlit edges. Look closely at the torn paper on the bell tower to see the mortar joints continue through both sheets.

| Bakers’ Row | Little Square |
| --- | --- |
| [![Hand-painted Pane e pace beside a market stall](docs/visual-targets/frames/vellara-pane-e-pace.webp)](docs/visual-targets/frames/vellara-pane-e-pace.webp) | [![Mauzan's worn loan poster beside the bakery](docs/visual-targets/frames/vellara-mauzan.webp)](docs/visual-targets/frames/vellara-mauzan.webp) |

These are in-engine street views with the HUD and actors hidden. [Walk the ten street stops and all 22 upstairs landings](docs/visual-targets/README.md#street-writing-and-upstairs-rooms) · [Compare the tower notices](docs/map-reviews.md#paper-on-stone) · [Print credits](licenses/Vellara-Prints.json)

### Old Town through the shop window

| From Little Square | Inside the West Market shop |
| --- | --- |
| [![Green shutters framing the grocer’s counter](docs/visual-targets/frames/vellara-match-street.webp)](docs/visual-targets/frames/vellara-match-street.webp) | [![The same balance and baskets beside the square-facing window](docs/visual-targets/frames/vellara-match-inside.webp)](docs/visual-targets/frames/vellara-match-inside.webp) |

Both views come from the player camera in a local Team Deathmatch. The capture tool placed the player on each side of the window. Move sideways to see the shelves shift behind the frame. All 28 panes in the current local layout look into actual rooms. [See the window checks and repeat the walk](docs/vertical-access.md#old-town-window-checks).

**Market Street in the rain.** Follow the damp shoe prints across the grocer’s tiled threshold. Each print leaves less water than the last. Nine entrances have these rain marks. Look for three [Infinigen apple shapes](docs/studio-stack.md#old-town-produce) on the stall and in the baskets indoors. Eight damaged rooms have [broken brick and chips](docs/detailkit.md) beneath the exposed masonry.

**Check the light.** [Compare the two East Arcade frames](docs/map-reviews.md) or [reproduce the five-stop lighting comparison](docs/studio-stack.md#bounced-light-review) and press **G** in the offline viewer to switch bounced light on and off at the same exposure. The walk goes from a shaded stall to the sunlit street. [Inspect the facades in Blender](docs/buildingnodes.md) or [check the texture channels](docs/texweft.md) separately.

### Inside the homes of Old Town

[![Water jars by the stairs, a breakfast table, the market barrel and an upstairs room in Vellara](docs/visual-targets/frames/vellara-household.webp)](docs/visual-targets/frames/vellara-household.webp)

Start in **East Arcade**. The fish shop has two places set for breakfast, a travel case left beside the door and broken plaster above the skirting. Walk from the tiles onto the wool rug and listen for the softer tread. On **West Well Street**, climb to the rooms above the shops. The floorboards, rug and loose masonry follow the floor if the building loses support.

These are in-engine views from the player camera with the HUD and actors hidden. [Compare the art reference](docs/visual-targets/vellara-household.webp) and [reproduce the seven 4K captures](docs/visual-targets/README.md#old-town-household-review). The current [map review](docs/map-reviews.md) calls out repeated furniture, remaining tower details and hardware tests. The small props and light switches are scenic details. The tables occupy existing breakable furniture positions.

[Export the Old Town floor to Blender](docs/studio-stack.md#old-town-tile-material) to inspect the clay and glass inlays at full scale. The same tool packs separate occlusion, roughness and metalness images for other props.

### Build and compatibility

**Three.js r187 and WebGL 2** power all seven Classic maps, Sublevel Five and Pier 07. Enable hardware acceleration in a WebGL 2 browser. Classic and Sublevel Five embed the same offline library, including the r187 GLTF loader and skeleton utilities. Pier 07 uses ES modules from the same upstream release. [Rebuild or check all three renderers](docs/studio-stack.md#renderer-compatibility) with the pinned vendor tool. The separate [v52 source archive](versions/salvo-v52/) keeps its original dependencies for historical builds.

Classic runs a 60 Hz C++/WebAssembly simulation. Its release baseline is revision 111, Relay Assault (2026-11-15, replay build `m43ghh`). The repository adds cloud saves, environment work and the waterfront scene. [manifest.json](manifest.json) describes the imported release. Use `python3 tools/bundle.py --check` to verify the current browser build.

## Walkable districts

| Local map | Where to go | What works |
| --- | --- | --- |
| [Ferro Yard](docs/visual-targets/frames/ferro.webp) | Follow the dispatch clock or the raised loading shutters. | 8 buildings, 16 entrances, 8 upper floors and 60 transparent window openings. The two dispatch blocks have three levels. The loading curtains respond to wind and player contact. |
| [Vellara Old Town](docs/visual-targets/frames/vellara.webp) | Turn into the wine shops or climb the two bell towers beside the square. | 22 buildings, 42 entrances, 22 upper floors and 28 breakable panes. Follow the shop signs through the arcade to the market. Laundry and curtains respond to wind, movement and lost supports. |
| [Vellara Pier 07](modes/pier-07/README.md) | Choose the waterfront from the main hub. | Separate offline match with two walkable buildings. |

Look for stair chevrons on the minimap. The HUD names the building and floor. Classic stores a layout revision with local replays. Online matches retain the dedicated host’s collision layout. The other five Classic districts have baseline layout checks and await their interior passes. See [building access and coverage](docs/vertical-access.md) for the full scope.

![Ferro Yard at player height, looking across the apron toward the dispatch clock](docs/visual-targets/frames/ferro.webp)

## Structural damage in Old Town and Ferro Yard

Start a **new local match** on either map. Try the grocer beside the Vellara market or a Ferro dock workshop. Wall panels, roof sections, windows and fittings can break independently. When a bay loses support, the failure travels upward. Listen for the timber and masonry to strain before the next floor drops. A falling section can crush furniture or kill an exposed player. An intact floor above the player can stop it. If the ceiling cracks progressively, **Ceiling cracking** gives an early warning. **Ceiling falling · Move** means it has already broken. Sudden failures can skip the first warning.

**One wall can stay standing in Old Town while the room above it falls.** Each upper floor and roof section now needs support from two distinct sides of the building. Two pieces of the same wall count once. At West Market Street, compare [the one-wall test](docs/visual-targets/README.md#old-town-with-one-side-standing) with the full collapse. Theater keeps the rules each match was recorded with. [Compare impact and settled debris](docs/visual-targets/frames/vellara-one-wall.webp) with all sides down on the left and one wall standing on the right.

Follow the same building through six phases in the [market](docs/visual-targets/vellara-collapse.json) or [workshop](docs/visual-targets/ferro-collapse.json) records. At five ticks the roof is still solid. By tick 26 it is falling. A nearby landing compresses the camera briefly. The reduced motion option suppresses that effect.

Settled piles change movement and sightlines until cleared. Approach a low pile and jump to climb it. The [movement test](tools/test_rubble_routes.cjs) checks the same route before and after clearing the obstruction. Small fragments and dust are cosmetic. Restarting the match restores the district. The [access guide](docs/vertical-access.md) describes both districts and their replay rules. Previous recordings, the dedicated server and the other districts retain their existing physics.

## Vellara Old Town

![An eye-height view of Vellara Old Town](docs/visual-targets/frames/vellara.webp)

Visit the four tree beds by the fountain and the ivy along the limestone walls. Seven [WeedsJS](https://github.com/maxliebscher/WeedsJS) species share a mesh library. Plants sway in the sun and cast moving shadows. On Well Street, the brass balance and painted pitcher share a reflection captured in the shop. The pitcher uses separate UVs for its painted glaze and baked shadow detail. Look for the wine racks on Wine Street, the patterned cloth on the upstairs sewing table and the clockwork above the square. Follow the green copper dome past the market to see both belfries.

The [studio guide](docs/studio-stack.md) explains how to reproduce the meshes, unwrap lighting UVs with Foil, bake materials in Blender, and verify them offline. The [SALVO studio skill](.agents/skills/salvo-studio/SKILL.md) covers the optional local Blender bridge. Artists can [inspect a local Fab or Megascans cache](docs/studio-stack.md#review-a-local-fab-cache) without connecting the game to Fab. The authoring tools and asset caches stay outside the game.

**Visual review is still open.** Old Town has yet to match the waterfront across the entire walk. Check both gates, stall details, rear courts and rooms after damage. Traversal, collision and collapse tests are separate from the art review.

**Street windows.** The menu tour uses the same Old Town layout as a new local match. Deploy in Old Town and visit Bakers’ Row, Well Street or Market Street. Each has an east and west window at street height. Sidestep beside the frame to see the actual counter and room, then look back out onto the street. All 28 panes are transparent. Breaking a pane leaves the timber frame and brass fittings attached to the surrounding masonry. Solid walls carry closed timber shutters or open shelves with modelled goods. See the [window checks](docs/vertical-access.md#old-town-window-checks).

[![West Market window from the street and the shop](docs/visual-targets/frames/vellara-market-glass.webp)](docs/vertical-access.md#old-town-counter-checks)

*In-game views, with actors and HUD hidden. Each row shows a 50 cm sidestep. The camera faces the same point on the counter from the street and the same point in the opening from inside.*

**Inside the shops.** Look through the West Market window at the brass balance, then walk through the door and find the same fruit baskets on the marble counter. In the baking rooms, look for the mill stamp on a sack of flour, the dough and rolling pin on the board, and bread in cloth-lined trays. Little Square keeps its accounts in clothbound ledgers. See the [counter and shelf checks](docs/vertical-access.md#old-town-counter-checks).

[![Well Street basin, bakery tools, market shelves and upstairs sewing room in the game](docs/visual-targets/frames/vellara-workrooms.webp)](docs/visual-targets/vellara-workrooms.png)

*Four player views with the HUD and actors hidden. Compare the painted basin, hanging sieves, fruit shelves and folded fabrics with the [workroom art target](docs/visual-targets/vellara-workrooms.png). In the offline district review, select stops 24–27 and press P to compare with Pier 07.*

**Market lights.** Look up at the bronze lamps on Market Street and Well Street. Twelve cutouts reveal the opal glass as you move across the room. At either Market Street exit, follow the pale stone drain to the left or right of the crates. [Repeat the walk](docs/vertical-access.md#old-town-market-exits) or [rebuild the lamp from its drawing](docs/studio-stack.md#cast-bronze-lights-with-sculta).

[![Market lamp close-up, exit to Wine Street, street threshold and Well Street stair sign](docs/visual-targets/frames/vellara-lights.webp)](docs/visual-targets/frames/vellara-lights.webp)

At the gates, follow the runoff along the kerb. Inside, light from the door and hanging lamps reflects in worn terracotta tiles. Check the fitted limestone steps, the cupboards underneath and the pendulum in the tower. Curtain pairs move independently on either side of 28 clear windows. Fittings and local pools of light leave with their supports.

**The curfew in Old Town.** At the bell tower someone has pasted a curfew order over a holiday advert. Torn copies have blown down the lane. Follow the shelter signs past four unattended handcarts to the square, then look in on the bakery. The radio beside the bread is silent. The carts keep their original collision bounds and the papers leave the streets clear.

| At the tower and the shop entrance | Along the route to the square |
| --- | --- |
| [![Ivy beside the lane, the clock tower, a service meter and a hanging basket](docs/visual-targets/frames/vellara-court.webp)](docs/visual-targets/frames/vellara-court.webp) | [![Curfew order, fruit cart, bakery radio and shelter sign by the open door](docs/visual-targets/frames/vellara-curfew.webp)](docs/visual-targets/frames/vellara-curfew.webp) |

*Eight in-engine views from [the 12-stop walk](docs/visual-targets/README.md#old-town-after-curfew). Compare the [courtyard art target](docs/visual-targets/vellara-court.png) with the actual corners. Return to the west market after a collapse and look for [the broken tile edges and undersides](docs/studio-stack.md#keeping-a-broken-roof-recognizable).*

**Old Town in rain.** At East Gate, look between the shops at the farm roofs above the street. Follow the ridge behind the courtyard bell tower. Wind pushes short streaks across the lamps while low cloud breaks up the distant slopes. Low quality keeps the ridges and skips the distant orchards and farms.

[![East Gate, West Gate, east courtyard and the rear tower lane in rain](docs/visual-targets/frames/vellara-rain.webp)](docs/visual-targets/frames/vellara-rain.webp)

*Four in-game views at 1.62 m, with actors and HUD hidden. The [offline rain review](docs/visual-targets/README.md#vellara-old-town-district-and-collapse-reviews) pairs nine views with the [rain art study](docs/visual-targets/vellara-rain.png). Press P to compare with Pier 07.*

Compare **29 player views** with [Pier 07’s in-engine stills](modes/pier-07/docs/stills), the [Old Town study](docs/visual-targets/vellara-study.png) and [skyline and shop references](docs/visual-targets/vellara-horizon.png). Check the [collapse reference](docs/visual-targets/vellara-collapse.png) separately against 18 in-engine frames. See the [camera list](docs/visual-targets/vellara-views.json) and [reproduction commands](docs/map-reviews.md).

## Compare maps with Pier 07

Open [the offline review](docs/visual-targets/review.html) from a local checkout. Select a location, compare its gameplay capture with Pier 07 and switch to its original art target. The [review register](docs/map-reviews.md) lists the walks, visual goals and structural checks. Source coverage and visual approval are tracked separately. Every location still has open work.

Run `python3 tools/map_review.py` after updating a reference or the review catalog. Add `--standalone /tmp/salvo-review.html` to embed the images for offline use. Export review notes before closing the page.

## Verify a map change

Run the following in the repository root with Python 3 and Node.js 22. These checks use the bundled simulation and local assets.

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
node tools/test_vellara_carts.cjs
node tools/test_vellara_notices.cjs
node tools/test_vellara_cover.cjs
node tools/test_vellara_skies.cjs
node tools/test_vellara_bays.cjs
node tools/test_vellara_shelves.cjs
node tools/test_vellara_bench.cjs
node tools/test_vellara_books.cjs
node tools/test_vellara_bread.cjs
node tools/test_vellara_household.cjs
node tools/studio/test_material.cjs
node tools/test_vellara_switch.cjs
node tools/test_vellara_layouts.cjs
node tools/test_vellara_horizon.cjs
python3 tools/test_district_benchmark.py
node tools/test_vellara_tailor.cjs
node tools/test_vellara_collapse.cjs
python3 tools/vendor_rapier.py
node tools/test_support.cjs
node tools/test_vellara_bearings.cjs
node tools/test_fragments.cjs
node tools/test_rubble.cjs
node tools/test_wreckage.cjs
node tools/test_crush.cjs
node tools/test_cascade.cjs
node tools/test_collapse.cjs
python3 tools/map_review.py --check
```

The [visual review guide](docs/visual-targets/README.md) covers captures, source materials and the shared Pier 07 lighting bake. The [Ferro study](docs/visual-targets/ferro-study.png) is original concept art for six locations. Only game captures appear in the map selector.

## Vellara waterfront · Pier 07

[Pier 07](modes/pier-07/README.md) is Vellara’s waterfront district. It uses a separately loaded Three.js r187 scene and an offline infantry match. The old town and waterfront have distinct playable boundaries. It includes an original lightmapped district, two traversable buildings, reproducible source assets, a C++ lighting tool and browser tests. The original Relay Assault package below remains available.

Run `python3 -m http.server 8931 --bind 127.0.0.1` at the repository root, then open [SALVO](http://127.0.0.1:8931/). Choose **Vellara / Pier 07** next to Settings on the main hub. The mode opens as its own document so only one renderer owns input, sound and the canvas. Choose **Main menu** before deploying, while paused, or after a match to return to the hub. You can also open [the waterfront directly](http://127.0.0.1:8931/modes/pier-07/).

To ship both games for offline play, keep the following output folder together. Open `dist/index.html` after extracting the folder.

```sh
python3 tools/bundle.py src dist --pier
python3 tools/bundle.py src dist --pier --check
```

The linked package includes a marker in the main document and a sibling `SALVO-Pier-07.html`. A classic file opened alone keeps the classic menu. To make only the waterfront game, run `python3 modes/pier-07/tools/standalone.py SALVO-Pier-07.html`.

`python3 tools/test_pier_launch.py` checks the hosted menu and the linked exports using Playwright and Chromium. The offline fixture serves the exported documents through Playwright with networking disabled. Pass `--file` to exercise local file navigation when permitted. Use `CHROMIUM` to select the browser executable.

## Environment review

[Compare nine art targets with nine live-engine views](docs/visual-targets/README.md). The selector uses screenshots of the seven Classic maps. The guide separates concept art from real in-engine captures and describes how to reproduce a complete district review.

## Play

Open **`index.html`** in a current Chrome, Edge or Firefox. Use landscape on phones. No network connection is needed. If your browser blocks local files, run `python3 -m http.server 8080` in the repository folder and open `http://localhost:8080`.

Press any button to start, then choose a mode:

| Main menu | Sub-modes |
| --- | --- |
| **Multiplayer** | **Standard** (core, tactical, party and large-map playlists, Contagion, Squad elimination: Guardian / Dodgeball, Gridiron, Control, Demolition) and **Competitive** (ranked; needs the online services) |
| **Survival** | **Zombies** (Sublevel Five, solo) and **Holdout** (1–4 defenders, 10 / 20 / endless waves, squad roles, fortifications) |
| **Battle Royale** | One life, solo, 8 / 16 / 32 participants, closing perimeter |
| **Extraction** | **Intel Raid** (1–4 player PvE raid with an extraction hold, no persistent stash) and **Relay Assault** (hold three uplinks against escalating responses, then extract the whole squad; online play is private squads of up to four) |

Holdout controls: near a supply station, hold **F** (controller **X**, touch **Use**) to buy. The **S** station buys support for the streak slots, which keys **4 / 5 / 6** activate.

Also in this build:

- **Career and challenges:** career records and match history, daily and weekly challenges with a HUD pin, and practice that no longer counts towards progression.
- **Settings and accessibility:** per-mode HUD layouts, full controller settings (presets, response curves, button and stick layouts), dialog navigation by controller, a damage screen effect setting, and sound captions.
- **Loadouts:** class and weapon comparison.
- **Social and Theater:** friend presence and messages, season leaderboard and ranked history, and a Theater observer roster and auto camera.
- **Controller extras:** per-controller profiles (up to eight), optional vibration, and challenge history.
- **Cloud save (optional):** sign in under **Settings → Cloud save** to keep progress, loadouts and settings in your own Supabase project and move them between devices. See [SUPABASE.md](SUPABASE.md) to set it up.
- **Presentation (revision 111):** generated environmental acoustics, coordinated enemy attacks in Holdout and Extraction, budgeted tracers and impact puffs, and SSAO with soft particles at High quality.

The docs below describe each feature.

Online play needs a separately hosted SALVO match server and services, which this repository does not include. Offline, the single console error `ERR_CONNECTION_REFUSED` is the services probe. It is expected.

## Repository layout

```
index.html            the playable game: generated from src/, committed so it can be downloaded and played
modes/sublevel-five/index.html  the Zombies document on its own (also embedded in index.html); generated
manifest.json         the shipped package's file list and hashes
src/                  editable source; edit here, then rebuild
  index.html          page shell: HUD and menu markup, with include tokens for styles and scripts
  game.js             the game: renderer, maps, soldiers, weapons, audio, input, modes, front end,
                      online client, theater, post-processing (~15k lines; sections marked "// ----------")
  styles/             base.css (fonts, HUD, menus), front-reference.css (loadout geometry), front-end.css (gate, hubs, lobbies)
  cloud-save.js       Settings → Cloud save: Supabase sign-in and save upload/download (added in this repo)
  supabase-config.js  built-in Supabase project URL and publishable key (empty by default)
  vendor/             Three.js r187, GLTFLoader and SkeletonUtils (MIT)
  modes/sublevel-five/ the Zombies mode: its own document, game.js, zombies.css and shared renderer,
                      embedded into game.js as ZOMBIES_CONTENT at build time
  assets/             binary assets that the build inlines as base64:
    sim.wasm          the compiled match simulation
    char/ guns/ vehicles/ sky/  soldier, weapon, vehicle and sky mesh/texture buffers
    models/           tank hull/turret and the wood pack (glTF binary)
    salvo-content/    the two cached gun surface recipes (128×128 PNG maps)
    fonts/ front-art/ the WOFF fonts and the nine menu artworks (WebP)
supabase/             Supabase project: config.toml, migrations (the player_saves table), database tests
tools/
  bundle.py           src/ -> index.html and the Zombies page  (python3 tools/bundle.py, or --check)
  unbundle.py         index.html -> src/  (import of a shipped build)
  salvo_bundle_format.py  the token format the two share
  test_supabase.sh    applies the migrations to PostgreSQL and checks the security rules
  test_cloud_save.mjs browser test of Settings → Cloud save against a stand-in Supabase
.github/workflows/checks.yml  CI: build is up to date, scripts parse, Supabase migration tests
licenses/             third-party licences and provenance
versions/salvo-v52/   original, independently buildable v52 project
verification/         recorded verification results from earlier builds (v52 to 2026-11-08)
*.md                  design and mode documentation (see below)
```

## Salvo v52 source

[Read the v52 compatibility review](docs/v52-compatibility.md) before sharing saves, moving replays or connecting to an older server. Use the matching build for playback.

[The original v52 branch](https://github.com/Kamausi/Salvo/commit/96bd85c6e04b6261e2fe658028df63c0cb28b349) has its own build layout and simulation. All 126 files live together in [`versions/salvo-v52/`](versions/salvo-v52/), including its [README](versions/salvo-v52/README.md), [online guide](versions/salvo-v52/ONLINE.md), scripts, tests, source assets and notices. Keep the two builds separate. The v52 compiler produces a different simulation from the one in Classic’s [current package](src/assets/sim.wasm).

To run the earlier browser game using its bundled WebAssembly, start in the repository root and run these commands in a separate terminal.

```sh
cd versions/salvo-v52
python3 make.py
python3 -m http.server 8952 --bind 127.0.0.1
```

Open [v52 on port 8952](http://127.0.0.1:8952/salvo.html). Keep the current build on a different port, such as 8931. The two games use the same local storage keys for saves and replays. A separate port gives each game its own browser storage.

For a portable test from the v52 directory, run `node test_script.mjs` and `node test_verse.mjs` with Node 22 or later. The original `tests_syntax.mjs` embeds its author's absolute build path. After running `make.py`, check the generated page without changing the archived test by running `sed 's|/home/claude/salvo/salvo.html|salvo.html|' tests_syntax.mjs | node --input-type=module`.

## Editing and building

```sh
# edit files under src/, then:
python3 tools/bundle.py          # writes index.html and modes/sublevel-five/index.html, printing sizes and SHA-256
python3 tools/bundle.py --check  # fails if either no longer matches src/
```

Only Python 3 is needed. The build replaces three kinds of token in `src/`:

- `@@SALVO_INCLUDE:path@@` becomes the contents of that file.
- `@@SALVO_ASSET:path@@` becomes the file's bytes, base64-encoded.
- `@@SALVO_JSON_HTML:path@@` becomes the Zombies document, embedded as JSON.

Commit source changes together with the rebuilt outputs. The bundler reports the actual sizes and hashes of the generated pages. Materials and models are embedded for offline play. The development branch has grown beyond the original standalone package size.

The original `src/` was recovered from the shipped page with `tools/unbundle.py`. Import any newer release in a separate checkout and compare the sources before bringing it into this branch. Running a forced import over this tree would overwrite local environment modules and integration changes.

### Remaining gaps in the revision 111 source

[FRONT-END-VERIFICATION.json](FRONT-END-VERIFICATION.json) inventories 368 sources in the original revision 111 archive. The following gaps refer specifically to that release. The older v52 tree above supplies earlier versions of several components.

- **Simulation source.** The native code (built with clang) behind `sim.wasm`. The game logic that runs inside the simulation (movement, hit detection, mode rules) can only change by replacing `src/assets/sim.wasm`.
- **Server and services.** `server/match_server`, the Rust `salvo-services` (accounts, matchmaking, ranked, telemetry) and the PlayFab deployment package that [PLAYFAB.md](PLAYFAB.md) describes.
- **The original build pipeline.** `build.sh`, `make.py`, `tools/build_web.py`, the content compiler, the art and font tools, the Docker build recipe and the hosted web/PWA target.
- **The browser and Python test suites.** These are `test_*.py`.
- **Source art.** The original menu PNGs, the `.blend` files and the source glTF/texture files for operators, hands and weapons.

Compare any recovered revision 111 source with the shipped package and preserve both build paths when importing it.

## Documentation

| Area | Docs |
| --- | --- |
| Front end and menus | [FRONT-END](FRONT-END.md), [DIALOG-NAVIGATION](DIALOG-NAVIGATION.md), [HUD-LAYOUTS](HUD-LAYOUTS.md), [CONTROLLER-SETTINGS](CONTROLLER-SETTINGS.md), [DAMAGE-FEEDBACK](DAMAGE-FEEDBACK.md), [SOUND-CAPTIONS](SOUND-CAPTIONS.md) |
| Loadouts and appearance | [CLASS-COMPARISON](CLASS-COMPARISON.md), [WEAPON-COMPARISON](WEAPON-COMPARISON.md), [OPERATOR-APPEARANCE](OPERATOR-APPEARANCE.md) |
| Progression and records | [CAREER-RECORDS](CAREER-RECORDS.md), [DAILY-CHALLENGES](DAILY-CHALLENGES.md), [WEEKLY-CHALLENGES](WEEKLY-CHALLENGES.md), [PRACTICE-PROGRESSION](PRACTICE-PROGRESSION.md), [LEADERBOARD](LEADERBOARD.md), [RANKED-HISTORY](RANKED-HISTORY.md) |
| Multiplayer modes | [VERSUS-MODES](VERSUS-MODES.md) (Guardian, Dodgeball, Gridiron), [OBJECTIVE-ROUNDS](OBJECTIVE-ROUNDS.md) (Control, Demolition), [COMBAT-CONTRIBUTIONS](COMBAT-CONTRIBUTIONS.md) (active reload, contributions), [COVER-LOCOMOTION](COVER-LOCOMOTION.md), [TEAM-SURVIVAL](TEAM-SURVIVAL.md) (downs and revives) |
| Holdout | [HOLDOUT](HOLDOUT.md), [HOLDOUT-ROLES](HOLDOUT-ROLES.md), [HOLDOUT-FORTIFICATIONS](HOLDOUT-FORTIFICATIONS.md) |
| Zombies | [SUBLEVEL-FIVE](SUBLEVEL-FIVE.md), [ZOMBIES-RECORDS](ZOMBIES-RECORDS.md), [ZOMBIES-AUDIO](ZOMBIES-AUDIO.md), [ZOMBIES-OCCLUSION](ZOMBIES-OCCLUSION.md) |
| Battle Royale and Extraction | [EXPEDITIONS](EXPEDITIONS.md), [SALTLINE-INTEGRATION](SALTLINE-INTEGRATION.md) (Relay Assault, attack coordination, debrief; coverage map in `SALTLINE-COVERAGE.json`) |
| Social | [FRIEND-PRESENCE](FRIEND-PRESENCE.md), [DIRECT-MESSAGES](DIRECT-MESSAGES.md) |
| Theater | [THEATER-OBSERVER](THEATER-OBSERVER.md), [THEATER-DIRECTOR](THEATER-DIRECTOR.md) |
| Rendering, audio and runtime | [RENDER-EFFECTS](RENDER-EFFECTS.md), [ACOUSTIC-SCENE](ACOUSTIC-SCENE.md), [SURVIVAL-RENDERING](SURVIVAL-RENDERING.md), [WORLD-AUDIO](WORLD-AUDIO.md), [RUNTIME-BOUNDARIES](RUNTIME-BOUNDARIES.md) (timing, prediction, Unreal migration notes) |
| Planning and hosting | [CURRENT-BACKLOG](CURRENT-BACKLOG.md), [AAA-QUALITY](AAA-QUALITY.md) (quality programme), [PLAYFAB](PLAYFAB.md) (online deployment), [SUPABASE](SUPABASE.md) (cloud saves) |
| Research | [COMPETITOR-UI-RESEARCH](COMPETITOR-UI-RESEARCH.md), [COMPETITOR-COVERAGE-EXPANSION](COMPETITOR-COVERAGE-EXPANSION.md) |

`FRONT-END-VERIFICATION.json` records the imported release. The [current checks](.github/workflows/checks.yml) verify the source tree in this branch.

The revision 111 package ships a smaller doc set than earlier packages. Docs it did not include are kept here from the 2026-11-08 package. Four docs that `FRONT-END.md` and `CURRENT-BACKLOG.md` now reference were not supplied in any package: CONTROLLER-PROFILES, CONTROLLER-HAPTICS, CHALLENGE-HISTORY and RESULTS-LAYOUT.

## Open work

The docs list these as unfinished:

- **Zombies:** network co-op, Theater recording, and the missing Sublevel Five companion art.
- **Human testing:** balance playtests for every new mode, plus physical-device performance checks. Bot balance in Gridiron is also unsettled: bots rarely score touchdowns.
- **Controller:** arbitrary axis remapping, and physical-device checks of profiles and vibration.
- **Saltline audit:** the integration is partial; `SALTLINE-COVERAGE.json` lists the remaining sections.
- **Cover movement:** authored wall-bounce animations, cinematic executions and longer bot cover routes.

## Licences

SALVO uses third-party code and assets:

- Poly Haven models and surface scans (CC0 1.0). See [Ferro models](src/assets/props/ferro/CREDITS.txt), [timber and concrete](src/assets/environment/common/CREDITS.txt), [Riviera](src/assets/environment/riviera/CREDITS.txt) and [desert](src/assets/environment/oasis/CREDITS.txt).
- Rapier 3D 0.21.0 (Apache-2.0). See [offline physics build and provenance](licenses/Rapier-PROVENANCE.json).
- three.js and GLTFLoader (MIT)
- [WeedsJS](licenses/WeedsJS.txt) (MIT), used to produce [seven plant meshes](src/assets/props/vellara/plants.json)
- meshoptimizer (MIT)
- Riposte foley and the Claude-of-Duty light pool (both MIT; see `licenses/`)
- Big Shoulders Display, Chivo and JetBrains Mono (SIL OFL)
- "Stylized Wood Pack" by Pasindu.Anjana (CC BY 4.0, credited in `src/game.js`)

Licence texts and provenance records are in `licenses/` (menu art: `licenses/Menu-Art-PROVENANCE.json`, also kept at `assets/menu/PROVENANCE.json`, where older docs point).
