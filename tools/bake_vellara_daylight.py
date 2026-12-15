"""Bake two reference states for the Old Town sky solver with the Pier 07 tracer.

Run after the ordinary Vellara bake. The source is the unmodified Classic
lighting export and its parallel triangle ownership table. This does not
overwrite the intact district or require a second editor scene.
"""
import argparse
import json
from pathlib import Path
import shutil
import tempfile

import bake_environments as gi


STATES = ('roof', 'open')
SIZE = 4 * (gi.GROUND + 2 * gi.PROBES + 2 * gi.TOWER_PROBES)
TARGET = gi.OUT / 'daylight'


def info(root):
    return json.loads((root/'manifest.json').read_text())['vellara']


def verify(dest, source=None):
    original = info(gi.OUT)
    gi.verify(gi.OUT)
    metadata = json.loads((dest/'daylight.json').read_text())
    if metadata['scene'] != original['sceneSha256']:
        raise ValueError('Sky lighting came from a different mesh')
    if metadata['environment'] != original['environment']:
        raise ValueError('Sky lighting came from a different environment')
    if source is not None:
        if gi.digest((source/'vellara.scene').read_bytes()) != metadata['scene']:
            raise ValueError('Lighting export no longer matches this scene')
        if gi.digest((source/'vellara.supports.json').read_bytes()) != metadata['ownership']:
            raise ValueError('Surface ownership has changed')
        environment = (source/'vellara.env').read_text().splitlines()
        if [list(map(float, line.split())) for line in environment] != metadata['environment']:
            raise ValueError('Sun or sky no longer matches this scene')
    if not original['triangles'] > metadata['roof']['triangles'] > metadata['open']['triangles'] > gi.WIDTH:
        raise ValueError('Bad shell ownership counts')
    paths = gi.SPP * (gi.GROUND + gi.PROBES + gi.TOWER_PROBES)
    for key in STATES:
        data = (dest/(key+'.rgba')).read_bytes()
        row = metadata[key]
        if len(data) != SIZE or gi.digest(data) != row['sha256']:
            raise ValueError('Stale daylight field '+key)
        if (row['paths'], row['samples'], row['bounces']) != (paths, gi.SPP, gi.BOUNCES):
            raise ValueError('Incomplete transport '+key)
    if metadata['open']['sha256'] == metadata['roof']['sha256']:
        raise ValueError('No daylight change after removing decks')
    print('Verified', paths * len(STATES), 'Old Town daylight paths')


def supports(file, count):
    table = json.loads(file.read_text())
    result = {}
    for key in ('roof', 'deck'):
        rows = table[key]
        if not rows or any(type(i) is not int or not 2 <= i < count for i in rows):
            raise ValueError('Bad support row in '+key)
        result[key] = set(rows)
        if len(rows) != len(result[key]):
            raise ValueError('Repeated support row in '+key)
    if result['roof'] & result['deck']:
        raise ValueError('Triangle has more than one support')
    return result


def variant(src, target, count, skip):
    # Keep tracer sample indices, floor and probe positions fixed. Reusing
    # the scramble per receiver suppresses noise in the difference field.
    with src.open('rb') as source, target.open('wb') as out:
        if source.readline().split() != [str(gi.WIDTH).encode(), str(count).encode()]:
            raise ValueError('Unexpected scene dimensions')
        out.write(f'{gi.WIDTH} {count - len(skip)}\n'.encode())
        total = 0
        for i, line in enumerate(source):
            total += 1
            if i not in skip:
                out.write(line)
        if total != count:
            raise ValueError('Truncated or oversized scene')


def bake(source, dest, threads):
    scene = source/'vellara.scene'
    original = info(gi.OUT)
    if gi.digest(scene.read_bytes()) != original['sceneSha256']:
        raise ValueError('Rebake intact Old Town before generating damaged lighting')
    count = original['triangles']
    sidecar = source/'vellara.supports.json'
    layers = supports(sidecar, count)
    result = dict(scene=original['sceneSha256'], environment=original['environment'],
                  ownership=gi.digest(sidecar.read_bytes()))
    with tempfile.TemporaryDirectory(prefix='vellara-sky-') as work:
        folder = Path(work)
        shutil.copyfile(source/'vellara.env', folder/'vellara.env')
        for key in STATES:
            skip = layers['roof'] if key == 'roof' else layers['roof'] | layers['deck']
            variant(scene, folder/'vellara.scene', count, skip)
            output = folder/key
            gi.bake(folder, output, ['vellara'], threads)
            meta = info(output)
            data = (output/'vellara.rgba').read_bytes() + (output/gi.TOWER_FILE).read_bytes()
            if meta['environment'] != result['environment'] or meta['triangles'] != count-len(skip):
                raise ValueError('Trace mismatches export')
            result[key] = dict(triangles=meta['triangles'], samples=meta['samples'],
                               bounces=meta['bounces'], paths=meta['paths']+meta['towers']['paths'],
                               scene=meta['sceneSha256'], sha256=gi.digest(data))
            (folder/(key+'.rgba')).write_bytes(data)
        (folder/'daylight.json').write_text(json.dumps(result, indent=2)+'\n')
        verify(folder, source)
        dest.mkdir(parents=True, exist_ok=True)
        for name in ('roof.rgba', 'open.rgba', 'daylight.json'):
            shutil.copyfile(folder/name, dest/name)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--source', type=Path)
    group.add_argument('--check-source', type=Path)
    parser.add_argument('--dest', type=Path, default=TARGET)
    parser.add_argument('--threads', type=int, default=3)
    args = parser.parse_args()
    if args.source:
        bake(args.source, args.dest, args.threads)
    else:
        verify(args.dest, args.check_source)
