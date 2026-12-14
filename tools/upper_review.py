#!/usr/bin/env python3
"""Walk Old Town's upper floors or compare two walks offline.

python3 tools/upper_review.py capture before --entry index.html
python3 tools/upper_review.py capture after --source
python3 tools/upper_review.py compare before after --out upper.html

Use --bedrooms on all three commands to look toward the beds.
Use --reverse on all three to look back toward the stairs from beside each bed.
Use --towers on all three for four angles at each of the four bell tower galleries.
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
# Feet are measured after the native walk. The capture command never sets
# the player's camera position, so a missing stair or floor cannot pass.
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
# West ID: stair exit XZ, destination XZ, aim XYZ, measured feet XZ. The
# controller stops within 6 cm, so its final pose differs from the waypoint.
BEDROOMS = {
    4:  (-18.10, 26.80, -20.20, 24.60, -22.85, 3.93, 22.50, -20.2061, 24.5941),
    8:  (-20.50, 9.89, -20.20, 12.20, -21.60, 3.46, 14.75, -20.2201, 12.1534),
    10: (-20.00, -13.90, -20.10, -10.15, -22.54, 3.94, -8.60, -20.1073, -10.2055),
    12: (-19.00, -28.26, -20.36, -25.89, -22.14, 3.56, -23.70, -20.3597, -25.8907),
    14: (-10.30, 28.40, -10.22, 25.70, -8.47, 3.89, 23.49, -10.2161, 25.7225),
    16: (-10.40, 14.90, -8.02, 12.82, -9.10, 3.75, 10.30, -8.0596, 12.8559),
    18: (-8.70, -2.13, -8.28, .56, -10.60, 3.45, 1.64, -8.2948, .5330),
    20: (-10.31, -9.69, -10.25, -11.44, -8.18, 3.80, -13.65, -10.2487, -11.4383),
    22: (-6.98, -26.11, -7.03, -26.15, -9.98, 3.96, -26.40, -6.9762, -26.1240),
}
# Same fields as BEDROOMS. Approach the bed from the stair landing, then
# turn to frame the landing and handrail from a standing position.
REVERSE = {
    4:  (-18.10, 26.80, -21.78, 24.11, -19.81, 3.76, 28.74, -21.7353, 24.1393),
    8:  (-21.93, 9.87, -23.05, 13.55, -19.68, 3.40, 9.84, -23.0514, 13.5592),
    10: (-20.00, -13.90, -22.75, -10.92, -18.85, 3.92, -14.08, -22.7548, -10.9146),
    12: (-19.00, -28.26, -20.62, -23.44, -17.42, 3.43, -28.57, -20.6113, -23.4770),
    14: (-8.03, 28.40, -6.99, 24.52, -10.52, 3.95, 28.31, -6.9903, 24.5227),
    16: (-10.52, 14.89, -10.51, 10.14, -11.12, 3.62, 14.83, -10.5108, 10.1334),
    18: (-9.25, -2.13, -9.89, 0.86, -7.98, 3.45, -2.20, -9.8906, 0.8435),
    20: (-10.31, -9.69, -9.94, -13.87, -10.82, 3.82, -9.91, -9.9396, -13.8660),
    22: (-6.98, -26.11, -9.10, -26.25, -6.90, 3.93, -27.98, -9.1068, -26.2512),
}
# West tower. Turn XZ, walk XZ, aim X/height above deck/Z, measured feet
# XZ on levels 1 and 2. The same walk ends slightly differently upstairs.
TOWERS = (
    ('Clockworks', (-1.10, 18.69, -.93, 20.97), (-.91, 1.47, 18.29),
     ((-.93988, 20.93650), (-.94247, 20.92818))),
    ('Rear wall', (-.86, 18.69, -.99, 19.04), (-1.18, 1.56, 21.69),
     ((-.96681, 19.08328), (-.96855, 19.08472))),
    ('Window', (.59, 18.70, .71, 18.75), (-1.87, 1.54, 20.00),
     ((.65803, 18.72447), (.68709, 18.74219))),
    ('Clock detail', (-1.11, 18.69, -.78, 20.21), (-1.02, 1.68, 18.30),
     ((-.81117, 20.16056), (-.80970, 20.16298))),
)
WIDTH, HEIGHT, FOV = 1280, 720, 64
SIDES = ((0, 'West', 1), (1, 'East', -1))


class Mark(NamedTuple):
    building: int
    level: int
    label: str
    feet: tuple
    target: tuple
    waypoints: tuple = ()


MARKS = sorted(
    Mark(room + east, level, f'{side} {name} · Floor {level}', (sign*x, y, sign*z),
         (sign*tx, round(y+1.07, 2), sign*tz))
    for room, name, level, x, y, z, tx, tz in WEST
    for east, side, sign in SIDES
)
VIEWS = {f'0-vellara-landing-{m.building}-{m.level}-{n}.png': m for n, m in enumerate(MARKS, 1)}


def bedroom_views(routes=BEDROOMS, label='Bedroom'):
    views = {}
    for west, name, level, _, y, _, _, _ in WEST:
        if level != 1 or west not in routes:
            continue
        x1, z1, x2, z2, tx, ty, tz, x, z = routes[west]
        for east, side, sign in SIDES:
            path = f'0-vellara-room-{west+east}-{level}-{len(views)+1}.png'
            views[path] = Mark(west+east, level, f'{side} {name} · {label}',
                               (sign*x, y, sign*z), (sign*tx, ty, sign*tz),
                               (sign*x1, sign*z1, sign*x2, sign*z2))
    return views


def tower_views():
    views = {}
    # test_environments numbers --room marks across the entire walk, including
    # repeated visits to a given tower and floor from a different approach.
    for angle, turns, (tx, dy, tz), stops in TOWERS:
        for east, side, sign in SIDES:
            for level, (x, z) in enumerate(stops, 1):
                y = level * 3.2
                path = f'0-vellara-room-{24+east}-{level}-{len(views)+1}.png'
                label = f'{side} Bell Tower · Floor {level} · {angle}'
                views[path] = Mark(24+east, level, label, (sign*x, y, sign*z),
                                   (sign*tx, round(y+dy, 2), sign*tz), tuple(sign*v for v in turns))
    return views


TOWER_VIEWS = tower_views()
BEDROOM_VIEWS = bedroom_views()
REVERSE_VIEWS = bedroom_views(REVERSE, 'View to stairs')


def survey(bedrooms, reverse, towers):
    viewer.require(sum((bedrooms, reverse, towers)) <= 1, 'Choose either --bedrooms or --reverse or --towers')
    if towers:
        return TOWER_VIEWS, '16 tower views', 67
    if reverse:
        return REVERSE_VIEWS, '18 reverse views', FOV
    if bedrooms:
        return BEDROOM_VIEWS, '18 bedrooms', FOV
    return VIEWS, '22 landings', FOV


def command(out, entry=None, *, bedrooms=False, reverse=False, towers=False):
    views, _, fov = survey(bedrooms, reverse, towers)
    args = [sys.executable, viewer.ROOT/'tools/test_environments.py', entry or '--source',
            '--out', out, '--map', 'vellara', '--tier', '3', '--portals',
            '--width', str(WIDTH), '--height', str(HEIGHT), '--fov', str(fov)]
    for m in views.values():
        args.extend(['--room' if m.waypoints else '--landing', str(m.building), str(m.level),
                     *(f"{v or 0:.2f}" for v in m.waypoints + m.target)])
    return args


def validate(directory, *, bedrooms=False, reverse=False, towers=False):
    report, maps = viewer.report(directory, walk=True)
    area = maps.get(0)
    viewer.require(area and area['name'] == 'Vellara' and area['weather'] == 0 and
                   report['tier'] == 3 and area.get('gi') and area.get('portals') == 70,
                   f'Expected dry High Vellara with GI and 70 clear portals in {directory}')
    views = area['views']
    expected, route, fov = survey(bedrooms, reverse, towers)
    viewer.require(views.keys() == expected.keys(), f'Expected all {route} in {directory}')
    for path, view in views.items():
        m = expected[path]
        x, y, z = view['feet']
        viewer.require(math.dist(m.feet, view['feet']) <= .002 and
                       math.dist((x, y+1.62, z), view['eye']) <= .002 and
                       tuple(view['target']) == m.target and
                       (view['width'], view['height'], view['fov']) == (WIDTH, HEIGHT, fov),
                       f'Unexpected standing camera at {path}')
        viewer.require(view['post'] and view['drawCalls'] > 0 and view['renderedTriangles'] > 0 and
                       0 <= view['blackSquare'] < 5 and viewer.digest(view['sha256']),
                       f'Invalid frame at {path}')
    viewer.require(len({v['sha256'] for v in views.values()}) == len(expected), 'Duplicate upstairs image')
    return views


def capture(directory, entry, *, bedrooms=False, reverse=False, towers=False):
    if directory.exists() and any(directory.iterdir()):
        raise ValueError(f'Choose an empty capture directory to protect previous walks, got {directory}')
    options = dict(bedrooms=bedrooms, reverse=reverse, towers=towers)
    subprocess.run(command(directory, entry, **options), check=True)
    for path, view in validate(directory, **options).items():
        raw = (directory/path).read_bytes()
        viewer.require(hashlib.sha256(raw).hexdigest() == view['sha256'] and
                       raw.startswith(b'\x89PNG\r\n\x1a\n\0\0\0\rIHDR') and
                       struct.unpack('>II', raw[16:24]) == (WIDTH, HEIGHT), f'Invalid PNG at {path}')


def compare(before, after, out, *, bedrooms=False, reverse=False, towers=False):
    viewer.require(out.suffix.lower() == '.html', 'Provide an HTML output file')
    options = dict(bedrooms=bedrooms, reverse=reverse, towers=towers)
    baseline = validate(before, **options)
    validate(after, **options)
    # The viewer pairs by path and preserves the baseline report order.
    # It checks both PNG digests and requires identical camera poses.
    expected, _, _ = survey(**options)
    viewer.build(before, after, out, walk=True, labels=[expected[path].label for path in baseline])


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    actions = parser.add_subparsers(dest='action', required=True)
    walk = actions.add_parser('capture', help='Walk upstairs and save each view as a PNG')
    walk.add_argument('directory', type=Path)
    source = walk.add_mutually_exclusive_group()
    source.add_argument('--source', action='store_true', help='Capture the working source')
    source.add_argument('--entry', type=Path, default=viewer.ROOT/'index.html', help='Built HTML (default index.html)')
    pair = actions.add_parser('compare', help='Produce a self-contained before and after viewer')
    pair.add_argument('before', type=Path)
    pair.add_argument('after', type=Path)
    pair.add_argument('--out', type=Path, required=True)
    for action in (walk, pair):
        route = action.add_mutually_exclusive_group()
        route.add_argument('--bedrooms', action='store_true', help='Walk upstairs to face the beds')
        route.add_argument('--reverse', action='store_true', help='Walk beside each bed and look back at the stairs')
        route.add_argument('--towers', action='store_true', help='Inspect both bell towers from four angles per floor')
    args = parser.parse_args()
    options = dict(bedrooms=args.bedrooms, reverse=args.reverse, towers=args.towers)
    try:
        if args.action == 'capture':
            capture(args.directory, None if args.source else args.entry, **options)
        else:
            compare(args.before, args.after, args.out, **options)
    except (ValueError, KeyError, TypeError, OSError, struct.error, subprocess.SubprocessError) as exc:
        parser.error(str(exc))


if __name__ == '__main__':
    main()
