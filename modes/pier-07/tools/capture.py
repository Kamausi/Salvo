"""Capture a live, fixed-clock play session and/or collect synchronized render timings."""
import argparse
import json
import math
import os
import shutil
import statistics
import subprocess
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Server(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        if self.path != '/frame' or not self.server.frame:
            self.send_error(404)
            return
        data = self.rfile.read(int(self.headers['Content-Length']))
        if not (data.startswith(b'\xff\xd8') and data.endswith(b'\xff\xd9')):
            self.send_error(400)
            return
        self.server.frame.write_bytes(data)
        self.send_response(204)
        self.end_headers()


def open_browser(p, mesa):
    flags = ['--disable-background-timer-throttling', '--disable-dev-shm-usage']
    if mesa:
        flags += ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl',
                  '--disable-software-rasterizer']
    return p.chromium.launch(headless=not mesa, args=flags,
        executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))


def run(args):
    out = args.directory.resolve()
    out.mkdir(parents=True, exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1', 0),partial(Server,directory=str(ROOT))) as server, sync_playwright() as p:
        server.frame = None
        threading.Thread(target=server.serve_forever,daemon=True).start()
        b = open_browser(p,args.mesa)
        page = b.new_page()
        errors = []
        page.on('console',lambda msg: errors.append(msg.text) if msg.type=='error' else None)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/?capture=1&w={args.width}&h={args.height}')
        page.wait_for_function('window.salvo || document.getElementById("brief").innerText.startsWith("Could not")',timeout=120000)
        if errors:
            raise RuntimeError(errors)
        info = page.evaluate("""async()=>{
          const {camera,game,renderer}=salvo;
          const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
          const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
          const buffer=document.createElement('canvas');
          buffer.width=width;buffer.height=height;
          const ctx=buffer.getContext('2d',{alpha:false});
          const pixel=new Uint8Array(4);
          window.save=async()=>{
            ctx.drawImage(renderer.domElement,0,0);
            ctx.drawImage(document.getElementById('hud'),0,0);
            const body=await new Promise(ok=>buffer.toBlob(ok,'image/jpeg',.954));
            if(!(await fetch('/frame',{method:'POST',body})).ok) throw Error('JPEG write failed');
          };
          window.play=(await import('/tools/take.mjs')).take(game,camera);
          window.measure=(t,dt)=>{
            const a=performance.now();play(t);salvo.frame(dt);
            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
            const ms=performance.now()-a;
            if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL readback error');
            return ms;
          };
          return {width,height,gl:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'undisclosed',
            userAgent:navigator.userAgent,...salvo.stats};
        }""")
        assert (info['width'],info['height']) == (args.width,args.height)
        print(info,flush=True)
        if args.frame is not None:
            target = args.frame
            server.frame = out / f'{target:04d}.jpg'
            # Evaluate every preceding simulation input via take(). Earlier
            # render history is intentionally cold in single-frame mode.
            page.evaluate("""async ([i,fps])=>{
                play(i/fps);salvo.post.reset();salvo.frame(1/fps);await save();
            }""", [target,args.fps])
        elif args.benchmark:
            samples = []
            for i in range(args.benchmark + 4):
                ms = page.evaluate('(t)=>measure(t,1/60)',i/60)
                if i>=4:
                    samples.append(ms)
            info.update(sampleCount=len(samples),warmups=4,frameMs=samples,
                        meanFPS=1000/statistics.mean(samples),medianMs=statistics.median(samples),
                        p95ms=sorted(samples)[math.ceil(.95*len(samples))-1])
            print(info['meanFPS'], 'fps', flush=True)
            (out/'benchmark.json').write_text(json.dumps(info,indent=2)+'\n')
        else:
            n = 20*args.fps
            start = time.monotonic()
            for i in range(n):
                server.frame = out/f'{i:04d}.jpg'
                page.evaluate("""async ([i,fps])=>{play(i/fps);salvo.frame(1/fps);await save()}""",[i,args.fps])
                if errors:
                    raise RuntimeError(errors)
                if i%12==0:
                    print(f'{i}/{n}  {time.monotonic()-start:.1f}s', flush=True)
            info['result']=page.evaluate('()=>{play(20);return salvo.state}')
            info.update(fps=args.fps,duration=20,frames=n,secondsToCapture=time.monotonic()-start)
            (out/'events.json').write_text(json.dumps(page.evaluate('salvo.game.events'),indent=2)+'\n')
            (out/'session.json').write_text(json.dumps(info,indent=2)+'\n')
            print(info['result'],flush=True)
        b.close()
        server.shutdown()
    if errors:
        raise RuntimeError(errors)
    if args.frame is not None or args.benchmark or not args.movie:
        return
    subprocess.run(['node',str(ROOT/'tools/soundtrack.mjs'),str(out/'events.json'),str(out/'mix.wav')],check=True)
    subprocess.run(['ffmpeg','-y','-loglevel','warning','-framerate',str(args.fps),'-i',str(out/'%04d.jpg'),
                    '-i',str(out/'mix.wav'),'-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
                    '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
                    '-c:v','libx264','-crf','21','-threads','4','-preset','fast',
                    # Catch inter-sample peaks before AAC. Disable automatic gain
                    # and compensate the lookahead so cues stay on their tick.
                    '-af','aresample=192000,alimiter=limit=0.49:attack=3:release=60:level=0:latency=1,aresample=48000',
                    '-c:a','aac','-b:a','256k',
                    '-movflags','+faststart','-t','20',str(args.movie)],check=True)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('directory',type=Path)
    cli.add_argument('--mesa',action='store_true',help='Headed Linux llvmpipe session with DISPLAY set')
    cli.add_argument('--width',type=int,default=3840)
    cli.add_argument('--height',type=int,default=2160)
    cli.add_argument('--fps',type=int,default=24)
    group=cli.add_mutually_exclusive_group()
    group.add_argument('--frame',type=int,help='Read back one frame of the input path with fresh temporal history')
    group.add_argument('--benchmark',type=int,help='Number of synchronized samples instead of video')
    group.add_argument('--movie',type=Path)
    args=cli.parse_args()
    if min(args.fps,args.width,args.height)<1 or (args.benchmark is not None and args.benchmark<1):
        cli.error('Dimensions, frame rate and sample count must be positive')
    if args.frame is not None and not 0<=args.frame<20*args.fps:
        cli.error('Frame must be within the 20-second take')
    run(args)
