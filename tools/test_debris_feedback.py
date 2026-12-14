#!/usr/bin/env python3
"""Check ceiling warnings, debris death feed and respawn offline.

python3 tools/test_debris_feedback.py --source --out /tmp/ferro-feedback
python3 tools/test_debris_feedback.py index.html --out /tmp/ferro-feedback
python3 tools/test_debris_feedback.py --source --map vellara --out /tmp/vellara-feedback

Uses Playwright Chromium and the same CHROMIUM / PIER_MESA settings as
test_environments.py. Only player placement and the two stages of slab damage are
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


# The Market Street floor starts much closer to the player's head than
# the workshop roof. Sample both while airborne, before the swept contact.
CASES = {
    'ferro': dict(map=1, room=10, safe=4, role='roof', fracture=1, cascade=1, ticks=25, first='01-workshop'),
    'vellara': dict(map=0, room=16, safe=17, role='floor', fracture=3, cascade=2, ticks=10, first='01-shop'),
}

# Keep boot and decoding live. SETUP suspends only the continuous match loop.
LOBBY = """map=>{
  localStorage.setItem('salvo.map',String(map));
  localStorage.setItem('salvo.frontLobbies',JSON.stringify({standard:{map,team:8,mode:0,diff:0}}));
  localStorage.setItem('salvo.telemetry','0');
}
"""

# Use the game's fixed ticks and event consumer without rendering hundreds of
# intermediate WebGL frames. Call frameRest at the end of each capture interval.
SCENARIO = """spec=>{
  if(MAPID!==spec.map||SIM_MODE!==0||NET.on||!destruction||!floorplan.destructible||
     MATCH.fracture!==spec.fracture||MATCH.cascade!==spec.cascade||floorplan.cascade!==spec.cascade)
    throw Error('Expected a staged local match on map '+spec.map);
  // Both server playback formats use host-provided geometry.
  for(const capture of [null,{}])for(const field of ['floorplan','fracture','cascade','bedrooms']){
    const log={kind:'server',v:1,n:1,hdr:{[field]:1},ops:'',opSize:26,capture};
    try { parseServerReplay(log,0); }
    catch(e){if(e.message==='Unexpected local layout in a server recording')continue;throw e;}
    throw Error('Unexpected local field accepted in server playback');
  }
  recStart(startSim(false,{...MATCH,seed:1123,team:1,diff:1,lim:30}));
  // Exercise the local replay header codec independently of the scripted
  // break below. A recording without a cascade stays on the original solver.
  const header=change=>unpackReplay(packReplay({
    hdr:{...REC.hdr,...change},n:1,sums:[],data:new Int16Array(RECW)
  })).hdr;
  const saved=header({});
  if(saved.bedrooms!==(spec.map===0?1:undefined)||header({bedrooms:undefined}).bedrooms!==undefined)
    throw Error('Bedroom layout not preserved during recording');
  for(const change of [{bedrooms:2},{bedrooms:1,map:1,cascade:undefined}]){
    try { header(change); }
    catch(e){if(e.message==='Unknown bedroom layout')continue;throw e;}
    throw Error('Invalid bedroom layout accepted in replay');
  }
  if(saved.cascade!==spec.cascade||header({cascade:1}).cascade!==1||saved.floorplan!==SalvoRooms.revision||header({cascade:undefined}).cascade!==undefined)
    throw Error('Local structural replay version changed');
  for(const change of [{cascade:3},{cascade:2,fracture:2},{fracture:undefined}]){
    try { header(change); }
    catch(e){if(e.message==='Unknown collapse dynamics')continue;throw e;}
    throw Error('Invalid local dynamics accepted in replay');
  }
  const room=floorplan.rooms.get(spec.room), safe=floorplan.rooms.get(spec.safe).roofs[0];
  const shop=spec.role==='floor';
  const slab=shop?room.parts.find(p=>p.role==='floor'):room.roofs[0];
  const cx=b=>(b.x0+b.x1)/2, cz=b=>(b.z0+b.z1)/2;
  const x=cx(slab)+(shop?0:(slab.x1-slab.x0)/4), z=cz(slab)+(shop?0:(slab.z1-slab.z0)/4);
  const focus=shop?room.parts.find(p=>p.role==='cabinet'&&p.y0===0):slab;
  // Park a second human instead of a bot so no unrelated hit can end the trial.
  X.sim_set_human(1,1,0,4,0,0,0,0,0,0,0,-1);
  X.sim_dbg_place(0,x,z,0);
  X.sim_dbg_place(1,cx(safe),cz(safe),0);
  inp.yaw=Math.atan2(x-cx(focus),z-cz(focus));
  inp.pitch=shop ? .27 : 1.18;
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
  function damageSlab(fraction){
    if(X.sim_event_count())throw Error('Stale event queue');
    X.sim_sc_box_damage(slab.i,Math.ceil(fraction*X.sim_box_hp(slab.i)));
    destruction.afterTick(0);
    consume();
  }
  step(80);
  const gl=renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
  const start={map:MAPS[MAPID],state:STATE,mode:SIM_MODE,seed:MATCH.seed,n:X.sim_ent_count(),
    tick:X.sim_tick_count(),room:room.name,[spec.role]:slab,position:[x,z],hp:X.sim_sc_get(0,3),
    cascade:saved.cascade,fracture:saved.fracture,floorplan:saved.floorplan,
    renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null};
  return {start,events,step,damageSlab};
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
    spec = CASES[report['district']]
    frames = report['frames']
    start, falling, killed, back = (frames[k] for k in (spec['first'], '02-falling', '03-debris', '04-respawn'))
    cracked = frames['01b-cracking']
    hdr = report['start']
    if hdr['cascade'] != spec['cascade'] or hdr['fracture'] != spec['fracture'] or not hdr['floorplan']:
        raise AssertionError('Wrong structural replay header')
    slab = hdr[spec['role']]
    failed_at = start['tick'] + 30
    stages = [(e['tick'], e['event'][2]) for e in report['events']
              if e['event'][:2] == [23, slab['i']] and e['event'][2] >= 2]
    if slab['role'] != spec['role'] or stages != [(start['tick'], 2), (failed_at, 3)]:
        raise AssertionError(f'Wrong overhead damage progression {stages}')
    if hdr['n'] != 2 or not start['alive'] or start['hp'] != 100 or start['physical']['breaks']:
        raise AssertionError('Expected a healthy player in the intact room')
    if start['announcement'] or start['deathVisible'] or start['feedItems']:
        raise AssertionError('Stale HUD feedback before the slab failed')
    if (not cracked['alive'] or cracked['hp'] != start['hp'] or cracked['physical']['breaks'] or
            cracked['tick'] != failed_at or cracked['physical']['rubble']['active'] or
            cracked['announcementText'] != 'Ceiling cracking' or cracked['announcement'] != 1):
        raise AssertionError('Expected a visible warning before overhead failure')
    if (not falling['alive'] or falling['hp'] != start['hp'] or falling['deathVisible'] or
            not falling['physical']['rubble']['active'] or falling['tick'] != failed_at + spec['ticks'] or
            falling['announcementText'] != 'Ceiling falling · Move' or falling['announcement'] != 1):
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


def exercise(page, out, report):
    spec = CASES[report['district']]
    trial = page.evaluate_handle(SCENARIO, spec)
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
        if frame['glError'] or frame['lost'] or not frame['hudVisible']:
            raise AssertionError('WebGL or HUD lost during ' + name)
        if not frame['locked'] or frame['state'] != 'play':
            raise AssertionError('Player focus lost during ' + name + '. Use a dedicated display for this test.')

    page.evaluate('frameRest(1/60,performance.now())')
    capture(spec['first'])
    trial.evaluate('q=>{q.damageSlab(.7);q.step(30)}')
    capture('01b-cracking')
    trial.evaluate('(q,n)=>{q.damageSlab(1);q.step(n)}', spec['ticks'])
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
        map_id = CASES[report['district']]['map']
        page.add_init_script(f'({SETUP})(3);({LOBBY})({map_id});')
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
    parser.add_argument('--map', choices=CASES, default='ferro', help='District to deploy (default ferro)')
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    if args.source:
        from bundle import build
        html = build(str(ROOT / 'src'))
    else:
        html = (args.entry or ROOT / 'index.html').read_bytes()
    args.out.mkdir(parents=True, exist_ok=True)
    report = dict(district=args.map, htmlSHA256=sha256(html).hexdigest(), frames={}, errors=[], passed=False)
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
