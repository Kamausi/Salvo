# Classic guest matchmaking

Use the Classic lobby to start and join matches on **one Linux computer**. A local Rust directory starts a [Classic match server](../server/) for each room. Every match server and the browser run the simulation from [the same WebAssembly file](../src/assets/sim.wasm). No account, database, external service or shared signing key is required.

## Start a game

From the repository root, install the [server build prerequisites](../server/build.sh) and Rust with Cargo. The tested Linux toolchain uses Rust 1.85.1 and GNU `sha256sum`. The first Cargo build downloads locked dependencies. A populated Cargo cache supports `--offline`.

```sh
sh server/build.sh
cargo build --locked --manifest-path services/Cargo.toml
./services/target/debug/salvo-services
```

Keep the directory running. In a second terminal, from the repository root, serve the game.

```sh
python3 -m http.server 8931 --bind 127.0.0.1
```

1. Open [Classic](http://127.0.0.1:8931/) in two browser profiles. Use **Multiplayer → Standard** and select Team Deathmatch. Stay signed out.
2. In the online panel, check that **Services** points to `http://127.0.0.1:8080` or `http://localhost:8080`. Select **Find match** in the first window. In the other, choose **Browse servers** and **Join**.
3. For a private match, choose a mode, map and optional **Private-server modifier**, then **Host private**. Enter the six-character code in the second window and select **Join code**. Private rooms stay out of the public list.
4. Stop the directory with Ctrl+C to close its matches. Stop the file server separately.

Use an HTTP origin on `127.0.0.1` or `localhost`. The directory rejects cross-origin browser requests from other hosts and opaque origins, including pages opened through `file://`. The [offline game](../README.md) remains available directly from disk.

## What the directory runs

[The Rust entry point](src/main.rs) compiles the [v52 process manager](../versions/salvo-v52/services/src/orchestrator.rs) directly. That module reserves ports, starts workers and checks their identities. The local launcher passes guest settings to the Classic binary and drops the archived authentication arguments. It checks each worker’s simulation SHA-256, protocol, room ID, mode, map and privacy through `/status` before handing out its URL. Only the local directory’s own workers are eligible.

| Request | Behavior |
| --- | --- |
| `GET /v1/health` | API version, protocol, simulation digest and guest capabilities |
| `GET /v1/servers` | Public rooms with live seat counts |
| `POST /v1/matchmake` | Reuse a public room with space for the chosen mode or start a new one |
| `POST /v1/private` | Start a private room using the selected mode, map and optional preset |
| `POST /v1/private/join` | Look up an available private room by code |

POST bodies use JSON with `"v": 1`. The Classic client sends the mode for public play and includes the map for private play. Fresh public rooms default to map 0. Conquest and Breakthrough require the large maps, so an arena selection starts on map 4. Standoff uses map 0 when given a large map. Standoff and Holdout allow four guests. The directory closes a room after five idle minutes.

Local matchmaking supports Classic modes 0–15. The broader lobby also displays controls for later modes, ranked play, accounts, social features and online progression. These features are unavailable through this service. Guest matches leave the [archived v52 database and API](../versions/salvo-v52/services/) untouched. Keep this development service on loopback.

## Private modifiers

Choose **None** for the default rules. A private host can also select one of the ten presets below. Everyone joining by code plays the same rules. Public matchmaking always uses the default rules.

| Lobby choice | ID | Lobby choice | ID |
| --- | --- | --- | --- |
| Vampire | `vampire` | King of the Hill | `hill` |
| Headhunter | `headhunter` | Supply Drops | `supply` |
| Gun Rush | `gun-rush` | Career | `career` |
| Bounty | `bounty` | Fortress | `fortress` |
| Juggernaut | `juggernaut` | Overtime | `overtime` |

For example, this JSON body starts a private King of the Hill room on map 0 through `POST /v1/private`.

```json
{"v":1,"mode":0,"map":0,"modifier":"hill"}
```

The [Rust preset list](src/presets.rs) embeds the [original v52 programs](../versions/salvo-v52/server/scripts/) at compile time. Rebuild the guest directory after any reviewed preset change. The API rejects unknown IDs, paths, source text and custom parameters. An omitted or empty `modifier` selects the default rules.

The process manager stages the selected program in a private temporary directory. The launcher checks the file against the embedded sources before each handoff. The host validates with `--check-script` and loads the preset with `--script`. The directory removes the file when startup finishes. The room’s welcome header contains `"scripted": true` for a preset. Script code and parameters stay out of match responses. The original sources remain available in the repository.

**Guest limits.** The Career preset runs locally. Its original description assumes account storage, so guest records do not persist across matches. The host blocks replay downloads for private rooms. Old scripts and account data stay separate from offline progression.

## Configuration and tests

| Variable | Default | Purpose |
| --- | --- | --- |
| `SALVO_PORT` | `8080` | Local directory port |
| `SALVO_PORTS` | `7780-7787` | Inclusive range of one to eight unused match ports separate from the directory port |
| `SALVO_CLASSIC_SERVER` | `server/build/match_server` | Set to the absolute path of a custom-built Classic executable |
| `SALVO_GUEST_SERVICE` | `services/target/debug/salvo-services` | Override the directory executable for the test only |

Rebuild both programs after changing the simulation. To verify the linked game, run the following from the repository root with Python 3, Node 22+ and Linux `ps` from procps.

```sh
python3 services/test_guest.py
```

The [loopback test](test_guest.py) starts its own directory on temporary ports, checks the origin restrictions, races two public requests and starts a private Holdout. [Five WebSocket clients](test_capacity.mjs) verify that the directory shows one public participant while the private room fills. The test checks that a full room refuses another code lookup and that shutdown releases both child processes and their ports.

The same command then starts one room at a time to check all ten presets and an unmodified public room. It checks the menu IDs, rejects edited programs and invalid requests, receives real WebSocket welcomes and snapshots, verifies replay privacy and checks for leftover files. To run just these checks, use `python3 services/test_guest.py --presets-only`.
