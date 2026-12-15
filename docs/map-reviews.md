# SALVO map review register

**Current focus — Vellara Old Town.** Start in the fountain square and follow the market through the shops, upper rooms and both bell towers. Compare the same route in sunshine and rain. New local player matches in Old Town and Ferro Yard support structural damage. The [destruction benchmark](#destruction-benchmark) covers one building in each. Every district still needs player review and target hardware measurements.

**Decision for Old Town — continue on this district.** The [matched in-game stills](old-town-benchmark.md) cover both gates, the east court, rear shops, upper floors and tower galleries in sun and rain. The [29-camera comparison](old-town-benchmark.md#pier-07-comparison) pairs the current views with Pier 07 and the Old Town art references. The broad approaches at 17–20 and the indirect sightline at 21 remain the clearest visual gaps. Keep player review and hardware measurements open.

### Old Town at standing height

**District, shops and upper rooms · Classic `494b0faba652` (HTML digest) · Hold.** All 128 angles start from `542f7ef` with an eye height of 1.62 m. In the rain shots, compare the under-stair grain at Wine Street 9, East Well Street 24 and East Bakers’ Row 25 with the exposed tiles at 24. Local colour and light restore the wood in shadow without washing out the threshold. The [pixel readings](old-town-benchmark.md#light-under-the-stairs) use the same bounds on each original.

In the two Market Street houses the fans frame the beds, while the two rooms over the shops have garment patterns and matching swatches. The Well Street houses have separate botanical prints. Compare the crust, scores and bound ends of the runners in the [bakery views](old-town-benchmark.md#bakers-row). The [surface test](old-town-textures.md) now covers 932 base UV groups. The [geometry survey](old-town-benchmark.md#verification) records an additional 56.77 MiB of geometry buffers. The [shop 16 damage check](old-town-benchmark.md#market-street-shop-16-after-damage) passed in both weathers. From the front, the roof sections still look like a single sheet at impact.

### Earlier Old Town reviews

**Bakers’ Row interiors · Classic `058c19e65c87` (HTML digest) · District review open.** The [ten matched camera pairs](bakers-row-interiors.md) start from `542f7ef`. Compare the tool racks against the [Pier 07 workshop](../modes/pier-07/docs/stills/workshop.jpg). The west rolling pins first blended into the dark wood. A shielded light above each rack now picks out the turned handles in the west shop and the lip of the copper mould in the east. The tile borders and painted panels carry the colour across the wall below them.

Upstairs, house 10 has a music rail and painted dishes above the stair. House 11 has a harbour chart, dividers and a wheel. At the trough the bright patches on the loaf shoulders have gone, and the flour stays pale under the stairs in rain. The two rug designs now clear 512 ornament texels per metre on both axes across all 42 runners. The [surface checks](old-town-textures.md#cooling-rack-and-runners) cover the whole district. The stills cover these two shops and their bedrooms. The rear courts, gates and rooms after damage remain open for visual review, as does frame time on target hardware.

**Morning deliveries · Classic `7cb26f760386` (HTML digest) · Hold.** The [walk](old-town-deliveries.md) follows the square into the fruit, bread and wine shops. At the wine bench, read the bottle labels and look down at the folded newspaper. Step back to see how much of that detail survives at the door. Use [the trade cameras](../tools/trade_views.py) to compare the opposite shops in both weathers. The 4K setting describes capture resolution. It says nothing about the resolution of a single prop.

| Review | What the deliveries build established | Issues at that point |
| --- | --- | --- |
| [Shop and street materials](old-town-textures.md) | All 64 cameras ran in sun and rain at 1280 × 720. The shared 173 surface textures matched across weathers. Rain added the wet tread mask. All 867 audited base UV groups reached 512 texels per metre. | **27 of the 42 rug motifs** have lower source detail. Enlarging the pattern adds yarn detail but cannot recover a missing ornament. Check the bread trough under the staircase in rain for lost shadow detail. |
| [Upper rooms](vertical-access.md#the-view-back-to-the-stairs) | The stair returns in West Wine Street 4 and East Well Street 13 now have different wall fittings. Both stay clear of the walking route. | At the reverse cameras for houses **10** and **11** on Bakers’ Row, the beds, rugs and long bare wall runs still read as variations of one room. Check these beside rooms 4 and 13 before signing off. |
| [Window and graphics reset](environment-checks.md#east-well-street-window) | In both weathers the break changed 218 washcoat vertices and 13,183 oak vertices. House 12 stayed unchanged. Graphics recovery preserved the opening. A fresh match restored both light buffers. GPU reads matched on all 11 clear and 12 rain reflection targets. | The comparison covers one ground-floor pane. Judge the strength of the light change on the oak at full size. The peak increase there was only two byte levels. |
| [Market shop 16](#destruction-benchmark) | Both support tests passed all 18 captures. At tick 45 the runs had 12 and 8 roof cells respectively. At tick 378 both had four cover piles, zero pending pieces and 2,150 relit floor vertices. The restart cleared the piles. | Review the exposed stair wall, roof edge, fragments and contact shadows in the side and return cameras. This test samples one structure and its control. |

The C++ bake used 768 samples and five diffuse bounces. The intact, roof-loss and open-wall cases each stored 16,515,072 primary paths. The [shop lighting](old-town-deliveries.md) adds local contact shade and window response. Neither the lighting bake nor browser captures measure live Apple Silicon frame time.

The [WebGL readback](renderer-portability.md#read-back-the-linked-webgl-programs) relinked 189 programs in clear weather and 188 in rain. The scene survey counted 247 geometries and 9,448,330 triangles in Old Town. Geometry buffers totalled 464,221,963 bytes in dry weather and 464,618,315 bytes in rain. These figures exclude textures, shader storage and render targets.

**Tanners’ Lane · Classic `2cebee7ef131` (HTML digest).** Start at **7** in the [free walk](old-town-guide.md). Use the [sixteen-view check](old-town-tanners.md) to inspect the west counter, both side walls and the exit before walking across town to the east shop. The first close-up exposed the counter edge through the ivory cloth. The final fold clears the board, and both reverse views show the street. In the east shop the black casting still loses definition against the shadow under the spool rack. The two shops repeat the same cutting table, even though the fabric, fashion study and window light differ. Keep this room on the art list.

**Cost of this pass.** The previous and current 3840 × 2160 routes used the same 16 standing cameras with HDR active. The district went from 8,158,046 to 8,309,494 triangles and from 410,638,583 to 416,430,599 bytes of geometry. Calls across those views went from 491–1,081 to 499–1,099. These are scene and renderer counters. Measure frame time separately. The native approach check crossed the street door and reached every camera in each of three layouts.

**Surface check on `2cebee7ef131`.** In dry weather and rain, 70 openings passed and each of the 850 measured base texture groups met 512 texels per metre. All 160 shared surface bindings matched across weather states. The [fabric and paper review](old-town-textures.md) separates close-range weave detail from the effective resolution of the underlying ornament.

**Weather check on the same build.** [Compare the 29 paired views](visual-targets/README.md#compare-dry-streets-with-rain) at 1280 × 720. The square keeps its mosaic legible through the wet highlights. The deep green vehicle still dominates the east courtyard, and the walls along the rear lane and the open floor by the wine stairs need another pass. In the rain, the distant hillside at the rear tower has the least tonal separation of the four samples (16 grey levels between the 10th and 90th percentiles). Recheck these stops after the next art changes.

Both runs used tier 3 HDR. Exposure was 1.0150 in sun and 0.9744 in rain. A 512 px HDR planar reflection ran in 26 dry shots and all 29 wet shots. Three dry upper rooms skipped it. The renderer recorded 444–1,193 calls in sun and 445–1,194 in rain. These figures cover the district route, which uses different views from the 4K tailor study.

**East Bakers’ Row · Classic `d05ec2e6105b` (HTML digest).** See the [workroom study and repeatable captures](old-town-bakery.md). At **H** in the [walk](old-town-guide.md), check the shelf by the door, then turn back to the counter and walk under the hanging light. Look under the rolls for gaps, follow the shadow behind the hoop and check where the cotton sacks meet the floor. A first arrangement left the rolls hovering. The current mesh test places each roll on the two lower loaves and checks contact against the actual triangles. Three obstacles to visual approval remain. The light near the shelf is cooler and more confined than in the study, the opposite wall still has broad stretches of uniform plaster, and the street vehicle fills the centre of the doorway from the entrance.

**Material check on the same build.** Both the dry and wet visits passed the [room surface review](old-town-textures.md). All 846 measured groups meet the base texture density target. The source ornament on 27 of the 42 runners has less detail than the new yarn. Keep the source and runtime figures separate when judging close-ups.

Start the [free walk](old-town-guide.md#walk-old-town-with-a-body-camera) in the west clock room. Look for a seam in the brass highlights while turning past the window. Check the stone at arm’s length and the contact between the shoes and the runner. Walk down both flights and back. At the tide chart turn 180° without moving your feet. Check that the trim stays readable and the passage stays clear in the reverse shot.

The [eight fixed cameras](../tools/tower_walk.py) cover both towers in Classic. The separate walk measures exposure over time. Compare the five-bounce bake with the zero-bounce control before judging the grade. Recheck the rooftops through both windows and the illuminated floor patch by the eastern stair. Keep the visual review open for changes in daylight after destruction, distant scenery and performance on target hardware.

### Bedrooms above the shops

| Well Street, facing the headboard | Little Square, looking toward the case |
| --- | --- |
| ![Damask peeling beside a seascape, with a pale patch on the adjoining wall](visual-targets/frames/vellara-well-street.webp) | ![A striped shirt and dark trousers between the bed and the open case](visual-targets/frames/vellara-little-square.webp) |

Compare the [two art references and 18 room walks](visual-targets/README.md#old-town-bedrooms). Look down at the brass catches on the open case on West Market Street. Turn from the right curtain in East Market Street toward the bare plaster. Check that the nail puncture sits above the stain and the wall texture passes through it. Follow the hanging paper back to an actual seam. Check both patterns under direct sun and in shade.

The [bedding and clothing comparison](visual-targets/README.md#bedding-and-clothing) covers a wooden double and a brass-trimmed iron bed. Some pillows looked suspended above the sheet in the first close pass and the wool at the foot looked paper-thin. Check the contact shadow against the sheet and the turned edge under the blanket, especially from the stairs. Compare the cloth at Little Square with the clothes inside the open case.

[Look back toward the stairs](visual-targets/README.md#looking-back-toward-the-stairs) from the same 18 rooms. Check the worn handrail against the lead-in to the stairs, the light switch against its conduit and the soles of the boots against the floor. Compare the clear walking space in the two Wine Street houses. The annex signs previously crossed the wall beneath the boots and discarded frame.

The 14 bedside tables now have five arrangements. Look for the lamp, folded letter, spectacles and cup across the different houses. The two light shades still alternate predictably and several stair walls have large bare areas. Keep visual review open for these and the transition back to daylight. The scenery uses the real player camera with the viewmodel and actors hidden.

In [both tower galleries](visual-targets/README.md#bell-tower-galleries), compare the view toward the bell board with the view back toward the clock. The red stamp, keys and bell should be legible even in the shaded eastern tower. Upstairs, inspect the cord and page edges against the wall at an angle. Check for a dark band as you pass the last window and turn toward the chart. The east schedule is still dimmer than the west one.

### Paper on stone

| Before the paste and fade treatment | Same camera with weathered paper |
| --- | --- |
| ![Two notices in front of the stone wall](visual-targets/frames/vellara-tower-before.webp) | ![Continuous mortar relief crossing the ink](visual-targets/frames/vellara-tower-bills.webp) |

Both images use the player camera, High tier, a 41° vertical field of view and the same baked lighting. These are environment captures, with actors and the HUD hidden. [Repeat the six close and oblique views](visual-targets/README.md#street-writing-and-upstairs-rooms). The [wall test](../tools/test_vellara_paste.cjs) compares 2,210 vertices against the actual backing triangles in two mode layouts. Check both layers at the tower, where a curfew order covers an older tourism advertisement. Reject a detached sheet, a broken mortar line, unreadable type or a fragment that stays in mid-air after its wall falls.

The [street walk](visual-targets/README.md#street-writing-and-upstairs-rooms) also checks eight hand-painted marks and the two 1917 loan prints. Upstairs, compare each home against the [household art target](visual-targets/vellara-household.webp). In the bedroom layout, ten walls carry a hat and coat and 18 display framed photographs. The repeated furniture and sparse tower rooms still need an art pass. Keep Old Town open for review.

### Earlier Old Town reviews

**Old Town bounced light · build `e36fe44105cb`.** [Rebuild the five-stop comparison](studio-stack.md#bounced-light-review). The [Afterlight lighting study](https://developers.openai.com/blog/building-afterlight-with-astra) prompted a check of the shaded plaster, floor and furniture with exposure held at 1.015. The East Arcade interior below showed the strongest change. Well Street in daylight showed the smallest.

| East Arcade with direct light, sky and emitters | Same view with up to five diffuse bounces |
| --- | --- |
| ![East Arcade, zero bounces](visual-targets/frames/vellara-bounce-zero.webp) | ![Warm light on the plaster behind the table](visual-targets/frames/vellara-bounce-five.webp) |

The comparison keeps every probe's interpolation weight fixed. Otherwise 483 valid locations lose weight when the light is switched off and the room can look brighter by mistake. Both images use the in-game environment pass at 1920 × 1080, 52° vertical field of view and tier 3. The comparison checks how light changes in this scene. Judging the rest of the map against Pier 07 still requires a room-by-room walk.

**Old Town interiors · build `56d42e3389ab`.** [In-engine rooms](visual-targets/frames/vellara-household.webp) · [art reference](visual-targets/vellara-household.webp) · [camera report](visual-targets/vellara-household-captures.json). Of 19 dry interior views at 1280 × 720, 12 repeat the positions, eyes, lenses and targets from `07f57bd6f00a`, including four stair climbs. Seven additional views at 3840 × 2160 cover both floors. All 70 openings passed. Two narrow through-passages stay clear. The 22 lots now have 42 woven rugs, 26 travel bags and cases, 10 barrels, seven tables set for two and 18 wired light switches. Loose chips sit beneath 26 damaged plaster patches. The reset review covers three angles of the market collapse. The blue lower wall finish repeats too often, upstairs rooms still lack distinct uses and some leather disappears into shadow. Compare these rooms in rain and with players visible before approval.

**West Market Street · build `07f57bd6f00a`.** [Compare the two collapses](visual-targets/frames/vellara-one-wall.webp) at impact and after settling. The left column loses every supporting side. On the right, wall 390 stays up. Both released 12 roof pieces by tick 26. The runs registered 59 and 44 impacts respectively and both settled into four climbable piles. Clearing the front pile reopened the route with the surviving wall still solid. The player test caught the warning, a fatal impact at tick 127 and a healthy respawn at 306. The bearing rule passed 150 individual supports and 446 pairs across all 22 lots. It tests connectivity. It does not model stress or bending. The rubble is still too sparse compared with [the market study](visual-targets/vellara-collapse.png). The Mercato hours have moved above the ivy.

**Old Town after curfew · build `59f48d53d35b`.** Follow [the 12 camera positions](visual-targets/README.md#old-town-after-curfew) from the [courtyard](visual-targets/frames/vellara-court.webp) past the [curfew and shelter notices](visual-targets/frames/vellara-curfew.webp). The loose pages used to vanish into the paving at shallow angles. They now have a separate depth bias. Both shelter arrows stay beside the open doors. Ivy still covers the last two digits of the Mercato notice in close view 10. The vehicle at stop 21 is too bright against the stone. The rooms at stops 24–26 still need the warmth and more directional light of the Pier workshop.

The bundle passed 29 dry, 29 wet, 12 detail, eight route and 18 collapse captures on Mesa. The district walks used 365–958 and 366–959 draw calls respectively at 1280 × 720. Both offline viewers switched between 29 locations, ten waterfront frames and the art references at desktop and phone widths. Rainy skyline contrast at the four sample positions was 30, 29, 61 and 16 grey levels.

At the west shop, 12 closed roof sections were visible at ticks 26 and 45. The reverse angle shows the separation. The front still resembles a single sheet at first impact. Four cover piles remained at tick 378 and none at reset. Compare [the fracture method](studio-stack.md#keeping-a-broken-roof-recognizable) against the [target](visual-targets/vellara-collapse.png). Recheck the silhouette and what happens when only one side of the room remains supported.

**Old Town in rain · build `8679851e0469`.** Compare [four in-game views](visual-targets/frames/vellara-rain.webp) with the [rain study](visual-targets/vellara-rain.png). The regional rain theme used to lose the map identity. The 150 m fog limit then painted the entire distant hillside grey. The street retains its original 18–150 m fog. Beyond the last town buildings, the terrain, farm walls and cutout trees now share distance and height dependent mist. Shorter rain streaks fade near the camera. On Low the first version of this change mixed linear fog with the display colour and made the ridge too dark. The corrected direct renderer mixes radiance before tone mapping. Four Low views were checked again at the same stops. The distant farm buildings and groves appear on Medium and High.

The [rain check](visual-targets/README.md#vellara-old-town-district-and-collapse-reviews) sampled original 1280 × 720 High captures at standing height. At East Gate, West Gate, the east courtyard and the rear tower lane the middle 80% of pixel values spanned 30, 29, 61 and 16 grey levels. The previous build measured four in each patch. The 29 rain views passed 70 opening checks and used 364–952 draw calls. The 512 px planar capture remained active. The rear tower wall at stop 22 still lacks the detail of the [Pier entry](../modes/pier-07/docs/stills/entry.jpg). Review it from the cart and the alley, including after a wall falls. The large roof sheet at impact remains open.

The 29 dry frames and eight heading and route frames at 1280 × 720 were byte-identical to the prior build. All 18 dry collapse frames at 960 × 540 also matched, including reset. In a single 960 × 540 Chromium session, rain, clear weather and rain again reused the same world and all four checked materials. These tests used Mesa software graphics. Apple Silicon performance remains unmeasured.

**Old Town market exits · build `870376e3c0e4`.** [Four views](visual-targets/frames/vellara-lights.webp) show the light above the sign, the way out to Wine Street, the threshold from outside and the stair return on Well Street. The new plaster follows continuous courses across 116 joins. The serrated strip of sunlight in the Market corner disappeared when both faces of the masonry cast shadows. There is still a short view past the crates from inside. Both side routes work at standing height. Check the street from outside before judging the route from stop 26.

The 29 dry views used 363–951 draw calls and their rain counterparts used 364–952. Seven close views and eight heading and landmark checks used the same 1280 × 720 tier 3 build on Mesa. Each pass checked 70 openings. Geometry used 263,508,988 bytes. The 18 collapse frames peaked at 2,079 calls during the side view of the fall. The intact and reset views agree. The wide roof section still reads as a single sheet at impact. In the rain, the ridge above the courtyard and gate approaches merges into a flat grey silhouette. Compare stops 17–18 and 21–22 with the [skyline study](visual-targets/vellara-horizon.png) on the next pass.

**Old Town workrooms · build `eaa524e7ac8f`.** The [game frames](visual-targets/frames/vellara-workrooms.webp) follow the [art target](visual-targets/vellara-workrooms.png) from left to right by row. At stops 24–27, the wash basin, baking tools, fruit and folded fabrics give each room a distinct use. The repeated plaster and flat patches around the stairs still stand out beside the [Pier workshop](../modes/pier-07/docs/stills/bench.jpg). At stop 26 the crates obscure both paths beyond the far door. Check the door from the street and improve the visual connection to the paving on either side.

The dry and rainy walks covered 29 stops each at 1280 × 720 on tier 3. They used 359–947 and 360–948 draw calls respectively. The renderer reported 263,108,652 geometry bytes. The 18-frame collapse and reset test peaked at 1,965 calls. Both walks, the eight route and heading captures and the collapse review used the same standalone build on Mesa. These are workload measurements. Hardware frame times and visual sign-off remain open.

**Old Town shop counters · build `f5c17095dbaf`.** The [market window captures](visual-targets/frames/vellara-market-glass.webp) show two views from outside and two from inside. In the first row the brass scale stays centred as the frame exposes more of the far doorway. In the second row the bakery across the street shifts against the jamb. Reproduce these and the nine other [counter views](vertical-access.md#old-town-counter-checks) from the same file. The capture harness uses the local player’s eye height of 1.62 m and suppresses actors and HUD.

The 29-position walk in clear weather and rain, the five headings and three route views, and the 18-frame collapse record all use the same standalone HTML. At 1280 × 720 on tier 3 the dry walk used 355–934 draw calls and the rainy walk 356–935. Geometry buffers rose from 247,736,412 to 258,146,028 bytes across the two shop passes. The peak in the scripted collapse reached 1,946 draw calls. These figures describe rendering work on Mesa software graphics. Apple Silicon timings remain open.

**Old Town street windows · build `3ecf59f9a775`.** Painted rooms and stock used to appear on solid walls. Inspect the [sideways movement comparison](vertical-access.md#old-town-window-checks). The camera moved 50 cm on each side of the Bakers’ Row pane. The background doorway, stairs and opposite building moved against the reveal. The second pass removed overlapping timber and stone at the sill and jambs. On Wine Street the climber now stops short of the bread rack. All 28 panes and 42 entrances passed the mesh checks. The seven window views took 318–875 draw calls at 1280 × 720 on tier 3. This records work submitted to the renderer. Target hardware timings remain open.

The dry district walk, collapse sequence, window comparison and four scripted local match views used the build above. Refreshing the Old Town map selector thumbnail changed the standalone build to `94713e213d0e`. The thumbnail was the only difference between the two files. At the gates (17–18) and on the rear lane (22–23), check the repeated shutters and the contrast of stone against paving. In the shops (24–26), compare the light under the stairs and counters with Pier 07. The rooms still need more distinct work areas and stronger contact shadows.

Use the [standalone review viewer](visual-targets/review.html) and [17-category technique catalog](visual-targets/techniques.json) to log evidence, gaps and exclusions for each pass.

The catalog keeps separate source assessments for the original seven Classic maps, the Pier 07 waterfront reference and Sublevel Five, with map-specific exceptions. For the eighth Classic map, verify the shared scene in a local match. Check the HUD, simulation, audio and controls there even when the reference scene already has an assessment. **In source** records implementation evidence. **Partial** marks limited coverage. **Open** needs work or evidence. **Unsupported** identifies a platform constraint. **N/A** needs an artistic or gameplay reason. Do not total the techniques into a quality score. Compare shadows, surface response and readability in the same views before approving any work.

Use the viewer’s **Behind Pier 07** filter to find missing or incomplete capabilities. Export the twelve checks and findings for each location with its image hash. An export records the reviewer's decisions. Keep the build revision and hardware measurements with the evidence.

## Evidence and next checks

Start with the [nine side-by-side comparisons](visual-targets/index.html) and [capture metadata](visual-targets/captures.json). The targets are original concept art. The linked game frames are earlier eye-height captures with overlays hidden. Read the [coast](visual-targets/coast.webp) and [inland](visual-targets/inland.webp) sheets in reading order. Use [Pier 07](../modes/pier-07/references/target.png) as the shared benchmark for material depth, wet reflections and natural light. Keep each district's own climate and palette.

Counts refer to permanent in-bounds buildings and street doors. **Survey** means the footprints and doors are inventoried. Interior access and upper floors still require verification. See [Classic routes](vertical-access.md) for the original layout and [lighting manifest](../src/assets/environment/lighting/manifest.json) for current Classic bakes.

| Location and game frame | Current evidence | Target and required walk | Structural review still open |
| --- | --- | --- | --- |
| [Vellara Old Town](visual-targets/frames/vellara.webp) | 22 buildings, 42 doors, 22 upper floors, 28 breakable panes, furnished shops, simulated linen, baked probes, local floor lighting and staged structural failure | Coast 1. Circle the fountain canopy, follow the shaded arcade, inspect the market baskets, wine shop and Well Street pitcher. Check the tailor’s table, both tower views and the copper dome from two streets. | Market Street shop 16 with 14 as control. Check the cabinet backing, lamp pools, window, laundry anchors and new cover. Repeat on an arcade bay and tower stair. |
| [Ferro Yard](visual-targets/frames/ferro.webp) | 8 buildings, 16 doors, 8 upper floors, 60 glazed openings, furnished offices, moving cloth, baked probes and local structural damage | Coast 2. Dispatch clock to desk, records landing, transfer deck and both sides of the dock shutters. Check rust, rain and the rear walls. | Workshop 10 with 11 as control, then a shed deck and three-storey office. Inspect the roof sequence, folded siding and bent steel on concrete piles. |
| [Kessa Ridge](visual-targets/frames/kessa.webp) | Survey of 10 buildings and 20 doors | Coast 3. Lodge, gate, slope and rear cabin. Separate warm glazing from snow, split timber and dense firs. | Lodge eave. Check snow cap and exposed timber ends. |
| [Harra Wells](visual-targets/frames/harra.webp) | Survey of 18 buildings and 32 doors | Coast 4. Follow striped shade cloth through palms and produce stalls to a mud-walled courtyard. Check the shaded return path. | Market awning. Check cloth anchors and stall clearance. |
| [Kestrel Valley](visual-targets/frames/kestrel.webp) | Survey of 23 buildings and 46 doors | Inland 1. Chapel, vine-covered street, farm track, barn and field edge. Preserve limewash detail in sunlight. | Barn bay. Check panel thickness and attached vines. |
| [Qarat Basin](visual-targets/frames/qarat.webp) | Survey of 24 buildings and 48 doors | Inland 2. Cross from caravan through the bright palm grove into the shaded compound. Read gravel, scrub and tower silhouettes. | Arcade pier. Check remaining lintels and courtyard routes. |
| [Varn Crossing](visual-targets/frames/varn.webp) | Survey of 18 buildings and 36 doors, parapet damage check | Inland 3. Signal, village, town, both banks, mill and arch. Check dappled light, boat and moving reflections. | Mill deck. Check parapet growth, waterline and reflected debris. |
| [Vellara · Pier 07](../modes/pier-07/docs/stills/entry.jpg) | Local Classic map, walkable workshop and warehouse, 92 fixed solids. The entry still uses the developer reference scene. | [Quay target](../modes/pier-07/references/target.png). Walk both interiors, entry and apron in both directions. Check wet patches, glazing and doorway contrast. | Workshop opening. Review the header, door fittings and reflected silhouette along the [walk routes](../modes/pier-07/docs/SCENE.md). |
| [Sublevel Five](visual-targets/frames/transfer.webp) | Zombies in SALVO, four sectors, purchasable gates and repairable barricades | Inland 4. Intake through laboratory and generator hall to crypt. Repeat with power off and on. Check wet tile, corroded doors and practical lights. | Test board loss, repair and retry first. Structural tests must preserve gate purchases and wave progression. |

## Repeatable sign-off

All active districts use Three.js r187 and WebGL 2. All eight Classic maps use the 60 Hz WebAssembly simulation. Sublevel Five has its own loop in Zombies. Keep measurements from the developer patrol separate from Classic gameplay. Record the build hash, active renderer and settings for each run. Historical frames retain the renderer and lighting of their original builds.

- [ ] **Room dressing on every map.** Inspect each floor from its entrance and from the opposite corner. Trace fixtures back to a plausible source. Check the furniture and personal items against the room's purpose and era. Check wear paths, contact shadows, moisture and debris below the damaged surface. Repeat after breakage and reset. Verify that footstep sounds follow the remaining surface and that landings and windows stay clear.

- [ ] **Art and routes.** Lock build, seed, weather, lens, tier and eye height. Compare the reference view, a full turn, opposing approaches, every exterior edge, interior corner, landing and perimeter route. Pair wide views with close material crops. Give every quiet wall and work area a plausible use. Keep routes and silhouettes clear.
- [ ] **Interrupted life.** At each location, record an ordinary task, the event that interrupted it and the traces left behind. Check entrances, upper rooms, alleys and map edges from both directions. Use local print, graffiti, displaced stock, clutter, abandoned equipment, barricades or damage where the site supports them. Smoke, fire, animals and insects need a credible source and scale. Check shadows, wet contact, wind and sound, then test the same area after damage. Keep shelter directions legible and never suggest solid cover, a usable opening or a pickup where gameplay has none.
- [ ] **Access.** Log every entrance and playable storey. Walk and sprint in, take stairs or the designated ladder to each level and return. Require zero stuck turns, forced jumps, head collisions or invisible barriers. Check each transparent pane from both sides for visibility and hit registration, with a solid wall control. Respect mode locks.
- [ ] **Surface and light.** Compare scale, roughness, edge wear, contact shadows, bounce, foliage volume and moving fabric at rest and in motion. Check bright-to-dark transitions, wet reflections, shadow leaks, popping and floating props. Use ordinary world lighting throughout. Reject background plates and scenes that need a flashlight to read.
- [ ] **Lighting and assets.** Check seeded placement against collision, including debris and batched props. Inspect original texture provenance, micro-normals, wetness and roughness up close. For baked districts, match scene hashes, 768 samples and five diffuse bounces to the [offline lighting pipeline](visual-targets/README.md). Check irradiance, directional probes and sun shadows across thresholds. Inspect ambient occlusion, volumetrics, planar reflections, temporal trails, exposure, bloom, grading and optional HDR wherever implemented.
- [ ] **Live match.** Repeat with players, HUD and sound. Check head motion, subtle inertia, lens effects and reduced motion while sprinting and stopping. Verify spawns, objectives, crossing times, room audio and resets in each supported mode. Record player and bot access separately. Keep local, replay and dedicated-host results separate.
- [ ] **Performance and delivery.** Record three warm runs on the same Apple Silicon device and browser. Report model, resolution, tier, frame interval percentiles, draw calls and peak memory where available. Target 1080p p95 at or below 16.67 ms. Measure native 3840 × 2160 separately. Keep a 20-second native 4K gameplay take separate from timing evidence.

## Destruction benchmark

Use each district’s own materials and architecture as the reference for its damaged state. The viewer includes the main camera during the fall and after settlement. The capture logs identify all 18 source frames per district. The other seven locations still need their own collapse studies.

| District | Art targets and camera positions | Recorded evidence |
| --- | --- | --- |
| Vellara Old Town | [Street and room study](visual-targets/vellara-study.png) · [Skyline and shop study](visual-targets/vellara-horizon.png) · [Camera positions](visual-targets/vellara-views.json) · [Collapse target](visual-targets/vellara-collapse.png) | [Market Street log](visual-targets/vellara-collapse.json) · [Fall](visual-targets/frames/vellara-fall.webp) · [Settled cover](visual-targets/frames/vellara-settled.webp) |
| Ferro Yard | [Yard and workshop study](visual-targets/ferro-study.png) · [Camera positions](visual-targets/ferro-views.json) · [Collapse target](visual-targets/ferro-collapse.png) | [Workshop log](visual-targets/ferro-collapse.json) · [Fall](visual-targets/frames/ferro-fall.webp) · [Settled cover](visual-targets/frames/ferro-settled.webp) |

1. Capture **front, side and reverse** at player height for **intact, release, fall, impact, settled and reset**. Require 18 matched frames per case on the same simulation ticks. Add a sheltered interior and an accessible upper view wherever available. Record one uninterrupted gameplay clip with audio.
2. Check partial damage before full support loss. Require zero airborne disconnected pieces after settling, zero detached trim left hanging and zero damage to the untouched control building. Verify broken edges show the right material, thickness and texture scale. Reject generic block fragments, stale shadows, ghost glass or persistent dust.
3. Compare exposed contact with shelter under an intact floor. Verify impact timing, directional sound, settling, traversable gaps and real obstruction by remaining cover. Clear the pile and retest movement. Require matching event digests across repeated input runs and zero residual debris after restart.
4. Compare fixture strain, the first landing and the last settling sounds with [the captured event ticks](visual-targets/README.md#record-a-structural-review). Reject a second removal of the same visual owner, audible cracks during a seek, remaining camera motion after a restart or camera compression with reduced motion enabled.

The [scripted scenarios](../tools/check_collapse.js) remove ground-level wall supports and sample release, fall, impact and settlement at ticks 5, 26, 45 and 378. For these two cases the release queue must contain supported-looking, still solid pieces at tick 5 and be empty from tick 26 onward. Each run also records the intact building and a restart. Inspect the PNGs and the `collapse` records in each run’s `environments.json`.

- **Old Town.** West Market Street shop 16 loses support. West Little Square house 14 must remain intact. Inspect lime plaster, curved roof tiles, timber edges, glass, hanging fabrics and the loss of fixture light on entry tiles. Repeat manually in rain and check that an intact upper floor shelters the room below. Static probes stay baked.
- **Ferro Yard.** West dock workshop 10 loses support. Workshop 11 must remain intact. Inspect folds in metal siding, ground deposits, deck illumination and the shadow change as the roof opens.

## Reproduce

Use the repository root and a freshly bundled `index.html`. See [capture prerequisites](visual-targets/README.md) and the [waterfront pipeline](../modes/pier-07/README.md). Keep each run in a new directory.

For Pier 07, run the Classic layout and browser checks first. Visually review a local match in **Multiplayer → Standard → Custom match → Pier 07**. The final group of commands below uses the original patrol and scene tools to capture the reference headings.

```sh
python3 tools/map_review.py --check
python3 tools/map_review.py --standalone /tmp/map-review.html
python3 tools/test_map_review.py
node tools/test_pier_layout.cjs
python3 tools/test_pier_launch.py --entry index.html --out /tmp/pier-classic
node tools/test_layouts.cjs /tmp/layouts.json
node tools/test_storeys.cjs /tmp/routes.json
node tools/test_windows.cjs /tmp/windows.json
node tools/test_cloth.cjs
python3 tools/test_district_benchmark.py
node tools/test_vellara_glaze.cjs
node tools/test_vellara_steps.cjs
node tools/test_vellara_fronts.cjs
node tools/test_vellara_horizon.cjs
node tools/test_vellara_cover.cjs
node tools/test_vellara_skies.cjs
node tools/test_vellara_bays.cjs
node tools/test_vellara_shelves.cjs
node tools/test_vellara_layouts.cjs
node tools/test_vellara_cloth.cjs
node tools/test_shelter.cjs
node tools/test_studio.cjs
node tools/test_vellara_trees.cjs
node tools/test_support.cjs
node tools/test_crush.cjs
node tools/test_fracture_skin.cjs
node tools/test_collapse.cjs
node tools/test_vellara_collapse.cjs
for district in vellara ferro
do
  python3 tools/test_environments.py index.html --map "$district" --tier 3 --coverage --breakables --portals --out "/tmp/$district-eyes"
  python3 tools/angle_review.py "/tmp/$district-eyes" "/tmp/$district-eyes.html"
  python3 tools/district_review.py --capture "$district" --out "/tmp/$district-study" --entry index.html
  python3 tools/test_environments.py index.html --map "$district" --tier 3 --collapse --out "/tmp/$district-collapse"
  python3 tools/collapse_review.py "/tmp/$district-collapse" "/tmp/$district-collapse.html"
done
python3 tools/test_debris_feedback.py index.html --map ferro --out /tmp/ferro-feedback
python3 tools/test_debris_feedback.py index.html --map vellara --out /tmp/vellara-feedback
python3 tools/test_sublevel_environment.py --width 1920 --fov 60 --play --out /tmp/sublevel
(
  cd modes/pier-07
  bash tools/check.sh
  python3 tools/stills.py --turns /tmp/pier-headings
  python3 tools/review.py --turns /tmp/pier-headings /tmp/pier-review.html
)
```

For `kessa`, `harra`, `kestrel`, `qarat` and `varn`, repeat the coverage command without `--portals` and use a separate output path for each. Repeat Sublevel with `--power` and `--touch`. Archive the build hash, target, camera list, captures, test reports and reviewer decision together. Reopen the affected rows whenever geometry, lighting or collision changes.
