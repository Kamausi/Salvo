"""Verify the stills contract and deterministic, lossless publication without a browser."""
from hashlib import sha256
import json
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile
import zlib

import vellara_stills as stills


def fixture(width, height):
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data))
    header = struct.pack('>IIBBBBB', width, height, 8, 0, 0, 0, 0)
    pixels = zlib.compress(bytes((width + 1) * height))
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) + chunk(b'IDAT', pixels) + chunk(b'IEND', b'')


class MatchedStills(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pixels = fixture(3840, 2160)

    def setUp(self):
        work = TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.root = Path(work.name)
        self.folders = [self.root / 'before', self.root / 'after']
        for folder in self.folders:
            folder.mkdir()
        self.name, (target, lens) = next(iter(stills.plan('district', False)[1].items()))
        self.registered = {self.name: (target, lens)}
        self.view = dict(path=self.name, width=3840, height=2160, fov=lens, target=target,
                         feet=[-1.25, 0, -7.51], eye=[-1.25, 1.62, -7.51], vehicles=1,
                         post=True, hdr=True, depthBits=24, blackSquare=0, exposure=1.015,
                         planar=512, planarHDR=True, airMode=0, sha256=sha256(self.pixels).hexdigest())
        self.area = dict(id=0, name='Vellara', weather=0, boxes=692, portals=70, views=[self.view])
        self.report = dict(maps=[self.area], sha256='e'*64, tier=3, failures=[], renderer='r', browser='b')
        for folder in self.folders:
            (folder / self.name).write_bytes(self.pixels)
            self.write(folder)

    def write(self, folder):
        (folder / 'environments.json').write_text(json.dumps(self.report))

    def inspect(self, folder):
        stills.inspect(folder, 'e'*64, self.registered, False)

    def test_pair_and_package(self):
        for folder in self.folders:
            self.inspect(folder)
        pairs = stills.compare(self.folders)
        paths = [self.root / f'{n}.zip' for n in [1, 2]]
        for path in paths:
            stills.package(path, self.folders, pairs)
            stills.package(path, self.folders, pairs)
            with ZipFile(path) as z:
                self.assertEqual(z.namelist(), ['01-view1-A-before.png', '01-view1-B-after.png'])
                for name in z.namelist():
                    self.assertEqual(z.read(name), self.pixels)
        self.assertEqual(paths[0].read_bytes(), paths[1].read_bytes())
        with ZipFile(paths[1], 'a') as z:
            z.writestr('extra', 'unexpected')
        original = paths[1].read_bytes()
        with self.assertRaises(ValueError):
            stills.package(paths[1], self.folders, pairs)
        self.assertEqual(paths[1].read_bytes(), original)

    def test_build_pose_and_render(self):
        for record, key, value in [
                (self.report, 'sha256', 'a'*64), (self.area, 'weather', 1),
                (self.area, 'boxes', 691), (self.area, 'portals', 69),
                (self.view, 'fov', 55), (self.view, 'eye', [1, 1.62, 2]),
                (self.view, 'target', [0, 0, 0]), (self.view, 'hdr', False),
                (self.view, 'blackSquare', 5), (self.view, 'sha256', 'f'*64)]:
            with self.subTest(key=key):
                old, record[key] = record[key], value
                self.write(self.folders[0])
                with self.assertRaises(ValueError):
                    self.inspect(self.folders[0])
                record[key] = old

    def test_same_settings(self):
        for record, key, value in [(self.report, 'browser', 'other'), (self.report, 'renderer', 'new'),
                                   (self.view, 'planarHDR', False), (self.view, 'airMode', 1),
                                   (self.view, 'exposure', .99), (self.view, 'depthBits', 16),
                                   (self.view, 'vehicles', 0), (self.view, 'feet', [0, 0, 0])]:
            with self.subTest(key=key):
                old, record[key] = record[key], value
                self.write(self.folders[1])
                with self.assertRaises(ValueError):
                    stills.compare(self.folders)
                record[key] = old

    def test_header_and_end(self):
        folder = self.folders[1]
        for data in [fixture(1920, 1080), self.pixels[:-12]]:
            (folder / self.name).write_bytes(data)
            self.view['sha256'] = sha256(data).hexdigest()
            self.write(folder)
            with self.assertRaises(ValueError):
                self.inspect(folder)


if __name__ == '__main__':
    unittest.main()
