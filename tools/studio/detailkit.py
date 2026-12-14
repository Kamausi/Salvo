"""Bake Old Town clay debris from a pinned, local DetailKit CC0 library."""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import struct
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from cook_props import HEADER, check_mesh, pack_geometry, require

DEST = HERE.parents[1] / 'src/assets/props/vellara'
REV = '99a9a6b5c2156094492b77c0064fae8eb05677d8'
SOURCE = f'https://github.com/LucasQ520/DetailKit/tree/{REV}/extension/assets/starter'
HASH = '637cb022d4ed4eb6be3991070ae52af773e4410788d1b1ded0ceb5b46f8859fd'
OBJECTS = {'broken-brick': 'Broken Brick', 'brick-chips': 'Brick and Chips'}
RECIPE = HERE / 'detailkit_scene.py'


def record(name, data):
    count, length, *bounds = HEADER.unpack_from(data)
    rec = dict(name=name, sourceId='detailkit.prop.' + name, datablock=OBJECTS[name],
               vertices=count, indices=length, bounds=bounds, bytes=len(data),
               sha256=sha256(data).hexdigest())
    check_mesh(data, rec)
    require(.070 < bounds[4] < .072 and .19 < 2*bounds[3] < .27 and .11 < 2*bounds[5] < .23,
            'Unexpected brick scale or orientation')
    # Coincident vertices across flat normals/UV seams represent a single point.
    # Check each disconnected piece against the local floor after quantization.
    points = list(struct.iter_unpack('<3H', data[HEADER.size:HEADER.size+6*count]))
    adj = {p: set() for p in points}
    for face in struct.iter_unpack('<3H', data[-length*2:]):
        tri = {points[i] for i in face}
        require(len(tri) == 3, 'Collapsed face')
        for p in tri:
            adj[p].update(tri)
    groups = 0
    while adj:
        queue = [next(iter(adj))]
        grounded = False
        while queue:
            p = queue.pop()
            grounded |= p[1] == 0
            queue.extend(adj.pop(p, ()))
        require(grounded, 'Detached rubble above floor')
        groups += 1
    require(groups == (6 if name == 'brick-chips' else 1), 'Lost a fragment')
    return dict(rec, pieces=groups)


def cook(library):
    with tempfile.TemporaryDirectory(prefix='salvo-detailkit-') as tmp:
        source = Path(tmp) / 'DetailKit-Starter.blend'
        data = library.read_bytes()
        require(sha256(data).hexdigest() == HASH, 'Unexpected DetailKit starter library')
        source.write_bytes(data)
        subprocess.run([os.environ.get('BLENDER', 'blender'), '--background', '--factory-startup',
                        '--offline-mode', '--disable-autoexec', '--threads', '2',
                        '--python-exit-code', '1', '--python', str(RECIPE), '--',
                        str(source), tmp, *OBJECTS.values()], check=True, timeout=90,
                       env=dict(os.environ, BLENDER_USER_CONFIG=tmp))
        return {k: pack_geometry(**json.loads((Path(tmp) / (v+'.json')).read_text()))
                for k, v in OBJECTS.items()}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('action', choices=['build', 'verify', 'check'])
    cli.add_argument('--library', type=Path, help='Path to DetailKit-Starter.blend, v1.0.0')
    args = cli.parse_args()
    if bool(args.library) != (args.action != 'check'):
        cli.error('Only build and verify require --library')
    blobs = cook(args.library) if args.library else {k: (DEST / (k+'.bin')).read_bytes() for k in OBJECTS}
    metadata = dict(author='DetailKit contributors', license='CC0-1.0', source=SOURCE,
                    library='native/DetailKit-Starter.blend', librarySha256=HASH,
                    recipeSha256=sha256(RECIPE.read_bytes()).hexdigest(), units='metres',
                    models=[record(k, data) for k, data in blobs.items()])
    outputs = {k+'.bin': data for k, data in blobs.items()}
    outputs['detailkit.json'] = (json.dumps(metadata, indent=2)+'\n').encode()
    for path, data in outputs.items():
        if args.action == 'build':
            (DEST / path).write_bytes(data)
        else:
            require((DEST / path).read_bytes() == data, 'DetailKit mismatch for '+path)
    print('Old Town DetailKit', args.action, sum(map(len, blobs.values())), 'mesh bytes')


if __name__ == '__main__':
    main()
