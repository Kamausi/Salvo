# Optional sound captions

Settings → Audio & HUD → Sound captions enables sound names and broad directions in the lower subtitle area. The separate `soundSubtitles` preference defaults **off**, saves on this device, and ignores the removed legacy `captions` setting. Visualize sound effects remains a separate default-off switch. Either can be enabled independently. A settings preview does not enable either feature or publish game events.

The supported sounds are gunfire, explosions, grenade bounces, helicopters, material footsteps, native Battle Royale/Extraction supply caches, and occupied tanks/jeeps. They use the existing audio event hooks and physical audibility calculations before user volume, so muting effects or having no AudioContext does not remove the accessible presentation. Own footsteps, gunfire and occupied vehicle cues, silent/airborne footsteps, missing positions and sub-threshold sounds remain suppressed. Directions are relative to the current camera; this is not a universal-range locator.

At most two captions are visible. Repeated sounds in the same world sector merge; combat takes precedence over footsteps and supply beacons. The presentation model keeps no more than twelve transient entries and four currently audible world sources, with no delayed queue or timers. Transients expire after 2.2 seconds without a repeat. Live cache/vehicle entries have no expiry tail: opening a cache, leaving/destroying a vehicle or losing audibility removes the entry immediately. Text is written through `textContent` from a fixed sound dictionary.

Captions use the existing ivory text and charcoal background, ignore pointer input, and have no pulsing animation. The main HUD places them below aim and above its bottom prompts; the narrowest landscape touch layout uses the free lower-right subtitle area to avoid ammo and buttons. Theater reserves clearance above its actual toolbar height, including wrapped controls. Two DOM rows are reused, and unchanged text does not rewrite them. Menus and default gameplay retain their existing layout.

Pause, menus, retry/new match, replay pause/seek, photo mode, killcam, chat composition, hidden tabs, page exit and pending/lost connections clear or suppress caption state. Resume does not resurrect discarded events. All clocks and state are presentation-only; the C++ simulation, WASM, network packets, Rust services and replay build ID are unchanged.

## Verification

- `node test_sound_captions.cjs`: bounded merging, priority, directions, live-source removal, independent opt-in, audibility guards, expiry and lifecycle cancellation through the real adapter.
- `python3 test_sound_captions_browser.py`: both shipped clients; keyboard-operated setting/preview and reload persistence, legacy preference isolation, actual sound hooks with muted/no audio context, lifecycle clearing, unchanged simulation checksum, desktop/mobile bounds, touch-button clearance, replay toolbar clearance and screenshots.
- `python3 test_combat_audio_browser.py`: actual audio/frame hooks, native movement and silence/airborne/vehicle flags also check optional footstep captions.
- `python3 test_world_audio_browser.py`: actual native cache buys and vehicle board/drive/exit, remote driver/passenger/wreck fixtures, live caption removal, muted/no-context behavior and lifecycle checks in both builds.

Sublevel Five Zombies also inherits the same saved preferences and exposes independent pause-menu switches. Its own eight sound categories, local-clock expiry, bounded buffers, layout and verification are described in ZOMBIES-AUDIO.md; its sound ranges and lack of wall occlusion differ from the native modes above.

Sound captions now cover supported effects in Multiplayer, Holdout, Battle Royale, Extraction, Zombies and Theater. Voiced-dialogue subtitles and animal sounds remain separate. Human readability/listening tests and physical-device performance tuning remain open. No artwork, audio downloads, external dependencies or gameplay protocol fields are added.
