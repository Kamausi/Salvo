# Sublevel Five — SALVO Zombies

## Where to play

Press any button → **Survival → Zombies → Start Zombies**. Holdout remains the other Survival lobby. **Contagion is now Multiplayer → Standard**, with its own playlist and the existing infected-versus-survivors rules. It no longer has a separate Survival lobby.

The Zombies implementation comes from the supplied `index.html` titled **Sublevel Five**, not from renaming Contagion or Holdout. The original 217,184-byte upload is retained unchanged at `vendor/sublevel-five/original.html`, SHA-256 `56621bb56b33dc007342daaec28329d0590a0bd8f2ad70ca5fc68b4ae9cda7ff`. Editable runtime source is in `modes/sublevel-five/`.

## Supplied gameplay retained

- Four connected sectors: Intake, Laboratory, Generator Hall and Crypt. Four purchased doors change collision/navigation access and enable additional spawn windows.
- Escalating rounds, up to 24 living enemies, 14 six-board barricades, rebuilding points and a per-round repair reward cap.
- Starting pistol and 500 points; five wall weapon buys, ammunition, the moving Mystery Crate, power switch, six perks, Upgrade Bench and powered fire trap.
- Frag grenades, claymores, knife upgrade, cymbal-monkey lures, weapon swapping and finite reserve ammunition.
- Max Ammo, instant kills, double points, Carpenter, Nuke, Fire Sale, Death Machine and Bonfire Sale effects.
- Thief rounds, burning enemies, shriekers, crawling/rising enemies, staggered spawning and stuck-enemy requeuing.
- Solo Quick Revive, downed pistol combat, sprint stamina, touch input and controller support.

These are the supplied game's rules. This is not a claim of exact retail Call of Duty rules or assets.

## Changes made for SALVO

- Dedicated lobby, home/back flow and return-to-lobby actions from pause and results. Endless, 10-round and 20-round sessions; Recruit, Standard and Veteran damage settings. A round target completes only after its horde is cleared. Results distinguish completed rounds from the round reached at death.
- First-person and original over-shoulder cameras. Seven weapon appearances reuse SALVO's actual meshes, textures and fitted gloves. They keep Sublevel Five's weapon statistics. Weapons are built once per mode and reused by the viewmodel/world displays.
- SALVO typography and charcoal/ivory/olive presentation. Classic, Compact and Minimal Zombies HUD layouts are saved independently from the multiplayer HUD. Compact is the default. No sound captions or visual sound cues were enabled by this change.
- An optional Gears-inspired active reload. Press reload again between 55% and 68% to finish early. A miss adds 0.75 seconds; only one attempt is permitted per reload. It changes reload time, not bullet damage. Off by default, local Zombies only.
- Shared FOV, sensitivity, ADS sensitivity, keyboard movement/combat bindings, master/effects/ambience levels, HUD scale and reduced-motion preference. Zombies-specific camera, difficulty, session and HUD settings persist. C places a claymore; the pause screen lists controls. Controller inputs are forwarded by SALVO, including pause-menu resume/back. Gameplay delays for auto-reloading, melee impacts and the Nuke pickup pause with the game and are cleared on retry. Holding a reload key does not accidentally trigger a timed-reload attempt.
- Separate local records per difficulty, with no multiplayer XP, credit, ranked or leaderboard writes. **Run records** opens the existing Career view with the latest 50 runs, lifetime difficulty totals and individual results; see ZOMBIES-RECORDS.md. Returning to SALVO saves the active run, disposes the child renderer and closes its audio context. The parent simulation/render/audio are suspended during Zombies.
- Three.js and fonts are bundled. The modular web target has a content-hashed Zombies document included in the offline cache; the single-file target embeds it. No CDN or companion-model fetch is needed to start.

## Scope and missing assets

Optional sound captions and directional visual cues now inherit SALVO's saved preferences and can be changed independently in the Zombies pause menu. Both default off. Actual footsteps, groans, board tears, special-enemy sounds, explosives and monkey cymbals drive them; see ZOMBIES-AUDIO.md for ranges, cleanup and tests. Spatial sounds now account for solid walls and closed doors, with matching caption/cue audibility; see ZOMBIES-OCCLUSION.md.

The supplied build is **solo and browser-local**. It has not been ported into the native match simulation, and does not support network co-op, authoritative results or Theater replays. Existing SALVO multiplayer, Holdout, Royale and Extraction still use the shared native/WASM simulation. The current native replay build ID is recorded in `web/manifest.json`. The subsequent versus expansion changes that build ID; Zombies continues to use its separate local runtime.

The upload contained the HTML only. The zombie/witch models, animation JSON, crow, crate, plank, object-pack and three machine models it references were not attached. See `vendor/sublevel-five/PROVENANCE.json` for the exact filenames. Their supplied procedural fallbacks remain in use; optional birds/custom character art are unavailable. SALVO's weapon/hand models are included through the adapter. This is not a claim that the absent custom models were recovered.

The exact original upload and its provenance are in the source package. It is retained as input evidence, not used as an external executable or as instructions for this project.

## Build and verification

Gameplay now uses the bounded 60 Hz clock in `local-clock.js`, including input actions, delays and transient feedback. Pause freezes it; retry cancels pending work; exit cancels the animation frame and closes the child audio context. RUNTIME-BOUNDARIES.md documents capacities, catch-up behavior and the distinction between fixed cadence and complete native replay determinism. `node test_zombies_clock.cjs` checks deadlines, FIFO ordering, saturation and cancellation. The browser suite also checks actual game timers at 30/60/120/144 Hz, pause before a Nuke impact, retry cancellation, input-at-tick behavior and closed audio on exit.

`python3 make.py` builds the standalone game and `python3 tools/build_web.py` builds the hosted/PWA version. `tools/build_sublevel.py` assembles the isolated mode from its layout, CSS, gameplay and lifecycle adapter; `tools/build_fonts.py` supplies the same licensed fonts to both front ends.

`python3 test_zombies_browser.py` runs actual Chromium gameplay/lifecycle checks against both targets. Its internal inspection probe is injected into test responses only and is absent from release files. Tests cover real headshot raycasts and ammo use, remapped Use/proximity/insufficient funds, purchased doors, power and upgrades, barricade reward caps, Mystery Crate, solo revive, Thief spawning, timed reload hit/miss/lockout, controller pause/resume, round-target records, rejected foreign result messages, disposal and Contagion deployment from Standard. `test_front_end_browser.py` continues to check navigation, loadout geometry, purchases, settings, existing deployments and responsive bounds.

`test_zombies_visual.py` checks desktop/touch layouts and saves screenshots. `test_zombies_offline.py` exercises deployment after disconnecting the standalone page and reloading the cached web target. This environment blocks direct `file://` navigation, so the standalone document is initially loaded over localhost for that test.

Human balance/playtesting, network co-op and replacement of absent companion art remain open.
