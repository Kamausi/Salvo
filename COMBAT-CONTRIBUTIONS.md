# Active reload and match contributions

This pass implements two remaining items from COMPETITOR-COVERAGE-EXPANSION.md: an optional timing reload in the shared combat simulation, and mode-specific contributions in the pause/results scoreboards. The Gears references inform these features; the rules and implementation below are SALVO's.

## Active reload

Enable **Active reload** in the lobby's custom rules for Standard multiplayer, Holdout or Extraction. It is off by default, saved separately for each lobby, and excluded from Competitive/ranked. A dedicated server enables it with `--rules 32`; the existing Cover movement rule can be combined as `--rules 48`.

Reload normally, then press Reload again when the cursor is in the olive window:

- A second press from 55% through 68% of the weapon's current reload duration immediately fills the magazine.
- An early or late second press adds 0.75 seconds. Each reload permits only one attempt, so repeated presses cannot accumulate penalties.
- Without a second press, reloading completes normally. Holding the button or keyboard repeat cannot make an attempt.
- Fast reload attachments/perks change the base duration, and the timing window scales with it. There is no damage bonus.
- Weapon changes, replacement weapons, downing, death and respawn cancel the reload state. Offline pause, round freeze and match end do not advance active reloads. An online pause menu does not stop the server.
- Keyboard bindings, controller Reload and the existing touch Reload button use the same input. Recruit bots perform ordinary reloads. Standard and Veteran bots attempt the timing window, with a narrower timing spread on Veteran.

The compact meter sits in the existing ammunition cluster, leaving the reticle clear. Successful reloads and jams briefly show their outcome there. This is distinct from Sublevel Five's existing local active reload; Zombies remains its isolated browser runtime.

Bot timing uses a deterministic per-seat/weapon/magazine/life error, without additional random draws, timers or network fields. The AI submits an ordinary second press; success and the single 0.75-second miss penalty are evaluated by the same weapon state machine as human input. Flash/stun, reviving, objective use, traversal, switching, downing and freeze suppress timing attempts. An interrupted timing window is skipped rather than retried later.

## Match contributions

Counters are owned by the native C++ simulation, survive respawns and rounds, and reset on a new match. The pause board, team results and MVP summary read the same totals. A late join or reconnect receives the existing totals instead of trying to reconstruct events the client missed. The live scoreboard remains per-match. Career now also stores account-owned mode totals and match history from signed results; see CAREER-RECORDS.md. This does not expand the public ranked leaderboard.

Every mode shows score, kills, deaths and assists. Additional columns are selected by mode:

| Modes | Extra columns |
| --- | --- |
| Domination, Conquest, Breakthrough, Siege | Captures |
| Kill Confirmed | Confirmed, denied |
| Hardpoint, Oddball | Scoring time held |
| Search & Destroy | Plants, defuses |
| Capture the Flag | Captures, returns |
| Headquarters | Captures, scoring time held |
| Payload | Uncontested scoring time escorting, checkpoints reached |
| Battle Royale | Caches opened |
| Extraction | Intel caches recovered, completed rescues |
| Holdout | Completed rescues, credits earned |
| Guardian | Enemy leaders eliminated, completed rescues |
| Dodgeball | Teammate returns earned, completed rescues |
| Gridiron | Completed deliveries, carrier stops, completed rescues |

Scoring time counts the simulation's awarded one-second scoring intervals, not all time spent nearby. Holdout credits exclude starting funds and count credits actually granted under the wallet cap; spending does not reduce the total. A Dodgeball return counts when a kill allocates an eligible teammate's return. Downing a Gridiron carrier awards one stop; subsequently finishing that downed opponent does not award another. Friendly damage does not award leader kills or carrier stops.

Older servers/captured replays without contribution data display an em dash for unavailable values. A recorded zero remains zero. Native deterministic replays require their matching simulation build.

## Prediction and protocol

The existing protocol 2 world data, 32-float mode block and negotiated 30-float weapon state stay unchanged. Clients advertise `combatStateVersion: 1` together with `weaponStateVersion: 1` in `hello`; `welcome` echoes the negotiated versions. Servers running active reload require this capability. Legacy clients can still join ordinary matches.

After the W1 weapon/receipt extension, C1 contains:

| Data | Encoding |
| --- | --- |
| Marker, schema | Bytes `67, 1` |
| Reload state | Five little-endian float32 values: base duration, elapsed duration, outcome (0/1/2), previous Reload button (0/1), feedback time |
| Changed contribution rows | uint32 bitmask in the client's existing viewer mapping |
| Each changed row | Eight uint32 counters: assists, attacks/captures, defenses, scoring seconds, revives, leader kills, returns, mode-specific contribution |

The initial/resume baseline includes every row. Otherwise only changed rows are sent: 26 bytes for an unchanged C1 extension, plus 32 bytes per changed player. Counts saturate at 16,777,215 so the shared float output representation remains exact. All extension bounds, versions, masks, finite values and packet length are validated before committing the snapshot.

The client restores authoritative weapon and reload state before replaying its bounded input history through `sim_predict_combat_tick`. Prediction runs the same C++ reload state machine without damage, world updates, events or random draws. Contributions are authoritative and never predicted. Both counters and active reload state are included in deterministic replay checksums.

Server-recorded script presentation captures retain capture schema 1 and opt into `combatStateVersion: 1`, storing bounded contribution/reload arrays for each frame. Theater reads those arrays at the selected playback frame, including after seeking. This does not execute scripts in the browser or replicate a general SalvoScript VM.

## Verification and limits

Commands used from the source directory:

```sh
sh tests/run_native.sh
sh tests/run_regressions.sh
node --no-liftoff --no-wasm-async-compilation --wasm-num-compilation-tasks=1 test_bot_combat.mjs
node --no-liftoff --no-wasm-async-compilation --wasm-num-compilation-tasks=1 test_bot_combat_maps.mjs
node --no-liftoff --no-wasm-async-compilation --wasm-num-compilation-tasks=1 server/test_bot_combat.mjs
node --no-liftoff --no-wasm-async-compilation --wasm-num-compilation-tasks=1 server/test_combat_state.mjs
node --no-liftoff --no-wasm-async-compilation --wasm-num-compilation-tasks=1 server/test_weapon_prediction.mjs --active-reload
node --no-liftoff --no-wasm-async-compilation --wasm-num-compilation-tasks=1 server/test_weapon_prediction.mjs --active-reload --no-drop --steady
python3 test_match_combat_browser.py
python3 test_versus_browser.py
python3 test_web_assets.py
```

Browser tests expect the production build served at `http://127.0.0.1:8776/`; `SALVO_TEST_URL` overrides it. `SALVO_TEST_OUTPUT` selects the evidence directory, and `SALVO_VERSUS_REPLAY` supplies a current native server recording. Native builds use Clang 19 with floating-point contraction disabled. See FRONT-END-VERIFICATION.json and verification/combat-contributions for actual results, source hashes and screenshots.

Checks cover timing boundaries, single-attempt input, cancellation, 19,800 native prediction ticks, contribution crediting, malformed packets/captures, real native-server late join/resume, exact WASM replay, and desktop/emulated-touch browser interaction. Latency tests delay ordered delivery and omit selected input messages; they do not simulate IP packet loss. Human timing/balance tests, physical-device performance, bot corner-transfer planning and authored cover transitions and cinematic executions remain open.
