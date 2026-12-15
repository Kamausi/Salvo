#!/usr/bin/env python3
"""Render walk audio at film speed from a trusted walk build and its frame logs.

python3 tools/film_sound.py Old-Town.html /tmp/town-film --trace-only
python3 tools/film_sound.py Old-Town.html /tmp/town-film
"""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import wave

from film_old_town import FPS, LENGTH, check_inputs, file_hash


def source(html):
    """Select the embedded simulation, room layout and audio from the exact build."""
    def take(start, end, inclusive=False):
        pos = html.index(start)
        stop = html.index(end, pos + len(start))
        return html[pos:stop + (len(end) if inclusive else 0)]

    def line(start):
        return take(start, '\n')

    return '\n'.join([
        line('const WASM_B64 ='), line('function rng32(seed)'), line('const hash3 = (x, y, z, s)'),
        line('function face(id, cx'), take('function facesOf(b)', 'function fbox('), line('const fpoint ='),
        *(take(f'const {name} =', '\n})();', True)
          for name in ('SalvoRooms', 'SalvoRuntimeContracts', 'RiposteFoley', 'SalvoCombatAudio',
                       'SalvoWorldAudio', 'SalvoAcousticScene')),
        *(take(f'function {name}(', '\n}', True)
          for name in ('vellaraRoomLayout', 'vellaraHousehold', 'vellaraWearSites',
                       'vellaraFooting', 'oldTownWalker', 'updateCombatAudio', 'updateWorldAudio')),
        take('function refreshAcoustics(', 'function combatImpact('),
        line('function vehicleView()'), line('function occluded(pos)'),
    ])


def recording(folder, digest, shots):
    """Validate the cuts before starting Node or Chromium."""
    if shots not in range(1, 6):
        raise ValueError('Expected one to five shots')
    frames = []
    for i in range(shots):
        shot = json.loads((folder / f'shot-{i}.json').read_text())
        if i == 0:
            route = shot.get('route', 'original')
        if shot.get('route', 'original') != route:
            raise ValueError(f'Capture route mismatch in shot {i}')
        if (shot['build'] != digest or shot['fps'] != FPS or len(shot['frames']) != LENGTH
                or not all(f['frame'] == j and f['state'] == 'walk' and not f['paused']
                           and f['actors'] == 1 for j, f in enumerate(shot['frames']))):
            raise ValueError(f'Invalid or mismatched recording in shot {i}')
        check_inputs(shot, i, route)
        if 'videoSha256' in shot:
            clip = folder / f'shot-{i}.mp4'
            if not clip.is_file() or file_hash(clip) != shot['videoSha256']:
                raise ValueError(f'Missing or changed video for shot {i}')
        frames.append(shot['frames'])
    return route, frames


def extract(entry, folder, shots, trace=False):
    html = entry.read_bytes()
    digest = hashlib.sha256(html).hexdigest()
    route, frames = recording(folder, digest, shots)
    code = source(html.decode('utf-8'))
    replay = Path(__file__).with_name('film_sound.js').read_text()
    marker = '/* WALK_SOURCE */'
    if replay.count(marker) != 1:
        raise ValueError('Expected one walk source marker')
    src = '(' + replay.replace(marker, code) + ')'
    if trace:
        script = src+'('+json.dumps(frames)+').then(a=>console.log(JSON.stringify(a)))'
        return json.loads(subprocess.run(['node'], input=script, text=True,
                                         stdout=subprocess.PIPE, check=True).stdout)
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        chrome = os.getenv('CHROMIUM') or shutil.which('chromium')
        browser = p.chromium.launch(executable_path=chrome, args=['--disable-gpu'])
        page = browser.new_page(offline=True, service_workers='block')
        audio = page.evaluate(src, frames)
        audio.update(build=digest, browser=browser.version, route=route)
        browser.close()
    pcm = base64.b64decode(audio.pop('pcm'), validate=True)
    save_mix(folder, shots, audio, pcm)
    return audio


def save_mix(folder, shots, audio, pcm):
    if len(pcm) != shots * 4 * audio['sampleRate'] * 4:
        raise ValueError('Unexpected stereo PCM length')
    audio['pcmSha256'] = hashlib.sha256(pcm).hexdigest()
    # A preview must never replace the full-length mix prepared for delivery.
    stem = 'walk' if shots == 5 else f'walk-preview-{shots}'
    with wave.open(str(folder / f'{stem}.wav'), 'wb') as out:
        out.setparams((2, 2, audio['sampleRate'], 0, 'NONE', 'not compressed'))
        out.writeframes(pcm)
    (folder / f'{stem}-audio.json').write_text(json.dumps(audio, indent=2)+'\n')


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('entry', type=Path)
    p.add_argument('folder', type=Path)
    p.add_argument('--shots', type=int, default=5, choices=range(1, 6))
    p.add_argument('--trace-only', action='store_true')
    a = p.parse_args()
    print(json.dumps(extract(a.entry, a.folder, a.shots, a.trace_only)))
