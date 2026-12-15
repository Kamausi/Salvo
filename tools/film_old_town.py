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


def verify_video(path, width, count):
    stream = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_streams', '-of', 'json', str(path)
    ]))['streams'][0]
    if ((stream['width'], stream['height']) != (width, width * 9 // 16)
            or int(stream['nb_frames']) != count or stream['avg_frame_rate'] != f'{FPS}/1'
            or abs(float(stream['duration']) - count / FPS) >= .01):
        raise ValueError(f'Unexpected dimensions, timing or frame count in {path.name}')


def verify_cut(folder, index, build, width, route="original"):
    clip = folder / f'shot-{index}.mp4'
    log = json.loads(clip.with_suffix('.json').read_text())
    if log.get('route', 'original') != route:
        raise ValueError(f'Capture route mismatch in shot {index}')
    if (log['build'] != build or log['fps'] != FPS or len(log['frames']) != LENGTH
            or any(row['frame'] != j or row['width'] != width or row['height'] != width * 9 // 16
                   for j, row in enumerate(log['frames']))):
        raise ValueError(f'Mismatched build or frames in shot {index}')
    if route == 'daylight':
        # Older daylight recordings used the clock room for the fourth cut.
        timeline = list(moves(route))[index * LENGTH:(index + 1) * LENGTH]
        for row, (visit, key, dx, dy) in zip(log['frames'], timeline, strict=True):
            if (row.get('visit'), row.get('movement'), row.get('mouse')) != (visit, key, [dx, dy]):
                raise ValueError(f'Daylight inputs changed in shot {index}, frame {row["frame"]}')
    if 'videoSha256' in log and log['videoSha256'] != file_hash(clip):
        raise ValueError(f'Encoded video changed for shot {index}')
    for j in STILLS:
        if file_hash(folder / f'{index}-{j:02}.jpg') != log['frames'][j]['sha256']:
            raise ValueError(f'Capture changed for shot {index}, frame {j}')
    verify_video(clip, width, LENGTH)


def record(html, out, width, start=0, end=5, route="original"):
    if route == 'daylight' and (b'<b>G</b>' not in html or b'<b>H</b>' not in html):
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
            log = dict(route=route, browser=browser.version, build=hashlib.sha256(html).hexdigest(), fps=FPS, frames=[])
            command = ['ffmpeg', '-nostdin', '-hide_banner', '-loglevel', 'error', '-y',
                       '-f', 'image2pipe', '-framerate', str(FPS), '-vcodec', 'mjpeg', '-i', '-',
                       '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709',
                       '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709',
                       '-color_trc', 'bt709', '-c:v', 'libx264', '-threads', '2', '-crf', '16',
                       '-preset', 'fast', str(out / f'shot-{shot}.mp4')]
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
                    assert image[:2] == b'\xff\xd8' and (row['width'], row['height']) == (width, height)
                    assert not errors and not row['paused'] and row['state'] == 'walk', errors
                    assert row['glError'] == 0 and row['drawCalls'] > 30 and row['three'] == '187'
                    assert row['meter'] and row['hdr'] == row['floatAvailable'] and row['actors'] == 1
                    if prev:
                        assert math.dist(prev, row['eye']) < .26, row['eye']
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


def finish(out, build, width, route="original"):
    clips = [out / f'shot-{i}.mp4' for i in range(5)]
    for i in range(len(clips)):
        verify_cut(out, i, build, width, route)
    rows = ''.join(f"file '{path.name}'\n" for path in clips)
    (out / 'cuts.txt').write_text(rows)
    target = out / 'Vellara.mp4'
    subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-y', '-f', 'concat', '-i',
                    str(out / 'cuts.txt'), '-c', 'copy', '-movflags', '+faststart', str(target)], check=True)
    verify_video(target, width, LENGTH * len(clips))
    print(target, width, width * 9 // 16, LENGTH * len(clips), 'frames')


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('entry', type=Path)
    cli.add_argument('--out', type=Path, required=True)
    cli.add_argument('--route', choices=('original', 'daylight'), default='original')
    cli.add_argument('--width', type=int, choices=(960, 1280, 1920, 3840), default=3840)
    cli.add_argument('--start', type=int, default=0, choices=range(5))
    cli.add_argument('--end', type=int, default=5, choices=range(1,6))
    cli.add_argument('--join-only', action='store_true', help='Check and join all five completed cuts without a browser')
    args = cli.parse_args()
    if args.start >= args.end:
        cli.error('start must precede end')
    if not args.join_only:
        record(args.entry.read_bytes(), args.out, args.width, args.start, args.end, args.route)
    if args.join_only or args.end == 5:
        finish(args.out, file_hash(args.entry), args.width, args.route)
