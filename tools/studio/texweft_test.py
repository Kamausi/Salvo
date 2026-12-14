"""Offline interchange checks. All fabricated receipts live in a temporary directory."""
import json
import tempfile
import unittest
from pathlib import Path

from PIL import Image

import texweft as tw


class TexWeftTest(unittest.TestCase):
    def setUp(self):
        scratch = tempfile.TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        self.root = Path(scratch.name)

    def test_vendor_example(self):
        report, manifest = tw.EXAMPLES / "report.json", tw.EXAMPLES / "manifest.json"
        self.assertEqual(tw.receipt("Ceramic 12", report, manifest)["product"], "TexWeft 0.10.0-beta.2")
        # A QA report can contain both good deliveries and blocked materials.
        with self.assertRaisesRegex(ValueError, "blocked"):
            tw.receipt("Broken", report, manifest)
        changed = self.root / "receipt.json"
        changed.write_bytes(manifest.read_bytes() + b" ")
        with self.assertRaisesRegex(ValueError, "Manifest hash"):
            tw.receipt("Ceramic 12", report, changed)

    def test_real_brass(self):
        out = self.root / "reference"
        proof = tw.exchange(tw.WEIGHT, out)
        self.assertEqual(proof["comparedPixels"], 512*512)
        self.assertEqual(len(proof["inputs"]), 12)
        self.assertEqual(len(proof["tiles"]), 4)
        with Image.open(tw.WEIGHT) as arm:
            for tx in range(2):
                for ty in range(2):
                    name = f"weight_x{tx}_y{ty}"
                    x, y = 256*tx, 256*ty
                    tile = proof["tiles"][name]
                    self.assertEqual((tile["x"], tile["y"]), (x, y))
                    channels = arm.crop((x, y, x+256, y+256)).split()
                    for suffix, channel in zip(tw.ROLES.values(), channels):
                        with Image.open(out / "inputs" / f"{name}_{suffix}.png") as image:
                            self.assertEqual(image.size, (256, 256))
                            self.assertEqual(image.tobytes(), channel.tobytes())
        self.assertEqual(proof["maxChannelError"], 0)
        with Image.open(out / "weight_Mask.tif") as mask, Image.open(tw.WEIGHT) as arm:
            ao, rough, metal = arm.split()
            r, g, b, a = mask.split()
            self.assertEqual(r.tobytes(), metal.tobytes())
            self.assertEqual(g.tobytes(), ao.tobytes())
            self.assertEqual(b.getextrema(), (255, 255))
            self.assertEqual(a.tobytes(), bytes(255 - v for v in rough.tobytes()))
        with self.assertRaises(FileExistsError):
            tw.exchange(tw.WEIGHT, out)

    def synthetic_receipt(self, folder, mask, name, inputs):
        manifest = folder / "manifest.json"
        data = tw.load(tw.EXAMPLES / manifest.name)
        data["inputs"] = [{"file": p.name, "role": role, "sha256": tw.sha(p)}
                          for role, suffix in tw.ROLES.items()
                          for p in [inputs / f"{name}_{suffix}.png"]]
        data["outputs"][0].update(file=mask.name, sha256=tw.sha(mask))
        manifest.write_text(json.dumps(data))
        qa = tw.load(tw.EXAMPLES / "report.json")
        row = next(e for e in qa["preflight"] if e["material"] == "Ceramic 12")
        row.update(material=name, target=f"Maps/{name}/{name}_Mask.tif",
                   manifestSha256=tw.sha(manifest), outputSha256=tw.sha(mask))
        return row

    def test_artist_import_and_tampering(self):
        # A synthetic receipt exercises the artist-return path, including a
        # nonwhite AO mask and nonzero RGB under zero alpha.
        source = self.root / "test.png"
        Image.new("RGB", (256, 256), (23, 255, 77)).save(source)
        folder = self.root / "vendor"
        folder.mkdir()
        tw.planes(folder / "planes", "test", tw.source_map(source))
        mask = folder / "test_Mask.tif"
        Image.new("RGBA", (256, 256), (77, 23, 255, 0)).save(mask)
        report = folder / "report.json"
        qa = tw.load(tw.EXAMPLES / report.name)
        qa["preflight"] = [self.synthetic_receipt(folder, mask, "test", folder / "planes")]
        report.write_text(json.dumps(qa))
        result = tw.exchange(source, self.root / "accepted", folder, report)
        self.assertEqual(result["kind"], "artist delivery")
        Image.new("RGBA", (256, 256), (77, 23, 255, 255)).save(mask)
        with self.assertRaisesRegex(ValueError, "mask hash"):
            tw.exchange(source, self.root / "rejected", folder, report)
        with self.assertRaisesRegex(ValueError, "Channel mismatch"):
            tw.compare(tw.source_map(source), mask, folder)

    def test_tiled_artist_return(self):
        # The non-square pan exercises all eight return paths and the final
        # comparison, including the last tile in the bottom row.
        source = tw.WEIGHT.with_name("pan_arm.webp")
        folder = self.root / "reference"
        reference = tw.exchange(source, folder)
        self.assertEqual(len(reference["tiles"]), 8)
        maps = self.root / "Maps"
        report = self.root / "report.json"
        qa = tw.load(tw.EXAMPLES / report.name)
        qa["preflight"] = []
        for name in reference["tiles"]:
            destination = maps / name
            destination.mkdir(parents=True)
            mask = destination / f"{name}_Mask.tif"
            mask.write_bytes((folder / mask.name).read_bytes())
            qa["preflight"].append(self.synthetic_receipt(destination, mask, name, folder / "inputs"))
        report.write_text(json.dumps(qa))
        result = tw.exchange(source, self.root / "accepted", maps, report)
        self.assertEqual(result["comparedPixels"], 1024*512)
        self.assertEqual(result["gltf"], reference["gltf"])
        self.assertEqual(result["maxChannelError"], 0)
        qa["preflight"].pop()
        report.write_text(json.dumps(qa))
        with self.assertRaisesRegex(ValueError, "Missing or duplicate material"):
            tw.exchange(source, self.root / "rejected", maps, report)
        self.assertFalse((self.root / "rejected/comparison.json").exists())

    def test_invalid_dimensions(self):
        source = self.root / "test.png"
        Image.new("RGB", (512, 511)).save(source)
        with self.assertRaisesRegex(ValueError, "Expected"):
            tw.source_map(source)


if __name__ == "__main__":
    unittest.main()
