"""Exercise the standing camera constraints without a browser or image decoder."""
import json
import unittest

from household_review import ROOT, SHOTS, check_camera


class OldTownCameras(unittest.TestCase):
    def setUp(self):
        path = ROOT / 'docs/visual-targets/vellara-household-captures.json'
        self.views = json.loads(path.read_text())['maps'][0]['views']

    def test_published_cameras(self):
        for view, spec in zip(self.views, SHOTS, strict=True):
            check_camera(view, spec)

    def test_eye_must_be_above_feet(self):
        self.views[0]['eye'][0] += .1
        with self.assertRaisesRegex(ValueError, 'East-Arcade'):
            check_camera(self.views[0], SHOTS[0])

    def test_floor_and_landing_positions_are_fixed(self):
        for index, axis in ((0, 1), (-1, 0), (-1, 2)):
            view = self.views[index]
            with self.subTest(index=index, axis=axis):
                moved = dict(view)
                for key in ('eye', 'feet'):
                    moved[key] = view[key].copy()
                    moved[key][axis] += .1
                with self.assertRaisesRegex(ValueError, 'Camera moved'):
                    check_camera(moved, SHOTS[index])

    def test_invalid_target(self):
        self.views[1]['target'][0] = float('nan')
        with self.assertRaisesRegex(ValueError, 'Camera moved'):
            check_camera(self.views[1], SHOTS[1])
