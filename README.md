# SALVO

SALVO is a browser first-person shooter. It runs as a single offline HTML file built on three.js r128, with a WebAssembly match simulation running at a fixed 60 Hz. Current build: **v52** (2026-11-05). `release-manifest.json` lists the build's hashes.

## Play

Open **`Salvo.html`** in a current Chrome, Edge or Firefox. Use landscape on phones. No network connection is needed.

Press any button to start, then choose a mode:

| Main menu | Sub-modes |
| --- | --- |
| **Multiplayer** | **Standard** (core, tactical, party and large-map playlists, Contagion, Squad elimination: Guardian / Dodgeball, Gridiron) and **Competitive** (ranked; needs the online services) |
| **Survival** | **Zombies** (Sublevel Five, solo) and **Holdout** (1–4 defenders, 10 / 20 / endless waves) |
| **Battle Royale** | One life, solo, 8 / 16 / 32 participants, closing perimeter |
| **Extraction** | 1–4 player PvE intel raid with an extraction hold, no persistent stash |

Holdout controls: near a supply station, hold **F** (controller **X**, touch **Use**) to buy. The **S** station buys support for the streak slots, which keys **4 / 5 / 6** activate.

Online play needs a separately hosted SALVO match server and services, which this repository does not include. Offline, the single console error `ERR_CONNECTION_REFUSED` is the services probe. It is expected.

## Repository layout

```
Salvo.html            the playable build: generated from src/, committed so it can be downloaded and played
src/                  editable source; edit here, then rebuild
  index.html          page shell: HUD and menu markup, with include tokens for styles and scripts
  game.js             the game: renderer, maps, soldiers, weapons, audio, input, modes, front end,
                      online client, theater, post-processing (~11k lines; sections marked "// ----------")
  styles/             base.css (fonts, HUD, menus), front-reference.css (loadout geometry), front-end.css (gate, hubs, lobbies)
  vendor/             three.js r128 and its GLTFLoader (MIT)
  modes/sublevel-five/ the Zombies mode: its own document, game.js, zombies.css and three.js build,
                      embedded into game.js as ZOMBIES_CONTENT at build time
  assets/             binary assets that the build inlines as base64:
    sim.wasm          the compiled match simulation
    char/ guns/ vehicles/ sky/  soldier, weapon, vehicle and sky mesh/texture buffers
    models/           tank hull/turret and the wood pack (glTF binary)
    fonts/ front-art/ the WOFF fonts and the nine menu artworks (WebP)
tools/
  bundle.py           src/ -> Salvo.html  (python3 tools/bundle.py, or --check)
  unbundle.py         Salvo.html -> src/  (one-off import of a shipped build)
  salvo_bundle_format.py  the token format the two share
licenses/             third-party licences and provenance
verification/         recorded verification results from the v52 build
*.md                  design and mode documentation (see below)
```

## Editing and building

```sh
# edit files under src/, then:
python3 tools/bundle.py          # writes Salvo.html and prints its size and SHA-256
python3 tools/bundle.py --check  # fails if Salvo.html no longer matches src/
```

Only Python 3 is needed. The build replaces three kinds of token in `src/`:

- `@@SALVO_INCLUDE:path@@` becomes the contents of that file.
- `@@SALVO_ASSET:path@@` becomes the file's bytes, base64-encoded.
- `@@SALVO_JSON_HTML:path@@` becomes the Zombies document, embedded as JSON.

Commit `src/` changes together with the rebuilt `Salvo.html`.

`src/` was produced by running `tools/unbundle.py` on the v52 `Salvo.html`. Bundling the unmodified `src/` reproduces that file exactly (SHA-256 `3a6b3443…da09`, matching `release-manifest.json`).

### What this repository does not contain

The v52 release was built from a larger source archive, which `release-manifest.json` lists. These parts of it were not supplied, so they exist here only in compiled or embedded form, or not at all:

- **Simulation source.** The native code (built with clang) behind `sim.wasm`. The game logic that runs inside the simulation (movement, hit detection, mode rules) can only change by replacing `src/assets/sim.wasm`.
- **Server and services.** `server/match_server` and the Rust `salvo-services` (accounts, matchmaking, ranked, telemetry).
- **The original build pipeline.** `build.sh`, `make.py`, `tools/build_web.py`, the art and font tools, and the modular web/PWA target (`web/index.html`).
- **The browser and Python test suites.** These are `test_*.py`.
- **Source art.** The original menu PNGs, the `.blend` files and the source glTF/texture files for operators, hands and weapons.

If the full source archive turns up, it should replace this layout as the source of truth.

## Documentation

| File | Covers |
| --- | --- |
| [FRONT-END.md](FRONT-END.md) | Menu navigation, lobbies, settings, season rewards, the earned-credit Armory |
| [HOLDOUT.md](HOLDOUT.md) | Holdout waves, supply stations, prices and rules |
| [SUBLEVEL-FIVE.md](SUBLEVEL-FIVE.md) | Zombies: rules, controls, SALVO integration, missing companion models |
| [VERSUS-MODES.md](VERSUS-MODES.md) | Guardian, Dodgeball and Gridiron |
| [EXPEDITIONS.md](EXPEDITIONS.md) | Battle Royale, Extraction and the Cover movement rule |
| [SURVIVAL-RENDERING.md](SURVIVAL-RENDERING.md) | Light pool, shared equipment assets, automatic resolution |
| [COMPETITOR-UI-RESEARCH.md](COMPETITOR-UI-RESEARCH.md), [COMPETITOR-COVERAGE-EXPANSION.md](COMPETITOR-COVERAGE-EXPANSION.md) | Interface and mode research |

## Open work

The v52 docs list these as unfinished:

- network co-op and Theater recording for Zombies
- the missing Sublevel Five companion models
- human balance testing for Battle Royale, Extraction and Cover movement

## Licences

SALVO uses third-party code and assets:

- three.js and GLTFLoader (MIT)
- meshoptimizer (MIT)
- Riposte foley and the Claude-of-Duty light pool (both MIT; see `licenses/`)
- Big Shoulders Display, Chivo and JetBrains Mono (SIL OFL)
- "Stylized Wood Pack" by Pasindu.Anjana (CC BY 4.0, credited in `src/game.js`)

Licence texts and provenance records are in `licenses/` and `assets/menu/PROVENANCE.json`.
