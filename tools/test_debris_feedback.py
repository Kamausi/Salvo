#!/usr/bin/env python3
"""Check Ferro Yard's ceiling warning, debris death feed and respawn offline.

python3 tools/test_debris_feedback.py --source --out /tmp/ferro-feedback
python3 tools/test_debris_feedback.py index.html --out /tmp/ferro-feedback

Uses Playwright Chromium and the same CHROMIUM / PIER_MESA settings as
test_environments.py. Only player placement and the initial roof failure are
scripted. The local match computes the contacts, damage, HUD and respawn.
"""
import argparse
from base64 import b64decode
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil

from playwright.sync_api import sync_playwright

from test_environments import ROOT, SETUP, serve


# Keep boot and decoding live. SETUP suspends only the continuous match loop.
LOBBY = f'({SETUP})(3);' + """
localStorage.setItem('salvo.map','1');
localStorage.setItem('salvo.frontLobbies',JSON.stringify({standard:{map:1,team:8,mode:0,diff:0}}));
localStorage.setItem('salvo.telemetry','0');
"""

# Use the game's fixed ticks and event consumer without rendering hundreds of
# intermediate WebGL frames. Call frameRest at the end of each capture interval.
SCENARIO = """()=>{
  if(MAPID!==1||SIM_MODE!==0||NET.on||!destruction||!floorplan.destructible)
    throw Error('Expected a local destructible Ferro match');
  // Both server playback formats use host-provided geometry.
  for(const capture of [null,{}])for(const field of ['floorplan','fracture']){
    const log={kind:'server',v:1,n:1,hdr:{[field]:1},ops:'',opSize:26,capture};
    try { parseServerReplay(log,0); }
    catch(e){if(e.message==='Unexpected local layout in a server recording')continue;throw e;}
    throw Error('Unexpected local field accepted in server playback');
  }
  recStart(startSim(false,{...MATCH,seed:1123,team:1,diff:1,lim:30}));
  const room=floorplan.rooms.get(10), roof=room.roofs[0], shed=floorplan.rooms.get(4).roofs[0];
  const cx=b=>(b.x0+b.x1)/2, cz=b=>(b.z0+b.z1)/2;
  const x=cx(roof)+(roof.x1-roof.x0)/4, z=cz(roof)+(roof.z1-roof.z0)/4;
  // Park a second human instead of a bot so no unrelated hit can end the trial.
  X.sim_set_human(1,1,0,4,0,0,0,0,0,0,0,-1);
  X.sim_dbg_place(0,x,z,0);
  X.sim_dbg_place(1,cx(shed),cz(shed),0);
  inp.yaw=Math.atan2(x-cx(roof),z-cz(roof));
  inp.pitch=1.18;
  const events=[];
  function consume(){
    const p=X.sim_events()>>>2;
    for(let k=0;k<X.sim_event_count();k++){
      const event=Array.from(F.subarray(p+8*k,p+8*k+8));
      events.push({tick:X.sim_tick_count(),event,crushed:destruction.crushed(k)});
    }
    if(X.sim_event_count())handleEvents();
    X.sim_clear_events();
  }
  function step(limit,untilAlive=null){
    for(let i=0;i<limit;i++){
      simTick(liveTick());
      consume();
      if(i===limit-1 || (untilAlive!==null && Boolean(X.sim_sc_get(0,3))===untilAlive))break;
      updateKsHud(1/60);
      hud(1/60);
    }
    writeInterp(1);
  }
  function failRoof(){
    if(X.sim_event_count())throw Error('Stale event queue');
    X.sim_sc_box_damage(roof.i,X.sim_box_hp(roof.i));
    destruction.afterTick(0);
    consume();
  }
  step(80);
  const gl=renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
  const start={map:MAPS[MAPID],state:STATE,mode:SIM_MODE,seed:MATCH.seed,n:X.sim_ent_count(),
    tick:X.sim_tick_count(),room:room.name,roof,position:[x,z],hp:X.sim_sc_get(0,3),
    renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null};
  return {start,events,step,failRoof};
}"""

READ = """()=>{
  frameRest(1/60,performance.now());
  const p=X.sim_ents()>>>2, feed=$('feed'), label=$('announce'), gl=renderer.getContext();
  const visible=el=>!el.hidden && getComputedStyle(el).visibility==='visible' && !!el.getClientRects().length;
  return {tick:X.sim_tick_count(),state:STATE,hp:X.sim_sc_get(0,3),alive:!!F[p+7],locked,
    info:deathInfo,deathSub:$('deathSub').textContent,deathVisible:visible($('deathO')),
    feed:feed.innerText,feedItems:Array.from(feed.querySelectorAll('.w'),e=>e.textContent),
    announcementText:label.textContent,announcement:visible(label)?Number(getComputedStyle(label).opacity):0,
    hudVisible:visible($('hud')),physical:destruction.stats(),glError:gl.getError(),lost:gl.isContextLost()};
}"""


def deploy(page, url):
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function("typeof BOOTED!=='undefined'&&(BOOTED||BOOT_FAILED)", polling=100)
    if not page.evaluate('BOOTED'):
        raise RuntimeError(page.locator('#err').text_content())
    for control in ('#frontStart:enabled', '[data-route="multiplayer"]', '[data-route="standard"]'):
        page.locator(control).click()
    page.locator('#deploy:enabled').wait_for()
    page.wait_for_function('environmentTexturesReady()', polling=100)
    page.bring_to_front()
    page.locator('#deploy:enabled').click()
    page.wait_for_function("STATE==='play'", polling=100)
    if not page.evaluate('locked'):
        page.wait_for_timeout(600)
        if not page.evaluate('locked'):
            page.mouse.click(544, 306)
    page.wait_for_function('locked', polling=100, timeout=8000)
    if page.evaluate("!$('perf').hidden"):
        page.keyboard.press('p')


def verify(report):
    frames = report['frames']
    start, falling, killed, back = (frames[k] for k in ('01-workshop', '02-falling', '03-debris', '04-respawn'))
    if report['start']['n'] != 2 or not start['alive'] or start['hp'] != 100 or start['physical']['breaks']:
        raise AssertionError('Expected a healthy player in the intact workshop')
    if start['announcement'] or start['deathVisible'] or start['feedItems']:
        raise AssertionError('Stale HUD feedback before the roof failed')
    if (not falling['alive'] or falling['hp'] != start['hp'] or falling['deathVisible'] or
            not falling['physical']['rubble']['active'] or falling['tick'] != start['tick'] + 25 or
            falling['announcementText'] != 'Ceiling falling · Move' or not falling['announcement']):
        raise AssertionError('Missing advance warning while debris is falling')
    crush = [r for r in report['events'] if r['crushed']]
    if ([(r['tick'], r['event'][0]) for r in crush] != [(killed['tick'], 2), (killed['tick'], 3)]
            or killed['physical']['crush']['deaths'] != 1 or killed['alive'] or killed['hp']):
        raise AssertionError('Expected one debris damage and death pair on the lethal tick')
    if (not killed['deathVisible'] or killed['info'] != 'Crushed by falling debris' or
            'Crushed by falling debris' not in killed['deathSub'] or 'grenade' in killed['deathSub'].lower() or
            killed['announcementText'] != 'Falling debris' or not killed['announcement'] or
            killed['feedItems'] != ['DEBRIS'] or 'You' not in killed['feed']):
        raise AssertionError('Incorrect debris death overlay, announcement or feed')
    # The lethal tick counts as the first of the 180 ticks before respawn.
    if (report['events'][-1]['event'][:2] != [4, 0] or back['tick'] - killed['tick'] + 1 != 180 or
            not back['alive'] or back['hp'] != 100 or back['deathVisible'] or back['announcement']):
        raise AssertionError('Expected full health and a cleared death overlay after 180 ticks')
    if any(v['glError'] or v['lost'] or not v['hudVisible'] or not v['locked'] or v['state'] != 'play'
           for v in frames.values()):
        raise AssertionError('WebGL, HUD or player focus lost during capture')


def exercise(page, out, report):
    trial = page.evaluate_handle(SCENARIO)
    report['start'] = trial.evaluate('q=>q.start')
    cdp = page.context.new_cdp_session(page)

    def capture(name):
        frame = page.evaluate(READ)
        # CDP can read the composited canvas + HUD with the browser clock paused.
        result = cdp.send('Page.captureScreenshot', {'format': 'png', 'fromSurface': True})
        data = b64decode(result['data'], validate=True)
        (out / (name + '.png')).write_bytes(data)
        frame['pngSHA256'] = sha256(data).hexdigest()
        report['frames'][name] = frame
        report['events'] = trial.evaluate('q=>q.events')
        print(name, 'tick', frame['tick'], 'HP', frame['hp'], flush=True)

    page.evaluate('frameRest(1/60,performance.now())')
    capture('01-workshop')
    trial.evaluate('q=>{q.failRoof();q.step(25)}')
    capture('02-falling')
    # Stop wall-clock feed expiration during slow software GPU readbacks.
    # Simulation ticks, contacts, HUD counters and respawn still run in game.
    report['deathCapture'] = 'Reduced motion and paused browser timers during the death capture'
    page.emulate_media(reduced_motion='reduce')
    page.clock.install(time=100000)
    page.clock.pause_at(100020)
    trial.evaluate('q=>q.step(55,false)')
    capture('03-debris')
    page.clock.fast_forward(3000)
    trial.evaluate('q=>q.step(300,true)')
    capture('04-respawn')
    verify(report)


def run(html, out, report):
    def route(request):
        target = request.request.url
        if target == url:
            request.continue_()
        elif target == 'http://localhost:8080/v1/leaderboard':
            request.fulfill(json={'players': []}, headers={'Access-Control-Allow-Origin': '*'})
        elif target.endswith(('/favicon.ico', '/classic/modes/pier-07/index.html')):
            request.fulfill(status=204)
        else:
            report['errors'].append('Blocked request ' + target[:180])
            request.abort()

    mesa = os.getenv('PIER_MESA') == '1'
    flags = ['--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--disable-background-networking']
    flags += (['--use-gl=angle', '--use-angle=gl', '--disable-software-rasterizer']
              if mesa else ['--enable-unsafe-swiftshader'])
    with serve(html) as url, sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                                    headless=not mesa, args=flags)
        report['browser'] = browser.version
        ctx = browser.new_context(viewport={'width': 1088, 'height': 612}, device_scale_factor=1,
                                  service_workers='block')
        ctx.route('**/*', route)
        page = ctx.new_page()
        page.set_default_timeout(300000)
        page.on('pageerror', lambda exc: report['errors'].append(str(exc)[:800]))
        page.on('console', lambda m: report['errors'].append(m.text[:800]) if m.type == 'error' else None)
        page.add_init_script(LOBBY)
        try:
            deploy(page, url)
            exercise(page, out, report)
        finally:
            browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    source = parser.add_mutually_exclusive_group()
    source.add_argument('entry', type=Path, nargs='?', help='Standalone build, defaults to index.html')
    source.add_argument('--source', action='store_true', help='Bundle the working src/ tree in memory')
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    if args.source:
        from bundle import build
        html = build(str(ROOT / 'src'))
    else:
        html = (args.entry or ROOT / 'index.html').read_bytes()
    args.out.mkdir(parents=True, exist_ok=True)
    report = dict(htmlSHA256=sha256(html).hexdigest(), frames={}, errors=[], passed=False)
    print('Loading', report['htmlSHA256'], flush=True)
    try:
        run(html, args.out, report)
        report['passed'] = not report['errors']
    except Exception as exc:
        report['errors'].append(str(exc)[:800])
        raise
    finally:
        (args.out / 'report.json').write_text(json.dumps(report, indent=2) + '\n')
    if not report['passed']:
        raise SystemExit('\n'.join(report['errors']))
    print('Debris HUD and respawn verified')


if __name__ == '__main__':
    main()
