"""Exercise grouping and source validation without a renderer or image encoder."""
import hashlib
import json
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import upstairs_gallery as gallery


class UpstairsGallery(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.entry, self.out = self.root/'build.html', self.root/'review.html'
        self.entry.write_bytes(b'build')
        self.out.write_bytes(b'previous gallery')
        self.dirs = {}
        for route, marks in gallery.ROUTES.items():
            folder = self.dirs[route] = self.root/route
            folder.mkdir()
            views = []
            for name, mark in marks.items():
                x, y, z = mark.feet
                raw = (b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR' + struct.pack('>II', 1280, 720)
                       + (route+name).encode())
                (folder/name).write_bytes(raw)
                views.append(dict(path=name, sha256=hashlib.sha256(raw).hexdigest(),
                                  width=1280, height=720, feet=mark.feet, eye=[x, y+1.62, z],
                                  fov=67 if route == 'towers' else 64, target=mark.target, post=True,
                                  renderedTriangles=5000, drawCalls=200, blackSquare=0))
            area = dict(id=0, name='Vellara', weather=0, gi=True, portals=70, views=views[::-1])
            report = dict(browser='test', renderer={'three': '187'}, tier=3, failures=[],
                          maps=[area], sha256=hashlib.sha256(b'build').hexdigest())
            (folder/'environments.json').write_text(json.dumps(report))

    def test_four_walks_grouped_in_landing_order(self):
        run, pairs = gallery.collect(self.entry, self.dirs)
        frames = run['frames']
        expected = [(m.building, m.level) for m in gallery.upper.MARKS
                    for _ in range(5 if m.building >= 24 else 3)]
        self.assertEqual([(f['building'], f['level']) for f in frames], expected)
        self.assertEqual(len({f['path'] for f in frames}), 74)
        self.assertEqual([f['route'] for f in frames[:3]], ['landings', 'bedrooms', 'reverse'])
        self.assertEqual(frames[1]['camera']['path'], frames[2]['camera']['path'])
        self.assertNotEqual(frames[1]['sha256'], frames[2]['sha256'])
        for f in frames:
            self.assertEqual(len(f.keys() & gallery.BOARDS.keys()), 1)
            self.assertIn(f['label'], pairs)
        self.assertEqual(run['boardRows'], 2)
        self.assertEqual([(f['route'], f['building'], f['cell']) for f in frames if 'cell' in f],
                         [('reverse', 4, 1), ('reverse', 13, 3)])
        for key in gallery.BOARDS:
            self.assertEqual({f[key] for f in frames if key in f},
                             {1, 3} if key == 'cell' else {1, 2, 3, 4})

    def test_reversed_walk_cannot_stand_in_for_bedrooms(self):
        with self.assertRaisesRegex(ValueError, 'standing camera'):
            gallery.collect(self.entry, dict(self.dirs, bedrooms=self.dirs['reverse']))

    def test_missing_mark_or_other_build_is_rejected(self):
        report = self.dirs['towers']/'environments.json'
        data = json.loads(report.read_text())
        data['maps'][0]['views'].pop()
        report.write_text(json.dumps(data))
        with self.assertRaisesRegex(ValueError, '16 tower views'):
            gallery.collect(self.entry, self.dirs)
        self.entry.write_bytes(b'new build')
        with self.assertRaisesRegex(ValueError, 'Different game build'):
            gallery.collect(self.entry, self.dirs)

    def test_corrupt_png_does_not_replace_review(self):
        (self.dirs['landings']/next(iter(gallery.upper.VIEWS))).write_bytes(b'stale')
        with patch('shutil.which', return_value='unused'), self.assertRaisesRegex(ValueError, 'hash mismatch'):
            gallery.build(self.entry, self.out, **self.dirs)
        self.assertEqual(self.out.read_bytes(), b'previous gallery')
        with self.assertRaisesRegex(ValueError, 'separate HTML'):
            gallery.build(self.entry, self.entry, **self.dirs)


if __name__ == '__main__':
    unittest.main()
