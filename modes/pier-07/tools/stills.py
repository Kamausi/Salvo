"""Capture standing eye-height views from the game for the art review."""
import argparse
import base64
from functools import partial
import json
from math import pi
from pathlib import Path
import subprocess
import threading

from capture import ROOT, open_browser, Server, ThreadingHTTPServer, sync_playwright


def camera_views():
    # Use the same positions and headings the floor plan and traversal test use.
    return json.loads(subprocess.check_output(
        ['node', 'tools/walk.mjs', '--views'], cwd=ROOT, text=True))


def angles(turns):
    # A positive Three.js yaw looks to the left. The viewer advances clockwise.
    for name,(x,z,yaw,pitch) in camera_views().items():
        if not turns:
            yield name, [x,z,yaw,pitch]
        else:
            for step in range(1,6):
                yield f'{name}-{step}', [x,z,yaw-step*pi/3,pitch]


def run(args):
    out=args.turns or ROOT/'docs/stills'
    out.mkdir(exist_ok=True,parents=True)
    width,height=(1280,720) if args.turns else (1920,1080)
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Server,directory=str(ROOT))) as server, sync_playwright() as p:
        server.frame=None
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser=open_browser(p,args.mesa)
        page=browser.new_page()
        errors=[]
        page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/?capture=1&w={width}&h={height}')
        page.wait_for_function('!!window.salvo',timeout=120000)
        if errors:
            raise RuntimeError(errors)
        for name,view in angles(args.turns):
            image=page.evaluate("""([view,width,height])=>{
              const [x,z,yaw,pitch]=view;
              const {camera,renderer,post,frame}=salvo;
              const gl=renderer.getContext();
              if(gl.drawingBufferWidth!==width || gl.drawingBufferHeight!==height)
                throw Error('Camera review resolution changed');
              camera.position.set(x,1.65,z);camera.rotation.set(pitch,yaw,0,'YXZ');
              post.reset();frame(1/60);
              const uri=renderer.domElement.toDataURL('image/jpeg',.94);
              if(gl.getError()!==gl.NO_ERROR || gl.isContextLost())
                throw Error('Could not render camera');
              return uri;
            }""",[view,width,height])
            if errors:
                raise RuntimeError(errors)
            (out/f'{name}.jpg').write_bytes(base64.b64decode(image.split(',')[1]))
            print(name,flush=True)
        browser.close()
        server.shutdown()


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--mesa',action='store_true')
    cli.add_argument('--turns',type=Path,metavar='DIRECTORY',
                     help='Capture five additional headings per stop at 1280 x 720')
    run(cli.parse_args())
