# Supply and ground-vehicle audio

Nearby unopened Battle Royale and Extraction caches now emit a soft paired supply beacon. Occupied tanks and jeeps have looping engine audio, with pitch following observed movement. These are original SALVO Web Audio synths; no recordings, external services or additional media downloads are required. Riposte's existing licensed footsteps and impacts remain separate.

The existing **Settings → Audio → Visualize sound effects** preference also enables gold supply-crate and white vehicle icons. It remains **off by default**. The icons use the current SALVO sound ring, leave the aim center clear and accept no pointer input. Gunfire, grenade and explosion cues take priority over supply cues. Own vehicle indicators are suppressed for both drivers and passengers, while their engine remains audible. The settings preview and legend include the new categories.

## Sources and limits

- Supply beacons read the eight positions and opened-mask in the existing 32-float native mode snapshot. Opening a cache removes its sound and cue on the next presentation update. This covers both intel and supply caches in Extraction, and weapon caches in Battle Royale. It does not add loot cues to Sublevel Five or Holdout depots.
- Engines read the existing eight-field vehicle output. Only intact vehicles with a driver emit engine sound. Empty vehicles and wrecks are silent. Tank/jeep type selects a different harmonic loop. Pitch changes use bounded observed travel, smooth ordinary motion and discard teleport/seek deltas.
- The maximum source ranges are 24 m for supplies, 80 m for tanks and 65 m for jeeps. Existing physical collision queries muffle and attenuate sound through walls, including destroyed/scripted cover. Distance, wall attenuation and a fade near the range boundary determine audibility. These are category-specific limits, not a universal 250 m locator.
- At most four world voices play at once. Louder sources win, with retention at near-equal levels and a reserved preference for the occupied local vehicle. Optional indicators use the same selected sources and audibility threshold before user volume. They still work when effects are muted or Web Audio is unavailable.
- Engine panners follow current source positions. Continuous cues update while the source emits sound; opening, destruction, exit, range loss and voice-budget eviction remove them immediately. Short combat/footstep events retain their existing emission bearings and expiry.

## Lifecycle and determinism

`world-audio.js` owns presentation state and shared generated buffers. It reads authoritative/replayed outputs without writing the simulation, adding protocol fields, advancing the simulation clock or changing replay ID `2q5lz7`. It uses no timer, task or promise queues. Three lazily generated mono 24 kHz buffers require at most 384,000 sample bytes in memory, shared across voices.

New matches, pause, menus, replay pause/seek, photo mode, killcam, backgrounding, connection loss and page exit stop and disconnect the new voice graphs. Returning creates only currently audible sources; no missed sound queue catches up. Muting effects releases the world voices while leaving enabled visual cues available. A suspended audio context also releases them on the next update. Buffers remain reusable in the shared shell audio context.

## Verification

`test_world_audio.cjs` checks snapshot eligibility, range/occlusion, own-seat priority, movement/teleport handling, 20 Hz snapshot streams at 30/60/144 display FPS, bounded voice reuse, full node disconnection, suspended contexts and finite/unclipped loop buffers. `test_visual_audio.cjs` checks category colors, priority, direction and immediate source removal.

`test_world_audio_browser.py` runs both standalone and modular builds. It renders all three synths through real Chromium Web Audio panners/filters, verifies wall attenuation, performs native cache Use interactions on all three expedition maps in both modes, and boards/drives/exits a native tank. Replicated-output fixtures cover remote drivers and wrecks. It checks lifecycle cleanup, muted/no-context cues and unchanged simulation checksums during repeated audio updates. Desktop/mobile screenshots check the ring's placement; existing material-audio and visual-audio browser tests remain relevant.

Automated signal tests establish non-silent, bounded output; human listening on speakers/headphones, physical-device performance and subjective mix tuning remain open. Optional subtitle-area sound captions are now available independently of the directional ring; see SOUND-CAPTIONS.md. Sublevel Five now has separate sound hooks and optional captions/cues; see ZOMBIES-AUDIO.md. Animal sounds, authored engine recordings and advanced acoustic reflections/diffraction remain separate work.
