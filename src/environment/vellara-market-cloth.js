// Four lengths of ticking cut from one bolt. The roof takes the full
// length. The scallops and table skirts use the bound end of the same cloth.
function vellaraStripedCanvas(){
  const n=1024,mask=n-1,r=rng32(124819);
  const stain=new Float32Array(n*n),height=new Float32Array(n*n);
  const profile=new Uint8ClampedArray(n*n*4);
  const clip=t=>Math.max(0,Math.min(1,t));
  // Accumulate broad sun bleaching and small patches of fibre loss. Wrap
  // both axes before differentiating the weave and the rolled seams.
  for(const d of [128,32,8,4]){
    const cols=n/d,noise=Float32Array.from({length:cols*cols},()=>r()-.5);
    for(let y=0;y<n;y++){
      const j=Math.floor(y/d),a=j*cols,b=(j+1)%cols*cols,t=smooth(y/d-j);
      for(let x=0;x<n;x++){
        const i=Math.floor(x/d),k=(i+1)%cols,u=smooth(x/d-i);
        stain[y*n+x]+=((1-u)*(noise[a+i]*(1-t)+noise[b+i]*t)
          +u*(noise[a+k]*(1-t)+noise[b+k]*t))*(d<16?.39:1);
      }
    }
  }
  const warp=Float32Array.from({length:n},()=>r()-.5);
  const weft=Float32Array.from({length:n},()=>r()-.5);
  const map=canvasTex(n,n,g=>{
    const img=g.createImageData(n,n),rgba=img.data;
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const i=y*n+x,k=i*4,m=stain[i],grain=r()-.5;
      const over=((x>>1)^(y>>1))&1;
      const yarn=(over?warp[x]:weft[y])+((over?x:y)&1?-.27:.27);
      // Two lines of lockstitch along the flat felled joint. A cord
      // turns the bottom edge, with a second row through the folded hem.
      const across=.5*Math.min(x&255,255-(x&255))+.63*m;
      const end=Math.min(y,1023-y)-10+.51*m;
      const stitch=clip(1.35-Math.abs(across-4.5))*((y+2*(x>>8))%6<4?1:.09);
      const thread=clip(1.46-Math.abs(end-9.5))*(x%12<8?1:.09);
      const roll=clip(1-Math.abs(end-2.5)/2.4);
      const fold=clip(1-Math.abs(across-2)/3.6);
      const crease=clip(1-Math.abs(across-7)/2.1)+clip(1-Math.abs(end-12)/2);
      const edge=clip(1-Math.abs(end-4)/22);
      const scuff=clip((m+.34*yarn+.29*grain-.46)*2);
      const dirt=clip((-m-.18+edge*.24)*1.3);
      const value=233+21*yarn+18*grain+21*m-31*dirt+14*fold-28*crease+22*roll;
      rgba[k]=value;rgba[k+1]=value-3*dirt;rgba[k+2]=value-8*dirt;rgba[k+3]=255;
      height[i]=.21*yarn+.065*grain+.69*fold-.27*crease+.48*(stitch+thread)+.87*roll+.26*m;
      // The canvas uses top-down rows, a raw data texture bottom-up.
      const dst=4*((mask-y)*n+x);
      profile[dst+2]=255*clip(.46*stitch+.72*thread+.19*roll+.08*edge+.12*scuff);
      profile[dst+3]=255*clip(.43+.31*m+.14*yarn-.17*roll-.27*fold);
    }
    g.putImageData(img,0,0);
  });
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=4*((mask-y)*n+x);
    const dx=height[y*n+((x-1)&mask)]-height[y*n+((x+1)&mask)];
    const dy=height[((y+1)&mask)*n+x]-height[((y-1)&mask)*n+x];
    profile[k]=128+dx*59;
    profile[k+1]=128+dy*59;
  }
  const normalMap=new THREE.DataTexture(new Uint8Array(profile.buffer),n,n);
  normalMap.name='Market canvas slopes, thread and wear';
  normalMap.wrapS=normalMap.wrapT=THREE.RepeatWrapping;
  normalMap.magFilter=THREE.LinearFilter;
  normalMap.minFilter=THREE.LinearMipmapLinearFilter;
  normalMap.anisotropy=map.anisotropy;
  normalMap.generateMipmaps=true;
  normalMap.needsUpdate=true;
  SHARED_TEX.add(map);SHARED_TEX.add(normalMap);
  const m=std({map,normalMap,roughness:.96,side:THREE.DoubleSide});
  const base=m.onBeforeCompile,key=m.customProgramCacheKey;
  m.customProgramCacheKey=()=>key.call(m)+'|market-ticking';
  m.onBeforeCompile=function(sh,renderer){
    base.call(this,sh,renderer);
    sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`
      vec4 cotton=texture2D(normalMap,vNormalMapUv);
      normal=normalize(normal+tbn*vec3((cotton.xy-128./255.)*1.18,0.));
      float cream=.8*cotton.z;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.50,.29),cream);
      roughnessFactor*=.93+.106*cotton.w;
    `).replace('#include <bumpmap_pars_fragment>',`
      #include <bumpmap_pars_fragment>
      // Three has already applied the shadow map to the incident light.
      // Let a little of it through the back of a sunlit panel.
      void tickingDirect(const in IncidentLight lamp,const in vec3 pos,const in vec3 n,
                         const in vec3 v,const in vec3 coat,const in PhysicalMaterial mat,
                         inout ReflectedLight light){
        townDirect(lamp,pos,n,v,coat,mat,light);
        float rear=clamp(-dot(n,lamp.direction),0.,1.);
        light.directDiffuse+=mat.diffuseContribution*vec3(.135,.108,.085)*lamp.color*(rear/PI);
      }
      #undef RE_Direct
      #define RE_Direct tickingDirect
    `);
  };
  SHARED_MATS.add(m);
  return m;
}

function vellaraMarketCloth(frame,yaw,style,{span,depth,phase,roof,seed}){
  const key="vellaraTickingStripe";
  if(!MAT[key])MAT[key]=vellaraStripedCanvas();
  if(!BK[key])BK[key]=new Batch();
  const {L,D,pt,solid}=frame,p=pt(0,0,0),sin=Math.sin;
  const r=rng32(seed+96);
  const dye=["#ad3233","#377483","#c98536","#528260"][style];
  const cream=new THREE.Color("#ffe8bd").convertSRGBToLinear();
  const paint=new THREE.Color(dye).convertSRGBToLinear();
  // Cut each stripe separately so the colour and the stitch turn at the
  // same seam. Adjacent strips share their exact positions at the joint.
  function cut(n,cols,rows,length,sample){
    const positions=[],uv=[],light=[],index=[],stride=cols+1;
    for(let j=0;j<n;j++){
      const tint=j%2?cream:paint;
      const section=Math.floor(4*r()),bleach=(j%2?.04:.13)*r();
      const gain=.94+.16*r(),slub=r()*6.28;
      for(let b=0;b<=rows;b++)for(let a=0;a<=cols;a++){
        const i=positions.length/3,t=b/rows,x=a/cols,s=(j+x)/n;
        const bulge=a&&a<cols?sin(Math.PI*x):0;
        const [u,h,v,shade]=sample(s,t,bulge,slub);
        positions.push(u,h,v);
        uv.push((section+x)/4,1-(1014-length*(1-t))/1024);
        const fray=bleach*(.68+.32*sin(7*t+slub))**2;
        const k=gain*shade*(.84+.16*bulge**.43);
        for(const c of ["r","g","b"])light.push(k*(tint[c]+fray*(cream[c]-tint[c])));
        if(a&&b)index.push(i-stride-1,i-1,i-stride,i-1,i,i-stride);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(index);g.computeVertexNormals();g.userData.roomRadiance=light;
    put(key,g,p.x,0,p.z,"#ffffff",{ry:yaw});
  }
  // Match the physical rain shelter, even at the end valances. Five
  // strips per roof half span the short rake on each side of the ridge.
  cut(16,8,60,1004,(u,v)=>{
    const nearBar=Math.min(Math.abs((v-.5)*depth),Math.abs(Math.abs((v-.5)*depth)-D*.5+.046));
    return [(u-.5)*span,roof(u,v),(v-.5)*depth,1.06-.24*Math.exp(-((nearBar/.051)**2))];
  });
  solid("wood",span-.076,.048,.061,0,2.53,0,"#855734");
  for(const sign of [-1,1]){
    for(const end of [false,true]){
      cut(end?10:16,end?6:8,8,124,(a,t,bulge,slub)=>{
        const u=end?.5+sign*.5:a,v=end?a:.5+sign*.5;
        const wave=sin((end?10:16)*Math.PI*a);
        const curl=sin(1.4*t+slub),rake=sin(15*a+phase);
        const drop=t*(.114+.005*rake+(.028+.003*curl)*bulge**.54);
        const out=sign*t*(.008*curl*bulge+.003*wave+.002*rake*sin(Math.PI*a));
        return [(u-.5)*span+(end?out:0),roof(u,v)-drop,(v-.5)*depth+(end?0:out),
          .68+.27*t+.13*bulge+.052*curl*bulge];
      });
    }
    cut(16,8,16,470,(a,t,bulge,slub)=>{
      const roll=sin(3*t+slub)+.41*sin(8*t+.5*slub);
      const wave=sin(16*Math.PI*a+phase);
      const h=.813-t*(.554+.012*wave+(.046+.005*roll)*bulge**.57);
      const v=D/2-.026+t*(.012*wave+.011*roll*bulge);
      return [(a-.5)*(L-.054),h,sign*v,.47+.52*sin(t*2.25)+.056*roll*bulge];
    });
    for(const u of [-L/2+.06,L/2-.06])
      seg("wood",pt(u,2.519,0),pt(u,2.387,sign*(depth/2-.034)),.043,"#734727");
  }
}
