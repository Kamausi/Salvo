# SALVO · Pier 07

Pier 07 is the eighth Classic map in [SALVO](../../README.md), an unreleased browser FPS. The workshop and warehouse both connect to the open quay. For a local match, open the top-level [index.html](../../index.html) and choose **Multiplayer → Standard → Custom match → Pier 07 → Deploy locally**. The [map guide](../../README.md#vellara-waterfront--pier-07) lists the supported modes.

## Classic integration

Classic uses the [scene definition](src/world.mjs), baked lighting and materials in this directory. The [bundler](../../tools/studio/pier_classic.py) includes the scene in the game. The [renderer adapter](../../src/environment/quay/classic.js) uses Classic’s camera and Three.js instance. The [layout adapter](../../src/environment/pier-layout.js) puts the matching collision geometry into the 60 Hz Classic simulation. Classic supplies controls, actors, HUD, sound and Theater. Run the [integration checks](../../docs/environment-checks.md#check-the-waterfront-in-classic) from the repository root.

## Developer reference

The original six-person patrol is retained here for scene work, capture and renderer comparisons. The goal is to clear the patrol within 90 seconds. Cover breaks sight lines and gives health time to recover. All instructions and measurements below concern this developer reference. Keep its results separate from Classic matches.

![First frame of the original patrol recording](docs/stills/gameplay.jpg)

### Run the patrol

Run the following commands **from this directory** with Python 3.

```sh
python3 -m http.server 8931 --bind 127.0.0.1
```

Open the [patrol reference](http://127.0.0.1:8931/) in a current desktop browser supporting WebGL 2 and choose **Deploy**. For a portable copy, run `python3 tools/standalone.py` and open `SALVO-Pier-07.html`. The bundle includes the renderer, models, textures, lighting, sound generation and worker. If a managed browser blocks local HTML, use the loopback server.

| Action | Desktop | Gamepad during play |
| --- | --- | --- |
| Move, look | WASD, mouse or arrows | Left and right sticks |
| Sprint, jump | Shift, Space | Left stick button, south face button |
| Hold crouch | C | East face button (B or Circle) |
| Aim, fire | Right and left mouse buttons | Left and right triggers |
| Reload | R | West face button |
| Pause, resume | P or Escape, then Resume | Start / Options |
| Deploy, resume | Enter or the main action button | South face button or Start |
| Restart from pause or results | Restart or Play again | North face button |

The first connected standard-mapped controller is used. Sticks and triggers held across pause or restart must return to neutral before the next action.

Without pointer lock, drag to look and click to fire. F also fires. The browser's reduced-motion preference reduces camera movement. The local patrol uses a 120 Hz movement loop. It has no multiplayer, cloud save or progression.

The ambient mix follows the listener. Seawater, wind, branches and rigging are strongest outdoors. The workshop and boathouse have separate early reflections. Pausing suspends the audio context and restarting clears the previous effects and resets the shoreline loop. No microphone or network access is used.

## Graphics and measurement

The patrol runs Three.js r187 on WebGL 2. Its served and portable versions use the same two local modules. See [the renderer recipe](docs/ASSETS.md#renderer) for the pinned inputs. Confirm the loaded revision in the browser console with `salvo.stats.three`.

The default uses the window's physical drawing-buffer dimensions. Append a query string to the game URL for a controlled run.

| Option | Effect |
| --- | --- |
| `?low=1` | Use CSS pixel dimensions, lower reflection resolution and fewer AO and light-shaft samples |
| `?w=3840&h=2160` | Request native UHD. Use a 16×9 viewport for accurate presentation |
| `?bench=1080` or the **1080p test** button | Play the scripted 20-second input path at 1920×1080, then save measured frame intervals locally |
| `?bench=4k` | Run the same test at 3840×2160 |
| `?hdr=1` | Request optional WebGPU extended-range output on a supported HDR display in a secure context |

Keep the tab in front. The live test measures browser animation callback intervals. It records mean FPS, frame-time percentiles and counts of intervals over 17 ms and 33.34 ms. The display may present at a different cadence. Choose **Save results** after each test and reload the page for the next run. Record the Mac model, GPU core count, refresh rate, browser version and power mode alongside the report. Run the same route three times after warm-up. A native resolution or encoded frame rate alone cannot establish a hardware performance result.

The optional WebGPU output currently copies the linear scene using a synchronous readback and applies its own extended shoulder. It bypasses the WebGL post effects. Unsupported configurations retain SDR. All normal gameplay and the trailer use WebGL 2.

## Build and verify

The packed assets in this repository are sufficient for offline builds. See [the scene guide](docs/SCENE.md) for geometry, movement routes, light transport and shader conventions, and [the asset record](docs/ASSETS.md) for input provenance and checksums.

```sh
bash tools/check.sh
python3 tools/standalone.py
python3 tools/review.py SALVO-Pier-07-Review.html
```

Use Node 22 or later, Python 3.11 or later, Bash and a C++17 compiler. The checks require no network access. Rebuild the checked-in lighting with `bash tools/lighting.sh 768 4`. This writes new lighting binaries and fresh timing metadata. Inspect changes before refreshing `assets.sha256`. No runtime path tracing is required.

For optional browser tests and capture, install Python Playwright and a compatible local Chromium browser. Set `CHROMIUM` to the executable path if it is outside PATH. The browser test loads the bundled HTML with networking disabled using a local test response. It checks deployment, movement, firing, pause, resume, restart and viewport resize. Use `PIER_BENCH=1` to include the 20-second foreground test. Set `PIER_REPORT` to a JSON file path to retain the callback intervals, GPU description and percentiles.

```sh
python3 tests/browser.py
python3 tests/post.py
node tools/walk.mjs
python3 tools/stills.py
python3 tools/capture.py capture/entry --frame 0
python3 tools/capture.py capture/1080 --width 1920 --height 1080 --benchmark 120
python3 tools/capture.py capture/movie --movie capture/Pier-07.mp4
python3 tools/verify_movie.py capture/movie capture/Pier-07.mp4 --out capture/verification.json
```

The movie commands also need FFmpeg with libx264, AAC, the SSIM, alimiter and ebur128 filters and ffprobe. Use a fresh destination for each take. Allow at least 2 GB working space. On a Linux machine with Mesa and a running X display, `--mesa` selects a headed ANGLE GL session. The browser smoke test accepts `PIER_MESA=1` instead. The command-line benchmark adds a synchronized pixel readback for each measured frame. It excludes four warm-ups and excludes JPEG encoding. Compare like-for-like measurements.

## What the trailer shows

The [original patrol recording](docs/measurements/README.md) used r185 and predates the additional canopy and interior lighting and the latest hillside changes. Use `--archived-r185` with the verifier for those original recordings. The verifier expects r187 for new captures.

The input sequence in `tools/take.mjs` sends movement, look and action values at 60 Hz through the interactive game. It never assigns the player's position, score, health or outcomes. The recording clock samples 480 native 3840×2160 frames at 24 fps over 20 seconds. The camera follows the player at a nominal 1.65 metres. The capture harness leaves the gameplay view in place during the final half-second instead of opening the replay menu.

The offline mix combines the recorded game events with an original score and shoreline sound bed. The video export takes as long as the GPU needs to render every frame. There is no upscaling, image interpolation, camera fly-through or pre-rendered background.

Open [the visual comparison](docs/review.html) to compare the original concept, first lighting pass, revised entry, gameplay capture and eye-height views. Choose **Walk the pier** and select a numbered camera to see the 1080p view from that position. The dashed line connects the cameras through the actual doorways. The amber sector indicates the view direction. The plan shows obstacles at standing height, with taller ones in a lighter tone.

For a review that also shows the sides and rear of each location, capture the remaining headings and embed them in the review file. Each turn advances 60 degrees clockwise or counterclockwise. The ten original views use 1920×1080. The other fifty use 1280×720. These are stills from the WebGL game, captured with actors and HUD hidden for inspection.

```sh
python3 tools/stills.py --turns capture/headings
python3 tools/review.py --turns capture/headings SALVO-Pier-07-Review.html
python3 tests/review.py --turns SALVO-Pier-07-Review.html
```

The viewmodel uses a separate visual prop. The repeated operator and the simplified distant settlement are visible limits of this prototype.

### Recording checks

The stock capture exports 480 canvas frames at 3840 × 2160 and 24 frames per second of game time. The capture clock can advance more slowly than wall time. The encoder writes H.264 in BT.709 with 256 kb/s stereo AAC. A 4× oversampled stereo limiter leaves headroom for encoding. The verification command rejects decoded true peaks above −1 dBTP and measures integrated loudness. The verification command checks the framebuffer size, frame count, track timing, gameplay result and event order. It checks for repeated source images, hashes the ordered sequence of their binary SHA-256 digests and compares the decoded video with each original canvas export using structural similarity. This measures compression loss only. Use the reference comparison and live play to judge the art.

For a live performance test, run the 1080p test in a visible, focused tab. Save the JSON along with the machine model, display refresh rate, OS, browser version and power mode. Report the median and 95th-percentile frame time alongside mean FPS. A 60 Hz frame has 16.67 ms. Prefetching and cold startup belong in a separate run.
