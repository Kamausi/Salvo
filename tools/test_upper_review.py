"""Validate the Old Town camera contract without a browser or image codec."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import upper_review as upper


class UpperReview(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name)
        views = []
        for n, (name, m) in enumerate(upper.VIEWS.items()):
            x, y, z = m.feet
            views.append(dict(path=name, feet=m.feet, eye=[x, y+1.62, z], target=m.target,
                              width=1280, height=720, fov=64, sha256=f'{n:064x}', post=True,
                              drawCalls=400, renderedTriangles=5000, blackSquare=0))
        self.area = dict(id=0, name='Vellara', gi=True, portals=70, weather=0, views=views)

    def write(self):
        report = dict(sha256='a'*64, tier=3, failures=[], maps=[self.area])
        (self.folder/'environments.json').write_text(json.dumps(report))

    def test_entire_native_route(self):
        cmd = upper.command(self.folder)
        self.assertIn('--source', cmd)
        self.assertIn('--portals', cmd)
        self.assertNotIn('--view', cmd)
        ids = [(int(cmd[i+1]), int(cmd[i+2])) for i, arg in enumerate(cmd) if arg == '--landing']
        self.assertEqual(ids, [(room, 1) for room in (4, 5, *range(8, 24))] +
                         [(24, 1), (24, 2), (25, 1), (25, 2)])
        self.assertEqual(cmd[-6:], ['--landing', '25', '2', '0.08', '7.47', '-20.88'])

    def test_viewer_labels_track_reordered_baseline(self):
        self.area['views'].reverse()
        self.write()
        with patch.object(upper.viewer, 'build') as build:
            upper.compare(self.folder, self.folder, self.folder/'review.html')
        labels = build.call_args.kwargs['labels']
        self.assertTrue(build.call_args.kwargs['walk'])
        self.assertEqual(len(set(labels)), 22)
        self.assertEqual(labels[0], 'East Bell Tower · Floor 2')
        self.assertEqual(labels[-1], 'West Wine Street house · Floor 1')

    def test_reject_shared_pose_errors(self):
        last = self.area['views'][-1]
        for change in [dict(eye=[-.125, 7.86, -18.6905]), dict(target=[.08, 4.27, -20.88]),
                       dict(feet=[-.125, 3.2, -18.6905]), dict(fov=56), dict(blackSquare=5)]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                self.area['views'][-1] = dict(last, **change)
                self.write()
                upper.validate(self.folder)

    def test_missing_landing_or_portal(self):
        self.area['portals'] = 69
        self.write()
        with self.assertRaisesRegex(ValueError, '70 clear portals'):
            upper.validate(self.folder)
        self.area['portals'] = 70
        self.area['views'].pop()
        self.write()
        with self.assertRaisesRegex(ValueError, '22 landings'):
            upper.validate(self.folder)

    def test_protect_old_capture(self):
        self.write()
        with patch.object(upper.subprocess, 'run') as run, self.assertRaises(ValueError):
            upper.capture(self.folder, None)
        run.assert_not_called()


if __name__ == '__main__':
    unittest.main()
