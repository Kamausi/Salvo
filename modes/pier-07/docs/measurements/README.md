# Pier 07 performance and recording

## Three.js r187 image comparison

The offline r185 and r187 exports matched at all ten walking stops in Chromium 156.0.8078.79 on Linux with Mesa software rendering. The comparison covered 5,184,000 RGB pixels. It checks the scene at these viewpoints only. The recorded frame times and movies below still use r185.

Both exports used `?capture=1&w=960&h=540`, the [walking cameras](../../tools/walk.mjs) in route order at 1.65 m, and the [stills procedure](../../tools/stills.py) with one frame at 1/60 s after each post history reset. Each canvas was read as PNG. In alphabetical order by stop ID, the concatenated decoded RGB bytes produced SHA-256 `54f3fe732f8a5e19115bb32c459584fc095173d822a935a7a0f80205db01473c` on both revisions. Different drivers can produce different pixels.

## Lighting and terraced coast

These runs use commit [a60359e](https://github.com/Kamausi/Salvo/commit/a60359eb04ee6ee3d6b9c67bfee81bbfa29e25bf) on Linux with four CPU cores, Chromium 156 and Mesa llvmpipe through ANGLE. They ran sequentially, with the same gameplay route. There were 198 spatial batches and 307,610 scene triangles including scatter. WebGL rendered into a linear HDR buffer for SDR presentation.

| Run | Samples | Mean FPS | Median ms | P95 ms |
| --- | ---: | ---: | ---: | ---: |
| [1080p foreground 1](terraces-foreground-linux.json) | 16 | 0.76 | 1,066.60 | 5,516.50 |
| [1080p foreground 2](terraces-foreground-2-linux.json) | 15 | 0.73 | 1,033.30 | 5,433.10 |
| [1080p foreground 3](terraces-foreground-3-linux.json) | 18 | 0.88 | 983.30 | 3,749.90 |
| [1080p synchronized readback](terraces-1080-linux.json) | 48 | 0.60 | 1,620.15 | 2,089.00 |
| [Native UHD synchronized readback](terraces-2160-linux.json) | 8 | 0.29 | 3,469.45 | 4,140.80 |

**The 60 FPS target remains unverified on Apple Silicon.** This software rasterizer missed the frame budget. Three complete foreground replays averaged between 0.73 and 0.88 FPS. Their median rate was 0.76 FPS. Of 49 callback intervals, 44 took longer than 33.34 ms. The first run used the offline test response. Runs 2 and 3 loaded the same exported HTML on loopback and pressed **1080p test** on a fresh page each time. The two synchronized tests sampled only the opening after four warm-up frames each. They wait for a pixel to come back from WebGL. The P95 of eight samples is their maximum. Workload, warm-up and scheduling affect all three measurements. The figures do not establish speedups over earlier sessions.

Use the same readback commands as the waterfront run below. To record the foreground test offline in Chromium on a running Mesa display, use the following command in `modes/pier-07`. The `PIER_REPORT` option is available in the test harness accompanying these records.

```sh
PIER_MESA=1 LIBGL_ALWAYS_SOFTWARE=1 PIER_BENCH=1 PIER_REPORT=foreground.json python3 tests/browser.py
```

## Waterfront environment

The renderer and assets are from commit a85a728. The measurements ran on de95222, after the tracer gained the optional scene configuration. This was a Linux container with a four-core CPU limit and Chromium 156 using ANGLE GL and Mesa llvmpipe. The session used WebGL 2, a linear HDR intermediate and SDR display output.

| Framebuffer | Frames after warm-up | Mean FPS | Median ms | P95 ms |
| --- | ---: | ---: | ---: | ---: |
| [1920 × 1080](waterfront-1080-linux.json) | 48 | 0.56 | 1,705.65 | 2,166.70 |
| [3840 × 2160](waterfront-2160-linux.json) | 8 | 0.21 | 4,731.40 | 5,788.70 |

The tests ran sequentially with four warm-up frames each. They include simulation, rendering and a synchronous readback of a pixel. The two sample windows are deliberately short and cover the opening, so the 4K P95 here is the largest of eight values. Neither run measures the full route under a production GPU. Both exceed the 16.67 ms target. The machine, driver, scene complexity and shared compute load can all affect the timings. Apple Silicon performance and physical HDR output remain open.

To repeat these Linux runs with a working Mesa display, run the following in the Pier 07 directory.

```sh
LIBGL_ALWAYS_SOFTWARE=1 python3 tools/capture.py --mesa capture/1080 --width 1920 --height 1080 --benchmark 48
LIBGL_ALWAYS_SOFTWARE=1 python3 tools/capture.py --mesa capture/2160 --width 3840 --height 2160 --benchmark 8
```

For frame pacing on a physical GPU, use the built-in 20-second test in a focused tab and save its JSON. The live test uses browser animation callback intervals with no per-frame readback.

### Waterfront recording

The [recording session](waterfront-session.json) uses the same waterfront renderer as the table above, before the follow-up lighting pass. The fixed-clock route finished at 19.492 s with 1,285 points. The capture exported 480 UHD frames in 1,483.81 s before encoding. The [83 recorded events](waterfront-events.json) also drive the offline sound mix. Both tracks run 20.000 seconds. The final stereo mix measures −16.1 LUFS integrated and −1.8 dBTP after AAC encoding. Only the audio was re-encoded. The H.264 stream retained its SHA-256 digest.

The [verification report](waterfront-film.json) checks all 480 source JPEGs for duplicates, hashes their ordered binary digests and compares each decoded frame against its source. Mean SSIM was 0.9776, with the lowest value of 0.9709 on frame 353. This measures the fidelity of the encode. The delivery MP4 has SHA-256 `14904100b91270913f607677a516b5a0d42487b06ff9339251d5fb2d4c38c071`. GPU, browser and encoder differences can change a re-rendered file's checksum.

## First infantry build

These records describe commit d929244 on the codex/pier-07 branch. They apply to this early checkpoint only.

| Linux x86-64, Chromium 156, ANGLE GL, Mesa llvmpipe | Frames after warm-up | Mean FPS | Median ms | P95 ms |
| --- | ---: | ---: | ---: | ---: |
| 1920 × 1080 | 48 | 0.68 | 1277.45 | 2313.80 |
| 3840 × 2160 | 8 | 0.46 | 2150.85 | 2362.20 |

The capture machine had a four-core CPU quota and software rasterization. These short, synchronized samples from the opening route include the cost of a one-pixel GPU readback. Shared compute load varies. The 1080p and 4K sample windows differ in length. Both are far below real time. Apple Silicon and physical HDR are untested. Run the in-game 1080p test on target hardware for real presentation timing.

The 20-second trailer rendered 480 native frames in 984.73 seconds before video encoding. `session.json` stores the actual framebuffer, player result and capture time. `events.json` contains the recorded actions used for the stereo cue. The original checkpoint MP4 had SHA-256 `616dd070175188d32fe494e02b6f9b53da240514899502de210afc7a53c457ec`.

## Reproducing the current release

An extracted Pier 07 source archive at `d05f764` rebuilt the standalone HTML with SHA-256 `c045d62f209364da728e7005266c5890fcf0411ec83a6b730eeed6f59a6a17de`. That matched the standalone game and the companion file in the linked package.

Running `bash tools/lighting.sh 768 4` inside the extracted copy produced byte-identical `lightmap.bin`, `probes.bin` and `scene.json` on the capture machine. It traced 64,843,008 paths across 83,615 mapped texels and 816 probes at five diffuse bounces. Check their individual hashes in [the asset manifest](../../assets.sha256). The measured bake time in `bake.json` varies each run.
