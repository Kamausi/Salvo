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


def prop_texture(code, path, expected):
    """Check the actual offline WebP without requiring a decoder in build CI."""
    data = path.read_bytes()
    relative = path.relative_to(SRC).as_posix()
    if sha256(data).hexdigest() != expected or code.count(f"@@SALVO_ASSET:{relative}@@") != 1:
        raise ValueError(f"Missing, duplicate or changed material {relative}")
    if (len(data) < 30 or data[:4] != b"RIFF" or data[8:12] != b"WEBP"
            or int.from_bytes(data[4:8], "little")+8 != len(data)):
        raise ValueError(f"Truncated WebP {relative}")
    codec = data[12:16]
    if codec == b"VP8X":
        width, height = (1+int.from_bytes(data[i:i+3], "little") for i in (24, 27))
        alpha = bool(data[20] & 16)
    elif codec == b"VP8 " and data[23:26] == bytes.fromhex("9d012a"):
        width, height = (int.from_bytes(data[i:i+2], "little") & 16383 for i in (26, 28))
        alpha = False
    elif codec == b"VP8L" and data[20] == 0x2f and data[24] < 32:
        # Lossless header packs width-1, height-1 and alpha into 14/14/1 bits.
        bits = int.from_bytes(data[21:25], "little")
        width, height, alpha = (bits & 16383)+1, ((bits >> 14) & 16383)+1, bool(bits >> 28)
    else:
        raise ValueError(f"Unexpected WebP packing for {relative}")
    return width, height, alpha, codec


def surface_tile(code, folder, stem, source_hash, *, lossless_roughness=False):
    """Match the square material cooker, including its OpenGL tangent-space convention."""
    recipe = json.loads((folder / f"{stem}.json").read_text())
    settings = {
        f"{stem}.webp": {"colorSpace": "sRGB", "quality": 95},
        f"{stem}-nor.webp": {"colorSpace": "data", "quality": 100, "lossless": True,
                             "channels": ["X", "Y (OpenGL)", "Z"]},
        f"{stem}-rough.webp": {"colorSpace": "data", "quality": 94, "channel": "G", "greyscale": True},
    }
    if lossless_roughness:
        settings[f"{stem}-rough.webp"].update(quality=100, lossless=True)
    if (recipe["source"] != f"{stem}.png" or recipe["sourceSize"] != 1254
            or recipe["sourceSHA256"] != source_hash
            or recipe["size"] != 1024 or recipe["overlap"] != 128 or recipe["textures"].keys() != settings.keys()):
        raise ValueError(f"Unexpected Old Town {stem} recipe")
    for name, expected in settings.items():
        item = recipe["textures"][name]
        if any(item.get(key) != value for key, value in expected.items()):
            raise ValueError(f"Incorrect channel metadata for {name}")
        codec = b"VP8L" if expected.get("lossless") else b"VP8 "
        if prop_texture(code, folder / name, item["sha256"]) != (1024, 1024, False, codec):
            raise ValueError(f"Incorrect dimensions or packing for {name}")


def household(code):
    """Check original household atlases and the separately baked material sets."""
    folder = SRC / "assets/props/vellara"
    spec = json.loads((folder / "household.json").read_text())
    sizes = {"weave.webp": (2, 1, False), "travel.webp": (1, 2, False), "spall.webp": (2, 2, True)}
    if spec["color"] != "sRGB" or sorted(t["file"] for t in spec["textures"]) != sorted(sizes):
        raise ValueError("Old Town surface inventory changed")
    for t in spec["textures"]:
        name = t["file"]
        width, height, alpha, _ = prop_texture(code, folder / name, t["sha256"])
        cols, rows, cutout = sizes[name]
        if (t["columns"], t["rows"], t["alpha"]) != (cols, rows, cutout) or alpha != cutout:
            raise ValueError(f"Wrong grid or alpha channel on {name}")
        if width != height or width % cols or height % rows or min(width//cols, height//rows) < 512:
            raise ValueError(f"Insufficient or uneven atlas cells in {name}")
        if name == "weave.webp" and width != 2560:
            raise ValueError("Expected the two 1280 × 2560 woven runners")
    surface_tile(code, folder, "crust", "8c40cfccd0279fcbe9494be2623de701efcf0d1fe391ea74651ba091453ef18f")
    # The oak master lives in this checkout, including in a staged offline rebuild.
    oak = digest(ROOT / "art/vellara/oak.png")
    if oak != "aed6012ca32ad4ccf271ddccddf5e71af10c066386879006182a0c5afb88906f":
        raise ValueError("Changed oak source in art/vellara")
    surface_tile(code, folder, "oak", oak, lossless_roughness=True)
    labels = digest(ROOT / "art/vellara/labels.png")
    plate = "850ea8a64e8d3e7a68c465d96d8011dec73592d47e24adf46ad0704626f9efe2"
    if (labels != "da5d8f7bde7276de9d6d83e72021cba1f2fd3eb87dcba06bd72107519b646026"
            or prop_texture(code, folder / "labels.webp", plate) != (1254, 1254, False, b'VP8 ')):
        raise ValueError("Changed Vellara and La Riva bottle labels")
    paper = json.loads((folder / "modelli.json").read_text())
    if (paper['source'] != 'modelli.png' or paper['file'] != 'modelli.webp'
            or paper['sourceSHA256'] != 'bafc7b83b3b1b732f69992a2e21c4d7868fce818ff08669bcee7d5d5949db947'
            or (paper['sourceWidth'], paper['sourceHeight']) != (1536, 1024)
            or paper['plateSize'] != [768, 1024] or paper['blankSize'] != [768, 512]
            or paper['pixelsPerCentimetre'] != 12 or paper['size'] != 1536
            or paper['colorSpace'] != 'sRGB' or paper['quality'] != 94
            or prop_texture(code, folder / paper['file'], paper['sha256']) != (1536, 1536, False, b'VP8 ')):
        raise ValueError("Incorrect fashion plates or pattern chart on Tanners' Lane")
    print(f"Verified {len(sizes) + 2} Old Town material atlases and the bread and oak colour, normal and roughness maps")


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
