#!/usr/bin/env python3
"""Pair four Old Town upper_review captures with their art targets and Pier 07."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import struct
import subprocess
from tempfile import TemporaryDirectory

import compare_environments as viewer
import district_review as district
import upper_review as upper


ROUTES = dict(landings=upper.VIEWS, bedrooms=upper.BEDROOM_VIEWS,
              reverse=upper.REVERSE_VIEWS, towers=upper.TOWER_VIEWS)
# Study cells by building, in landing / bed / stair-return order. Match the
# quilt, window and stair furniture separately on each side of the square.
HOUSES = {
    4: (1, 1, 1), 5: (1, 1, 3), 8: (4, 2, 4), 9: (4, 1, 1),
    10: (4, 4, 3), 11: (4, 2, 2), 12: (4, 4, 1), 13: (4, 1, 2),
    14: (4, 4, 4), 15: (4, 2, 4), 16: (4, 1, 3), 17: (4, 2, 1),
    18: (4, 1, 2), 19: (4, 4, 2), 20: (4, 2, 2), 21: (4, 4, 2),
    22: (3, 3, 3), 23: (3, 3, 2),
}
BOARDS = {
    'cell': ('board', 'vellara-rail.webp', (
        ('plans', 'Clock against worn plaster'), ('bench', 'Dial, glass and brass'),
        ('bench', 'Timber brackets and folded linen'), ('bench', 'Glaze and woven cloth'))),
    'roomCell': ('roomBoard', 'vellara-bedrooms.webp', (
        ('boat', 'Window light on wood and cloth'), ('workshop', 'Colour in the shaded corners'),
        ('bench', 'Wear and contact at the bedside'), ('slip', 'Sunlight across the floorboards'))),
    'detail': ('detailBoard', 'vellara-stair-return.webp', (
        ('plans', 'Letters and wall fittings'), ('warehouse', 'Plaster against the bright opening'),
        ('slip', 'Depth at the stair rail'), ('bench', 'Small belongings against the wall'))),
    'courtCell': ('courtBoard', 'vellara-campane.webp', (
        ('plans', 'Printed schedules and metal fittings'), ('warehouse', 'Light on stone at the opening'),
        ('plans', 'Chart detail in shade'), ('bench', 'Timber joints and metal edges'))),
}


def target(route, mark):
    if route == 'reverse' and mark.building in (4, 13):
        return 'cell', 1 if mark.building == 4 else 3
    if mark.building in HOUSES:
        landing, bed, stairs = HOUSES[mark.building]
        return {'landings': ('roomCell', landing), 'bedrooms': ('roomCell', bed),
                'reverse': ('detail', stairs)}[route]
    # The lower gallery carries the bell schedule, the upper one the charts.
    angle = 'Landing' if route == 'landings' else mark.label.split(' · ')[-1]
    back = 1 if mark.level == 1 else 3
    return 'courtCell', {'Landing': back, 'Rear wall': back, 'Window': 2,
                         'Clockworks': 4, 'Clock detail': 4}[angle]


def collect(entry, directories):
    with entry.open('rb') as source:
        build = hashlib.file_digest(source, 'sha256').hexdigest()
    rooms = {(m.building, m.level): [] for m in upper.MARKS}
    pairs = {}
    run = dict(name='Vellara · Upstairs', build=build, tier=3, weather=0, quality=viewer.QUALITY,
               boardRows=2, boardTitles=dict(board='Fittings', detailBoard='Stairs',
                                             roomBoard='Bedroom', courtBoard='Bell tower'),
               cues=dict(board='Compare the wall fitting, shadows and nearby plaster',
                         courtBoard='Compare window light, masonry and the timber frame'))
    for route, marks in ROUTES.items():
        directory = directories[route]
        report, _ = viewer.report(directory, walk=True)
        viewer.require(report['sha256'] == build, f'Different game build in {directory}')
        for key in ('browser', 'renderer'):
            viewer.require(report.get(key) and report[key] == run.setdefault(key, report[key]),
                           f'Missing or mismatched {key} in {directory}')
        views = upper.validate(directory, **({} if route == 'landings' else {route: True}))
        for name, mark in marks.items():
            v = views[name]
            field, cell = target(route, mark)
            label = mark.label + (' · Landing' if route == 'landings' else '')
            pairs[label] = BOARDS[field][2][cell-1]
            # The bedroom and return runs share basenames. Retain the original
            # camera record as well as the route-qualified name in the viewer.
            frame = dict(label=label, building=mark.building, level=mark.level, route=route,
                         path=f'{route}/{name}', camera=v, sha256=v['sha256'], width=v['width'],
                         height=v['height'], fov=v['fov'], eye=f"{v['eye'][1]-v['feet'][1]:.2f}",
                         floor=f"{v['feet'][1]:.2f}", calls=v['drawCalls'])
            frame[field] = cell
            rooms[mark.building, mark.level].append(frame)
    for (building, level), group in rooms.items():
        viewer.require(len(group) == (3 if building in HOUSES else 5), f'Incomplete floor {building}/{level}')
    run['frames'] = [frame for group in rooms.values() for frame in group]
    viewer.require(len(pairs) == len({f['sha256'] for f in run['frames']}) == 74,
                   'Expected 74 distinct views and labels')
    return run, pairs


def build(entry, out, **directories):
    viewer.require(out.suffix.lower() == '.html' and not out.is_symlink() and out.resolve() != entry.resolve(),
                   'Choose a separate HTML gallery')
    run, pairs = collect(entry, directories)
    convert = shutil.which('magick') or shutil.which('convert')
    viewer.require(convert, 'Install ImageMagick to package the upstairs views')
    for frame in run['frames']:
        path = directories[frame['route']] / frame['camera']['path']
        viewer.require(path.is_file() and not path.is_symlink(), f'Expected a local capture at {path}')
        raw = viewer.full_size(convert, path, frame)
        frame.update(src='data:image/webp;base64,' + viewer.b64(raw), webpSHA256=district.digest(raw))
    district.add_pier(run, pairs)
    for slot, name, _ in BOARDS.values():
        district.add_board(run, slot, district.DOCS/name)
    start, end = district.PAGE.split('@@DATA@@')
    out.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=out.parent) as staging:
        tmp = Path(staging) / 'gallery.html'
        with tmp.open('w', encoding='utf-8') as file:
            file.write(start)
            for text in json.JSONEncoder(allow_nan=False, separators=(',', ':')).iterencode(run):
                file.write(text.replace('<', r'\u003c'))
            file.write(end)
        tmp.replace(out)
    print(out, len(run['frames']), 'views', run['build'])


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--entry', type=Path, default=viewer.ROOT/'index.html')
    for key in (*ROUTES, 'out'):
        cli.add_argument('--'+key, required=True, type=Path)
    try:
        build(**vars(cli.parse_args()))
    except (KeyError, OSError, TypeError, ValueError, struct.error, subprocess.SubprocessError) as error:
        cli.error(str(error))
