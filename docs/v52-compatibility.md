# SALVO compatibility review · v52 and Classic

## Current integration on main

Classic is the single game. The [December 14 source merge](https://github.com/Kamausi/Salvo/commit/2d720b52bddda82d38d1d0ae258fd33b07ae5629) preserved every file. The [top-level build](../Makefile) now compiles the original C++ match host with [Classic network changes](../server/classic.patch), embeds the original QuickJS and script sources and reuses the Rust [room process manager](../versions/salvo-v52/services/src/orchestrator.rs). The [server](../server/README.md) and [directory](../services/README.md) work locally with the Classic client. Pier 07 is Classic’s eighth map. It uses a local layout. Sublevel Five retains its own simulation.

| Check | Result |
| --- | --- |
| `make check-source` | The compiled [C++ layout reader](../tools/source_layout.cpp) agrees with the original WASM on all 101 shared map and mode combinations. Classic preserves the roster counts, objectives and original collision rows. Each Holdout map adds four structures. |
| `SALVO_ALL_MODES=1 SALVO_FULL_MATCH=1 make check-native` | All 16 guest modes, two connected WebSocket clients, 120 matching replay checkpoints and a matching final checksum over 3,600 ticks. After intermission the fixed-map playlist advances to Holdout. Five client connections also exercised public and private capacity and process cleanup. |
| [Browser test](../services/test_browser.py) | From the Classic lobby, **Find match** starts a guest session, joins a live room and receives advancing snapshots. |
| [Recording and handshake tests](../tools/test_sim_identity.cjs) | Classic and the guest host identify the simulation by SHA-256. Explicit mismatches fail before joining or playback. Older unmarked recordings carry a warning and playback pauses on a checksum error. |
| [Private rules](../services/test_guest.py) | All ten embedded programs loaded in private rooms with matching WebSocket welcomes and snapshots. Public rooms continued to use default rules. |
| [Recovery tests](../tools/test_v52_replay.cjs) | Local and server fixtures cover all 16 v52 modes. [Browser checks](../tools/test_recovery_browser.py) exercise offline conversion, rejection of a damaged log, seeking, saving, reopening and isolation from the last match. |

**Verified recording recovery.** A new two-client 3,600-tick recording from the archived Linux host built with Clang 19.1.7 passed its original replay test and [the converter](../tools/recover_replay.cjs). All 60 checkpoints and the final checksum agreed. The resulting Theater file has 601 frames and 570 events. A separate GCC recording diverged at tick 780 in both verifiers. Recovery stopped without writing an output. These results apply to those recordings. Keep the original input logs.

The original simulation source describes the earlier rules. Classic has additional exports, state and different outcomes. The host compiles the current [simulation](../src/assets/sim.wasm) to C with WABT so that the server and browser use the same code. Historic accounts, persistence and ranked services remain outside the guest integration.

## Original audit before the port

The evidence below describes the original inputs and their risks **before** the integration above. It remains useful for replay recovery and comparing future source imports.

Reviewed Classic revision 111, build `m43ghh`, and the archived [v52 tree](https://github.com/Kamausi/Salvo/tree/96bd85c6e04b6261e2fe658028df63c0cb28b349), build `8w37p2`. Scope covers Classic and its older counterpart. At that point Pier 07 was a separate patrol demo.

### Findings in priority order

| Priority | Player impact and evidence | Release decision |
| --- | --- | --- |
| P0 · Simulation replacement | v52 exports 96 functions. Classic keeps their signatures and adds 27, with 23 referenced directly by the page. Current [state readers](https://github.com/Kamausi/Salvo/blob/2d720b52bddda82d38d1d0ae258fd33b07ae5629/src/game.js#L6994-L7029) and [reconciliation](https://github.com/Kamausi/Salvo/blob/2d720b52bddda82d38d1d0ae258fd33b07ae5629/src/game.js#L11696-L11716) depend on newer buffers and calls. | Preserve both binaries. Obtain the matching revision 111 source before replacing Classic’s simulation. Verify signatures, memory layouts, rules and replay parity independently. |
| P0 · Wrong replay result | Classic accepted a 3,600-tick v52 server log and assigned the current build ID to the parsed header. It diverged at tick 60. [Server log parsing](https://github.com/Kamausi/Salvo/blob/2d720b52bddda82d38d1d0ae258fd33b07ae5629/src/game.js#L10604-L10636) and the shared replay version do not establish compatibility. | Preserve the original file and use the producer’s game. Store the producer simulation hash with new recordings. Require matching provenance or verified checksums before presenting cross-build results. |
| P1 · Stuck joining | Chromium joined v52 Team Deathmatch. In Holdout, Classic detected missing fortifications and stayed on **Joining…** with an open socket receiving data. [Validation](https://github.com/Kamausi/Salvo/blob/2d720b52bddda82d38d1d0ae258fd33b07ae5629/src/game.js#L11515-L11533) records an error but usually returns before closing. [Disconnect handling](https://github.com/Kamausi/Salvo/blob/2d720b52bddda82d38d1d0ae258fd33b07ae5629/src/game.js#L11447-L11463) then has no opportunity to report it. | Stop retries, close the rejected socket and show the reason immediately. Keep validation before session changes. Retest rejected roles, scripted modes, rule extensions and a successful join. |
| P1 · Wrong playlist or missing services | The old [Rust service](../versions/salvo-v52/services/src/main.rs) filters public modes to 0–15 (lines 437, 478), clamps private and party modes (514, 693) and rejects results beyond 15 (257). Unsupported public requests can lose the mode filter or fall back to Team Deathmatch. The legacy router lacks newer recovery, presence, message, season and hosted replay routes. | Keep credentials, databases and queues isolated. Block unsupported modes before queueing. Require explicit capability tests for each route before connecting Classic. Rust conclusions come from source inspection. |
| P1 · Profile downgrade | Both builds use `salvo.prog` v2 and `salvo.replay`. The old [profile reader](../versions/salvo-v52/game.template.html#L4772-L4801) has four kit choices. It resets Classic’s fifth selection to the first. | Use distinct browser origins. Share individual SV1 class codes. Preserve source saves before any selective import. Avoid wholesale store copies. |

### What carries forward

- **Maps.** The seven original map IDs and first 16 mode names remain in the same order. Classic has 27 modes. Initial player counts agreed across all 101 eligible pairs sampled. The native collision rows were identical for 94 pairs. In the seven Holdout cases, the original rows remained intact and Classic appended four per map. Flag buffers matched on all seven maps in Domination or Conquest.
- **Buildings.** In the sampled objective modes, Classic’s [room installation](../src/environment/floorplan.js#L362-L379) changes Old Town from 84 to 674 native rows and Ferro Yard from 74 to 538. Remote sessions without that contract retain the original layout. The old [map audit](../versions/salvo-v52/tools/map_audit.mjs) found reachable objectives on all seven maps before and after enabling supported Classic rooms. Keep the current door, storey and collapse tests alongside it.
- **Assets.** Compared the bundled records by key, including small strings embedded in the page. All 20 original character buffers, 124 equipment buffers, four sky maps, 11 vehicle buffers and three standalone GLBs were retained. Identical data can still look different with different lighting or animation. Preserve the archived source masters and notices.
- **Loadouts.** The three default SV1 codes parsed in both directions. Import still checks ownership and unlock levels. A synthetic v52 profile kept its XP, credits, match counts, classes and valid kit in Classic. This test does not establish full career, cosmetic or account migration.
- **Scripts.** The old [bundler](../versions/salvo-v52/make.py) embeds the local script engine and ten modifiers. Classic uses the same modifier IDs for private servers and [rejects script-bearing sessions](https://github.com/Kamausi/Salvo/blob/2d720b52bddda82d38d1d0ae258fd33b07ae5629/src/game.js#L11517-L11524). Preserve the old tests as fixtures. Keep script execution behind the existing server boundary.
- **Cloud saves.** [Supabase sync](../src/cloud-save.js#L9-L18) has a separate session. It excludes the replay, service addresses and account tokens, but other shared `salvo.*` keys can enter snapshots. Keep cloud sync off during migration experiments.

### Verification

| Check | Observed result |
| --- | --- |
| Native rebuild | Debian Clang and LLD 19.1.7 compiled v52 WASM and the C++ server in a scratch copy. The rebuilt WASM had a different binary hash. The generated script header matched exactly. |
| Native reference | [Native determinism harness](../versions/salvo-v52/server/det_native.cpp), Vellara Team Deathmatch, 3,600 ticks. Both v52 modules matched all 60 native checkpoints. Classic matched 0/60. |
| Two-client server recording | Ran the archived [replay test](../versions/salvo-v52/server/test_replay.mjs) on loopback with a mid-match disconnect. Both v52 modules reproduced the same 5,130 operations, 60 checkpoints and final checksum. Classic failed the first checkpoint. |
| Independent position check | Fresh 6v6 Vellara worlds, seed 1234567, 600 ticks without input or room overlays. Repeating each build gave identical results. Checksums differed at tick 1. Actor coordinates first differed at tick 470, and 9 of 12 positions differed at tick 600. |
| Live browser | Classic connected to the legacy server using protocol 2 and received advancing input acknowledgements in Team Deathmatch. The rejected Holdout session still showed **Joining…** after six seconds. This local smoke test establishes a narrow working path. |

### Original experiment on the joining screen

In an isolated HTML copy, all 12 welcome validation failures used one exit path. It set the reason, cleared the reconnection request, displayed the error and closed the WebSocket. Chromium then showed **Update this server to support Holdout fortifications** and the server recorded a disconnect. The same copy still joined Team Deathmatch and acknowledged inputs. A separate function test exercised 12 failures and three accepted combinations. Classic now uses this rejection path in its active handshake.

### Repeat the offline comparison

From the repository root with Node 24.22.3, run

```sh
node --experimental-wasm-type-reflection tools/review_v52.mjs
```

The [comparison](../tools/review_v52.mjs) prints JSON with both hashes, function names added since v52, asset counts, per-map differences and replay measurements. It reads local files and instantiates fresh simulations. A successful exit means the measurements ran and the shared invariants held. Inspect the differences before making an integration decision.

Run `make check-source` from the root to add the native C++ comparison. [Source notes and local storage precautions](../README.md#salvo-v52-source) explain why the historical fixtures stay intact. All network tests above used loopback and temporary profiles. No public accounts, cloud writes or ranked matches were involved.
