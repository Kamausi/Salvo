"""Run Classic's real WebGL 2 post stack against controlled linear light.

python3 tools/test_walk_exposure.py
Use PIER_MESA=1 with DISPLAY for desktop GL, as in test_environments.py.
Only this isolated test reads the GPU meter back to the CPU.
"""
import argparse
import json
import os
from pathlib import Path
import shutil

from playwright.sync_api import sync_playwright


SRC = Path(__file__).resolve().parents[1]/'src'

SETUP = """
THREE.ColorManagement.enabled=false;
const renderer=new THREE.WebGLRenderer();
renderer.setSize(128,80);
renderer.autoClear=false;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.info.autoReset=false;
// Still allocate real WebGL targets on the no-float fallback.
if(forceByte){
  const has=renderer.extensions.has.bind(renderer.extensions);
  renderer.extensions.has=name=>name!=='EXT_color_buffer_float'&&has(name);
}
let STATE='play', MAPID=0, qLevel=3;
const Q={post:true,ca:false}, CFG={post:1};
"""

CHECK = """
const gl=renderer.getContext(), half=renderer.extensions.has('EXT_color_buffer_float');
const check=(ok,message)=>{if(!ok)throw Error(message);};
const pixel=new Uint8Array(4), meter=half?new Float32Array(4):new Uint8Array(4);
const scene=new THREE.Scene(), camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
const u={light:{value:0},stripe:{value:false}};
const card=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
  uniforms:u, depthTest:false, depthWrite:false,
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`uniform float light; uniform bool stripe;
    void main(){
      float L=stripe && gl_FragCoord.x>99.? .02 : light;
      gl_FragColor=vec4(L,L,L,1.);
    }`
}));
scene.add(card);

// Observe the 1x1 targets without changing POST or its shader source.
let observed=null;
const render=renderer.render.bind(renderer);
renderer.render=(...args)=>{
  const t=renderer.getRenderTarget();
  if(t && t.width===1 && t.height===1)observed=t;
  render(...args);
};
function frame(light,dt=.2,stripe=false){
  check(POST.on(),'post disabled');
  u.light.value=light;u.stripe.value=stripe;
  observed=null;renderer.info.reset();
  POST.begin();renderer.render(scene,camera);POST.end(dt);
  const s=POST.stats();
  check(renderer.getRenderTarget()===null && !renderer.autoClear &&
    renderer.toneMapping===THREE.ACESFilmicToneMapping,'renderer state leaked');
  check(renderer.info.render.calls===s.postDraws+1,'incorrect post draw count');
  check(s.metering===(STATE==='walk' && MAPID===0) && s.metering===!!observed,'meter scope');
  gl.readPixels(stripe?99:64,40,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
  let gain=1;
  if(observed){
    renderer.setRenderTarget(observed);
    gl.readPixels(0,0,1,1,gl.RGBA,half?gl.FLOAT:gl.UNSIGNED_BYTE,meter);
    renderer.setRenderTarget(null);
    const scale=half?255:1;
    gain=2*(Math.round(meter[0]*scale)+Math.round(meter[1]*scale)/255)/255;
  }
  check(gl.getError()===gl.NO_ERROR && Number.isFinite(gain),'WebGL meter read failed');
  return {gain,green:pixel[1]};
}
function close(a,b,tolerance,message){
  check(Math.abs(a-b)<=tolerance,message+' expected '+b+' got '+a);
}
const dark=.024, bright=.8, low=2**(-.48), high=2**.72;
const fixedDark=frame(dark),fixedBright=frame(bright);
const fixed=POST.stats(), textures=renderer.info.memory.textures;
// Use real floating-point cards to catch loss of grout and texture
// in a daylight patch. Compare both quality levels and restore the
// previous map before running the original adaptation and memory tests.
const daylight=[];
if(half){
  // Average the same central patch to reject animated film grain.
  const area=new Uint8Array(16*16*4);
  function patch(L){
    frame(L);
    gl.readPixels(56,32,16,16,gl.RGBA,gl.UNSIGNED_BYTE,area);
    let sum=0;
    for(let i=1;i<area.length;i+=4)sum+=area[i];
    return sum/256;
  }
  for(const tier of [3,2]){
    qLevel=tier;
    const steps=[1,2,4,8,16].map(patch);
    daylight.push(steps);
    check(steps.every((g,i)=>!i||g>steps[i-1]), 'collapsed highlight ramp '+steps);
    check(steps[4]<254,'white field clipped '+steps);
  }
  for(let i=0;i<5;i++)close(daylight[0][i],daylight[1][i],5,'glow changed with tier');
  qLevel=3;
  MAPID=4;
  const other=patch(8);
  MAPID=0;
  close(patch(8),daylight[0][3],4,'highlight response leaked on return');
  check(other>daylight[0][3]+2,'another town inherited highlight compression');
}
STATE='walk';
const shade=frame(dark);
close(shade.gain,high,.009,'dark cut');
const active=POST.stats();
check(active.targetCount===fixed.targetCount+2 &&
  active.estimatedAttachmentBytes===fixed.estimatedAttachmentBytes+2*fixed.profile.colorBytes,
  'incorrect exposure attachment cost');
const first=observed;
function adapt(level,previous,goal,rate){
  const early=frame(level,.1);
  close(early.gain,goal+(previous-goal)*Math.exp(-.1*rate),.009,'first adaptation step');
  const held=frame(level,0);
  close(held.gain,early.gain,.002,'paused');
  const end=frame(level,.8);
  close(end.gain,goal+(held.gain-goal)*Math.exp(-.2*rate),.009,'suspended tab');
  let settled=end;
  for(let i=0;i<24;i++){
    const next=frame(level);
    check(Math.abs(next.gain-goal)<=Math.abs(settled.gain-goal)+.002,'unstable transition');
    settled=next;
  }
  close(settled.gain,goal,half?.005:.017,'settling');
  return settled;
}
const sun=adapt(bright,shade.gain,low,3.6);
check(first!==observed,'meter did not alternate targets');
const returned=adapt(dark,sun.gain,high,1.45);
check(shade.green>fixedDark.green+6 && sun.green<fixedBright.green-5,'no visible exposure change');
close(returned.green,shade.green,6,'returned to shade');
// A cut to an unclamped gray value checks the log-luminance response.
POST.resetMeter();
const gray=frame(.125,.001);
close(gray.gain,(.18/.125)**.32,.012,'gray card');
// A grey card cannot catch swapped channels or transposed metering
// coordinates. Place coloured dots under all 135 sample locations using
// integer hundredths on the CPU, independent of the GLSL mat2 layout.
function colourGrid(weighted){
  const points=new Uint32Array(128*80).fill(0x0404045a);
  let logSum=0,total=0;
  function taps(cell,phase,length,count){
    // fract() can fall on either side of an exact integer after the GPU
    // rounds the coefficients. Cover both possibilities only at that seam.
    return (phase?[phase]:[0,100]).flatMap(k=>{
      const first=Math.floor((cell+.15+.007*k)*length/count-.5);
      return [first,first+1];
    });
  }
  for(let j=0;j<9;j++)for(let i=0;i<15;i++){
    const a=(38*i+71*j)%100,b=(67*i+41*j)%100;
    const xs=taps(i,a,128,15),ys=taps(j,b,80,9);
    // The second card has a bright centre. Dropping the rim of the
    // grid or changing the radial weights changes the metered result.
    const level=i>=4&&i<=10&&j>=2&&j<=6?128:32;
    const [r,g,bk]=weighted?[level,level,level]:[135,32,11];
    const word=(r<<24 | g<<16 | bk<<8 | 0x5a)>>>0;
    const x=(i+.15+.007*a)/15-.5,y=(j+.15+.007*b)/9-.5;
    const w=.18+Math.exp(-8*(x*x+y*y));
    logSum+=w*Math.log2((.2126*r+.7152*g+.0722*bk)/255);
    total+=w;
    for(const y of ys)for(const x of xs)points[128*y+x]=word;
  }
  const data=new THREE.DataTexture(points,128,80,THREE.RedIntegerFormat,THREE.UnsignedIntType);
  data.needsUpdate=true;
  const original=card.material;
  card.material=new THREE.ShaderMaterial({
    uniforms:{marks:{value:data}},depthTest:false,depthWrite:false,
    vertexShader:original.vertexShader,
    fragmentShader:`uniform highp usampler2D marks;
      void main(){
        uint p=texelFetch(marks,ivec2(gl_FragCoord.xy),0).r;
        uvec3 bgr=(uvec3(p)>>uvec3(8u,16u,24u))&uvec3(255u);
        gl_FragColor=vec4(vec3(bgr.zyx)/255.,1.);
      }`
  });
  try{
    POST.resetMeter();
    const sample=frame(0,.001);
    const luminance=2**(logSum/total);
    close(sample.gain,(.18/luminance)**.32,.006,weighted?'meter weighting':'RGB or grid coordinates');
    return sample;
  }finally{
    card.material.dispose();data.dispose();card.material=original;
  }
}
const chromatic=colourGrid(false),weighted=colourGrid(true);
const linked=review && review(renderer);
POST.resetMeter();
close(frame(bright,.001).gain,low,.009,'cut retained stale history');

// At 60 Hz, byte or half-float feedback in just one channel stalls near
// the target. Check the actual approach to equilibrium at frame cadence.
function run60(level,initial,goal,rate,count){
  let result;
  for(let i=0;i<count;i++)result=frame(level,1/60);
  close(result.gain,goal+(initial-goal)*Math.exp(-rate*count/60),.003,'60 Hz response');
  return result.gain;
}
const nearHigh=run60(dark,low,high,1.45,100);
const nearLow=run60(bright,nearHigh,low,3.6,55);
POST.resetMeter();
frame(bright,.001);
// Steady walk removes optical distortion but keeps walk exposure.
// The same stripe at fixed placement should move under the walking lens.
document.documentElement.setAttribute('data-walk-steady','');
const steady=frame(bright,0,true);
document.documentElement.removeAttribute('data-walk-steady');
const moving=frame(bright,0,true);
close(steady.gain,moving.gain,.002,'lens altered metering');
check(moving.green>steady.green+40,'steady mode did not remove distortion');
STATE='play';
close(frame(dark).green,fixedDark.green,6,'play inherited walk exposure');
STATE='photo';
close(frame(bright).green,fixedBright.green,6,'photo inherited walk exposure');
STATE='walk';MAPID=1;
close(frame(dark).green,fixedDark.green,6,'another map inherited walk exposure');
MAPID=0;
close(frame(dark,.001).gain,high,.009,'walk history survived mode change');
check(renderer.info.memory.textures===textures+2,'meter textures leaked');
CFG.post=0;
check(!POST.on() && !POST.stats().allocated && renderer.info.memory.textures===0,'target disposal');
CFG.post=1;
close(frame(bright,.001).gain,low,.009,'restart retained stale history');
POST.dispose();
check(renderer.info.memory.textures===0,'restart leaked textures');
const result={three:THREE.REVISION,gl:gl.getParameter(gl.VERSION),hdr:half,linked,daylight,fixedDark,
  shade,sun,returned,gray,chromatic,weighted,fixedBright,steady,moving,nearHigh,nearLow};
card.material.dispose();card.geometry.dispose();renderer.dispose();
return result;
"""


def run(shader_review=None):
    js = (SRC/'game.js').read_text()
    start = js.index('/* Allocation-time contracts')
    post = js[start:js.index('function frameRest(', start)]
    token = '@@SALVO_INCLUDE:environment/exposure.glsl@@'
    if post.count(token) != 1:
        raise ValueError('Expected one walk exposure shader')
    post = post.replace(token, (SRC/'environment/exposure.glsl').read_text())
    desktop = os.getenv('PIER_MESA') == '1'
    flags = ['--ignore-gpu-blocklist', '--disable-dev-shm-usage']
    flags += (['--use-gl=angle', '--use-angle=gl', '--disable-software-rasterizer']
              if desktop else ['--enable-unsafe-swiftshader'])
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                                    args=flags, headless=not desktop)
        page = browser.new_page(offline=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.add_script_tag(path=SRC/'vendor/three-r187.js')
        try:
            review = 'null'
            if shader_review:
                from glsl_review import REVIEW, archive
                review = REVIEW
            exercise = 'forceByte => {\nconst review='+review+';\n'+SETUP+post+CHECK+'\n}'
            results = [page.evaluate(exercise, False)]
            if results[0]['hdr']:
                results.append(page.evaluate(exercise, True))
            for result in results:
                linked = result.pop('linked')
                if shader_review:
                    mode = 'hdr' if result['hdr'] else 'byte'
                    result['shaders'] = archive(shader_review/f'exposure-{mode}.zip', linked,
                                                fixture='exposure', buffer=mode)
        finally:
            browser.close()
            if errors:
                raise RuntimeError('\n'.join(errors))
        print(json.dumps(results, indent=2))


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--shader-review', type=Path,
                     help='Recompile and archive the active GLSL programs in this directory')
    run(cli.parse_args().shader_review)
