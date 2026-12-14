"""Navigate between the actual SALVO shell and Pier 07. Needs local Chromium."""
import argparse
from contextlib import contextmanager
from urllib.parse import quote
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import shutil
from subprocess import run
import sys
import tempfile
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


@contextmanager
def serve():
    handler = partial(Static, directory=str(ROOT.parent))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/{quote(ROOT.name)}/index.html'
        finally:
            server.shutdown()
            thread.join()


def check(browser, start, offline, standalone=False, folder=None):
    ctx = browser.new_context(viewport={'width': 960, 'height': 540}, offline=offline)
    page = ctx.new_page()
    # Classic normally probes an optional local game service. Keep the
    # integration fixture independent of any account or running service.
    page.route('http://localhost:8080/v1/leaderboard',lambda r:r.fulfill(
        json={'players':[]},headers={'Access-Control-Allow-Origin':'*'}))
    # Managed browsers may block file navigation. Offline routing supplies
    # the real exported documents, with every other request still blocked.
    if folder:
        base='http://127.0.0.1/pack/'
        start=base+'index.html'
        page.route(start,lambda r:r.fulfill(path=folder/'index.html',content_type='text/html'))
        if standalone:
            # An SPA host can return a generic app shell instead of a 404.
            page.route(base+'modes/pier-07/index.html',lambda r:r.fulfill(body='<!doctype html><title>Other</title>'))
        else:
            page.route(base+'SALVO-Pier-07.html',lambda r:r.fulfill(
                path=folder/'SALVO-Pier-07.html',content_type='text/html'))
    page.set_default_timeout(60000)
    page.on('requestfailed',lambda r:print('Request failed',r.url[:120],r.failure,flush=True))
    page.on('response',lambda r:print('Bad response',r.status,r.url[:120],flush=True) if r.status>=400 else None)
    errors = []
    page.on('pageerror', lambda message: errors.append(str(message)[:300]))
    page.on('console', lambda message: errors.append(message.text[:300]) if message.type=='error' else None)
    try:
        print('Loading', start, flush=True)
        page.goto(start)
        page.locator('#frontStart:enabled').click()
        page.locator('#frontHub').wait_for()
        assert page.evaluate("THREE.REVISION === '187' && renderer.getContext() instanceof WebGL2RenderingContext")
        assert page.locator('#frontChoices button').count() == 4
        if standalone:
            assert page.locator('#frontPier').is_hidden()
            assert not errors,errors
            print('Classic-only file stays standalone')
            return
        page.locator('#frontPier').wait_for()
        assert 'VELLARA' in page.locator('#frontPier').inner_text()
        assert page.locator('#frontPier').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        print('Optional deployment available',flush=True)
        page.locator('#frontChoices button').last.focus()
        page.keyboard.press('ArrowRight')
        assert page.evaluate("document.activeElement.id === 'frontPier'")
        page.keyboard.press('Enter')
        page.wait_for_url('**.html#from-salvo')
        page.locator('#home').wait_for()
        page.wait_for_function("window.salvo?.stats.three==='187'")
        print('Pier ready',flush=True)
        page.locator('#go').click()
        page.wait_for_function("salvo.mode==='play' && salvo.state.elapsed>0")
        page.keyboard.press('p')
        page.wait_for_function("salvo.mode==='pause'")
        page.locator('#home').click()
        page.locator('#frontHub').wait_for()
        page.locator('#frontPier').wait_for()
        assert page.evaluate("!window.salvo && THREE.REVISION==='187' && SalvoFront.route()==='home'")
        page.locator('[data-route="survival"]').click()
        page.locator('[data-route="zombies"]').wait_for()
        assert page.locator('#frontPier').is_hidden()
        page.locator('#frontHubBack').click()
        page.locator('[data-route="multiplayer"]').click()
        page.locator('[data-route="standard"]').click()
        page.locator('#deploy:enabled').wait_for()
        assert page.evaluate("SalvoFront.route()==='standard'")
        page.locator('#customBox summary').click()
        page.locator('#optMap .m0').wait_for()
        # The district thumbnails must decode with the network disabled too.
        cards = page.locator('#optMap .map').evaluate_all("""async buttons=>{
          const sources=buttons.map(b=>getComputedStyle(b,'::before').backgroundImage);
          if(new Set(sources).size!==7 || sources.some(s=>!s.includes('data:image/webp;base64,')))
            throw Error('Missing map imagery');
          return Promise.all(sources.map(async url=>{
            const image=new Image();
            image.src=url.slice(5,-2);
            await image.decode();
            return [image.naturalWidth,image.naturalHeight];
          }));
        }""")
        assert cards==[[480,270]]*7, cards
        page.locator('#optMap .m4').click()
        assert page.locator('#optMap .m4').get_attribute('aria-pressed') == 'true'
        page.locator('#optMap .m0').click()
        assert page.locator('#optMap .m0').get_attribute('aria-pressed') == 'true'
        print('Main menu → Pier 07 → pause → main menu → Survival → Standard OK')
        assert not errors,errors
    finally:
        if errors:
            print('Browser messages',errors[:6],file=sys.stderr)
        ctx.close()


if __name__=='__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('--hosted-only',action='store_true')
    cli.add_argument('--offline-only',action='store_true')
    cli.add_argument('--file',action='store_true',help='Use direct file navigation on unmanaged desktops')
    opts = cli.parse_args()
    mesa = bool(os.environ.get('PIER_MESA'))
    args=['--ignore-gpu-blocklist']
    args+=['--use-gl=angle','--use-angle=gl','--disable-software-rasterizer'] if mesa else ['--enable-unsafe-swiftshader']
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                             headless=not mesa,args=args)
        if not opts.offline_only:
            with serve() as url:
                check(b,url,False)
        if not opts.hosted_only:
            with tempfile.TemporaryDirectory() as out:
                run([sys.executable,'tools/bundle.py','src',out,'--pier'],cwd=ROOT,check=True)
                check(b,(Path(out)/'index.html').as_uri(),True,folder=None if opts.file else Path(out))
            check(b,(ROOT/'index.html').as_uri(),True,True,folder=None if opts.file else ROOT)
        b.close()
