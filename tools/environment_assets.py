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
    size = item.get("resolution", 512)
    subprocess.run([binary, source, "-resize", f"{size}x{size}", *wash, "-strip", "-quality", str(item.get("quality", 83)),
                    "-define", "webp:method=6", target], check=True)
    if digest(target) != digest(packed):
        raise ValueError(f"Rebuild differs from {packed.name}. Check ImageMagick and libwebp versions.")


def foliage(code, repack=False):
    """Check original art separately from the paired third-party PBR textures."""
    folder = ROOT / 'art/foliage'
    specs = json.loads((folder / 'manifest.json').read_text())
    packed = SRC / 'assets/foliage'
    for name, item in specs.items():
        if not re.fullmatch(r'[a-z0-9_]+', name):
            raise ValueError('Invalid foliage identifier')
        src, target = folder / (name+'.png'), packed / (name+'.webp')
        token = '@@SALVO_ASSET:' + target.relative_to(SRC).as_posix() + '@@'
        if code.count(token) != 1 or digest(src) != item['sourceSHA256']:
            raise ValueError('Missing binding or changed source for '+name)
        if repack:
            size = str(item['size'])
            with tempfile.TemporaryDirectory() as temp:
                candidate = Path(temp) / target.name
                subprocess.run([shutil.which('magick') or 'convert', src, '-resize', size+'x'+size,
                                '-strip', '-quality', str(item['quality']), '-define', 'webp:method=6',
                                candidate], check=True)
                if digest(candidate) != item['sha256']:
                    raise ValueError(f'Rebuild differs for {name}. Check ImageMagick and libwebp versions.')
                packed.mkdir(exist_ok=True)
                shutil.copyfile(candidate, target)
        if digest(target) != item['sha256']:
            raise ValueError('Changed foliage texture '+name)
    if set(specs) != {file.stem for file in packed.glob('*.webp')}:
        raise ValueError('Unlisted foliage texture')
    print('Verified', len(specs), 'foliage cutouts')


def household(code):
    """Check the three Old Town sheets against the actual packed WebP headers."""
    folder = SRC / "assets/props/vellara"
    spec = json.loads((folder / "household.json").read_text())
    sizes = {"weave.webp": (2, 1, False), "travel.webp": (1, 2, False), "spall.webp": (2, 2, True)}
    if spec["color"] != "sRGB" or sorted(t["file"] for t in spec["textures"]) != sorted(sizes):
        raise ValueError("Old Town surface inventory changed")
    for t in spec["textures"]:
        path = folder / t["file"]
        data = path.read_bytes()
        relative = path.relative_to(SRC).as_posix()
        if digest(path) != t["sha256"] or code.count(f"@@SALVO_ASSET:{relative}@@") != 1:
            raise ValueError(f"Missing, duplicate or changed atlas {relative}")
        if data[:4] != b"RIFF" or data[8:12] != b"WEBP" or int.from_bytes(data[4:8], "little")+8 != len(data):
            raise ValueError(f"Truncated WebP {relative}")
        if data[12:16] == b"VP8X":
            width, height = (1+int.from_bytes(data[i:i+3], "little") for i in (24, 27))
            alpha = bool(data[20] & 16)
        elif data[12:16] == b"VP8 " and data[23:26] == bytes.fromhex("9d012a"):
            width, height = (int.from_bytes(data[i:i+2], "little") & 16383 for i in (26, 28))
            alpha = False
        else:
            raise ValueError(f"Unexpected WebP packing for {relative}")
        cols, rows, cutout = sizes[path.name]
        if (t["columns"], t["rows"], t["alpha"]) != (cols, rows, cutout) or alpha != cutout:
            raise ValueError(f"Wrong grid or alpha channel on {relative}")
        if width != height or width % cols or height % rows or min(width//cols, height//rows) < 512:
            raise ValueError(f"Insufficient or uneven atlas cells in {relative}")
    print(f"Verified {len(sizes)} Old Town material atlases")


def check(cache=None, repack=False):
    game = (SRC / "game.js").read_text()
    modules = sorted((SRC / "environment").glob("*.js"))
    for module in modules:
        token = f"@@SALVO_INCLUDE:{module.relative_to(SRC).as_posix()}@@"
        if game.count(token) != 1:
            raise ValueError(f"Expected one entry for {module.name} in game.js")
    code = "\n".join(m.read_text() for m in modules)
    sublevel = (SRC / "modes/sublevel-five/environment.js").read_text()
    foliage(code, repack)
    household(code)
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
                token = f"@@SALVO_ASSET:{relative}@@"
                # Both entries are bundled in Classic. Embedding the Old Town
                # floor in Sublevel Five too would decode it a second time.
                compact = item['name'] == 'monastery_stone_floor' and manifest.parent.name == 'riviera'
                if item['name'] == 'monastery_stone_floor' and sublevel.count(token) != int(compact):
                    raise ValueError(f"Wrong floor for Sublevel Five: {relative}")
                if path in packed or code.count(token) != (0 if compact else 1):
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
    parser.add_argument('--repack-foliage', action='store_true', help='Build the foliage cutouts from the included original art')
    args = parser.parse_args()
    check(args.originals, args.repack_foliage)
