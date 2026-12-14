#!/usr/bin/env python3
"""Compare Vellara's ground windows from the street and room at native eye height.

python3 tools/window_review.py --source --out /tmp/vellara-glass
python3 tools/window_review.py --entry index.html --out /tmp/vellara-glass
python3 tools/window_review.py --all-shops --out /tmp/vellara-shop-walk
python3 tools/window_review.py --counters --entry index.html --out /tmp/vellara-counter-walk
python3 tools/window_review.py --plan
Supply --fixtures PATH to reuse the JSON from node tools/test_windows.cjs PATH.
Use a dedicated output directory. Open the self-contained windows.html. Add --review to reuse a completed capture.
"""
import argparse
from base64 import b64encode
import json
import math
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from district_review import ROOT, digest, verify_preset


def marks(district, all_shops=False, counters=False):
    """Use only verified native windows for both parallax pairs."""
    counts = {key: sum(f['group'] == key for f in district['fixtures']) for key in ('doors', 'windows')}
    if (counts != {key: district[key] for key in counts} or
            district['trials'] != 4 * sum(counts.values())):
        raise ValueError('Incomplete native opening report')
    def pane(room, face, u):
        for f in district['fixtures']:
            if (f['room'] == room and f['group'] == 'windows' and f['floor'] == 0
                    and f['face'] == face and abs(f['u']-u) < .01):
                return f
        raise ValueError(f'Missing ground window {room} {face} at {u}. Check the installed layout and fixture JSON.')

    def view(f, side, shift):
        # Facade tangent (nz, -nx). Correct the native probe's offset, then
        # aim a little off centre at the same point for each eye.
        nx, nz = {'-x': (-1, 0), '+x': (1, 0), '+z': (0, 1), '-z': (0, -1)}[f['face']]
        line = f['open']
        a, b = line['inside'], line['outside']
        du = f['u'] - line['u']
        cx, cz = (a[0]+b[0])*.5 + nz*du, (a[1]+b[1])*.5 - nx*du
        offset = f['width']*.095
        target = [cx+nz*offset, (f['bottom']+f['top'])*.5+.07, cz-nx*offset]
        # The close native sight probe can crop off both jambs. Back up
        # enough to see the whole reveal, with no change to the player's Y.
        x, z = line[side]
        back = max(0, 1.42-abs((x-cx)*nx+(z-cz)*nz))
        if side == 'inside':
            back = -back
        return [round(v, 6) for v in (x+nx*back+nz*shift, z+nz*back-nx*shift, *target)]

    if counters:
        # Keep the balance on the optical axis while sidestepping outside.
        # Both rays must clear the jambs and sill on BOTH faces of the wall.
        def look_in(room, sign, shift, name):
            f = pane(room, '+z' if sign == 1 else '-z', 1.5)
            (ax, az), (bx, bz) = (f['open'][s] for s in ('inside', 'outside'))
            cx = (ax+bx)*.5 + sign*(f['u']-f['open']['u'])
            cz = (az+bz)*.5
            tx, ty, tz = -7.38*sign, 1.22, 14.77*sign
            x = cx + (cx-tx)*1.42/abs(cz-tz) + sign*shift
            z = cz + 1.42*sign
            for side in (-.09, .09):
                t = (cz+side-z)/(tz-z)
                if not (0 < t < 1 and abs(x+(tx-x)*t-cx) < f['width']*.5-.04
                        and f['bottom']+.04 < 1.62+(ty-1.62)*t < f['top']-.04):
                    raise ValueError('Counter mark blocked in room '+str(room))
            return (name, [round(x, 6), round(z, 6), tx, ty, tz])

        market = pane(16, '+z', 1.5)
        return [
            look_in(16, 1, -.25, 'West Market · outside A'),
            look_in(16, 1, .25, 'West Market · outside B'),
            ('West Market · inside A', view(market, 'inside', -.25)),
            ('West Market · inside B', view(market, 'inside', .25)),
            ('West Market · balance', [-9.45, 13.22, -7.38, 1.2, 14.77]),
            look_in(17, -1, 0, 'East Market · through glass'),
            ('East Market · balance', [9.19, -14.9, 7.4, 1.32, -14.77]),
            ('Well Street · jug', [-22.18, -28.01, -23.625, 1.3, -28.86]),
            ('West bakery · kneading board', [-22.18, -14.01, -23.625, 1.3, -14.86]),
            ('East bakery · shelf', [22.26, 14.85, 23.625, 1.27, 14.8]),
            ('Bakers’ Row · mill poster', [-7.56, -12.45, -6.38, 1.13, -12]),
            ('Market house · fruit', [22.36, -9.6, 23.625, 1.32, -9.23]),
            ('Little Square · ledgers', [-7.87, 28.14, -6.38, 1.22, 28.77]),
        ]

    baker = pane(10, '-x', 3)
    result = [(f'Bakers’ Row · {side} · {shift:+.2f} m', view(baker, side, shift))
              for side in ('outside', 'inside') for shift in (-.25, .25)]
    if all_shops:
        # Use the opposed sight probes from the collision tests, including
        # the mirrored streets. Only the first shop needs a parallax sweep.
        others = [
            (11, '+x', 3, 'East Bakers’ Row'),
            (12, '+z', -3, 'West Well Street'), (13, '-z', -3, 'East Well Street'),
            (16, '+z', 1.5, 'West Market Street'), (17, '-z', 1.5, 'East Market Street'),
        ]
        for room, face, u, name in others:
            f = pane(room, face, u)
            for side in ('outside', 'inside'):
                result.append((f'{name} · {side}', view(f, side, 0)))
        ground = sum(f['group'] == 'windows' and f['floor'] == 0 for f in district['fixtures'])
        if ground != 1 + len(others):
            raise ValueError('Update the camera list for the new ground windows')
    else:
        result.append(('Well Street · inside to street', view(pane(12, '+z', -3), 'inside', 0)))
    result.extend([
        ('Wine Street · house 4', [-27, 20.76, -24, 1.725, 20.76]),
        ('West perimeter', [-27, -26.466, -30, 1.725, -26.466]),
    ])
    return result


def review(out, district, shots, entry, rain, counters=False):
    report = json.loads((out/'environments.json').read_text())
    level, = report['maps']
    if report['failures'] or level['id'] != 0 or level['portals'] != district['windows'] + district['doors']:
        raise ValueError('Expected a passing Old Town run with the same openings as the native fixtures')
    paths = [f'0-vellara-view{i}.png' for i in range(1, len(shots)+1)]
    preset = dict(tier=3, portals=True, width=1280, height=720, fov=65,
                  views=[dict(view=v[:2], target=v[2:]) for _, v in shots])
    verify_preset(report, level, preset, paths, digest(entry.read_bytes()) if entry else None, rain)
    for left, right in (level['views'][:2], level['views'][2:4]):
        if abs(math.dist(left['eye'][::2], right['eye'][::2]) - .5) > .005 or left['target'] != right['target']:
            raise ValueError('Expected a 50 cm sidestep facing a fixed point')
    frames = []
    for (label, _), frame in zip(shots, level['views']):
        name = frame['path']
        data = (out/name).read_bytes()
        if (digest(data) != frame['sha256'] or abs(frame['feet'][1]) > .025
                or abs(frame['eye'][1] - frame['feet'][1] - 1.62) > .005):
            raise ValueError('Stale or elevated capture '+name)
        frames.append(f'<img alt="{label}" width="1280" height="720" '
                      f'src="data:image/png;base64,{b64encode(data).decode()}" hidden>')
    metadata = b64encode((out/'environments.json').read_bytes()).decode()
    labels = ['Street A','Street B','Room A','Room B'] + [name for name, _ in shots[4:]]
    cue = ('Watch the jamb move across the scale on West Market Street. Follow the same counter '
           'into the room, then compare the East Market window and its balance.' if counters else
           'Watch the doorway and stairs move behind the jamb on Bakers’ Row. '
           'The final two views show open merchandise displays on solid walls.')
    (out/'windows.html').write_text(f"""<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Old Town · Street windows</title>
<style>
*{{box-sizing:border-box}}body{{background:#14191b;color:#f5f1e6;font:16px/1.4 system-ui;
 margin:0 auto;max-width:1380px;padding:clamp(14px,3vw,36px)}}header,nav,footer{{display:flex;
 align-items:center;justify-content:space-between;flex-wrap:wrap;gap:.55rem}}
h1{{font-size:clamp(1.3rem,4vw,2rem);margin:0}}p,footer{{color:#c0c7c9}}
nav{{justify-content:start;margin:.9rem 0}}button{{border-radius:.3rem;border:1px solid #657375;
 padding:.62rem .8rem;font:inherit;font-size:.93rem;color:inherit;background:#20292b;cursor:pointer}}
button:hover,button:focus-visible{{outline:2px solid #f9e7b8;outline-offset:2px}}
[aria-pressed=true]{{background:#f9ce87;color:#202223;border-color:#f9ce87}}
img{{width:100%;height:auto;vertical-align:top}}output,a{{color:#f9ce87}}
footer{{font:13px/1.7 ui-monospace,monospace;margin-top:.7rem}}
</style>
<header><h1>Vellara · Old Town</h1><output aria-live="polite"></output></header>
<nav aria-label="Camera marks">{''.join(f'<button>{name}</button>' for name in labels)}</nav>
<main>{''.join(frames)}</main>
<footer><span>Classic · {'Rain' if rain else 'Dry'} · Tier 3 · 1280 × 720 · Build {report['sha256'][:12]}</span>
<a href="data:application/json;base64,{metadata}" download="environments.json">Download camera records</a></footer>
<p>Use the arrow keys or buttons to compare views. A and B are 50 cm apart. {cue}</p>
<p>In-engine stills at player eye height with the HUD and actors hidden.
The geometry check covered {district['windows']} panes and {district['doors']} doorways.</p>
<script>
const frames = [...document.images], buttons = [...document.querySelectorAll('nav button')];
let current = 0;
function show(index){{
  current = (index + frames.length) % frames.length;
  frames.forEach((img,i)=>{{
    img.hidden = i !== current;
    buttons[i].setAttribute('aria-pressed',String(!img.hidden));
  }});
  document.querySelector('output').textContent = frames[current].alt;
}}
buttons.forEach((b,i)=>b.onclick=()=>show(i));
document.addEventListener('keydown',event=>{{
  if(event.key!=='ArrowLeft' && event.key!=='ArrowRight')return;
  event.preventDefault();
  show(current + (event.key==='ArrowLeft'?-1:1));
  if(buttons.includes(document.activeElement))buttons[current].focus();
}});
show(0);
</script></html>""", encoding='utf-8')
    print(out/'windows.html')


def main():
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument('--source', action='store_true')
    mode.add_argument('--entry', type=Path, default=ROOT/'index.html')
    cli.add_argument('--fixtures', type=Path)
    cli.add_argument('--out', type=Path)
    cli.add_argument('--rain', action='store_true')
    route = cli.add_mutually_exclusive_group()
    route.add_argument('--counters', action='store_true', help='Follow the market balances through glass and visit the counters')
    route.add_argument('--all-shops', action='store_true', help='Check both sides of every ground-floor pane')
    cli.add_argument('--review', action='store_true', help='Verify and package a completed capture')
    cli.add_argument('--plan', action='store_true', help='Print camera marks without running Chromium')
    args = cli.parse_args()
    if not args.out and not args.plan:
        cli.error('Supply --out DIR or use --plan')
    try:
        with TemporaryDirectory() as tmp:
            fixture = args.fixtures or Path(tmp)/'fixtures.json'
            if not args.fixtures:
                subprocess.run(['node', str(ROOT/'tools/test_windows.cjs'), str(fixture)],
                               check=True, stdout=sys.stderr)
            district, = [m for m in json.loads(fixture.read_text())['maps'] if m['map'] == 0]
        shots = marks(district, all_shops=args.all_shops, counters=args.counters)
        if args.plan:
            print(json.dumps(shots, indent=2, ensure_ascii=False))
            return
        entry = None if args.source else args.entry
        cmd = [sys.executable, str(ROOT/'tools/test_environments.py'), str(entry) if entry else '--source',
               '--map', 'vellara', '--portals', '--tier', '3', '--width', '1280', '--height', '720',
               '--fov', '65', '--out', str(args.out)]
        if args.rain:
            cmd.append('--rain')
        for _, v in shots:
            cmd.extend(['--view', *map(str, v)])
        if not args.review:
            subprocess.run(cmd, check=True)
        review(args.out, district, shots, entry, args.rain, args.counters)
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as exc:
        cli.error(str(exc))


if __name__ == '__main__':
    main()
