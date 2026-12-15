"""Rebuild the two Old Town diffuse sky kernels offline with Rust 1.85.1.

Use --write after editing the source. The default rebuilds in a temporary
directory and checks every byte against the copies shipped in the game.
Set RUSTC or pass --rustc for a standalone rustc with wasm32-unknown-unknown.
No Cargo, crates, network access or shader preprocessor required.
"""
import argparse
from hashlib import sha256
from math import cos, pi, sin, sqrt
import os
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2] / 'src/environment/daylight'
COMPILER = 'rustc 1.85.1 (4eb161250 2025-03-15)'


def directions():
    """Midpoint strata of the cosine-weighted CDF u = sin(theta)^2.

    Dividing the horizontal components by cos(theta) gives horizontal
    travel per unit rise. Quantize here so both devices use identical rays.
    """
    golden = pi * (3 - sqrt(5))
    for i in range(32):
        u = (i + .5) / 32
        travel = 256 * sqrt(u / (1 - u))
        yield round(travel * cos(i * golden)), round(travel * sin(i * golden))


def source(name):
    text = (ROOT / name).read_text(encoding='utf-8')
    start, end = '    // BEGIN SLOPES\n', '    // END SLOPES\n'
    if text.count(start) != 1 or text.count(end) != 1 or text.index(start) >= text.index(end):
        raise SystemExit(f'{name} needs exactly one slope table')
    constructor = 'vec2i' if name.endswith('.wgsl') else ''
    rays = list(directions())
    if max(abs(d) for pair in rays for d in pair) * 1_000_000 + 256 * 500_000 >= 2**31:
        raise SystemExit('Slopes can overflow a signed 32-bit projection')
    strings = [f'{constructor}({x}, {z}),' for x, z in rays]
    table = ''.join('    ' + ' '.join(strings[i:i+4]) + '\n' for i in range(0, 32, 4))
    return (text.split(start)[0] + start + table + end + text.split(end)[1]).encode()


def build(rustc):
    if os.path.dirname(rustc):
        rustc = str(Path(rustc).resolve())
    version = subprocess.check_output([rustc, '--version'], text=True).strip()
    if version != COMPILER:
        raise SystemExit(f'Expected {COMPILER}, found {version}')
    files = {name: source(name) for name in ('reach.rs', 'reach.wgsl')}
    with tempfile.TemporaryDirectory(prefix='salvo-daylight-') as folder:
        tmp = Path(folder)
        (tmp / 'reach.rs').write_bytes(files['reach.rs'])
        subprocess.run([rustc, '--edition=2021', '--target=wasm32-unknown-unknown',
                        '--crate-type=cdylib', '-Copt-level=s', '-Cpanic=abort',
                        '-Cstrip=symbols', '-Ccodegen-units=1', '-Clink-arg=-zstack-size=16384',
                        'reach.rs', '-o', 'reach.wasm'], cwd=tmp, check=True)
        files['reach.wasm'] = (tmp / 'reach.wasm').read_bytes()
    return files


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--rustc', default=os.environ.get('RUSTC', 'rustc'))
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--write', action='store_true', help='Update generated files')
    mode.add_argument('--check', action='store_true', help='Check generated files (default)')
    args = parser.parse_args()
    stale = []
    for name, data in build(args.rustc).items():
        path = ROOT / name
        if not path.exists() or path.read_bytes() != data:
            if args.write:
                path.write_bytes(data)
            else:
                stale.append(name)
        print(sha256(data).hexdigest(), name)
    if stale:
        raise SystemExit('Stale daylight files: ' + ', '.join(stale))


if __name__ == '__main__':
    main()
