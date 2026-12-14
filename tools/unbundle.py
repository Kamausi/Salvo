#!/usr/bin/env python3
"""Split the standalone game (index.html) into an editable source tree under src/.

    python3 tools/unbundle.py [index.html] [src]

Run once to create src/ from a shipped build. After that, src/ is the source
of truth and tools/bundle.py rebuilds index.html from it. This script refuses
to overwrite an existing src/ unless --force is given.

What it extracts:
  * every <style> and <script> body of the page into its own file,
  * every base64 payload (data: URIs and long base64 string literals) into a
    binary file, named from the surrounding code or JSON key path,
  * the Sublevel Five (Zombies) document embedded in game.js as
    modes/sublevel-five/index.html, recursively split the same way.

Identical files are stored once. The split is only written if bundling the
result reproduces the input byte-for-byte.
"""
import base64
import hashlib
import json
import os
import re
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from salvo_bundle_format import json_html  # noqa: E402
import bundle  # noqa: E402

DATA_URI = re.compile(r"data:([\w/+.-]+);base64,([A-Za-z0-9+/=]{1000,})")
B64_LITERAL = re.compile(r"([\"'])([A-Za-z0-9+/]{4000,}={0,2})\1")
JSON_TOKEN = re.compile(r'"(?:[^"\\]|\\.)*"|[{}\[\],:]')
# Assets whose surrounding code gives them a known role (pattern before the literal -> name).
NAMED = [
    (r"const WASM_B64 = $", "sim"),
    (r"const WOODPACK = [^\n]*\n[^\n]*\n\s*loadModel\($", "models/wood-pack"),
]
# The page's <style> blocks, in document order.
STYLE_NAMES = {
    (".", 1): "base",              # fonts, HUD, menus, loadout screens
    (".", 2): "front-reference",   # reference-measured create-a-class/weapon geometry
    (".", 3): "front-end",         # start gate, hubs and mode lobbies
    ("modes/sublevel-five", 1): "zombies",
}
# JSON tables whose const name says little about their contents.
DIR_NAMES = {"A": "vehicles"}
CONST = re.compile(r"\bconst\s+([A-Za-z_$][\w$]*)\s*=\s*")


def ext_for(data: bytes, mime: str = "") -> str:
    sig = [
        (b"\x00asm", "wasm"), (b"glTF", "glb"), (b"\xff\xd8\xff", "jpg"),
        (b"\x89PNG", "png"), (b"wOFF", "woff"), (b"wOF2", "woff2"),
    ]
    for magic, ext in sig:
        if data.startswith(magic):
            return ext
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    if mime:
        return mime.split("/")[-1].split("+")[0]
    return "bin"


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "asset"


def json_path(text: str, start: int, end: int):
    """Key path of the value at `end` inside the JSON literal starting at `start`."""
    stack = []  # frames: [kind, label, next_index]
    pending = None
    for m in JSON_TOKEN.finditer(text, start, end):
        t = m.group(0)
        if t in "{[":
            if not stack:
                label = None
            elif stack[-1][0] == "[":
                label = str(stack[-1][2])
            else:
                label = pending
            stack.append([t, label, 0])
            pending = None
        elif t in "}]":
            if not stack:
                return None
            stack.pop()
            if not stack:
                return None  # the initializer ended before the literal
            pending = None
        elif t == ",":
            if stack and stack[-1][0] == "[":
                stack[-1][2] += 1
            pending = None
        elif t != ":" and text[m.end():m.end() + 3].lstrip().startswith(":"):
            pending = json.loads(t)
    if not stack:
        return None
    path = [f[1] for f in stack[1:] if f[1] is not None]
    path.append(str(stack[-1][2]) if stack[-1][0] == "[" else str(pending))
    return path


class Splitter:
    def __init__(self, out):
        self.out = out
        self.files = {}      # relpath -> bytes
        self.by_hash = {}    # sha -> relpath

    def store(self, rel: str, data: bytes) -> str:
        rel = os.path.normpath(rel).replace(os.sep, "/")
        h = hashlib.sha256(data).hexdigest()
        if h in self.by_hash:
            return self.by_hash[h]
        base, ext = os.path.splitext(rel)
        n, cand = 1, rel
        while cand in self.files:
            n += 1
            cand = f"{base}-{n}{ext}"
        self.files[cand] = data
        self.by_hash[h] = cand
        return cand

    # ---------- assets ----------
    def name_asset(self, text, pos, end, data, mime, adir):
        ext = ext_for(data, mime)
        before = text[max(0, pos - 4000):pos]
        face = before.rfind("@font-face")
        if ext.startswith("woff") and face >= 0:
            fam = re.findall(r'font-family:"([^"]+)"', before[face:])
            wt = re.findall(r"font-weight:(\d+)", before[face:])
            if fam:
                return f"{adir}/fonts/{slug(fam[-1])}-{wt[-1] if wt else '400'}.{ext}"
        warn = re.match(r'\s*,[^\n]{0,80}?console\.warn\("([^"]+)"', text[end:end + 200])
        if ext == "glb" and warn:
            return f"{adir}/models/{slug(warn.group(1))}.{ext}"
        for pat, name in NAMED:
            if re.search(pat, before[-300:]):
                return f"{adir}/{name}.{ext}"
        consts = list(CONST.finditer(text, max(0, pos - 9_000_000), pos))
        if consts:
            c = consts[-1]
            if text[c.end():c.end() + 1] in "{[":
                path = json_path(text, c.end(), pos)
                if path is not None:
                    leaf = ".".join(path) or "data"
                    d = DIR_NAMES.get(c.group(1), slug(c.group(1)))
                    return f"{adir}/{d}/{leaf}.{ext}"
        key = re.findall(r'"([\w-]+)"\s*:\s*$', before[-200:])
        call = re.findall(r"([A-Za-z_$][\w$]*)\(\s*$", before[-200:])
        if key:
            return f"{adir}/{slug(key[-1])}.{ext}"
        if consts and pos - consts[-1].end() < 4:
            return f"{adir}/{slug(consts[-1].group(1))}.{ext}"
        if call:
            return f"{adir}/{slug(call[-1])}.{ext}"
        return f"{adir}/asset.{ext}"

    def assets(self, text, adir):
        def sub_uri(m):
            data = base64.b64decode(m.group(2))
            if base64.b64encode(data).decode() != m.group(2):
                return m.group(0)
            rel = self.store(self.name_asset(text, m.start(), m.end(), data, m.group(1), adir), data)
            return f"data:{m.group(1)};base64,@@SALVO_ASSET:{rel}@@"

        text = DATA_URI.sub(sub_uri, text)

        def sub_lit(m):
            data = base64.b64decode(m.group(2))
            if base64.b64encode(data).decode() != m.group(2):
                return m.group(0)
            rel = self.store(self.name_asset(text, m.start(), m.end(), data, "", adir), data)
            q = m.group(1)
            return f"{q}@@SALVO_ASSET:{rel}@@{q}"

        return B64_LITERAL.sub(sub_lit, text)

    # ---------- documents ----------
    def document(self, html, ddir, names):
        """Split a page. `names` maps script order -> file name."""
        styles = [0]

        def sub_style(m):
            styles[0] += 1
            body = self.assets(m.group(2), ddir + "/assets")
            name = STYLE_NAMES.get((ddir, styles[0]), f"style-{styles[0]}")
            rel = self.store(f"{ddir}/styles/{name}.css", body.encode())
            return f"<style{m.group(1)}>@@SALVO_INCLUDE:{rel}@@</style>"

        scripts = [0]

        def sub_script(m):
            i = scripts[0]
            scripts[0] += 1
            body = m.group(2)
            name = names(i, body)
            if name.endswith("game.js"):
                body = self.zombies(body)
            body = self.assets(body, ddir + "/assets")
            rel = self.store(f"{ddir}/{name}", body.encode())
            return f"<script{m.group(1)}>@@SALVO_INCLUDE:{rel}@@</script>"

        html = re.sub(r"<style([^>]*)>(.*?)</style>", sub_style, html, flags=re.S)
        html = re.sub(r"<script([^>]*)>(.*?)</script>", sub_script, html, flags=re.S)
        return html

    def zombies(self, js):
        marker = "const ZOMBIES_CONTENT="
        i = js.find(marker)
        if i < 0:
            return js
        i += len(marker)
        obj, end = json.JSONDecoder().raw_decode(js, i)
        if list(obj) != ["html"] or json_html(json.dumps(obj)) != js[i:end]:
            return js
        inner = self.document(obj["html"], "modes/sublevel-five", script_name)
        rel = self.store("modes/sublevel-five/index.html", inner.encode())
        return js[:i] + f"@@SALVO_JSON_HTML:{rel}@@" + js[end:]


def script_name(i, body):
    head = body.lstrip()[:200]
    if "three.js r187, GLTFLoader and SkeletonUtils" in head:
        return "vendor/three-r187.js"
    if "three.js r128" in head and "GLTFLoader" not in head:
        return "vendor/three-r128.js"
    if "Three.js Authors" in head:
        return "vendor/three.min.js"
    if "GLTFLoader" in head:
        return "vendor/gltf-loader-r128.js"
    return "game.js" if len(body) > 100_000 else f"script-{i + 1}.js"


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    force = "--force" in sys.argv
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    src_html = args[0] if args else os.path.join(root, "index.html")
    out = args[1] if len(args) > 1 else os.path.join(root, "src")
    if os.path.exists(out) and not force:
        sys.exit(f"{out} exists; pass --force to replace it")

    with open(src_html, encoding="utf-8", newline="") as f:
        html = f.read()
    sp = Splitter(out)
    shell = sp.document(html, ".", script_name)
    sp.files["index.html"] = shell.encode()

    tmp = out + ".tmp"
    shutil.rmtree(tmp, ignore_errors=True)
    for rel, data in sp.files.items():
        p = os.path.normpath(os.path.join(tmp, rel))
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "wb") as f:
            f.write(data)
    rebuilt = bundle.build(tmp)
    if rebuilt != html.encode():
        shutil.rmtree(tmp)
        sys.exit("round trip failed: bundling the split does not reproduce the input")
    shutil.rmtree(out, ignore_errors=True)
    os.rename(tmp, out)
    total = sum(len(d) for d in sp.files.values())
    print(f"wrote {len(sp.files)} files ({total:,} bytes) to {out}; round trip identical")


if __name__ == "__main__":
    main()
