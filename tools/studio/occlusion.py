#!/usr/bin/env python3
"""Preserve the ewer's painted UVs and cook a separate Foil atlas for local occlusion."""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
from tempfile import TemporaryDirectory

from brass import ASSETS, HERE, check_map, encode, png
from unwrap import HEADER, measure, require, unpack, unwrap

FOIL = '0ab1d816331d7870a829746404ef6e0852ccd86e'
SIZE = (512,512)
ATLAS = 'ewer.uv2'
IMAGE = 'ewer_ao.webp'
REPORT = 'ewer_ao.json'


def encode_chart(chart):
    source, uv, indices = (chart[k] for k in ('source','uv','indices'))
    require(len(source) == len(uv) <= 65535, 'Invalid split vertex count')
    raw = bytearray(struct.pack('<II', len(source), len(indices)))
    for vertex, (u,v) in zip(source,uv):
        raw.extend(struct.pack('<3H', vertex, round(u*65535), round(v*65535)))
    raw.extend(struct.pack(f'<{len(indices)}H', *indices))
    return bytes(raw)


def surface(binary, atlas):
    points, paint, triangles = unpack(binary)
    n, count = struct.unpack_from('<II',atlas)
    require(0<n<=65535 and count==len(triangles) and len(atlas)==8+6*n+2*count, 'Invalid chart layout')
    sources, uv2 = [], []
    for vertex,u,v in struct.iter_unpack('<3H', atlas[8:8+6*n]):
        sources.append(vertex)
        uv2.append([u/65535,v/65535])
    indices = list(struct.unpack_from(f'<{count}H',atlas,8+6*n))
    require(max(indices)<n and [sources[i] for i in indices]==triangles,
            'Atlas changed mesh topology or winding')
    lo = HEADER.size+len(points)*6
    normals = [tuple(c/32767 for c in norm) for norm in struct.iter_unpack('<3h',binary[lo:lo+6*len(points)])]
    xyz = [points[i] for i in sources]
    audit = measure(xyz,uv2,indices)
    require(not any(audit[k] for k in ('overlapPairs','outOfBoundsVertices','invertedFaces',
                                       'degenerateUVFaces','degenerate3DFaces')), 'Invalid quantized UVs')
    return dict(positions=xyz,normals=[normals[i] for i in sources],uv=[paint[i] for i in sources],
                uv2=uv2,indices=indices), audit


def cook(binary, cli, work):
    exe = shutil.which(cli)
    require(exe, 'Build Foil and pass --foil /path/to/foil')
    work.mkdir(parents=True,exist_ok=True)
    require(not any(work.iterdir()),'Use an empty output directory')
    unwrap(binary,work,exe)
    atlas = encode_chart(json.loads((work/'secondary.json').read_text()))
    mesh, _ = surface(binary,atlas)
    (work/'surface.json').write_text(json.dumps(mesh,allow_nan=False))
    subprocess.run([os.environ.get('BLENDER','blender'),'--background','--factory-startup','--offline-mode',
                    '--disable-autoexec','--threads','2','--python-exit-code','1','--python',
                    str(HERE/'occlusion_scene.py'),'--',str(work.resolve())],check=True,timeout=160)
    rgb = png(work/'ao.png', SIZE)
    require(max(rgb[::3])-min(rgb[::3])>96,'Failed occlusion bake')
    return {ATLAS:atlas,IMAGE:encode(rgb,SIZE,'ao')}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=['check','build','verify'])
    parser.add_argument('--foil',default='foil')
    parser.add_argument('--output',type=Path,help='Keep the Blender scene, Foil charts, report and raw AO bake')
    args = parser.parse_args()
    binary = (ASSETS/'ewer.bin').read_bytes()
    if args.action=='check':
        if args.output:
            parser.error('Use build or verify for raw output')
        files = {k:(ASSETS/k).read_bytes() for k in (ATLAS,IMAGE)}
    else:
        with TemporaryDirectory() as tmp:
            files = cook(binary,args.foil,args.output or Path(tmp))
    check_map(files[IMAGE], IMAGE, SIZE)
    _, audit = surface(binary,files[ATLAS])
    info = dict(foil=FOIL, resolution=SIZE[0], marginPx=4, uvOrigin='bottom-left',
                sha256={k:sha256(v).hexdigest() for k,v in {'ewer.bin':binary,**files}.items()},
                recipes={name:sha256((HERE/name).read_bytes()).hexdigest() for name in
                         ['occlusion.py','occlusion_scene.py','unwrap.py','uv_quality.py']},
                atlas={k:round(v,6) if isinstance(v,float) else v for k,v in audit.items()})
    files[REPORT] = (json.dumps(info,indent=2,allow_nan=False)+'\n').encode()
    for name, data in files.items():
        if args.action=='build':
            (ASSETS/name).write_bytes(data)
        else:
            require((ASSETS/name).read_bytes()==data, f'Stale asset {name}')
    print('Foil',args.action,audit['triangles'],'triangles, P95 stretch',round(audit['stretchP95'],3))


if __name__=='__main__':
    main()
