"""Compare actual r187 draws of a continuous texture and its square pages."""

import os
from pathlib import Path
import shutil

from playwright.sync_api import sync_playwright

SRC = Path(__file__).resolve().parents[1] / "src"
DRAW = r"""
() => {
  const width=353,height=213;
  const renderer=new THREE.WebGLRenderer({antialias:false});
  renderer.setSize(width,height);
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,0,2);
  camera.position.z=1;
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(2,2));
  scene.add(plane);
  const gl=renderer.getContext();
  gl.disable(gl.DITHER);
  function draw(paged){
    vellaraPages.bind(scene,paged?0:4);
    renderer.render(scene,camera);
    const bytes=new Uint8Array(width*height*4);
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL readback');
    return bytes;
  }
  const scores=[];
  for(const [w,h,wrap] of [[1024,512,THREE.ClampToEdgeWrapping],
                           [512,1024,THREE.MirroredRepeatWrapping],
                           [2048,512,THREE.RepeatWrapping]]){
    // A slow continuous glaze gradient. A distant mip is grey where
    // the finest levels should be solid blue or yellow.
    const data=new Uint8Array(4*w*h);
    for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++){
      const v=Math.round(127+113*Math.cos((w>h?x:y)*Math.PI/256));
      data[k++]=254-v;data[k++]=113;data[k++]=v;data[k++]=255;
    }
    const map=new THREE.DataTexture(data,w,h);
    Object.assign(map,{anisotropy:4,magFilter:THREE.LinearFilter,
      minFilter:THREE.LinearMipmapLinearFilter,wrapS:wrap,wrapT:wrap,generateMipmaps:true});
    map.needsUpdate=true;
    const mat=plane.material=new THREE.MeshStandardMaterial({map});
    mat.onBeforeCompile=sh=>{
      sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight=diffuseColor.rgb;\n#include <opaque_fragment>');
    };
    for(const [u,v] of [[.31,.29],[1.1,1.3],[.14,1.77]]){
      map.repeat.set(u,v);
      map.offset.set(.5-.501*u,.5-.497*v);
      map.center.set(.5,.5);
      map.rotation=.23;
      const raw=draw(false),pages=draw(true);
      let min=255,max=0,error=0;
      for(let i=0;i<raw.length;i+=4){
        min=Math.min(min,raw[i]);max=Math.max(max,raw[i]);
        error=Math.max(error,Math.abs(raw[i]-pages[i]),Math.abs(raw[i+2]-pages[i+2]));
      }
      if(max-min<20)throw Error('Missing reference draw');
      scores.push({w,h,u,v,error});
    }
    map.dispose();mat.dispose();
  }
  renderer.dispose();
  return scores;
}
"""


def run():
    mesa = os.getenv('PIER_MESA') == '1'
    flags = ['--ignore-gpu-blocklist', '--disable-dev-shm-usage']
    flags += ['--use-gl=angle', '--use-angle=gl', '--disable-software-rasterizer'] if mesa else ['--enable-unsafe-swiftshader']
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"),
                                    headless=not mesa, args=flags)
        try:
            page = browser.new_page(offline=True)
            page.add_script_tag(path=SRC / 'vendor/three-r187.js')
            page.add_script_tag(path=SRC / 'environment/vellara-pages.js')
            scores = page.evaluate(DRAW)
        finally:
            browser.close()
    worst = max(scores, key=lambda r: r['error'])
    if worst['error'] > 10:
        raise AssertionError(f'Page seam in filtered pattern {worst}')
    print(f"{len(scores)} page comparisons, worst difference {worst['error']}/255")


if __name__ == '__main__':
    run()
