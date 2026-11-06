#!/usr/bin/env python3
"""Build the standalone Salvo.html from src/.

    python3 tools/bundle.py [src] [Salvo.html]
    python3 tools/bundle.py --check     # exit 1 if Salvo.html is out of date

src/index.html is the page shell. Tokens (see salvo_bundle_format.py) pull in
styles and scripts, base64-encode binary assets, and embed the Zombies
document as JSON. Prints the output size and SHA-256.
"""
import base64
import hashlib
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from salvo_bundle_format import TOKEN, json_html  # noqa: E402


def build(src: str) -> bytes:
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

    return expand(read("index.html").decode("utf-8")).encode("utf-8")


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    args = [a for a in sys.argv[1:] if a != "--check"]
    src = args[0] if args else os.path.join(root, "src")
    out = args[1] if len(args) > 1 else os.path.join(root, "Salvo.html")
    data = build(src)
    if "--check" in sys.argv:
        with open(out, "rb") as f:
            same = f.read() == data
        print(f"{out} is {'up to date' if same else 'OUT OF DATE: run tools/bundle.py'}")
        sys.exit(0 if same else 1)
    with open(out, "wb") as f:
        f.write(data)
    print(f"{out}: {len(data):,} bytes, sha256 {hashlib.sha256(data).hexdigest()}")


if __name__ == "__main__":
    main()
