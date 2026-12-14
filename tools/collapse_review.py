#!/usr/bin/env python3
"""Build a standalone collapse review from one test_environments.py --collapse run.

python3 tools/test_environments.py --map ferro --collapse --tier 3 --out /tmp/fall
python3 tools/collapse_review.py /tmp/fall /tmp/fall/review.html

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


PHASES = ('intact', 'release', 'fall', 'impact', 'settled', 'reset')
TICK_RATE = 60


def statistics(collapse):
    """The simulator advances once per phase, regardless of camera count."""
    result = []
    for phase in PHASES:
        s = collapse[phase]
        row = {k: s[k] for k in ('tick', 'breaks', 'detached', 'impacts', 'cover')}
        row.update(active=s['rubble']['active'], chips=s['chips']['active'])
        if any(type(v) is not int or v < 0 for v in row.values()):
            raise ValueError('Invalid counters for ' + phase)
        if phase in ('intact', 'reset'):
            if any(row.values()):
                raise ValueError('Expected an undamaged building at ' + phase)
        elif row['tick'] <= result[-1]['tick']:
            raise ValueError('Out-of-order collapse ticks at ' + phase)
        if phase == 'settled' and (row['active'] or row['chips'] or not row['impacts']):
            raise ValueError('Missing impact or unsettled debris')
        result.append(dict(phase=phase, **row))
    return result


def read_capture(directory):
    report = json.loads((directory / 'environments.json').read_text(encoding='utf-8'))
    level, = report['maps']
    if type(level['id']) is not int or not 0 <= level['id'] < len(KEYS):
        raise ValueError('Unknown district')
    key = KEYS[level['id']]
    if not isinstance(level['name'], str) or not level['name'].strip():
        raise ValueError('Missing district name')
    phases = statistics(level['collapse'])
    groups, labels, cells = {}, [], []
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
        cameras.append(dict(name=angle.replace('-', ' ').title() or 'Main', frames=ordered))
    return dict(run, key=key, cameras=cameras, phases=phases, hz=TICK_RATE)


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
    if [c['name'] for c in run['cameras']] != ['Main', 'Side', 'Reverse']:
        raise ValueError('Publishing requires three complete camera sequences')
    if run['board']['path'] != key+'-collapse.png':
        raise ValueError('Publish with the district target')
    log = {k:run[k] for k in ('key','build','weather','tier','hz','phases')}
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


def build(directory, output, board=None, split=None, publish=False):
    if output.suffix.lower() != '.html' or output.is_symlink() or output.resolve() == ROOT/'index.html':
        raise ValueError('Choose a separate .html output file')
    directory = directory.resolve(strict=True)
    run = read_capture(directory)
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
dl{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px;margin:18px 0}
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
@media(max-width:800px){
 .stage{grid-template-columns:minmax(0,1fr)}
 .title{margin:14px 0 8px}
 .title p{font-size:13px}
 dl,nav{grid-template-columns:repeat(3,minmax(0,1fr))}
 dl div:nth-child(4){border:0;padding:0}
 dt{font-size:10px;letter-spacing:.04em}
 .keys{display:none}
 .group{gap:9px}
 .controls button{padding:7px 10px}
}
@media(max-width:550px){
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
 <div><dt>Detached parts</dt><dd id="detached"></dd></div>
 <div><dt>Active rubble</dt><dd id="active"></dd></div>
 <div><dt>Active chips</dt><dd id="chips"></dd></div>
 <div><dt>Impacts</dt><dd id="impacts"></dd></div>
 <div><dt>Cover piles</dt><dd id="cover"></dd></div>
</dl>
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
const {cameras,phases,board}=run;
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
  for(const k of ['detached','active','chips','impacts','cover'])$('#'+k).textContent=s[k];
  $('#camera').textContent='Eye '+frame.eye+' m · '+frame.fov+'° FOV';
  picture.src=frame.src;
  picture.alt=run.name+' · '+view.name+' · '+frame.label+' · in-engine capture';
  picture.title=frame.path;
  $('#build').textContent='Tier '+run.tier+' · '+frame.width+' × '+frame.height+' · '+run.hz+' Hz simulation · Build '+run.build.slice(0,12);
  $('#sources').textContent=[
    frame.path+' · '+frame.calls+' draw calls · '+s.breaks+' broken parts',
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
  else if(key==='t')showTarget(1-art);
  else if(key==='escape')layout('both');
});
layout('both');
showCamera(0);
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
    args = parser.parse_args()
    try:
        build(args.camera_dir, args.output, args.board, args.split, args.record)
    except (ValueError, OSError, KeyError, TypeError, IndexError, OverflowError, subprocess.CalledProcessError) as exc:
        parser.error(str(exc))
    print(args.output)


if __name__ == '__main__':
    main()
