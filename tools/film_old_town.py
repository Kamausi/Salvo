#!/usr/bin/env python3
"""Record the live Old Town walk in five cuts with no camera or scene overrides.

Requires Chromium, Playwright and FFmpeg. Use PIER_MESA=1 on a desktop GL display.
    python3 tools/film_old_town.py Old-Town.html --out /tmp/town-film
"""
import argparse
import base64
import hashlib
import json
import math
import mmap
import os
from pathlib import Path
import shutil
import subprocess
from time import monotonic
from walk_moves import moves

FPS = 24
LENGTH = 96
STILLS = (0, 24, 48, 72, LENGTH - 1)


def file_hash(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def decoded(path, track, entries):
    # One decoder thread bounds the number of resident 4K frames. Request
    # timestamps and sizes only. ffprobe can report decode errors and exit 0.
    result = subprocess.run([
        'ffprobe', '-v', 'error', '-threads', '1', '-select_streams', track,
        '-show_entries', entries, '-of', 'json', str(path)
    ], capture_output=True, text=True, check=True)
    if result.stderr.strip():
        raise ValueError(f'Decode failed for {path.name}: {result.stderr[:300]}')
    media = json.loads(result.stdout)
    if not media.get('streams') or not media.get('frames'):
        raise ValueError(f'Missing decoded {track} in {path.name}')
    return media['streams'][0], media['frames']


def verify_video(path, width, count, *, audio=False):
    """Check decoded 24 fps pictures and optionally the final stereo AAC mix."""
    path = Path(path)
    stream, frames = decoded(path, 'v:0',
        'stream=width,height,nb_frames,avg_frame_rate,duration,time_base,has_b_frames:frame=pts,width,height')
    if ((stream['width'], stream['height']) != (width, width * 9 // 16)
            or len(frames) != count or int(stream['nb_frames']) != count or stream['avg_frame_rate'] != f'{FPS}/1'
            or abs(float(stream['duration']) - count / FPS) >= .01):
        raise ValueError(f'Unexpected dimensions, timing or frame count in {path.name}')
    num, den = map(int, stream['time_base'].split('/'))
    for i, frame in enumerate(frames):
        if (frame['width'] != width or frame['height'] != width * 9 // 16
                or 'pts' not in frame or abs(frame['pts'] * num / den - i / FPS) > 1e-6):
            raise ValueError(f'Unexpected decoded frame or timestamp in {path.name} at frame {i}')
    if audio:
        sound, blocks = decoded(path, 'a:0',
            'stream=codec_name,sample_rate,channels,time_base,duration:frame=pts,nb_samples')
        if (sound['codec_name'] != 'aac' or sound['channels'] != 2 or int(sound['sample_rate']) != 48000
                or sound['time_base'] != '1/48000' or abs(float(sound['duration']) - count / FPS) > 1/48000):
            raise ValueError(f'Unexpected audio track or duration in {path.name}')
        samples = 0
        for block in blocks:
            if block.get('pts') != samples:
                raise ValueError(f'Audio discontinuity in {path.name} at sample {samples}')
            samples += block['nb_samples']
        # AAC may pad the last block beyond the declared MP4 duration.
        if not 0 <= samples - count * 48000 // FPS < blocks[-1]['nb_samples']:
            raise ValueError(f'Unexpected decoded audio length in {path.name}')
    return stream['has_b_frames']


def check_inputs(log, index, route):
    """Keep the recorder and sound renderer on the same input timeline."""
    if 'route' not in log and route == 'original':
        return  # The first reel predates visit keys and recorded timestamps.
    timeline = list(moves(route))[index * LENGTH:(index + 1) * LENGTH]
    previous = None
    if route == 'deliveries' and not log.get('videoSha256'):
        raise ValueError(f'Missing video digest for shot {index}')
    for j, (frame, (visit, key, dx, dy)) in enumerate(zip(log['frames'], timeline, strict=True)):
        if (frame.get('visit'), frame.get('movement'), frame.get('mouse')) != (visit, key, [dx, dy]):
            raise ValueError(f'{route} inputs changed in shot {index}, frame {j}')
        if route == 'deliveries':
            now = frame.get('tickTime')
            if (not isinstance(now, (int, float)) or not math.isfinite(now)
                    or previous is not None and abs(now - previous - 1000 / FPS) > 1e-6):
                raise ValueError(f'Invalid walk clock in shot {index}, frame {j}')
            previous = now


def verify_cut(folder, index, build, width, route="original"):
    clip = folder / f'shot-{index}.mp4'
    log = json.loads(clip.with_suffix('.json').read_text())
    if log.get('route', 'original') != route:
        raise ValueError(f'Capture route mismatch in shot {index}')
    if (log['build'] != build or log['fps'] != FPS or len(log['frames']) != LENGTH
            or any(row['frame'] != j or row['width'] != width or row['height'] != width * 9 // 16
                   for j, row in enumerate(log['frames']))):
        raise ValueError(f'Mismatched build or frames in shot {index}')
    check_inputs(log, index, route)
    if 'videoSha256' in log and log['videoSha256'] != file_hash(clip):
        raise ValueError(f'Encoded video changed for shot {index}')
    for j in STILLS:
        if file_hash(folder / f'{index}-{j:02}.jpg') != log['frames'][j]['sha256']:
            raise ValueError(f'Capture changed for shot {index}, frame {j}')
    return verify_video(clip, width, LENGTH)


def record(html, out, width, start=0, end=5, route="original", *, low_memory=False):
    if route == 'deliveries' and any(html.find(f'<b>{k}</b>'.encode()) < 0 for k in 'JKL'):
        raise ValueError('Rebuild Old Town with the delivery destinations before recording')
    if route == 'daylight' and (html.find(b'<b>G</b>') < 0 or html.find(b'<b>H</b>') < 0):
        raise ValueError('Rebuild Old Town with West Gate and East Bakers’ Row before recording daylight')
    from test_walk_browser import CONTROL, serve, sync_playwright

    height = width * 9 // 16
    out.mkdir(exist_ok=True, parents=True)
    errors = []
    timeline = list(moves(route))
    assert len(timeline) == 5 * LENGTH
    flags = ['--ignore-gpu-blocklist', '--disable-dev-shm-usage']
    mesa = os.getenv('PIER_MESA') == '1'
    flags += ['--use-gl=angle', '--use-angle=gl', '--disable-software-rasterizer'] if mesa else ['--enable-unsafe-swiftshader']
    # Leave the document and its offline network policy untouched. The only
    # change to the walk test harness is a faster export for the encoder.
    control = CONTROL.replace("canvas.toDataURL('image/png')", "canvas.toDataURL('image/jpeg',.99)")
    build = hashlib.sha256(html).hexdigest()
    with serve(html) as url, sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                                    headless=not mesa, args=flags)
        page = browser.new_page(viewport=dict(width=width, height=height), device_scale_factor=1,
                                reduced_motion='no-preference', service_workers='block')
        page.set_default_timeout(240000)
        page.add_init_script(control)
        page.on('pageerror', lambda e: errors.append(str(e)[:300]))
        page.goto(url, wait_until='domcontentloaded')
        page.wait_for_function("typeof BOOTED!=='undefined'&&(BOOTED||BOOT_FAILED)", polling=100)
        assert page.evaluate('BOOTED') and not errors, errors
        page.locator('#walkEnter').click()
        page.wait_for_function('walkGate.hidden')
        page.wait_for_function('document.pointerLockElement===canvas', timeout=5000)
        for shot in range(start, end):
            log = dict(route=route, browser=browser.version, build=build, fps=FPS, frames=[])
            command = ['ffmpeg', '-nostdin', '-hide_banner', '-loglevel', 'error', '-y',
                       '-f', 'image2pipe', '-framerate', str(FPS), '-vcodec', 'mjpeg', '-i', '-',
                       '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709',
                       '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709',
                       '-color_trc', 'bt709', '-c:v', 'libx264', '-threads', '1' if low_memory else '2', '-crf', '16',
                       '-preset', 'fast']
            # 4K reference and analysis frames share memory with the browser
            # when using Mesa. Bound the encoder queue independently of the
            # frame clock, CRF and capture resolution. Keep normal HD defaults.
            if low_memory:
                # Keep one reference and encode each picture immediately.
                # Also bound the number of independent 4K conversion buffers.
                command[1:1] = ['-filter_threads', '1', '-threads', '1']
                command.extend(['-tune', 'zerolatency', '-refs', '1'])
                log.update(encoderLookahead=0, lowMemory=True)
            elif width >= 3840:
                command.extend(['-rc-lookahead', '10'])
                log['encoderLookahead'] = 10
            command.append(str(out / f'shot-{shot}.mp4'))
            held = ''
            prev = None
            with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
                for i in range(LENGTH):
                    mark = monotonic()
                    visit, key, dx, dy = timeline[shot * LENGTH + i]
                    if visit:
                        page.keyboard.press(visit)
                    if key != held:
                        if held:
                            page.keyboard.up(held)
                        if key:
                            page.keyboard.down(key)
                        held = key
                    if dx or dy:
                        page.evaluate("""([x,y])=>window.dispatchEvent(new MouseEvent("mousemove",
                            {movementX:x,movementY:y}))""", [dx, dy])
                    row = page.evaluate('ms=>({...stepWalk(true,ms),tickTime:window.testTime})', 1000 / FPS)
                    image = base64.b64decode(row.pop('png').split(',', 1)[1], validate=True)
                    if errors or row['paused'] or row['state'] != 'walk' or row['actors'] != 1:
                        raise RuntimeError(f'Walk interrupted in shot {shot}, frame {i}: {errors}')
                    if (image[:2] != b'\xff\xd8' or (row['width'], row['height']) != (width, height)
                            or row['glError'] or row['drawCalls'] <= 30 or row['three'] != '187'
                            or not row['meter'] or row['hdr'] != row['floatAvailable']):
                        raise RuntimeError(f"Bad render in shot {shot}, frame {i}: {row}")
                    if prev and not math.dist(prev, row['eye']) < .26:
                        raise RuntimeError(f'Camera jump in shot {shot}, frame {i}')
                    prev = row['eye']
                    row.update(frame=i, sha256=hashlib.sha256(image).hexdigest(), mouse=[dx, dy],
                               movement=held, visit=visit)
                    log['frames'].append(row)
                    encoder.stdin.write(image)
                    if i in STILLS:
                        (out / f'{shot}-{i:02}.jpg').write_bytes(image)
                    print(shot, i, '%.2f' % (monotonic()-mark), row['drawCalls'], *(round(x,3) for x in prev), flush=True)
                if held:
                    page.keyboard.up(held)
                encoder.stdin.close()
                if encoder.wait():
                    raise RuntimeError('Video encode failed')
            log['videoSha256'] = file_hash(out / f'shot-{shot}.mp4')
            (out / f'shot-{shot}.json').write_text(json.dumps(log, indent=2)+'\n')
        browser.close()
    return build


def join_cuts(playlist, target, delays):
    command = ['ffmpeg', '-nostdin', '-loglevel', 'error', '-y', '-f', 'concat', '-i',
               str(playlist), '-c:v', 'copy']
    if len(set(delays)) > 1:
        # Low-memory H.264 has no B-frames. A resumed cut with B-frames can
        # otherwise restart decoding before the preceding cut ends. Preserve
        # presentation times and use one decode lead for these CFR packets.
        command.extend(['-bsf:v', f'setts=pts=PTS:dts=(N-{max(delays)})*DURATION'])
    subprocess.run([*command, '-movflags', '+faststart', str(target)], check=True)


def finish(out, build, width, route="original", cuts_only=False):
    clips = [out / f'shot-{i}.mp4' for i in range(5)]
    delays = [verify_cut(out, i, build, width, route) for i in range(len(clips))]
    rows = ''.join(f"file '{path.name}'\n" for path in clips)
    (out / 'cuts.txt').write_text(rows)
    if cuts_only:
        print('Verified five cuts and wrote', out / 'cuts.txt')
        return
    target = out / 'Vellara.mp4'
    join_cuts(out / 'cuts.txt', target, delays)
    verify_video(target, width, LENGTH * len(clips))
    print(target, width, width * 9 // 16, LENGTH * len(clips), 'frames')


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('entry', type=Path)
    cli.add_argument('--out', type=Path, required=True)
    cli.add_argument('--route', choices=('original', 'daylight', 'deliveries'), default='original')
    cli.add_argument('--width', type=int, choices=(960, 1280, 1920, 3840), default=3840)
    cli.add_argument('--start', type=int, default=0, choices=range(5))
    cli.add_argument('--end', type=int, default=5, choices=range(1,6))
    cli.add_argument('--join-only', action='store_true', help='Check and join all five completed cuts without a browser')
    cli.add_argument('--cuts-only', action='store_true', help='Validate the cuts and emit the FFmpeg list without a second copy of the picture')
    cli.add_argument('--low-memory', action='store_true', help='Encode pictures immediately without a lookahead queue')
    args = cli.parse_args()
    if args.start >= args.end:
        cli.error('start must precede end')
    if args.join_only:
        build = file_hash(args.entry)
    else:
        with args.entry.open('rb') as source, mmap.mmap(source.fileno(), 0, access=mmap.ACCESS_READ) as html:
            build = record(html, args.out, args.width, args.start, args.end, args.route, low_memory=args.low_memory)
        if file_hash(args.entry) != build:
            raise ValueError('The walk build changed during capture')
    if args.join_only or args.end == 5:
        finish(args.out, build, args.width, args.route, args.cuts_only)
