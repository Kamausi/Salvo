#!/usr/bin/env python3
"""Render Sublevel Five's production world at walkable camera positions.

python3 tools/test_sublevel_environment.py --out /tmp/sublevel
DISPLAY=:88 PIER_MESA=1 python3 tools/test_sublevel_environment.py --out /tmp/sublevel-desktop
python3 tools/test_sublevel_environment.py --views transfer --fov 60 --width 1920 --play --out /tmp/hall
The test-only bridge opens the closed-over scene inside a temporary HTML copy.
No test hooks are included in game builds. All image and script data is local.
"""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import shutil

from playwright.sync_api import sync_playwright
from bundle import build

ROOT = Path(__file__).resolve().parents[1]
ENTRY = 'modes/sublevel-five/index.html'
VIEWS = {
    'transfer': [7.28,20.94,7.5,1.18,13],
    'transfer-deep': [7.54,22.3,7.5,1.33,13],
    'transfer-near': [7.5,18.93,7.5,1.52,13],
    'intake': [7.5, 19.5, 15.5, 1.62, 19.5],
    'intake-hall': [10.5, 23.1, 6.8, 1.65, 13],
    'intake-windows': [7.5, 19.5, 2.4, 1.4, 24.6],
    'laboratory': [18.15, 20.7, 31.3, 1.6, 18.8],
    'laboratory-reverse': [28.2, 18.9, 19, 1.4, 24],
    'generator': [31.4, 12.65, 23, 1.5, 6],
    'generator-switch': [22.2, 8.4, 16, 1.5, 4.5],
    'crypt': [7.5, 10.55, 7.5, 1.58, 4.5],
    'crypt-return': [4.75, 6.9, 12.9, 1.47, 11],
}
BRIDGE = """
window.sublevelReview={
  async init(fov){
    OPTIONS.fov=fov;
    if(typeof facility!=='undefined' && !(await facility.ready).every(Boolean))
      throw Error('Missing offline environment texture');
    if (THREE.REVISION==='187') {
      if (!(renderer.getContext() instanceof WebGL2RenderingContext) ||
          renderer.outputColorSpace!==THREE.SRGBColorSpace || !THREE.ColorManagement.enabled)
        throw Error('Sublevel requires WebGL 2 with colour management enabled');
      if (typeof THREE.GLTFLoader!=='function' || typeof THREE.SkeletonUtils?.clone!=='function')
        throw Error('Sublevel and Classic must use the same Three.js helpers');
      for (const id of ['terrazzo','checker','slab','flag','block','wood']) {
        const m=MAT[id];
        if (m.map.colorSpace!==THREE.SRGBColorSpace || m.normalMap.colorSpace!==THREE.NoColorSpace ||
            (m.roughnessMap && m.roughnessMap.colorSpace!==THREE.NoColorSpace))
          throw Error('Incorrect surface encoding on '+id);
      }
      for (const id of ['hatch','brick','tile','orb']) {
        const {map,bumpMap}=MAT[id];
        if (map.colorSpace!==THREE.SRGBColorSpace || bumpMap.colorSpace!==THREE.NoColorSpace)
          throw Error('Relief must sample raw canvas data on '+id);
      }
      // Check every floor, even when this run only visits the intake hall.
      for (const [zone,id] of ['terrazzo','checker','slab','flag'].entries()) {
        const shader={uniforms:{},fragmentShader:THREE.ShaderLib.standard.fragmentShader};
        MAT[id].onBeforeCompile(shader,renderer);
        if (!shader.fragmentShader.includes('directLight.color *= floorVisibility(') ||
            !shader.fragmentShader.includes('reflectedLight.indirectSpecular+=ceilingTint') ||
            shader.uniforms.ceilingLocations.value.length!==[5,6,3,2][zone])
          throw Error('Missing room lighting on '+id);
      }
    }
    // Isolate the world from both camera overlays. Use the normal round reset.
    resetGame();PM.root.visible=false;updateWorld(1/60);
    return {grid:[...grid],props:[...prop],zones:[...zoneOf],windows:windows.length,
            doors:doors.length,version:THREE.REVISION,touch:isTouch};
  },
  async checkParentMaterial(){
    if (THREE.REVISION!=='187') return;
    // Classic's packed linear tint and the canvas pigment have different transfer functions.
    const color=0x4080bc;
    const url=document.createElement('canvas').toDataURL();
    await installWeapons({
      textures:{canvas:{url,repeat:[1,1],wrap:[THREE.RepeatWrapping,THREE.RepeatWrapping]}},
      models:{pistol:{muzzle:[0,0,0],parts:[{p:new Float32Array([0,0,0,1,0,0,0,1,0]),color,map:'canvas'}]}}
    });
    const m=salvoWeaponTemplates.pistol.children[0].material;
    if (m.color.getHex(THREE.LinearSRGBColorSpace)!==color || m.map?.colorSpace!==THREE.SRGBColorSpace)
      throw Error('Host material transfer mismatch');
  },
  power(){turnOnPower();updateWorld(1/60)},
  cycle(){
    resetGame();updateWorld(1/60);
    const lamps=()=>JSON.stringify(roomLights.map(L=>[L.l.color.getHex(),L.base]));
    const off=lamps();
    if(doors.some(d=>!blocked(d.cx,d.cz,.25)))throw Error('A closed gate leaks');
    turnOnPower();updateWorld(1/60);
    if(!power.on||lamps()===off)throw Error('Power failed to relight the room');
    for(const d of doors)openDoor(d);
    for(let i=0;i<55;i++)updateWorld(1/60);
    if(doors.some(d=>blocked(d.cx,d.cz,.25)||d.vis.visible||d.sign.visible))
      throw Error('Gate visual and collision disagree');
    resetGame();updateWorld(1/60);
    if(power.on||lamps()!==off||doors.some(d=>!d.vis.visible||!d.sign.visible||!blocked(d.cx,d.cz,.25)))
      throw Error('Gate or light reset failed');
    return {gates:doors.length,lamps:roomLights.length};
  },
  play([x,z,tx,ty,tz],powered){
    // The normal first-person update, including current HUD and overlays.
    // No pointer-lock permission or in-world debug display is needed.
    canvas.requestPointerLock=undefined;
    startGame();
    if(powered)turnOnPower();
    Object.assign(P,{x,z,yaw:Math.atan2(x-tx,z-tz),
      pitch:Math.atan2(ty-1.64,Math.hypot(tx-x,tz-z))});
    for(let i=0;i<8;i++)stepGame();
    frame(last+17);
    if(mode!=='play'||localClock.tick<8||camera.position.distanceTo(V3(x,1.64,z))>.05)
      throw Error('Live player viewpoint failed');
  },
  photo([x,z,tx,ty,tz]){
    if(blocked(x,z,.25))throw Error('Invalid eye position '+[x,z]);
    camera.position.set(x,1.64,z);camera.lookAt(tx,ty,tz);camera.fov=OPTIONS.fov;
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    renderer.clear();renderer.render(scene,camera);
    const gl=renderer.getContext(), pixels=new Uint8Array(canvas.width*canvas.height*4);
    gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    let min=255,max=0,sum=0,under=0,over=0;
    for(let i=0;i<pixels.length;i+=4){
      const l=.213*pixels[i]+.715*pixels[i+1]+.072*pixels[i+2];
      min=Math.min(min,l);max=Math.max(max,l);sum+=l;under+=l<8;over+=l>248;
    }
    const error=gl.getError(),n=pixels.length/4;
    if(error||gl.isContextLost()||max-min<32)throw Error('Render validation failed '+error);
    return {image:canvas.toDataURL('image/png'),calls:renderer.info.render.calls,
      triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,
      width:canvas.width,height:canvas.height,luma:sum/n,under:under/n,over:over/n};
  }
};
"""


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--out', type=Path, required=True)
    ap.add_argument('--html', type=Path, help='Compare a previously packaged Sublevel Five document')
    ap.add_argument('--views', nargs='+', choices=VIEWS, default=list(VIEWS))
    ap.add_argument('--width', type=int, default=960)
    ap.add_argument('--fov', type=float, default=74)
    ap.add_argument('--touch', action='store_true')
    ap.add_argument('--power', action='store_true')
    ap.add_argument('--play', action='store_true', help='Also save a live HUD capture at the first camera')
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    html = a.html.read_text() if a.html else build(str(ROOT/'src'), ENTRY).decode()
    marker = "host('ready');"
    assert html.count(marker) == 1
    html = html.replace(marker, BRIDGE+marker)
    failures = []
    with sync_playwright() as pw:
        mesa = os.getenv('PIER_MESA')
        args = ['--ignore-gpu-blocklist', '--disable-dev-shm-usage']
        args += (['--use-gl=angle', '--use-angle=gl', '--disable-software-rasterizer']
                 if mesa else ['--enable-unsafe-swiftshader'])
        b = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                               args=args, headless=not mesa)
        page = b.new_page(viewport={'width': a.width, 'height': a.width * 9 // 16}, has_touch=a.touch)
        page.context.set_offline(True)
        page.on('console', lambda msg: failures.append(msg.text[:1600]) if msg.type == 'error' else None)
        page.on('pageerror', lambda msg: failures.append(str(msg)[:800]))
        page.on('request', lambda r: failures.append(r.url[:150]) if r.url.startswith('http') and not r.is_navigation_request() else None)
        page.add_init_script("""let seed=597;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
           const raf=window.requestAnimationFrame.bind(window);
           window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn);""")
        page.route('http://127.0.0.1/sublevel', lambda r: r.fulfill(body=html, content_type='text/html'))
        page.goto('http://127.0.0.1/sublevel', timeout=90000)
        assert not failures, failures
        assert 60 <= a.fov <= 100
        state = page.evaluate('fov=>sublevelReview.init(fov)',a.fov)
        assert (state['doors'], state['windows']) == (4, 14)
        assert state['version'] in (('128', '187') if a.html else ('187',))
        if a.power:
            page.evaluate('sublevelReview.power()')
        data = {k: state[k] for k in ['doors','windows','version','touch']}
        data.update(fov=a.fov,powered=a.power)
        data['layout'] = hashlib.sha256(bytes(state['grid'] + state['props'] + [i+1 for i in state['zones']])).hexdigest()
        assert data['layout'] == '6a6038d637f3da97e35983f6393272c4fcbfd7afbd3a9dacd88bdb6773985b3d'
        shots = data['views'] = {}
        for name in a.views:
            shot = page.evaluate('view=>sublevelReview.photo(view)', VIEWS[name])
            assert not failures, failures
            (a.out/(name+'.png')).write_bytes(base64.b64decode(shot.pop('image').split(',')[1]))
            shots[name] = shot
            print(name, shot, flush=True)
            if not a.html:
                assert 26 <= shot['luma'] <= 180 and max(shot['under'],shot['over']) < .09, shot
        if a.play:
            name = a.views[0]
            page.evaluate('args=>sublevelReview.play(...args)', [VIEWS[name],a.power])
            page.screenshot(path=str(a.out/(name+'-play.png')), timeout=60000)
        data['reset'] = page.evaluate('sublevelReview.cycle()')
        assert data['reset'] == {'gates': 4, 'lamps': 8}
        page.evaluate('sublevelReview.checkParentMaterial()')
        assert not failures, failures
        b.close()
    (a.out/'results.json').write_text(json.dumps(data, indent=2)+'\n')


if __name__ == '__main__':
    main()
