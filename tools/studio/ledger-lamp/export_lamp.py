#!/usr/bin/env python3
"""Export the original Old Town ledger lamp with a local Construct 1.4.0 checkout.

git clone https://github.com/rtmandreyev/construct
git -C construct checkout --detach e94b1ff95b9a028a8dcf1cb06a984d2e4cc2e2aa
python3 export_lamp.py --construct construct --out lamp.glb
"""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
REVISION = "e94b1ff95b9a028a8dcf1cb06a984d2e4cc2e2aa"
PYTHON_DIGEST = "6247d78af5ec92ead6bf8407c953982b6cb30e0a19475bbed0099be3ba143393"


def check_source(root):
    # Check the same runtime modules in a Git checkout or a source archive.
    digest = hashlib.sha256()
    for path in sorted(root.glob("*.py")):
        if not path.name.startswith("test_"):
            data = path.read_bytes().replace(b"\r\n", b"\n")
            digest.update(path.name.encode() + b"\0" + hashlib.sha256(data).digest())
    if digest.hexdigest() != PYTHON_DIGEST:
        raise SystemExit(f"Expected Construct {REVISION} in {root.parent}")


def check_glb(data):
    magic, version, size, length, kind = struct.unpack_from("<4sIII4s", data)
    if (magic, version, size, kind) != (b"glTF", 2, len(data), b"JSON"):
        raise SystemExit("Invalid GLB 2.0 header")
    doc = json.loads(data[20:20 + length])
    parts = {part["id"] for part in json.loads((HERE / "lamp.json").read_bytes())["parts"]}
    if {mesh["name"] for mesh in doc["meshes"]} != parts:
        raise SystemExit("Export did not preserve the source part names")
    channels = next(a["channels"] for a in doc["animations"] if a["name"] == "open")
    rotations = {doc["nodes"][c["target"]["node"]]["name"] for c in channels
                 if c["target"]["path"] == "rotation"}
    if rotations != {"shade:tilt", "opal:tilt", "socket:tilt"}:
        raise SystemExit("Lamp hinge must rotate the shade, diffuser and socket together")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--construct", type=Path, required=True, help="Local Construct source root")
    parser.add_argument("--out", type=Path, required=True, help="Unmerged .glb with the working tilt joint")
    args = parser.parse_args()
    if args.out.suffix.lower() != ".glb":
        parser.error("--out must end in .glb")
    source = args.construct.resolve() / "construct_hologram"
    check_source(source)
    cli = [sys.executable, "-I", "-B", source / "cli.py"]
    audit = subprocess.run(cli + ["check", "lamp.json", "--fit", "--json"],
                           cwd=HERE, stdout=subprocess.PIPE)
    report = json.loads(audit.stdout)
    if (audit.returncode or not report["ok"] or report["warnings"]
            or report["fit"]["issues"] or report["shell"]["leaks"]):
        raise SystemExit(json.dumps(report, indent=2))
    args.out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.out.resolve().parent) as tmp:
        target = Path(tmp) / "lamp.glb"
        subprocess.run(cli + ["export", "lamp.json", "--materials", "lamp.materials.json",
                              "--wire", "none", "--out", target], cwd=HERE, check=True)
        data = target.read_bytes()
        check_glb(data)
        target.replace(args.out)
    print(f"{hashlib.sha256(data).hexdigest()}  {args.out}")


if __name__ == "__main__":
    main()
