// Static CC0 props from tools/cook_props.py. Decode only for the district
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
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  const view=new DataView(bytes.buffer);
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

function ferroProp(id,f,u,y,out){
  const [mesh,albedo,normal,orm]=ferroLibrary[id],key="dock_"+id;
  if(!MAT[key]){
    const map=loadSurfaceTexture(albedo),normalMap=loadSurfaceTexture(normal,true);
    const packed=loadSurfaceTexture(orm,true);
    // glTF UVs retain top-left texture origins. Only albedo is sRGB.
    for(const tex of [map,normalMap,packed])tex.flipY=false;
    const m=std({map,normalMap,roughnessMap:packed,metalnessMap:packed,
      roughness:1,metalness:id==="old_tyre"?0:1,aoMap:packed,aoMapIntensity:.86,
      normalScale:new THREE.Vector2(1,-1),side:THREE.DoubleSide});
    MAT[key]=m;
    SHARED_MATS.add(m);
  }
  if(!BK[key])BK[key]=new Batch();
  if(!propSources.has(id))propSources.set(id,readPropGeometry(mesh));
  fput(key,propSources.get(id),f,u,y,out,"#ffffff");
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
