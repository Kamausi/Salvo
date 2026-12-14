#!/usr/bin/env python3
"""Check four lines of sight in the 1280 x 720 Old Town rain walk.

python3 tools/rain_review.py /tmp/vellara-rain --entry index.html
Add --sheet /tmp/hills.webp to export the full frames, in the same order.
"""
import argparse
import json
from pathlib import Path
import shutil
import subprocess

from district_review import camera_args, load_run
from visual_review import DOCS, ROOT, digest

# Roof-free areas below the skyline. Use the middle 80% of pixel values so
# isolated raindrops or glints can't make solid fog pass the contrast check.
PATCHES = {
    'East Gate · first steps': (565, 220, 65, 35),
    'West Gate · spawn': (659, 208, 37, 28),
    'East courtyard · return': (389, 224, 47, 30),
    'Bell Tower · rear': (362, 184, 40, 33),
}


def relief(pixels):
    values = sorted(pixels)
    return values[9*len(values)//10] - values[len(values)//10]


def review(directory, entry, sheet=None):
    program = shutil.which('magick') or shutil.which('convert')
    if not program:
        raise SystemExit('Install ImageMagick to read the game captures.')
    preset = json.loads((DOCS/'vellara-views.json').read_text(encoding='utf-8'))
    _, paths = camera_args('vellara', preset, rain=True)
    run = load_run(directory, [v['label'] for v in preset['views']],
                   [v['cell'] for v in preset['views']],
                   expected=(preset, paths, digest(entry.read_bytes())), rain=True)
    frames = {v['label']: v for v in run['frames']}
    images = []
    failed = []
    print(run['build'])
    for label, (x, y, width, height) in PATCHES.items():
        v = frames[label]
        if (v['width'], v['height'], v['fov'], v['eye']) != (1280, 720, 65, '1.62'):
            raise ValueError('Review the sky sample coordinates for '+label)
        path = str(directory/v['path'])
        pixels = subprocess.check_output([program, path, '-crop', f'{width}x{height}+{x}+{y}',
                                          '-colorspace', 'Gray', '-depth', '8', 'gray:-'])
        if len(pixels) != width*height:
            raise ValueError('Incomplete sample for '+label)
        spread = relief(pixels)
        print(f'{label}   P90 − P10 = {spread}')
        images.append(path)
        # The original solid grey band measured four codes with post noise.
        if spread < 8:
            failed.append(label)
    if failed:
        raise ValueError('Inspect low contrast on the ridge at '+', '.join(failed))
    if sheet:
        if sheet.suffix.lower() != '.webp':
            raise ValueError('Choose a WebP output')
        data = subprocess.check_output([program, '(', *images[:2], '+append', ')',
                                        '(', *images[2:], '+append', ')',
                                        '-append', '-strip', '-quality', '92', 'webp:-'])
        sheet.write_bytes(data)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--entry', type=Path, default=ROOT/'index.html')
    parser.add_argument('--sheet', type=Path)
    args = parser.parse_args()
    try:
        review(args.directory, args.entry, args.sheet)
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as err:
        parser.error(str(err))
