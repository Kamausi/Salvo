"""Check A/B capture matching using manifests alone, without Chromium or codecs."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

if __package__:
    from .compare_environments import build, match
else:
    from compare_environments import build, match


def district(i, count=3):
    name = ('vellara', 'ferro', 'kessa', 'harra', 'kestrel', 'qarat', 'varn')[i]
    views = [dict(path=f'{i}-{name}-view{n}.png', feet=[n, 0, 0], eye=[n, 1.62, 0],
                  target=[0, 1, n], fov=65, width=1280, height=720, post=True, vehicles=0)
             for n in range(1, count + 1)]
    return dict(id=i, name=name, weather=0, views=views)


def bounce_walk():
    area = district(0, 2)
    for view in area['views']:
        view.update(exposure=1.015, depthBits=24, planar=512, airMode=0,
                    renderedTriangles=3000, drawCalls=200)
    return area


class CompareEnvironments(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.before, self.after = Path(tmp.name)/'before', Path(tmp.name)/'after'
        self.before.mkdir()
        self.after.mkdir()

    def write(self, directory, *maps, tier=3, browser='156.0', build=None, three='187'):
        build = build or ('a' if directory == self.before else 'b')
        report = dict(sha256=build*64, tier=tier, browser=browser, renderer={'three': three},
                      failures=[], maps=maps)
        (directory/'environments.json').write_text(json.dumps(report), encoding='utf-8')

    def test_weather_is_explicit_and_keeps_both_exposures(self):
        dry, wet = bounce_walk(), bounce_walk()
        wet['weather'] = 1
        wet['views'].reverse()
        for area in (dry, wet):
            for view in area['views']:
                view.update(hdr=True, planarHDR=True)
                if area is wet:
                    view.update(exposure=.9744, airMode=-1)
        self.write(self.before, dry)
        self.write(self.after, wet, build='a')
        with self.assertRaisesRegex(ValueError, 'weather'):
            match(self.before, self.after, walk=True)
        pairs = match(self.before, self.after, walk=True, weather=True)['pairs']
        self.assertEqual([p['path'] for p in pairs], [v['path'] for v in dry['views']])
        self.assertEqual([pairs[0][k]['exposure'] for k in ('old','new')], [1.015, .9744])
        dry['views'][0].update(planar=0, planarHDR=False)
        self.write(self.before, dry)
        self.assertEqual(len(match(self.before, self.after, walk=True, weather=True)['pairs']), 2)
        with self.assertRaisesRegex(ValueError, 'dry then rain'):
            match(self.after, self.before, walk=True, weather=True)
        for cfg in ({'build':'b'}, {'browser':'155'}, {'three':'128'}, {'tier':2}):
            with self.subTest(cfg=cfg), self.assertRaises(ValueError):
                self.write(self.after, wet, **({'build':'a'} | cfg))
                match(self.before, self.after, walk=True, weather=True)
        for key, value in [('hdr', False), ('hdr', 1), ('depthBits', 24.0), ('planarHDR', False),
                           ('planar', 0), ('planar', 256), ('depthBits', 16),
                           ('fov', 35), ('exposure', 0), ('exposure', float('nan'))]:
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, 'view2'):
                modified = json.loads(json.dumps(wet))
                modified['views'][0][key] = value
                self.write(self.after, modified, build='a')
                match(self.before, self.after, walk=True, weather=True)
        wet['views'].append(district(0)['views'][-1])
        self.write(self.after, wet, build='a')
        with self.assertRaisesRegex(ValueError, 'locations'):
            match(self.before, self.after, walk=True, weather=True)

    def test_walk_pairs_by_path_in_original_order(self):
        for i, count in enumerate((29, 2, 3, 4, 5, 6, 1)):
            with self.subTest(district=i, views=count):
                old = district(i, count)
                new = district(i, count if i == 2 else count + 1)
                old['views'].append(old['views'].pop(0))
                new['views'].reverse()
                self.write(self.before, old)
                self.write(self.after, new)
                pairs = match(self.before, self.after, walk=True)['pairs']
                self.assertEqual([p['path'] for p in pairs], [v['path'] for v in old['views']])
                for pair in pairs:
                    self.assertEqual(pair['id'], i)
                    self.assertEqual(pair['old']['path'], pair['new']['path'])

    def test_walk_rejects_missing_or_duplicate_paths(self):
        old, new = district(3, 2), district(3, 3)
        self.write(self.before, old)
        new['views'].pop(0)  # Same count, but an extra view replaced a required view.
        self.write(self.after, new)
        with self.assertRaises(ValueError):
            match(self.before, self.after, walk=True)
        for directory in (self.before, self.after):
            with self.subTest(duplicate=directory.name):
                self.write(self.before, old)
                self.write(self.after, old)
                self.write(directory, dict(old, views=old['views'] + old['views'][:1]))
                with self.assertRaises(ValueError):
                    match(self.before, self.after, walk=True)

    def test_walk_requires_same_single_district_and_settings(self):
        old = district(5, 2)
        self.write(self.before, old)
        for maps in [(district(4, 2),), (dict(old, weather=1),), (dict(old, name='Other'),)]:
            self.write(self.after, *maps)
            with self.subTest(maps=maps), self.assertRaises(ValueError):
                match(self.before, self.after, walk=True)
        self.write(self.after, old, tier=2)
        with self.assertRaises(ValueError):
            match(self.before, self.after, walk=True)
        for key, value in dict(eye=[2, 1.7, 0], feet=[2, 0, 1], target=[1, 1, 2], fov=61,
                               width=960, height=540, post=False, vehicles=1).items():
            new = district(5, 2)
            new['views'][1][key] = value
            self.write(self.after, new)
            with self.subTest(setting=key), self.assertRaises(ValueError):
                match(self.before, self.after, walk=True)

    def test_walk_rejects_invalid_district_or_empty_walk_even_if_both_match(self):
        invalid = district(6, 1)
        invalid['id'] = 7
        invalid['views'][0]['path'] = '7-varn-view1.png'
        for maps in [(invalid,), (district(5), district(6)), (district(5, 0),)]:
            self.write(self.before, *maps)
            self.write(self.after, *maps)
            with self.subTest(maps=maps), self.assertRaises(ValueError):
                match(self.before, self.after, walk=True)

    def test_bounce_review_requires_matching_exposure_at_every_stop(self):
        destination = self.after/'bounce.html'
        for a, b in [(1.015, 1.025), (None, 1.015), (None, None),
                     (0, 0), (-1, -1), (True, True), (float('inf'), float('inf'))]:
            for directory, exposure in [(self.before, a), (self.after, b)]:
                area = bounce_walk()
                if exposure is None:
                    del area['views'][1]['exposure']
                else:
                    area['views'][1]['exposure'] = exposure
                self.write(directory, area)
            with self.subTest(old=a, new=b), self.assertRaisesRegex(ValueError, 'view2'):
                build(self.before, self.after, destination, walk=True, bounce=True)
            self.assertFalse(destination.exists())

    def test_bounce_review_requires_same_browser_passes_and_geometry(self):
        destination = self.after/'bounce.html'
        self.write(self.before, bounce_walk())
        self.write(self.after, bounce_walk(), browser='155.0')
        with self.assertRaisesRegex(ValueError, 'browsers'):
            build(self.before, self.after, destination, walk=True, bounce=True)
        for key in ('depthBits', 'planar', 'airMode', 'drawCalls', 'renderedTriangles'):
            area = bounce_walk()
            area['views'][1][key] += 1
            self.write(self.after, area)
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, key):
                build(self.before, self.after, destination, walk=True, bounce=True)
        self.assertFalse(destination.exists())

    def test_default_requires_seven_districts_with_three_views_each(self):
        maps = [district(i) for i in range(7)]
        self.write(self.before, *maps)
        self.write(self.after, *maps)
        self.assertEqual(len(match(self.before, self.after)['pairs']), 21)
        for invalid in [maps[:1], maps[:-1], maps[:-1] + [district(6, 2)], maps[:-1] + [district(6, 4)]]:
            self.write(self.before, *invalid)
            self.write(self.after, *invalid)
            with self.subTest(maps=len(invalid), views=len(invalid[-1]['views'])), self.assertRaises(ValueError):
                match(self.before, self.after)


if __name__ == '__main__':
    unittest.main()
