# Environmental audio and runtime contracts

`runtime-contracts.js` provides renderer-independent presentation primitives: a serializable uint32 seeded random stream and a fixed-capacity queued event bus. The native simulator and Sublevel Five's existing fixed-step clock continue to own gameplay time. These contracts do not make JavaScript audio part of deterministic gameplay or client prediction.

`acoustic-scene.js` adds a generated room response and an adaptive environmental mix to SALVO's existing procedural foley, weather and music. Its event bus drives mix changes, and its seeded stream generates the impulse and ambience buffers. No Saltline source, sample or shader is embedded.

## Runtime API

```js
const scene = SalvoAcousticScene.create(audioContext, {
  effects: sfxBus, ambience: ambienceBus, output: masterOutput
});
const interior = SalvoAcousticScene.enclosure(acousticWorld, listenerPosition, isBoxActive);
scene.update({
  dt: displayDeltaSeconds,
  waveActive: authoritativeWaveIsActive,
  nearbyThreat: confirmedPveThreat,
  interior,
  active: sessionCanPlayAudio,
  ambience: ambienceVolume > 0,
  effects: effectsVolume > 0
});
scene.combat(); // short presentation envelope; no gameplay scheduling
scene.clear(); // stop and disconnect nodes, retain generated buffers for reuse
scene.pause(true); // clear, then reject updates until pause(false)
scene.dispose(); // clear, release buffers and event subscriptions permanently
```

An optional finite `intensity` input replaces the derived exploration/nearby/wave target. The adapter smooths the target from 0.15 exploration, through 0.60 nearby threat, to 1.00 active wave/combat. Explicit values remain within 0.15–1.00. Attack/release smoothing uses elapsed display time, capped at 250 ms, and is identical at 20–144 FPS for equal elapsed time. Paused, hidden, seeking, reconnecting or otherwise inactive sessions must call `clear()` or supply `active:false`.

Five physical AABB probes estimate enclosure. Existing destroyed/script-created geometry filters apply. A ceiling contributes more than lateral walls; this approximates room acoustics, not ray-traced propagation. Sample enclosure at the existing 150 ms acoustic refresh cadence, then smooth the result. Restrict unconfirmed proximity cues to PvE; competitive music must not reveal unseen enemies.

The existing music bus remains off by default. Its sparse match arrangement reads the scene envelope and adds a quiet intermediate pulse under pressure. Gunfire/explosions still duck it. Interface sounds and music remain dry; effects feed a low-level reverb return after the effects-volume control, and the master output controls both dry and reflected energy. Existing volume sliders retain their ownership.

## Bounds and lifecycle

- Two simultaneous ambient loops: exterior wind and an interior room tone, both generated locally.
- One stereo convolution response at the native AudioContext sample rate, up to 950 ms and capped at 91,200 frames (729,600 bytes). Convolver buffers must match the device rate; only ordinary source loops remain 24 kHz.
- All three cached buffers together: 623,160 bytes at 44.1 kHz or 652,800 bytes at 48 kHz; a hard maximum of 1,017,600 bytes at higher rates. Buffers are generated lazily on first active playback.
- Pause/exit/focus loss stops and disconnects the graph. Re-entering reuses buffers; disposal releases them.
- `stats` exposes active/reverb/unavailable state and allocation error text, voice counts, start/stop totals and retained bytes. `events.stats` exposes bounded queue delivery, drops and callback errors.
- Permanent Web Audio allocation failure is latched until an explicit lifecycle reset, preventing allocation retries every frame. If a browser has no convolver, `stats.reverb` stays false while ambient loops continue.
- Event queues and listeners have fixed capacities, stable subscription order and explicit backpressure. Events published during delivery wait until the next flush. Reset/dispose cancels queued generations.
- The new graph adds no network fields, simulation calls, wall-clock timers or script tasks.

## Validation and limits

`node test_runtime_contracts.cjs`, `node test_acoustic_scene.cjs` and `node test_music.cjs` exercise replayable RNG, event capacity/order/cancellation, envelope cadence, actual acoustic geometry queries, generated buffer properties, dry-route preservation, voice/cache limits, mute/pause/failure/disposal, and the music consumer. `python3 test_acoustic_scene_browser.py` verifies the integrated Web Audio lifecycle in both built outputs after bundling.

This is an adaptive presentation graph, not a complete acoustic simulation. It does not implement measured impulse responses, source-specific ray tracing, hallucinations, Poolrooms zones or a replacement soundtrack. Subjective mix balance still requires listening on headphones, speakers and mobile devices.
