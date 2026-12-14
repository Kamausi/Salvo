#!/usr/bin/env python3
"""Build the target gallery and optional in-game map selection images.

Only captures produced by the gameplay renderers are used by the game.
Concept art stays outside src/ and outside every game bundle.
"""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / 'docs' / 'visual-targets'
PIER = ROOT / 'modes' / 'pier-07'
FRAMES = DOCS / 'frames'
TILES = ROOT / 'src' / 'assets' / 'map-views'
KEYS = ('vellara','ferro','kessa','harra','kestrel','qarat','varn')


def digest(data):
    return hashlib.sha256(data).hexdigest()


def encode(path, width=None, quality=91):
    program = shutil.which('magick') or shutil.which('convert')
    if not program:
        raise SystemExit('Install ImageMagick to encode the capture package.')
    size = ['-resize', f'{width}x>'] if width else []
    return subprocess.check_output([program, str(path), *size, '-strip', '-quality', str(quality), 'webp:-'])


def collect(classic, underground):
    records = json.loads((classic / 'environments.json').read_text())
    rooms = json.loads((underground / 'results.json').read_text())
    if records['failures'] or records['tier'] != 3 or len(records['maps']) != len(KEYS):
        raise ValueError('Expected a complete High-quality capture set')
    if rooms['touch'] or rooms.get('reset') != {'gates': 4, 'lamps': 8}:
        raise ValueError('Sublevel needs a successful desktop and reset review')
    views = {}
    def add(key, file, meta):
        data = file.read_bytes()
        if digest(data) != meta['sha256']:
            raise ValueError('Capture hash mismatch for '+key)
        if meta['width'] < 1280 or meta['width']*9 != meta['height']*16:
            raise ValueError('Expected at least 1280 pixels at 16:9')
        views[key] = (file, meta)
    for idx, key in enumerate(KEYS):
        district = records['maps'][idx]
        view, = district['views']
        name = f'{idx}-{key}-target.png'
        if view['path'] != name or district['weather'] or district['id'] != idx:
            raise ValueError('Expected fair-weather storyboard '+name)
        add(key, classic/name, view)
    hall = underground / 'transfer.png'
    add('transfer', hall, dict(rooms['views']['transfer'], sha256=digest(hall.read_bytes())))
    FRAMES.mkdir(exist_ok=True)
    ledger = dict(source=records['sha256'], browser=records['browser'], sublevelLayout=rooms['layout'], views={})
    for key,(file,meta) in views.items():
        data = encode(file)
        (FRAMES / (key+'.webp')).write_bytes(data)
        ledger['views'][key] = dict(meta, webp=digest(data))
    (DOCS/'captures.json').write_text(json.dumps(ledger,indent=2)+'\n')


def check(tiles=False):
    ledger = json.loads((DOCS/'captures.json').read_text())
    if set(ledger['views']) != {*KEYS, 'transfer'}:
        raise ValueError('Incomplete camera coverage')
    for key,meta in ledger['views'].items():
        image = FRAMES / (key+'.webp')
        if meta['webp'] != digest(image.read_bytes()):
            raise ValueError('Review file has changed: '+key)
        if key == 'transfer':
            continue
        thumb = TILES / image.name
        if tiles:
            TILES.mkdir(exist_ok=True)
            thumb.write_bytes(encode(image, 480, 82))
            meta['tile'] = digest(thumb.read_bytes())
        elif not thumb.is_file() or digest(thumb.read_bytes()) != meta.get('tile'):
            raise ValueError('Rebuild map thumbnails with --tiles')
    if tiles:
        (DOCS/'captures.json').write_text(json.dumps(ledger,indent=2)+'\n')


def pack(out):
    page = (DOCS/'index.html').read_text()
    images = ['coast.webp','inland.webp','../../modes/pier-07/references/target.png',
              '../../modes/pier-07/docs/stills/entry.jpg']
    images.extend(f'frames/{key}.webp' for key in (*KEYS, 'transfer'))
    for name in images:
        asset = DOCS/name
        mime = {'.jpg':'jpeg','.png':'png','.webp':'webp'}[asset.suffix]
        data = base64.b64encode(asset.read_bytes()).decode('ascii')
        if page.count("'"+name+"'") != 1:
            raise ValueError('Unexpected asset reference count: '+name)
        page = page.replace("'"+name+"'", f"'data:image/{mime};base64,{data}'")
    if out.resolve() == (DOCS/'index.html').resolve():
        raise ValueError('Choose a separate output file')
    out.write_text(page)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--collect', nargs=2, type=Path, metavar=('CLASSIC','SUBLEVEL'))
    parser.add_argument('--tiles', action='store_true', help='Rebuild the seven in-game thumbnails')
    parser.add_argument('--out', type=Path, help='Make one standalone offline review')
    args = parser.parse_args()
    if args.collect:
        collect(*args.collect)
    check(args.tiles)
    if args.out:
        pack(args.out)
    print('Verified seven map previews and the transfer hall')
