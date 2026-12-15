#!/usr/bin/env python3
"""Pair a two-column, three-row art board with one district's verified game captures.

Labels and cell numbers follow the order of views in environments.json. Cells
count across each row, starting at 1. The HTML contains all of its assets.

python3 tools/district_review.py --capture ferro --out /tmp/ferro --entry index.html
python3 tools/district_review.py --capture ferro --out /tmp/ferro --source
python3 tools/district_review.py --review vellara --out /tmp/vellara
python3 tools/district_review.py --capture vellara --rain --out /tmp/vellara-rain
python3 tools/district_review.py --review vellara --rain --out /tmp/vellara-rain
python3 tools/district_review.py BOARD CAMERA_DIR OUTPUT.html --labels A B C D E F

Presets use docs/visual-targets/<district>-views.json. List ground views [x,z]
before landings [building,floor]. Each target is a world-space [x,y,z] point.
Optionally name a 2×2 detailBoard and give selected views a detail number (1–4).
Optionally supply a roomBoard for close-ups and roomCell numbers (1–4).
Only dry runs embed an optional 2×2 courtBoard for views with courtCell (1–4).
Only rainy runs embed an optional 2×2 rainBoard for views with rainCell (1–4).
Each view opens on the most specific target and keeps its original study.
The Vellara preset also offers the Pier 07 in-engine benchmark (P). To rebuild
a review from an existing complete preset capture, use --review instead of
--capture. Supplying --entry also checks the recorded build against that file.
Keep dry and rainy captures in separate directories. Both commands expect dry
weather by default. Include --rain for both capture and review of a rainy run.
"""
import argparse
from base64 import b64encode
import json
import math
from pathlib import Path
import re
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory

if __package__:
    from .visual_review import DOCS, KEYS, PIER, ROOT, digest, encode
else:
    from visual_review import DOCS, KEYS, PIER, ROOT, digest, encode


# Match by shot, never by position in the gallery. Compare the treatment
# of similar subjects, even where the two locations differ architecturally.
VELLARA_PAIRS = {
    'Fountain Square': ('inland', 'Canopy shadows and paving contact'),
    'Opposite arcade': ('lane', 'Arcade depth and shadow detail'),
    'Stone tree beds': ('entry', 'Foliage edges and stonework'),
    'Market alley': ('lane', 'Street depth and overhead lines'),
    'Fruit stall': ('entry', 'Awning shade and focal contrast'),
    'Under the awning': ('workshop', 'Open shade against bright streets'),
    'Citrus baskets': ('bench', 'Small props and contact shadows'),
    'Cantina': ('slip', 'Shelf detail across a deep interior'),
    'Wine Street stairs': ('slip', 'Light falloff and route clarity'),
    'Market Street grocer': ('bench', 'Counter wear and prop scale'),
    'Well Street counter': ('bench', 'Glaze and metal highlights'),
    'Bakers’ Row': ('bench', 'Surface grain and object contact'),
    'Shop 16 · Before collapse': ('inland', 'Facade depth and corner joints'),
    'Tanners’ Lane': ('plans', 'Wall displays and local lighting'),
    'Belfries': ('quay', 'Skyline silhouettes and distant haze'),
    'Lantern corner': ('entry', 'Wall lanterns against daylight'),
    'East Gate · first steps': ('entry', 'First sightline and landmarks'),
    'West Gate · spawn': ('lane', 'Sunlit route and shaded entries'),
    'West Well Street': ('inland', 'Street enclosure and paving scale'),
    'East Well Street': ('lane', 'Facade rhythm and distant detail'),
    'East courtyard · return': ('inland', 'Courtyard enclosure and shade'),
    'Bell Tower · rear': ('entry', 'Secondary facades and wall wear'),
    'West Laundry Alley': ('lane', 'Overhead lines and alley depth'),
    'East Well Street · back room': ('workshop', 'Dim walls and bright openings'),
    'East Bakers’ Row · interior': ('warehouse', 'Threshold light and stone texture'),
    'West Market Street · interior': ('slip', 'Shelf shadows and floor bounce'),
    'Upstairs tailor': ('boat', 'Window light on a furnished work area'),
    'Clock tower · Floor I': ('warehouse', 'Stone relief at bright openings'),
    'Clock tower · Floor II': ('boat', 'Window light and timber structure'),
}


def add_pier(run, pairs=VELLARA_PAIRS, save=None):
    # Only the standing camera stops in the published walk qualify. This
    # excludes archival renders, before images and the match with HUD.
    plan = (PIER/'docs/walk.js').read_text(encoding='utf-8')
    views = json.loads(plan.split('const pierWalk=', 1)[1].strip().removesuffix(';'))['views']
    names = {v['id']: v['title'] for v in views}
    stills = {}
    for frame in run['frames']:
        pair = pairs.get(frame['label'])
        if not pair or pair[0] not in names:
            raise ValueError('Missing Pier 07 comparison for '+frame['label'])
        key, cue = pair
        frame.update(pier=key, cue=cue)
        if key in stills:
            continue
        path = PIER/'docs/stills'/f'{key}.jpg'
        if path.is_symlink() or not path.is_file():
            raise ValueError('Missing Pier 07 still '+path.name)
        raw = path.read_bytes()
        if not raw.startswith(b'\xff\xd8\xff') or not raw.endswith(b'\xff\xd9'):
            raise ValueError('Invalid Pier 07 still '+path.name)
        # Embed each original JPEG once. Its SHA-256 also identifies the
        # exact file viewed offline, without a second lossy conversion.
        src = save(path, raw) if save else 'data:image/jpeg;base64,'+b64encode(raw).decode('ascii')
        stills[key] = dict(title=names[key], path=path.relative_to(ROOT).as_posix(),
                           sha256=digest(raw), src=src)
    run['pier'] = stills


def webp(path):
    return 'data:image/webp;base64,' + b64encode(encode(path, quality=93)).decode('ascii')


def validate_coverage(count, labels, cells):
    if (count < 6 or len(labels) != count or
            any(not isinstance(s, str) or not s.strip() for s in labels)):
        raise ValueError(f'Supply at least six captures and one label for each of the {count} views')
    if len(cells) != count or any(type(c) is not int for c in cells) or set(cells) != set(range(1,7)):
        raise ValueError('Cover all six board cells and supply one --cells number per capture')


def validate_details(count, board, details, field='detail'):
    if board is None and details is None:
        return
    if (not board or not details or len(details) != count or not any(details)
            or any(n is not None and (type(n) is not int or not 1 <= n <= 4) for n in details)):
        raise ValueError(f'Supply a 2×2 {field} board and a matching list of {field} cells (1–4)')


def detail_cells(preset, field='detail'):
    cells = []
    for v in preset['views']:
        if field in v and v[field] is None:
            raise ValueError(f'Omit {field} for views with only a study reference')
        cells.append(v.get(field))
    return cells if any(n is not None for n in cells) else None


def vector(v, n):
    return (isinstance(v, list) and len(v) == n and
            all(type(x) in (int, float) and math.isfinite(x) for x in v))


def camera_args(key, preset, rain=False):
    """Match the ground-first ordering and file numbering of test_environments.py."""
    views = preset['views']
    if not isinstance(views, list) or any(not isinstance(v, dict) for v in views):
        raise ValueError('Expected a list of named cameras')
    validate_coverage(len(views), [v['label'] for v in views], [v['cell'] for v in views])
    validate_details(len(views), preset.get('detailBoard'), detail_cells(preset))
    validate_details(len(views), preset.get('roomBoard'), detail_cells(preset, 'roomCell'), 'room')
    validate_details(len(views), preset.get('courtBoard'), detail_cells(preset, 'courtCell'), 'court')
    validate_details(len(views), preset.get('rainBoard'), detail_cells(preset, 'rainCell'), 'rain')
    if (any(type(preset[k]) is not int or preset[k] <= 0 for k in ('width','height','tier'))
            or preset['tier'] > 3 or type(preset['fov']) not in (int, float)
            or not 0 < preset['fov'] < 180 or type(preset['portals']) is not bool):
        raise ValueError('Invalid preset dimensions, tier, field of view or portal flag')
    args = ['--map', key]
    if rain:
        args.append('--rain')
    for k in ('width','height','tier','fov'):
        args.extend(['--'+k, str(preset[k])])
    if preset['portals']:
        args.append('--portals')
    seen, paths = set(), []
    landings = 0
    for i, v in enumerate(views, 1):
        if ('view' in v) == ('landing' in v):
            raise ValueError(f'Camera {i} needs one view or landing')
        kind = 'landing' if 'landing' in v else 'view'
        point, target = v[kind], v['target']
        if not vector(point, 2) or not vector(target, 3):
            raise ValueError(f'Invalid coordinates at camera {i}')
        if (kind, *point) in seen:
            raise ValueError(f'Duplicate camera position at {i}')
        seen.add((kind, *point))
        if kind == 'landing':
            if any(type(n) is not int for n in point) or point[0] < 0 or point[1] < 1:
                raise ValueError('Expected a building ID and an upper floor')
            landings += 1
            stem = f'landing-{point[0]}-{point[1]}-{landings}'
        else:
            if landings:
                raise ValueError('Ground views must precede landings')
            stem = f'view{i}'
        args.extend(['--'+kind, *map(str, point+target)])
        paths.append(f'{KEYS.index(key)}-{key}-{stem}.png')
    return args, paths


def verify_weather(level, rain):
    observed = level.get('weather')
    if type(observed) is not int or observed != int(rain):
        raise ValueError(f'Expected {"rain" if rain else "dry"} weather, got {observed!r}')


def verify_preset(report, level, preset, paths, entry_hash, rain=False):
    verify_weather(level, rain)
    if (entry_hash and report['sha256'] != entry_hash) or report['tier'] != preset['tier']:
        raise ValueError('Capture build or tier does not match the requested run')
    if preset['portals'] and (type(level.get('portals')) is not int or level['portals'] <= 0):
        raise ValueError('Missing portal checks')
    if [v['path'] for v in level['views']] != paths:
        raise ValueError('Unexpected or missing camera captures')
    for v, mark in zip(level['views'], preset['views']):
        if (any(v[k] != preset[k] for k in ('width','height','fov')) or v['target'] != mark['target']
                or not vector(v['feet'], 3) or not vector(v['eye'], 3)
                or v['eye'][::2] != v['feet'][::2] or v['eye'] == v['target']
                or ('view' in mark and math.dist(v['feet'][::2], mark['view']) > .025)
                or ('landing' in mark and v['feet'][1] <= 0)
                or type(v['renderedTriangles']) is not int or v['renderedTriangles'] <= 0
                or type(v['blackSquare']) is not int or not 0 <= v['blackSquare'] < 36):
            raise ValueError('Unchecked, empty or mismatched camera '+v['path'])
    if len({tuple(v['eye']) for v in level['views']}) != len(paths):
        raise ValueError('Duplicate camera eye positions')
    if len({v['sha256'] for v in level['views']}) != len(paths):
        raise ValueError('Duplicate image digests')


def preset_board(name):
    board = (DOCS/name).resolve(strict=True)
    if board.parent != DOCS:
        raise ValueError('Choose a board in docs/visual-targets')
    return board


def capture(key, directory, entry=None, source=False, review=False, rain=False):
    preset = json.loads((DOCS/f'{key}-views.json').read_text(encoding='utf-8'))
    args, paths = camera_args(key, preset, rain)
    board = preset_board(preset['board'])
    detail_board = preset_board(preset['detailBoard']) if 'detailBoard' in preset else None
    room_board = preset_board(preset['roomBoard']) if 'roomBoard' in preset else None
    court_board = preset_board(preset['courtBoard']) if not rain and 'courtBoard' in preset else None
    rain_board = preset_board(preset['rainBoard']) if rain and 'rainBoard' in preset else None
    check_entry = not source and (not review or entry is not None)
    entry = (entry or ROOT/'index.html').resolve()
    output = directory/'review.html'
    if not source and output.resolve() == entry:
        raise ValueError('Choose an output directory separate from the entry HTML')
    entry_hash = digest(entry.read_bytes()) if check_entry else None
    directory.mkdir(parents=True, exist_ok=True)
    # Isolate this run from old files. Publish the review last, after all
    # requested frames have passed the camera, PNG and digest checks.
    with TemporaryDirectory(dir=directory) as scratch:
        stage = Path(scratch)
        if not review:
            subprocess.run([sys.executable, str(ROOT/'tools/test_environments.py'),
                            '--source' if source else str(entry), '--out', scratch, *args], check=True)
        build(board, directory if review else stage, stage/output.name, [v['label'] for v in preset['views']],
              [v['cell'] for v in preset['views']], expected=(preset, paths, entry_hash), rain=rain,
              detail_board=detail_board, details=detail_cells(preset), pier=key=='vellara',
              room_board=room_board, rooms=detail_cells(preset, 'roomCell'),
              court_board=court_board, court_cells=detail_cells(preset, 'courtCell') if not rain else None,
              rain_board=rain_board, rain_cells=detail_cells(preset, 'rainCell') if rain else None)
        if not review:
            for name in [*paths, 'environments.json']:
                (stage/name).replace(directory/name)
        (stage/output.name).replace(output)
    print(output)


def load_run(directory, labels, cells, expected=None, *, rain=None):
    report = json.loads((directory/'environments.json').read_text(encoding='utf-8'))
    if report['failures'] != [] or len(report['maps']) != 1:
        raise ValueError('Supply one passing district run')
    level, = report['maps']
    i = level['id']
    if type(i) is not int or not 0 <= i < len(KEYS):
        raise ValueError('Unknown district')
    views = level['views']
    if cells is None:
        cells = list(range(1, 7))
    validate_coverage(len(views), labels, cells)
    if expected is not None:
        verify_preset(report, level, *expected, rain=bool(rain))
    elif rain is not None:
        verify_weather(level, rain)
    if not re.fullmatch('[0-9a-f]{64}', report['sha256']) or report['tier'] not in (1,2,3):
        raise ValueError('Invalid build digest or graphics tier')
    seen = set()
    frames = []
    for v, label, cell in zip(views, labels, cells):
        name = v['path']
        if not re.fullmatch(rf'{i}-{KEYS[i]}-[a-zA-Z0-9-]+\.png', name) or name in seen:
            raise ValueError('Unexpected or duplicate capture filename')
        seen.add(name)
        frame = directory/name
        if frame.is_symlink() or not frame.is_file():
            raise ValueError('Expected local capture '+name)
        raw = frame.read_bytes()
        if digest(raw) != v['sha256']:
            raise ValueError('Stale capture '+name)
        size = v['width'], v['height']
        if (len(raw) < 24 or raw[:8] != b'\x89PNG\r\n\x1a\n' or
                struct.unpack('>II', raw[16:24]) != size):
            raise ValueError('Image size or format mismatch for '+name)
        eye = v['eye'][1] - v['feet'][1]
        if not (math.isfinite(eye) and eye > 0 and 0 < v['fov'] < 180
                and type(v['drawCalls']) is int and v['drawCalls'] > 0):
            raise ValueError('Invalid camera metadata for '+name)
        frames.append(dict(label=label.strip(), cell=cell, path=name, sha256=v['sha256'],
                           width=size[0], height=size[1], eye=f'{eye:.2f}', fov=v['fov'],
                           floor=f"{v['feet'][1]:.2f}", calls=v['drawCalls']))
    return dict(name=level['name'], build=report['sha256'], tier=report['tier'],
                weather=level['weather'], frames=frames)


def add_board(run, key, path):
    board = path.resolve(strict=True)
    if board.suffix.lower() not in ('.png','.jpg','.jpeg','.webp'):
        raise ValueError('Use a PNG, JPEG or WebP art board')
    run[key+'Hash'] = digest(board.read_bytes())
    run[key] = webp(board)


def build(board, directory, out, labels, cells=None, *, expected=None, detail_board=None,
          details=None, pier=False, rain=None, room_board=None, rooms=None,
          rain_board=None, rain_cells=None, court_board=None, court_cells=None):
    directory = directory.resolve(strict=True)
    if out.suffix.lower() != '.html' or out.is_symlink():
        raise ValueError('Choose a separate .html output file')
    validate_details(len(labels), detail_board, details)
    validate_details(len(labels), room_board, rooms, 'room')
    validate_details(len(labels), court_board, court_cells, 'court')
    validate_details(len(labels), rain_board, rain_cells, 'rain')
    run = load_run(directory, labels, cells, expected, rain=rain)
    if pier:
        add_pier(run)
    add_board(run, 'board', board)
    for key, field, path, indices in [('detailBoard', 'detail', detail_board, details),
                                     ('roomBoard', 'roomCell', room_board, rooms),
                                     ('courtBoard', 'courtCell', None if rain else court_board, court_cells),
                                     ('rainBoard', 'rainCell', rain_board if rain else None, rain_cells)]:
        if path is not None:
            add_board(run, key, path)
            for frame, number in zip(run['frames'], indices):
                if number is not None:
                    frame[field] = number
    for frame in run['frames']:
        frame['src'] = webp(directory/frame['path'])
    # Never interpolate a label as HTML, even in a non-executable script.
    data = json.dumps(run, allow_nan=False, separators=(',', ':')).replace('<', r'\u003c')
    out.write_text(PAGE.replace('@@DATA@@', data), encoding='utf-8')


PAGE = r"""<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>SALVO · District review</title>
<style>
:root{color-scheme:dark;--paper:#f1eee7;--sub:#b6bdbe;--gold:#f4c374;--rule:#3c4244;--ground:#14181a}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;background:var(--ground);color:var(--paper);font:15px/1.4 system-ui,sans-serif}
main{max-width:2250px;margin:auto;padding:0 clamp(15px,3vw,64px) 22px}
header,.head,figcaption,.pager,.modes,footer,.brand{display:flex;align-items:center;gap:14px}
header,.head,figcaption,footer{justify-content:space-between}
header{padding:19px 0;border-bottom:1px solid var(--rule)}
strong{font:900 24px/1 'Arial Black',Arial,sans-serif;letter-spacing:.1em}
strong:before{content:"";display:inline-block;width:25px;height:17px;margin-right:12px;transform:skewX(-22deg);background:repeating-linear-gradient(to right,var(--gold) 0 5px,transparent 5px 9px)}
.mono,figcaption,footer{font:600 11px/1.4 ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase}
.sub,footer{color:var(--sub)}
#place,#count,.game b{color:var(--gold)}
button{padding:0;background:transparent;border:0;font:inherit;color:inherit;cursor:pointer}
button:focus-visible{outline:3px solid var(--paper);outline-offset:3px}
.pager button,.modes button{border:1px solid var(--rule);min-height:39px;min-width:42px}
.pager button{font:22px/1 system-ui}
.pager button:hover,.modes button:hover{border-color:var(--gold);color:var(--gold)}
.head{margin:23px 0;align-items:end;flex-wrap:wrap}
h1{font-size:clamp(26px,3.1vw,56px);line-height:1.12;letter-spacing:-.04em;margin:5px 0 0;overflow-wrap:anywhere}
.modes{gap:4px}
.modes button{padding:9px 15px;font-size:13px;font-weight:600}
.modes [aria-pressed=true]{background:var(--paper);border-color:var(--paper);color:var(--ground)}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(14px,1.35vw,28px)}
.pair:not([data-mode=both]){grid-template-columns:minmax(0,1fr);max-width:min(100%,132vh);margin:auto}
.pair[data-mode=art] .game,.pair[data-mode=game] .art{display:none}
figure{margin:0;min-width:0}
figcaption{margin-bottom:8px}
.pair.has-details figcaption{min-height:34px;gap:6px;flex-wrap:wrap}
#refs:not([hidden]){display:flex;gap:3px;flex-wrap:wrap}
#refs button{padding:7px 9px;border:1px solid var(--rule);font:600 12px/1.4 system-ui}
#refs button[aria-pressed=true]{background:var(--gold);color:var(--ground);border-color:var(--gold)}
#refs button:hover{border-color:var(--gold)}
.frame{display:grid;place-items:center;width:100%;aspect-ratio:16/9;overflow:hidden;background:#090b0c;cursor:zoom-in}
.pair:not([data-mode=both]) .frame{cursor:zoom-out}
.frame img{display:block}
#capture,#benchmark{width:100%;height:100%;object-fit:contain;min-height:0;min-width:0}
#cue{color:var(--gold)}
.pair[data-mode=game]+#meta #cue{display:none}
#metrics{margin-left:auto}
@media(max-width:1060px){.has-pier #referenceLabel{display:none}.has-pier #cell{letter-spacing:0;font-size:10px}}
#crop{display:block;position:relative;overflow:hidden}
#sheet{position:absolute;width:200%;max-width:none}
#meta{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:5px 14px;
 margin:13px 0 19px;color:var(--sub);font-size:13px;text-align:right;font-variant-numeric:tabular-nums}
nav{display:flex;gap:12px;overflow-x:auto;padding:9px 5px 12px;margin:0 -5px;scrollbar-width:thin;scroll-snap-type:x proximity}
nav button{flex:1 0 clamp(116px,10vw,200px);min-width:0;text-align:left;scroll-snap-align:start;align-self:start}
nav img{width:100%;height:auto;aspect-ratio:16/9;object-fit:contain;background:#0f1113;display:block}
nav button[aria-current=true] img,nav button:hover img{outline:2px solid var(--gold);outline-offset:-2px}
nav b{flex-shrink:0}
nav span{display:flex;align-items:baseline;gap:7px;color:var(--sub);font-size:13px;margin-top:7px;overflow-wrap:anywhere}
nav button[aria-current=true] span,nav button:hover span{color:var(--gold)}
footer{padding-top:16px;border-top:1px solid var(--rule);margin-top:17px;flex-wrap:wrap;font-size:10px}
details{margin-top:13px;font-size:12px;color:var(--sub)}
summary{cursor:pointer;width:fit-content}
pre{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.65}
@media(max-width:780px){
 .pair{grid-template-columns:minmax(0,1fr)}
 .brand .sub,footer .keys{display:none}
 .head{margin:17px 0}
 .modes{width:100%}.modes button{flex:1;padding:8px 4px}
 #meta{text-align:left;font-size:12px;margin:10px 0}
 #metrics{margin-left:0}
 #refs button{padding-inline:6px}
 .pager{gap:9px}header{padding:11px 0}strong{font-size:20px}
}
</style>
<main>
<header>
 <div class="brand"><strong>SALVO</strong><span class="mono sub">Environment review</span></div>
 <div class="pager"><button id="back" aria-label="Previous view">←</button>
 <span id="count" class="mono"></span><button id="next" aria-label="Next view">→</button></div>
</header>
<div class="head">
 <div><div id="place" class="mono"></div><h1 aria-live="polite"></h1></div>
 <div class="modes" role="group" aria-label="Comparison layout">
  <button data-layout="both">Compare</button><button data-layout="art">Reference</button>
  <button data-layout="game">In game</button>
 </div>
</div>
<section class="pair" aria-label="Image comparison" data-mode="both">
 <figure class="art">
  <figcaption><b id="referenceLabel">Art target</b>
   <span id="refs" role="group" aria-label="Comparison reference" hidden>
    <button data-ref="board">Study</button><button data-ref="detailBoard">Detail</button>
    <button data-ref="roomBoard" hidden>Room</button>
    <button data-ref="courtBoard" hidden>Court</button>
    <button data-ref="rainBoard" hidden>Rain</button>
    <button data-ref="pier" id="pier" hidden>Pier 07</button>
   </span>
   <span id="cell" class="sub"></span>
  </figcaption>
  <button class="frame" data-focus="art">
   <span id="crop"><img id="sheet" alt=""></span>
   <img id="benchmark" alt="" hidden>
  </button>
 </figure>
 <figure class="game">
  <figcaption><b id="gameLabel">In game</b><span id="size" class="sub"></span></figcaption>
  <button class="frame" data-focus="game"><img id="capture" alt=""></button>
 </figure>
</section>
<div id="meta"><span id="cue"></span><span id="metrics"></span></div>
<nav aria-label="Choose a camera view"></nav>
<footer>
 <span id="build"></span>
 <span class="keys">← → Browse &nbsp; · &nbsp; A Reference &nbsp; · &nbsp; G Game<span id="pierHint" hidden> &nbsp; · &nbsp; P Pier 07</span> &nbsp; · &nbsp; Esc Compare</span>
</footer>
<details><summary>Original files · SHA-256</summary><pre id="hashes"></pre></details>
<noscript>Enable JavaScript to browse this offline review.</noscript>
</main>
<script id="run" type="application/json">@@DATA@@</script>
<script>
'use strict';
const get=s=>document.querySelector(s);
const run=JSON.parse(get('#run').textContent), frames=run.frames;
const pair=get('.pair'),nav=get('nav'),sheet=get('#sheet'),crop=get('#crop');
const modes=[...document.querySelectorAll('[data-layout]')];
const photos=[...document.querySelectorAll('[data-focus]')];
const refs=[...document.querySelectorAll('[data-ref]')];
const number=n=>String(n).padStart(2,'0');
let index=0,showPier=false;
const locationLabel=run.name+' · '+(run.weather===1?'Rain':'Dry');
document.title='SALVO · '+locationLabel+' · Environment review';
get('#place').textContent=locationLabel;
get('#build').textContent='Build '+run.build.slice(0,12)+' · Tier '+run.tier+' · HUD hidden';
get('#build').title='SHA-256 '+run.build;
const titles=run.boardTitles||{};
const boardRows=key=>key==='board'?(run.boardRows||3):2;
for(const button of refs){
  if(titles[button.dataset.ref])button.textContent=titles[button.dataset.ref];
}
const boardNames={board:'Board',detailBoard:'Detail',roomBoard:'Room',courtBoard:'Court',rainBoard:'Rain',...titles};
get('#hashes').textContent=['Build   '+run.build,
  ...Object.keys(boardNames).filter(k=>run[k+'Hash']).map(k=>boardNames[k].padEnd(8)+' '+run[k+'Hash']),
  ...frames.map(v=>v.path+'   '+v.sha256),
  ...(run.pier?['','Pier 07 · WebGL stills · 1.65 m eye · HUD and actors hidden',
    'Captured with modes/pier-07/tools/stills.py from the documented walk',
    ...Object.values(run.pier).map(v=>v.path+'   '+v.sha256)]:[])].join('\n');
pair.classList.toggle('has-details',!!run.detailBoard||!!run.roomBoard||!!run.courtBoard||!!run.rainBoard||!!run.pier);
pair.classList.toggle('has-pier',!!run.pier);
get('#pierHint').hidden=get('#pier').hidden=!run.pier;
sheet.onload=()=>{
  const rows=boardRows(sheet.dataset.board);
  const ratio=sheet.naturalWidth*rows/(sheet.naturalHeight*2);
  crop.style.width=Math.min(100,ratio*900/16)+'%';
  crop.style.height=Math.min(100,1600/(9*ratio))+'%';
};
const buttons=frames.map((frame,i)=>{
  const button=document.createElement('button'),thumb=new Image();
  thumb.src=frame.src;thumb.alt='';
  const text=document.createElement('span'),prefix=document.createElement('b');
  prefix.className='mono';prefix.textContent=number(i+1);
  text.append(prefix,frame.label);
  button.append(thumb,text);
  button.onclick=()=>select(i);
  nav.append(button);
  return button;
});
function layout(mode){
  pair.dataset.mode=mode;
  modes.forEach(b=>b.setAttribute('aria-pressed',b.dataset.layout===mode));
  photos.forEach(b=>b.setAttribute('aria-label',mode==='both'?
    (b.dataset.focus==='art'?'Enlarge reference':'Enlarge game capture'):'Return to comparison'));
}
// Most specific board first. Only the matching weather's board is embedded.
const fields={rainBoard:'rainCell',courtBoard:'courtCell',roomBoard:'roomCell',detailBoard:'detail',board:'cell'};
const cues={
  rainBoard:'Compare mist layers, wet cobbles and roof separation',
  courtBoard:'Compare greenery, shaded thresholds and the route to the cart',
  ...run.cues
};
function target(v){
  return Object.keys(fields).find(key=>v[fields[key]]);
}
function reference(key){
  const v=frames[index],photo=get('#benchmark');
  showPier=key==='pier';
  get('#refs').hidden=target(v)==='board'&&!run.pier;
  refs.forEach(b=>{
    if(b.dataset.ref!=='pier')b.hidden=!v[fields[b.dataset.ref]];
    b.setAttribute('aria-pressed',b.dataset.ref===key);
  });
  crop.hidden=showPier;
  photo.hidden=!showPier;
  get('#referenceLabel').textContent=showPier?'Benchmark':'Art target';
  get('#gameLabel').textContent=showPier?run.name:'In game';
  get('#cue').textContent=showPier?v.cue:cues[key]||'';
  if(showPier){
    const ref=run.pier[v.pier];
    get('#cell').textContent=ref.title;
    photo.alt='Pier 07 · '+ref.title+' · in-engine capture';
    photo.title=ref.path;
    if(photo.dataset.id!==v.pier){
      photo.dataset.id=v.pier;
      photo.src=ref.src;
    }
    return;
  }
  const rows=boardRows(key);
  const cell=v[fields[key]]-1;
  get('#cell').textContent=(target(v)==='board'?'Board ':'')+number(cell+1)+' / '+number(rows*2);
  sheet.style.height=rows*100+'%';
  sheet.style.left=-(cell%2)*100+'%';
  sheet.style.top=-Math.floor(cell/2)*100+'%';
  sheet.alt=v.label+' · '+(titles[key]||{rainBoard:'rain',courtBoard:'courtyard',board:'study'}[key]||'detail')+' target';
  if(sheet.dataset.board!==key){
    sheet.dataset.board=key;
    sheet.src=run[key];
  }
}
function select(n){
  index=(n+frames.length)%frames.length;
  const v=frames[index];
  get('h1').textContent=v.label;
  get('#count').textContent=number(index+1)+' / '+number(frames.length);
  get('#size').textContent=v.width+' × '+v.height;
  reference(showPier?'pier':target(v));
  const capture=get('#capture');
  capture.src=v.src;capture.alt=v.label+' · in-game capture';capture.title=v.path;
  get('#metrics').textContent='Eye height '+v.eye+' m · Floor '+v.floor+' m · '+v.fov+
    '° vertical FOV · '+v.calls+' draw calls';
  buttons.forEach((b,i)=>b.setAttribute('aria-current',i===index));
  const b=buttons[index];
  nav.scrollLeft=Math.max(0,b.offsetLeft-nav.offsetLeft-(nav.clientWidth-b.offsetWidth)/2);
  if(nav.contains(document.activeElement))b.focus({preventScroll:true});
}
get('#back').onclick=()=>select(index-1);
get('#next').onclick=()=>select(index+1);
modes.forEach(b=>b.onclick=()=>layout(b.dataset.layout));
refs.forEach(b=>b.onclick=()=>reference(b.dataset.ref));
photos.forEach(b=>b.onclick=()=>layout(pair.dataset.mode==='both'?b.dataset.focus:'both'));
document.addEventListener('keydown',event=>{
  if(event.altKey||event.metaKey||event.ctrlKey)return;
  const key=event.key.toLowerCase();
  if(key==='arrowleft'||key==='arrowright'){
    event.preventDefault();select(index+(key==='arrowleft'?-1:1));
  }else if(key==='p'&&run.pier&&!event.repeat){
    if(pair.dataset.mode==='game')layout('both');
    reference(!showPier?'pier':target(frames[index]));
  }else if(key==='escape'||key==='a'||key==='g'){
    const mode=key==='a'?'art':key==='g'?'game':'both';
    if(pair.contains(document.activeElement)&&mode!=='both')modes.find(b=>b.dataset.layout===mode).focus();
    layout(mode);
  }
});
layout('both');select(0);
</script>
</html>
"""


def main():
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    cli.add_argument('board', type=Path, nargs='?')
    cli.add_argument('camera_dir', type=Path, nargs='?')
    cli.add_argument('output', type=Path, nargs='?')
    cli.add_argument('--labels', nargs='+')
    cli.add_argument('--cells', type=int, nargs='+', choices=range(1,7))
    cli.add_argument('--detail-board', type=Path, help='Supplementary 2×2 board for existing captures')
    cli.add_argument('--details', type=int, nargs='+', choices=range(5),
                     help='Detail cell per view, 0 for the main study alone')
    presets = [key for key in KEYS if (DOCS/f'{key}-views.json').is_file()]
    action = cli.add_mutually_exclusive_group()
    action.add_argument('--capture', choices=presets)
    action.add_argument('--review', choices=presets, help='Rebuild the viewer using an existing preset run')
    cli.add_argument('--rain', action='store_true', help='Capture or require rain (default dry)')
    cli.add_argument('--out', type=Path, help='Directory for review.html, environments.json and camera PNGs')
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument('--entry', type=Path, help='Capture a packaged HTML file (default index.html)')
    mode.add_argument('--source', action='store_true', help='Capture the current src/ bundle')
    args = cli.parse_args()
    try:
        if args.capture or args.review:
            if not args.out or args.board or args.labels or args.cells or args.detail_board or args.details:
                cli.error('Use --capture or --review DISTRICT --out DIR')
            if args.review and args.source:
                cli.error('Use --entry to check a saved build or omit it for a recorded run')
            capture(args.capture or args.review, args.out, args.entry, args.source,
                    review=bool(args.review), rain=args.rain)
        else:
            if args.out or args.entry or args.source or not args.output or not args.labels:
                cli.error('Supply BOARD CAMERA_DIR OUTPUT.html --labels ... with optional --cells ...')
            details = [n or None for n in args.details] if args.details else None
            build(args.board, args.camera_dir, args.output, args.labels, args.cells,
                  detail_board=args.detail_board, details=details, rain=args.rain)
    except (ValueError, OSError, TypeError, IndexError, KeyError, OverflowError, subprocess.CalledProcessError) as exc:
        cli.error(str(exc))


if __name__ == '__main__':
    main()
