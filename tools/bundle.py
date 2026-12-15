#!/usr/bin/env python3
"""Build the playable game from src/.

    python3 tools/bundle.py [src] [outdir]    # writes the files below into outdir (default: repo root)
    python3 tools/bundle.py src dist --pier      # compatibility alias, waterfront included
    python3 tools/bundle.py --check           # exit 1 if any of them is out of date

Build outputs for local play and development:
  index.html                       the whole game in one file (opens offline)
  modes/sublevel-five/index.html   the Zombies document on its own; the same
                                   document is also embedded in index.html

src/index.html is the page shell. Tokens (see salvo_bundle_format.py) pull in
styles and scripts, base64-encode binary assets, and embed the Zombies
document as JSON. Prints each output's size and SHA-256.
"""
import base64
import hashlib
import json
import os
import sys


sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from salvo_bundle_format import TOKEN, json_html  # noqa: E402

ZOMBIES = "modes/sublevel-five/index.html"
OUTPUTS = ["index.html", ZOMBIES]


def build(src: str, entry: str = "index.html") -> bytes:
    """Expand src/<entry> into a self-contained document."""
    def read(rel):
        path = os.path.normpath(os.path.join(src, rel))
        if not path.startswith(os.path.normpath(src) + os.sep):
            raise ValueError(f"token path leaves src/: {rel}")
        with open(path, "rb") as f:
            return f.read()

    def expand(text: str, depth=0) -> str:
        if depth > 8:
            raise RecursionError("include nesting too deep")

        def sub(m):
            kind, rel = m.group(1), m.group(2)
            if kind == "ASSET":
                return base64.b64encode(read(rel)).decode()
            inner = expand(read(rel).decode("utf-8"), depth + 1)
            if kind == "INCLUDE":
                return inner
            return json_html(json.dumps({"html": inner}))

        return TOKEN.sub(sub, text)

    text = expand(read(entry).decode("utf-8"))
    marker = '/*@@SALVO_SIM_SHA256@@*/'
    if marker in text:
        text = text.replace(marker, hashlib.sha256(read('assets/sim.wasm')).hexdigest())
    marker = '/*@@SALVO_REPLAY_WASM@@*/'
    if marker in text:
        # The historic module is confined to the worker for local replay
        # recovery. Never select a WASM payload from a recording or URL.
        with open(os.path.join(os.path.dirname(__file__), '..', 'versions',
                               'salvo-v52', 'sim.wasm'), 'rb') as original:
            baseline = original.read()
        if hashlib.sha256(baseline).hexdigest() != 'fe9d500181489bcb7d227675742fd16a93270f0d94000f9a72a73978ae6cccc9':
            raise ValueError("Unexpected v52 replay module")
        text = text.replace(marker, base64.b64encode(baseline).decode())
    marker = '/*@@SALVO_PIER_MODULES@@*/'
    if marker in text:
        from studio.pier_classic import build as pier_modules
        text = text.replace(marker, pier_modules())
    return text.encode("utf-8")


def package(src, root, pier=False):
    """Pier 07 is a Classic map in all builds. Keep --pier as a CLI alias."""
    for rel in OUTPUTS:
        if os.path.exists(os.path.join(src, rel)):
            yield rel, build(src, rel)


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    args = [a for a in sys.argv[1:] if a not in ("--check", "--pier")]
    src = args[0] if args else os.path.join(root, "src")
    outdir = args[1] if len(args) > 1 else root
    stale = []
    pier = '--pier' in sys.argv
    for rel, data in package(src,root,pier):
        out = os.path.join(outdir, rel)
        if "--check" in sys.argv:
            try:
                with open(out, "rb") as f:
                    same = f.read() == data
            except FileNotFoundError:
                same = False
            print(f"{rel}: {'up to date' if same else 'OUT OF DATE'}")
            if not same:
                stale.append(rel)
            continue
        os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
        with open(out, "wb") as f:
            f.write(data)
        print(f"{rel}: {len(data):,} bytes, sha256 {hashlib.sha256(data).hexdigest()}")
    if stale:
        command = "python3 tools/bundle.py" + (" src dist --pier" if pier else "")
        sys.exit(f"run {command} to rebuild " + ", ".join(stale))


if __name__ == "__main__":
    main()
