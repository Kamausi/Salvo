"""Offline tests using our own geometry. No SDFleap installation or datasets."""
from hashlib import sha1
import math
from pathlib import Path
import shlex
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from tools.studio import sdfleap as s


def write_ply(path, points, faces):
    fields = ['ply', 'format binary_little_endian 1.0', f'element vertex {len(points)}',
              *['property float ' + k for k in 'xyz'], f'element face {len(faces)}',
              'property list uchar int vertex_indices', 'end_header']
    with path.open('wb') as out:
        out.write(('\n'.join(fields) + '\n').encode('ascii'))
        for p in points:
            out.write(struct.pack('<3f', *p))
        for f in faces:
            out.write(struct.pack('<B3i', 3, *f))


class ScanTest(unittest.TestCase):
    def setUp(self):
        work = TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.root = Path(work.name)
        self.mesh = self.root / 'mesh.ply'

    def test_vellara_pitcher_in_arbitrary_scan_units(self):
        raw = (s.ROOT / 'src/assets/props/vellara/ewer.bin').read_bytes()
        n, _, *box = struct.unpack_from('<II6f', raw)
        coords = struct.iter_unpack('<3H', raw[32:32 + 6*n])
        faces = list(struct.iter_unpack('<3H', raw[32 + 16*n:]))
        points = [[4 * (box[k] + p[k] * (box[k+3]-box[k]) / 65535) for k in range(3)]
                  for p in coords]
        write_ply(self.mesh, points, faces)
        result = s.inspect(self.mesh, [0, n-1], math.dist(points[0], points[-1])/4)
        self.assertEqual(result['triangles'], len(faces))
        self.assertAlmostEqual(result['metresPerUnit'], 0.25, places=5)
        self.assertAlmostEqual(result['scanAxisExtentsMetres'][1], 0.278, places=5)

    def test_bad_geometry(self):
        for height, index, message in [(math.nan, 2, 'Nonfinite'), (1, -1, 'index'),
                                       (1, 3, 'index'), (0, 2, 'Degenerate')]:
            with self.subTest(height=height, index=index), self.assertRaisesRegex(ValueError, message):
                write_ply(self.mesh, [(0,0,0), (1,0,0), (2,height,0)], [(0,1,index)])
                s.inspect(self.mesh)

    def test_format_and_scale(self):
        write_ply(self.mesh, [(0,0,0), (1,0,0), (0,1,0)], [(0,1,2)])
        self.assertNotIn('metresPerUnit', s.inspect(self.mesh))
        for span, metres in [([0,0], 1), ([0,1], math.inf), (None, 1), ([0,1], -1)]:
            with self.assertRaises(ValueError):
                s.inspect(self.mesh, span, metres)
        blob = self.mesh.read_bytes()
        for invalid in (blob[:-1], blob + b'X', blob[:-13] + b'\x04' + blob[-12:]):
            self.mesh.write_bytes(invalid)
            with self.assertRaises(ValueError):
                s.inspect(self.mesh)

    def test_research_plan_and_pin(self):
        checkout, photos, work = [self.root / name for name in ('repo', "my photos' set", 'study')]
        checkout.mkdir()
        photos.mkdir()
        (checkout / 'test').write_bytes(b'X')
        for name in ('a.JPG', 'b.png'):
            (photos / name).write_bytes(b'fixture')
        with patch.object(s, 'BLOBS', {'test': sha1(b'blob 1\0X').hexdigest()}):
            args = shlex.split(s.plan(checkout, photos, work)['command'])
            self.assertEqual(args[args.index('--images')+1], str(photos))
            self.assertIn('configs/object_womask.json', args)
            self.assertFalse(work.exists())
            large = s.plan(checkout, photos, work, large=True, sequential=True)['command']
            self.assertIn('configs/large.json', large)
            self.assertIn('--matcher sequential', large)
            with self.assertRaises(ValueError):
                s.plan(checkout, photos, photos / 'output')
            (checkout / 'test').write_bytes(b'changed')
            with self.assertRaisesRegex(ValueError, 'Expected test'):
                s.plan(checkout, photos, work)
