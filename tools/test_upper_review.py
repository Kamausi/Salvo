"""Validate the Old Town camera contract without a browser or image codec."""
import json
import math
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
        self.use_views(upper.VIEWS)

    def use_views(self, marks, fov=64):
        views = []
        for n, (name, m) in enumerate(marks.items()):
            x, y, z = m.feet
            views.append(dict(path=name, feet=m.feet, eye=[x, y+1.62, z], target=m.target,
                              width=1280, height=720, fov=fov, sha256=f'{n:064x}', post=True,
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

    def test_bedrooms_walk_from_stairs_in_paired_order(self):
        entry = self.folder/'index.html'
        cmd = upper.command(self.folder, entry, bedrooms=True)
        self.assertIn(entry, cmd)
        self.assertNotIn('--source', cmd)
        self.assertNotIn('--landing', cmd)
        self.assertNotIn('--view', cmd)
        routes = [list(map(float, cmd[i+1:i+10])) for i, arg in enumerate(cmd) if arg == '--room']
        self.assertEqual([r[0] for r in routes], [4, 5, *range(8, 24)])
        self.assertEqual(routes[0], [4, 1, -18.1, 26.8, -20.2, 24.6, -22.85, 3.93, 22.5])
        self.assertEqual(routes[-1], [23, 1, 6.98, 26.11, 7.03, 26.15, 9.98, 3.96, 26.4])
        for west, east in zip(routes[::2], routes[1::2]):
            room, level, x, z, rx, rz, tx, ty, tz = west
            self.assertEqual(level, 1)
            self.assertEqual(east, [room+1, level, -x, -z, -rx, -rz, -tx, ty, -tz])

    def test_bedroom_comparison_requires_measured_pose(self):
        self.use_views(upper.BEDROOM_VIEWS)
        self.area['views'].reverse()
        self.write()
        with patch.object(upper.viewer, 'build') as build:
            upper.compare(self.folder, self.folder, self.folder/'review.html', bedrooms=True)
        labels = build.call_args.kwargs['labels']
        self.assertEqual(len(set(labels)), 18)
        self.assertEqual(labels[0], 'East Tanners’ Lane house · Bedroom')
        self.assertEqual(labels[-1], 'West Wine Street house · Bedroom')
        with self.assertRaisesRegex(ValueError, '22 landings'):
            upper.validate(self.folder)
        # Simulating the requested coordinates directly bypasses actual movement.
        mark = self.area['views'][-1]
        mark.update(feet=[-20.2, 3.1, 24.6], eye=[-20.2, 4.72, 24.6])
        self.write()
        with self.assertRaisesRegex(ValueError, 'Unexpected standing camera'):
            upper.validate(self.folder, bedrooms=True)

    def test_west_only_or_landings_cannot_pass_as_bedrooms(self):
        self.write()
        with self.assertRaisesRegex(ValueError, '18 bedrooms'):
            upper.validate(self.folder, bedrooms=True)
        self.use_views(upper.BEDROOM_VIEWS)
        self.area['views'] = self.area['views'][::2]
        self.write()
        with self.assertRaisesRegex(ValueError, '18 bedrooms'):
            upper.validate(self.folder, bedrooms=True)

    def test_reverse_stations_face_stair_landings(self):
        cmd = upper.command(self.folder, reverse=True)
        self.assertNotIn('--landing', cmd)
        self.assertNotIn('--view', cmd)
        routes = [list(map(float, cmd[i+1:i+10])) for i, arg in enumerate(cmd) if arg == '--room']
        self.assertEqual([r[0] for r in routes], [4, 5, *range(8, 24)])
        self.assertEqual(routes[0], [4, 1, -18.1, 26.8, -21.78, 24.11, -19.81, 3.76, 28.74])
        self.assertEqual(routes[-1], [23, 1, 6.98, 26.11, 9.1, 26.25, 6.9, 3.93, 27.98])
        landings = {m.building: m.feet for m in upper.MARKS if m.level == 1}
        for route, m in zip(routes, upper.REVERSE_VIEWS.values()):
            self.assertEqual(route, [m.building, 1, *m.waypoints, *m.target])
            x, y, z = m.feet
            lx, ly, lz = landings[m.building]
            tx, ty, tz = m.target
            self.assertEqual(y, ly)
            self.assertLess(math.dist((x, z), m.waypoints[-2:]), .06)
            # Keep the stair turn in the middle of the frame at eye height.
            dot = (tx-x)*(lx-x) + (tz-z)*(lz-z)
            self.assertGreater(dot, .95*math.hypot(tx-x, tz-z)*math.hypot(lx-x, lz-z))
            self.assertLess(y, ty)
            self.assertLess(ty, y+1.62)

    def test_reverse_comparison_rejects_forward_views(self):
        self.use_views(upper.REVERSE_VIEWS)
        self.area['views'].reverse()
        self.write()
        with patch.object(upper.viewer, 'build') as build:
            upper.compare(self.folder, self.folder, self.folder/'review.html', reverse=True)
        labels = build.call_args.kwargs['labels']
        self.assertEqual(len(set(labels)), 18)
        self.assertEqual(labels[0], 'East Tanners’ Lane house · View to stairs')
        self.assertEqual(labels[-1], 'West Wine Street house · View to stairs')
        # Both routes use native --room filenames. Require the correct pose.
        with self.assertRaisesRegex(ValueError, 'Unexpected standing camera'):
            upper.validate(self.folder, bedrooms=True)
        self.use_views(upper.BEDROOM_VIEWS)
        self.write()
        with self.assertRaisesRegex(ValueError, 'Unexpected standing camera'):
            upper.validate(self.folder, reverse=True)
        with self.assertRaisesRegex(ValueError, 'either --bedrooms or --reverse'):
            upper.command(self.folder, bedrooms=True, reverse=True)

    def test_tower_approaches_keep_global_room_numbers(self):
        cmd = upper.command(self.folder, towers=True)
        self.assertEqual(cmd[cmd.index('--fov')+1], '67')
        self.assertNotIn('--landing', cmd)
        routes = [list(map(float, cmd[i+1:i+10])) for i, arg in enumerate(cmd) if arg == '--room']
        stations = [(24, 1), (24, 2), (25, 1), (25, 2)] * 4
        self.assertEqual([tuple(r[:2]) for r in routes], stations)
        self.assertEqual(list(upper.TOWER_VIEWS),
                         [f'0-vellara-room-{b}-{level}-{i}.png' for i, (b, level) in enumerate(stations, 1)])
        self.assertEqual(routes[0], [24, 1, -1.1, 18.69, -.93, 20.97, -.91, 4.67, 18.29])
        self.assertEqual(routes[-1], [25, 2, 1.11, -18.69, .78, -20.21, 1.02, 8.08, -18.3])
        for route, m in zip(routes, upper.TOWER_VIEWS.values()):
            self.assertEqual(route, [m.building, m.level, *m.waypoints, *m.target])
            x, y, z = m.feet
            self.assertEqual(y, m.level * 3.2)
            self.assertLess(math.dist((x, z), m.waypoints[-2:]), .06)
        for flag in ('bedrooms', 'reverse'):
            with self.assertRaises(ValueError):
                upper.command(self.folder, towers=True, **{flag: True})

    def test_tower_comparison_requires_all_four_angles_and_lens(self):
        self.use_views(upper.TOWER_VIEWS, fov=67)
        self.area['views'].reverse()
        self.write()
        with patch.object(upper.viewer, 'build') as build:
            upper.compare(self.folder, self.folder, self.folder/'review.html', towers=True)
        labels = build.call_args.kwargs['labels']
        self.assertEqual(len(set(labels)), 16)
        self.assertEqual(labels[0], 'East Bell Tower · Floor 2 · Clock detail')
        self.assertEqual(labels[-1], 'West Bell Tower · Floor 1 · Clockworks')
        first = self.area['views'][0]
        for change in [dict(fov=64), dict(target=self.area['views'][4]['target']),
                       dict(feet=[.78, 6.4, -20.21], eye=[.78, 8.02, -20.21])]:
            self.area['views'][0] = dict(first, **change)
            self.write()
            with self.subTest(change=change), self.assertRaisesRegex(ValueError, 'Unexpected standing camera'):
                upper.validate(self.folder, towers=True)
        self.area['views'].pop(0)
        self.write()
        with self.assertRaisesRegex(ValueError, '16 tower views'):
            upper.validate(self.folder, towers=True)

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
