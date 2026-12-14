"""Capture clean eye-height views from the game for the environment comparison."""
import argparse
import base64
from functools import partial
import threading
from capture import ROOT, open_browser, Server, ThreadingHTTPServer, sync_playwright

# x, z, yaw, pitch in the same world space as the live controller.
views = {
    'entry': (.35,11.8,.245,.045),
    'lane': (0,9,.185,.013),
    'workshop': (-6.8,4,-1.81,.05),
    'warehouse': (7.5,-1,1.92,.05),
    'quay': (-.8,-12.5,-.14,.10),
    'inland': (1,-6,3.14,.04),
}


def run(args):
    out=ROOT/'docs/stills'
    out.mkdir(exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Server,directory=str(ROOT))) as server, sync_playwright() as p:
        server.frame=None
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser=open_browser(p,args.mesa)
        page=browser.new_page()
        errors=[]
        page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/?capture=1&w=1920&h=1080')
        page.wait_for_function('!!window.salvo',timeout=120000)
        for name,view in views.items():
            image=page.evaluate("""([x,z,yaw,pitch])=>{
              const {camera,renderer,post,frame}=salvo;
              camera.position.set(x,1.65,z);camera.rotation.set(pitch,yaw,0,'YXZ');
              post.reset();frame(1/60);
              return renderer.domElement.toDataURL('image/jpeg',.94)
            }""",view)
            if errors:
                raise RuntimeError(errors)
            (out/f'{name}.jpg').write_bytes(base64.b64decode(image.split(',')[1]))
        browser.close()
        server.shutdown()


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--mesa',action='store_true')
    run(cli.parse_args())
