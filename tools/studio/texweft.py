"""Exchange 256 px Salvo ORM maps with TexWeft's published studio.handoff spec."""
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
    if path.resolve() == WEIGHT:
        brass = load(WEIGHT.with_name("brass.json"))
        model = next(p for p in brass["models"] if p["name"] == "weight")
        check(sha(path) == model["files"][path.name]["sha256"], "Untracked brass cook")
    with Image.open(path) as image:
        check(image.size == (256, 256) and image.mode == "RGB" and
              image.format in ("WEBP", "PNG") and not image.is_animated, "Expected 256x256 RGB8 ORM")
        if image.format == "PNG":
            with path.open("rb") as f:
                check(f.read(25)[24] == 8, "16-bit input would lose precision")
        return image.copy()


def planes(folder, material, orm):
    folder.mkdir()
    for suffix, plane in zip(ROLES.values(), orm.split()):
        plane.save(folder / f"{material}_{suffix}.png")


def compare(orm, mask, folder):
    # Keep unassociated alpha as data, including RGB at zero smoothness.
    with Image.open(mask) as t:
        check(t.format == "TIFF" and t.mode == "RGBA" and t.size == orm.size and
              t.n_frames == 1 and t.tag_v2[258] == (8, 8, 8, 8) and
              t.tag_v2.get(338) == (2,), "Expected 8-bit TIFF with unassociated data alpha")
        metal, ao, detail, smooth = t.split()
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


def exchange(source, folder, delivery=None, report=None):
    spec = contract()
    material = source.stem.removesuffix("_arm")
    check(re.fullmatch(r"[a-zA-Z0-9_-]+", material), "Use an ASCII material identifier")
    orm = source_map(source)
    folder.mkdir()
    inputs = folder / "inputs"
    planes(inputs, material, orm)
    (folder / SPEC.name).write_bytes(SPEC.read_bytes())
    hashes = {p.name: sha(p) for p in sorted(inputs.iterdir())}
    if delivery:
        # All paths come from the CLI and known layout, never a report field.
        manifest = delivery / "manifest.json"
        m = receipt(material, report, manifest)
        for role, suffix in ROLES.items():
            name = f"{material}_{suffix}.png"
            matches = [i for i in m["inputs"] if i["role"] == role]
            check(len(matches) == 1 and matches[0]["file"] == name and
                  matches[0]["sha256"] == hashes[name], "Wrong input for " + role)
        check(len(m["inputs"]) == len(hashes), "Unexpected input")
        mask = delivery / f"{material}_Mask.tif"
        check(sha(mask) == m["outputs"][0]["sha256"], "Delivered mask hash mismatch")
        proof = {"kind": "artist delivery", "manifest": sha(manifest), "report": sha(report)}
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
        proof = {"kind": "Salvo reference"}
    packed = compare(orm, mask, folder)
    proof.update(spec=SPEC_SHA, source=sha(source), inputs=hashes, mask=sha(mask),
                 gltf=sha(packed), comparedPixels=orm.width * orm.height, maxChannelError=0)
    (folder / "comparison.json").write_text(json.dumps(proof, indent=2) + "\n", encoding="utf8")
    return proof


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path, help="new output directory")
    parser.add_argument("--source", type=Path, default=WEIGHT, help="linear RGB8 ORM PNG or WebP")
    parser.add_argument("--delivery", type=Path, help="artist's Maps/<material> directory")
    parser.add_argument("--report", type=Path, help="TexWeft QA report.json")
    args = parser.parse_args()
    if bool(args.delivery) != bool(args.report):
        parser.error("--delivery and --report are required together")
    print(json.dumps(exchange(args.source, args.out, args.delivery, args.report), indent=2))
