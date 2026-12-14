"""Plan an external research scan or inspect a local SDFleap triangle mesh offline."""
import argparse
from hashlib import file_digest, sha1
import json
import math
import mmap
from pathlib import Path
import shlex
from struct import Struct


REVISION = '2f825f54b495c505dc07e8aeb2d8b7c8601c9535'
ROOT = Path(__file__).resolve().parents[2]
# Selected Git blob IDs from the pinned tree. No upstream checkout is run by this tool.
BLOBS = {
    'LICENSE.txt': 'faff90f6de9853528d52ba138ea3171ce731644d',
    'configs/base.json': '69631318f35c3b4e98957c10011286c38bb92877',
    'configs/object_womask.json': '911e55d35ab6034f9d71722747d83006b17f311b',
    'configs/large.json': 'ad20c3251cc0c959c055ebf5776dbef581adca04',
    'scripts/images_to_colmap.py': '7f05b7901362ed0a1a3e4974b157f080cbcedb71',
    'scripts/reconstruct.py': 'd6f6c731c6953b1c19aafac1d082c575c852936e',
    'scripts/train.py': '23370362bf715f30fa9de9d25e3fa883f31d390d',
    'scripts/mesh_extract.py': 'b0afe7e37f8c519c257dc57324a486b452e11918',
}
POINT = Struct('<fff')
FACE = Struct('<Biii')


def verify_checkout(checkout):
    for name, blob in BLOBS.items():
        data = (checkout / name).read_bytes()
        if sha1(f'blob {len(data)}\0'.encode() + data).hexdigest() != blob:
            raise ValueError(f'Expected {name} from SDFleap {REVISION}')


def plan(checkout, photos, work, large=False, sequential=False):
    checkout, photos, work = checkout.resolve(), photos.resolve(), work.resolve()
    if any(path.is_relative_to(ROOT) for path in (checkout, photos, work)):
        raise ValueError('Keep the evaluation checkout, photographs and work outside SALVO')
    if work.exists() or any(work.is_relative_to(root) for root in (photos, checkout)):
        raise ValueError('Choose an unused work directory outside photos and SDFleap')
    extensions = {'.jpg', '.jpeg', '.png', '.webp', '.bmp'}
    views = [p for p in photos.iterdir() if p.is_file() and p.suffix.lower() in extensions]
    if len(views) < 2 or any(not p.stat().st_size for p in views):
        raise ValueError('Provide at least two nonempty views in the photo directory')
    verify_checkout(checkout)
    config = 'configs/large.json' if large else 'configs/object_womask.json'
    scan = ['python', 'scripts/images_to_colmap.py', '--images', str(photos), '--out', str(work / 'scan')]
    if sequential:
        scan.extend(['--matcher', 'sequential'])
    reconstruct = ['python', 'scripts/reconstruct.py', '--scan', str(work / 'scan'),
                   '--config', config, '--out', str(work / 'result')]
    # COLMAP preparation overwrites prior scan data. Refuse reuse even if the command is run twice.
    steps = (['cd', str(checkout)], ['mkdir', str(work)], scan, reconstruct)
    return {'purpose': 'Non-commercial research and evaluation only', 'revision': REVISION,
            'photoCount': len(views), 'mesh': str(work / 'result/mesh.ply'),
            'command': ' && '.join(map(shlex.join, steps))}


def header(stream):
    # Restrict the reader to the unmasked exporter at REVISION.
    def expect(prefix):
        tokens = stream.readline(128).decode('ascii').split()
        if tokens != prefix:
            raise ValueError('Unexpected SDFleap binary PLY header')

    def count(kind):
        tokens = stream.readline(128).decode('ascii').split()
        if len(tokens) != 3 or tokens[:2] != ['element', kind] or int(tokens[2]) < 1:
            raise ValueError(f'Expected a positive {kind} count')
        return int(tokens[2])

    expect(['ply'])
    expect(['format', 'binary_little_endian', '1.0'])
    vertices = count('vertex')
    for axis in 'xyz':
        expect(['property', 'float', axis])
    faces = count('face')
    expect(['property', 'list', 'uchar', 'int', 'vertex_indices'])
    expect(['end_header'])
    return vertices, faces, stream.tell()


def inspect(path, span=None, metres=None):
    with path.open('rb') as stream:
        vertices, faces, start = header(stream)
        first_face = start + vertices * POINT.size
        if stream.seek(0, 2) != first_face + faces * FACE.size:
            raise ValueError('Wrong mesh length for declared vertex and triangle counts')
        stream.seek(0)
        digest = file_digest(stream, 'sha256').hexdigest()
        with mmap.mmap(stream.fileno(), 0, access=mmap.ACCESS_READ) as buf:
            def point(i):
                if not 0 <= i < vertices:
                    raise ValueError(f'Vertex index out of range: {i}')
                return POINT.unpack_from(buf, start + i * POINT.size)

            low, high = [math.inf] * 3, [-math.inf] * 3
            for i in range(vertices):
                for k, x in enumerate(point(i)):
                    if not math.isfinite(x):
                        raise ValueError(f'Nonfinite vertex {i}')
                    low[k], high[k] = min(x, low[k]), max(x, high[k])
            for i in range(faces):
                n, a, b, c = FACE.unpack_from(buf, first_face + i * FACE.size)
                if n != 3:
                    raise ValueError(f'Expected triangle at face {i}')
                p, q, r = point(a), point(b), point(c)
                x, y, z = q[0] - p[0], q[1] - p[1], q[2] - p[2]
                u, v, w = r[0] - p[0], r[1] - p[1], r[2] - p[2]
                if x*v == y*u and y*w == z*v and z*u == x*w:
                    raise ValueError(f'Degenerate triangle at face {i}')
            result = dict(sha256=digest, vertices=vertices, triangles=faces, scanBounds=[low, high])
            if span is not None or metres is not None:
                if span is None or metres is None or not math.isfinite(metres) or metres <= 0:
                    raise ValueError('Supply --span I J and a positive --metres measurement together')
                distance = math.dist(point(span[0]), point(span[1]))
                if not distance:
                    raise ValueError('Reference points must be distinct')
                factor = metres / distance
                extents = [(b-a)*factor for a, b in zip(low, high)]
                if not factor or not all(map(math.isfinite, extents)):
                    raise ValueError('Invalid metric scale')
                result.update(metresPerUnit=factor, scanAxisExtentsMetres=extents,
                              referenceVertices=span, referenceMetres=metres)
            return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='mode', required=True)
    job = sub.add_parser('plan', help='Print a command for an external evaluation machine')
    for arg in ('checkout', 'photos', 'work'):
        job.add_argument(arg, type=Path)
    job.add_argument('--large', action='store_true', help='Use the large scene config')
    job.add_argument('--sequential', action='store_true', help='Match ordered frames')
    mesh = sub.add_parser('inspect', help='Check binary PLY geometry and optionally calibrate scale')
    mesh.add_argument('path', type=Path)
    mesh.add_argument('--span', type=int, nargs=2, metavar=('I', 'J'), help='Zero-based reference vertices')
    mesh.add_argument('--metres', type=float, help='Measured distance between reference vertices')
    args = vars(parser.parse_args())
    action = plan if args.pop('mode') == 'plan' else inspect
    try:
        print(json.dumps(action(**args), indent=2, allow_nan=False))
    except (OSError, ValueError) as exc:
        parser.error(str(exc))


if __name__ == '__main__':
    main()
