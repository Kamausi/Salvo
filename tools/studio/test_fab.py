"""Offline fixtures following the upstream CachedAssetRecord layout."""
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from tools.studio import fab


class CacheTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.cache = Path(tmp.name)
        self.slot = self.cache / "assets" / "id" / "gltf_medium_abcd"
        self.files = self.slot / "files"
        self.files.mkdir(parents=True)
        self.data = dict(uid="id", title="Lime plaster", seller="Test",
                         normalizedFormat="gltf", tier="medium",
                         assetDir="/not-the-slot", listingUrl="https://example.invalid",
                         sha256=hashlib.sha256(b'archive').hexdigest(),
                         extractedFiles=["files/trim.glb", "files/old_BaseColor_4K.png",
                                         "files/old_Normal_GL.png", "files/old_Roughness.jpg"])
        for name in self.data["extractedFiles"]:
            (self.slot / name).write_bytes(name.encode())
        self.write()

    def write(self):
        (self.slot / "asset-manifest.json").write_text(json.dumps(self.data))

    def test_slots(self):
        (self.cache / "index.json").write_text("unused")
        self.assertFalse(fab.inventory(self.cache, "unknown")["items"])
        result = fab.inventory(self.cache, "PLASTER", True)
        self.assertFalse(result["errors"])
        item, = result["items"]
        self.assertEqual(item["download"], "not retained")
        self.assertEqual({r["role"] for r in item["files"]}, {"model", "albedo", "normal-gl", "roughness"})
        self.assertTrue(all(len(r["sha256"]) == 64 for r in item["files"]))
        self.assertNotIn("assetDir", item)
        self.assertNotIn("listingUrl", item)
        self.assertIn("review", item["license"])

    def test_raw(self):
        self.data.update(archivePath="/original/asset.glb", extractedFiles=["asset.glb"])
        self.write()
        f = self.slot / "asset.glb"
        f.write_bytes(b'archive')
        self.assertEqual(fab.inventory(self.cache, verify=True)["items"][0]["download"], "matches manifest")
        f.write_bytes(b'corrupt')
        self.assertTrue(fab.inventory(self.cache, verify=True)["errors"])

    def test_bad_paths_and_missing_files(self):
        for path in ("../outside", "/etc/hosts", "C:/tmp/test.glb", "files/missing", "./files/trim.glb"):
            with self.subTest(path=path):
                self.data.update(extractedFiles=[path])
                self.write()
                result = fab.inventory(self.cache)
                self.assertEqual(len(result["errors"]), 1)
                self.assertFalse(result["items"])

    def test_symlink(self):
        (self.files / "trim.glb").unlink()
        (self.files / "trim.glb").symlink_to(self.slot / "asset-manifest.json")
        self.assertTrue(fab.inventory(self.cache, verify=True)["errors"])

    def test_roles(self):
        for path, role in (("asset_Normal.png", "normal-unknown"), ("asset_NormalDX.png", "normal-dx"),
                           ("asset_ORM.tga", "packed"), ("wall_AO.png", "occlusion")):
            self.assertEqual(fab.file_role(Path(path)), role)

    def test_cache_override(self):
        with patch.dict("os.environ", {"FAB_CACHE_DIR": str(self.cache), "FAB_DATA_DIR": "unused"}):
            self.assertEqual(fab.cache_root(), self.cache)


if __name__ == "__main__":
    unittest.main()
