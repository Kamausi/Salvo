# Survival and rendering integration

> This document records an earlier release. The [active browser builds](docs/studio-stack.md#renderer-compatibility) now use Three.js r187 and WebGL 2.

This pass extends the existing Holdout mode, shares equipment geometry, and adapts one licensed component from Claude-of-Duty. SALVO remains a Three.js r128 browser client with a shared native/WebAssembly C++ simulation. See [HOLDOUT.md](HOLDOUT.md) for the player rules and server settings.

## Source review

Reviewed [mshumer/Claude-of-Duty](https://github.com/mshumer/Claude-of-Duty/tree/d9b237b75c9304ab8d9ef4cfa0c3568c7c11a853) at commit `d9b237b75c9304ab8d9ef4cfa0c3568c7c11a853`: its MIT license, README, renderer entry/exposure code, prewarm/registry code, world builder, particle pool and light pool. Its renderer uses Three.js r180, so wholesale renderer replacement would require a separate migration.

**Actual reused code:** `src/fx/lights.js`, adapted in `vendor/claude-of-duty/light-pool.js`. The pool keeps lights attached and visible at zero intensity while idle, so bursts do not change the shader's light count. SALVO injects its own Three.js version, uses two slots, adds reset/input guards and removes upstream renderer registration. The full MIT notice is embedded in the shipped script and included separately in the archives. `PROVENANCE.json` records the source commit and upstream file hash. No other source or assets from that repository were copied into the game.

The War Fantasy pitch supplied no source or assets to integrate; no code or narrative content from that game is claimed here. Its authorship/development-history claims and the pasted Witcher technical/marketing figures were not independently verified in this pass.

## Implemented

- Holdout: solo, duo, trio or squad; 10 waves, 20 waves or endless; scaled enemy budgets; bounded reinforcement queues; mixed rush/marksman/heavy infantry; recurring bosses and damageable gunship waves; a fifth support-purchase depot using the existing streak inventory.
- Shared assets: construct all 13 grenade/equipment prototypes once, then share geometry and materials across 24 slots. Each instance retains its own transforms, visibility and rotating radar dish. Debris boxes also share one geometry. This is a flyweight change; it does not reduce mesh count or claim to batch these dynamic objects into one draw.
- Combat lighting: two fixed explosion/flash lights from the attributed pool, plus two fixed lights for the strongest nearby fire zones. All 12 fire-zone meshes remain. Lighting no longer adds/removes a PointLight for each visible fire zone. Flashes can overlap, and match changes clear intensities.
- Automatic resolution: sustained frame-time percentiles, recent nonblocking GPU timing where available, and CPU-time checks determine when to reduce the 3D drawing buffer. The controller avoids lowering resolution for measured CPU pressure, ignores long suspension/loading gaps, waits before changes and recovers gradually. Unsupported/disjoint GPU timers fall back to frame timing with CPU checks. Manual graphics presets remain fixed. HTML HUD text retains its CSS-pixel dimensions.
- Diagnostics: exported reports include resolution-controller state; GPU summaries can use a recent window rather than old loading samples. No forced GPU synchronization or simulation tick changes were introduced.

## Measurements and checks

| Grenade/equipment pool | Before | After |
| --- | ---: | ---: |
| Mesh instances | 960 | 960 |
| Unique geometries | 960 | 40 |
| Unique materials | 58 | 12 |
| Geometry attribute/index bytes | 1,843,392 | 76,808 |

That is a **95.8% reduction in this pool's geometry storage**, not total game memory. The real-browser check covers standalone HTML and modular web builds, instance-local radar rotation, purchases through keyboard input, support activation, and mode cleanup. A 1920×1080 drawing buffer scales to 1056×594 at 55%, while the wallet's DOM bounds remain identical. Desktop and landscape-mobile screenshots cover the existing HUD style.

With zero, one and twelve fire zones, the automated scene retains five visible point lights (including the existing weapon light) and the same shader-program count. Exact counts can vary with other scene content. The tradeoff is a small fixed lighting cost even while idle, with only two fire zones illuminating nearby geometry at once. These are allocation/render-behavior checks in Chromium with software WebGL, **not evidence of 60 FPS on physical devices**.

Simulation checks cover all seven maps, five reachable depots, support eligibility/price changes, bounded late waves, aircraft damage/crashes, 10/20/endless targets, native/WASM parity and unchanged checksums in the other 18 modes. Real-server tests cover one to four defending seats, overflow rejection, recipient-specific wallets, held purchases, reconnects and replay checksums. See the release verification report for checks actually run against the delivered build.

## Applying the supplied optimization examples

UE5 `UE::Tasks`, Lumen CVars, Nanite and TSR are engine-specific APIs and are not available in SALVO. The implemented equivalents are shared assets, bounded light work and measured render-resolution control; no Nanite, Lumen, DLSS or temporal upscaler is claimed.

Verse `spawn` and `Sleep` are cooperative scheduling, not CPU worker threads. Starting a new proximity loop on every polling interval can accumulate overlapping tasks; it is not an optimization by itself. SALVO's backend script scheduler already has lifecycle and cancellation tests. Moving authoritative work to workers or skipping gameplay updates based on viewer distance would need a separate determinism/authority design. This pass changes presentation budgets and bounded survival scheduling without altering the fixed 60 Hz gameplay clock.

Human survival balance, physical-device performance, production hosting, new enemy models, attack dogs, sentries and authored narrative missions remain separate work. Player scripting stays backend-only; map building remains deferred.
