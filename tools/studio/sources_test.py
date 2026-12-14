"""Offline catalog fixtures and a checked-in Old Town material."""
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

if __package__:
    from . import sources as s
else:
    import sources as s


class SourcesTest(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)

    def test_fetch_pins_and_offline_cache(self):
        blob = b'fixture'
        pin = ('example/repo', 'abcd', sha256(blob).hexdigest())
        with patch.dict(s.CATALOGS, test=pin), patch.object(s, 'urlopen') as get:
            get.side_effect = [BytesIO(b'bad'), BytesIO(blob)]
            with self.assertRaisesRegex(ValueError, 'Unexpected download'):
                s.document(self.root, 'test', True)
            self.assertEqual(s.document(self.root, 'test', True), 'fixture')
            self.assertEqual(s.document(self.root, 'test', False), 'fixture')
            (self.root / 'test.md').write_bytes(b'corrupt')
            with self.assertRaisesRegex(ValueError, 'hash mismatch'):
                s.document(self.root, 'test', False)
            self.assertEqual(get.call_count, 2)

    def test_table_lists_search_and_dedup(self):
        docs = {
            'fronkon': '| Blender homes ([link](http://www.example.org/?utm_source=z#h)) | Trees ([link](https://trees.example.org)) |',
            'toolkit': '- **[PBR plaster](https://example.org)** for castles',
            'gravity': '- [Ground](https://example.org/?id=4) scans\n- [PBR](javascript:noop)',
        }
        self.assertEqual(len(s.candidates(docs)), 3)
        result, = s.candidates(docs, 'CASTLES pbr')
        self.assertEqual(result['topics'], ['blender', 'surface'])
        self.assertEqual(result['url'], 'http://www.example.org')
        self.assertEqual(len(result['references']), 2)
        self.assertFalse(s.candidates(docs, 'blender fruit'))

    def test_individual_review_and_digests(self):
        asset, original, manifest = [self.root / n for n in ('wall.webp', 'wall.jpg', 'materials.json')]
        asset.write_bytes(b'cooked')
        original.write_bytes(b'original')
        rows = [{'url': 'https://fab.com'}]
        item = dict(file=asset.name, credits={'Artist': 'All'}, license='Test License',
                    terms='https://fab.com/terms', source='https://www.fab.com/listings/123',
                    sha256=sha256(b'cooked').hexdigest(), sourceSHA256=sha256(b'original').hexdigest())

        def check():
            manifest.write_text(json.dumps({'textures': [item]}))
            return s.preflight(rows, manifest, asset, original)

        with self.assertRaisesRegex(ValueError, 'review required'):
            check()
        item['clearance'] = dict(reviewer='Studio', commercialUse=True, redistributionInGame=True)
        self.assertTrue(check()['originalChecked'])
        for url in ('https://fab.com/search', 'https://fab.com.example.org/listings/123'):
            with patch.dict(item, source=url), self.assertRaisesRegex(ValueError, 'listing'):
                check()
        for key in ('sha256', 'sourceSHA256'):
            with patch.dict(item, {key: 'f'*64}), self.assertRaisesRegex(ValueError, 'hash mismatch'):
                check()
        with patch.dict(item, credits={}), self.assertRaisesRegex(ValueError, 'credits'):
            check()

    def test_poly_haven_manifest_and_listing_scope(self):
        folder = Path(__file__).resolve().parents[2] / 'src/assets/environment/riviera'
        manifest = folder / 'materials.json'
        asset = folder / 'clay_roof_tiles_02_diff.webp'
        rows = [{'url': 'https://polyhaven.com'}, {'url': 'https://ambientcg.com'}]
        result = s.preflight(rows, manifest, asset)
        self.assertFalse(result['originalChecked'])
        meta = json.loads(manifest.read_text())
        item = next(r for r in meta['textures'] if r['file'] == asset.name)
        trial = self.root / 'copy.json'
        for source, error in [('https://polyhaven.com/textures', 'listing'),
                              ('https://ambientcg.com/view', 'listing'),
                              ('https://ambientcg.com/view?id=Wall001', 'review required')]:
            with self.subTest(source=source):
                item['source'] = source
                trial.write_text(json.dumps(meta))
                with self.assertRaisesRegex(ValueError, error):
                    s.preflight(rows, trial, asset)


if __name__ == '__main__':
    unittest.main()
