"""Exchange Salvo ORM maps in native 256 px tiles with TexWeft's published studio.handoff spec."""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path

from PIL import Image, ImageOps

HERE = Path(__file__).resolve().parent
EXAMPLES = HERE / "texweft"
WEIGHT = HERE.parents[1] / "src/assets/props/vellara/weight_arm.webp"
SPEC = EXAMPLES / "studio.texweft-spec"
SPEC_SHA = "e447b059afcd38180d35a1da21a1006159e6b775da461388760ddd0d2594d6e2"
ROLES = {"Occlusion": "AO", "Roughness": "Roughness", "Metallic": "Metallic"}


def check(condition, reason):
    if not condition:
        raise ValueError(reason)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load(path):
    return json.loads(path.read_bytes())


def contract():
    # TexWeft hashes compact UTF-8 JSON in field order, not the pretty file.
    spec = load(SPEC)
    compact = json.dumps(spec, ensure_ascii=False, separators=(",", ":")).encode()
    check(hashlib.sha256(compact).hexdigest() == SPEC_SHA, "Unrecognized TexWeft recipe")
    return spec


def receipt(material, report, manifest):
    """Verify the receipt for one material even if other rows were blocked."""
    spec, qa, m = contract(), load(report), load(manifest)
    check(qa["schema"] == 3 and m["schema"] == 2 and m["kind"] == "texweft-preflight",
          "Unsupported report or manifest schema")
    rows = [r for r in qa["preflight"] if r["material"] == material]
    check(len(rows) == 1, "Missing or duplicate material")
    row = rows[0]
    check(row["state"] == "Delivered" and row["FileEligible"] is True and
          row["specConformity"] == m["specConformity"] == "PASS", "Delivery blocked")
    check(row["manifestSha256"] == sha(manifest), "Manifest hash mismatch")
    check(qa["specSha256"] == m["specSha256"] == row["specSha256"] == SPEC_SHA and
          m["specification"] == spec and m["recipe"] == spec["recipe"] and
          qa["specId"] == m["spec"] == spec["id"] and
          qa["specVersion"] == m["version"] == spec["version"] and
          m["color"] == spec["color"] and m["alpha"] == spec["alpha"], "Wrong delivery contract")
    for entry in (qa, row, m):
        engine = entry["engine"]
        check(engine["status"] == "PASS" and engine["contract"] == spec["recipe"]["Name"],
              "Engine layout conflict")
    name = material + "_Mask.tif"
    check(row["target"].replace("\\", "/") == f"Maps/{material}/{name}" and
          m["outputs"] == [{"file": name, "sha256": row["outputSha256"],
                            "width": 256, "height": 256, "depth": 8}], "Wrong mask metadata")
    return m


def source_map(path):
    if path.resolve() in (WEIGHT, WEIGHT.with_name("pan_arm.webp")):
        brass = load(WEIGHT.with_name("brass.json"))
        model = next(p for p in brass["models"] if path.name in p["files"])
        check(sha(path) == model["files"][path.name]["sha256"], "Untracked brass cook")
    with Image.open(path) as image:
        check(image.size in ((256, 256), (512, 512), (1024, 512)) and image.mode == "RGB" and
              image.format in ("WEBP", "PNG") and not image.is_animated, "Expected a 256x256, 512x512 or 1024x512 RGB8 ORM")
        if image.format == "PNG":
            with path.open("rb") as f:
                check(f.read(25)[24] == 8, "16-bit input would lose precision")
        return image.copy()


def planes(folder, material, orm):
    folder.mkdir(exist_ok=True)
    for suffix, plane in zip(ROLES.values(), orm.split()):
        plane.save(folder / f"{material}_{suffix}.png")


def read_mask(mask, size):
    # Keep unassociated alpha as data, including RGB at zero smoothness.
    with Image.open(mask) as t:
        check(t.format == "TIFF" and t.mode == "RGBA" and t.size == size and
              t.n_frames == 1 and t.tag_v2[258] == (8, 8, 8, 8) and
              t.tag_v2.get(338) == (2,), "Expected 8-bit TIFF with unassociated data alpha")
        return t.copy()


def compare(orm, mask, folder):
    metal, ao, detail, smooth = read_mask(mask, orm.size).split()
    check(detail.getextrema() == (255, 255), "Incorrect detail mask")
    restored = Image.merge("RGB", (ao, ImageOps.invert(smooth), metal))
    check(restored.tobytes() == orm.tobytes(), "Channel mismatch against source ORM")
    # Exercise the same packer used to deliver Blender/glTF scalar maps.
    planes(folder / "decoded", "Mask", restored)
    subprocess.run(["node", str(HERE / "material.cjs"), "pack", str(folder / "gltf"),
                    "--occlusion", str(folder / "decoded/Mask_AO.png"),
                    "--roughness", str(folder / "decoded/Mask_Roughness.png"),
                    "--metalness", str(folder / "decoded/Mask_Metallic.png")], check=True)
    packed = folder / "gltf/orm.png"
    with Image.open(packed) as image:
        check(image.mode == "RGB" and image.size == orm.size and
              image.tobytes() == orm.tobytes(), "Repacked glTF masks changed")
    return packed


def tile_mask(orm, material, spec, hashes, folder, delivery, report):
    if delivery:
        # All paths come from the CLI and known layout, never a report field.
        manifest = delivery / "manifest.json"
        m = receipt(material, report, manifest)
        for role, suffix in ROLES.items():
            name = f"{material}_{suffix}.png"
            matches = [i for i in m["inputs"] if i["role"] == role]
            check(len(matches) == 1 and matches[0]["file"] == name and
                  matches[0]["sha256"] == hashes[name], "Wrong input for " + role)
        check(len(m["inputs"]) == len(ROLES), "Unexpected input")
        mask = delivery / f"{material}_Mask.tif"
        check(sha(mask) == m["outputs"][0]["sha256"], "Delivered mask hash mismatch")
        return mask, sha(manifest)
    else:
        # Construct an independent reference from the published channel routes.
        channels = dict(zip(ROLES, orm.split()))
        layers = []
        for rule in spec["recipe"]["RGBA"]:
            if rule["Source"] is None:
                plane = Image.new("L", orm.size, rule["Value"])
            else:
                plane = channels[rule["Source"].removeprefix("role:")]
            layers.append(ImageOps.invert(plane) if rule["Invert"] else plane)
        mask = folder / f"{material}_Mask.tif"
        Image.merge("RGBA", layers).save(mask)
        return mask, None


def exchange(source, folder, delivery=None, report=None):
    spec = contract()
    material = source.stem.removesuffix("_arm")
    check(re.fullmatch(r"[a-zA-Z0-9_-]+", material), "Use an ASCII material identifier")
    orm = source_map(source)
    folder.mkdir()
    inputs = folder / "inputs"
    (folder / SPEC.name).write_bytes(SPEC.read_bytes())

    # The published contract requires exactly 256 square. Keep its original
    # bytes, splitting larger bakes into integer crops with no filtering.
    size = spec["maxSize"]
    tiled = orm.size != (size, size)
    joined = Image.new("RGBA", orm.size)
    hashes, records = {}, {}
    for y in range(0, orm.height, size):
        for x in range(0, orm.width, size):
            name = f"{material}_x{x//size}_y{y//size}" if tiled else material
            tile = orm.crop((x, y, x+size, y+size))
            planes(inputs, name, tile)
            for suffix in ROLES.values():
                plane = inputs / f"{name}_{suffix}.png"
                hashes[plane.name] = sha(plane)
            directory = delivery / name if delivery and tiled else delivery
            mask, receipt_hash = tile_mask(tile, name, spec, hashes, folder, directory, report)
            joined.paste(read_mask(mask, tile.size), (x, y))
            records[name] = {"x": x, "y": y, "mask": sha(mask)}
            if delivery:
                records[name]["manifest"] = receipt_hash
    proof = {"kind": "artist delivery" if delivery else "Salvo reference"}
    if delivery:
        proof["report"] = sha(report)
    if tiled:
        proof["tiles"] = records
        mask = folder / f"{material}_Mask.tif"
        joined.save(mask)
    elif delivery:
        proof["manifest"] = receipt_hash
    packed = compare(orm, mask, folder)
    proof.update(spec=SPEC_SHA, source=sha(source), inputs=hashes, mask=sha(mask),
                 gltf=sha(packed), comparedPixels=orm.width * orm.height, maxChannelError=0)
    (folder / "comparison.json").write_text(json.dumps(proof, indent=2) + "\n", encoding="utf8")
    return proof


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path, help="new output directory")
    parser.add_argument("--source", type=Path, default=WEIGHT, help="linear RGB8 ORM PNG or WebP")
    parser.add_argument("--delivery", type=Path, help="artist's Maps directory, or Maps/<material> for a 256 px source")
    parser.add_argument("--report", type=Path, help="TexWeft QA report.json")
    args = parser.parse_args()
    if bool(args.delivery) != bool(args.report):
        parser.error("--delivery and --report are required together")
    print(json.dumps(exchange(args.source, args.out, args.delivery, args.report), indent=2))
