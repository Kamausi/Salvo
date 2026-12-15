"""Exercise the offline walk through its controls. Keep the native camera and renderer.

python3 tools/test_walk_browser.py dist/Old-Town.html --out /tmp/walk --width 3840
Use PIER_MESA=1 with an isolated DISPLAY for desktop GL. A test window losing
focus pauses the walk. This is a camera regression run, not a frame-rate test.
"""
import argparse
import base64
from hashlib import sha256
import json
import math
import os
from pathlib import Path
import shutil
import struct

from playwright.sync_api import sync_playwright
from test_environments import serve


# Step only the walk loop. Keep normal asset loading, browser event delivery
# and the 60 Hz WASM prediction ticks. Grab the actual WebGL drawing buffer
# before the browser discards it, independent of the screen resolution.
CONTROL = """{
    const request = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=cb=>{
        if(cb.name!=='walkFrame')return request(cb);
        window.nextWalkFrame=cb;
    };
    window.stepWalk=(capture,ms)=>{
        window.testTime=(window.testTime||performance.now())+ms;
        const cb=window.nextWalkFrame;
        window.nextWalkFrame=null;
        cb(window.testTime);
        if(!capture)return;
        const gl=renderer.getContext(),p=POST.stats();
        const png=canvas.toDataURL('image/png');
        return {state:STATE,eye:camera.position.toArray(),rotation:camera.rotation.toArray(),
            boots:scene.getObjectByName('Old Town walking clothes')?.visible,
            fov:camera.fov, width:canvas.width,height:canvas.height,glError:gl.getError(),
            hdr:p.profile.hdr,floatAvailable:!!gl.getExtension('EXT_color_buffer_float'),
            meter:p.metering,steady:document.documentElement.hasAttribute('data-walk-steady'),
            paused:!walkGate.hidden,clock:X.sim_tick_count(),actors:X.sim_ent_count(),
            storage:localStorage.length,three:THREE.REVISION,drawCalls:renderer.info.render.calls,png};
    };
}"""


def check(entry, out, width):
    height=width*9//16
    html=entry.read_bytes()
    out.mkdir(parents=True,exist_ok=True)
    errors=[]
    records={}
    def failure(value):
        errors.append(str(value)[:1800])
        print(errors[-1],flush=True)

    def route(r):
        if r.request.url==url:
            r.continue_()
        elif r.request.url.endswith('/favicon.ico'):
            r.fulfill(status=204)
        else:
            failure('Unexpected resource '+r.request.url[:200])
            r.abort()

    def capture(name):
        row=page.evaluate('stepWalk(true,200)')
        data=base64.b64decode(row.pop('png').split(',',1)[1],validate=True)
        assert (row['width'],row['height'])==struct.unpack('>II',data[16:24])==(width,height)
        assert row['glError']==0 and row['three']=='187' and row['drawCalls']>30
        assert row['state']=='walk' and not row['paused'] and row['meter']
        assert row['clock']==row['storage']==0 and row['actors']==1
        assert row['hdr']==row['floatAvailable']
        assert row['boots']==(row['rotation'][0]<-.48)
        assert not errors,errors
        row['sha256']=sha256(data).hexdigest()
        records[name]=row
        (out/(name+'.png')).write_bytes(data)
        print(name,row['eye'],row['rotation'],flush=True)
        return row

    def look(dx,dy):
        # Mouse deltas in locked mode. Use the drag fallback in headless
        # browsers that decline pointer lock.
        if page.evaluate('document.pointerLockElement===canvas'):
            page.evaluate('''([x,y])=>window.dispatchEvent(new MouseEvent("mousemove",
                {movementX:x,movementY:y}))''',[dx,dy])
        else:
            page.mouse.move(width/2,height/2)
            page.mouse.down()
            page.mouse.move(width/2+dx*.0022/.0035,height/2+dy*.0022/.0035)
            page.mouse.up()

    mesa=os.getenv('PIER_MESA')=='1'
    flags=['--ignore-gpu-blocklist','--disable-dev-shm-usage']
    flags+=['--use-gl=angle','--use-angle=gl','--disable-software-rasterizer'] if mesa else ['--enable-unsafe-swiftshader']
    with serve(html) as url,sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                                  headless=not mesa,args=flags)
        page=browser.new_page(viewport=dict(width=width,height=height),device_scale_factor=1,
                              reduced_motion='no-preference',service_workers='block')
        page.set_default_timeout(240000)
        page.on('pageerror',failure)
        page.on('console',lambda m:failure(m.text) if m.type=='error' else None)
        page.route('**/*',route)
        page.add_init_script(CONTROL)
        page.goto(url,wait_until='domcontentloaded')
        page.wait_for_function("typeof BOOTED!=='undefined'&&(BOOTED||BOOT_FAILED)",polling=100)
        assert page.evaluate('BOOTED') and not errors,errors
        page.screenshot(path=str(out/'entrance.png'))
        page.locator('#walkEnter').click()
        page.wait_for_function('walkGate.hidden')
        clock=capture('clock')
        assert abs(clock['eye'][1]-8.02)<.001 and not clock['steady']
        look(0,900)
        feet=capture('underfoot')
        assert feet['boots'] and feet['rotation'][0]<-1.54 and feet['eye']==clock['eye']
        page.keyboard.press('3')
        charts=capture('charts')
        look(1428,0)
        turn=capture('turn')
        assert abs(charts['rotation'][1]-turn['rotation'][1]-math.pi)<.003
        assert charts['eye']==turn['eye']
        # Walk closer to the mechanism. Use the same input as an ordinary
        # visitor so this catches floating props and blocked approaches.
        page.keyboard.press('6')
        page.keyboard.down('w')
        for _ in range(4):
            page.evaluate('stepWalk(false,200)')
        page.keyboard.up('w')
        close=capture('gearwork')
        assert .7<clock['eye'][2]-close['eye'][2]<2.5
        assert abs(close['eye'][1]-clock['eye'][1])<.03
        page.keyboard.press('5')
        bedroom=capture('bedroom')
        assert abs(bedroom['eye'][1]-4.34)<.001
        page.keyboard.press('m')
        page.keyboard.press('1')
        stairs=capture('stairs')
        assert stairs['steady'] and abs(stairs['eye'][1]-1.62)<.001
        page.keyboard.down('w')
        for _ in range(3):
            page.evaluate('stepWalk(false,200)')
        page.keyboard.up('w')
        assert capture('climb')['eye'][1]>2.0
        for key,name,h in [('2','bells',4.82),('4','piazza',1.62),('8','market',1.62),('7','tailor',1.62)]:
            page.keyboard.press(key)
            assert abs(capture(name)['eye'][1]-h)<.001
        page.keyboard.down('w')
        for _ in range(4):
            page.evaluate('stepWalk(false,200)')
        page.keyboard.up('w')
        look(0,139)
        needle=capture('needle')
        assert abs(needle['eye'][0]+8.5)<.2 and -26.3<needle['eye'][2]<-25.8
        for key,name,x,z in [('9','arcade',1.25,7.51),('0','tree-bed',-5.75,-4.71),
                             ('B','bookseller',9.65,-22.53),('F','la-fonte',20.01,25.45),
                             ('G','west-gate',-27.57421,23.54055),
                             ('H','bakers-row',22.94,13.49),
                             ('J','wine-street',-21.84,25.8),
                             ('K','fruit-crates',-21.12,11.05),
                             ('L','bread-trough',20.55,11.47)]:
            page.keyboard.press(key)
            px,py,pz=capture(name)['eye']
            assert math.hypot(px-x,pz-z)<.025 and abs(py-1.62)<.001
            assert page.locator('#walkPlaces [aria-current="location"] b').text_content()==key
        page.keyboard.press('Escape')
        page.wait_for_function('!walkGate.hidden')
        assert page.evaluate("walkAction.textContent==='Resume walk'")
        assert len({row['sha256'] for row in records.values()})==len(records)
        assert not errors,errors
        manifest=dict(browser=browser.version,build=sha256(html).hexdigest(),views=records)
        (out/'walk.json').write_text(json.dumps(manifest,indent=2)+'\n')
        browser.close()


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('entry',type=Path)
    cli.add_argument('--out',type=Path,required=True)
    cli.add_argument('--width',type=int,choices=(960,1280,1920,3840),default=1280)
    args=cli.parse_args()
    check(args.entry,args.out,args.width)
