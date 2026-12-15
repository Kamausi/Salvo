#!/usr/bin/env python3
"""Build a cartwheel from our local, trusted wheel.py with Python 3.11+.

This small adapter implements only the four GeoFunc calls used in wheel.py.
It does not accept or sandbox third-party programs.
"""

import argparse
from itertools import chain
import json
import math
from pathlib import Path
import runpy
import struct


HERE = Path(__file__).resolve().parent
OAK = (0.94, 0.79, 0.64)
METALS = {'tyre': (0.086, 0.064, 0.047), 'collar': (0.107, 0.077, 0.053),
          'cap': (0.31, 0.187, 0.095)}


def ring(count, start=0):
    for i in range(count + 1):
        a = start + math.tau * i / count
        yield i, math.cos(a), math.sin(a)


def grid(cols, rows):
    for row in range(rows):
        for col in range(cols):
            a = row * (cols + 1) + col
            b = a + cols + 1
            yield from (a, a + 1, b, b, a + 1, b + 1)


class Press:
    """Mesh adapters. Local +Z remains the outward axle when stood on the street."""

    @staticmethod
    def assembly(parts):
        return parts

    @staticmethod
    def torus(radius, tube, *, segments, rings, tag):
        verts = []
        for j, c, s in ring(rings):
            for i, x, y in ring(segments):
                r = radius + c * tube
                verts.append((r*x, r*y, s*tube, c*x, c*y, s,
                              3*i/segments, .32*j/rings))
        return tag, verts, list(grid(segments, rings))

    @staticmethod
    def cylinder(radius, length, *, at, segments, tag):
        assert at[:2] == (0, 0)
        verts = []
        half = length/2
        # The original polygons have a vertex on +Y. Make both end caps
        # flat, with a separate normal for the barrel at the shared edge.
        rim = list(ring(segments, math.pi/2))
        for sign in (-1, 1):
            for i, x, y in rim:
                verts.append((radius*x, radius*y, at[2]+sign*half, x, y, 0,
                              i/segments, .54+.1*sign))
        indices = list(grid(segments, 1))
        for sign in (-1, 1):
            z = at[2]+sign*half
            k = len(verts)
            verts.append((0, 0, z, 0, 0, sign, .25, .25))
            for i, x, y in rim:
                verts.append((x*radius, y*radius, z, 0, 0, sign, .25+.15*x, .25+.15*y))
                if i:
                    first, last = k+i, k+i+1
                    indices.extend((k, first, last) if sign > 0 else (k, last, first))
        return tag, verts, indices

    @staticmethod
    def box(size, *, at, rotation, tag):
        assert rotation[:2] == (0, 0)
        c, s = math.cos(rotation[2]), math.sin(rotation[2])
        axes = ((c, s, 0), (-s, c, 0), (0, 0, 1))
        verts, indices = [], []
        for axis in range(3):
            for sign in (-1, 1):
                normal = tuple(sign*v for v in axes[axis])
                a = (axis+1) % 3
                b = (axis+2) % 3
                k = len(verts)
                for j, i in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
                    loc = [0, 0, 0]
                    loc[axis], loc[a], loc[b] = sign, i, j*sign
                    pos = tuple(at[t] + sum(axes[f][t]*loc[f]*size[f]/2 for f in range(3))
                                for t in range(3))
                    # The grain runs parallel to each stave, even when rotated.
                    u = (loc[0] if axis else loc[1])*.5*size[0 if axis else 1]
                    v = (i if axis == 1 else j)*.016
                    verts.append((*pos, *normal, .34+u*1.7, rotation[2]*.71+v*1.7))
                indices.extend(k+i for i in grid(1, 1))
        return tag, verts, indices


def parts(spokes=None):
    model = runpy.run_path(str(HERE / 'wheel.py'), init_globals={'gf': Press, 'math': math})
    if spokes is None:
        return model['geometry']()
    if not 4 <= spokes <= 16:
        raise ValueError('Use 4 to 16 spokes to retain clearance outside the hub')
    return model['wheel'](spokes)


def render_glb(items, textures=None):
    binary = bytearray()
    doc = dict(asset=dict(version='2.0', generator='SALVO · Vellara wheel'),
               nodes=[], meshes=[], materials=[], bufferViews=[], accessors=[],
               scene=0, scenes=[dict(nodes=list(range(len(items))))])

    def blob(data, **kwargs):
        at = len(binary)
        binary.extend(data)
        binary.extend(bytes(-len(binary) % 4))
        doc['bufferViews'].append(dict(buffer=0, byteOffset=at, byteLength=len(data), **kwargs))
        return len(doc['bufferViews'])-1

    def accessor(view, kind, count, offset=0, **kwargs):
        doc['accessors'].append(dict(bufferView=view, byteOffset=offset, count=count, type=kind,
                                     componentType=5123 if kind == 'SCALAR' else 5126, **kwargs))
        return len(doc['accessors'])-1

    if textures:
        doc.update(images=[], textures=[])
        for channel in ('oak', 'oak-nor', 'oak-rough'):
            data = (textures / (channel + '.jpg')).read_bytes()
            if not data.startswith(b'\xff\xd8'):
                raise ValueError(f'Invalid JPEG for {channel}')
            doc['textures'].append(dict(source=len(doc['images'])))
            doc['images'].append(dict(name=channel, mimeType='image/jpeg', bufferView=blob(data)))

    oak = dict(metallicFactor=0.0, roughnessFactor=1.0 if textures else .81,
               baseColorFactor=[*(OAK if textures else (.32, .15, .054)), 1.0])
    material = dict(name='Oak', pbrMetallicRoughness=oak)
    if textures:
        oak.update(baseColorTexture=dict(index=0), metallicRoughnessTexture=dict(index=2))
        material.update(normalTexture=dict(index=1, scale=.55))
    doc['materials'].append(material)
    ids = {}
    for name, pigment in METALS.items():
        ids[name] = len(doc['materials'])
        pbr = dict(metallicFactor=.76, roughnessFactor=.49, baseColorFactor=[*pigment, 1.0])
        doc['materials'].append(dict(name=name, pbrMetallicRoughness=pbr))

    for i, (tag, vertices, indices) in enumerate(items):
        name = f'{tag}.{i-1:02d}' if tag == 'spoke' else tag
        n = len(vertices)
        view = blob(struct.pack(f'<{8*n}f', *chain.from_iterable(vertices)), target=34962, byteStride=32)
        index = blob(struct.pack(f'<{len(indices)}H', *indices), target=34963)
        coords = list(zip(*vertices))[:3]
        pos = accessor(view, 'VEC3', n, min=list(map(min, coords)), max=list(map(max, coords)))
        attrs = dict(POSITION=pos, NORMAL=accessor(view, 'VEC3', n, 12),
                     TEXCOORD_0=accessor(view, 'VEC2', n, 24))
        primitive = dict(attributes=attrs, material=ids.get(tag, 0),
                         indices=accessor(index, 'SCALAR', len(indices)))
        doc['meshes'].append(dict(name=name, primitives=[primitive]))
        doc['nodes'].append(dict(name=name, mesh=i))
    doc['buffers'] = [dict(byteLength=len(binary))]
    header = json.dumps(doc, separators=(',', ':'), allow_nan=False).encode()
    header += b' ' * (-len(header) % 4)
    return (struct.pack('<4sIII4s', b'glTF', 2, len(header)+len(binary)+28, len(header), b'JSON')
            + header + struct.pack('<I4s', len(binary), b'BIN\0') + binary)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('output', type=Path)
    cli.add_argument('--spokes', type=int, choices=range(4, 17), help='Override the count from geometry()')
    cli.add_argument('--textures', type=Path, help='Directory with the three oak JPEG maps')
    args = cli.parse_args()
    if args.output.suffix.lower() != '.glb':
        cli.error('Write to a .glb file')
    model = parts(args.spokes)
    data = render_glb(model, args.textures)
    args.output.write_bytes(data)
    print(f'{args.output.name}  ·  {len(model)} parts  ·  {sum(len(f) for _, _, f in model)//3} triangles')


if __name__ == '__main__':
    main()
