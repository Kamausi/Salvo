#!/usr/bin/env python3
"""Verify the bundled Rapier library offline, or rebuild it from its pinned npm archive."""
import argparse
from base64 import b64encode
from hashlib import sha256, sha512
from io import BytesIO
import json
from pathlib import Path
import tarfile

ROOT = Path(__file__).resolve().parents[1]
META = json.loads((ROOT / 'licenses/Rapier-PROVENANCE.json').read_text())
SCRIPT = ROOT / 'src/vendor/rapier.js'
LICENCE = ROOT / 'licenses/Rapier-LICENSE'
MAP = b'//# sourceMappingURL=rapier.cjs.map\n'
END = b'return exports;\n})({});\n'


def header(licence):
    label = f"/*! {META['package']} {META['version']} | {META['copyright']} | {META['license']}\n"
    return (label.encode() + META['adaptation'].encode() + b'\n' + licence
            + b'\n*/\n;globalThis.SALVO_RAPIER = (function(exports){\n')


def check(source, licence):
    for member, raw in [('package/dist/rapier.cjs', source), ('package/LICENSE', licence)]:
        if sha256(raw).hexdigest() != META['upstreamSha256'][member]:
            raise ValueError('Unexpected upstream digest for ' + member)
    if not source.endswith(MAP):
        raise ValueError('Expected the original source map footer')
    wrapped = header(licence) + source[:-len(MAP)] + END
    if b'</script' in wrapped.lower() or b'@@SALVO_' in wrapped or b'*/' in licence:
        raise ValueError('Unsafe inline script')
    return wrapped


def rebuild(path):
    data = path.read_bytes()
    if 'sha512-' + b64encode(sha512(data).digest()).decode() != META['integrity']:
        raise ValueError('Rapier tarball does not match the pinned npm integrity')
    with tarfile.open(fileobj=BytesIO(data), mode='r:gz') as package:
        source = package.extractfile('package/dist/rapier.cjs').read()
        licence = package.extractfile('package/LICENSE').read()
    wrapped = check(source, licence)
    LICENCE.write_bytes(licence)
    SCRIPT.write_bytes(wrapped)


def verify():
    wrapped = SCRIPT.read_bytes()
    licence = LICENCE.read_bytes()
    source = wrapped[len(header(licence)):-len(END)] + MAP
    if check(source, licence) != wrapped:
        raise ValueError('Unexpected changes in the browser wrapper')
    print(f"Verified {META['package']} {META['version']} and Apache license ({len(wrapped):,} bytes)")


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--tarball', type=Path, help='Rebuild from a local copy of ' + META['tarball'])
    args = cli.parse_args()
    if args.tarball:
        rebuild(args.tarball)
    verify()
