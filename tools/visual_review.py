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


def update(directory, keep_tile=False):
    """Replace just one target and tile, leaving the other reviews intact."""
    ledger = json.loads((DOCS/'captures.json').read_text())
    if (directory/'environments.json').is_file():
        records = json.loads((directory/'environments.json').read_text())
        if records['failures'] or records['tier'] != 3 or len(records['maps']) != 1:
            raise ValueError('Supply a passing single-map tier 3 review')
        district, = records['maps']
        i = district['id']
        key = KEYS[i]
        views = [v for v in district['views'] if v['path']==f'{i}-{key}-target.png']
        view, = views
        if district['weather'] or i < 0:
            raise ValueError('Expected fair weather and a valid map')
        path = directory / view['path']
        if view['sha256'] != digest(path.read_bytes()):
            raise ValueError('Capture hash mismatch for '+key)
        meta = dict(view,source=records['sha256'],browser=records['browser'])
    else:
        rooms = json.loads((directory/'results.json').read_text())
        if rooms['touch'] or rooms['reset'] != {'gates':4,'lamps':8}:
            raise ValueError('Expected a complete desktop hall review')
        key = 'transfer'
        path = directory/'transfer.png'
        ledger['sublevelLayout'] = rooms['layout']
        meta = dict(rooms['views'][key],sha256=digest(path.read_bytes()))
    if meta['width'] < 1280 or meta['width']*9 != 16*meta['height']:
        raise ValueError('Expected at least 1280 pixels at 16:9')
    image = FRAMES / (key+'.webp')
    if keep_tile:
        if key == 'transfer':
            raise ValueError('The transfer hall has no Classic thumbnail')
        # The menu tile is part of the game under review. Replacing it after
        # a capture changes that build's digest. Keep its own provenance.
        prior = ledger['views'][key]
        tile = digest((TILES / image.name).read_bytes())
        if prior.get('tile') != tile:
            raise ValueError('Changed map thumbnail for '+key)
        meta.update(tile=tile, tileSource=prior.get('tileSource', prior['source']))
    image.write_bytes(encode(path))
    meta['webp'] = digest(image.read_bytes())
    if key != 'transfer' and not keep_tile:
        tile = encode(image,480,82)
        (TILES / image.name).write_bytes(tile)
        meta['tile'] = digest(tile)
    ledger['views'][key] = meta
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
            meta.pop('tileSource', None)
        elif not thumb.is_file() or digest(thumb.read_bytes()) != meta.get('tile'):
            raise ValueError('Rebuild map thumbnails with --tiles')
    # Pier has a source still independent of the seven-map capture run.
    source = PIER / 'docs/stills/entry.jpg'
    tile = TILES / 'pier-07.webp'
    if tiles:
        tile.write_bytes(encode(source, 480, 82))
    pier = dict(path=source.relative_to(ROOT).as_posix(),
                sha256=digest(source.read_bytes()), tile=digest(tile.read_bytes()))
    if not tiles and ledger.get('pierTile') != pier:
        raise ValueError('Pier capture or menu tile changed. Review and run --tiles.')
    if tiles:
        ledger['pierTile'] = pier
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
    inputs=parser.add_mutually_exclusive_group()
    inputs.add_argument('--collect', nargs=2, type=Path, metavar=('CLASSIC','SUBLEVEL'))
    inputs.add_argument('--update', type=Path, help='One tier 3 target directory or transfer hall review')
    parser.add_argument('--keep-tile', action='store_true', help='Preserve the verified menu tile when recording one Classic review')
    parser.add_argument('--tiles', action='store_true', help='Rebuild the eight in-game thumbnails')
    parser.add_argument('--out', type=Path, help='Make one standalone offline review')
    args = parser.parse_args()
    if args.keep_tile and (not args.update or args.tiles):
        parser.error('--keep-tile requires --update and cannot be combined with --tiles')
    if args.collect:
        collect(*args.collect)
    if args.update:
        update(args.update, args.keep_tile)
    check(args.tiles)
    if args.out:
        pack(args.out)
    print('Verified eight map previews and the transfer hall')
