#!/usr/bin/env python3
"""Build an offline A/B viewer from two complete test_environments.py runs.

python3 tools/compare_environments.py baseline current --out environments.html
python3 tools/compare_environments.py old-rooms new-rooms --walk --out rooms.html
python3 tools/compare_environments.py dry rain --walk --weather --out weather.html

Uses Python's standard library and ImageMagick convert. Captures are encoded at
their original pixel dimensions without cropping, grading or compositing.
"""
import argparse
from base64 import b64encode
from hashlib import sha256
from html import escape
import json
import math
from pathlib import Path
import re
import shutil
import struct
import subprocess

ROOT = Path(__file__).resolve().parents[1]
QUALITY = 91


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(value):
    return isinstance(value, str) and re.fullmatch('[0-9a-f]{64}', value)


def index(records, key, size, context):
    table = {record[key]: record for record in records}
    require(len(records) == len(table) == size, f'{context} requires {size} distinct {key} values')
    return table


def report(directory, walk=False):
    manifest = directory / 'environments.json'
    data = json.loads(manifest.read_text(encoding='utf-8'))
    require(data['failures'] == [], f'{manifest} reports capture failures')
    require(digest(data['sha256']), f'{manifest} needs a valid build hash')
    require(type(data['tier']) is int and data['tier'] in (1, 2, 3), f'Invalid tier in {manifest}')
    maps = index(data.pop('maps'), 'id', 1 if walk else 7, manifest)
    require(all(type(i) is int and i in range(7) for i in maps), f'Invalid Classic map in {manifest}')
    for i, area in maps.items():
        context = f'{manifest}, map {i}'
        require(type(area['weather']) is int and area['weather'] in (0, 1), f'Invalid weather in {context}')
        require(area['views'], f'No views in {context}')
        views = index(area['views'], 'path', len(area['views']) if walk else 3, context)
        for label, view in views.items():
            require(re.fullmatch(fr'{i}-[a-z0-9]+-[a-z0-9-]+\.png', label),
                    f'Invalid capture name in {context}')
            for key in ('feet', 'eye', 'target'):
                vec = view[key]
                require(isinstance(vec, list) and len(vec) == 3 and all(math.isfinite(x) for x in vec),
                        f'Invalid {key} for {label}')
            require(0 < view['fov'] < 180, f'Invalid FOV for {label}')
            require(type(view['post']) is bool, f'Invalid post setting for {label}')
        area['views'] = views
    return data, maps


def b64(payload):
    return b64encode(payload).decode('ascii')


def compress(convert, path, record):
    png = path.read_bytes()
    require(sha256(png).hexdigest() == record['sha256'], f'Capture hash mismatch for {path}')
    require(png.startswith(b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR') and
            struct.unpack('>II', png[16:24]) == (record['width'], record['height']),
            f'Invalid PNG or resolution for {path}')
    # Pipe bytes through fixed format specifiers. No filenames or settings from
    # the capture manifest become ImageMagick arguments.
    result = subprocess.run([convert, 'png:-', '-quality', str(QUALITY), 'webp:-'],
                            input=png, capture_output=True, timeout=60)
    require(result.returncode == 0 and result.stdout[8:12] == b'WEBP',
            f'WebP conversion failed for {path}: {result.stderr.decode(errors="replace")[:320]}')
    return 'data:image/webp;base64,' + b64(result.stdout)


def match(before, after, walk=False, *, weather=False):
    first, left = report(before, walk)
    last, right = report(after, walk)
    require(first['tier'] == last['tier'], 'Mismatched graphics tiers')
    require(left.keys() == right.keys(), 'Mismatched districts')
    if weather:
        for key in ('sha256', 'browser', 'renderer'):
            require(first.get(key) and first[key] == last.get(key),
                    f'Weather comparison needs the same {key} on both runs')
    pairs = []
    for i in sorted(left):
        a, b = left[i], right[i]
        require(a['name'] == b['name'], f'Map {i} has different name values')
        if weather:
            require((a['weather'], b['weather']) == (0, 1), f'Map {i} needs dry then rain')
            require(a['views'].keys() == b['views'].keys(), f'Map {i} has different locations')
        else:
            require(a['weather'] == b['weather'], f'Map {i} has different weather values')
        # A new walk may add details. Every baseline camera must still match.
        require(a['views'].keys() <= b['views'].keys(), f'Map {i} has different locations')
        for path, old in a['views'].items():
            new = b['views'][path]
            for key in ('feet', 'eye', 'target', 'fov', 'width', 'height', 'post', 'vehicles'):
                require(old[key] == new[key], f'{path} has different {key} values')
            if weather:
                for key, kind in (('hdr', bool), ('depthBits', int)):
                    require(type(old.get(key)) is kind and type(new.get(key)) is kind and old[key] == new[key],
                            f'{path} has invalid or different {key} values')
                # A dry upper room can skip the pavement reflection while
                # rain activates it. Compare precision only on active passes.
                active = set()
                for view in (old, new):
                    size, half = view.get('planar'), view.get('planarHDR')
                    require(type(size) is int and size >= 0 and type(half) is bool and (size or not half),
                            f'{path} has an invalid planar target')
                    if size:
                        active.add((size, half))
                require(len(active) <= 1, f'{path} has different planar targets')
                # Weather profiles set their own exposure. Keep and display
                # both values so the comparison never implies a fixed EV.
                for view in (old, new):
                    value = view.get('exposure')
                    require(type(value) in (int, float) and math.isfinite(value) and value > 0,
                            f'{path} missing valid exposure')
            pairs.append(dict(id=i, name=a['name'], weather=a['weather'], path=path,
                              old=old, new=new))
    return dict(builds=[first, last], quality=QUALITY, pairs=pairs, walk=walk)


def build(before, after, destination, walk=False, labels=None, *, bounce=False, weather=False):
    require(not (bounce and weather), 'Compare one variable at a time')
    package = match(before, after, walk, weather=weather)
    if weather:
        package['weatherCompare'] = True
    if bounce:
        package['bounce'] = True
        for pair in package['pairs']:
            a, b = (pair[k].get('exposure') for k in ('old', 'new'))
            require(all(type(x) in (float, int) and math.isfinite(x) and x > 0 for x in (a, b)) and a == b,
                    f"Exposure changed for {pair['path']}")
        require(package['builds'][0]['browser'] == package['builds'][1]['browser'], 'Mismatched browsers')
        for pair in package['pairs']:
            for key in ('depthBits', 'planar', 'airMode', 'drawCalls', 'renderedTriangles'):
                require(key in pair['old'] and pair['old'][key] == pair['new'].get(key),
                        f"{pair['path']} has different {key} values")
    if labels is not None:
        require(walk and len(labels) == len(package['pairs']), 'Supply one label per baseline view with --walk')
        for pair, label in zip(package['pairs'], labels):
            require(label.strip(), 'View labels cannot be empty')
            pair['label'] = label
    convert = shutil.which('convert')
    require(convert, 'ImageMagick convert is required')
    for pair in package['pairs']:
        for key, folder in [('old', before), ('new', after)]:
            record = pair[key]
            record['src'] = compress(convert, folder / pair['path'], record)
    fonts, notices = [], []
    for title, name, weight in [('Title', 'big-shoulders-display', 800), ('Body', 'chivo', 500),
                                ('Mono', 'jetbrains-mono', 500)]:
        font = ROOT / 'src' / 'assets' / 'fonts' / f'{name}-{weight}.woff'
        data = b64(font.read_bytes())
        fonts.append(f'@font-face{{font-family:{title};src:url(data:font/woff;base64,{data}) format("woff")}}')
        notices.append((ROOT / 'licenses' / 'fonts' / f'{name}-OFL.txt').read_text(encoding='utf-8'))
    payload = json.dumps(package, separators=(',', ':'), allow_nan=False).replace('<', r'\u003c')
    html = (VIEWER.replace('@@FONTS@@', '\n'.join(fonts))
           .replace('@@NOTICES@@', escape('\n'.join(notices))).replace('@@REPORT@@', payload))
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(html, encoding='utf-8')
    print(f'{destination}   {len(package["pairs"])} matched views   {destination.stat().st_size:,} bytes')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('before', type=Path)
    parser.add_argument('after', type=Path)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--walk', action='store_true', help='Compare every baseline view of one district')
    parser.add_argument('--weather', action='store_true', help='Compare dry and rain runs of the same build')
    parser.add_argument('--labels', nargs='+', help='Names for the baseline cameras in walk order')
    args = parser.parse_args()
    try:
        require(args.out.suffix.lower() == '.html', '--out must be an HTML file')
        build(args.before, args.after, args.out, args.walk, args.labels, weather=args.weather)
    except (OSError, KeyError, TypeError, ValueError, struct.error, subprocess.TimeoutExpired) as exc:
        parser.error(str(exc))


VIEWER = r"""<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>SALVO · Environment review</title>
<style>
@@FONTS@@
:root{
  color-scheme:dark;--ink:#eeefe5;--dim:#abb0a4;--accent:#d2e794;--line:#333832;
  --rail:clamp(225px,19vw,302px);--ratio:1.777778;
}
*{box-sizing:border-box}
body{margin:0;background:#101210;color:var(--ink);font:15px Body,system-ui,sans-serif}
.wrapper{width:calc(100% - clamp(40px,5vw,96px));margin:auto;
  max-width:clamp(1040px,calc((100svh - 228px)*var(--ratio) + var(--rail) + 24px),2048px)}
button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;touch-action:manipulation}
button:hover{color:white;background:#ffffff0d}
button:focus-visible,[role=slider]:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round}
.row{display:flex;align-items:center;gap:10px}
.between{justify-content:space-between}
.micro{font:11px Mono,monospace;text-transform:uppercase;letter-spacing:.12em}
.dim{color:var(--dim)}
header{height:62px;border-bottom:1px solid var(--line)}
header .brand{gap:18px}
.brand b{font:30px Title,Impact,sans-serif;letter-spacing:.035em}
.brand b::before{content:"";display:inline-block;transform:skew(-16deg);width:5px;height:23px;
  background:var(--accent);box-shadow:8px 0 var(--accent);margin:0 16px 0 4px}
.brand span{border-left:1px solid #555b50;padding-left:18px}
#info{font-size:13px;color:var(--ink);padding:10px 0 10px 8px;gap:8px}
#info svg{color:var(--accent)}
main{display:grid;grid-template-columns:minmax(0,1fr) var(--rail);gap:clamp(18px,1.8vw,32px)}
.mast,.rail-head{height:73px}
h1{font:clamp(34px,3.1vw,56px)/1 Title,Impact,sans-serif;text-transform:uppercase;margin:0;letter-spacing:.016em}
#status{gap:17px;align-items:baseline}
#position{color:var(--accent)}
#mode{gap:0;border:1px solid #474e42}
#mode button,#expand{font-size:13px;padding:0 15px;height:34px;color:#c6cbbf}
#mode button[aria-pressed=true]{color:#1b2017;background:var(--accent)}
#expand{display:grid;place-items:center;width:36px;padding:0;border:1px solid #474e42}
#stage{background:#242824;position:relative;isolation:isolate;width:100%;aspect-ratio:var(--ratio);--split:50%}
#slider{position:absolute;inset:0;overflow:hidden;cursor:ew-resize;touch-action:pan-y;user-select:none}
#images,#images img{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#images img+img{clip-path:inset(0 0 0 var(--split))}
.tag{position:absolute;top:16px;left:16px;font:11px Mono,monospace;text-transform:uppercase;
  letter-spacing:.13em;background:#0e110fda;padding:7px 11px;color:white}
#after{left:auto;right:16px;color:var(--accent)}
#divider{position:absolute;inset:0 auto 0 var(--split);width:2px;transform:translateX(-50%);
  background:#fff;box-shadow:0 0 7px #0006}
#divider span{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);
  display:grid;place-items:center;width:44px;height:44px;border-radius:50%;
  color:#11150f;background:#f5f6ee;box-shadow:0 1px 12px #0006}
#divider svg{width:26px;height:26px}
#slider:hover span,#slider:focus-visible span{background:var(--accent)}
#pending{position:absolute;inset:0;background:#141613;align-content:center;text-align:center;pointer-events:none}
#pending:empty{display:none}
#location-bar{height:62px;border-bottom:1px solid var(--line);gap:12px}
#locations{height:100%;gap:0}
#locations button{height:100%;padding:0 18px;font-size:14px;color:var(--dim);border-bottom:2px solid transparent}
#locations button[aria-pressed=true]{color:var(--accent);border-color:currentColor}
#locations button:hover{color:var(--ink)}
#locations button:first-child{padding-left:3px}
#locations span{font:10px Mono,monospace;padding-right:9px;opacity:.8}
.controls{gap:5px}
.controls button,#close,#shrink{width:38px;height:38px;display:grid;place-items:center;border:1px solid #474e42}
nav{display:flex;flex-direction:column}
.rail-head span+span{color:var(--accent)}
#maps{display:grid;grid-template-rows:repeat(7,1fr);gap:6px;flex:1}
#maps button{display:flex;align-items:center;gap:14px;padding:7px 11px 7px 8px;background:#1a1d19;
  text-align:left;position:relative;border:1px solid transparent}
#maps img{width:36%;height:auto;aspect-ratio:16/10;object-fit:cover;display:block}
#maps button:hover{background:#242922}
#maps button[aria-pressed=true]{background:#262f20;border-color:#76815e;box-shadow:inset 3px 0 var(--accent)}
#maps button[aria-pressed=true] span{color:var(--accent)}
#maps span{font-size:clamp(14px,1.04vw,18px)}
#maps small{display:block;color:#adb0a6;font-size:10px;margin-bottom:3px}
.walk nav{min-height:0}
.walk #maps{grid-template-rows:none;grid-auto-rows:max-content;overflow:auto;scrollbar-width:thin}
.walk #maps button{min-width:0}
.walk #maps span{overflow-wrap:anywhere}
.walk #locations{color:var(--accent);font-size:14px}
@media(min-width:981px){.walk #maps{height:0;flex:1 1 0}}
footer{height:57px;font-size:12px;line-height:1.5}
footer kbd{font:11px Mono,monospace;padding:2px 6px;background:#1c201a;border:1px solid #454940;color:#dde1d7}
aside{padding-top:18px}
dialog{background:#191c18;color:var(--ink);border:1px solid #52594b;width:min(560px,92%);padding:24px}
dialog::backdrop{background:#050805c9}
dialog h2{font:31px Title,Impact,sans-serif;text-transform:uppercase;margin:0}
dialog p,summary{font-size:14px;line-height:1.55;color:#c7ccc0}
summary{cursor:pointer;color:var(--accent)}
dialog pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:11px}
#details{font:12px/1.6 Mono,monospace;white-space:pre-wrap;overflow-wrap:anywhere}
#details section{border-top:1px solid #3b4338;padding:12px 0}
strong{color:var(--accent);font-weight:normal}
#shrink{display:none}
.expanded header,.expanded nav,.expanded .mast,.expanded #location-bar,.expanded footer{display:none}
.expanded main{display:grid;grid-template-columns:auto;place-items:center;height:100dvh;background:#060706}
.expanded .wrapper{width:100%;max-width:100%}
.expanded article{width:min(100vw,calc(100dvh*var(--ratio)))}
.expanded #shrink{display:grid;position:absolute;right:12px;bottom:12px;background:#141713de}
@media(max-height:780px) and (min-width:981px){
  header{height:52px}.mast,.rail-head{height:60px}#location-bar{height:54px}footer{height:48px}
}
@media(max-width:980px){
  .wrapper{width:calc(100% - 32px)}main{grid-template-columns:1fr;gap:0}
  #maps{grid-template-rows:auto;grid-template-columns:repeat(3,1fr)}
  .rail-head{height:46px}.mast{height:64px}header,#location-bar{height:55px}
  #maps button{gap:10px}
  footer{height:auto;min-height:58px;flex-wrap:wrap;padding:12px 0}
}
@media(max-width:660px){
  .wrapper{width:calc(100% - 24px)}.brand span{padding-left:10px;font-size:9px;letter-spacing:.05em}
  header .brand{gap:10px}.brand b{font-size:24px}.brand b::before{height:18px}
  .mast{height:auto;flex-wrap:wrap;gap:11px;padding:15px 0 11px}
  #status{width:100%;justify-content:space-between}
  .switcher,#mode{flex:1}#mode button{flex:1;height:38px}#expand{height:40px;width:40px}
  #info{width:36px;height:38px;justify-content:center;padding:0}#info span,#locations span,footer .keys{display:none}
  .tag{top:8px;left:8px;padding:5px 7px;font-size:9px}
  #after{right:8px}#divider span{width:36px;height:36px}
  #locations button{font-size:13px;padding:0 9px}#location-bar{gap:3px}
  #maps{grid-template-columns:repeat(2,1fr)}
  #maps button{padding:7px;gap:9px}#maps img{aspect-ratio:1.13}
  #maps span{font-size:13px}#maps small{font-size:9px}
  #stage{width:calc(100% + 24px);margin:0 -12px}
  .expanded #stage{width:100%;margin:0}
  #summary{font-size:10px;letter-spacing:.05em}
  .controls button{width:32px;height:38px}
}
@media(max-width:380px){
  #locations button{font-size:12px;padding:0 5px}
  .controls button{width:27px}
  #maps small{display:none}
}
</style>
<div class="wrapper">
<header class="row between">
  <div class="row brand"><b>SALVO</b><span class="micro dim">Environment review</span></div>
  <button id="info" class="row" aria-label="Capture details" aria-haspopup="dialog">
    <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>
    <span>Capture details</span>
  </button>
</header>
<main>
  <article>
    <div class="row between mast">
      <div id="status" class="row" aria-live="polite"><h1 id="place"></h1><span id="position" class="micro"></span></div>
      <div class="row switcher">
        <div class="row" role="group" id="mode" aria-label="Display mode">
          <button data-split="100">Before</button><button data-split="50">Compare</button><button data-split="0">After</button>
        </div>
        <button id="expand" aria-label="Enlarge view" title="Enlarge view (F)">
          <svg viewBox="0 0 24 24"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/></svg>
        </button>
      </div>
    </div>
    <div id="stage">
      <div id="slider" tabindex="0" role="slider" aria-label="Proportion showing the earlier capture"
           aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">
        <div id="images"></div>
        <div class="tag" id="before">Before</div><div class="tag" id="after">After</div>
        <div id="divider"><span><svg viewBox="0 0 24 24"><path d="m8 8-4 4 4 4m8-8 4 4-4 4"/></svg></span></div>
      </div>
      <div id="pending" class="micro" role="status">Loading</div>
      <button id="shrink" aria-label="Exit enlarged view" title="Exit enlarged view (Esc)">
        <svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19"/></svg>
      </button>
    </div>
    <div id="location-bar" class="row between">
      <div id="locations" class="row" role="group" aria-label="Location"></div>
      <div class="row controls">
        <button id="prev" aria-label="Previous view" title="Previous view">
          <svg viewBox="0 0 24 24"><path d="M19 12H5m6-6-6 6 6 6"/></svg>
        </button>
        <button id="next" aria-label="Next view" title="Next view">
          <svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>
        </button>
      </div>
    </div>
  </article>
  <nav aria-label="Map selection">
    <div class="row between rail-head micro dim"><span id="rail-title">Maps</span><span id="map-index"></span></div>
    <div id="maps"></div>
  </nav>
</main>
<footer class="row between dim">
  <div class="keys">Drag to compare &nbsp; · &nbsp; <kbd>←</kbd> <kbd>→</kbd> Views <span id="map-keys">&nbsp; <kbd>1</kbd> – <kbd>7</kbd> Maps</span></div>
  <span id="summary" class="micro"></span>
</footer>
</div>
<dialog id="capture" aria-labelledby="capture-title">
  <div class="row between"><h2 id="capture-title">Capture details</h2>
    <button id="close" aria-label="Close" autofocus><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19"/></svg></button>
  </div>
  <p>Both frames use the same in-game camera, field of view, weather and graphics settings.
     The environment pass keeps vehicles visible and hides infantry, the HUD and first-person overlays.</p>
  <div id="details"></div>
  <details><summary>Font licenses</summary><pre>@@NOTICES@@</pre></details>
</dialog>
<script>
'use strict';
const review=@@REPORT@@;
const el=id=>document.getElementById(id);
const pairs=review.pairs, stage=el('stage'), slider=el('slider'), dialog=el('capture');
const pad=n=>String(n).padStart(2,'0');
const label=pair=>pair.label||pair.path.slice(0,-4).split('-').slice(2).filter(Boolean).map(word=>word[0].toUpperCase()+word.slice(1)).join(' ');
const pressed=(button,on)=>button.setAttribute('aria-pressed',String(on));
const modes=Array.from(el('mode').children);
const captions=review.weatherCompare?['Dry','Rain']:review.bounce?['0 bounces','5 bounces']:['Before','After'];
if(review.bounce){
  document.querySelector('.brand span').textContent='Bounced light · Press G to switch';
  slider.setAttribute('aria-label','Proportion showing zero diffuse bounces');
}
if(review.weatherCompare){
  document.querySelector('.brand span').textContent='Weather · Press W to switch';
  slider.setAttribute('aria-label','Proportion showing dry weather');
  dialog.querySelector('p').textContent='Dry and rain use the same build, browser, camera and graphics tier. Each retains its own exposure and atmosphere. The HUD and first-person overlays are hidden.';
}
if(review.bounce||review.weatherCompare){
  modes[0].textContent=el('before').textContent=captions[0];
  modes[2].textContent=el('after').textContent=captions[1];
}
let active=0, split=50, generation=0;

function compare(value){
  split=Math.round(Math.min(100,Math.max(0,value)));
  stage.style.setProperty('--split',split+'%');
  slider.setAttribute('aria-valuenow',String(split));
  slider.setAttribute('aria-valuetext',split+'% '+captions[0]+', '+(100-split)+'% '+captions[1]);
  el('divider').hidden=split===0||split===100;
  el('before').hidden=split<22;
  el('after').hidden=split>78;
  modes.forEach(button=>pressed(button,Number(button.dataset.split)===(split===0||split===100?split:50)));
}
for(const button of modes)button.onclick=()=>compare(Number(button.dataset.split));
function drag(event){
  const box=slider.getBoundingClientRect();
  compare(100*(event.clientX-box.left)/box.width);
}
slider.onpointerdown=event=>{
  if(!event.isPrimary||event.button!==0)return;
  slider.setPointerCapture(event.pointerId);drag(event);
};
slider.onpointermove=event=>{if(slider.hasPointerCapture(event.pointerId))drag(event)};
slider.ondblclick=()=>compare(50);
slider.onkeydown=event=>{
  const amount=event.shiftKey?10:2;
  const value={ArrowLeft:split-amount,ArrowDown:split-amount,ArrowRight:split+amount,
    ArrowUp:split+amount,Home:0,End:100,PageDown:split-10,PageUp:split+10}[event.key];
  if(typeof value==='number'){
    event.stopPropagation();event.preventDefault();compare(value);
  }
};
const walk=review.walk;
if(walk){
  document.body.classList.add('walk');
  el('rail-title').textContent='Camera stops';
  el('map-keys').hidden=true;
  el('maps').parentElement.setAttribute('aria-label','Camera selection');
}
const maps=Array.from({length:walk?pairs.length:7},(_,i)=>{
  const start=walk?i:i*3;
  const pair=pairs[start],button=document.createElement('button'),thumb=new Image();
  const number=document.createElement('small'),name=document.createElement('span');
  thumb.alt='';thumb.src=pair.new.src;number.textContent=pad(i+1);number.className='micro';
  name.append(number,walk?label(pair):pair.name);button.append(thumb,name);el('maps').append(button);
  button.onclick=()=>show(start);return button;
});
const locations=Array.from({length:walk?0:3},(_,i)=>{
  const button=document.createElement('button'),n=document.createElement('span');
  n.textContent=pad(i+1);button.append(n,' ');
  button.onclick=()=>show(3*Math.floor(active/3)+i);
  el('locations').append(button);return button;
});
async function show(index){
  active=(index+pairs.length)%pairs.length;
  const id=++generation,pair=pairs[active],view=pair.new;
  el('place').textContent=pair.name;
  el('position').textContent=pad(active+1)+' / '+pairs.length;
  const selected=walk?active:pair.id;
  el('map-index').textContent=pad(selected+1)+' / '+pad(maps.length);
  if(walk){
    el('locations').textContent=label(pair);
    const rail=el('maps'),button=maps[active];
    const viewBox=rail.getBoundingClientRect(),item=button.getBoundingClientRect();
    if(item.bottom>viewBox.bottom)rail.scrollTop+=item.bottom-viewBox.bottom;
    if(item.top<viewBox.top)rail.scrollTop-=viewBox.top-item.top;
  }
  el('summary').textContent=[view.width+' × '+view.height,view.fov+'° FOV',
    'Tier '+review.builds[0].tier,review.weatherCompare?'Dry / Rain':pair.weather?'Rain':'Dry'].join('  ·  ');
  maps.forEach((b,i)=>pressed(b,i===selected));
  locations.forEach((b,i)=>{
    b.lastChild.textContent=label(pairs[3*pair.id+i]);
    pressed(b,i===active%3);
  });
  document.documentElement.style.setProperty('--ratio',String(view.width/view.height));
  document.title='SALVO · '+pair.name+' / '+label(pair);
  el('pending').textContent='Loading';
  const a=new Image(),b=new Image();
  a.src=pair.old.src;b.src=pair.new.src;
  a.alt=pair.name+' '+label(pair)+' '+captions[0];b.alt=pair.name+' '+label(pair)+' '+captions[1];
  try{
    // Swap both frames together. A slow decode from a previous view must never
    // appear beside the latest frame while navigating rapidly.
    await Promise.all([a.decode(),b.decode()]);
    if(id!==generation)return;
    el('images').replaceChildren(a,b);
    el('pending').textContent='';
  }catch(error){
    if(id===generation)el('pending').textContent='Unable to decode this pair';
  }
}
el('prev').onclick=()=>show(active-1);
el('next').onclick=()=>show(active+1);
function expand(on){
  document.body.classList.toggle('expanded',on);
  (on?el('shrink'):el('expand')).focus({preventScroll:true});
  window.scrollTo(0,0);
}
el('expand').onclick=()=>expand(true);
el('shrink').onclick=()=>expand(false);
function details(){
  const info=el('details'),pair=pairs[active],v=pair.new;
  const vector=a=>a.map(x=>+x.toFixed(4)).join(', ');
  function row(title,...lines){
    const entry=document.createElement('section'),heading=document.createElement('strong');
    heading.textContent=title;entry.append(heading,'\n'+lines.join('\n'));info.append(entry);
  }
  info.replaceChildren();
  row(pair.name+' / '+label(pair), el('summary').textContent,
      'Eye (m)     '+vector(v.eye),'Target (m)  '+vector(v.target),
      'Post '+(v.post?'on':'off')+'   ·   Vehicles '+v.vehicles,
      'Full-size WebP  ·  Quality '+review.quality+'  ·  No image adjustments');
  if(review.bounce)row('Fixed exposure '+v.exposure,'768 samples per texel and probe',
      'Both views retain direct sunlight, sky visibility and emitters.');
  [pair.old,pair.new].forEach((frame,i)=>{
    const build=review.builds[i];
    const mirror=frame.planar?frame.planar+' px '+(frame.planarHDR?'HDR':'SDR'):'off';
    const profile=review.weatherCompare?'  ·  Exposure '+frame.exposure.toFixed(4)+'  ·  Planar '+mirror:'';
    row(captions[i],'Chromium '+build.browser+profile,
        frame.drawCalls+' draw calls  ·  '+frame.renderedTriangles.toLocaleString()+' rendered triangles',
        'Build SHA-256  '+build.sha256,'Source PNG SHA-256  '+frame.sha256);
  });
  dialog.showModal();dialog.scrollTop=0;
}
el('info').onclick=details;el('close').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog&&!dialog.matches(':hover'))dialog.close()};
document.onkeydown=event=>{
  if(dialog.open||event.ctrlKey||event.altKey||event.metaKey)return;
  const key=event.key.toLowerCase();
  if(key==='arrowleft'||key==='[')show(active-1);
  else if(key==='arrowright'||key===']')show(active+1);
  else if(!walk&&/^[1-7]$/.test(key))show(3*(Number(key)-1));
  else if(review.bounce&&key==='g')compare(split===100?0:100);
  else if(review.weatherCompare&&key==='w')compare(split===100?0:100);
  else if(key==='b')compare(100);
  else if(key==='a')compare(0);
  else if(key==='s')compare(50);
  else if(key==='f')expand(!document.body.classList.contains('expanded'));
  else if(key==='escape'&&document.body.classList.contains('expanded'))expand(false);
  else return;
  event.preventDefault();
};
compare(50);show(0);
</script>
</html>
"""


if __name__ == '__main__':
    main()
