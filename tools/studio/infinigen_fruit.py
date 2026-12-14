"""Bake Princeton Infinigen's mesh rings into the Vellara produce atlas layout.

'check' uses just Python. 'cook' and 'verify' use the isolated authoring
environment described in docs/studio-stack.md. Never run inside a live blend.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / "src/assets/props/vellara"
BINARY = BASE / "orchard.bin"
MANIFEST = BASE / "orchard.json"
NOTICE = ROOT / "licenses/Infinigen.txt"
SEEDS = (37, 717, 1492)
# Preserve both dimples, the shoulder and the lip around the stem.
ROWS = (0, 1, 2, 4, 6, 8, 11, 14, 17, 20, 24, 28, 32, 36, 40,
        44, 48, 51, 54, 57, 59, 61, 62, 63, 64)
COLS = 32
Q = 8192
HEADER = struct.Struct("<4sHHHH")
VERSIONS = {"infinigen": "1.27.0", "bpy": "4.2.0", "numpy": "1.26.4"}


def bake():
    from importlib.metadata import version
    for name, pin in VERSIONS.items():
        if version(name) != pin:
            raise ValueError(f"Expected {name}=={pin}")
    import bpy
    import numpy as np
    from infinigen.assets.objects.fruits.apple import FruitFactoryApple

    if not bpy.app.background or bpy.data.filepath:
        raise RuntimeError("Run with standalone Python and the bpy wheel")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    buf = bytearray(HEADER.pack(b"ORC1", len(SEEDS), len(ROWS), COLS, Q))
    for seed in SEEDS:
        obj = FruitFactoryApple(seed).spawn_asset(0)
        mesh = obj.data
        # Separate the edible surface from the factory stem by material.
        # The game batches stems, leaves and calyx with the other species.
        slot, = [i for i, m in enumerate(mesh.materials)
                 if m and m.name.startswith("shader_apple_shader")]
        faces = [p for p in mesh.polygons if p.material_index == slot]
        ids = sorted({i for p in faces for i in p.vertices})
        if len(ids) != 65 * 64 or len(faces) != 4098:
            raise ValueError(f"Unexpected Infinigen peel topology for {seed}")
        coords = np.array([tuple(mesh.vertices[i].co) for i in ids]).reshape(65, 64, 3)
        # This is an actual sample of the generated mesh, including its
        # asymmetric shoulder and displaced lower rings. Z-up to Y-up.
        a = coords[list(ROWS), ::2, :][:, :, [0, 2, 1]].copy()
        a[:, :, 2] *= -1
        a -= a[-1].mean(axis=0)
        if not np.isfinite(a).all():
            raise ValueError(f"Invalid coordinates for {seed}")
        # Stay inside the collision-free packing envelope of an existing tray.
        radius = np.linalg.norm(a[:, :, [0, 2]], axis=2).max()
        a[:, :, [0, 2]] *= .995 / radius
        y = a[:, :, 1]
        y[:] = (y - y.min()) / np.ptp(y) * 1.61 - .79
        for pole in (0, -1):
            a[pole] = a[pole].mean(axis=0)
        buf.extend(np.rint(a * Q).astype("<i2").tobytes())
        bpy.data.objects.remove(obj, do_unlink=True)
    return bytes(buf)


def describe(data):
    if HEADER.unpack_from(data) != (b"ORC1", len(SEEDS), len(ROWS), COLS, Q):
        raise ValueError("Unknown orchard layout")
    stride = len(ROWS) * COLS * 6
    if len(data) != HEADER.size + stride * len(SEEDS):
        raise ValueError("Invalid orchard data length")
    digests = []
    for i, seed in enumerate(SEEDS):
        offset = HEADER.size + i * stride
        piece = data[offset:offset + stride]
        points = [(x/Q, y/Q, z/Q) for x, y, z in struct.iter_unpack("<hhh", piece)]
        height = [p[1] for p in points]
        radius = max(math.hypot(x, z) for x, y, z in points)
        if not (.99 < radius <= 1 and -.80 < min(height) < -.78 and .81 < max(height) < .83):
            raise ValueError(f"Out of the fruit envelope at {seed}")
        if len(set(points[:COLS])) != 1 or len(set(points[-COLS:])) != 1:
            raise ValueError("Open pole")
        digests.append(hashlib.sha256(piece).hexdigest())
    if len(set(digests)) != len(SEEDS):
        raise ValueError("Duplicated seed output")
    return dict(source="https://pypi.org/project/infinigen/1.27.0/",
                factory="infinigen.assets.objects.fruits.apple.FruitFactoryApple",
                versions=VERSIONS, seeds=SEEDS, instance=0, license="BSD-3-Clause",
                noticeSha256=hashlib.sha256(NOTICE.read_bytes()).hexdigest(),
                format="ORC1 little-endian int16 XYZ, Y up, normalized basket radius",
                columns=COLS, sampledRings=ROWS, quantization=Q, seedSha256=digests,
                bytes=len(data), sha256=hashlib.sha256(data).hexdigest())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["cook", "check", "verify"])
    action = parser.parse_args().action
    data = BINARY.read_bytes() if action == "check" else bake()
    manifest = json.dumps(describe(data), indent=2) + "\n"
    if action == "cook":
        BINARY.write_bytes(data)
        MANIFEST.write_text(manifest)
    elif BINARY.read_bytes() != data or MANIFEST.read_text() != manifest:
        raise ValueError("Stale orchard binary or manifest")
    if "@@SALVO_ASSET:assets/props/vellara/orchard.bin@@" not in (ROOT / "src/environment/piazza.js").read_text() and action != "cook":
        raise ValueError("Orchard asset missing from Vellara")
    print(action, len(SEEDS), "Infinigen apple meshes", len(data), "bytes", hashlib.sha256(data).hexdigest())


if __name__ == "__main__":
    main()
