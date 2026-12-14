#!/usr/bin/env python3
"""Validate the embedded Classic materials. Optionally reproduce them offline."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
REGIONS = SRC / "assets/environment"


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def reproduce(cache, item, packed, target):
    """Recreate a candidate in scratch storage without modifying tracked files."""
    source = cache / Path(item["url"]).name
    if digest(source) != item["sourceSHA256"]:
        raise ValueError(f"Source hash mismatch at {source}")
    binary = shutil.which("magick") or shutil.which("convert")
    if not binary:
        raise RuntimeError("Reproduction requires ImageMagick with WebP support")
    # Lower the contrast of the original plaster so the limewash can take
    # vertex tints without the same cracks dominating every facade.
    wash = ["-fill", "#80715a", "-colorize", "61%"] if packed.name == "worn_cracked_plaster_diff.webp" else []
    subprocess.run([binary, source, "-resize", "512x512", *wash, "-strip", "-quality", str(item.get("quality", 83)),
                    "-define", "webp:method=6", target], check=True)
    if digest(target) != digest(packed):
        raise ValueError(f"Rebuild differs from {packed.name}. Check ImageMagick and libwebp versions.")


def check(cache=None):
    game = (SRC / "game.js").read_text()
    modules = sorted((SRC / "environment").glob("*.js"))
    for module in modules:
        token = f"@@SALVO_INCLUDE:{module.relative_to(SRC).as_posix()}@@"
        if game.count(token) != 1:
            raise ValueError(f"Expected one entry for {module.name} in game.js")
    code = "\n".join(m.read_text() for m in modules)
    packed = set()
    total = 0
    with tempfile.TemporaryDirectory() as temp:
        for manifest in sorted(REGIONS.glob("*/materials.json")):
            data = json.loads(manifest.read_text())
            if data["license"] != "CC0 1.0" or not (manifest.parent / "CREDITS.txt").is_file():
                raise ValueError(f"Check license and credits in {manifest.parent}")
            for item in data["textures"]:
                filename = item["file"]
                if not re.fullmatch(r"[a-z0-9_]+_(diff|nor_gl)\.webp", filename):
                    raise ValueError(f"Unexpected texture {filename}")
                path = manifest.parent / filename
                relative = path.relative_to(SRC).as_posix()
                if path in packed or code.count(f"@@SALVO_ASSET:{relative}@@") != 1:
                    raise ValueError(f"Missing or duplicated {relative}")
                if digest(path) != item["sha256"]:
                    raise ValueError(f"Texture hash mismatch in {relative}")
                if cache:
                    reproduce(cache, item, path, Path(temp) / filename)
                packed.add(path)
                total += path.stat().st_size
                paired = filename.replace("_diff.", "_nor_gl.") if "_diff." in filename else filename.replace("_nor_gl.", "_diff.")
                if not (manifest.parent / paired).is_file():
                    raise ValueError(f"Missing paired texture {paired}")
    if not packed or packed != set(REGIONS.glob("*/*.webp")):
        raise ValueError("Manifests must list every environment texture")
    print(f"Verified {len(modules)} modules, {len(packed)} textures, {total:,} bytes")
    if cache:
        print("All textures reproduced byte-for-byte")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--originals", type=Path, help="Directory of original JPGs named as in materials.json")
    check(parser.parse_args().originals)
