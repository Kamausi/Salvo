#!/usr/bin/env python3
"""Cook Vellara's brass pan and weight with Blender and FFmpeg.

    python3 tools/studio/brass.py build --output /tmp/salvo-brass
    python3 tools/studio/brass.py verify
    python3 tools/studio/brass.py check

Build replaces the cooked assets. Verify reproduces them without writing
to the repository. Check uses only Python and the checked-in files.
"""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE.parent))
from cook_props import HEADER, MAPS, check_mesh, pack_geometry, require

ASSETS = ROOT/'src/assets/props/vellara'
SIZES = {'pan': (1024, 512), 'weight': (512, 512)}
SCRIPTS = (HERE/'brass_scene.py', HERE/'wear.py', HERE/'brass.py', HERE.parent/'cook_props.py')


def ffmpeg(data, source, dest):
    cmd = ['ffmpeg', '-v', 'error', '-nostdin', '-cpuflags', '0', '-filter_threads', '1',
           '-threads', '1', *source, '-i', 'pipe:0', '-frames:v', '1', *dest, 'pipe:1']
    return subprocess.run(cmd, input=data, stdout=subprocess.PIPE, check=True, timeout=45).stdout


def pixels(data, fmt):
    # Decode directly to packed RGB. No transfer curve, resize or YUV conversion.
    return ffmpeg(data, ['-f', fmt], ['-pix_fmt', 'rgb24', '-f', 'rawvideo'])


def png(path, size):
    data = path.read_bytes()
    require(data[:8] == b'\x89PNG\r\n\x1a\n' and data[12:16] == b'IHDR'
            and struct.unpack_from('>IIB', data, 16) == (*size, 8),
            f'{path.name}: expected an 8-bit PNG at {size}')
    raw = pixels(data, 'png_pipe')
    require(len(raw) == 3*size[0]*size[1], f'{path.name}: incorrect RGB size')
    return raw


def encode(rgb, size, channel):
    lossless = channel != 'diff'
    result = ffmpeg(rgb, ['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % size],
                    ['-pix_fmt', 'bgra', '-c:v', 'libwebp', '-compression_level', '6',
                     '-lossless', str(int(lossless)), '-quality', '75' if lossless else '93',
                     '-f', 'webp'])
    if lossless:
        require(pixels(result, 'webp_pipe') == rgb, f'{channel}: WebP changed data channels')
    return result


def cook(folder):
    files = {}
    for name, size in SIZES.items():
        mesh = json.loads((folder/f'{name}.json').read_text())
        # Preserve Blender's bottom-left UVs and the original PNG row order.
        # The renderer uploads with flipY enabled and OpenGL (+Y) tangent normals.
        files[name+'.bin'] = pack_geometry(**mesh)
        for channel in MAPS:
            if channel == 'arm':
                rgb = bytearray(b'\xff') * (3*size[0]*size[1])
                rgb[1::3] = png(folder/f'{name}_rough.png', size)[::3]
                rgb[2::3] = png(folder/f'{name}_metal.png', size)[::3]
            else:
                rgb = png(folder/f'{name}_{channel}.png', size)
            files[f'{name}_{channel}.webp'] = encode(rgb, size, channel)
    return files


def check_map(data, filename, size):
    # The two props use different rectangular sizes from the square Ferro maps.
    require(len(data) >= 30 and data[:4] == b'RIFF' and data[8:12] == b'WEBP'
            and int.from_bytes(data[4:8], 'little') == len(data)-8, f'{filename}: invalid WebP')
    if filename.endswith('_diff.webp'):
        require(data[12:16] == b'VP8 ' and data[23:26] == b'\x9d\x01\x2a', f'{filename}: expected VP8')
        actual = struct.unpack_from('<HH', data, 26)
    else:
        require(data[12:16] == b'VP8L' and data[20] == 0x2f, f'{filename}: expected lossless VP8L')
        bits = int.from_bytes(data[21:25], 'little')
        actual = (bits & 16383) + 1, ((bits >> 14) & 16383) + 1
    require(actual == size, f'{filename}: expected {size}, received {actual}')


def names(name):
    return [name+'.bin', *(f'{name}_{channel}.webp' for channel in MAPS)]


def record(files):
    def signature(data):
        return dict(bytes=len(data), sha256=sha256(data).hexdigest())

    inputs = {p.relative_to(ROOT).as_posix(): signature(p.read_bytes()) for p in SCRIPTS}
    models = []
    for name, size in SIZES.items():
        binary = files[name+'.bin']
        count, indices, *bounds = HEADER.unpack_from(binary)
        model = dict(name=name, vertices=count, indices=indices, bounds=bounds,
                     width=size[0], height=size[1],
                     files={f: signature(files[f]) for f in names(name)})
        check_mesh(binary, model)
        for filename in names(name)[1:]:
            check_map(files[filename], filename, size)
        models.append(model)
    data = dict(format='SALVO static mesh 1', units='metres', uvOrigin='bottom-left',
                channels=dict(diff='sRGB', nor_gl='tangent +Y', arm=['white', 'roughness', 'metalness']),
                inputs=inputs, models=models)
    return json.dumps(data, indent=2)+'\n'


def render(folder):
    blender = shutil.which(os.environ.get('BLENDER', 'blender'))
    require(blender, 'Install Blender or set BLENDER to the executable path')
    folder.mkdir(parents=True, exist_ok=True)
    require(not any(folder.iterdir()), 'Choose an empty output directory')
    cmd = [blender, '--background', '--factory-startup', '--offline-mode', '--disable-autoexec',
           '--threads', '2', '--python-exit-code', '1', '--python', str(HERE/'brass_scene.py'),
           '--', str(folder.resolve())]
    with TemporaryDirectory(prefix='salvo-blender-config-') as config:
        env = dict(os.environ, BLENDER_USER_CONFIG=config, BLENDER_USER_SCRIPTS=config)
        subprocess.run(cmd, env=env, check=True, timeout=900)
    require((folder/'brass.blend').is_file(), 'Missing editable brass scene')
    return cook(folder)


def main():
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    cli.add_argument('action', choices=['build', 'verify', 'check'])
    cli.add_argument('--output', type=Path, metavar='DIR', help='Keep editable scene and raw bakes in an empty directory')
    args = cli.parse_args()
    if args.action == 'check':
        if args.output:
            cli.error('--output requires build or verify')
        files = {f: (ASSETS/f).read_bytes() for name in SIZES for f in names(name)}
    elif args.output:
        files = render(args.output)
    else:
        with TemporaryDirectory(prefix='salvo-brass-') as work:
            files = render(Path(work))
    files['brass.json'] = record(files).encode()
    if args.action == 'build':
        ASSETS.mkdir(parents=True, exist_ok=True)
        for filename, data in files.items():
            (ASSETS/filename).write_bytes(data)
    else:
        for filename, data in files.items():
            require((ASSETS/filename).read_bytes() == data, f'{filename}: brass assets or recipe changed')
    print('Vellara brass', args.action, len(files), 'files,', sum(map(len, files.values())), 'bytes')


if __name__ == '__main__':
    main()
