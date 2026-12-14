import {resource} from './resources.mjs';
import * as T from '../vendor/three.module.min.js';
import {atlasSize} from './world.mjs';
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
in vec2 bakedUV;
in vec3 tint, glow;
in float surface;
out vec3 P,N,C,E;
out vec2 V,L;
flat out int type;
void main(){
  P=position;N=normal;C=tint;V=uv;E=glow;L=bakedUV;type=int(surface+.5);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;
const atmosphere=`
uniform vec3 sunDir;
uniform float clockTime;
float h(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise2(vec2 x){vec2 p=floor(x),u=fract(x);u=u*u*(3.-2.*u);
 return mix(mix(h(p),h(p+vec2(1,0)),u.x),mix(h(p+vec2(0,1)),h(p+1.),u.x),u.y);}
vec3 sky(vec3 d){
  float a=max(0.,dot(d,sunDir)),m=max(.001,d.y);
  vec3 gradient=mix(vec3(1.05,1.39,1.82),vec3(.044,.246,.69),pow(m,.29));
  return gradient+vec3(1.,.789,.52)*(.56*pow(a,7.)+1.15*pow(a,52.)+3.7*pow(a,480.)+8.*smoothstep(.9997,.99998,a));
}
vec3 air(vec3 rgb,vec3 viewDir,float dist,float y){
  float optical=dist*(.00128+.00118*exp(-max(y,0.)*.12));
  float scatter=1.-exp(-optical);
  vec3 fog=mix(vec3(.25,.46,.77),vec3(.75,.74,.66),pow(max(0.,dot(viewDir,sunDir)),4.));
  return mix(rgb,fog,scatter*.94);
}`;
const frag=`
precision highp sampler2DArray;
precision highp sampler3D;
uniform sampler2DArray pictures,profiles;
uniform sampler2D baked,sunDepth,mirrorImage;
uniform sampler3D grid;
uniform mat4 sunClip,mirrorClip;
uniform int reflecting;
in vec3 P,N,C,E;
in vec2 V,L;
flat in int type;
out vec4 finalColor;
${atmosphere}
float shadowAt(vec3 p,vec3 n){
  vec3 t=(sunClip*vec4(p+n*.013,1.)).xyz;
  if(min(t.x,t.y)<0.||max(t.x,t.y)>1.)return 1.;
  vec2 texel=vec2(1./2048.);
  float shadow=0.,z=t.z-.00018;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)
    shadow+=step(z,texture(sunDepth,t.xy+vec2(i,j)*texel*.85).r)*float((2-abs(i))*(2-abs(j)));
  return shadow/16.;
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
  if(reflecting!=0&&P.y<.035)discard;
  vec3 n=gl_FrontFacing?N:-N;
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
  if(type==10&&length(P.xz)>88.&&P.y>5.5&&abs(N.y)>.03){
    vec2 cliff=vec2(P.x+.47*P.z,P.y);
    float stratum=texture(pictures,vec3(cliff*.086,2.)).r;
    float mottling=noise2(cliff*vec2(.53,.95));
    float strata=noise2(cliff*vec2(.105,.38)+P.y*.044);
    float limestone=.2+.62*stratum+.33*mottling+.33*strata;
    float lay=dot(n,sunDir)*.5+.5;
    float scrub=smoothstep(.24,.75,noise2(cliff*.19)+.28*stratum-.016*P.y);
    vec3 limestoneColor=mix(vec3(.08,.097,.11),vec3(.37,.33,.27),smoothstep(.55,1.3,limestone));
    base=mix(limestoneColor,vec3(.043,.071,.025)*limestone,scrub)*(.59+.38*lay);
    n=normalize(mix(n,vec3(.24,.76,.5),.79));
  }
  if(type==11){base*=vec3(.029,.06,.072);metal=.35;rough=.18;}
  if(type==13)base*=vec3(.75,.57,.34);
  if(type==14){if(h(floor(P.xz*55.))<.22)discard;base*=vec3(.86,.52,.095);}
  float wet=0.;
  if(type==9||type==14){
    float field=noise2(P.xz*.78)*.73+noise2(P.xz*2.27)*.22+noise2(P.xz*9.)*.1;
    wet=smoothstep(.49,.69,field+.41*(.49-height)+.13*(noise2(P.xz*21.)-.5));
    rough=mix(.52,.061,wet);
    base*=mix(1.16,.57,wet);
    n=normalize(mix(n,vec3(0,1,0),wet*.69));
  }
  float ndl=max(0.,dot(n,sunDir)),nv=max(.001,dot(n,v));
  float visibility=shadowAt(P,N*sign(dot(N,sunDir)));
  vec3 incoming=vec3(3.6,2.95,2.2)*visibility;
  vec3 gi=indirect(n);
  if(type==12){
    gi+=vec3(.38,.48,.19)*max(0.,dot(-n,sunDir));
    incoming+=vec3(.96,.89,.66)*visibility;
    ndl=.21+abs(dot(n,sunDir))*.92;
  }
  vec3 illumination=gi+incoming*ndl;
  if(type==0 || type==4) illumination+=vec3(.29,.20,.115);
  if(type==0)base*=vec3(.83,.72,.82);
  if(dist<27.)illumination+=lamp(P,n,vec3(-3.25,3.04,6.83))+lamp(P,n,vec3(4.1,3.38,1.65));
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
    float f=(.048+.74*pow(1.-nv,4.))*(wet*.85+.06);
    rgb=mix(rgb,mirror,f);
  }
  finalColor=vec4(air(rgb,-v,dist,P.y),1.);
}`;

export function makeWorld(scene,data,U){
  const surface=new T.ShaderMaterial({uniforms:U,vertexShader:vert,fragmentShader:frag,glslVersion:T.GLSL3,side:T.DoubleSide});
  const chunks=new Map();
  for(const t of data.tris){
    const p=t.pos[0],key=Math.floor(p[0]/12)+','+Math.floor(p[2]/12);
    if(!chunks.has(key))chunks.set(key,[]);
    chunks.get(key).push(t);
  }
  for(const [key,faces] of chunks){
    const g=new T.BufferGeometry();
    for(const [name,source,dim,perVertex] of [['position','pos',3,true],['normal','n',3],['uv','uv',2,true],['bakedUV','lm',2,true],['tint','color',3],['glow','emit',3],['surface','i',1]]){
      const arr=new Float32Array(faces.length*3*dim);
      let j=0;
      for(const t of faces)for(let k=0;k<3;k++){
        if(dim===1)arr[j++]=t[source];else{const a=perVertex?t[source][k]:t[source];for(let c=0;c<dim;c++)arr[j++]=a[c];}
      }
      g.setAttribute(name,new T.BufferAttribute(arr,dim));
    }
    g.computeBoundingSphere();
    const mesh=new T.Mesh(g,surface);mesh.name='cell '+key;mesh.layers.enable(2);scene.add(mesh);
  }
  for(const {text,center,size,yaw,bg,fg} of data.signs){
    const canvas=document.createElement('canvas');canvas.width=640;canvas.height=Math.ceil(640*size[1]/size[0]);
    const c=canvas.getContext('2d'),w=canvas.width,z=canvas.height;
    c.fillStyle=bg||'#33434a';c.fillRect(0,0,w,z);c.strokeStyle=fg||'#f0d9a6';c.lineWidth=4;c.strokeRect(9,9,w-18,z-18);
    c.font='900 '+Math.floor(z*.71)+'px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=c.strokeStyle;c.fillText(text,w*.5,z*.54,w*.89);
    const tx=new T.CanvasTexture(canvas);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
    const sign=new T.Mesh(new T.PlaneGeometry(...size),new T.MeshStandardMaterial({map:tx,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3}));
    sign.position.fromArray(center);sign.rotation.y=yaw;scene.add(sign);
  }
  return {chunks:chunks.size};
}

export function makeEnvironment(scene,U){
  const dome=new T.Mesh(new T.SphereGeometry(395,48,24),new T.ShaderMaterial({
    uniforms:U,side:T.BackSide,depthWrite:false,glslVersion:T.GLSL3,
    vertexShader:`out vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
    fragmentShader:`in vec3 ray;out vec4 color;
    ${atmosphere}
    void main(){
      vec3 d=normalize(ray);
      vec3 c=sky(d);
      vec2 p=d.xz/(max(.012,d.y)+.048)*2.4+clockTime*.003;
      float q=noise2(p)*.55+noise2(p*2.41)*.23+noise2(p*6.73)*.14+noise2(p*14.81)*.08;
      float f=smoothstep(.51,.72,q)*smoothstep(.01,.1,d.y)*(1.-smoothstep(.22,.54,d.y));
      color=vec4(mix(c,vec3(2.12,2.08,2.)*(1.35-q*.62),f*.90),1.);
    }`}));
  dome.renderOrder=50;dome.frustumCulled=false;scene.add(dome);
  const sea=new T.Mesh(new T.PlaneGeometry(324,174,240,110),new T.ShaderMaterial({
    glslVersion:T.GLSL3,uniforms:U,
    vertexShader:`uniform float clockTime;out vec3 q;void main(){
      q=(modelMatrix*vec4(position,1.)).xyz;
      q.y+=sin(q.z*1.44+.3*q.x+clockTime*1.45)*.049+.028*sin(q.x*2.94+clockTime*2.);
      gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);
    }`,
    fragmentShader:`in vec3 q;out vec4 color;
    ${atmosphere}
    void main(){
      vec3 v=normalize(cameraPosition-q);
      float a=noise2(q.xz*vec2(1.,8.)+.5*clockTime)+noise2(q.xz*vec2(4.,15.)-.7*clockTime)*.5;
      vec3 n=normalize(vec3(.14*sin(q.x*2.94+clockTime*2.),1.,(a-.75)*.52));
      vec3 r=reflect(-v,n);
      float fres=.045+.44*pow(1.-max(0.,dot(n,v)),4.);
      vec3 rgb=mix(vec3(.009,.206,.285)*(.65+a*.32),sky(r)*.54,fres);
      rgb+=vec3(3.,2.35,1.5)*pow(max(0.,dot(sunDir,r)),123.);
      color=vec4(air(rgb,-v,length(cameraPosition-q),0.),1.);
    }`}));
  sea.position.set(0,-.62,-105.85);sea.rotation.x=-Math.PI/2;scene.add(sea);
}
