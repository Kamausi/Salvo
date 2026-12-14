#!/usr/bin/env python3
"""Inspect Vellara's upper galleries at a playable field of view.

python3 tools/tower_walk.py capture before --entry index.html
python3 tools/tower_walk.py capture after --source
python3 tools/tower_walk.py compare before after --out towers.html
python3 tools/tower_walk.py report after

The capture uses real stair movement and standing height. As in upper_review,
the environment pass hides actors, HUD and the viewmodel. The on-screen
lighting report measures the rendered PNG. Use bounce_review.py --towers to
isolate diffuse transport from other changes.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import shutil
import struct
import subprocess
import sys

import compare_environments as viewer
from upper_review import Mark

WIDTH, HEIGHT, FOV = 1440, 810, 73


def marks():
    # The rack's front edge is 71 cm from the first stop. Keep the next
    # horizontal direction exactly opposite and the feet on the same spot.
    # The two runners are offset differently. Aim at the actual pile centres.
    views = {}
    for building, side, sign in ((24, 'West', 1), (25, 'East', -1)):
        carpet = (-1.32, 3.21, 20.33) if sign == 1 else (-1.25, 3.21, 20.61)
        for level, label, destination, feet, target in (
            (2, 'Charts and ledgers', (-1.15, 20.99), (-1.16041, 20.93204), (-1.16041, 7.80, 21.70)),
            (2, 'Clock and stair return', (-1.15, 20.99), (-1.16041, 20.93204), (-1.16041, 7.91, 18.30)),
            (1, 'Runner underfoot', (-1.03, 19.31), (-1.06751, 19.34326), carpet),
            (1, 'Window light', (-1.21, 19.90), (-1.21086, 19.89754), (-3, 4.57, 20.22)),
        ):
            x, z = feet
            tx, ty, tz = target
            key = f'0-vellara-room-{building}-{level}-{len(views)+1}.png'
            views[key] = Mark(building, level, f'{side} tower · Floor {level} · {label}',
                              (x*sign, 3.2*level, z*sign), (tx*sign, ty, tz*sign),
                              tuple(c*sign for c in (-1.10, 18.69, *destination)))
    return views


VIEWS = marks()


def command(directory, entry=None):
    args = [sys.executable, viewer.ROOT/'tools/test_environments.py', entry or '--source',
            '--out', directory, '--map', 'vellara', '--tier', '3', '--portals',
            '--width', str(WIDTH), '--height', str(HEIGHT), '--fov', str(FOV)]
    for m in VIEWS.values():
        args.extend(('--room', str(m.building), str(m.level), *map(str, m.waypoints + m.target)))
    return args


def validate(directory):
    report, maps = viewer.report(directory, walk=True)
    area = maps.get(0)
    viewer.require(area and area['name'] == 'Vellara' and area['weather'] == 0 and report['tier'] == 3
                   and area.get('gi') is True and area.get('portals') == 70,
                   f'Expected dry High Vellara with GI and 70 clear portals in {directory}')
    views = area['views']
    viewer.require(views.keys() == VIEWS.keys(), 'Expected eight tower views')
    for name, record in views.items():
        m = VIEWS[name]
        x, y, z = record['feet']
        tx, ty, tz = record['target']
        pitch = math.atan2(ty-y-1.62, math.hypot(tx-x, tz-z))
        viewer.require(math.dist((x, y, z), m.feet) <= .002 and
                       math.dist((x, y+1.62, z), record['eye']) <= .002 and
                       (tx, ty, tz) == m.target and abs(pitch) <= 1.45 and
                       (record['width'], record['height'], record['fov']) == (WIDTH, HEIGHT, FOV),
                       f'Unexpected standing camera at {name}')
        viewer.require(record['post'] and record['drawCalls'] > 0 and record['renderedTriangles'] > 0
                       and 0 <= record['blackSquare'] < 5 and 0 < record['exposure'] < math.inf,
                       f'Invalid rendering at {name}')
        data = (directory/name).read_bytes()
        viewer.require(hashlib.sha256(data).hexdigest() == record['sha256'] and
                       data.startswith(b'\x89PNG\r\n\x1a\n\0\0\0\rIHDR') and
                       struct.unpack('>II', data[16:24]) == (WIDTH, HEIGHT), f'Invalid PNG at {name}')
    for side in (24, 25):
        a, b = (views[k] for k, m in VIEWS.items() if m.building == side and m.level == 2)
        viewer.require(a['feet'] == b['feet'] and a['eye'] == b['eye'], 'Moved during the half turn')
    viewer.require(len({v['sha256'] for v in views.values()}) == 8, 'Duplicate tower image')
    return report, views


def capture(directory, entry):
    if directory.exists() and any(directory.iterdir()):
        raise ValueError(f'Choose an empty capture directory to protect the existing walk in {directory}')
    subprocess.run(command(directory, entry), check=True)
    validate(directory)


def compare(before, after, out):
    viewer.require(out.suffix.lower() == '.html', 'Supply an HTML output file')
    _, baseline = validate(before)
    _, current = validate(after)
    for name, v in baseline.items():
        viewer.require(v['exposure'] == current[name]['exposure'], f'Exposure changed for {name}')
    viewer.build(before, after, out, walk=True, labels=[VIEWS[name].label for name in baseline])


def lighting(directory):
    """Report the centre fifth of each image at the unchanged exposure."""
    report, views = validate(directory)
    convert = shutil.which('convert')
    viewer.require(convert, 'ImageMagick convert is required for the lighting report')
    rows = []
    for name, m in VIEWS.items():
        result = subprocess.run([convert, 'png:-', '-gravity', 'center', '-crop', '288x162+0+0',
                                 '+repage', '-colorspace', 'sRGB', '-depth', '8', 'rgb:-'],
                                input=(directory/name).read_bytes(), capture_output=True, check=True, timeout=30)
        pixels = result.stdout
        viewer.require(len(pixels) == 288*162*3, f'Unexpected crop size in {name}')
        # Rec. 709 coefficients applied to display-encoded RGB. This measures
        # screen readability, not scene-referred radiance or world-space lux.
        luma = sorted(.2126*r + .7152*g + .0722*b for r, g, b in struct.iter_unpack('BBB', pixels))
        n = len(luma)
        rows.append(dict(view=m.label, path=name, exposure=views[name]['exposure'],
                         p05=round(luma[n//20], 2), median=round(luma[n//2], 2),
                         p95=round(luma[n*19//20], 2), darkPixels=sum(v < 5 for v in luma),
                         brightPixels=sum(v > 250 for v in luma)))
    return dict(build=report['sha256'], gi=True, region='centre 288 x 162',
                units='display luma 0 to 255', views=rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    actions = parser.add_subparsers(dest='action', required=True)
    walk = actions.add_parser('capture')
    walk.add_argument('directory', type=Path)
    source = walk.add_mutually_exclusive_group()
    source.add_argument('--source', action='store_true')
    source.add_argument('--entry', type=Path, default=viewer.ROOT/'index.html')
    compare_walks = actions.add_parser('compare')
    compare_walks.add_argument('before', type=Path)
    compare_walks.add_argument('after', type=Path)
    compare_walks.add_argument('--out', type=Path, required=True)
    actions.add_parser('report').add_argument('directory', type=Path)
    args = parser.parse_args()
    try:
        if args.action == 'capture':
            capture(args.directory, None if args.source else args.entry)
        elif args.action == 'compare':
            compare(args.before, args.after, args.out)
        else:
            print(json.dumps(lighting(args.directory), ensure_ascii=False, indent=2))
    except (OSError, KeyError, ValueError, TypeError, subprocess.SubprocessError) as error:
        parser.error(str(error))


if __name__ == '__main__':
    main()
