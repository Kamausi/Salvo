# SALVO

**Unreleased · Browser FPS · WebGL 2**

[Get the latest build and source](https://github.com/Kamausi/Salvo/archive/refs/heads/main.zip) · [Play](#play) · [Maps](#maps) · [Modes](#modes) · [Build and test](#build-and-test) · [Server](#local-multiplayer) · [Credits](#credits-and-licences)

![Vellara Old Town in Classic, looking past the fountain toward the clock tower](docs/visual-targets/frames/vellara-walk-piazza.webp)

SALVO has **one game entry point**. Classic covers eight maps, from the stalls of Vellara to the truck yards of Ferro and the banks of the Varn. **Vellara Old Town and Pier 07 are two playable parts of the same city.** Sublevel Five opens from Survival and runs its own Zombies simulation.

The image above is an in-engine view from the Old Town walk. [See the other locations and compare the game with the original visual targets](docs/visual-targets/README.md).

## Play

1. Download and extract the [main branch ZIP](https://github.com/Kamausi/Salvo/archive/refs/heads/main.zip). Open the top-level **`index.html`** in a browser with WebGL 2 and hardware acceleration. You can play locally without an account or an install.
2. Press a button to enter. Choose **Multiplayer → Standard → Custom match**. Expand the custom controls if they are folded. Select **Team deathmatch**, choose a map, then **Deploy locally**.
3. For the square, select **Vellara**. For the waterfront, select **Pier 07**. To play Zombies, choose **Survival → Zombies → Start Zombies**.

For a local web address, run this from the extracted folder. Keep the terminal open and visit [SALVO on port 8931](http://127.0.0.1:8931/).

```sh
python3 -m http.server 8931 --bind 127.0.0.1
```

Use the same browser profile and address between sessions to keep local saves together. A file, `localhost` and `127.0.0.1` can each use different storage. **Settings → Cloud save** provides optional manual upload, download and undo through [your own Supabase project](SUPABASE.md). It excludes replays and account tokens. Save important Theater recordings separately.

[Download the smaller game artifact from a successful main build](https://github.com/Kamausi/Salvo/actions/workflows/webpack.yml). Select **SALVO-offline** at the bottom of a run. GitHub may require sign-in. Artifacts expire after 14 days.

### Controls

| Action | Default keyboard and mouse |
| --- | --- |
| Move, look, sprint | **WASD**, mouse, **Shift** |
| Jump or mantle | **Space** |
| Crouch or slide while sprinting | **C** |
| Go prone or dive while sprinting | **Z** |
| Interact, use a station or rebuild in Zombies | Hold **F** at a prompt |
| Select a menu tab, go back, pause | **Q / E**, **Esc** |
| Theater | **Space** pauses, arrows seek or change speed, **C** changes camera, **Tab** cycles players |

Check **Settings → Controls** for the complete bindings. On a phone, use landscape orientation. Drag on the left to move and the right to look. Push the stick to its edge to sprint. See [controller presets and curves](CONTROLLER-SETTINGS.md), [dialog navigation](DIALOG-NAVIGATION.md), [HUD layouts](HUD-LAYOUTS.md), [damage feedback](DAMAGE-FEEDBACK.md) and [sound captions](SOUND-CAPTIONS.md).

## Maps

| Classic map | Route to try | Current scope |
| --- | --- | --- |
| [Vellara · Old Town](docs/old-town-guide.md) | Go from the fountain to the fruit counter, then upstairs to the abandoned bedroom. | 22 buildings, 42 street entrances, 22 upper floors and 28 breakable panes. Rain and structural damage in local play. |
| [Vellara · Pier 07](#vellara-waterfront--pier-07) | Enter the workshop, cross the quay and look back from the warehouse. | Two interiors, 92 solid shapes and a connected waterfront route. Local Classic modes with fixed architecture. |
| [Ferro Yard](docs/visual-targets/frames/ferro.webp) | Follow the dispatch clock past the raised shutters into the records landing. | Eight buildings, 16 street entrances, eight upper floors and 60 glazed openings. Rain and local structural damage. |
| [Kessa Ridge](docs/visual-targets/frames/kessa.webp) | Cross the snow from the lodge to the rear cabin. | Small map. Survey covers 10 buildings and 20 doors. |
| [Harra Wells](docs/visual-targets/frames/harra.webp) | Follow the striped shade cloth through the produce stalls. | Small map. Survey covers 18 buildings and 32 doors. |
| [Kestrel Valley](docs/visual-targets/frames/kestrel.webp) | Trace the farm track past the vines and limewashed walls. | Large map with rain. Survey covers 23 buildings and 46 doors. |
| [Qarat Basin](docs/visual-targets/frames/qarat.webp) | Leave the low scrub for the shade of the date grove. | Large map. Survey covers 24 buildings and 48 doors. |
| [Varn Crossing](docs/visual-targets/frames/varn.webp) | Follow the bank from the waterwheel to the arch. | Large map with rain. Survey covers 18 buildings and 36 doors. |

A survey counts buildings and doors. Full interior access and upper-floor traversal still need review on the five surveyed maps. [Access routes](docs/vertical-access.md) and the [map-by-map review](docs/map-reviews.md) distinguish measured coverage from remaining work. The [Sublevel Five transfer hall](docs/visual-targets/frames/transfer.webp) is the separate Zombies location.

| Vellara waterfront | Ferro Yard | Sublevel Five |
| --- | --- | --- |
| ![Pier 07 workshop and harbor](modes/pier-07/docs/stills/entry.jpg) | ![Ferro dispatch clock](docs/visual-targets/frames/ferro.webp) | ![Sublevel Five transfer hall](docs/visual-targets/frames/transfer.webp) |

### Vellara waterfront · Pier 07

Open **Multiplayer → Standard → Custom match** and pick a compatible mode. The quay supports **Team deathmatch, Free-for-all, Kill Confirmed, Gun Game, One in the Chamber, Sharpshooter, Contagion, Standoff and Oddball** locally. Select another district for large-map objectives, online matches or Holdout.

Classic supplies the lobby, simulation, actors, controls, HUD and Theater. The [waterfront scene](modes/pier-07/src/world.mjs) supplies the buildings, surfaces, lighting and collision geometry. [Deployment checks](tools/test_pier_layout.cjs) verify route connectivity and respawns. Pier uses the small-map grid with its own boundaries and placement logic. Its [rendering and capture tools](modes/pier-07/) retain a six-person patrol as a developer reference.

## Modes

The Classic simulation has **27 rule sets**. The Standard menu exposes 23. Holdout, Battle Royale and the two Extraction contracts account for the other four. The game filters the maps by mode.

| Where | What you can play |
| --- | --- |
| Multiplayer · Standard | Team deathmatch, Free-for-all, Kill Confirmed, Domination, Hardpoint, Search & Destroy, Capture the Flag, Siege, Oddball, Headquarters, Payload, Control and Demolition |
| Standard · Party and squad | Gun Game, One in the Chamber, Sharpshooter, Contagion, Standoff, Guardian, Dodgeball and Gridiron |
| Standard · Large maps | Conquest and Breakthrough on Kestrel Valley, Qarat Basin and Varn Crossing |
| Multiplayer · Competitive | 4v4 Hardpoint, Domination and Search & Destroy. Requires compatible ranked services. |
| Survival · Holdout | One to four defenders, 10 or 20 waves or endless play. Spend station credits and coordinate [roles](HOLDOUT-ROLES.md) and [fortifications](HOLDOUT-FORTIFICATIONS.md). |
| Survival · Zombies | [Sublevel Five](SUBLEVEL-FIVE.md), solo, local round records. Zombies has its own audio and controls, with no ranked progress or Theater playback. |
| Battle Royale | Solo, 8, 16 or 32 participants, one life and a shrinking perimeter. |
| Extraction | [Intel Raid](EXPEDITIONS.md) and [Relay Assault](SALTLINE-INTEGRATION.md) on the three large maps. Complete the objective and get the squad out. Both support one to four operators. |

Training and Practice leave progression untouched. Career records, challenge history and daily and weekly objectives are covered in the [feature guides](#documentation). Matchmaking, party features, direct messages and leaderboards depend on the services available to the client.

## Walk Old Town with a body camera

[Build the offline walk](#build-and-test) or use the camera review artifact. Start in the clock room. Look down at the woven runner, follow the brass gear train up, then turn toward the tide chart. The walk uses the same district and movement simulation with clear weather, a stopped match clock and isolated storage.

Use **WASD**, **Shift** and the mouse or arrows. **M** toggles a steady camera. **Esc** pauses. Jump to the **4** fountain, **5** bedroom, **7** tailor, **8** fruit counter or **9** opposite arcade. [The illustrated guide](docs/old-town-guide.md) has all seventeen shortcuts, before-and-after views, shop windows, upper rooms, gate streets and landmarks.

### Follow the morning deliveries

![The wine shop, fruit market and bread trough from the Old Town renderer](docs/visual-targets/frames/vellara-deliveries.webp)

| Walk key | What to look for |
| --- | --- |
| **J** | Walk up to the wine bench. Look for the tower and sailboat labels, the folded newspaper clipping and the two corks. Across town, the other shop kept a different photograph from the same issue. |
| **K** | Step around the pear crate. The fruit rests in layers over a sheet of *La Voce di Vellara*. Its two pictures come from [real newspaper archives](art/vellara/press/README.md). |
| **L** | Follow the folded cloth to the end of the low bread trough. Turn back toward the daylight at the bakery entrance. |
| **0** | Look for white butterflies settling on sage in the square. Walk around the tree bed to see the ferns behind the stone lip. |

[See the route in clear weather and rain](docs/old-town-deliveries.md). In a rainy Classic match, follow water from the copper outlets to the ripples in the paving. The standalone walk stays dry.

### Around the district

**Walk back to the stairs.** Look above the rail for the stopped clock on West Wine Street or the striped hand towels in the East Well Street house. The [upstairs gallery](docs/vertical-access.md#the-view-back-to-the-stairs) covers all 18 bedrooms, the stairs and both towers.

**Press F for [La Fonte on Well Street](docs/old-town-la-fonte.md).** Two water shops have hand-painted pitchers, hanging cups and striped linen under the windows. Look into a spout, then turn toward the stairs and fountain. Along the street, the bookshop, bakery and produce displays now keep their goods clear of brackets and crate rails.

**Press 7 for [Tanners’ Lane](docs/old-town-tanners.md).** Step up to the handwheel and follow the thread down to the cloth. Look above the counter for the sketch, tissue patterns and pinned swatch. Cross the square to compare the fabrics and window light in the other shop.

**Press H for [East Bakers’ Row](docs/old-town-bakery.md).** Walk toward the staircase for about three seconds. Turn right to inspect the loaves cooling above the flour sacks.

**Press G to look down [West Gate street](docs/old-town-guide.md#along-the-gate-streets).** Compare the same view in sun and rain. Shuttered attic windows now rise above the lower roofs. Follow the cobbles indoors to compare worn limewash, stairs and woven floors. The [texture review](docs/visual-targets/README.md) checks the actual WebGL uploads, including the joins in the painted ceramics.

**Press B in the walk to visit the East Little Square bookshop.** Step behind the green lamp, look down at the account book and turn toward the Piazzetta. The district includes [twelve repeatable views of the shop](docs/old-town-bookseller.md), [55 surface textures and six pottery maps](docs/old-town-textures.md) and [lighting bakes for three stages of roof and floor damage](docs/old-town-daylight.md).

[Shopfronts at eye height](docs/old-town-joinery.md) covers all 60 folded panels. Walk up to the ring pull and look for the screw slots and the shadow over the stepped moulding. Compare the broken plaster beside the notice with the stone underneath. Inside, watch the sunlight cross the green glass inlays. Grit catches in chipped joints near the doors. The leaves beside the jamb cast individual shadows from their curled tips. The [photographs and concept](docs/old-town-joinery.md#concept-and-photographic-references) are study references. All pictures in the table below are game captures.

| At the bookshop | At the threshold |
| --- | --- |
| ![Olive doors and the bookshop entrance](docs/visual-targets/frames/vellara-joinery-piazzetta.webp) | ![Light on the clay and glass floor seen from outside](docs/visual-targets/frames/vellara-joinery-sunlight.webp) |
| ![Display case, account desk and stairs](docs/visual-targets/frames/vellara-book-entry.webp) | ![Two open exits, stair parcels and tiled floor](docs/visual-targets/frames/vellara-book-return.webp) |

[See the two 20-second 4K walks and how they were recorded](docs/old-town-capture.md). Daylight goes from West Gate to La Fonte, the bookshop, the bakery and Fountain Square. The original walk visits an upstairs bedroom and the inside of the clock tower. Each uses actual movement in a single-player exploration build.

The [morning deliveries recording route](docs/old-town-capture.md#morning-deliveries) links the tree bed, market, bakery, wine shop and square in five four-second takes.

### Structural damage in Old Town and Ferro Yard

In a new local match, a roof can fail when a building loses support. Falling sections can injure or kill an exposed player. A surviving floor can shield the room below. Watch for **Ceiling cracking** and **Ceiling falling · Move**. A sudden failure can skip the first warning.

Larger piles obstruct routes and sightlines until cleared. Low piles can be climbed. Dust and small fragments are cosmetic. Starting a new match restores the district. [Compare six stages of the collapse](docs/environment-checks.md#structural-damage-in-old-town-and-ferro-yard) and see [how the room brightens after a roof falls](docs/old-town-daylight.md).


## Local multiplayer

Two browser profiles on one Linux computer can play a guest match together. The [Rust directory](services/) starts a [C++ server](server/) for each room. The server simulates 60 ticks per second and sends 20 snapshots per second. Bots fill open seats. Guest play is unranked and uses loopback.

Install GCC/G++, GNU Make, Python 3, patch, WABT with its wasm2c runtime and a current stable Rust toolchain with Cargo. Ubuntu 24.04 and Debian 13 WABT packages have been tested. The first build downloads the Rust crates pinned in [Cargo.lock](services/Cargo.lock).

```sh
# From the repository root, with Rust installed
sudo apt-get install build-essential python3 patch wabt
make
./services/target/debug/salvo-services
```

In a second terminal run `make serve`. Open [Classic](http://127.0.0.1:8931/) in both profiles. Use **Multiplayer → Standard** and stay signed out. Check **Online → Servers → Services** points to `http://127.0.0.1:8080`. On a small screen, expand **Online & friends** first. Pick Team Deathmatch, press **Find match** in one window and **Browse servers → Join** in the other. To play privately choose **Host private**, then enter the code in the second window. Use Ctrl+C to close each process when finished.

| Feature | Guest host |
| --- | --- |
| Maps | Original geometry of Vellara, Ferro Yard, Kessa Ridge, Harra Wells, Kestrel Valley, Qarat Basin and Varn Crossing. The local interiors, collapse layouts and Pier 07 stay in local play. |
| Modes | IDs 0–15, including Holdout. The directory rejects unsupported modes. Choose local play for later modes. |
| Rooms | Public and private, reconnect, live seat counts and a local server browser. [Direct connections and host options](server/README.md) also work without the directory. |
| Replays | Public, unscripted rounds can be checked in Theater. Private and scripted sessions keep recordings off the public endpoint. |
| Private rules | Pick one of the [ten original v52 presets](services/README.md#private-modifiers) before **Host private**. Code entry joins the same rules. Guest Career records end with the match. |
| Boundaries | Accounts, ranked queues, social services, persistent progression and public hosting are outside this guest implementation. The optional Supabase save feature runs separately. |

### Recover an older match

Go to **Career → Theater → Recover v52 replay** and choose an original v52 recording. Classic works offline. It checks the match against the bundled [original simulation](versions/salvo-v52/sim.wasm) in a worker and opens the verified result in Theater. Use **Save file** to keep a separate copy and **Open replay file** to watch it again. The last match and original recording stay intact.

For the [command-line converter](tools/recover_replay.cjs), run `node tools/recover_replay.cjs original.json recovered.json`. The destination must be new. Both paths accept supported unscripted v52 local and server logs up to 96 MiB. The conversion removes player names, keeps match events and samples motion at 10 Hz. If a checksum differs, conversion stops. Keep the original log for any later recovery attempt.

## Salvo v52 source

The [source import](https://github.com/Kamausi/Salvo/commit/2d720b52bddda82d38d1d0ae258fd33b07ae5629) preserved all 126 original files. The build reads them in place. The top-level `index.html` is the game to play.

- [The original match host](versions/salvo-v52/server/match_server.cpp), QuickJS, Salvo Script and sample definitions feed [the Classic server build](server/build.sh). The [port](server/classic.patch) applies in the build directory. [Rust matchmaking](services/src/main.rs) imports the original [process manager](versions/salvo-v52/services/src/orchestrator.rs).
- [The original simulation](versions/salvo-v52/sim.cpp) compiles into a [layout reader](tools/source_layout.cpp). `make check-source` compares it with both WebAssembly modules across 101 map and mode combinations. Classic keeps the original collision rows and adds four structures in Holdout.
- The original module exposes 96 functions. The current simulation exposes 123 and produces different replay results. The browser and server therefore use **one [Classic simulation](src/assets/sim.wasm)**. [WABT](https://github.com/WebAssembly/wabt) translates that exact module to C for the host. The build checks the required signatures and the guest directory verifies the simulation hash before advertising a server.
- The [asset and compatibility tests](tools/review_v52.mjs) also check the original map and mode IDs, 20 character records, 124 equipment records, 11 vehicle records, four skies and three GLB files. See the [compatibility review](docs/v52-compatibility.md) for evidence, limitations and replay handling.

The matching revision 111 C++ simulation source, full account backend, deployment recipes and some original art masters are still missing from the repository. [The import inventory](FRONT-END-VERIFICATION.json) identifies the files recovered from that package. The [original tree](versions/salvo-v52/) remains available for its source, tests and notices. If inspecting its historic client, use an isolated browser profile because it shares storage keys with Classic.

## Build and test

For offline play, Python 3.12 and a checkout with the committed assets suffice to rebuild the game. No npm install is required. Run from the repository root.

```sh
python3 tools/bundle.py
python3 tools/bundle.py --check
python3 tools/offline.py
```

The [bundler](tools/bundle.py) expands `@@SALVO_INCLUDE:path@@`, `@@SALVO_ASSET:path@@` and `@@SALVO_JSON_HTML:path@@`, inserts the simulation digest and packs the waterfront scene. It writes the root game and a copy of the embedded Zombies document for development. Commit both outputs with their source changes. The [offline package](tools/offline.py) contains one game page, credits and notices. Its default output is `dist/SALVO-Classic.zip`. The [import tool](tools/unbundle.py) is for inspecting a source package in a separate directory. Running it over the working tree can replace local changes.

| Command | Purpose |
| --- | --- |
| `make game`, `make package`, `make serve` | Rebuild the HTML, check and package it, or serve the checkout on loopback. |
| `make check` | Check the bundle, Three.js, simulation identity, Pier routes, actors, replay and environment geometry. Requires Node 22 or newer. |
| `make check-source` | Compile the recovered C++ layout code and compare maps, rosters, objectives, assets and simulation traces. Requires G++ and Node 22 or newer. |
| `make check-native` | Build server and directory, run the source comparison, exercise real guests and verify child processes stop. |
| `SALVO_ALL_MODES=1 SALVO_FULL_MATCH=1 make check-all` | Include all 16 guest modes, a timed 3,600-tick round, 120 replay checkpoints and the next round. |
| `make walk` | Build the camera-only review and check all seventeen Old Town destinations. |
| `python3 tools/studio/cartwheel/exhibit.py dist/Wheelwright.zip` | Inspect the [editable market cartwheel](tools/studio/cartwheel/README.md) in an offline viewer. Compare the stock 12 spokes with three variants and download the GLB or Python model. |
| `python3 tools/test_pier_launch.py --out dist/pier-check` | Exercise the Classic selector, 4v4 match, replay and switch back to Old Town. Requires Playwright and Chromium. |
| `python3 services/test_browser.py` | After `make online`, check the lobby, guest API and live snapshots in Chromium. |

[Continuous checks](.github/workflows/checks.yml) cover maps, content, lighting, damage, synchronization and optional database policies. [Waterfront tests](.github/workflows/node.js.yml) also exercise the scene libraries on Node 22 and 24. [Old Town review](.github/workflows/old-town-walk.yml) handles camera captures. [Recording the 4K walk](docs/old-town-capture.md) describes the five shots, simulation timestamps and how to reconstruct the soundtrack.

### Rendering, environments and performance

- **Browser.** [Three.js r187](src/vendor/) supplies WebGL 2, the scene, camera and GPU resources. Classic builds maps from the simulation and [environment modules](src/environment/). The [Pier adapter](src/environment/quay/classic.js) uses Classic’s canvas and frame loop. Its [packing step](tools/studio/pier_classic.py) reuses the waterfront geometry, GLSL, material layers and baked lighting.
- **Lighting.** The [C++ tracer](modes/pier-07/tools/bake.cpp) builds a BVH for offline indirect illumination. [Old Town daylight](docs/old-town-daylight.md) uses 768 samples and five bounces for intact and damaged receivers. Local shadows, reflections and weather vary by map and graphics setting. The [environment checks](docs/environment-checks.md) describe what was measured.
- **Art.** [Asset tools](tools/studio/) prepare reusable materials, props, foliage and baked detail. The [Old Town guide](docs/old-town-guide.md) shows the in-game results. The [bookshop lamp](tools/studio/ledger-lamp/) has a measured footprint, an articulated source and a [clearance drawing](tools/studio/ledger-lamp/CAD.md).
- **Review.** Compare real browser views with the [visual targets](docs/visual-targets/README.md) at entrances, interiors, upper floors, close range and on the return route. [Compare 29 Old Town locations in sunshine and rain](docs/visual-targets/README.md#compare-dry-streets-with-rain) from matching player cameras. The [review viewer](docs/visual-targets/review.html) records outstanding checks. Capturing a 3840 × 2160 frame verifies resolution. The 60 FPS goal at 1080p on Apple Silicon still needs on-device measurement. Texture and geometry budgets vary by asset.

## Documentation

| Area | Docs |
| --- | --- |
| Front end and menus | [FRONT-END](FRONT-END.md), [DIALOG-NAVIGATION](DIALOG-NAVIGATION.md), [HUD-LAYOUTS](HUD-LAYOUTS.md), [CONTROLLER-SETTINGS](CONTROLLER-SETTINGS.md), [DAMAGE-FEEDBACK](DAMAGE-FEEDBACK.md), [SOUND-CAPTIONS](SOUND-CAPTIONS.md) |
| Loadouts and appearance | [CLASS-COMPARISON](CLASS-COMPARISON.md), [WEAPON-COMPARISON](WEAPON-COMPARISON.md), [OPERATOR-APPEARANCE](OPERATOR-APPEARANCE.md) |
| Progression and records | [CAREER-RECORDS](CAREER-RECORDS.md), [DAILY-CHALLENGES](DAILY-CHALLENGES.md), [WEEKLY-CHALLENGES](WEEKLY-CHALLENGES.md), [PRACTICE-PROGRESSION](PRACTICE-PROGRESSION.md), [LEADERBOARD](LEADERBOARD.md), [RANKED-HISTORY](RANKED-HISTORY.md) |
| Multiplayer modes | [VERSUS-MODES](VERSUS-MODES.md) (Guardian, Dodgeball, Gridiron), [OBJECTIVE-ROUNDS](OBJECTIVE-ROUNDS.md) (Control, Demolition), [COMBAT-CONTRIBUTIONS](COMBAT-CONTRIBUTIONS.md) (active reload, contributions), [COVER-LOCOMOTION](COVER-LOCOMOTION.md), [TEAM-SURVIVAL](TEAM-SURVIVAL.md) (downs and revives) |
| Holdout | [HOLDOUT](HOLDOUT.md), [HOLDOUT-ROLES](HOLDOUT-ROLES.md), [HOLDOUT-FORTIFICATIONS](HOLDOUT-FORTIFICATIONS.md) |
| Zombies | [SUBLEVEL-FIVE](SUBLEVEL-FIVE.md), [ZOMBIES-RECORDS](ZOMBIES-RECORDS.md), [ZOMBIES-AUDIO](ZOMBIES-AUDIO.md), [ZOMBIES-OCCLUSION](ZOMBIES-OCCLUSION.md) |
| Battle Royale and Extraction | [EXPEDITIONS](EXPEDITIONS.md), [SALTLINE-INTEGRATION](SALTLINE-INTEGRATION.md) (Relay Assault, attack coordination, debrief, coverage map in `SALTLINE-COVERAGE.json`) |
| Social | [FRIEND-PRESENCE](FRIEND-PRESENCE.md), [DIRECT-MESSAGES](DIRECT-MESSAGES.md) |
| Theater | [THEATER-OBSERVER](THEATER-OBSERVER.md), [THEATER-DIRECTOR](THEATER-DIRECTOR.md) |
| Rendering, audio and runtime | [RENDER-EFFECTS](RENDER-EFFECTS.md), [ACOUSTIC-SCENE](ACOUSTIC-SCENE.md), [SURVIVAL-RENDERING](SURVIVAL-RENDERING.md), [WORLD-AUDIO](WORLD-AUDIO.md), [RUNTIME-BOUNDARIES](RUNTIME-BOUNDARIES.md) (timing, prediction, Unreal migration notes) |
| Planning and hosting | [CURRENT-BACKLOG](CURRENT-BACKLOG.md), [AAA-QUALITY](AAA-QUALITY.md) (quality programme), [PLAYFAB](PLAYFAB.md) (online deployment), [SUPABASE](SUPABASE.md) (cloud saves) |
| Research | [COMPETITOR-UI-RESEARCH](COMPETITOR-UI-RESEARCH.md), [COMPETITOR-COVERAGE-EXPANSION](COMPETITOR-COVERAGE-EXPANSION.md) |
These documents span several development snapshots. Check the [build inventory](FRONT-END-VERIFICATION.json) and current source when a feature guide differs from the game. Controller profiles, controller haptics, challenge history and results layout are referenced by older notes but were absent from the supplied documentation.

## Open work

- Test mode balance with human players, especially Gridiron scoring, and validate controllers, haptics and performance on real devices.
- Finish the outstanding [Saltline coverage](SALTLINE-COVERAGE.json), controller axis mapping, cover transitions and bot routes.
- Check the remaining interiors, traversal, outdoor detail and weather from both directions at eye height. Measure frame times and memory under load.
- Sublevel Five still needs the missing companion artwork. Co-op and Theater support remain open.
- Verify source rights, online security, service compatibility and long-session stability before any public launch.

## Credits and licences

[**Full credits, provenance, modifications and licence terms**](docs/credits.md) · [Licence files](licenses/) · [Project history](https://github.com/Kamausi/Salvo/commits/main/)

The project history records **Kamausi, Blake Harris and Claude** as Git authors. SALVO also relies on contributions from the following creators and projects.

| Contribution | Credit |
| --- | --- |
| Environment art | [Poly Haven](https://polyhaven.com/) artists, CC0. See [Ferro models](src/assets/props/ferro/CREDITS.txt), [common surfaces](src/assets/environment/common/CREDITS.txt), [Riviera](src/assets/environment/riviera/CREDITS.txt), [Campane](src/assets/environment/campane/CREDITS.txt), [Old Town plaster and paving](src/assets/environment/fontana/CREDITS.txt) and [Oasis](src/assets/environment/oasis/CREDITS.txt). |
| Adapted wood and icons | Logs adapted from the [Stylized Wood Pack](https://sketchfab.com/3d-models/stylized-wood-pack-4859a76994cc49e2ba451d204e24574d) by **Pasindu.Anjana**, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Recolored paths from [Game Icons](https://game-icons.net/) by **Lorc, Delapouite and contributors**, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). |
| Posters, models and type | Enrico Lionne and Achille Lucien Mauzan, [Vellara prints and records](licenses/Vellara-Prints.json). MakeHuman contributors. [Big Shoulders Display, Chivo and JetBrains Mono](licenses/fonts/), SIL OFL 1.1. |
| Rendering and dynamics | [Three.js contributors](licenses/THREE_LICENSE.txt), [Dimforge Rapier 3D](licenses/Rapier-LICENSE), [meshoptimizer](licenses/meshoptimizer-LICENSE.md) and [gokayfem’s Shader Skills](licenses/Shader-Skills.txt). |
| Code and sound | [mshumer’s Claude-of-Duty](licenses/Claude-of-Duty-PROVENANCE.json) and [BenDBSS’s Riposte](licenses/Riposte-UPSTREAM-NOTICE.md). See also the [Sublevel Five record](licenses/Sublevel-Five-PROVENANCE.json). |
| Authoring | Princeton’s Infinigen, WeedsJS, DetailKit, MCP for Blender, Construct and OmniCAD. The [tool register](docs/credits.md#asset-and-production-tools) separates bundled work from offline tools and experiments. |
| Match host | QuickJS by Fabrice Bellard and Charlie Gordon, [WABT](https://github.com/WebAssembly/wabt) by WebAssembly Community Group participants and the [Rust service dependencies](docs/credits.md#local-multiplayer). |

The repository has **no blanket licence for SALVO**. Keep the individual notices with copies. [Rights and distribution](docs/credits.md#rights-and-distribution) lists the outstanding permissions for supplied art, models and external assets.
