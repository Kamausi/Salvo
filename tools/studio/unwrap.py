#!/usr/bin/env python3
"""Compare Foil against a SALVO static prop without replacing painted UVs.

python3 tools/studio/unwrap.py src/assets/props/vellara/ewer.bin --foil /path/to/foil --out /tmp/ewer-uv
"""
import argparse
from hashlib import sha256
import json
import math
from pathlib import Path
import shutil
import struct
import subprocess
import sys

from uv_quality import measure
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from cook_props import HEADER, check_mesh, require


def unpack(binary):
    count, size, *bounds = HEADER.unpack_from(binary)
    check_mesh(binary, dict(name='unwrap', vertices=count, indices=size, bounds=bounds))
    stream = memoryview(binary)[HEADER.size:]
    vertices = [tuple(bounds[k]+p[k]/65535*(bounds[k+3]-bounds[k]) for k in range(3))
                for p in struct.iter_unpack('<3H',stream[:6*count])]
    uv = [(u/65535,v/65535) for u,v in struct.iter_unpack('<2H',stream[12*count:16*count])]
    triangles = list(struct.unpack(f'<{size}H',stream[16*count:]))
    return vertices, uv, triangles


def write_obj(path, positions, triangles):
    with path.open('w') as out:
        for v in positions:
            print('v', *v, file=out)
        for i in range(0,len(triangles),3):
            print('f', *(j+1 for j in triangles[i:i+3]), file=out)


def read_chart(path, positions, triangles):
    """Read OBJ corner indices, never reuse its rounded positions for geometry."""
    vertices, texels, faces, mapping = [], [], [], []
    for record in path.read_text().splitlines():
        if not record.strip():
            continue
        kind, *data = record.split()
        if kind == 'v':
            vertices.append(tuple(map(float, data)))
        elif kind == 'vt':
            texels.append(tuple(map(float, data)))
        elif kind == 'f':
            require(len(data)==3, 'Expected a triangle')
            for corner in data:
                vertex, uv = map(int, corner.split('/'))
                faces.append(vertex-1)
                mapping.append(uv-1)
        else:
            raise ValueError(f'Unexpected Foil record {kind}')
    require(faces == triangles and len(vertices) == len(positions), 'Foil changed the mesh topology')
    require(all(len(v)==3 and math.dist(v,src)<1e-6 for v,src in zip(vertices,positions)),
            'Foil changed vertex positions')
    require(all(0 <= i < len(texels) for i in mapping), 'Invalid chart index')
    # Split only at new chart boundaries. Original normals, base UVs and
    # vertex identities survive including coincident positions at paint seams.
    lookup, coords, source, indices = {}, [], [], []
    for vertex, index in zip(faces,mapping):
        key = vertex, index
        if key not in lookup:
            lookup[key] = len(source)
            source.append(vertex)
            coords.append(texels[index])
        indices.append(lookup[key])
    return source, coords, indices


def unwrap(binary, directory, cli, resolution=512, margin=4):
    points, uv, faces = unpack(binary)
    src, dest, stats = (directory/n for n in ('source.obj','foil.obj','stats.json'))
    write_obj(src,points,faces)
    subprocess.run([str(cli),'--input',str(src),'--output',str(dest),'--stats',str(stats),
                    '--res',str(resolution),'--margin-px',str(margin)], check=True,timeout=120)
    source, coords, indices = read_chart(dest,points,faces)
    before = measure(points,uv,faces)
    after = measure([points[i] for i in source],coords,indices)
    # Keep per-corner coordinates portable to Blender's loop domain.
    # A packed chart never overwrites an existing material or its paint UV.
    report = dict(meshSha256=sha256(binary).hexdigest(),resolution=resolution,margin=margin,
                  chartCount=json.loads(stats.read_text())['chart_count'],input=before,foil=after)
    (directory/'review.json').write_text(json.dumps(report,indent=2,allow_nan=False)+'\n')
    require(not any(after[k] for k in ('outOfBoundsVertices','degenerateUVFaces','degenerate3DFaces',
                                       'invertedFaces','overlapPairs')), 'Rejected chart. See review.json')
    (directory/'secondary.json').write_text(json.dumps(dict(source=source,uv=coords,indices=indices),
                                                       allow_nan=False)+'\n')
    return report


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mesh', type=Path)
    parser.add_argument('--out',required=True,type=Path)
    parser.add_argument('--foil',default='foil')
    parser.add_argument('--resolution',type=int,default=512,choices=(256,512,1024,2048,4096))
    parser.add_argument('--margin',type=int,default=4)
    args=parser.parse_args()
    cli=shutil.which(args.foil)
    require(cli,'Build the Foil CLI and pass --foil')
    require(0 < args.margin <= args.resolution//64, 'Invalid chart margin')
    args.out.mkdir(parents=True,exist_ok=True)
    require(not any(args.out.iterdir()), 'Choose a fresh output directory')
    print(json.dumps(unwrap(args.mesh.read_bytes(),args.out,cli,args.resolution,args.margin),indent=2))
