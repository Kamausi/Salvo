"""Check native route, camera, image and report validation without a browser."""
import hashlib
import json
import math
from pathlib import Path
import struct
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

from build_old_town_walk import archive_walk
from offline import archive
import tower_walk as walk


class WalkDelivery(unittest.TestCase):
    def test_archive_preserves_page_and_credits(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            page = b'<!doctype html><title>Old Town</title>'
            notice = root/'licenses/fonts/license.txt'
            credit = root/'src/assets/environment/campane/CREDITS.txt'
            prop = root/'src/assets/props/ferro/CREDITS.txt'
            pier = root/'modes/pier-07/vendor/THREE-LICENSE'
            register = root/'docs/credits.md'
            for path in (notice, credit, prop, pier, register):
                path.parent.mkdir(parents=True)
                path.write_bytes(path.name.encode())
            register.write_text('[Log](../src/assets/props/ferro/CREDITS.txt) [Font](../licenses/fonts/license.txt)')
            package, repeat = root/'walk.zip', root/'repeat.zip'
            archive_walk(root, package, page)
            notice.touch()
            archive_walk(root, repeat, page)
            self.assertEqual(package.read_bytes(), repeat.read_bytes())
            with ZipFile(package) as z:
                self.assertIsNone(z.testzip())
                self.assertEqual(z.read('SALVO-Old-Town-Walk.html'), page)
                self.assertEqual(z.read('licenses/fonts/license.txt'), notice.read_bytes())
                self.assertEqual(z.read('licenses/environment/campane.txt'), credit.read_bytes())
            archive(root, repeat, 'index.html', page)
            for path, entry in ((package, 'SALVO-Old-Town-Walk.html'), (repeat, 'index.html')):
                with ZipFile(path) as z:
                    self.assertEqual([n for n in z.namelist() if n.endswith('.html')], [entry])
                    self.assertEqual(z.read(entry), page)
                    self.assertEqual(z.read('licenses/props/ferro.txt'), prop.read_bytes())
                    self.assertEqual(z.read('licenses/Pier-THREE.txt'), pier.read_bytes())
                    self.assertEqual(z.read('CREDITS.md'),
                                     b'[Log](licenses/props/ferro.txt) [Font](licenses/fonts/license.txt)')


class TowerWalk(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name)
        views = []
        for name, m in walk.VIEWS.items():
            # Only the header and digest are inspected by the camera validator.
            header = b'\x89PNG\r\n\x1a\n\0\0\0\rIHDR' + struct.pack('>II', 1440, 810) + name.encode()
            (self.folder/name).write_bytes(header)
            x, y, z = m.feet
            views.append(dict(path=name, feet=m.feet, eye=[x, y+1.62, z], target=m.target,
                              width=1440, height=810, fov=73, post=True, drawCalls=355,
                              renderedTriangles=12000, exposure=1.015, blackSquare=0,
                              sha256=hashlib.sha256(header).hexdigest()))
        self.area = dict(id=0, name='Vellara', gi=True, portals=70, weather=0, views=views)
        self.write()

    def write(self):
        report = dict(sha256='f'*64, tier=3, failures=[], maps=[self.area])
        (self.folder/'environments.json').write_text(json.dumps(report))

    def test_room_walk_and_half_turn(self):
        cmd = walk.command(self.folder)
        self.assertIn('--source', cmd)
        self.assertIn('--portals', cmd)
        self.assertNotIn('--view', cmd)
        self.assertEqual([cmd[cmd.index(flag)+1] for flag in ('--width', '--height', '--fov')],
                         ['1440', '810', '73'])
        poses = [list(map(float, cmd[i+1:i+10])) for i, arg in enumerate(cmd) if arg == '--room']
        self.assertEqual([r[:2] for r in poses], [[b, k] for b in (24, 25) for k in (2, 2, 1, 1)])
        for i in (0, 4):
            a, b = poses[i:i+2]
            self.assertEqual(a[:6], b[:6])
            self.assertEqual(a[6], b[6])
            self.assertLess((a[8]-a[5])*(b[8]-a[5]), 0)
        for pose, m in zip(poses, walk.VIEWS.values()):
            x, y, z = m.feet
            self.assertLess(math.dist((x, z), pose[4:6]), .06)
            self.assertEqual(y, 3.2*m.level)

    def test_wrong_pose_or_missing_gi(self):
        views = self.area['views']
        first = views[0]
        for change in [dict(fov=67), dict(eye=[0, 8, 21]), dict(target=views[1]['target']),
                       dict(feet=[-1.15, 6.4, 20.99]), dict(blackSquare=5)]:
            views[0] = dict(first, **change)
            self.write()
            with self.subTest(change=change), self.assertRaises(ValueError):
                walk.validate(self.folder)
        views[0] = first
        self.area['gi'] = False
        self.write()
        with self.assertRaisesRegex(ValueError, 'GI'):
            walk.validate(self.folder)

    def test_comparison_and_file_integrity(self):
        self.area['views'].reverse()
        self.write()
        with patch.object(walk.viewer, 'build') as build:
            walk.compare(self.folder, self.folder, self.folder/'review.html')
        self.assertTrue(build.call_args.kwargs['walk'])
        self.assertEqual(build.call_args.kwargs['labels'], [m.label for m in reversed(walk.VIEWS.values())])
        (self.folder/self.area['views'][0]['path']).write_bytes(b'corrupt')
        with self.assertRaisesRegex(ValueError, 'Invalid PNG'):
            walk.validate(self.folder)

    def test_lighting_report_counts_target_region_only(self):
        with patch.object(walk.shutil, 'which', return_value='convert'), patch.object(walk.subprocess, 'run') as run:
            run.return_value.stdout = bytes([0, 0, 0, 255, 255, 255])*(288*81)
            report = walk.lighting(self.folder)
        self.assertEqual(len(report['views']), 8)
        self.assertEqual(report['views'][0]['darkPixels'], 288*81)
        self.assertEqual(report['views'][0]['brightPixels'], 288*81)
        self.assertEqual(report['views'][0]['p95'], 255)


if __name__ == '__main__':
    unittest.main()
