# Pier 07 first infantry build

These records describe commit d929244 on the codex/pier-07 branch. They apply to this early checkpoint only.

| Linux x86-64, Chromium 156, ANGLE GL, Mesa llvmpipe | Frames after warm-up | Mean FPS | Median ms | P95 ms |
| --- | ---: | ---: | ---: | ---: |
| 1920 × 1080 | 48 | 0.68 | 1277.45 | 2313.80 |
| 3840 × 2160 | 8 | 0.46 | 2150.85 | 2362.20 |

The capture machine had a four-core CPU quota and software rasterization. These short, synchronized samples from the opening route include the cost of a one-pixel GPU readback. Shared compute load varies. The 1080p and 4K sample windows differ in length. Both are far below real time. Apple Silicon and physical HDR are untested. Run the in-game 1080p test on target hardware for real presentation timing.

The 20-second trailer rendered 480 native frames in 984.73 seconds before video encoding. `session.json` stores the actual framebuffer, player result and capture time. `events.json` contains the recorded actions used for the stereo cue. The distributed MP4 has SHA-256 `616dd070175188d32fe494e02b6f9b53da240514899502de210afc7a53c457ec`.
