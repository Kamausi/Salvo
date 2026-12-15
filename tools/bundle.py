#!/usr/bin/env python3
"""Build the playable game from src/.

    python3 tools/bundle.py [src] [outdir]    # writes the files below into outdir (default: repo root)
    python3 tools/bundle.py src dist --pier      # linked offline folder with the waterfront
    python3 tools/bundle.py --check           # exit 1 if any of them is out of date

Outputs, matching the layout of the shipped package:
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
import runpy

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
    return text.encode("utf-8")


def package(src, root, pier=False):
    """Yield classic files unchanged unless the companion is being shipped."""
    for rel in OUTPUTS:
        if not os.path.exists(os.path.join(src, rel)):
            continue
        data = build(src, rel)
        if pier and rel == 'index.html':
            tag = b'<html lang="en">'
            if data.count(tag) != 1:
                raise ValueError("Cannot mark the offline companion page")
            data = data.replace(tag,b'<html lang="en" data-pier-package>',1)
        yield rel, data
    if pier:
        builder = os.path.join(root, 'modes', 'pier-07', 'tools', 'standalone.py')
        yield 'SALVO-Pier-07.html', runpy.run_path(builder)['make_page']().encode('utf-8')


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    args = [a for a in sys.argv[1:] if a not in ("--check", "--pier")]
    src = args[0] if args else os.path.join(root, "src")
    outdir = args[1] if len(args) > 1 else root
    stale = []
    pier = '--pier' in sys.argv
    if pier and os.path.realpath(outdir) == os.path.realpath(root):
        sys.exit("Linked exports need a separate output directory. Use python3 tools/bundle.py src dist --pier")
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
