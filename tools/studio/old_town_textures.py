#!/usr/bin/env python3
"""Rebuild Old Town's static WebPs offline and verify them against the checkout."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[2]
PROPS = Path('src/assets/props/vellara')
# MAPID 0 uses a subset of the shared facade, paving and packing materials.
SURFACES = {
    'campane': {'plaster_stone_wall_02'},
    'fontana': {'rough_plaster_broken', 'cobblestone_square', 'worn_cracked_plaster',
                'monastery_stone_floor'},
    'riviera': {'clay_roof_tiles_02', 'worn_cracked_plaster',
                'cobblestone_square', 'plastered_wall_03'},
    'oasis': {'rough_plaster_broken', 'plaster_stone_wall_02'},
    'common': {'weathered_brown_planks', 'plywood'},
}
# Native 1254 x 1254 originals. Keep the original quadrant layout and alpha.
ATLASES = {
    'prints': (91, 'dd7decf8e6adbc8f85c8f798ce532c0807b1423d6af55bc5dcf1af4fc9ab3eac'),
    'spall': (92, '5ed3f1e5eccfe363090f3fd7843c0c199690a7077a1727c0ee3b4eeb9b113008'),
    'travel': (87, 'bd6866089a2e1682fdd9e693e3dd9eaab14e2bb84c7b68ce180337ab73ddf338'),
}

# Original 1254 x 1254 paintings in paper.sh argument order. Page position
# matters even when the two images have the same dimensions.
BOOKSELLER = (
    ('ledger-left.png', 'bc77420acdcedcbb914dba6bea01fd4128bcb7f02c76632ca7fde09871dba0e5'),
    ('ledger-right.png', '46f024b653fcbeb8099ab671ce7df729bfbf4c82680a82fe84c36ea5414960ed'),
    ('covers.png', 'e9b8fe318cdb5893e2c208baaac1d0c08339e4a9a6bc662e32851cb31e3477df'),
    ('distemper.png', 'c91ecf7fe8c5de70715399dc3cd40e63c765aac8de3d490f4770431a6a472d19'),
)
PAPER = Path('tools/studio/ledger-lamp/paper.sh')


def stage(work):
    # Several original cookers resolve their destination relative to __file__.
    # Give them a private source tree containing inputs only, never shipped WebPs.
    files = ['tools/environment_assets.py', 'tools/pier_materials.py', 'tools/cook_props.py',
             'tools/studio/*.py', 'tools/studio/damp.cjs', 'tools/studio/shutter.cjs',
             'tools/studio/surface-tile.cjs', 'tools/studio/crust.cjs', 'tools/studio/wool.cjs',
             'tools/studio/oak.cjs', 'art/vellara/oak.png', 'art/vellara/labels.png',
             'tools/studio/modelli.cjs', str(PAPER), 'licenses/Vellara-Prints.json',
             'art/foliage/manifest.json', 'art/foliage/plane.png', 'modes/pier-07/src/surfaces.mjs',
             'modes/pier-07/assets/harbor.png', 'modes/pier-07/assets/paving.png',
             str(PROPS/'ewer.bin'), str(PROPS/'household.json')]
    for pattern in files:
        for src in ROOT.glob(pattern):
            target = work/src.relative_to(ROOT)
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src, target)


def cook(work, originals, foil):
    stage(work)
    sys.path.insert(0, str(work/'tools'))
    import environment_assets as assets
    import pier_materials as pier
    if assets.ROOT != work or pier.ROOT != work:
        raise RuntimeError('Cookers must run in the temporary tree')

    def run(*args):
        subprocess.run(args, cwd=work, check=True)

    props = work/PROPS
    for name, expected in BOOKSELLER:
        if assets.digest(originals/name) != expected:
            raise ValueError(f'Wrong original {originals/name}')
    run('sh', PAPER, *(originals/name for name, _ in BOOKSELLER))
    for name, (quality, expected) in ATLASES.items():
        source = originals/f'{name}.png'
        if assets.digest(source) != expected:
            raise ValueError(f'Wrong original {source}')
        run('magick', source, '-strip', '-quality', str(quality), props/f'{name}.webp')
    run('node', 'tools/studio/shutter.cjs', originals/'shutter.png', props)
    run('node', 'tools/studio/crust.cjs', originals/'crust.png', props)
    run('node', 'tools/studio/oak.cjs', 'art/vellara/oak.png', props)
    run('magick', 'art/vellara/labels.png', '-strip', '-define', 'webp:method=6',
        '-quality', '90', props/'labels.webp')
    run('node', 'tools/studio/modelli.cjs', originals/'modelli.png', props)
    run('node', 'tools/studio/wool.cjs', originals/'weave.png', props)
    run('node', 'tools/studio/damp.cjs', originals, props)
    run(sys.executable, 'tools/studio/keepsakes.py', '--posters', originals,
        '--album', originals/'album.png', '--cook', props)

    code = '\n'.join(p.read_text() for p in (ROOT/'src/environment').glob('*.js'))
    assets.household(code)
    assets.foliage(code, repack=True)
    pier.sync(False)
    expected_files = {Path('src/assets/foliage/plane.webp')}
    for folder in (PROPS, Path('src/assets/pier')):
        expected_files.update(p.relative_to(ROOT) for p in (ROOT/folder).glob('*.webp'))
    for region, names in SURFACES.items():
        folder = Path('src/assets/environment')/region
        (work/folder).mkdir(parents=True)
        manifest = json.loads((ROOT/folder/'materials.json').read_text())
        recipes = {item['file']: item for item in manifest['textures'] if item['name'] in names}
        if set(recipes) != {f'{name}_{channel}.webp' for name in names for channel in ('diff', 'nor_gl')}:
            raise ValueError(f'Incomplete diffuse/normal pairs in {region}')
        for file, item in recipes.items():
            path = folder/file
            assets.reproduce(originals, item, ROOT/path, work/path)
            expected_files.add(path)

    run(sys.executable, 'tools/studio/brass.py', 'build')
    run(sys.executable, 'tools/studio/occlusion.py', 'build', '--foil', foil)
    for name in ('brass.json', 'pan.bin', 'weight.bin', 'ewer.uv2', 'ewer_ao.json',
                 'damp.json', 'shutter.json', 'crust.json', 'oak.json', 'modelli.json'):
        if (props/name).read_bytes() != (ROOT/PROPS/name).read_bytes():
            raise ValueError(f'Prop or recipe changed: {name}')

    actual = {p.relative_to(work) for p in (work/'src/assets').rglob('*.webp')}
    if actual != expected_files:
        raise ValueError(f'Old Town inventory mismatch: {actual ^ expected_files}')
    report = work/'verified'
    checksums = []
    for path in sorted(actual):
        token = f'@@SALVO_ASSET:{path.relative_to("src").as_posix()}@@'
        if code.count(token) != 1 or (work/path).read_bytes() != (ROOT/path).read_bytes():
            raise ValueError(f'Binding or content mismatch: {path}')
        checksums.append(f'{assets.digest(work/path)}  {path.as_posix()}\n')
        (report/path.parent).mkdir(parents=True, exist_ok=True)
        (work/path).rename(report/path)
    (report/'SHA256SUMS').write_text(''.join(checksums), encoding='ascii', newline='\n')
    return report, len(checksums)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--originals', type=Path, required=True, help='Local folder of original art and scans')
    parser.add_argument('--foil', type=Path, required=True, help='Path to the Foil CLI executable')
    parser.add_argument('--out', type=Path, required=True, help='New or empty folder outside the checkout')
    args = parser.parse_args()
    originals, foil, out = (p.resolve() for p in (args.originals, args.foil, args.out))
    if not originals.is_dir() or not foil.is_file() or not os.access(foil, os.X_OK):
        parser.error('Supply an originals directory and an executable Foil binary')
    if out.is_relative_to(ROOT) or out.is_relative_to(originals):
        parser.error('Keep --out outside the checkout and the originals directory')
    if out.exists() and (not out.is_dir() or any(out.iterdir())):
        parser.error('--out must be new or empty')
    out.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=out.parent, prefix='old-town-') as tmp:
        os.environ.update(TMPDIR=tmp, PYTHONDONTWRITEBYTECODE='1')
        report, count = cook(Path(tmp), originals, foil)
        report.replace(out)
    print(f'Old Town: {count} static WebPs rebuilt and verified in {out}')


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        sys.exit(f'Old Town verification failed: {exc}')
