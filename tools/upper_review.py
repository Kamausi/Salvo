#!/usr/bin/env python3
"""Walk Old Town's 22 upper landings, or compare two completed walks offline.

python3 tools/upper_review.py capture before --entry index.html
python3 tools/upper_review.py capture after --source
python3 tools/upper_review.py compare before after --out upper.html
"""
import argparse
import hashlib
import math
from pathlib import Path
import struct
import subprocess
import sys
from typing import NamedTuple

import compare_environments as viewer


# West and east buildings are paired by a half-turn about the square.
# Feet are measured after the native walk. Only the aim point goes into
# the capture command, so a missing stair or floor cannot pass as a pose.
# West ID, building, level, feet X Y Z, look X Z. Look 1.07 m above the deck.
WEST = (
    (4, 'Wine Street house', 1, -18.1041, 3.10, 29.2250, -22.11, 22.17),
    (8, 'Market Street house', 1, -18.7750, 2.65, 9.9063, -23.62, 10.42),
    (10, 'Bakers’ Row house', 1, -17.7750, 3.10, -13.8960, -23.62, -13.36),
    (12, 'Well Street house', 1, -15.7750, 2.72, -28.2722, -23.62, -26.00),
    (14, 'Little Square house', 1, -12.2250, 3.10, 28.3959, -6.38, 27.58),
    (16, 'Market Street shop', 1, -12.2250, 2.90, 14.8960, -7.38, 13.79),
    (18, 'Arcade shop', 1, -6.7750, 2.62, -2.0937, -11.62, 0.00),
    (20, 'Bakers’ Row shop', 1, -12.2250, 3.00, -9.6914, -6.38, -12.00),
    (22, 'Tanners’ Lane house', 1, -6.9598, 3.10, -28.1234, -8.50, -26.29),
    (24, 'Bell Tower', 1, .1248, 3.20, 18.6927, -.08, 20.88),
    (24, 'Bell Tower', 2, .1250, 6.40, 18.6905, -.08, 20.88),
)
WIDTH, HEIGHT, FOV = 1280, 720, 64


class Mark(NamedTuple):
    building: int
    level: int
    label: str
    feet: tuple
    target: tuple


MARKS = sorted(
    Mark(room + east, level, f'{side} {name} · Floor {level}', (sign*x, y, sign*z),
         (sign*tx, round(y+1.07, 2), sign*tz))
    for room, name, level, x, y, z, tx, tz in WEST
    for east, side, sign in ((0, 'West', 1), (1, 'East', -1))
)
VIEWS = {f'0-vellara-landing-{m.building}-{m.level}-{n}.png': m for n, m in enumerate(MARKS, 1)}


def command(out, entry=None):
    args = [sys.executable, viewer.ROOT/'tools/test_environments.py', entry or '--source',
            '--out', out, '--map', 'vellara', '--tier', '3', '--portals',
            '--width', str(WIDTH), '--height', str(HEIGHT), '--fov', str(FOV)]
    for m in MARKS:
        args.extend(['--landing', str(m.building), str(m.level), *(f"{v or 0:.2f}" for v in m.target)])
    return args


def validate(directory):
    report, maps = viewer.report(directory, walk=True)
    area = maps.get(0)
    viewer.require(area and area['name'] == 'Vellara' and area['weather'] == 0 and
                   report['tier'] == 3 and area.get('gi') and area.get('portals') == 70,
                   f'Expected dry High Vellara with GI and 70 clear portals in {directory}')
    views = area['views']
    viewer.require(views.keys() == VIEWS.keys(), f'Expected all 22 landings in {directory}')
    for path, view in views.items():
        m = VIEWS[path]
        x, y, z = view['feet']
        viewer.require(math.dist(m.feet, view['feet']) <= .002 and
                       math.dist((x, y+1.62, z), view['eye']) <= .002 and
                       tuple(view['target']) == m.target and
                       (view['width'], view['height'], view['fov']) == (WIDTH, HEIGHT, FOV),
                       f'Unexpected standing camera at {path}')
        viewer.require(view['post'] and view['drawCalls'] > 0 and view['renderedTriangles'] > 0 and
                       0 <= view['blackSquare'] < 5 and viewer.digest(view['sha256']),
                       f'Invalid frame at {path}')
    viewer.require(len({v['sha256'] for v in views.values()}) == len(VIEWS), 'Duplicate landing image')
    return views


def capture(directory, entry):
    if directory.exists() and any(directory.iterdir()):
        raise ValueError(f'Choose an empty capture directory to protect previous walks, got {directory}')
    subprocess.run(command(directory, entry), check=True)
    for path, view in validate(directory).items():
        raw = (directory/path).read_bytes()
        viewer.require(hashlib.sha256(raw).hexdigest() == view['sha256'] and
                       raw.startswith(b'\x89PNG\r\n\x1a\n\0\0\0\rIHDR') and
                       struct.unpack('>II', raw[16:24]) == (WIDTH, HEIGHT), f'Invalid PNG at {path}')


def compare(before, after, out):
    viewer.require(out.suffix.lower() == '.html', 'Provide an HTML output file')
    baseline = validate(before)
    validate(after)
    # The viewer pairs by path and preserves the baseline report order.
    # It checks both PNG digests and requires identical camera poses.
    viewer.build(before, after, out, walk=True, labels=[VIEWS[path].label for path in baseline])


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    actions = parser.add_subparsers(dest='action', required=True)
    walk = actions.add_parser('capture', help='Run the native stairs and save all 22 PNGs')
    walk.add_argument('directory', type=Path)
    source = walk.add_mutually_exclusive_group()
    source.add_argument('--source', action='store_true', help='Capture the working source')
    source.add_argument('--entry', type=Path, default=viewer.ROOT/'index.html', help='Built HTML (default index.html)')
    pair = actions.add_parser('compare', help='Produce a self-contained before and after viewer')
    pair.add_argument('before', type=Path)
    pair.add_argument('after', type=Path)
    pair.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    try:
        if args.action == 'capture':
            capture(args.directory, None if args.source else args.entry)
        else:
            compare(args.before, args.after, args.out)
    except (ValueError, KeyError, TypeError, OSError, struct.error, subprocess.SubprocessError) as exc:
        parser.error(str(exc))


if __name__ == '__main__':
    main()
