#!/usr/bin/env python3
"""Build a standalone collapse review from one test_environments.py --collapse run.

python3 tools/test_environments.py --map ferro --collapse --tier 3 --out /tmp/fall
python3 tools/collapse_review.py /tmp/fall /tmp/fall/review.html

For Vellara, capture the same run again with --last-side and pass that
directory as --compare-side SECOND_DIR. Press S to switch at the same instant.

The default board is docs/visual-targets/<district>-collapse.png. For a custom
board use --board FILE.png and optionally --split Y (first row of the lower
image). The upper image shows partial damage and the lower one the aftermath.
The PNG captures remain the originals. The offline page embeds WebP previews.
"""
import argparse
from base64 import b64encode, b64decode
import json
from pathlib import Path
import re
import struct
import subprocess

from district_review import load_run, vector, webp
from visual_review import DOCS, KEYS, ROOT, digest


# The six shared samples in tools/check_collapse.js. Reset starts a fresh
# simulation. A queue count measures structural parts, including the roof.
SAMPLES = dict(intact=0, release=5, fall=26, impact=45, settled=378, reset=0)
PHASES = tuple(SAMPLES)
TICK_RATE = 60


def validate_phases(rows, fixture=None):
    """Apply the same timeline checks to raw captures and published ledgers."""
    if tuple(row['phase'] for row in rows) != PHASES:
        raise ValueError('Missing or reordered collapse phases')
    # Pre-cascade recordings have no queue counter. Never report those as
    # a measured zero or accept a sequence spliced from both versions.
    staged = any('pending' in row for row in rows)
    # A damaged sample always includes every directly removed ground support.
    # Only old captures may lack the list of IDs used to trigger the test.
    direct = 1
    if staged or fixture is not None:
        supports = fixture.get('supports') if isinstance(fixture, dict) else None
        if (not isinstance(supports, list) or not supports or
                any(type(i) is not int or i < 0 for i in supports) or
                len(set(supports)) != len(supports)):
            raise ValueError('Expected distinct ground support IDs')
        direct = len(supports)
    counters = ['tick', 'breaks', 'detached', 'impacts', 'cover', 'active', 'chips']
    if staged:
        counters.append('pending')
    for i, row in enumerate(rows):
        phase = row['phase']
        if any(type(row.get(k)) is not int or row[k] < 0 for k in counters):
            raise ValueError('Invalid counters for ' + phase)
        if row['tick'] != SAMPLES[phase]:
            raise ValueError('Unexpected simulation tick for ' + phase)
        if phase in ('intact', 'reset'):
            if any(row[k] for k in counters):
                raise ValueError('Expected an undamaged building at ' + phase)
            continue
        if any(row[k] < rows[i-1][k] for k in ('breaks', 'detached', 'impacts')):
            raise ValueError('Cumulative count regressed at ' + phase)
        if staged and (row['pending'] > row['detached'] or
                       (row['pending'] > 0) != (phase == 'release')):
            raise ValueError('Incorrect structural release queue at ' + phase)
        # Each unsupported section contributes one break only when released.
        # Other direct breaks can accumulate during a collapse, never vanish.
        released = row['detached'] - row.get('pending', 0)
        if row['breaks'] < direct + released:
            raise ValueError('Missing support or released section at ' + phase)
        direct = row['breaks'] - released

    _, release, fall, impact, settled, _ = rows
    if not release['breaks'] or not release['detached']:
        raise ValueError('Missing support failure at release')
    if not fall['active'] or not impact['impacts']:
        raise ValueError('Missing falling debris or impact')
    if settled['active'] or settled['chips'] or not settled['cover']:
        raise ValueError('Unsettled debris or missing solid cover')


def statistics(collapse):
    """The simulator advances once per phase, regardless of camera count."""
    result = []
    for phase in PHASES:
        s = collapse[phase]
        row = {k: s[k] for k in ('tick', 'breaks', 'detached', 'impacts', 'cover')}
        if 'pending' in s:
            row['pending'] = s['pending']
        row.update(active=s['rubble']['active'], chips=s['chips']['active'])
        result.append(dict(phase=phase, **row))
    fixture = collapse['intact'].get('evidence')
    if any(collapse[p].get('evidence') != fixture for p in PHASES):
        raise ValueError('Building or component IDs changed between collapse samples')
    validate_phases(result, fixture)
    return result


def read_capture(directory, *, compare=False):
    report = json.loads((directory / 'environments.json').read_text(encoding='utf-8'))
    level, = report['maps']
    if type(level['id']) is not int or not 0 <= level['id'] < len(KEYS):
        raise ValueError('Unknown district')
    key = KEYS[level['id']]
    if not isinstance(level['name'], str) or not level['name'].strip():
        raise ValueError('Missing district name')
    phases = statistics(level['collapse'])
    fixture = level['collapse']['intact'].get('evidence')
    if fixture and 'survivor' in fixture:
        wall = fixture['survivor']
        if type(wall) is not int or wall < 0 or wall in fixture['supports']:
            raise ValueError('Invalid surviving wall ID')
    groups, labels, cells = {}, [], []
    marks = {}
    prefix = str(level['id']) + '-' + key + '-'
    for v in level['views']:
        # A side-fall capture uses the 'fall' counters just like the main view.
        name = v['path']
        if not name.startswith(prefix) or not name.endswith('.png'):
            raise ValueError('Unexpected capture filename ' + name)
        angle, sep, phase = name[len(prefix):-4].rpartition('-')
        if phase not in PHASES or (sep and not re.fullmatch('[a-z0-9]+(-[a-z0-9]+)*', angle)):
            raise ValueError('Unknown angle or phase in ' + name)
        series = groups.setdefault(angle, {})
        if phase in series:
            raise ValueError('Duplicate phase ' + name)
        if (not all(vector(v[k], 3) for k in ('eye', 'feet', 'target')) or
                v['eye'][::2] != v['feet'][::2] or v['target'] == v['eye'] or
                type(v['renderedTriangles']) is not int or v['renderedTriangles'] <= 0):
            raise ValueError('Invalid eye position or empty render in ' + name)
        if compare:
            # load_run formats the eye height to two decimals for display.
            # Compare original coordinates, including the horizontal position.
            mark = {k: v[k] for k in ('feet', 'eye', 'target', 'fov', 'width', 'height')}
            if type(v['fov']) not in (int, float) or marks.setdefault(angle, mark) != mark:
                raise ValueError('Camera moved during collapse in ' + name)
        series[phase] = len(labels)
        labels.append(phase.title())
        cells.append(PHASES.index(phase) + 1)
    if '' not in groups:
        raise ValueError('Missing primary camera')
    for angle, series in groups.items():
        missing = set(PHASES) - series.keys()
        if missing:
            raise ValueError(f'Missing {angle or "main"} phases: ' + ', '.join(sorted(missing)))

    # Share the district gallery's local path, PNG dimensions, eye height,
    # graphics tier, draw call and SHA-256 checks before invoking ImageMagick.
    run = load_run(directory, labels, cells)
    frames = run.pop('frames')
    cameras = []
    for angle in sorted(groups, key=lambda k: (k != '', k != 'side', k)):
        ordered = [frames[groups[angle][phase]] for phase in PHASES]
        for frame in ordered:
            frame['src'] = webp(directory / frame['path'])
        camera = dict(name=angle.replace('-', ' ').title() or 'Main', frames=ordered)
        if compare:
            camera['mark'] = marks[angle]
        cameras.append(camera)
    return dict(run, key=key, cameras=cameras, phases=phases, hz=TICK_RATE, fixture=fixture)


def paired_capture(full, side):
    """Only the choice of a surviving support may vary between captures."""
    for k in ('key', 'name', 'build', 'tier', 'weather'):
        if full[k] != side[k] or type(full[k]) is not type(side[k]):
            raise ValueError('Different collapse ' + k)

    def marks(run):
        return [(c['name'], c['mark'], [f['path'] for f in c['frames']]) for c in run['cameras']]

    if marks(full) != marks(side):
        raise ValueError('Different collapse cameras')
    fixture, other = full['fixture'] or {}, side['fixture'] or {}
    wall = other.get('survivor')
    if (not fixture or 'survivor' in fixture or type(wall) is not int
            or wall not in fixture['supports'] or
            other != dict(fixture, survivor=wall, supports=[i for i in fixture['supports'] if i != wall])):
        raise ValueError('Expected the same fixture with exactly one surviving wall in the second run')
    return {k: side[k] for k in ('fixture', 'phases', 'cameras')}


def target(path, split):
    data = path.read_bytes()
    if len(data) < 24 or data[:8] != b'\x89PNG\r\n\x1a\n' or path.suffix.lower() != '.png':
        raise ValueError('Supply a two-row PNG target board')
    width, height = struct.unpack('>II', data[16:24])
    if split is None:
        # The original Ferro art board's two compositions have unequal heights.
        split = 645 if path.name == 'ferro-collapse.png' and height == 1217 else height // 2
    if not 0 < split < height or not width:
        raise ValueError('Choose a split row inside the target board')
    return dict(src=webp(path), path=path.name, sha256=digest(data),
                width=width, height=height, split=split)


def record(run):
    """Keep capture hashes for the full walk and two gameplay stills in the repository."""
    key = run['key']
    if (run.get('fixture') or {}).get('survivor') is not None:
        raise ValueError('Keep the one-sided review separate from the full collapse ledger')
    if [c['name'] for c in run['cameras']] != ['Main', 'Side', 'Reverse']:
        raise ValueError('Publishing requires three complete camera sequences')
    if run['board']['path'] != key+'-collapse.png':
        raise ValueError('Publish with the district target')
    log = {k:run[k] for k in ('key','build','weather','tier','hz','phases')}
    if run.get('fixture') is not None:
        log['fixture'] = run['fixture']
    log['target'] = run['board']['sha256']
    log['cameras'] = {}
    for camera in run['cameras']:
        frames = camera['frames']
        entries = {}
        for phase, frame in zip(PHASES, frames):
            entry = {k:v for k,v in frame.items() if k != 'src'}
            if phase in ('fall', 'settled') and camera['name'] == 'Main':
                image = b64decode(frame['src'].split(',',1)[1], validate=True)
                (DOCS/'frames'/f'{key}-{phase}.webp').write_bytes(image)
                entry['webp'] = digest(image)
            entries[phase] = entry
        log['cameras'][camera['name']] = entries
    (DOCS/(key+'-collapse.json')).write_text(json.dumps(log,indent=2)+'\n')


def build(directory, output, board=None, split=None, publish=False, *, compare_side=None):
    if output.suffix.lower() != '.html' or output.is_symlink() or output.resolve() == ROOT/'index.html':
        raise ValueError('Choose a separate .html output file')
    directory = directory.resolve(strict=True)
    run = read_capture(directory, compare=compare_side is not None)
    if compare_side is not None:
        side = read_capture(compare_side.resolve(strict=True), compare=True)
        run['side'] = paired_capture(run, side)
    board = (board or DOCS / (run['key'] + '-collapse.png')).resolve(strict=True)
    run['board'] = target(board, split)
    # Use the same type as the game's score display, including its OFL notice.
    font = (ROOT / 'src/assets/fonts/big-shoulders-display-800.woff').read_bytes()
    run['license'] = (ROOT / 'licenses/fonts/big-shoulders-display-OFL.txt').read_text(encoding='utf-8')
    payload = json.dumps(run, allow_nan=False, separators=(',', ':')).replace('<', r'\u003c')
    html = PAGE.replace('@@FONT@@', b64encode(font).decode('ascii')).replace('@@DATA@@', payload)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(html, encoding='utf-8')
    if publish:
        record(run)


PAGE = r"""<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>SALVO · Collapse review</title>
<style>
@font-face{font-family:Display;src:url(data:font/woff;base64,@@FONT@@) format("woff");font-weight:800}
:root{color-scheme:dark;--base:#111517;--line:#363e42;--muted:#acb6b9;--text:#f0eee7;--accent:#ffc06b}
*{box-sizing:border-box}
body{margin:0;background:var(--base);color:var(--text);font:14px/1.4 system-ui,sans-serif}
main{max-width:2200px;margin:auto;padding:0 clamp(14px,3vw,64px) 26px}
header,.between,.group,.controls,figcaption,footer{display:flex;align-items:center;gap:14px}
header,.between,figcaption,footer{justify-content:space-between;flex-wrap:wrap}
header{padding:14px 0;border-bottom:1px solid var(--line)}
.mono,footer,dt,.tag{font:600 11px/1.35 ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase}
.sub,footer,dt,details{color:var(--muted)}
.wordmark{font:800 27px/1 Display,sans-serif;letter-spacing:.08em}
.wordmark:before{content:"";display:inline-block;width:24px;height:19px;margin:0 12px 0 4px;transform:skewX(-22deg);
 background:repeating-linear-gradient(90deg,var(--accent) 0 5px,transparent 5px 9px)}
button{padding:0;border:none;background:transparent;color:inherit;font:inherit;cursor:pointer}
button:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.controls{gap:0;flex-wrap:wrap}
.controls button,.step{border:1px solid var(--line);padding:8px 14px;min-height:37px;color:var(--muted);font-weight:600;font-size:13px}
.controls button+button{margin-left:-1px}
.controls button:hover,.step:hover{color:var(--accent);background:#252d2f}
.controls [aria-pressed=true]{color:var(--base);background:var(--text);border-color:var(--text)}
.title{margin:18px 0 16px}
h1{font:800 clamp(35px,3.35vw,62px)/1.1 Display,sans-serif;letter-spacing:.01em;margin:0;overflow-wrap:anywhere}
h1 span{color:var(--accent)}
.title p{margin:6px 0 0}
#scenario[hidden]{display:none}
#scenario{margin-bottom:12px;gap:8px}
#wall{color:var(--accent)}
.step{min-width:40px;padding:0;font-size:20px;color:var(--text)}
.stage{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(12px,1.6vw,30px)}
.stage[data-mode=game] .art,.stage[data-mode=art] .game{display:none}
.stage:not([data-mode=both]){grid-template-columns:minmax(0,1fr);max-width:min(100%,135vh);margin:auto}
figure{margin:0;min-width:0}
figcaption{min-height:36px;margin-bottom:6px;gap:6px}
figcaption .controls button{font-size:12px;padding:5px 12px;min-height:32px}
.tag{display:flex;align-items:center;gap:8px;letter-spacing:.11em}
.tag:before{content:"";width:8px;height:8px;background:var(--accent)}
.art .tag:before{background:#93c9da}
.photo{width:100%;aspect-ratio:var(--ratio);display:grid;place-items:center;background:#080b0c;overflow:hidden;cursor:zoom-in}
.stage:not([data-mode=both]) .photo{cursor:zoom-out}
.photo img{display:block;width:100%;height:auto}
#crop{display:block;overflow:hidden;position:relative}
#board{position:absolute;left:0}
dl{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:12px;margin:18px 0}
dl div{border-left:1px solid var(--line);padding-left:clamp(10px,1.5vw,28px)}
dl div:first-child{border:none;padding-left:0}
dd{margin:4px 0 0;font:800 clamp(23px,2.15vw,35px)/1.1 Display,sans-serif;font-variant-numeric:tabular-nums}
#time{color:var(--accent)}
nav{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:clamp(8px,1vw,18px)}
nav button{min-width:0;text-align:left;color:var(--muted)}
nav img{display:block;width:100%;height:auto;aspect-ratio:var(--ratio);object-fit:contain}
nav span{display:flex;align-items:baseline;gap:8px;margin-top:7px;font-weight:600}
nav button[aria-current=true],nav button:hover{color:var(--accent)}
nav button[aria-current=true] img,nav button:hover img{outline:2px solid var(--accent);outline-offset:-2px}
footer{margin-top:19px;border-top:1px solid var(--line);padding-top:14px;gap:8px;font-size:10px}
details{margin-top:12px;font-size:12px}
summary{width:fit-content;cursor:pointer}
pre{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6}
@media(max-width:1120px){
 dl{grid-template-columns:repeat(4,minmax(0,1fr))}
 dl div:nth-child(5){border:0;padding:0}
}
@media(max-width:800px){
 .stage{grid-template-columns:minmax(0,1fr)}
 .title{margin:14px 0 8px}
 .title p{font-size:13px}
 nav{grid-template-columns:repeat(3,minmax(0,1fr))}
 dt{font-size:10px;letter-spacing:.04em}
 .keys{display:none}
 .group{gap:9px}
 .controls button{padding:7px 10px}
}
@media(max-width:550px){
 dl{grid-template-columns:repeat(2,minmax(0,1fr))}
 dl div:nth-child(odd){border:0;padding:0}
 header{gap:10px}
 header .controls,.title .group{width:100%}
 header .controls button,.title .controls button{flex:1}
 .title .group{justify-content:flex-end}
 .title .controls{flex:1}
 .controls button,.step{min-height:40px}
 .meta{font-size:10px;letter-spacing:0}
 nav span{font-size:13px;gap:4px}
}
</style>
<main>
<header>
 <div class="group"><span class="wordmark">SALVO</span><span class="mono sub">Collapse review</span></div>
 <div class="controls" id="layout" role="group" aria-label="Comparison layout">
  <button data-mode="both">Compare</button><button data-mode="game">In engine</button><button data-mode="art">Art target</button>
 </div>
</header>
<div class="between title">
 <div>
  <h1 aria-live="polite"><b id="district"></b> <span id="phase"></span></h1>
  <p class="sub">Native eye-height views of a scripted support failure. Actors and HUD hidden.</p>
 </div>
 <div class="group">
  <div class="controls" id="angles" role="group" aria-label="Camera angle"></div>
  <button class="step" id="prev" aria-label="Previous phase">←</button>
  <button class="step" id="next" aria-label="Next phase">→</button>
 </div>
</div>
<div class="between" id="scenario" hidden>
 <strong class="mono" id="wall" aria-live="polite"></strong>
 <div class="controls"><button id="switchSide" aria-keyshortcuts="S" hidden></button></div>
</div>
<section class="stage" aria-label="Visual comparison">
 <figure class="game">
  <figcaption><b class="tag">In-engine capture</b><span id="camera" class="mono meta sub"></span></figcaption>
  <button class="photo" data-focus="game"><img id="frame" alt=""></button>
 </figure>
 <figure class="art">
  <figcaption>
   <b class="tag">Art target</b>
   <div class="controls" id="targets" role="group" aria-label="Art target">
    <button>Partial</button><button>Collapsed</button>
   </div>
  </figcaption>
  <button class="photo" data-focus="art"><span id="crop"><img id="board" alt=""></span></button>
 </figure>
</section>
<dl aria-label="In-engine simulation statistics">
 <div><dt id="tick"></dt><dd id="time"></dd></div>
 <div><dt>Broken parts</dt><dd id="breaks"></dd></div>
 <div><dt>Lost support</dt><dd id="detached"></dd></div>
 <div><dt>Awaiting release</dt><dd id="pending"></dd></div>
 <div><dt>Active rubble</dt><dd id="active"></dd></div>
 <div><dt>Active chips</dt><dd id="chips"></dd></div>
 <div><dt>Impacts</dt><dd id="impacts"></dd></div>
 <div><dt>Cover piles</dt><dd id="cover"></dd></div>
</dl>
<p class="sub" id="queue"></p>
<nav aria-label="In-engine phases"></nav>
<footer>
 <span id="build"></span>
 <span class="keys">← → Phase &nbsp; · &nbsp; <span id="cycle">V Camera &nbsp; · &nbsp; </span>T Target &nbsp; · &nbsp; Esc Compare</span>
</footer>
<details><summary>Capture details and original SHA-256 hashes</summary><pre id="sources"></pre></details>
<details><summary>Big Shoulders Display license</summary><pre id="license"></pre></details>
<noscript>Enable JavaScript to browse this offline review.</noscript>
</main>
<script type="application/json" id="data">@@DATA@@</script>
<script>
'use strict';
const $=s=>document.querySelector(s);
const run=JSON.parse($('#data').textContent);
const {board}=run;
let active=run;
let {cameras,phases}=run;
const stage=$('.stage'), nav=$('nav'), picture=$('#frame'), crop=$('#crop');
const modes=[...$('#layout').children], targets=[...$('#targets').children];
let phase=0, angle=0, art=0;
document.title='SALVO · '+run.name+' · Collapse review';
$('#district').textContent=run.name;
$('#license').textContent=run.license;
$('#board').src=board.src;
$('#cycle').hidden=cameras.length===1;
const angles=cameras.map((camera,i)=>{
  const b=document.createElement('button');
  b.textContent=camera.name;
  b.onclick=()=>showCamera(i);
  $('#angles').append(b);
  return b;
});
if(cameras.length===1)$('#angles').remove();
const thumbs=cameras[0].frames.map((frame,i)=>{
  const button=document.createElement('button'), img=new Image(), text=document.createElement('span');
  const number=document.createElement('b');
  number.className='mono';
  number.textContent=String(i+1).padStart(2,'0');
  img.alt='';
  text.append(number,frame.label);
  button.append(img,text);
  button.onclick=()=>showPhase(i);
  nav.append(button);
  return button;
});
function select(buttons,current){
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===current));
}
function layout(mode){
  stage.dataset.mode=mode;
  select(modes,modes.findIndex(b=>b.dataset.mode===mode));
  for(const b of document.querySelectorAll('.photo')){
    const label=b.dataset.focus==='art'?'art target':'engine capture';
    b.setAttribute('aria-label',mode==='both'?'Enlarge '+label:'Return to comparison');
    b.onclick=()=>layout(stage.dataset.mode==='both'?b.dataset.focus:'both');
  }
}
function showTarget(i){
  art=i;
  select(targets,art);
  const image=$('#board'), height=art?board.height-board.split:board.split;
  const frame=cameras[angle].frames[phase];
  const scale=(board.width/height)/(frame.width/frame.height);
  crop.style.width=Math.min(100,100*scale)+'%';
  crop.style.height=Math.min(100,100/scale)+'%';
  image.style.top=art?(-100*board.split/height)+'%':'0';
  image.alt=run.name+' · '+targets[art].textContent+' · art target';
}
function render(){
  const s=phases[phase], view=cameras[angle], frame=view.frames[phase];
  document.documentElement.style.setProperty('--ratio',frame.width+'/'+frame.height);
  $('#phase').textContent=' / '+frame.label;
  $('#tick').textContent='Sim tick '+s.tick;
  $('#time').textContent=(s.tick/run.hz).toFixed(2)+' s';
  for(const k of ['breaks','detached','pending','active','chips','impacts','cover'])$('#'+k).textContent=s[k]??'—';
  $('#camera').textContent='Eye '+frame.eye+' m · '+frame.fov+'° FOV';
  picture.src=frame.src;
  picture.alt=run.name+' · '+view.name+' · '+frame.label+' · in-engine capture';
  if(!$('#scenario').hidden)picture.alt+=' · '+$('#wall').textContent;
  picture.title=frame.path;
  $('#build').textContent='Tier '+run.tier+' · '+frame.width+' × '+frame.height+' · '+run.hz+' Hz simulation · Build '+run.build.slice(0,12);
  $('#sources').textContent=[
    frame.path+' · '+frame.calls+' draw calls',
    ...($('#scenario').hidden?[]:[$('#wall').textContent]),
    ...(active.fixture?['Structural IDs   '+JSON.stringify(active.fixture)]:[]),
    ...(view.mark?['Camera   '+JSON.stringify(view.mark)]:[]),
    'Build   '+run.build,board.path+'   '+board.sha256,
    ...cameras.flatMap(c=>c.frames.map(v=>v.path+'   '+v.sha256))
  ].join('\n');
  thumbs.forEach((b,i)=>b.setAttribute('aria-current',i===phase));
  showTarget(art);
}
function showPhase(i){
  phase=(i+phases.length)%phases.length;
  art=phases[phase].phase==='settled'?1:0;
  render();
  if(nav.contains(document.activeElement))thumbs[phase].focus({preventScroll:true});
}
function showCamera(i){
  angle=i;
  select(angles,i);
  thumbs.forEach((b,j)=>b.firstChild.src=cameras[i].frames[j].src);
  render();
}
function showRun(recording){
  active=recording;
  ({cameras,phases}=active);
  const survivor=active.fixture?.survivor;
  $('#scenario').hidden=!run.side&&survivor===undefined;
  $('#wall').textContent=survivor===undefined?'Full collapse':'Wall #'+survivor+' retained';
  $('#switchSide').hidden=!run.side;
  $('#switchSide').textContent=active===run?'Show one wall standing (S)':'Show full collapse (S)';
  $('#queue').textContent=phases[1].pending===undefined?
    'This earlier recording has no release queue data.':
    'Lost support counts all affected sections so far. Those awaiting release still have collision and remain visible.';
  showCamera(angle);
}
function switchSide(){
  if(run.side)showRun(active===run?run.side:run);
}
$('#switchSide').onclick=switchSide;
modes.forEach(b=>b.onclick=()=>layout(b.dataset.mode));
targets.forEach((b,i)=>b.onclick=()=>showTarget(i));
$('#prev').onclick=()=>showPhase(phase-1);
$('#next').onclick=()=>showPhase(phase+1);
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const key=e.key.toLowerCase();
  if(key==='arrowleft'||key==='arrowright'){
    e.preventDefault();
    showPhase(phase+(key==='arrowright'?1:-1));
  }else if(/^[1-6]$/.test(key))showPhase(Number(key)-1);
  else if(key==='v')showCamera((angle+1)%cameras.length);
  else if(key==='s'&&!e.repeat)switchSide();
  else if(key==='t')showTarget(1-art);
  else if(key==='escape')layout('both');
});
layout('both');
showRun(run);
</script>
</html>
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('camera_dir', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--board', type=Path)
    parser.add_argument('--record', action='store_true', help='Save the 18-frame ledger and two game stills')
    parser.add_argument('--split', type=int)
    parser.add_argument('--compare-side', type=Path, metavar='SECOND_DIR',
                        help='Compare a full collapse with a matching --last-side run (S)')
    args = parser.parse_args()
    try:
        build(args.camera_dir, args.output, args.board, args.split, args.record, compare_side=args.compare_side)
    except (ValueError, OSError, KeyError, TypeError, IndexError, OverflowError, subprocess.CalledProcessError) as exc:
        parser.error(str(exc))
    print(args.output)


if __name__ == '__main__':
    main()
