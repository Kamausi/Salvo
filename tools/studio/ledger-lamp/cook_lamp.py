"""Bake the tilted ledger lamp into Classic's six local material streams."""
import argparse
import json
from pathlib import Path
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1]))
from cook_props import HEADER, pack_geometry, require

DEST = HERE.parents[2] / 'src/assets/props/vellara'


def cook(glb):
    posed = json.loads(subprocess.check_output(['node', HERE/'pose.cjs', glb]))
    finishes = json.loads((HERE/'lamp.materials.json').read_text())['materials']
    require(set(posed) == {m['name'] for m in finishes}, 'Unexpected lamp material')
    streams = {}
    for key, group in posed.items():
        # The standard packer centres one prop on its own foot. Preserve a
        # single frame for all six batches by restoring their original bounds.
        packed = bytearray(pack_geometry(**group))
        axes = list(zip(*group['positions']))
        HEADER.pack_into(packed, 0, len(group['positions']), len(group['indices']),
                         *map(min, axes), *map(max, axes))
        streams[DEST/f'ledger-{key}.bin'] = packed
    return streams


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--construct', type=Path, required=True, help='Local Construct checkout')
    parser.add_argument('--check', action='store_true', help='Compare the cook without updating the game')
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix='ledger-lamp-') as tmp:
        glb = Path(tmp)/'lamp.glb'
        subprocess.run([sys.executable, HERE/'export_lamp.py', '--construct', args.construct,
                        '--out', glb], check=True)
        streams = cook(glb)
    for path, data in streams.items():
        if args.check:
            require(path.read_bytes() == data, f'{path.name} is stale')
        else:
            path.write_bytes(data)
        print(path.name, len(data))


if __name__ == '__main__':
    main()
