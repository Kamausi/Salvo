#!/usr/bin/env python3
"""Package an offline model viewer, personalised programs and the editable wheel source."""
import argparse
from base64 import b64encode
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo

from build import HERE, parts, render_glb


ROOT = HERE.parents[2]
OAK = ROOT / 'src/assets/props/vellara'


def build(destination):
    magick = shutil.which('magick') or shutil.which('convert')
    if not magick:
        raise SystemExit('Install ImageMagick to bake the portable JPEG textures')
    with TemporaryDirectory() as directory:
        work = Path(directory)
        for name in ('oak', 'oak-nor', 'oak-rough'):
            # One portable set for the four models. GLB core can decode
            # these without a WebP extension or a network connection.
            subprocess.run([magick, str(OAK/(name+'.webp')), '-resize', '512x512',
                            '-sampling-factor', '4:4:4', '-quality', '94', '-strip',
                            str(work/(name+'.jpg'))], check=True)
        models = {n: render_glb(parts(n), work) for n in (4, 8, 12, 16)}
        encoded = {n:b64encode(data).decode() for n,data in models.items()}
        text = (HERE/'wheel.py').read_text()
        assert text.count('return wheel(12)') == 1
        three = (ROOT/'src/vendor/three-r187.js').read_text()
        assert '</script' not in three.lower()
        page = ((HERE/'viewer.html').read_text()
                .replace('/*$THREE*/', three)
                .replace('/*$GLBS*/', json.dumps(encoded))
                .replace('/*$SOURCE*/', json.dumps(text).replace('<', r'\u003c')))
        if destination.suffix.lower() != '.zip':
            raise ValueError('Choose a .zip destination')
        destination.parent.mkdir(parents=True, exist_ok=True)
        with ZipFile(destination, 'w') as out:
            def add(name, data):
                item = ZipInfo(name)
                item.compress_type = 8
                out.writestr(item, data)
            add('Wheelwright.html', page)
            add('THREE_LICENSE.txt', (ROOT/'licenses/THREE_LICENSE.txt').read_bytes())
            for name in ('build.py','wheel.py','README.md'):
                add(name, (HERE/name).read_bytes())
            for jpg in sorted(work.glob('*.jpg')):
                add('textures/'+jpg.name, jpg.read_bytes())
        with ZipFile(destination) as out:
            assert out.testzip() is None and out.read('Wheelwright.html') == page.encode()
        print(f'{destination}  ·  {destination.stat().st_size:,} bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('destination', type=Path)
    build(parser.parse_args().destination)
