"""Exercise Old Town's pull shadow in software WebGL 2, without loading the game.

python3 tools/test_shutter_shadow.py
"""

import base64
import math
import os
from pathlib import Path
import shutil

from playwright.sync_api import sync_playwright


SHADER = Path(__file__).resolve().parents[1]/'src/environment/shutter-shadow.glsl'
SIDE = 160
PIXEL = .0015  # Metres on the receiver. Sample a 24 cm square about the pull.
SUN = (.46, .71, .54)
RADIUS = .036
TILT = .21
# The maximum deviation of the shader's 24 chords from the true centreline.
SAG = RADIUS * (1 - math.cos(math.pi / 24)) + 2e-6

DRAW = r"""
({shader,side,sun,cases})=>{
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=side;
  const gl=canvas.getContext('webgl2',{antialias:false,alpha:false});
  if(!gl)throw Error('WebGL 2 unavailable');
  gl.disable(gl.DITHER);
  const program=gl.createProgram();
  function attach(kind,source){
    const stage=gl.createShader(kind);
    gl.shaderSource(stage,'#version 300 es\nprecision highp float;\n'+source);
    gl.compileShader(stage);
    if(!gl.getShaderParameter(stage,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(stage));
    gl.attachShader(program,stage);
  }
  attach(gl.VERTEX_SHADER,`
    void main(){
      vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
      gl_Position=vec4(p,0.,1.);
    }`);
  attach(gl.FRAGMENT_SHADER,shader+`
    uniform vec2 facing,origin;
    uniform vec3 sun;
    uniform float pitch,tilt;
    uniform bool stepped;
    out vec4 result;
    void main(){
      vec2 xy=(gl_FragCoord.xy-origin)*pitch;
      // Local depth in half-millimetres, as stored in the pullPlane attribute.
      float z=stepped&&xy.x<-.04?-69.:-49.;
      float v=shutterSun(xy,vec3(facing,z*.0005),normalize(sun),tilt);
      result=vec4(v,v,v,1.);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const loc=k=>gl.getUniformLocation(program,k);
  gl.uniform3fv(loc('sun'),sun);
  const results={};
  for(const {name,normal,tilt,pixel,step=false} of cases){
    const n=normal?side:4;
    gl.viewport(0,0,n,n);
    gl.uniform2fv(loc('facing'),normal||[0,1]);
    gl.uniform1f(loc('pitch'),pixel);
    gl.uniform1f(loc('tilt'),tilt);
    gl.uniform1i(loc('stepped'),Number(step));
    // For the distant samples put the pixel centre on the pin midline.
    if(normal)gl.uniform2f(loc('origin'),n/2,n/2);
    else gl.uniform2f(loc('origin'),1.5+.0185*sun[0]/sun[2]/pixel,
                                  1.5-(.0355-.0185*sun[1]/sun[2])/pixel);
    gl.drawArrays(gl.TRIANGLES,0,3);
    const rgba=new Uint8Array(n*n*4);
    gl.readPixels(0,0,n,n,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    const err=gl.getError();
    if(err!==gl.NO_ERROR||gl.isContextLost())throw Error(name+' readPixels error '+err);
    results[name]=normal?btoa(String.fromCharCode(...rgba.filter((_,i)=>i%4===0))):rgba[20];
  }
  return results;
}
"""


def ellipse_distance(x, y, a, b):
    """Closest point via the ellipse constraint, including its inner medial axis."""
    x, y = abs(x), abs(y)
    aa, bb = a*a, b*b
    if y < 1e-12:
        u = min(a, aa*x/(aa-bb))
        return math.hypot(u-x, b*math.sqrt(max(0., 1-u*u/aa)))
    lo, hi = -bb, a*math.hypot(x, y)
    for _ in range(32):
        t = (lo+hi)/2
        if (a*x/(aa+t))**2 + (b*y/(bb+t))**2 > 1:
            lo = t
        else:
            hi = t
    return math.hypot(aa*x/(aa+t)-x, bb*y/(bb+t)-y)


def projection(face, tilt):
    # Orthographic light view. Its X is the unforeshortened diameter, Y the
    # projected minor axis. The CPU reference has no polygonal approximation.
    sx, sy, sz = SUN
    light = (sx, sy, sz) if face == 'Z' else (-sz, sy, sx)
    x, y, z = (v/math.hypot(*light) for v in light)
    c, s = math.cos(tilt), math.sin(tilt)
    along, across = y*c+z*s, z*c-y*s
    span = math.hypot(x, along)

    def uv(a, b, d):
        up = b*c+d*s
        major = (along*a-x*up)/span
        minor = across*(x*a+along*up)/span - span*(d*c-b*s)
        return complex(major, minor)

    base = uv(0, .0355, -.0195)
    axis = uv(0, .0355, .0075) - base

    def distances(a, b, d):
        p = uv(a, b, d)
        loop = ellipse_distance(p.real, p.imag, RADIUS, RADIUS*across) - .0061
        # In a frame with the pin along +X the finite pin occupies [0,1].
        pin = (p-base)/axis
        gap = abs(axis)*abs(pin-min(1., max(0., pin.real))) - .0105
        return loop, gap
    return distances


def smooth(lo, hi, value):
    t = min(1., max(0., (value-lo)/(hi-lo)))
    return t*t*(3-2*t)


def verify(case, image):
    name, (nx, nz) = case['name'], case['normal']
    if nx+nz < 0:
        assert min(image) == 255, f'{name}: backside shadow'
        return
    distances = projection('X' if nx else 'Z', case['tilt'])
    edge = max(.00065, .58*PIXEL)
    ring_only = pin_only = union = overlap = 0
    for i, byte in enumerate(image):
        x = (i % SIDE + .5 - SIDE/2)*PIXEL
        y = (i // SIDE + .5 - SIDE/2)*PIXEL
        z = (.173 if case.get('step') and x < -.04 else .183) - .2075
        ring, pin = distances(x, y, z)
        # Bracket the exact soft boundary by the geometric error budget.
        lo = smooth(-edge, edge, min(pin, ring-SAG))
        hi = smooth(-edge, edge, min(pin, ring+SAG))
        if not lo-1/255 <= byte/255 <= hi+1/255:
            raise AssertionError(f'{name} at ({x:.5f},{y:.5f},{z:.5f}): '
                                 f'visibility {byte/255:.4f} outside [{lo:.4f},{hi:.4f}]')
        dark, expected = byte < 128, min(ring, pin) < 0
        union += dark or expected
        overlap += dark and expected
        ring_only += dark and ring < -.002 and pin > .002
        pin_only += dark and pin < -.002 and ring > .002
    assert ring_only > 100 and pin_only > 20, f'{name}: missing loop or pin'
    assert overlap/union > .96, f'{name}: wrong silhouette'
    print(f'{name}: silhouette IoU {overlap/union:.4f}, {ring_only} loop-only and {pin_only} pin-only pixels')


def run():
    cases = [dict(name=name, normal=facing, pixel=PIXEL, tilt=TILT) for name, facing in
             [('+X', (1, 0)), ('+Z', (0, 1)), ('-X', (-1, 0)), ('-Z', (0, -1))]]
    cases += [dict(cases[1], name='flat', tilt=0), dict(cases[1], name='step', step=True)]
    fades = [dict(name=f'{mm}mm', pixel=mm*.001, tilt=TILT) for mm in (8, 12, 17.5, 23, 26, 32)]
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                                    headless=True, args=['--use-gl=angle', '--use-angle=swiftshader',
                                    '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        try:
            page = browser.new_page(offline=True)
            output = page.evaluate(DRAW, dict(shader=SHADER.read_text(), side=SIDE, sun=SUN,
                                              cases=cases+fades))
        finally:
            browser.close()
    for case in cases:
        verify(case, base64.b64decode(output[case['name']]))
    for case in fades:
        pitch = case['pixel']
        core = smooth(-.58*pitch, .58*pitch, -.0105)
        expected = core + (1-core)*smooth(.009, .026, pitch)
        assert abs(output[case['name']]/255-expected) < .005, f"wrong fade at {case['name']}"
    print('No backface shadow. Distant fade verified from 8 to 32 mm per pixel.')


if __name__ == '__main__':
    run()
