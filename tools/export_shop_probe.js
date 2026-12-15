// Static, indirect specular reference for the small Vellara shop interiors.
// Read linear colour before post-processing. Omit the surfaces that will use
// this capture so updating the probe never feeds its reflection back into it.
(site="well-street")=>{
  const w=128,h=64,n=112,vec=(...a)=>new THREE.Vector3(...a);
  if(MAPID!==0||WEATHER||!renderer.extensions.has("EXT_color_buffer_float"))
    throw Error("Capture the sunny Vellara shop on a floating-point WebGL 2 renderer");
  // The street pair follows the bench, the others sit just above the
  // outward face of their crates. Aim out of the local shadow of a tread.
  const delivery=vellaraFlaskCaptures[site];
  const rooms={"well-street":12,bookseller:15,"tanners-west":22,"tanners-east":23};
  const room=floorplan.rooms.get(delivery?.[0]??rooms[site]);
  if(!room)throw Error("Missing shop for reflection capture "+site);
  const ledger=site==="bookseller",tailor=site.startsWith("tanners-");
  const eye=vec();
  const cabinet=room.parts.find(p=>p.role==="cabinet"&&p.y0===room.box.y0);
  if(delivery){
    eye.set(delivery[1],room.box.y0+delivery[2],delivery[3]);
    const b=room.box,t=room.thickness;
    if(eye.x<=b.x0+t||eye.x>=b.x1-t||eye.z<=b.z0+t||eye.z>=b.z1-t||
       room.parts.some(p=>eye.x>=p.x0&&eye.x<=p.x1&&eye.z>=p.z0&&eye.z<=p.z1&&eye.y>=p.y0&&eye.y<=p.h))
      throw Error(site+" probe outside the room or inside a solid");
  }else{
    eye.set((cabinet.x0+cabinet.x1)/2,cabinet.h+.485,(cabinet.z0+cabinet.z1)/2);
  }
  // Centre this capture inside the shade, beside the light. Hide the
  // diffuser too, or its white liner would fill the lower hemisphere.
  if(ledger){
    const {lamp}=vellaraAccounts;
    const {f}=vellaraRoomLayout(room)[0].sides.find(s=>s.f.id===cabinet.face);
    const u=(eye.x-f.cx)*f.tx+(eye.z-f.cz)*f.tz;
    const [x,z]=fpoint(f,u+lamp.x+lamp.reach,lamp.z);
    eye.set(x,cabinet.h+.333,z);
  }
  // Keep the eye in the air just above the worktop, in front of the arm.
  // It must clear the handwheel, thread and decorative plaques. Omit the
  // receivers from both workshops so the capture order is immaterial.
  if(tailor){
    const {f}=vellaraRoomLayout(room)[0].sides.find(s=>s.f.id===cabinet.face);
    const [x,z]=fpoint(f,-.072,.364);
    eye.set(x,cabinet.h+.292,z);
  }
  const exclude=delivery?Object.keys(MAT).filter(k=>k.startsWith("vellaraFlask")).map(k=>MAT[k]):
    tailor?[MAT.vellaraEnamelWest,MAT.vellaraEnamelEast,MAT.vellaraPolishEast,MAT.vellaraPolishWest]:
    ledger?[MAT.vellaraLedgerBrass,MAT.vellaraLedgerShade,MAT.vellaraLedgerOpal,MAT.vellaraInk]
    :[MAT.balance_weight,MAT.balance_pan,MAT.ewerBrass,MAT.vellaraEwer,MAT.vellaraFonte,MAT.vellaraDrinkingCup];
  const hidden=[];
  worldGroup.traverseVisible(m=>{
    if(m.isMesh&&exclude.includes(m.material))hidden.push(m);
  });
  if(ledger&&new Set(hidden.map(m=>m.material)).size!==exclude.length)
    throw Error("The ledger glass, light, metal or inkstand is missing");
  if(tailor&&new Set(hidden.map(m=>m.material)).size!==exclude.length)
    throw Error("Both enamel workbench batches must be present");
  const rt=new THREE.WebGLRenderTarget(n,n,{type:THREE.FloatType,format:THREE.RGBAFormat,
     minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,generateMipmaps:false});
  const previous=renderer.getRenderTarget(),tone=renderer.toneMapping;
  const faces=[];
  const lens=new THREE.PerspectiveCamera(90,1,.035,136);
  lens.position.copy(eye);
  try{
    for(const m of hidden)m.visible=false;
    renderer.toneMapping=THREE.NoToneMapping;
    renderer.setRenderTarget(rt);
    renderer.shadowMap.needsUpdate=true;
    for(const forward of [vec(1,0,0),vec(-1,0,0),vec(0,1,0),vec(0,-1,0),vec(0,0,1),vec(0,0,-1)]){
      const right=vec().crossVectors(forward,forward.y?vec(0,0,1):vec(0,1,0)).normalize();
      const up=vec().crossVectors(right,forward);
      lens.up.copy(up);lens.lookAt(eye.clone().add(forward));
      lens.updateMatrixWorld(true);
      renderer.clear();
      renderer.render(scene,lens);
      const data=new Float32Array(n*n*4);
      renderer.readRenderTargetPixels(rt,0,0,n,n,data);
      if(!data.every(Number.isFinite)||!data.some((v,i)=>i%4!==3&&v>.005))
        throw Error("Empty or non-finite shop capture at "+forward.toArray());
      faces.push({right,up,data});
    }
  }finally{
    renderer.setRenderTarget(previous);renderer.toneMapping=tone;rt.dispose();
    for(const m of hidden)m.visible=true;
  }
  const buffer=new Uint8Array(4*w*h),ray=vec();
  // Equirectangular +Y is the top row of the sky's bottom-up RGBE store.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const rgb=[0,0,0];
    for(const ox of [.25,.75])for(const oy of [.25,.75]){
      const phi=Math.PI*((y+oy)/h-.5),theta=2*Math.PI*((x+ox)/w-.5);
      ray.set(Math.cos(theta)*Math.cos(phi),Math.sin(phi),Math.sin(theta)*Math.cos(phi));
      const m=Math.max(Math.abs(ray.x),Math.abs(ray.y),Math.abs(ray.z));
      const side=m===Math.abs(ray.x)?0:m===Math.abs(ray.y)?1:2;
      const {right,up,data}=faces[2*side+(ray.getComponent(side)<0?1:0)];
      const px=axis=>Math.min(n-1,Math.max(0,Math.floor(n*(.5+.5*ray.dot(axis)/m))));
      const k=4*(px(right)+n*px(up));
      for(let i=0;i<3;i++)rgb[i]+=.25*Math.max(0,data[k+i]);
    }
    const e=Math.ceil(Math.log2(Math.max(.000001,...rgb))),k=4*(x+w*y);
    for(let i=0;i<3;i++)buffer[k+i]=Math.round(255*rgb[i]*2**(-e));
    buffer[k+3]=128+e;
  }
  return {eye:eye.toArray(),width:w,height:h,data:btoa(String.fromCharCode(...buffer))};
}
