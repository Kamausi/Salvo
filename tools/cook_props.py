#!/usr/bin/env python3
"""Cook or check the four Poly Haven Ferro props. Only --download uses the network.

    python3 tools/cook_props.py --download /tmp/ferro-originals
    python3 tools/cook_props.py --cook /tmp/ferro-originals
    python3 tools/cook_props.py --verify /tmp/ferro-originals
    python3 tools/cook_props.py --check
"""
import argparse
from hashlib import sha256
import json
import math
from pathlib import Path
import struct
import subprocess
from urllib.request import Request, urlopen

DEST = Path(__file__).resolve().parents[1] / 'src/assets/props/ferro'
PROPS = ('lifebuoy', 'old_tyre', 'utility_box_02', 'industrial_storage_cart')
MAPS = ('diff', 'nor_gl', 'arm')
HEADER = struct.Struct('<II6f')
TERMS = 'https://polyhaven.com/license'


def require(ok, why):
    if not ok:
        raise ValueError(why)


def checked(data, record, name):
    require(len(data) == record['bytes'] and sha256(data).hexdigest() == record['sha256'],
            f'Size or SHA-256 mismatch for {name}')
    return data


def read_sources(folder, model, download):
    raw = {}
    for name, spec in model['sources'].items():
        path = folder / name
        if download and not path.exists():
            req = Request(spec['url'], headers={'User-Agent': 'SALVO Ferro offline asset cooker'})
            with urlopen(req, timeout=60) as response:
                data = response.read(spec['bytes'] + 1)
            path.write_bytes(checked(data, spec, spec['url']))
        raw[name] = checked(path.read_bytes(), spec, path)
    return raw


def mesh(name, raw):
    """Accept only the single, untransformed, indexed glTF primitive in this asset set."""
    doc = json.loads(raw[name + '_1k.gltf'])
    buf = raw[name + '.bin']
    require(doc['asset']['version'] == '2.0' and doc['nodes'] == [{'mesh': 0, 'name': name}]
            and doc['scenes'][doc['scene']]['nodes'] == [0]
            and doc['buffers'] == [{'byteLength': len(buf), 'uri': name + '.bin'}],
            f'{name}: expected one static node with an identity transform')
    [geometry] = doc['meshes']
    [primitive] = geometry['primitives']
    require(primitive.get('mode', 4) == 4 and primitive['material'] == 0, f'{name}: expected triangles')
    material = doc['materials'][0]
    pbr = material['pbrMetallicRoughness']
    slots = (pbr['baseColorTexture'], material['normalTexture'], pbr['metallicRoughnessTexture'])
    for channel, slot in zip(MAPS, slots):
        tex = doc['textures'][slot['index']]
        uri = doc['images'][tex['source']]['uri']
        sampler = doc['samplers'][tex['sampler']]
        require(uri == f'textures/{name}_{channel}_1k.jpg' and slot.get('texCoord', 0) == 0
                and all(sampler.get(k, 10497) == 10497 for k in ('wrapS', 'wrapT')),
                f'{name}: unexpected texture binding or wrapping for {channel}')

    def stream(index, kind, fmt, component=5126):
        a = doc['accessors'][index]
        view = doc['bufferViews'][a['bufferView']]
        item = struct.Struct('<' + fmt)
        require(a['componentType'] == component and a['type'] == kind and 'sparse' not in a
                and view['buffer'] == 0 and view.get('byteStride', item.size) == item.size,
                f'{name}: unsupported accessor {index}')
        start = view.get('byteOffset', 0) + a.get('byteOffset', 0)
        end = start + a['count'] * item.size
        require(0 <= start < end <= view.get('byteOffset', 0) + view['byteLength'] <= len(buf),
                f'{name}: invalid range for accessor {index}')
        return list(item.iter_unpack(buf[start:end]))

    attrs = primitive['attributes']
    positions = stream(attrs['POSITION'], 'VEC3', '3f')
    normals = stream(attrs['NORMAL'], 'VEC3', '3f')
    uv = stream(attrs['TEXCOORD_0'], 'VEC2', '2f')
    indices = [i for i, in stream(primitive['indices'], 'SCALAR', 'H', 5123)]
    count = len(positions)
    require(count == len(normals) == len(uv) <= 65536 and len(indices) % 3 == 0
            and max(indices) < count, f'{name}: invalid primitive counts')
    require(all(abs(math.hypot(*n) - 1) < .0001 for n in normals), f'{name}: invalid normals')

    # The cart puts entire UV islands in the next repeat. Translating each
    # triangle by an integer tile preserves interpolation. Clamping would not.
    tiles = [(math.floor(u), math.floor(v)) for u, v in uv]
    for i in range(0, len(indices), 3):
        a, b, c = indices[i:i + 3]
        require(tiles[a] == tiles[b] == tiles[c], f'{name}: UV seam through triangle {i//3}')

    return pack_geometry(positions, normals, uv, indices, tiles)


def pack_geometry(positions, normals, uv, indices, tiles=None):
    """Quantize either licensed glTF or authored Blender coordinates."""
    count = len(positions)
    require(0 < count <= 65535 and len(normals) == len(uv) == count, 'Invalid vertex streams')
    require(indices and len(indices) % 3 == 0 and min(indices) >= 0 and max(indices) < count,
            'Invalid triangle indices')
    require(all(len(v) == 3 and all(map(math.isfinite, v)) for v in positions), 'Invalid positions')
    require(all(len(n) == 3 and abs(math.hypot(*n) - 1) < .0001 for n in normals), 'Invalid normals')
    if tiles is None:
        tiles = [(0, 0)] * count
    require(len(tiles) == count and all(0 <= u-s <= 1 and 0 <= v-t <= 1
                                       for (u, v), (s, t) in zip(uv, tiles)), 'Invalid UVs')
    axes = list(zip(*positions))
    low = [min(axis) for axis in axes]
    size = [max(axis) - lo for axis, lo in zip(axes, low)]
    require(all(d > 0 and math.isfinite(d) for d in size), 'Invalid dimensions')
    x, y, z = size
    packed = bytearray(HEADER.pack(count, len(indices), -x/2, 0, -z/2, x/2, y, z/2))
    for p in positions:
        packed += struct.pack('<3H', *(round(65535 * (p[k] - low[k]) / size[k]) for k in range(3)))
    for n in normals:
        packed += struct.pack('<3h', *(round(32767 * v) for v in n))
    for (u, v), (s, t) in zip(uv, tiles):
        packed += struct.pack('<2H', round(65535 * (u-s)), round(65535 * (v-t)))
    packed += struct.pack(f'<{len(indices)}H', *indices)
    return bytes(packed)


def webp(jpeg, channel):
    # FFmpeg does all image processing. Use RGB lossless WebP for data
    # textures so a second chroma subsampling step never mixes their channels.
    color = channel == 'diff'
    cmd = [
        'ffmpeg', '-v', 'error', '-nostdin', '-cpuflags', '0', '-filter_threads', '1',
        '-threads', '1', '-f', 'mjpeg', '-i', 'pipe:0', '-frames:v', '1',
        '-vf', 'scale=512:512:flags=lanczos+accurate_rnd+bitexact:in_range=full:out_range=full,format=bgra',
        '-c:v', 'libwebp', '-lossless', '0' if color else '1',
        '-quality', '89' if color else '75', '-compression_level', '6' if color else '4',
        '-f', 'webp', 'pipe:1',
    ]
    return subprocess.run(cmd, input=jpeg, stdout=subprocess.PIPE, check=True).stdout


def rebuild(name, raw):
    output = {name + '.bin': mesh(name, raw)}
    for channel in MAPS:
        output[f'{name}_{channel}.webp'] = webp(raw[f'{name}_{channel}_1k.jpg'], channel)
    return output


def check_mesh(data, model):
    count, length, *bounds = HEADER.unpack_from(data)
    name = model['name']
    require(count == model['vertices'] and length == model['indices'] and bounds == model['bounds']
            and bounds[0] == -bounds[3] < 0 and bounds[1] == 0 < bounds[4] and bounds[2] == -bounds[5] < 0
            and 0 < count <= 65536 and length > 0 and length % 3 == 0
            and len(data) == HEADER.size + 16*count + 2*length, f'{name}: invalid binary layout')
    streams = memoryview(data)[HEADER.size:]
    for x, y, z in struct.iter_unpack('<3h', streams[6*count:12*count]):
        require(abs(math.hypot(x, y, z) - 32767) < 1, f'{name}: invalid packed normal')
    require(all(i < count for i, in struct.iter_unpack('<H', streams[16*count:])),
            f'{name}: index out of range')


def check_texture(data, name):
    require(data[:4] == b'RIFF' and data[8:12] == b'WEBP'
            and int.from_bytes(data[4:8], 'little') == len(data)-8, f'{name}: invalid WebP')
    if name.endswith('_diff.webp'):
        require(data[12:16] == b'VP8 ' and data[23:26] == b'\x9d\x01\x2a', f'{name}: expected VP8')
        size = struct.unpack_from('<HH', data, 26)
    else:
        require(data[12:16] == b'VP8L' and data[20] == 0x2f, f'{name}: expected lossless VP8L')
        bits = int.from_bytes(data[21:25], 'little')
        size = (bits & 16383) + 1, ((bits >> 14) & 16383) + 1
    require(size == (512, 512), f'{name}: expected 512 by 512 texels')


def manifest():
    spec = json.loads((DEST / 'manifest.json').read_text())
    credits = (DEST / 'CREDITS.txt').read_text()
    require(spec['format'] == 'SALVO static mesh 1', 'Unsupported Ferro prop layout')
    require(spec['license'] == 'CC0 1.0' and spec['terms'] == TERMS and TERMS in credits
            and spec['dedication'] == 'https://creativecommons.org/publicdomain/zero/1.0/',
            'Check the Ferro prop license')
    models = spec['models']
    require([m['name'] for m in models] == list(PROPS), 'Unexpected Ferro model list')
    for m in models:
        name = m['name']
        require(m['source'] == 'https://polyhaven.com/a/' + name
                and m['metadata'] == 'https://api.polyhaven.com/files/' + name and m['credits']
                and any(line.startswith(m['source'] + ' ') and all(author in line for author in m['credits'])
                        for line in credits.splitlines()),
                f'{name}: missing source or credit')
        require(set(m['sources']) == {name + '.bin', name + '_1k.gltf', *(f'{name}_{k}_1k.jpg' for k in MAPS)}
                and set(m['files']) == {name + '.bin', *(f'{name}_{k}.webp' for k in MAPS)},
                f'{name}: expected mesh and three material maps')
        for filename, source in m['sources'].items():
            url = source['url']
            require(url.startswith('https://dl.polyhaven.org/file/ph-assets/Models/')
                    and url.endswith(f'/{name}/{filename}') and len(source['sha256']) == 64,
                    f'{name}: invalid source for {filename}')
    return models


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--check', action='store_true', help='Check installed props offline (default)')
    group.add_argument('--download', type=Path, metavar='CACHE', help='Fetch missing originals and verify SHA-256')
    group.add_argument('--cook', type=Path, metavar='CACHE', help='Rebuild installed assets offline from verified originals')
    group.add_argument('--verify', type=Path, metavar='CACHE', help='Reproduce assets offline without writing')
    args = parser.parse_args()
    cache = args.download or args.cook or args.verify
    if cache:
        require(cache.resolve() != DEST.resolve(), 'Keep original and cooked buffers in separate directories')
    if args.download:
        cache.mkdir(parents=True, exist_ok=True)

    files = {}
    for m in manifest():
        name = m['name']
        if cache:
            raw = read_sources(cache, m, args.download)
            if args.download:
                print(f'{name}: verified {len(raw)} originals')
                continue
            rebuilt = rebuild(name, raw)
        for filename, record in m['files'].items():
            if cache:
                checked(rebuilt[filename], record, filename + ' (check FFmpeg and libwebp versions)')
            data = rebuilt[filename] if args.cook else (DEST / filename).read_bytes()
            files[filename] = checked(data, record, filename)
            if filename.endswith('.bin'):
                check_mesh(data, m)
            else:
                check_texture(data, filename)
    if args.download:
        return
    # Never replace a tracked asset until all candidate hashes have matched.
    if args.cook:
        for filename, data in files.items():
            (DEST / filename).write_bytes(data)
    require({p.name for p in DEST.iterdir() if p.suffix in ('.bin', '.webp')} == set(files),
            'Unexpected prop file in Ferro')
    print(f'Verified {len(PROPS)} Ferro props, {len(files)} files, {sum(map(len, files.values())):,} bytes')


if __name__ == '__main__':
    main()
