# Old Town walk · 4K capture

Each **20-second reel** comes from the [playable browser walk](../README.md#walk-old-town-with-a-body-camera). All 480 frames in each reel came from the game at 3840 × 2160. The footage shows exploration with one actor and no combat. The recorder advances the game a frame at a time. Playback at 24 fps gives no measure of the live frame rate.

## Daylight

[Build df5bd07](https://github.com/Kamausi/Salvo/commit/df5bd07e81a40a15cdbcf9b9b6c1d9541e3a95ac) includes the East Bakers’ Row pass. It predates the changes to the two workrooms on Tanners’ Lane.

![Six in-game views of West Gate, La Fonte, the account book, the bakery, the fountain square mosaic and the water in the basin](visual-targets/frames/vellara-daylight-reel.webp)

*Read left to right, then down. The frames are at 3, 7, 11.96, 15.96, 18 and 19.96 seconds. The [daylight input route](#optional-daylight-route) visits the two shops with books and bread in succession. Listen for the brief change from hard floor to carpet near 9.96 and 13.92 seconds. The last two images show the approach to the fountain and the view over the rim.*

The separate `SALVO-Old-Town-Daylight-4K.mp4` review copy is 82,408,736 bytes. Its SHA-256 is `5d0b1050d615622ffa32d47f6490088162cd5c3a28840bbf2a0bb2cfa92ed239`.

| Daylight check | Result |
| --- | --- |
| Route | The simulation reproduced all 480 logged camera poses. The camera travelled 29.10 m horizontally, excluding jumps between destinations. |
| Capture | All 480 frames used the HDR framebuffer and returned WebGL error zero. All 25 retained JPEGs matched their logged hashes. |
| Video | H.264 SDR at 3840 × 2160, 20.000 seconds. The 480 presentation timestamps followed the 24 fps cadence within 1 µs. |
| Audio | Stereo AAC at 48 kHz, 20.000 seconds. The game produced 11 hard-floor and two carpet contacts. The WAV sample data matched the mix report. |

To compare a delivery against its source, check the frames at offsets 0, 24, 48, 72 and 95 within each cut. In this encode the mean absolute difference across the 25 frame pairs was 3.73 on the 8-bit RGB scale, comparing area reductions at 480 × 270. Keep the original JPEGs for inspecting fine detail.

## Original walk

[Build 23997f4](https://github.com/Kamausi/Salvo/commit/23997f4d0fff383022b288e76bbc86df6f9f70a6) predates later changes to the lighting, materials and props.

![Six game frames showing the fountain, market scales, upstairs bedroom, tower window, clock gears and opposite arcade](visual-targets/frames/vellara-walk-reel.webp)

*Read left to right, then down. These are reduced copies of the canvas captures at 0, 6, 9, 14, 15.96 and 18 seconds. The middle-right and bottom-left views show the same turn inside the clock tower.*

| Time | Key | What to check |
| --- | --- | --- |
| 0–4 s | 4 | Walk across Fountain Square and lift the view from the compass to the clock. |
| 4–8 s | 8 | Approach the market counter and turn toward the scales. |
| 8–12 s | 5 | Look down at the bedroom runner and back up at the bed. |
| 12–16 s | 3 | Turn 180° at the chart shelf and step toward the gears. |
| 16–20 s | 9 | Cross the opposite arcade and face the square. |

Each four-second cut starts at a normal destination. The [input script](../tools/walk_moves.py) operates the keyboard and locked mouse. The [recorder](../tools/film_old_town.py) advances the walk loop one frame at a time and reads the WebGL canvas. The game computes movement, eye position, inertia, lighting and exposure. The camera travelled 10.98 m horizontally, excluding jumps between destinations.

### Verified review copy

The separate `SALVO-Old-Town-4K.mp4` review file is 81,977,826 bytes. The complete file decoded without errors. Its SHA-256 is `24065a48a1a3c73f69fd82da9c6726bd79f71ca9024c1e2b951b17bfd29cfad6`.

| Check | Result |
| --- | --- |
| Video | H.264, 3840 × 2160, 480 frames at 24 fps, 20.000 s. The game rendered through an HDR framebuffer and delivered tone-mapped SDR. |
| Capture | All 25 retained JPEG hashes matched the frame logs. Every frame reported WebGL error zero. |
| Replay | All 480 input records matched the route script. The native simulation reproduced every logged eye position and rotation. |
| Audio | Stereo AAC, 48 kHz, 20.000 s. The original 16-bit WAV contained 960,000 stereo sample frames. The PCM hash matched the mix report. |

## Choose a build

Run from the repository root with Python 3.12, Playwright, Chromium, Node 22 or newer, FFmpeg with libx264 and AAC, and ffprobe. Use a fresh output directory with room for the intermediate video, JPEGs, WAV and final encode. Use only trusted walk files. The audio pass runs code embedded in the supplied HTML.

For a new recording, build the current walk.

```sh
work=$(mktemp -d)
entry="$work/Old-Town.html"
film="$work/film"
python3 tools/build_old_town_walk.py --out "$entry"
```

To reproduce the original input, use the following block instead. Keep the capture tools from the current checkout. The original run used Chromium 156.0.8078.79, Playwright 1.62.0 and FFmpeg 7.1.5 on Linux with Mesa software rendering.

```sh
work=$(mktemp -d)
entry="$work/Old-Town.html"
film="$work/film"
mkdir "$work/source"
git archive 23997f4d0fff383022b288e76bbc86df6f9f70a6 src tools | tar -x -C "$work/source"
python3 "$work/source/tools/build_old_town_walk.py" --out "$entry"
printf '%s  %s\n' 4ec0f77be3c58c479bff83cfbdfd06575c528818d4fba59f6f1c394152e75963 "$entry" | sha256sum -c -
```

## Morning deliveries

For the [current route](old-town-deliveries.md), build the current walk, then set `film="$work/deliveries"`. The five four-second takes follow **0** from the tree bed, **K** at the market, **L** beside the bread trough, **J** in the wine shop and **9** looking back into the square. Each starts at an in-game visit point and uses [recorded controls](../tools/walk_moves.py).

```sh
for i in 0 1 2 3 4
do
  python3 tools/film_old_town.py "$entry" --route deliveries --out "$film" \
    --start "$i" --end "$((i+1))" --width 3840 --low-memory --cuts-only || break
done
```

Use the same HTML and route for each take. The fifth command verifies all five files, checks the stills and writes `cuts.txt`. With `--cuts-only`, use that playlist as the picture source for [the final mux](#deliver-and-verify). The [audio pass](#reproduce-the-synthetic-mix) reads the route from the logs and checks the player path before mixing. The low-memory encoder trades compression efficiency for a smaller frame queue. It retains the full camera resolution.

## Optional daylight route

The default recording follows the original five cuts. A second 20-second route uses **G** West Gate, **F** La Fonte, **B** Bookshop, **H** East Bakers’ Row and **4** Fountain. In the fourth cut (12–16 seconds), the camera passes the staircase and turns toward the cooling rack. Check frames 0, 48, 72 and 95 of `shot-3` for the approach, the turn and the bread on the tray.

Build the current walk with the West Gate and East Bakers’ Row stops. Set `film="$work/daylight"` and add `--route daylight` to each `film_old_town.py` command, including resumes and `--join-only`. Follow the same audio and export steps below. Keep the two recordings in separate folders. The join checks each route label and treats older logs without a label as the original route.

To reproduce the recorded daylight build, use a fresh folder. Keep the current recording tools.

```sh
work=$(mktemp -d)
entry="$work/Old-Town.html"
film="$work/daylight"
mkdir "$work/source"
git archive df5bd07e81a40a15cdbcf9b9b6c1d9541e3a95ac src tools | tar -x -C "$work/source"
python3 "$work/source/tools/build_old_town_walk.py" --out "$entry"
printf '%s  %s\n' d330197de6ea1b9ab1e06ff058a6ca8ba940db4e97c60bd50a1cb4fb27fc4567 "$entry" | sha256sum -c -
```

## Capture and inspect

Set `CHROMIUM` to the executable path if Chromium is outside the shell search path. The original desktop GL configuration used a dedicated display. Keep it focused for the entire capture. The walk pauses on focus loss. On Linux with Xvfb and Mesa installed, run

```sh
PIER_MESA=1 LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=4 \
  xvfb-run -a -s '-screen 0 3840x2160x24 +extension GLX -nolisten tcp' \
  python3 tools/film_old_town.py "$entry" --out "$film" --width 3840
```

For a short check, use a separate output directory with `--width 960 --end 1`. Omitting `PIER_MESA` selects headless Chromium and enables SwiftShader. The recording requires pointer lock. If the browser declines it, use the dedicated desktop configuration above.

On a constrained machine, add `--low-memory`. FFmpeg converts and encodes each frame immediately with a single reference picture. This can increase the file size. The framebuffer dimensions, eye position, frame clock and capture quality stay the same. Record one cut per process if necessary so the operating system can reclaim the browser’s graphics allocations between shots.

Cuts are numbered 0 through 4. To resume after completing cuts 0 and 1, add `--start 2` to the capture command. The requested end is exclusive. Finishing cut 4 also checks and joins all five clips. Rejoin a complete set without recording again with `python3 tools/film_old_town.py "$entry" --out "$film" --join-only`.

To save disk space, add `--cuts-only` when finishing the last cut or running `--join-only`. Both workflows validate the five cuts and write `cuts.txt`. The disk-saving option leaves any existing `Vellara.mp4` untouched, so use the cut list for the final encode below. Keep the five shot files alongside that list. For [morning deliveries](old-town-guide.md#morning-deliveries), include `--route deliveries` on every recorder invocation, even when rejoining.

Each cut includes the MP4, a frame log and JPEG samples at frames 0, 24, 48, 72 and 95. Inspect these for continuity, clipped geometry and changes in exposure. The join checks the build digest, dimensions, timing, frame count and sample hashes. New logs also include the encoded clip digest and exact walk timestamps. Frame hashes refer to the quality-0.99 JPEGs read from the canvas before video encoding. Browser, GPU, encoder and clock differences can change individual pixels between runs.

## Reproduce the synthetic mix

[The sound pass](../tools/film_sound.py) uses the same HTML and all five shot logs. First check the camera path with Node, then render audio offline in Chromium.

```sh
python3 tools/film_sound.py "$entry" "$film" --trace-only
python3 tools/film_sound.py "$entry" "$film"
```

The sound pass reads the route from the logs, checks the recorded controls for labeled cuts and verifies each MP4 with a logged digest. Keep these files together. Early logs without a route label use the original walk. After replacing any cut, repeat the join check and render the full mix again. A partial render such as `--shots 1` writes `walk-preview-1.wav` and `walk-preview-1-audio.json`, leaving the full mix intact.

[The replay](../tools/film_sound.js) runs the build's 60 Hz WebAssembly movement prediction and requires all 480 eye positions and rotations to agree within a combined tolerance of 0.000001. The first recording lacks per-frame timestamps. For these logs only, the replay tries both tick-rounding cases and accepts a match only across the entire cut. A mismatched build or camera path stops the export.

The soundtrack comes from SALVO's own wind and room loops, enclosure probes, convolution reverb and material-specific footstep synthesis. The game's step tracker decides when contacts occur. Short movements may produce no steps. The mix uses a seeded choice of step variation, an eight-millisecond fade at each cut boundary and one gain adjustment across the reel to a sample peak of −3 dBFS. The recorder adds no music or field recordings.

Check `walk-audio.json` for five cuts, 96 matched frames per cut, material names, cue times and the PCM digest. Replaying the original inputs produced four concrete contacts at 1.125, 2.250, 5.958 and 17.542 seconds. The shorter movements in the bedroom and clock tower produced no footfalls. The original PCM SHA-256 was `511ab0595338d411e72651e8bf2cd9fde304b60eb5831248187a60303ac311c7`, measured on the samples without the WAV header. Use `--shots 1 --trace-only` to inspect just the first completed log.

## Deliver and verify

```sh
target="$film/SALVO-Old-Town-4K.mp4"
ffmpeg -nostdin -hide_banner -f concat -i "$film/cuts.txt" -i "$film/walk.wav" \
  -map 0:v:0 -map 1:a:0 -c:v libx264 -preset slow -crf 18 \
  -maxrate 32M -bufsize 48M -threads 3 -pix_fmt yuv420p \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -c:a aac -b:a 192k -movflags +faststart "$target"
ffprobe -v error -show_entries \
  stream=codec_name,width,height,avg_frame_rate,nb_frames,duration,sample_rate,channels \
  -of json "$target"
ffmpeg -v error -xerror -i "$target" -f null -
```

Expect a 3840 × 2160 H.264 stream, 480 frames, 24/1 fps, 20 seconds and a stereo 48 kHz AAC stream lasting 20 seconds. The last command decodes both tracks and should finish without errors. Review the final file with headphones and check all four edits for visible jumps within a shot, clicks or displaced footfalls.

The [timeline check](../tools/film_old_town.py) decodes the frames and inspects every presentation timestamp. If a resumed run mixes the normal and low-memory encoders, the join preserves frame times and compensates for the two different decode delays. To verify a final file that already includes audio, set `target` to its path and run the following command from the repository root.

```sh
PYTHONPATH=tools python3 -c 'import sys
from film_old_town import verify_video
verify_video(sys.argv[1],3840,480,audio=True)' "$target"
```
