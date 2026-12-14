"""Capture seven standing eye-height Old Town frames and verify the native 4K files."""
import argparse
import json
from math import dist
from pathlib import Path
import shutil
import struct
import subprocess
import sys
from zipfile import ZipFile

from visual_review import ROOT, digest

# The last camera walks to a real landing. The first two values there
# are building and level. All other rows specify world x and z in metres.
SHOTS = [
    ('East-Arcade', 'view', 8.5, -1.22, 11.64, .99, 0),
    ('East-Well-Street', 'view', 21.96, 28.13, 22.94, .92, 29.59),
    ('Railway-case', 'view', 10.31, -1.31, 11.53, .22, -2.23),
    ('Breakfast', 'view', 10.65, -.49, 11.62, .96, .06),
    ('West-Market-Street', 'view', -9.45, 10.92, -7.7, .65, 9.56),
    ('Water-jars', 'view', 21.96, 28.13, 17.97, .98, 23.22),
    ('West-Well-Street', 'landing', 12, 1, -23.63, 3.53, -26),
]
LANDINGS = {(12, 1): (-15.775, 2.72, -28.2722)}


def check_camera(view, spec):
    label, flag, x, z, *target = spec
    expected = LANDINGS[x, z] if flag == 'landing' else (x, 0, z)
    feet = view['feet']
    eye = (feet[0], feet[1] + 1.62, feet[2])
    # Reject NaN too. A displaced camera could otherwise pass a height-only check.
    if not (dist(expected, feet) <= .025 and dist(eye, view['eye']) <= .002
            and dist(target, view['target']) <= .002):
        raise ValueError(f'Camera moved for {label}')


def capture(out):
    args = [sys.executable, ROOT/'tools/test_environments.py', ROOT/'index.html',
            '--map', 'vellara', '--tier', '3', '--portals', '--width', '3840',
            '--height', '2160', '--fov', '52', '--out', out]
    for _, flag, *coords in SHOTS:
        args.extend(['--'+flag, *map(str, coords)])
    subprocess.run(args, check=True)


def verify(out):
    report = json.loads((out/'environments.json').read_text())
    if report['failures'] or report['tier'] != 3 or report['sha256'] != digest((ROOT/'index.html').read_bytes()):
        raise ValueError('Requires a successful High review of the current Classic bundle')
    level, = report['maps']
    if level['id'] != 0 or level['weather'] or level['portals'] != 70 or not level['gi']:
        raise ValueError('Expected dry Old Town with baked lighting and 70 clear openings')
    images = {}
    for i, (view, spec) in enumerate(zip(level['views'], SHOTS, strict=True), 1):
        label, flag, x, z, *_ = spec
        suffix = f'view{i}' if flag == 'view' else f'landing-{x}-{z}-1'
        path = out/f'0-vellara-{suffix}.png'
        data = path.read_bytes()
        if view['path'] != path.name or digest(data) != view['sha256']:
            raise ValueError(f'Wrong or stale image for {label}')
        if (struct.unpack_from('>II', data, 16) != (3840, 2160)
                or (view['width'], view['height'], view['fov']) != (3840, 2160, 52)):
            raise ValueError(f'Wrong canvas or PNG dimensions for {label}')
        check_camera(view, spec)
        images[f'{i:02d}-{label}'] = path
    return images


def package(out, images):
    binary = shutil.which('magick') or shutil.which('convert')
    if not binary:
        raise SystemExit('Review JPEG export requires ImageMagick')
    with ZipFile(out/'Old-Town-4K.zip', 'w') as archive:
        for label, source in images.items():
            dest = out/(label+'.jpg')
            subprocess.run([binary, source, '-strip', '-sampling-factor', '4:4:4',
                            '-quality', '93', dest], check=True)
            archive.write(dest, dest.name)
        archive.write(out/'environments.json', 'source-png-report.json')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--check', action='store_true', help='Verify existing PNGs without launching Chromium')
    parser.add_argument('--zip', action='store_true', help='Also export full-size JPEGs and the source report')
    args = parser.parse_args()
    if not args.check:
        capture(args.directory)
    frames = verify(args.directory)
    print(f'Verified {len(frames)} native 3840 x 2160 frames')
    if args.zip:
        package(args.directory, frames)
