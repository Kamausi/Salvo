import {atmosphere,cloudLayer} from './daylight.mjs';
import {seaSurface} from './water.mjs';
import {benchLights} from './architecture.mjs';
import {batchScene} from './batches.mjs';
import {resource} from './resources.mjs';
import * as T from '../vendor/three.module.min.js';
import {weatherField,pavementBounds} from './exposure.mjs';
import {atlasSize,materials} from './world.mjs';
const fetchAsset=url=>fetch(resource(url)).then(r=>{if(!r.ok)throw Error('Missing '+url);return r.arrayBuffer()});
const image=src=>new Promise((ok,fail)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=fail;i.src=resource(src);});
const uniform=value=>({value});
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
  return {pictures:uniform(array(rgba)),profiles:uniform(array(detail)),baked:uniform(half(lm,false)),grid:uniform(half(sh,true))};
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
const lightUniforms={
  benchPosition:{value:benchLights.map(([x,y,z,,,,,radius])=>new T.Vector4(x,y,z,radius))},
  benchColor:{value:benchLights.map(([,,,r,g,b,strength])=>new T.Vector3(r,g,b).multiplyScalar(strength))}
};
const frag=`
precision highp sampler2DArray;
precision highp sampler3D;
uniform sampler2DArray pictures,profiles;
uniform sampler2D baked,sunDepth,mirrorImage,weather;
uniform vec4 pavementBounds;
uniform sampler3D grid;
uniform mat4 sunClip,mirrorClip;
uniform int reflecting;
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
void main(){
  if((reflecting==1&&P.y<.035)||(reflecting==2&&P.y<-.621))discard;
  vec3 n=normalize(gl_FrontFacing?N:-N);
  vec3 v=cameraPosition-P;
  float dist=length(v);v/=dist;
  vec3 base=C;
  float rough=.75,metal=0.,height=.5;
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
    vec3 slope=normalize(N);
    vec2 natural=vec2(.94*P.x+.31*P.z,P.y-.25*P.z);
    vec2 strata=vec2(natural.x+.12*P.y,P.y*1.4+P.x*.13+P.z*.05);
    float lay=noise2(natural*.121);
    float ridge=noise2(natural*vec2(.37,.17)+lay);
    float rock=texture(pictures,vec3(strata*.084,2.)).g;
    float stone=texture(pictures,vec3((strata.yx+13.)*.36,2.)).g;
    float cleft=clamp(.5*rock+.48*stone+.31*ridge,0.,1.25);
    vec3 cliffs=mix(vec3(.098,.115,.132),vec3(.425,.407,.355),cleft);
    float cover=smoothstep(.55,.91,slope.y+.17*(lay-.57)+.19*(ridge-.45));
    vec3 scrub=mix(vec3(.028,.041,.019),vec3(.18,.22,.11),smoothstep(.22,.89,lay));
    float forest=noise2(P.xz*.8)*.59+noise2(P.xz*2.)*.41;
    vec3 mountain=mix(cliffs,scrub*(.34+forest*1.23),cover);
    base=mix(C,mountain,smoothstep(.2,4.2,P.y));
    float ledges=noise2(strata*vec2(.57,1.1)+lay*1.7);
    float ridgeGrain=clamp((stone+ledges)*.88,.27,1.34);
    float lowland=1.-smoothstep(4.,28.,P.y);
    base*=.5+.62*ridgeGrain;
    base=mix(base,base*vec3(.47,.69,.34),lowland*smoothstep(.29,.79,forest));
    n=normalize(slope+vec3((stone-.5)*.35,0.,(ledges-.5)*.26));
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
    float vein=min(leaf.x,min(abs(.645*leaf.x-leaf.y),abs(.07*leaf.x-leaf.y)));
    float channel=1.-smoothstep(.001,.014+fwidth(vein)*.36,vein);
    float pores=noise2(V*35.);
    base*=vec3(.83,.95,.70)*(.78+.37*pores+.41*channel);
    float through=max(0.,dot(-n,sunDir));
    gi+=vec3(.63,.76,.24)*through*(1.-.45*channel);
    gi+=vec3(.5,.62,.1)*pow(max(0.,dot(-v,sunDir)),5.)*through;
    incoming+=vec3(.96,.89,.66)*visibility;
    ndl=.21+abs(dot(n,sunDir))*.92;
  }
  vec3 illumination=gi+incoming*ndl;
  if(type==0 || type==4) illumination+=vec3(.29,.20,.115);
  if(type==0)base*=vec3(.83,.72,.82);
  if(dist<27.)illumination+=lamp(P,n,vec3(-3.25,3.04,6.83))+lamp(P,n,vec3(4.1,3.38,1.65));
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
    rgb+=sky(refl)*(.085+.39*pow(1.-nv,4.))*(.65+.35*noise2(P.xz+P.yy));
  }
  if((type==9||type==14)&&reflecting==0){
    vec4 sc=mirrorClip*vec4(P.x,.0,P.z,1.);
    vec2 q=sc.xy/sc.w*.5+.5+n.xz*(.056+.015*wet);
    vec3 mirror=texture(mirrorImage,clamp(q,.001,.999)).rgb;
    float f=(.056+.82*pow(1.-nv,4.))*(wet*.93+.037*ground.r);
    rgb=mix(rgb,mirror,f);
  }
  finalColor=vec4(air(rgb,-v,dist,P.y),1.);
}`;

export function makeWorld(scene,data,U){
  const mask=weatherField(data,materials.indexOf('roof'));
  const weather=new T.DataTexture(mask.data,mask.width,mask.height,T.RGFormat);
  weather.minFilter=weather.magFilter=T.LinearFilter;weather.needsUpdate=true;
  U.weather=uniform(weather);U.pavementBounds=uniform(new T.Vector4(...pavementBounds));
  const surface=new T.ShaderMaterial({uniforms:{...U,...lightUniforms},vertexShader:vert,fragmentShader:frag,glslVersion:T.GLSL3,side:T.DoubleSide});
  const batches=batchScene(scene,data.tris,surface);
  for(const {text,center,size,yaw,bg,fg} of data.signs){
    const canvas=document.createElement('canvas');canvas.width=640;canvas.height=Math.ceil(640*size[1]/size[0]);
    const c=canvas.getContext('2d'),w=canvas.width,z=canvas.height;
    c.fillStyle=bg||'#33434a';c.fillRect(0,0,w,z);c.strokeStyle=fg||'#f0d9a6';c.lineWidth=4;c.strokeRect(9,9,w-18,z-18);
    c.font='900 '+Math.floor(z*.71)+'px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=c.strokeStyle;c.fillText(text,w*.5,z*.54,w*.89);
    const tx=new T.CanvasTexture(canvas);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
    const sign=new T.Mesh(new T.PlaneGeometry(...size),new T.MeshStandardMaterial({map:tx,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3}));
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
