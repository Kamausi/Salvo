"""Isolate the effect of traced diffuse bounces on the Old Town walking route.

The shipping bake is the treatment. Its control is traced at depth zero with
the same BVH, sky, direct emitters, sampling and probe locations. Only the
lighting bytes change between browser runs. No control assets ship in-game.
"""
import argparse
from base64 import b64encode
import json
from pathlib import Path
import subprocess
import sys
import tempfile

import bake_environments as gi
import bundle
import compare_environments as viewer


MARKS = (
    ('Market stall', -16.28, 12.43, -15.30, .87, 12.72),
    ('West Market Street', -8.72, 9.60, -7.70, .89, 9.56),
    ('Damaged plaster', 17.84, -21.67, 17.84, .067, -20.47),
    ('East Arcade', 8.5, -1.22, 11.64, .99, 0),
    ('Well Street', 21.96, 28.13, 17.97, .98, 23.22),
)


# Walk to the tide station in each tower above the main district lattice.
TOWERS = (
    ('West Bell Tower', 24, 2, -.86, 18.69, -.99, 20.06, -.87, 7.99, 21.75),
    ('East Bell Tower', 25, 2, .86, -18.69, .99, -20.06, .87, 7.99, -21.75),
)


def control(source, reference):
    gi.verify(gi.OUT)
    gi.verify(reference, 0)
    before, after = [json.loads((directory/'manifest.json').read_text())['vellara']
                     for directory in (reference, gi.OUT)]
    for field in ('atlas', 'sceneSha256', 'environment', 'triangles', 'bvhNodes', 'samples', 'paths'):
        if before[field] != after[field]:
            raise ValueError('Control and shipping bake differ in '+field)
    if ('towers' in before) != ('towers' in after):
        raise ValueError('Control and shipping bake disagree on tower coverage')
    fields = [('vellara.rgba', gi.GROUND)]
    if 'towers' in after:
        fields.append((gi.TOWER_FILE, 0))
    for path, ground in fields:
        production = (gi.OUT/path).read_bytes()
        field = bytearray((reference/path).read_bytes())
        gi.mask_probes(field, production, ground=ground)
        original, replacement = b64encode(production), b64encode(field)
        if source.count(original) != 1 or replacement == original:
            raise ValueError("Expected a unique, distinct Vellara light field in "+path)
        source = source.replace(original, replacement)
    return source


def review(scene, out, width, threads, *, towers=False):
    marks = TOWERS if towers else MARKS
    out.mkdir(exist_ok=True, parents=True)
    reference = out/'reference'
    if not (reference/'manifest.json').exists():
        gi.bake(scene, reference, ['vellara'], threads, reference=True)
    record = json.loads((reference/'manifest.json').read_text())['vellara']
    env = [list(map(float, line.split())) for line in (scene/'vellara.env').read_text().splitlines()]
    if (env != record['environment'] or
            gi.digest((scene/'vellara.scene').read_bytes()) != record['sceneSha256']):
        raise ValueError("Changed scene. Export both bakes again into a fresh directory.")
    if towers and 'towers' not in record:
        raise ValueError('Rebuild the reference with upper tower probes')
    source = bundle.build(str(gi.ROOT/'src'))
    with tempfile.TemporaryDirectory() as scratch:
        entry = Path(scratch)/'index.html'
        for title, html in [('zero', control(source, reference)), ('five', source)]:
            entry.write_bytes(html)
            args = [sys.executable, str(gi.ROOT/'tools/test_environments.py'), str(entry),
                    '--map', 'vellara', '--tier', '3', '--width', str(width), '--height',
                    str(width*9//16), '--fov', '54' if towers else '52', '--out', str(out/title)]
            for _, *pose in marks:
                args.extend(('--room' if towers else '--view', *map(str, pose)))
            subprocess.run(args, check=True)
    viewer.build(out/'zero', out/'five', out/'bounce.html', walk=True,
                 labels=[m[0] for m in marks], bounce=True)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('scene', type=Path, help='Old Town export from test_environments.py --export-light')
    cli.add_argument('out', type=Path, help='Separate output directory for the reference bake and captures')
    cli.add_argument('--width', type=int, choices=(960, 1280, 1920, 3840), default=1920)
    cli.add_argument('--threads', type=int, default=3)
    cli.add_argument('--towers', action='store_true', help='Inspect the upper galleries of both bell towers')
    args = cli.parse_args()
    review(args.scene, args.out, args.width, args.threads, towers=args.towers)
