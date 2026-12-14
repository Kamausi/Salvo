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
        self.assertEqual(proof["comparedPixels"], 65536)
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
        manifest = folder / "manifest.json"
        report = folder / "report.json"
        data = tw.load(tw.EXAMPLES / manifest.name)
        qa = tw.load(tw.EXAMPLES / report.name)
        data["inputs"] = [{"file": p.name, "role": role, "sha256": tw.sha(p)}
                          for role, suffix in tw.ROLES.items()
                          for p in [folder / f"planes/test_{suffix}.png"]]
        data["outputs"][0].update(file=mask.name, sha256=tw.sha(mask))
        manifest.write_text(json.dumps(data))
        row = next(e for e in qa["preflight"] if e["material"] == "Ceramic 12")
        row.update(material="test", target="Maps/test/test_Mask.tif",
                   manifestSha256=tw.sha(manifest), outputSha256=tw.sha(mask))
        report.write_text(json.dumps(qa))
        result = tw.exchange(source, self.root / "accepted", folder, report)
        self.assertEqual(result["kind"], "artist delivery")
        Image.new("RGBA", (256, 256), (77, 23, 255, 255)).save(mask)
        with self.assertRaisesRegex(ValueError, "mask hash"):
            tw.exchange(source, self.root / "rejected", folder, report)
        with self.assertRaisesRegex(ValueError, "Channel mismatch"):
            tw.compare(tw.source_map(source), mask, folder)


if __name__ == "__main__":
    unittest.main()
