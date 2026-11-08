# Local timing, prediction and Unreal migration

Verified 5 November 2026. This pass strengthens the existing SALVO architecture; it adds neither a second scripting language nor a player script editor.

## Sublevel Five

`modes/sublevel-five/local-clock.js` owns a 60 Hz clock. The render callback supplies elapsed time to an accumulator; gameplay always receives 1/60 second. A frame can run at most six ticks. Larger stalls discard excess elapsed time instead of executing unbounded catch-up or one oversized physics step. Pause and resume clear the fractional accumulator, so pause time cannot be replayed on resume.

The 64 preallocated task slots store integer due ticks and stable sequence IDs. Delays round up: melee .12 s = 8 ticks, auto-reload .18 s = 11, Nuke .5 s = 30. Equal deadlines execute in insertion order even after slot reuse. A zero-delay callback waits at least one tick. Capacity overflow is explicit; existing jobs are never silently evicted. Reset increments a generation, including when it happens inside a callback. Disposal permanently stops the clock.

Keyboard/touch action edges use a separate 32-entry ring and run on the next tick. Controller actions already run inside the tick. Pause clears controls and pending input. Transient feedback uses a separate 96-slot pool, so cosmetics cannot consume gameplay task slots. Nuke flashes, shock rings, explosion glows, points and damage indicators stop with gameplay. Retry clears old feedback and delayed impacts. Exit cancels the owned animation frame, clears pending work, disposes the renderer and closes the child audio context. Host loading/close watchdogs intentionally use wall time; they do not mutate gameplay.

This is a compiled-JavaScript local adapter, **not a browser SalvoScript VM**. Sublevel Five still has its own random-number calls, raycasts and floating-point geometry. Fixed cadence is verified; bit-identical native/WASM Zombies replay, network co-op and complete state serialization are not implemented. Weapons/HUD preferences stay in the sandboxed child document. Its local records cannot award authoritative multiplayer progression.

## Authoritative prediction

`prediction-history.js` preallocates 180 seven-int16 input frames and uint32 sequence IDs. Captured input is copied into owned storage. Acknowledgements advance the ring head; replay visits remaining frames in order without per-input objects, slices or shifts during traversal. Existing 180-input / 256 KiB backlog limits reconnect for a fresh baseline instead of silently dropping history. Disconnect/new welcome clears the ring. This holds three seconds at 60 Hz; it does not authorize arbitrary client timing.

Reconciliation restores shared C++ movement, weapon and relay-carry state plus authoritative down/revive flags, then replays pending input through the C++ predictor. Downed clients cannot predict shooting or weapon switches. Combat intent cancels predicted reviving. The server decides damage, rescue completion, scoring, inventory, script tasks and random outcomes. Presentation smooths small position corrections afterward.

Protocol 2 and the existing 32-float mode, 24-float entity, 33-float movement and 30-float weapon layouts remain intact. The mode block is mode-specific data, not a spare script heap. Tick/ack values remain integer packet headers; do not round uint32 counters through float32. General predicted SalvoScript needs an explicitly versioned replication schema, native-compatible operations, bounded validation and parity tests. Arbitrary server VM variables cannot be reconstructed from the current mode block. This pass does not claim to implement that.

## Corrected Epic sources

- Epic's [3 November 2026 announcement](https://x.com/UnrealEngine/status/2117603978489811012), independently retrieved after the supplied screenshot, confirms UE5.9 Preview for the following week and **Web as a target platform**, plus AI, rendering and animation updates. It supersedes June's statement that 5.9 was only a reserved option. The post does not provide browser compatibility, bundle-size measurements or a SALVO determinism guarantee.
- Epic's [22 June 2026 roadmap](https://www.unrealengine.com/news/the-road-to-ue-6) describes Verse/Scene Graph, UE6 early access targeted for the end of 2027 and full release 12–18 months later. Actors and Blueprints remain in early UE6, with eventual deprecation and conversion tools once the new framework matures. This is not an already-shipped converter for SALVO.
- Epic's [Verse glossary](https://dev.epicgames.com/documentation/fortnite/verse-glossary) describes failure contexts, `decides` and `transacts`. Catching an exception does not undo JavaScript state writes. A synchronous `while` with a placeholder `sleep` does not suspend; cooperative tasks require resumable state and scoped cancellation. Verse transactions do not replace SALVO's network acknowledgements.

Keep rule interfaces, schemas and tests independent of rendering. Evaluate the real UE5.9 web toolchain when available with a small shared-core scene and measured loading, memory, input/audio and native/web replay checks. There is no demonstrated 90% search-and-replace port to Verse. Backend SalvoScript's existing syntax/effect checks remain the supported language surface. No pretend Verse polyfill or engine migration is shipped here.

## Checks

```sh
python3 make.py
python3 tools/build_web.py
node test_zombies_clock.cjs
node test_prediction_history.cjs
python3 test_zombies_browser.py
python3 test_zombies_offline.py
python3 test_gunplay_browser.py
```

C++ tests must be compiled, not run through Python. Use `sh tests/run_native.sh`, `node test_team_survival.mjs` and the parity commands in HOLDOUT.md / VERSUS-MODES.md. FRONT-END-VERIFICATION.json records the exact final build and evidence. Human playtesting and production hosting remain separate.
