"""Decoded timeline and mixed H.264 join checks on tiny clips."""
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from film_old_town import join_cuts, verify_video


class FilmTimeline(unittest.TestCase):
    def setUp(self):
        self.stream = dict(width=64, height=36, nb_frames='3', duration='0.125',
                           avg_frame_rate='24/1', time_base='1/12288', has_b_frames=0)
        self.frames = [dict(width=64, height=36, pts=512*i) for i in range(3)]

    def test_metadata_alone_cannot_hide_a_lost_frame(self):
        with patch('film_old_town.decoded', return_value=(self.stream, self.frames[:-1])):
            with self.assertRaisesRegex(ValueError, 'frame count'):
                verify_video('lost.mp4', 64, 3)

    def test_interior_timestamp_mismatch(self):
        self.frames[1]['pts'] += 1
        with patch('film_old_town.decoded', return_value=(self.stream, self.frames)):
            with self.assertRaisesRegex(ValueError, 'timestamp.*frame 1'):
                verify_video('wrong-pts.mp4', 64, 3)

    def test_decoded_aac_must_follow_the_video_clock(self):
        sound = dict(codec_name='aac', channels=2, sample_rate='48000', time_base='1/48000', duration='0.125')
        blocks = [dict(pts=i*1024, nb_samples=1024) for i in range(6)]
        for problem in ('valid padding', 'missing tail', 'late start'):
            with self.subTest(problem=problem):
                audio = blocks[:-1] if problem == 'missing tail' else blocks
                if problem == 'late start':
                    audio = [dict(block, pts=block['pts'] + 1) for block in blocks]
                with patch('film_old_town.decoded', side_effect=[(self.stream, self.frames), (sound, audio)]):
                    if problem == 'valid padding':
                        verify_video('valid.mp4', 64, 3, audio=True)
                    else:
                        with self.assertRaises(ValueError):
                            verify_video('invalid.mp4', 64, 3, audio=True)


@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'Requires FFmpeg and FFprobe')
class FilmJoin(unittest.TestCase):
    def test_resumed_low_memory_capture_keeps_every_picture(self):
        def hashes(path):
            result = subprocess.check_output([
                'ffmpeg', '-v', 'error', '-threads', '1', '-i', str(path),
                '-threads', '1', '-f', 'framemd5', '-'], text=True)
            return [line.split()[-1] for line in result.splitlines() if not line.startswith('#')]

        with TemporaryDirectory() as folder:
            root = Path(folder)
            delays, original = {}, {}
            for name, opts in [('normal', ['-bf', '3']), ('low', ['-tune', 'zerolatency', '-refs', '1'])]:
                clip = root / f'{name}.mp4'
                subprocess.run([
                    'ffmpeg', '-nostdin', '-v', 'error', '-filter_threads', '1', '-f', 'lavfi',
                    '-i', 'testsrc2=s=64x36:r=24', '-frames:v', '12', '-c:v', 'libx264',
                    '-threads', '1', '-preset', 'fast', *opts, str(clip)], check=True)
                delays[name] = verify_video(clip, 64, 12)
                original[name] = hashes(clip)
            self.assertGreater(delays['normal'], delays['low'])
            playlist, target = root / 'cuts.txt', root / 'joined.mp4'
            order = ['low', 'normal', 'low']
            playlist.write_text(''.join(f"file '{name}.mp4'\n" for name in order))
            join_cuts(playlist, target, [delays[name] for name in order])
            verify_video(target, 64, 36)
            self.assertEqual(hashes(target), [h for name in order for h in original[name]])


if __name__ == '__main__':
    unittest.main()
