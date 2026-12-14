import * as T from '../vendor/three.module.min.js';

// The quay, buoys, piers and hulls share this physical water line. Intersect
// scene triangles with that plane. Store distance to the nearest intersection
// within a narrow band, for foam, water darkening and incident wavelets.
export const tide=-.62;
const size=512, x0=-40,z0=-99,span=80,band=2.25;
export function shoreField(triangles){
  const pixels=new Uint8Array(size*size);pixels.fill(255);
  const step=span/size;
  function paint(ax,az,bx,bz){
    const xmin=Math.max(0,Math.floor((Math.min(ax,bx)-x0-band)/step));
    const xmax=Math.min(size-1,Math.ceil((Math.max(ax,bx)-x0+band)/step));
    const zmin=Math.max(0,Math.floor((Math.min(az,bz)-z0-band)/step));
    const zmax=Math.min(size-1,Math.ceil((Math.max(az,bz)-z0+band)/step));
    const dx=bx-ax,dz=bz-az,d2=Math.max(1e-10,dx*dx+dz*dz);
    for(let v=zmin;v<=zmax;v++)for(let u=xmin;u<=xmax;u++){
      const x=x0+(u+.5)*step-ax,z=z0+(v+.5)*step-az;
      const t=Math.max(0,Math.min(1,(x*dx+z*dz)/d2));
      const value=Math.sqrt((x-t*dx)**2+(z-t*dz)**2);
      pixels[v*size+u]=Math.min(pixels[v*size+u],Math.round(value*255/band));
    }
  }
  for(const {pos} of triangles){
    if(pos[0][1]>tide&&pos[1][1]>tide&&pos[2][1]>tide)continue;
    let first=true,ax,az;
    for(let i=0;i<3;i++){
      const a=pos[i],b=pos[(i+1)%3];
      if((a[1]>tide)===(b[1]>tide))continue;
      const f=(tide-a[1])/(b[1]-a[1]),x=a[0]+(b[0]-a[0])*f,z=a[2]+(b[2]-a[2])*f;
      if(first){ax=x;az=z;first=false}
      else paint(ax,az,x,z);
    }
  }
  return pixels;
}

const waves=`
// Progressive deep-water gravity waves. Horizontal phase creates the asymmetry
// between crests and troughs, while the slopes remain continuous in the distance.
void swell(vec2 x,vec2 D,float A,float k,float seed,inout vec3 shift,inout vec2 slope){
  float phase=dot(x,D)*k-sqrt(9.81*k)*clockTime+seed;
  float f=cos(phase)*A;
  slope+=D*k*f;
  shift+=vec3(.53*f*D.x,A*sin(phase),.53*f*D.y);
}
void harbor(vec2 x,out vec3 shift,out vec2 slope){
  shift=vec3(0.);slope=vec2(0.);
  swell(x,vec2(.5547,.83205),.050,1.44,.6,shift,slope);
  swell(x,vec2(.1961,.98058),.029,2.67,4.5,shift,slope);
  swell(x,vec2(-.70711,.70711),.022,3.25,2.9,shift,slope);
  swell(x,vec2(.949,.31623),.012,4.37,3.5,shift,slope);
}
`;
export function seaSurface(scene,uniforms,atmosphere,triangles){
  const field=new T.DataTexture(shoreField(triangles),size,size,T.RedFormat);
  field.minFilter=field.magFilter=T.LinearFilter;field.needsUpdate=true;
  const geometry=new T.PlaneGeometry(1,1,244,118);
  const p=geometry.attributes.position;
  // Concentrate displacement samples at the near edge. The surface extends
  // under the distant cliffs but never through the walkable street.
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)*2,v=.5+p.getY(i);
    p.setXYZ(i,Math.sign(u)*(20*Math.abs(u)+172*Math.pow(Math.abs(u),3)),tide,-18.82-v*(28+234*v));
  }
  geometry.computeBoundingSphere();
  const sea=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms:{...uniforms,shore:{value:field}},glslVersion:T.GLSL3,
    vertexShader:`
      uniform float clockTime;
      ${waves}
      out vec3 q;out vec2 patchUV;
      void main(){
        patchUV=position.xz;
        vec3 shift;vec2 slope;
        harbor(patchUV,shift,slope);
        q=position+shift;
        gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);
      }`,
    fragmentShader:`
      in vec3 q;in vec2 patchUV;
      out vec4 color;
      uniform sampler2D shore,waterMirror;
      uniform mat4 waterClip;
      ${atmosphere}
      ${waves}
      void main(){
        vec2 uv=(patchUV-vec2(${x0}.,${z0}.))/${span}.;
        float coast=texture(shore,uv).r*${band};
        if(min(uv.x,uv.y)<0.||max(uv.x,uv.y)>1.)coast=${band};
        float range=length(cameraPosition-q);
        vec3 v=(cameraPosition-q)/range;
        vec3 delta;vec2 slope;
        harbor(patchUV,delta,slope);
        float micro=1.-smoothstep(16.,55.,range);
        swell(patchUV,vec2(.54,.842),.006*micro,12.2,3.,delta,slope);
        swell(patchUV,vec2(-.86,.51),.004*micro,18.3,.5,delta,slope);
        float grain=noise2(patchUV*vec2(2.4,12.)-clockTime*.78);
        float swash=noise2(patchUV*vec2(8.,3.)+clockTime*.52);
        float banded=sin(coast*14.-clockTime*4.+grain*2.);
        slope+=(vec2(grain,swash)-.5)*(.125+.11*micro)+.038*banded*exp(-2.*coast);
        slope*=mix(.54,.275,smoothstep(15.,85.,range));
        vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
        float fresnel=.022+.978*pow(1.-clamp(dot(n,v),0.,1.),5.);
        vec3 dir=reflect(-v,n);
        vec4 clip=waterClip*vec4(q.x,${tide},q.z,1.);
        vec2 proj=.5+.5*clip.xy/clip.w+vec2(n.x*.095,n.z*.205);
        float edge=smoothstep(0.,.05,min(min(proj.x,1.-proj.x),min(proj.y,1.-proj.y)));
        vec3 refl=mix(sky(dir)*.42,texture(waterMirror,clamp(proj,.001,.999)).rgb,edge);
        float depth=smoothstep(0.,1.9,coast);
        vec3 water=mix(vec3(.014,.088,.086),vec3(.014,.182,.198),depth);
        water*=.69+.31*noise2(patchUV*.155)+.33*grain;
        vec3 rgb=mix(water,refl*.9,.17+fresnel*.57);
        float spec=max(0.,dot(sunDir,dir));
        rgb+=vec3(4.,3.36,2.24)*(pow(spec,270.)+.054*pow(spec,22.));
        float froth=smoothstep(.59,.93,swash*.6+grain*.6+.16*banded);
        float foam=froth*(1.-smoothstep(.02,.68,coast+delta.y*2.));
        rgb=mix(rgb,vec3(.77,.83,.79),foam*.7);
        color=vec4(air(rgb,-v,range,0.),1.);
      }`
  }));
  sea.name='Vellara water';
  scene.add(sea);
  return sea;
}
