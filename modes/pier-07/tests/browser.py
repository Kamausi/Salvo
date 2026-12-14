"""Exercise the desktop game, including the offline single-file export, via real input."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as work, sync_playwright() as playwright:
    if len(sys.argv)>1:
        export=Path(sys.argv[1]).resolve()
    else:
        export=Path(work)/'test.html'
        subprocess.run([sys.executable,str(ROOT/'tools/standalone.py'),str(export)],check=True)
    mesa=bool(os.environ.get('PIER_MESA'))
    args=['--ignore-gpu-blocklist','--disable-dev-shm-usage']
    args+=['--use-gl=angle','--use-angle=gl','--disable-software-rasterizer'] if mesa else ['--enable-unsafe-swiftshader']
    b=playwright.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                                  headless=not mesa,args=args)
    page=b.new_page(viewport={'width':960,'height':540})
    page.set_default_timeout(120000)
    page.context.set_offline(True)
    failures=[]
    page.on('pageerror',lambda err:failures.append(str(err)[:500]))
    page.on('console',lambda msg:failures.append(msg.text[:500]) if msg.type=='error' else None)
    page.on('request',lambda req:failures.append(req.url[:100]) if req.url.startswith(('http:','https:')) and not req.is_navigation_request() else None)
    # Inject the exported HTML as a single document. Managed Chromium builds
    # can disable direct file navigation, and no web server is needed.
    page.route('http://127.0.0.1/pier',lambda route:route.fulfill(path=export,content_type='text/html; charset=utf-8'))
    page.goto('http://127.0.0.1/pier')
    page.wait_for_function('''window.salvo || document.querySelector("#brief").innerText.startsWith("Could not")''')
    assert not failures,failures
    assert page.evaluate('salvo.stats.three')=='185'
    assert page.evaluate('salvo.game.targets.filter(t=>t.children.some(c=>c.isSkinnedMesh)).length')==6
    if directory:=os.getenv('PIER_SHOTS'):
        page.screenshot(path=str(Path(directory)/'menu.jpg'))
    if os.getenv('PIER_BENCH'):
        page.locator('#benchmark').click()
        page.wait_for_function('salvo.mode==="end"')
        report=page.evaluate('salvo.benchmark')
        assert (report['width'],report['height'])==(1920,1080)
        assert sum(report['frameMs'])>=20000 and report['meanFPS']>0
        assert page.evaluate('salvo.state.won')
        if output:=os.getenv('PIER_REPORT'):
            Path(output).write_text(json.dumps(report,indent=2)+'\n')
        print('Foreground benchmark OK',report['meanFPS'],report['frames'])
    page.locator('#go').click()
    page.wait_for_function('salvo.mode==="play" && salvo.state.elapsed>0')
    page.keyboard.down('w')
    page.wait_for_function('salvo.camera.position.z<11.45')
    page.keyboard.up('w')
    page.keyboard.down('c')
    page.wait_for_function('salvo.state.crouch>.99 && salvo.camera.position.y<1.1')
    page.keyboard.up('c')
    page.wait_for_function('salvo.state.crouch===0 && salvo.camera.position.y>1.5')
    page.keyboard.press('f')
    page.wait_for_function('salvo.state.ammo<30')
    page.keyboard.press('p')
    page.wait_for_function('salvo.mode==="pause"')
    frozen=page.evaluate('salvo.state.elapsed')
    page.wait_for_timeout(340)
    assert page.evaluate('salvo.state.elapsed')==frozen
    page.locator('#go').click()
    page.wait_for_function('(t)=>salvo.state.elapsed>t',arg=frozen)
    page.keyboard.press('p')
    page.locator('#restart').click()
    page.wait_for_function('salvo.mode==="play" && salvo.state.ammo===30 && salvo.state.hits===0')
    assert page.evaluate('salvo.state.health===100 && salvo.camera.position.z>11.7')
    page.keyboard.press('p')
    page.wait_for_function('salvo.mode==="pause"')
    page.set_viewport_size({'width':844,'height':390})
    page.wait_for_function('document.querySelector("#view").height===390')
    # Controller in slot 1 after another device has disconnected. Keep
    # A held during resume to verify the first play tick cannot also jump.
    page.bring_to_front()
    page.evaluate("""() => {
        const pad={connected:true,index:1,mapping:'standard',axes:[0,0,0,0],
                   buttons:Array.from({length:17},()=>({pressed:false}))};
        Object.defineProperty(navigator,'getGamepads',{value:()=>[null,pad]});
        window.setButton=(i,pressed)=>{pad.buttons[i].pressed=pressed};
        setButton(0,true);
    }""")
    page.wait_for_function('salvo.mode==="play"')
    page.evaluate('setButton(0,false)')
    page.wait_for_function('salvo.state.elapsed>0.28')
    assert page.evaluate('salvo.state.grounded')
    page.evaluate('setButton(9,true)')
    page.wait_for_function('salvo.mode==="pause"')
    page.evaluate('setButton(9,false)')
    page.wait_for_timeout(80)
    page.evaluate('setButton(3,true)')
    page.wait_for_function('salvo.mode==="play" && salvo.state.ammo===30')
    page.evaluate('setButton(3,false)')
    page.keyboard.press('p')
    page.wait_for_function('salvo.mode==="pause"')
    assert page.evaluate('salvo.renderer.getContext().getError()')==0
    assert not failures,failures
    print('Offline export OK',page.evaluate('salvo.stats'))
    b.close()
