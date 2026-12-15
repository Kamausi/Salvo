import {enamel} from './enamel.mjs';
import {atmosphere,cloudLayer} from './daylight.mjs';
import {seaSurface} from './water.mjs';
import {archLights,benchLights,shopPendants,hallPendants} from './architecture.mjs';
import {loadingLights} from './inland.mjs';
import {batchScene} from './batches.mjs';
import {resource} from './resources.mjs';
import * as T from '../vendor/three.module.min.js';
import {weatherField,pavementBounds} from './exposure.mjs';
import {atlasSize,materials} from './world.mjs';
const fetchAsset=url=>fetch(resource(url)).then(r=>{if(!r.ok)throw Error('Missing '+url);return r.arrayBuffer()});
const image=src=>new Promise((ok,fail)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=fail;i.src=resource(src);});
export async function surfaceData(){
  const [sheet,stones,lm,sh]=await Promise.all([image('harbor.png'),image('paving.png'),fetchAsset('lightmap.bin'),fetchAsset('probes.bin')]);
  const n=512,area=n*n,rgba=new Uint8Array(4*area*10),detail=new Uint8Array(rgba.length);
  const paper=document.createElement('canvas');paper.width=paper.height=n;
  const ctx=paper.getContext('2d',{willReadFrequently:true});
  for(let layer=0;layer<10;layer++){
    const src=layer===9?stones:sheet,size=src.width/(layer===9?1:3);
    const x=layer===9?0:layer%3*size,y=layer===9?0:Math.floor(layer/3)*size;
    ctx.drawImage(src,x+3,y+3,size-6,size-6,0,0,n,n);
    const bytes=ctx.getImageData(0,0,n,n).data,ptr=layer*area*4;
    // Match the two sides of the tile within a short wraparound strip.
    for(let pass=0;pass<2;pass++)for(let u=0;u<n;u++)for(let k=0;k<12;k++){
      const a=4*(pass?u+n*k:u*n+k),b=4*(pass?u+n*(n-1-k):u*n+n-1-k);
      for(let c=0;c<3;c++){
        const delta=(bytes[b+c]-bytes[a+c])*.5*(1-k/12)**2;
        bytes[a+c]+=delta;bytes[b+c]-=delta;
      }
    }
    for(let row=0;row<n;row++)rgba.set(bytes.subarray(row*n*4,(row+1)*n*4),ptr+(n-1-row)*n*4);
    const height=(i,j)=>{const a=ptr+4*((i&511)+n*(j&511));return (.22*rgba[a]+.67*rgba[a+1]+.11*rgba[a+2])/255;};
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const a=ptr+(j*n+i)*4, gain=layer===9?.95:layer===2?.63:.46;
      const dx=height(i-1,j)-height(i+1,j),dy=height(i,j-1)-height(i,j+1);
      const h=height(i,j);
      detail[a]=Math.min(255,Math.max(0,128+dx*gain*176));
      detail[a+1]=Math.min(255,Math.max(0,128+dy*gain*176));
      detail[a+2]=Math.min(255,Math.max(0,210-h*100+Math.abs(dx*83)));
      detail[a+3]=h*255;
    }
  }
  const array=data=>{
    const map=new T.DataArrayTexture(data,n,n,10);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.minFilter=T.LinearMipmapLinearFilter;
    map.magFilter=T.LinearFilter;map.generateMipmaps=true;map.needsUpdate=true;map.anisotropy=2;
    return map;
  };
  // Half-float radiance textures share the same packing in Classic.
  const light=radiance(lm,sh);
  return {pictures:uniform(array(rgba)),profiles:uniform(array(detail)),baked:light.baked,grid:light.grid};
}

const uniform=value=>({value});
export function radiance(lm,sh){
  // Half-float radiance textures remain in linear space. Pack L1 coefficients
  // next to each other on Z; sample the four slabs independently.
  function half(values,vol){
    const raw=new Float32Array(values),half=new Uint16Array(raw.length/3*4);
    for(let i=0;i<raw.length/3;i++){
      const ix=vol?Math.floor(i/4)+(i%4)*816:i;
      for(let c=0;c<3;c++)half[ix*4+c]=T.DataUtils.toHalfFloat(raw[i*3+c]);
      half[ix*4+3]=15360;
    }
    const tex=vol?new T.Data3DTexture(half,12,4,68):new T.DataTexture(half,atlasSize,atlasSize);
    tex.format=T.RGBAFormat;tex.type=T.HalfFloatType;tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
    return tex;
  }
  if(sh.byteLength!==816*48||lm.byteLength!==atlasSize**2*12)throw Error('Lighting atlas size mismatch');
  return {baked:uniform(half(lm,false)),grid:uniform(half(sh,true))};
}

const vert=`
uniform float clockTime;
in vec2 bakedUV;
in vec3 tint, glow;
in float surface;
out vec3 P,N,C,E;
out vec2 V,L;
flat out int type;
void main(){
  P=position;N=normal;C=tint;V=uv;E=glow;L=bakedUV;type=int(surface+.5);
  if(type==12){
    float flutter=sin(1.71*clockTime+position.x*.91+position.z*1.13);
    float wave=sin(4.77*clockTime+position.y*15.+position.x*1.3);
    float tip=smoothstep(.0,.42,V.y)*smoothstep(.3,3.9,P.y);
    P+=vec3(.016*flutter+.004*wave,.007*wave,.011*flutter)*tip;
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;
// Shade locations are shared with the geometry generator. Split the rows by
// room so a fixture never turns on as the camera crosses a distance boundary.
const positions=row=>uniform(row.map(p=>new T.Vector3(...p)));
const lightUniforms={
  loadingLight:positions(loadingLights),
  archLight:positions(archLights),
  shopLight:positions(shopPendants),
  hallLight:positions(hallPendants),
  benchPosition:{value:benchLights.map(([x,y,z,,,,,radius])=>new T.Vector4(x,y,z,radius))},
  benchColor:{value:benchLights.map(([,,,r,g,b,strength])=>new T.Vector3(r,g,b).multiplyScalar(strength))}
};
const frag=`
precision highp sampler2DArray;
precision highp sampler3D;
uniform sampler2DArray pictures,profiles;
uniform sampler2D baked,sunDepth,mirrorImage,weather;
#ifdef ENAMEL
uniform sampler2D paint;
#endif
uniform vec4 pavementBounds;
uniform sampler3D grid;
uniform mat4 sunClip,mirrorClip;
uniform int reflecting;
uniform vec3 loadingLight[${loadingLights.length}];
uniform vec3 archLight[${archLights.length}];
uniform vec3 shopLight[${shopPendants.length}];
uniform vec3 hallLight[${hallPendants.length}];
uniform vec4 benchPosition[${benchLights.length}];
uniform vec3 benchColor[${benchLights.length}];
in vec3 P,N,C,E;
in vec2 V,L;
flat in int type;
out vec4 finalColor;
${atmosphere}
// Separable quadratic B-spline. Center the weights on the fractional
// shadow texel so diagonal edges remain stable under camera movement.
vec3 weights(float x){
  return vec3(.5*(.5-x)*(.5-x),.75-x*x,.5*(.5+x)*(.5+x));
}
float shadowAt(vec3 p,vec3 n){
  vec2 extent=vec2(textureSize(sunDepth,0));
  float slope=1.-abs(dot(n,sunDir));
  vec3 t=(sunClip*vec4(p+n*(.009+.029*slope),1.)).xyz;
  vec2 texel=t.xy*extent;
  ivec2 pixel=ivec2(floor(texel));
  if(min(pixel.x,pixel.y)<1 || any(greaterThanEqual(pixel,ivec2(extent)-1)))return 1.;
  vec2 f=fract(texel)-.5;
  vec3 wx=weights(f.x),wy=weights(f.y);
  float visibility=0.,z=t.z-.000061;
  for(int i=0;i<3;i++)for(int j=0;j<3;j++){
    float blocker=texelFetch(sunDepth,pixel+ivec2(i-1,j-1),0).r;
    visibility+=step(z,blocker)*wx[i]*wy[j];
  }
  return visibility;
}
vec3 indirect(vec3 n){
  if(L.x>0.)return texture(baked,L).rgb;
  if(abs(P.x)>12.||abs(P.z+3.)>16.5||P.y>8.)return vec3(.66,.77,.91)*(.92+.43*n.y);
  vec3 uv=clamp((P+n*.29-vec3(-11.,.5,-19.))/2.,vec3(0),vec3(11,3,16));
  uv=(uv+.5)/vec3(12,4,68);
  return max(vec3(.07),texture(grid,uv).rgb+n.x*texture(grid,uv+vec3(0,0,.25)).rgb+
    n.y*texture(grid,uv+vec3(0,0,.50)).rgb+n.z*texture(grid,uv+vec3(0,0,.75)).rgb);
}
vec3 lamp(vec3 p,vec3 n,vec3 loc){
  vec3 d=loc-p;float r=dot(d,d);
  return vec3(1.,.515,.155)*max(0.,dot(n,normalize(d)))*2.6*max(0.,1.-r*.096)/(.24+r);
}
// Cut off above the enamel shade. The cosine penumbra widens toward
// the floor and the soft range limit keeps the edge of each pool invisible.
vec3 pendant(vec3 n,vec3 lens,float power,float range){
  vec3 d=lens-P;
  float r2=dot(d,d);
  vec3 l=d*inversesqrt(max(.0001,r2));
  float shade=smoothstep(-.06,.46,l.y);
  float fade=max(0.,1.-r2/(range*range));
  float brdf=max(0.,dot(n,l));
  return vec3(1.,.686,.394)*power*shade*brdf*fade*fade/(.2+r2);
}
vec3 practicals(vec3 n){
  vec3 rgb=vec3(0.);
  // Fade across the thickness of the masonry at open thresholds. A hard
  // split here would draw a stripe on the continuous stone floor.
  float west=smoothstep(-3.96,-3.6,P.x),east=smoothstep(4.5,4.86,P.x);
  if(west>0. && east<1. && P.y<4.25){
    rgb+=lamp(P,n,vec3(-3.25,3.04,6.83));
    if(P.x>.7){
      for(int i=0;i<${archLights.length};i++)rgb+=lamp(P,n,archLight[i]);
    }
    if(P.z>8.1){
      for(int i=0;i<${loadingLights.length};i++)
        rgb+=pendant(n,loadingLight[i],10.2,4.4);
    }
    rgb*=west*(1.-east)*(1.-smoothstep(3.69,4.25,P.y));
  }
  if(P.y<3.1 && west<1. && P.x> -10.9 && P.z> -4. && P.z<12.99){
    float spill=(1.-west)*smoothstep(-4.,-3.64,P.z);
    for(int i=0;i<${shopPendants.length};i++)rgb+=spill*pendant(n,shopLight[i],7.4,4.87);
  }
  if(P.y<5.4 && east>0. && P.x<10.9 && P.z> -9. && P.z<12.99){
    float spill=east*smoothstep(-9.,-8.64,P.z);
    for(int i=0;i<${hallPendants.length};i++)rgb+=spill*pendant(n,hallLight[i],9.4,7.45);
  }
  return rgb;
}
void main(){
  if((reflecting==1&&P.y<.035)||(reflecting==2&&P.y<-.621))discard;
  vec3 n=normalize(gl_FrontFacing?N:-N);
  vec3 v=cameraPosition-P;
  float dist=length(v);v/=dist;
  vec3 base=C;
  float rough=.75,metal=0.,height=.5;
  #ifdef ENAMEL
    base=texture(paint,V).rgb;
    rough=.46+.17*noise2(49.*V);
    metal=.13;
  #endif
  if(type<10){
    vec3 uv=vec3(V,float(type));
    vec3 tex=texture(pictures,uv).rgb;
    vec4 relief=texture(profiles,uv);
    height=relief.w;
    vec3 T=normalize(abs(N.y)>.68?vec3(1,0,0):abs(N.x)>.7?vec3(0,0,-1):vec3(1,0,0));
    vec3 B=abs(N.y)>.68?vec3(0,0,-1):vec3(0,1,0);
    vec2 slope=(relief.xy-.502)*2.;
    n=normalize(n+(T*slope.x+B*slope.y)*.64);
    base*=pow(tex,vec3(2.18));
    rough=relief.z;
    if(type==6||type==7){metal=type==6?.28:.58;rough*=.72;}
    if(dist<50.&&abs(N.y)<.5){
      float damp=1.-smoothstep(.08,.92+.62*noise2(P.xz*3.),P.y);
      float wear=noise2(vec2((P.x+P.z)*6.,P.y*.42));
      base*=1.-(damp*.43+wear*.17)*(1.-height*.55);
      base=mix(base,base*vec3(1.05,.71,.47),smoothstep(.52,.98,wear)*damp);
      rough*=1.-damp*.23;
    }
  }
  if(type==15){
    if(V.x<0.){
      // Olive rows and cypresses share smooth terrain normals. Negative U
      // marks foliage with more ambient occlusion toward the trunk.
      float twig=noise2(P.xy*vec2(3.3,2.)+P.z*1.65);
      float tuft=noise2(P.xy*vec2(1.6,.82)+P.z*.97+twig*.22);
      base=C*(.24+tuft*.69+twig*.53)*(-V.x+.095)*(.66+.30*V.y);
      n=normalize(.48*n+vec3(.52*(twig-.5),.29+.48*(tuft-.5),.23));
    }else{
      // Continuous bedding planes run across adjacent crags. The transition
      // to scrub follows both slope and fissures in the limestone.
      vec3 slope=normalize(N);
      vec2 bed=vec2(.95*P.x+.29*P.z,P.y+.131*P.x-.22*P.z);
      vec2 seam=vec2(.63*P.x+.72*P.z,P.y-.33*P.x+.42*P.z);
      float drift=noise2(bed*.048);
      float fold=noise2(vec2(bed.x*.18,seam.y*.087)+3.1*drift);
      vec2 broken=bed+vec2(1.17*fold,2.1*fold+8.*drift);
      float ribs=noise2(broken*vec2(.49,.122));
      float chips=noise2(seam*.82+3.1*ribs);
      float fault=smoothstep(.025,.29,abs(2.*ribs-1.)+.17*(chips-.5));
      float face=texture(pictures,vec3((broken+1.7*chips)*vec2(.086,.192),1.)).g;
      float flakes=texture(pictures,vec3((seam+3.*ribs)*.32,1.)).g;
      float chalk=smoothstep(.39,.75,face*.21+flakes*.17+chips*.34+.29*fold);
      vec3 rock=mix(vec3(.068,.072,.082),vec3(.56,.476,.398),chalk)*(.35+.65*fault);
      float grass=noise2(P.xz*.21+fold);
      float bush=noise2(P.xz*1.68);
      float fertile=smoothstep(.37,.83,slope.y+.24*(fold-.5)+.47*(chips-.5));
      fertile=max(fertile,(1.-smoothstep(14.,29.,P.y))*.91);
      float grove=smoothstep(.16,.74,grass+.42*(bush-.5));
      vec3 scrub=mix(vec3(.205,.161,.082),vec3(.042,.061,.026),grove);
      scrub*=.36+.81*bush+.56*noise2(P.xz*.49);
      base=mix(C,mix(rock,scrub,fertile),smoothstep(.42,2.3,P.y));
      // Differentiate the same weathering field in the projected surface
      // basis for sub-triangle shading. The signed determinant handles
      // mirrored views of the distant coast in the water.
      float relief=mix(.34*fault+.16*chalk+.17*chips,.1*bush+.18*grass,fertile);
      vec3 dpdx=dFdx(P),dpdy=dFdy(P);
      vec3 r1=cross(dpdy,slope),r2=cross(slope,dpdx);
      float det=dot(dpdx,r1);
      vec3 bump=dFdx(relief)*r1+dFdy(relief)*r2;
      n=normalize(max(abs(det),.000001)*slope-sign(det)*bump);
      // V contains the terrain horizon survey where the shadow atlas ends.
      float lit=smoothstep(.0,.4,dot(n,sunDir));
      base*=mix(V.x,.28*V.x+.72*V.y,lit);
      base+=vec3(.04,.068,.106)*smoothstep(31.,68.,P.y);
    }
    rough=.92;
  }
  if(type==11){base*=vec3(.029,.06,.072);metal=.35;rough=.18;}
  if(type==13)base*=vec3(.75,.57,.34);
  if(type==14){if(h(floor(P.xz*55.))<.22)discard;base*=vec3(.86,.52,.095);}
  float wet=0.;
  vec2 ground=vec2(1.);
  if(type==9||type==14){
    ground=texture(weather,(P.xz-pavementBounds.xy)/pavementBounds.zw).rg;
    float field=noise2(P.xz*.78)*.73+noise2(P.xz*2.27)*.22+noise2(P.xz*9.)*.1;
    wet=ground.r*smoothstep(.44,.655,field+.41*(.49-height)+.13*(noise2(P.xz*21.)-.5));
    rough=mix(.52,.061,wet);
    base*=mix(1.16,.57,wet)*mix(.61,1.,ground.g);
    base=mix(base,base*vec3(.52,.645,.37),ground.r*(1.-ground.g));
    // Rough mineral dust remains in the dry seams inside the sheds.
    base*=mix(vec3(1.19,1.12,1.04),vec3(1.),ground.r);
    n=normalize(mix(n,vec3(0,1,0),wet*.69));
  }
  float ndl=max(0.,dot(n,sunDir)),nv=max(.001,dot(n,v));
  float visibility=type==15?1.:shadowAt(P,N*sign(dot(N,sunDir)));
  vec3 incoming=vec3(3.6,2.95,2.2)*visibility;
  vec3 gi=indirect(n);
  if(type==12){
    vec2 leaf=vec2(abs(V.x),V.y);
    // Petiole at the origin, five tapering palmate ribs. Project onto
    // the closest rib to grow paired veinlets towards the margin.
    vec2 rib=vec2(0.,1.);
    if (leaf.y<1.86*leaf.x) rib=leaf.y>.291*leaf.x ? vec2(.831,.556) : vec2(.987,-.160);
    vec2 q=vec2(dot(leaf,rib),abs(dot(leaf,vec2(-rib.y,rib.x))));
    float pixel=max(.0005,length(fwidth(V)));
    float span=mix(.015,.002,smoothstep(0.,1.02,q.x));
    float primary=1.-smoothstep(span*.17,span+.57*pixel,q.y);
    float branches=q.x*7.75-q.y*(4.38+q.y*4.8)+.053*sin(q.x*28.);
    float twig=abs(fract(branches+.5)-.5);
    float minor=(1.-smoothstep(.005,.047+pixel*2.6,twig))
      *(1.-smoothstep(.012,.069,pixel))*(1.-smoothstep(.057,.29,q.y));
    float channel=max(primary*(span/(span+pixel)),.51*minor);
    float pores=noise2(V*35.);
    base*=vec3(.83,.95,.70)*(.78+.37*pores+.43*channel);
    rough=clamp(rough+.06*(pores-.5)+.07*channel,.24,.98);
    float through=max(0.,dot(-n,sunDir));
    gi+=vec3(.63,.76,.24)*through*(1.-.45*channel);
    gi+=vec3(.5,.62,.1)*pow(max(0.,dot(-v,sunDir)),5.)*through;
    incoming+=vec3(.96,.89,.66)*visibility;
    ndl=.21+abs(dot(n,sunDir))*.92;
  }
  // Cloud breaks on the far slopes. Project uphill toward the same sun
  // for houses and scrub so the changes in light cross material seams.
  if(dist>112.){
    vec2 cloud=(P.xz-P.y*sunDir.xz/sunDir.y)*.016;
    float openSky=noise2(cloud)+.24*noise2(cloud*3.74+.25);
    float direct=smoothstep(.26,.79,openSky);
    float coverage=smoothstep(112.,155.,dist);
    incoming*=mix(1.,.38+.70*direct,coverage);
    gi*=mix(1.,.76+.24*direct,coverage);
  }
  vec3 illumination=gi+incoming*ndl;
  if(type==0 || type==4) illumination+=vec3(.29,.20,.115);
  if(type==0)base*=vec3(.83,.72,.82);
  if(P.z> -12. && P.z<13.4 && abs(P.x)<11. && P.y<5.44)
    illumination+=practicals(n);
  if(abs(P.x)>4. && P.y<5. && P.z>-6.){
    for(int i=0;i<${benchLights.length};i++){
      vec3 d=benchPosition[i].xyz-P;
      float range=benchPosition[i].w;
      float s=dot(d,d);
      illumination+=benchColor[i]*(max(0.,dot(n,d))*inversesqrt(max(.01,s)))
        *max(0.,1.-s/(range*range))/(.24+s);
    }
  }
  vec3 H=normalize(v+sunDir);
  float nh=max(dot(n,H),0.);
  float r2=max(.005,pow(rough,4.));
  float dn=nh*nh*(r2-1.)+1.;
  float D=r2/(3.14159*dn*dn);
  float k=(rough+1.)*(rough+1.)*.125;
  vec3 f0=mix(vec3(.035),base,metal);
  vec3 F=f0+(1.-f0)*pow(1.-max(0.,dot(H,v)),5.);
  vec3 spec=D*F*.25/max(.02,(nv*(1.-k)+k)*(ndl*(1.-k)+k));
  vec3 rgb=base*(1.-metal*.72)*illumination*.31831+min(spec,vec3(5.))*incoming*ndl+E;
  if(type==11){
    vec3 refl=reflect(-v,n);
    // The upper panes look across a narrow lane. Below the eaves their
    // reflection is mainly warm masonry. Local probes contain its tint.
    float grit=noise2((P.xz+P.yy)*vec2(13.,1.48));
    float above=smoothstep(-.1,.36,refl.y+.026*(grit-.5));
    vec3 vista=sky(refl);
    vista=mix(vista,vec3(dot(vista,vec3(.2126,.7152,.0722))),.48);
    vec3 reflected=mix(gi*vec3(.652,.551,.463),vista,above);
    float glassF=.041+.75*pow(clamp(1.-nv,0.,1.),5.);
    rgb+=reflected*glassF*(.75+.19*noise2(P.xz+P.yy)+.06*grit);
  }
  if((type==9||type==14)&&reflecting==0){
    vec4 sc=mirrorClip*vec4(P.x,.0,P.z,1.);
    vec2 q=sc.xy/sc.w*.5+.5+n.xz*(.056+.015*wet);
    vec3 mirror=texture(mirrorImage,clamp(q,.001,.999)).rgb;
    float f=(.056+.82*pow(1.-nv,4.))*(wet*.93+.037*ground.r);
    rgb=mix(rgb,mirror,f);
  }
  rgb=air(rgb,-v,dist,P.y);
  if(dist>228.){
    // Moisture hanging in the saddle behind the town. Extinction accumulates
    // along the view ray only in front of the surface, including in mirrors.
    float path=min(dist-228.,122.);
    float mist=0.;
    for(int i=0;i<4;i++){
      vec3 q=cameraPosition-v*(228.+path*(float(i)+.5)*.25);
      vec2 cell=q.xz*.025+vec2(.64,3.72);
      float fold=noise2(cell);
      float wisp=noise2(q.xz*.096+q.y*.17+fold*2.);
      float curl=noise2(q.xy*vec2(.32,.53)+wisp*2.);
      float layer=(q.y-34.-14.*fold-6.5*wisp-1.7*curl)/3.36;
      float pocket=noise2(q.xy*vec2(.038,.09)+.32*fold);
      mist+=smoothstep(.43,.79,fold*.50+.18*wisp+.25*pocket+.07*curl)*exp(-layer*layer);
    }
    rgb=mix(rgb,vec3(.72,.78,.88),1.-exp(-.0041*path*mist));
  }
  finalColor=vec4(rgb,1.);
}`;

export function makeWorld(scene,data,U){
  const mask=weatherField(data,materials.indexOf('roof'));
  const weather=new T.DataTexture(mask.data,mask.width,mask.height,T.RGFormat);
  weather.minFilter=weather.magFilter=T.LinearFilter;weather.needsUpdate=true;
  U.weather=uniform(weather);U.pavementBounds=uniform(new T.Vector4(...pavementBounds));
  const surface=new T.ShaderMaterial({uniforms:{...U,...lightUniforms},vertexShader:vert,fragmentShader:frag,glslVersion:T.GLSL3,side:T.DoubleSide});
  const batches=batchScene(scene,data.tris,surface);
  // Feed signs through the same shadow, probe, sunlight and fog code as
  // masonry. Unshadowed labels used to stand out on shaded doors.
  for(const plate of data.signs){
    const {center,size,yaw}=plate;
    const tx=new T.CanvasTexture(enamel(plate));tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
    const painted=new T.ShaderMaterial({
      uniforms:{...U,...lightUniforms,paint:{value:tx}},defines:{ENAMEL:1},glslVersion:T.GLSL3,
      side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,fragmentShader:frag,
      vertexShader:`
        out vec3 P,N,C,E;
        out vec2 V,L;
        flat out int type;
        void main(){
          P=(modelMatrix*vec4(position,1.)).xyz;
          N=normalize(mat3(modelMatrix)*normal);
          V=uv;L=vec2(-1.);type=16;C=vec3(1.);E=vec3(0.);
          gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
        }`
    });
    const sign=new T.Mesh(new T.PlaneGeometry(...size),painted);
    sign.position.fromArray(center);sign.rotation.y=yaw;scene.add(sign);
  }
  return batches;
}

export function makeEnvironment(scene,U,triangles){
  const dome=new T.Mesh(new T.SphereGeometry(395,48,24),new T.ShaderMaterial({
    uniforms:U,side:T.BackSide,depthWrite:false,glslVersion:T.GLSL3,
    vertexShader:`out vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
    fragmentShader:`in vec3 ray;out vec4 color;
    ${atmosphere}
    ${cloudLayer}
    void main(){color=vec4(daylight(normalize(ray)),1.);}`}));
  dome.renderOrder=50;dome.frustumCulled=false;scene.add(dome);
  dome.layers.enable(3);
  return seaSurface(scene,U,atmosphere,triangles);
}
