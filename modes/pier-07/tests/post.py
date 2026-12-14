"""Check camera cuts, movement and disocclusion with an offline WebGL 2 scene.

Run python3 tests/post.py using the browser-test environment. Set PIER_MESA=1
to use Mesa in a session with an X display. No map or lighting bake is needed.
"""
import os
from pathlib import Path
from urllib.parse import urlsplit
import shutil

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'http://127.0.0.1'
FIXTURE = """
async () => {
  const T=await import('/vendor/three.module.min.js');
  const {makePost}=await import('/src/post.mjs');
  const r=new T.WebGLRenderer({preserveDrawingBuffer:true});
  const w=384,h=216;
  r.setSize(w,h,false);
  const gl=r.getContext();
  const camera=new T.PerspectiveCamera(54,w/h,.045,475);
  const post=makePost(r,camera);
  const sun=new T.Vector3(.45,.3,-1).normalize();
  const s=new T.Scene();
  s.background=new T.Color(.2,.2,.2);
  camera.position.set(0,1.7,0);

  // Neutral walls isolate the contact shadows from albedo. When the movable
  // panel vanishes its shadow must disappear from the unchanged wall too.
  const mat=new T.MeshBasicMaterial({color:new T.Color(.2,.2,.2)});
  const geo=new T.BoxGeometry();
  function box(x,y,z,width,height,depth) {
    const m=new T.Mesh(geo,mat);
    m.position.set(x,y,z);
    m.scale.set(width,height,depth);
    s.add(m);
    return m;
  }
  box(0,0,-3,20,.2,24);
  box(0,2,-6,20,6,.2);
  const panel=box(-.7,1.5,-5.75,.7,3,.24);
  for(let i=0;i<7;i++)box(.7+i*.6,1.4,-5.7,.2,2.8,.25);
  function draw(n=1) {
    for(let i=0;i<n;i++)post.render(s,1/60,sun);
    const image=new Uint8Array(4*w*h);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,image);
    return image;
  }
  function compare(a,b) {
    let changed=0,max=0;
    for(let i=0;i<a.length;i+=4){
      const d=Math.abs(a[i]-b[i]);
      max=Math.max(max,d);
      if (d>3)changed++;
    }
    return {max,ratio:changed/(w*h)};
  }
  const first=draw();
  const still=compare(draw(33),draw());
  panel.visible=false;
  const removed=compare(draw(),draw(31));
  panel.visible=true;
  // Move while changing the focal length, then compare against the same
  // view at rest. History must follow the perspective projection.
  for(let i=1;i<=16;i++) {
    camera.position.x=i*.03;
    camera.rotation.y=i*.005;
    camera.fov=54-i*.7;
    camera.updateProjectionMatrix();
    post.render(s,1/60,sun);
  }
  const aiming=compare(draw(),draw(24));
  camera.position.x=0;
  camera.rotation.y=0;
  camera.fov=54;
  camera.updateProjectionMatrix();
  post.reset();
  const restart=compare(first,draw());

  s.clear();
  function cut(change) {
    s.background.setRGB(1,1,1);
    post.reset();
    const bright=draw();
    s.background.setRGB(.15,.15,.15);
    change();
    const after=draw();
    post.reset();
    const fresh=draw();
    if (bright[0]<=fresh[0]) throw Error('Missing color output');
    return compare(after,fresh);
  }
  const translation=cut(()=>camera.position.x+=5);
  const rotation=cut(()=>camera.rotation.y+=Math.PI);
  const gradual=cut(()=>camera.rotation.y+=.01);
  const error=gl.getError();
  post.dispose();
  mat.dispose();
  geo.dispose();
  r.dispose();
  return {still,removed,aiming,restart,translation,rotation,gradual,error};
}
"""


def run():
    with sync_playwright() as playwright:
        mesa = bool(os.getenv('PIER_MESA'))
        args = ['--ignore-gpu-blocklist', '--disable-dev-shm-usage']
        args += (['--use-gl=angle', '--use-angle=gl', '--disable-software-rasterizer']
                 if mesa else ['--enable-unsafe-swiftshader'])
        b = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                                       headless=not mesa, args=args)
        page = b.new_page()
        page.context.set_offline(True)
        failures = []
        page.on('console', lambda m: failures.append(m.text[:800]) if m.type == 'error' else None)
        page.route(ORIGIN+'/', lambda route: route.fulfill(content_type='text/html', body='<!doctype html>'))
        for file in ['src/post.mjs', 'vendor/three.module.min.js', 'vendor/three.core.min.js']:
            page.route(ORIGIN+'/'+file, lambda route:
                       route.fulfill(path=ROOT/urlsplit(route.request.url).path[1:], content_type='application/javascript'))
        page.goto(ORIGIN+'/')
        stats = page.evaluate(FIXTURE)
        b.close()
    print(stats)
    assert not failures and not stats['error'], failures
    for case in ['restart', 'translation', 'rotation']:
        assert stats[case]['max'] <= 1, case
    assert stats['gradual']['max'] > 5, 'ordinary motion reset exposure'
    assert stats['still']['ratio'] < .002, 'excessive static flicker'
    assert stats['removed']['ratio'] < .006, 'lingering contact shadow'
    assert stats['aiming']['ratio'] < .012, 'moving camera history drift'


if __name__ == '__main__':
    run()
