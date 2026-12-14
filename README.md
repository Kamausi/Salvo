# SALVO

SALVO is a browser first-person shooter. It runs as a single offline HTML file built on three.js r128, with a C++/WebAssembly match simulation running at a fixed 60 Hz. Current build: **revision 111, "Relay Assault"** (2026-11-15, replay build `m43ghh`). `manifest.json` fingerprints every file in the shipped package.

## Building access

See [walkable interiors and upper floors](docs/vertical-access.md) for supported districts, local match and replay compatibility, and controller tests.

## Vellara waterfront · Pier 07

[Pier 07](modes/pier-07/README.md) is Vellara’s waterfront district. It uses a separately loaded Three.js r185 scene and an offline infantry match. The old town and waterfront have distinct playable boundaries. It includes an original lightmapped district, two traversable buildings, reproducible source assets, a C++ lighting tool and browser tests. The original Relay Assault package below remains available.

Run `python3 -m http.server 8931 --bind 127.0.0.1` at the repository root, then open [SALVO](http://127.0.0.1:8931/). Choose **Vellara / Pier 07** next to Settings on the main hub. The mode opens as its own document so only one renderer owns input, sound and the canvas. Choose **Main menu** before deploying, while paused, or after a match to return to the hub. You can also open [the waterfront directly](http://127.0.0.1:8931/modes/pier-07/).

To ship both games for offline play, keep the following output folder together. Open `dist/index.html` after extracting the folder.

```sh
python3 tools/bundle.py src dist --pier
python3 tools/bundle.py src dist --pier --check
```

The linked package includes a marker in the main document and a sibling `SALVO-Pier-07.html`. A classic file opened alone keeps the classic menu. To make only the waterfront game, run `python3 modes/pier-07/tools/standalone.py SALVO-Pier-07.html`.

`python3 tools/test_pier_launch.py` checks the hosted menu and the linked exports using Playwright and Chromium. The offline fixture serves the exported documents through Playwright with networking disabled. Pass `--file` to exercise local file navigation when permitted. Use `CHROMIUM` to select the browser executable.

## Environment review

[Compare nine art targets with nine live-engine views](docs/visual-targets/README.md). The selector uses screenshots of the seven Classic maps. The concept images are kept in documentation. The Classic WebGL renderer and native collision layout are preserved. A visual facade does not imply a traversable interior.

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
  vendor/             three.js r128 and its GLTFLoader (MIT)
  modes/sublevel-five/ the Zombies mode: its own document, game.js, zombies.css and three.js build,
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
verification/         recorded verification results from earlier builds (v52 to 2026-11-08)
*.md                  design and mode documentation (see below)
```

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

Commit `src/` changes together with the rebuilt outputs. The project keeps the standalone under a 20,000,000-byte cap. With cloud save it is 19,960,903 bytes, so large additions need room made elsewhere.

`src/` is produced by running `tools/unbundle.py` on a shipped `index.html`, and the split is exact: bundling `src/` straight after an import reproduces both shipped pages. For revision 111 as shipped, `index.html` is SHA-256 `98eee269…60d0`, matching `manifest.json`. The committed `index.html` differs from that only by this repository's cloud save additions. Builds up to 2026-11-08 shipped the game as `Salvo.html`; later packages use `index.html`.

To import a newer player package:

1. Copy its files over the repository, keeping this README.
2. Run `python3 tools/unbundle.py --force`. This replaces `src/` with the new build, so `git diff src/` shows exactly what the build changed.
3. Restore this repository's own additions, which packages don't contain:
   - `git checkout HEAD -- src/cloud-save.js src/supabase-config.js`
   - in `src/index.html`, the `supabase-config.js` and `cloud-save.js` script tags after `game.js`
   - in `src/game.js`, the `['cloud','Cloud save']` settings group

   `git diff src/index.html src/game.js` shows the removed lines.
4. Run `python3 tools/bundle.py`, check the game, and commit.

### What this repository does not contain

Each release is built from a larger source archive. `FRONT-END-VERIFICATION.json` inventories it (368 sources in revision 111). These parts of it were not supplied, so they exist here only in compiled or embedded form, or not at all:

- **Simulation source.** The native code (built with clang) behind `sim.wasm`. The game logic that runs inside the simulation (movement, hit detection, mode rules) can only change by replacing `src/assets/sim.wasm`.
- **Server and services.** `server/match_server`, the Rust `salvo-services` (accounts, matchmaking, ranked, telemetry) and the PlayFab deployment package that [PLAYFAB.md](PLAYFAB.md) describes.
- **The original build pipeline.** `build.sh`, `make.py`, `tools/build_web.py`, the content compiler, the art and font tools, the Docker build recipe and the hosted web/PWA target.
- **The browser and Python test suites.** These are `test_*.py`.
- **Source art.** The original menu PNGs, the `.blend` files and the source glTF/texture files for operators, hands and weapons.

If the full source archive turns up, it should replace this layout as the source of truth.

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

`FRONT-END-VERIFICATION.json` holds the automated results for the current build; `verification/` keeps those of earlier builds.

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

- three.js and GLTFLoader (MIT)
- meshoptimizer (MIT)
- Riposte foley and the Claude-of-Duty light pool (both MIT; see `licenses/`)
- Big Shoulders Display, Chivo and JetBrains Mono (SIL OFL)
- "Stylized Wood Pack" by Pasindu.Anjana (CC BY 4.0, credited in `src/game.js`)

Licence texts and provenance records are in `licenses/` (menu art: `licenses/Menu-Art-PROVENANCE.json`, also kept at `assets/menu/PROVENANCE.json`, where older docs point).
