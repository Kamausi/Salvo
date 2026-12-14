# Pier 07 performance and recording

## Current lighting and terraced coast

These runs use commit [a60359e](https://github.com/Kamausi/Salvo/commit/a60359eb04ee6ee3d6b9c67bfee81bbfa29e25bf) on Linux with four CPU cores, Chromium 156 and Mesa llvmpipe through ANGLE. They ran sequentially, with the same gameplay route. There were 198 spatial batches and 307,610 scene triangles including scatter. WebGL rendered into a linear HDR buffer for SDR presentation.

| Run | Samples | Mean FPS | Median ms | P95 ms |
| --- | ---: | ---: | ---: | ---: |
| [1080p foreground callbacks](terraces-foreground-linux.json) | 16 | 0.76 | 1,066.60 | 5,516.50 |
| [1080p synchronized readback](terraces-1080-linux.json) | 48 | 0.60 | 1,620.15 | 2,089.00 |
| [Native UHD synchronized readback](terraces-2160-linux.json) | 8 | 0.29 | 3,469.45 | 4,140.80 |

**The 60 FPS target remains unverified on Apple Silicon.** This software rasterizer missed the frame budget. The foreground test sampled the whole match over 20.92 seconds, with 14 of 16 callback intervals longer than 33.34 ms. The other two runs sampled the opening after four warm-up frames each. They wait for a pixel to come back from WebGL. The P95 of eight samples is their maximum. Workload, warm-up and scheduling affect all three measurements. The figures do not establish speedups over earlier sessions.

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

The [recording session](waterfront-session.json) uses the same waterfront renderer as the table above, before the follow-up lighting pass. The fixed-clock route finished at 19.492 s with 1,285 points. The capture exported 480 UHD frames in 1,483.81 s before encoding. The [83 recorded events](waterfront-events.json) also drive the offline sound mix. Both tracks run 20.000 seconds.

The [verification report](waterfront-film.json) checks all 480 source JPEGs for duplicates, hashes their ordered binary digests and compares each decoded frame against its source. Mean SSIM was 0.9776, with the lowest value of 0.9709 on frame 353. This measures the fidelity of the encode. The delivery MP4 has SHA-256 `02138f6c6167c73d3d2fbfb6281c66fb31883f278c743287ae9be387612f0351`. GPU, browser and encoder differences can change a re-rendered file's checksum.

## First infantry build

These records describe commit d929244 on the codex/pier-07 branch. They apply to this early checkpoint only.

| Linux x86-64, Chromium 156, ANGLE GL, Mesa llvmpipe | Frames after warm-up | Mean FPS | Median ms | P95 ms |
| --- | ---: | ---: | ---: | ---: |
| 1920 × 1080 | 48 | 0.68 | 1277.45 | 2313.80 |
| 3840 × 2160 | 8 | 0.46 | 2150.85 | 2362.20 |

The capture machine had a four-core CPU quota and software rasterization. These short, synchronized samples from the opening route include the cost of a one-pixel GPU readback. Shared compute load varies. The 1080p and 4K sample windows differ in length. Both are far below real time. Apple Silicon and physical HDR are untested. Run the in-game 1080p test on target hardware for real presentation timing.

The 20-second trailer rendered 480 native frames in 984.73 seconds before video encoding. `session.json` stores the actual framebuffer, player result and capture time. `events.json` contains the recorded actions used for the stereo cue. The original checkpoint MP4 had SHA-256 `616dd070175188d32fe494e02b6f9b53da240514899502de210afc7a53c457ec`.
