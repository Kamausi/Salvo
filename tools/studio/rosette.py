"""Bake the pierced bronze cover for Vellara’s opal lights with Sculta 0.4.7."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import struct
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from cook_props import HEADER, check_mesh, pack_geometry, require

DEST = HERE.parents[1] / 'src/assets/props/vellara'
RECIPE = HERE / 'rosette.sculta'
VERSION = '0.4.7'
LINUX = '34f0cfbb95359c78fa35e7bf4b84ea00ee40f2796a068c8bb4d3a6394fe35330'


def cook(exe):
    exe = exe.resolve()
    require(sha256(exe.read_bytes()).hexdigest() == LINUX,
            'Use the pinned Sculta Linux musl x86_64 executable')
    with tempfile.TemporaryDirectory(prefix='salvo-rosette-') as tmp:
        path = Path(tmp) / 'cover.stl'
        subprocess.run([str(exe), 'eval', '--strict', '--no-fs', '--out', path.name],
                       cwd=tmp, env={'HOME': tmp}, input=RECIPE.read_bytes(), check=True, timeout=15)
        data = path.read_bytes()
    # The last solid is the cover. The first one is just a petal cutter.
    count, = struct.unpack_from('<I', data, 80)
    require(len(data) == 84 + 50 * count, 'Invalid triangle stream')
    positions, normals, uv, indices = [], [], [], []
    lookup = {}
    for *values, tag in struct.iter_unpack('<12fH', data[84:]):
        require(tag == 0, 'Unsupported STL attributes')
        normal = tuple(values[:3])
        for offset in (3, 6, 9):
            x, y, z = values[offset:offset+3]
            # Millimetres in the drawing. Local +Z faces the room. Keep
            # separate normals on either side of each one millimetre bevel.
            key = (x, y, z, normal)
            if key not in lookup:
                lookup[key] = len(positions)
                positions.append((x*.001, y*.001, z*.001))
                normals.append(normal)
                uv.append((.5+x/240, .5+y/240))
            indices.append(lookup[key])
    return pack_geometry(positions, normals, uv, indices)


def record(data):
    vertices, length, *bounds = HEADER.unpack_from(data)
    info = dict(name='rosette', vertices=vertices, indices=length, bounds=bounds,
                units='metres', bytes=len(data), sha256=sha256(data).hexdigest(),
                recipeSha256=sha256(RECIPE.read_bytes()).hexdigest(), sculta=VERSION)
    check_mesh(data, info)
    require(all(abs(a-b) < 1e-6 for a, b in zip(bounds[3:], (.116, .232, .0035))),
            'Expected 232 mm diameter and 7 mm stock')
    # Weld only for the topology check, after quantization. Triangle seams
    # at sharp edges intentionally use different vertex normals in the game.
    raw = memoryview(data)[HEADER.size:]
    points = list(struct.iter_unpack('<HHH', raw[:6*vertices]))
    edges = Counter()
    for i, j, k in struct.iter_unpack('<HHH', raw[16*vertices:]):
        a, b, c = points[i], points[j], points[k]
        require(len({a, b, c}) == 3, 'Collapsed cover triangle')
        edges.update([(a,b), (b,c), (c,a)])
    require(all(n == 1 and edges[b,a] == 1 for (a,b), n in edges.items()),
            'Cover needs a closed, consistently wound surface')
    require(len(set(points)) - len(edges)//2 + length//3 == 2-2*13,
            'Expected twelve petals and a centre bore')
    return json.dumps(info, indent=2)+'\n'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('build', 'verify', 'check'))
    parser.add_argument('--sculta', type=Path)
    args = parser.parse_args()
    if (args.action == 'check') != (args.sculta is None):
        parser.error('Pass --sculta FILE only for build or verify')
    mesh, manifest = DEST/'rosette.bin', DEST/'rosette.json'
    data = cook(args.sculta) if args.sculta else mesh.read_bytes()
    info = record(data)
    if args.action == 'build':
        mesh.write_bytes(data)
        manifest.write_text(info)
    else:
        require(mesh.read_bytes() == data and manifest.read_text() == info, 'Rosette or recipe changed')
    print('Vellara rosette', args.action, len(data), 'bytes', sha256(data).hexdigest())


if __name__ == '__main__':
    main()
