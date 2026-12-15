# Vellara Old Town · Illustrated guide

[Back to SALVO](../README.md) · [Matched 4K stills](old-town-benchmark.md) · [Camera shortcuts](#walk-old-town-with-a-body-camera) · [Bedrooms](#upstairs-in-vellara-old-town) · [Shop windows](#old-town-through-the-shop-window) · [District review](#vellara-old-town)

**In the stills**, compare the cobalt dish rack at Well Street with the copper tools on Bakers’ Row. In the bedrooms, look for the silk fans over the headboards and the different vines on the Wine Street hangings. The two tailors keep their cutting diagrams beside the light switches. Upstairs on Little Square, look for the bell tower in the harbour print. The [detail views](old-town-benchmark.md) show the scored bread, knotted rug ends and shaded bottle crates at player height.

**For a match**, open the top-level [index.html](../index.html) and choose **Multiplayer → Standard → Custom match → Vellara → Deploy locally**. Select rain in the weather options to see the wet streets. Use a new local match for [structural damage](environment-checks.md#structural-damage-in-old-town-and-ferro-yard).

**For a close look**, explore the same Classic district in clear weather with the separate body-camera walk. Choose from [17 starting points](#walk-old-town-with-a-body-camera) or follow [the morning deliveries](#morning-deliveries).

## Walk Old Town with a body camera

From the repository root, run the [standalone Walk builder](../tools/build_old_town_walk.py).

```sh
python3 tools/build_old_town_walk.py --out dist/SALVO-Old-Town-Walk.html
```

Open **dist/SALVO-Old-Town-Walk.html** in a WebGL 2 browser. The file includes the scene, textures, lighting, sound and movement simulation. It runs without a server or account. Use the `.zip` extension on the output path to package the same offline walk with its licenses and scan credits.

Start by the clock. Walk up to the gears, look down at the runner, then turn toward the tide ledger. The chart and the rooftops across the street are part of the same 3D scene. Exposure adapts as you turn. The separate walk keeps the match clock stopped and leaves your profile alone.

| Clock room | Across the landing |
| --- | --- |
| ![Sun on the roofs beside the gears](visual-targets/frames/vellara-walk-clock.webp) | ![View back to the weather ledger](visual-targets/frames/vellara-walk-charts.webp) |

Use **WASD** to walk, **Shift** to hurry and the mouse, drag or arrow keys to look. **Esc** pauses. Press **M** or select **Steady camera** to turn off head bob, roll and lens distortion. The walk starts in steady mode if your device requests reduced motion.

Use the number row or letter keys while walking. You can also choose a place before you enter or while paused. On touchscreens, drag on the left to walk and on the right to look. Tap pause at the top right, choose a place and tap **Resume walk**. Upper-floor shortcuts follow the actual stair routes.

| Place | Keys |
| --- | --- |
| Bell tower | **1** Stairs · **2** Bell board · **3** Tide chart · **6** Clock room |
| Streets and square | **4** Square · **9** Far arcade · **0** Tree bed · **G** West Gate |
| Homes and shops | **5** Bedroom · **7** Tailor · **8** Market · **B** Bookshop · **F** La Fonte · **H** East Bakers’ Row |
| Deliveries | **J** Wine Street · **K** Fruit crates · **L** Bread trough |

Press **H** to face the staircase and cooling rack in East Bakers’ Row. Hold **W** for about three seconds. Turn right and look slightly down to see the loaves on the folded linen.

Watch the [ripples in the basin](studio-stack.md#old-town-water-and-painted-glaze) from the fountain rim. In a rainy Classic match, watch how the ripples spread across the tiles. On Well Street, walk up to the painted pitcher to see fine cracks in the glaze.

Look beneath the flags from both sides of [Fountain Square](visual-targets/README.md#fountain-square). Step up to one of the four trees to see the staggered limestone joints and bronze drains under its rim.

| [Square](visual-targets/frames/vellara-walk-piazza.webp) | [Opposite arcade](visual-targets/frames/vellara-walk-arcade.webp) | [Tree bed](visual-targets/frames/vellara-walk-tree-bed.webp) |
| --- | --- | --- |
| ![Fountain and clock tower](visual-targets/frames/vellara-walk-piazza.webp) | ![Facing back across the fountain](visual-targets/frames/vellara-walk-arcade.webp) | ![Stone and flowers under the canopy](visual-targets/frames/vellara-walk-tree-bed.webp) |

[How the lighting works and how to repeat the captures](visual-targets/README.md#old-town-body-camera) · [Record a five-cut walk](old-town-capture.md)

## Morning deliveries

Follow **0 → K → L → J → 9** for a short tour from the square through the shops and back. Stop at each mark and turn around before moving on.

| Stop | What to look for |
| --- | --- |
| **0** Tree bed | Circle the trunk to see the fern in the shade and the tuft of grass on the sunny side. In clear weather, watch the sage at two opposite tree beds for a [small white butterfly](../src/assets/props/vellara/anima/white.json). Its feet move with the flower as the stem bends. |
| **K** Fruit crates | Look down between the pears. A copy of *La Voce di Vellara* lines the crate. Follow the print through the oak slats and over the lip, then turn back to the market counter. Compare the pictures with the [two archive photographs](../art/vellara/press/README.md) on the benches at Wine Street. |
| **L** Bread trough | Step to the short end of the trough. Three scored loaves rest on a cloth. A second towel spills over the edge. Compare the view with the cooling rack at **H**. |
| **J** Wine Street | Look under the bench for the bottle carrier. Above it, trace the willow wrapped around the large glass flask. Sidestep to see the window reflection move across the glass. |
| **9** Far arcade | Step out of the shade and lift your gaze from the paving to the low banks of cloud above the roofs. Watch the exposure settle as the sky fills the frame. |

To record this 20-second route, [build the current walk](old-town-capture.md#choose-a-build) with all three delivery shortcuts. Set `film="$work/deliveries"` and add `--route deliveries` to every [capture command](old-town-capture.md#capture-and-inspect) that calls `film_old_town.py`, including resumes and `--join-only`. The [input script](../tools/walk_moves.py) spends four seconds at each stop. Follow the same [audio steps](old-town-capture.md#reproduce-the-synthetic-mix) with this folder.

## Camera reviews

The [Old Town camera review](https://github.com/Kamausi/Salvo/actions/workflows/old-town-walk.yml) checks the walk in Chromium on software graphics. Download **Old-Town-camera** from a successful run for the PNGs and `walk.json` with camera poses and file hashes. Changes on `main` covered by the [workflow triggers](../.github/workflows/old-town-walk.yml) start a 1080p run. Manual reviews also support 720p and 4K. Use these frames to judge composition and compare surfaces. Measure frame rate on the target hardware.

For a side-by-side tour, choose a run that included the district review. Extract **Old-Town-district** and open `dry/review.html` or `rain/review.html` offline. Use the arrow keys to move through the 29 street and interior views. Press **P** to compare a shot with Pier 07. Both weather passes use the same 720p Classic camera marks. The manual workflow can select either weather, both, or the body camera alone.

## Along the gate streets

Press **G** for the **West Gate** and follow the cobbles to the grocery. Look below the shutters for a small lemon tree and a pot of herbs. On **Well Street**, turn back toward the bookseller to see how the shopfronts frame the lane. In the rain, the leaves and the turned clay reflect in puddles.

| [West Gate at 4K](visual-targets/frames/vellara-gate-citrus.webp) | [Well Street at 4K](visual-targets/frames/vellara-gate-well.webp) |
| --- | --- |
| ![Lemon tree and herbs below a market shutter](visual-targets/frames/vellara-gate-citrus.webp) | ![Looking along the street toward the bookshop](visual-targets/frames/vellara-gate-well.webp) |

[Repeat the 15 eye-height views and walk the seven routes](visual-targets/README.md#gate-streets).

Look over the low roof at the end of the street. The shutters, projecting sills and five blades of the little round attic vent sit at different depths. Four visible end walls outside the walkable district gained joinery. Their footprints, roof heights and the positions of the hills remain the same.

| Clear weather | Rain |
| --- | --- |
| ![A green-shuttered gable beyond the West Gate shopfronts](visual-targets/frames/vellara-street-end-clear.webp) | ![Wet cobbles and the same roofline in rain](visual-targets/frames/vellara-street-end-rain.webp) |

Both are captures from the same eye position. To repeat the pair, use the sixth ground mark in the [material tour](old-town-textures.md).

## Old Town daylight

When a roof falls, the light on the walls and floor follows the opening. A surviving landing still casts shade. The [lighting guide](old-town-daylight.md) covers the Pier 07 bakes, optional WebGPU computation and offline Rust fallback.

## East Little Square

Press **B** in the walk. Find the four illustrated covers beneath the finials on the far wall. The sales ledger beneath the green lamp and the open book beside the stairs share a paper stock. Turn around and follow the enamel arrow to the square. The side door looks toward the bell tower. Both streets are part of the playable district.

[See the target, compare the in-game views and reproduce the captures](old-town-bookseller.md).

## Old Town materials

Press **H** for [East Bakers’ Row](old-town-bakery.md). Look for a row of split rolls over two loaves, above the mill delivery. Turn back toward the worktop and the copper moulds. Across the market, garlic and herbs hang from the rafters. Climb upstairs to see the brass keyhole plates on the open walnut cabinets.

**F** takes you to [La Fonte](old-town-la-fonte.md). Compare the three patterns beneath the window. Walk to the other side of the shelf and watch the reflection move around the turned lip.

[Inspect the folded doors and sunlit threshold](old-town-joinery.md) from the square, the side street and the counter. The three panel widths follow the original openings.

On the wine bench, look for a red tower on the 1936 vintage and green sails on the 1938. Compare the bottles on Wine Street with those on Market Street and Well Street. The glass picks up a different window and room in each of the six houses. Move around a bottle to see the light change along its thick heel and neck.

On Wine Street, Well Street and Bakers’ Row, look for the [terracotta jugs and ochre bowls from Kogus](../src/assets/props/vellara/kogus/kogus.json). Six oak shelves carry the pottery. Each shelf has its own baked shadows under the vessels. In a local match, the crockery follows its shelf when the wall gives way. The crates and benches stand on the ground and stay in place if the stairs fall.

[Rebuild and check the Old Town textures](old-town-textures.md). The renderer uses square texture layers without stretching the posters, curtains or gutter stone. On High, the [material check](../tools/pier_materials.py) compares 184 shared surface textures between clear skies and rain, plus the wet footprint mask.

| Well Street scales | Upstairs key cabinet |
| --- | --- |
| [![Glazed pitcher, weighing pans and fruit on the shop counter](visual-targets/frames/vellara-rebake-counter.webp)](visual-targets/frames/vellara-rebake-counter.webp) | [![Brass keyhole plate and room tags in the open cabinet](visual-targets/frames/vellara-rebake-keyhole.webp)](visual-targets/frames/vellara-rebake-keyhole.webp) |

Both images are 3840 × 2160 captures from the browser. Open either image to inspect it at full size.

Press **1** to start at the foot of the bell tower. Look down at your boots as your stride shortens on the steps. Follow the joints along the right wall as you turn the corner. Press **5** for the West Arcade bedroom. Follow the weave of the runner up to the bed and look back toward the window.

| Tower stairs | West Arcade bedroom |
| --- | --- |
| [![Limestone courses beside the tower handrail](visual-targets/frames/vellara-walk-stairs.webp)](visual-targets/frames/vellara-walk-stairs.webp) | [![Light across the runner and striped bedspread](visual-targets/frames/vellara-walk-bedroom.webp)](visual-targets/frames/vellara-walk-bedroom.webp) |

Old Town uses [Pier 07’s original material sheets and 512 × 512 layers](visual-targets/README.md#pier-07-materials-in-old-town). Walk up to the [brass gears and stonework](visual-targets/frames/vellara-walk-gearwork.webp), then [look down at the landing](visual-targets/frames/vellara-walk-underfoot.webp). A 2048 × 2048 scan preserves the edges of the stones at arm’s length. At the market, look for the hand-painted jug, produce signs and brass scales.

[Visit both workrooms on Tanners’ Lane](old-town-tanners.md). Press **7** and approach the ivory cloth. Look across the curved arm toward the flywheel, then turn to compare the pattern paper, folded cloth and woven basket. A different sketch hangs in the east shop.

## Upstairs in Vellara Old Town

Start a new local match and take the stairs above **Market Street**. Someone has left an open case beside the bed. A blue shirt hangs over the brass catches. Look up at the seams of the wallpaper, then turn toward the window and find the pale square where a photograph used to hang.

| West Market Street | East Market Street |
| --- | --- |
| [![An open travel case, loose scarf and rolled wallpaper beside the bed](visual-targets/frames/vellara-packing.webp)](visual-targets/frames/vellara-packing.webp) | [![A pale rectangular mark and an old nail hole on the plaster near the curtain](visual-targets/frames/vellara-picture-mark.webp)](visual-targets/frames/vellara-picture-mark.webp) |

All 18 upstairs rooms in the homes and shops have beds. The two bell towers keep their public galleries. In the [West Arcade bedroom](visual-targets/frames/vellara-arcade-paper.webp), the paper has lifted above the washstand. The [Market Street close-up](visual-targets/frames/vellara-wallpaper.webp) shows the pale backing and scraps still stuck to the plaster.

Compare the [striped cover at Well Street](visual-targets/frames/vellara-ticking.webp) with the [unmade bed at Little Square](visual-targets/frames/vellara-plaid.webp). A shirt lies where its owner dropped it, with one cuff folded across the buttons. The pillows, blankets and clothes keep their folds when you revisit the room.

On your way down, look for the [boots beneath the coat](visual-targets/frames/vellara-boots.webp) in the West Market Street house. On West Well Street, a [broken picture frame](visual-targets/frames/vellara-keypress.webp) leans against the wall below a key cupboard with three empty hooks. [Compare the view back to the stairs](visual-targets/README.md#looking-back-toward-the-stairs) from all 18 bedrooms.

These are in-engine views at standing height with the HUD and characters hidden. [Walk the bedrooms and compare builds](visual-targets/README.md#old-town-bedrooms) · [Check the floor plan and replay versions](vertical-access.md#vellara-old-town-on-foot)

## The bell towers

On the first landing, look for a red wool pull and a [handbell beside the amended curfew](visual-targets/frames/vellara-bells.webp). Climb another flight to see the [weather station](visual-targets/frames/vellara-east-tide.webp). A keeper has filed seven logs and left a tide table under string. Turn back toward the window to see how the clock fits beside the winding stair. [Compare all 16 tower views](visual-targets/README.md#bell-tower-galleries).

## Street writing in Vellara

Follow the fruit stalls to **Pane e pace**, then look beside the bakery on Little Square. The two 1917 loan posters in Old Town are reproductions of prints by Enrico Lionne and Achille Lucien Mauzan. Their ink fades toward the sunlit edges. Look closely at the torn paper on the bell tower to see the mortar joints continue through both sheets.

| Bakers’ Row | Little Square |
| --- | --- |
| [![Hand-painted Pane e pace beside a market stall](visual-targets/frames/vellara-pane-e-pace.webp)](visual-targets/frames/vellara-pane-e-pace.webp) | [![Mauzan's worn loan poster beside the bakery](visual-targets/frames/vellara-mauzan.webp)](visual-targets/frames/vellara-mauzan.webp) |

These are in-engine street views with the HUD and actors hidden. [Walk the ten street stops and all 22 upstairs landings](visual-targets/README.md#street-writing-and-upstairs-rooms) · [Compare the tower notices](map-reviews.md#paper-on-stone) · [Print credits](../licenses/Vellara-Prints.json)

## Old Town through the shop window

| From Little Square | Inside the West Market shop |
| --- | --- |
| [![Green shutters framing the grocer’s counter](visual-targets/frames/vellara-match-street.webp)](visual-targets/frames/vellara-match-street.webp) | [![The same balance and baskets beside the square-facing window](visual-targets/frames/vellara-match-inside.webp)](visual-targets/frames/vellara-match-inside.webp) |

Both views come from the player camera in a local Team Deathmatch. The capture tool placed the player on each side of the window. Move sideways to see the shelves shift behind the frame. All 28 panes in the current local layout look into actual rooms. [See the window checks and repeat the walk](vertical-access.md#old-town-window-checks).

**Market Street in the rain.** Follow the damp shoe prints across the grocer’s tiled threshold. Each print leaves less water than the last. Nine entrances have these rain marks. Look for three [Infinigen apple shapes](studio-stack.md#old-town-produce) on the stall and in the baskets indoors. Eight damaged rooms have [broken brick and chips](detailkit.md) beneath the exposed masonry.

**Check the light.** [Compare the two East Arcade frames](map-reviews.md) or [reproduce the five-stop lighting comparison](studio-stack.md#bounced-light-review) and press **G** in the separate lighting viewer to switch bounced light on and off at the same exposure. The walk goes from a shaded stall to the sunlit street. [Inspect the facades in Blender](buildingnodes.md) or [check the texture channels](texweft.md) separately.

## Inside the homes of Old Town

[![Water jars by the stairs, a breakfast table, the market barrel and an upstairs room in Vellara](visual-targets/frames/vellara-household.webp)](visual-targets/frames/vellara-household.webp)

Start in **East Arcade**. The fish shop has two places set for breakfast, a travel case left beside the door and broken plaster above the skirting. Walk from the tiles onto the wool rug and listen for the softer tread. On **West Well Street**, climb to the rooms above the shops. The floorboards, rug and loose masonry follow the floor if the building loses support.

These are in-engine views from the player camera with the HUD and actors hidden. [Compare the art reference](visual-targets/vellara-household.webp) and [reproduce the seven 4K captures](visual-targets/README.md#old-town-household-review). The current [map review](map-reviews.md) calls out repeated furniture, remaining tower details and hardware tests. The small props and light switches are scenic details. The tables occupy existing breakable furniture positions.

[Export the Old Town floor to Blender](studio-stack.md#old-town-tile-material) to inspect the clay and glass inlays at full scale. The same tool packs separate occlusion, roughness and metalness images for other props.

## Vellara Old Town

![An eye-height view of Vellara Old Town](visual-targets/frames/vellara.webp)

Visit the four tree beds by the fountain and the ivy along the limestone walls. Seven [WeedsJS](https://github.com/maxliebscher/WeedsJS) species share a mesh library. Plants sway in the sun and cast moving shadows. On Well Street, the brass balance and painted pitcher share a reflection captured in the shop. The pitcher uses separate UVs for its painted glaze and baked shadow detail. Look for the wine racks on Wine Street, the patterned cloth on the upstairs sewing table and the clockwork above the square. Follow the green copper dome past the market to see both belfries.

The [studio guide](studio-stack.md) explains how to reproduce the meshes, unwrap lighting UVs with Foil, bake materials in Blender, and verify them offline. The [SALVO studio skill](../.agents/skills/salvo-studio/SKILL.md) covers the optional local Blender bridge. Artists can [inspect a local Fab or Megascans cache](studio-stack.md#review-a-local-fab-cache) without connecting the game to Fab. The authoring tools and asset caches stay outside the game.

**Visual review is still open.** Compare the [matched views](old-town-benchmark.md#pier-07-comparison) of both gates and the two Well Street approaches. Rain breaks up the long paving runs. In sunlight the entrances still have less depth than the Pier 07 lane. The original courtyard view keeps the vehicle in front of the lower shopfront. The nearer views show the fishmonger’s sign, door and stone wall.

**Street windows.** The Old Town menu preview uses the same layout as a new local match. Deploy in Old Town and visit Bakers’ Row, Well Street or Market Street. Each has an east and west window at street height. Sidestep beside the frame to see the actual counter and room, then look back out onto the street. All 28 panes are transparent. Breaking a pane leaves the timber frame and brass fittings attached to the surrounding masonry. Solid walls carry closed timber shutters or open shelves with modelled goods. See the [window checks](vertical-access.md#old-town-window-checks).

[![West Market window from the street and the shop](visual-targets/frames/vellara-market-glass.webp)](vertical-access.md#old-town-counter-checks)

*In-game views, with actors and HUD hidden. Each row shows a 50 cm sidestep. The camera faces the same point on the counter from the street and the same point in the opening from inside.*

**Inside the shops.** Look through the West Market window at the brass balance, then walk through the door and find the same fruit baskets on the marble counter. In the baking rooms, look for the mill stamp on a sack of flour, the dough and rolling pin on the board, and bread in cloth-lined trays. Little Square keeps its accounts in clothbound ledgers. See the [counter and shelf checks](vertical-access.md#old-town-counter-checks).

[![Well Street basin, bakery tools, market shelves and upstairs sewing room in the game](visual-targets/frames/vellara-workrooms.webp)](visual-targets/vellara-workrooms.png)

*Four player views with the HUD and actors hidden. Compare the painted basin, hanging sieves, fruit shelves and folded fabrics with the [workroom art target](visual-targets/vellara-workrooms.png). In the offline district review, select stops 24–27 and press P to compare with Pier 07.*

**Market lights.** Look up at the bronze lamps on Market Street and Well Street. Twelve cutouts reveal the opal glass as you move across the room. At either Market Street exit, follow the pale stone drain to the left or right of the crates. [Repeat the walk](vertical-access.md#old-town-market-exits) or [rebuild the lamp from its drawing](studio-stack.md#cast-bronze-lights-with-sculta).

[![Market lamp close-up, exit to Wine Street, street threshold and Well Street stair sign](visual-targets/frames/vellara-lights.webp)](visual-targets/frames/vellara-lights.webp)

At the gates, follow the runoff along the kerb. Inside, light from the door and hanging lamps reflects in worn terracotta tiles. Check the fitted limestone steps, the cupboards underneath and the pendulum in the tower. Curtain pairs move independently on either side of 28 clear windows. Fittings and local pools of light leave with their supports.

**The curfew in Old Town.** At the bell tower someone has pasted a curfew order over a holiday advert. Torn copies have blown down the lane. Follow the shelter signs past four unattended handcarts to the square, then look in on the bakery. The radio beside the bread is silent. The carts keep their original collision bounds and the papers leave the streets clear.

| At the tower and the shop entrance | Along the route to the square |
| --- | --- |
| [![Ivy beside the lane, the clock tower, a service meter and a hanging basket](visual-targets/frames/vellara-court.webp)](visual-targets/frames/vellara-court.webp) | [![Curfew order, fruit cart, bakery radio and shelter sign by the open door](visual-targets/frames/vellara-curfew.webp)](visual-targets/frames/vellara-curfew.webp) |

*Eight in-engine views from [the 12-stop walk](visual-targets/README.md#old-town-after-curfew). Compare the [courtyard art target](visual-targets/vellara-court.png) with the actual corners. Return to the west market after a collapse and look for [the broken tile edges and undersides](studio-stack.md#keeping-a-broken-roof-recognizable).*

**Old Town in rain.** At East Gate, look between the shops at the farm roofs above the street. Follow the ridge behind the courtyard bell tower. Wind pushes short streaks across the lamps while low cloud breaks up the distant slopes. Low quality keeps the ridges and skips the distant orchards and farms.

Follow the downpipes at both Wine Street houses, on East Well Street and at West Little Square. Look for [ferns and grasses](../src/assets/props/vellara/rootcause/fronds.json) beside the green mineral stains on the paving. In a rainy local match, water from four outlets splashes onto the cobbles. Watch the ripples bend the reflection around each splash. If the supporting wall falls, the flow stops and the plants remain.

[![East Gate, West Gate, east courtyard and the rear tower lane in rain](visual-targets/frames/vellara-rain.webp)](visual-targets/frames/vellara-rain.webp)

*Four in-game views at 1.62 m, with actors and HUD hidden. The [offline rain review](visual-targets/README.md#vellara-old-town-district-and-collapse-reviews) pairs nine views with the [rain art study](visual-targets/vellara-rain.png). Press P to compare with Pier 07.*

Compare **29 player views** with [Pier 07’s in-engine stills](../modes/pier-07/docs/stills), the [Old Town study](visual-targets/vellara-study.png) and [skyline and shop references](visual-targets/vellara-horizon.png). Check the [collapse reference](visual-targets/vellara-collapse.png) separately against 18 in-engine frames. See the [camera list](visual-targets/vellara-views.json) and [reproduction commands](map-reviews.md).
