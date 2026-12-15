#!/usr/bin/env python3
"""Capture and verify paired Vellara 4K stills. Reuse complete runs after checking their build hashes."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory
import zipfile

from compare_environments import match, require
from district_review import camera_args

ROOT = Path(__file__).resolve().parents[1]
PRESETS = ROOT / 'docs/visual-targets'
SIZE = (3840, 2160)
STUDIES = ('district', 'details', 'rooms', 'crafts', 'landings')


def digest(path):
    with path.open('rb') as stream:
        h = hashlib.sha256()
        for block in iter(lambda: stream.read(1 << 20), b''):
            h.update(block)
        return h.hexdigest()


def plan(study, wet):
    if study == 'district':
        preset = json.loads((PRESETS / 'vellara-views.json').read_text())
        preset.update(width=SIZE[0], height=SIZE[1])
        switches, names = camera_args('vellara', preset, wet)
        return switches, {name: (v['target'], preset['fov']) for name, v in zip(names, preset['views'])}
    if study in ('rooms', 'crafts', 'landings'):
        from test_environments import vellara_rooms, vellara_crafts, vellara_landings
        views = {'rooms': vellara_rooms, 'crafts': vellara_crafts, 'landings': vellara_landings}[study]()
    else:
        views = json.loads((PRESETS / 'vellara-detail-views.json').read_text())
    switches = ['--map', 'vellara', '--tier', '3', '--portals', '--vellara-' + study,
                '--width', str(SIZE[0]), '--height', str(SIZE[1])]
    if wet:
        switches.append('--rain')
    registered = {f'0-vellara-{name}.png': (pose[-3:], lens) for name, pose, lens in views}
    require(len(views) == len(registered), f'Duplicate still in {study}')
    return switches, registered


def inspect(folder, entry_hash, registered, wet):
    report = json.loads((folder / 'environments.json').read_text())
    require(report['sha256'] == entry_hash and report['tier'] == 3 and not report['failures'],
            f'Check the build, tier or failures in {folder}')
    area, = report['maps']
    require((area['id'], area['weather'], area['boxes'], area['portals']) == (0, int(wet), 692, 70),
            f'Wrong district, weather or floorplan in {folder}')
    require([view['path'] for view in area['views']] == list(registered), f'Check the camera preset in {folder}')
    for view in area['views']:
        path = folder / view['path']
        require((view['target'], view['fov']) == registered[view['path']],
                f'Check the camera target and lens at {path}')
        with path.open('rb') as png:
            header = png.read(24)
            png.seek(-12, 2)
            require(png.read() == b'\0\0\0\0IEND\xaeB`\x82', f'Incomplete PNG at {path}')
        require(header[:16] == b'\x89PNG\r\n\x1a\n\0\0\0\rIHDR'
                and struct.unpack('>II', header[16:]) == SIZE == (view['width'], view['height']),
                f'Expected an original 4K PNG at {path}')
        require(digest(path) == view['sha256'], f'Capture hash mismatch for {path}')
        # The capture harness calls a 5 x 5 block on the 64 x 36 sample grid a blackout.
        require(view['post'] and view['hdr'] and view['depthBits'] >= 24 and 0 <= view['blackSquare'] < 5,
                f'Check rendering at {path}')
        eye, feet = view['eye'], view['feet']
        require(eye[0] == feet[0] and eye[2] == feet[2] and abs(eye[1] - feet[1] - 1.62) < 1e-5,
                f'Check the standing pose at {path}')


def compare(folders):
    review = match(*folders, True)
    a, b = review['builds']
    for key in ('browser', 'renderer'):
        require(a[key] and a[key] == b[key], f'Check both {key} values')
    for pair in review['pairs']:
        for key in ('path', 'exposure', 'hdr', 'depthBits', 'airMode', 'planar', 'planarHDR'):
            require(pair['old'][key] == pair['new'][key], f"{pair['path']} has different {key} values")
    return review['pairs']


def package(path, folders, pairs):
    # Store the framebuffer files byte for byte. No image transcoding or overlays.
    files = {}
    for index, pair in enumerate(pairs, 1):
        stem = Path(pair['path']).stem.removeprefix('0-vellara-')
        for side, folder, key in zip(('A-before', 'B-after'), folders, ('old', 'new')):
            name = f'{index:02}-{stem}-{side}.png'
            files[name] = (folder / pair['path'], pair[key]['sha256'])
    if not path.exists():
        # Fixed ZIP metadata makes repeated packaging deterministic.
        # Publish only complete archives and preserve existing downloads.
        with TemporaryDirectory(dir=path.parent) as work:
            tmp = Path(work) / path.name
            with zipfile.ZipFile(tmp, 'x', compression=zipfile.ZIP_STORED) as z:
                for name, (src, _) in files.items():
                    info = zipfile.ZipInfo(name)
                    info.create_system = 3
                    info.external_attr = 0o100644 << 16
                    with src.open('rb') as stream, z.open(info, 'w') as member:
                        shutil.copyfileobj(stream, member, 1 << 20)
            verify_zip(tmp, files)
            path.hardlink_to(tmp)
    else:
        verify_zip(path, files)


def verify_zip(path, files):
    with zipfile.ZipFile(path) as z:
        require(z.namelist() == list(files), f'Check members in {path}')
        for name, (_, expected) in files.items():
            require(hashlib.sha256(z.read(name)).hexdigest() == expected, f'Check {name} in {path}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('before', type=Path)
    parser.add_argument('after', type=Path)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--study', choices=STUDIES)
    parser.add_argument('--weather', choices=('day', 'rain'))
    parser.add_argument('--verify-only', action='store_true', help='Never start a browser')
    parser.add_argument('--zip', action='store_true', help='Verify a PNG-only ZIP for each matched set')
    args = parser.parse_args()
    entries = [(p.resolve(), digest(p)) for p in (args.before, args.after)]
    for study in ([args.study] if args.study else STUDIES):
        for weather in ([args.weather] if args.weather else ('day', 'rain')):
            wet = weather == 'rain'
            switches, registered = plan(study, wet)
            prefix = f'{study}-{weather}'
            folders = [args.out / prefix / side for side in ('before', 'after')]
            for (entry, entry_hash), folder in zip(entries, folders):
                if not args.verify_only and not (folder / 'environments.json').exists():
                    require(not folder.exists() or not any(folder.iterdir()), f'Incomplete run in {folder}')
                    subprocess.run([sys.executable, ROOT / 'tools/test_environments.py', entry,
                                    '--out', folder, '--texture-hashes', *switches], check=True)
                inspect(folder, entry_hash, registered, wet)
            pairs = compare(folders)
            if args.zip:
                package(args.out / f'Vellara-{prefix}-4K.zip', folders, pairs)
            print(f'{prefix} · {len(pairs)} matched 3840 × 2160 pairs', flush=True)


if __name__ == '__main__':
    main()
