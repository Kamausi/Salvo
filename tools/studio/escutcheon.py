"""Rebuild the Old Town key cabinet escutcheon with OpenSCAD 2021.01."""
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
RECIPE = HERE / 'escutcheon.scad'


def cook(openscad, width=None):
    with tempfile.TemporaryDirectory(prefix='salvo-press-') as tmp:
        out = Path(tmp) / 'casting.stl'
        edit = ['-D', f'plate_width={width}'] if width is not None else []
        subprocess.run([openscad, '--hardwarnings', '--export-format', 'binstl',
                        *edit, '-o', out, RECIPE], check=True, timeout=30)
        return pack_stl(out.read_bytes())


def pack_stl(data):
    count, = struct.unpack_from('<I', data, 80)
    require(84 + 50*count == len(data) and count > 0, 'Invalid binary STL')
    # CGAL visits the same facets in different orders. Pick a starting
    # vertex per triangle without reversing its winding, then sort faces.
    triangles = []
    for x, y, z, *vs, tag in struct.iter_unpack('<12fH', data[84:]):
        require(tag == 0, 'Unexpected STL attribute')
        a, b, c = (tuple(vs[i:i+3]) for i in (0, 3, 6))
        triangles.append((min((a,b,c), (b,c,a), (c,a,b)), (x,y,z)))
    positions, normals, uv, indices, lookup = [], [], [], [], {}
    for face, normal in sorted(triangles):
        for x, y, z in face:
            key = x, y, z, normal
            if key not in lookup:
                lookup[key] = len(positions)
                positions.append((x*.001, y*.001, z*.001))
                normals.append(normal)
                uv.append((.5+x/32, .5+y/80))
            indices.append(lookup[key])
    return pack_geometry(positions, normals, uv, indices)


def inspect(data, width=26):
    vertices, indices, *bounds = HEADER.unpack_from(data)
    info = dict(name='escutcheon', vertices=vertices, indices=indices, bounds=bounds,
                units='metres', bytes=len(data), sha256=sha256(data).hexdigest(),
                recipeSha256=sha256(RECIPE.read_bytes()).hexdigest(), openscad='2021.01')
    check_mesh(data, info)
    require(all(abs(a-b) < 1e-7 for a,b in zip(bounds[3:], (width*.0005, .064, .0016))),
            'Unexpected plate width, height or stock thickness')
    # Test the game stream after welding UV and hard normal seams. Use
    # integer coordinates to keep the manifold test independent of scale.
    raw = memoryview(data)[HEADER.size:]
    points = list(struct.iter_unpack('<3H', raw[:6*vertices]))
    edges, links = Counter(), {}
    volume = 0
    for i, j, k in struct.iter_unpack('<3H', raw[16*vertices:]):
        a, b, c = points[i], points[j], points[k]
        x, y, z = (t-s for s,t in zip(a,b))
        u, v, w = (t-s for s,t in zip(a,c))
        normal = (y*w-z*v, z*u-x*w, x*v-y*u)
        require(any(normal), 'Quantization collapsed a facet')
        volume += sum(p*q for p,q in zip(a,normal))
        for start,end in ((a,b), (b,c), (c,a)):
            edges[start,end] += 1
            links.setdefault(start, set()).add(end)
    require(volume > 0 and all(n == 1 and edges[b,a] == 1 for (a,b), n in edges.items()),
            'Casting must be watertight with outward faces')
    seen, todo = set(), [points[0]]
    while todo:
        at = todo.pop()
        if at not in seen:
            seen.add(at)
            todo.extend(links[at]-seen)
    require(seen == set(points) and len(seen)-len(edges)//2+indices//3 == 2-2*3,
            'Expected one connected casting with a keyhole and two mounting bores')
    return json.dumps(info, indent=2)+'\n'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('build','verify','check'))
    parser.add_argument('--openscad', default='openscad')
    parser.add_argument('--agent-stl', type=Path,
                        help='Also compare an AgentSCAD default-dimension binary STL during verify')
    args = parser.parse_args()
    if args.agent_stl and args.action != 'verify':
        parser.error('Pass --agent-stl only with verify')
    mesh, manifest = DEST/'escutcheon.bin', DEST/'escutcheon.json'
    if args.action == 'check':
        data = mesh.read_bytes()
    else:
        version = subprocess.check_output([args.openscad, '--version'], stderr=subprocess.STDOUT, text=True)
        require(version.strip() == 'OpenSCAD version 2021.01', 'Rebuild with OpenSCAD 2021.01')
        data = cook(args.openscad)
    info = inspect(data)
    if args.action == 'build':
        mesh.write_bytes(data)
        manifest.write_text(info)
    else:
        require(data == mesh.read_bytes() and info == manifest.read_text(), 'Casting or recipe changed')
    if args.action == 'verify':
        inspect(cook(args.openscad, 28), 28)
        if args.agent_stl:
            require(pack_stl(args.agent_stl.read_bytes()) == data,
                    'AgentSCAD export differs from the in-game casting')
    print('Vellara key press', args.action, len(data), 'bytes', sha256(data).hexdigest())


if __name__ == '__main__':
    main()
