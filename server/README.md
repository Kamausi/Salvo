# Classic match server

Run an unranked match on **one Linux computer**. The host simulates a round at 60 ticks per second, fills open slots with bots and sends 20 snapshots per second over WebSocket protocol 2. Two browser profiles can join the same room. Direct connections work without a directory, an account or a secret.

## Build and join

Run commands from the repository root. Use GCC/G++, Python 3, GNU patch and a matching WABT compiler and C runtime. Tested packages include Ubuntu 24.04 WABT 1.0.34 and Debian 13 WABT 1.0.36 on x86-64.

```sh
sudo apt-get install build-essential python3 patch wabt
sh server/build.sh
./server/build/match_server
```

In a second terminal, serve the browser client from the same checkout.

```sh
python3 -m http.server 8931 --bind 127.0.0.1
```

1. Open [Classic](http://127.0.0.1:8931/) and choose **Multiplayer → Standard**. Stay signed out.
2. In **Online**, expand **Servers**. Enter `ws://127.0.0.1:7777` in **Direct** and choose **Join server**.
3. Repeat in a second browser profile. Check [server status](http://127.0.0.1:7777/status) for the map, mode, player count, capacity, tick and simulation hash.
4. Press Ctrl+C in each terminal when finished. Stopping the match server clears its in-memory recordings.

For **Find match**, **Browse servers** and directory-managed private rooms, use the optional [Rust guest directory](../services/README.md). It launches its own match processes.

## Run a specific match

Each command below starts a separate host. Stop the previous one before reusing the port.

```sh
./server/build/match_server --map 1 --mode 15 --team 4 --max 4
./server/build/match_server --map -1 --playlist 0,4,6 --time 5
./server/build/match_server --mode 13 --team 2 --max 4 --code ARCADE
```

The first command hosts Holdout on Ferro Yard. The second rotates Team Deathmatch, Hardpoint and Capture the Flag with map voting. For the third, enter `ARCADE` in **Match code** before using **Join server**. The UI uppercases codes and accepts up to eight characters.

| Option | Default | Behavior |
| --- | --- | --- |
| `--port` | `7777` | Binds IPv4 loopback only. Use `0` for a free port printed at startup. |
| `--mode`, `--playlist` | `0` | One mode or a repeating comma-separated list of mode IDs from 0 through 15. A playlist takes precedence. |
| `--map` | `0` | Fixed map from 0 through 6. Use `-1` to vote between rounds. |
| `--team`, `--max` | `6`, `12` | Requested players per team (1–16) and human limit (1–32). Mode rules can reduce capacity. Holdout keeps all opposing slots for bots. |
| `--diff` | `1` | Recruit (0), Regular (1) or Veteran (2). |
| `--lim`, `--time` | `30`, `10` | Score target (1–1000) and minutes (1–120). Modes 5, 13, 14 and 15 use their own round timing. |
| `--rules` | `0` | Add the bits for Hardcore (1), Cranked (2) and Headshots only (4). Valid mask 0–7. |
| `--sum-every` | `60` | Interval between replay checksums, in simulation ticks. |
| `--code` | Open | A private code gates joining and disables recording downloads. |
| `--id`, `--public-url`, `--die-with-parent` | Optional | Directory launch options. A URL does not change the loopback bind address. |

The seven network layouts are Vellara (0), Ferro Yard (1), Kessa Ridge (2), Harra Wells (3), Kestrel Valley (4), Qarat Basin (5) and Varn Crossing (6). Standoff (13) uses maps 0–3. Conquest (10) and Breakthrough (11) use maps 4–6. The host substitutes an eligible map if needed. Check `/status` for the actual selection.

## Scripted matches and recordings

The host compiles trusted [SalvoScript examples](../versions/salvo-v52/server/scripts/) with the archived QuickJS runtime. Check a script before launching it. Repeat `--param Name=Value` for scripts that declare parameters.

```sh
./server/build/match_server --check-script versions/salvo-v52/server/scripts/bounty.svs
./server/build/match_server --script versions/salvo-v52/server/scripts/bounty.svs
```

Keep script inputs within 20,000 bytes. The v52 reader stops at that boundary. QuickJS limits each call to 50 ms of thread CPU time. If the selected modifier fails to initialize, the host stops before accepting players. The server keeps script source private and sends the scripted-match flag to the client. Persistent script storage requires services outside this build.

For open, unscripted games, `GET /replay/current` returns a JSON input log for Classic Theater. During the eight-second intermission it returns the frozen result. `GET /replay/1` selects match number 1. The host retains the last three finished matches in memory. Private and scripted matches return HTTP 403 for replay requests.

## What the build uses

[build.sh](build.sh) applies [classic.patch](classic.patch) to the archived [v52 C++ host](../versions/salvo-v52/server/match_server.cpp) in a build directory. It builds the [QuickJS sources](../versions/salvo-v52/server/vendor/quickjs/) and regenerates the script bundle there. The archive stays unchanged.

[WABT](https://github.com/WebAssembly/wabt) translates the active [Classic simulation](../src/assets/sim.wasm) to C. [bindings.py](bindings.py) checks the host signatures against the generated exports. [bridge.c](bridge.c) owns one simulation instance per process and bounds-checks shared snapshot buffers. A simulation change requires rebuilding the host and the browser package. Compare `simSha256` in the build output, `/status`, welcome header or recording header. A client advertising a different digest is refused.

Pass a dedicated output directory as the first argument to `sh server/build.sh`. For an unpacked WABT package, set `WABT_PREFIX` to the directory containing `bin/wasm2c` and `src/wasm2c/`.

### Compatibility limits

- The port adds Holdout fortifications and role snapshots, sequence acknowledgements across dropped inputs, reconnect tickets and playlist class retention. Holdout clients must advertise both version 1 extensions.
- Modes 16–26, Pier 07, local building layouts, destruction variants, extended cover and active reload are outside this network protocol implementation. Appearance sync, chat and full snapshot recordings remain pending.
- This host accepts local browser origins, opaque origins such as offline files and native clients. Use a trusted computer. Private codes provide room selection only. Ranked matches, external account verification, hosted persistence and public deployment are unsupported.

## Verify a build

The tests use Node.js 22+ with built-in WebSocket support. The default run checks the bundled scripts, exercises two live clients in Team Deathmatch and Holdout, verifies private reconnects and compares replay checkpoints and final checksums with the [browser decoder and Theater](../src/game.js) running the original Wasm module.

```sh
node server/test_match.mjs
SALVO_ALL_MODES=1 node server/test_match.mjs
SALVO_FULL_MATCH=1 node server/test_match.mjs
```

The mode sweep samples all 16 supported modes across the seven layouts. The full run waits for a one-minute match and the intermission, checks the frozen recording and verifies player classes after the transition to Holdout. Both flags can be combined. Pass the server executable as the first argument after the test file when using a custom build directory.
