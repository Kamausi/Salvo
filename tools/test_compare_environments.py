"""Check A/B capture matching using manifests alone, without Chromium or codecs."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

if __package__:
    from .compare_environments import match
else:
    from compare_environments import match


def district(i, count=3):
    name = ('vellara', 'ferro', 'kessa', 'harra', 'kestrel', 'qarat', 'varn')[i]
    views = [dict(path=f'{i}-{name}-view{n}.png', feet=[n, 0, 0], eye=[n, 1.62, 0],
                  target=[0, 1, n], fov=65, width=1280, height=720, post=True, vehicles=0)
             for n in range(1, count + 1)]
    return dict(id=i, name=name, weather=0, views=views)


class CompareEnvironments(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.before, self.after = Path(tmp.name)/'before', Path(tmp.name)/'after'
        self.before.mkdir()
        self.after.mkdir()

    def write(self, directory, *maps, tier=3):
        build = 'a' if directory == self.before else 'b'
        report = dict(sha256=build*64, tier=tier, failures=[], maps=maps)
        (directory/'environments.json').write_text(json.dumps(report), encoding='utf-8')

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
