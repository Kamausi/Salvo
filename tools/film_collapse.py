#!/usr/bin/env python3
"""Render one Classic collapse from a locked, native eye-height review camera.

python3 tools/film_collapse.py index.html --map vellara --angle reverse --out /tmp/market
python3 tools/film_collapse.py --source --map ferro --out /tmp/workshop

A 30 Hz take samples the actual 60 Hz simulation. Encoding runs offline,
independent of wall clock or display speed. Requires Playwright, Chromium,
FFmpeg with libx264, and ffprobe. Set PIER_MESA=1 for a desktop Mesa session.
"""
import argparse
from base64 import b64decode
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright
from test_environments import COLLAPSE_VIEWS, LOAD, ROOT, SETUP, SHOT, VIEWS, serve


FPS, HZ = 30, 60
FRAMES, TRIGGER = 72, 18

# Only the support IDs returned by the existing integrity test receive damage.
# Restore play state and the audio dispatcher before the world-only draw.
# The review camera has no weapon or soldier overlays. Keep the actual shadow
# refresh, portal attachments, cloth animation and production post stack.
FRAME = """([index, mark, supports, trigger, hz, fps])=>{
  const tick=index*(hz/fps), events=[];
  if(document.hidden)throw Error('Hidden page would suppress sound dispatch');
  if(destruction.stats().tick!==Math.max(0,tick-hz/fps))throw Error('Simulation clock drift');
  const previous=STATE, audio=COMBAT_AUDIO;
  try {
    STATE='play';
    COMBAT_AUDIO={
      play(type,surface,options){
        const t=destruction.stats().tick;
        const {pos,gain=1,occlusion=0}=options;
        events.push({time:t/hz,tick:t,surface,pos:[pos.x,pos.y,pos.z],gain,occlusion});
        return audio?.play(type,surface,options);
      }
    };
    if(index>0){
      for(let k=0;k<hz/fps;k++){
        X.sim_clear_events();
        simTick(null);
      }
      const base=X.sim_ents()>>>2;
      SalvoCloth.update(1/fps,{x:F[base],y:F[base+1],z:F[base+2]});
    }
    if(tick===trigger){
      X.sim_clear_events();
      for(const id of supports){
        const hp=X.sim_box_hp(id);
        if(!(hp>0))throw Error('Support unavailable before the cue '+id);
        X.sim_sc_box_damage(id,hp);
      }
      destruction.afterTick(0);
      if(!destruction.stats().pending)throw Error('No queued support failure');
    }
  } finally {COMBAT_AUDIO=audio;STATE=previous;}
  const s=destruction.stats();
  if(s.tick!==tick || tick<trigger&&s.breaks)throw Error('Wrong collapse timing');
  const state={index,time:tick/hz,tick,checksum:X.sim_checksum()>>>0,queue:s.pending,
    breaks:s.breaks,detached:s.detached,impacts:s.impacts,piles:s.cover,
    rubble:s.rubble.active,chips:s.chips.active};
  const draw=frameRest;
  try{
    // SHOT normally supplies a constant time for comparisons of stills.
    frameRest=()=>draw(1/fps,1000*tick/hz);
    const image=(@SHOT@)([...mark,null,true]);
    return {events,state,image};
  } finally {frameRest=draw;}
}""".replace('@SHOT@', SHOT)


def encode(page, args, mark, record):
    # Publish the video only after the encoder and container checks pass.
    with TemporaryDirectory(dir=args.out) as tmp:
        dest = Path(tmp) / 'silent.mp4'
        command = [
            'ffmpeg', '-hide_banner', '-loglevel', 'error', '-nostdin',
            '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'png', '-i', 'pipe:0',
            '-an', '-c:v', 'libx264', '-threads', '2', '-preset', 'fast', '-crf', '16',
            '-vf', 'scale=in_range=full:out_range=limited:out_color_matrix=bt709,format=yuv420p',
            '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
            '-movflags', '+faststart', dest,
        ]
        with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
            for i in range(FRAMES):
                if record['errors']:
                    raise RuntimeError(record['errors'][0])
                frame = page.evaluate(FRAME, [i, mark, record['evidence']['supports'], TRIGGER, HZ, FPS])
                shot, state = frame['image'], frame['state']
                if (shot['width'], shot['height']) != (args.width, args.height):
                    raise RuntimeError('Native drawing buffer changed size')
                camera = dict(angle=args.angle, **{k: shot[k] for k in ('feet', 'eye', 'target', 'fov')})
                if camera != record.setdefault('camera', camera):
                    raise RuntimeError('Camera mark moved')
                if args.map == 'vellara' and shot['blackSquare'] >= 5:
                    raise RuntimeError(f'Blackout in frame {i}')
                png = b64decode(shot['png'].split(',', 1)[1], validate=True)
                encoder.stdin.write(png)
                state.update(sha256=sha256(png).hexdigest(), calls=shot['drawCalls'],
                             triangles=shot['renderedTriangles'])
                record['frames'].append(state)
                record['events'].extend(frame['events'])
                if i % 6 == 0 or i == FRAMES - 1:
                    print(f"{i+1}/{FRAMES}  tick {state['tick']}  pending {state['queue']}"
                          f"  impacts {state['impacts']}  cover {state['piles']}", flush=True)
        if encoder.returncode:
            raise RuntimeError(f'FFmpeg exited with {encoder.returncode}')
        probe = subprocess.check_output([
            'ffprobe', '-v', 'error', '-show_streams', '-of', 'json', dest])
        stream, = json.loads(probe)['streams']
        if (stream['codec_name'], stream['width'], stream['height'], stream['avg_frame_rate'],
                int(stream['nb_frames'])) != ('h264', args.width, args.height, f'{FPS}/1', FRAMES):
            raise RuntimeError('Encoded stream differs from requested take')
        if state['queue'] or not state['impacts'] or not state['piles']:
            raise RuntimeError('Incomplete structural failure')
        if not {'collapse', 'land'} <= {e['surface'] for e in record['events']}:
            raise RuntimeError('Missing impact sound dispatch')
        record['silentSha256'] = sha256(dest.read_bytes()).hexdigest()
        dest.replace(args.out / 'silent.mp4')


def render(args, html):
    seconds = FRAMES / FPS
    record = dict(sha256=sha256(html).hexdigest(), map=args.map, tier=args.tier,
                  width=args.width, height=args.height, fps=FPS, hz=HZ, duration=seconds,
                  triggerTick=TRIGGER, frames=[], events=[], errors=[])
    report = args.out / 'film.json'
    views = {prefix.rstrip('-') or 'main': [*coords, lens]
             for prefix, coords, lens in COLLAPSE_VIEWS[args.map]}

    def fail(error):
        record['errors'].append(str(error)[:800])

    def route(request):
        target = request.request.url
        if target == url:
            request.continue_()
        elif target == 'http://localhost:8080/v1/leaderboard':
            request.fulfill(json={'players': []}, headers={'Access-Control-Allow-Origin': '*'})
        elif target.endswith(('/favicon.ico', '/classic/modes/pier-07/index.html')):
            request.fulfill(status=204)
        else:
            fail('Blocked request ' + target[:180])
            request.abort()

    mesa = os.getenv('PIER_MESA') == '1'
    flags = ['--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--disable-backgrounding-occluded-windows']
    flags += ['--use-gl=angle', '--use-angle=gl', '--disable-software-rasterizer'] if mesa else ['--enable-unsafe-swiftshader']
    with serve(html) as url, sync_playwright() as pw:
        browser = pw.chromium.launch(headless=not mesa, args=flags,
                                     executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
        try:
            record['browser'] = browser.version
            ctx = browser.new_context(viewport=dict(width=args.width, height=args.height),
                                      service_workers='block', device_scale_factor=1)
            ctx.route('**/*', route)
            page = ctx.new_page()
            page.set_default_timeout(240000)
            page.on('pageerror', fail)
            page.on('console', lambda msg: fail(msg.text) if msg.type == 'error' else None)
            page.add_init_script(f'({SETUP})({args.tier})')
            page.goto(url, wait_until='domcontentloaded')
            page.bring_to_front()
            page.wait_for_function("typeof BOOTED!=='undefined'&&(BOOTED||BOOT_FAILED)", polling=100)
            if not page.evaluate('BOOTED'):
                raise RuntimeError(page.evaluate("document.getElementById('err').textContent"))
            record['scene'] = page.evaluate(LOAD, [list(VIEWS).index(args.map), args.tier, 0])
            page.wait_for_function("typeof environmentTexturesReady!=='function'||environmentTexturesReady()", polling=50)
            record['seed'] = page.evaluate('MATCH.seed')
            check = (ROOT / 'tools/check_collapse.js').read_text()
            record['evidence'] = page.evaluate('(' + check + ')', 'intact')['evidence']
            encode(page, args, views[args.angle], record)
            # Retain the event trace even if the host lacks an audio encoder.
            report.write_text(json.dumps(record, indent=2) + '\n')
            from mix_collapse import finish
            eye, target = record['camera']['eye'], record['camera']['target']
            record['audio'] = finish(page, args.out, record['events'], seconds, eye, target)
            report.write_text(json.dumps(record, indent=2) + '\n')
            if record['errors']:
                raise RuntimeError(record['errors'][0])
        finally:
            browser.close()
    print(report, flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('entry', nargs='?', type=Path, default=ROOT / 'index.html')
    parser.add_argument('--source', action='store_true', help='Expand the working src/ package in memory')
    parser.add_argument('--map', choices=('vellara', 'ferro'), default='vellara')
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--width', type=int, default=1280)
    parser.add_argument('--height', type=int, default=720)
    parser.add_argument('--tier', type=int, choices=(1, 2, 3), default=3)
    parser.add_argument('--angle', choices=('main', 'side', 'reverse'), default='main')
    args = parser.parse_args()
    if any(n <= 0 or n % 2 for n in (args.width, args.height)):
        parser.error('Expected positive even video dimensions')
    if args.source:
        from bundle import build
        html = build(str(ROOT / 'src'))
    else:
        html = args.entry.read_bytes()
    args.out.mkdir(parents=True, exist_ok=True)
    render(args, html)


if __name__ == '__main__':
    main()
