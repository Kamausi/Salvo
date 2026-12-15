"""Sample the live r187 paint and contact shaders in a small offscreen buffer."""

import os
from pathlib import Path
import shutil

from playwright.sync_api import sync_playwright
from bundle import build

SRC = Path(__file__).resolve().parents[1] / 'src'
ENV = SRC / 'environment'
PROBE = r"""
() => {
  THREE.ColorManagement.enabled=false;
  const renderer=new THREE.WebGLRenderer({antialias:false});
  renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
  const gl=renderer.getContext();
  gl.disable(gl.DITHER);
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,4);
  camera.position.z=2;
  function draw(width,height){
    renderer.setSize(width,height);
    renderer.render(scene,camera);
    const bytes=new Uint8Array(width*height*4);
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    if(gl.getError()!==gl.NO_ERROR)throw Error('Readback failed');
    return bytes;
  }
  // Median green paint from the current atlas, then rust and lettering.
  const map=new THREE.DataTexture(Uint8Array.of(75,98,40,255, 108,83,58,255, 110,110,109,255),3,1);
  map.colorSpace=THREE.SRGBColorSpace;
  map.needsUpdate=true;
  const m=new THREE.MeshStandardMaterial({map,roughness:.35,transparent:true,depthWrite:false});
  m.color.setRGB(.72,.74,.66);
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight=gl_FragCoord.y<1.?5.*diffuseColor.rgb:vec3(roughnessFactor);\n#include <opaque_fragment>');
  };
  const tile=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m);
  scene.add(tile);
  const {setTown:apply}=vellaraCoachwork(tile);
  const original=draw(3,2);
  apply(true);
  const dry=draw(3,2);
  vellaraRain.value=1;
  const wet=draw(3,2);
  apply(false);
  const restored=draw(3,2);
  function require(ok,message){if(!ok)throw Error(message)}
  require(original[1]-original[0]>25&&dry[1]>dry[0]&&dry[1]-dry[0]<17,'green paint');
  require(dry[1]<original[1]*.8&&dry[2]>original[2],'paint luminance and chroma');
  require(dry[12]>wet[12]&&wet[12]>original[12],'paint roughness');
  for(let i=0;i<original.length;i++){
    if((i%12)>=4)require(original[i]===dry[i]&&dry[i]===wet[i],'neutral or rust changed');
    require(original[i]===restored[i],'return from town changed the material');
  }
  const ground=MAT.rivieraCobble=new THREE.MeshStandardMaterial();
  ground.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight=vec3(.8);\n#include <opaque_fragment>');
  };
  markPaving(ground);
  tile.material=ground;
  tile.scale.setScalar(4);
  tile.rotation.x=-Math.PI/2;
  Object.assign(camera,{left:-4,right:4,top:4,bottom:-4});
  camera.up.set(0,0,-1);
  camera.position.set(0,2,0);
  camera.lookAt(0,0,0);
  camera.updateProjectionMatrix();
  const root=new THREE.Group(),groups=[{root,townFinish:apply}];
  function paving(){
    vellaraPavingContacts(groups);
    const data=draw(129,129);
    return (x,z)=>data[((64+x*16)+129*(64-z*16))*4];
  }
  pavingUniforms.uFountain.value=1;
  const a=paving(),open=a(3,0);
  require(open>195&&a(0,0)<open*.8&&a(0,0)>open*.6,'ambient footprint');
  require(a(1,-.5)<open*.4&&a(-1,-.5)<open*.4&&a(1,-1.75)<a(1,1.75),'contact strips');
  root.position.set(2.5,0,1);
  root.rotation.y=Math.PI/2;
  const b=paving();
  require(b(-1,-.5)===open&&Math.abs(b(2,0)-a(1,-.5))<=2,'moving or rotated contact');
  root.visible=false;
  require(paving()(2,0)===open,'stale contact');
  renderer.dispose();
  return {source:[...original.slice(0,3)],paint:[...dry.slice(0,3)],
          roughness:[original[12],dry[12],wet[12]],paving:[open,a(0,0),a(1,-.5)]};
}
"""


def run():
    mesa = os.getenv('PIER_MESA') == '1'
    flags = ['--ignore-gpu-blocklist', '--disable-dev-shm-usage']
    flags += ['--use-gl=angle', '--use-angle=gl', '--disable-software-rasterizer'] if mesa else ['--enable-unsafe-swiftshader']
    air = (ENV / 'atmosphere.js').read_text()
    gi = (ENV / 'indirect.js').read_text()
    material = air[air.index('function atmosphereSurface('):].replace(
        '@@SALVO_INCLUDE:environment/old-town-brdf.glsl@@', (ENV / 'old-town-brdf.glsl').read_text())
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                                    headless=not mesa, args=flags)
        try:
            page = browser.new_page(offline=True)
            page.add_script_tag(path=SRC / 'vendor/three-r187.js')
            page.add_script_tag(content="""
              const MAT={}, hemi={groundColor:new THREE.Color()}, indirectField={uniforms:{}};
              const MAPID=0,qLevel=3,WEATHER=0;
              const WET={value:0},WET_SKY={value:new THREE.Color()},GRASS_T={value:0};
              const SUN=new THREE.Vector3(0,1,0),atmosphereTile=new THREE.DataTexture(new Uint8Array(4),1,1);
              atmosphereTile.needsUpdate=true;
            """ + gi[gi.index('const GI_GLSL='):] + '\n' + material)
            game = (SRC / 'game.js').read_text()
            page.add_script_tag(content=game[game.index('function assetBytes('):game.index('const CHAR =')])
            for name in ('shelter.js', 'piazza.js', 'vellara-rills.js', 'pavement.js', 'vellara-coachwork.js'):
                page.add_script_tag(content=build(str(SRC), 'environment/' + name).decode())
            print(page.evaluate(PROBE))
        finally:
            browser.close()


if __name__ == '__main__':
    run()
