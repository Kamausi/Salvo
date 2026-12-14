# Salvo online stack

```
browser (salvo.html)  ──WebSocket──▶  match_server (C++, same sim.cpp)  ──HTTP /v1──▶  salvo-services (Rust)
  predicts own movement                 authoritative 60 Hz tick                       accounts · matchmaking
  interpolates others (100 ms)          lag-compensated hits (rewind)                  progression · ratings
  replays / killcam / theater           20 Hz snapshots, delta + interest             telemetry · moderation
```

Gameplay exists once, in `sim.cpp`. The browser compiles it to WebAssembly; the server compiles the same file natively (`-DNATIVE`). Rust never touches gameplay — it only sees match results, heartbeats and reports through the versioned `/v1` HTTP interface.

## Build

Needs clang (WebAssembly target), Python 3, Node 22+ for the tests, and Rust for the services.

```sh
./build.sh && python3 make.py      # browser: sim.wasm + game.template.html + vendor/three.r128.min.js -> salvo.html
server/build.sh                    # server/match_server
cd services && cargo build --release
```

## Run locally

```sh
export SALVO_SECRET=$(openssl rand -hex 24)          # shared by services and match servers
SALVO_SERVER_BIN=../server/match_server SALVO_ADMIN_KEY=change-me \
  ./services/target/release/salvo-services           # :8080, database salvo.db
server/match_server --services http://127.0.0.1:8080 --secret "$SALVO_SECRET" --playlist 0,1,4,5
```

In the game: Play → Online → Servers. Services `http://localhost:8080`, direct server `ws://localhost:7777`. Find match uses matchmaking (and starts a server if none fits); Host private returns a 6-character code others join with. For a public deployment put both behind TLS (`wss://`, `https://`); a page on https can only reach plain `ws://` on localhost.

### match_server flags
`--port 7777 --mode 0-15 --map 0-6|-1 --team N --diff 0-2 --lim 30 --time 10 --rules 0-7 --max 12 --code PRIVATE --playlist 0,1,4 --ranked --guests --script rules.svs --param Name=Value --check-script rules.svs --services URL --secret KEY --id NAME --public-url ws://… --require-auth --die-with-parent`. `GET /status` on the same port returns JSON for health checks.

### Match modifiers (Salvo Script, server side)
Modifiers are rule sets written by the developers in Salvo Script and kept in `server/scripts/*.svs` (Vampire, Headhunter, Gun Rush, Bounty, Juggernaut, King of the Hill, Supply Drops, Career, Fortress, Overtime). The language follows Verse's structure: `class(creative_device)` entry points with `@editable` fields, `<override>` checked against parents, Scene Graph style `class(component)` objects attached to soldiers, maps, `defer` and `<computes>`, enums, structs, tuples, `case`, interfaces, `<abstract>` classes, casts, static type checks, exact 64-bit ints (BigInt past 2^53) and rationals for int / int, generics and `event{}` objects. Built-in devices live in `devices.svs` (capture_zone, hazard_zone, weapon_granter, countdown_timer, score_award, hud_banner) and are compiled with every script; zones they mark reach players as `{"t":"script","k":"zones",…}` and are drawn as rings. King of the Hill (`hill.svs`) is built from them. Scene Graph entities (`entity{}`, `class(entity)` prefabs such as `item_pickup` and `beacon`, children, components, `mesh_component`) appear to every player as props (`{"t":"script","k":"props",…}`, drawn by the client); a `collision_component` makes one solid (with `Health` it breaks under gunfire and explosions; any `Yaw` works, as a row of boxes): the script adds an axis-aligned box to the sim between ticks (`sim_sc_box_add`/`sim_sc_box_remove`, kind 28, in the checksum), and online clients mirror it into their predicting sim from the props message. King of the Hill's sandbag cover uses the `barrier` prefab; Fortress (`fortress.svs`) gives each side a breakable core behind breakable walls (`sim_sc_box_damage` for sabotage, `sim_box_hp` for the HUD). Bots follow script objectives: `BotGoal`/`BotTarget`/`ClearBotGoal` set up to four goals per team in the sim (`sim_sc_bot_goal`), which take a weighted share of the bots' patrol choices; an attack goal on a breakable prop makes bots with nobody to fight shoot it, and within 14 m of one in view every third bot goes for it even mid-fight (the rest when their enemy is more than 10 m further than the prop). Fortress, King of the Hill and Supply Drops (bots go for the heavy weapon while it is there) use them; `NearestOpen` (`sim_sc_open`) snaps a spot to open ground, which Fortress uses to pull the west core back toward its team's start by a per-map amount (`MapIndex()`, from `sim_map_id`; the big valleys keep the cores on the objective points) and to mirror the east core through the middle, so both sides get the same ground; a prop's collision `Team` makes it immune to that team's own fire (`sim_sc_box_team`), so a core is only worn down by the enemy; Supply Drops (`supply.svs`) uses them. Nested functions, named parameters (`?Name`) and task handles (`spawn{…}` returns a task) are in the language too, as are generic classes and enforced `<private>`/`<protected>`. Saved player data: a script's top-level `weak_map(agent, …)` vars are loaded for a signed-in player when they take a slot (`POST /v1/scriptdata/get`, server-signed) and saved when they leave or the match ends (`/v1/scriptdata/put`, 4 KB per account per script, keyed by the script's name); the replay's `saveLog` lets the Theater apply the same loads. Offline, the browser keeps it per script. Career (`career.svs`) uses it (see the header of `salvoscript.js`; Juggernaut is the worked example). `--param Name=Value` (or `device.Name=Value`, repeatable) sets a device's `@editable` field for that server, e.g. `--script scripts/juggernaut.svs --param CheckEvery=6 --param MinKills=2`; a wrong name or type stops the server at start, and the settings ride in the replay header. Players never see or write code: they pick a Modifier like any other match option. `make.py` bundles the same files into the page for offline matches, and `--script FILE` makes a match server run one every match. The server embeds QuickJS (`server/vendor/quickjs`, MIT licence) and loads the same `salvoscript.js` the page uses, bundled with the game's bot and weapon names by `server/gen_script_bundle.py`. Both sides build the script host with `SalvoScript.simHost` over raw sim reads (`sim_sc_get`, `sim_sc_team_score`) and act through `sim_sc_*` between ticks only, with random numbers from the match seed; the replay header carries the script and the replay carries a seat log (`nameLog`, the names scripts saw per slot per tick), so the Theater rebuilds a modified server match bit for bit. Seated players get `{"t":"script","k":"announce"|"print"|"hud"|"err",…}`; late joiners get the current HUD. A script that does not compile stops the server at start with its line (`--check-script` only checks). `POST /v1/private` takes an optional `"modifier"` id, resolved to `scripts/<id>.svs` beside `SALVO_SERVER_BIN` (or in `SALVO_SCRIPTS`); unknown ids are refused. Adding a modifier: write the `.svs`, add its id to the list in `make.py`, rebuild.

### services environment
`SALVO_SECRET` (required, ≥16 chars) · `SALVO_PORT` 8080 · `SALVO_DB` salvo.db · `SALVO_ADMIN_KEY` · `SALVO_SERVER_BIN` (enables orchestration) · `SALVO_PORTS` 7780-7799 · `SALVO_PUBLIC_HOST` · `SALVO_SCRIPTS` (modifier folder).

## Interfaces (v1)

| Route | Who | Purpose |
|---|---|---|
| `POST /v1/auth/register`, `/v1/auth/login` | player | argon2id passwords → 12 h session token |
| `GET /v1/me`, `/v1/progression` | player (Bearer) | account, XP/level, wins, rating |
| `POST /v1/matchmake` | anyone | best public server by fill and skill; spawns one if none |
| `POST /v1/private`, `/v1/private/join` | player / anyone | private match codes; `modifier` picks a built-in rule set |
| `GET/POST /v1/showcase` (+ `/like`, `/report`, `/delete`) | anyone / player | shared emblems, paint jobs and builds |
| `POST /v1/servers/heartbeat` | server (signed) | registry; reply carries suspended accounts |
| `POST /v1/scriptdata/get`, `/v1/scriptdata/put` | server (signed) | saved player data for rule scripts |
| `POST /v1/matches` | server (signed) | authoritative results → XP, stats, Elo rating |
| `POST /v1/telemetry` | anyone | frame-time percentiles, draw calls, RTT |
| `POST /v1/reports`, `/v1/anticheat` | player / server | moderation queue; 3 signals in 24 h opens a case |
| `GET /v1/admin/reports`, `/v1/admin/telemetry`, `POST /v1/admin/ban` | `X-Admin-Key` | moderation tools |

Every body carries `"v": 1`; another version gets `426`. Server requests are signed: `X-Salvo-Auth: hex(HMAC-SHA256(secret, body))`. Tokens are `base64url(payload).hex(HMAC)`, checked offline by match servers.

Wire protocol (client ↔ match server, version 1) is documented at the top of `server/match_server.cpp`.

Both the browser build and the server build compile `sim.cpp` with clang and `-ffp-contract=off`, and inputs are dequantised by division. Together that makes the native server bit-identical to the WebAssembly sim, so the server's match log replays exactly in the browser's Theater (`GET /replay/<match>` or `/replay/current` on the server port).

## Tests

```sh
node test_determinism.mjs        # same inputs → same checksums at 30/60/120/144 fps
node test_phase3.mjs 2           # every mode × map run to the end: objectives, kill accounting, NaNs, stuck bots
node server/test_server.mjs      # two clients: snapshots parse, acks, reconnect to same slot
node server/test_predict.mjs 100 # client prediction vs server at 100 ms latency
node server/test_e2e.mjs         # services + servers: auth, matchmaking, codes, results, bans
node server/test_replay.mjs 1    # an online match replayed in WebAssembly from the server's log, bit for bit
node server/test_script_online.mjs   # a scripted server match: players see it, the Theater rebuild matches every checkpoint
node test_verse.mjs                  # classes, devices, components, maps, defer, <computes>; Juggernaut on the sim
node server/test_script_persist.mjs  # saved player data across two servers, and its Theater rebuild
node server/test_script_private.mjs  # private match with a modifier: the server runs its rule script for everyone
node test_traverse.mjs           # ledge hang, shimmy, climb-up, drop, drainpipes
node test_perch.mjs              # bots climb ladders and drainpipes, hold roofs, climb back down
cd services && cargo test
```
