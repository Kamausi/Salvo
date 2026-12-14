# Salvo (v52)

A browser FPS. The game plays from a single file, `salvo.html`. The online stack is
a native match server built from the same simulation, plus a small Rust services API.

## What's here

| Path | What it is |
|---|---|
| `sim.cpp` | Deterministic game simulation (movement, collision, bots, every bullet), 60 Hz fixed tick |
| `build.sh` → `sim.wasm` | Compiles the sim to WebAssembly (clang, `-ffp-contract=off`) |
| `game.template.html`, `*.part.js`, `ui/` | three.js r128 client, menus, HUD, theater |
| `make.py` → `salvo.html` | Bundles client, wasm, assets, script engine and modifiers into one page |
| `salvoscript.js`, `devices.svs` | Salvo Script (Verse-style language used for Modifiers) and its built-in devices |
| `server/` | Native authoritative match server (`match_server.cpp`, embeds QuickJS), modifier scripts in `server/scripts/` |
| `services/` | Rust (axum + SQLite) accounts, matchmaking, progression, saved script data |
| `*.b64.json`, `*.glb`, `vendor/`, `assets_src/` | Packed assets and three.js |
| `tools/` | Asset generators and map audit |
| `test_*.mjs`, `server/test_*.mjs` | Test suites (Node 22+) |
| `ONLINE.md` | Full architecture, protocol, build and run guide |

## Build

Requires clang with the wasm32 target, Python 3, Node 22+ for tests, and Rust for the services.

```sh
./build.sh && python3 make.py          # sim.wasm, then salvo.html
sh server/build.sh                     # server/match_server
cd services && cargo build --release   # services/target/release/salvo-services
```

See `ONLINE.md` for running locally, deployment and the `/v1` API.

## Tests

```sh
node tests_syntax.mjs && node test_script.mjs && node test_verse.mjs
node test_determinism.mjs && node test_destruction.mjs && node test_autopilot.mjs
node server/test_replay.mjs 0 60 70
node server/test_script_online.mjs     # SCRIPT=server/scripts/fortress.svs MAP=4 for a given modifier and map
node server/test_script_persist.mjs && node server/test_script_private.mjs
```

## Credits

- Game, code, maps, sound and soldiers' gear: original work for Salvo
- Weapon models: adapted from free Fab packs ("Free Pack - Weapon", "Weapons FREE", a low-poly weapons pack); T-3, K-9, R-4, X-1 and all attachments are original (`tools/gen_guns.py`)
- Soldier body: MakeHuman base mesh (CC0), fitted to ANSUR II measurements
- Sky lighting: HDRIs from Poly Haven (CC0)
- Log piles: "Stylized Wood Pack" by Pasindu.Anjana on Sketchfab, CC BY 4.0
- Helicopter, jet, armoured truck: low-poly military vehicle models ATV_N1, MSH_N2 and FA_N26 from Fab
- Icons: game-icons.net by Lorc, Delapouite and contributors, CC BY 3.0
- Renderer: three.js r128 (MIT); server scripting: QuickJS (MIT, `server/vendor/quickjs`)
