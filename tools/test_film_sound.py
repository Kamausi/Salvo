"""Offline soundtrack input and output checks without a browser or encoder."""
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
import wave

from film_sound import recording, save_mix
from walk_moves import moves


class WalkSound(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name)

    def cut(self, i, route='deliveries'):
        data = f'clip {i}'.encode()
        (self.folder / f'shot-{i}.mp4').write_bytes(data)
        controls = list(moves(route))[96*i:96*(i+1)]
        frames = [dict(frame=j, state='walk', paused=False, actors=1, tickTime=2345.6 + j * 1000/24,
                       visit=visit, movement=key, mouse=[x, y])
                  for j, (visit, key, x, y) in enumerate(controls)]
        return dict(build='test', fps=24, route=route, frames=frames,
                    videoSha256=hashlib.sha256(data).hexdigest())

    def log(self, i, shot):
        (self.folder / f'shot-{i}.json').write_text(json.dumps(shot))

    def test_delivery_route(self):
        for i in range(5):
            self.log(i, self.cut(i))
        route, cuts = recording(self.folder, 'test', 5)
        self.assertEqual(route, 'deliveries')
        self.assertEqual([rows[0]['visit'] for rows in cuts], list('0KLJ9'))

    def test_legacy_reel_without_route_or_video_digest(self):
        shot = self.cut(0, 'original')
        del shot['route'], shot['videoSha256']
        for row in shot['frames']:
            del row['visit'], row['tickTime']
        self.log(0, shot)
        (self.folder / 'shot-0.mp4').unlink()
        self.assertEqual(recording(self.folder, 'test', 1)[0], 'original')

    def test_mixing_routes_even_in_one_build(self):
        self.log(0, self.cut(0))
        self.log(1, self.cut(1, 'daylight'))
        with self.assertRaisesRegex(ValueError, 'route mismatch in shot 1'):
            recording(self.folder, 'test', 2)

    def test_changed_visit_key_movement_or_mouse(self):
        for j, field, value in [(0, 'visit', 'L'), (7, 'movement', 'a'), (21, 'mouse', [12, 51])]:
            with self.subTest(field=field):
                shot = self.cut(0)
                shot['frames'][j][field] = value
                self.log(0, shot)
                with self.assertRaisesRegex(ValueError, f'inputs changed in shot 0, frame {j}'):
                    recording(self.folder, 'test', 1)

    def test_missing_or_replaced_clip(self):
        self.log(0, self.cut(0))
        path = self.folder / 'shot-0.mp4'
        path.unlink()
        with self.assertRaisesRegex(ValueError, 'video for shot 0'):
            recording(self.folder, 'test', 1)
        path.write_bytes(b'older clip')
        with self.assertRaisesRegex(ValueError, 'video for shot 0'):
            recording(self.folder, 'test', 1)

    def test_delivery_must_identify_the_video(self):
        shot = self.cut(0)
        del shot['videoSha256']
        self.log(0, shot)
        with self.assertRaisesRegex(ValueError, 'Missing video digest'):
            recording(self.folder, 'test', 1)

    def test_delivery_requires_the_recorded_frame_clock(self):
        for value in (None, 'A', 1e20, 0, float('nan')):
            with self.subTest(value=value):
                shot = self.cut(0)
                shot['frames'][11]['tickTime'] = value
                self.log(0, shot)
                with self.assertRaisesRegex(ValueError, 'walk clock in shot 0, frame 11'):
                    recording(self.folder, 'test', 1)

    def test_preview_preserves_full_mix_and_report(self):
        rate = 100
        save_mix(self.folder, 5, {'sampleRate': rate}, bytes(20 * rate * 4))
        save_mix(self.folder, 1, {'sampleRate': rate}, bytes(4 * rate * 4))
        for stem, seconds in [('walk', 20), ('walk-preview-1', 4)]:
            report = json.loads((self.folder / f'{stem}-audio.json').read_text())
            with wave.open(str(self.folder / f'{stem}.wav'), 'rb') as audio:
                self.assertEqual(audio.getnframes(), seconds * rate)
                pcm = audio.readframes(audio.getnframes())
                self.assertEqual(report['pcmSha256'], hashlib.sha256(pcm).hexdigest())


if __name__ == '__main__':
    unittest.main()
