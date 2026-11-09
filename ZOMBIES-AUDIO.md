# Zombies audio accessibility

Sublevel Five inherits the device's **Sound captions** and **Visualize sound effects** preferences when it launches. Both default off and remain independent. Its pause menu can change either preference; the authenticated iframe bridge saves the change back to SALVO. Old caption-stack settings do not opt anyone in.

Enabled captions use at most two rows in the lower subtitle area. Optional outline icons and short arcs surround an open aim center. Both use SALVO's ivory, charcoal and muted accent colors, ignore pointer input and have no flashing animation. Classic, Compact and Minimal HUDs share these controls. The touch layout reserves space between movement and action controls; desktop timers move above enabled captions.

## Actual sound sources

| Sound | Maximum distance | Icon color |
| --- | ---: | --- |
| Moving undead footsteps | 10 m | Ivory |
| Undead groans | 26 m | Ivory |
| Boards being torn away | 20 m | Amber |
| Shrieker scream | 32 m | Coral |
| Burning undead | 32 m | Amber |
| Explosions | 40 m | Coral |
| Landed monkey cymbals | 24 m | Gold |
| Grenade bounce | 20 m | Amber |

The real sound-emission functions provide positions and pre-volume gain. Wall and closed-door occlusion attenuates and filters those sounds before the shared audibility gate; see ZOMBIES-OCCLUSION.md. These gates apply to both audio and accessible feedback, including when effects are muted or Web Audio is unavailable. Audio panning now follows the player's view correctly, and explosions have distance attenuation. Sources outside their range, below the gain threshold or without valid positions produce no cue. A sound within 0.25 m can play without inventing a direction. Own weapon/footstep sounds, purchase/reload sounds and global round/power/Nuke stingers are omitted. This adds no actor locator, loot scan or new ambient sounds.

Eight camera-relative sectors show at most one icon each. Higher-priority threats win; repeated events in one world sector merge. Captions last 2.2 seconds, while rings last 0.85–1.8 seconds depending on the sound. Each independent buffer holds at most twelve transient events. New emissions refresh them; silent sources do not. These are short emission bearings, not continuous enemy tracking.

## Runtime boundaries

Expiry uses Sublevel Five's existing 60 Hz local clock. There are no added browser timers, async task stacks or delayed audio-event queues. Pause, retry, completion, overrun, hidden tabs, page exit and disposal clear both buffers. Resume never replays discarded events. Leaving removes the child renderer and closes its audio context through the existing lifecycle.

These additions do not change native C++/WASM state, network packets, Rust services or replay ID `2q5lz7`. The isolated Zombies game remains browser-local. Seeded option-on/off tests verify equal local gameplay and RNG results; that is not a claim of native/WASM Zombies parity or multiplayer support. The original uploaded HTML is unchanged.

## Verification

- `node test_zombies_audio.cjs`: spatial eligibility, pan/direction, category ranges, explosion attenuation, merging, priority, separate expiry and bounded buffers.
- `python3 test_zombies_audio_browser.py`: both shipped builds, default-off settings, authenticated preference round trips, keyboard controls, real sound functions with no audio context, actual moving enemies/board tears/explosives/monkeys, rendered Web Audio signals, option parity, cleanup, redeploy inheritance and desktop/touch HUD bounds.
- `python3 test_zombies_visual.py`: desktop and actual emulated touch navigation, pause toggles and screenshots.
- Existing Zombies gameplay/offline tests and native caption/visual-cue browser tests check integration regressions.

Human listening, readability and physical-device performance remain open. Voiced-dialogue subtitles, animal sounds, missing companion art, network co-op and Theater recording are separate work. No artwork, recordings, libraries or runtime services were downloaded for this feature.
