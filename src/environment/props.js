// Ferro CC0 props and original Blender assets. Decode only for the district
// currently being assembled. Geometry then lives in the usual world batches.
const propSources=new Map();
const ferroLibrary={
  industrial_storage_cart:[
    "@@SALVO_ASSET:assets/props/ferro/industrial_storage_cart.bin@@",
    "@@SALVO_ASSET:assets/props/ferro/industrial_storage_cart_diff.webp@@",
    "@@SALVO_ASSET:assets/props/ferro/industrial_storage_cart_nor_gl.webp@@",
    "@@SALVO_ASSET:assets/props/ferro/industrial_storage_cart_arm.webp@@",
  ],
  lifebuoy:[
    "@@SALVO_ASSET:assets/props/ferro/lifebuoy.bin@@",
    "@@SALVO_ASSET:assets/props/ferro/lifebuoy_diff.webp@@",
    "@@SALVO_ASSET:assets/props/ferro/lifebuoy_nor_gl.webp@@",
    "@@SALVO_ASSET:assets/props/ferro/lifebuoy_arm.webp@@",
  ],
  old_tyre:[
    "@@SALVO_ASSET:assets/props/ferro/old_tyre.bin@@",
    "@@SALVO_ASSET:assets/props/ferro/old_tyre_diff.webp@@",
    "@@SALVO_ASSET:assets/props/ferro/old_tyre_nor_gl.webp@@",
    "@@SALVO_ASSET:assets/props/ferro/old_tyre_arm.webp@@",
  ],
  utility_box_02:[
    "@@SALVO_ASSET:assets/props/ferro/utility_box_02.bin@@",
    "@@SALVO_ASSET:assets/props/ferro/utility_box_02_diff.webp@@",
    "@@SALVO_ASSET:assets/props/ferro/utility_box_02_nor_gl.webp@@",
    "@@SALVO_ASSET:assets/props/ferro/utility_box_02_arm.webp@@",
  ],
};

function readPropGeometry(encoded){
  const bytes=typeof encoded==="string"?Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)):encoded;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const n=view.getUint32(0,true),tri=view.getUint32(4,true);
  if(!n || n>65535 || !tri || tri%3 || 32+16*n+2*tri!==bytes.length)
    throw Error("Invalid prop geometry header");
  const g=new THREE.BufferGeometry(),v=new Float32Array(n*3);
  for(let c=0;c<3;c++){
    const lo=view.getFloat32(8+c*4,true),hi=view.getFloat32(20+c*4,true);
    const step=(hi-lo)/65535;
    for(let j=c;j<v.length;j+=3)v[j]=lo+step*view.getUint16(32+2*j,true);
  }
  g.setAttribute("position",new THREE.BufferAttribute(v,3));
  const normals=new Float32Array(n*3),uv=new Float32Array(n*2),index=new Uint16Array(tri);
  for(let i=0;i<normals.length;i++)normals[i]=view.getInt16(32+6*n+2*i,true)/32767;
  for(let i=0;i<uv.length;i++)uv[i]=view.getUint16(32+12*n+2*i,true)/65535;
  for(let i=0;i<tri;i++)index[i]=view.getUint16(32+16*n+2*i,true);
  g.setAttribute("normal",new THREE.BufferAttribute(normals,3));
  g.setAttribute("uv",new THREE.BufferAttribute(uv,2));
  g.setIndex(new THREE.BufferAttribute(index,1));
  return g;
}

// A linear RGB byte triple follows each packed vertex. Records can have
// odd lengths, so keep offsets in bytes and use a DataView for headers.
function readTintedProps(bytes,count){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const parts=[];
  let at=0;
  for(let i=0;i<count;i++){
    if(at+32>bytes.length)throw Error("Truncated tinted prop header");
    const n=view.getUint32(at,true),indices=view.getUint32(at+4,true);
    const end=at+32+16*n+2*indices;
    if(end+3*n>bytes.length)throw Error("Truncated tinted prop colours");
    const g=readPropGeometry(bytes.subarray(at,end));
    const rgb=g.userData.roomRadiance=new Float32Array(3*n);
    for(let j=0;j<rgb.length;j++)rgb[j]=bytes[end+j]/255;
    parts.push(g);
    at=end+3*n;
  }
  if(at!==bytes.length)throw Error("Trailing tinted prop data");
  return parts;
}

// The Blender recipes preserve bottom-up UVs and OpenGL normal maps. The
// original glTF models have top-left UVs, including the tangent Y sign.
const balanceLibrary={
  pan:[
    "@@SALVO_ASSET:assets/props/vellara/pan.bin@@",
    "@@SALVO_ASSET:assets/props/vellara/pan_diff.webp@@",
    "@@SALVO_ASSET:assets/props/vellara/pan_nor_gl.webp@@",
    "@@SALVO_ASSET:assets/props/vellara/pan_arm.webp@@"
  ],
  weight:[
    "@@SALVO_ASSET:assets/props/vellara/weight.bin@@",
    "@@SALVO_ASSET:assets/props/vellara/weight_diff.webp@@",
    "@@SALVO_ASSET:assets/props/vellara/weight_nor_gl.webp@@",
    "@@SALVO_ASSET:assets/props/vellara/weight_arm.webp@@"
  ]
};
function propGeometry(key,mesh){
  if(!propSources.has(key))propSources.set(key,readPropGeometry(mesh));
  return propSources.get(key);
}
function placeProp(key,assets,f,u,y,out,flipY,metalness=1,options={}){
  const [mesh,albedo,normal,orm]=assets;
  if(!MAT[key]){
    const map=loadSurfaceTexture(albedo),normalMap=loadSurfaceTexture(normal,true);
    const packed=loadSurfaceTexture(orm,true);
    for(const tex of [map,normalMap,packed]){
      tex.flipY=flipY;
      if(flipY)tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
      if(options.vessel){
        tex.wrapS=THREE.RepeatWrapping;
        tex.wrapT=THREE.ClampToEdgeWrapping;
      }
    }
    const m=std({map,normalMap,roughnessMap:packed,metalnessMap:packed,
      roughness:1,metalness,aoMap:packed,aoMapIntensity:.86,
      normalScale:new THREE.Vector2(1,flipY?1:-1),
      side:options.vessel?THREE.FrontSide:THREE.DoubleSide});
    if(assets===balanceLibrary.pan||assets===balanceLibrary.weight)shopFinish(m,1.48);
    MAT[key]=m;
    SHARED_MATS.add(m);
  }
  if(!BK[key])BK[key]=new Batch();
  fput(key,propGeometry(key,mesh),f,u,y,out,options.tint||"#ffffff",{ry:options.ry||0});
}
function ferroProp(id,f,u,y,out){
  placeProp("dock_"+id,ferroLibrary[id],f,u,y,out,false,id==="old_tyre"?0:1);
}
function balanceProp(id,f,u,y,out){
  placeProp("balance_"+id,balanceLibrary[id],f,u,y,out,true);
}
function clearPropSources(){
  for(const g of propSources.values())g.dispose();
  propSources.clear();
}

function ferroFixture(p){
  const nx=p.face.endsWith("x")?(p.face[0]==="+"?1:-1):0;
  const nz=nx?0:p.face[0]==="+"?1:-1;
  const f=face(p.face,(p.x0+p.x1)/2,(p.z0+p.z1)/2,nx,nz,nx?p.z1-p.z0:p.x1-p.x0);
  const cart=p.role==="cart";
  ferroProp(cart?"industrial_storage_cart":"utility_box_02",f,0,p.y0+.016,0);
  if(!cart){
    for(const d of [-.29,-.17,.22]){
      fput("metal",new THREE.CylinderGeometry(.023,.023,1.842,8),f,d,2.04,-.134,TERMINAL.zinc);
      for(const y of [1.223,1.935,2.819])fbox("metal",f,d,y,-.153,.085,.039,.136,TERMINAL.edge);
    }
    fbox("metal",f,0,3.039,-.142,.758,.232,.135,TERMINAL.edge);
    fbox("metal",f,0,3.039,-.069,.723,.198,.021,"#77746a");
  }
}

// Old tyres kept at the loading doors as sacrificial quay fenders.
// The ring brackets, steel channels and hanging eyes are modelled in place.
function ferroDockGear(f,u){
  const ring=u>0,w=ring?1.04:1.54;
  const p=TERMINAL;
  for(const s of [-1,1]){
    fbox("metal",f,u+s*(w/2-.095),1.348,.042,.057,1.475,.082,p.edge);
    for(const y of [.748,2.012])
      fput("metal",new THREE.CylinderGeometry(.017,.017,.026,6),f,u+s*(w/2-.095),y,.091,p.zinc,{rx:Math.PI/2});
  }
  for(const y of [1.096,1.75])
    fbox("planks",f,u,y,.085,w,.142,.049,"#ab886f",{tu:1.2});
  for(const du of ring?[0]:[-.337,.337]){
    const y=ring?1.094:1.257;
    ferroProp(ring?"lifebuoy":"old_tyre",f,u+du,y,.191);
    fbox("metal",f,u+du,1.79,.165,.047,.052,.225,p.zinc);
    fbox("metal",f,u+du,1.824,.261,.047,.103,.041,p.edge);
  }
  if(ring)yardLamp(f,u,2.46);
}

// Hand-thrown water pitchers from the Well Street shop. The wheel,
// thumb-pulled lip, hollow interior and strap handle use the Blender mesh.
// The glaze follows the wheel profile across the seam. Paint in texture
// space with an independent seed so dressing never advances the street RNG.
// The two ends of the painted circumference meet beside the handle.
// Repeat twelve columns from each end across the join before deriving
// relief. This keeps the slip and handle out of the rim's mip footprints.
const vellaraWheel={size:800,margin:12,width:1024};
function vellaraGlazeWrap({data,width,height}){
  const {size,margin}=vellaraWheel;
  if(width!==vellaraWheel.width)throw Error("Wrong Well Street paint chart");
  for(let j=0;j<height;j++){
    const at=j*width*4,cut=margin*4,length=size*4;
    data.copyWithin(at+cut,at,at+length);
    data.copyWithin(at,at+length,at+length+cut);
    data.copyWithin(at+cut+length,at+cut,at+cut*2);
  }
}
function vellaraMaiolica(g,w,h){
  const r=rng32(0x52a911),wrap=vellaraWheel.size,scale=h/256;
  const cream=g.createLinearGradient(0,0,0,h);
  for(const [at,col] of [[0,"#b8a17e"],[.09,"#ffeac3"],[.53,"#f4e3c2"],[.82,"#dbc49b"],[1,"#844025"]])
    cream.addColorStop(at,col);
  g.fillStyle=cream;g.fillRect(0,0,w,h);
  const cobalt="#164d72",mid="#357f83",yellow="#e4aa30";
  for(const [at,size,ink] of [[0,7,cobalt],[10,2,mid],[26,5,yellow],[41,8,cobalt],
      [120,3,mid],[135,4,cobalt],[209,4,cobalt],[218,2,mid],[237,6,"#af703a"]]){
    g.fillStyle=ink;
    for(let x=0;x<w;x++){
      const t=2*Math.PI*x/wrap;
      const top=at+1.11*Math.sin(t*4)+.42*Math.sin(17*t);
      g.fillRect(x,top*scale,1,(size+r())*scale);
      if(size>=5)g.fillRect(x,(top+size+2.4)*scale,1,1.25);
    }
  }
  g.save();g.beginPath();g.rect(0,0,wrap,h);g.clip();
  for(let i=0;i<10;i++){
    g.save();
    g.translate((i+.5)*wrap/10,(171+3*r())*scale);
    g.scale(.83*scale,.92*scale);g.rotate(r()*.34-.17);
    for(let j=0;j<6;j++){
      g.rotate(Math.PI/3);
      g.beginPath();g.ellipse(0,-13,5+r()*2,9+r()*2,.09,0,Math.PI*2);
      g.fillStyle=j%2?mid:cobalt;g.fill();
      g.strokeStyle="#f7d791b8";g.lineWidth=.72;
      g.beginPath();g.moveTo(0,-7);g.quadraticCurveTo(2,-10,.6,-19);g.stroke();
    }
    g.beginPath();g.arc(0,0,7,0,Math.PI*2);g.fillStyle=yellow;g.fill();
    g.restore();
    g.save();g.translate((i+.5)*wrap/10,74*scale);g.scale(scale,scale);g.rotate(i%2?.61:-.61);
    g.fillStyle=i%2?mid:cobalt;g.beginPath();
    g.moveTo(0,-21);g.quadraticCurveTo(-19,0,0,21);g.quadraticCurveTo(21,0,0,-21);g.fill();
    g.strokeStyle="#efdfa8";g.lineWidth=1.8;g.beginPath();g.moveTo(0,-13);g.lineTo(0,15);g.stroke();
    g.lineWidth=.75;
    for(let k=-1;k<=1;k++)for(const side of [-1,1]){
      g.beginPath();g.moveTo(0,7*k+3);g.quadraticCurveTo(side*4,k*7+1,side*6,k*7-4);g.stroke();
    }
    g.restore();
  }
  g.restore();
  g.fillStyle=cobalt;g.fillRect(w*.806,0,w*.194,h);
  // Keep a blue rolled rim. The original hollow chart overlaps painted
  // shoulder bands, so reserve the last strip for its quiet glazed liner.
  g.fillRect(0,249*scale,wrap,7*scale);
  vellaraLiner(g,w,h);
  const im=g.getImageData(0,0,w,h);
  for(let y=0;y<h;y++){
    const band=2*Math.sin(y*.82/scale)+r()*2;
    for(let x=0;x<w;x++){
      const k=4*(x+y*w),v=band+(r()+r()-1)*11-(r()<.005?31:0);
      for(let c=0;c<3;c++)im.data[k+c]+=v;
    }
  }
  vellaraGlazeWrap(im);
  g.putImageData(im,0,0);
}

function vellaraLiner(g,w,h){
  const slip=g.createLinearGradient(0,0,0,h);
  slip.addColorStop(0,"#af9176");slip.addColorStop(.58,"#e5ceab");slip.addColorStop(1,"#fff3da");
  g.fillStyle=slip;g.fillRect(.889*w,0,.111*w,h);
}

// The inside and outside of the pottery share a rim on the Blender wheel.
// Cut only the paint UVs there. Interpolating across the atlas to reach
// the slip would put a fan of coloured streaks inside each spout.
function vellaraSlipChart(g){
  const {uv,position:p}=g.attributes,index=g.index.array;
  // Match the hollow profile in tools/studio/ewer.py. The pulled spout
  // rises as much as 8 mm above the nominal rim height.
  const inner=new Uint8Array(p.count),seam=new Map();
  for(let i=0;i<p.count;i++){
    const x=uv.getX(i),v=uv.getY(i),h=p.getY(i)/.27;
    if(x>.8)uv.setX(i,.825+.21*(x-.82));
    else if(h+v<.956&&Math.abs(v+.19*h-.20)<.007)inner[i]=1;
  }
  for(let i=0;i<index.length;i+=3){
    if(!inner[index[i]]&&!inner[index[i+1]]&&!inner[index[i+2]])continue;
    for(let j=i;j<i+3;j++){
      const edge=index[j];
      if(inner[edge])continue;
      if(!seam.has(edge))seam.set(edge,p.count+seam.size);
      index[j]=seam.get(edge);
    }
  }
  for(const [key,a] of Object.entries(g.attributes)){
    const expanded=new THREE.BufferAttribute(new Float32Array((p.count+seam.size)*a.itemSize),a.itemSize);
    expanded.array.set(a.array);
    for(const [from,to] of seam)expanded.copyAt(to,a,from);
    g.setAttribute(key,expanded);
  }
  const paint=g.attributes.uv;
  const {size,margin,width}=vellaraWheel;
  for(let i=0;i<paint.count;i++){
    const u=paint.getX(i);
    if(i>=p.count||inner[i])
      paint.setXY(i,.907+.085*u,.941-.90*g.attributes.position.getY(i)/.27);
    else if(u<.8)
      paint.setX(i,(margin+size*u/.79)/width);
  }
  return g;
}

// Expand only the Foil chart seams. A face must still reference exactly
// the same source vertices, in the same order, as the painted original.
function splitLightUV(source,encoded){
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  if(bytes.length<8)throw Error("Invalid UV atlas dimensions");
  const v=new DataView(bytes.buffer),count=v.getUint32(0,true),length=v.getUint32(4,true);
  if(!count||count>65535||length!==source.index.count||bytes.length!==8+count*6+length*2)
    throw Error("Invalid UV atlas dimensions");
  const result=new THREE.BufferGeometry(),uv2=new Float32Array(count*2),indices=new Uint16Array(length);
  const lookup=new Uint16Array(count);
  for(let i=0;i<count;i++){
    const off=8+i*6;
    lookup[i]=v.getUint16(off,true);
    if(lookup[i]>=source.attributes.position.count)throw Error("UV atlas vertex out of bounds");
    uv2[2*i]=v.getUint16(off+2,true)/65535;
    uv2[2*i+1]=v.getUint16(off+4,true)/65535;
  }
  for(let i=0;i<length;i++){
    indices[i]=v.getUint16(8+6*count+2*i,true);
    if(lookup[indices[i]]!==source.index.getX(i))throw Error("UV atlas topology changed");
  }
  for(const [key,attr] of Object.entries(source.attributes)){
    const dst=new THREE.BufferAttribute(new Float32Array(count*attr.itemSize),attr.itemSize);
    for(let i=0;i<count;i++)dst.copyAt(i,attr,lookup[i]);
    result.setAttribute(key,dst);
  }
  result.setIndex(new THREE.BufferAttribute(indices,1));
  result.setAttribute("uv2",new THREE.BufferAttribute(uv2,2));
  return result;
}

// Well Street only. Technique references (MIT), original implementation:
// github.com/gokayfem/glsl-studies/blob/fbd8580/ceramics/lib/01_crazed_celadon_crackle_glaze.glsl
// github.com/gokayfem/shader-skills/tree/6b5b79a/skills/shader-art-coding/glsl (noise, pattern)
function vellaraEwerGlaze(m,paired=false){
  const previous=m.onBeforeCompile,key=m.customProgramCacheKey;
  m.customProgramCacheKey=()=>key.call(m)+(paired?"|maiolica-pair":"|maiolica");
  m.onBeforeCompile=function(sh,renderer){
    previous.call(this,sh,renderer);
    sh.fragmentShader=`
      // Unroll the wheel into 32 columns. Repeat the sites, never the
      // coordinates being differentiated at the join in the painted UVs.
      vec3 ewerFissure(vec2 p){
        vec2 tile=floor(p),a=vec2(4.),b=vec2(4.);
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
          vec2 box=tile+vec2(float(i),float(j));
          uint k=uint(32.*(box.y+4.)+mod(box.x,32.))*2654435769u;
          k=(k^(k>>16u))*2246822519u;
          k^=k>>13u;
          vec2 site=vec2(float(k&65535u),float(k>>16u))/65535.;
          vec2 delta=box-p+.13+.74*site;
          if(dot(delta,delta)<dot(a,a)){b=a;a=delta;}
          else if(dot(delta,delta)<dot(b,b))b=delta;
        }
        // Perpendicular distance to the bisector keeps the apparent
        // thickness consistent where the two closest sites nearly touch.
        vec2 axis=normalize(b-a);
        return vec3(axis,max(0.,dot(.5*(a+b),axis)));
      }
    `+sh.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {
        // The two companion patterns occupy separate half-pages. Untile
        // only for the glaze, so all three pitchers crack at the same scale.
        float height=${paired?"(fract(vMapUv.y*2.)-.015625)/.96875":"vMapUv.y"};
        vec2 wheel=vec2((vMapUv.x*${vellaraWheel.width}.-${vellaraWheel.margin}.)/${vellaraWheel.size}.,height)*vec2(32.,17.);
        vec2 px=fwidth(wheel);
        // Leave the separate handle chart and the bare foot untouched.
        float glaze=(1.-step(.805,vMapUv.x))*(1.-smoothstep(.908,.964,height));
        float closeUp=glaze*smoothstep(.195,.265,height)*
          (1.-smoothstep(.13,.46,max(px.x,px.y)));
        // Smooth glass carries one continuous reflection across light
        // clay and dark cobalt pigment. Keep some wheel relief beneath it.
        normal=normalize(mix(normal,nonPerturbedNormal,.67*glaze));
        roughnessFactor=mix(roughnessFactor,.174+.12*roughnessFactor,glaze);
        if(closeUp>0.){
          vec2 drift=.083*sin(vec2(3.26*wheel.y,6.2831853*(13./32.)*wheel.x+1.4*wheel.y));
          vec3 seam=ewerFissure(wheel+drift);
          // Integrate a thin line across the pixel footprint. Subpixel
          // cracks turn into faint staining before fading from view.
          float span=max(.0001,dot(px,abs(seam.xy)));
          float lo=max(-.009,seam.z-.5*span),hi=min(.009,seam.z+.5*span);
          float mark=closeUp*clamp((hi-lo)/span,0.,1.);
          diffuseColor.rgb*=1.-vec3(.23,.32,.39)*mark;
          roughnessFactor+=.13*mark;
        }
      }
    `);
  };
}

function vellaraEwer(f,u,y,out,{ry=-.29,size=1,pattern=0}={}){
  const key=pattern?"vellaraFonte":"vellaraEwer";
  if(!MAT[key]){
    const map=pattern?canvasTex(1024,1024,vellaraFontePaint):canvasTex(1024,512,vellaraMaiolica);
    const relief=reliefMaps(map,.055,.25,.68);
    map.wrapT=relief.n.wrapT=relief.r.wrapT=THREE.ClampToEdgeWrapping;
    for(const t of [map,relief.n,relief.r])SHARED_TEX.add(t);
    const aoMap=(MAT.vellaraEwer||MAT.vellaraFonte)?.aoMap??
      loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/ewer_ao.webp@@",true);
    // Only the separate light bake uses the split UV atlas. Packed
    // occlusion, roughness and metalness elsewhere share channel zero.
    aoMap.channel=2;
    aoMap.wrapS=aoMap.wrapT=THREE.ClampToEdgeWrapping;
    MAT[key]=std({map,normalMap:relief.n,roughnessMap:relief.r,roughness:.82,aoMap,aoMapIntensity:.72});
    shopFinish(MAT[key],.46);
    vellaraEwerGlaze(MAT[key],!!pattern);
    SHARED_MATS.add(MAT[key]);
  }
  if(!BK[key])BK[key]=new Batch();
  if(!propSources.has("vellaraEwer")){
    const g=readPropGeometry("@@SALVO_ASSET:assets/props/vellara/ewer.bin@@");
    const painted=splitLightUV(g,"@@SALVO_ASSET:assets/props/vellara/ewer.uv2@@");
    propSources.set("vellaraEwer",vellaraSlipChart(painted));
    g.dispose();
  }
  const source=propSources.get("vellaraEwer");
  // Share the split occlusion chart and positions. Inset the paint eight
  // texels from both edges of its tile to leave room for filtering.
  const first=BK[key].count;
  fput(key,source,f,u,y,out,"#ffffff",{ry,sx:size,sy:size,sz:size});
  if(pattern){
    const {uv}=BK[key].data;
    for(let i=first;i<BK[key].count;i++)
      uv[2*i+1]=(pattern-1)*.5+(8+496*uv[2*i+1])/1024;
  }
}

// The six streams share the felt pad's origin. Their hinge pose is baked
// from the Construct animation before quantizing, so all pieces enter the
// cabinet's existing owner batch and travel together on collapse.
const ledgerLampParts=[
  ["fabric","#2a241b","@@SALVO_ASSET:assets/props/vellara/ledger-felt.bin@@"],
  ["vellaraLedgerBrass","#b48e50","@@SALVO_ASSET:assets/props/vellara/ledger-brass.bin@@"],
  ["vellaraLedgerBrass","#714a29","@@SALVO_ASSET:assets/props/vellara/ledger-bronze.bin@@"],
  ["vellaraLedgerBrass","#e6bc71","@@SALVO_ASSET:assets/props/vellara/ledger-gilt.bin@@"],
  ["vellaraLedgerShade","#167f59","@@SALVO_ASSET:assets/props/vellara/ledger-emerald.bin@@"],
  ["vellaraLedgerOpal","#fff3da","@@SALVO_ASSET:assets/props/vellara/ledger-opal.bin@@"],
];

function vellaraLedgerLamp(f,u,y,out){
  if(!MAT.vellaraLedgerShade){
    const alloy=MAT[vellaraAlloySurface("vellaraLedgerBrass")];
    alloy.normalScale.setScalar(.34);
    alloy.metalness=.79;
    shopFinish(alloy,1.65,"bookseller");
    const shade=MAT.vellaraLedgerShade=std({roughness:.18,emissive:lin("#10b679")});
    shopFinish(shade,1.64,"bookseller");
    // Backlit cased glass. The optical path grows toward grazing angles.
    // Keep the core in shade coordinates, independent of room orientation.
    shade.defines.USE_UV="";
    const prior=shade.onBeforeCompile,cache=shade.customProgramCacheKey;
    shade.customProgramCacheKey=()=>cache.call(shade)+"|ledger-glass";
    shade.onBeforeCompile=function(sh,renderer){
      prior.call(this,sh,renderer);
      sh.fragmentShader=sh.fragmentShader.replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
        // Low-frequency variation in the drawn glass. Use the tangent
        // frame from the surface derivatives to keep the ripple fixed
        // as the observer moves. Damp it near the poles of the mesh.
        vec2 glassPos=vUv*vec2(38.,24.);
        float thickness=.013*cos(glassPos.x+1.7*sin(glassPos.y))
          +.007*sin(4.3*glassPos.y-.35*glassPos.x);
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
        vec3 tx=cross(dy,normal),ty=cross(normal,dx);
        float jacobian=dot(dx,tx);
        vec3 ripple=dFdx(thickness)*tx+dFdy(thickness)*ty;
        normal=normalize(normal-sign(jacobian)*ripple*
          min(.00052/max(abs(jacobian),1e-10),.023/max(length(ripple),1e-8)));
        roughnessFactor=clamp(roughnessFactor+thickness*1.4,.114,.205);
        vec2 lampOffset=(vUv-vec2(.5,.48))*vec2(3.5,3.15);
        float lampFacing=abs(dot(normal,normalize(vViewPosition)));
        float bright=exp(-dot(lampOffset,lampOffset));
        vec3 path=vec3(1.25,.48,.82)*max(0.,1./max(.18,lampFacing)-1.);
        totalEmissiveRadiance*=(.055+1.15*bright)*exp(-path)*(1.+thickness);
        diffuseColor.rgb*=mix(.51,.91,lampFacing);
      `);
    };
    const opal=MAT.vellaraLedgerOpal=std({roughness:.32,emissive:lin("#ffca7d")});
    SHARED_MATS.add(shade);
    SHARED_MATS.add(opal);
  }
  for(const [key,color,mesh] of ledgerLampParts){
    if(!BK[key])BK[key]=new Batch();
    const id="ledger"+color;
    if(!propSources.has(id))propSources.set(id,readPropGeometry(mesh));
    fput(key,propSources.get(id),f,u,y,out,color);
  }
}
